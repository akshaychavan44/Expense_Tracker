"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./toast";

export type SaveError = { code: string; message: string; field?: string };

const OFFLINE: SaveError = {
  code: "offline",
  message: "Not saved: no connection. Check the internet and tap Save again.",
};

/** Sends one change to the server. Network trouble is returned like any other error. */
export async function send<T = object>(
  method: "POST" | "PUT" | "DELETE",
  url: string,
  body: object = {},
  timeout = 20_000,
): Promise<{ data: T; error: null } | { data: null; error: SaveError }> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    const result = await response.json();
    return response.ok ? { data: result as T, error: null } : { data: null, error: result.error };
  } catch {
    return { data: null, error: OFFLINE };
  }
}

/** Entries get their id on the phone, so a retry can never save the same thing twice. */
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // randomUUID is missing when the app is opened over plain http from another device.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

type Request = { method: "POST" | "PUT" | "DELETE"; url: string; body?: object; saved: string };

/** Saving state shared by every form, including the "more than you owe" question. */
export function useSave<T = object>(onSaved: (data: T) => void) {
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<SaveError | null>(null);
  const [question, setQuestion] = useState<{ message: string; request: Request } | null>(null);

  async function save(request: Request) {
    setSaving(true);
    setError(null);
    const { data, error: problem } = await send<T>(request.method, request.url, request.body);
    setSaving(false);
    setQuestion(problem?.code === "advance" ? { message: problem.message, request } : null);
    if (problem) {
      if (problem.code !== "advance") setError(problem);
      return;
    }
    toast(request.saved);
    router.refresh();
    onSaved(data);
  }

  return {
    save,
    saving,
    error,
    setError,
    advance: question && {
      message: question.message,
      confirm: () => save({ ...question.request, body: { ...question.request.body, allowAdvance: true } }),
      cancel: () => setQuestion(null),
    },
  };
}
