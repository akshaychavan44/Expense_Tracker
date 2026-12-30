import type { Metadata } from "next";
import Link from "next/link";
import { PurchaseEntry } from "@/components/edit-forms";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";
import { getSupplier } from "@/server/catalog";
import { isId } from "@/lib/ids";
import { today } from "@/lib/dates";

export const metadata: Metadata = { title: "New purchase" };

export default async function NewPurchasePage({ searchParams }: PageProps<"/purchases/new">) {
  await requireUser();
  const t = await getTranslate();
  const asked = (await searchParams).supplier;
  const supplier = typeof asked === "string" && isId(asked) ? await getSupplier(asked) : null;
  return (
    <>
      <PageHeader title="New purchase" back={supplier ? `/suppliers/${supplier.id}` : "/"} action={<Link href="/purchases" className="flex min-h-12 items-center px-2 font-semibold text-ink underline-offset-4 hover:underline">{t("Old bills")}</Link>} />
      <PurchaseEntry values={supplier ? { supplier: supplier.name, billNumber: "", date: today(), items: [{ product: "", size: "", quantity: 1, amount: null }], total: null } : undefined} />
    </>
  );
}
