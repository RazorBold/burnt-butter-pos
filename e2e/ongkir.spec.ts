import { expect, type Page, test } from "@playwright/test"

import { FO1_TEMPLATE } from "../src/lib/wa-parser/templates"
import { readOrder, removeOrderByNo, runSql } from "./helpers/cleanup"
import { loginAs } from "./helpers/login"

const admin = { email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD }
const ownerEmail = process.env.E2E_OWNER_EMAIL

const rupiah = (text: string) => Number(text.replace(/\D/g, ""))
const totalOf = async (page: Page) => rupiah(await page.getByTestId("order-total").innerText())

/** Pesan FO1 seperti diisi customer: Jakarta Selatan, Instant Prioritas, satu menu. */
function waText(name: string) {
  return FO1_TEMPLATE.replace("Tanggal Pengiriman:", "Tanggal Pengiriman: besok")
    .replace("Jenis: PO/RS/MTO", "Jenis: PO")
    .replace("Nama Penerima:", `Nama Penerima: ${name}`)
    .replace(/No\.Telp: ?/, `No.Telp: 0899${String(Date.now()).slice(-8)}`)
    .replace("Alamat Lengkap:", "Alamat Lengkap: Jl. QA No. 1, Kemang")
    .replace("Kota/Wilayah:", "Kota/Wilayah: Jakarta Selatan")
    .replace(/- Pick Up\s*\n/, "")
    .replace(/- Instant Reguler.*\n/, "")
    .replace(/- Sameday.*\n?/, "")
    .replace(/(Additional Birthday Box \(Rp 14\.000\)\*?: )Yes\/No/, "$1No")
    .replace(/(Spaghetti Classico Bologna Brulee\s*):/, "$1: 1")
}

// Ongkir per wilayah + Rincian Pesanan (permintaan pemilik toko, Des 2026).
test.describe("Ongkir per wilayah dan Rincian Pesanan", () => {
  test.skip(!admin.email || !admin.password, "E2E_EMAIL / E2E_PASSWORD belum diisi")

  const saved: string[] = []
  test.afterEach(async () => {
    for (const orderNo of saved.splice(0)) await removeOrderByNo(orderNo)
  })

  test("Isi Otomatis menebak wilayah, ongkir dari tarif bisa diganti, rincian siap disalin", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "alur tulis cukup sekali, di desktop")
    test.setTimeout(90_000)
    const name = `QA Customer ${Date.now()} Ongkir`
    await loginAs(page, admin.email!, admin.password!, "/pesanan/baru")
    await page.getByRole("textbox", { name: "Pesan WhatsApp" }).fill(waText(name))
    await page.getByRole("button", { name: "Isi Otomatis" }).click()

    await expect(page.getByRole("radio", { name: /^Instant Prioritas/ })).toBeChecked()
    await expect(page.getByLabel("Alamat lengkap")).toHaveValue(
      "Jl. QA No. 1, Kemang, Jakarta Selatan",
    )
    await expect(page.getByRole("combobox", { name: "Wilayah ongkir" })).toHaveText(
      "Jakarta Selatan",
    )
    await expect(page.getByText("Ditebak dari alamat.")).toBeVisible()
    const fee = page.getByLabel("Ongkir (Rp)")
    await expect(fee).toHaveValue("50.000")

    // Total = harga menu + ongkir; ongkir boleh diganti Admin.
    await fee.fill("0")
    const menuTotal = await totalOf(page)
    await fee.fill("")
    await expect(fee).toHaveValue("50.000")
    expect(await totalOf(page)).toBe(menuTotal + 50_000)
    await fee.fill("46000")
    await expect(fee).toHaveValue("46.000")
    expect(await totalOf(page)).toBe(menuTotal + 46_000)
    await expect(page.getByText(/Diketik manual/)).toBeVisible()
    await page.screenshot({ path: "test-results/ongkir-input-desktop.png", fullPage: true })

    await page.getByRole("button", { name: "Simpan pesanan" }).click()
    const dialog = page.getByRole("dialog", { name: "Pesanan sudah terinput" })
    const orderNo = await dialog.getByTestId("saved-order-no").innerText()
    saved.push(orderNo)
    expect(await readOrder(orderNo)).toMatchObject({ total: menuTotal + 46_000 })

    // Detail pesanan: tombol Rincian Pesanan di atas Print, popup + salin.
    await page.goto(`/pesanan/${orderNo}`)
    await expect(page.getByText("Rp 46.000 · Jakarta Selatan")).toBeVisible()
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
    await page.getByRole("button", { name: "Rincian Pesanan" }).click()
    const popup = page.getByRole("dialog", { name: `Rincian Pesanan ${orderNo}` })
    const text = popup.getByTestId("rincian-text")
    await expect(text).toContainText("#RincianPesanan")
    await expect(text).toContainText(/1\. Spaghetti Classico Bologna Brulee Large \(1 × Rp[\d.]+\)/)
    await expect(text).toContainText("Tipe Pengiriman: Instant Prioritas")
    await expect(text).toContainText("Ongkir: Rp46.000")
    await expect(text).toContainText(
      `TOTAL TAGIHAN: Rp${(menuTotal + 46_000).toLocaleString("id-ID")}`,
    )
    await page.screenshot({ path: "test-results/ongkir-rincian-desktop.png" })
    await popup.getByRole("button", { name: "Salin rincian" }).click()
    await expect(popup.getByRole("button", { name: "Tersalin" })).toBeVisible()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    // Akhir baris (CRLF di Windows) dan spasi di baris kosong bisa beda antara clipboard dan
    // innerText; isinya yang dibandingkan.
    const tidy = (value: string) =>
      value
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+$/gm, "")
        .trim()
    expect(tidy(copied)).toBe(tidy(await text.innerText()))
  })

  test("Owner melihat tabel tarif dan template rincian; Admin tidak bisa membuka", async ({
    page,
    browser,
  }, info) => {
    test.skip(!ownerEmail, "butuh akun QA owner")
    await loginAs(page, ownerEmail!, admin.password!, "/master-data/kurir")
    await expect(page.getByRole("heading", { name: "Tarif Ongkir per Wilayah" })).toBeVisible()
    await expect(page.getByLabel("Tarif Instant Prioritas, Jakarta Selatan")).toHaveValue("50.000")
    await expect(page.getByLabel("Tarif Multiple Instant, Bogor")).toHaveValue("70.000")
    await expect(page.getByLabel("Tarif Sameday, Jakarta Barat")).toHaveValue("25.000")
    await expect(page.getByRole("button", { name: "Simpan tarif" })).toBeDisabled()
    await page.getByRole("heading", { name: "Tarif Ongkir per Wilayah" }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: `test-results/ongkir-tarif-${info.project.name}.png` })

    await page.goto("/master-data/pengaturan")
    const preview = page.getByTestId("rincian-preview")
    await expect(preview).toContainText("TOTAL TAGIHAN: Rp1.190.000")
    await expect(preview).toContainText("No. Rekening: 3103501888")
    await preview.scrollIntoViewIfNeeded()
    await page.screenshot({ path: `test-results/ongkir-template-${info.project.name}.png` })

    // Master Data hanya untuk Owner: Admin tidak bisa membuka atau mengubah tarif.
    const context = await browser.newContext()
    const adminPage = await context.newPage()
    await loginAs(adminPage, admin.email!, admin.password!, "/master-data/kurir")
    await expect(adminPage).not.toHaveURL(/master-data/)
    await expect(adminPage.getByRole("heading", { name: "Tarif Ongkir per Wilayah" })).toHaveCount(
      0,
    )
    await context.close()
  })

  test("Owner menambah, mengganti nama, dan menghapus wilayah", async ({ page }, info) => {
    test.skip(!ownerEmail, "butuh akun QA owner")
    test.skip(info.project.name !== "desktop", "alur tulis cukup sekali, di desktop")
    const name = `QA Wilayah ${Date.now()}`
    const cleanup = () =>
      runSql((sql) => sql`delete from shipping_areas where name like 'QA Wilayah %'`)
    try {
      await loginAs(page, ownerEmail!, admin.password!, "/master-data/kurir")
      await page.getByRole("button", { name: "Tambah Wilayah" }).click()
      let dialog = page.getByRole("dialog", { name: "Tambah wilayah" })
      await dialog.getByLabel("Nama wilayah").fill(name)
      await dialog.getByLabel(/Kata kunci di alamat/).fill("dago, buah batu, 40")
      await page.screenshot({ path: "test-results/ongkir-wilayah-tambah-desktop.png" })
      await dialog.getByRole("button", { name: "Tambah wilayah" }).click()
      await expect(dialog).toBeHidden()
      const row = page.getByTestId(`wilayah-${name}`)
      await expect(row).toContainText("3 kata kunci")

      // Nama kembar ditolak.
      await page.getByRole("button", { name: "Tambah Wilayah" }).click()
      dialog = page.getByRole("dialog", { name: "Tambah wilayah" })
      await dialog.getByLabel("Nama wilayah").fill("jakarta selatan")
      await dialog.getByRole("button", { name: "Tambah wilayah" }).click()
      await expect(dialog.getByText("Wilayah dengan nama ini sudah ada.")).toBeVisible()
      await page.keyboard.press("Escape")

      // Tarif wilayah baru bisa diisi.
      await page.getByLabel(`Tarif Instant Prioritas, ${name}`).fill("90000")
      await expect(page.getByLabel(`Tarif Instant Prioritas, ${name}`)).toHaveValue("90.000")

      const renamed = `${name} Kota`
      await row.getByRole("button", { name: `Ubah ${name}` }).click()
      dialog = page.getByRole("dialog", { name: "Ubah wilayah" })
      await dialog.getByLabel("Nama wilayah").fill(renamed)
      await dialog.getByRole("button", { name: "Simpan perubahan" }).click()
      await expect(page.getByTestId(`wilayah-${renamed}`)).toBeVisible()

      await page
        .getByTestId(`wilayah-${renamed}`)
        .getByRole("button", { name: `Hapus ${renamed}` })
        .click()
      await page.getByRole("button", { name: "Hapus wilayah" }).click()
      await expect(page.getByTestId(`wilayah-${renamed}`)).toHaveCount(0)
      // Wilayah bawaan tidak ikut terhapus.
      await expect(page.getByTestId("wilayah-Jakarta Selatan")).toBeVisible()
    } finally {
      await cleanup()
    }
  })
})
