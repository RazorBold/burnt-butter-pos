// Wilayah ongkir (Des 2026): diatur Owner di Master Data › Kurir & Pengiriman (tabel
// shipping_areas), beserta kata kunci untuk menebak wilayah dari teks alamat. Murni supaya bisa
// dipakai di klien (form pesanan), server (simpan pesanan), dan diuji.

export type ShippingArea = {
  id: string
  name: string
  /** Nama daerah/kawasan dan awalan kode pos, dipisah koma, seperti diketik Owner. */
  keywords: string
}

/** Huruf kecil, tanda baca jadi spasi, supaya "Klp. Gading," cocok dengan "klp gading". */
function normalize(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `
}

/** "Kemang, Pondok Indah, 12" → ["kemang", "pondok indah", "12"]. */
export function splitKeywords(keywords: string): string[] {
  return [
    ...new Set(
      keywords
        .split(/[,\n;]/)
        .map((word) => normalize(word).trim())
        .filter(Boolean),
    ),
  ]
}

type Hit = { id: string; start: number; end: number }

function hitsOf(text: string, words: { id: string; word: string }[]): Hit[] {
  const hits: Hit[] = []
  for (const { id, word } of words) {
    const needle = ` ${word} `
    let at = text.indexOf(needle)
    while (at !== -1) {
      hits.push({ id, start: at, end: at + needle.length })
      at = text.indexOf(needle, at + 1)
    }
  }
  // Nama yang lebih panjang menang: "Menteng Dalam" tidak ikut dihitung "Menteng".
  return hits.filter(
    (hit) =>
      !hits.some(
        (other) =>
          other !== hit &&
          other.start <= hit.start &&
          other.end >= hit.end &&
          other.end - other.start > hit.end - hit.start,
      ),
  )
}

/** Satu wilayah saja yang cocok; lebih dari satu = ragu, biar Admin yang memilih. */
function single(ids: Iterable<string>): string | null {
  const unique = new Set(ids)
  return unique.size === 1 ? [...unique][0] : null
}

const isPostal = (word: string) => /^\d{1,5}$/.test(word)

/** Kode pos 5 angka → wilayah dengan awalan kode pos terpanjang yang cocok. */
function areaFromPostalCode(text: string, areas: readonly ShippingArea[]): string | null {
  const prefixes = areas.flatMap((area) =>
    splitKeywords(area.keywords)
      .filter(isPostal)
      .map((prefix) => ({ id: area.id, prefix })),
  )
  const found: string[] = []
  for (const [, code] of text.matchAll(/ (\d{5}) /g)) {
    const best = prefixes
      .filter((item) => code.startsWith(item.prefix))
      .sort((a, b) => b.prefix.length - a.prefix.length)[0]
    if (best) found.push(best.id)
  }
  return single(found)
}

/**
 * Tebak wilayah ongkir dari alamat (sudah termasuk isian "Kota/Wilayah:"). Urutan: nama
 * wilayah ("Jakarta Selatan"), lalu kata kunci (kecamatan, kawasan, singkatan), lalu kode pos.
 * Ragu atau tidak dikenal → null (Admin memilih). Mengembalikan id wilayah.
 */
export function guessArea(
  address: string | null | undefined,
  areas: readonly ShippingArea[],
): string | null {
  if (!address?.trim() || areas.length === 0) return null
  const text = normalize(address)
  const names = areas.map((area) => ({ id: area.id, word: normalize(area.name).trim() }))
  const keywords = areas.flatMap((area) =>
    splitKeywords(area.keywords)
      .filter((word) => !isPostal(word))
      .map((word) => ({ id: area.id, word })),
  )
  return (
    single(hitsOf(text, names).map((hit) => hit.id)) ??
    single(hitsOf(text, keywords).map((hit) => hit.id)) ??
    areaFromPostalCode(text, areas)
  )
}
