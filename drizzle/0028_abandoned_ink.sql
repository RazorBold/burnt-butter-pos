CREATE TABLE "shipping_rates" (
	"option_id" uuid NOT NULL,
	"area" text NOT NULL,
	"fee" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shipping_rates_option_id_area_pk" PRIMARY KEY("option_id","area"),
	CONSTRAINT "shipping_rates_fee" CHECK ("shipping_rates"."fee" >= 0)
);
--> statement-breakpoint
ALTER TABLE "shipping_rates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "message_templates" DROP CONSTRAINT "message_templates_key";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shipping_fee" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "area" text;--> statement-breakpoint
ALTER TABLE "shipping_rates" ADD CONSTRAINT "shipping_rates_option_id_shipping_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."shipping_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_templates" ADD CONSTRAINT "message_templates_key" CHECK ("message_templates"."key" in ('fo1', 'fo2', 'fo3', 'olshop', 'rincian'));--> statement-breakpoint
INSERT INTO "shipping_rates" ("option_id", "area", "fee")
SELECT o."id", r."area", r."fee"
FROM "shipping_options" o
JOIN (VALUES
  ('Instant Prioritas', 'jkt_barat', 35000), ('Instant Prioritas', 'jkt_pusat', 40000),
  ('Instant Prioritas', 'jkt_selatan', 50000), ('Instant Prioritas', 'jkt_utara', 50000),
  ('Instant Prioritas', 'jkt_timur', 55000), ('Instant Prioritas', 'tangerang', 60000),
  ('Instant Prioritas', 'bekasi', 70000), ('Instant Prioritas', 'depok', 70000),
  ('Instant Prioritas', 'bogor', 80000),
  ('Multiple Instant', 'jkt_barat', 35000), ('Multiple Instant', 'jkt_pusat', 35000),
  ('Multiple Instant', 'jkt_selatan', 35000), ('Multiple Instant', 'jkt_utara', 35000),
  ('Multiple Instant', 'jkt_timur', 35000), ('Multiple Instant', 'tangerang', 50000),
  ('Multiple Instant', 'bekasi', 50000), ('Multiple Instant', 'depok', 50000),
  ('Multiple Instant', 'bogor', 70000),
  ('Sameday', 'jkt_barat', 25000), ('Sameday', 'jkt_pusat', 25000),
  ('Sameday', 'jkt_selatan', 25000), ('Sameday', 'jkt_utara', 25000),
  ('Sameday', 'jkt_timur', 25000), ('Sameday', 'tangerang', 35000),
  ('Sameday', 'bekasi', 35000), ('Sameday', 'depok', 35000),
  ('Sameday', 'bogor', 35000)
) AS r("name", "area", "fee") ON r."name" = o."name"
ON CONFLICT DO NOTHING;
