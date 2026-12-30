import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { PurchaseEntry } from "@/components/edit-forms";
import { PageHeader } from "@/components/ui";
import { isId } from "@/lib/ids";
import { requireUser } from "@/server/auth";
import { getSupplier } from "@/server/catalog";
import { getPurchase } from "@/server/purchases";

export const metadata: Metadata = { title: "Edit bill" };

export default async function EditPurchasePage({ params }: PageProps<"/purchases/[id]">) {
  await requireUser();
  const { id } = await params;
  const bill = isId(id) ? await getPurchase(id) : null;
  const supplier = bill && (await getSupplier(bill.supplierId));
  if (!bill || !supplier) notFound();
  const back = `/suppliers/${supplier.id}`;
  return (
    <>
      <PageHeader title="Edit bill" back={back} />
      <PurchaseEntry id={id} values={{ supplier: supplier.name, billNumber: bill.billNumber, date: bill.purchaseDate, items: bill.items, total: bill.totalAmount }} />
      <DeleteButton url={`/api/purchases/${id}`} what="bill" effect={`The amount comes off what you owe ${supplier.name}, and the pieces come out of stock.`} then={back} />
    </>
  );
}
