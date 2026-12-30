"use client";

import { useEffect, useState } from "react";
import { useTranslate } from "./language";
import { hasVoice } from "./say";

/** Without a voice for the chosen language the app can only show its questions. */
export function VoiceNote() {
  const t = useTranslate();
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let current = true;
    hasVoice(t.language).then((found) => current && setMissing(!found));
    return () => {
      current = false;
    };
  }, [t]);
  if (!missing) return null;
  return (
    <p className="rounded-xl bg-purchase-tint px-4 py-3">
      {t("This phone has no voice for this language, so questions are shown but not spoken. On Android, install it in Settings, under Text-to-speech.")}
    </p>
  );
}
