import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb, type Tx } from "@/db";
import { products, saleItems, sales, variants } from "@/db/schema";
import type { SaleInput } from "@/lib/schemas";
import type { SoldItem } from "@/lib/summary";
import { findOrCreateVariant } from "./catalog";
import { notFound } from "./errors";

export type SaleRow = {
  id: string;
  product: string;
  size: string;
  quantity: number;
  amount: string;
  /** Price of one piece: noted with the sale, or else the one in Stock. */
  rate: string | null;
  createdAt: string;
};

async function inStock(tx: Tx, variantId: string): Promise<{ price: string | null; cost: string | null }> {
  const [variant] = await tx.select({ price: variants.price, cost: variants.cost }).from(variants).where(eq(variants.id, variantId));
  return variant ?? { price: null, cost: null };
}

async function insertSale(tx: Tx, input: SaleInput): Promise<void> {
  // The id comes from the phone. A second tap or a network retry finds it already saved.
  const inserted = await tx
    .insert(sales)
    // The clock, not the transaction time, so sales saved together keep their order.
    .values({ id: input.id, saleDate: input.date, createdAt: sql`clock_timestamp()` })
    .onConflictDoNothing()
    .returning({ id: sales.id });
  if (inserted.length === 0) return;
  const variantId = await findOrCreateVariant(tx, input.product, input.size);
  // Kept with the sale, so a later price in Stock does not change the rate in the book.
  // The same goes for the cost and the profit.
  const { price, cost } = await inStock(tx, variantId);
  await tx
    .insert(saleItems)
    .values({ saleId: input.id, variantId, quantity: input.quantity, amount: input.amount, tagPrice: input.tagPrice ?? price, cost: input.cost ?? cost });
}

export async function createSale(input: SaleInput): Promise<void> {
  await createSales([input]);
}

/** Saves all of them or, if anything goes wrong, none. */
export async function createSales(inputs: SaleInput[]): Promise<void> {
  await getDb().transaction(async (tx) => {
    for (const input of inputs) await insertSale(tx, input);
  });
}

export async function updateSale(id: string, input: SaleInput): Promise<void> {
  await getDb().transaction(async (tx) => {
    const updated = await tx
      .update(sales)
      .set({ saleDate: input.date, updatedAt: new Date() })
      .where(and(eq(sales.id, id), isNull(sales.deletedAt)))
      .returning({ id: sales.id });
    if (updated.length === 0) throw notFound();
    const variantId = await findOrCreateVariant(tx, input.product, input.size);
    const [old] = await tx.select().from(saleItems).where(eq(saleItems.saleId, id));
    let tagPrice = input.tagPrice;
    // Corrected to another product or size: a rate that came from Stock must follow it.
    if (tagPrice && old.variantId !== variantId && tagPrice === old.tagPrice && tagPrice === (await inStock(tx, old.variantId)).price) {
      tagPrice = (await inStock(tx, variantId)).price;
    }
    // Not typed: the cost stays, unless this is now another product or size.
    const cost = input.cost !== undefined ? input.cost : old.variantId === variantId ? old.cost : (await inStock(tx, variantId)).cost;
    await tx
      .update(saleItems)
      .set({ variantId, quantity: input.quantity, amount: input.amount, tagPrice, cost })
      .where(eq(saleItems.saleId, id));
  });
}

export async function deleteSale(id: string): Promise<void> {
  const deleted = await getDb()
    .update(sales)
    .set({ deletedAt: new Date() })
    .where(and(eq(sales.id, id), isNull(sales.deletedAt)))
    .returning({ id: sales.id });
  if (deleted.length === 0) throw notFound();
}

export async function getSale(id: string) {
  const [row] = await getDb()
    .select({
      id: sales.id,
      date: sales.saleDate,
      product: products.name,
      size: variants.size,
      quantity: saleItems.quantity,
      amount: saleItems.amount,
      tagPrice: saleItems.tagPrice,
      cost: sql<string | null>`coalesce(${saleItems.cost}, ${variants.cost})`,
    })
    .from(sales)
    .innerJoin(saleItems, eq(saleItems.saleId, sales.id))
    .innerJoin(variants, eq(variants.id, saleItems.variantId))
    .innerJoin(products, eq(products.id, variants.productId))
    .where(and(eq(sales.id, id), isNull(sales.deletedAt)));
  return row ?? null;
}

/** What was sold on a day, per product and size, with the pieces left right now. */
export async function getSoldItems(day: string): Promise<SoldItem[]> {
  const { rows } = await getDb().execute<Omit<SoldItem, "left"> & { quantity: number; tracked: number }>(sql`
    select p.name as product, v.size, sum(i.quantity)::int as sold,
           sum(i.amount)::numeric(12,2)::text as amount, k.quantity, k.tracked
    from sales s
    join sale_items i on i.sale_id = s.id
    join product_variants v on v.id = i.variant_id
    join products p on p.id = v.product_id
    join variant_stock k on k.variant_id = v.id
    where s.sale_date = ${day} and s.deleted_at is null
    group by p.id, v.id, k.quantity, k.tracked
    order by sum(i.quantity) desc, lower(p.name), v.size`);
  return rows.map(({ quantity, tracked, ...item }) => ({
    ...item,
    left: tracked === 1 && quantity >= 0 ? quantity : null,
  }));
}

/** A day in the order it happened, like a page of the paper book. */
export async function getSalesDay(day: string) {
  const db = getDb();
  const [list, totals] = await Promise.all([
    db.execute<SaleRow>(sql`
      select s.id, p.name as product, v.size, i.quantity, i.amount::text as amount, coalesce(i.tag_price, v.price)::text as rate,
             to_char(s.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "createdAt"
      from sales s
      join sale_items i on i.sale_id = s.id
      join product_variants v on v.id = i.variant_id
      join products p on p.id = v.product_id
      where s.sale_date = ${day} and s.deleted_at is null
      order by s.created_at, s.id`),
    db.execute<{ day: string; month: string }>(sql`
      select coalesce(sum(i.amount) filter (where s.sale_date = ${day}), 0)::numeric(12,2)::text as day,
             coalesce(sum(i.amount), 0)::numeric(12,2)::text as month
      from sales s join sale_items i on i.sale_id = s.id
      where s.deleted_at is null
        and s.sale_date >= date_trunc('month', ${day}::date)
        and s.sale_date < date_trunc('month', ${day}::date) + interval '1 month'`),
  ]);
  return { sales: list.rows, dayTotal: totals.rows[0].day, monthTotal: totals.rows[0].month };
}
