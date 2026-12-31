import { randomUUID } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { today } from "@/lib/dates";
import { paymentSchema, purchaseSchema, saleSchema, stockSchema } from "@/lib/schemas";
import { createBackup, getLastBackup, restoreBackup } from "@/server/backup";
import { createSupplier, deleteSupplier, listProducts, listSuppliers, renameProduct, updateSupplier } from "@/server/catalog";
import { getDashboard } from "@/server/dashboard";
import { createExcel, getSheets } from "@/server/excel";
import { getLedger } from "@/server/ledger";
import { createPayment } from "@/server/payments";
import { createPurchase } from "@/server/purchases";
import { createSale, deleteSale, getSalesDay } from "@/server/sales";
import { adjustStock } from "@/server/stock";

const userId = randomUUID();

async function wipe() {
  const { rows } = await getDb().execute<{ name: string }>(sql`select current_database() as name`);
  if (rows[0].name !== "khata_test") throw new Error("Refusing to clear a database that is not the test one.");
  await getDb().execute(sql`truncate users, products, suppliers, sales, purchases, supplier_payments,
    inventory_adjustments cascade`);
  await getDb().insert(users).values({ id: userId, username: "owner", passwordHash: "secret-hash" });
}
beforeEach(wipe);

const sale = (extra: object = {}) =>
  saleSchema.parse({ id: randomUUID(), date: today(), product: "Jeans", size: "30", quantity: 2, amount: "750.50", ...extra });
const count = (quantity: number, extra: object = {}) =>
  stockSchema.parse({ id: randomUUID(), product: "Jeans", size: "30", reason: "count", quantity, ...extra });

async function fillShop() {
  const { id } = await createSupplier({ name: "Sharma Traders", phone: "98220 00000", openingBalance: "5000.00" });
  await adjustStock(count(5, { price: "400", cost: "250" }));
  await createPurchase(
    purchaseSchema.parse({
      id: randomUUID(), supplier: { id }, billNumber: "142", date: today(), total: "10000",
      items: [
        { product: "Jeans", size: "30", quantity: 20, amount: "6000" },
        { product: "Shirt", size: "12", quantity: 10, amount: "4000" },
      ],
    }),
  );
  await createPayment(paymentSchema.parse({ id: randomUUID(), supplierId: id, amount: "8000", method: "upi", date: today() }));
  await createSale(sale({ tagPrice: "449" }));
  await createSale(sale({ product: "Leggings", size: "", amount: "150" }));
  const removed = sale({ amount: "999" });
  await createSale(removed);
  await deleteSale(removed.id);
  return id;
}

/** Everything the shopkeeper can see. */
async function everything() {
  const suppliers = await listSuppliers();
  return {
    sheets: await getSheets(),
    home: await getDashboard(),
    ledgers: await Promise.all(suppliers.map((supplier) => getLedger(supplier.id, 100))),
  };
}

describe("backup", () => {
  it("brings back every figure after everything is lost", async () => {
    await fillShop();
    const before = await everything();
    const file = await createBackup(userId);
    await wipe();
    expect((await getSalesDay(today())).dayTotal).toBe("0.00");
    expect(await restoreBackup(file)).toEqual({ sales: 3, purchases: 1, payments: 1 });
    expect(await everything()).toEqual(before);
  });

  it("changes nothing when restored twice", async () => {
    await fillShop();
    const before = await everything();
    const file = await createBackup(userId);
    expect(await restoreBackup(file)).toEqual({ sales: 0, purchases: 0, payments: 0 });
    expect(await everything()).toEqual(before);
  });

  it("keeps newer entries and edits", async () => {
    const id = await fillShop();
    const file = await createBackup(userId);
    await createSale(sale({ amount: "100" }));
    await renameProduct((await listProducts()).find((item) => item.name === "Shirt")!.id, "Formal shirt");
    await deleteSupplier((await createSupplier({ name: "Mistake", phone: "", openingBalance: "0" })).id);
    await updateSupplier(id, { name: "Sharma and Sons", phone: "", openingBalance: "5000.00" });
    const before = await everything();
    await restoreBackup(file);
    expect(await everything()).toEqual(before);
  });

  it("joins a supplier and product that were entered again after the loss", async () => {
    await fillShop();
    const file = await createBackup(userId);
    await wipe();
    await createSupplier({ name: "sharma traders", phone: "", openingBalance: "5000.00" });
    await createSale(sale({ product: "jeans", quantity: 1, amount: "400" }));
    await restoreBackup(file);
    expect(await listSuppliers()).toMatchObject([{ balance: "7000.00" }]);
    expect((await getSalesDay(today())).dayTotal).toBe("1300.50");
    expect((await getSheets()).find((sheet) => sheet.name === "Stock")!.rows).toContainEqual(["jeans", "30", 22, null, null]);
  });

  it("does not contain the login", async () => {
    await fillShop();
    const text = gunzipSync(await createBackup(userId)).toString();
    expect(text).toContain("Sharma Traders");
    expect(text).not.toMatch(/secret-hash|password|owner/i);
  });

  it("refuses other files and leaves the records alone", async () => {
    await fillShop();
    const before = await everything();
    const good = JSON.parse(gunzipSync(await createBackup(userId)).toString());
    const files = [
      Buffer.from(""),
      Buffer.from("hello"),
      Buffer.from([0x1f, 0x8b, 1, 2, 3]),
      gzipSync('{"app":"something-else"}'),
      gzipSync(JSON.stringify({ ...good, variants: [], sales: [{ ...good.sales[0], id: randomUUID() }] })),
    ];
    for (const file of files) await expect(restoreBackup(file)).rejects.toMatchObject({ code: "not_a_backup" });
    expect(await everything()).toEqual(before);
    // Files from before tag prices and deleted suppliers must keep working.
    for (const entry of good.sales) for (const item of entry.items) delete item.tagPrice;
    for (const supplier of good.suppliers) delete supplier.deletedAt;
    for (const variant of good.variants) { delete variant.price; delete variant.cost; }
    for (const sale of good.sales) for (const item of sale.items) delete item.cost;
    // A phone may unpack the file by itself.
    await wipe();
    expect(await restoreBackup(Buffer.from(JSON.stringify(good)))).toMatchObject({ sales: 3 });
  });
});

it("reminds only when entries have waited over a week", async () => {
  expect((await getDashboard()).backupDue).toBe(false);
  await createSale(sale());
  expect((await getDashboard()).backupDue).toBe(false);
  await getDb().execute(sql`update sales set created_at = now() - interval '8 days'`);
  expect((await getDashboard()).backupDue).toBe(true);
  expect(await getLastBackup(userId)).toBeNull();
  await createBackup(userId);
  expect((await getDashboard()).backupDue).toBe(false);
  expect(await getLastBackup(userId)).toBeInstanceOf(Date);
});

it("writes an Excel file with every sheet", async () => {
  await fillShop();
  const sheets = await getSheets();
  expect(sheets.map((sheet) => [sheet.name, sheet.rows.length])).toEqual([
    ["Sales", 2], ["Suppliers", 1], ["Bills", 1], ["Bill items", 2], ["Payments", 1], ["Stock", 3],
  ]);
  expect(sheets[1].rows).toEqual([["Sharma Traders", "98220 00000", 5000, 10000, 8000, 7000]]);
  expect(sheets[5].rows).toContainEqual(["Jeans", "30", 23, 400, 250]);
  const file = await createExcel();
  expect([...file.slice(0, 2)]).toEqual([0x50, 0x4b]);
});
