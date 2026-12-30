import type { Metadata } from "next";
import { SaleForm } from "@/components/sale-form";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: "Add sale" };

export default async function NewSalePage() {
  await requireUser();
  return (
    <>
      <PageHeader title="Add sale" back="/" />
      <SaleForm />
    </>
  );
}
