"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { today } from "@/lib/dates";
import { formatRupees, toPaise } from "@/lib/money";
import { cleanSize, findName, nameKey } from "@/lib/names";
import { owedText } from "@/lib/owed";
import { useCatalog } from "./catalog";
import { useTranslate } from "./language";
import { METHOD_NAMES, type Method } from "./method-names";
import { Field, inputClass } from "./ui";

/** Text box with tappable suggestions underneath, so known names need no typing. */
function SuggestInput({
  id,
  value,
  onChange,
  options,
  placeholder,
  invalid,
  autoFocus,
  large = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: { key: string; name: string; note?: string }[];
  placeholder: string;
  invalid?: boolean;
  autoFocus?: boolean;
  large?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const typed = nameKey(value);
  const shown = options
    .filter((option) => nameKey(option.name) !== typed && nameKey(option.name).includes(typed))
    .slice(0, 6);
  return (
    <div onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <input
        id={id}
        value={value}
        autoFocus={autoFocus}
        autoComplete="off"
        autoCapitalize="sentences"
        maxLength={80}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setOpen(true);
          onChange(event.target.value);
        }}
        className={`${inputClass} ${large ? "text-xl font-semibold" : ""}`}
      />
      {open && shown.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {shown.map((option) => (
            <li key={option.key}>
              <button
                type="button"
                onClick={() => {
                  onChange(option.name);
                  setOpen(false);
                }}
                className="min-h-11 rounded-xl bg-sky px-4 text-left font-semibold text-ink hover:bg-sky-deep active:bg-sky-deep"
              >
                {option.name}
                {option.note && <span className="ml-2 font-normal opacity-80">{option.note}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProductField({
  value,
  onChange,
  invalid,
  autoFocus,
  check,
}: {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  autoFocus?: boolean;
  /** Set when the product only sounded like what was said. */
  check?: boolean;
}) {
  const { products } = useCatalog();
  const isNew = value.trim() !== "" && !findName(value, products)?.exact;
  return (
    <Field label="Product" hint={check ? "Check this name. It sounded close." : isNew && products.length > 0 ? "New product" : undefined}>
      {(id) => (
        <SuggestInput
          id={id}
          large
          value={value}
          onChange={onChange}
          invalid={invalid}
          autoFocus={autoFocus}
          placeholder="Jeans"
          options={products.map((product) => ({ key: product.id, name: product.name }))}
        />
      )}
    </Field>
  );
}

export function SupplierField({
  value,
  onChange,
  invalid,
  allowNew,
  check,
}: {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  allowNew: boolean;
  check?: boolean;
}) {
  const t = useTranslate();
  const { suppliers } = useCatalog();
  const known = suppliers.find((supplier) => nameKey(supplier.name) === nameKey(value));
  let hint: string | undefined;
  if (check) hint = "Check this name. It sounded close.";
  else if (known) hint = owedText(known.balance, t);
  else if (value.trim()) hint = allowNew ? "New supplier. Saved together with this bill." : "Not in your suppliers. Choose one from the list.";
  return (
    <Field label="Supplier" hint={hint}>
      {(id) => (
        <SuggestInput
          id={id}
          value={value}
          onChange={onChange}
          invalid={invalid}
          placeholder={t("Supplier name")}
          options={suppliers.map((supplier) => ({
            key: supplier.id,
            name: supplier.name,
            note: toPaise(supplier.balance) > 0 ? formatRupees(supplier.balance) : undefined,
          }))}
        />
      )}
    </Field>
  );
}

export function SizeField({ product, value, onChange }: { product: string; value: string; onChange: (value: string) => void }) {
  const { products } = useCatalog();
  const sizes = products.find((item) => nameKey(item.name) === nameKey(product))?.sizes.filter((item) => item.size) ?? [];
  return (
    <Field label="Size (optional)">
      {(id) => (
        <>
          <input id={id} value={value} maxLength={20} autoComplete="off" placeholder="30" onChange={(event) => onChange(event.target.value)} className={inputClass} />
          {sizes.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sizes.slice(0, 8).map((item) => (
                <button
                  key={item.size}
                  type="button"
                  aria-pressed={cleanSize(value) === item.size}
                  onClick={() => onChange(item.size)}
                  className="min-h-11 min-w-11 rounded-xl px-3 font-medium ring-1 ring-inset ring-line hover:bg-sky-tint aria-pressed:bg-ink aria-pressed:text-white"
                >
                  {item.size}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </Field>
  );
}

export function QuantityField({ value, onChange, invalid, label = "Quantity" }: { label?: string; value: string; onChange: (value: string) => void; invalid?: boolean }) {
  const t = useTranslate();
  const step = (by: number) => onChange(String(Math.max(1, (Number(value) || 0) + by)));
  const button = "grid w-12 shrink-0 place-items-center text-ink hover:bg-sky-tint active:bg-sky-tint";
  return (
    <Field label={label}>
      {(id) => (
        <div className={`flex min-h-13 overflow-hidden rounded-xl bg-white ring-1 ring-inset focus-within:ring-2 focus-within:ring-blue ${invalid ? "ring-danger" : "ring-line"}`}>
          <button type="button" aria-label={t("One less")} onClick={() => step(-1)} className={button}><Minus aria-hidden size={20} /></button>
          <input
            id={id}
            value={value}
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            onFocus={(event) => event.target.select()}
            onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
            className="w-full min-w-0 bg-transparent text-center text-xl font-semibold outline-none"
          />
          <button type="button" aria-label={t("One more")} onClick={() => step(1)} className={button}><Plus aria-hidden size={20} /></button>
        </div>
      )}
    </Field>
  );
}

export function AmountField({
  label,
  value,
  onChange,
  invalid,
  autoFocus,
  large = false,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  autoFocus?: boolean;
  large?: boolean;
  hint?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <div className="relative">
          <span aria-hidden className={`absolute inset-y-0 left-4 flex items-center text-muted ${large ? "text-3xl" : "text-lg"}`}>₹</span>
          <input
            id={id}
            value={value}
            inputMode="decimal"
            autoComplete="off"
            maxLength={16}
            placeholder="0"
            autoFocus={autoFocus}
            aria-invalid={invalid || undefined}
            onChange={(event) => onChange(event.target.value.replace(/[^\d.,]/g, ""))}
            className={`${inputClass} money ${large ? "min-h-18 pl-11 text-4xl" : "pl-9 text-xl"}`}
          />
        </div>
      )}
    </Field>
  );
}

export function MethodField({ value, onChange }: { value: Method | null; onChange: (value: Method) => void }) {
  const t = useTranslate();
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium text-muted">{t("Paid by")}</legend>
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(METHOD_NAMES) as Method[]).map((method) => (
          <button
            key={method}
            type="button"
            aria-pressed={value === method}
            onClick={() => onChange(method)}
            className="min-h-13 rounded-xl bg-white text-lg font-medium ring-1 ring-inset ring-line hover:bg-sky-tint aria-pressed:bg-ink aria-pressed:text-white"
          >
            {t(METHOD_NAMES[method])}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function DateField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Field label="Date">
      {(id) => <input id={id} type="date" required max={today()} value={value} onChange={(event) => onChange(event.target.value)} className={inputClass} />}
    </Field>
  );
}
