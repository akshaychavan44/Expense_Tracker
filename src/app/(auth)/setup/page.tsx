import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { ownerExists, setupNeedsCode } from "@/server/auth";

export const metadata: Metadata = { title: "Create your login" };

export default async function SetupPage() {
  await connection(); // Reads no cookie, so without this it would be frozen at build time.
  if (await ownerExists()) redirect("/login");
  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">Create your login</h1>
      <p className="mt-1 mb-5 text-muted">You do this once. Only this login can open the shop&apos;s accounts.</p>
      <LoginForm mode="setup" needsCode={setupNeedsCode()} />
    </section>
  );
}
