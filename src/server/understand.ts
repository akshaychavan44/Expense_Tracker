import "server-only";
import { isDay, today as dayNow } from "@/lib/dates";
import { askGemini } from "@/lib/gemini";
import { helpText } from "@/lib/help";
import { fromReply, type Understood } from "@/lib/understood";
import { english, type Translate } from "@/lib/language";
import { allInEnglish } from "@/lib/marathi";
import type { Purpose } from "@/lib/voice";
import { getCatalog } from "./catalog";
import { AppError } from "./errors";
import { answerQuestion } from "./questions";

/** Enough for any shop this size; keeps one request small. Best sellers come first. */
const MOST_NAMES = 500;

export async function understand(heard: string[], mic?: Purpose, t: Translate = english): Promise<Understood> {
  const key = process.env.GEMINI_API_KEY;
  // The phone then falls back to its own reading of the sentence.
  if (!key) throw new AppError(503, "no_ai", "Smart voice is not set up.");
  const catalog = await getCatalog();
  const today = dayNow();
  // Marathi also goes along in English words, which hold the spoken numbers and names to check against.
  const names = [...catalog.products, ...catalog.suppliers];
  const english = allInEnglish(heard, names);
  const { reply } = await askGemini(key, {
    heard: heard.flatMap((text, i) => (text === english[i] ? [text] : [text, english[i]])),
    today,
    mic,
    products: catalog.products.slice(0, MOST_NAMES).map((item) => item.name),
    suppliers: catalog.suppliers.slice(0, MOST_NAMES).map((item) => item.name),
  }).catch((error: Error) => {
    console.error("Smart voice failed:", error.message);
    throw new AppError(503, "no_ai", "Smart voice did not answer.");
  });
  if (reply.intent !== "question" || (mic && mic !== "ask")) return fromReply(reply, [...heard, ...english], catalog, today, mic);
  if (reply.question === "day_summary" || reply.question === "day_book") {
    const day = reply.from ?? reply.date ?? today;
    return { type: reply.question === "day_book" ? "book" : "summary", day: isDay(day) && day <= today ? day : today };
  }
  if (reply.question === "help") return { type: "answer", sentences: helpText(reply.help_topic ?? "features", t.language) };
  return { type: "answer", sentences: await answerQuestion(reply, today, t) };
}
