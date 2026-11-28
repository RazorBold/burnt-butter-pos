ALTER TABLE "couriers" ADD COLUMN "is_archived" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "is_archived" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "shipping_options" ADD COLUMN "is_archived" boolean DEFAULT false NOT NULL;