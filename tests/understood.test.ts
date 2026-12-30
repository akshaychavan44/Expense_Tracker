import { describe, expect, it } from "vitest";
import type { GeminiReply } from "@/lib/gemini";
import { fromDraft, fromReply, isCertain } from "@/lib/understood";
import { parseVoice, type VoiceCatalog } from "@/lib/voice";

const names = (...list: string[]) => list.map((name) => ({ id: name.toLowerCase(), name }));
const catalog: VoiceCatalog = {
  products: names("Jeans", "Natkhat half", "Leggings", "Shirt"),
  suppliers: names("Sharma Traders", "Sharma Textiles", "Gupta Garments"),
};
const TODAY = "2026-12-30";
const empty: GeminiReply = {
  intent: "sale", items: [], supplier: null, bill_number: null, bill_total: null, paid: null, method: null,
  date: null, question: "none", help_topic: null, question_product: null, question_size: null, from: null, to: null,
};
const line = (product: string, amount: number | null, extra: object = {}) =>
  ({ product, size: "", quantity: 1, amount, tag_price: null, amount_is: "total" as const, ...extra });
const read = (heard: string, reply: Partial<GeminiReply>) => fromReply({ ...empty, ...reply }, [heard], catalog, TODAY);

describe("checking what Gemini says", () => {
  it("reads several sales at once", () => {
    expect(read("2 jeans 800, 1 shirt 350 and leggings 150", {
      items: [line("Jeans", 800, { quantity: 2 }), line("Shirt", 350), line("Leggings", 150)],
    })).toMatchObject({ type: "sales", items: [{ amount: "800.00" }, { amount: "350.00" }, { amount: "150.00" }] });
  });

  it("drops a price that was never said", () => {
    expect(read("sell jeans size 30", { items: [line("Jeans", 400, { size: "30" })] })).toMatchObject({ items: [{ amount: null }] });
    expect(read("sell jeans four fifty", { items: [line("Jeans", 450)] })).toMatchObject({ items: [{ amount: "450.00" }] });
    expect(read("sell jeans", { items: [line("Jeans", -5)] })).toMatchObject({ items: [{ amount: null }] });
  });

  it("keeps the tag price apart from what was paid", () => {
    expect(read("sell shirt 12 rate 500 350", { items: [line("Shirt", 350, { tag_price: 500 })] })).toMatchObject({ items: [{ amount: "350.00", tagPrice: "500.00" }] });
    expect(read("sell shirt 350", { items: [line("Shirt", 350, { tag_price: 500 })] })).toMatchObject({ items: [{ tagPrice: null }] });
  });

  it("multiplies a price per piece itself", () => {
    expect(read("sold 3 leggings 75.50 each", { items: [line("Leggings", 75.5, { quantity: 3, amount_is: "each" })] }))
      .toMatchObject({ items: [{ quantity: 3, amount: "226.50" }] });
  });

  it("marks a name it corrected, so the shopkeeper checks it", () => {
    expect(read("sell nut cut half 250", { items: [line("Natkhat half", 250)] })).toMatchObject({ items: [{ product: "Natkhat half", productMatch: "guess" }] });
    expect(read("sell nat khat half 250", { items: [line("Natkhat half", 250)] })).toMatchObject({ items: [{ productMatch: "exact" }] });
    expect(read("sell frock 250", { items: [line("Frock", 250)] })).toMatchObject({ items: [{ productMatch: "new" }] });
  });

  it("never picks between two suppliers with the same name", () => {
    const pay = (heard: string, supplier: string) => read(heard, { intent: "payment", supplier, paid: 500 });
    expect(pay("paid sharma 500", "Sharma Traders")).toMatchObject({ supplierId: null, amount: "500.00" });
    expect(pay("paid sharma traders 500", "Sharma Traders")).toMatchObject({ supplierId: "sharma traders", supplierMatch: "exact" });
    expect(pay("paid gupta 500", "Gupta Garments")).toMatchObject({ supplierId: "gupta garments", supplierMatch: "exact" });
    expect(pay("paid gutter 500", "Gupta Garments")).toMatchObject({ supplierMatch: "guess" });
  });

  it("adds up a bill, and keeps the date in the past", () => {
    expect(read("bought 10 shirts 2000 and 5 jeans 1500 from gupta paid 1000 cash yesterday", {
      intent: "purchase", supplier: "Gupta Garments", paid: 1000, method: "cash", date: "2026-12-29",
      items: [line("Shirt", 2000, { quantity: 10 }), line("Jeans", 1500, { quantity: 5 })],
    })).toMatchObject({ type: "purchase", total: "3500.00", paidNow: "1000.00", date: "2026-12-29" });
    expect(read("sell jeans 400", { items: [line("Jeans", 400)], date: "2027-01-05" })).toMatchObject({ date: TODAY });
  });
});

it("skips Gemini only when the phone is certain", () => {
  const certain = (text: string) => isCertain(parseVoice(text, catalog)!);
  expect(certain("sell jeans size 30 400 rupees")).toBe(true);
  expect(certain("paid gupta 500 cash")).toBe(true);
  expect(certain("3 jeans sold")).toBe(true);
  for (const unsure of ["paid gupta", "2 jeans 800 and 1 shirt 350", "sell natkat half 250", "sold jeans 400 yesterday", "paid sharma 500"]) {
    expect(certain(unsure), unsure).toBe(false);
  }
  expect(fromDraft(parseVoice("sell jeans 400 rupees", catalog)!, TODAY)).toMatchObject({ type: "sales", items: [{ product: "Jeans" }], date: TODAY });
});

it("lets the mic decide between a sale and new stock", () => {
  const reply = { ...empty, items: [line("Jeans", 400, { quantity: 10, size: "30" })] };
  const stock = fromReply(reply, ["sell 10 jeans size 30 400"], catalog, TODAY, "stock");
  expect(stock).toEqual({ type: "stock", items: [{ product: "Jeans", productMatch: "exact", size: "30", quantity: 10, cost: "400.00", price: null }] });
  expect(fromReply({ ...reply, intent: "stock" }, ["add 10 jeans 400"], catalog, TODAY, "sale")).toMatchObject({ type: "sales", items: [{ quantity: 10 }] });
  expect(fromReply(reply, ["10 jeans"], catalog, TODAY, "supplier")).toEqual({ type: "unclear" });
  // A number of pieces that nobody said is asked for.
  expect(fromReply({ ...empty, items: [line("Jeans", null)] }, ["jeans"], catalog, TODAY, "stock")).toMatchObject({ items: [{ quantity: null }] });
});
