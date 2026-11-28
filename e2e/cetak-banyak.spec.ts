import { expect, type Page, test } from "@playwright/test"

import { removeQaOrders, seedQaOrders } from "./helpers/cleanup"
import { loginAs } from "./helpers/login"

const admin = { email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD }

const bar = (page: Page) => page.getByRole("region", { name: "Aksi untuk pesanan terpilih" })

// Permintaan pemilik toko (Nov 2026): cetak beberapa / semua pesanan sekaligus.
test.describe("Cetak banyak pesanan", () => {
  test.skip(!admin.email || !admin.password, "E2E_EMAIL / E2E_PASSWORD belum diisi")

  let code: string | undefined
  test.afterEach(async () => {
    if (code) await removeQaOrders(code)
    code = undefined
  })

  test("pilih beberapa atau semua, lalu Cetak: satu pesanan satu halaman", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "cukup sekali, di desktop")
    test.setTimeout(90_000)
    code = `${Date.now()}`
    const no = (n: number) => `QA${code}${String(n).padStart(2, "0")}`
    await seedQaOrders(code, 3, 0)
    await loginAs(page, admin.email!, admin.password!, `/pesanan?q=${code}`)
    await expect(page.getByText("Menampilkan 1–3 dari 3 pesanan")).toBeVisible()

    // Beberapa: dua pesanan dicentang (urutan cetak mengikuti daftar).
    await page.getByRole("checkbox", { name: `Pilih ${no(3)}` }).check()
    await page.getByRole("checkbox", { name: `Pilih ${no(1)}` }).check()
    // Dialog print otomatis dimatikan di tab baru supaya test tidak tertahan.
    await page.context().addInitScript(() => {
      window.print = () => {}
    })
    const [sheet] = await Promise.all([
      page.context().waitForEvent("page"),
      bar(page).getByRole("button", { name: "Cetak" }).click(),
    ])
    await sheet.waitForLoadState()
    await expect(sheet).toHaveURL(/\/pesanan\/cetak\?no=/)
    const articles = sheet.getByRole("article")
    await expect(articles).toHaveCount(2)
    await expect(sheet.getByText("2 pesanan, satu per halaman.")).toBeVisible()
    const names = await articles.evaluateAll((items) => items.map((item) => item.ariaLabel))
    expect(new Set(names)).toEqual(new Set([`Cetak pesanan ${no(1)}`, `Cetak pesanan ${no(3)}`]))
    // Ganti halaman di antara lembar saat dicetak.
    await expect(articles.first()).toHaveClass(/print:break-after-page/)
    await expect(articles.last()).not.toHaveClass(/print:break-after-page/)
    await sheet.screenshot({ path: "test-results/cetak-banyak-desktop.png" })
    await sheet.close()

    // Semua: pilih semua di halaman ini lalu Cetak.
    await page.getByRole("checkbox", { name: "Pilih semua pesanan di halaman ini" }).check()
    const [all] = await Promise.all([
      page.context().waitForEvent("page"),
      bar(page).getByRole("button", { name: "Cetak" }).click(),
    ])
    await all.waitForLoadState()
    await expect(all.getByRole("article")).toHaveCount(3)
    await all.close()
  })
})
