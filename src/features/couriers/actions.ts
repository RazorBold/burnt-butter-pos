"use server"

import { and, count, eq, ne, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"

import { getDb } from "@/db"
import { couriers, shipments } from "@/db/schema"
import { fieldErrors } from "@/lib/form"
import { CAN_MANAGE_MASTER } from "@/lib/access"
import { AuthorizationError, requireRole } from "@/lib/auth"

import { courierFormFromData, courierFormSchema } from "./schemas"

const PAGE_PATH = "/master-data/kurir"

export type CourierFormState = {
  ok?: boolean
  message?: string
  errors?: Record<string, string>
}

function authMessage(error: unknown) {
  if (error instanceof AuthorizationError) return error.message
  throw error
}

export async function saveCourier(
  _prev: CourierFormState,
  formData: FormData,
): Promise<CourierFormState> {
  try {
    await requireRole(CAN_MANAGE_MASTER)
  } catch (error) {
    return { message: authMessage(error) }
  }

  const parsed = courierFormSchema.safeParse(courierFormFromData(formData))
  if (!parsed.success) {
    return { errors: fieldErrors(parsed.error), message: "Periksa lagi isian yang ditandai." }
  }
  const input = parsed.data
  const db = getDb()

  const [duplicate] = await db
    .select({ id: couriers.id })
    .from(couriers)
    .where(
      and(
        sql`lower(${couriers.name}) = lower(${input.name})`,
        input.id ? ne(couriers.id, input.id) : undefined,
      ),
    )
    .limit(1)
  if (duplicate) return { errors: { name: "Nama kurir ini sudah ada." } }

  const values = {
    name: input.name,
    type: input.type,
    phone: input.phone,
    isActive: input.isActive,
  }
  if (input.id) {
    const updated = await db
      .update(couriers)
      .set(values)
      .where(eq(couriers.id, input.id))
      .returning({ id: couriers.id })
    if (updated.length === 0) return { message: "Kurir tidak ditemukan. Muat ulang halaman." }
  } else {
    await db.insert(couriers).values(values)
  }

  revalidatePath(PAGE_PATH)
  return { ok: true, message: input.id ? "Data kurir disimpan." : "Kurir baru ditambahkan." }
}

export async function setCourierActive(
  id: string,
  isActive: boolean,
): Promise<{ ok: boolean; message: string }> {
  try {
    await requireRole(CAN_MANAGE_MASTER)
  } catch (error) {
    return { ok: false, message: authMessage(error) }
  }
  await getDb().update(couriers).set({ isActive }).where(eq(couriers.id, id))
  revalidatePath(PAGE_PATH)
  return {
    ok: true,
    message: isActive
      ? "Kurir diaktifkan kembali."
      : "Kurir dinonaktifkan. Tidak bisa dipilih untuk pengiriman baru.",
  }
}

/**
 * Hapus kurir (Owner). Kurir yang sudah pernah dipakai di pengiriman disembunyikan dan diberi
 * nama arsip (nama aslinya bisa dipakai lagi), supaya riwayat pengiriman tetap utuh; yang belum
 * pernah dipakai dihapus permanen.
 */
export async function deleteCourier(id: string): Promise<{ ok: boolean; message: string }> {
  try {
    await requireRole(CAN_MANAGE_MASTER)
  } catch (error) {
    return { ok: false, message: authMessage(error) }
  }
  const db = getDb()
  const [courier] = await db
    .select({ name: couriers.name })
    .from(couriers)
    .where(eq(couriers.id, id))
  if (!courier) return { ok: false, message: "Kurir tidak ditemukan. Muat ulang halaman." }
  const [used] = await db
    .select({ total: count() })
    .from(shipments)
    .where(eq(shipments.courierId, id))
  if (used.total > 0) {
    await db
      .update(couriers)
      .set({
        isArchived: true,
        isActive: false,
        name: `${courier.name} (dihapus ${id.slice(0, 4)})`,
      })
      .where(eq(couriers.id, id))
  } else {
    await db.delete(couriers).where(eq(couriers.id, id))
  }
  revalidatePath(PAGE_PATH)
  revalidatePath("/pengiriman")
  return {
    ok: true,
    message:
      used.total > 0
        ? `Kurir ${courier.name} dihapus. Riwayat pengiriman lamanya tetap tersimpan.`
        : `Kurir ${courier.name} dihapus.`,
  }
}
