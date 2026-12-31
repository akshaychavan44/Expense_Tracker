import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BigMoney } from "@/components/big-money";
import { ProfitAmount, ProfitNote } from "@/components/profit";
import { Rows } from "@/components/rows";
import { Empty, PageHeader } from "@/components/ui";
import { addDays, formatDay, formatMonth, isDay, today } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { profitParts } from "@/lib/profit";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";
import { getProfit } from "@/server/profit";

export const metadata: Metadata = { title: "Profit" };

const arrow = "grid size-12 place-items-center rounded-full bg-white hover:bg-sky-tint active:bg-sky-tint";

/** Each day's profit, a month at a time. */
export default async function ProfitPage({ searchParams }: PageProps<"/profit">) {
  await requireUser();
  const t = await getTranslate();
  const now = today();
  const asked = (await searchParams).day;
  const day = typeof asked === "string" && isDay(asked) && asked <= now ? asked : now;
  const first = `${day.slice(0, 7)}-01`;
  const next = `${addDays(first, 31).slice(0, 7)}-01`;
  const { days, total } = await getProfit(first, addDays(next, -1));
  const month = total.profit === null ? null : profitParts(total.profit);
  return (
    <>
      <PageHeader title="Profit" back="/" />
      <div className="mb-4 flex items-center justify-between">
        <Link href={`/profit?day=${addDays(first, -1)}`} aria-label={t("Previous month")} className={arrow}><ChevronLeft aria-hidden size={22} /></Link>
        <p className="text-lg font-semibold">{formatMonth(day, t.language)}</p>
        {next <= now ? (
          <Link href={`/profit?day=${next}`} aria-label={t("Next month")} className={arrow}><ChevronRight aria-hidden size={22} /></Link>
        ) : (
          <span className="size-12" />
        )}
      </div>
      {days.length === 0 ? (
        <Empty>Nothing sold in this month.</Empty>
      ) : (
        <>
          <div className="rounded-[28px] bg-white px-5 py-6 text-center">
            <p className="font-semibold">{t(month?.loss ? "Loss" : "Profit")}</p>
            {month ? <BigMoney amount={month.amount} className="mt-2" /> : <p className="mt-1 text-purchase">{t("Cost price missing")}</p>}
            <p className="meta mt-3 text-muted">{t("{amount} sold", { amount: formatRupees(total.sold) })}</p>
          </div>
          {total.missing > 0 && <ProfitNote missing={total.missing} t={t} className="mt-3" />}
          <section className="mt-8">
            <h2 className="display mb-3 text-2xl">{t("Each day")}</h2>
            <Rows>
              {days.map((item) => (
                <li key={item.day}>
                  <Link href={`/summary?day=${item.day}`} className="flex min-h-18 items-center justify-between gap-4 px-4 py-3 hover:bg-sky-tint/50 active:bg-sky-tint">
                    <span className="min-w-0">
                      <span className="block text-lg leading-snug font-medium">{formatDay(item.day, t.language)}</span>
                      <span className="text-muted">{t("{amount} sold", { amount: formatRupees(item.sold) })}</span>
                    </span>
                    <ProfitAmount profit={item} t={t} className="shrink-0 text-xl" />
                  </Link>
                </li>
              ))}
            </Rows>
          </section>
          <p className="mt-4 text-center text-muted">{t("What customers paid, minus the cost price of the pieces sold. Rent and other expenses are not taken off.")}</p>
        </>
      )}
    </>
  );
}
