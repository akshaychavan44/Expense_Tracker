"use client";

import { House, Mic, Package, ReceiptIndianRupee, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslate } from "./language";
import { MICS, useVoice } from "./voice";

const LINKS = [
  { href: "/", label: "Home", icon: House },
  { href: "/sales", label: "Sales", icon: ReceiptIndianRupee },
  { href: "/suppliers", label: "Suppliers", icon: Users },
  { href: "/stock", label: "Stock", icon: Package },
];

/** The mic does the work of the page it is on. Anywhere else it asks what to record. */
function micFor(path: string) {
  if (path.startsWith("/sales")) return "sale";
  if (path.startsWith("/stock")) return "stock";
  if (/^\/(suppliers|purchases|payments)/.test(path)) return "supplier";
  return undefined;
}

export function BottomNav() {
  const t = useTranslate();
  const path = usePathname();
  const speak = useVoice();
  const mic = micFor(path);
  const micLabel = mic ? t(MICS[mic].label) : t("Speak");
  const link = ({ href, label, icon: Icon }: (typeof LINKS)[number]) => {
    const active = href === "/" ? path === "/" : path.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className="group flex min-h-18 flex-col items-center justify-center gap-1 rounded-xl text-[0.875rem] font-semibold text-muted hover:text-ink aria-[current]:text-ink"
      >
        <span className="grid h-8 w-14 place-items-center rounded-full transition-colors group-hover:bg-sky-tint group-aria-[current]:bg-sky">
          <Icon aria-hidden size={22} strokeWidth={active ? 2.25 : 1.75} />
        </span>
        {t(label)}
      </Link>
    );
  };
  return (
    <nav aria-label={t("Main")} className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-xl grid-cols-[1fr_1fr_5.5rem_1fr_1fr] items-center px-2">
        {LINKS.slice(0, 2).map(link)}
        <button type="button" onClick={() => speak(mic)} className="group -mt-9 flex flex-col items-center justify-self-center rounded-2xl text-[0.875rem] leading-tight font-bold">
          <span className="grid size-18 place-items-center rounded-full border-[5px] border-white bg-lime text-ink shadow-[0_10px_24px_-8px_rgb(14_15_18/0.45)] group-hover:bg-lime-deep group-active:bg-lime-deep">
            <Mic aria-hidden size={30} strokeWidth={2} />
          </span>
          <span className="max-w-22 text-center text-balance">{micLabel}</span>
        </button>
        {LINKS.slice(2).map(link)}
      </div>
    </nav>
  );
}
