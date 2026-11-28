"use client"

import { ArrowDownWideNarrow } from "lucide-react"
import { useId } from "react"

import { useUrlFilters } from "@/hooks/use-url-filters"
import { SORT_LABEL, SORT_ORDERS, type SortOrder } from "@/lib/sort"
import { cn } from "@/lib/utils"

/**
 * Pilihan urutan Terlama / Terbaru (?urut=). Terlama = bawaan, tidak ditulis ke URL. Filter lain
 * dipertahankan; halaman kembali ke 1.
 */
export function SortToggle({ value, className }: { value: SortOrder; className?: string }) {
  const { update, pending } = useUrlFilters()
  const labelId = useId()
  return (
    <div className={cn("flex items-center gap-2", pending && "opacity-80", className)}>
      <span id={labelId} className="flex items-center gap-1 text-[13px] font-medium text-text-body">
        <ArrowDownWideNarrow className="size-4" aria-hidden />
        Urutan
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex gap-0.5 rounded-lg border border-border bg-white p-0.5"
      >
        {SORT_ORDERS.map((option) => {
          const active = option === value
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => update({ urut: option === "terbaru" ? "terbaru" : null })}
              className={cn(
                "h-8 shrink-0 rounded-md px-3 text-[13px] font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                active ? "bg-brand text-white" : "text-text-strong hover:bg-nav-active",
              )}
            >
              {SORT_LABEL[option]}
            </button>
          )
        })}
      </div>
    </div>
  )
}
