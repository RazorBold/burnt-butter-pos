import { expect, type Locator, type Page, test } from "@playwright/test"

import { removeQaOrders, seedQaOrders } from "./helpers/cleanup"
import { loginAs } from "./helpers/login"

const admin = { email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD }

/** Tanggal kirim jauh ke depan supaya Produksi dan Packaging hanya berisi pesanan uji. */
function farDate(code: string) {
  return new Date(Date.now() + (400 + (Number(code) % 200)) * 86_400_000).toISOString().slice(0, 10)
}

const sortGroup = (page: Page) => page.getByRole("group", { name: "Urutan" })

/** No. pesanan uji sesuai urutan tampil. */
async function orderNos(items: Locator, code: string) {
  const texts = await items.allInnerTexts()
  return texts.flatMap((text) => text.match(new RegExp(`QA${code}0\\d`))?.[0] ?? [])
}

// Permintaan pemilik toko (Nov 2026): urutan Terlama / Terbaru di Pesanan, Pembayaran, Produksi,
// dan Packaging. Bawaan Terlama (antrean).
test.describe("Urutan Terlama / Terbaru", () => {
  test.skip(!admin.email || !admin.password, "E2E_EMAIL / E2E_PASSWORD belum diisi")

  let code: string | undefined
  test.afterEach(async () => {
    if (code) await removeQaOrders(code)
    code = undefined
  })

  test("Pesanan, Pembayaran, Produksi, Packaging", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "cukup sekali, di desktop")
    test.setTimeout(120_000)
    code = `${Date.now()}`
    const date = farDate(code)
    const no = (n: number) => `QA${code}0${n}`
    const oldest = [no(1), no(2), no(3)]
    const newest = [no(3), no(2), no(1)]
    // Diproses + lunas: tampil di Produksi; dua lagi Siap Packing untuk Packaging.
    await seedQaOrders(code, 3, 0, {
      deliveryDate: date,
      plan: [
        { status: "siap_packing", method: "instant", paid: true },
        { status: "siap_packing", method: "instant", paid: true },
        { status: "siap_packing", method: "instant", paid: true },
      ],
    })

    const rows = (page: Page) => page.getByRole("table").getByRole("row")
    for (const path of [`/pesanan?q=${code}`, `/pembayaran?q=${code}`]) {
      await loginAs(page, admin.email!, admin.password!, path)
      await expect(sortGroup(page).getByRole("button", { name: "Terlama" })).toHaveAttribute(
        "aria-pressed",
        "true",
      )
      await expect.poll(() => orderNos(rows(page), code!)).toEqual(oldest)
      await sortGroup(page).getByRole("button", { name: "Terbaru" }).click()
      await expect(page).toHaveURL(/urut=terbaru/)
      await expect.poll(() => orderNos(rows(page), code!)).toEqual(newest)
    }
    await page.screenshot({ path: "test-results/urutan-pembayaran-desktop.png" })

    const cards = (page: Page) => page.getByRole("article", { name: new RegExp(`^QA${code}`) })
    for (const path of [`/produksi?tanggal=${date}`, `/packaging?tanggal=${date}`]) {
      await page.goto(path)
      await expect.poll(() => orderNos(cards(page), code!)).toEqual(oldest)
      await sortGroup(page).getByRole("button", { name: "Terbaru" }).click()
      await expect(page).toHaveURL(/urut=terbaru/)
      await expect.poll(() => orderNos(cards(page), code!)).toEqual(newest)
      // Kembali ke Terlama: ?urut dihapus dari URL.
      await sortGroup(page).getByRole("button", { name: "Terlama" }).click()
      await expect(page).not.toHaveURL(/urut=/)
    }
    await page.screenshot({ path: "test-results/urutan-packaging-desktop.png" })
  })
})
