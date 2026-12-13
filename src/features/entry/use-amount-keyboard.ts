import * as React from "react"

import type { DigitKey } from "@/features/entry/amount"

const DIGIT_KEYS = new Set(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"])

/** PC のキーボードでもテンキーと同じ操作をできるようにする（入力欄にフォーカスがあるときは除く） */
export function useAmountKeyboard({
  onDigit,
  onBackspace,
  onClear,
  onEnter,
}: {
  onDigit: (key: DigitKey) => void
  onBackspace: () => void
  onClear: () => void
  onEnter: () => void
}) {
  const onKeyDown = React.useEffectEvent((event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null
    if (target?.closest("input, textarea, select, [contenteditable='true']")) {
      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return

    if (DIGIT_KEYS.has(event.key)) {
      onDigit(event.key as DigitKey)
    } else if (event.key === "Backspace") {
      onBackspace()
    } else if (event.key === "Escape") {
      onClear()
    } else if (event.key === "Enter" && target?.tagName !== "BUTTON") {
      onEnter()
    } else {
      return
    }
    event.preventDefault()
  })

  React.useEffect(() => {
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])
}
