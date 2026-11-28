// Urutan daftar Terlama / Terbaru (?urut=terbaru) untuk Pesanan, Pembayaran, Produksi, dan
// Packaging (permintaan pemilik toko, Nov 2026). Bawaan Terlama: antrean kerja, yang masuk
// duluan di atas. Murni supaya bisa diuji dan dipakai di klien.

export const SORT_ORDERS = ["terlama", "terbaru"] as const
export type SortOrder = (typeof SORT_ORDERS)[number]

export const SORT_LABEL: Record<SortOrder, string> = { terlama: "Terlama", terbaru: "Terbaru" }

type Params = Record<string, string | string[] | undefined>

export function parseSortOrder(params: Params): SortOrder {
  const value = Array.isArray(params.urut) ? params.urut[0] : params.urut
  return value === "terbaru" ? "terbaru" : "terlama"
}

/** Nilai ?urut= di URL: kosong untuk bawaan (Terlama). */
export function sortParam(sort: SortOrder): string | undefined {
  return sort === "terbaru" ? "terbaru" : undefined
}

/** Balik daftar yang sudah urut terlama dulu bila diminta terbaru dulu. */
export function applySort<T>(rows: readonly T[], sort: SortOrder): T[] {
  return sort === "terbaru" ? [...rows].reverse() : [...rows]
}
