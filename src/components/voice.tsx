"use client";

import { MessageCircleQuestionMark, Mic, Package, ShoppingBag, Square, Truck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { addDays, today } from "@/lib/dates";
import { readBack, saleStep, stockStep, type Step } from "@/lib/follow-up";
import { askedHelp, helpText } from "@/lib/help";
import { allInEnglish } from "@/lib/marathi";
import { stockTotal } from "@/lib/stock-price";
import { askedBook, askedSummary } from "@/lib/summary";
import { fromDraft, isCertain, type Understood } from "@/lib/understood";
import { bestVoiceDraft, type Purpose } from "@/lib/voice";
import { useCatalog } from "./catalog";
import { send } from "./client";
import { LanguageSwitch, useTranslate } from "./language";
import { PaymentForm } from "./payment-form";
import { PurchaseForm } from "./purchase-form";
import { ReadAloud } from "./read-aloud";
import { SaleForm } from "./sale-form";
import { canSay, say, stopSaying } from "./say";
import { SalesListForm } from "./sales-list-form";
import { useSpeech } from "./speech";
import { StockAddForm } from "./stock-add-form";
import { Button, Sheet } from "./ui";
import { Wave } from "./wave";

/** Opens the mic for one kind of entry. Without a purpose it first asks which one. */
const VoiceContext = createContext<(purpose?: Purpose) => void>(() => {});
export const useVoice = () => useContext(VoiceContext);

/** Everything except the summary and the sales book, which have their own pages. */
type Shown = Exclude<Understood, { type: "summary" | "book" }>;
type Heard = { text: string; result: Shown };

/** A sale or new stock that still lacks a detail, while the app asks for it. */
type Asking = { question: string; example: string; speaking: boolean; listen: () => void; fill: () => void };

/** After this many questions about one entry the form is shown instead. */
const MOST_QUESTIONS = 4;

/** One mic for each kind of entry, so that a sale is never taken for new stock. */
export const MICS = {
  sale: { label: "Sell", hint: "Record a sale", icon: ShoppingBag, look: "bg-sale-tint", examples: ["2 jeans", "Jeans size 30, 400 rupees", "2 jeans 800 and 1 shirt 350"] },
  stock: { label: "Add to stock", hint: "New pieces on the shelf", icon: Package, look: "bg-sky", examples: ["10 jeans", "10 jeans size 30, 400 rupees each"] },
  supplier: { label: "Bill or payment", hint: "For a supplier", icon: Truck, look: "bg-purchase-tint", examples: ["Bought 20 jeans from Sharma, 6,000", "Paid Sharma 5,000 cash"] },
  ask: { label: "Ask a question", hint: "Sales, stock, summary or help", icon: MessageCircleQuestionMark, look: "bg-paper", examples: ["Show today's sale", "Today summary", "Which size sells most?", "How many jeans are left?", "What features do you have?"] },
} as const;

const TITLES = { sales: "Check the sale", stock: "Add to stock", purchase: "Check the bill", payment: "Check the payment", answer: "Answer", unclear: "Not understood" };

export function VoiceProvider({ children }: { children: ReactNode }) {
  const catalog = useCatalog();
  const t = useTranslate();
  const [open, setOpen] = useState(false);
  const [purpose, setPurpose] = useState<Purpose | null>(null);
  const [heard, setHeard] = useState<Heard | null>(null);
  /** Words already understood, kept while the missing price is being spoken. */
  const [before, setBefore] = useState("");

  const speech = useSpeech();
  const router = useRouter();

  const [asking, setAsking] = useState<Asking | null>(null);
  const [thinking, setThinking] = useState("");
  /** Changes with every new sentence, so a late answer to an old one is ignored. */
  const turn = useRef(0);

  function openSummary(day: string) {
    close();
    // A new number each time, so asking again reads it out again.
    router.push(`/summary?day=${day}&read=${Date.now()}`);
  }

  /** The phone reads clear sentences itself. Gemini gets the rest, with the phone as backup. */
  async function read(spoken: string[], mic: Purpose): Promise<Understood> {
    const alternatives = allInEnglish(spoken, [...catalog.products, ...catalog.suppliers]);
    const heard = spoken.map((text) => text.trim().slice(0, 500)).filter(Boolean).slice(0, 5);
    const smart = async () => (await send<Understood>("POST", "/api/voice", { heard, mic }, 10_000)).data;
    if (mic !== "ask") {
      const own = bestVoiceDraft(alternatives, catalog, mic);
      if (own && isCertain(own.draft)) return fromDraft(own.draft, today());
      const data = await smart();
      if (data && data.type !== "unclear") return data;
      return own ? fromDraft(own.draft, today()) : { type: "unclear" };
    }
    const book = askedBook(alternatives);
    if (book) return { type: "book", day: book === "today" ? today() : addDays(today(), -1) };
    const topic = askedHelp(alternatives);
    const help = topic && { type: "answer" as const, sentences: helpText(topic, t.language) };
    if (help && topic === "features") return help;
    const asked = askedSummary(alternatives);
    const summary = asked && { type: "summary" as const, day: asked === "today" ? today() : addDays(today(), -1) };
    if (summary && alternatives.some((text) => /^\W*(today|yesterday)?\W*s?\W*summar\w*\W*$/i.test(text))) return summary;
    const data = await smart();
    if (data && data.type !== "unclear") return data;
    return help || summary || { type: "unclear" };
  }

  /** Shows what was understood, and says it, so it can be checked without reading. */
  function show(text: string, result: Shown) {
    setThinking("");
    setAsking(null);
    setHeard({ text, result });
    if (canSay()) say(readBack(result, catalog.products, t), t.language, () => {});
  }

  /** Asks aloud for what is missing, then listens, so nothing has to be tapped. */
  function ask(step: Step, text: string, asked = 1) {
    const mine = ++turn.current;
    speech.cancel();
    setHeard(null);
    setThinking("");
    setBefore("");
    const question = step.question.join(" ");
    const finish = (result: Shown, words: string) => {
      turn.current++;
      stopSaying();
      speech.cancel();
      show(words, result);
    };
    const { example } = step;
    const fill = () => finish(step.result, text);
    let started = false;
    const start = () => {
      if (started || turn.current !== mine) return;
      started = true;
      stopSaying(); // The mic must not hear the app's own voice.
      setAsking({ question, example, speaking: false, listen: again, fill });
      again();
    };
    const again = () =>
      speech.start((alternatives) => {
        if (turn.current !== mine) return;
        const words = `${text}, ${alternatives[0]}`;
        const next = step.answer(allInEnglish(alternatives));
        if (!("question" in next)) finish(next, words);
        else if (asked < MOST_QUESTIONS) ask(next, words, asked + 1);
        else finish(next.result, words);
      });
    if (!canSay()) return start();
    setAsking({ question, example, speaking: true, listen: start, fill });
    say(step.question, t.language, start);
    // Some phones never report that they finished speaking.
    setTimeout(start, 4_000 + question.length * 130);
  }

  function listen(mic: Purpose, prefix = "") {
    const mine = ++turn.current;
    stopSaying();
    setAsking(null);
    setBefore(prefix);
    setHeard(null);
    setThinking("");
    speech.start(async (alternatives) => {
      const texts = prefix ? alternatives.map((text) => `${prefix} ${text} rupees`) : alternatives;
      const text = prefix ? `${prefix}, ${alternatives[0]}` : alternatives[0];
      setThinking(text);
      const result = await read(texts, mic);
      if (turn.current !== mine) return;
      if (result.type === "summary") return openSummary(result.day);
      if (result.type === "book") {
        close();
        return router.push(`/sales?day=${result.day}`);
      }
      const known = (result.type === "sales" || result.type === "stock") && result.items.length === 1 && result.items[0].productMatch !== "none";
      const step = !known ? result
        : result.type === "sales" ? saleStep(result.items[0], result.date, catalog.products, t)
        : stockStep(result.items[0], catalog.products, t);
      if ("question" in step) ask(step, text);
      else show(text, step);
    });
  }

  function close() {
    turn.current++;
    setThinking("");
    setAsking(null);
    stopSaying();
    speech.cancel();
    setOpen(false);
    setHeard(null);
  }

  return (
    <VoiceContext
      value={(mic) => {
        setPurpose(mic ?? null);
        setOpen(true);
        if (mic) listen(mic);
      }}
    >
      {children}
      {open && (
        <Sheet label={t(purpose ? MICS[purpose].label : "What do you want to say?")} onClose={close}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl display">
              {t(heard ? TITLES[heard.result.type] : thinking ? "One moment" : asking ? "One more thing" : before ? "Say the price" : purpose ? MICS[purpose].label : "What do you want to say?")}
            </h2>
            {!heard && !thinking && !asking && !speech.listening && <LanguageSwitch className="mr-2 ml-auto bg-white ring-1 ring-line ring-inset hover:bg-sky-tint" />}
            <button type="button" aria-label={t("Close")} onClick={close} className="-mr-2 grid size-12 place-items-center rounded-full hover:bg-sky-tint">
              <X aria-hidden size={24} strokeWidth={1.75} />
            </button>
          </div>
          {heard ? (
            <Review key={heard.text} heard={heard} onClose={close} examples={purpose ? MICS[purpose].examples : []} onAgain={() => purpose && listen(purpose)} onPrice={() => purpose && listen(purpose, heard.text)} />
          ) : asking ? (
            <div>
              <p className="display text-center text-[1.75rem] leading-[1.12] text-balance">{asking.question}</p>
              <Listening
                words={asking.speaking ? "" : speech.words}
                listening={speech.listening}
                problem={asking.speaking ? "" : speech.problem}
                examples={[asking.speaking ? "Tap the mic to answer now" : asking.example]}
                onStart={asking.listen}
                onFinish={speech.finish}
              />
              <Button look="quiet" className="w-full" onClick={asking.fill}>Type it instead</Button>
            </div>
          ) : thinking ? (
            <div role="status" className="flex flex-col items-center gap-8 py-14 text-center">
              <Wave on className="text-ink" />
              <p className="display text-3xl leading-[1.1] text-balance">{thinking}</p>
            </div>
          ) : !purpose ? (
            <div className="space-y-3">
              {(Object.keys(MICS) as Purpose[]).map((mic) => {
                const { label, hint, icon: Icon, look } = MICS[mic];
                return (
                  <button key={mic} type="button" onClick={() => { setPurpose(mic); listen(mic); }} className="flex min-h-20 w-full items-center gap-4 rounded-2xl bg-white px-4 text-left hover:bg-sky-tint active:bg-sky-tint">
                    <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${look}`}><Icon aria-hidden size={24} strokeWidth={1.75} /></span>
                    <span className="grow">
                      <span className="block text-lg font-semibold">{t(label)}</span>
                      <span className="block text-muted">{t(hint)}</span>
                    </span>
                    <Mic aria-hidden size={22} strokeWidth={1.75} />
                  </button>
                );
              })}
            </div>
          ) : (
            <Listening words={speech.words} listening={speech.listening} problem={speech.problem} examples={before ? ["Four hundred rupees"] : MICS[purpose].examples} onStart={() => listen(purpose, before)} onFinish={speech.finish} />
          )}
        </Sheet>
      )}
    </VoiceContext>
  );
}

function Listening({
  words,
  listening,
  problem,
  examples,
  onStart,
  onFinish,
}: {
  words: string;
  listening: boolean;
  problem: string;
  /** What could be said next. */
  examples: readonly string[];
  onStart: () => void;
  onFinish: () => void;
}) {
  const t = useTranslate();
  return (
    <div className="flex flex-col items-center pt-6 pb-4 text-center">
      <button
        type="button"
        aria-label={t(listening ? "Finish speaking" : "Start speaking")}
        onClick={listening ? onFinish : onStart}
        className="grid size-28 place-items-center rounded-full bg-lime text-ink hover:bg-lime-deep active:bg-lime-deep"
      >
        {listening ? <Square aria-hidden size={34} fill="currentColor" /> : <Mic aria-hidden size={46} strokeWidth={1.75} />}
      </button>
      <Wave on={listening} className={`mt-6 ${listening ? "text-ink" : "text-line"}`} />
      <div aria-live="polite" className="mt-6 flex min-h-28 flex-col justify-start">
        {words ? (
          <p className="display text-3xl leading-[1.1] text-balance">{words}</p>
        ) : problem ? (
          <p role="alert" className="max-w-[32ch] font-medium text-danger">{t(problem)}</p>
        ) : (
          <div className="space-y-1 text-lg text-muted">
            {examples.map((text) => <p key={text}>{t(text)}</p>)}
          </div>
        )}
      </div>
    </div>
  );
}

function Review({ heard, examples, onClose, onAgain, onPrice }: { heard: Heard; examples: readonly string[]; onClose: () => void; onAgain: () => void; onPrice: () => void }) {
  const router = useRouter();
  const t = useTranslate();
  const { products } = useCatalog();
  const { result } = heard;
  const single = result.type === "sales" && result.items.length === 1 ? result.items[0] : null;
  const noPrice = single ? !single.amount && !stockTotal(products, single.product, single.size, single.quantity) : result.type === "payment" ? !result.amount : false;
  const openPage = (path: string) => {
    onClose();
    router.push(path);
  };
  const openSupplier = (supplierId: string) => openPage(`/suppliers/${supplierId}`);
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="leading-relaxed">
          <span className="mr-2 inline-block rounded-md rounded-tl-none bg-blue px-2 font-semibold text-white">{t("You said")}</span>
          {heard.text}
        </p>
        <button type="button" onClick={onAgain} className="-my-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 font-semibold text-ink hover:bg-sky-tint">
          <Mic aria-hidden size={18} /> {t("Again")}
        </button>
      </div>
      {noPrice && (
        <Button look="soft" onClick={onPrice} className="w-full">
          <Mic aria-hidden size={20} /> Say the price
        </Button>
      )}
      {single && result.type === "sales" && (
        <SaleForm initial={{ ...single, date: result.date }} checkProduct={single.productMatch === "guess"} summary={single.productMatch !== "none"} onSaved={() => openPage(`/sales?day=${result.date}`)} />
      )}
      {!single && result.type === "sales" && <SalesListForm items={result.items} date={result.date} onSaved={() => openPage(`/sales?day=${result.date}`)} />}
      {result.type === "stock" && <StockAddForm items={result.items} onSaved={() => openPage("/stock")} />}
      {result.type === "purchase" && (
        <PurchaseForm
          initial={{ ...result, supplier: result.supplierName }}
          checkSupplier={result.supplierMatch === "guess"}
          checkProduct={result.items.some((item) => item.productMatch === "guess")}
          onSaved={({ supplierId }) => openSupplier(supplierId)}
        />
      )}
      {result.type === "payment" && (
        <PaymentForm initial={{ ...result, supplier: result.supplierName }} checkSupplier={result.supplierMatch === "guess"} onSaved={openSupplier} />
      )}
      {result.type === "answer" && (
        <>
          <div className="space-y-2 rounded-2xl bg-white p-5">
            {result.sentences.map((sentence, index) => (
              <p key={index} className={index === 0 ? "display text-2xl leading-[1.15]" : "text-lg"}>{sentence}</p>
            ))}
          </div>
          <ReadAloud sentences={result.sentences.map((sentence) => sentence.replace(/₹([\d,.]*\d)/g, (_, amount) => t("{n} rupees", { n: amount.replace(/,/g, "") })))} startNow />
        </>
      )}
      {result.type === "unclear" && <p className="rounded-2xl bg-white p-5 text-lg">{t("I did not understand. Please say it again.")} {t("For example: {example}.", { example: t(examples[0]) })}</p>}
    </div>
  );
}
