"use client";

export const canSay = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Reads sentences aloud. Queued one by one: Chrome cuts off a single long one part-way. */
export function say(sentences: readonly string[], onDone: () => void) {
  const voice = speechSynthesis.getVoices().find((item) => item.lang.replace("_", "-") === "en-IN");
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
