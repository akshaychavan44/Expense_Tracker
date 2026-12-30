import { ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BigMoney } from "@/components/big-money";
import { buttonClass } from "@/components/button-class";
import { Rows } from "@/components/rows";
import { Empty, PageHeader } from "@/components/ui";
import { formatRupees, fromPaise, toPaise } from "@/lib/money";
import { owedText } from "@/lib/owed";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";
import { listSuppliers } from "@/server/catalog";

export const metadata: Metadata = { title: "Suppliers" };

export default async function SuppliersPage() {
  await requireUser();
  const t = await getTranslate();
  const suppliers = await listSuppliers();
  const owed = suppliers.reduce((sum, supplier) => sum + Math.max(toPaise(supplier.balance), 0), 0);
  return (
    <>
      <PageHeader title="Suppliers" action={<Link href="/suppliers/new" className={buttonClass()}><Plus aria-hidden size={20} /> {t("Add")}</Link>} />
      {suppliers.length === 0 ? (
        <Empty>No suppliers yet. Add each one with the old balance you owe today.</Empty>
      ) : (
        <>
          <div className="mb-3 rounded-[28px] bg-white px-5 py-6 text-center">
            <p className="font-semibold">{t("Total to pay")}</p>
            <BigMoney amount={fromPaise(owed)} className="mt-2" />
          </div>
          <Rows>
            {suppliers.map((supplier) => (
              <li key={supplier.id}>
                <Link href={`/suppliers/${supplier.id}`} className="flex min-h-18 items-center gap-3 px-4 py-3 hover:bg-sky-tint/50 active:bg-sky-tint">
                  <span className="min-w-0 grow truncate text-lg font-medium">{supplier.name}</span>
                  <span className={toPaise(supplier.balance) > 0 ? "money text-xl" : "text-muted"}>
                    {toPaise(supplier.balance) > 0 ? formatRupees(supplier.balance) : owedText(supplier.balance, t)}
                  </span>
                  <ChevronRight aria-hidden size={20} className="shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </Rows>
        </>
      )}
    </>
  );
}
