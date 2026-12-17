// Membaca pesan pesanan WhatsApp yang mengikuti template toko (Personal, Hadiah, atau Olshop).
// Fungsi murni: tidak tahu soal database. Nama menu dicocokkan ke katalog di tempat lain.
//
// Template Olshop (Shopee/Tokopedia): "Marketplace:", "Tanggal pengiriman:", "Nama Penerima:",
// "Nomor Invoice:", "Kode Pengambilan:", menu, lalu "Jika ada notes/request tambahan:" di bawah menu.
//
// Template (lihat test): label "Nama Lengkap:" / "Nama Penerima:", "No.Telp:", "Alamat Lengkap:",
// "Tanggal kirim:", "Nama Pengirim:", kartu ucapan "To:/Wishes:/From:", "Pilih Metode
// Pengiriman", "Request (Jika ada):", lalu "Pilihan Menu" per bagian (Size Large, Size Regular,
// Dessert, Special Bundle) dengan baris "A. Nama Menu : jumlah".

import { normalizePhone } from "@/lib/phone"

export type OrderType = "normal" | "hampers" | "normal_hampers"

/** Jenis pesanan: Pre-Order, Ready Stock, atau Made to Order. */
export type OrderKind = "po" | "ready_stock" | "made_to_order"
export type ShippingMethod = "kurir_internal" | "instant" | "pick_up" | "ekspedisi"
export type ParsedSize = "large" | "regular" | "single"

export type ParsedItem = { name: string; size: ParsedSize; qty: number }
export type ParsedMarketplace = "shopee" | "tokopedia"

export type ParsedOrder = {
  type: OrderType
  name: string | null
  /** Sudah dinormalkan ke 08xxxxxxxxxx; null bila kosong atau bukan nomor HP. */
  phone: string | null
  phoneRaw: string | null
  address: string | null
  /** Isian "Kota/Wilayah:" (untuk ongkir per wilayah). Juga ditambahkan ke akhir alamat. */
  city: string | null
  /** "YYYY-MM-DD"; null bila kosong atau tidak bisa dibaca. */
  deliveryDate: string | null
  deliveryDateRaw: string | null
  senderName: string | null
  cardTo: string | null
  cardWishes: string | null
  cardFrom: string | null
  shippingMethod: ShippingMethod | null
  /**
   * Teks metode yang dipilih customer, mis. "Sameday" atau "Paxel". Dipakai untuk memilih kategori
   * pengiriman dari Master Data yang namanya cocok, juga saat shippingMethod tidak terbaca.
   */
  shippingText: string | null
  request: string | null
  /** Hanya menu dengan jumlah > 0. */
  items: ParsedItem[]
  /** Pesan memakai template Olshop (ada label Marketplace atau Nomor Invoice). */
  isMarketplace: boolean
  /** Shopee/Tokopedia dari label Marketplace; null bila kosong atau keduanya masih tertulis. */
  marketplace: ParsedMarketplace | null
  /** Nomor invoice / no. pesanan marketplace. */
  invoiceNo: string | null
  /** Kode Pengambilan dari resi marketplace; null bila kosong atau hanya "-". */
  pickupCode: string | null
  /** Dari label "Jenis Pesanan"; null bila kosong atau semua pilihan masih tertulis. */
  kind: OrderKind | null
  /** Dari label "Birthday Box: Yes/No"; null bila kosong atau keduanya masih tertulis. */
  birthdayBox: boolean | null
}

type Field =
  | "name"
  | "phone"
  | "address"
  | "city"
  | "date"
  | "sender"
  | "cardTo"
  | "cardWishes"
  | "cardFrom"
  | "request"
  | "marketplace"
  | "invoice"
  | "pickupCode"
  | "kind"
  | "boxType"
  | "birthdayBox"

// Urutan penting: "Nama Pengirim" dicek sebelum pola nama umum.
const FIELD_LABELS: [Field, RegExp][] = [
  ["sender", /^nama\s*pengirim\b/],
  ["name", /^nama(\s*(lengkap|penerima|pemesan))?\b/],
  ["phone", /^(no\.?|nomor|nmr)\s*(telp|telpon|telepon|tlp|hp|wa|whatsapp)\b/],
  ["address", /^alamat(\s*lengkap)?\b/],
  ["city", /^(kota(\s*\/\s*(wilayah|kab(upaten)?))?|wilayah|kab(upaten)?(\s*\/\s*kota)?)\b/],
  ["date", /^(tanggal|tgl\.?)\s*(kirim|pengiriman|antar)\b/],
  ["cardTo", /^to\b/],
  ["cardWishes", /^(wishes|ucapan|pesan)\b/],
  ["cardFrom", /^from\b/],
  ["request", /^(jika\s*ada\s*)?(notes?\s*\/?\s*)?request\b|^(jika\s*ada\s*)?notes?\b/],
  ["marketplace", /^marketplace\b/],
  ["invoice", /^(no\.?|nomor|nmr)\s*(invoice|inv|pesanan|order)\b/],
  ["pickupCode", /^kode\s*(pengambilan|pick\s*-?\s*up|ambil)\b/],
  ["kind", /^jenis(\s*(pesanan|order))?\b/],
  ["boxType", /^(tipe\s*box|tipe\s*pesanan|tipe)\b/],
  ["birthdayBox", /^(additional\s*)?birthday\s*box\b/],
]

/** Field yang nilainya boleh lebih dari satu baris. */
const MULTILINE: ReadonlySet<Field> = new Set(["address", "cardWishes", "request"])

const SHIPPING_LABEL = /^(pilih\s*)?metode\s*(pengiriman|kirim)\b/
const MENU_HEADER = /^pilihan\s*menu\b/
const CARD_HEADER = /^(isi\s*)?kartu\s*ucapan\b/
const INTRO = /^untuk\s*pemesanan\b/
const SEPARATOR = /^[-–—_=]{2,}$/
const BOX_HEADER = /^#?box\s*(normal|christmas|hampers)\b/
const TEMPLATE_TAG = /^#detailfo\d\b/

const SECTIONS: [ParsedSize, RegExp][] = [
  ["large", /^(size\s*)?large\b/],
  ["regular", /^(size\s*)?regular\b/],
  ["single", /^(dessert|special\s*bundle|bundle)$/],
]

// Tanda pilihan yang biasa dipakai customer di daftar metode pengiriman.
// Teks tebal WA (*Instant*) juga dianggap tanda pilihan.
const CHOICE_MARK = /✅|✔|✓|☑|👈|👉|⬅|←|<-|\(v\)|\[x\]|\[v\]|\s[vV]$|\*[^*]+\*/

/** Rapikan satu baris: buang karakter tak terlihat, format tebal/miring WA, dan spasi ganda. */
function clean(line: string): string {
  return line
    .replace(/[​-‏⁠﻿]/g, "")
    .replace(/[*_~]/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

/** Label isian harus diikuti titik dua, supaya kalimat biasa ("To be continued") tidak terbaca. */
function labelOf(lower: string): Field | null {
  if (!lower.includes(":")) return null
  const head = lower.slice(0, lower.indexOf(":"))
  for (const [field, label] of FIELD_LABELS) if (label.test(head)) return field
  return null
}

/** Nilai setelah label: "Nama Lengkap : Siti" → "Siti". Bagian "(Jika ada)" ikut dibuang. */
function valueAfterLabel(line: string): string {
  const colon = line.indexOf(":")
  if (colon === -1) return ""
  return line.slice(colon + 1).trim()
}

function isStructural(lower: string): boolean {
  return (
    SHIPPING_LABEL.test(lower) ||
    MENU_HEADER.test(lower) ||
    CARD_HEADER.test(lower) ||
    INTRO.test(lower) ||
    SEPARATOR.test(lower) ||
    BOX_HEADER.test(lower) ||
    TEMPLATE_TAG.test(lower) ||
    SECTIONS.some(([, pattern]) => pattern.test(lower))
  )
}

export function shippingMethodFrom(text: string): ShippingMethod | null {
  const lower = text.toLowerCase()
  if (/pick\s*-?\s*up|pickup|ambil\s*sendiri|diambil/.test(lower)) return "pick_up"
  if (/instant|instan|gosend|go-send|grab|gojek|maxim|ojol|lalamove|same\s*-?\s*day/.test(lower))
    return "instant"
  if (/kurir/.test(lower)) return "kurir_internal"
  return null
}

// prettier-ignore
const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, pebruari: 2, february: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, ags: 8, aug: 8, agustus: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oct: 10, oktober: 10, october: 10,
  nov: 11, nop: 11, november: 11, nopember: 11,
  des: 12, dec: 12, desember: 12, december: 12,
}

function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1) return null
  return date.toISOString().slice(0, 10)
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * "24/10/2026", "24-10", "24 Oktober 2026", "Sabtu, 24 Okt", "besok" → "2026-10-24".
 * Tanpa tahun: tahun ini, kecuali tanggalnya sudah lewat, maka tahun depan.
 * `today` adalah tanggal hari ini di WIB ("YYYY-MM-DD").
 */
export function parseDeliveryDate(raw: string, today: string): string | null {
  const text = raw.toLowerCase()
  if (/\bhari\s*ini\b/.test(text)) return today
  if (/\bbesok\b/.test(text)) return addDays(today, 1)
  if (/\blusa\b/.test(text)) return addDays(today, 2)

  const currentYear = Number(today.slice(0, 4))
  const withYear = (day: number, month: number, year?: number) => {
    if (year !== undefined) return isoDate(year < 100 ? 2000 + year : year, month, day)
    const sameYear = isoDate(currentYear, month, day)
    if (sameYear && sameYear < today) return isoDate(currentYear + 1, month, day)
    return sameYear
  }

  const numeric = text.match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*(\d{2,4}))?/)
  if (numeric) {
    const [, day, month, year] = numeric
    return withYear(Number(day), Number(month), year ? Number(year) : undefined)
  }

  const named = text.match(/(\d{1,2})\s+([a-z]+)\.?(?:\s+(\d{4}))?/)
  if (named) {
    const month = MONTHS[named[2]]
    if (month) return withYear(Number(named[1]), month, named[3] ? Number(named[3]) : undefined)
  }
  return null
}

/** "2", "2 pcs", "x2", "2x", "dua"? (tidak), "-", "" → jumlah; selain angka dianggap 0. */
function quantityFrom(text: string): number {
  const match = text.match(/\d+/)
  return match ? Number(match[0]) : 0
}

/** "A. Spaghetti Classico : 2" → { name, qty }. Baris tanpa titik dua: "Choco Bon Bon 2". */
function menuLine(line: string): { name: string; qty: number } | null {
  const withColon = line.match(/^(?:[a-z][.)]\s*)?(.+?)\s*[:=]\s*(.*)$/i)
  if (withColon) return { name: withColon[1].trim(), qty: quantityFrom(withColon[2]) }
  const trailing = line.match(/^(?:[a-z][.)]\s*)?(.+?)\s+x?\s*(\d+)\s*(?:x|pcs|porsi|box)?$/i)
  if (trailing) return { name: trailing[1].trim(), qty: Number(trailing[2]) }
  return null
}

export function parseWaOrder(text: string, today: string): ParsedOrder {
  const lines = text.split(/\r?\n/)
  const values: Partial<Record<Field, string[]>> = {}
  const items: ParsedItem[] = []
  const shippingOptions: { text: string; marked: boolean }[] = []
  let shippingInline: string | null = null

  let current: Field | null = null
  let inShipping = false
  let menuSize: ParsedSize | null = null

  // Olshop: notes di bawah menu adalah bagian terakhir dan disalin apa adanya, termasuk baris
  // kartu ucapan per menu ("To : … // From : … // Wish : …") yang tidak boleh dibaca sebagai label.
  let olshopNotes = false

  for (const original of lines) {
    const line = clean(original)
    const key = line.toLowerCase()
    if (olshopNotes) {
      const list = (values.request ??= [])
      // Baris kosong dipertahankan sebagai jeda paragraf (paling banyak satu).
      if (line || (list.length > 0 && list.at(-1) !== "")) list.push(line)
      continue
    }
    if (!line) {
      // Baris kosong mengakhiri isian satu baris, tapi alamat/ucapan/request boleh berjeda.
      if (current && !MULTILINE.has(current)) current = null
      continue
    }

    const section = SECTIONS.find(([, pattern]) => pattern.test(key))
    if (section) {
      menuSize = section[0]
      current = null
      inShipping = false
      continue
    }
    // "Pilihan Menu" / "#BOX …": mulai daftar menu. Judul kategori apa pun sesudahnya (mis. kategori
    // baru dari Owner, "Event Natal") dibaca sebagai bagian menu.
    if (BOX_HEADER.test(key) || MENU_HEADER.test(key)) {
      menuSize = "single"
      current = null
      inShipping = false
      continue
    }
    if (SEPARATOR.test(key) || TEMPLATE_TAG.test(key)) {
      current = null
      inShipping = false
      continue
    }

    // "Additional Birthday Box (Rp 14.000): Yes/No" bisa berada di tengah daftar menu (FO3).
    if (labelOf(key) === "birthdayBox") {
      values.birthdayBox = [valueAfterLabel(line)].filter(Boolean)
      current = null
      continue
    }

    if (menuSize) {
      // Template Olshop: request ditulis di bawah menu.
      if (labelOf(key) === "request") {
        menuSize = null
        current = "request"
        const value = valueAfterLabel(line)
        values.request = value ? [value] : []
        olshopNotes = values.marketplace !== undefined || values.invoice !== undefined
        continue
      }
      const item = menuLine(line)
      // Judul bagian lain di daftar menu (kategori baru dari Owner, mis. "Event Natal"): tanpa
      // titik dua dan tanpa jumlah. Ukurannya Large/Regular bila disebut di akhir judul.
      if (!item && !line.includes(":")) {
        menuSize = /\blarge$/.test(key) ? "large" : /\bregular$/.test(key) ? "regular" : "single"
        continue
      }
      if (item && item.qty > 0) items.push({ ...item, size: menuSize })
      continue
    }

    if (SHIPPING_LABEL.test(key)) {
      inShipping = true
      current = null
      const inline = valueAfterLabel(line)
      if (inline) shippingInline = inline
      continue
    }
    if (INTRO.test(key) || CARD_HEADER.test(key)) {
      current = null
      inShipping = false
      continue
    }

    const field = labelOf(key)
    if (field) {
      inShipping = false
      current = field
      const value = valueAfterLabel(line)
      // Template FO punya label kembar ("Tanggal Pengiriman" dan "Tanggal kirim"); label kosong
      // tidak boleh menimpa isian yang sudah terbaca di label sebelumnya.
      if (value || !values[current]?.length) values[current] = value ? [value] : []
      continue
    }

    if (inShipping) {
      const option = line.replace(/^[-•·*>]\s*/, "")
      shippingOptions.push({ text: option, marked: CHOICE_MARK.test(original.trim()) })
      continue
    }

    // Lanjutan isian sebelumnya, mis. alamat yang ditulis beberapa baris.
    if (current && !isStructural(key)) {
      const list = (values[current] ??= [])
      if (MULTILINE.has(current) || list.length === 0) list.push(line)
    }
  }

  const value = (field: Field, joiner = " ") => {
    const joined = values[field]?.join(joiner).trim()
    return joined ? joined : null
  }

  // Metode pengiriman: isian setelah label, opsi yang ditandai, atau satu-satunya opsi tersisa.
  // Teks pilihan tetap dibawa walau alurnya tidak dikenali (mis. kategori baru "Paxel"); alurnya
  // lalu diambil dari kategori Master Data yang namanya cocok.
  const marked = shippingOptions.filter((option) => option.marked)
  const chosen =
    marked.length === 1 ? marked[0] : shippingOptions.length === 1 ? shippingOptions[0] : undefined
  const candidates = [shippingInline, chosen?.text].filter((text): text is string => !!text)
  let shippingText: string | null = candidates[0] ?? null
  let shippingMethod: ShippingMethod | null = null
  for (const text of candidates) {
    shippingMethod = shippingMethodFrom(text)
    if (shippingMethod) {
      shippingText = text
      break
    }
  }

  const phoneRaw = value("phone")
  const dateRaw = value("date")
  const isMarketplace = values.marketplace !== undefined || values.invoice !== undefined
  const orderType = isMarketplace ? "normal" : orderTypeFrom(text, value("boxType") ?? "")

  return {
    type: orderType,
    name: value("name"),
    phone: normalizePhone(phoneRaw),
    phoneRaw,
    address: addressWithCity(value("address", "\n"), value("city")),
    city: value("city"),
    deliveryDate: dateRaw ? parseDeliveryDate(dateRaw, today) : null,
    deliveryDateRaw: dateRaw,
    senderName: value("sender"),
    cardTo: value("cardTo"),
    cardWishes: value("cardWishes", "\n"),
    cardFrom: value("cardFrom"),
    shippingMethod,
    shippingText,
    request: value("request", "\n"),
    items,
    isMarketplace,
    marketplace: marketplaceFrom(value("marketplace") ?? ""),
    invoiceNo: value("invoice"),
    pickupCode: value("pickupCode")?.replace(/^[-–—]+$/, "") || null,
    kind: kindFrom(value("kind") ?? ""),
    birthdayBox: yesNoFrom(value("birthdayBox") ?? ""),
  }
}

/**
 * Kota/Wilayah ditambahkan ke akhir alamat supaya kurir dan lembar cetak ikut melihatnya, kecuali
 * alamat sudah menyebutnya.
 */
export function addressWithCity(address: string | null, city: string | null): string | null {
  if (!city) return address
  if (!address) return city
  if (address.toLowerCase().includes(city.toLowerCase())) return address
  return `${address}, ${city}`
}

/** "Yes"/"Ya" → true, "No"/"Tidak" → false. Kosong atau "Yes/No" (belum dipilih) → null. */
export function yesNoFrom(text: string): boolean | null {
  const lower = text.toLowerCase()
  const yes = /\b(yes|ya|iya|y|pakai|ada)\b/.test(lower)
  const no = /\b(no|tidak|tdk|gak|nggak|n|tanpa)\b/.test(lower)
  return yes === no ? null : yes
}

/**
 * Tentukan jenis pesanan: Normal, Hampers, atau Normal & Hampers.
 */
export function orderTypeFrom(text: string, boxTypeValue = ""): OrderType {
  const lower = text.toLowerCase()
  const boxTypeLower = boxTypeValue.toLowerCase()

  if (
    /#detailfo3\b/.test(lower) ||
    /normal\s*(&|dan|\+)\s*hampers/.test(boxTypeLower) ||
    (/box\s*normal/.test(lower) && /box\s*(christmas|hampers)/.test(lower))
  ) {
    return "normal_hampers"
  }
  if (
    /#detailfo2\b/.test(lower) ||
    /hampers|hadiah/.test(boxTypeLower) ||
    /\bhadiah\b/.test(lower) ||
    /box\s*(christmas|hampers)/.test(lower)
  ) {
    return "hampers"
  }
  if (/#detailfo1\b/.test(lower) || /normal/.test(boxTypeLower)) {
    return "normal"
  }

  // Deteksi bila ada nama menu hampers
  const hasHampersMenu = /classico\s*red|mac\s*&\s*joy|melted\s*cheese|holy\s*e\s*olio/.test(lower)
  const hasNormalMenu =
    /spaghetti\s*classico|not\s*your\s*mac|potato\s*gratin|choco\s*bon\s*bon|bundle\s*of\s*3/.test(
      lower,
    )

  if (hasHampersMenu && hasNormalMenu) return "normal_hampers"
  if (hasHampersMenu) return "hampers"
  return "normal"
}

/**
 * "PO" / "Pre Order" → po, "RS" / "Ready" → ready_stock, "Made to order" / "MTO" → made_to_order.
 * Lebih dari satu pilihan (template belum diisi) atau kosong → null.
 */
export function kindFrom(text: string): OrderKind | null {
  const lower = text.toLowerCase()
  const found: OrderKind[] = []
  if (/\bpo\b|pre[\s-]*order/.test(lower)) found.push("po")
  if (/\brs\b|ready/.test(lower)) found.push("ready_stock")
  if (/ma[dy]e?\s*to\s*order|\bmto\b/.test(lower)) found.push("made_to_order")
  return found.length === 1 ? found[0] : null
}

/** "Shopee" → shopee, "Tokped" → tokopedia. Keduanya atau kosong (template belum diisi) → null. */
export function marketplaceFrom(text: string): ParsedMarketplace | null {
  const lower = text.toLowerCase()
  const shopee = /shopee|shoope|sopi/.test(lower)
  const tokopedia = /tokopedia|tokped/.test(lower)
  if (shopee === tokopedia) return null
  return shopee ? "shopee" : "tokopedia"
}
