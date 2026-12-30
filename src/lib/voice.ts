// Turns a spoken sentence into a draft entry. It never saves anything: the draft is
// always shown to the shopkeeper first. When a detail was not clearly said it is left
// empty rather than guessed, above all the price.

import { fromPaise, parseAmount, toPaise } from "./money";
import { cleanSize, findName, nameWords, type Named } from "./names";

export type Method = "cash" | "upi" | "bank";

export type ItemDraft = {
  product: string;
  /** "guess" means a known product that only sounded like what was said. */
  productMatch: "exact" | "guess" | "new" | "none";
  size: string;
  quantity: number;
  amount: string | null;
  /** The price on the tag, when it was said besides what the customer paid. */
  tagPrice: string | null;
};
export type SupplierDraft = {
  supplierId: string | null;
  supplierName: string;
  supplierMatch: "exact" | "guess" | "new" | "none";
};

/** Pieces to add to what is on the shelf. The cost is what the shop paid for one piece, the price what it sells for. */
export type StockDraft = Pick<ItemDraft, "product" | "productMatch" | "size"> & { quantity: number | null; cost: string | null; price: string | null };

export type VoiceDraft =
  | ({ type: "sale" } & ItemDraft)
  | ({ type: "stock" } & StockDraft)
  | ({ type: "purchase"; billNumber: string; paidNow: string | null; method: Method | null } & ItemDraft &
      SupplierDraft)
  | ({ type: "payment"; amount: string | null; method: Method | null } & SupplierDraft);

/** Which mic was tapped. Each records only its own kind of entry, whatever words are used. */
export const PURPOSES = ["sale", "stock", "supplier", "ask"] as const;
export type Purpose = (typeof PURPOSES)[number];

export type VoiceCatalog = { products: readonly Named[]; suppliers: readonly Named[] };

const SMALL: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const BIG: Record<string, number> = { thousand: 1000, lakh: 100_000, lac: 100_000 };

/** Reads one number starting at a word. "four fifty" is 450, as people say prices. */
function readNumber(words: string[], start: number, isSize: boolean): { value: number; end: number } | null {
  let total = 0;
  let current = 0;
  let last: "" | "small" | "tens" | "hundred" | "big" = "";
  let i = start;
  for (; i < words.length; i++) {
    const word = words[i];
    const next = words[i + 1];
    if (word in SMALL) {
      const value = SMALL[word];
      if (last === "small" || (last === "tens" && value > 9)) break;
      // "size thirty four hundred" is size 30 and 400 rupees, not size 34.
      if (isSize && last === "tens" && (next === "hundred" || next in BIG || next in TENS)) break;
      current += value;
      last = "small";
      if (isSize) {
        i++;
        break;
      }
    } else if (word in TENS) {
      if (last === "tens") break;
      if (last === "small" && current % 100 !== 0) {
        if (current >= 100) break;
        current *= 100;
      }
      current += TENS[word];
      last = "tens";
    } else if (word === "hundred" && !isSize && last !== "tens" && last !== "hundred" && current < 100) {
      current = (current || 1) * 100;
      last = "hundred";
    } else if (word in BIG && !isSize && last !== "") {
      total += (current || 1) * BIG[word];
      current = 0;
      last = "big";
    } else if (word === "and" && (last === "hundred" || last === "big") && (next in SMALL || next in TENS)) {
      continue;
    } else {
      break;
    }
  }
  return last === "" ? null : { value: total + current, end: i };
}

function numbersToDigits(text: string): string {
  const words = text.split(" ");
  const out: string[] = [];
  for (let i = 0; i < words.length; ) {
    const number = readNumber(words, i, words[i - 1] === "size");
    if (number) {
      out.push(String(number.value));
      i = number.end;
    } else {
      out.push(words[i++]);
    }
  }
  return out.join(" ");
}

function normalise(raw: string): string {
  return ` ${raw} `
    .toLowerCase()
    .normalize("NFKC")
    .replace(/₹/g, " cur ")
    .replace(/\/-/g, " rs ")
    // "size 30, 400" is sometimes written as "size 30,400" or "size 30400".
    .replace(/\bsize\s+(\d{2}),?([1-9]\d{2,3})\b/g, "size $1 $2")
    .replace(/(\d),(?=\d{2,3}(\D|$))/g, "$1")
    .replace(/\bt[\s-]+shirt/g, "tshirt")
    .replace(/(\d)\s*[-–]\s*(\d)/g, "$1 to $2")
    .replace(/\b(rs|no)\./g, "$1 ")
    .replace(/\.(?!\d)/g, " ")
    .replace(/[^\p{L}\p{M}\p{N}. ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Swaps known names for placeholders before anything else is read, so a brand called
 * "Two Kids" is not taken as a quantity of two.
 */
function protectNames(text: string, names: readonly Named[], letter: string) {
  const words = text.split(" ");
  const held: string[] = [];
  const keys = names
    .map((item) => nameWords(item.name).join(""))
    .filter((key) => key !== "")
    .sort((a, b) => b.length - a.length);
  for (const key of keys) {
    for (let i = 0; i < words.length; i++) {
      let joined = "";
      for (let j = i; j < words.length && joined.length < key.length; j++) {
        joined += nameWords(words[j]).join("");
        if (joined === key) {
          held.push(words.splice(i, j - i + 1, `${letter}q${held.length}q`).join(" "));
          break;
        }
      }
    }
  }
  const restore = (part: string) =>
    part.replace(new RegExp(`${letter}q(\\d+)q`, "g"), (_, n) => held[Number(n)]);
  return { text: words.join(" "), restore };
}

const SALE = /\b(sell|sells|sold|sale|sales|selling)\b/;
const PURCHASE = /\b(bought|buy|buying|purchase|purchased|purchases|received)\b/;
const PAYMENT = /\b(paid|pay|paying|payment|gave|give|given)\b/;

const ADDING = /\b(add|put|fill|insert)\b/;
const NOT_ADDING = /\b(how|what|which|left|remaining|suppliers?|money)\b/;

const NUM = "(\\d+(?:\\.\\d{1,2})?)";
const METHODS: [Method, RegExp][] = [
  ["upi", /\b(?:by |through |on |via )?(?:upi|u p i|g ?pay|google pay|phone ?pe|phone pay|pay ?tm|online)\b/],
  ["bank", /\b(?:by |through |via |in )?(?:bank transfer|bank|cheque|check|neft|rtgs|imps)\b/],
  ["cash", /\b(?:by |in )?cash\b/],
];
const FILLER = new Set(
  ("sell sells sold sale sales selling bought buy buying purchase purchased purchases received paid pay " +
    "paying payment gave give given of for at the a an to from by in with and please rupee rupees rs cur " +
    "piece pieces pcs pc nos unit units item items pair pairs each per total price amount quantity qty " +
    "size rate cost costing only add put fill insert stock inventory new entry record bill number no i we have today money")
    .split(" "),
);

/** The largest size seen on a garment label. A lone number above this is a price. */
const LARGEST_SIZE = 90;

/** The kind of entry, from the mic that was tapped or else from the words. */
function typeOf(text: string, purpose?: Purpose): VoiceDraft["type"] {
  if (purpose === "sale" || purpose === "stock") return purpose;
  if (PURCHASE.test(text)) return "purchase";
  if (purpose === "supplier") return PAYMENT.test(text) ? "payment" : "purchase";
  if (SALE.test(text)) return "sale";
  if (PAYMENT.test(text)) return "payment";
  return ADDING.test(text) && !NOT_ADDING.test(text) ? "stock" : "sale";
}

export function parseVoice(raw: string, catalog: VoiceCatalog, purpose?: Purpose): VoiceDraft | null {
  let text = normalise(raw);
  if (!text) return null;
  // "Cell jeans" and "sail jeans" are how "sell jeans" is often heard.
  text = text.replace(/^(cell|sail|sel|cel)\b/, "sell");

  const type = typeOf(text, purpose);

  const suppliers = protectNames(text, type === "sale" || type === "stock" ? [] : catalog.suppliers, "s");
  const products = protectNames(suppliers.text, type === "payment" ? [] : catalog.products, "p");
  text = numbersToDigits(products.text);

  /** Removes the first match and returns its captured groups. */
  const take = (pattern: RegExp): string[] | null => {
    const match = pattern.exec(text);
    if (!match) return null;
    text = `${text.slice(0, match.index)} | ${text.slice(match.index + match[0].length)}`
      .replace(/\s+/g, " ")
      .trim();
    return match.slice(1).map((group) => group ?? "");
  };
  const takeMethod = (): Method | null => {
    for (const [method, pattern] of METHODS) if (take(pattern)) return method;
    return null;
  };
  const takeAmount = (): string | null =>
    (take(new RegExp(`\\b(?:cur|rs|inr) ${NUM}(?: rupees?| rs)?\\b`)) ??
      take(new RegExp(`\\b${NUM} (?:rupees?|rs|bucks)\\b`)) ??
      take(new RegExp(`\\b(?:total|price|amount) (?:is |of )?${NUM}\\b`)) ??
      take(new RegExp(`\\b(?:for|at) ${NUM}(?= \\||$| from| only| total| size)`)))?.[0] ?? null;
  const leftover = () => text.split(" ").filter((word) => word && word !== "|" && !FILLER.has(word));

  const matchSupplier = (spoken: string): SupplierDraft => {
    const name = suppliers.restore(spoken).trim();
    const match = findName(name, catalog.suppliers, { allowPartial: true });
    if (match) {
      return {
        supplierId: match.item.id,
        supplierName: match.item.name,
        supplierMatch: match.exact ? "exact" : "guess",
      };
    }
    return { supplierId: null, supplierName: titleCase(name), supplierMatch: name ? "new" : "none" };
  };

  if (type === "payment") {
    const method = takeMethod();
    let amount = takeAmount();
    const words = leftover();
    if (amount === null) {
      const index = words.findIndex((word) => /^\d/.test(word));
      if (index >= 0) amount = words.splice(index, 1)[0];
    }
    const spoken = words.filter((word) => !/^\d/.test(word)).join(" ");
    return { type, ...matchSupplier(spoken), amount: toAmount(amount), method };
  }

  let supplier: SupplierDraft | null = null;
  let billNumber = "";
  let paidNow: string | null = null;
  let method: Method | null = null;
  if (type === "purchase") {
    billNumber = take(/\bbill (?:number |no )?(\d+)\b/)?.[0] ?? "";
    paidNow = toAmount(take(new RegExp(`\\b(?:and )?(?:paid|gave) (?:cur |rs )?${NUM}(?: rupees?| rs)?\\b`))?.[0] ?? null);
    method = takeMethod();
    const known = take(/\b(?:from |by )?(sq\d+q)/);
    const named =
      known ??
      take(/\bfrom ((?:(?!size\b|for\b|at\b|cur\b|rs\b|of\b|total\b|bill\b|pq\d)[\p{L}\p{M}]+ ?)+)/u);
    supplier = matchSupplier(named?.[0] ?? "");
  }

  let size = "";
  const ages = take(/\b(?:size )?(\d{1,2})(?: to (\d{1,2}))? (years?|yrs?|months?)\b(?: old)?/);
  if (ages) {
    size = `${ages[0]}${ages[1] ? `-${ages[1]}` : ""} ${ages[2].startsWith("m") ? "months" : "years"}`;
  } else {
    const named = take(/\bsize (?:number |no )?(\d{1,3} to \d{1,3}|\d{1,3}|double xl|triple xl|x{1,3}l|\dxl|xs|s|m|l|small|medium|large|free)\b/)
      ?? take(/\b(double xl|triple xl|x{1,3}l|\dxl|xs)\b(?: size)?/);
    if (named) size = named[0].replace("double xl", "xxl").replace("triple xl", "xxxl");
  }

  // While adding stock a plain price is the cost. The selling price has to be called that.
  const labelled = (name: string) => type !== "stock" ? null
    : take(new RegExp(`\\b(?:${name})(?: (?:of|for) (?:1|a|per) piece)? (?:is |of |at )?(?:cur |rs )?${NUM}(?: rupees?| rs)?(?: each| per piece)?\\b`));
  const selling = labelled("(?:selling|sell|sale) (?:price|rate)");
  const cost = labelled("(?:cost|costing|buying|bought|purchase) (?:price|rate)|cost|costing");

  const tag = supplier
    ? null
    : take(new RegExp(`\\b(?:tag price|tag|mrp|m r p|marked price|printed price) (?:is |of )?(?:cur |rs )?${NUM}(?: rupees?| rs)?\\b`));
  let each = take(new RegExp(`\\b(?:at |for )?(?:cur |rs )?${NUM}(?: rupees?| rs)? (?:each|per (?:piece|pc|item|pair)|a piece)\\b`));
  const rate = take(new RegExp(`\\b(?:at )?(?:the )?rate (?:of |is )?(?:cur |rs )?${NUM}(?: rupees?| rs)?\\b`));
  let amount = each ? null : takeAmount();

  let quantity: number | null = null;
  const dozen = take(/\b(?:(\d{1,3}) |a )?dozens?\b/);
  if (dozen) quantity = Number(dozen[0] || 1) * 12;
  quantity ??= numberOrNull(take(/\b(?:quantity|qty) (?:is |of )?(\d{1,4})\b/)?.[0]);
  quantity ??= numberOrNull(take(/\b(\d{1,4}) (?:pieces?|pcs?|nos|units?|items?|pairs?)\b/)?.[0]);

  // Numbers nobody labelled, read the way the notebook is written: "2 leggings 150".
  const words = leftover();
  if (quantity === null && /^\d+$/.test(words[0] ?? "") && words.length > 1) {
    const first = Number(words[0]);
    if (first < 100 || amount !== null || type === "purchase") {
      quantity = first;
      words.shift();
    }
  }
  const loose = words.filter((word) => /^\d/.test(word));
  if (!size && loose.length > 0 && Number(loose[0]) <= LARGEST_SIZE) size = loose.shift()!;
  if (amount === null && !each && loose.length > 0) amount = loose.pop()!;

  // "Rate 500, 350" is the tag and the price paid, as in the paper book. A rate alone is per piece.
  if (rate && amount === null) each ??= rate;
  const tagPrice = tag ?? (rate && !supplier && each !== rate ? rate : null);

  const counted = quantity && quantity > 0 ? quantity : null;
  quantity = counted ?? 1;
  const unitPrice = each?.[0] ?? amount;
  if (each) {
    const unit = parseAmount(each[0]);
    if (unit) amount = fromPaise(toPaise(unit) * quantity);
  }

  const spoken = products.restore(words.filter((word) => !/^\d/.test(word)).join(" ")).trim();
  const match = findName(spoken, catalog.products);
  const item: ItemDraft = {
    product: match ? match.item.name : sentenceCase(spoken),
    productMatch: match ? (match.exact ? "exact" : "guess") : spoken ? "new" : "none",
    size: cleanSize(size),
    quantity,
    amount: toAmount(amount),
    tagPrice: toAmount(tagPrice?.[0] ?? null),
  };
  if (type === "stock") {
    return { type, product: item.product, productMatch: item.productMatch, size: item.size, quantity: counted, cost: toAmount(cost?.[0] ?? unitPrice), price: toAmount(selling?.[0] ?? tagPrice?.[0] ?? null) };
  }
  if (!supplier) return { type: "sale", ...item };
  return { type: "purchase", ...item, ...supplier, billNumber, paidNow, method };
}

/** Every number said, in paise. Used to refuse a price that nobody spoke. */
export function spokenNumbers(alternatives: readonly string[]): Set<number> {
  const found = alternatives.flatMap((text) => numbersToDigits(normalise(text)).match(/\d+(?:\.\d{1,2})?/g) ?? []);
  return new Set(found.flatMap((number) => {
    const amount = parseAmount(number);
    return amount ? [toPaise(amount)] : [];
  }));
}

/** Speech recognition offers a few versions of what it heard. Pick the most useful one. */
export function bestVoiceDraft(
  alternatives: readonly string[],
  catalog: VoiceCatalog,
  purpose?: Purpose,
): { text: string; draft: VoiceDraft } | null {
  let best: { text: string; draft: VoiceDraft; score: number } | null = null;
  for (const text of alternatives) {
    const draft = parseVoice(text, catalog, purpose);
    if (!draft) continue;
    let score = (draft.type === "stock" ? draft.quantity : draft.amount) ? 1 : 0;
    if (draft.type !== "payment") score += { exact: 3, guess: 1, new: 0, none: -3 }[draft.productMatch];
    if (draft.type !== "sale" && draft.type !== "stock") score += { exact: 3, guess: 1, new: 0, none: -1 }[draft.supplierMatch];
    if (!best || score > best.score) best = { text, draft, score };
  }
  return best && { text: best.text, draft: best.draft };
}

function toAmount(value: string | null): string | null {
  const amount = value === null ? null : parseAmount(value);
  return amount === "0.00" ? null : amount;
}

function numberOrNull(value: string | undefined): number | null {
  return value ? Number(value) : null;
}

function sentenceCase(text: string): string {
  const fixed = text.replace(/\btshirt/g, "T-shirt");
  return fixed.charAt(0).toUpperCase() + fixed.slice(1);
}

function titleCase(text: string): string {
  return text.replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase());
}
