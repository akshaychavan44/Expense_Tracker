import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { PaymentEntry } from "@/components/edit-forms";
import { PageHeader } from "@/components/ui";
import { isId } from "@/lib/ids";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";
import { getSupplier } from "@/server/catalog";
import { getPayment } from "@/server/payments";

export const metadata: Metadata = { title: "Edit payment" };

export default async function EditPaymentPage({ params }: PageProps<"/payments/[id]">) {
  await requireUser();
  const t = await getTranslate();
  const { id } = await params;
  const payment = isId(id) ? await getPayment(id) : null;
  const supplier = payment && (await getSupplier(payment.supplierId));
  if (!payment || !supplier) notFound();
  const back = `/suppliers/${supplier.id}`;
  return (
    <>
      <PageHeader title="Edit payment" back={back} />
      <PaymentEntry id={id} values={{ supplier: supplier.name, amount: payment.amount, method: payment.method, date: payment.paymentDate }} />
      <DeleteButton url={`/api/payments/${id}`} what="payment" effect={t("The amount goes back onto what you owe {name}.", { name: supplier.name })} then={back} />
    </>
  );
}
