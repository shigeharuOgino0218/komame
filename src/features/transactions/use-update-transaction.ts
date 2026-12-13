import { useQueryClient } from "@tanstack/react-query"
import * as React from "react"
import { toast } from "sonner"

import {
  adjustSavingsBalanceCache,
  budgetKeys,
} from "@/features/budget/queries"
import { updateTransaction } from "@/features/transactions/api"
import {
  countsTowardTotals,
  replaceInPages,
  savingsDelta,
  type HistoryItem,
} from "@/features/transactions/history"
import {
  addToTotalsCache,
  removeFromTotalsCache,
  transactionKeys,
  updateHistoryCache,
} from "@/features/transactions/queries"
import { formatYen } from "@/lib/money"

const UNDO_DURATION_MS = 5_000

// 送信中の update。取り消しは update の完了を待ってから元に戻す
const pendingUpdates = new Map<string, Promise<void>>()

function patchOf(item: HistoryItem) {
  return {
    amount: item.amount,
    occurred_on: item.occurred_on,
    category_id: item.category_id,
    payment_method_id: item.payment_method_id,
    memo: item.memo,
    funding: item.funding,
  }
}

/** 楽観的に更新し、トーストの「取り消す」で編集前に戻す */
export function useUpdateTransaction() {
  const queryClient = useQueryClient()

  return React.useCallback(
    (before: HistoryItem, after: HistoryItem, description: string) => {
      const invalidate = () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
          queryClient.invalidateQueries({
            queryKey: budgetKeys.savingsBalanceAll,
          }),
        ])

      // from の内容で反映済みのキャッシュを to の内容に置き換える
      const applyToCache = (from: HistoryItem, to: HistoryItem) => {
        updateHistoryCache(queryClient, (pages) => replaceInPages(pages, to))
        const delta = savingsDelta(to) - savingsDelta(from)
        if (delta !== 0) adjustSavingsBalanceCache(queryClient, delta)
        removeFromTotalsCache(queryClient, to.id)
        if (countsTowardTotals(to)) addToTotalsCache(queryClient, to)
      }

      // 先に送った update の完了を待ってから送る（順番が入れ替わらないように）
      const send = (item: HistoryItem) => {
        const previous = pendingUpdates.get(item.id) ?? Promise.resolve()
        const request = previous
          .catch(() => undefined)
          .then(() => updateTransaction(item.id, patchOf(item)))
        pendingUpdates.set(item.id, request)
        void request
          .catch(() => undefined)
          .finally(() => {
            if (pendingUpdates.get(item.id) === request) {
              pendingUpdates.delete(item.id)
            }
          })
        return request
      }

      let undone = false

      const undo = async () => {
        undone = true
        applyToCache(after, before)
        try {
          await send(before)
          toast("元に戻しました", { id: before.id, duration: 2_000 })
        } catch {
          toast.error("元に戻せませんでした", { id: before.id })
        } finally {
          void invalidate()
        }
      }

      const save = () => {
        undone = false
        applyToCache(before, after)
        toast.success(`${formatYen(after.amount)} に更新`, {
          id: after.id,
          description,
          duration: UNDO_DURATION_MS,
          action: { label: "取り消す", onClick: () => void undo() },
        })

        send(after)
          .then(() => invalidate())
          .catch(() => {
            if (undone) return
            applyToCache(after, before)
            toast.error("更新できませんでした", {
              id: after.id,
              description,
              duration: Infinity,
              closeButton: true,
              action: { label: "再試行", onClick: save },
            })
          })
      }

      save()
    },
    [queryClient]
  )
}
