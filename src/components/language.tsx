"use client";

import { useRouter } from "next/navigation";
import { Children, createContext, useContext, useMemo, type ReactNode } from "react";
import { LANGUAGE_COOKIE, translator, type Language } from "@/lib/language";

const LanguageContext = createContext<Language>("en");

export function LanguageProvider({ language, children }: { language: Language; children: ReactNode }) {
  return <LanguageContext value={language}>{children}</LanguageContext>;
}

export function useTranslate() {
  const language = useContext(LanguageContext);
  return useMemo(() => translator(language), [language]);
}

/** Translates plain text among the children. Shared parts such as buttons and labels use it, so their callers need not. */
export function Say({ children }: { children: ReactNode }) {
  const t = useTranslate();
  return Children.map(children, (child) => (typeof child === "string" ? child.replace(/\S.*\S|\S/, (text) => t(text)) : child));
}

function useSwitch() {
  const router = useRouter();
  return (language: Language) => {
    document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=${400 * 24 * 60 * 60}; samesite=lax`;
    router.refresh();
  };
}

/** Shows the other language, in that language, so anyone can find it. */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const { language } = useTranslate();
  const change = useSwitch();
  const other = language === "mr" ? "en" : "mr";
  return (
    <button type="button" lang={other} onClick={() => change(other)} className={`min-h-12 rounded-full px-4 font-semibold ${className}`}>
      {other === "mr" ? "मराठी" : "English"}
    </button>
  );
}

export function LanguageChoice() {
  const { language } = useTranslate();
  const change = useSwitch();
  return (
    <div role="group" aria-label="Language / भाषा" className="grid grid-cols-2 gap-2">
      {(["en", "mr"] as const).map((item) => (
        <button key={item} type="button" lang={item} aria-pressed={language === item} onClick={() => change(item)} className="min-h-13 rounded-xl bg-white text-lg font-medium ring-1 ring-line ring-inset hover:bg-sky-tint aria-pressed:bg-ink aria-pressed:text-white">
          {item === "mr" ? "मराठी" : "English"}
        </button>
      ))}
    </div>
  );
}
