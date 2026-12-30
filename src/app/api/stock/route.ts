import { stockItemSchema, stockSchema } from "@/lib/schemas";
import { handler } from "@/server/api";
import { removeStockItem } from "@/server/catalog";
import { adjustStock } from "@/server/stock";

export const POST = handler(stockSchema, (input) => adjustStock(input));
export const DELETE = handler(stockItemSchema, ({ product, size }) => removeStockItem(product, size));
