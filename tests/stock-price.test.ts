import { expect, it } from "vitest";
import { formatRupees } from "@/lib/money";
import { stockTotal, stockValue } from "@/lib/stock-price";

const products = [{ name: "T-Shirt", sizes: [{ size: "XL", price: "399.50" }, { size: "M", price: null }] }];

it("multiplies the price of exactly that size", () => {
  expect(stockTotal(products, "t shirts", "xl", 1)).toBe("399.50");
  expect(stockTotal(products, "T-Shirt", "XL", 3)).toBe("1198.50");
});

it("gives nothing rather than a guess", () => {
  expect(stockTotal(products, "T-Shirt", "M", 1)).toBeNull();
  expect(stockTotal(products, "T-Shirt", "", 1)).toBeNull();
  expect(stockTotal(products, "Jeans", "XL", 1)).toBeNull();
  expect(stockTotal(products, "T-Shirt", "XL", 0)).toBeNull();
  expect(stockTotal([{ name: "Coat", sizes: [{ size: "", price: "9999999999.00" }] }], "Coat", "", 2)).toBeNull();
});

const size = (quantity: number, cost: string | null, price: string | null, tracked = true) => ({ quantity, cost, price, tracked });
const none = { cost: 0, price: 0, count: 0 };

it("adds up what the pieces left cost and sell for", () => {
  expect(stockValue([size(10, "250.00", "400.00"), size(3, "99.50", "150.00")])).toEqual({ pieces: 13, cost: "2798.50", selling: "4450.00", missing: none });
  expect(stockValue([])).toEqual({ pieces: 0, cost: "0.00", selling: "0.00", missing: none });
});

it("counts the sizes it has to leave out", () => {
  const sizes = [size(2, "100.00", null), size(5, null, "50.00"), size(0, null, null), size(-1, "9.00", "9.00"), size(4, "9.00", "9.00", false)];
  expect(stockValue(sizes)).toEqual({ pieces: 7, cost: "200.00", selling: "250.00", missing: { cost: 1, price: 1, count: 2 } });
});

it("gives no total, not zero, when no piece has that price", () => {
  expect(stockValue([size(5, null, "50.00"), size(0, "80.00", null)])).toMatchObject({ cost: null, selling: "250.00" });
});

it("can show a total larger than one saved amount", () => {
  expect(formatRupees(stockValue([size(2, "9999999999.00", null)]).cost!)).toBe("₹19,99,99,99,998");
});
