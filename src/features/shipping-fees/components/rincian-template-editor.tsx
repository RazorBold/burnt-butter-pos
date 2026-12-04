"use client"

import { CircleAlert, CircleCheck, LoaderCircle, RotateCcw } from "lucide-react"
import { useId, useMemo, useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { saveRincianTemplate } from "@/features/shipping-fees/actions"
import {
  checkRincian,
  DEFAULT_RINCIAN_TEMPLATE,
  RINCIAN_SAMPLE,
  RINCIAN_TOKENS,
  renderRincian,
} from "@/features/shipping-fees/rincian"
import { normalizeTemplateBody, TEMPLATE_MAX_LENGTH } from "@/features/templates/render"

/**
 * Editor template Rincian Pesanan (Owner, Des 2026): tagihan yang disalin Admin dari detail
 * pesanan. Rekening dan kalimat bebas diubah; angka diisi lewat penanda.
 */
export function RincianTemplateEditor({
  body,
  custom,
  lastSaved,
}: {
  body: string
  custom: boolean
  lastSaved: string | null
}) {
  const id = useId()
  const textarea = useRef<HTMLTextAreaElement>(null)
  const [saved, setSaved] = useState(body)
  const [draft, setDraft] = useState(body)
  const [serverProblems, setServerProblems] = useState<string[]>([])
  const [pending, startTransition] = useTransition()
  const preview = useMemo(() => renderRincian(draft, RINCIAN_SAMPLE).text, [draft])
  const problems = useMemo(() => checkRincian(draft), [draft])
  const shownProblems = serverProblems.length > 0 ? serverProblems : problems
  const dirty = normalizeTemplateBody(draft) !== normalizeTemplateBody(saved)

  function change(value: string) {
    setDraft(value)
    setServerProblems([])
  }

  function insert(token: string) {
    const element = textarea.current
    if (!element) return change(`${draft}\n${token}`)
    const start = element.selectionStart
    const end = element.selectionEnd
    change(draft.slice(0, start) + token + draft.slice(end))
    requestAnimationFrame(() => {
      element.focus()
      element.setSelectionRange(start + token.length, start + token.length)
    })
  }

  function save() {
    startTransition(async () => {
      const result = await saveRincianTemplate({ body: draft })
      if (result.ok) {
        const normalized = normalizeTemplateBody(draft)
        setSaved(normalized)
        setDraft(normalized)
        toast.success(result.message)
      } else {
        setServerProblems(result.problems ?? [])
        toast.error(result.message)
      }
    })
  }

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-2xl border border-border bg-card">
      <div className="border-b border-border p-5 sm:p-6">
        <h2 id={`${id}-title`} className="text-xl font-bold text-brand-ink">
          Template Rincian Pesanan
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-text-body">
          Tagihan yang disalin Admin lewat tombol Rincian Pesanan di detail pesanan: daftar menu dan
          harga, ongkir, total, dan rekening pembayaran.
        </p>
      </div>

      <div className="grid gap-6 p-5 sm:p-6 xl:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Label htmlFor={`${id}-body`} className="text-text-strong">
              Isi template
            </Label>
            <span className="text-[13px] text-text-body">
              {custom ? "Sudah diubah Owner" : "Template bawaan"}
              {dirty && " · belum disimpan"}
            </span>
          </div>
          <div
            role="group"
            aria-label="Sisipkan penanda"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="text-xs font-medium text-text-body">Sisipkan:</span>
            {RINCIAN_TOKENS.map((token) => (
              <button
                key={token}
                type="button"
                onClick={() => insert(token)}
                className="rounded border border-border bg-white px-2 py-1 font-mono text-xs text-brand-ink transition-colors hover:bg-nav-active focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {token}
              </button>
            ))}
          </div>
          <Textarea
            ref={textarea}
            id={`${id}-body`}
            value={draft}
            onChange={(event) => change(event.target.value)}
            rows={18}
            maxLength={TEMPLATE_MAX_LENGTH}
            spellCheck={false}
            aria-describedby={`${id}-help ${id}-check`}
            className="min-h-[320px] rounded-lg bg-white font-mono text-[13px] leading-relaxed"
          />
          <p id={`${id}-help`} className="text-[13px] text-text-body">
            <code className="font-mono">{"{MENU}"}</code> = daftar menu dengan jumlah dan harga.{" "}
            <code className="font-mono">{"{SUBTOTAL}"}</code> = total harga menu.{" "}
            <code className="font-mono">{"{PENGIRIMAN}"}</code> = kategori pengiriman.{" "}
            <code className="font-mono">{"{ONGKIR}"}</code> dan{" "}
            <code className="font-mono">{"{TOTAL}"}</code> = ongkir dan total tagihan.
          </p>
        </div>

        <div className="min-w-0 space-y-3">
          <h3 className="text-sm font-medium text-text-strong">Pratinjau (contoh pesanan)</h3>
          <pre
            data-testid="rincian-preview"
            tabIndex={0}
            aria-label="Pratinjau rincian pesanan"
            className="max-h-[420px] overflow-auto rounded-lg border border-border bg-white p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-text-strong focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {preview}
          </pre>
          <div id={`${id}-check`} role="status">
            {shownProblems.length === 0 ? (
              <p className="flex items-start gap-2 rounded-lg bg-status-siap px-3.5 py-2.5 text-sm text-status-siap-fg">
                <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                Siap dipakai.
              </p>
            ) : (
              <div className="rounded-lg bg-trend-down px-3.5 py-2.5 text-sm text-trend-down-fg">
                <p className="flex items-center gap-2 font-semibold">
                  <CircleAlert className="size-4 shrink-0" aria-hidden />
                  Perlu diperbaiki sebelum disimpan
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-9">
                  {shownProblems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 sm:px-6">
        <p className="text-[13px] text-text-body">{lastSaved ?? "Belum pernah diubah."}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => change(DEFAULT_RINCIAN_TEMPLATE)}
            disabled={
              normalizeTemplateBody(draft) === normalizeTemplateBody(DEFAULT_RINCIAN_TEMPLATE)
            }
            className="h-11 rounded-lg bg-white px-5"
          >
            <RotateCcw aria-hidden />
            Pakai template bawaan
          </Button>
          <Button
            type="button"
            onClick={save}
            disabled={pending || !dirty || problems.length > 0}
            className="h-11 rounded-lg px-6"
          >
            {pending && <LoaderCircle className="animate-spin" aria-hidden />}
            {pending ? "Menyimpan…" : "Simpan template"}
          </Button>
        </div>
      </div>
    </section>
  )
}
