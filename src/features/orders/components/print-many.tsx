import { OrderPrintSheet } from "@/features/orders/components/order-print-sheet"
import { PrintToolbar } from "@/features/orders/components/print-toolbar"
import { PRINT_MANY_LIMIT } from "@/features/orders/constants"
import { getOrderDetail } from "@/features/orders/queries"
import { getStoreSettings } from "@/features/settings/queries"
import { requirePageAccess } from "@/lib/auth"

/**
 * Lembar cetak untuk ?no=BB…,BB… (satu pesanan satu halaman A4), dipakai menu Pesanan dan
 * Packaging. `section` menentukan role yang boleh mencetak dan tujuan tombol Kembali.
 */
export async function PrintMany({
  searchParams,
  section,
  backLabel,
  emptyHint,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
  section: "/pesanan" | "/packaging"
  backLabel: string
  emptyHint: string
}) {
  const user = await requirePageAccess(section)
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
        <p className="mt-1 text-sm text-text-body">{emptyHint}</p>
      </div>
    )
  }

  return (
    <>
      <PrintToolbar
        backHref={section}
        backLabel={backLabel}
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
