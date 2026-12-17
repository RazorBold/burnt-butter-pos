import { expect, type Page, test } from "@playwright/test"

import { expectAccessDenied } from "./helpers/access"
import {
  createQaPackaging,
  readOrder,
  readPackagingStock,
  removePackagingByName,
  removeQaOrders,
  seedQaOrders,
} from "./helpers/cleanup"
import { loginAs } from "./helpers/login"

const admin = { email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD }
const produksiEmail = process.env.E2E_PRODUKSI_EMAIL
const kasirEmail = process.env.E2E_KASIR_EMAIL

async function login(page: Page, email: string, target: string) {
  await loginAs(page, email, admin.password!, target)
}

/** Tanggal kirim jauh ke depan supaya papan Packaging hanya berisi pesanan uji. */
function farDate(code: string) {
  const date = new Date(Date.now() + (400 + (Number(code) % 200)) * 86_400_000)
  return date.toISOString().slice(0, 10)
}

test.describe("Packaging", () => {
  test.skip(!admin.email || !admin.password, "E2E_EMAIL / E2E_PASSWORD belum diisi")

  let code: string | undefined
  let packagingName: string | undefined
  test.afterEach(async () => {
    // Pesanan dulu: cleanup-nya mengembalikan stok packaging sebelum packaging uji dihapus.
    if (code) await removeQaOrders(code)
    if (packagingName) await removePackagingByName(packagingName)
    code = undefined
    packagingName = undefined
  })

  test("selesai packing satu klik sesuai tipe pesanan, stok tetap; batal packing", async ({
    page,
  }, info) => {
    // Alur panjang (filter, pengiriman, packing, batal) di database produksi.
    test.setTimeout(90_000)
    code = `${Date.now()}`
    const orderNo = `QA${code}01`
    const date = farDate(code)
    const name = `QA Packaging ${code}`
    packagingName = name
    await createQaPackaging(name, 5)
    await seedQaOrders(code, 2, 0, {
      deliveryDate: date,
      plan: [
        { status: "siap_packing", method: "instant" },
        { status: "diproses", method: "instant" },
      ],
    })

    await login(page, admin.email!, `/packaging?tanggal=${date}`)
    await expect(page.getByRole("heading", { name: "Packaging", level: 1 })).toBeVisible()
    const waiting = page.getByRole("region", { name: /^Menunggu packing/ })
    const done = page.getByRole("region", { name: /^Selesai packing/ })
    await expect(waiting.getByRole("article", { name: orderNo })).toBeVisible()
    await expect(page.getByText("1 pesanan", { exact: true }).first()).toBeVisible()
    await page.screenshot({
      path: `test-results/packaging-${info.project.name}.png`,
      fullPage: true,
    })
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual(page.viewportSize()!.width)

    // Filter Tipe dan Sumber (pesanan uji: Normal dari WhatsApp).
    const card = waiting.getByRole("article", { name: orderNo })
    await expect(card).toContainText("WhatsApp")
    // Jam pesanan masuk untuk prioritas (pesanan uji dibuat hari ini: jam saja).
    await expect(card.getByTestId("packing-created-at")).toHaveText(/^Masuk \d{2}:\d{2}$/)
    await expect(card.getByTestId("packing-type")).toHaveText("Normal")
    const tipe = page.getByRole("group", { name: "Tipe" })
    const sumber = page.getByRole("group", { name: "Sumber" })
    await tipe.getByRole("button", { name: "Hampers" }).click()
    await expect(page).toHaveURL(/tipe=hampers/)
    await expect(card).toHaveCount(0)
    await expect(page.getByText(/Tidak ada pesanan yang cocok dengan filter/)).toBeVisible()
    await tipe.getByRole("button", { name: "Normal" }).click()
    await expect(card).toBeVisible()
    await sumber.getByRole("button", { name: "Olshop" }).click()
    await expect(card).toHaveCount(0)
    await sumber.getByRole("button", { name: "WhatsApp" }).click()
    await expect(card).toBeVisible()
    await expect(sumber.getByRole("button", { name: "WhatsApp" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    await page.screenshot({ path: `test-results/packaging-filter-${info.project.name}.png` })
    await tipe.getByRole("button", { name: "Semua" }).click()
    await sumber.getByRole("button", { name: "Semua" }).click()
    await expect(page).not.toHaveURL(/tipe=|sumber=/)
    test.skip(info.project.name !== "desktop", "alur tulis cukup sekali, di desktop")

    // Pengiriman menahan pesanan yang belum di-packing.
    await page.goto(`/pengiriman?tanggal=${date}&pesanan=${orderNo}`)
    await expect(
      page
        .getByRole("complementary", { name: "Detail Pengiriman" })
        .getByText("Pesanan belum di-packing (lihat menu Packaging)."),
    ).toBeVisible()

    // Satu klik tanpa dialog: jenis packing mengikuti tipe pesanan (Normal); stok tidak berubah
    // (box dan loyang sudah dipotong otomatis saat Lunas).
    await page.goto(`/packaging?tanggal=${date}`)
    await expect(waiting.getByRole("article", { name: orderNo })).toContainText(
      "Packing Normal (sesuai tipe pesanan)",
    )
    await page.getByRole("button", { name: `Selesai packing: ${orderNo}` }).click()
    await expect(page.getByText(`${orderNo} selesai packing normal, siap dikirim.`)).toBeVisible()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    const packed = done.getByRole("article", { name: orderNo })
    await expect(packed).toContainText("Packing Normal")
    expect(await readPackagingStock(name)).toBe(5)
    expect(await readOrder(orderNo)).toMatchObject({
      status: "siap_kirim",
      shipment_status: "menunggu_kurir",
    })

    // Batal packing: pesanan menunggu packing lagi, stok tetap.
    await page.getByRole("button", { name: `Batal packing: ${orderNo}` }).click()
    await expect(
      page.getByText(`Packing ${orderNo} dibatalkan, pesanan menunggu packing lagi.`),
    ).toBeVisible()
    await expect(waiting.getByRole("article", { name: orderNo })).toBeVisible()
    expect(await readPackagingStock(name)).toBe(5)
    expect(await readOrder(orderNo)).toMatchObject({
      status: "siap_packing",
      shipment_status: null,
    })
  })

  test("kartu ucapan dan detail tampil, cari dan filter Jenis PO/RS/MTO", async ({
    page,
  }, info) => {
    code = `${Date.now()}`
    const withCard = `QA${code}01`
    const readyStock = `QA${code}02`
    const date = farDate(code)
    const { phone } = await seedQaOrders(code, 2, 0, {
      deliveryDate: date,
      plan: [
        {
          status: "siap_packing",
          method: "instant",
          kind: "po",
          card: { to: "Kak QA", wishes: "Selamat ulang tahun QA", from: "Tim QA" },
        },
        { status: "siap_packing", method: "pick_up", kind: "ready_stock" },
      ],
    })

    await login(page, admin.email!, `/packaging?tanggal=${date}`)
    const waiting = page.getByRole("region", { name: /^Menunggu packing/ })
    const first = waiting.getByRole("article", { name: withCard })
    const second = waiting.getByRole("article", { name: readyStock })

    // Kartu ucapan: badge di atas dan isi lengkap supaya tim packing menulisnya.
    await expect(first.getByTestId("packing-card-badge")).toHaveText("Ada kartu ucapan")
    const card = first.getByRole("region", { name: `Kartu ucapan ${withCard}` })
    await expect(card).toContainText("Tulis kartu ucapan")
    await expect(card).toContainText("To: Kak QA")
    await expect(card).toContainText("Selamat ulang tahun QA")
    await expect(card).toContainText("From: Tim QA")
    await expect(first).toContainText("jangan lupa kartu ucapan")
    await expect(first).toContainText(phone)
    await expect(first).toContainText("PO")
    await expect(second.getByTestId("packing-card-badge")).toHaveCount(0)
    await expect(second).toContainText("Ready Stock")
    await first.screenshot({ path: `test-results/packaging-kartu-${info.project.name}.png` })

    // Filter Jenis.
    const jenis = page.getByRole("group", { name: "Jenis" })
    await jenis.getByRole("button", { name: "RS" }).click()
    await expect(page).toHaveURL(/jenis=ready_stock/)
    await expect(first).toHaveCount(0)
    await expect(second).toBeVisible()
    await jenis.getByRole("button", { name: "PO" }).click()
    await expect(first).toBeVisible()
    await expect(second).toHaveCount(0)
    await jenis.getByRole("button", { name: "Semua" }).click()
    await expect(second).toBeVisible()

    // Cari: no. pesanan, lalu nama di kartu ucapan.
    const search = page.getByRole("searchbox", { name: "Cari pesanan" })
    await search.fill(readyStock)
    await expect(page).toHaveURL(new RegExp(`q=${readyStock}`))
    await expect(first).toHaveCount(0)
    await expect(second).toBeVisible()
    await search.fill("kak qa")
    await expect(first).toBeVisible()
    await expect(second).toHaveCount(0)
    await search.fill("")
    await expect(page).not.toHaveURL(/q=/)
    await expect(second).toBeVisible()
    await page.screenshot({
      path: `test-results/packaging-detail-${info.project.name}.png`,
      fullPage: true,
    })
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual(page.viewportSize()!.width)
  })

  test("Produksi mencetak resi satuan dan semua dari Packaging", async ({ page }, info) => {
    test.skip(
      !produksiEmail || info.project.name !== "desktop",
      "butuh E2E_PRODUKSI_EMAIL, desktop saja",
    )
    code = `${Date.now()}`
    const date = farDate(code)
    await seedQaOrders(code, 2, 0, {
      deliveryDate: date,
      plan: [
        { status: "siap_packing", method: "instant" },
        { status: "siap_packing", method: "pick_up" },
      ],
    })
    await login(page, produksiEmail!, `/packaging?tanggal=${date}`)
    // Dialog print otomatis dimatikan di tab baru supaya test tidak tertahan.
    await page.context().addInitScript(() => {
      window.print = () => {}
    })
    for (const [link, sheets] of [
      [`Cetak resi QA${code}01`, 1],
      ["Cetak semua resi: Menunggu packing", 2],
    ] as const) {
      const [sheet] = await Promise.all([
        page.context().waitForEvent("page"),
        page.getByRole("link", { name: link }).click(),
      ])
      await expect(sheet).toHaveURL(/\/packaging\/cetak\?no=/)
      await expect(sheet.getByRole("article")).toHaveCount(sheets)
      await expect(sheet.getByText(/Rp/)).toHaveCount(0)
      await sheet.close()
    }
    // Menu Pesanan tetap tertutup untuk Produksi.
    await page.goto(`/pesanan/cetak?no=QA${code}01`)
    await expectAccessDenied(page)
  })

  test("Produksi bisa membuka Packaging; Kasir tidak", async ({ page, browser }, info) => {
    test.skip(
      !produksiEmail || !kasirEmail || info.project.name !== "desktop",
      "butuh E2E_PRODUKSI_EMAIL dan E2E_KASIR_EMAIL, desktop saja",
    )
    await login(page, produksiEmail!, "/packaging")
    await expect(page.getByRole("heading", { name: "Packaging", level: 1 })).toBeVisible()

    const kasir = await browser.newPage()
    await login(kasir, kasirEmail!, "/packaging")
    await expectAccessDenied(kasir)
    await kasir.close()
  })
})
