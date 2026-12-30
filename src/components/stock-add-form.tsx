"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { amountForInput } from "@/lib/money";
import { cleanSize, nameKey } from "@/lib/names";
import { stockPrice } from "@/lib/stock-price";
import type { StockDraft } from "@/lib/voice";
import { useCatalog } from "./catalog";
import { newId, useSave } from "./client";
import { AmountField, ProductField, QuantityField, SizeField } from "./fields";
import { useTranslate } from "./language";
import { Button, ErrorNote } from "./ui";

/** New pieces that were spoken, checked and then added to what is on the shelf. */
export function StockAddForm({ items, onSaved }: { items: StockDraft[]; onSaved: () => void }) {
  const t = useTranslate();
  const { products } = useCatalog();
  const [lines, setLines] = useState(() =>
    items.map((item) => ({
      id: newId(),
      product: item.product,
      size: item.size,
      quantity: item.quantity === null ? "" : String(item.quantity),
      // Null shows what is already in Stock and leaves it as it is.
      typedCost: item.cost ? amountForInput(item.cost) : null,
      typedPrice: item.price ? amountForInput(item.price) : null,
      heard: item.productMatch === "guess" ? item.product : null,
    })),
  );
  const { save, saving, error, setError } = useSave(onSaved);
  type Line = (typeof lines)[number];
  const change = (id: string, update: Partial<Line>) => {
    setError(null);
    setLines((all) => all.map((line) => (line.id === id ? { ...line, ...update } : line)));
  };

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const empty = lines.findIndex((line) => !Number(line.quantity));
        if (empty >= 0) return setError({ code: "invalid", message: "Enter the number of pieces.", field: `stock.${empty}.quantity` });
        save({
          method: "POST",
          url: "/api/stock/batch",
          body: {
            stock: lines.map(({ id, product, size, quantity, typedCost, typedPrice }) => ({ id, product, size, reason: "added", quantity: Number(quantity), cost: typedCost ?? undefined, price: typedPrice ?? undefined })),
          },
          saved: t("Stock updated"),
        });
      }}
    >
      {lines.map((line, index) => {
        const invalid = (field: string) => error?.field === `stock.${index}.${field}`;
        const saved = stockPrice(products, line.product, line.size);
        const shelf = products.find((item) => nameKey(item.name) === nameKey(line.product))?.sizes.find((item) => item.size === cleanSize(line.size));
        const now = shelf?.tracked && shelf.quantity >= 0 ? shelf.quantity : 0;
        return (
          <section key={line.id} aria-label={t("Item {n}", { n: index + 1 })} className="space-y-4 rounded-[28px] bg-white p-5">
            {lines.length > 1 && (
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{t("Item {n}", { n: index + 1 })}</h3>
                <button type="button" aria-label={t("Remove item {n}", { n: index + 1 })} onClick={() => setLines(lines.filter((item) => item.id !== line.id))} className="-m-2 grid size-12 place-items-center rounded-full text-danger hover:bg-danger/8">
                  <Trash2 aria-hidden size={20} strokeWidth={1.75} />
                </button>
              </div>
            )}
            <ProductField value={line.product} onChange={(product) => change(line.id, { product })} check={line.heard === line.product} invalid={invalid("product")} />
            <div className="grid grid-cols-2 items-start gap-3">
              <SizeField product={line.product} value={line.size} onChange={(size) => change(line.id, { size })} />
              <QuantityField label="Pieces to add" value={line.quantity} onChange={(quantity) => change(line.id, { quantity })} invalid={invalid("quantity")} />
            </div>
            <AmountField label="Cost price per piece" value={line.typedCost ?? (shelf?.cost ? amountForInput(shelf.cost) : "")} onChange={(typedCost) => change(line.id, { typedCost })} invalid={invalid("cost")} hint="What you paid for one piece." />
            <AmountField label="Selling price per piece (optional)" value={line.typedPrice ?? (saved ? amountForInput(saved) : "")} onChange={(typedPrice) => change(line.id, { typedPrice })} invalid={invalid("price")} hint="Filled in for you when you sell it." />
            {Number(line.quantity) > 0 && <p className="text-muted">{t("{now} in stock now, {n} after this", { now, n: now + Number(line.quantity) })}</p>}
          </section>
        );
      })}
      {error && <ErrorNote>{error.message}</ErrorNote>}
      <Button type="submit" busy={saving} className="submit-bar w-full">Add to stock</Button>
    </form>
  );
}
