"use client";

import { Square, Volume2 } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "./ui";

const never = () => () => {};

/** Queues one utterance per sentence: Chrome cuts off a single long one part-way. */
function speak(sentences: readonly string[], onDone: () => void) {
  const voices = speechSynthesis.getVoices();
  const voice = voices.find((item) => item.lang.replace("_", "-") === "en-IN");
  speechSynthesis.cancel();
  sentences.forEach((sentence, index) => {
    const utterance = new SpeechSynthesisUtterance(sentence);
    utterance.lang = "en-IN";
    if (voice) utterance.voice = voice;
    if (index === sentences.length - 1) utterance.onend = onDone;
    // Stopping, or starting again, is reported as an error for the sentences dropped.
    utterance.onerror = ({ error }) => {
      if (error !== "canceled" && error !== "interrupted") onDone();
    };
    speechSynthesis.speak(utterance);
  });
}

export function ReadAloud({ sentences, startNow }: { sentences: readonly string[]; startNow: boolean }) {
  const supported = useSyncExternalStore(never, () => "speechSynthesis" in window, () => false);
  const [reading, setReading] = useState(startNow);

  useEffect(() => {
    if (!supported || !reading) return;
    speak(sentences, () => setReading(false));
    return () => speechSynthesis.cancel();
    // The sentences are read as they were when reading began.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported, reading]);

  if (!supported) return null;
  return (
    <Button look={reading ? "quiet" : "main"} className="w-full" onClick={() => setReading(!reading)}>
      {reading ? <Square aria-hidden size={18} fill="currentColor" /> : <Volume2 aria-hidden size={22} />}
      {reading ? "Stop reading" : "Read aloud"}
    </Button>
  );
}
