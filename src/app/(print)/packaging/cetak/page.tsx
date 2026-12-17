import type { Metadata } from "next"
import { Suspense } from "react"

import { PrintSkeleton } from "@/features/orders/components/order-print-sheet"
import { PrintMany } from "@/features/orders/components/print-many"

export const metadata: Metadata = { title: { absolute: "Cetak resi" } }

/**
 * Cetak resi dari Packaging (permintaan tim packing, Des 2026): lembar yang sama dengan menu
 * Pesanan, tapi memakai akses Packaging supaya tim packing tidak perlu akun Admin.
 */
export default function PrintPackingPage({ searchParams }: PageProps<"/packaging/cetak">) {
  return (
    <div className="min-h-full bg-nav-active pb-10 print:bg-white print:pb-0">
      <Suspense fallback={<PrintSkeleton />}>
        <PrintMany
          searchParams={searchParams}
          section="/packaging"
          backLabel="Kembali ke Packaging"
          emptyHint="Klik Cetak resi di kartu pesanan pada menu Packaging."
        />
      </Suspense>
    </div>
  )
}
