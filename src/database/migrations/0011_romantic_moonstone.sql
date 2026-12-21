CREATE TABLE "nutrition_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rn" uuid NOT NULL,
	"title" text NOT NULL,
	"source_url" text NOT NULL,
	"document_date" date NOT NULL,
	"file_hash" text NOT NULL,
	"items_count" integer NOT NULL,
	"aliases" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"imported_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "nutrition_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"section" text NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"city_mark" text,
	"size_cm" integer,
	"in_set" boolean DEFAULT false NOT NULL,
	"protein" numeric(6, 2) NOT NULL,
	"fat" numeric(6, 2) NOT NULL,
	"carbs" numeric(6, 2) NOT NULL,
	"kcal" numeric(7, 2) NOT NULL,
	"kj" numeric(8, 2),
	"composition" text NOT NULL,
	"composition_complete" boolean DEFAULT true NOT NULL,
	"net_weight_g" integer,
	"net_weight_raw" text,
	"page" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "nutrition_items" ADD CONSTRAINT "nutrition_items_document_id_nutrition_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."nutrition_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "nutrition_documents_rn_active_uniq" ON "nutrition_documents" USING btree ("rn") WHERE "nutrition_documents"."is_active";--> statement-breakpoint
CREATE INDEX "idx_nutrition_items_doc_name" ON "nutrition_items" USING btree ("document_id","normalized_name");