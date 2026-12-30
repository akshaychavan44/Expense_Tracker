import type { GeminiReply } from "./gemini";
import { isDay } from "./dates";
import { fromPaise, parseAmount, toPaise } from "./money";
import { cleanName, cleanSize, findName, nameKey, nameWords } from "./names";
import { spokenNumbers, type ItemDraft, type Method, type SupplierDraft, type VoiceCatalog, type VoiceDraft } from "./voice";

/** What was said, ready to be checked by the shopkeeper. Nothing here is saved yet. */
export type Understood =
  | { type: "sales"; items: ItemDraft[]; date: string }
  | ({ type: "purchase"; items: ItemDraft[]; total: string | null; billNumber: string; paidNow: string | null; method: Method | null; date: string } & SupplierDraft)
  | ({ type: "payment"; amount: string | null; method: Method | null; date: string } & SupplierDraft)
  | { type: "answer"; sentences: string[] }
  | { type: "summary"; day: string }
  /** The page of the sales book for one day. */
  | { type: "book"; day: string }
  | { type: "unclear" };

export function fromDraft(draft: VoiceDraft, date: string): Understood {
  if (draft.type === "payment") return { ...draft, date };
  const { product, productMatch, size, quantity, amount, tagPrice } = draft;
  const items = [{ product, productMatch, size, quantity, amount, tagPrice }];
  if (draft.type === "sale") return { type: "sales", items, date };
  const { supplierId, supplierName, supplierMatch, billNumber, paidNow, method } = draft;
  return { type: "purchase", items, total: amount, billNumber, paidNow, method, date, supplierId, supplierName, supplierMatch };
}

/** Clear enough to skip Gemini: every name is known, exactly as said. A sale may lack its price, which the app asks for. */
export function isCertain(draft: VoiceDraft): boolean {
  return (
    (draft.type === "sale" || draft.amount !== null) &&
    (draft.type === "payment" || draft.productMatch === "exact") &&
    (draft.type === "sale" || draft.supplierMatch === "exact")
  );
}

/**
 * Turns Gemini's reply into drafts without trusting it: an amount that was not spoken is
 * dropped, and a name that had to be guessed is marked so the shopkeeper checks it.
 */
export function fromReply(reply: GeminiReply, heard: readonly string[], catalog: VoiceCatalog, today: string): Understood {
  const numbers = spokenNumbers(heard);
  const keys = heard.map(nameKey);
  const words = new Set(heard.flatMap(nameWords));
  const date = reply.date && isDay(reply.date) && reply.date <= today ? reply.date : today;

  const spokenAmount = (value: number | null): string | null => {
    const amount = value === null || value <= 0 ? null : parseAmount(String(value));
    return amount && numbers.has(toPaise(amount)) ? amount : null;
  };
  const item = (raw: GeminiReply["items"][number]): ItemDraft => {
    const quantity = Number.isInteger(raw.quantity) && raw.quantity > 0 && raw.quantity <= 100_000 ? raw.quantity : 1;
    const said = spokenAmount(raw.amount);
    const match = findName(raw.product, catalog.products);
    const product = match?.item.name ?? cleanName(raw.product).slice(0, 80);
    const key = nameKey(product);
    const heardIt = key !== "" && keys.some((spoken) => spoken.includes(key));
    return {
      product,
      productMatch: !key ? "none" : !match ? "new" : match.exact && heardIt ? "exact" : "guess",
      size: cleanSize(raw.size).slice(0, 20),
      quantity,
      amount: said && raw.amount_is === "each" ? fromPaise(toPaise(said) * quantity) : said,
      tagPrice: spokenAmount(raw.tag_price),
    };
  };
  const supplier = (): SupplierDraft => {
    const name = cleanName(reply.supplier ?? "").slice(0, 80);
    const none: SupplierDraft = { supplierId: null, supplierName: "", supplierMatch: "none" };
    if (!nameKey(name)) return none;
    const match = findName(name, catalog.suppliers, { allowPartial: true });
    if (!match) return { supplierId: null, supplierName: name, supplierMatch: "new" };
    const found = { supplierId: match.item.id, supplierName: match.item.name };
    const spoken = nameWords(match.item.name).filter((word) => words.has(word));
    if (spoken.length === 0) return { ...found, supplierMatch: "guess" };
    // "Sharma" with two Sharmas is not for Gemini to decide: money would go to the wrong account.
    const sure = findName(spoken.join(" "), catalog.suppliers, { allowPartial: true });
    return sure?.item.id === match.item.id ? { ...found, supplierMatch: "exact" } : none;
  };

  if (reply.intent === "payment") {
    return { type: "payment", ...supplier(), amount: spokenAmount(reply.paid), method: reply.method, date };
  }
  const items = reply.items.slice(0, 20).map(item);
  if (items.length === 0) return { type: "unclear" };
  if (reply.intent === "sale") return { type: "sales", items, date };
  if (reply.intent !== "purchase") return { type: "unclear" };
  const sum = items.every((line) => line.amount) ? fromPaise(items.reduce((all, line) => all + toPaise(line.amount!), 0)) : null;
  return {
    type: "purchase",
    ...supplier(),
    items,
    total: spokenAmount(reply.bill_total) ?? sum,
    billNumber: cleanName(reply.bill_number ?? "").slice(0, 40),
    paidNow: spokenAmount(reply.paid),
    method: reply.method,
    date,
  };
}
