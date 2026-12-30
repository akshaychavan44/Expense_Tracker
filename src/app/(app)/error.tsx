"use client";

import { useEffect } from "react";
import { Button, Empty } from "@/components/ui";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Empty action={<Button onClick={() => retry()}>Try again</Button>}>
      This page could not be loaded. Your saved entries are safe. Check the internet and try again.
    </Empty>
  );
}
