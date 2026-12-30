import type { Metadata } from "next";
import { PaymentEntry } from "@/components/edit-forms";
import { METHOD_NAMES } from "@/components/method-names";
import { EntryRow, Rows } from "@/components/rows";
import { ShowMore, limitFrom } from "@/components/show-more";
import { PageHeader } from "@/components/ui";
import { formatDay, today } from "@/lib/dates";
import { isId } from "@/lib/ids";
import { requireUser } from "@/server/auth";
import { getSupplier } from "@/server/catalog";
import { listPayments } from "@/server/payments";

export const metadata: Metadata = { title: "Pay a supplier" };

export default async function PaymentsPage({ searchParams }: PageProps<"/payments">) {
  await requireUser();
  const { supplier: asked, show } = await searchParams;
  const limit = limitFrom(show);
  const [supplier, list] = await Promise.all([
    typeof asked === "string" && isId(asked) ? getSupplier(asked) : null,
    listPayments(limit + 1),
  ]);
  return (
    <>
      <PageHeader title="Pay a supplier" back={supplier ? `/suppliers/${supplier.id}` : "/"} />
      <PaymentEntry key={supplier?.id} values={supplier ? { supplier: supplier.name, amount: null, method: null, date: today() } : undefined} />
      {list.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-semibold">Past payments</h2>
          <Rows>
            {list.slice(0, limit).map((payment) => (
              <EntryRow key={payment.id} kind="payment" href={`/payments/${payment.id}`} title={payment.supplier} detail={`${METHOD_NAMES[payment.method]}, ${formatDay(payment.date)}`} amount={payment.amount} />
            ))}
          </Rows>
          <ShowMore path="/payments" limit={limit} more={list.length > limit} />
        </section>
      )}
    </>
  );
}
