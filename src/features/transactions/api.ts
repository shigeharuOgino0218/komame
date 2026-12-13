import type { TablesInsert } from "@/lib/database.types"
import { supabase } from "@/lib/supabase"

export type NewTransaction = Required<
  Pick<
    TablesInsert<"transactions">,
    | "id"
    | "household_id"
    | "type"
    | "amount"
    | "occurred_on"
    | "category_id"
    | "payment_method_id"
    | "memo"
    | "funding"
  >
>

/**
 * id はクライアント生成。再送しても upsert なので重複しない。
 * created_at は削除の取り消しで元の並び順に戻すときだけ渡す
 */
export async function insertTransaction(
  input: NewTransaction & Pick<TablesInsert<"transactions">, "created_at">
) {
  const { error } = await supabase
    .from("transactions")
    .upsert(input, { onConflict: "id", ignoreDuplicates: true })
  if (error) throw error
}

export async function deleteTransaction(id: string) {
  const { error } = await supabase.from("transactions").delete().eq("id", id)
  if (error) throw error
}

/** 履歴から編集できる項目 */
export type TransactionPatch = Pick<
  NewTransaction,
  | "amount"
  | "occurred_on"
  | "category_id"
  | "payment_method_id"
  | "memo"
  | "funding"
>

export async function updateTransaction(id: string, patch: TransactionPatch) {
  const { error } = await supabase
    .from("transactions")
    .update(patch)
    .eq("id", id)
  if (error) throw error
}
