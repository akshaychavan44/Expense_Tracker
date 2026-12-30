// When a sale was spoken without its size or price, or new stock without its size, pieces or cost price, the app asks.
// Works without Gemini.

import { nameKey } from "./names";
import { english, type Translate } from "./language";
import { amountForInput } from "./money";
import { stockTotal, type PricedProduct } from "./stock-price";
import type { Understood } from "./understood";
import { parseVoice, type ItemDraft, type StockDraft } from "./voice";

export type ShopProduct = { name: string; sizes: { size: string; price: string | null; cost: string | null; quantity: number; tracked: boolean }[] };
export type Missing = { size: boolean; price: boolean };

/** A price in Stock need not be asked for. Before the size is known, every size must have one. */
function lacksPrice(item: ItemDraft, products: readonly PricedProduct[], sizeOpen: boolean): boolean {
  if (item.amount !== null) return false;
  if (!sizeOpen) return stockTotal(products, item.product, item.size, item.quantity) === null;
  const sizes = products.find((product) => nameKey(product.name) === nameKey(item.product))?.sizes ?? [];
  return sizes.length === 0 || sizes.some((entry) => entry.price === null);
}

function hasSizes(name: string, products: readonly PricedProduct[]): boolean {
  const known = products.find((product) => nameKey(product.name) === nameKey(name));
  return !known || known.sizes.length === 0 || known.sizes.some((entry) => entry.size !== "");
}

/** A towel that is always sold without a size is not asked about; anything else is. */
export function missingFrom(item: ItemDraft, products: readonly PricedProduct[]): Missing {
  const size = item.size === "" && hasSizes(item.product, products);
  return { size, price: lacksPrice(item, products, size) };
}

/** The longest list of sizes that is still easy to follow by ear. */
const MOST_SIZES = 6;

/** What to ask, as short sentences. With the size open, it also says which sizes remain in stock. */
export function questionFor(item: ItemDraft, missing: Missing, products: readonly ShopProduct[] = [], t: Translate = english): string[] {
  // "400" for 3 pieces must not be left open to mean 400 each.
  const many = item.quantity > 1;
  const wanted = !missing.price ? t("Please say the size.")
    : missing.size ? t(many ? "Please say the size and the total price for all {n}." : "Please say the size and the price.", { n: item.quantity })
    : t(many ? "Please say the total price for all {n}." : "Please say the price.", { n: item.quantity });
  return [`${item.quantity} ${item.product}.`, wanted, ...(missing.size ? remaining(item.product, products, t) : [])];
}

function remaining(product: string, products: readonly ShopProduct[], t: Translate): string[] {
  const sizes = sizesOf(product, products).filter((entry) => entry.size !== "" && entry.tracked && entry.quantity > 0);
  if (sizes.length === 0) return [];
  return [t("Remaining in stock:"), ...sizes.slice(0, MOST_SIZES).map((entry) => t("size {size}, {n} left.", { size: entry.size, n: entry.quantity }))];
}

const sizesOf = (product: string, products: readonly ShopProduct[]) =>
  products.find((known) => nameKey(known.name) === nameKey(product))?.sizes ?? [];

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
      const draft = parseVoice(`sell ${item.quantity} ${item.product} ${reading}`, catalog, "sale");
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

type StockDetail = "size" | "quantity" | "cost";

/**
 * New stock is asked for one detail at a time, so that a bare "30" can only mean one thing.
 * Never for the selling price: that belongs to selling. One that was said anyway is kept.
 */
export function missingStock(item: StockDraft, products: readonly ShopProduct[], noSize = false): StockDetail | null {
  if (item.size === "" && !noSize && hasSizes(item.product, products)) return "size";
  if (item.quantity === null) return "quantity";
  const saved = sizesOf(item.product, products).find((entry) => entry.size === item.size)?.cost ?? null;
  return item.cost === null && saved === null ? "cost" : null;
}

const STOCK_QUESTIONS = {
  size: "Please say the size.",
  quantity: "How many pieces?",
  cost: "What is the cost price of one piece?",
};

/** Adds the answer. Returns null when it did not hold the detail that was asked for. */
export function addStockAnswer(item: StockDraft, asked: StockDetail, alternatives: readonly string[]): { item: StockDraft; noSize: boolean } | null {
  const catalog = { products: [{ id: "it", name: item.product }], suppliers: [] };
  for (const text of alternatives) {
    const answer = text.toLowerCase();
    if (asked === "size" && NO_SIZE.test(answer)) {
      const rest = parseVoice(`add ${item.product} ${answer.replace(NO_SIZE, " ")}`, catalog, "stock");
      return { item: rest?.type === "stock" ? { ...item, quantity: item.quantity ?? rest.quantity, cost: item.cost ?? rest.cost, price: item.price ?? rest.price } : item, noSize: true };
    }
    const size = item.size ? `size ${item.size}` : "";
    const readings = { size: [`size ${answer}`, answer], quantity: [`${size} ${answer} pieces`, `${size} ${answer}`], cost: [`${size} ${answer} rupees`] }[asked];
    for (const reading of readings) {
      const draft = parseVoice(`add ${item.product} ${reading}`, catalog, "stock");
      if (draft?.type !== "stock") continue;
      if (asked === "size" ? draft.size === "" : draft[asked] === null) continue;
      return {
        item: { ...item, size: item.size || (asked === "size" ? draft.size : ""), quantity: item.quantity ?? draft.quantity, cost: item.cost ?? draft.cost, price: item.price ?? draft.price },
        noSize: false,
      };
    }
  }
  return null;
}

/** One question, and what to do with the answer. "result" is what is known so far. */
export type Step = {
  question: string[];
  example: string;
  result: Extract<Understood, { type: "sales" | "stock" }>;
  /** The next step, or only the result when nothing is missing any more. */
  answer: (alternatives: readonly string[]) => Step | Step["result"];
};

export function saleStep(item: ItemDraft, date: string, products: readonly ShopProduct[], t: Translate, missing = missingFrom(item, products)): Step | Step["result"] {
  const result = { type: "sales" as const, items: [item], date };
  if (!missing.size && !missing.price) return result;
  return {
    question: questionFor(item, missing, products, t),
    example: t(!missing.price ? "Size 30" : missing.size ? "Size 30, 400 rupees" : "Four hundred rupees"),
    result,
    answer: (alternatives) => {
      const next = addAnswer(item, missing, alternatives, products);
      return saleStep(next.item, date, products, t, next.missing);
    },
  };
}

export function stockStep(item: StockDraft, products: readonly ShopProduct[], t: Translate, noSize = false): Step | Step["result"] {
  const result = { type: "stock" as const, items: [item] };
  const asked = missingStock(item, products, noSize);
  if (!asked) return result;
  return {
    question: [
      `${t("Add to stock")}: ${item.quantity ?? ""} ${item.product}${item.size ? `, ${t("size {size}", { size: item.size })}` : ""}.`.replace(/\s+/g, " "),
      t(STOCK_QUESTIONS[asked]),
      ...(asked === "size" ? remaining(item.product, products, t) : []),
    ],
    example: t({ size: "Size 30", quantity: "Ten pieces", cost: "Two hundred rupees" }[asked]),
    result,
    answer: (alternatives) => {
      const next = addStockAnswer(item, asked, alternatives);
      // The cost can also be typed later, so it is asked for only once.
      if (!next) return asked === "cost" ? result : stockStep(item, products, t, noSize);
      return stockStep(next.item, products, t, noSize || next.noSize);
    },
  };
}

/** Reads back what was understood and what will remain, before it is saved. */
export function readBack(result: Understood, products: readonly ShopProduct[], t: Translate): string[] {
  if (result.type === "unclear") return [t("I did not understand. Please say it again.")];
  if ((result.type !== "sales" && result.type !== "stock") || result.items.length === 0) return [];
  if (result.items.length > 1) return [t("{n} items.", { n: result.items.length }), t("Check it, then tap Save.")];
  const [item] = result.items;
  if (item.productMatch === "none") return [t("Check it, then tap Save.")];
  const name = `${item.quantity ?? ""} ${item.product}${item.size ? `, ${t("size {size}", { size: item.size })}` : ""}`.trim();
  const shelf = sizesOf(item.product, products).find((entry) => entry.size === item.size);
  const known = shelf?.tracked && shelf.quantity >= 0 ? shelf.quantity : null;
  const rupees = (amount: string) => t("{n} rupees", { n: amountForInput(amount) });
  if (result.type === "stock") {
    const { quantity, cost, price } = result.items[0];
    return [
      `${t("Add to stock")}: ${name}.`,
      ...(cost ? [t("Cost price {n} rupees.", { n: amountForInput(cost) })] : []),
      ...(price ? [t("Selling price {n} rupees.", { n: amountForInput(price) })] : []),
      ...(quantity === null ? [] : [t("{n} will be in stock.", { n: (known ?? 0) + quantity })]),
      t("Check it, then tap Save."),
    ];
  }
  const { quantity, amount } = result.items[0];
  const total = amount ?? stockTotal(products, item.product, item.size, quantity);
  return [
    `${t("Sale")}: ${name}${total ? `, ${rupees(total)}` : ""}.`,
    ...(known === null ? [] : [known >= quantity ? t("{n} will be left in stock.", { n: known - quantity }) : t("Only {n} in stock.", { n: known })]),
    t(total ? "Check it, then tap Save." : "Type the price, then tap Save."),
  ];
}
