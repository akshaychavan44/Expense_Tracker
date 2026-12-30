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
        className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.9375rem] font-medium text-muted hover:text-ink aria-[current]:text-denim"
      >
        <Icon aria-hidden size={24} strokeWidth={active ? 2.25 : 1.75} />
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
          className="-mt-8 grid size-20 place-items-center justify-self-center rounded-full border-[5px] border-paper bg-denim text-white shadow-[0_8px_20px_-6px_rgb(42_53_112/0.6)] hover:bg-denim-deep active:bg-denim-deep"
        >
          <Mic aria-hidden size={32} strokeWidth={2} />
        </button>
        {LINKS.slice(2).map(link)}
      </div>
    </nav>
  );
}
