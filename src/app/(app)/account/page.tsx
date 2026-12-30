import { ChevronRight, DatabaseBackup } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/auth-forms";
import { EmailForm } from "@/components/email-form";
import { LanguageChoice } from "@/components/language";
import { VoiceNote } from "@/components/voice-note";
import { PasswordForm } from "@/components/password-form";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUser();
  const t = await getTranslate();
  return (
    <>
      <PageHeader title="Account" back="/" />
      <p className="mb-6 text-lg">{t("Logged in as")} <strong className="font-semibold">{user.username}</strong></p>
      <section className="mb-10 space-y-3">
        <h2 className="display text-2xl">{t("Language")}</h2>
        <LanguageChoice />
        <p className="text-muted">{t("For the screen, for speaking and for reading aloud.")}</p>
        <VoiceNote />
      </section>
      <Link href="/backup" className="mb-10 flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 text-lg font-semibold hover:bg-sky-tint active:bg-sky-tint">
        <DatabaseBackup aria-hidden size={24} strokeWidth={1.75} className="text-ink" />
        <span className="grow">{t("Backup and Excel")}</span>
        <ChevronRight aria-hidden size={20} className="text-muted" />
      </Link>
      <section className="mb-10">
        <h2 className="display mb-4 text-2xl">{t("Change email")}</h2>
        <EmailForm />
      </section>
      <section className="mb-10">
        <h2 className="display mb-4 text-2xl">{t("Change password")}</h2>
        <PasswordForm username={user.username} />
      </section>
      <LogoutButton />
    </>
  );
}
