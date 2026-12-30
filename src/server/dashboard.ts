import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { today } from "@/lib/dates";

export type Activity = {
  id: string;
  kind: "sale" | "purchase" | "payment";
  title: string;
  detail: string;
  quantity: number;
  amount: string;
  date: string;
};

/** Entries may wait this long for a backup before the home screen mentions it. */
const BACKUP_DAYS = 7;

export async function getDashboard() {
  const db = getDb();
  const [totals, activity] = await Promise.all([
    db.execute<{ sold: string; soldPieces: number; owed: string; owedTo: number; stock: number; backupDue: boolean }>(sql`
      select
        (select coalesce(sum(i.amount), 0)::numeric(12,2)::text from sales s join sale_items i on i.sale_id = s.id
          where s.sale_date = ${today()} and s.deleted_at is null) as sold,
        (select coalesce(sum(i.quantity), 0)::int from sales s join sale_items i on i.sale_id = s.id
          where s.sale_date = ${today()} and s.deleted_at is null) as "soldPieces",
        -- An advance paid to one supplier does not reduce what is owed to another.
        (select coalesce(sum(greatest(balance, 0)), 0)::numeric(12,2)::text from supplier_balances) as owed,
        (select count(*)::int from supplier_balances where balance > 0) as "owedTo",
        (select coalesce(sum(greatest(quantity, 0)), 0)::int from variant_stock where tracked = 1) as stock,
        exists (
          select 1 from (
            select created_at from sales union all select created_at from purchases
            union all select created_at from supplier_payments
          ) entries
          where created_at < now() - ${BACKUP_DAYS} * interval '1 day'
            and created_at > coalesce((select max(last_backup_at) from users), '-infinity')
        ) as "backupDue"`),
    db.execute<Activity>(sql`
      select id, kind, title, detail, quantity, amount::text as amount, day::text as date from (
        (select s.id, 'sale' as kind, p.name as title, v.size as detail, i.quantity, i.amount,
                s.sale_date as day, s.created_at
         from sales s join sale_items i on i.sale_id = s.id
         join product_variants v on v.id = i.variant_id join products p on p.id = v.product_id
         where s.deleted_at is null order by s.created_at desc limit 8)
        union all
        (select b.id, 'purchase', s.name, b.bill_number,
                (select coalesce(sum(quantity), 0)::int from purchase_items where purchase_id = b.id),
                b.total_amount, b.purchase_date, b.created_at
         from purchases b join suppliers s on s.id = b.supplier_id
         where b.deleted_at is null order by b.created_at desc limit 8)
        union all
        (select y.id, 'payment', s.name, y.method::text, 0, y.amount, y.payment_date, y.created_at
         from supplier_payments y join suppliers s on s.id = y.supplier_id
         where y.deleted_at is null order by y.created_at desc limit 8)
      ) recent order by created_at desc limit 8`),
  ]);
  return { ...totals.rows[0], activity: activity.rows };
}
