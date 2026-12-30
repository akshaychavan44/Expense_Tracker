import { ChevronRight, DatabaseBackup, HandCoins, Settings2, ShoppingBag, Truck, Users, Volume2 } from "lucide-react";
import Link from "next/link";
import { buttonClass } from "@/components/button-class";
import { METHOD_NAMES } from "@/components/method-names";
import { EntryRow, pieces, Rows, withSize } from "@/components/rows";
import { Empty } from "@/components/ui";
import { formatDay } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { requireUser } from "@/server/auth";
import { getDashboard, type Activity } from "@/server/dashboard";

const ACTIONS = [
  { href: "/sales/new", label: "Add sale", icon: ShoppingBag, look: "bg-sale-tint text-sale" },
  { href: "/purchases/new", label: "New purchase", icon: Truck, look: "bg-purchase-tint text-purchase" },
  { href: "/suppliers", label: "Suppliers", icon: Users, look: "bg-denim-tint text-denim" },
  { href: "/payments", label: "Payments", icon: HandCoins, look: "bg-payment-tint text-payment" },
];

const HREF = { sale: "/sales", purchase: "/purchases", payment: "/payments" };

function detail(item: Activity) {
  const day = formatDay(item.date).replace(/^(Today|Yesterday)$/, (word) => word.toLowerCase());
  if (item.kind === "payment") return `Paid by ${METHOD_NAMES[item.detail as keyof typeof METHOD_NAMES]}, ${day}`;
  return `${pieces(item.quantity)}, ${day}`;
}

export default async function HomePage() {
  await requireUser();
  const home = await getDashboard();
  return (
    <>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Khade Khata</h1>
        <Link href="/account" aria-label="Account" className="-mr-3 grid size-12 place-items-center rounded-full text-muted hover:bg-denim-tint">
          <Settings2 aria-hidden size={22} strokeWidth={1.75} />
        </Link>
      </header>

      {home.backupDue && (
        <Link href="/backup" className="mb-4 flex min-h-14 items-center gap-3 rounded-2xl bg-purchase-tint px-4 font-medium text-purchase hover:brightness-95">
          <DatabaseBackup aria-hidden size={22} strokeWidth={1.75} className="shrink-0" />
          <span className="grow">Over a week without a backup. Save one now.</span>
          <ChevronRight aria-hidden size={20} className="shrink-0" />
        </Link>
      )}

      <Link href="/sales" className="stitched block rounded-[22px] bg-denim px-7 py-7 text-white hover:bg-denim-deep active:bg-denim-deep">
        <span className="block text-lg text-white/85">Sold today</span>
        <span className="money mt-1 block text-6xl leading-none">{formatRupees(home.sold)}</span>
        <span className="mt-3 block text-lg text-white/85">{pieces(home.soldPieces)}</span>
      </Link>

      <div className="mt-3 grid grid-cols-2 gap-3">
        {[
          { href: "/suppliers", label: "Suppliers to pay", value: formatRupees(home.owed) },
          { href: "/stock", label: "Pieces in stock", value: new Intl.NumberFormat("en-IN").format(home.stock) },
        ].map((item) => (
          <Link key={item.href} href={item.href} className="rounded-2xl bg-white px-4 py-3.5 hover:bg-denim-tint active:bg-denim-tint">
            <span className="flex items-center justify-between text-muted">
              {item.label} <ChevronRight aria-hidden size={18} />
            </span>
            <span className="money mt-0.5 block text-2xl">{item.value}</span>
          </Link>
        ))}
      </div>

      <nav aria-label="Quick actions" className="mt-7 grid grid-cols-2 gap-3">
        {ACTIONS.map(({ href, label, icon: Icon, look }) => (
          <Link key={href} href={href} className="flex min-h-20 items-center gap-3 rounded-2xl bg-white px-4 text-lg max-[359px]:flex-col max-[359px]:items-start max-[359px]:gap-2 max-[359px]:py-3 leading-tight font-semibold ring-1 ring-line hover:ring-2 hover:ring-denim active:bg-denim-tint">
            <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${look}`}>
              <Icon aria-hidden size={24} strokeWidth={1.75} />
            </span>
            {label}
          </Link>
        ))}
      </nav>

      <Link href="/summary" className={`${buttonClass("quiet")} mt-3 w-full`}>
        <Volume2 aria-hidden size={22} strokeWidth={1.75} /> Today&apos;s summary
      </Link>

      <section className="mt-8">
        <h2 className="mb-3 text-xl font-semibold">Recent</h2>
        {home.activity.length === 0 ? (
          <Empty>Nothing saved yet. Tap the mic below and say what you sold.</Empty>
        ) : (
          <Rows>
            {home.activity.map((item) => (
              <EntryRow key={item.id} kind={item.kind} href={`${HREF[item.kind]}/${item.id}`} title={item.kind === "sale" ? withSize(item.title, item.detail) : item.title} detail={detail(item)} amount={item.amount} />
            ))}
          </Rows>
        )}
      </section>
    </>
  );
}
