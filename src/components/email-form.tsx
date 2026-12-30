"use client";

import { useState } from "react";
import { useSave } from "./client";
import { useTranslate } from "./language";
import { Button, ErrorNote, Field, inputClass } from "./ui";

const EMPTY = { next: "", repeat: "", current: "" };

const FIELDS = [
  { name: "next", label: "New email", type: "email", autoComplete: "username", hint: "You will use this to log in." },
  { name: "repeat", label: "New email again", type: "email", autoComplete: "off" },
  { name: "current", label: "Current password", type: "password", autoComplete: "current-password" },
] as const;

export function EmailForm() {
  const t = useTranslate();
  const [values, setValues] = useState(EMPTY);
  const { save, saving, error, setError } = useSave(() => setValues(EMPTY));
  return (
    <form
      noValidate
      className="space-y-5"
      onChange={() => error && setError(null)}
      onSubmit={(event) => {
        event.preventDefault();
        save({ method: "PUT", url: "/api/auth/email", body: values, saved: t("Email changed") });
      }}
    >
      {FIELDS.map((field) => (
        <Field key={field.name} label={field.label} hint={"hint" in field ? field.hint : undefined}>
          {(id) => (
            <input
              id={id}
              type={field.type}
              autoComplete={field.autoComplete}
              autoCapitalize="none"
              spellCheck={false}
              maxLength={field.type === "email" ? 254 : 200}
              value={values[field.name]}
              aria-invalid={error?.field === field.name || undefined}
              onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
              className={inputClass}
            />
          )}
        </Field>
      ))}
      {error && <ErrorNote>{error.message}</ErrorNote>}
      <Button type="submit" busy={saving} className="w-full">Change email</Button>
    </form>
  );
}
