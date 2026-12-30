import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { formatDay, isDay } from "@/lib/dates";
import type { GeminiReply } from "@/lib/gemini";
import { formatRupees, fromPaise, toPaise } from "@/lib/money";
import { cleanSize, findName } from "@/lib/names";
import { owedText } from "@/lib/owed";
import { listProducts, listSuppliers } from "./catalog";

const MOST = 5;
const LOW = 2;
const HELP = "I can tell you sales, best sellers, stock left, and what you owe suppliers.";

const pieces = (count: number) => `${count} ${count === 1 ? "piece" : "pieces"}`;
const sized = (product: string, size: string) => (size ? `${product}, size ${size}` : product);

/** Answers from the saved records. Gemini chose the question; it never sees or writes a figure. */
export async function answerQuestion(reply: GeminiReply, today: string): Promise<string[]> {
  const db = getDb();
  const valid = (day: string | null) => (day && isDay(day) && day <= today ? day : null);
  const month = `${today.slice(0, 7)}-01`;
  const from = valid(reply.from) ?? valid(reply.to) ?? (reply.question.startsWith("best") ? month : today);
  const to = [valid(reply.to) ?? today, from].sort().at(-1)!;
  const lower = (day: string) => formatDay(day, today).replace(/^(Today|Yesterday)$/, (word) => word.toLowerCase());
  const period = from === to ? lower(from) : from === month && to === today ? "this month" : `from ${lower(from)} to ${lower(to)}`;

  const products = await listProducts();
  const asked = reply.question_product?.trim();
  const product = asked ? findName(asked, products)?.item : undefined;
  if (asked && !product) return [`I could not find ${asked} in your products.`];
  const size = cleanSize(reply.question_size ?? "");

  const suppliers = await listSuppliers();
  const supplier = reply.supplier ? findName(reply.supplier, suppliers, { allowPartial: true })?.item : undefined;
  if (reply.supplier && !supplier) return [`I could not find supplier ${reply.supplier}. Check the Suppliers page.`];

  const soldWhere = sql`s.deleted_at is null and s.sale_date between ${from} and ${to}
    ${product ? sql`and p.id = ${product.id}` : sql``} ${size ? sql`and v.size = ${size}` : sql``}`;
  const soldFrom = sql`from sales s join sale_items i on i.sale_id = s.id
    join product_variants v on v.id = i.variant_id join products p on p.id = v.product_id`;

  switch (reply.question) {
    case "sales_total": {
      const { rows } = await db.execute<{ amount: string; quantity: number }>(sql`
        select coalesce(sum(i.amount), 0)::numeric(12,2)::text as amount, coalesce(sum(i.quantity), 0)::int as quantity
        ${soldFrom} where ${soldWhere}`);
      const what = product ? ` of ${sized(product.name, size)}` : "";
      return [`You sold ${pieces(rows[0].quantity)}${what} ${period}, for ${formatRupees(rows[0].amount)}.`];
    }
    case "best_products":
    case "best_sizes": {
      const bySize = reply.question === "best_sizes";
      const { rows } = await db.execute<{ name: string; quantity: number; amount: string }>(sql`
        select ${bySize ? sql`v.size` : sql`p.name`} as name, sum(i.quantity)::int as quantity, sum(i.amount)::numeric(12,2)::text as amount
        ${soldFrom} where ${soldWhere} ${bySize ? sql`and v.size <> ''` : sql``}
        group by 1 order by 2 desc, sum(i.amount) desc, 1 limit ${MOST}`);
      if (rows.length === 0) return [`Nothing to compare ${period}.`];
      return [
        `Best selling ${bySize ? "sizes" : "products"} ${period}.`,
        ...rows.map((row) => `${bySize ? "Size " : ""}${row.name}: ${pieces(row.quantity)}, ${formatRupees(row.amount)}.`),
      ];
    }
    case "stock_left": {
      if (!product) {
        const known = products.flatMap((item) => item.sizes).filter((item) => item.tracked && item.quantity > 0);
        return [`${pieces(known.reduce((sum, item) => sum + item.quantity, 0))} in stock altogether. The Stock page has every size.`];
      }
      const sizes = product.sizes.filter((item) => !size || item.size === size);
      if (sizes.length === 0) return [`${sized(product.name, size)} is not in your stock list.`];
      return sizes.map((item) =>
        item.tracked && item.quantity >= 0
          ? `${sized(product.name, item.size)}: ${item.quantity === 0 ? "none" : item.quantity} left.`
          : `${sized(product.name, item.size)}: not counted yet.`,
      );
    }
    case "low_stock": {
      const low = products
        .flatMap((item) => item.sizes.map((entry) => ({ ...entry, name: sized(item.name, entry.size) })))
        .filter((item) => item.tracked && item.quantity >= 0 && item.quantity <= LOW)
        .sort((a, b) => a.quantity - b.quantity);
      if (low.length === 0) return ["Nothing you have counted is running out."];
      const more = low.length - 10;
      return [
        `${low.length} ${low.length === 1 ? "item is" : "items are"} running out.`,
        ...low.slice(0, 10).map((item) => `${item.name}: ${item.quantity === 0 ? "finished" : `${item.quantity} left`}.`),
        ...(more > 0 ? [`${more} more on the Stock page.`] : []),
      ];
    }
    case "supplier_owed": {
      if (supplier) return [`${supplier.name}: ${owedText(supplier.balance)}.`];
      const owed = suppliers.filter((item) => toPaise(item.balance) > 0); // Already sorted, highest first.
      if (owed.length === 0) return ["You owe nothing to any supplier."];
      const total = fromPaise(owed.reduce((sum, item) => sum + toPaise(item.balance), 0));
      return [`You owe ${formatRupees(total)} altogether.`, ...owed.slice(0, MOST).map((item) => `${item.name}: ${formatRupees(item.balance)}.`)];
    }
    case "purchases_total":
    case "payments_total": {
      const bought = reply.question === "purchases_total";
      const { rows } = await db.execute<{ amount: string; entries: number }>(
        bought
          ? sql`select coalesce(sum(total_amount), 0)::numeric(12,2)::text as amount, count(*)::int as entries from purchases
              where deleted_at is null and purchase_date between ${from} and ${to} ${supplier ? sql`and supplier_id = ${supplier.id}` : sql``}`
          : sql`select coalesce(sum(amount), 0)::numeric(12,2)::text as amount, count(*)::int as entries from supplier_payments
              where deleted_at is null and payment_date between ${from} and ${to} ${supplier ? sql`and supplier_id = ${supplier.id}` : sql``}`,
      );
      const who = supplier?.name ?? "suppliers";
      return [bought
        ? `You bought ${formatRupees(rows[0].amount)} of stock from ${who} ${period}.`
        : `You paid ${who} ${formatRupees(rows[0].amount)} ${period}.`];
    }
    default:
      return [`I cannot answer that yet. ${HELP}`];
  }
}
