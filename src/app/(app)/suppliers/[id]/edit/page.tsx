import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SupplierForm } from "@/components/supplier-form";
import { PageHeader } from "@/components/ui";
import { isId } from "@/lib/ids";
import { requireUser } from "@/server/auth";
import { getSupplier } from "@/server/catalog";

export const metadata: Metadata = { title: "Edit supplier" };

export default async function EditSupplierPage({ params }: PageProps<"/suppliers/[id]/edit">) {
  await requireUser();
  const { id } = await params;
  const supplier = isId(id) ? await getSupplier(id) : null;
  if (!supplier) notFound();
  const { name, phone, openingBalance } = supplier;
  return (
    <>
      <PageHeader title="Edit supplier" back={`/suppliers/${id}`} />
      <SupplierForm supplier={{ id, name, phone, openingBalance }} />
    </>
  );
}
