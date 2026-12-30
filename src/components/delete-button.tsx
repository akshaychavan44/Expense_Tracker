"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSave } from "./client";
import { useTranslate } from "./language";
import { AdvanceQuestion, Button, Confirm, ErrorNote } from "./ui";

export function DeleteButton({ url, what, effect, then }: { url: string; what: string; effect: string; then: string }) {
  const t = useTranslate();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const { save, saving, error, setError, advance } = useSave(() => router.replace(then));
  return (
    <div className="mt-4 space-y-3">
      <Button look="dangerQuiet" className="w-full" onClick={() => { setError(null); setAsking(true); }}>{t(`Delete this ${what}`)}</Button>
      {error && <ErrorNote>{error.message}</ErrorNote>}
      {asking && !advance && !error && (
        <Confirm
          title={`Delete this ${what}?`}
          action="Delete"
          busy={saving}
          onConfirm={() => save({ method: "DELETE", url, saved: t(`Deleted the ${what}`) })}
          onClose={() => setAsking(false)}
        >
          <p>{effect}</p>
        </Confirm>
      )}
      <AdvanceQuestion advance={advance && { ...advance, cancel: () => { advance.cancel(); setAsking(false); } }} busy={saving} action="Delete anyway" />
    </div>
  );
}
