"use client"

import { LoaderCircle } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { DeleteButton } from "@/components/app/delete-button"
import { EditIconButton } from "@/components/app/row-actions"
import { Button } from "@/components/ui/button"
import { deleteShippingArea, saveShippingRates } from "@/features/shipping-fees/actions"
import { type ShippingArea, splitKeywords } from "@/features/shipping-fees/areas"
import { ShippingAreaFormDialog } from "@/features/shipping-fees/components/shipping-area-form-dialog"
import type { ShippingRate } from "@/features/shipping-fees/fee"
import { formatRupiah } from "@/lib/format"

type Column = { id: string; name: string; isActive: boolean }

const key = (optionId: string, area: string) => `${optionId}:${area}`
const thousands = (value: number) => formatRupiah(value).replace(/^Rp\s*/, "")

function initial(rates: ShippingRate[]): Record<string, string> {
  return Object.fromEntries(
    rates.map((rate) => [key(rate.optionId, rate.area), thousands(rate.fee)]),
  )
}

/**
 * Tabel tarif ongkir per wilayah (Owner). Kolom = kategori pengiriman yang diantar (bukan Pick
 * Up / Ekspedisi), baris = wilayah. Sel kosong = belum ada tarif, Admin mengetik ongkir sendiri.
 */
export function ShippingRatesEditor({
  columns,
  areas,
  rates,
  canEdit,
}: {
  columns: Column[]
  areas: ShippingArea[]
  rates: ShippingRate[]
  canEdit: boolean
}) {
  const [saved, setSaved] = useState(() => initial(rates))
  const [cells, setCells] = useState(saved)
  const [pending, startTransition] = useTransition()
  const cellOf = (cell: string) => cells[cell] ?? ""
  const dirty = Object.keys(cells).some((cell) => cellOf(cell) !== (saved[cell] ?? ""))

  if (columns.length === 0) {
    return (
      <p className="px-6 py-8 text-sm text-text-body">
        Belum ada kategori pengiriman yang diantar. Tambahkan kategori di atas dulu.
      </p>
    )
  }

  function save() {
    const payload = columns.flatMap((column) =>
      areas.map((area) => {
        const digits = cellOf(key(column.id, area.id)).replace(/\D/g, "")
        return { optionId: column.id, area: area.id, fee: digits ? Number(digits) : null }
      }),
    )
    startTransition(async () => {
      const result = await saveShippingRates({ rates: payload })
      if (result.ok) {
        setSaved(cells)
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    })
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <caption className="sr-only">Tarif ongkir per wilayah dan kategori pengiriman</caption>
          <thead>
            <tr className="border-b border-border text-left">
              <th scope="col" className="py-3 pr-3 pl-6 font-medium text-text-body">
                Wilayah
              </th>
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  className="px-3 py-3 font-semibold text-text-strong last:pr-6"
                >
                  {column.name}
                  {!column.isActive && (
                    <span className="ml-1 font-normal text-text-body">(nonaktif)</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {areas.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-6 py-8 text-text-body">
                  Belum ada wilayah. Tambahkan wilayah dulu, lalu isi tarifnya.
                </td>
              </tr>
            )}
            {areas.map((area) => (
              <tr
                key={area.id}
                data-testid={`wilayah-${area.name}`}
                className="border-b border-border last:border-0"
              >
                <th scope="row" className="py-2 pr-3 pl-6 text-left font-normal">
                  <span className="flex items-center gap-1">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-text-strong">{area.name}</span>
                      <span className="block text-[12px] text-text-body">
                        {splitKeywords(area.keywords).length} kata kunci
                      </span>
                    </span>
                    {canEdit && (
                      <>
                        <ShippingAreaFormDialog
                          area={area}
                          trigger={<EditIconButton name={area.name} />}
                        />
                        <DeleteButton
                          name={area.name}
                          description="Wilayah dan tarifnya hilang dari tabel dan pilihan di Input Pesanan. Ongkir pesanan lama tetap tersimpan."
                          confirmLabel="Hapus wilayah"
                          remove={() => deleteShippingArea(area.id)}
                        />
                      </>
                    )}
                  </span>
                </th>
                {columns.map((column) => {
                  const cell = key(column.id, area.id)
                  return (
                    <td key={column.id} className="px-3 py-2 last:pr-6">
                      {canEdit ? (
                        <input
                          value={cellOf(cell)}
                          onChange={(event) => {
                            const digits = event.target.value.replace(/\D/g, "")
                            setCells((current) => ({
                              ...current,
                              [cell]: digits ? thousands(Number(digits)) : "",
                            }))
                          }}
                          inputMode="numeric"
                          placeholder="—"
                          maxLength={12}
                          aria-label={`Tarif ${column.name}, ${area.name}`}
                          className="h-10 w-full min-w-[96px] rounded-lg border border-border bg-white px-3 text-right text-text-strong tabular-nums placeholder:text-text-body focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                        />
                      ) : (
                        <span className="block text-right text-text-strong tabular-nums">
                          {cellOf(cell) ? `Rp ${cellOf(cell)}` : "—"}
                        </span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-4">
        <p className="max-w-xl text-[13px] text-text-body">
          Kosong = belum ada tarif; Admin mengetik ongkirnya sendiri. Ongkir di pesanan tetap bisa
          diganti Admin. Pick Up selalu tanpa ongkir.
        </p>
        {canEdit && (
          <Button
            type="button"
            onClick={save}
            disabled={pending || !dirty}
            className="h-11 rounded-lg px-6"
          >
            {pending && <LoaderCircle className="animate-spin" aria-hidden />}
            {pending ? "Menyimpan…" : "Simpan tarif"}
          </Button>
        )}
      </div>
    </>
  )
}
