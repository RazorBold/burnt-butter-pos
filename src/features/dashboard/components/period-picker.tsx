"use client"

import { DatePicker } from "@/components/app/date-picker"
import { PERIOD_LABEL, PERIODS, type Period } from "@/features/dashboard/period"
import { useUrlFilters } from "@/hooks/use-url-filters"
import { cn } from "@/lib/utils"

/** Tanggal acuan + periode Dashboard (F-10, F-11). Disimpan di URL (?tanggal=&periode=). */
export function PeriodPicker({
  anchor,
  period,
  today,
}: {
  anchor: string
  period: Period
  today: string
}) {
  const { update, pending } = useUrlFilters()

  return (
    <div className={cn("flex flex-wrap items-center gap-3", pending && "opacity-80")}>
      <DatePicker
        label="Tanggal acuan"
        value={anchor}
        max={today}
        withDay
        onChange={(value) => update({ tanggal: value === today ? null : value })}
        className="h-11 min-w-[240px] rounded-xl px-3.5 text-[15px]"
      />
      <div
        role="group"
        aria-label="Periode"
        className="inline-flex rounded-xl border border-border bg-white p-1"
      >
        {PERIODS.map((value) => {
          const selected = value === period
          return (
            <button
              suppressHydrationWarning
              key={value}
              type="button"
              aria-pressed={selected}
              onClick={() => update({ periode: value === "hari" ? null : value })}
              className={cn(
                "h-9 rounded-lg px-4 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                selected ? "bg-brand text-white" : "text-text-strong hover:bg-nav-active",
              )}
            >
              {PERIOD_LABEL[value]}
            </button>
          )
        })}
      </div>
    </div>
  )
}
