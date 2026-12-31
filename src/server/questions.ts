import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { formatDay, isDay } from "@/lib/dates";
import type { GeminiReply } from "@/lib/gemini";
import { english, type Translate } from "@/lib/language";
import { formatRupees, fromPaise, toPaise } from "@/lib/money";
import { cleanSize, findName } from "@/lib/names";
import { owedText } from "@/lib/owed";
import { missingCostText, profitParts } from "@/lib/profit";
import { listProducts, listSuppliers } from "./catalog";
import { PROFIT } from "./profit";

const MOST = 5;
const LOW = 2;
const HINT = "Ask me what features I have, to hear what I can do.";


/** Answers from the saved records. Gemini chose the question; it never sees or writes a figure. */
export async function answerQuestion(reply: GeminiReply, today: string, t: Translate = english): Promise<string[]> {
  const pieces = (count: number) => t(count === 1 ? "{n} piece" : "{n} pieces", { n: count });
  const sized = (product: string, size: string) => (size ? `${product}, ${t("size {size}", { size })}` : product);
  const db = getDb();
  const valid = (day: string | null) => (day && isDay(day) && day <= today ? day : null);
  const month = `${today.slice(0, 7)}-01`;
  const from = valid(reply.from) ?? valid(reply.to) ?? (reply.question.startsWith("best") ? month : today);
  const to = [valid(reply.to) ?? today, from].sort().at(-1)!;
  const lower = (day: string) => formatDay(day, t.language, today).replace(/^(Today|Yesterday)$/, (word) => word.toLowerCase());
  const period = from === to ? lower(from) : from === month && to === today ? t("this month") : t("from {from} to {to}", { from: lower(from), to: lower(to) });

  const products = await listProducts();
  const asked = reply.question_product?.trim();
  const product = asked ? findName(asked, products)?.item : undefined;
  if (asked && !product) return [t("I could not find {name} in your products.", { name: asked })];
  const size = cleanSize(reply.question_size ?? "");

  const suppliers = await listSuppliers();
  const supplier = reply.supplier ? findName(reply.supplier, suppliers, { allowPartial: true })?.item : undefined;
  if (reply.supplier && !supplier) return [t("I could not find supplier {name}. Check the Suppliers page.", { name: reply.supplier })];

  const soldWhere = sql`s.deleted_at is null and s.sale_date between ${from} and ${to}
    ${product ? sql`and p.id = ${product.id}` : sql``} ${size ? sql`and v.size = ${size}` : sql``}`;
  const soldFrom = sql`from sales s join sale_items i on i.sale_id = s.id
    join product_variants v on v.id = i.variant_id join products p on p.id = v.product_id`;

  switch (reply.question) {
    case "sales_total": {
      const { rows } = await db.execute<{ amount: string; quantity: number }>(sql`
        select coalesce(sum(i.amount), 0)::numeric(12,2)::text as amount, coalesce(sum(i.quantity), 0)::int as quantity
        ${soldFrom} where ${soldWhere}`);
      const values = { pieces: pieces(rows[0].quantity), product: product ? sized(product.name, size) : "", period, amount: formatRupees(rows[0].amount) };
      return [t(product ? "You sold {pieces} of {product} {period}, for {amount}." : "You sold {pieces} {period}, for {amount}.", values)];
    }
    case "profit_total": {
      const { rows } = await db.execute<{ profit: string | null; missing: number; quantity: number }>(sql`
        select ${PROFIT}, coalesce(sum(i.quantity), 0)::int as quantity ${soldFrom} where ${soldWhere}`);
      const { profit, missing, quantity } = rows[0];
      if (quantity === 0) return [t("Nothing sold {day}.", { day: period })];
      const missed = missing > 0 ? [missingCostText(missing, t)] : [];
      if (profit === null) return missed;
      const { loss, amount } = profitParts(profit);
      const values = { product: product ? sized(product.name, size) : "", period, amount: formatRupees(amount) };
      if (product) return [t(loss ? "Loss on {product} {period}: {amount}." : "Profit on {product} {period}: {amount}.", values), ...missed];
      return [t(loss ? "Loss {period}: {amount}." : "Profit {period}: {amount}.", values), ...missed];
    }
    case "best_products":
    case "best_sizes": {
      const bySize = reply.question === "best_sizes";
      const { rows } = await db.execute<{ name: string; quantity: number; amount: string }>(sql`
        select ${bySize ? sql`v.size` : sql`p.name`} as name, sum(i.quantity)::int as quantity, sum(i.amount)::numeric(12,2)::text as amount
        ${soldFrom} where ${soldWhere} ${bySize ? sql`and v.size <> ''` : sql``}
        group by 1 order by 2 desc, sum(i.amount) desc, 1 limit ${MOST}`);
      if (rows.length === 0) return [t("Nothing to compare {period}.", { period })];
      return [
        t(bySize ? "Best selling sizes {period}." : "Best selling products {period}.", { period }),
        ...rows.map((row) => `${bySize ? t("Size {size}", { size: row.name }) : row.name}: ${pieces(row.quantity)}, ${formatRupees(row.amount)}.`),
      ];
    }
    case "stock_left": {
      if (!product) {
        const known = products.flatMap((item) => item.sizes).filter((item) => item.tracked && item.quantity > 0);
        return [t("{pieces} in stock altogether. The Stock page has every size.", { pieces: pieces(known.reduce((sum, item) => sum + item.quantity, 0)) })];
      }
      const sizes = product.sizes.filter((item) => !size || item.size === size);
      if (sizes.length === 0) return [t("{name} is not in your stock list.", { name: sized(product.name, size) })];
      return sizes.map((item) =>
        item.tracked && item.quantity >= 0
          ? `${sized(product.name, item.size)}: ${item.quantity === 0 ? t("none left") : t("{n} left", { n: item.quantity })}.`
          : `${sized(product.name, item.size)}: ${t("not counted yet")}.`,
      );
    }
    case "low_stock": {
      const low = products
        .flatMap((item) => item.sizes.map((entry) => ({ ...entry, name: sized(item.name, entry.size) })))
        .filter((item) => item.tracked && item.quantity >= 0 && item.quantity <= LOW)
        .sort((a, b) => a.quantity - b.quantity);
      if (low.length === 0) return [t("Nothing you have counted is running out.")];
      const more = low.length - 10;
      return [
        t(low.length === 1 ? "{n} item is running out." : "{n} items are running out.", { n: low.length }),
        ...low.slice(0, 10).map((item) => `${item.name}: ${item.quantity === 0 ? t("finished") : t("{n} left", { n: item.quantity })}.`),
        ...(more > 0 ? [t("{n} more on the Stock page.", { n: more })] : []),
      ];
    }
    case "supplier_owed": {
      if (supplier) return [`${supplier.name}: ${owedText(supplier.balance, t)}.`];
      const owed = suppliers.filter((item) => toPaise(item.balance) > 0); // Already sorted, highest first.
      if (owed.length === 0) return [t("You owe nothing to any supplier.")];
      const total = fromPaise(owed.reduce((sum, item) => sum + toPaise(item.balance), 0));
      return [t("You owe {amount} altogether.", { amount: formatRupees(total) }), ...owed.slice(0, MOST).map((item) => `${item.name}: ${formatRupees(item.balance)}.`)];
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
      const who = supplier?.name ?? t("suppliers");
      return [t(bought ? "You bought {amount} of stock from {who} {period}." : "You paid {who} {amount} {period}.", { amount: formatRupees(rows[0].amount), who, period })];
    }
    default:
      return [t("I cannot answer that yet."), t(HINT)];
  }
}
