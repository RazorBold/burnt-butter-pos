import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { OrderPrintSheet, PrintSkeleton } from "@/features/orders/components/order-print-sheet"
import { PrintToolbar } from "@/features/orders/components/print-toolbar"
import { getOrderDetail } from "@/features/orders/queries"
import { getStoreSettings } from "@/features/settings/queries"
import { requirePageAccess } from "@/lib/auth"

export async function generateMetadata({
  params,
}: PageProps<"/pesanan/[orderNo]/cetak">): Promise<Metadata> {
  const { orderNo } = await params
  // Judul tab = nama file bawaan saat "Simpan sebagai PDF".
  return { title: { absolute: `Pesanan ${decodeURIComponent(orderNo)}` } }
}

/**
 * Cetak / PDF Detail Pesanan (permintaan pemilik toko, 14 Nov 2026): A4 lengkap dengan harga.
 * Di luar layout aplikasi (tanpa sidebar), dialog print langsung terbuka.
 */
export default function PrintOrderPage({ params }: PageProps<"/pesanan/[orderNo]/cetak">) {
  return (
    <div className="min-h-full bg-nav-active pb-10 print:bg-white print:pb-0">
      <Suspense fallback={<PrintSkeleton />}>
        <PrintOrder params={params} />
      </Suspense>
    </div>
  )
}

async function PrintOrder({ params }: Pick<PageProps<"/pesanan/[orderNo]/cetak">, "params">) {
  const user = await requirePageAccess("/pesanan")
  const { orderNo } = await params
  const [order, store] = await Promise.all([
    getOrderDetail(decodeURIComponent(orderNo)),
    getStoreSettings(),
  ])
  if (!order) notFound()

  return (
    <>
      <PrintToolbar backHref={`/pesanan/${order.orderNo}`} />
      <OrderPrintSheet order={order} store={store} printedBy={user.name} />
    </>
  )
}
