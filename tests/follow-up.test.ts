import { describe, expect, it } from "vitest";
import { addAnswer, missingFrom, questionFor, readBack, saleStep, stockStep, type Step } from "@/lib/follow-up";
import { english, translator } from "@/lib/language";
import { allInEnglish } from "@/lib/marathi";
import type { ItemDraft, StockDraft } from "@/lib/voice";

const item = (extra: Partial<ItemDraft> = {}): ItemDraft =>
  ({ product: "Jeans", productMatch: "exact", size: "", quantity: 3, amount: null, tagPrice: null, ...extra });
const both = { size: true, price: true };
const products = [
  { name: "Jeans", sizes: [{ size: "30", price: null }, { size: "32", price: null }] },
  { name: "Towel", sizes: [{ size: "", price: null }] },
];

it("asks only for what is missing", () => {
  expect(missingFrom(item(), products)).toEqual(both);
  expect(missingFrom(item({ size: "30" }), products)).toEqual({ size: false, price: true });
  expect(missingFrom(item({ amount: "400.00" }), products)).toEqual({ size: true, price: false });
  expect(missingFrom(item({ product: "Towel" }), products)).toEqual({ size: false, price: true });
  expect(missingFrom(item({ product: "Frock" }), products)).toEqual(both);
  expect(questionFor(item(), both)).toEqual(["3 Jeans.", "Please say the size and the total price for all 3."]);
  expect(questionFor(item({ quantity: 1 }), { size: false, price: true })).toEqual(["1 Jeans.", "Please say the price."]);
});

describe("understanding the answer", () => {
  it.each([
    ["size 30 and 1200 rupees", "30", "1200.00"],
    ["size 30, 400 each", "30", "1200.00"],
    ["thirty twelve hundred", "30", "1200.00"],
    ["30 1200", "30", "1200.00"],
    ["400 each size 30", "30", "1200.00"],
    ["size XL 1,500", "XL", "1500.00"],
    ["2 to 3 years 900 rupees", "2-3 years", "900.00"],
    ["the size is 30 and the price is 1200", "30", "1200.00"],
  ])("%s", (answer, size, amount) => {
    const result = addAnswer(item(), both, [answer]);
    expect(result.item).toMatchObject({ product: "Jeans", quantity: 3, size, amount });
    expect(result.missing).toEqual({ size: false, price: false });
  });

  it("keeps half an answer and asks for the rest", () => {
    expect(addAnswer(item(), both, ["size 30"])).toMatchObject({ item: { size: "30", amount: null }, missing: { size: false, price: true } });
    expect(addAnswer(item(), both, ["1200 rupees"])).toMatchObject({ item: { size: "", amount: "1200.00" }, missing: { size: true, price: false } });
  });

  it("reads a bare number as the one thing that was asked", () => {
    const price = { size: false, price: true };
    expect(addAnswer(item({ size: "30" }), price, ["80"]).item).toMatchObject({ size: "30", amount: "80.00" });
    expect(addAnswer(item({ product: "Towel" }), price, ["80"]).item).toMatchObject({ size: "", amount: "80.00" });
    expect(addAnswer(item({ size: "30" }), price, ["four hundred each"]).item).toMatchObject({ amount: "1200.00" });
    const size = { size: true, price: false };
    expect(addAnswer(item({ amount: "400.00" }), size, ["32"]).item).toMatchObject({ size: "32", amount: "400.00" });
    expect(addAnswer(item({ amount: "400.00" }), size, ["medium"]).item).toMatchObject({ size: "MEDIUM".toLowerCase(), amount: "400.00" });
  });

  it("accepts that there is no size", () => {
    expect(addAnswer(item(), both, ["no size 1200 rupees"])).toMatchObject({ item: { size: "", amount: "1200.00" }, missing: { size: false, price: false } });
  });

  it("changes nothing when the answer is not understood", () => {
    expect(addAnswer(item(), both, ["hello there"])).toEqual({ item: item(), missing: both });
  });
});

describe("with prices in Stock", () => {
  const priced = [{ name: "Jeans", sizes: [{ size: "30", price: "400.00" }, { size: "32", price: "450.00" }] }];
  const some = [{ name: "Jeans", sizes: [{ size: "30", price: "400.00" }, { size: "32", price: null }] }];
  const onlySize = { size: true, price: false };
  const nothing = { size: false, price: false };

  it("does not ask for a price that is known", () => {
    expect(missingFrom(item({ size: "30" }), some)).toEqual(nothing);
    expect(missingFrom(item({ size: "32" }), some)).toEqual({ size: false, price: true });
    expect(missingFrom(item(), priced)).toEqual(onlySize);
    expect(missingFrom(item(), some)).toEqual(both);
  });

  it("asks for the price after all when the size turns out to have none", () => {
    expect(addAnswer(item(), onlySize, ["32"], priced).missing).toEqual(nothing);
    expect(addAnswer(item(), onlySize, ["34"], priced)).toMatchObject({ item: { size: "34", amount: null }, missing: { size: false, price: true } });
    expect(addAnswer(item(), both, ["size 30"], some)).toMatchObject({ item: { size: "30", amount: null }, missing: nothing });
  });

  it.each(["size 30, 350 rupees", "30 350 rupees", "size 30 for 350", "30 350"])("keeps a price said with the size: %s", (answer) => {
    expect(addAnswer(item({ quantity: 1 }), onlySize, [answer], priced).item).toMatchObject({ size: "30", amount: "350.00" });
  });
});

describe("the whole conversation", () => {
  const size = (name: string, quantity: number, price: string | null, cost: string | null = null) => ({ size: name, quantity, price, cost, tracked: true });
  const shop = [{ name: "Jeans", sizes: [size("30", 5, "400.00", "200.00"), size("32", 3, "450.00"), size("34", 0, null)] }];
  const answer = (step: Step | Step["result"], ...said: string[]) => (step as Step).answer(allInEnglish(said));

  it("asks for the size of a sale and says what remains", () => {
    const step = saleStep(item({ quantity: 2 }), "2026-12-30", shop, english) as Step;
    // Size 34 has no price in Stock, so the price is asked for as well.
    expect(step.question).toEqual(["2 Jeans.", "Please say the size and the total price for all 2.", "Remaining in stock:", "size 30, 5 left.", "size 32, 3 left."]);
    const done = answer(step, "30");
    expect(done).toMatchObject({ type: "sales", items: [{ size: "30", quantity: 2 }] });
    expect(readBack(done as Step["result"], shop, english)).toEqual(["Sale: 2 Jeans, size 30, 800 rupees.", "3 will be left in stock.", "Check it, then tap Save."]);
  });

  it("does the same in Marathi", () => {
    const t = translator("mr");
    const step = saleStep(item({ quantity: 2, amount: "800.00" }), "2026-12-30", shop, t) as Step;
    expect(step.question.join(" ")).toBe("2 Jeans. कृपया साइज सांगा. स्टॉकमध्ये शिल्लक: साइज 30, 5 शिल्लक. साइज 32, 3 शिल्लक.");
    expect(answer(step, "साइज तीस")).toMatchObject({ type: "sales", items: [{ size: "30" }] });
    expect(answer(step, "बत्तीस")).toMatchObject({ type: "sales", items: [{ size: "32" }] });
  });

  it("asks for the size, pieces and cost price of new stock, never for the selling price", () => {
    const draft: StockDraft = { product: "Jeans", productMatch: "exact", size: "", quantity: null, cost: null, price: null };
    const first = stockStep(draft, shop, english) as Step;
    expect(first.question[1]).toBe("Please say the size.");
    const second = answer(first, "34") as Step;
    expect(second.question).toEqual(["Add to stock: Jeans, size 34.", "How many pieces?"]);
    const third = answer(second, "दहा") as Step;
    expect(third.question[1]).toBe("What is the cost price of one piece?");
    const done = answer(third, "अडीचशे");
    expect(done).toEqual({ type: "stock", items: [{ ...draft, size: "34", quantity: 10, cost: "250.00" }] });
    expect(readBack(done as Step["result"], shop, english)).toEqual(["Add to stock: 10 Jeans, size 34.", "Cost price 250 rupees.", "10 will be in stock.", "Check it, then tap Save."]);
    // A small cost must not be taken for a size, and an unclear one is left to the form.
    expect(answer(third, "80")).toMatchObject({ items: [{ size: "34", cost: "80.00" }] });
    expect(answer(third, "cost price 250 rupees")).toMatchObject({ items: [{ cost: "250.00", price: null }] });
    expect(answer(third, "hello")).toMatchObject({ type: "stock", items: [{ cost: null }] });
    // A cost that is already in Stock is not asked for again.
    expect(answer(first, "size 30 10 pieces")).toMatchObject({ type: "stock", items: [{ size: "30", quantity: 10, cost: null }] });
  });

  it("keeps prices that were said while adding stock", () => {
    const draft: StockDraft = { product: "Jeans", productMatch: "exact", size: "", quantity: 10, cost: null, price: null };
    const first = stockStep(draft, shop, english) as Step;
    expect(answer(first, "size 34 price 250")).toEqual({ type: "stock", items: [{ ...draft, size: "34", cost: "250.00" }] });
    // Only the selling price was said, so the cost is still asked for.
    expect((answer(first, "size 34 selling price 450") as Step).question[1]).toBe("What is the cost price of one piece?");
  });

  it("still asks for the price when selling a size that has none in Stock", () => {
    const step = saleStep(item({ size: "34" }), "2026-12-30", shop, english) as Step;
    expect(step.question[1]).toBe("Please say the total price for all 3.");
  });
});
