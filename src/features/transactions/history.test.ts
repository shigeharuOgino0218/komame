import { describe, expect, it } from "vitest"

import {
  afterCursorFilter,
  compareHistory,
  countsTowardTotals,
  groupByDay,
  HISTORY_PAGE_SIZE,
  nextCursor,
  removeFromPages,
  replaceInPages,
  restoreToPages,
  savingsDelta,
  type HistoryItem,
} from "@/features/transactions/history"

function item(
  id: string,
  occurred_on: string,
  created_at: string,
  amount = 100,
  type = "expense"
): HistoryItem {
  return {
    id,
    household_id: "h",
    type,
    amount,
    occurred_on,
    created_at,
    memo: null,
    funding: type === "income" ? "savings" : "budget",
    category_id: null,
    payment_method_id: null,
    category: null,
    payment_method: null,
  }
}

describe("compareHistory", () => {
  it("利用日 → 記録日時 → id の新しい順", () => {
    const rows = [
      item("a", "2026-09-28", "2026-09-29T01:00:00+00:00"),
      item("b", "2026-09-29", "2026-09-29T00:00:00+00:00"),
      item("c", "2026-09-29", "2026-09-29T02:00:00+00:00"),
      item("d", "2026-09-29", "2026-09-29T02:00:00+00:00"),
    ]
    expect(rows.sort(compareHistory).map((row) => row.id)).toEqual([
      "d",
      "c",
      "b",
      "a",
    ])
  })
})

describe("afterCursorFilter", () => {
  it("記録日時は引用符で囲む", () => {
    expect(
      afterCursorFilter({
        occurred_on: "2026-09-29",
        created_at: "2026-09-29T01:02:03.456+00:00",
        id: "x",
      })
    ).toBe(
      'occurred_on.lt.2026-09-29,and(occurred_on.eq.2026-09-29,created_at.lt."2026-09-29T01:02:03.456+00:00"),and(occurred_on.eq.2026-09-29,created_at.eq."2026-09-29T01:02:03.456+00:00",id.lt.x)'
    )
  })
})

describe("nextCursor", () => {
  it("ページが埋まっていれば最後の行、足りなければ終わり", () => {
    const full = Array.from({ length: HISTORY_PAGE_SIZE }, (_, i) =>
      item(`${i}`, "2026-09-29", "2026-09-29T00:00:00+00:00")
    )
    expect(nextCursor(full)).toEqual({
      occurred_on: "2026-09-29",
      created_at: "2026-09-29T00:00:00+00:00",
      id: `${HISTORY_PAGE_SIZE - 1}`,
    })
    expect(nextCursor(full.slice(1))).toBeUndefined()
  })
})

describe("groupByDay", () => {
  it("日ごとにまとめ、支出と貯金への追加を別々に合計する", () => {
    const days = groupByDay([
      item("a", "2026-09-29", "2026-09-29T02:00:00+00:00", 300),
      item("d", "2026-09-29", "2026-09-29T01:30:00+00:00", 50000, "income"),
      item("b", "2026-09-29", "2026-09-29T01:00:00+00:00", 200),
      item("c", "2026-09-27", "2026-09-27T01:00:00+00:00", 100),
    ])
    expect(
      days.map(({ date, total, deposit, items }) => ({
        date,
        total,
        deposit,
        ids: items.map((row) => row.id),
      }))
    ).toEqual([
      { date: "2026-09-29", total: 500, deposit: 50000, ids: ["a", "d", "b"] },
      { date: "2026-09-27", total: 100, deposit: 0, ids: ["c"] },
    ])
  })

  it("行がなければ空", () => {
    expect(groupByDay([])).toEqual([])
  })
})

describe("savingsDelta", () => {
  it("貯金への追加は増え、貯金からの支出は減り、予算の支出は変えない", () => {
    expect(
      savingsDelta({ type: "income", funding: "savings", amount: 500 })
    ).toBe(500)
    expect(
      savingsDelta({ type: "expense", funding: "savings", amount: 500 })
    ).toBe(-500)
    expect(
      savingsDelta({ type: "expense", funding: "budget", amount: 500 })
    ).toBe(0)
  })
})

describe("removeFromPages / restoreToPages", () => {
  const a = item("a", "2026-09-29", "2026-09-29T02:00:00+00:00")
  const b = item("b", "2026-09-28", "2026-09-28T02:00:00+00:00")
  const c = item("c", "2026-09-27", "2026-09-27T02:00:00+00:00")

  it("消した行を元の位置に戻す", () => {
    const removed = removeFromPages([[a, b], [c]], "b")
    expect(removed).toEqual([[a], [c]])
    expect(restoreToPages(removed, b)).toEqual([[a, b], [c]])
  })

  it("最後の行も戻せる", () => {
    expect(restoreToPages([[a, b]], c)).toEqual([[a, b, c]])
  })

  it("読み込み済みの範囲より後ろの行は差し込まない", () => {
    const full = Array.from({ length: HISTORY_PAGE_SIZE }, () => a)
    expect(restoreToPages([full], c)).toEqual([full])
  })
})

describe("replaceInPages", () => {
  const a = item("a", "2026-09-29", "2026-09-29T02:00:00+00:00")
  const b = item("b", "2026-09-28", "2026-09-28T02:00:00+00:00")
  const c = item("c", "2026-09-27", "2026-09-27T02:00:00+00:00")

  it("内容を差し替え、利用日が変わったら並べ直す", () => {
    const edited = { ...c, amount: 999, occurred_on: "2026-09-30" }
    expect(replaceInPages([[a, b, c]], edited)).toEqual([[edited, a, b]])
  })
})

describe("countsTowardTotals", () => {
  it("予算から払った支出だけ", () => {
    expect(countsTowardTotals({ type: "expense", funding: "budget" })).toBe(
      true
    )
    expect(countsTowardTotals({ type: "expense", funding: "savings" })).toBe(
      false
    )
    expect(countsTowardTotals({ type: "income", funding: "savings" })).toBe(
      false
    )
  })
})
