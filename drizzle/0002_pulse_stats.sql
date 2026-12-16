CREATE TYPE "public"."signal_kind" AS ENUM('pulse', 'readout');--> statement-breakpoint
ALTER TYPE "public"."metric_name" ADD VALUE 'reach' BEFORE 'likes';--> statement-breakpoint
CREATE TABLE "account_stats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"followers" integer NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "metrics" ADD COLUMN "reach" integer;--> statement-breakpoint
ALTER TABLE "metrics" ADD COLUMN "avg_watch_seconds" real;--> statement-breakpoint
ALTER TABLE "signals" ADD COLUMN "kind" "signal_kind" DEFAULT 'pulse' NOT NULL;--> statement-breakpoint
ALTER TABLE "signals" ADD COLUMN "title" text;--> statement-breakpoint
ALTER TABLE "account_stats" ADD CONSTRAINT "account_stats_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_stats_agent_recorded_idx" ON "account_stats" USING btree ("agent_id","recorded_at");