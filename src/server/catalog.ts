import "server-only";
import { eq, sql } from "drizzle-orm";
import { getDb, type Tx } from "@/db";
import { products, suppliers, variants, variantStock } from "@/db/schema";
import { nameKey } from "@/lib/names";
import type { SupplierInput } from "@/lib/schemas";
import { AppError, notFound } from "./errors";

export type CatalogSize = { size: string; quantity: number; tracked: boolean };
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
  for (const { id, name, size, quantity, tracked } of rows) {
    const product = byId.get(id) ?? { id, name, sizes: [] };
    product.sizes.push({ size, quantity, tracked: tracked === 1 });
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
  const [row] = await getDb().select().from(suppliers).where(eq(suppliers.id, id));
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
      .where(eq(suppliers.id, id))
      .returning({ id: suppliers.id });
    if (updated.length === 0) throw notFound();
  });
}
