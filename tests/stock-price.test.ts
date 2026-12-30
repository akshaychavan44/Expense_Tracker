import { expect, it } from "vitest";
import { stockTotal } from "@/lib/stock-price";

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
