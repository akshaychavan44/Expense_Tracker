import type { Metadata } from "next";
import { SupplierForm } from "@/components/supplier-form";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: "Add supplier" };

export default async function NewSupplierPage() {
  await requireUser();
  return (
    <>
      <PageHeader title="Add supplier" back="/suppliers" />
      <SupplierForm />
    </>
  );
}
