import "server-only"

import { asc, eq } from "drizzle-orm"

import { getDb } from "@/db"
import { messageTemplates, profiles, shippingAreas, shippingRates } from "@/db/schema"

import type { ShippingArea } from "./areas"
import type { ShippingRate } from "./fee"
import { DEFAULT_RINCIAN_TEMPLATE, RINCIAN_KEY } from "./rincian"

type Db = Pick<ReturnType<typeof getDb>, "select">

/** Semua tarif ongkir (kategori × wilayah). `db` boleh transaksi yang sedang berjalan. */
export async function listShippingRates(db: Db = getDb()): Promise<ShippingRate[]> {
  return db
    .select({ optionId: shippingRates.optionId, area: shippingRates.area, fee: shippingRates.fee })
    .from(shippingRates)
}

/** Wilayah ongkir sesuai urutan Owner. `db` boleh transaksi yang sedang berjalan. */
export async function listShippingAreas(db: Db = getDb()): Promise<ShippingArea[]> {
  return db
    .select({ id: shippingAreas.id, name: shippingAreas.name, keywords: shippingAreas.keywords })
    .from(shippingAreas)
    .orderBy(asc(shippingAreas.sortOrder), asc(shippingAreas.createdAt))
}

export type RincianTemplate = {
  body: string
  custom: boolean
  updatedAt: Date | null
  updatedByName: string | null
}

/** Template Rincian Pesanan; belum disimpan Owner = bawaan. */
export async function getRincianTemplate(): Promise<RincianTemplate> {
  const [row] = await getDb()
    .select({
      body: messageTemplates.body,
      updatedAt: messageTemplates.updatedAt,
      updatedByName: profiles.name,
    })
    .from(messageTemplates)
    .leftJoin(profiles, eq(profiles.id, messageTemplates.updatedBy))
    .where(eq(messageTemplates.key, RINCIAN_KEY))
  return row
    ? { ...row, custom: true }
    : { body: DEFAULT_RINCIAN_TEMPLATE, custom: false, updatedAt: null, updatedByName: null }
}
