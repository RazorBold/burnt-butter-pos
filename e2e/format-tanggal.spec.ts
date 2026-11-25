import { expect, test } from "@playwright/test"

import { loginAs } from "./helpers/login"

const admin = { email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD }

/** Tanggal WIB "YYYY-MM-DD" + n hari. */
function jakartaDate(offset: number) {
  return new Date(Date.now() + 7 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10)
}
const ddmmyyyy = (iso: string) => iso.split("-").reverse().join("/")

// Permintaan pemilik toko (Nov 2026): tanggal selalu DD/MM/YYYY, termasuk di browser berbahasa
// Inggris (kotak tanggal bawaan browser menampilkan MM/DD/YYYY, jadi tidak dipakai lagi).
test.describe("Format tanggal DD/MM/YYYY di browser bahasa Inggris", () => {
  test.skip(!admin.email || !admin.password, "butuh akun QA Admin")
  test.use({ locale: "en-US" })

  test("Produksi, Packaging, Pengiriman, Dashboard, Input Pesanan", async ({ page }, info) => {
    test.setTimeout(90_000)
    const today = jakartaDate(0)
    const tomorrow = jakartaDate(1)
    await loginAs(page, admin.email!, admin.password!, "/produksi")
    await expect(page.locator('input[type="date"]')).toHaveCount(0)

    // Pilih tanggal lewat kalender: URL dan tombol ikut, tetap DD/MM/YYYY.
    for (const path of ["/produksi", "/packaging", "/pengiriman"]) {
      await page.goto(path)
      const picker = page.getByRole("button", { name: /^Tanggal kirim:/ })
      await expect(picker).toHaveText(ddmmyyyy(today))
      await picker.click()
      // Kalender berbahasa Indonesia: tiap hari ditandai "DD/MM/YYYY" (hari di luar bulan ini juga
      // tampil, jadi "besok" di bulan berikutnya tetap bisa diklik).
      await page
        .locator(`[data-day="${ddmmyyyy(tomorrow)}"]`)
        .first()
        .click()
      await expect(page).toHaveURL(new RegExp(`tanggal=${tomorrow}`))
      await expect(page.getByRole("button", { name: /^Tanggal kirim:/ })).toHaveText(
        ddmmyyyy(tomorrow),
      )
    }
    await page.screenshot({ path: `test-results/format-tanggal-${info.project.name}.png` })

    await page.goto("/dashboard")
    await expect(page.getByRole("button", { name: /^Tanggal acuan:/ })).toContainText(
      ddmmyyyy(today),
    )

    await page.goto("/pesanan/baru")
    await expect(page.getByRole("button", { name: "Tanggal kirim: belum dipilih" })).toBeVisible()
    await expect(page.locator('input[type="date"]')).toHaveCount(0)
  })
})
