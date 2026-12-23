CREATE TYPE "public"."goal_metric" AS ENUM('followers', 'monthly_views');--> statement-breakpoint
CREATE TYPE "public"."message_author" AS ENUM('you', 'signoff', 'agent');--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"metric" "goal_metric" DEFAULT 'followers' NOT NULL,
	"target" integer NOT NULL,
	"by_date" timestamp with time zone,
	"focus" text,
	"set_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"author" "message_author" NOT NULL,
	"body" text NOT NULL,
	"for_agent" boolean DEFAULT false NOT NULL,
	"seen_at" timestamp with time zone,
	"answered_at" timestamp with time zone,
	"reply_to" uuid,
	"agent_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "last_seen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "messages_created_idx" ON "messages" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "messages_open_idx" ON "messages" USING btree ("created_at") WHERE for_agent AND answered_at IS NULL;