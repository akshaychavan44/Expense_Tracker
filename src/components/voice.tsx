"use client";

import { Mic, Square, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { addDays, today } from "@/lib/dates";
import { addAnswer, missingFrom, questionFor, type Missing } from "@/lib/follow-up";
import { askedHelp, HELP } from "@/lib/help";
import { stockTotal } from "@/lib/stock-price";
import { askedBook, askedSummary } from "@/lib/summary";
import { fromDraft, isCertain, type Understood } from "@/lib/understood";
import { bestVoiceDraft, type ItemDraft } from "@/lib/voice";
import { useCatalog } from "./catalog";
import { send } from "./client";
import { PaymentForm } from "./payment-form";
import { PurchaseForm } from "./purchase-form";
import { ReadAloud } from "./read-aloud";
import { SaleForm } from "./sale-form";
import { canSay, say } from "./say";
import { SalesListForm } from "./sales-list-form";
import { useSpeech } from "./speech";
import { Button, Sheet } from "./ui";
import { Wave } from "./wave";

const VoiceContext = createContext<() => void>(() => {});
export const useVoice = () => useContext(VoiceContext);

/** Everything except the summary and the sales book, which have their own pages. */
type Shown = Exclude<Understood, { type: "summary" | "book" }>;
type Heard = { text: string; result: Shown };

/** A sale that still lacks its size or price, while the app asks for them. */
type Asking = { question: string; speaking: boolean; listen: () => void; fill: () => void };

/** After this many questions about one sale the form is shown instead. */
const MOST_QUESTIONS = 2;
/** Some phones never report that they finished speaking. */
const LONGEST_QUESTION = 9_000;

const TITLES = { sales: "Check the sale", purchase: "Check the bill", payment: "Check the payment", answer: "Answer", unclear: "Not understood" };

export function VoiceProvider({ children }: { children: ReactNode }) {
  const catalog = useCatalog();
  const [open, setOpen] = useState(false);
  const [heard, setHeard] = useState<Heard | null>(null);
  /** Words already understood, kept while the missing price is being spoken. */
  const [before, setBefore] = useState("");

  const speech = useSpeech();
  const router = useRouter();

  const [thinking, setThinking] = useState("");
  /** Changes with every new sentence, so a late answer to an old one is ignored. */
  const turn = useRef(0);

  function openSummary(day: string) {
    close();
    // A new number each time, so asking again reads it out again.
    router.push(`/summary?day=${day}&read=${Date.now()}`);
  }

  /** The phone reads clear sentences itself. Gemini gets the rest, with the phone as backup. */
  async function read(alternatives: string[]): Promise<Understood> {
    const book = askedBook(alternatives);
    if (book) return { type: "book", day: book === "today" ? today() : addDays(today(), -1) };
    const topic = askedHelp(alternatives);
    const help = topic && { type: "answer" as const, sentences: HELP[topic] };
    if (help && topic === "features") return help;
    const own = bestVoiceDraft(alternatives, catalog);
    const asked = askedSummary(alternatives);
    const summary = asked && { type: "summary" as const, day: asked === "today" ? today() : addDays(today(), -1) };
    if (summary && alternatives.some((text) => /^\W*(today|yesterday)?\W*s?\W*summar\w*\W*$/i.test(text))) return summary;
    if (!asked && !help && own && isCertain(own.draft)) return fromDraft(own.draft, today());
    const heard = alternatives.map((text) => text.trim().slice(0, 500)).filter(Boolean).slice(0, 5);
    const { data } = await send<Understood>("POST", "/api/voice", { heard }, 10_000);
    if (data && data.type !== "unclear") return data;
    if (help) return help;
    if (summary) return summary;
    return own ? fromDraft(own.draft, today()) : { type: "unclear" };
  }

  const [asking, setAsking] = useState<Asking | null>(null);

  function quiet() {
    if (canSay()) speechSynthesis.cancel();
  }

  /** Asks aloud for what is missing, then listens, so nothing has to be tapped. */
  function ask(item: ItemDraft, missing: Missing, date: string, text: string, asked = 1) {
    const mine = ++turn.current;
    speech.cancel();
    setHeard(null);
    setThinking("");
    setBefore("");
    const question = questionFor(item, missing);
    const finish = (done: ItemDraft, words: string) => {
      turn.current++;
      quiet();
      speech.cancel();
      setAsking(null);
      setHeard({ text: words, result: { type: "sales", items: [done], date } });
    };
    const fill = () => finish(item, text);
    let started = false;
    const start = () => {
      if (started || turn.current !== mine) return;
      started = true;
      quiet(); // The mic must not hear the app's own voice.
      setAsking({ question, speaking: false, listen: again, fill });
      again();
    };
    const again = () =>
      speech.start((alternatives) => {
        if (turn.current !== mine) return;
        const words = `${text}, ${alternatives[0]}`;
        const { item: next, missing: left } = addAnswer(item, missing, alternatives, catalog.products);
        if ((left.size || left.price) && asked < MOST_QUESTIONS) ask(next, left, date, words, asked + 1);
        else finish(next, words);
      });
    if (!canSay()) return start();
    setAsking({ question, speaking: true, listen: start, fill });
    say([question], start);
    setTimeout(start, LONGEST_QUESTION);
  }

  function listen(prefix = "") {
    const mine = ++turn.current;
    quiet();
    setAsking(null);
    setBefore(prefix);
    setHeard(null);
    setThinking("");
    speech.start(async (alternatives) => {
      const texts = prefix ? alternatives.map((text) => `${prefix} ${text} rupees`) : alternatives;
      const text = prefix ? `${prefix}, ${alternatives[0]}` : alternatives[0];
      setThinking(text);
      const result = await read(texts);
      if (turn.current !== mine) return;
      setThinking("");
      if (result.type === "summary") openSummary(result.day);
      else if (result.type === "book") {
        close();
        router.push(`/sales?day=${result.day}`);
      } else {
        const only = result.type === "sales" && result.items.length === 1 ? result.items[0] : null;
        const missing = only && only.productMatch !== "none" ? missingFrom(only, catalog.products) : null;
        if (only && missing && (missing.size || missing.price)) ask(only, missing, result.type === "sales" ? result.date : today(), text);
        else setHeard({ text, result });
      }
    });
  }
  function close() {
    turn.current++;
    setThinking("");
    setAsking(null);
    quiet();
    speech.cancel();
    setOpen(false);
    setHeard(null);
  }

  return (
    <VoiceContext
      value={() => {
        setOpen(true);
        listen();
      }}
    >
      {children}
      {open && (
        <Sheet label="Speak an entry" onClose={close}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl display">
              {heard ? TITLES[heard.result.type] : thinking ? "One moment" : asking ? "One more thing" : speech.listening ? (before ? "Say the price" : "Listening") : "Speak an entry"}
            </h2>
            <button type="button" aria-label="Close" onClick={close} className="-mr-2 grid size-12 place-items-center rounded-full hover:bg-sky-tint">
              <X aria-hidden size={24} strokeWidth={1.75} />
            </button>
          </div>
          {heard ? (
            <Review key={heard.text} heard={heard} onClose={close} onAgain={() => listen()} onPrice={() => listen(heard.text)} />
          ) : asking ? (
            <div>
              <p className="display text-center text-[1.75rem] leading-[1.12] text-balance">{asking.question}</p>
              <Listening
                words={asking.speaking ? "" : speech.words}
                listening={speech.listening}
                problem={asking.speaking ? "" : speech.problem}
                example={asking.speaking ? "Tap the mic to answer now" : "Size 30, 400 rupees"}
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
          ) : (
            <Listening words={speech.words} listening={speech.listening} problem={speech.problem} example={before ? "Four hundred rupees" : undefined} onStart={() => listen(before)} onFinish={speech.finish} />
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
  example,
  onStart,
  onFinish,
}: {
  words: string;
  listening: boolean;
  problem: string;
  /** What could be said next. Without it, the general examples are shown. */
  example?: string;
  onStart: () => void;
  onFinish: () => void;
}) {
  return (
    <div className="flex flex-col items-center pt-6 pb-4 text-center">
      <button
        type="button"
        aria-label={listening ? "Finish speaking" : "Start speaking"}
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
          <p role="alert" className="max-w-[32ch] font-medium text-danger">{problem}</p>
        ) : example ? (
          <p className="text-lg text-muted">{example}</p>
        ) : (
          <div className="space-y-1 text-lg text-muted">
            <p>Sell jeans size 30, 400 rupees</p>
            <p>Bought 20 jeans from Sharma, 6,000</p>
            <p>Paid Sharma 5,000 cash</p>
            <p>Show today&apos;s sale</p>
            <p>Today summary</p>
            <p>Which size sells most?</p>
            <p>What features do you have?</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Review({ heard, onClose, onAgain, onPrice }: { heard: Heard; onClose: () => void; onAgain: () => void; onPrice: () => void }) {
  const router = useRouter();
  const { products } = useCatalog();
  const { result } = heard;
  const single = result.type === "sales" && result.items.length === 1 ? result.items[0] : null;
  const noPrice = single ? !single.amount && !stockTotal(products, single.product, single.size, single.quantity) : result.type === "payment" ? !result.amount : false;
  const openSupplier = (supplierId: string) => {
    onClose();
    router.push(`/suppliers/${supplierId}`);
  };
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="leading-relaxed">
          <span className="mr-2 inline-block rounded-md rounded-tl-none bg-blue px-2 font-semibold text-white">You said</span>
          {heard.text}
        </p>
        <button type="button" onClick={onAgain} className="-my-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 font-semibold text-ink hover:bg-sky-tint">
          <Mic aria-hidden size={18} /> Again
        </button>
      </div>
      {noPrice && (
        <Button look="soft" onClick={onPrice} className="w-full">
          <Mic aria-hidden size={20} /> Say the price
        </Button>
      )}
      {single && result.type === "sales" && (
        <SaleForm initial={{ ...single, date: result.date }} checkProduct={single.productMatch === "guess"} summary={single.productMatch !== "none"} onSaved={onClose} />
      )}
      {!single && result.type === "sales" && <SalesListForm items={result.items} date={result.date} onSaved={onClose} />}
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
          <ReadAloud sentences={result.sentences.map((sentence) => sentence.replace(/₹([\d,.]*\d)/g, (_, amount) => `${amount.replace(/,/g, "")} rupees`))} startNow />
        </>
      )}
      {result.type === "unclear" && <p className="rounded-2xl bg-white p-5 text-lg">Say what you sold, bought or paid, or ask about sales, stock or suppliers. Say “help” to hear everything I can do.</p>}
    </div>
  );
}
