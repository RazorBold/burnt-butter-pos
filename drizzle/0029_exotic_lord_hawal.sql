CREATE TABLE "shipping_areas" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"name" text NOT NULL,
	"keywords" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shipping_areas_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "shipping_areas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
INSERT INTO "shipping_areas" ("id", "name", "keywords", "sort_order") VALUES
  ('jkt_barat', 'Jakarta Barat', 'jakbar, jkt barat, jktbarat, jkt bar, jak bar, cengkareng, grogol, taman sari, tambora, kebon jeruk, kalideres, palmerah, kembangan, puri indah, kedoya, duri kepa, tanjung duren, slipi, meruya, jelambar, tomang, kemanggisan, joglo, srengseng, daan mogot, mediterania, golf lake, central park, 11', 1),
  ('jkt_pusat', 'Jakarta Pusat', 'jakpus, jkt pusat, jktpusat, jkt pus, jak pus, gambir, sawah besar, kemayoran, senen, cempaka putih, menteng, tanah abang, johar baru, salemba, kebon sirih, kebon melati, kebon kacang, bendungan hilir, benhil, karet tengsin, cikini, kwitang, kramat, galur, harmoni, pasar baru, thamrin, gunung sahari, mangga dua, monas, 10', 2),
  ('jkt_selatan', 'Jakarta Selatan', 'jaksel, jkt selatan, jktselatan, jkt sel, jak sel, kebayoran, pesanggrahan, cilandak, pasar minggu, jagakarsa, mampang, pancoran, tebet, setiabudi, setia budi, kuningan, pondok pinang, pondok indah, kemang, senopati, ragunan, lebak bulus, cipete, fatmawati, kalibata, jati padang, jatipadang, tanjung barat, lenteng agung, ciganjur, gandaria, radio dalam, mega kuningan, manggarai, menteng dalam, prapanca, pela mampang, duren tiga, petukangan, ulujami, cipulir, kebagusan, pejaten, tegal parang, karet kuningan, karet semanggi, scbd, permata hijau, 12', 3),
  ('jkt_utara', 'Jakarta Utara', 'jakut, jkt utara, jktutara, jkt ut, jak ut, penjaringan, pademangan, tanjung priok, priok, koja, cilincing, kelapa gading, klp gading, kelapa cengkir, sunter, pluit, muara karang, muara angke, ancol, kapuk, pantai indah kapuk, pik, papanggo, bandengan, kebon bawang, warakas, marunda, rawa badak, semper, sedayu city, 14', 4),
  ('jkt_timur', 'Jakarta Timur', 'jaktim, jkt timur, jkttimur, jkt tim, jak tim, matraman, pulo gadung, pulogadung, jatinegara, kramat jati, pasar rebo, cakung, duren sawit, makasar, ciracas, cipayung, rawamangun, kayu putih, cawang, cililitan, pondok kelapa, klender, halim, kampung melayu, otista, utan kayu, pondok bambu, pulomas, pulo mas, condet, pisangan, pondok kopi, 13', 5),
  ('tangerang', 'Tangerang', 'tangsel, tgr, tng, bsd, serpong, ciputat, pamulang, alam sutera, karawaci, gading serpong, cikokol, ciledug, pondok aren, cipondoh, pagedangan, cisauk, 15', 6),
  ('bekasi', 'Bekasi', 'bks, cikarang, harapan indah, jatiasih, jati asih, jatibening, jati bening, pondok gede, galaxy, tambun, kemang pratama, jatiwaringin, jati waringin, 17', 7),
  ('depok', 'Depok', 'margonda, cinere, sawangan, cimanggis, beji, kukusan, tapos, limo, 164, 165', 8),
  ('bogor', 'Bogor', 'bgr, cibinong, sentul, cileungsi, citeureup, gunung putri, ciawi, kota wisata, legenda wisata, 160, 161, 162, 163, 166, 167, 168, 169', 9)
ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "shipments" SET "area" = NULL WHERE "area" IS NOT NULL AND "area" NOT IN (SELECT "id" FROM "shipping_areas");--> statement-breakpoint
DELETE FROM "shipping_rates" WHERE "area" NOT IN (SELECT "id" FROM "shipping_areas");--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_area_shipping_areas_id_fk" FOREIGN KEY ("area") REFERENCES "public"."shipping_areas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipping_rates" ADD CONSTRAINT "shipping_rates_area_shipping_areas_id_fk" FOREIGN KEY ("area") REFERENCES "public"."shipping_areas"("id") ON DELETE cascade ON UPDATE no action;