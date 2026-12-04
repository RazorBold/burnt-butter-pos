"use client"

import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Field, FlagNote } from "@/features/orders/components/order-fields"
import { selectedOption, type ShippingOptionChoice } from "@/features/shipping-options/options"
import {
  type FeeData,
  type FeeResult,
  rateFor,
  resolveShippingFee,
} from "@/features/shipping-fees/fee"
import { formatRupiah } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ShippingMethod } from "@/lib/wa-parser"

type FeeDraft = {
  shippingMethod: ShippingMethod | ""
  shippingOptionId: string
  area: string
  address: string
  shippingFee: string
}

/** Ongkir yang berlaku untuk draf ini (sama dengan hitungan server saat disimpan). */
export function draftShippingFee(
  draft: FeeDraft,
  options: readonly ShippingOptionChoice[],
  fees: FeeData,
): FeeResult & { optionName: string | null } {
  const option = selectedOption(options, draft.shippingMethod, draft.shippingOptionId)
  return {
    ...resolveShippingFee(
      {
        flow: draft.shippingMethod,
        optionId: option?.id,
        area: draft.area,
        address: draft.address,
        typedFee: draft.shippingFee,
      },
      fees.rates,
      fees.areas,
    ),
    optionName: option?.name ?? null,
  }
}

const thousands = (value: number) => formatRupiah(value).replace(/^Rp\s*/, "")

/**
 * Wilayah ongkir + Ongkir (Des 2026). Wilayah ditebak dari alamat sampai Admin memilih sendiri;
 * ongkir terisi dari tarif Master Data dan boleh diganti (dikosongkan = kembali ke tarif).
 */
export function ShippingFeeFields({
  draft,
  options,
  fees,
  onChange,
}: {
  draft: FeeDraft
  options: readonly ShippingOptionChoice[]
  fees: FeeData
  onChange: (patch: { area?: string; shippingFee?: string }) => void
}) {
  if (!draft.shippingMethod) return null
  if (draft.shippingMethod === "pick_up") {
    return <p className="text-sm text-text-body">Pick Up: tanpa ongkir.</p>
  }

  const option = selectedOption(options, draft.shippingMethod, draft.shippingOptionId)
  const result = draftShippingFee(draft, options, fees)
  const tariff = rateFor(fees.rates, option?.id, result.area)
  const areaName = (id: string | null) => fees.areas.find((area) => area.id === id)?.name ?? ""
  const guessed = draft.area === "" && result.area !== null
  const areaFlag =
    result.area === null
      ? "Wilayah tidak terbaca dari alamat. Pilih wilayahnya, atau ketik ongkir bila di luar daftar."
      : undefined

  let feeHint: string
  if (result.source === "tariff") {
    feeHint = `Tarif ${result.optionName} · ${areaName(result.area)}. Boleh diganti.`
  } else if (result.source === "manual") {
    feeHint =
      tariff !== null
        ? `Diketik manual. Kosongkan untuk memakai tarif (${formatRupiah(tariff)}).`
        : "Diketik manual."
  } else {
    feeHint = result.area
      ? `Belum ada tarif ${result.optionName ?? ""} untuk ${areaName(result.area)}. Ketik ongkirnya.`
      : "Ketik ongkirnya, atau pilih wilayah supaya terisi dari tarif."
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div id="field-area" className="scroll-mt-28 space-y-1.5">
        <Label htmlFor="order-area" className="text-text-strong">
          Wilayah ongkir
        </Label>
        <Select value={result.area ?? ""} onValueChange={(value) => onChange({ area: value })}>
          <SelectTrigger
            id="order-area"
            aria-describedby={areaFlag ? "area-flag" : guessed ? "area-hint" : undefined}
            className={cn("h-11! w-full rounded-lg bg-white", areaFlag && "border-[#d9a441]")}
          >
            <SelectValue placeholder="Pilih wilayah" />
          </SelectTrigger>
          <SelectContent>
            {fees.areas.map((area) => (
              <SelectItem key={area.id} value={area.id}>
                {area.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {areaFlag ? (
          <FlagNote id="area-flag">{areaFlag}</FlagNote>
        ) : (
          guessed && (
            <p id="area-hint" className="text-[13px] text-text-body">
              Ditebak dari alamat. Ganti bila kurang tepat.
            </p>
          )
        )}
      </div>
      <Field id="shippingFee" label="Ongkir (Rp)" hint={feeHint}>
        <Input
          value={
            draft.shippingFee !== ""
              ? draft.shippingFee
              : result.source === "tariff"
                ? thousands(result.fee)
                : ""
          }
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "")
            onChange({ shippingFee: digits ? thousands(Number(digits)) : "" })
          }}
          inputMode="numeric"
          placeholder="0"
          maxLength={12}
          className="tabular-nums"
        />
      </Field>
    </div>
  )
}
