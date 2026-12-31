"use client";

import { ChevronRight, DatabaseBackup, FileArchive, House, MessageCircleQuestionMark, Mic, Package, Plus, Pointer, ReceiptIndianRupee, Settings2, Users, Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import type { SceneName } from "@/lib/guide";
import { buttonClass, type ButtonLook } from "./button-class";
import { useTranslate } from "./language";
import { Wave } from "./wave";

type Next = () => void;

/** The one thing to tap in a picture. Tapping it goes on, just as it would in the app. */
function Tap({ onTap, className = "", hand = "-right-1 -bottom-6", children, label }: { onTap: Next; className?: string; /** Where the hand points, clear of the words. */ hand?: string; children: ReactNode; label?: string }) {
  return (
    <button type="button" aria-label={label} onClick={onTap} className={`tap-here relative ${className}`}>
      {children}
      <Pointer aria-hidden size={34} strokeWidth={1.75} fill="white" className={`tap-hand pointer-events-none absolute z-10 text-ink ${hand}`} />
    </button>
  );
}

function TapButton({ label, look, onTap, children }: { label: string; look?: ButtonLook; onTap: Next; children?: ReactNode }) {
  const t = useTranslate();
  return <Tap onTap={onTap} className={`${buttonClass(look)} w-full`}>{children}{t(label)}</Tap>;
}

function Box({ label, value, active = false }: { label: string; value: string; active?: boolean }) {
  const t = useTranslate();
  return (
    <div className="min-w-0 grow text-left">
      <p className="mb-1 text-[0.9375rem] font-medium text-muted">{t(label)}</p>
      <p className={`flex min-h-11 items-center rounded-xl bg-white px-3 text-lg font-semibold ring-inset ${active ? "ring-2 ring-blue" : "ring-1 ring-line"}`}>{value}</p>
    </div>
  );
}

function SayScene({ example, onTap }: { example: string; onTap: Next }) {
  const t = useTranslate();
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <Tap onTap={onTap} label={t("Next")} className="grid size-20 place-items-center rounded-full bg-lime"><Mic aria-hidden size={34} strokeWidth={1.75} /></Tap>
      <Wave on className="text-ink" />
      <p className="display text-[1.625rem] leading-[1.15] text-balance">“{t(example)}”</p>
    </div>
  );
}

const TABS = [
  { label: "Home", icon: House },
  { label: "Sales", icon: ReceiptIndianRupee },
  { label: "Suppliers", icon: Users },
  { label: "Stock", icon: Package },
];

/** The menu at the bottom of every page. */
function MenuScene({ target, onTap }: { target: "Suppliers" | "mic"; onTap: Next }) {
  const t = useTranslate();
  const tab = ({ label, icon: Icon }: (typeof TABS)[number]) => {
    const look = "flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[0.8125rem] leading-tight font-semibold";
    const inside = <><Icon aria-hidden size={22} strokeWidth={1.75} />{t(label)}</>;
    return label === target ? <Tap key={label} onTap={onTap} className={look}>{inside}</Tap> : <span key={label} className={`${look} text-muted`}>{inside}</span>;
  };
  const circle = "grid size-16 place-items-center rounded-full bg-lime";
  const mic = <Mic aria-hidden size={28} />;
  return (
    <div className="-mx-3 border-y border-line py-3">
      <div className="grid grid-cols-[1fr_1fr_4.75rem_1fr_1fr] items-center">
        {TABS.slice(0, 2).map(tab)}
        <span className="flex flex-col items-center gap-1 text-center text-[0.8125rem] leading-tight font-bold">
          {target === "mic" ? <Tap onTap={onTap} label={t("Bill or payment")} hand="-right-4 bottom-0" className={circle}>{mic}</Tap> : <span className={circle}>{mic}</span>}
          {t(target === "mic" ? "Bill or payment" : "Speak")}
        </span>
        {TABS.slice(2).map(tab)}
      </div>
    </div>
  );
}

/** A page of the sales book with one sale on it. */
function BookScene({ amount, onTap }: { amount: string; onTap?: Next }) {
  const t = useTranslate();
  const columns = "grid w-full grid-cols-[2.5rem_1fr_3rem_5rem] items-center text-left";
  const row = <><span className="text-center">1</span><span>{t("Jeans")} 30</span><span className="text-right text-muted">400</span><span className="money pr-3 text-right">{amount}</span></>;
  return (
    <div className="rounded-md border-2 border-memo-blue/60">
      <p className="bg-memo-tint py-1.5 text-center font-bold text-memo-pink">{t("CASH MEMO")}</p>
      <div className={`${columns} min-h-10 border-y border-memo-blue/45 text-[0.9375rem] font-semibold text-memo-pink`}>
        <span className="text-center">{t("Qty")}</span><span>{t("Particular")}</span><span className="text-right">{t("Rate")}</span><span className="pr-3 text-right">{t("Amount")}</span>
      </div>
      {onTap ? <Tap onTap={onTap} hand="right-28 -bottom-5" className={`${columns} min-h-14 text-lg`}>{row}</Tap> : <div className={`${columns} min-h-14 text-lg`}>{row}</div>}
      <p className="flex items-baseline justify-between border-t border-memo-blue/45 bg-memo-tint px-3 py-2 text-lg font-bold text-memo-pink">{t("Total")} <span className="money text-2xl text-ink">₹{amount}</span></p>
    </div>
  );
}

/** What was heard, large enough to check at a glance. */
function CheckScene({ title, detail, amount, button, onTap }: { title: string; detail: string; amount: string; button: string; onTap: Next }) {
  return (
    <div className="space-y-6 text-center">
      <div>
        <p className="display text-3xl leading-tight">{title}</p>
        <p className="meta mt-1 text-muted">{detail}</p>
        <p className="money marker mt-3 text-4xl">₹{amount}</p>
      </div>
      <TapButton label={button} onTap={onTap} />
    </div>
  );
}

function SupplierScene({ amount }: { amount: string }) {
  const t = useTranslate();
  return (
    <div className="flex min-h-18 items-center gap-3 rounded-2xl px-4 ring-1 ring-line ring-inset">
      <span className="grow text-lg font-medium">{t("Sharma")}</span>
      <span className="money marker text-2xl">₹{amount}</span>
      <ChevronRight aria-hidden size={20} className="text-muted" />
    </div>
  );
}

/** Small pictures of the real screens, made of the same colours and the same button names. */
export function GuideScene({ name, button, onTap }: { name: SceneName; button?: string; onTap: Next }) {
  const t = useTranslate();
  switch (name) {
    case "home":
      return (
        <div className="text-center">
          <p className="font-semibold">{t("Sold today")}</p>
          <p className="money mt-1 text-5xl">₹0</p>
          <div className="mt-6 grid grid-cols-2 gap-3 text-lg leading-tight font-bold">
            {[{ label: "Sell", look: "bg-lime" }, { label: "Add to stock", look: "bg-ink text-white" }].map(({ label, look }) => {
              const all = `flex min-h-16 items-center justify-center gap-2 rounded-2xl px-2 ${look}`;
              const inside = <><Mic aria-hidden size={22} className="shrink-0" /> {t(label)}</>;
              return label === button ? <Tap key={label} onTap={onTap} className={all}>{inside}</Tap> : <span key={label} className={`${all} opacity-35`}>{inside}</span>;
            })}
          </div>
        </div>
      );
    case "sayQuick":
      return <SayScene example="Jeans size 30, 400 rupees" onTap={onTap} />;
    case "sayStock":
      return <SayScene example="10 jeans size 30, cost price 200" onTap={onTap} />;
    case "sayBill":
      return <SayScene example="Bought 20 jeans from Sharma, 6,000" onTap={onTap} />;
    case "sayPayment":
      return <SayScene example="Paid Sharma 5,000 cash" onTap={onTap} />;
    case "checkSale":
      return <CheckScene title={t("Jeans")} detail={`${t("Size {size}", { size: 30 })}, ${t("{n} piece", { n: 1 })}`} amount="400" button="Save sale" onTap={onTap} />;
    case "checkBill":
      return <CheckScene title={t("Sharma")} detail={`${t("Jeans")}, ${t("{n} pieces", { n: 20 })}`} amount="6,000" button="Save bill" onTap={onTap} />;
    case "checkPayment":
      return <CheckScene title={t("Sharma")} detail={t("Paid by {method}", { method: t("Cash") })} amount="5,000" button="Save payment" onTap={onTap} />;
    case "book":
    case "bookFixed":
      return <BookScene amount={name === "book" ? "400" : "350"} />;
    case "bookLine":
      return <BookScene amount="400" onTap={onTap} />;
    case "checkStock":
      return (
        <div className="space-y-4">
          <Box label="Product" value={t("Jeans")} />
          <div className="flex items-end gap-3"><Box label="Pieces to add" value="10" /><Box label="Cost" value="₹200" /></div>
          <TapButton label="Add to stock" onTap={onTap} />
        </div>
      );
    case "stockSize":
      return (
        <div>
          <p className="mb-3 text-lg font-semibold">{t("Jeans")}</p>
          <Tap onTap={onTap} className="flex w-32 flex-col items-center rounded-xl px-3 py-2 ring-1 ring-line ring-inset">
            <span className="text-muted">30</span>
            <span className="money text-xl">10</span>
            <span className="mt-1.5 grid w-full gap-0.5 border-t border-line pt-1.5 text-sm">
              <span className="flex justify-between"><span className="text-muted">{t("Cost")}</span><span className="font-semibold">₹200</span></span>
              <span className="flex justify-between text-muted"><span>{t("Sell")}</span>–</span>
            </span>
          </Tap>
        </div>
      );
    case "sellingPrice":
      return (
        <div className="space-y-4">
          <Box label="Cost price per piece" value="₹200" />
          <Box label="Selling price per piece" value="₹400" active />
          <TapButton label="Save" onTap={onTap} />
        </div>
      );
    case "suppliersTab":
      return <MenuScene target="Suppliers" onTap={onTap} />;
    case "supplierMic":
      return <MenuScene target="mic" onTap={onTap} />;
    case "addSupplier":
      return (
        <div className="flex items-center justify-between gap-3">
          <p className="display text-[1.75rem] leading-tight">{t("Suppliers")}</p>
          <Tap onTap={onTap} className={buttonClass()}><Plus aria-hidden size={20} /> {t("Add")}</Tap>
        </div>
      );
    case "supplierForm":
      return (
        <div className="space-y-4">
          <Box label="Name" value={t("Sharma")} />
          <Box label="Old balance" value="₹2,000" active />
          <TapButton label="Save supplier" onTap={onTap} />
        </div>
      );
    case "supplierOwed":
      return <SupplierScene amount="2,000" />;
    case "supplierLeft":
      // The old balance of 2,000 from the lesson before, the bill of 6,000, less the 5,000 paid.
      return (
        <div className="space-y-4">
          {[["Old balance", "₹2,000"], ["Bill", "+ ₹6,000"], ["Payment", "− ₹5,000"]].map(([label, amount]) => (
            <p key={label} className="flex justify-between px-4 text-lg"><span className="text-muted">{t(label)}</span><span className="font-semibold tabular-nums">{amount}</span></p>
          ))}
          <SupplierScene amount="3,000" />
        </div>
      );
    case "editSale":
      return (
        <div className="space-y-4">
          <Box label="Customer paid" value="₹350" active />
          <TapButton label="Save changes" onTap={onTap} />
          <p className="pt-3 text-center font-bold text-danger">{t("Delete this sale")}</p>
        </div>
      );
    case "summaryLink":
      return <TapButton look="quiet" label="Today's summary" onTap={onTap}><Volume2 aria-hidden size={22} strokeWidth={1.75} /></TapButton>;
    case "summaryRead":
      return (
        <div className="space-y-5">
          <TapButton label="Read aloud" onTap={onTap}><Volume2 aria-hidden size={22} /></TapButton>
          <div className="flex min-h-18 items-center justify-between gap-3 rounded-2xl px-4 ring-1 ring-line ring-inset">
            <span><span className="block text-lg font-medium">{t("Jeans")}, {t("size {size}", { size: 30 })}</span><span className="text-muted">{t("{n} sold", { n: 1 })}, ₹400</span></span>
            <span className="shrink-0 text-muted"><span className="money text-2xl text-ink">9</span> {t("left")}</span>
          </div>
        </div>
      );
    case "askSummary":
      return (
        <div className="space-y-6">
          <Tap onTap={onTap} className="flex min-h-18 w-full items-center gap-3 rounded-2xl px-3 text-left text-lg font-semibold ring-1 ring-line ring-inset">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-paper"><MessageCircleQuestionMark aria-hidden size={24} strokeWidth={1.75} /></span>
            {t("Ask a question")}
          </Tap>
          <div className="space-y-1 text-center text-lg text-muted">
            {["Today summary", "How many jeans are left?", "Which size sells most?"].map((text) => <p key={text}>“{t(text)}”</p>)}
          </div>
        </div>
      );
    case "settings":
      return (
        <div className="steel flex items-center justify-between rounded-2xl p-4 pb-8 text-white">
          <span className="display text-2xl">Khade Khata</span>
          <Tap onTap={onTap} label={t("Account")} className="grid size-12 place-items-center rounded-full bg-white/20"><Settings2 aria-hidden size={22} strokeWidth={1.75} /></Tap>
        </div>
      );
    case "backupLink":
      return (
        <Tap onTap={onTap} className="flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 text-left text-lg font-semibold ring-1 ring-line ring-inset">
          <DatabaseBackup aria-hidden size={24} strokeWidth={1.75} className="shrink-0" /> <span className="grow">{t("Backup and Excel")}</span> <ChevronRight aria-hidden size={20} className="text-muted" />
        </Tap>
      );
    case "backupSave":
      return <TapButton label="Save a backup" onTap={onTap} />;
    case "backupSend":
      return (
        <div className="ml-auto flex w-fit items-center gap-3 rounded-2xl rounded-tr-none bg-sale-tint px-4 py-4">
          <FileArchive aria-hidden size={30} strokeWidth={1.5} /> <span className="font-semibold">{t("Backup file")}</span>
        </div>
      );
  }
}
