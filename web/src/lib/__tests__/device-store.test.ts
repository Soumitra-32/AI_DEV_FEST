import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useDeviceEntry } from "@/lib/device-store";
import { tipChoicesEntry } from "@/lib/tip-choices";

describe("useDeviceEntry", () => {
  it("keeps every reader in step and survives a reload", () => {
    const first = renderHook(() => useDeviceEntry(tipChoicesEntry));
    const second = renderHook(() => useDeviceEntry(tipChoicesEntry));
    act(() => first.result.current[1]({ a: "trying" }));
    expect(second.result.current[0]).toEqual({ a: "trying" });
    expect(localStorage.getItem(tipChoicesEntry.key)).toBe('{"a":"trying"}');
  });

  it("removes the entry when it is cleared", () => {
    localStorage.setItem(tipChoicesEntry.key, '{"a":"done"}');
    const { result } = renderHook(() => useDeviceEntry(tipChoicesEntry));
    expect(result.current[0]).toEqual({ a: "done" });
    act(() => result.current[1](null));
    expect(result.current[0]).toBeNull();
    expect(localStorage.getItem(tipChoicesEntry.key)).toBeNull();
  });

  it("ignores damaged or unknown values", () => {
    localStorage.setItem(tipChoicesEntry.key, "{not json");
    expect(renderHook(() => useDeviceEntry(tipChoicesEntry)).result.current[0]).toBeNull();
    localStorage.setItem(tipChoicesEntry.key, '{"a":"maybe","b":"hidden"}');
    expect(renderHook(() => useDeviceEntry(tipChoicesEntry)).result.current[0]).toEqual({ b: "hidden" });
  });

  it("still works for this visit when storage is full", () => {
    const entry = { ...tipChoicesEntry, key: "full-storage" };
    const { result } = renderHook(() => useDeviceEntry(entry));
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => result.current[1]({ a: "done" }));
    setItem.mockRestore();
    expect(result.current[0]).toEqual({ a: "done" });
  });
});
