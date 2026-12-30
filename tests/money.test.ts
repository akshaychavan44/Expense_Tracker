import { expect, it } from "vitest";
import { addDays, formatDay, isDay, today } from "@/lib/dates";
import { formatRupees, fromPaise, parseAmount, toPaise } from "@/lib/money";
import { cleanSize, nameKey } from "@/lib/names";

it("reads typed amounts and rejects anything unclear", () => {
  expect(parseAmount("1,200")).toBe("1200.00");
  expect(parseAmount("₹450.5")).toBe("450.50");
  for (const bad of ["", "abc", "-5", "1.234", "1e5", "99999999999"]) expect(parseAmount(bad)).toBeNull();
});

it("adds paise without rounding errors", () => {
  expect(fromPaise(toPaise("0.10") + toPaise("0.20"))).toBe("0.30");
  expect(fromPaise(-5)).toBe("-0.05");
});

it("shows amounts the Indian way", () => {
  expect(formatRupees("125000.00")).toBe("₹1,25,000");
  expect(formatRupees("-500.50")).toBe("-₹500.50");
});

it("uses the Indian calendar day", () => {
  expect(today(new Date("2026-12-30T19:00:00Z"))).toBe("2026-12-31");
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(formatDay("2026-12-29", "en", "2026-12-30")).toBe("Yesterday");
  expect(isDay("2026-02-30")).toBe(false);
});

it("treats spelling variants as one name", () => {
  expect(nameKey("T-Shirts")).toBe(nameKey("t shirt"));
  expect(nameKey("Shirt")).not.toBe(nameKey("T-shirt"));
  expect(cleanSize("2 - 3 Years")).toBe("2-3 years");
  expect(cleanSize("xl")).toBe("XL");
});
