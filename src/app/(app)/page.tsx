import { ArrowUpRight, BookOpen, ChevronRight, DatabaseBackup, HandCoins, Settings2, ShoppingBag, Truck, Users, Volume2 } from "lucide-react";
import Link from "next/link";
import { BigMoney } from "@/components/big-money";
import { buttonClass } from "@/components/button-class";
import { LanguageSwitch } from "@/components/language";
import { METHOD_NAMES } from "@/components/method-names";
import { ProfitAmount } from "@/components/profit";
import { EntryRow, pieces, Rows, withSize } from "@/components/rows";
import { SpeakButtons } from "@/components/speak-buttons";
import { Empty } from "@/components/ui";
import { addDays, formatDay, locale, today } from "@/lib/dates";
import type { Translate } from "@/lib/language";
import { formatRupees } from "@/lib/money";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";
import { getDashboard, type Activity } from "@/server/dashboard";
import { getProfit } from "@/server/profit";

const ACTIONS = [
  { href: "/sales/new", label: "Add sale", icon: ShoppingBag, look: "bg-sale-tint" },
  { href: "/purchases/new", label: "New purchase", icon: Truck, look: "bg-purchase-tint" },
  { href: "/suppliers", label: "Suppliers", icon: Users, look: "bg-paper" },
  { href: "/payments", label: "Payments", icon: HandCoins, look: "bg-sky" },
];

const HREF = { sale: "/sales", purchase: "/purchases", payment: "/payments" };

function detail(item: Activity, t: Translate) {
  const day = formatDay(item.date, t.language).replace(/^(Today|Yesterday)$/, (word) => word.toLowerCase());
  if (item.kind === "payment") return `${t("Paid by {method}", { method: t(METHOD_NAMES[item.detail as keyof typeof METHOD_NAMES]) })}, ${day}`;
  return `${pieces(item.quantity, t)}, ${day}`;
}

export default async function HomePage() {
  await requireUser();
  const t = await getTranslate();
  const now = today();
  const yesterday = addDays(now, -1);
  const [home, { days }] = await Promise.all([getDashboard(), getProfit(yesterday, now)]);
  const profitOf = (day: string) => days.find((item) => item.day === day) ?? { profit: "0.00", missing: 0 };
  return (
    <>
      {/* Reaches the edges of the screen; the white sheet below slides over it. */}
      <header className="steel -mx-4 -mt-[max(1.25rem,env(safe-area-inset-top))] flex items-start justify-between px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-16 text-white sm:mx-0 sm:mt-0 sm:rounded-t-[28px]">
        <div>
          <h1 className="display text-[2rem] leading-none">Khade Khata</h1>
          <p className="meta mt-2 text-white/90">{new Intl.DateTimeFormat(locale(t.language), { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${today()}T00:00:00Z`))}</p>
        </div>
        <div className="-mt-1 -mr-1 flex items-center gap-2">
        <LanguageSwitch className="bg-white/15 hover:bg-white/25 active:bg-white/25" />
        <Link href="/account" aria-label={t("Account")} className="grid size-12 place-items-center rounded-full bg-white/15 hover:bg-white/25 active:bg-white/25">
          <Settings2 aria-hidden size={22} strokeWidth={1.75} />
        </Link>
        </div>
      </header>

      <section aria-label={t("Today")} className="relative -mx-4 -mt-9 rounded-[28px] bg-white px-4 pt-7 pb-4 sm:mx-0">
        <Link href="/sales" className="block rounded-2xl text-center">
          <span className="flex items-center justify-center gap-2 font-semibold">
            <span aria-hidden className="size-2.5 rounded-full bg-lime ring-1 ring-ink/15" /> {t("Sold today")}
          </span>
          <BigMoney amount={home.sold} className="mt-2" />
          <span className="meta mt-3 block text-muted">{pieces(home.soldPieces, t)}</span>
        </Link>
        <SpeakButtons />
        <Link href="/sales" className={`${buttonClass("quiet")} mt-3 w-full justify-between!`}>
          {t("Open sales book")} <ArrowUpRight aria-hidden size={22} />
        </Link>
        <Link href="/profit" className="mt-3 block rounded-2xl bg-sale-tint px-4 py-3.5 hover:brightness-95 active:brightness-95">
          <span className="flex items-center justify-between font-medium">
            {t("Profit")} <ArrowUpRight aria-hidden size={18} />
          </span>
          <span className="mt-0.5 grid grid-cols-2 gap-3">
            {[now, yesterday].map((day) => (
              <span key={day} className="min-w-0">
                <ProfitAmount profit={profitOf(day)} t={t} className="block text-[clamp(1.1rem,6vw,1.5rem)] leading-8" />
                <span className="meta block">{formatDay(day, t.language)}</span>
              </span>
            ))}
          </span>
        </Link>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {[
            { href: "/suppliers", label: "To pay", value: formatRupees(home.owed) },
            { href: "/stock", label: "In stock", value: new Intl.NumberFormat("en-IN").format(home.stock) },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="rounded-2xl bg-sky px-4 py-3.5 hover:bg-sky-deep active:bg-sky-deep">
              <span className="flex items-center justify-between font-medium">
                {t(item.label)} <ArrowUpRight aria-hidden size={18} />
              </span>
              <span className={`money mt-0.5 block leading-8 ${item.value.length > 9 ? "text-[clamp(0.9rem,4.5vw,1.25rem)]" : "text-2xl"}`}>{item.value}</span>
            </Link>
          ))}
        </div>
      </section>

      {home.backupDue && (
        <Link href="/backup" className="mt-4 flex min-h-14 items-center gap-3 rounded-2xl bg-purchase-tint px-4 font-semibold hover:brightness-95">
          <DatabaseBackup aria-hidden size={22} strokeWidth={1.75} className="shrink-0" />
          <span className="grow">{t("Over a week without a backup. Save one now.")}</span>
          <ChevronRight aria-hidden size={20} className="shrink-0" />
        </Link>
      )}

      <nav aria-label={t("Quick actions")} className="mt-4 grid grid-cols-2 gap-3">
        {ACTIONS.map(({ href, label, icon: Icon, look }) => (
          <Link key={href} href={href} className="flex min-h-20 items-center gap-2.5 rounded-2xl bg-white px-3 text-[1.0625rem] max-[359px]:flex-col max-[359px]:items-start max-[359px]:gap-2 max-[359px]:py-3 leading-tight font-semibold hover:bg-sky-tint active:bg-sky-tint">
            <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${look}`}>
              <Icon aria-hidden size={24} strokeWidth={1.75} />
            </span>
            {t(label)}
          </Link>
        ))}
      </nav>

      <Link href="/summary" className={`${buttonClass("quiet")} mt-3 ring-0! w-full`}>
        <Volume2 aria-hidden size={22} strokeWidth={1.75} /> {t("Today's summary")}
      </Link>
      <Link href="/guide" className={`${buttonClass("quiet")} mt-3 ring-0! w-full`}>
        <BookOpen aria-hidden size={22} strokeWidth={1.75} /> {t("How to use this app")}
      </Link>

      <section className="mt-8">
        <h2 className="display mb-3 text-2xl">{t("Recent")}</h2>
        {home.activity.length === 0 ? (
          <Empty>Nothing saved yet. Tap Sell and say what you sold.</Empty>
        ) : (
          <Rows>
            {home.activity.map((item) => (
              <EntryRow key={item.id} kind={item.kind} href={`${HREF[item.kind]}/${item.id}`} title={item.kind === "sale" ? withSize(item.title, item.detail, t) : item.title} detail={detail(item, t)} amount={item.amount} />
            ))}
          </Rows>
        )}
      </section>
    </>
  );
}
