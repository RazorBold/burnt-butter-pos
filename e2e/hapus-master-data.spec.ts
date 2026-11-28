import { expect, type Page, test } from "@playwright/test"

import {
  createQaStaff,
  removeCourierByName,
  removeQaOrders,
  removeQaStaffByName,
  removeShippingOptionByName,
  runSql,
  seedQaOrders,
} from "./helpers/cleanup"
import { loginAs } from "./helpers/login"

const admin = { email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD }
const ownerEmail = process.env.E2E_OWNER_EMAIL

async function remove(page: Page, name: string, confirm: string) {
  await page.getByRole("button", { name: `Hapus ${name}`, exact: true }).click()
  const dialog = page.getByRole("dialog", { name: `Hapus ${name}?` })
  await dialog.getByRole("button", { name: confirm }).click()
  await expect(dialog).toBeHidden()
}

// Permintaan pemilik toko (Nov 2026): Owner bisa menghapus staf, kurir, dan kategori pengiriman.
test.describe("Hapus data Master Data (Owner)", () => {
  test.skip(!admin.password || !ownerEmail, "butuh akun QA Owner")
  test.describe.configure({ mode: "serial" })

  const stamp = Date.now()
  let code: string | undefined
  const couriers = [`QA Kurir ${stamp} Baru`, `QA Kurir ${stamp} Lama`]
  const options = [`QA Kirim ${stamp} Baru`, `QA Kirim ${stamp} Lama`]
  const staff = [`QA Staf ${stamp} Baru`, `QA Staf ${stamp} Lama`]
  test.afterAll(async () => {
    if (code) await removeQaOrders(code)
    for (const name of couriers) await removeCourierByName(name)
    for (const name of options) await removeShippingOptionByName(name)
    for (const name of staff) await removeQaStaffByName(name)
  })

  test("kurir dan kategori pengiriman: belum dipakai hilang, sudah dipakai diarsipkan", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "alur tulis cukup sekali, di desktop")
    test.setTimeout(90_000)
    code = `${stamp}`
    await seedQaOrders(code, 1, 0, { plan: [{ status: "siap_kirim", method: "instant" }] })
    await runSql(async (sql) => {
      for (const name of couriers) {
        await sql`insert into couriers (name, type) values (${name}, 'eksternal')`
      }
      for (const name of options) {
        await sql`insert into shipping_options (name, flow, sort_order) values (${name}, 'instant', 99)`
      }
      // Pesanan uji memakai kurir dan kategori "Lama".
      await sql`update shipments set
        courier_id = (select id from couriers where name = ${couriers[1]}),
        option_id = (select id from shipping_options where name = ${options[1]})
        where order_id = (select id from orders where order_no = ${`QA${code}01`})`
    })

    await loginAs(page, ownerEmail!, admin.password!, "/master-data/kurir")
    await remove(page, couriers[0], "Hapus kurir")
    await expect(page.getByText(`Kurir ${couriers[0]} dihapus.`)).toBeVisible()
    await remove(page, couriers[1], "Hapus kurir")
    await expect(
      page.getByText(`Kurir ${couriers[1]} dihapus. Riwayat pengiriman lamanya tetap tersimpan.`),
    ).toBeVisible()
    await remove(page, options[0], "Hapus kategori")
    await expect(page.getByText(`Kategori ${options[0]} dihapus.`)).toBeVisible()
    await remove(page, options[1], "Hapus kategori")
    await expect(
      page.getByText(`Kategori ${options[1]} dihapus. Pesanan lama yang memakainya tetap utuh.`),
    ).toBeVisible()
    for (const name of [...couriers, ...options]) {
      await expect(page.getByRole("row", { name: new RegExp(name) })).toHaveCount(0)
    }

    const state = (await runSql(
      (sql) => sql`
        select
          (select count(*)::int from couriers where name = ${couriers[0]}) as courier_new,
          (select row_to_json(c) from (select is_archived, name from couriers
             where name like ${`${couriers[1]} (dihapus %`}) c) as courier_old,
          (select count(*)::int from shipping_options where name = ${options[0]}) as option_new,
          (select row_to_json(o) from (select is_archived from shipping_options
             where name like ${`${options[1]} (dihapus %`}) o) as option_old,
          (select courier_id is not null and option_id is not null from shipments
             where order_id = (select id from orders where order_no = ${`QA${code}01`})) as kept`,
    )) as {
      courier_new: number
      courier_old: unknown
      option_new: number
      option_old: unknown
      kept: boolean
    }[]
    expect(state[0]).toMatchObject({
      courier_new: 0,
      courier_old: { is_archived: true },
      option_new: 0,
      option_old: { is_archived: true },
      kept: true,
    })
  })

  test("staf: tanpa riwayat dihapus, dengan riwayat diarsipkan; akun sendiri tidak bisa", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "alur tulis cukup sekali, di desktop")
    test.setTimeout(90_000)
    await createQaStaff(staff[0], `qa-staff-${stamp}-baru@example.com`)
    const oldId = await createQaStaff(staff[1], `qa-staff-${stamp}-lama@example.com`)
    await runSql((sql) => sql`insert into chat_messages (author_id, body) values (${oldId}, 'QA')`)

    await loginAs(page, ownerEmail!, admin.password!, "/master-data/user-staff")
    await expect(page.getByRole("button", { name: "Hapus QA Owner", exact: true })).toHaveCount(0)
    await remove(page, staff[0], "Hapus akun")
    await expect(page.getByText("Akun dihapus.", { exact: true })).toBeVisible()
    await remove(page, staff[1], "Hapus akun")
    await expect(
      page.getByText("Akun dihapus. Staf tidak bisa masuk lagi; namanya tetap tampil di riwayat."),
    ).toBeVisible()
    for (const name of staff) {
      await expect(page.getByRole("row", { name: new RegExp(name) })).toHaveCount(0)
    }

    const [state] = (await runSql(
      (sql) => sql`
        select
          (select count(*)::int from profiles where name = ${staff[0]}) as new_count,
          (select is_archived from profiles where id = ${oldId}) as old_archived,
          (select email from auth.users where id = ${oldId}) as old_email`,
    )) as { new_count: number; old_archived: boolean; old_email: string }[]
    expect(state).toMatchObject({ new_count: 0, old_archived: true })
    expect(state.old_email).toMatch(/^dihapus-.*@akun-dihapus\.invalid$/)
  })
})
