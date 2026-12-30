import { describe, expect, it } from "vitest";
import { bestVoiceDraft, parseVoice, type VoiceCatalog } from "@/lib/voice";

const names = (...list: string[]) => list.map((name) => ({ id: name.toLowerCase(), name }));
const catalog: VoiceCatalog = {
  products: names("Jeans", "Natkhat full", "Natkhat half", "Two Kids", "Leggings", "Shirt", "Denim short", "T-shirt"),
  suppliers: names("Sharma Traders", "Gupta Garments", "Patel"),
};
const sale = (product: string, size: string, quantity: number, amount: string | null) => ({
  type: "sale", product, size, quantity, amount,
});

describe("speaking a sale", () => {
  it.each([
    ["sell jeans size 30", sale("Jeans", "30", 1, null)],
    ["Sell jeans size 30, 400 rupees", sale("Jeans", "30", 1, "400.00")],
    ["sell jeans size 30 ₹400", sale("Jeans", "30", 1, "400.00")],
    ["sell jeans size 30,400", sale("Jeans", "30", 1, "400.00")],
    ["sell jeans size 30400 rupees", sale("Jeans", "30", 1, "400.00")],
    ["sell jeans size thirty four hundred rupees", sale("Jeans", "30", 1, "400.00")],
    ["sell jeans size thirty four four hundred rupees", sale("Jeans", "34", 1, "400.00")],
    ["cell jeans size 30 for 400", sale("Jeans", "30", 1, "400.00")],
    ["400 rupees jeans size 30", sale("Jeans", "30", 1, "400.00")],
    ["sold 2 leggings 150", sale("Leggings", "", 2, "150.00")],
    ["sold two leggings one fifty", sale("Leggings", "", 2, "150.00")],
    ["sold 2 leggings 75 each", sale("Leggings", "", 2, "150.00")],
    ["sell shirt 12 350", sale("Shirt", "12", 1, "350.00")],
    ["sell shirt 350", sale("Shirt", "", 1, "350.00")],
    ["sell shirt 12", sale("Shirt", "12", 1, null)],
    ["sell two kids 16 450 rupees", sale("Two Kids", "16", 1, "450.00")],
    ["sell 2 kids size 16 for 450", sale("Two Kids", "16", 1, "450.00")],
    ["sell nat khat half 250 rupees", sale("Natkhat half", "", 1, "250.00")],
    ["sold 3 pieces denim shorts size 30 500 rupees", sale("Denim short", "30", 3, "500.00")],
    ["sell t shirt XL 1,250 rupees", sale("T-shirt", "XL", 1, "1250.00")],
    ["sell frock 2 to 3 years 450 rupees", sale("Frock", "2-3 years", 1, "450.00")],
    ["sell jeans quantity 3 size 28 twelve hundred rupees", sale("Jeans", "28", 3, "1200.00")],
    ["sell 1 dozen handkerchief 240 rupees", sale("Handkerchief", "", 12, "240.00")],
  ])("%s", (text, expected) => {
    expect(parseVoice(text, catalog)).toMatchObject(expected);
  });

  it.each([
    ["sell shirt size 12 tag price 500 sold for 350", "350.00", "500.00"],
    ["sell shirt 12 rate 500 350 rupees", "350.00", "500.00"],
    ["sell shirt 12 rate 500 350", "350.00", "500.00"],
    ["sell shirt 12 mrp ₹500 for 350", "350.00", "500.00"],
    ["sold 2 shirts size 12 rate 200", "400.00", null],
    ["sold 2 shirts size 12 75 each", "150.00", null],
    ["bought 10 shirts size 12 rate 200 from patel", "2000.00", null],
  ])("tag price: %s", (text, amount, tagPrice) => {
    expect(parseVoice(text, catalog)).toMatchObject({ product: "Shirt", size: "12", amount, tagPrice });
  });

  it("does not turn one garment into another", () => {
    expect(parseVoice("sell skirt 200 rupees", catalog)).toMatchObject({ product: "Skirt", productMatch: "new" });
    expect(parseVoice("sell denim shirt 200 rupees", catalog)).toMatchObject({ product: "Denim shirt", productMatch: "new" });
    expect(parseVoice("sell natkhat 200 rupees", catalog)).toMatchObject({ productMatch: "new" });
  });

  it("marks a sound-alike as a guess", () => {
    expect(parseVoice("sell natkat half 250 rupees", catalog)).toMatchObject({ product: "Natkhat half", productMatch: "guess" });
  });

  it("returns nothing useful for silence or noise", () => {
    expect(parseVoice("  ", catalog)).toBeNull();
    expect(parseVoice("sell", catalog)).toMatchObject({ productMatch: "none", amount: null });
  });
});

describe("speaking a purchase", () => {
  it.each([
    ["Bought 20 jeans size 30 from Sharma, 6,000 rupees",
      { product: "Jeans", size: "30", quantity: 20, amount: "6000.00", supplierId: "sharma traders", supplierMatch: "exact", paidNow: null }],
    ["bought 20 jeans size 30 from sharma traders six thousand rupees",
      { product: "Jeans", quantity: 20, amount: "6000.00", supplierId: "sharma traders" }],
    ["purchased 10 shirts size 12 at 200 each from Patel",
      { product: "Shirt", size: "12", quantity: 10, amount: "2000.00", supplierId: "patel" }],
    ["bought 5 jeans from gupta 1500 rupees paid 500 cash",
      { quantity: 5, amount: "1500.00", supplierId: "gupta garments", paidNow: "500.00", method: "cash" }],
    ["bought 12 frocks from new mumbai textiles for 3000",
      { product: "Frocks", quantity: 12, amount: "3000.00", supplierId: null, supplierName: "New Mumbai Textiles", supplierMatch: "new" }],
    ["bought 4 leggings 400 rupees", { supplierMatch: "none", supplierId: null, amount: "400.00" }],
  ])("%s", (text, expected) => {
    expect(parseVoice(text, catalog)).toMatchObject({ type: "purchase", ...expected });
  });
});

describe("speaking a payment", () => {
  it.each([
    ["Paid Sharma 5,000 cash", { supplierId: "sharma traders", amount: "5000.00", method: "cash" }],
    ["paid five thousand rupees to sharma by upi", { supplierId: "sharma traders", amount: "5000.00", method: "upi" }],
    ["gave patel 2500 google pay", { supplierId: "patel", amount: "2500.00", method: "upi" }],
    ["paid gupta garments ₹1,50,000 bank transfer", { supplierId: "gupta garments", amount: "150000.00", method: "bank" }],
    ["paid sharma", { supplierId: "sharma traders", amount: null, method: null }],
    ["paid verma 500", { supplierId: null, supplierName: "Verma", supplierMatch: "new", amount: "500.00" }],
  ])("%s", (text, expected) => {
    expect(parseVoice(text, catalog)).toMatchObject({ type: "payment", ...expected });
  });

  it("does not choose between two suppliers with the same name", () => {
    const twoSharmas = { products: [], suppliers: names("Sharma Traders", "Sharma Textiles") };
    expect(parseVoice("paid sharma 500", twoSharmas)).toMatchObject({ supplierId: null });
  });
});

it("prefers the version of the speech that names a known product", () => {
  const heard = ["sell genes size 30 400 rupees", "sell jeans size 30 400 rupees"];
  expect(bestVoiceDraft(heard, catalog)).toMatchObject({ text: heard[1], draft: { product: "Jeans" } });
});

describe("one mic for each kind of entry", () => {
  it.each(["2 jeans size 30 400 rupees", "add 2 jeans size 30 400 rupees", "bought 2 jeans size 30 400 rupees", "2 jeans size 30 stock 400 rupees"])("%s", (text) => {
    expect(parseVoice(text, catalog, "sale")).toMatchObject({ type: "sale", product: "Jeans", quantity: 2, size: "30", amount: "400.00" });
    expect(parseVoice(text, catalog, "stock")).toMatchObject({ type: "stock", product: "Jeans", quantity: 2, size: "30", cost: "400.00", price: null });
  });

  it("keeps suppliers apart from sales", () => {
    expect(parseVoice("sell 2 jeans", catalog, "stock")).toMatchObject({ type: "stock", quantity: 2 });
    expect(parseVoice("jeans", catalog, "stock")).toMatchObject({ type: "stock", quantity: null });
    expect(parseVoice("paid sharma 500", catalog, "supplier")).toMatchObject({ type: "payment" });
    expect(parseVoice("20 jeans from sharma 6000", catalog, "supplier")).toMatchObject({ type: "purchase", supplierId: "sharma traders" });
  });
});

describe("cost and selling price while adding stock", () => {
  it.each([
    ["10 jeans size 30 200", "200.00", null],
    ["10 jeans size 30 cost price 200", "200.00", null],
    ["10 jeans size 30 cost 80", "80.00", null],
    ["10 jeans size 30 cost price is 200 rupees each", "200.00", null],
    ["10 jeans size 30 cost price of one piece is 200", "200.00", null],
    ["10 jeans size 30 buying price 200", "200.00", null],
    ["10 jeans size 30 purchase price rs 200", "200.00", null],
    ["bought 10 jeans size 30 200 rupees each", "200.00", null],
    ["10 jeans size 30 cost price 200 selling price 400", "200.00", "400.00"],
    ["10 jeans size 30 selling price 400 cost 200", "200.00", "400.00"],
    ["10 jeans size 30 200 rupees mrp 500", "200.00", "500.00"],
    ["10 jeans size 30 selling price 400", null, "400.00"],
  ])("%s", (text, cost, price) => {
    expect(parseVoice(text, catalog, "stock")).toMatchObject({ product: "Jeans", productMatch: "exact", quantity: 10, size: "30", cost, price });
  });
});
