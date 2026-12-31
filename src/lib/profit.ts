import type { Translate } from "./language";

/** Profit is null when something was sold but none of it has a cost price. "missing" counts the pieces left out of it. */
export type Profit = { profit: string | null; missing: number };

/** A loss is named in words, so its amount is shown without a minus. */
export function profitParts(profit: string) {
  const loss = profit.startsWith("-");
  return { loss, amount: loss ? profit.slice(1) : profit };
}

export const missingCostText = (missing: number, t: Translate) =>
  t(missing === 1 ? "{n} piece sold has no cost price, so it is not in the profit." : "{n} pieces sold have no cost price, so they are not in the profit.", { n: missing });
