import "server-only";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { asc, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Tx } from "@/db";
import {
  inventoryAdjustments,
  products,
  purchaseItems,
  purchases,
  saleItems,
  sales,
  supplierPayments,
  suppliers,
  users,
  variants,
} from "@/db/schema";
import { isDay } from "@/lib/dates";
import { AppError } from "./errors";

const APP = "khade-khata";
const VERSION = 1;
/** Far above any real shop's records. Stops a small crafted file from filling the memory. */
const MAX_BYTES = 256 * 1024 * 1024;

const id = z.uuid();
const when = z.coerce.date();
const day = z.string().refine(isDay);
const money = z.string().regex(/^-?\d{1,10}\.\d{2}$/);
const pieces = z.number().int().positive();
const lifetime = { createdAt: when, updatedAt: when, deletedAt: when.nullable() };

const backupSchema = z.object({
  app: z.literal(APP),
  version: z.literal(VERSION),
  products: z.array(z.object({ id, name: z.string(), nameKey: z.string().min(1), createdAt: when })),
  variants: z.array(z.object({ id, productId: id, size: z.string(), price: money.nullable().default(null), cost: money.nullable().default(null), createdAt: when })),
  suppliers: z.array(
    z.object({
      id,
      name: z.string(),
      nameKey: z.string().min(1),
      phone: z.string(),
      openingBalance: money,
      createdAt: when,
      updatedAt: when,
      // Files made before suppliers could be deleted, or prices noted, lack these.
      deletedAt: when.nullable().default(null),
    }),
  ),
  sales: z.array(
    z.object({
      id,
      saleDate: day,
      ...lifetime,
      items: z.array(z.object({ variantId: id, quantity: pieces, amount: money, tagPrice: money.nullable().default(null), cost: money.nullable().default(null) })),
    }),
  ),
  purchases: z.array(
    z.object({
      id,
      supplierId: id,
      billNumber: z.string(),
      purchaseDate: day,
      totalAmount: money,
      ...lifetime,
      items: z.array(z.object({ variantId: id, position: z.number().int(), quantity: pieces, amount: money })),
    }),
  ),
  payments: z.array(
    z.object({
      id,
      supplierId: id,
      amount: money,
      method: z.enum(["cash", "upi", "bank"]),
      paymentDate: day,
      ...lifetime,
    }),
  ),
  adjustments: z.array(
    z.object({
      id,
      variantId: id,
      quantityChange: z.number().int(),
      reason: z.enum(["count", "damaged", "returned"]),
      createdAt: when,
    }),
  ),
});
type Backup = z.output<typeof backupSchema>;

function groupBy<T, K>(rows: T[], key: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

/** Every record, deleted ones included. The login is left out: a lost file must not reveal it. */
export async function createBackup(userId: string): Promise<Uint8Array<ArrayBuffer>> {
  const startedAt = new Date();
  const db = getDb();
  const backup = await db.transaction(
    async (tx): Promise<Backup> => {
      const saleLines = groupBy(await tx.select().from(saleItems), (item) => item.saleId);
      const billLines = groupBy(
        await tx.select().from(purchaseItems).orderBy(asc(purchaseItems.position)),
        (item) => item.purchaseId,
      );
      return {
        app: APP,
        version: VERSION,
        products: await tx.select().from(products),
        variants: await tx.select().from(variants),
        suppliers: await tx.select().from(suppliers),
        sales: (await tx.select().from(sales)).map((sale) => ({
          ...sale,
          items: (saleLines.get(sale.id) ?? []).map(({ variantId, quantity, amount, tagPrice, cost }) => ({ variantId, quantity, amount, tagPrice, cost })),
        })),
        purchases: (await tx.select().from(purchases)).map((bill) => ({
          ...bill,
          items: (billLines.get(bill.id) ?? []).map(({ variantId, position, quantity, amount }) => ({ variantId, position, quantity, amount })),
        })),
        payments: await tx.select().from(supplierPayments),
        adjustments: await tx.select().from(inventoryAdjustments),
      };
    },
    // One frozen moment, so an entry saved meanwhile cannot end up half inside the file.
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
  const bytes = await promisify(gzip)(JSON.stringify(backup));
  await db.update(users).set({ lastBackupAt: startedAt }).where(sql`${users.id} = ${userId}`);
  return new Uint8Array(bytes);
}

const notABackup = () =>
  new AppError(400, "not_a_backup", "This is not a Khade Khata backup file. Choose a file that starts with khata-backup.");

async function readBackup(file: Uint8Array): Promise<Backup> {
  let text: string;
  try {
    // Some phones unpack the file on their own, so the plain text is accepted as well.
    const packed = file[0] === 0x1f && file[1] === 0x8b;
    const bytes = packed ? await promisify(gunzip)(file, { maxOutputLength: MAX_BYTES }) : Buffer.from(file);
    text = bytes.toString("utf8");
  } catch {
    throw notABackup();
  }
  let content: unknown;
  try {
    content = JSON.parse(text);
  } catch {
    throw notABackup();
  }
  const parsed = backupSchema.safeParse(content);
  if (!parsed.success) throw notABackup();
  return parsed.data;
}

/** PostgreSQL limits how much fits in one statement. */
const BATCH = 1000;
async function inBatches<T, R>(rows: T[], run: (batch: T[]) => Promise<R[]>): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < rows.length; i += BATCH) results.push(...(await run(rows.slice(i, i + BATCH))));
  return results;
}

/** Follows an id from the file to the record it stands for here. */
function lookup(ids: Map<string, string>, fromFile: string): string {
  const found = ids.get(fromFile);
  if (!found) throw notABackup(); // The file refers to something it does not contain.
  return found;
}

async function restoreProducts(tx: Tx, backup: Backup): Promise<Map<string, string>> {
  await inBatches(backup.products, (rows) =>
    tx.insert(products).values(rows).onConflictDoNothing().returning({ id: products.id }),
  );
  // The same product may have been entered again since, under a new id.
  // By id first: a product renamed since the backup is still the same product.
  const here = await tx.select().from(products);
  const known = new Set(here.map((row) => row.id));
  const productByKey = new Map(here.map((row) => [row.nameKey, row.id]));
  const productIds = new Map(backup.products.map((row) => [row.id, known.has(row.id) ? row.id : lookup(productByKey, row.nameKey)]));

  const rows = backup.variants.map((row) => ({ ...row, productId: lookup(productIds, row.productId) }));
  await inBatches(rows, (batch) =>
    tx.insert(variants).values(batch).onConflictDoNothing().returning({ id: variants.id }),
  );
  const variantByKey = new Map((await tx.select().from(variants)).map((row) => [`${row.productId}|${row.size}`, row.id]));
  return new Map(rows.map((row) => [row.id, lookup(variantByKey, `${row.productId}|${row.size}`)]));
}

async function restoreSuppliers(tx: Tx, backup: Backup): Promise<Map<string, string>> {
  await inBatches(backup.suppliers, (rows) =>
    tx.insert(suppliers).values(rows).onConflictDoNothing().returning({ id: suppliers.id }),
  );
  const here = await tx.select().from(suppliers);
  const known = new Set(here.map((row) => row.id));
  const byKey = new Map(here.map((row) => [row.nameKey, row.id]));
  // By id first: a supplier renamed since the backup is still the same supplier.
  return new Map(backup.suppliers.map((row) => [row.id, known.has(row.id) ? row.id : lookup(byKey, row.nameKey)]));
}

export type Restored = { sales: number; purchases: number; payments: number };

/**
 * Adds back whatever is missing. Records that are already here are never changed or
 * removed, so restoring twice, or restoring an old file, can do no harm.
 */
export async function restoreBackup(file: Uint8Array): Promise<Restored> {
  const backup = await readBackup(file);
  return getDb().transaction(async (tx) => {
    const variantIds = await restoreProducts(tx, backup);
    const supplierIds = await restoreSuppliers(tx, backup);

    const newSales = new Set(
      (
        await inBatches(backup.sales, (batch) =>
          tx
            .insert(sales)
            .values(batch.map(({ id, saleDate, createdAt, updatedAt, deletedAt }) => ({ id, saleDate, createdAt, updatedAt, deletedAt })))
            .onConflictDoNothing()
            .returning({ id: sales.id }),
        )
      ).map((row) => row.id),
    );
    const saleLines = backup.sales
      .filter((sale) => newSales.has(sale.id))
      .flatMap((sale) => sale.items.map((item) => ({ ...item, saleId: sale.id, variantId: lookup(variantIds, item.variantId) })));
    await inBatches(saleLines, (batch) => tx.insert(saleItems).values(batch).returning({ id: saleItems.id }));

    const newBills = new Set(
      (
        await inBatches(backup.purchases, (batch) =>
          tx
            .insert(purchases)
            .values(
              batch.map(({ id, supplierId, billNumber, purchaseDate, totalAmount, createdAt, updatedAt, deletedAt }) => ({
                id, billNumber, purchaseDate, totalAmount, createdAt, updatedAt, deletedAt,
                supplierId: lookup(supplierIds, supplierId),
              })),
            )
            .onConflictDoNothing()
            .returning({ id: purchases.id }),
        )
      ).map((row) => row.id),
    );
    const billLines = backup.purchases
      .filter((bill) => newBills.has(bill.id))
      .flatMap((bill) => bill.items.map((item) => ({ ...item, purchaseId: bill.id, variantId: lookup(variantIds, item.variantId) })));
    await inBatches(billLines, (batch) => tx.insert(purchaseItems).values(batch).returning({ id: purchaseItems.id }));

    const newPayments = await inBatches(
      backup.payments.map((row) => ({ ...row, supplierId: lookup(supplierIds, row.supplierId) })),
      (batch) => tx.insert(supplierPayments).values(batch).onConflictDoNothing().returning({ id: supplierPayments.id }),
    );
    await inBatches(
      backup.adjustments.map((row) => ({ ...row, variantId: lookup(variantIds, row.variantId) })),
      (batch) => tx.insert(inventoryAdjustments).values(batch).onConflictDoNothing().returning({ id: inventoryAdjustments.id }),
    );
    return { sales: newSales.size, purchases: newBills.size, payments: newPayments.length };
  });
}

export async function getLastBackup(userId: string): Promise<Date | null> {
  const [row] = await getDb()
    .select({ at: users.lastBackupAt })
    .from(users)
    .where(sql`${users.id} = ${userId}`);
  return row?.at ?? null;
}
