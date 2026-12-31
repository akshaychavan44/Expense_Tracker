import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, type Tx } from "@/db";
import { inventoryAdjustments, saleItems, variants, variantStock } from "@/db/schema";
import type { StockInput } from "@/lib/schemas";
import { findOrCreateVariant } from "./catalog";

export async function adjustStock(input: StockInput): Promise<void> {
  await adjustStocks([input]);
}

/** Saves all of them or, if anything goes wrong, none. */
export async function adjustStocks(inputs: StockInput[]): Promise<void> {
  await getDb().transaction(async (tx) => {
    for (const input of inputs) await adjustOne(tx, input);
  });
}

async function adjustOne(tx: Tx, input: StockInput): Promise<void> {
  const variantId = await findOrCreateVariant(tx, input.product, input.size);
  await tx.select({ id: variants.id }).from(variants).where(eq(variants.id, variantId)).for("update");
  const [repeat] = await tx
    .select({ id: inventoryAdjustments.id })
    .from(inventoryAdjustments)
    .where(eq(inventoryAdjustments.id, input.id));
  if (repeat) return;

  if (input.price !== undefined) await tx.update(variants).set({ price: input.price }).where(eq(variants.id, variantId));
  if (input.cost !== undefined) {
    const [before] = await tx.select({ cost: variants.cost }).from(variants).where(eq(variants.id, variantId));
    // Past sales without a cost take the first one that is known, and keep it when the cost changes again.
    await tx
      .update(saleItems)
      .set({ cost: before.cost ?? input.cost })
      .where(and(eq(saleItems.variantId, variantId), isNull(saleItems.cost)));
    await tx.update(variants).set({ cost: input.cost }).where(eq(variants.id, variantId));
  }
  if (input.quantity === null) return;

  let quantityChange = -input.quantity;
  if (input.reason === "count" || input.reason === "added") {
    const [stock] = await tx.select().from(variantStock).where(eq(variantStock.variantId, variantId));
    // Without a count to add to, the pieces added are the first count.
    const known = stock.tracked === 1 && stock.quantity >= 0;
    quantityChange = input.reason === "added" && known ? input.quantity : input.quantity - stock.quantity;
  }
  await tx
    .insert(inventoryAdjustments)
    .values({ id: input.id, variantId, quantityChange, reason: input.reason === "added" ? "count" : input.reason });
}
