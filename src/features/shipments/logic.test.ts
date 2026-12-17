import { describe, expect, it } from "vitest"

import {
  canSetTrackingLink,
  nextShipmentAction,
  normalizeTrackingUrl,
  parseShipmentFilters,
  stateOf,
  tabOf,
} from "./logic"

describe("tabOf", () => {
  it("Perlu Dikirim, Dalam Perjalanan, Selesai", () => {
    expect(tabOf(stateOf(null))).toBe("perlu")
    expect(tabOf("menunggu_kurir")).toBe("perlu")
    expect(tabOf("siap_diambil")).toBe("perlu")
    expect(tabOf("dalam_perjalanan")).toBe("jalan")
    expect(tabOf("dikirim")).toBe("jalan")
    expect(tabOf("selesai")).toBe("selesai")
  })
})

describe("nextShipmentAction", () => {
  it("sudah dimasak tapi belum di-packing: belum bisa dikirim", () => {
    expect(
      nextShipmentAction({ method: "instant", orderStatus: "siap_packing", hasCourier: false }),
    ).toMatchObject({ kind: "blocked", reason: "Pesanan belum di-packing (lihat menu Packaging)." })
  })

  it("belum selesai dimasak: belum bisa dikirim", () => {
    expect(
      nextShipmentAction({ method: "instant", orderStatus: "diproses", hasCourier: false }),
    ).toMatchObject({ kind: "blocked" })
  })

  it("Kurir Internal butuh kurir sebelum dikirim", () => {
    expect(
      nextShipmentAction({
        method: "kurir_internal",
        orderStatus: "siap_kirim",
        hasCourier: false,
      }),
    ).toMatchObject({ kind: "blocked", reason: "Pilih kurir dulu lewat Ubah Kurir / Jadwal." })
    expect(
      nextShipmentAction({ method: "kurir_internal", orderStatus: "siap_kirim", hasCourier: true }),
    ).toEqual({ kind: "advance", target: "dikirim", label: "Tandai Dikirim" })
  })

  it("Instant langsung dikirim; Pick Up langsung selesai; lalu Tandai Selesai", () => {
    expect(
      nextShipmentAction({ method: "instant", orderStatus: "siap_kirim", hasCourier: false }),
    ).toMatchObject({ target: "dikirim" })
    expect(
      nextShipmentAction({ method: "pick_up", orderStatus: "siap_kirim", hasCourier: false }),
    ).toEqual({ kind: "advance", target: "selesai", label: "Sudah Diambil" })
    expect(
      nextShipmentAction({ method: "instant", orderStatus: "dikirim", hasCourier: false }),
    ).toMatchObject({ target: "selesai", label: "Tandai Selesai" })
    expect(
      nextShipmentAction({ method: "instant", orderStatus: "selesai", hasCourier: false }),
    ).toBeNull()
  })
})

describe("parseShipmentFilters", () => {
  it("default hari ini, tab Semua; nilai asing diabaikan", () => {
    expect(
      parseShipmentFilters({ tab: "x", metode: "kapal", kurir: "andi" }, "2026-10-25"),
    ).toEqual({
      date: "2026-10-25",
      tab: "semua",
      method: undefined,
      courierId: undefined,
      state: undefined,
      page: 1,
    })
  })

  it("membaca semua filter", () => {
    expect(
      parseShipmentFilters(
        {
          tanggal: "2026-10-26",
          tab: "jalan",
          metode: "instant",
          status: "dikirim",
          bayar: "lunas",
          hal: "2",
        },
        "2026-10-25",
      ),
    ).toMatchObject({
      date: "2026-10-26",
      tab: "jalan",
      method: "instant",
      state: "dikirim",
      payment: "lunas",
      page: 2,
    })
  })
})

describe("nextShipmentAction Ekspedisi (olshop)", () => {
  const base = { method: "ekspedisi", orderStatus: "siap_kirim", hasCourier: false } as const

  it("Tandai Dikirim langsung bisa, tanpa resi, dan menyelesaikan pesanan", () => {
    expect(nextShipmentAction(base)).toEqual({
      kind: "advance",
      target: "selesai",
      label: "Tandai Dikirim",
    })
    expect(nextShipmentAction({ ...base, orderStatus: "selesai" })).toBeNull()
  })
})

describe("normalizeTrackingUrl", () => {
  it("menerima http/https dan melengkapi https", () => {
    expect(normalizeTrackingUrl(" https://gojek.com/track/abc ")).toBe(
      "https://gojek.com/track/abc",
    )
    expect(normalizeTrackingUrl("http://spx.co.id/a?b=1")).toBe("http://spx.co.id/a?b=1")
    expect(normalizeTrackingUrl("spx.co.id/track/123")).toBe("https://spx.co.id/track/123")
    expect(normalizeTrackingUrl("track.example.com:8080/a")).toBe(
      "https://track.example.com:8080/a",
    )
  })

  it("menolak skema lain dan teks yang bukan link", () => {
    for (const bad of [
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "data:text/html,hi",
      "ftp://a.com/x",
      "file:///etc/passwd",
      "bukan link",
      "abc",
      "",
    ]) {
      expect(normalizeTrackingUrl(bad)).toBeNull()
    }
  })
})

describe("canSetTrackingLink", () => {
  it("bukan untuk Pick Up, olshop, atau pesanan yang sudah berakhir", () => {
    expect(canSetTrackingLink("instant", "dikirim")).toBe(true)
    expect(canSetTrackingLink("ekspedisi", "siap_kirim")).toBe(false)
    expect(canSetTrackingLink("pick_up", "siap_kirim")).toBe(false)
    expect(canSetTrackingLink("instant", "selesai")).toBe(false)
    expect(canSetTrackingLink("kurir_internal", "dibatalkan")).toBe(false)
  })
})
