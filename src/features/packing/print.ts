import { PRINT_MANY_LIMIT } from "@/features/orders/constants"

/** Halaman cetak resi Packaging untuk satu atau beberapa pesanan. */
export function packingPrintHref(orderNos: string[]): string {
  return `/packaging/cetak?no=${encodeURIComponent(orderNos.join(","))}`
}

/**
 * Tautan "Cetak semua" satu kolom. Lebih dari batas sekali cetak = dibagi beberapa tautan
 * ("Cetak 1–50", "Cetak 51–69") supaya tidak ada pesanan yang diam-diam terlewat.
 */
export function packingPrintBatches(orderNos: string[]): { label: string; href: string }[] {
  if (orderNos.length <= PRINT_MANY_LIMIT) {
    return orderNos.length === 0
      ? []
      : [{ label: "Cetak semua resi", href: packingPrintHref(orderNos) }]
  }
  const batches = []
  for (let start = 0; start < orderNos.length; start += PRINT_MANY_LIMIT) {
    const part = orderNos.slice(start, start + PRINT_MANY_LIMIT)
    batches.push({
      label: `Cetak resi ${start + 1}–${start + part.length}`,
      href: packingPrintHref(part),
    })
  }
  return batches
}
