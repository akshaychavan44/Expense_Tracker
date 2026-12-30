// The selling price kept in Stock fills in a sale when no other price was given.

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
