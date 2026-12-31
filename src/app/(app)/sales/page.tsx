import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/button-class";
import { CashMemo } from "@/components/cash-memo";
import { ProfitNote, ProfitRow } from "@/components/profit";
import { PageHeader } from "@/components/ui";
import { addDays, formatDay, formatMonth, isDay, today } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";
import { getProfit } from "@/server/profit";
import { getSalesDay } from "@/server/sales";

export const metadata: Metadata = { title: "Sales" };

const arrow = "grid size-12 place-items-center rounded-full bg-white hover:bg-sky-tint active:bg-sky-tint";

export default async function SalesPage({ searchParams }: PageProps<"/sales">) {
  await requireUser();
  const t = await getTranslate();
  const now = today();
  const asked = (await searchParams).day;
  const day = typeof asked === "string" && isDay(asked) && asked <= now ? asked : now;
  const [{ sales, dayTotal, monthTotal }, { total: profit }] = await Promise.all([getSalesDay(day), getProfit(day, day)]);
  return (
    <>
      <PageHeader title="Sales book" action={<Link href="/sales/new" className={buttonClass()}><Plus aria-hidden size={20} /> {t("Add")}</Link>} />
      <div className="mb-4 flex items-center justify-between">
        <Link href={`/sales?day=${addDays(day, -1)}`} aria-label={t("Previous day")} className={arrow}><ChevronLeft aria-hidden size={22} /></Link>
        <p className="text-lg font-semibold">{formatDay(day, t.language)}</p>
        {day < now ? (
          <Link href={`/sales?day=${addDays(day, 1)}`} aria-label={t("Next day")} className={arrow}><ChevronRight aria-hidden size={22} /></Link>
        ) : (
          <span className="size-12" />
        )}
      </div>
      <CashMemo day={day} sales={sales} total={dayTotal} />
      {sales.length > 0 && <ProfitRow profit={profit} day={day} t={t} className="mt-4" />}
      <p className="mt-3 flex items-baseline justify-between rounded-2xl bg-white px-4 py-3.5">
        <span className="text-muted">{t("Total for {month}", { month: formatMonth(day, t.language) })}</span>
        <span className="money text-xl">{formatRupees(monthTotal)}</span>
      </p>
      {profit.missing > 0 && <ProfitNote missing={profit.missing} t={t} className="mt-3" />}
      {sales.some((sale) => sale.rate === null) && (
        <Link href="/stock" className="mt-3 flex min-h-11 items-center justify-center text-center font-semibold underline underline-offset-4">{t("No rate on a line? Add its price in Stock.")}</Link>
      )}
      {sales.length > 0 && <p className="mt-3 text-center text-muted">{t("Tap a line to change or delete it.")}</p>}
    </>
  );
}
