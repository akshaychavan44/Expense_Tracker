import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Rows } from "@/components/rows";
import { PageHeader } from "@/components/ui";
import { LESSONS } from "@/lib/guide";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";

export const metadata: Metadata = { title: "How to use" };

export default async function GuidePage() {
  await requireUser();
  const t = await getTranslate();
  return (
    <>
      <PageHeader title="How to use this app" back="/" />
      <p className="mb-4 text-lg text-muted">{t("Tap a lesson and follow the hand. It is only practice, nothing is saved.")}</p>
      <Rows>
        {LESSONS.map((lesson, index) => (
          <li key={lesson.id}>
            <Link href={`/guide/${lesson.id}`} className="flex min-h-18 items-center gap-4 px-4 py-3 hover:bg-sky-tint/50 active:bg-sky-tint">
              <span aria-hidden className="money grid size-10 shrink-0 place-items-center rounded-full bg-lime text-lg">{index + 1}</span>
              <span className="min-w-0 grow">
                <span className="block text-lg leading-snug font-semibold">{t(lesson.title)}</span>
                <span className="block text-muted">{t(lesson.about)}</span>
              </span>
              <ChevronRight aria-hidden size={20} className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </Rows>
    </>
  );
}
