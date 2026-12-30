"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { today } from "@/lib/dates";
import { amountForInput, formatRupees, fromPaise, parseAmount, toPaise } from "@/lib/money";
import { nameKey } from "@/lib/names";
import { useCatalog } from "./catalog";
import { newId, useSave } from "./client";
import { AmountField, DateField, MethodField, ProductField, QuantityField, SizeField, SupplierField } from "./fields";
import { useTranslate } from "./language";
import type { Method } from "./method-names";
import { AdvanceQuestion, Button, ErrorNote, Field, inputClass } from "./ui";

export type PurchaseValues = {
  supplier: string;
  billNumber: string;
  date: string;
  items: { product: string; size: string; quantity: number; amount: string | null }[];
  total: string | null;
  paidNow?: string | null;
  method?: Method | null;
};

type Line = { key: string; product: string; size: string; quantity: string; rate: string; amount: string };

const emptyLine = (): Line => ({ key: newId(), product: "", size: "", quantity: "1", rate: "", amount: "" });

const shown = (amount: string | null | undefined) => (amount ? amountForInput(amount) : "");

function sumOf(lines: Line[]): string {
  const paise = lines.reduce((sum, line) => sum + toPaise(parseAmount(line.amount) ?? "0"), 0);
  return paise ? amountForInput(fromPaise(paise)) : "";
}

export function PurchaseForm({
  purchaseId,
  initial,
  checkSupplier,
  checkProduct,
  onSaved,
}: {
  purchaseId?: string;
  initial?: PurchaseValues;
  checkSupplier?: boolean;
  checkProduct?: boolean;
  onSaved: (result: { supplierId: string }) => void;
}) {
  const t = useTranslate();
  const { suppliers } = useCatalog();
  const [ids] = useState(() => ({ purchase: newId(), payment: newId() }));
  const [supplier, setSupplier] = useState(initial?.supplier ?? "");
  const [billNumber, setBillNumber] = useState(initial?.billNumber ?? "");
  const [date, setDate] = useState(initial?.date ?? today());
  const [lines, setLines] = useState<Line[]>(
    () =>
      initial?.items.map((item) => ({
        ...emptyLine(),
        product: item.product,
        size: item.size,
        quantity: String(item.quantity),
        amount: shown(item.amount),
      })) ?? [emptyLine()],
  );
  // Follows the items until someone types the total printed on the bill.
  const [typedTotal, setTypedTotal] = useState<string | null>(() => {
    const total = shown(initial?.total);
    return total && total !== sumOf(lines) ? total : null;
  });
  const [paidNow, setPaidNow] = useState(shown(initial?.paidNow));
  const [method, setMethod] = useState<Method | null>(initial?.method ?? "cash");
  const { save, saving, error, setError, advance } = useSave<{ supplierId: string }>(onSaved);
  const total = typedTotal ?? sumOf(lines);

  function change(key: string, update: Partial<Line>) {
    setLines((current) =>
      current.map((line) => {
        if (line.key !== key) return line;
        const next = { ...line, ...update };
        const rate = parseAmount(next.rate);
        if (update.amount !== undefined) next.rate = "";
        else if (rate && (update.rate !== undefined || update.quantity !== undefined)) {
          next.amount = amountForInput(fromPaise(toPaise(rate) * (Number(next.quantity) || 0)));
        }
        return next;
      }),
    );
  }

  const known = suppliers.find((item) => nameKey(item.name) === nameKey(supplier));

  return (
    <form
      noValidate
      onChange={() => error && setError(null)}
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = parseAmount(total);
        save({
          method: purchaseId ? "PUT" : "POST",
          url: purchaseId ? `/api/purchases/${purchaseId}` : "/api/purchases",
          body: {
            id: purchaseId ?? ids.purchase,
            supplier: known ? { id: known.id } : { name: supplier },
            billNumber,
            date,
            items: lines.map((line) => ({
              product: line.product,
              size: line.size,
              quantity: Number(line.quantity),
              amount: line.amount,
            })),
            total,
            paidNow: paidNow && !purchaseId ? { id: ids.payment, amount: paidNow, method } : null,
          },
          saved: `${t("Bill saved")}${parsed ? `: ${formatRupees(parsed)}` : ""}`,
        });
      }}
      className="space-y-6"
    >
      <SupplierField allowNew value={supplier} onChange={setSupplier} check={checkSupplier && supplier === initial?.supplier} invalid={error?.field?.startsWith("supplier")} />
      <div className="grid grid-cols-2 items-start gap-3">
        <DateField value={date} onChange={setDate} />
        <Field label="Bill no. (optional)">
          {(id) => <input id={id} value={billNumber} maxLength={40} autoComplete="off" onChange={(event) => setBillNumber(event.target.value)} className={inputClass} />}
        </Field>
      </div>

      <section aria-label={t("Items on the bill")} className="space-y-3">
        {lines.map((line, index) => {
          const invalid = (field: string) => error?.field === `items.${index}.${field}`;
          return (
            <div key={line.key} className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-line">
              {lines.length > 1 && (
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">{t("Item {n}", { n: index + 1 })}</h2>
                  <button type="button" aria-label={t("Remove item {n}", { n: index + 1 })} onClick={() => setLines(lines.filter((item) => item.key !== line.key))} className="-m-2 grid size-12 place-items-center rounded-full text-danger hover:bg-danger/8">
                    <Trash2 aria-hidden size={20} strokeWidth={1.75} />
                  </button>
                </div>
              )}
              <ProductField value={line.product} onChange={(product) => change(line.key, { product })} check={checkProduct && line.product === initial?.items[index]?.product} invalid={invalid("product")} />
              <div className="grid grid-cols-2 items-start gap-3">
                <SizeField product={line.product} value={line.size} onChange={(size) => change(line.key, { size })} />
                <QuantityField value={line.quantity} onChange={(quantity) => change(line.key, { quantity })} invalid={invalid("quantity")} />
                <AmountField label="Rate per piece" value={line.rate} onChange={(rate) => change(line.key, { rate })} />
                <AmountField label="Amount" value={line.amount} onChange={(amount) => change(line.key, { amount })} invalid={invalid("amount")} />
              </div>
            </div>
          );
        })}
        <Button look="quiet" onClick={() => setLines([...lines, emptyLine()])} className="w-full">
          <Plus aria-hidden size={20} /> Add another item
        </Button>
      </section>

      <AmountField large label="Bill total" value={total} onChange={setTypedTotal} invalid={error?.field === "total"} hint={typedTotal !== null && sumOf(lines) !== typedTotal && sumOf(lines) ? t("Items add up to {amount}", { amount: formatRupees(parseAmount(sumOf(lines))!) }) : undefined} />

      {!purchaseId && (
        <div className="space-y-4">
          <AmountField label="Paid now (optional)" value={paidNow} onChange={setPaidNow} invalid={error?.field?.startsWith("paidNow")} />
          {paidNow && <MethodField value={method} onChange={setMethod} />}
        </div>
      )}

      {error && <ErrorNote>{error.message}</ErrorNote>}
      <Button type="submit" busy={saving} className="submit-bar w-full">{purchaseId ? "Save changes" : "Save bill"}</Button>
      <AdvanceQuestion advance={advance} busy={saving} />
    </form>
  );
}
