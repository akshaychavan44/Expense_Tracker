import type { Metadata } from "next";
import { BigMoney } from "@/components/big-money";
import { ProfitNote, ProfitRow } from "@/components/profit";
import { ReadAloud } from "@/components/read-aloud";
import { Rows, withSize } from "@/components/rows";
import { Empty, PageHeader } from "@/components/ui";
import { addDays, formatDay, isDay, today } from "@/lib/dates";
import type { Translate } from "@/lib/language";
import { formatRupees } from "@/lib/money";
import { summarySentences } from "@/lib/summary";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";
import { listProducts } from "@/server/catalog";
import { getProfit } from "@/server/profit";
import { getSalesDay, getSoldItems } from "@/server/sales";

export const metadata: Metadata = { title: "Summary" };

function Left({ count, t }: { count: number | null; t: Translate }) {
  if (count === null) return <span className="shrink-0 font-medium text-purchase">{t("Not counted")}</span>;
  if (count === 0) return <span className="shrink-0 text-lg font-semibold text-danger">{t("Finished")}</span>;
  return (
    <span className="shrink-0 text-muted">
      <span className="money text-2xl text-ink">{count}</span> {t("left")}
    </span>
  );
}

export default async function SummaryPage({ searchParams }: PageProps<"/summary">) {
  await requireUser();
  const t = await getTranslate();
  const { day: asked, read } = await searchParams;
  const now = today();
  const day = typeof asked === "string" && isDay(asked) && asked <= now ? asked : now;
  const [items, { dayTotal }, products, { total: profit }] = await Promise.all([getSoldItems(day), getSalesDay(day), listProducts(), getProfit(day, day)]);

  const soldKeys = new Set(items.map((item) => `${item.product}|${item.size}`));
  const others = products
    .flatMap((product) => product.sizes.map((size) => ({ product: product.name, ...size })))
    .filter((item) => !soldKeys.has(`${item.product}|${item.size}`))
    .sort((a, b) => a.product.localeCompare(b.product));

  const name = formatDay(day, t.language);
  const near = day >= addDays(now, -1);
  const spokenDay = near ? name.toLowerCase() : t("on {day}", { day: name });
  return (
    <>
      <PageHeader title={near ? t(day === now ? "Today's summary" : "Yesterday's summary") : t("Summary, {day}", { day: name })} back="/" />
      <div className="mb-3 rounded-[28px] bg-white px-5 py-6 text-center">
        <p className="meta text-muted">{t("{n} pieces sold", { n: items.reduce((sum, item) => sum + item.sold, 0) })}</p>
        <BigMoney amount={dayTotal} className="mt-2" />
      </div>
      {items.length > 0 && <ProfitRow profit={profit} day={day} t={t} className="mb-3" />}
      {profit.missing > 0 && <ProfitNote missing={profit.missing} t={t} className="mb-3" />}
      <ReadAloud key={String(read)} sentences={summarySentences(spokenDay, items, dayTotal, profit, t)} startNow={read !== undefined} />

      <section className="mt-8">
        <h2 className="display mb-3 text-2xl">{t("Sold")}</h2>
        {items.length === 0 ? (
          <Empty>Nothing sold on this day.</Empty>
        ) : (
          <Rows>
            {items.map((item) => (
              <li key={`${item.product}|${item.size}`} className="flex min-h-18 items-center justify-between gap-4 px-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-lg leading-snug font-medium">{withSize(item.product, item.size, t)}</span>
                  <span className="text-muted">{t("{n} sold", { n: item.sold })}, {formatRupees(item.amount)}</span>
                </span>
                <Left t={t} count={item.left} />
              </li>
            ))}
          </Rows>
        )}
      </section>

      {others.length > 0 && (
        <section className="mt-8">
          <h2 className="display mb-3 text-2xl">{t("Other stock")}</h2>
          <Rows>
            {others.map((item) => (
              <li key={`${item.product}|${item.size}`} className="flex min-h-14 items-center justify-between gap-4 px-4 py-2">
                <span className="min-w-0 truncate text-lg">{withSize(item.product, item.size, t)}</span>
                <Left t={t} count={item.tracked && item.quantity >= 0 ? item.quantity : null} />
              </li>
            ))}
          </Rows>
        </section>
      )}
    </>
  );
}
