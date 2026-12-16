CREATE TABLE "city_product_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rn" uuid NOT NULL,
	"br" uuid NOT NULL,
	"target" text NOT NULL,
	"product_id" uuid NOT NULL,
	"category_slug" text NOT NULL,
	"imported_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "city_product_categories_uniq" UNIQUE("rn","br","target","product_id","category_slug")
);
--> statement-breakpoint
ALTER TABLE "city_product_categories" ADD CONSTRAINT "city_product_categories_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_city_product_categories_lookup" ON "city_product_categories" USING btree ("rn","br","target","category_slug");