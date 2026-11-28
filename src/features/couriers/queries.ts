import "server-only"

import { asc, eq } from "drizzle-orm"

import { getDb } from "@/db"
import { couriers } from "@/db/schema"

export type CourierRow = typeof couriers.$inferSelect

/** Urutan: kurir internal dulu, lalu eksternal; di dalamnya sesuai urutan dibuat. */
export async function listCouriers(): Promise<CourierRow[]> {
  return getDb()
    .select()
    .from(couriers)
    .where(eq(couriers.isArchived, false))
    .orderBy(asc(couriers.type), asc(couriers.createdAt), asc(couriers.name))
}
