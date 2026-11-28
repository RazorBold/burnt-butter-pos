import { describe, expect, it } from "vitest"

import { applySort, parseSortOrder, sortParam } from "./sort"

describe("urutan Terlama / Terbaru", () => {
  it("bawaan Terlama; hanya ?urut=terbaru yang mengubahnya", () => {
    expect(parseSortOrder({})).toBe("terlama")
    expect(parseSortOrder({ urut: "terbaru" })).toBe("terbaru")
    expect(parseSortOrder({ urut: ["terbaru", "terlama"] })).toBe("terbaru")
    expect(parseSortOrder({ urut: "acak" })).toBe("terlama")
  })

  it("Terlama tidak ditulis ke URL", () => {
    expect(sortParam("terlama")).toBeUndefined()
    expect(sortParam("terbaru")).toBe("terbaru")
  })

  it("Terbaru membalik daftar tanpa mengubah aslinya", () => {
    const rows = [1, 2, 3]
    expect(applySort(rows, "terbaru")).toEqual([3, 2, 1])
    expect(applySort(rows, "terlama")).toEqual([1, 2, 3])
    expect(rows).toEqual([1, 2, 3])
  })
})
