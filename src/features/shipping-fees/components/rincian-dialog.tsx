"use client"

import { Check, Copy, ReceiptText } from "lucide-react"
import { useState } from "react"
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
import { cn } from "@/lib/utils"

/**
 * Tombol "Rincian Pesanan" di detail pesanan (Des 2026): popup berisi tagihan (menu, ongkir,
 * total, rekening) siap disalin ke WhatsApp customer. Teks sudah diisi di server.
 */
export function RincianDialog({
  orderNo,
  text,
  className,
}: {
  orderNo: string
  text: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast.success("Rincian disalin. Tempel di chat WhatsApp customer.")
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Gagal menyalin. Blok teksnya lalu salin manual.")
    }
  }

  return (
    <Dialog onOpenChange={(open) => open || setCopied(false)}>
      <DialogTrigger asChild>
        <Button variant="outline" className={cn("h-12 rounded-lg bg-white px-4", className)}>
          <ReceiptText aria-hidden />
          Rincian Pesanan
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Rincian Pesanan {orderNo}</DialogTitle>
          <DialogDescription>
            Salin lalu kirim ke customer. Formatnya diatur Owner di Master Data › Pengaturan.
          </DialogDescription>
        </DialogHeader>
        <pre
          data-testid="rincian-text"
          tabIndex={0}
          aria-label={`Rincian pesanan ${orderNo}`}
          className="max-h-[55vh] overflow-auto rounded-lg border border-border bg-white p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-text-strong focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {text}
        </pre>
        <Button type="button" onClick={copy} className="h-11 rounded-lg px-5">
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? "Tersalin" : "Salin rincian"}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
