import Link from "next/link";
import { Say } from "./language";
import { buttonClass } from "./button-class";

const STEP = 50;
const MOST = 1000;

export function limitFrom(show: string | string[] | undefined): number {
  const asked = Number(show);
  return Number.isInteger(asked) && asked > 0 ? Math.min(asked, MOST) : STEP;
}

export function ShowMore({ path, limit, more }: { path: string; limit: number; more: boolean }) {
  if (!more || limit >= MOST) return null;
  return (
    <Link href={`${path}?show=${limit + STEP}`} scroll={false} className={`${buttonClass("quiet")} mt-4 w-full`}>
      <Say>Show older</Say>
    </Link>
  );
}
