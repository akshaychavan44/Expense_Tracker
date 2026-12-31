ALTER TABLE "sale_items" ADD COLUMN "cost_price" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_cost_price" CHECK ("sale_items"."cost_price" > 0);