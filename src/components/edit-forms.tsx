"use client";

import { useRouter } from "next/navigation";
import { PaymentForm, type PaymentValues } from "./payment-form";
import { PurchaseForm, type PurchaseValues } from "./purchase-form";
import { SaleForm, type SaleValues } from "./sale-form";

export function EditSale({ id, values }: { id: string; values: SaleValues }) {
  const router = useRouter();
  return <SaleForm saleId={id} initial={values} onSaved={() => router.push(`/sales?day=${values.date}`)} />;
}

/** Without an id this records a new bill. Either way it ends on the supplier's account. */
export function PurchaseEntry({ id, values }: { id?: string; values?: PurchaseValues }) {
  const router = useRouter();
  return <PurchaseForm purchaseId={id} initial={values} onSaved={({ supplierId }) => router.push(`/suppliers/${supplierId}`)} />;
}

export function PaymentEntry({ id, values }: { id?: string; values?: PaymentValues }) {
  const router = useRouter();
  return <PaymentForm paymentId={id} initial={values} onSaved={(supplierId) => router.push(`/suppliers/${supplierId}`)} />;
}
