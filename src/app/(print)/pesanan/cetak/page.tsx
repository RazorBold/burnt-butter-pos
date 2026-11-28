import type { Metadata } from "next"
import { Suspense } from "react"

import { OrderPrintSheet, PrintSkeleton } from "@/features/orders/components/order-print-sheet"
import { PrintToolbar } from "@/features/orders/components/print-toolbar"
import { PRINT_MANY_LIMIT } from "@/features/orders/constants"
import { getOrderDetail } from "@/features/orders/queries"
import { getStoreSettings } from "@/features/settings/queries"
import { requirePageAccess } from "@/lib/auth"

export const metadata: Metadata = { title: { absolute: "Cetak pesanan" } }

/**
 * Cetak banyak pesanan sekaligus (permintaan pemilik toko, Nov 2026): ?no=BB…,BB…, dari pesanan
 * yang dicentang di daftar Pesanan. Satu pesanan satu halaman A4, urut seperti di daftar.
 */
export default function PrintManyPage({ searchParams }: PageProps<"/pesanan/cetak">) {
  return (
    <div className="min-h-full bg-nav-active pb-10 print:bg-white print:pb-0">
      <Suspense fallback={<PrintSkeleton />}>
        <PrintMany searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function PrintMany({ searchParams }: Pick<PageProps<"/pesanan/cetak">, "searchParams">) {
  const user = await requirePageAccess("/pesanan")
  const { no } = await searchParams
  const orderNos = [
    ...new Set(
      (Array.isArray(no) ? no.join(",") : (no ?? ""))
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ].slice(0, PRINT_MANY_LIMIT)

  const [details, store] = await Promise.all([
    Promise.all(orderNos.map((orderNo) => getOrderDetail(orderNo))),
    getStoreSettings(),
  ])
  const orders = details.filter((order) => order !== null)

  if (orders.length === 0) {
    return (
      <div className="mx-auto max-w-[210mm] px-4 py-16 text-center">
        <p className="font-semibold text-brand-ink">Tidak ada pesanan untuk dicetak.</p>
        <p className="mt-1 text-sm text-text-body">
          Pilih pesanan di daftar Pesanan, lalu klik Cetak.
        </p>
      </div>
    )
  }

  return (
    <>
      <PrintToolbar
        backHref="/pesanan"
        backLabel="Kembali ke daftar pesanan"
        note={`${orders.length} pesanan, satu per halaman.`}
      />
      <div className="space-y-6 print:space-y-0">
        {orders.map((order, index) => (
          <OrderPrintSheet
            key={order.id}
            order={order}
            store={store}
            printedBy={user.name}
            className={index < orders.length - 1 ? "print:break-after-page" : undefined}
          />
        ))}
      </div>
    </>
  )
}
