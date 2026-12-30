"use client";

import { House, Mic, Package, ReceiptIndianRupee, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useVoice } from "./voice";

const LINKS = [
  { href: "/", label: "Home", icon: House },
  { href: "/sales", label: "Sales", icon: ReceiptIndianRupee },
  { href: "/suppliers", label: "Suppliers", icon: Users },
  { href: "/stock", label: "Stock", icon: Package },
];

export function BottomNav() {
  const path = usePathname();
  const speak = useVoice();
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
        {label}
      </Link>
    );
  };
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-xl grid-cols-[1fr_1fr_5.5rem_1fr_1fr] items-center px-2">
        {LINKS.slice(0, 2).map(link)}
        <button
          type="button"
          onClick={speak}
          aria-label="Speak an entry"
          className="-mt-9 grid size-20 place-items-center justify-self-center rounded-full border-[5px] border-white bg-lime text-ink shadow-[0_10px_24px_-8px_rgb(14_15_18/0.45)] hover:bg-lime-deep active:bg-lime-deep"
        >
          <Mic aria-hidden size={32} strokeWidth={2} />
        </button>
        {LINKS.slice(2).map(link)}
      </div>
    </nav>
  );
}
