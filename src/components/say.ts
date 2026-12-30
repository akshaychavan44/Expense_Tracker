"use client";

import { SPEECH_CODES, type Language } from "@/lib/language";

export const canSay = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Changes with every new text and every stop, so an old one can no longer start or report. */
let turn = 0;
/** Chrome forgets an utterance nobody holds on to, and then never says that it ended. */
let held: SpeechSynthesisUtterance[] = [];

export function stopSaying() {
  turn++;
  held = [];
  if (canSay()) speechSynthesis.cancel();
}

/** Chrome fills its list of voices only after it was asked for the first time. */
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const voices = speechSynthesis.getVoices();
  if (voices.length > 0) return Promise.resolve(voices);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      speechSynthesis.removeEventListener("voiceschanged", done);
      resolve(speechSynthesis.getVoices());
    };
    const timer = setTimeout(done, 600);
    speechSynthesis.addEventListener("voiceschanged", done);
  });
}

/** Marathi can also be read by a Hindi voice, which uses the same letters. */
const ACCEPTED: Record<Language, string[]> = { en: ["en-in", "en"], mr: ["mr", "hi"] };

function bestVoice(voices: SpeechSynthesisVoice[], language: Language) {
  for (const code of ACCEPTED[language]) {
    const fitting = voices.filter((voice) => voice.lang.replace("_", "-").toLowerCase().startsWith(code));
    if (fitting.length > 0) return fitting.find((voice) => /natural|neural|google/i.test(voice.name)) ?? fitting[0];
  }
}

/** False when this device surely cannot read the language aloud. */
export async function hasVoice(language: Language): Promise<boolean> {
  if (!canSay()) return false;
  const voices = await loadVoices();
  return voices.length === 0 || bestVoice(voices, language) !== undefined;
}

/** Reads sentences aloud. Queued one by one: Chrome cuts off a single long one part-way. */
export async function say(sentences: readonly string[], language: Language, onDone: () => void) {
  stopSaying();
  const mine = turn;
  const finish = () => {
    if (turn !== mine) return;
    turn++;
    held = [];
    onDone();
  };
  const voices = await loadVoices();
  if (turn !== mine) return;
  const voice = bestVoice(voices, language);
  // An English voice skips Marathi letters without a sound, so it is not tried.
  if (sentences.length === 0 || (voices.length > 0 && !voice)) return finish();
  held = sentences.map((sentence, index) => {
    const utterance = new SpeechSynthesisUtterance(sentence);
    utterance.lang = voice?.lang.replace("_", "-") ?? SPEECH_CODES[language];
    if (voice) utterance.voice = voice;
    utterance.rate = 0.95;
    if (index === sentences.length - 1) utterance.onend = finish;
    utterance.onerror = finish;
    return utterance;
  });
  held.forEach((utterance) => speechSynthesis.speak(utterance));
}
