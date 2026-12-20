CREATE TYPE "public"."spot_status" AS ENUM('confirmed', 'waitlisted', 'cancelled');--> statement-breakpoint
CREATE TABLE "event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"capacity" integer NOT NULL,
	"next_seq" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_capacity_range" CHECK ("event"."capacity" between 1 and 1000)
);
--> statement-breakpoint
CREATE TABLE "spot" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email_normalized" text NOT NULL,
	"status" "spot_status" NOT NULL,
	"seq" integer NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "spot_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "spot_event_seq" UNIQUE("event_id","seq")
);
--> statement-breakpoint
ALTER TABLE "spot" ADD CONSTRAINT "spot_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "spot_active_email" ON "spot" USING btree ("event_id","email_normalized") WHERE "spot"."status" in ('confirmed', 'waitlisted');