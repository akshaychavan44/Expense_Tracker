"use client";

import { ArrowLeft, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import { translateMessage } from "@/lib/language";
import { buttonClass, type ButtonLook } from "./button-class";
import { Say, useTranslate } from "./language";

export function Button({
  look = "main",
  busy = false,
  className = "",
  children,
  ...props
}: ComponentProps<"button"> & { look?: ButtonLook; busy?: boolean }) {
  return (
    <button type="button" {...props} disabled={busy || props.disabled} className={`${buttonClass(look)} ${className}`}>
      {busy && <LoaderCircle aria-hidden size={20} className="animate-spin" />}
      <Say>{children}</Say>
    </button>
  );
}

export const inputClass =
  "w-full min-h-13 rounded-xl bg-white px-4 ring-1 ring-inset ring-line placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-blue aria-invalid:ring-2 aria-invalid:ring-danger";

export function Field({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: ReactNode;
  className?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-medium text-muted">
        <Say>{label}</Say>
      </label>
      {children(id)}
      {hint && <div className="mt-1.5 text-[0.9375rem] text-muted"><Say>{hint}</Say></div>}
    </div>
  );
}

/** The message may come from the server, which writes in English. */
export function ErrorNote({ children }: { children: string }) {
  const t = useTranslate();
  return (
    <p role="alert" className="rounded-xl bg-danger/8 px-4 py-3 font-medium text-danger">
      {translateMessage(t, children)}
    </p>
  );
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  const t = useTranslate();
  return (
    <header className="mb-5 flex min-h-12 items-center gap-2">
      {back && (
        <Link
          href={back}
          aria-label={t("Back")}
          className="-ml-3 grid size-12 shrink-0 place-items-center rounded-full hover:bg-sky-tint active:bg-sky-tint"
        >
          <ArrowLeft aria-hidden size={24} strokeWidth={1.75} />
        </Link>
      )}
      <h1 className="grow display text-[2rem] leading-[1.05] text-balance">{t(title)}</h1>
      {action}
    </header>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-white px-6 py-10 text-center text-muted">
      <p className="max-w-[30ch]"><Say>{children}</Say></p>
      {action}
    </div>
  );
}

/** A panel that slides up from the bottom on a phone. Escape and the backdrop close it. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const t = useTranslate();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={t(label)}
      className="sheet"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
    </dialog>
  );
}

export function Confirm({
  title,
  children,
  action,
  cancel = "Cancel",
  look = "danger",
  busy,
  onConfirm,
  onClose,
}: {
  title: string;
  children?: ReactNode;
  action: string;
  cancel?: string;
  look?: "danger" | "main";
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet label={title} onClose={onClose}>
      <h2 className="text-2xl display"><Say>{title}</Say></h2>
      {children && <div className="mt-2 text-muted">{children}</div>}
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button look="quiet" onClick={onClose}>{cancel}</Button>
        <Button look={look} busy={busy} onClick={onConfirm}>{action}</Button>
      </div>
    </Sheet>
  );
}

/** Asked when saving would leave a supplier paid more than is owed. */
export function AdvanceQuestion({
  advance,
  busy,
  action = "Save anyway",
}: {
  advance: { message: string; confirm: () => void; cancel: () => void } | null;
  busy: boolean;
  action?: string;
}) {
  const t = useTranslate();
  if (!advance) return null;
  return (
    <Confirm title="More than you owe" action={action} cancel="Go back" look="main" busy={busy} onConfirm={advance.confirm} onClose={advance.cancel}>
      <p>{translateMessage(t, advance.message)} {t("The extra is kept as an advance for the next bill.")}</p>
    </Confirm>
  );
}
