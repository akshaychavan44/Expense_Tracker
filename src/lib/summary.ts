import { english, type Translate } from "./language";
import { amountForInput } from "./money";
import { missingCostText, profitParts, type Profit } from "./profit";

export type SoldItem = {
  product: string;
  size: string;
  sold: number;
  amount: string;
  /** Pieces left now, or null when the shelf was never counted. */
  left: number | null;
};

const YESTERDAY = /\byesterday/;
const ASKS = [
  /\b(summary|summery|summaries|some mary|report)\b/,
  /\bwhat\b.*\b(sold|sell|sale|sales|left|remaining)\b/,
  /^(?!.*\b(month|week|year)\b).*\bprofit\b/,
  /\bhow (much|many)\b.*\b(sold|sell|sale|sales|left|remaining|stock)\b/,
];

/** Whether any version of what was heard asks for the day's summary, and for which day. */
export function askedSummary(alternatives: readonly string[]): "today" | "yesterday" | null {
  const asked = alternatives.map((text) => text.toLowerCase()).find((text) => ASKS.some((ask) => ask.test(text)));
  if (!asked) return null;
  return YESTERDAY.test(asked) ? "yesterday" : "today";
}

const BOOK = /^\W*(?:please )?(?:show|open|see)?(?: me)? ?(?:the )?(today|yesterday)?(?:'?s)? ?(?:sales?|book|sales? book|sales? page|sales? list|cash memo|memo|note ?book|khata|khata ?book)\W*$/;

/** "Today's sale" or "show yesterday's book": opens that page of the sales book. */
export function askedBook(alternatives: readonly string[]): "today" | "yesterday" | null {
  for (const text of alternatives) {
    const match = BOOK.exec(text.toLowerCase().replace(/’/g, "'"));
    if (match) return match[1] === "yesterday" ? "yesterday" : "today";
  }
  return null;
}

/** Longer lists take minutes to hear, so the rest is left for the screen. */
const MOST_READ = 15;

/** The summary as short sentences, to be read aloud one after another. */
export function summarySentences(dayName: string, items: readonly SoldItem[], total: string, profit: Profit, t: Translate = english): string[] {
  if (items.length === 0) return [t("Nothing sold {day}.", { day: dayName })];
  const count = items.reduce((sum, item) => sum + item.sold, 0);
  const sentences = [t(count === 1 ? "{n} piece sold {day}, for {amount} rupees." : "{n} pieces sold {day}, for {amount} rupees.", { n: count, day: dayName, amount: amountForInput(total) })];
  if (profit.profit !== null) {
    const { loss, amount } = profitParts(profit.profit);
    sentences.push(t(loss ? "Loss {amount} rupees." : "Profit {amount} rupees.", { amount: amountForInput(amount) }));
  }
  if (profit.missing > 0) sentences.push(missingCostText(profit.missing, t));
  for (const item of items.slice(0, MOST_READ)) {
    const name = item.size ? `${item.product}, ${t("size {size}", { size: item.size })}` : item.product;
    const left = item.left === null ? t("stock not counted") : item.left === 0 ? t("none left") : t("{n} left", { n: item.left });
    sentences.push(`${name}. ${t("{n} sold", { n: item.sold })}, ${left}.`);
  }
  const more = items.length - MOST_READ;
  if (more > 0) sentences.push(t("{n} more on the screen.", { n: more }));
  return sentences;
}
