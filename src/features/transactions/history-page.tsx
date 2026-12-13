import { PiggyBankIcon, PlusIcon } from "lucide-react"
import * as React from "react"
import { Link, useNavigate } from "react-router"

import { cn } from "cn"

import { BrandMark } from "@/components/brand-mark"
import { PageHeader } from "@/components/page-header"
import { SettingsLink } from "@/components/settings-link"
import { buttonVariants } from "@/components/ui/button"
import { MasterIcon } from "@/features/masters/master-icon"
import { useHouseholdId } from "@/features/masters/queries"
import { TransactionSheet } from "@/features/transactions/components/transaction-sheet"
import {
  groupByDay,
  isDeposit,
  type HistoryItem,
} from "@/features/transactions/history"
import { useHistory } from "@/features/transactions/queries"
import { useDeleteTransaction } from "@/features/transactions/use-delete-transaction"
import { formatDateLabel, todayYmd } from "@/lib/date"
import { formatYen } from "@/lib/money"

export function HistoryPage() {
  const householdId = useHouseholdId()
  const {
    data,
    isPending,
    isError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useHistory(householdId)
  const days = React.useMemo(() => groupByDay(data?.pages.flat() ?? []), [data])
  const today = todayYmd()

  const deleteTransaction = useDeleteTransaction()
  const navigate = useNavigate()
  const [selected, setSelected] = React.useState<HistoryItem>()
  const [sheetOpen, setSheetOpen] = React.useState(false)

  return (
    <>
      <PageHeader
        title="履歴"
        action={
          <div className="-mr-2 flex items-center gap-1">
            <Link
              to="/savings/deposit"
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
                "rounded-full text-primary"
              )}
            >
              <PlusIcon />
              貯金
            </Link>
            <SettingsLink />
          </div>
        }
      />
      {isPending ? (
        <HistorySkeleton />
      ) : isError ? (
        <Message>
          読み込めませんでした
          <button
            type="button"
            className="text-primary"
            onClick={() => void refetch()}
          >
            再読み込み
          </button>
        </Message>
      ) : days.length === 0 ? (
        <Message>
          まだ記録がありません
          <Link to="/" className="text-primary">
            入力する
          </Link>
        </Message>
      ) : (
        <div className="pb-4">
          {days.map((day) => (
            <section key={day.date}>
              <h2 className="sticky top-0 z-10 flex h-8 items-center justify-between bg-muted px-4 text-xs text-muted-foreground dark:bg-[color-mix(in_oklch,var(--muted)_25%,var(--background))]">
                <span>{formatDateLabel(day.date, today)}</span>
                <span className="flex gap-3 tabular-nums">
                  {day.deposit > 0 && (
                    <span className="text-primary">
                      +{formatYen(day.deposit)}
                    </span>
                  )}
                  {(day.total > 0 || day.deposit === 0) && (
                    <span>{formatYen(day.total)}</span>
                  )}
                </span>
              </h2>
              <ul>
                {day.items.map((item) => (
                  <li key={item.id} className="border-b border-border/60">
                    <HistoryRow
                      item={item}
                      onSelect={() => {
                        setSelected(item)
                        setSheetOpen(true)
                      }}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {hasNextPage && (
            // ページが増えるたびに付け直し、まだ見えていれば続けて読み込む
            <LoadMore
              key={data.pages.length}
              onVisible={() => {
                if (!isFetchingNextPage) void fetchNextPage()
              }}
            />
          )}
        </div>
      )}
      <TransactionSheet
        item={selected}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onEdit={(item) => {
          setSheetOpen(false)
          void navigate(`/history/${item.id}/edit`)
        }}
        onDelete={(item) => {
          setSheetOpen(false)
          deleteTransaction(item)
        }}
      />
    </>
  )
}

function HistoryRow({
  item,
  onSelect,
}: {
  item: HistoryItem
  onSelect: () => void
}) {
  const deposit = isDeposit(item)
  const title = deposit ? "貯金に追加" : (item.category?.name ?? "未分類")
  const sub = deposit
    ? item.memo
    : [item.memo, item.payment_method?.name].filter(Boolean).join("・")

  return (
    <button
      type="button"
      className="flex h-14 w-full touch-manipulation items-center gap-3 px-4 text-left transition-colors active:bg-muted"
      onClick={onSelect}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full",
          deposit
            ? "bg-primary/12 text-primary"
            : "bg-muted text-muted-foreground"
        )}
      >
        {deposit ? (
          <PiggyBankIcon className="size-4.5" aria-hidden="true" />
        ) : (
          <MasterIcon name={item.category?.icon ?? null} className="size-4.5" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm">{title}</span>
        {sub && (
          <span className="truncate text-xs text-muted-foreground">{sub}</span>
        )}
      </div>
      {!deposit && item.funding === "savings" && (
        <span className="shrink-0 rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-medium text-primary">
          貯金から
        </span>
      )}
      <span
        className={cn(
          "shrink-0 text-sm font-medium tabular-nums",
          deposit && "text-primary"
        )}
      >
        {deposit ? "+" : "−"}
        {formatYen(item.amount)}
      </span>
    </button>
  )
}

/** 画面に入ったら続きを読み込む */
function LoadMore({ onVisible }: { onVisible: () => void }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const onVisibleRef = React.useRef(onVisible)
  React.useEffect(() => {
    onVisibleRef.current = onVisible
  })

  React.useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && onVisibleRef.current(),
      { rootMargin: "200px" }
    )
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className="flex h-14 items-center justify-center">
      <BrandMark className="size-5 animate-pulse text-muted-foreground/40" />
    </div>
  )
}

function HistorySkeleton() {
  return (
    <div className="flex flex-col gap-2 px-4 pt-2">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="h-12 rounded-xl bg-muted" />
      ))}
    </div>
  )
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-24 text-center text-sm text-muted-foreground">
      <BrandMark className="size-8 text-muted-foreground/40" />
      {children}
    </div>
  )
}
