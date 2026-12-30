import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { inventoryAdjustments, variants, variantStock } from "@/db/schema";
import type { StockInput } from "@/lib/schemas";
import { findOrCreateVariant } from "./catalog";

export async function adjustStock(input: StockInput): Promise<void> {
  await getDb().transaction(async (tx) => {
    const variantId = await findOrCreateVariant(tx, input.product, input.size);
    await tx.select({ id: variants.id }).from(variants).where(eq(variants.id, variantId)).for("update");
    const [repeat] = await tx
      .select({ id: inventoryAdjustments.id })
      .from(inventoryAdjustments)
      .where(eq(inventoryAdjustments.id, input.id));
    if (repeat) return;

    if (input.price !== undefined) await tx.update(variants).set({ price: input.price }).where(eq(variants.id, variantId));
    if (input.quantity === null) return;

    let quantityChange = -input.quantity;
    if (input.reason === "count") {
      const [stock] = await tx.select().from(variantStock).where(eq(variantStock.variantId, variantId));
      quantityChange = input.quantity - stock.quantity;
    }
    await tx
      .insert(inventoryAdjustments)
      .values({ id: input.id, variantId, quantityChange, reason: input.reason });
  });
}
