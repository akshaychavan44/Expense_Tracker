import { ArrowDownLeft, ArrowUpRight, Truck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { english, type Translate } from "@/lib/language";
import { formatRupees } from "@/lib/money";
import { Say } from "./language";

const KINDS = {
  sale: { icon: ArrowDownLeft, look: "bg-sale-tint text-sale", name: "Sale" },
  purchase: { icon: Truck, look: "bg-purchase-tint text-purchase", name: "Bill" },
  payment: { icon: ArrowUpRight, look: "bg-payment-tint text-payment", name: "Payment" },
};

export function Rows({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white">{children}</ul>;
}

export function EntryRow({ kind, href, title, detail, amount, note }: { kind: keyof typeof KINDS; href: string; title: string; detail: string; amount: string; note?: ReactNode }) {
  const { icon: Icon, look, name } = KINDS[kind];
  return (
    <li>
      <Link href={href} className="flex min-h-18 items-center gap-3.5 px-4 py-3 hover:bg-sky-tint/50 active:bg-sky-tint">
        <span className={`grid size-11 shrink-0 place-items-center rounded-full ${look}`}>
          <Icon aria-hidden size={20} strokeWidth={2} />
          <span className="sr-only"><Say>{name}</Say></span>
        </span>
        <span className="min-w-0 grow">
          <span className="block truncate text-lg leading-snug font-semibold tracking-[-0.01em]">{title}</span>
          <span className="meta block truncate text-muted">{detail}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="money block text-lg leading-snug">{formatRupees(amount)}</span>
          {note && <span className="block text-muted">{note}</span>}
        </span>
      </Link>
    </li>
  );
}

export const pieces = (count: number, t: Translate = english) => t(count === 1 ? "{n} piece" : "{n} pieces", { n: count });
export const withSize = (product: string, size: string, t: Translate = english) => (size ? `${product}, ${/^\d/.test(size) && !/[a-z]/i.test(size) ? t("size {size}", { size }) : size}` : product);
