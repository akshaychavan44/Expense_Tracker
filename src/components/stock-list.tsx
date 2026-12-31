"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { amountForInput, formatRupees } from "@/lib/money";
import { cleanSize, nameKey } from "@/lib/names";
import type { CatalogSize } from "@/server/catalog";
import { useCatalog } from "./catalog";
import { newId, useSave } from "./client";
import { AmountField, ProductField, SizeField } from "./fields";
import { useTranslate } from "./language";
import { pieces, withSize } from "./rows";
import { Button, Empty, ErrorNote, Field, inputClass, PageHeader, Sheet } from "./ui";

type Target = { product: string; size: string; isNew: boolean };

/** A number is shown only when it can be trusted; otherwise the size needs a count. */
const known = (size: CatalogSize) => size.tracked && size.quantity >= 0;

export function StockList() {
  const t = useTranslate();
  const { products } = useCatalog();
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<Target | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const search = nameKey(query);
  const shown = products
    .filter((product) => nameKey(product.name).includes(search))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <PageHeader title="Stock" action={<Button onClick={() => setTarget({ product: "", size: "", isNew: true })}><Plus aria-hidden size={20} /> Add</Button>} />
      {products.length === 0 ? (
        <Empty>No products yet. Add what is on the shelf, or save a purchase and it appears here.</Empty>
      ) : (
        <>
          <div className="relative mb-4">
            <Search aria-hidden size={20} className="absolute inset-y-0 left-4 my-auto text-muted" />
            <input type="search" aria-label={t("Find a product")} placeholder={t("Find a product")} value={query} onChange={(event) => setQuery(event.target.value)} className={`${inputClass} pl-12`} />
          </div>
          {shown.length === 0 && <Empty>{t("No product matches “{query}”.", { query })}</Empty>}
          <ul className="space-y-3">
            {shown.map((product) => (
              <li key={product.id} className="rounded-2xl bg-white p-4">
                <div className="mb-2 flex items-center gap-1">
                  <h2 className="min-w-0 truncate text-lg font-semibold">{product.name}</h2>
                  <button type="button" aria-label={t("Correct the name {name}", { name: product.name })} onClick={() => setRenaming(product)} className="mr-auto grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-sky-tint active:bg-sky-tint">
                    <Pencil aria-hidden size={17} strokeWidth={1.75} />
                  </button>
                  {product.sizes.some(known) && (
                    <p className="shrink-0 text-muted">{pieces(product.sizes.filter(known).reduce((sum, size) => sum + size.quantity, 0), t)}</p>
                  )}
                </div>
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {product.sizes.map((size) => (
                    <li key={size.size}>
                      <button type="button" onClick={() => setTarget({ product: product.name, size: size.size, isNew: false })} className="flex min-h-24 w-full flex-col items-center justify-center rounded-xl px-2 py-2 ring-1 ring-line ring-inset hover:bg-sky-tint active:bg-sky-tint">
                        <span className="text-muted">{size.size || t("No size")}</span>
                        {known(size) ? (
                          <span className={`money text-xl leading-tight ${size.quantity === 0 ? "text-danger" : ""}`}>{size.quantity === 0 ? t("Finished") : size.quantity}</span>
                        ) : (
                          <span className="leading-tight font-medium text-purchase">{t(size.tracked ? "Count again" : "Not counted")}</span>
                        )}
                        <span className="mt-1.5 grid w-full gap-0.5 border-t border-line pt-1.5 text-sm">
                          <PriceLine label="Cost" amount={size.cost} />
                          <PriceLine label="Sell" amount={size.price} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
      {renaming && <RenameSheet product={renaming} onClose={() => setRenaming(null)} />}
      {target && <StockSheet target={target} onClose={() => setTarget(null)} />}
    </>
  );
}

/** Both prices are always named, so a missing one is easy to see. */
function PriceLine({ label, amount }: { label: string; amount: string | null }) {
  const t = useTranslate();
  return (
    <span className="flex flex-wrap items-baseline justify-between gap-x-1">
      <span className="text-muted">{t(label)}</span>
      <span className={amount ? "font-semibold" : "text-muted"}>{amount ? formatRupees(amount) : "–"}</span>
    </span>
  );
}

const REASONS = [
  { reason: "count", label: "Counted", ask: "Pieces on the shelf now" },
  { reason: "damaged", label: "Damaged", ask: "Damaged pieces to remove" },
  { reason: "returned", label: "Sent back", ask: "Pieces returned to the supplier" },
] as const;

function StockSheet({ target, onClose }: { target: Target; onClose: () => void }) {
  const t = useTranslate();
  const { products } = useCatalog();
  const [id] = useState(newId);
  const [product, setProduct] = useState(target.product);
  const [size, setSize] = useState(target.size);
  const [reason, setReason] = useState<(typeof REASONS)[number]["reason"]>("count");
  const [quantity, setQuantity] = useState("");
  // Null until it is changed, so what is saved is shown and stays as it is.
  const [typedCost, setTypedCost] = useState<string | null>(null);
  const [typedPrice, setTypedPrice] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const { save, saving, error, setError } = useSave(onClose);
  const stock = products.find((item) => nameKey(item.name) === nameKey(product))?.sizes.find((item) => item.size === cleanSize(size));
  const price = typedPrice ?? (stock?.price ? amountForInput(stock.price) : "");
  const cost = typedCost ?? (stock?.cost ? amountForInput(stock.cost) : "");
  const title = target.isNew ? t("Add to stock") : withSize(target.product, target.size, t);
  return (
    <Sheet label={title} onClose={onClose}>
      <h2 className="text-2xl display">{title}</h2>
      {!target.isNew && <p className="mt-1 text-muted">{stock && known(stock) ? t("{n} in stock", { n: stock.quantity }) : t("Count the shelf once and the app keeps track from then on.")}</p>}
      <form
        noValidate
        onChange={() => error && setError(null)}
        className="mt-5 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          const pricing = reason === "count" && (typedPrice !== null || typedCost !== null);
          if (quantity === "" && (target.isNew || !pricing)) return setError({ code: "invalid", message: "Enter the number of pieces.", field: "quantity" });
          save({ method: "POST", url: "/api/stock", body: { id, product, size, reason, quantity: quantity === "" ? null : Number(quantity), price: pricing && typedPrice !== null ? price : undefined, cost: pricing && typedCost !== null ? cost : undefined }, saved: t("Stock updated") });
        }}
      >
        {target.isNew ? (
          <>
            <ProductField value={product} onChange={setProduct} invalid={error?.field === "product"} />
            <SizeField product={product} value={size} onChange={setSize} />
          </>
        ) : (
          <div role="group" aria-label={t("What changed")} className="grid grid-cols-3 gap-2">
            {REASONS.map((item) => (
              <button key={item.reason} type="button" aria-pressed={reason === item.reason} onClick={() => setReason(item.reason)} className="min-h-13 rounded-xl bg-white font-medium ring-1 ring-line ring-inset hover:bg-sky-tint aria-pressed:bg-ink aria-pressed:text-white">
                {t(item.label)}
              </button>
            ))}
          </div>
        )}
        <Field label={REASONS.find((item) => item.reason === reason)!.ask}>
          {(fieldId) => (
            <input id={fieldId} value={quantity} inputMode="numeric" maxLength={6} autoComplete="off" placeholder="0" aria-invalid={error?.field === "quantity" || undefined} onChange={(event) => setQuantity(event.target.value.replace(/\D/g, ""))} className={`${inputClass} money min-h-18 text-4xl`} />
          )}
        </Field>
        {reason === "count" && (
          <>
            <AmountField label="Cost price per piece" value={cost} onChange={setTypedCost} invalid={error?.field === "cost"} hint="What you paid for one piece." />
            <AmountField label="Selling price per piece" value={price} onChange={setTypedPrice} invalid={error?.field === "price"} hint={target.isNew ? "Filled in for you when you sell it." : "To change only the price, leave the pieces empty."} />
          </>
        )}
        {error && <ErrorNote>{error.message}</ErrorNote>}
        <div className="grid grid-cols-2 gap-3">
          <Button look="quiet" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={saving}>Save</Button>
        </div>
        {!target.isNew && (
          <Button look="dangerQuiet" disabled={saving} className="w-full" onClick={() => (sure ? save({ method: "DELETE", url: "/api/stock", body: { product, size }, saved: t("Removed from stock") }) : setSure(true))}>
            <Trash2 aria-hidden size={19} strokeWidth={1.75} /> {sure ? "Tap again to remove" : "Remove from the stock list"}
          </Button>
        )}
      </form>
    </Sheet>
  );
}

function RenameSheet({ product, onClose }: { product: { id: string; name: string }; onClose: () => void }) {
  const t = useTranslate();
  const [name, setName] = useState(product.name);
  const { save, saving, error, setError } = useSave(onClose);
  return (
    <Sheet label="Correct the name" onClose={onClose}>
      <h2 className="text-2xl display">Correct the name</h2>
      <p className="mt-1 text-muted">{t("It changes everywhere, also in past sales and bills.")}</p>
      <form
        noValidate
        className="mt-5 space-y-5"
        onChange={() => error && setError(null)}
        onSubmit={(event) => {
          event.preventDefault();
          save({ method: "PUT", url: `/api/products/${product.id}`, body: { name }, saved: t("Saved: {what}", { what: name.trim() }) });
        }}
      >
        <Field label="Product name">
          {(id) => <input id={id} value={name} maxLength={80} autoComplete="off" aria-invalid={error?.field === "name" || undefined} onChange={(event) => setName(event.target.value)} className={inputClass} />}
        </Field>
        {error && <ErrorNote>{error.message}</ErrorNote>}
        <div className="grid grid-cols-2 gap-3">
          <Button look="quiet" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={saving}>Save</Button>
        </div>
      </form>
    </Sheet>
  );
}
