"use client"

import { CircleAlert, LoaderCircle } from "lucide-react"
import { type ReactNode, useEffect, useId, useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { type AreaFormState, saveShippingArea } from "@/features/shipping-fees/actions"
import type { ShippingArea } from "@/features/shipping-fees/areas"
import { useActionForm } from "@/hooks/use-action-form"
import { useFieldErrors } from "@/hooks/use-field-errors"

/** Tambah / ubah wilayah ongkir (Owner): nama + kata kunci untuk menebak dari alamat. */
export function ShippingAreaFormDialog({
  area,
  trigger,
}: {
  area?: ShippingArea
  trigger: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState(0)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setSession((value) => value + 1)
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="gap-0 rounded-2xl bg-card p-6 sm:max-w-[560px] sm:p-8">
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl font-bold text-brand-ink">
            {area ? "Ubah wilayah" : "Tambah wilayah"}
          </DialogTitle>
          <DialogDescription className="text-text-body">
            Wilayah tampil sebagai baris di tabel tarif dan pilihan Wilayah ongkir di Input Pesanan.
          </DialogDescription>
        </DialogHeader>
        <AreaForm key={session} area={area} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function AreaForm({ area, onSaved }: { area?: ShippingArea; onSaved: () => void }) {
  const { state, pending, onSubmit } = useActionForm<AreaFormState>(saveShippingArea, {})
  const { errors, hasErrors, onFormChange } = useFieldErrors(state)
  const id = useId()
  const handled = useRef<AreaFormState | null>(null)

  useEffect(() => {
    if (!state.ok || handled.current === state) return
    handled.current = state
    toast.success(state.message)
    onSaved()
  }, [state, onSaved])

  return (
    <form onSubmit={onSubmit} onChange={onFormChange} className="mt-6 space-y-5" noValidate>
      {area && <input type="hidden" name="id" value={area.id} />}

      <div className="space-y-1.5">
        <Label htmlFor={`${id}-name`} className="text-text-strong">
          Nama wilayah
        </Label>
        <Input
          id={`${id}-name`}
          name="name"
          defaultValue={area?.name}
          placeholder="Contoh: Jakarta Selatan, Tangerang Selatan, Bandung"
          maxLength={40}
          required
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? `${id}-name-error` : undefined}
          className="h-11 rounded-lg bg-white"
        />
        {errors.name && (
          <p id={`${id}-name-error`} className="text-sm text-trend-down-fg">
            {errors.name}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${id}-keywords`} className="text-text-strong">
          Kata kunci di alamat <span className="font-normal text-text-body">(opsional)</span>
        </Label>
        <Textarea
          id={`${id}-keywords`}
          name="keywords"
          defaultValue={area?.keywords}
          placeholder="Contoh: kemang, pondok indah, kebayoran, jaksel, 12"
          rows={5}
          maxLength={2000}
          aria-invalid={Boolean(errors.keywords)}
          aria-describedby={`${id}-keywords-help`}
          className="rounded-lg bg-white text-sm"
        />
        <p id={`${id}-keywords-help`} className="text-[13px] text-text-body">
          Pisahkan dengan koma. Nama kecamatan, kelurahan, perumahan, atau singkatan yang sering
          ditulis customer. Angka = awalan kode pos (12 untuk 12xxx). Nama wilayah sendiri sudah
          otomatis dikenali.
        </p>
        {errors.keywords && <p className="text-sm text-trend-down-fg">{errors.keywords}</p>}
      </div>

      {state.message && !state.ok && (!state.errors || hasErrors) && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-trend-down px-3 py-2.5 text-sm text-trend-down-fg"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {state.message}
        </p>
      )}

      <div className="flex justify-end pt-1">
        <Button type="submit" disabled={pending} className="h-11 rounded-lg px-6">
          {pending && <LoaderCircle className="animate-spin" aria-hidden />}
          {pending ? "Menyimpan…" : area ? "Simpan perubahan" : "Tambah wilayah"}
        </Button>
      </div>
    </form>
  )
}
