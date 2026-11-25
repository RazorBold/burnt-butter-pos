"use client"

import { format, parseISO } from "date-fns"
import { id as dateFnsId } from "date-fns/locale"
import { CalendarDays } from "lucide-react"
import { useState } from "react"
import { id as localeId } from "react-day-picker/locale"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

const toIso = (date: Date) => format(date, "yyyy-MM-dd")

/**
 * Pilih satu tanggal. Pengganti `<input type="date">`, yang formatnya mengikuti bahasa browser
 * (Chrome bahasa Inggris menampilkan 11/25/2026): tombol ini selalu DD/MM/YYYY (permintaan
 * pemilik toko, Nov 2026), lalu kalender saat diklik. Nilai "YYYY-MM-DD" (tanggal WIB) atau "".
 */
export function DatePicker({
  value,
  onChange,
  label,
  min,
  max,
  withDay = false,
  placeholder = "Pilih tanggal",
  className,
  id,
  "aria-describedby": describedBy,
}: {
  value: string
  onChange: (value: string) => void
  /** Nama untuk pembaca layar, mis. "Tanggal kirim". */
  label: string
  min?: string
  max?: string
  /** Tampilkan nama hari: "Rabu, 25/11/2026". */
  withDay?: boolean
  placeholder?: string
  className?: string
  id?: string
  "aria-describedby"?: string
}) {
  const [open, setOpen] = useState(false)
  const selected = value ? parseISO(value) : undefined
  const shown = selected
    ? format(selected, withDay ? "EEEE, dd/MM/yyyy" : "dd/MM/yyyy", { locale: dateFnsId })
    : null

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          data-date-picker=""
          aria-label={`${label}: ${shown ?? "belum dipilih"}`}
          aria-describedby={describedBy}
          className={cn(
            "h-10 justify-start gap-2.5 rounded-lg bg-white px-3 font-normal text-text-strong tabular-nums",
            className,
          )}
        >
          <CalendarDays className="size-[18px] shrink-0 text-brand-ink" aria-hidden />
          <span className={cn(!shown && "text-text-body")}>{shown ?? placeholder}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto rounded-xl p-2">
        <Calendar
          mode="single"
          locale={localeId}
          selected={selected}
          defaultMonth={selected ?? (min ? parseISO(min) : undefined)}
          disabled={[
            ...(min ? [{ before: parseISO(min) }] : []),
            ...(max ? [{ after: parseISO(max) }] : []),
          ]}
          onSelect={(date) => {
            if (!date) return
            onChange(toIso(date))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
