"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { amountForInput, formatRupees } from "@/lib/money";
import { cleanSize, nameKey } from "@/lib/names";
import { known, MISSING, stockValue } from "@/lib/stock-price";
import { BigMoney } from "./big-money";
import { useCatalog } from "./catalog";
import { newId, useSave } from "./client";
import { AmountField, ProductField, SizeField } from "./fields";
import { useTranslate } from "./language";
import { pieces, withSize } from "./rows";
import { Button, Empty, ErrorNote, Field, inputClass, PageHeader, Sheet } from "./ui";

type Target = { product: string; size: string; isNew: boolean };

type Missing = keyof typeof MISSING;

const NOTES: { missing: Missing; one: string; many: string }[] = [
  { missing: "cost", one: "{n} size has no cost price", many: "{n} sizes have no cost price" },
  { missing: "price", one: "{n} size has no selling price", many: "{n} sizes have no selling price" },
  { missing: "count", one: "{n} size is not counted", many: "{n} sizes are not counted" },
];

/** What all the stock is worth, and which sizes the totals leave out. Tapping a note lists just those sizes. */
function StockValue({ value, only, onPick }: { value: ReturnType<typeof stockValue>; only: Missing | null; onPick: (missing: Missing | null) => void }) {
  const t = useTranslate();
  return (
    <section aria-label={t("Total cost of stock")} className="mb-4 rounded-2xl bg-white p-4 pt-5 text-center">
      <h2 className="font-semibold">{t("Total cost of stock")}</h2>
      {value.cost ? <BigMoney amount={value.cost} className="mt-2" /> : <p className="mt-1 text-muted">{t("Add cost prices to see the total.")}</p>}
      {value.selling && (
        <p className="mt-3 text-muted">
          {t("Total selling value")} <span className="font-semibold text-ink">{formatRupees(value.selling)}</span>
        </p>
      )}
      <p className="meta mt-1 text-muted">{pieces(value.pieces, t)}</p>
      {NOTES.filter(({ missing }) => value.missing[missing] > 0).map(({ missing, one, many }) => (
        <button key={missing} type="button" aria-pressed={only === missing} onClick={() => onPick(only === missing ? null : missing)} className="mt-2 flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-purchase-tint px-4 py-2 text-left font-medium first-of-type:mt-4 hover:brightness-95 aria-pressed:bg-ink aria-pressed:text-white">
          {t(value.missing[missing] === 1 ? one : many, { n: value.missing[missing] })}
          <span className="shrink-0 font-semibold underline underline-offset-4">{t(only === missing ? "Show all" : "Add")}</span>
        </button>
      ))}
    </section>
  );
}

export function StockList() {
  const t = useTranslate();
  const { products } = useCatalog();
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<Target | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [picked, setPicked] = useState<Missing | null>(null);
  const search = nameKey(query);
  const value = stockValue(products.flatMap((product) => product.sizes));
  // Once the last missing one is filled in, the whole list comes back.
  const only = picked && value.missing[picked] > 0 ? picked : null;
  const shown = products
    .filter((product) => nameKey(product.name).includes(search))
    .map((product) => ({ ...product, value: stockValue(product.sizes), sizes: only ? product.sizes.filter(MISSING[only]) : product.sizes }))
    .filter((product) => !only || product.sizes.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <PageHeader title="Stock" action={<Button onClick={() => setTarget({ product: "", size: "", isNew: true })}><Plus aria-hidden size={20} /> Add</Button>} />
      {products.length === 0 ? (
        <Empty>No products yet. Add what is on the shelf, or save a purchase and it appears here.</Empty>
      ) : (
        <>
          <StockValue value={value} only={only} onPick={setPicked} />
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
                  {(product.value.pieces > 0 || product.value.missing.count === 0) && <p className="shrink-0 text-muted">{pieces(product.value.pieces, t)}</p>}
                </div>
                {product.value.pieces > 0 && product.value.cost && (
                  <p className="-mt-2 mb-3 text-muted">
                    {t("Total cost")} <span className="font-semibold text-ink">{formatRupees(product.value.cost)}</span>
                    {product.value.missing.cost > 0 && <span className="block text-sm">{t(product.value.missing.cost === 1 ? "{n} size not included" : "{n} sizes not included", { n: product.value.missing.cost })}</span>}
                  </p>
                )}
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
