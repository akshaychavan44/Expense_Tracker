"use client";

import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import type { Translate } from "@/lib/language";
import type { Restored } from "@/server/backup";
import { useTranslate } from "./language";
import { useToast } from "./toast";
import { Button, Confirm, ErrorNote } from "./ui";

/** Making or reading a large file takes longer than saving one entry. */
const TIMEOUT = 120_000;
const NO_CONNECTION = "No connection. Check the internet and try again.";
const TOO_LARGE = "This file is too large to restore here.";

async function post(url: string, body?: Blob): Promise<Response> {
  const response = await fetch(url, { method: "POST", body, signal: AbortSignal.timeout(TIMEOUT) }).catch(() => {
    throw new Error(NO_CONNECTION);
  });
  if (response.ok) return response;
  const problem = await response.json().catch(() => null);
  throw new Error(problem?.error?.message ?? (response.status === 413 ? TOO_LARGE : NO_CONNECTION));
}

function saveFile(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  // Kept for a while, because the phone reads the file after the click.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

function DownloadButton({ url, look, saved, children }: { url: string; look: "main" | "quiet"; saved: string; children: ReactNode }) {
  const t = useTranslate();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    try {
      const response = await post(url);
      const name = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "khata";
      const file = await response.blob().catch(() => {
        throw new Error(NO_CONNECTION);
      });
      saveFile(file, name);
      toast(t(saved));
      router.refresh();
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
  }
  return (
    <div className="space-y-3">
      <Button look={look} busy={busy} onClick={download} className="w-full">{children}</Button>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}

export function BackupButton() {
  return (
    <DownloadButton url="/api/backup" look="main" saved="Backup saved to Downloads">
      <Download aria-hidden size={20} /> Save a backup
    </DownloadButton>
  );
}

export function ExcelButton() {
  return (
    <DownloadButton url="/api/excel" look="quiet" saved="Excel file saved to Downloads">
      <FileSpreadsheet aria-hidden size={20} /> Download Excel file
    </DownloadButton>
  );
}

function resultText({ sales, purchases, payments }: Restored, t: Translate) {
  if (sales + purchases + payments === 0) return t("Nothing was missing. All entries in this file are already here.");
  const part = (count: number, one: string, many: string) => (count ? [t(`{n} ${count === 1 ? one : many}`, { n: count })] : []);
  const parts = [...part(sales, "sale", "sales"), ...part(purchases, "bill", "bills"), ...part(payments, "payment", "payments")];
  return t("Added back {list}.", { list: parts.join(", ") });
}

/** The result appears at the end of the page, where the bottom menu could cover it. */
const showInView = (element: HTMLElement | null) => element?.scrollIntoView({ block: "center" });

export function RestoreButton() {
  const t = useTranslate();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");

  async function restore() {
    setBusy(true);
    setError("");
    setResult("");
    try {
      setResult(resultText(await (await post("/api/restore", file!)).json(), t));
      router.refresh();
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
    setFile(null);
  }

  return (
    <div className="space-y-3">
      <input
        ref={input}
        type="file"
        aria-label={t("Backup file")}
        className="hidden"
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null);
          event.target.value = ""; // Lets the same file be chosen again.
        }}
      />
      <Button
        look="quiet"
        className="w-full"
        onClick={() => input.current!.click()}
      >
        <Upload aria-hidden size={20} /> Restore from a file
      </Button>
      {error && <div ref={showInView}><ErrorNote>{error}</ErrorNote></div>}
      {result && <p ref={showInView} role="status" className="rounded-xl bg-sale-tint px-4 py-3 font-medium text-sale">{result}</p>}
      {file && (
        <Confirm title="Add back missing entries?" action="Restore" look="main" busy={busy} onConfirm={restore} onClose={() => !busy && setFile(null)}>
          <p className="break-words">{t("From {name}. Entries already in the app stay as they are.", { name: file.name })}</p>
        </Confirm>
      )}
    </div>
  );
}
