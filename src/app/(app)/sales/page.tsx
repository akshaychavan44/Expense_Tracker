import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/button-class";
import { CashMemo } from "@/components/cash-memo";
import { PageHeader } from "@/components/ui";
import { addDays, formatDay, formatMonth, isDay, today } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { requireUser } from "@/server/auth";
import { getSalesDay } from "@/server/sales";

export const metadata: Metadata = { title: "Sales" };

const arrow = "grid size-12 place-items-center rounded-full bg-white hover:bg-denim-tint active:bg-denim-tint";

export default async function SalesPage({ searchParams }: PageProps<"/sales">) {
  await requireUser();
  const now = today();
  const asked = (await searchParams).day;
  const day = typeof asked === "string" && isDay(asked) && asked <= now ? asked : now;
  const { sales, dayTotal, monthTotal } = await getSalesDay(day);
  return (
    <>
      <PageHeader title="Sales book" action={<Link href="/sales/new" className={buttonClass()}><Plus aria-hidden size={20} /> Add</Link>} />
      <div className="mb-4 flex items-center justify-between">
        <Link href={`/sales?day=${addDays(day, -1)}`} aria-label="Previous day" className={arrow}><ChevronLeft aria-hidden size={22} /></Link>
        <p className="text-lg font-semibold">{formatDay(day)}</p>
        {day < now ? (
          <Link href={`/sales?day=${addDays(day, 1)}`} aria-label="Next day" className={arrow}><ChevronRight aria-hidden size={22} /></Link>
        ) : (
          <span className="size-12" />
        )}
      </div>
      <CashMemo day={day} sales={sales} total={dayTotal} />
      <p className="mt-4 flex items-baseline justify-between rounded-2xl bg-white px-4 py-3.5">
        <span className="text-muted">Total for {formatMonth(day)}</span>
        <span className="money text-xl">{formatRupees(monthTotal)}</span>
      </p>
      {sales.length > 0 && <p className="mt-3 text-center text-muted">Tap a line to change or delete it.</p>}
    </>
  );
}
