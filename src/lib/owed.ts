import { english, type Translate } from "./language";
import { formatRupees, toPaise } from "./money";

/** What is owed, in words. A negative balance is an advance the supplier holds. */
export function owedText(balance: string, t: Translate = english) {
  const paise = toPaise(balance);
  if (paise === 0) return t("Nothing due");
  return paise > 0 ? t("{amount} due", { amount: formatRupees(balance) }) : t("{amount} advance", { amount: formatRupees(balance.slice(1)) });
}
