"use client";

import { useState } from "react";
import { today } from "@/lib/dates";
import { amountForInput, formatRupees, parseAmount, toPaise } from "@/lib/money";
import { nameKey } from "@/lib/names";
import { useCatalog } from "./catalog";
import { newId, useSave } from "./client";
import { AmountField, DateField, MethodField, SupplierField } from "./fields";
import { useTranslate } from "./language";
import type { Method } from "./method-names";
import { AdvanceQuestion, Button, ErrorNote } from "./ui";

export type PaymentValues = { supplier: string; amount: string | null; method: Method | null; date: string };

export function PaymentForm({
  paymentId,
  initial,
  checkSupplier,
  onSaved,
}: {
  paymentId?: string;
  initial?: PaymentValues;
  checkSupplier?: boolean;
  onSaved: (supplierId: string) => void;
}) {
  const t = useTranslate();
  const { suppliers } = useCatalog();
  const [id] = useState(newId);
  const [supplier, setSupplier] = useState(initial?.supplier ?? "");
  const [amount, setAmount] = useState(initial?.amount ? amountForInput(initial.amount) : "");
  const [method, setMethod] = useState<Method | null>(initial?.method ?? null);
  const [date, setDate] = useState(initial?.date ?? today());
  const known = suppliers.find((item) => nameKey(item.name) === nameKey(supplier));
  const { save, saving, error, setError, advance } = useSave(() => onSaved(known!.id));
  const owed = known && toPaise(known.balance) > 0 ? known.balance : null;

  return (
    <form
      noValidate
      onChange={() => error && setError(null)}
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = parseAmount(amount);
        save({
          method: paymentId ? "PUT" : "POST",
          url: paymentId ? `/api/payments/${paymentId}` : "/api/payments",
          body: { id: paymentId ?? id, supplierId: known?.id ?? "", amount, method, date },
          saved: `${t("Payment saved")}${parsed ? `: ${formatRupees(parsed)}` : ""}`,
        });
      }}
      className="space-y-6"
    >
      <SupplierField allowNew={false} value={supplier} onChange={setSupplier} check={checkSupplier && supplier === initial?.supplier} invalid={error?.field === "supplierId"} />
      <div>
        <AmountField large label="Amount paid" value={amount} onChange={setAmount} invalid={error?.field === "amount"} />
        {owed && !paymentId && (
          <button type="button" onClick={() => setAmount(amountForInput(owed))} className="mt-2 min-h-11 rounded-xl bg-sky px-4 font-semibold text-ink hover:bg-sky-deep active:bg-sky-deep">
            {t("Pay all {amount}", { amount: formatRupees(owed) })}
          </button>
        )}
      </div>
      <MethodField value={method} onChange={setMethod} />
      <DateField value={date} onChange={setDate} />
      {error && <ErrorNote>{error.message}</ErrorNote>}
      <Button type="submit" busy={saving} className="submit-bar w-full">{paymentId ? "Save changes" : "Save payment"}</Button>
      <AdvanceQuestion advance={advance} busy={saving} />
    </form>
  );
}
