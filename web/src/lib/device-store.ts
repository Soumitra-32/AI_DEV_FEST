"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Small values kept on this device only: the saved goal and the choices made on tips.
 *
 * Storage can be full, blocked or edited by hand, so every read is checked with
 * the entry's own `parse` and every write falls back to memory for this visit.
 */
export interface DeviceEntry<T> {
  key: string;
  /** Returns the value when `raw` has the right shape, otherwise `null`. */
  parse: (raw: unknown) => T | null;
}

const listeners = new Map<string, Set<() => void>>();
const snapshots = new Map<string, { text: string | null; value: unknown }>();
const memory = new Map<string, string | null>();

function readText(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Storage is blocked (private mode, strict settings): start empty.
    return null;
  }
}

function readValue<T>({ key, parse }: DeviceEntry<T>): T | null {
  const text = readText(key);
  const cached = snapshots.get(key);
  if (cached && cached.text === text) return cached.value as T | null;
  let value: T | null = null;
  if (text !== null) {
    try {
      value = parse(JSON.parse(text));
    } catch {
      // Not JSON: treat a damaged entry as "nothing saved".
    }
  }
  snapshots.set(key, { text, value });
  return value;
}

function writeValue(key: string, value: unknown): void {
  const text = value === null ? null : JSON.stringify(value);
  try {
    if (text === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, text);
    memory.delete(key);
  } catch {
    memory.set(key, text);
  }
  listeners.get(key)?.forEach((notify) => notify());
}

function subscribe(key: string, notify: () => void): () => void {
  const group = listeners.get(key) ?? new Set();
  group.add(notify);
  listeners.set(key, group);
  const onStorage = (event: StorageEvent) => {
    if (event.key === key) notify();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    group.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

/** Read and write one entry; every component using the same entry stays in step. */
export function useDeviceEntry<T>(entry: DeviceEntry<T>): [T | null, (value: T | null) => void] {
  const value = useSyncExternalStore(
    useCallback((notify: () => void) => subscribe(entry.key, notify), [entry]),
    () => readValue(entry),
    () => null,
  );
  const save = useCallback((next: T | null) => writeValue(entry.key, next), [entry]);
  return [value, save];
}
