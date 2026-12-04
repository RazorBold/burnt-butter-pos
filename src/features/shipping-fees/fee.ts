// Ongkir pesanan (Des 2026): dari tarif per kategori pengiriman + wilayah (Master Data), atau
// diketik Admin. Murni supaya form (pratinjau) dan server (simpan) menghitung dengan cara sama.

import type { ShippingMethod } from "@/lib/wa-parser"

import { guessArea, type ShippingArea } from "./areas"

/** Data Master Data untuk menghitung ongkir di form: tarif + wilayah. */
export type FeeData = { rates: ShippingRate[]; areas: ShippingArea[] }

/** `area` = id wilayah (shipping_areas). */
export type ShippingRate = { optionId: string; area: string; fee: number }

export type FeeSource =
  /** Pick Up: tanpa ongkir. */
  | "pick_up"
  /** Diketik Admin. */
  | "manual"
  /** Dari tabel tarif. */
  | "tariff"
  /** Belum ada tarif untuk kategori + wilayah ini, dan belum diketik (ongkir 0). */
  | "none"

export type FeeInput = {
  flow: ShippingMethod | ""
  /** Kategori pengiriman terpilih (sudah di-resolve ke bawaan alurnya). */
  optionId: string | null | undefined
  /** Wilayah yang dipilih Admin; kosong = ditebak dari alamat. */
  area: string
  address: string
  /** Ongkir seperti diketik ("46.000"); kosong = pakai tarif. */
  typedFee: string
}

/** `area` = id wilayah yang dipakai. */
export type FeeResult = { fee: number; source: FeeSource; area: string | null }

/** "Rp 46.000" → 46000. Tanpa angka → null. */
export function parseFee(text: string): number | null {
  const digits = text.replace(/\D/g, "")
  return digits ? Number(digits) : null
}

/** Wilayah yang dipakai: pilihan Admin, atau tebakan dari alamat. */
export function effectiveArea(
  area: string,
  address: string,
  areas: readonly ShippingArea[],
): string | null {
  return areas.some((item) => item.id === area) ? area : guessArea(address, areas)
}

export function rateFor(
  rates: readonly ShippingRate[],
  optionId: string | null | undefined,
  area: string | null,
): number | null {
  if (!optionId || !area) return null
  return rates.find((rate) => rate.optionId === optionId && rate.area === area)?.fee ?? null
}

export function resolveShippingFee(
  input: FeeInput,
  rates: readonly ShippingRate[],
  areas: readonly ShippingArea[],
): FeeResult {
  const area = input.flow === "pick_up" ? null : effectiveArea(input.area, input.address, areas)
  if (input.flow === "pick_up") return { fee: 0, source: "pick_up", area }
  const typed = parseFee(input.typedFee)
  if (typed !== null) return { fee: typed, source: "manual", area }
  const tariff = rateFor(rates, input.optionId, area)
  return tariff === null
    ? { fee: 0, source: "none", area }
    : { fee: tariff, source: "tariff", area }
}
