import { expect, it } from "vitest";
import { askedBook, askedSummary, summarySentences } from "@/lib/summary";

it.each([
  ["today summary", "today"],
  ["Today's summary", "today"],
  ["today summery", "today"],
  ["yesterday summary", "yesterday"],
  ["what did I sell today", "today"],
  ["how many pieces are left", "today"],
  ["how much profit did we make yesterday", "yesterday"],
  ["profit this month", null],
  ["sell jeans size 30 400 rupees", null],
  ["sold 2 leggings 150", null],
  ["paid sharma 5000 cash", null],
  ["sell summer set 300 rupees", null],
])("%s", (text, expected) => {
  expect(askedSummary([text])).toBe(expected);
});

it.each([
  ["today's sale", "today"],
  ["today sale", "today"],
  ["show today's book", "today"],
  ["show me yesterday's sales", "yesterday"],
  ["today summary", null],
  ["sale jeans size 30 400", null],
  ["sell notebook 50", null],
])("book: %s", (text, expected) => {
  expect(askedBook([text])).toBe(expected);
});

it("finds the question in any version of what was heard", () => {
  expect(askedSummary(["today somebody", "today summary"])).toBe("today");
});

it("says what was sold and what is left", () => {
  const items = [
    { product: "Jeans", size: "30", sold: 2, amount: "750.00", left: 18 },
    { product: "Leggings", size: "", sold: 1, amount: "75.50", left: null },
    { product: "Shirt", size: "12", sold: 1, amount: "350.00", left: 0 },
  ];
  expect(summarySentences("today", items, "1175.50", { profit: "500.00", missing: 1 })).toEqual([
    "4 pieces sold today, for 1175.50 rupees.",
    "Profit 500 rupees.",
    "1 piece sold has no cost price, so it is not in the profit.",
    "Jeans, size 30. 2 sold, 18 left.",
    "Leggings. 1 sold, stock not counted.",
    "Shirt, size 12. 1 sold, none left.",
  ]);
  expect(summarySentences("today", [], "0.00", { profit: null, missing: 0 })).toEqual(["Nothing sold today."]);
  const many = Array.from({ length: 20 }, () => items[0]);
  expect(summarySentences("today", many, "1.00", { profit: "-1.00", missing: 0 }).at(-1)).toBe("5 more on the screen.");
});
