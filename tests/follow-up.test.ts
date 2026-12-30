import { describe, expect, it } from "vitest";
import { addAnswer, missingFrom, questionFor } from "@/lib/follow-up";
import type { ItemDraft } from "@/lib/voice";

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
  expect(questionFor(item(), both)).toBe("3 Jeans. Please also tell me the size and the total price for all 3.");
  expect(questionFor(item({ quantity: 1 }), { size: false, price: true })).toBe("1 Jeans. Please also tell me the price.");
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
