import { ChevronRight, DatabaseBackup } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/auth-forms";
import { PasswordForm } from "@/components/password-form";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Account" back="/" />
      <p className="mb-6 text-lg">Logged in as <strong className="font-semibold">{user.username}</strong></p>
      <Link href="/backup" className="mb-10 flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 text-lg font-semibold hover:bg-sky-tint active:bg-sky-tint">
        <DatabaseBackup aria-hidden size={24} strokeWidth={1.75} className="text-ink" />
        <span className="grow">Backup and Excel</span>
        <ChevronRight aria-hidden size={20} className="text-muted" />
      </Link>
      <section className="mb-10">
        <h2 className="display mb-4 text-2xl">Change password</h2>
        <PasswordForm username={user.username} />
      </section>
      <LogoutButton />
    </>
  );
}
