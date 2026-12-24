"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "./api-types";
import type { MessageKey } from "./messages";

/** The part of the browser's speech recognition we use; TypeScript's DOM types do not include it. */
interface Recognizer {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => Recognizer;
    webkitSpeechRecognition?: new () => Recognizer;
  }
}

const ERROR_MESSAGES: Partial<Record<string, MessageKey>> = {
  "not-allowed": "ask.denied",
  "service-not-allowed": "ask.denied",
  "audio-capture": "ask.noMic",
  network: "ask.offline",
  "no-speech": "ask.noSpeech",
};

function transcriptOf(results: SpeechRecognitionResultList): string {
  return Array.from(results, (result) => result[0]?.transcript ?? "")
    .join("")
    .trim();
}

export interface Speech {
  listening: boolean;
  error: MessageKey | null;
  start: () => void;
  stop: () => void;
}

/** Listen once and hand over the words as they are heard, then once more as `final`. */
export function useSpeech(lang: Lang, onHeard: (text: string, final: boolean) => void): Speech {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const active = useRef<Recognizer | null>(null);
  const handler = useRef(onHeard);
  useEffect(() => {
    handler.current = onHeard;
  });

  // Never leave the microphone open after leaving the screen.
  useEffect(() => () => active.current?.abort(), []);

  const start = useCallback(() => {
    if (active.current) return;
    setError(null);
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      setError("ask.unsupported");
      return;
    }
    const recognizer = new Recognition();
    recognizer.lang = lang === "bn" ? "bn-BD" : "en-US";
    recognizer.interimResults = true;
    let heard = "";
    recognizer.onresult = (event) => {
      heard = transcriptOf(event.results);
      if (heard) handler.current(heard, false);
    };
    recognizer.onerror = (event) => {
      if (event.error !== "aborted") setError(ERROR_MESSAGES[event.error] ?? "ask.unsupported");
    };
    recognizer.onend = () => {
      active.current = null;
      setListening(false);
      if (heard) handler.current(heard, true);
    };
    active.current = recognizer;
    setListening(true);
    recognizer.start();
  }, [lang]);

  const stop = useCallback(() => active.current?.stop(), []);

  return { listening, error, start, stop };
}
