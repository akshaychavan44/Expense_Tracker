import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { getUser, ownerExists } from "@/server/auth";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  if (!(await ownerExists())) redirect("/setup");
  return (
    <section>
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">Log in</h1>
      <LoginForm mode="login" />
    </section>
  );
}
