import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { getDb, type Tx } from "@/db";
import { products, purchaseItems, purchases, supplierPayments, variants } from "@/db/schema";
import type { PurchaseInput } from "@/lib/schemas";
import { changeBalances } from "./balance";
import { findOrCreateSupplier, findOrCreateVariant } from "./catalog";
import { notFound } from "./errors";

const live = (id: string) => and(eq(purchases.id, id), isNull(purchases.deletedAt));

async function insertItems(tx: Tx, purchaseId: string, items: PurchaseInput["items"]) {
  for (const [position, item] of items.entries()) {
    const variantId = await findOrCreateVariant(tx, item.product, item.size);
    await tx
      .insert(purchaseItems)
      .values({ purchaseId, variantId, position, quantity: item.quantity, amount: item.amount });
  }
}

export async function createPurchase(input: PurchaseInput): Promise<{ supplierId: string }> {
  return getDb().transaction(async (tx) => {
    const supplierId = await findOrCreateSupplier(tx, input.supplier);
    await changeBalances(tx, [supplierId], input.allowAdvance, async () => {
      const inserted = await tx
        .insert(purchases)
        .values({
          id: input.id,
          supplierId,
          billNumber: input.billNumber,
          purchaseDate: input.date,
          totalAmount: input.total,
        })
        .onConflictDoNothing()
        .returning({ id: purchases.id });
      if (inserted.length === 0) return; // A retry of a bill that is already saved.
      await insertItems(tx, input.id, input.items);
      if (input.paidNow) {
        await tx.insert(supplierPayments).values({
          id: input.paidNow.id,
          supplierId,
          amount: input.paidNow.amount,
          method: input.paidNow.method,
          paymentDate: input.date,
        });
      }
    });
    return { supplierId };
  });
}

export async function updatePurchase(id: string, input: PurchaseInput): Promise<{ supplierId: string }> {
  return getDb().transaction(async (tx) => {
    const [old] = await tx.select().from(purchases).where(live(id)).for("update");
    if (!old) throw notFound();
    const supplierId = await findOrCreateSupplier(tx, input.supplier);
    await changeBalances(tx, [old.supplierId, supplierId], input.allowAdvance, async () => {
      await tx
        .update(purchases)
        .set({
          supplierId,
          billNumber: input.billNumber,
          purchaseDate: input.date,
          totalAmount: input.total,
          updatedAt: new Date(),
        })
        .where(eq(purchases.id, id));
      await tx.delete(purchaseItems).where(eq(purchaseItems.purchaseId, id));
      await insertItems(tx, id, input.items);
    });
    return { supplierId };
  });
}

export async function deletePurchase(id: string, allowAdvance: boolean): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [old] = await tx.select().from(purchases).where(live(id)).for("update");
    if (!old) throw notFound();
    await changeBalances(tx, [old.supplierId], allowAdvance, async () => {
      await tx.update(purchases).set({ deletedAt: new Date() }).where(eq(purchases.id, id));
    });
  });
}

export async function getPurchase(id: string) {
  const db = getDb();
  const [[purchase], items] = await Promise.all([
    db.select().from(purchases).where(live(id)),
    db
      .select({
        product: products.name,
        size: variants.size,
        quantity: purchaseItems.quantity,
        amount: purchaseItems.amount,
      })
      .from(purchaseItems)
      .innerJoin(variants, eq(variants.id, purchaseItems.variantId))
      .innerJoin(products, eq(products.id, variants.productId))
      .where(eq(purchaseItems.purchaseId, id))
      .orderBy(asc(purchaseItems.position)),
  ]);
  return purchase ? { ...purchase, items } : null;
}

export type PurchaseRow = {
  id: string;
  supplier: string;
  billNumber: string;
  date: string;
  total: string;
  pieces: number;
};

export async function listPurchases(limit: number): Promise<PurchaseRow[]> {
  const { rows } = await getDb().execute<PurchaseRow>(sql`
    select b.id, s.name as supplier, b.bill_number as "billNumber", b.purchase_date::text as date,
           b.total_amount::text as total,
           (select coalesce(sum(quantity), 0)::int from purchase_items where purchase_id = b.id) as pieces
    from purchases b join suppliers s on s.id = b.supplier_id
    where b.deleted_at is null
    order by b.purchase_date desc, b.created_at desc
    limit ${limit}`);
  return rows;
}
