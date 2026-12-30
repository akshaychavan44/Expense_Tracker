import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

export type LedgerRow = {
  id: string;
  kind: "purchase" | "payment";
  date: string;
  amount: string;
  /** What was owed right after this entry. */
  balance: string;
  billNumber: string;
  pieces: number;
  method: "cash" | "upi" | "bank" | null;
  /** Still unpaid on this bill. Payments clear the old balance first, then the oldest bill. */
  due: string | null;
};

/** One supplier's account, newest entry first. */
export async function getLedger(supplierId: string, limit: number): Promise<LedgerRow[]> {
  const { rows } = await getDb().execute<LedgerRow>(sql`
    with account as (
      select s.opening_balance as opening, b.paid
      from suppliers s join supplier_balances b on b.supplier_id = s.id
      where s.id = ${supplierId}
    ), entries as (
      select id, 'purchase' as kind, purchase_date as day, created_at, total_amount as amount,
             total_amount as change, bill_number, null::text as method
      from purchases where supplier_id = ${supplierId} and deleted_at is null
      union all
      select id, 'payment', payment_date, created_at, amount, -amount, '', method::text
      from supplier_payments where supplier_id = ${supplierId} and deleted_at is null
    ), running as (
      select e.*, a.opening + sum(change) over w as balance,
             a.opening + sum(change) filter (where kind = 'purchase') over w - a.paid as unpaid_so_far
      from entries e cross join account a
      -- On the same day a bill comes before the payment made for it.
      window w as (order by day, (kind = 'payment'), created_at, id)
    )
    select id, kind, day::text as date, amount::text as amount, balance::numeric(12,2)::text as balance,
           bill_number as "billNumber", method,
           case when kind = 'purchase' then
             (select coalesce(sum(quantity), 0)::int from purchase_items where purchase_id = running.id)
           else 0 end as pieces,
           case when kind = 'purchase' then
             least(greatest(unpaid_so_far, 0), amount)::numeric(12,2)::text end as due
    from running
    order by day desc, (kind = 'payment') desc, created_at desc, id desc
    limit ${limit}`);
  return rows;
}
