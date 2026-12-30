import { formatRupees, toPaise } from "./money";

/** What is owed, in words. A negative balance is an advance the supplier holds. */
export function owedText(balance: string) {
  const paise = toPaise(balance);
  if (paise === 0) return "Nothing due";
  return paise > 0 ? `${formatRupees(balance)} due` : `${formatRupees(balance.slice(1))} advance`;
}
