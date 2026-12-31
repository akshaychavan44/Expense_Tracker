"use client";

import { Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { LESSONS, type Lesson } from "@/lib/guide";
import { buttonClass } from "./button-class";
import { GuideScene } from "./guide-scenes";
import { useTranslate } from "./language";
import { canSay, say, stopSaying } from "./say";
import { Button, PageHeader } from "./ui";

const never = () => () => {};

/** Shows a lesson one step at a time and says each step. Nothing in it is saved. */
export function GuidePlayer({ lesson }: { lesson: Lesson }) {
  const t = useTranslate();
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [sound, setSound] = useState(true);
  const supported = useSyncExternalStore(never, canSay, () => false);

  const { scene, text, button } = lesson.steps[index];
  const words = t(text, button ? { button: t(button) } : {});
  const last = index === lesson.steps.length - 1;
  const following = LESSONS[LESSONS.findIndex(({ id }) => id === lesson.id) + 1];
  const after = following ? `/guide/${following.id}` : "/";

  useEffect(() => {
    if (!supported || !sound) return;
    say([words], t.language, () => {});
    return stopSaying;
  }, [supported, sound, words, t]);

  return (
    <>
      <PageHeader
        title={lesson.title}
        back="/guide"
        action={supported && (
          <button type="button" aria-label={t("Sound")} aria-pressed={sound} onClick={() => setSound(!sound)} className="grid size-12 shrink-0 place-items-center rounded-full bg-white hover:bg-sky-tint active:bg-sky-tint">
            {sound ? <Volume2 aria-hidden size={22} /> : <VolumeX aria-hidden size={22} />}
          </button>
        )}
      />
      <p className="meta text-muted">{t("Step {n} of {total}", { n: index + 1, total: lesson.steps.length })}</p>
      <div aria-hidden className="mt-2 flex gap-1.5">
        {lesson.steps.map((step, i) => <span key={step.scene} className={`h-1.5 grow rounded-full ${i <= index ? "bg-ink" : "bg-line"}`} />)}
      </div>
      <p aria-live="polite" className="mt-4 min-h-14 text-xl leading-snug font-semibold text-pretty">{words}</p>
      <div className="mt-4 flex min-h-68 flex-col justify-center rounded-[28px] bg-white px-5 py-6">
        <GuideScene key={scene} name={scene} button={button} onTap={() => (last ? router.push(after) : setIndex(index + 1))} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {index > 0 ? <Button look="quiet" onClick={() => setIndex(index - 1)}>Back</Button> : <Link href="/guide" className={buttonClass("quiet")}>{t("Back")}</Link>}
        {last ? <Link href={after} className={buttonClass()}>{t(following ? "Next lesson" : "Done")}</Link> : <Button onClick={() => setIndex(index + 1)}>Next</Button>}
      </div>
    </>
  );
}
