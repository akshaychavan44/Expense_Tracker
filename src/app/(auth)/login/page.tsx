import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { getUser, ownerExists } from "@/server/auth";
import { getTranslate } from "@/server/language";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  const t = await getTranslate();
  if (await getUser()) redirect("/");
  if (!(await ownerExists())) redirect("/setup");
  return (
    <section>
      <h1 className="mb-5 text-2xl display">{t("Log in")}</h1>
      <LoginForm mode="login" />
    </section>
  );
}
