"use client";

import { Mic } from "lucide-react";
import { useTranslate } from "./language";
import { useVoice } from "./voice";

/** On the home screen, selling and adding stock each have their own mic. */
export function SpeakButtons() {
  const t = useTranslate();
  const speak = useVoice();
  const button = "flex min-h-16 items-center justify-center gap-2 rounded-2xl px-3 text-lg leading-tight font-bold";
  return (
    <div className="mt-5 grid grid-cols-2 gap-3">
      <button type="button" onClick={() => speak("sale")} className={`${button} bg-lime hover:bg-lime-deep active:bg-lime-deep`}>
        <Mic aria-hidden size={22} className="shrink-0" /> {t("Sell")}
      </button>
      <button type="button" onClick={() => speak("stock")} className={`${button} bg-ink text-white hover:brightness-125 active:brightness-125`}>
        <Mic aria-hidden size={22} className="shrink-0" /> {t("Add to stock")}
      </button>
    </div>
  );
}
