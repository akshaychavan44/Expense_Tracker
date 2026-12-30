// When a sale was spoken without its size or price, the app asks for them. Works without Gemini.

import { nameKey } from "./names";
import { parseVoice, type ItemDraft } from "./voice";

export type Missing = { size: boolean; price: boolean };

type KnownProduct = { name: string; sizes: { size: string }[] };

/** A towel that is always sold without a size is not asked about; anything else is. */
export function missingFrom(item: ItemDraft, products: readonly KnownProduct[]): Missing {
  const known = products.find((product) => nameKey(product.name) === nameKey(item.product));
  const hasSizes = !known || known.sizes.length === 0 || known.sizes.some((entry) => entry.size !== "");
  return { size: item.size === "" && hasSizes, price: item.amount === null };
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
export function addAnswer(item: ItemDraft, missing: Missing, alternatives: readonly string[]): Answered {
  const catalog = { products: [{ id: "it", name: item.product }], suppliers: [] };
  const size = item.size ? `size ${item.size}` : "";
  let best: Answered = { item, missing };
  const open = ({ size: a, price: b }: Missing) => Number(a) + Number(b);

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
        amount: missing.price ? draft.amount : item.amount,
        tagPrice: item.tagPrice ?? draft.tagPrice,
      };
      const left = { size: wantsSize && next.size === "", price: missing.price && next.amount === null };
      if (open(left) < open(best.missing)) best = { item: next, missing: left };
    }
  }
  return best;
}
