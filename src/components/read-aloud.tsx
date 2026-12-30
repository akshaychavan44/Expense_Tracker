"use client";

import { Square, Volume2 } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslate } from "./language";
import { canSay, say, stopSaying } from "./say";
import { Button } from "./ui";

const never = () => () => {};

export function ReadAloud({ sentences, startNow }: { sentences: readonly string[]; startNow: boolean }) {
  const { language } = useTranslate();
  const supported = useSyncExternalStore(never, canSay, () => false);
  const [reading, setReading] = useState(startNow);

  useEffect(() => {
    if (!supported || !reading) return;
    say(sentences, language, () => setReading(false));
    return stopSaying;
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
