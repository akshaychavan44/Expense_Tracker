ALTER TABLE "product_variants" ADD COLUMN "price" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_price" CHECK ("product_variants"."price" > 0);