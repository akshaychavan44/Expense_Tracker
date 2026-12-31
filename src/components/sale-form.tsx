"use client";

import { useState } from "react";
import { formatDay, today } from "@/lib/dates";
import { amountForInput, formatRupees, parseAmount } from "@/lib/money";
import { cleanSize, nameKey } from "@/lib/names";
import { stockPrice, stockTotal } from "@/lib/stock-price";
import { BigMoney } from "./big-money";
import { useCatalog } from "./catalog";
import { newId, useSave } from "./client";
import { AmountField, DateField, ProductField, QuantityField, SizeField } from "./fields";
import { useTranslate } from "./language";
import { pieces } from "./rows";
import { Button, ErrorNote } from "./ui";

export type SaleValues = { product: string; size: string; quantity: number; amount: string | null; tagPrice?: string | null; cost?: string | null; date: string };

function useStockNote(product: string, size: string, quantity: number, editing: boolean) {
  const t = useTranslate();
  const { products } = useCatalog();
  if (editing) return null;
  const stock = products
    .find((item) => nameKey(item.name) === nameKey(product))
    ?.sizes.find((item) => item.size === cleanSize(size));
  if (!stock?.tracked) return null;
  if (stock.quantity < quantity) {
    return { low: true, text: t("Only {n} in stock. You can still save.", { n: Math.max(stock.quantity, 0) }) };
  }
  return { low: false, text: t("{now} in stock, {n} left after this", { now: stock.quantity, n: stock.quantity - quantity }) };
}

function SaleSummary({ product, size, quantity, amount, tagPrice, date, check, note }: { product: string; size: string; quantity: string; amount: string | null; tagPrice: string; date: string; check?: boolean; note?: string }) {
  const t = useTranslate();
  const parsed = amount && parseAmount(amount);
  return (
    <div className="text-center">
      <p className="display text-4xl leading-[1.05] text-balance">{product}</p>
      <p className="meta mt-2 text-base! text-muted">{size ? `${t("Size {size}", { size })}, ` : ""}{pieces(Number(quantity), t)}</p>
      {date !== today() && <p className="mt-1 text-lg font-medium text-purchase">{formatDay(date, t.language)}</p>}
      {check && <p className="mt-2 font-medium text-purchase">{t("Check this name. It sounded close.")}</p>}
      {parsed && <BigMoney amount={parsed} className="mt-4" />}
      {parsed && note && <p className="mt-2 text-lg text-muted">{note}</p>}
      {tagPrice && <p className="mt-2 text-lg text-muted">{t("Tag price {amount}", { amount: formatRupees(parseAmount(tagPrice)!) })}</p>}
    </div>
  );
}

/** The sale, framed like a selected object while it is a short summary. Used for typing, for checking speech and for edits. */
export function SaleForm({
  saleId,
  initial,
  checkProduct,
  summary = false,
  onSaved,
}: {
  saleId?: string;
  initial?: SaleValues;
  checkProduct?: boolean;
  /** Starts as a short tag to read and save, for a sale that was spoken. */
  summary?: boolean;
  onSaved?: () => void;
}) {
  const t = useTranslate();
  const [short, setShort] = useState(summary);
  const { products } = useCatalog();
  const [askAmount] = useState(() => summary && !initial?.amount && !stockTotal(products, initial?.product ?? "", initial?.size ?? "", initial?.quantity ?? 1));
  const [id, setId] = useState(newId);
  const [product, setProduct] = useState(initial?.product ?? "");
  const [size, setSize] = useState(initial?.size ?? "");
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1));
  // Null follows the price in Stock, until an amount is typed or was spoken.
  const [typedAmount, setTypedAmount] = useState<string | null>(initial?.amount ? amountForInput(initial.amount) : null);
  const [tagPrice, setTagPrice] = useState(initial?.tagPrice ? amountForInput(initial.tagPrice) : "");
  /** Only while correcting a sale. Null leaves the cost as it is. */
  const [typedCost, setTypedCost] = useState<string | null>(null);
  const [date, setDate] = useState(initial?.date ?? today());
  const fromStock = typedAmount === null ? stockTotal(products, product, size, Number(quantity)) : null;
  const amount = typedAmount ?? (fromStock ? amountForInput(fromStock) : "");
  const stockNote = fromStock ? t(Number(quantity) > 1 ? "Stock price {amount} each, total for {n} pieces" : "Stock price {amount}", { amount: formatRupees(stockPrice(products, product, size)!), n: quantity }) : undefined;
  const sameItem = nameKey(product) === nameKey(initial?.product ?? "") && cleanSize(size) === initial?.size;
  const cost = sameItem ? initial?.cost : products.find((item) => nameKey(item.name) === nameKey(product))?.sizes.find((item) => item.size === cleanSize(size))?.cost;
  const stock = useStockNote(product, size, Number(quantity), saleId !== undefined);

  const { save, saving, error, setError } = useSave(() => {
    if (onSaved) return onSaved();
    // Ready for the next customer. The date is kept, for copying in an old notebook page.
    setId(newId());
    setProduct("");
    setSize("");
    setQuantity("1");
    setTypedAmount(null);
    setTagPrice("");
  });

  return (
    <form
      noValidate
      onChange={() => error && setError(null)}
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = parseAmount(amount);
        save({
          method: saleId ? "PUT" : "POST",
          url: saleId ? `/api/sales/${saleId}` : "/api/sales",
          body: { id: saleId ?? id, date, product, size, quantity: Number(quantity), amount, tagPrice, cost: typedCost ?? undefined },
          saved: t("Saved: {what}", { what: `${product.trim()}${parsed ? `, ${formatRupees(parsed)}` : ""}` }),
        });
      }}
      className="space-y-5"
    >
      <div className={`space-y-5 bg-white p-5 ${short ? "selected mx-3 mt-6 mb-8 rounded-sm py-7" : "rounded-[28px]"}`}>
        {short ? (
          <SaleSummary product={product} size={size} quantity={quantity} amount={askAmount ? null : amount} tagPrice={tagPrice} date={date} check={checkProduct} note={stockNote} />
        ) : (
          <>
            <ProductField value={product} onChange={setProduct} check={checkProduct && product === initial?.product} invalid={error?.field === "product"} />
            <div className="grid grid-cols-2 items-start gap-3">
              <SizeField product={product} value={size} onChange={setSize} />
              <QuantityField value={quantity} onChange={setQuantity} invalid={error?.field === "quantity"} />
            </div>
          </>
        )}
        {stock && <p className={`${short ? "text-center" : ""} ${stock.low ? "font-medium text-purchase" : "text-muted"}`}>{stock.text}</p>}
        {(!short || askAmount) && (
          <div className="border-t border-dashed border-line pt-5">
            <AmountField large label={askAmount ? "How much?" : "Customer paid"} value={amount} onChange={setTypedAmount} invalid={error?.field === "amount"} autoFocus={askAmount} hint={stockNote ? `${stockNote}. ${t("Change it if the customer paid less.")}` : Number(quantity) > 1 ? t("Total for all {n} pieces", { n: quantity }) : undefined} />
          </div>
        )}
        {!short && <AmountField label="Tag price (optional)" value={tagPrice} onChange={setTagPrice} invalid={error?.field === "tagPrice"} hint="Shown as Rate in the book. Leave it empty to use the Stock price." />}
        {saleId && <AmountField label="Cost price per piece" value={typedCost ?? (cost ? amountForInput(cost) : "")} onChange={setTypedCost} invalid={error?.field === "cost"} hint="Used only to work out the profit of this sale." />}
        {!short && <DateField value={date} onChange={setDate} />}
      </div>
      {error && <ErrorNote>{error.message}</ErrorNote>}
      <Button type="submit" busy={saving} className="w-full">{saleId ? "Save changes" : "Save sale"}</Button>
      {short && <Button look="quiet" className="w-full" onClick={() => setShort(false)}>Change something</Button>}
    </form>
  );
}
