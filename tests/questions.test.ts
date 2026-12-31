import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { addDays, today } from "@/lib/dates";
import type { GeminiReply } from "@/lib/gemini";
import { HELP } from "@/lib/help";
import { purchaseSchema, saleSchema, stockSchema } from "@/lib/schemas";
import { createSupplier } from "@/server/catalog";
import { createPurchase } from "@/server/purchases";
import { createSales, getSalesDay } from "@/server/sales";
import { adjustStock } from "@/server/stock";
import { understand } from "@/server/understand";

const empty: GeminiReply = {
  intent: "question", items: [], supplier: null, bill_number: null, bill_total: null, paid: null, method: null,
  date: null, question: "none", help_topic: null, question_product: null, question_size: null, from: null, to: null,
};
const answer = (reply: Partial<GeminiReply>) => ({
  status: "completed",
  steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify({ ...empty, ...reply }) }] }],
});
const google = vi.fn<typeof fetch>();
const sale = (extra: object) => saleSchema.parse({ id: randomUUID(), date: today(), product: "Jeans", size: "30", quantity: 1, amount: "400", ...extra });

beforeEach(async () => {
  const { rows } = await getDb().execute<{ name: string }>(sql`select current_database() as name`);
  if (rows[0].name !== "khata_test") throw new Error("Refusing to clear a database that is not the test one.");
  await getDb().execute(sql`truncate products, suppliers, sales, purchases, supplier_payments, inventory_adjustments cascade`);
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubGlobal("fetch", google);
  vi.spyOn(console, "error").mockImplementation(() => {});
  google.mockReset();

  const { id } = await createSupplier({ name: "Sharma Traders", phone: "", openingBalance: "5000.00" });
  await createPurchase(purchaseSchema.parse({
    id: randomUUID(), supplier: { id }, billNumber: "", date: today(), total: "2000",
    items: [{ product: "Jeans", size: "30", quantity: 5, amount: "1500" }, { product: "Shirt", size: "12", quantity: 10, amount: "500" }],
  }));
  await createSales([
    sale({ quantity: 3, amount: "1200" }),
    sale({ product: "Shirt", size: "12", quantity: 1, amount: "350.50" }),
    sale({ product: "Leggings", size: "", amount: "150", date: addDays(today(), -1) }),
  ]);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ask = async (reply: Partial<GeminiReply>) => {
  google.mockResolvedValueOnce(Response.json(answer(reply)));
  const result = await understand(["a question"]);
  return result.type === "answer" ? result.sentences : result;
};

it("answers from the records", async () => {
  expect(await ask({ question: "sales_total" })).toEqual(["You sold 4 pieces today, for ₹1,550.50."]);
  expect(await ask({ question: "sales_total", question_product: "jeans" })).toEqual(["You sold 3 pieces of Jeans today, for ₹1,200."]);
  expect(await ask({ question: "sales_total", from: addDays(today(), -1), to: addDays(today(), -1) })).toEqual(["You sold 1 piece yesterday, for ₹150."]);
  expect((await ask({ question: "best_sizes", from: today(), to: today() }))).toEqual([
    "Best selling sizes today.", "Size 30: 3 pieces, ₹1,200.", "Size 12: 1 piece, ₹350.50.",
  ]);
  expect(await ask({ question: "stock_left", question_product: "Jeans" })).toEqual(["Jeans, size 30: 2 left."]);
  expect(await ask({ question: "stock_left", question_product: "Leggings" })).toEqual(["Leggings: not counted yet."]);
  expect(await ask({ question: "low_stock" })).toEqual(["1 item is running out.", "Jeans, size 30: 2 left."]);
  expect(await ask({ question: "supplier_owed" })).toEqual(["You owe ₹7,000 altogether.", "Sharma Traders: ₹7,000."]);
  expect(await ask({ question: "supplier_owed", supplier: "Sharma" })).toEqual(["Sharma Traders: ₹7,000 due."]);
  expect(await ask({ question: "purchases_total" })).toEqual(["You bought ₹2,000 of stock from suppliers today."]);
  expect(await ask({ question: "payments_total", supplier: "Sharma" })).toEqual(["You paid Sharma Traders ₹0 today."]);
  expect(await ask({ question: "stock_left", question_product: "Sofa" })).toEqual(["I could not find Sofa in your products."]);
  expect(await ask({ question: "day_summary" })).toEqual({ type: "summary", day: today() });
  expect(await ask({ question: "day_book", from: addDays(today(), -1) })).toEqual({ type: "book", day: addDays(today(), -1) });
  expect(await ask({ question: "help", help_topic: "backup" })).toEqual(HELP.backup);
  expect(await ask({ question: "help" })).toEqual(HELP.features);
  expect((await ask({ question: "other" }) as string[])[0]).toMatch(/cannot answer/);
});

it("tells the profit, and what it leaves out", async () => {
  expect(await ask({ question: "profit_total" })).toEqual(["4 pieces sold have no cost price, so they are not in the profit."]);
  await adjustStock(stockSchema.parse({ id: randomUUID(), product: "Jeans", size: "30", reason: "count", quantity: null, cost: "300" }));
  expect(await ask({ question: "profit_total" })).toEqual(["Profit today: ₹300.", "1 piece sold has no cost price, so it is not in the profit."]);
  expect(await ask({ question: "profit_total", question_product: "jeans" })).toEqual(["Profit on Jeans today: ₹300."]);
  expect(await ask({ question: "profit_total", from: "2020-01-01", to: "2020-01-02" })).toEqual([expect.stringMatching(/^Nothing sold from/)]);
});

it("sends names but no amounts, balances or key in the request body", async () => {
  await ask({ question: "sales_total" });
  const body = String(google.mock.calls[0][1]!.body);
  expect(body).toContain("Sharma Traders");
  expect(body).not.toMatch(/5000|7000|1200|1550|test-key/);
  expect(JSON.parse(body).store).toBe(false);
});

it("tries the second model when the first is busy", async () => {
  google.mockResolvedValueOnce(new Response("busy", { status: 503 }));
  expect(await ask({ question: "sales_total" })).toHaveLength(1);
  expect(google).toHaveBeenCalledTimes(2);
});

it("asks the backup model as well when the main one is slow, and drops the slow one", async () => {
  let dropped = false;
  google.mockImplementationOnce((_, init) => new Promise((_resolve, reject) => {
    init!.signal!.addEventListener("abort", () => {
      dropped = true;
      reject(new Error("aborted"));
    });
  }));
  expect(await ask({ question: "sales_total" })).toHaveLength(1);
  expect(google.mock.calls.map(([, init]) => JSON.parse(String(init!.body)).model)).toEqual(["gemini-3.5-flash-lite", "gemini-3.8-flash"]);
  expect(dropped).toBe(true);
});

it("does not pay for a second answer when the first is quick", async () => {
  await ask({ question: "sales_total" });
  await new Promise((resolve) => setTimeout(resolve, 2_700));
  expect(google).toHaveBeenCalledTimes(1);
});

it("reports a failure, so the phone reads the sentence itself", async () => {
  google.mockResolvedValueOnce(new Response("bad key", { status: 400 }));
  google.mockResolvedValueOnce(new Response("bad key", { status: 400 }));
  await expect(understand(["x"])).rejects.toMatchObject({ code: "no_ai" });
  google.mockResolvedValueOnce(Response.json({ status: "incomplete", steps: [] }));
  google.mockResolvedValueOnce(Response.json({ status: "incomplete", steps: [] }));
  await expect(understand(["x"])).rejects.toMatchObject({ code: "no_ai" });
  vi.stubEnv("GEMINI_API_KEY", "");
  await expect(understand(["x"])).rejects.toMatchObject({ code: "no_ai" });
});

it("saves several sales together or not at all", async () => {
  const before = (await getSalesDay(today())).dayTotal;
  await expect(createSales([sale({}), { ...sale({}), quantity: 0 }])).rejects.toThrow();
  expect((await getSalesDay(today())).dayTotal).toBe(before);
});
