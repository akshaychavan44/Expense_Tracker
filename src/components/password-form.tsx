"use client";

import { useState } from "react";
import { useSave } from "./client";
import { useTranslate } from "./language";
import { Button, ErrorNote, Field, inputClass } from "./ui";

const EMPTY = { current: "", next: "", repeat: "" };

const FIELDS = [
  { name: "current", label: "Current password", autoComplete: "current-password" },
  { name: "next", label: "New password", autoComplete: "new-password", hint: "At least 8 characters. Write it down somewhere safe." },
  { name: "repeat", label: "New password again", autoComplete: "new-password" },
] as const;

export function PasswordForm({ username }: { username: string }) {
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
        save({ method: "PUT", url: "/api/auth/password", body: values, saved: t("Password changed") });
      }}
    >
      {/* Tells the phone's password manager which login to update. */}
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      {FIELDS.map((field) => (
        <Field key={field.name} label={field.label} hint={"hint" in field ? field.hint : undefined}>
          {(id) => (
            <input
              id={id}
              type="password"
              autoComplete={field.autoComplete}
              maxLength={200}
              value={values[field.name]}
              aria-invalid={error?.field === field.name || undefined}
              onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
              className={inputClass}
            />
          )}
        </Field>
      ))}
      {error && <ErrorNote>{error.message}</ErrorNote>}
      <Button type="submit" busy={saving} className="w-full">Change password</Button>
    </form>
  );
}
