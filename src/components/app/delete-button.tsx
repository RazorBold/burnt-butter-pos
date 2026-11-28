"use client"

import { LoaderCircle, Trash2 } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

/**
 * Tombol hapus merah + dialog konfirmasi untuk baris Master Data. `remove` adalah Server Action
 * yang sudah di-bind dengan id di halaman server, mis. `deleteCourier.bind(null, id)`.
 */
export function DeleteButton({
  name,
  description,
  confirmLabel = "Hapus",
  remove,
}: {
  name: string
  /** Akibat penghapusan, dalam bahasa pengguna. */
  description: string
  confirmLabel?: string
  remove: () => Promise<{ ok: boolean; message: string }>
}) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  function confirm() {
    startTransition(async () => {
      const result = await remove()
      if (result.ok) {
        toast.success(result.message)
        setOpen(false)
      } else toast.error(result.message)
    })
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label={`Hapus ${name}`}
        title={`Hapus ${name}`}
        className="size-9 rounded-lg text-trend-down-fg hover:bg-trend-down"
      >
        <Trash2 className="size-4" aria-hidden />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-0 rounded-2xl bg-card p-6 sm:max-w-[440px] sm:p-8">
          <DialogHeader className="text-left">
            <DialogTitle className="text-2xl font-bold text-brand-ink">Hapus {name}?</DialogTitle>
            <DialogDescription className="text-text-body">{description}</DialogDescription>
          </DialogHeader>
          <div className="mt-6 flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              className="h-11 rounded-lg bg-white px-5"
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={confirm}
              disabled={pending}
              className="h-11 rounded-lg px-5"
            >
              {pending && <LoaderCircle className="animate-spin" aria-hidden />}
              {confirmLabel}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
