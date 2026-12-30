import { formatRupees } from "@/lib/money";

/** The one figure a page is about, on a stroke of highlighter. Long amounts are set smaller to fit a phone. */
export function BigMoney({ amount, className = "" }: { amount: string; className?: string }) {
  const text = formatRupees(amount);
  const size = text.length <= 7 ? "text-[clamp(3rem,17vw,4.25rem)]" : text.length <= 10 ? "text-[clamp(2.25rem,12vw,3.25rem)]" : "text-[clamp(1.75rem,9vw,2.5rem)]";
  return <span className={`money marker leading-[1.02] ${size} ${className}`}>{text}</span>;
}
