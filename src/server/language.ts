import "server-only";
import { cookies } from "next/headers";
import { LANGUAGE_COOKIE, readLanguage, translator } from "@/lib/language";

/** The language chosen on this phone. */
export async function getTranslate() {
  return translator(readLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value));
}
