ALTER TABLE "decisions" ADD COLUMN "delivered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "decisions" ADD COLUMN "delivery_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "decisions" ADD COLUMN "next_delivery_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "decisions" ADD COLUMN "last_delivery_error" text;--> statement-breakpoint
ALTER TABLE "outcomes" ADD COLUMN "note" text;--> statement-breakpoint
CREATE INDEX "decisions_undelivered_idx" ON "decisions" USING btree ("next_delivery_at") WHERE delivered_at IS NULL;