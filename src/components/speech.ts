"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SPEECH_CODES } from "@/lib/language";
import { useTranslate } from "./language";

// The browser's speech recognition. TypeScript does not ship types for it yet.
type SpeechAlternative = { transcript: string };
type SpeechResult = ArrayLike<SpeechAlternative> & { isFinal: boolean };
type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { results: ArrayLike<SpeechResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionClass = new () => Recognition;

const PROBLEMS: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it for this site in Chrome settings, then try again.",
  "service-not-allowed": "This browser does not allow voice. Open the app in Chrome.",
  "audio-capture": "No microphone was found on this device.",
  network: "Voice needs the internet. Check the connection, or type the entry.",
  "no-speech": "Nothing was heard. Tap the mic and speak close to the phone.",
};
const UNCLEAR = "That was not clear. Tap the mic and try again.";
const UNSUPPORTED = "Voice does not work in this browser. Open the app in Chrome, or type the entry.";

export function useSpeech() {
  const { language } = useTranslate();
  const [listening, setListening] = useState(false);
  const [words, setWords] = useState("");
  const [problem, setProblem] = useState("");
  const current = useRef<Recognition | null>(null);

  const cancel = useCallback(() => {
    const recognition = current.current;
    current.current = null;
    recognition?.abort();
    setListening(false);
  }, []);

  useEffect(() => () => {
    current.current?.abort();
    current.current = null;
  }, []);

  /** Listens for one sentence and hands over every version of it the browser suggests. */
  function start(onHeard: (alternatives: string[]) => void) {
    cancel();
    setWords("");
    setProblem("");
    const browser = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
    const Recognizer = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognizer) return setProblem(UNSUPPORTED);

    const recognition = new Recognizer();
    recognition.lang = SPEECH_CODES[language];
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;
    let heard: string[] = [];
    let failure = "";
    recognition.onresult = ({ results }) => {
      const all = Array.from(results);
      const best = all.map((result) => result[0].transcript).join(" ").trim();
      // Several versions are only offered for a sentence heard in one piece.
      heard = all.length === 1 ? Array.from(all[0], (option) => option.transcript) : [best];
      setWords(best);
    };
    recognition.onerror = ({ error }) => {
      failure = PROBLEMS[error] ?? UNCLEAR;
    };
    // Some phones never mark a result as final, so the last words heard count at the end.
    recognition.onend = () => {
      if (current.current !== recognition) return;
      current.current = null;
      setListening(false);
      if (heard.some((text) => text.trim())) onHeard(heard);
      else setProblem(failure || PROBLEMS["no-speech"]);
    };
    current.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      cancel();
      setProblem(UNCLEAR);
    }
  }

  return { listening, words, problem, start, cancel, finish: () => current.current?.stop() };
}
