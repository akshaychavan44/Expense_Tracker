// The app is written in English. Each English text is also the key of its Marathi translation,
// so a text without a translation still shows, in English.

import { MARATHI, MESSAGES } from "./marathi-text";

export type Language = "en" | "mr";
export const LANGUAGE_COOKIE = "language";
export const SPEECH_CODES = { en: "en-IN", mr: "mr-IN" } as const;

export type Translate = ((text: string, values?: Record<string, string | number>) => string) & { language: Language };

const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all));

export function translator(language: Language): Translate {
  const translate = (text: string, values: Record<string, string | number> = {}) => fill((language === "mr" && MARATHI[text]) || text, values);
  return Object.assign(translate, { language });
}

export const english = translator("en");
export const readLanguage = (value: string | undefined): Language => (value === "mr" ? "mr" : "en");

const PATTERNS = Object.entries(MESSAGES).map(([text, marathi]) => {
  const names = Array.from(text.matchAll(/\{(\w+)\}/g), (match) => match[1]);
  const pattern = text.replace(/[.?*+^$()[\]\\|]/g, "\\$&").replace(/\{\w+\}/g, "(.+)");
  return { names, pattern: new RegExp(`^${pattern}$`), marathi };
});

/** For messages from the server, which arrive in English with names and amounts already in them. */
export function translateMessage(t: Translate, message: string): string {
  if (t.language === "en" || MARATHI[message]) return t(message);
  for (const { names, pattern, marathi } of PATTERNS) {
    const match = pattern.exec(message);
    if (match) return fill(marathi, Object.fromEntries(names.map((name, i) => [name, match[i + 1]])));
  }
  return message;
}
