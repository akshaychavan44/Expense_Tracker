DROP VIEW "public"."supplier_balances";--> statement-breakpoint
ALTER TABLE "sale_items" ADD COLUMN "tag_price" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "suppliers" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
CREATE VIEW "public"."supplier_balances" AS (
  select s.id as supplier_id,
         coalesce(b.total, 0)::numeric(12,2) as purchased,
         coalesce(p.total, 0)::numeric(12,2) as paid,
         (s.opening_balance + coalesce(b.total, 0) - coalesce(p.total, 0))::numeric(12,2) as balance
  from suppliers s
  left join (select supplier_id, sum(total_amount) as total from purchases
             where deleted_at is null group by supplier_id) b on b.supplier_id = s.id
  left join (select supplier_id, sum(amount) as total from supplier_payments
             where deleted_at is null group by supplier_id) p on p.supplier_id = s.id
  where s.deleted_at is null
);