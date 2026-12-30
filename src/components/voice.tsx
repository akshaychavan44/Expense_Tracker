"use client";

import { Mic, Square, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { addDays, today } from "@/lib/dates";
import { askedSummary } from "@/lib/summary";
import { bestVoiceDraft, type VoiceDraft } from "@/lib/voice";
import { useCatalog } from "./catalog";
import { PaymentForm } from "./payment-form";
import { PurchaseForm } from "./purchase-form";
import { SaleForm } from "./sale-form";
import { useSpeech } from "./speech";
import { Button, Sheet } from "./ui";

const VoiceContext = createContext<() => void>(() => {});
export const useVoice = () => useContext(VoiceContext);

type Heard = { text: string; draft: VoiceDraft };

const TITLES = { sale: "Check the sale", purchase: "Check the bill", payment: "Check the payment" };

export function VoiceProvider({ children }: { children: ReactNode }) {
  const catalog = useCatalog();
  const [open, setOpen] = useState(false);
  const [heard, setHeard] = useState<Heard | null>(null);
  /** Words already understood, kept while the missing price is being spoken. */
  const [before, setBefore] = useState("");

  const speech = useSpeech();
  const router = useRouter();

  function listen(prefix = "") {
    setBefore(prefix);
    setHeard(null);
    speech.start((alternatives) => {
      const asked = prefix ? null : askedSummary(alternatives);
      if (asked) {
        close();
        const day = asked === "today" ? today() : addDays(today(), -1);
        // A new number each time, so asking again reads it out again.
        router.push(`/summary?day=${day}&read=${Date.now()}`);
        return;
      }
      const texts = prefix ? alternatives.map((text) => `${prefix} ${text} rupees`) : alternatives;
      const best = bestVoiceDraft(texts, catalog);
      if (best) setHeard(prefix ? { ...best, text: `${prefix}, ${alternatives[0]}` } : best);
    });
  }
  function close() {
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
            <h2 className="text-2xl font-semibold tracking-tight">
              {heard ? TITLES[heard.draft.type] : speech.listening ? (before ? "Say the price" : "Listening") : "Speak an entry"}
            </h2>
            <button type="button" aria-label="Close" onClick={close} className="-mr-2 grid size-12 place-items-center rounded-full hover:bg-denim-tint">
              <X aria-hidden size={24} strokeWidth={1.75} />
            </button>
          </div>
          {heard ? (
            <Review key={heard.text} heard={heard} onClose={close} onAgain={() => listen()} onPrice={() => listen(heard.text)} />
          ) : (
            <Listening words={speech.words} listening={speech.listening} problem={speech.problem} forPrice={before !== ""} onStart={() => listen(before)} onFinish={speech.finish} />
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
  forPrice,
  onStart,
  onFinish,
}: {
  words: string;
  listening: boolean;
  problem: string;
  forPrice: boolean;
  onStart: () => void;
  onFinish: () => void;
}) {
  return (
    <div className="flex flex-col items-center pt-6 pb-4 text-center">
      <button
        type="button"
        aria-label={listening ? "Finish speaking" : "Start speaking"}
        onClick={listening ? onFinish : onStart}
        className={`grid size-28 place-items-center rounded-full bg-denim text-white hover:bg-denim-deep ${listening ? "listening" : ""}`}
      >
        {listening ? <Square aria-hidden size={34} fill="currentColor" /> : <Mic aria-hidden size={46} strokeWidth={1.75} />}
      </button>
      <div aria-live="polite" className="mt-10 flex min-h-28 flex-col justify-start">
        {words ? (
          <p className="text-2xl font-medium text-balance">{words}</p>
        ) : problem ? (
          <p role="alert" className="max-w-[32ch] font-medium text-danger">{problem}</p>
        ) : forPrice ? (
          <p className="text-xl">Four hundred rupees</p>
        ) : (
          <div className="space-y-1 text-lg text-muted">
            <p>Sell jeans size 30, 400 rupees</p>
            <p>Bought 20 jeans from Sharma, 6,000</p>
            <p>Paid Sharma 5,000 cash</p>
            <p>Today summary</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Review({ heard, onClose, onAgain, onPrice }: { heard: Heard; onClose: () => void; onAgain: () => void; onPrice: () => void }) {
  const router = useRouter();
  const { draft } = heard;
  const date = today();
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-muted">You said: {heard.text}</p>
        <button type="button" onClick={onAgain} className="-my-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 font-semibold text-denim hover:bg-denim-tint">
          <Mic aria-hidden size={18} /> Again
        </button>
      </div>
      {!draft.amount && (
        <Button look="quiet" onClick={onPrice} className="w-full">
          <Mic aria-hidden size={20} /> Say the price
        </Button>
      )}
      {draft.type === "sale" && (
        <SaleForm initial={{ ...draft, date }} checkProduct={draft.productMatch === "guess"} summary={draft.productMatch !== "none"} onSaved={onClose} />
      )}
      {draft.type === "purchase" && (
        <PurchaseForm
          initial={{
            supplier: draft.supplierName,
            billNumber: draft.billNumber,
            date,
            items: [draft],
            total: draft.amount,
            paidNow: draft.paidNow,
            method: draft.method,
          }}
          checkSupplier={draft.supplierMatch === "guess"}
          checkProduct={draft.productMatch === "guess"}
          onSaved={({ supplierId }) => {
            onClose();
            router.push(`/suppliers/${supplierId}`);
          }}
        />
      )}
      {draft.type === "payment" && (
        <PaymentForm
          initial={{ supplier: draft.supplierName, amount: draft.amount, method: draft.method, date }}
          checkSupplier={draft.supplierMatch === "guess"}
          onSaved={(supplierId) => {
            onClose();
            router.push(`/suppliers/${supplierId}`);
          }}
        />
      )}
    </div>
  );
}
