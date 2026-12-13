import { XIcon } from "lucide-react"
import * as React from "react"
import { Link, useNavigate } from "react-router"

import { cn } from "cn"

import { PageHeader } from "@/components/page-header"
import { Button, buttonVariants } from "@/components/ui/button"
import { useSavingsBalance } from "@/features/budget/queries"
import {
  appendDigit,
  removeLastDigit,
  type DigitKey,
} from "@/features/entry/amount"
import { AmountDisplay } from "@/features/entry/components/amount-display"
import { DateChip } from "@/features/entry/components/date-chip"
import { Keypad } from "@/features/entry/components/keypad"
import { MemoField } from "@/features/entry/components/memo-field"
import { useHouseholdId } from "@/features/masters/queries"
import { useSaveTransaction } from "@/features/transactions/use-save-transaction"
import { todayYmd, type Ymd } from "@/lib/date"
import { formatYen } from "@/lib/money"
import { uuid } from "@/lib/uuid"

const DIGIT_KEYS = new Set(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"])

/** ボーナスなどを自由貯金に手動で追加する。履歴から開く */
export function SavingsDepositPage() {
  const householdId = useHouseholdId()
  const { data: balance } = useSavingsBalance(householdId)
  const saveTransaction = useSaveTransaction()
  const navigate = useNavigate()
  const today = todayYmd()

  const [amount, setAmount] = React.useState(0)
  /** null = 今日 */
  const [date, setDate] = React.useState<Ymd | null>(null)
  const [memo, setMemo] = React.useState("")

  const canSave = amount > 0 && householdId !== undefined

  const handleSave = () => {
    if (!canSave || householdId === undefined) return
    const input = {
      id: uuid(),
      household_id: householdId,
      type: "income",
      amount,
      occurred_on: date ?? todayYmd(),
      category_id: null,
      payment_method_id: null,
      memo: memo.trim() || null,
      funding: "savings",
    }
    saveTransaction(input, input.memo ?? "自由貯金", {
      historyItem: {
        ...input,
        created_at: new Date().toISOString(),
        category: null,
        payment_method: null,
      },
    })
    void navigate("/history")
  }

  // PC のキーボードでも入力できるようにする（入力欄にフォーカスがあるときは除く）
  const onKeyDown = React.useEffectEvent((event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null
    if (target?.closest("input, textarea, select, [contenteditable='true']")) {
      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return

    if (DIGIT_KEYS.has(event.key)) {
      setAmount((value) => appendDigit(value, event.key as DigitKey))
    } else if (event.key === "Backspace") {
      setAmount(removeLastDigit)
    } else if (event.key === "Escape") {
      setAmount(0)
    } else if (event.key === "Enter" && target?.tagName !== "BUTTON") {
      handleSave()
    } else {
      return
    }
    event.preventDefault()
  })

  React.useEffect(() => {
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <div className="mx-auto flex h-full max-w-md flex-col">
      <PageHeader
        title="貯金に追加"
        action={
          <Link
            to="/history"
            aria-label="閉じる"
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon" }),
              "-mr-2 text-muted-foreground"
            )}
          >
            <XIcon className="size-5" />
          </Link>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-4 pb-3 *:shrink-0">
        <p className="flex items-center justify-between text-sm text-muted-foreground">
          自由貯金の残高
          <span
            className={cn(
              "font-medium text-foreground tabular-nums",
              balance !== undefined && balance < 0 && "text-destructive"
            )}
          >
            {balance === undefined ? "–" : formatYen(balance)}
            {amount > 0 && balance !== undefined && (
              <span className="text-primary">
                {" "}
                → {formatYen(balance + amount)}
              </span>
            )}
          </span>
        </p>

        <div className="flex min-h-14 flex-1 flex-col justify-end pb-1">
          <AmountDisplay amount={amount} />
        </div>

        <div className="flex gap-1">
          <DateChip date={date} today={today} onChange={setDate} />
          <MemoField value={memo} onChange={setMemo} />
        </div>

        <Keypad
          className="h-[clamp(168px,calc(100dvh-340px-env(safe-area-inset-top)-env(safe-area-inset-bottom)),300px)]"
          onDigit={(key) => setAmount((value) => appendDigit(value, key))}
          onBackspace={() => setAmount(removeLastDigit)}
          onClear={() => setAmount(0)}
        />

        <Button
          className="h-13 rounded-full text-base font-semibold"
          disabled={!canSave}
          onClick={handleSave}
        >
          貯金に追加する
        </Button>
      </div>
    </div>
  )
}
