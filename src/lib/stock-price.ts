// The prices kept in Stock: the selling price fills in a sale when no other price was given,
// and both add up to what all the stock is worth.

import { fromPaise, parseAmount, toPaise } from "./money";
import { cleanSize, nameKey } from "./names";

export type PricedProduct = { name: string; sizes: { size: string; price: string | null }[] };

/** The price of one piece, or null when Stock has none for exactly this size. */
export function stockPrice(products: readonly PricedProduct[], product: string, size: string): string | null {
  const key = nameKey(product);
  const known = products.find((item) => nameKey(item.name) === key);
  return known?.sizes.find((item) => item.size === cleanSize(size))?.price ?? null;
}

/** The price for all the pieces together, or null when it is not known. */
export function stockTotal(products: readonly PricedProduct[], product: string, size: string, quantity: number): string | null {
  const price = stockPrice(products, product, size);
  // parseAmount refuses a total that is too large to save.
  return price && quantity > 0 ? parseAmount(fromPaise(toPaise(price) * quantity)) : null;
}

export type StockSize = { quantity: number; tracked: boolean; price: string | null; cost: string | null };

/** A number of pieces is used only when it can be trusted; otherwise the size needs a count. */
export const known = (size: StockSize) => size.tracked && size.quantity >= 0;

/** What keeps a size out of the totals. A finished size is worth nothing, so it needs no price. */
export const MISSING = {
  cost: (size: StockSize) => known(size) && size.quantity > 0 && !size.cost,
  price: (size: StockSize) => known(size) && size.quantity > 0 && !size.price,
  count: (size: StockSize) => !known(size),
};

/** What the pieces left are worth. A total is null when there are pieces but none of them has that price. */
export function stockValue(sizes: readonly StockSize[]) {
  const counted = sizes.filter(known);
  const total = (kind: "cost" | "price") => {
    const priced = counted.filter((size) => size[kind]);
    if (priced.every((size) => size.quantity === 0) && counted.some(MISSING[kind])) return null;
    return fromPaise(priced.reduce((sum, size) => sum + toPaise(size[kind]!) * size.quantity, 0));
  };
  return {
    pieces: counted.reduce((sum, size) => sum + size.quantity, 0),
    cost: total("cost"),
    selling: total("price"),
    missing: { cost: sizes.filter(MISSING.cost).length, price: sizes.filter(MISSING.price).length, count: sizes.filter(MISSING.count).length },
  };
}
