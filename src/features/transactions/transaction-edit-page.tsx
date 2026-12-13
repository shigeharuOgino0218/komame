import { XIcon } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router"

import { cn } from "cn"

import { BrandMark } from "@/components/brand-mark"
import { PageHeader } from "@/components/page-header"
import { Button, buttonVariants } from "@/components/ui/button"
import { hasEverSetBudget } from "@/features/budget/current-budget"
import { useBudgets, useSavingsBalance } from "@/features/budget/queries"
import { AmountDisplay } from "@/features/entry/components/amount-display"
import { CategoryChips } from "@/features/entry/components/category-chips"
import { DateChip } from "@/features/entry/components/date-chip"
import { Keypad } from "@/features/entry/components/keypad"
import { MemoField } from "@/features/entry/components/memo-field"
import { PaymentMethodChips } from "@/features/entry/components/payment-method-chips"
import { SavingsSwitch } from "@/features/entry/components/savings-switch"
import { useAmountKeyboard } from "@/features/entry/use-amount-keyboard"
import { useEntryForm } from "@/features/entry/use-entry-form"
import {
  useCategories,
  useHouseholdId,
  usePaymentMethods,
} from "@/features/masters/queries"
import {
  isDeposit,
  savingsDelta,
  type HistoryItem,
} from "@/features/transactions/history"
import { useTransaction } from "@/features/transactions/queries"
import { useUpdateTransaction } from "@/features/transactions/use-update-transaction"
import { todayYmd } from "@/lib/date"

/** 履歴の取引を編集する。入力画面と同じ操作で、元の内容から始める */
export function TransactionEditPage() {
  const { id } = useParams<{ id: string }>()
  const { data: item, isPending, isError } = useTransaction(id!)

  const deposit = item ? isDeposit(item) : false
  const header = (
    <PageHeader
      title={deposit ? "貯金への追加を編集" : "支出を編集"}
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
  )

  return (
    <div className="mx-auto flex h-full max-w-md flex-col">
      {header}
      {item ? (
        <EditForm key={item.id} item={item} />
      ) : (
        <div className="flex flex-col items-center gap-3 px-6 py-24 text-center text-sm text-muted-foreground">
          <BrandMark
            className={cn(
              "size-8 text-muted-foreground/40",
              isPending && "animate-pulse"
            )}
          />
          {isPending
            ? null
            : isError
              ? "読み込めませんでした"
              : "この記録は見つかりませんでした"}
        </div>
      )}
    </div>
  )
}

function EditForm({ item }: { item: HistoryItem }) {
  const householdId = useHouseholdId()
  const { data: categories } = useCategories(householdId)
  const { data: paymentMethods } = usePaymentMethods(householdId)
  const { data: budgetRows } = useBudgets(householdId)
  const { data: savingsBalance } = useSavingsBalance(householdId)
  const updateTransaction = useUpdateTransaction()
  const navigate = useNavigate()
  const today = todayYmd()
  const deposit = isDeposit(item)

  const [state, dispatch] = useEntryForm({
    amount: item.amount,
    categoryId: item.category_id,
    paymentMethodId: item.payment_method_id,
    date: item.occurred_on === today ? null : item.occurred_on,
    memo: item.memo ?? "",
    fromSavings: item.funding === "savings",
  })

  // 元から貯金払いなら切り替えを出す。それ以外は入力画面と同じ条件
  const showSavings =
    !deposit &&
    (item.funding === "savings" ||
      (budgetRows !== undefined &&
        (hasEverSetBudget(budgetRows) ||
          (savingsBalance !== undefined && savingsBalance !== 0))))
  const fromSavings = showSavings && state.fromSavings
  // この記録の分を戻した残高から払えるか
  const available =
    savingsBalance === undefined
      ? undefined
      : savingsBalance - savingsDelta(item)
  const savingsShort =
    fromSavings && (available === undefined || state.amount > available)

  const canSave = state.amount > 0 && !savingsShort

  const handleSave = () => {
    if (!canSave) return
    const category =
      state.categoryId === item.category_id
        ? item.category
        : (categories?.find((c) => c.id === state.categoryId) ?? null)
    const paymentMethod =
      state.paymentMethodId === item.payment_method_id
        ? item.payment_method
        : (paymentMethods?.find((m) => m.id === state.paymentMethodId) ?? null)

    const after: HistoryItem = {
      ...item,
      amount: state.amount,
      occurred_on: state.date ?? todayYmd(),
      memo: state.memo.trim() || null,
      ...(deposit
        ? {}
        : {
            category_id: state.categoryId,
            category: category && { name: category.name, icon: category.icon },
            payment_method_id: state.paymentMethodId,
            payment_method: paymentMethod && {
              name: paymentMethod.name,
              icon: paymentMethod.icon,
            },
            funding: fromSavings ? "savings" : "budget",
          }),
    }

    const changed =
      after.amount !== item.amount ||
      after.occurred_on !== item.occurred_on ||
      after.memo !== item.memo ||
      after.category_id !== item.category_id ||
      after.payment_method_id !== item.payment_method_id ||
      after.funding !== item.funding
    if (changed) {
      const description = deposit
        ? "貯金への追加"
        : [
            after.category?.name ?? "未分類",
            after.payment_method?.name,
            after.funding === "savings" && "自由貯金",
          ]
            .filter(Boolean)
            .join("・")
      updateTransaction(item, after, description)
    }
    void navigate("/history")
  }

  useAmountKeyboard({
    onDigit: (key) => dispatch({ type: "digit", key }),
    onBackspace: () => dispatch({ type: "backspace" }),
    onClear: () => dispatch({ type: "clear" }),
    onEnter: handleSave,
  })

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 px-4 pb-3 *:shrink-0">
      <div className="flex min-h-14 flex-1 flex-col justify-end pb-1">
        <AmountDisplay amount={state.amount} />
      </div>

      {showSavings && (
        <SavingsSwitch
          balance={available}
          checked={fromSavings}
          insufficient={savingsShort}
          onToggle={() => dispatch({ type: "toggle-savings" })}
        />
      )}

      <div className="flex gap-1">
        <DateChip
          date={state.date}
          today={today}
          onChange={(date) => dispatch({ type: "set-date", date })}
        />
        <MemoField
          value={state.memo}
          onChange={(memo) => dispatch({ type: "set-memo", memo })}
        />
      </div>

      {!deposit && (
        <>
          <PaymentMethodChips
            paymentMethods={paymentMethods}
            selectedId={state.paymentMethodId}
            onToggle={(id) => dispatch({ type: "toggle-payment-method", id })}
          />
          <CategoryChips
            categories={categories}
            selectedId={state.categoryId}
            onToggle={(id) => dispatch({ type: "toggle-category", id })}
          />
        </>
      )}

      <Keypad
        className={
          deposit
            ? "h-[clamp(168px,calc(100dvh-312px-env(safe-area-inset-top)-env(safe-area-inset-bottom)),300px)]"
            : showSavings
              ? "h-[clamp(168px,calc(100dvh-484px-env(safe-area-inset-top)-env(safe-area-inset-bottom)),300px)]"
              : "h-[clamp(168px,calc(100dvh-436px-env(safe-area-inset-top)-env(safe-area-inset-bottom)),300px)]"
        }
        onDigit={(key) => dispatch({ type: "digit", key })}
        onBackspace={() => dispatch({ type: "backspace" })}
        onClear={() => dispatch({ type: "clear" })}
      />

      <Button
        className="h-13 rounded-full text-base font-semibold"
        disabled={!canSave}
        onClick={handleSave}
      >
        {savingsShort && state.amount > 0 ? "貯金が足りません" : "更新する"}
      </Button>
    </div>
  )
}
