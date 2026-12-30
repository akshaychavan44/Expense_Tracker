import type { Metadata } from "next";
import { StockList } from "@/components/stock-list";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: "Stock" };

export default async function StockPage() {
  await requireUser();
  return <StockList />;
}
