import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/button-class";
import { EntryRow, pieces, Rows } from "@/components/rows";
import { Empty, PageHeader } from "@/components/ui";
import { ShowMore, limitFrom } from "@/components/show-more";
import { formatDay } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";
import { listPurchases } from "@/server/purchases";

export const metadata: Metadata = { title: "Purchases" };

export default async function PurchasesPage({ searchParams }: PageProps<"/purchases">) {
  await requireUser();
  const t = await getTranslate();
  const limit = limitFrom((await searchParams).show);
  const list = await listPurchases(limit + 1);
  return (
    <>
      <PageHeader title="Purchases" back="/" action={<Link href="/purchases/new" className={buttonClass()}><Plus aria-hidden size={20} /> {t("Add")}</Link>} />
      {list.length === 0 ? (
        <Empty>No bills yet. Add the first one when a supplier brings stock.</Empty>
      ) : (
        <Rows>
          {list.slice(0, limit).map((bill) => (
            <EntryRow key={bill.id} kind="purchase" href={`/purchases/${bill.id}`} title={bill.supplier} detail={`${pieces(bill.pieces, t)}, ${formatDay(bill.date, t.language)}${bill.billNumber ? `, ${t("bill {n}", { n: bill.billNumber })}` : ""}`} amount={bill.total} />
          ))}
        </Rows>
      )}
      <ShowMore path="/purchases" limit={limit} more={list.length > limit} />
    </>
  );
}
