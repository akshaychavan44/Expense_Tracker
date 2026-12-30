"use client";

import { useState, type FormEvent } from "react";
import { send, type SaveError } from "./client";
import { Button, ErrorNote, Field, inputClass } from "./ui";

export function LoginForm({ mode, needsCode = false }: { mode: "login" | "setup"; needsCode?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SaveError | null>(null);
  const setup = mode === "setup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    const { error: problem } = await send("POST", `/api/auth/${mode}`, values);
    // A full page load, so nothing from before the login stays in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (!problem) return window.location.assign("/");
    setError(problem.code === "offline" ? { ...problem, message: "No connection. Check the internet and try again." } : problem);
    setBusy(false);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field label={setup ? "Username" : "Email or username"}>
        {(id) => <input id={id} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} aria-invalid={error?.field === "username" || undefined} className={inputClass} />}
      </Field>
      <Field label="Password" hint={setup ? "At least 8 characters. Write it down somewhere safe." : undefined}>
        {(id) => <input id={id} name="password" type="password" autoComplete={setup ? "new-password" : "current-password"} aria-invalid={error?.field === "password" || undefined} className={inputClass} />}
      </Field>
      {needsCode && (
        <Field label="Setup code">
          {(id) => <input id={id} name="setupCode" autoComplete="off" className={inputClass} />}
        </Field>
      )}
      {error && <ErrorNote>{error.message}</ErrorNote>}
      <Button type="submit" busy={busy} className="w-full">{setup ? "Create login" : "Log in"}</Button>
    </form>
  );
}

export function LogoutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      look="quiet"
      busy={busy}
      className="w-full"
      onClick={async () => {
        setBusy(true);
        const { error } = await send("POST", "/api/auth/logout");
        // A full page load clears the shop's figures from memory.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        if (!error || error.code === "logged_out") window.location.assign("/login");
        else setBusy(false);
      }}
    >
      Log out
    </Button>
  );
}
