import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { Translate } from "@/lib/language";
import { formatRupees } from "@/lib/money";
import { missingCostText, profitParts, type Profit } from "@/lib/profit";

/** The amount, with a loss named as one. */
export function ProfitAmount({ profit: { profit }, t, className = "" }: { profit: Profit; t: Translate; className?: string }) {
  if (profit === null) return <span className="block leading-8 font-medium text-purchase">{t("Cost price missing")}</span>;
  const { loss, amount } = profitParts(profit);
  return <span className={`money ${loss ? "text-danger" : ""} ${className}`}>{loss && `${t("Loss")} `}{formatRupees(amount)}</span>;
}

/** The profit of one day. Opens the page with every day of its month. */
export function ProfitRow({ profit, day, t, className = "" }: { profit: Profit; day: string; t: Translate; className?: string }) {
  return (
    <Link href={`/profit?day=${day}`} className={`flex min-h-14 items-center gap-2 rounded-2xl bg-sale-tint px-4 py-2 hover:brightness-95 active:brightness-95 ${className}`}>
      <span className="grow font-medium">{t("Profit")}</span>
      <ProfitAmount profit={profit} t={t} className="text-xl" />
      <ChevronRight aria-hidden size={20} className="shrink-0" />
    </Link>
  );
}

export function ProfitNote({ missing, t, className = "" }: { missing: number; t: Translate; className?: string }) {
  return (
    <p className={`rounded-2xl bg-purchase-tint px-4 py-3 ${className}`}>
      {missingCostText(missing, t)}{" "}
      <Link href="/stock" className="font-semibold underline underline-offset-4">{t("Add cost prices in Stock")}</Link>
    </p>
  );
}
