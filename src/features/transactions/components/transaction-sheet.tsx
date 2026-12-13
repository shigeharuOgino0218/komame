import { PencilIcon, PiggyBankIcon, Trash2Icon } from "lucide-react"
import type * as React from "react"

import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { MasterIcon } from "@/features/masters/master-icon"
import { isDeposit, type HistoryItem } from "@/features/transactions/history"
import { formatDateLabel, formatDateTime } from "@/lib/date"
import { formatYen } from "@/lib/money"

/** 取引の詳細。下にスワイプか背景のタップで閉じる */
export function TransactionSheet({
  item,
  open,
  onOpenChange,
  onEdit,
  onDelete,
}: {
  /** 閉じるアニメーション中も中身を出すため、閉じても直前の行を渡し続ける */
  item: HistoryItem | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (item: HistoryItem) => void
  onDelete: (item: HistoryItem) => void
}) {
  const deposit = item !== undefined && isDeposit(item)

  return (
    <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
      <DrawerContent>
        {item && (
          <>
            <DrawerHeader className="items-center gap-2 pt-2">
              {deposit ? (
                <span className="flex items-center gap-1.5 text-primary">
                  <PiggyBankIcon className="size-4" aria-hidden="true" />
                  貯金に追加
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <MasterIcon
                    name={item.category?.icon ?? null}
                    className="size-4"
                  />
                  {item.category?.name ?? "未分類"}
                </span>
              )}
              <DrawerTitle
                className={cn(
                  "text-3xl font-semibold tabular-nums",
                  deposit && "text-primary"
                )}
              >
                {deposit ? "+" : "−"}
                {formatYen(item.amount)}
              </DrawerTitle>
            </DrawerHeader>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 p-4">
              <Detail label={deposit ? "日付" : "利用日"}>
                {formatDateLabel(item.occurred_on)}
              </Detail>
              {!deposit && (
                <>
                  <Detail label="支払方法">
                    {item.payment_method?.name ?? "未設定"}
                  </Detail>
                  <Detail label="支払元">
                    {item.funding === "savings" ? "自由貯金" : "予算"}
                  </Detail>
                </>
              )}
              {item.memo && (
                <Detail label="メモ">
                  <span className="break-words whitespace-pre-wrap">
                    {item.memo}
                  </span>
                </Detail>
              )}
              <Detail label="記録日時">
                {formatDateTime(item.created_at)}
              </Detail>
            </dl>
            <DrawerFooter className="grid grid-cols-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button
                variant="secondary"
                className="h-12 rounded-full text-base"
                onClick={() => onEdit(item)}
              >
                <PencilIcon className="size-4" />
                編集
              </Button>
              <Button
                variant="destructive"
                className="h-12 rounded-full text-base"
                onClick={() => onDelete(item)}
              >
                <Trash2Icon className="size-4" />
                削除
              </Button>
            </DrawerFooter>
          </>
        )}
      </DrawerContent>
    </Drawer>
  )
}

function Detail({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </>
  )
}
