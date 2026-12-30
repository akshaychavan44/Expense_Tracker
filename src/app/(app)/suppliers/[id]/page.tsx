import { Pencil, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BigMoney } from "@/components/big-money";
import { buttonClass } from "@/components/button-class";
import { METHOD_NAMES } from "@/components/method-names";
import { EntryRow, pieces, Rows } from "@/components/rows";
import { ShowMore, limitFrom } from "@/components/show-more";
import { Empty, PageHeader } from "@/components/ui";
import { formatDay } from "@/lib/dates";
import type { Translate } from "@/lib/language";
import { isId } from "@/lib/ids";
import { formatRupees, toPaise } from "@/lib/money";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";
import { getSupplier, listSuppliers } from "@/server/catalog";
import { getLedger, type LedgerRow } from "@/server/ledger";

export const metadata: Metadata = { title: "Supplier account" };

function billNote(row: LedgerRow, t: Translate) {
  if (row.due === null) return undefined;
  if (toPaise(row.due) === 0) return <span className="font-medium text-sale">{t("Paid")}</span>;
  if (toPaise(row.due) === toPaise(row.amount)) return <span className="font-medium text-purchase">{t("Not paid")}</span>;
  return <span className="font-medium text-purchase">{t("{amount} left", { amount: formatRupees(row.due) })}</span>;
}

const round = "grid size-12 shrink-0 place-items-center rounded-full hover:bg-sky-tint active:bg-sky-tint";

export default async function SupplierPage({ params, searchParams }: PageProps<"/suppliers/[id]">) {
  await requireUser();
  const t = await getTranslate();
  const { id } = await params;
  if (!isId(id)) notFound();
  const limit = limitFrom((await searchParams).show);
  const [supplier, all, ledger] = await Promise.all([getSupplier(id), listSuppliers(), getLedger(id, limit + 1)]);
  if (!supplier) notFound();
  const balance = all.find((item) => item.id === id)!.balance;
  const advance = toPaise(balance) < 0;
  return (
    <>
      <PageHeader
        title={supplier.name}
        back="/suppliers"
        action={
          <>
            {supplier.phone && (
              <a href={`tel:${supplier.phone.replace(/[^\d+]/g, "")}`} aria-label={t("Call {name}", { name: supplier.name })} className={`${round} text-ink`}><Phone aria-hidden size={21} strokeWidth={1.75} /></a>
            )}
            <Link href={`/suppliers/${id}/edit`} aria-label={t("Edit supplier")} className={`${round} text-muted`}><Pencil aria-hidden size={20} strokeWidth={1.75} /></Link>
          </>
        }
      />
      <div className="rounded-[28px] bg-white p-4 pt-6 text-center">
        <p className="font-semibold">{t(advance ? "Paid in advance" : "You owe")}</p>
        <BigMoney amount={advance ? balance.slice(1) : balance} className="mt-2" />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Link href={`/payments?supplier=${id}`} className={buttonClass()}>{t("Pay")}</Link>
          <Link href={`/purchases/new?supplier=${id}`} className={buttonClass("soft")}>{t("Add bill")}</Link>
        </div>
      </div>
      <section className="mt-8">
        <h2 className="display mb-3 text-2xl">{t("Bills and payments")}</h2>
        {ledger.length === 0 && toPaise(supplier.openingBalance) === 0 ? (
          <Empty>No bills or payments yet.</Empty>
        ) : (
          <Rows>
            {ledger.slice(0, limit).map((row) => (
              <EntryRow
                key={row.id}
                kind={row.kind}
                href={`/${row.kind}s/${row.id}`}
                title={row.kind === "purchase" ? (row.billNumber ? t("Bill {n}", { n: row.billNumber }) : t("Bill")) : t("Paid by {method}", { method: t(METHOD_NAMES[row.method!]) })}
                detail={row.kind === "purchase" ? `${formatDay(row.date, t.language)}, ${pieces(row.pieces, t)}` : formatDay(row.date, t.language)}
                amount={row.amount}
                note={row.kind === "purchase" ? billNote(row, t) : t("{amount} after", { amount: formatRupees(row.balance) })}
              />
            ))}
            {ledger.length <= limit && toPaise(supplier.openingBalance) > 0 && (
              <li className="flex min-h-16 items-center justify-between px-4 text-muted">
                <span>{t("Old balance")}</span>
                <span className="money text-lg text-ink">{formatRupees(supplier.openingBalance)}</span>
              </li>
            )}
          </Rows>
        )}
        <ShowMore path={`/suppliers/${id}`} limit={limit} more={ledger.length > limit} />
      </section>
    </>
  );
}
