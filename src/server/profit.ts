import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import type { Profit } from "@/lib/profit";

const COST = sql`coalesce(i.cost_price, v.cost_price)`;

/** For a query over sale_items i and product_variants v. A line without a cost adds nothing to the profit, only to "missing". */
export const PROFIT = sql`sum(i.amount - ${COST} * i.quantity)::numeric(14,2)::text as profit,
  coalesce(sum(i.quantity) filter (where ${COST} is null), 0)::int as missing`;

export type ProfitDay = Profit & { day: string; sold: string };

/** Each day with sales, newest first, and all of them together. */
export async function getProfit(from: string, to: string): Promise<{ days: ProfitDay[]; total: Profit & { sold: string } }> {
  const { rows } = await getDb().execute<Omit<ProfitDay, "day"> & { day: string | null }>(sql`
    select s.sale_date::text as day, coalesce(sum(i.amount), 0)::numeric(14,2)::text as sold, ${PROFIT}
    from sales s join sale_items i on i.sale_id = s.id join product_variants v on v.id = i.variant_id
    where s.deleted_at is null and s.sale_date between ${from} and ${to}
    group by rollup (s.sale_date) order by s.sale_date desc nulls first`);
  const [{ sold, profit, missing }, ...days] = rows; // The first row is the total, also when nothing was sold.
  return { days: days as ProfitDay[], total: { sold, profit, missing } };
}
