"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { amountForInput } from "@/lib/money";
import { useSave } from "./client";
import { AmountField } from "./fields";
import { useTranslate } from "./language";
import { Button, ErrorNote, Field, inputClass } from "./ui";

type Values = { id: string; name: string; phone: string; openingBalance: string };

export function SupplierForm({ supplier }: { supplier?: Values }) {
  const t = useTranslate();
  const router = useRouter();
  const [name, setName] = useState(supplier?.name ?? "");
  const [phone, setPhone] = useState(supplier?.phone ?? "");
  const [openingBalance, setOpeningBalance] = useState(supplier ? amountForInput(supplier.openingBalance) : "");
  const { save, saving, error, setError } = useSave<{ id?: string }>((data) => router.replace(`/suppliers/${supplier?.id ?? data.id}`));
  return (
    <form
      noValidate
      onChange={() => error && setError(null)}
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        save({
          method: supplier ? "PUT" : "POST",
          url: supplier ? `/api/suppliers/${supplier.id}` : "/api/suppliers",
          body: { name, phone, openingBalance: openingBalance || "0" },
          saved: t("Saved: {what}", { what: name.trim() }),
        });
      }}
    >
      <Field label="Name">
        {(id) => <input id={id} value={name} maxLength={80} autoComplete="off" autoCapitalize="words" aria-invalid={error?.field === "name" || undefined} onChange={(event) => setName(event.target.value)} className={inputClass} />}
      </Field>
      <Field label="Phone (optional)">
        {(id) => <input id={id} value={phone} type="tel" maxLength={16} autoComplete="off" aria-invalid={error?.field === "phone" || undefined} onChange={(event) => setPhone(event.target.value)} className={inputClass} />}
      </Field>
      <AmountField label="Old balance" value={openingBalance} onChange={setOpeningBalance} invalid={error?.field === "openingBalance"} hint="What you already owed before using this app. Bills and payments saved here are added on top." />
      {error && <ErrorNote>{error.message}</ErrorNote>}
      <Button type="submit" busy={saving} className="w-full">{supplier ? "Save changes" : "Save supplier"}</Button>
    </form>
  );
}
