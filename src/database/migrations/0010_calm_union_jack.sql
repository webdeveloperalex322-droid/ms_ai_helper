CREATE TABLE "suggestion_answer_cache" (
	"rn" uuid NOT NULL,
	"br" uuid NOT NULL,
	"target" text NOT NULL,
	"suggestion_id" uuid NOT NULL,
	"fingerprint" text NOT NULL,
	"answer" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "suggestion_answer_cache_rn_br_target_suggestion_id_pk" PRIMARY KEY("rn","br","target","suggestion_id")
);
--> statement-breakpoint
ALTER TABLE "ai_logs" ADD COLUMN "reply_text" text;--> statement-breakpoint
ALTER TABLE "ai_logs" ADD COLUMN "cache_hit" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "suggestion_answer_cache" ADD CONSTRAINT "suggestion_answer_cache_suggestion_id_assistant_suggestions_id_fk" FOREIGN KEY ("suggestion_id") REFERENCES "public"."assistant_suggestions"("id") ON DELETE cascade ON UPDATE no action;