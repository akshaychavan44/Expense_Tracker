import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";
import { getDb } from "@/db";
import { addDays, today } from "@/lib/dates";
import { saleSchema, stockSchema } from "@/lib/schemas";
import { getProfit } from "@/server/profit";
import { createSale, deleteSale, getSale, updateSale } from "@/server/sales";
import { adjustStock } from "@/server/stock";

beforeEach(async () => {
  const { rows } = await getDb().execute<{ name: string }>(sql`select current_database() as name`);
  if (rows[0].name !== "khata_test") throw new Error("Refusing to clear a database that is not the test one.");
  await getDb().execute(sql`truncate products, sales, inventory_adjustments cascade`);
});

const now = today();
const yesterday = addDays(now, -1);
const sale = (extra: object = {}) =>
  saleSchema.parse({ id: randomUUID(), date: now, product: "Jeans", size: "30", quantity: 2, amount: "800", ...extra });
const setCost = (cost: string, size = "30") =>
  adjustStock(stockSchema.parse({ id: randomUUID(), product: "Jeans", size, reason: "count", quantity: null, cost }));
const dayProfit = async (day = now) => (await getProfit(day, day)).total;

it("is what customers paid minus the cost, for each day", async () => {
  await setCost("250.50");
  await createSale(sale());
  await createSale(sale({ quantity: 1, amount: "200" })); // Sold below cost.
  await createSale(sale({ date: yesterday, quantity: 1, amount: "200" }));
  const removed = sale();
  await createSale(removed);
  await deleteSale(removed.id);
  expect(await getProfit(yesterday, now)).toEqual({
    days: [
      { day: now, sold: "1000.00", profit: "248.50", missing: 0 },
      { day: yesterday, sold: "200.00", profit: "-50.50", missing: 0 },
    ],
    total: { sold: "1200.00", profit: "198.00", missing: 0 },
  });
  expect(await getProfit("2020-01-01", "2020-01-31")).toEqual({ days: [], total: { sold: "0.00", profit: null, missing: 0 } });
});

it("leaves out pieces without a cost until one is entered, and says how many", async () => {
  await createSale(sale());
  expect(await dayProfit()).toEqual({ sold: "800.00", profit: null, missing: 2 });
  await setCost("100", "32");
  await createSale(sale({ size: "32", quantity: 1, amount: "150" }));
  expect(await dayProfit()).toEqual({ sold: "950.00", profit: "50.00", missing: 2 });
  await setCost("300");
  expect(await dayProfit()).toEqual({ sold: "950.00", profit: "250.00", missing: 0 });
});

it("does not change past profit when the cost changes", async () => {
  await createSale(sale({ date: yesterday })); // Before any cost was known.
  await setCost("300");
  await createSale(sale());
  await setCost("350");
  expect((await dayProfit(yesterday)).profit).toBe("200.00");
  expect((await dayProfit()).profit).toBe("200.00");
  await createSale(sale());
  expect((await dayProfit()).profit).toBe("300.00");
});

it("keeps, follows or corrects the cost when a sale is edited", async () => {
  await setCost("300");
  await setCost("100", "32");
  const first = sale();
  await createSale(first);
  await setCost("350");
  await updateSale(first.id, { ...first, amount: "900.00" });
  expect((await dayProfit()).profit).toBe("300.00");
  await updateSale(first.id, { ...first, cost: "30.00" });
  expect((await getSale(first.id))?.cost).toBe("30.00");
  expect((await dayProfit()).profit).toBe("740.00");
  await updateSale(first.id, { ...first, size: "32" });
  expect((await dayProfit()).profit).toBe("600.00");
});
