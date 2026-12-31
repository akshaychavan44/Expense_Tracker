import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuidePlayer } from "@/components/guide-player";
import { LESSONS } from "@/lib/guide";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: "How to use" };

export default async function LessonPage({ params }: PageProps<"/guide/[lesson]">) {
  await requireUser();
  const { lesson: id } = await params;
  const lesson = LESSONS.find((item) => item.id === id);
  if (!lesson) notFound();
  return <GuidePlayer key={id} lesson={lesson} />;
}
