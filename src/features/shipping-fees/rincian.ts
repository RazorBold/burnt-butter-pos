// Template "Rincian Pesanan" (Des 2026): tagihan yang disalin Admin dari detail pesanan lalu
// dikirim ke customer lewat WhatsApp. Isinya diedit Owner di Master Data › Pengaturan.
// Penanda: {MENU} daftar menu + harga, {SUBTOTAL}, {PENGIRIMAN}, {ONGKIR}, {TOTAL}.

import { formatRupiah } from "@/lib/format"

export const RINCIAN_KEY = "rincian"

export const DEFAULT_RINCIAN_TEMPLATE = `#RincianPesanan

{MENU}

Subtotal Produk: {SUBTOTAL}
Tipe Pengiriman: {PENGIRIMAN}
Ongkir: {ONGKIR}

TOTAL TAGIHAN: {TOTAL}

Informasi Pembayaran
Bank: BCA
No. Rekening: 3103501888
Atas Nama: Astrid Padmanita Komala`

export const RINCIAN_TOKENS = ["{MENU}", "{SUBTOTAL}", "{PENGIRIMAN}", "{ONGKIR}", "{TOTAL}"]

export type RincianData = {
  items: {
    menuName: string
    size: "large" | "regular" | "single"
    qty: number
    unitPrice: number
    subtotal: number
  }[]
  /** Nama kategori pengiriman, mis. "Instant Prioritas". */
  shippingName: string
  shippingFee: number
  total: number
}

const SIZE = { large: " Large", regular: " Regular", single: "" } as const

/** "Rp225.000", seperti ditulis toko di WhatsApp (tanpa spasi). */
const rp = (amount: number) => formatRupiah(amount).replace(/\s/g, "")

/** Contoh pesanan untuk pratinjau di editor template. */
export const RINCIAN_SAMPLE: RincianData = {
  items: [
    { menuName: "Classico Red", size: "large", qty: 4, unitPrice: 225_000, subtotal: 900_000 },
    { menuName: "Mac n Joy", size: "large", qty: 1, unitPrice: 240_000, subtotal: 240_000 },
  ],
  shippingName: "Instant Prioritas",
  shippingFee: 50_000,
  total: 1_190_000,
}

const PLACEHOLDER = /\{\s*([A-Za-z]+)\s*\}/g

/** Isi template rincian. `problems`: penanda yang tidak dikenal (dibiarkan apa adanya). */
export function renderRincian(
  body: string,
  data: RincianData,
): { text: string; problems: string[] } {
  const problems: string[] = []
  const itemsTotal = data.items.reduce((sum, item) => sum + item.subtotal, 0)
  const values: Record<string, string> = {
    MENU: data.items
      .map(
        (item, index) =>
          `${index + 1}. ${item.menuName}${SIZE[item.size]} (${item.qty} × ${rp(item.unitPrice)}) : ${rp(item.subtotal)}`,
      )
      .join("\n"),
    SUBTOTAL: rp(itemsTotal),
    PENGIRIMAN: data.shippingName,
    ONGKIR: rp(data.shippingFee),
    TOTAL: rp(data.total),
  }
  const text = body.replace(PLACEHOLDER, (whole, name: string) => {
    const value = values[name.toUpperCase()]
    if (value !== undefined) return value
    problems.push(`Penanda ${whole} tidak dikenal. Pakai ${RINCIAN_TOKENS.join(", ")}.`)
    return whole
  })
  return { text, problems: [...new Set(problems)] }
}

/** Cek sebelum disimpan Owner. */
export function checkRincian(body: string): string[] {
  if (!body.trim()) return ["Template tidak boleh kosong."]
  const problems = renderRincian(body, RINCIAN_SAMPLE).problems
  if (!/\{\s*menu\s*\}/i.test(body)) problems.push("Tambahkan {MENU} supaya daftar menu terisi.")
  if (!/\{\s*total\s*\}/i.test(body))
    problems.push("Tambahkan {TOTAL} supaya total tagihan terisi.")
  return problems
}
