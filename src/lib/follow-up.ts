// When a sale was spoken without its size or price, the app asks for them. Works without Gemini.

import { nameKey } from "./names";
import { stockTotal, type PricedProduct } from "./stock-price";
import { parseVoice, type ItemDraft } from "./voice";

export type Missing = { size: boolean; price: boolean };

/** A price in Stock need not be asked for. Before the size is known, every size must have one. */
function lacksPrice(item: ItemDraft, products: readonly PricedProduct[], sizeOpen: boolean): boolean {
  if (item.amount !== null) return false;
  if (!sizeOpen) return stockTotal(products, item.product, item.size, item.quantity) === null;
  const sizes = products.find((product) => nameKey(product.name) === nameKey(item.product))?.sizes ?? [];
  return sizes.length === 0 || sizes.some((entry) => entry.price === null);
}

/** A towel that is always sold without a size is not asked about; anything else is. */
export function missingFrom(item: ItemDraft, products: readonly PricedProduct[]): Missing {
  const known = products.find((product) => nameKey(product.name) === nameKey(item.product));
  const hasSizes = !known || known.sizes.length === 0 || known.sizes.some((entry) => entry.size !== "");
  const size = item.size === "" && hasSizes;
  return { size, price: lacksPrice(item, products, size) };
}

export function questionFor(item: ItemDraft, missing: Missing): string {
  // "400" for 3 pieces must not be left open to mean 400 each.
  const price = item.quantity > 1 ? `the total price for all ${item.quantity}` : "the price";
  const wanted = [missing.size ? "the size" : "", missing.price ? price : ""].filter(Boolean).join(" and ");
  return `${item.quantity} ${item.product}. Please also tell me ${wanted}.`;
}

const NO_SIZE = /\b(?:no|without|any|free) size\b|\bsize (?:nahi|none|not needed)\b/;

export type Answered = { item: ItemDraft; missing: Missing };

/** Adds the answer to the sale. Whatever was already known is never changed by it. */
export function addAnswer(item: ItemDraft, missing: Missing, alternatives: readonly string[], products: readonly PricedProduct[] = []): Answered {
  const catalog = { products: [{ id: "it", name: item.product }], suppliers: [] };
  const size = item.size ? `size ${item.size}` : "";
  let best: Answered = { item, missing };
  // The size counts more: knowing it can show that Stock has no price for it.
  const open = ({ size: a, price: b }: Missing) => 2 * Number(a) + Number(b);

  for (const text of alternatives) {
    const noSize = missing.size && NO_SIZE.test(text.toLowerCase());
    const answer = noSize ? text.toLowerCase().replace(NO_SIZE, " ") : text;
    const wantsSize = missing.size && !noSize;
    // With only one thing asked, a bare "30" or "400" can only be the answer to that.
    const readings = wantsSize && missing.price ? [answer] : wantsSize ? [`size ${answer}`, answer] : [`${size} ${answer} rupees`];
    for (const reading of readings) {
      const draft = parseVoice(`sell ${item.quantity} ${item.product} ${reading}`, catalog);
      if (!draft || draft.type !== "sale") continue;
      const next: ItemDraft = {
        ...item,
        size: wantsSize ? draft.size : item.size,
        amount: item.amount ?? draft.amount, // A price said along with the size counts too.
        tagPrice: item.tagPrice ?? draft.tagPrice,
      };
      const sizeOpen = wantsSize && next.size === "";
      const left = { size: sizeOpen, price: lacksPrice(next, products, sizeOpen) };
      if (open(left) < open(best.missing)) best = { item: next, missing: left };
    }
  }
  return best;
}
