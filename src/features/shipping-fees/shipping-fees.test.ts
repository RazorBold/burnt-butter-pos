import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

import { guessArea, type ShippingArea, splitKeywords } from "./areas"
import { parseFee, resolveShippingFee, type ShippingRate } from "./fee"
import { checkRincian, DEFAULT_RINCIAN_TEMPLATE, renderRincian } from "./rincian"

/** Wilayah bawaan persis seperti diisi migrasi (nama + kata kunci). */
const AREAS: ShippingArea[] = [
  ...readFileSync(path.resolve("drizzle/0029_exotic_lord_hawal.sql"), "utf8").matchAll(
    /\('([a-z_]+)', '([^']+)', '([^']*)', \d+\)/g,
  ),
].map(([, id, name, keywords]) => ({ id, name, keywords }))

describe("guessArea", () => {
  it("wilayah bawaan terbaca dari migrasi", () => {
    expect(AREAS.map((area) => area.name)).toEqual([
      "Jakarta Barat",
      "Jakarta Pusat",
      "Jakarta Selatan",
      "Jakarta Utara",
      "Jakarta Timur",
      "Tangerang",
      "Bekasi",
      "Depok",
      "Bogor",
    ])
  })

  it.each([
    // Alamat yang menyebut kota.
    ["Jl. Kemang Raya 10, Jakarta Selatan", "jkt_selatan"],
    ["Apartemen Taman Rasuna, JAKSEL", "jkt_selatan"],
    ["Perumahan Harapan Indah Blok A, Kota Bekasi", "bekasi"],
    ["BSD City, Tangerang Selatan", "tangerang"],
    ["Jl. Margonda Raya, Depok", "depok"],
    ["Sentul City, Kab. Bogor", "bogor"],
    ["Jl. Jatipadang Raya 8A\nJakarta Selatan", "jkt_selatan"],
    // Contoh alamat nyata tanpa nama kota (Des 2026): dari kecamatan, kelurahan, atau kawasan.
    ["Jl Jatipadang Raya 8A, Pasar Minggu", "jkt_selatan"],
    ["Kondominium Kintamani, Jl. Prapanca Raya, Mampang Prapatan", "jkt_selatan"],
    ["Direktorat Aneka Kacang dan Umbi (pasar minggu)", "jkt_selatan"],
    ["RSKGM FKG UI, Jl. Salemba Raya No. 4", "jkt_pusat"],
    ["Apartemen Thamrin Residence, Kebon Melati", "jkt_pusat"],
    ["Ayu House Kost Cempaka Putih", "jkt_pusat"],
    ["Apart Grand Palace Kemayoran Tower A", "jkt_pusat"],
    ["Jl. Kelapa Cengkir Raya, Klp. gading", "jkt_utara"],
    ["Cluster Eropa Sedayu City kelapa gading", "jkt_utara"],
    ["Graha Obaja, Bandengan Selatan, penjaringan", "jkt_utara"],
    ["Muara Angke Blok H5", "jkt_utara"],
    ["Roemah Apho, Jl Ratu Melati, Duri Kepa", "jkt_barat"],
    ["Kedoya Duri Raya, Kebon Jeruk, Kedoya Selatan", "jkt_barat"],
    ["RS Hermina Jatinegara", "jkt_timur"],
    ["Jl Kayu Putih Selatan VI E, pulogadung", "jkt_timur"],
    // Kode pos saja.
    ["Jl Sekolah Duta Raya 83, 12310", "jkt_selatan"],
    ["Jl. Melati No 4, 16424", "depok"],
    // Nama lebih panjang menang: Menteng Dalam ada di Jakarta Selatan, bukan Menteng (Pusat).
    ["Jl. Menteng Dalam No 3", "jkt_selatan"],
  ])("%s → %s", (address, area) => {
    expect(guessArea(address, AREAS)).toBe(area)
  })

  it.each([
    "https://share.google/abc123",
    "jln opal 1 blok m no 8",
    "Jl. Masjid Al Anwar No 14 RT 03/09",
    "Medika Plaza BOP",
    // Dua wilayah berbeda: ragu, biar Admin memilih.
    "Kantor di Jakarta Selatan, kirim ke rumah Bekasi",
    "",
  ])("tidak yakin: %s → null", (address) => {
    expect(guessArea(address, AREAS)).toBeNull()
  })
})

describe("wilayah dari Owner", () => {
  const custom: ShippingArea[] = [
    ...AREAS,
    { id: "bdg", name: "Bandung", keywords: "dago, buah batu, 40" },
  ]

  it("wilayah baru dikenali dari nama, kata kunci, dan kode pos", () => {
    expect(guessArea("Jl. Riau 45, Bandung", custom)).toBe("bdg")
    expect(guessArea("Komplek Dago Asri No 8", custom)).toBe("bdg")
    expect(guessArea("Jl. Cihampelas, 40131", custom)).toBe("bdg")
    expect(guessArea("Komplek Dago Asri No 8", AREAS)).toBeNull()
  })

  it("splitKeywords merapikan koma, spasi, dan tanda baca", () => {
    expect(splitKeywords(" Kemang,  Klp. Gading ;12\nkemang")).toEqual([
      "kemang",
      "klp gading",
      "12",
    ])
  })
})

const RATES: ShippingRate[] = [
  { optionId: "prio", area: "jkt_selatan", fee: 50_000 },
  { optionId: "multi", area: "jkt_selatan", fee: 35_000 },
]

describe("resolveShippingFee", () => {
  const base = { flow: "instant" as const, optionId: "prio", area: "", address: "", typedFee: "" }

  it("tarif dari kategori + wilayah tebakan alamat", () => {
    expect(resolveShippingFee({ ...base, address: "Jl. Kemang, Jaksel" }, RATES, AREAS)).toEqual({
      fee: 50_000,
      source: "tariff",
      area: "jkt_selatan",
    })
    expect(
      resolveShippingFee({ ...base, optionId: "multi", address: "Kemang" }, RATES, AREAS).fee,
    ).toBe(35_000)
  })

  it("wilayah pilihan Admin mengalahkan tebakan; ongkir diketik mengalahkan tarif", () => {
    expect(
      resolveShippingFee({ ...base, area: "jkt_selatan", address: "Bekasi" }, RATES, AREAS),
    ).toMatchObject({ fee: 50_000, area: "jkt_selatan" })
    expect(
      resolveShippingFee({ ...base, address: "Jaksel", typedFee: "46.000" }, RATES, AREAS),
    ).toEqual({
      fee: 46_000,
      source: "manual",
      area: "jkt_selatan",
    })
    expect(
      resolveShippingFee({ ...base, address: "Jaksel", typedFee: "0" }, RATES, AREAS).fee,
    ).toBe(0)
  })

  it("Pick Up tanpa ongkir; tanpa tarif = 0 dan ditandai", () => {
    expect(
      resolveShippingFee({ ...base, flow: "pick_up", typedFee: "20.000" }, RATES, AREAS),
    ).toEqual({
      fee: 0,
      source: "pick_up",
      area: null,
    })
    expect(resolveShippingFee({ ...base, address: "Bandung" }, RATES, AREAS)).toEqual({
      fee: 0,
      source: "none",
      area: null,
    })
  })

  it("parseFee", () => {
    expect(parseFee("Rp 46.000")).toBe(46_000)
    expect(parseFee("")).toBeNull()
  })
})

describe("renderRincian", () => {
  it("sesuai contoh dari pemilik toko", () => {
    const { text, problems } = renderRincian(DEFAULT_RINCIAN_TEMPLATE, {
      items: [
        { menuName: "Classic Red", size: "large", qty: 4, unitPrice: 225_000, subtotal: 900_000 },
        { menuName: "Mac n Joy", size: "large", qty: 1, unitPrice: 240_000, subtotal: 240_000 },
        {
          menuName: "Melted Cheese",
          size: "large",
          qty: 1,
          unitPrice: 225_000,
          subtotal: 225_000,
        },
      ],
      shippingName: "Instant Prioritas",
      shippingFee: 46_000,
      total: 1_411_000,
    })
    expect(problems).toEqual([])
    expect(text).toBe(`#RincianPesanan

1. Classic Red Large (4 × Rp225.000) : Rp900.000
2. Mac n Joy Large (1 × Rp240.000) : Rp240.000
3. Melted Cheese Large (1 × Rp225.000) : Rp225.000

Subtotal Produk: Rp1.365.000
Tipe Pengiriman: Instant Prioritas
Ongkir: Rp46.000

TOTAL TAGIHAN: Rp1.411.000

Informasi Pembayaran
Bank: BCA
No. Rekening: 3103501888
Atas Nama: Astrid Padmanita Komala`)
  })

  it("menu tanpa ukuran tidak diberi label; penanda salah dilaporkan", () => {
    const { text, problems } = renderRincian("{MENU}\n{DISKON}", {
      items: [
        { menuName: "Choco Bon Bon", size: "single", qty: 2, unitPrice: 50_000, subtotal: 100_000 },
      ],
      shippingName: "Pick Up",
      shippingFee: 0,
      total: 100_000,
    })
    expect(text).toBe("1. Choco Bon Bon (2 × Rp50.000) : Rp100.000\n{DISKON}")
    expect(problems).toHaveLength(1)
  })

  it("checkRincian mewajibkan {MENU} dan {TOTAL}", () => {
    expect(checkRincian(DEFAULT_RINCIAN_TEMPLATE)).toEqual([])
    expect(checkRincian("Halo")).toHaveLength(2)
    expect(checkRincian("  ")).toEqual(["Template tidak boleh kosong."])
  })
})
