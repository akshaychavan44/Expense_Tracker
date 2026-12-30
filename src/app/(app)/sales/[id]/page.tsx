import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { EditSale } from "@/components/edit-forms";
import { PageHeader } from "@/components/ui";
import { isId } from "@/lib/ids";
import { requireUser } from "@/server/auth";
import { getTranslate } from "@/server/language";
import { getSale } from "@/server/sales";

export const metadata: Metadata = { title: "Edit sale" };

export default async function EditSalePage({ params }: PageProps<"/sales/[id]">) {
  await requireUser();
  const t = await getTranslate();
  const { id } = await params;
  const sale = isId(id) ? await getSale(id) : null;
  if (!sale) notFound();
  const back = `/sales?day=${sale.date}`;
  return (
    <>
      <PageHeader title="Edit sale" back={back} />
      <EditSale id={id} values={sale} />
      <DeleteButton url={`/api/sales/${id}`} what="sale" effect={t("It is taken out of the day's total, and the pieces go back into stock.")} then={back} />
    </>
  );
}
