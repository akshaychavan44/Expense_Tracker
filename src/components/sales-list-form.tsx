"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { formatDay } from "@/lib/dates";
import { amountForInput, formatRupees, fromPaise, parseAmount, toPaise } from "@/lib/money";
import { stockTotal } from "@/lib/stock-price";
import type { ItemDraft } from "@/lib/voice";
import { useCatalog } from "./catalog";
import { newId, useSave } from "./client";
import { AmountField, ProductField, QuantityField, SizeField } from "./fields";
import { useTranslate } from "./language";
import { Button, ErrorNote } from "./ui";

/** Several sales spoken in one sentence, checked together and saved together. */
export function SalesListForm({ items, date, onSaved }: { items: ItemDraft[]; date: string; onSaved: () => void }) {
  const t = useTranslate();
  const { products } = useCatalog();
  const [entered, setLines] = useState(() =>
    items.map((item) => ({
      id: newId(),
      product: item.product,
      size: item.size,
      quantity: String(item.quantity),
      // Null follows the price in Stock, until an amount is typed or was spoken.
      typedAmount: item.amount ? amountForInput(item.amount) : null,
      tagPrice: item.tagPrice ? amountForInput(item.tagPrice) : "",
      heard: item.productMatch === "guess" ? item.product : null,
    })),
  );
  const lines = entered.map((line) => {
    const fromStock = line.typedAmount === null ? stockTotal(products, line.product, line.size, Number(line.quantity)) : null;
    return { ...line, fromStock: fromStock !== null, amount: line.typedAmount ?? (fromStock ? amountForInput(fromStock) : "") };
  });
  const { save, saving, error, setError } = useSave(onSaved);
  type Line = (typeof entered)[number];
  const change = (id: string, update: Partial<Line>) => {
    setError(null);
    setLines((all) => all.map((line) => (line.id === id ? { ...line, ...update } : line)));
  };
  const total = fromPaise(lines.reduce((sum, line) => sum + toPaise(parseAmount(line.amount) ?? "0"), 0));

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save({
          method: "POST",
          url: "/api/sales/batch",
          body: {
            sales: lines.map(({ id, product, size, quantity, amount, tagPrice }) => ({ id, date, product, size, quantity: Number(quantity), amount, tagPrice })),
          },
          saved: `${t(lines.length === 1 ? "Saved {n} sale" : "Saved {n} sales", { n: lines.length })}, ${formatRupees(total)}`,
        });
      }}
    >
      <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3">
        <span className="meta text-muted">{t("{n} items", { n: lines.length })}, {formatDay(date, t.language)}</span>
        <span className="money marker text-3xl">{formatRupees(total)}</span>
      </div>
      {lines.map((line, index) => {
        const invalid = (field: string) => error?.field === `sales.${index}.${field}`;
        return (
          <section key={line.id} aria-label={t("Item {n}", { n: index + 1 })} className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-line">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{t("Item {n}", { n: index + 1 })}</h3>
              {lines.length > 1 && (
                <button type="button" aria-label={t("Remove item {n}", { n: index + 1 })} onClick={() => setLines(entered.filter((item) => item.id !== line.id))} className="-m-2 grid size-12 place-items-center rounded-full text-danger hover:bg-danger/8">
                  <Trash2 aria-hidden size={20} strokeWidth={1.75} />
                </button>
              )}
            </div>
            <ProductField value={line.product} onChange={(product) => change(line.id, { product })} check={line.heard === line.product} invalid={invalid("product")} />
            <div className="grid grid-cols-2 items-start gap-3">
              <SizeField product={line.product} value={line.size} onChange={(size) => change(line.id, { size })} />
              <QuantityField value={line.quantity} onChange={(quantity) => change(line.id, { quantity })} invalid={invalid("quantity")} />
            </div>
            <div className="grid grid-cols-2 items-start gap-3">
              <AmountField label="Tag (optional)" value={line.tagPrice} onChange={(tagPrice) => change(line.id, { tagPrice })} invalid={invalid("tagPrice")} />
              <AmountField label={line.amount ? "Paid" : "How much?"} value={line.amount} onChange={(typedAmount) => change(line.id, { typedAmount })} invalid={invalid("amount")} hint={line.fromStock ? "From the Stock price" : undefined} />
            </div>
          </section>
        );
      })}
      {error && <ErrorNote>{error.message}</ErrorNote>}
      <Button type="submit" busy={saving} className="submit-bar w-full">{lines.length > 1 ? t("Save all {n}", { n: lines.length }) : t("Save all")}</Button>
    </form>
  );
}
