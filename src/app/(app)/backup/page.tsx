import type { Metadata } from "next";
import { BackupButton, ExcelButton, RestoreButton } from "@/components/backup-tools";
import { PageHeader } from "@/components/ui";
import { formatDay, today } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { getLastBackup } from "@/server/backup";

export const metadata: Metadata = { title: "Backup" };

export default async function BackupPage() {
  const user = await requireUser();
  const last = await getLastBackup(user.id);
  return (
    <>
      <PageHeader title="Backup" back="/account" />
      <div className="space-y-10">
        <section>
          <p className="text-muted">Last backup</p>
          <p className="mb-4 text-3xl font-semibold tracking-tight">{last ? formatDay(today(last)) : "Never"}</p>
          <BackupButton />
          <p className="mt-3 text-muted">Then send the file to yourself on WhatsApp or email. A copy only on this phone is lost with the phone.</p>
        </section>
        <section>
          <h2 className="mb-1 text-xl font-semibold">Excel</h2>
          <p className="mb-4 text-muted">Sales, bills, payments, suppliers and stock, to read or print.</p>
          <ExcelButton />
        </section>
        <section>
          <h2 className="mb-1 text-xl font-semibold">Restore</h2>
          <p className="mb-4 text-muted">Adds back entries that are missing. It never changes or removes what is here.</p>
          <RestoreButton />
        </section>
      </div>
    </>
  );
}
