import { describe, expect, it } from "vitest"

import { packingPrintBatches, packingPrintHref } from "./print"

const orderNos = (count: number) => Array.from({ length: count }, (_, index) => `BB${index + 1}`)
const listed = (href: string) =>
  new URL(href, "http://localhost").searchParams.get("no")!.split(",")

describe("cetak resi Packaging", () => {
  it("tautan satu pesanan", () => {
    expect(packingPrintHref(["BB261217001"])).toBe("/packaging/cetak?no=BB261217001")
  })

  it("kolom kosong tanpa tautan; sampai 50 cukup satu tautan", () => {
    expect(packingPrintBatches([])).toEqual([])
    const batches = packingPrintBatches(orderNos(50))
    expect(batches.map((batch) => batch.label)).toEqual(["Cetak semua resi"])
    expect(listed(batches[0].href)).toEqual(orderNos(50))
  })

  it("lebih dari 50 dibagi, semua pesanan ikut dan urut", () => {
    const batches = packingPrintBatches(orderNos(69))
    expect(batches.map((batch) => batch.label)).toEqual(["Cetak resi 1–50", "Cetak resi 51–69"])
    expect(batches.flatMap((batch) => listed(batch.href))).toEqual(orderNos(69))
  })
})
