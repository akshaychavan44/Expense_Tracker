import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { addDays, today } from "@/lib/dates";
import { paymentSchema, purchaseSchema, saleSchema, stockSchema } from "@/lib/schemas";
import { createSupplier, deleteSupplier, getSupplier, listProducts, listSuppliers, removeStockItem, renameProduct, updateSupplier } from "@/server/catalog";
import { getDashboard } from "@/server/dashboard";
import { getLedger } from "@/server/ledger";
import { createPayment, deletePayment, updatePayment } from "@/server/payments";
import { createPurchase, deletePurchase, getPurchase, updatePurchase } from "@/server/purchases";
import { createSale, deleteSale, getSalesDay, getSoldItems, updateSale } from "@/server/sales";
import { adjustStock, adjustStocks } from "@/server/stock";

beforeEach(async () => {
  const { rows } = await getDb().execute<{ name: string }>(sql`select current_database() as name`);
  if (rows[0].name !== "khata_test") throw new Error("Refusing to clear a database that is not the test one.");
  await getDb().execute(sql`truncate products, suppliers, sales, purchases, supplier_payments,
    inventory_adjustments restart identity cascade`);
});

const supplier = (name: string, openingBalance = "0") => createSupplier({ name, phone: "", openingBalance });
const balanceOf = async (id: string) => (await listSuppliers()).find((row) => row.id === id)!.balance;
const stockOf = async (product: string, size: string) =>
  (await listProducts()).find((row) => row.name === product)?.sizes.find((row) => row.size === size);

const bill = (supplierId: string, total: string, extra: object = {}) =>
  purchaseSchema.parse({
    id: randomUUID(), supplier: { id: supplierId }, billNumber: "", date: today(), total,
    items: [{ product: "Jeans", size: "30", quantity: 10, amount: total }], ...extra,
  });
const payment = (supplierId: string, amount: string, extra: object = {}) =>
  paymentSchema.parse({ id: randomUUID(), supplierId, amount, method: "cash", date: today(), ...extra });
const sale = (extra: object = {}) =>
  saleSchema.parse({ id: randomUUID(), date: today(), product: "Jeans", size: "30", quantity: 1, amount: "400", ...extra });
const count = (quantity: number, extra: object = {}) =>
  stockSchema.parse({ id: randomUUID(), product: "Jeans", size: "30", reason: "count", quantity, ...extra });

describe("supplier balance", () => {
  it("is previous balance + purchases - payments", async () => {
    const { id } = await supplier("Sharma", "5000");
    await createPurchase(bill(id, "10000"));
    await createPayment(payment(id, "8000"));
    expect(await balanceOf(id)).toBe("7000.00");
    await createSale(sale({ amount: "9999" }));
    expect(await balanceOf(id)).toBe("7000.00");
  });

  it("stays correct when entries are edited and deleted", async () => {
    const { id } = await supplier("Sharma");
    const other = await supplier("Patel");
    const first = bill(id, "1000");
    const paid = payment(id, "400.50");
    await createPurchase(first);
    await createPayment(paid);
    await updatePurchase(first.id, bill(id, "1500.25"));
    expect(await balanceOf(id)).toBe("1099.75");
    await updatePayment(paid.id, { ...paid, amount: "100.00" });
    expect(await balanceOf(id)).toBe("1400.25");
    await deletePayment(paid.id);
    expect(await balanceOf(id)).toBe("1500.25");
    await updatePurchase(first.id, bill(other.id, "1500.25"));
    expect([await balanceOf(id), await balanceOf(other.id)]).toEqual(["0.00", "1500.25"]);
    await deletePurchase(first.id, false);
    expect(await balanceOf(other.id)).toBe("0.00");
    await expect(deletePurchase(first.id, false)).rejects.toMatchObject({ status: 404 });
  });

  it("asks before paying more than is owed", async () => {
    const { id } = await supplier("Sharma", "500");
    const tooMuch = payment(id, "700");
    await expect(createPayment(tooMuch)).rejects.toMatchObject({ code: "advance", message: expect.stringContaining("₹200") });
    expect(await balanceOf(id)).toBe("500.00");
    await createPayment({ ...tooMuch, allowAdvance: true });
    expect(await balanceOf(id)).toBe("-200.00");
    // A new bill uses up the advance and needs no question.
    await createPurchase(bill(id, "150"));
    expect(await balanceOf(id)).toBe("-50.00");
  });

  it("asks before deleting a bill that was already paid", async () => {
    const { id } = await supplier("Sharma");
    const paidBill = bill(id, "1000", { paidNow: { id: randomUUID(), amount: "1000", method: "upi" } });
    await createPurchase(paidBill);
    expect(await balanceOf(id)).toBe("0.00");
    await expect(deletePurchase(paidBill.id, false)).rejects.toMatchObject({ code: "advance" });
    expect(await getPurchase(paidBill.id)).not.toBeNull();
    await deletePurchase(paidBill.id, true);
    expect(await balanceOf(id)).toBe("-1000.00");
  });

  it("does not let two payments at the same moment both clear the balance", async () => {
    const { id } = await supplier("Sharma", "1000");
    const results = await Promise.allSettled([createPayment(payment(id, "1000")), createPayment(payment(id, "1000"))]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await balanceOf(id)).toBe("0.00");
  });

  it("saves an entry once when it is sent twice", async () => {
    const { id } = await supplier("Sharma", "100");
    const twice = [bill(id, "1000"), payment(id, "300"), sale(), count(5)] as const;
    for (let i = 0; i < 2; i++) {
      await createPurchase(twice[0]);
      await createPayment(twice[1]);
      await createSale(twice[2]);
    }
    expect(await balanceOf(id)).toBe("800.00");
    expect((await getSalesDay(today())).dayTotal).toBe("400.00");
  });
});

describe("supplier account page", () => {
  it("shows the running balance and what is unpaid on each bill", async () => {
    const { id } = await supplier("Sharma", "500");
    const day = (offset: number) => addDays(today(), offset);
    await createPurchase(bill(id, "1000", { date: day(-3) }));
    await createPurchase(bill(id, "2000", { date: day(-2) }));
    await createPayment(payment(id, "1800", { date: day(-1) }));
    const ledger = await getLedger(id, 50);
    expect(ledger.map((row) => [row.kind, row.amount, row.balance, row.due])).toEqual([
      ["payment", "1800.00", "1700.00", null],
      ["purchase", "2000.00", "3500.00", "1700.00"],
      ["purchase", "1000.00", "1500.00", "0.00"],
    ]);
    expect(ledger[0].balance).toBe(await balanceOf(id));
  });

  it("creates a new supplier with their first bill, and refuses duplicate names", async () => {
    const { supplierId } = await createPurchase(bill("", "300", { supplier: { name: "Gupta Garments" } }));
    expect(await balanceOf(supplierId)).toBe("300.00");
    const again = await createPurchase(bill("", "200", { supplier: { name: "gupta garment" } }));
    expect(again.supplierId).toBe(supplierId);
    await expect(supplier("GUPTA GARMENTS")).rejects.toMatchObject({ code: "name_taken" });
    const patel = await supplier("Patel");
    await expect(updateSupplier(patel.id, { name: "Gupta Garments", phone: "", openingBalance: "0" })).rejects.toMatchObject({ code: "name_taken" });
  });
});

describe("stock", () => {
  it("counts each size separately: opening + purchases - sales - damaged", async () => {
    const { id } = await supplier("Sharma");
    await adjustStock(count(5));
    await createPurchase(bill(id, "2000"));
    await createSale(sale());
    await createSale(sale({ size: "32" }));
    await adjustStock(count(2, { reason: "damaged" }));
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 12, tracked: true });
    expect(await stockOf("Jeans", "32")).toMatchObject({ quantity: -1, tracked: false });
  });

  it("follows edits and deletes of sales", async () => {
    await adjustStock(count(10));
    const entry = sale({ quantity: 3 });
    await createSale(entry);
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 7 });
    await updateSale(entry.id, { ...entry, quantity: 1 });
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 9 });
    await deleteSale(entry.id);
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 10 });
  });

  it("sets the stock to what was counted, even after sales", async () => {
    await createSale(sale({ quantity: 4 }));
    await adjustStock(count(6));
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 6, tracked: true });
    const recount = count(8);
    await adjustStock(recount);
    await adjustStock(recount);
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 8 });
  });

  it("adds new pieces to what is there, or starts with them", async () => {
    await createSale(sale({ quantity: 4 }));
    await adjustStock(count(10, { reason: "added" }));
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 10, tracked: true });
    const more = count(5, { reason: "added", price: "400" });
    await adjustStocks([more, count(2, { size: "32", reason: "added" })]);
    await adjustStocks([more]);
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 15, price: "400.00" });
    expect(await stockOf("Jeans", "32")).toMatchObject({ quantity: 2, tracked: true });
    expect(() => count(0, { reason: "added" })).toThrow();
  });

  it("treats spelling variants as one product", async () => {
    await adjustStock(count(5, { product: "T-Shirt", size: "xl" }));
    await createSale(sale({ product: "t shirts", size: "XL" }));
    expect(await stockOf("T-Shirt", "XL")).toMatchObject({ quantity: 4 });
  });
});

describe("selling price", () => {
  it("is kept per size, and only changes when it is entered", async () => {
    await adjustStock(count(5, { price: "400" }));
    await adjustStock(count(3, { size: "32" }));
    await adjustStock(count(4));
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 4, price: "400.00" });
    expect(await stockOf("Jeans", "32")).toMatchObject({ quantity: 3, price: null });
  });

  it("changes or clears without a count, and leaves past sales alone", async () => {
    await adjustStock(count(5, { price: "400" }));
    await createSale(sale());
    const only = (price: string) => stockSchema.parse({ id: randomUUID(), product: "Jeans", size: "30", reason: "count", quantity: null, price });
    await adjustStock(only("450.50"));
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 4, price: "450.50" });
    expect((await getSalesDay(today())).dayTotal).toBe("400.00");
    await adjustStock(only(""));
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 4, price: null });
  });

  it("is kept apart from the cost price, which sales never use", async () => {
    await adjustStock(count(5, { reason: "added", cost: "200" }));
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 5, price: null, cost: "200.00" });
    await createSale(sale());
    expect((await getSalesDay(today())).sales[0]).toMatchObject({ rate: null, amount: "400.00" });
    await adjustStock(count(5, { price: "400" }));
    expect(await stockOf("Jeans", "30")).toMatchObject({ price: "400.00", cost: "200.00" });
    await adjustStock(stockSchema.parse({ id: randomUUID(), product: "Jeans", size: "30", reason: "count", quantity: null, cost: "220" }));
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 5, price: "400.00", cost: "220.00" });
  });

  it("refuses a wrong price, and an entry that changes nothing", () => {
    const parse = (extra: object) => stockSchema.safeParse({ id: randomUUID(), product: "Jeans", size: "30", reason: "count", quantity: null, ...extra }).success;
    expect(parse({ price: "400" })).toBe(true);
    expect(parse({})).toBe(false);
    expect(parse({ price: "0" })).toBe(false);
    expect(parse({ reason: "damaged", price: "400" })).toBe(false);
  });

  it("is the rate in the sales book, next to what the customer paid", async () => {
    const book = async () => (await getSalesDay(today())).sales.map((row) => [row.size, row.rate, row.amount]);
    const early = sale({ size: "32", quantity: 2, amount: "700" });
    await createSale(early);
    await adjustStock(count(5, { price: "400" }));
    const kept = sale({ amount: "300" });
    await createSale(kept);
    await createSale(sale({ amount: "350", tagPrice: "500" }));
    expect(await book()).toEqual([["32", null, "700.00"], ["30", "400.00", "300.00"], ["30", "500.00", "350.00"]]);
    // A price added later fills the gap, and a changed one leaves noted rates alone.
    await adjustStock(count(5, { size: "32", price: "450" }));
    await adjustStock(count(5, { price: "420" }));
    expect(await book()).toEqual([["32", "450.00", "700.00"], ["30", "400.00", "300.00"], ["30", "500.00", "350.00"]]);
  });

  it("follows a sale that is corrected to another size, but a typed rate stays", async () => {
    await adjustStock(count(5, { price: "400" }));
    await adjustStock(count(5, { size: "32", price: "450" }));
    const entry = sale();
    await createSale(entry);
    await updateSale(entry.id, { ...entry, size: "32", tagPrice: "400.00" });
    expect((await getSalesDay(today())).sales[0].rate).toBe("450.00");
    await updateSale(entry.id, { ...entry, size: "32", tagPrice: "500.00" });
    await updateSale(entry.id, { ...entry, size: "30", tagPrice: "500.00" });
    expect((await getSalesDay(today())).sales[0].rate).toBe("500.00");
  });

  it("goes away with a removed stock item", async () => {
    await adjustStock(count(5, { price: "400" }));
    await removeStockItem("Jeans", "30");
    await adjustStock(count(5));
    expect(await stockOf("Jeans", "30")).toMatchObject({ price: null });
  });
});

it("lists what was sold with the pieces left", async () => {
  await adjustStock(count(10));
  await createSale(sale({ quantity: 2, amount: "750" }));
  await createSale(sale({ amount: "400" }));
  await createSale(sale({ product: "Leggings", size: "", amount: "75" }));
  await createSale(sale({ size: "32", date: addDays(today(), -1) }));
  expect(await getSoldItems(today())).toEqual([
    { product: "Jeans", size: "30", sold: 3, amount: "1150.00", left: 7 },
    { product: "Leggings", size: "", sold: 1, amount: "75.00", left: null },
  ]);
});

it("adds up the day, the month and the home screen", async () => {
  const { id } = await supplier("Sharma", "100");
  const ahead = await supplier("Patel");
  await createPayment(payment(ahead.id, "60", { allowAdvance: true }));
  await createSale(sale({ quantity: 2, amount: "650.50" }));
  await createSale(sale({ amount: "100" }));
  await createSale(sale({ date: "2020-01-15", amount: "77" }));
  const removed = sale({ amount: "5000" });
  await createSale(removed);
  await deleteSale(removed.id);
  await createPurchase(bill(id, "900"));

  expect(await getSalesDay(today())).toMatchObject({ dayTotal: "750.50", monthTotal: "750.50" });
  expect(await getSalesDay("2020-01-31")).toMatchObject({ dayTotal: "0.00", monthTotal: "77.00" });
  const home = await getDashboard();
  expect(home).toMatchObject({ sold: "750.50", soldPieces: 3, owed: "1000.00", owedTo: 1, stock: 6 });
  expect(home.activity.map((row) => row.kind)).toEqual(["purchase", "sale", "sale", "sale", "payment"]);
});

describe("correcting suppliers and products", () => {
  it("deletes a supplier only when no money is attached", async () => {
    const { id } = await supplier("Sharma", "500");
    const entry = payment(id, "100");
    await createPayment(entry);
    await expect(deleteSupplier(id)).rejects.toMatchObject({ code: "in_use" });
    await deletePayment(entry.id);
    await deleteSupplier(id);
    expect(await listSuppliers()).toEqual([]);
    expect(await getSupplier(id)).toBeNull();
    expect((await getDashboard()).owed).toBe("0.00");
    await expect(createPayment(payment(id, "1"))).rejects.toMatchObject({ code: "no_supplier" });
    expect(await balanceOf((await supplier("Sharma", "70")).id)).toBe("70.00");
  });

  it("renames a product everywhere, but never onto another one", async () => {
    await createSale(sale({ product: "Genes" }));
    await createSale(sale({ product: "Shirt" }));
    const id = (await listProducts()).find((item) => item.name === "Genes")!.id;
    await expect(renameProduct(id, "shirts")).rejects.toMatchObject({ code: "name_taken" });
    const gone = sale({ product: "Jeans" });
    await createSale(gone);
    await deleteSale(gone.id);
    await renameProduct(id, "Jeans");
    expect((await getSalesDay(today())).sales.map((row) => row.product)).toEqual(["Jeans", "Shirt"]);
  });

  it("removes a wrong stock item, but not one with sales", async () => {
    await adjustStock(count(5, { product: "Mistake", size: "" }));
    await removeStockItem("mistake", "");
    expect(await stockOf("Mistake", "")).toBeUndefined();
    await adjustStock(count(5));
    await createSale(sale());
    await expect(removeStockItem("Jeans", "30")).rejects.toMatchObject({ code: "in_use" });
    expect(await stockOf("Jeans", "30")).toMatchObject({ quantity: 4 });
  });

  it("shows the tag price as the rate, and keeps the order of the day", async () => {
    const first = sale({ tagPrice: "500" });
    await createSale(first);
    await createSale(sale({ product: "Shirt", tagPrice: "" }));
    expect((await getSalesDay(today())).sales.map((row) => [row.product, row.rate])).toEqual([["Jeans", "500.00"], ["Shirt", null]]);
    await updateSale(first.id, { ...first, tagPrice: null });
    expect((await getSalesDay(today())).sales[0].rate).toBeNull();
  });
});
