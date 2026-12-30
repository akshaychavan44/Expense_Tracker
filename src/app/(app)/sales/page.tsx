import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/button-class";
import { EntryRow, pieces, Rows, withSize } from "@/components/rows";
import { Empty, PageHeader } from "@/components/ui";
import { addDays, formatDay, formatMonth, formatTime, isDay, today } from "@/lib/dates";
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
      <PageHeader title="Sales" action={<Link href="/sales/new" className={buttonClass()}><Plus aria-hidden size={20} /> Add</Link>} />
      <div className="mb-4 flex items-center justify-between">
        <Link href={`/sales?day=${addDays(day, -1)}`} aria-label="Previous day" className={arrow}><ChevronLeft aria-hidden size={22} /></Link>
        <p className="text-lg font-semibold">{formatDay(day)}</p>
        {day < now ? (
          <Link href={`/sales?day=${addDays(day, 1)}`} aria-label="Next day" className={arrow}><ChevronRight aria-hidden size={22} /></Link>
        ) : (
          <span className="size-12" />
        )}
      </div>
      <dl className="mb-6 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-sale-tint px-4 py-3.5">
          <dt className="text-sale">Day total</dt>
          <dd className="money mt-0.5 text-3xl">{formatRupees(dayTotal)}</dd>
        </div>
        <div className="rounded-2xl bg-white px-4 py-3.5">
          <dt className="text-muted">{formatMonth(day)}</dt>
          <dd className="money mt-0.5 text-3xl">{formatRupees(monthTotal)}</dd>
        </div>
      </dl>
      {sales.length === 0 ? (
        <Empty>No sales on this day.</Empty>
      ) : (
        <Rows>
          {sales.map((sale) => (
            <EntryRow key={sale.id} kind="sale" href={`/sales/${sale.id}`} title={withSize(sale.product, sale.size)} detail={`${pieces(sale.quantity)}, ${formatTime(sale.createdAt)}`} amount={sale.amount} />
          ))}
        </Rows>
      )}
    </>
  );
}
