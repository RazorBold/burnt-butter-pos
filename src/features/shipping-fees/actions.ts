"use server"

import { and, eq, inArray, ne, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { z } from "zod"

import { getDb } from "@/db"
import { messageTemplates, shippingAreas, shippingOptions, shippingRates } from "@/db/schema"
import { normalizeTemplateBody, TEMPLATE_MAX_LENGTH } from "@/features/templates/render"
import { CAN_MANAGE_MASTER } from "@/lib/access"
import { AuthorizationError, requireRole } from "@/lib/auth"
import { fieldErrors } from "@/lib/form"

import { checkRincian, DEFAULT_RINCIAN_TEMPLATE, RINCIAN_KEY } from "./rincian"

export type FeeActionResult =
  { ok: true; message: string } | { ok: false; message: string; problems?: string[] }

async function requireOwner(): Promise<string | FeeActionResult> {
  try {
    return (await requireRole(CAN_MANAGE_MASTER)).id
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, message: error.message }
    throw error
  }
}

const ratesSchema = z.object({
  rates: z
    .array(
      z.object({
        optionId: z.uuid(),
        area: z.string().min(1).max(64),
        /** null = tidak ada tarif (ongkir diketik Admin). */
        fee: z.number().int().min(0).max(10_000_000).nullable(),
      }),
    )
    .max(500),
})

/** Simpan tabel tarif ongkir (Owner). Sel kosong menghapus tarif kategori + wilayah itu. */
export async function saveShippingRates(input: unknown): Promise<FeeActionResult> {
  const userId = await requireOwner()
  if (typeof userId !== "string") return userId
  const parsed = ratesSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: "Tarif tidak terbaca. Muat ulang halaman." }

  const optionIds = [...new Set(parsed.data.rates.map((rate) => rate.optionId))]
  await getDb().transaction(async (tx) => {
    if (optionIds.length === 0) return
    const known = await tx
      .select({ id: shippingOptions.id })
      .from(shippingOptions)
      .where(inArray(shippingOptions.id, optionIds))
    const valid = new Set(known.map((row) => row.id))
    const areaIds = new Set(
      (await tx.select({ id: shippingAreas.id }).from(shippingAreas)).map((row) => row.id),
    )
    const rows = parsed.data.rates.filter(
      (rate) => valid.has(rate.optionId) && areaIds.has(rate.area),
    )
    await tx.delete(shippingRates).where(inArray(shippingRates.optionId, [...valid]))
    const filled = rows.flatMap((rate) =>
      rate.fee === null ? [] : [{ optionId: rate.optionId, area: rate.area, fee: rate.fee }],
    )
    if (filled.length > 0) await tx.insert(shippingRates).values(filled)
  })
  revalidatePath("/master-data/kurir")
  revalidatePath("/pesanan/baru")
  return { ok: true, message: "Tarif ongkir disimpan." }
}

function revalidateAreas() {
  revalidatePath("/master-data/kurir")
  revalidatePath("/pesanan", "layout")
}

export type AreaFormState = {
  ok?: boolean
  message?: string
  errors?: Record<string, string>
}

const areaSchema = z.object({
  id: z.string().max(64).optional(),
  name: z
    .string()
    .trim()
    .min(2, "Nama wilayah minimal 2 huruf.")
    .max(40, "Nama wilayah paling panjang 40 huruf."),
  keywords: z.string().trim().max(2000, "Kata kunci terlalu panjang (maks. 2000 huruf)."),
})

/** Tambah / ubah wilayah ongkir (Owner): nama dan kata kunci penebak dari alamat. */
export async function saveShippingArea(
  _prev: AreaFormState,
  formData: FormData,
): Promise<AreaFormState> {
  const userId = await requireOwner()
  if (typeof userId !== "string") return { message: userId.message }
  const parsed = areaSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name") ?? "",
    keywords: formData.get("keywords") ?? "",
  })
  if (!parsed.success) {
    return { errors: fieldErrors(parsed.error), message: "Periksa lagi isian yang ditandai." }
  }
  const { id, name, keywords } = parsed.data
  const db = getDb()
  const [duplicate] = await db
    .select({ id: shippingAreas.id })
    .from(shippingAreas)
    .where(
      and(
        sql`lower(${shippingAreas.name}) = lower(${name})`,
        id ? ne(shippingAreas.id, id) : undefined,
      ),
    )
    .limit(1)
  if (duplicate) return { errors: { name: "Wilayah dengan nama ini sudah ada." } }

  if (id) {
    const updated = await db
      .update(shippingAreas)
      .set({ name, keywords, updatedAt: new Date() })
      .where(eq(shippingAreas.id, id))
      .returning({ id: shippingAreas.id })
    if (updated.length === 0) return { message: "Wilayah tidak ditemukan. Muat ulang halaman." }
  } else {
    // Wilayah baru di urutan paling bawah.
    await db.insert(shippingAreas).values({
      name,
      keywords,
      sortOrder: sql`(select coalesce(max(${shippingAreas.sortOrder}), 0) + 1 from ${shippingAreas})`,
    })
  }
  revalidateAreas()
  return { ok: true, message: id ? `Wilayah ${name} disimpan.` : `Wilayah ${name} ditambahkan.` }
}

/**
 * Hapus wilayah (Owner). Tarifnya ikut terhapus; pesanan lama tetap menyimpan ongkirnya, hanya
 * nama wilayahnya yang tidak tampil lagi.
 */
export async function deleteShippingArea(id: string): Promise<FeeActionResult> {
  const userId = await requireOwner()
  if (typeof userId !== "string") return userId
  const [deleted] = await getDb()
    .delete(shippingAreas)
    .where(eq(shippingAreas.id, id))
    .returning({ name: shippingAreas.name })
  if (!deleted) return { ok: false, message: "Wilayah tidak ditemukan. Muat ulang halaman." }
  revalidateAreas()
  return { ok: true, message: `Wilayah ${deleted.name} dihapus.` }
}

const templateSchema = z.object({
  body: z
    .string()
    .max(TEMPLATE_MAX_LENGTH + 500)
    .transform(normalizeTemplateBody),
})

/** Simpan template Rincian Pesanan (Owner). Sama dengan bawaan = kembali ke bawaan. */
export async function saveRincianTemplate(input: unknown): Promise<FeeActionResult> {
  const userId = await requireOwner()
  if (typeof userId !== "string") return userId
  const parsed = templateSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: "Template tidak terbaca. Muat ulang halaman." }
  const { body } = parsed.data
  const problems = checkRincian(body)
  if (body.length > TEMPLATE_MAX_LENGTH) problems.push("Template terlalu panjang.")
  if (problems.length > 0) {
    return { ok: false, message: "Template belum bisa disimpan. Perbaiki dulu:", problems }
  }

  if (body === normalizeTemplateBody(DEFAULT_RINCIAN_TEMPLATE)) {
    await getDb().delete(messageTemplates).where(eq(messageTemplates.key, RINCIAN_KEY))
  } else {
    const values = { body, updatedBy: userId, updatedAt: new Date() }
    await getDb()
      .insert(messageTemplates)
      .values({ key: RINCIAN_KEY, ...values })
      .onConflictDoUpdate({ target: messageTemplates.key, set: values })
  }
  revalidatePath("/master-data/pengaturan")
  revalidatePath("/pesanan", "layout")
  return { ok: true, message: "Template Rincian Pesanan disimpan." }
}
