import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  pgView,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/** Rupees with paise. Always handled as a string in code, never as a float. */
const money = (name: string) => numeric(name, { precision: 12, scale: 2 });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
/** Deleted entries are hidden and excluded from every total, but never lost. */
const deletedAt = () => timestamp("deleted_at", { withTimezone: true });

export const paymentMethod = pgEnum("payment_method", ["cash", "upi", "bank"]);
export const adjustmentReason = pgEnum("adjustment_reason", ["count", "damaged", "returned"]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    failedLogins: integer("failed_logins").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    /** Always 1, and unique: the shop has exactly one owner login. */
    singleton: integer("singleton").notNull().default(1).unique(),
    /** When the owner last downloaded a backup file. */
    lastBackupAt: timestamp("last_backup_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [check("users_singleton", sql`${t.singleton} = 1`)],
);

export const sessions = pgTable("sessions", {
  /** SHA-256 of the cookie token, so a leaked database cannot be used to log in. */
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  /** Normalised name, so "T-Shirts" and "t shirt" are the same product. */
  nameKey: text("name_key").notNull().unique(),
  createdAt: createdAt(),
});

export const variants = pgTable(
  "product_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    /** Empty string means the product was entered without a size. */
    size: text("size").notNull().default(""),
    /** Selling price of one piece. Null until the shopkeeper enters it. Past sales keep their own amount. */
    price: money("price"),
    /** What the shop last paid for one piece. Only for the shopkeeper: it works out the profit, never the amount of a sale. */
    cost: money("cost_price"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("product_variants_product_size").on(t.productId, t.size),
    check("product_variants_price", sql`${t.price} > 0`),
    check("product_variants_cost_price", sql`${t.cost} > 0`),
  ],
);

export const suppliers = pgTable("suppliers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  nameKey: text("name_key").notNull().unique(),
  phone: text("phone").notNull().default(""),
  openingBalance: money("opening_balance").notNull().default("0"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: deletedAt(),
});

export const sales = pgTable(
  "sales",
  {
    id: uuid("id").primaryKey(),
    saleDate: date("sale_date", { mode: "string" }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [index("sales_date").on(t.saleDate), index("sales_created").on(t.createdAt)],
);

export const saleItems = pgTable(
  "sale_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => variants.id),
    quantity: integer("quantity").notNull(),
    /** What the customer actually paid for this line, after bargaining. */
    amount: money("amount").notNull(),
    /** Price printed on the tag, per piece. Null when it was not mentioned. */
    tagPrice: money("tag_price"),
    /** What the shop paid for one piece, kept so a later cost does not change past profit. Null until a cost is known. */
    cost: money("cost_price"),
  },
  (t) => [
    index("sale_items_sale").on(t.saleId),
    index("sale_items_variant").on(t.variantId),
    check("sale_items_quantity", sql`${t.quantity} > 0`),
    check("sale_items_amount", sql`${t.amount} > 0`),
    check("sale_items_cost_price", sql`${t.cost} > 0`),
  ],
);

export const purchases = pgTable(
  "purchases",
  {
    id: uuid("id").primaryKey(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliers.id),
    billNumber: text("bill_number").notNull().default(""),
    purchaseDate: date("purchase_date", { mode: "string" }).notNull(),
    /** The total written on the bill. Can differ from the lines (tax, discount). */
    totalAmount: money("total_amount").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [
    index("purchases_supplier").on(t.supplierId, t.purchaseDate),
    index("purchases_created").on(t.createdAt),
    check("purchases_total", sql`${t.totalAmount} > 0`),
  ],
);

export const purchaseItems = pgTable(
  "purchase_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    purchaseId: uuid("purchase_id")
      .notNull()
      .references(() => purchases.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => variants.id),
    position: integer("position").notNull(),
    quantity: integer("quantity").notNull(),
    amount: money("amount").notNull(),
  },
  (t) => [
    index("purchase_items_purchase").on(t.purchaseId),
    index("purchase_items_variant").on(t.variantId),
    check("purchase_items_quantity", sql`${t.quantity} > 0`),
    check("purchase_items_amount", sql`${t.amount} >= 0`),
  ],
);

export const supplierPayments = pgTable(
  "supplier_payments",
  {
    id: uuid("id").primaryKey(),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliers.id),
    amount: money("amount").notNull(),
    method: paymentMethod("method").notNull(),
    paymentDate: date("payment_date", { mode: "string" }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [
    index("supplier_payments_supplier").on(t.supplierId, t.paymentDate),
    index("supplier_payments_created").on(t.createdAt),
    check("supplier_payments_amount", sql`${t.amount} > 0`),
  ],
);

export const inventoryAdjustments = pgTable(
  "inventory_adjustments",
  {
    id: uuid("id").primaryKey(),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => variants.id),
    /** Pieces added (+) or removed (-). A count stores the difference it corrected. */
    quantityChange: integer("quantity_change").notNull(),
    reason: adjustmentReason("reason").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("inventory_adjustments_variant").on(t.variantId)],
);

/** Outstanding = opening balance + purchases - payments. Sales never appear here. */
export const supplierBalances = pgView("supplier_balances", {
  supplierId: uuid("supplier_id").notNull(),
  purchased: money("purchased").notNull(),
  paid: money("paid").notNull(),
  balance: money("balance").notNull(),
}).as(sql`
  select s.id as supplier_id,
         coalesce(b.total, 0)::numeric(12,2) as purchased,
         coalesce(p.total, 0)::numeric(12,2) as paid,
         (s.opening_balance + coalesce(b.total, 0) - coalesce(p.total, 0))::numeric(12,2) as balance
  from suppliers s
  left join (select supplier_id, sum(total_amount) as total from purchases
             where deleted_at is null group by supplier_id) b on b.supplier_id = s.id
  left join (select supplier_id, sum(amount) as total from supplier_payments
             where deleted_at is null group by supplier_id) p on p.supplier_id = s.id
  where s.deleted_at is null
`);

/**
 * Stock = purchases - sales + adjustments, per size.
 * "tracked" is false until the size was counted or bought in the app. Before that the
 * number means nothing, because we do not know how many pieces the shop started with.
 */
export const variantStock = pgView("variant_stock", {
  variantId: uuid("variant_id").notNull(),
  quantity: integer("quantity").notNull(),
  tracked: integer("tracked").notNull(),
}).as(sql`
  select v.id as variant_id,
         (coalesce(b.qty, 0) - coalesce(s.qty, 0) + coalesce(a.qty, 0))::int as quantity,
         (case when coalesce(b.qty, 0) > 0 or coalesce(a.counts, 0) > 0 then 1 else 0 end)::int as tracked
  from product_variants v
  left join (select i.variant_id, sum(i.quantity) as qty from purchase_items i
             join purchases h on h.id = i.purchase_id where h.deleted_at is null
             group by i.variant_id) b on b.variant_id = v.id
  left join (select i.variant_id, sum(i.quantity) as qty from sale_items i
             join sales h on h.id = i.sale_id where h.deleted_at is null
             group by i.variant_id) s on s.variant_id = v.id
  left join (select variant_id, sum(quantity_change) as qty,
                    count(*) filter (where reason = 'count') as counts
             from inventory_adjustments group by variant_id) a on a.variant_id = v.id
`);
