import "server-only";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { getDb, type Tx } from "@/db";
import {
  inventoryAdjustments,
  products,
  purchaseItems,
  purchases,
  saleItems,
  supplierPayments,
  suppliers,
  variants,
  variantStock,
} from "@/db/schema";
import { nameKey } from "@/lib/names";
import type { SupplierInput } from "@/lib/schemas";
import { AppError, notFound } from "./errors";

export type CatalogSize = { size: string; quantity: number; tracked: boolean; price: string | null; cost: string | null };
export type CatalogProduct = { id: string; name: string; sizes: CatalogSize[] };
export type CatalogSupplier = { id: string; name: string; phone: string; balance: string };
export type Catalog = { products: CatalogProduct[]; suppliers: CatalogSupplier[] };

/** Finds the product and size, creating them the first time they are used. */
export async function findOrCreateVariant(tx: Tx, name: string, size: string): Promise<string> {
  const [product] = await tx
    .insert(products)
    .values({ name, nameKey: nameKey(name) })
    // A no-op update, because "do nothing" would not return the existing row.
    .onConflictDoUpdate({ target: products.nameKey, set: { nameKey: sql`excluded.name_key` } })
    .returning({ id: products.id });
  const [variant] = await tx
    .insert(variants)
    .values({ productId: product.id, size })
    .onConflictDoUpdate({ target: [variants.productId, variants.size], set: { size: sql`excluded.size` } })
    .returning({ id: variants.id });
  return variant.id;
}

export async function findOrCreateSupplier(tx: Tx, supplier: { id: string } | { name: string }): Promise<string> {
  if ("id" in supplier) return supplier.id;
  const [row] = await tx
    .insert(suppliers)
    .values({ name: supplier.name, nameKey: nameKey(supplier.name) })
    .onConflictDoUpdate({ target: suppliers.nameKey, set: { nameKey: sql`excluded.name_key` } })
    .returning({ id: suppliers.id });
  return row.id;
}

/** Products with their sizes. Sizes left over from deleted entries are not shown. */
export async function listProducts(): Promise<CatalogProduct[]> {
  const rows = await getDb()
    .select({
      id: products.id,
      name: products.name,
      size: variants.size,
      price: variants.price,
      cost: variants.cost,
      quantity: variantStock.quantity,
      tracked: variantStock.tracked,
    })
    .from(products)
    .innerJoin(variants, eq(variants.productId, products.id))
    .innerJoin(variantStock, eq(variantStock.variantId, variants.id))
    .where(sql`${variantStock.tracked} = 1 or ${variantStock.quantity} <> 0`)
    // Best sellers first, so the usual products are the first suggestions.
    .orderBy(
      sql`(select count(*) from sale_items i join product_variants x on x.id = i.variant_id
           where x.product_id = ${products.id}) desc, lower(${products.name})`,
    );
  const byId = new Map<string, CatalogProduct>();
  for (const { id, name, size, price, cost, quantity, tracked } of rows) {
    const product = byId.get(id) ?? { id, name, sizes: [] };
    product.sizes.push({ size, quantity, tracked: tracked === 1, price, cost });
    byId.set(id, product);
  }
  const bySize = new Intl.Collator("en", { numeric: true });
  for (const product of byId.values()) product.sizes.sort((a, b) => bySize.compare(a.size, b.size));
  return [...byId.values()];
}

export async function listSuppliers(): Promise<CatalogSupplier[]> {
  const { rows } = await getDb().execute<CatalogSupplier>(sql`
    select s.id, s.name, s.phone, b.balance::text as balance
    from suppliers s join supplier_balances b on b.supplier_id = s.id
    order by b.balance desc, lower(s.name)`);
  return rows;
}

export async function getCatalog(): Promise<Catalog> {
  const [productList, supplierList] = await Promise.all([listProducts(), listSuppliers()]);
  return { products: productList, suppliers: supplierList };
}

export async function getSupplier(id: string) {
  const [row] = await getDb().select().from(suppliers).where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)));
  return row ?? null;
}

const nameTaken = () =>
  new AppError(409, "name_taken", "A supplier with this name already exists.", { field: "name" });

export async function createSupplier(input: SupplierInput): Promise<{ id: string }> {
  const [row] = await getDb()
    .insert(suppliers)
    .values({ ...input, nameKey: nameKey(input.name) })
    .onConflictDoNothing()
    .returning({ id: suppliers.id });
  if (!row) throw nameTaken();
  return row;
}

export async function updateSupplier(id: string, input: SupplierInput): Promise<void> {
  const key = nameKey(input.name);
  await getDb().transaction(async (tx) => {
    const [other] = await tx.select({ id: suppliers.id }).from(suppliers).where(eq(suppliers.nameKey, key));
    if (other && other.id !== id) throw nameTaken();
    const updated = await tx
      .update(suppliers)
      .set({ ...input, nameKey: key, updatedAt: new Date() })
      .where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)))
      .returning({ id: suppliers.id });
    if (updated.length === 0) throw notFound();
  });
}

/** Only a supplier without bills or payments can go, so no money ever loses its account. */
export async function deleteSupplier(id: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [supplier] = await tx
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)))
      .for("update");
    if (!supplier) throw notFound();
    const [bill] = await tx.select({ id: purchases.id }).from(purchases)
      .where(and(eq(purchases.supplierId, id), isNull(purchases.deletedAt))).limit(1);
    const [payment] = await tx.select({ id: supplierPayments.id }).from(supplierPayments)
      .where(and(eq(supplierPayments.supplierId, id), isNull(supplierPayments.deletedAt))).limit(1);
    if (bill || payment) {
      throw new AppError(409, "in_use", `${supplier.name} still has bills or payments. Delete those first.`);
    }
    await tx
      .update(suppliers)
      // Frees the name, in case the supplier is added again. A real key never has a "#".
      .set({ deletedAt: new Date(), nameKey: `${supplier.nameKey}#${id}` })
      .where(eq(suppliers.id, id));
  });
}

export async function renameProduct(id: string, name: string): Promise<void> {
  const key = nameKey(name);
  await getDb().transaction(async (tx) => {
    const [product] = await tx.select().from(products).where(eq(products.id, id)).for("update");
    if (!product) throw notFound();
    const [other] = await tx.select().from(products).where(and(eq(products.nameKey, key), ne(products.id, id))).for("update");
    if (other) {
      const [used] = await tx
        .select({ id: variants.id })
        .from(variants)
        .innerJoin(variantStock, eq(variantStock.variantId, variants.id))
        .where(and(eq(variants.productId, other.id), sql`(${variantStock.tracked} = 1 or ${variantStock.quantity} <> 0)`))
        .limit(1);
      if (used) throw new AppError(409, "name_taken", `${other.name} is already in your products.`, { field: "name" });
      // Left over from deleted entries and shown nowhere, so it can give up the name.
      await tx.update(products).set({ nameKey: `${other.nameKey}#${other.id}` }).where(eq(products.id, other.id));
    }
    await tx.update(products).set({ name, nameKey: key }).where(eq(products.id, id));
  });
}

/** Takes a wrongly added size out of the stock list. */
export async function removeStockItem(name: string, size: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    const [variant] = await tx
      .select({ id: variants.id })
      .from(variants)
      .innerJoin(products, eq(products.id, variants.productId))
      .where(and(eq(products.nameKey, nameKey(name)), eq(variants.size, size)))
      .for("update", { of: variants });
    if (!variant) throw notFound();
    const { rows } = await tx.execute<{ used: boolean }>(sql`select
      exists (select 1 from ${saleItems} i join sales h on h.id = i.sale_id
              where i.variant_id = ${variant.id} and h.deleted_at is null)
      or exists (select 1 from ${purchaseItems} i join purchases h on h.id = i.purchase_id
              where i.variant_id = ${variant.id} and h.deleted_at is null) as used`);
    if (rows[0].used) {
      throw new AppError(409, "in_use", "This has sales or bills, so it cannot be removed. Set the count to 0 instead.");
    }
    await tx.delete(inventoryAdjustments).where(eq(inventoryAdjustments.variantId, variant.id));
    await tx.update(variants).set({ price: null, cost: null }).where(eq(variants.id, variant.id));
  });
}
