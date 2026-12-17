import type { Metadata } from "next"
import { Suspense } from "react"

import { PrintSkeleton } from "@/features/orders/components/order-print-sheet"
import { PrintMany } from "@/features/orders/components/print-many"

export const metadata: Metadata = { title: { absolute: "Cetak pesanan" } }

/**
 * Cetak banyak pesanan sekaligus (permintaan pemilik toko, Nov 2026): ?no=BB…,BB…, dari pesanan
 * yang dicentang di daftar Pesanan. Satu pesanan satu halaman A4, urut seperti di daftar.
 */
export default function PrintManyPage({ searchParams }: PageProps<"/pesanan/cetak">) {
  return (
    <div className="min-h-full bg-nav-active pb-10 print:bg-white print:pb-0">
      <Suspense fallback={<PrintSkeleton />}>
        <PrintMany
          searchParams={searchParams}
          section="/pesanan"
          backLabel="Kembali ke daftar pesanan"
          emptyHint="Pilih pesanan di daftar Pesanan, lalu klik Cetak."
        />
      </Suspense>
    </div>
  )
}
