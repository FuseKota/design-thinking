/**
 * タスクの出し分けロジック。
 *
 * 「残りの移動時間内に確実に終わるものだけを出す」というデモの中核。
 * 渋滞は残り時間を増やす要因として作用し、結果として「できることが増える」。
 *
 * このモジュールは cabinState.ts を import しない（バッファ値と上限は引数で注入する）。
 * 依存は tasks.ts のみ = 一方向 DAG を保つための境界。
 */

import { TASKS, byDeadlineThenDuration } from './tasks.ts'
import type { CabinTask, TaskId } from './tasks.ts'

export interface SelectInput {
  /** 到着までの残り時間（分） */
  readonly remainingMinutes: number
  /** 到着前バッファ（分）。ここは削らない */
  readonly bufferMinutes: number
  /** 同時に見せる上限。done + doable の「スレート」に掛ける */
  readonly maxConcurrent: number
  /** すでにスレートを占有している件数（done + doable） */
  readonly surfacedCount: number
  /** done / deferred 済みで候補から外すもの */
  readonly excludeIds: readonly TaskId[]
}

/** 作業可能時間 = max(0, 残り時間 − 到着前バッファ) */
export function workableMinutes(
  remainingMinutes: number,
  bufferMinutes: number,
): number {
  return Math.max(0, remainingMinutes - bufferMinutes)
}

/**
 * 今できるタスクを選ぶ。
 *
 * 仕様成立の必須3点（docs/design/demo-requirements.md「実装上の必須3点」）:
 * 1. joy は明示的に除外する。「期限なしだから自然に最後に回る」では条件次第で提示されてしまう
 * 2. 溢れたら【打ち切る】（prefix セマンティクス）。「入るものを探して拾い続ける」実装にすると
 *    残り22分で Facebook が単独提示され、デモ自身が主張を否定する挙動になる
 * 3. `所要 <= budget` で採用（`>` で break）。`<` で書くと残り25分（budget 5）で
 *    所要5分の t01 が落ちてビート2が0件になる
 */
export function selectDoableIds(
  tasks: readonly CabinTask[],
  input: SelectInput,
): readonly TaskId[] {
  let budget = workableMinutes(input.remainingMinutes, input.bufferMinutes)
  let slots = input.maxConcurrent - input.surfacedCount
  const selected: TaskId[] = []

  // 元配列は readonly なのでコピーしてから並べ替える
  for (const task of [...tasks].sort(byDeadlineThenDuration)) {
    if (task.kind === 'joy') continue
    if (input.excludeIds.includes(task.id)) continue
    if (slots <= 0) break
    if (task.minutes > budget) break

    selected.push(task.id)
    budget -= task.minutes
    slots -= 1
  }

  return selected
}

/* ------------------------------------------------------------------ *
 * DEV 限定の自己検査
 *
 * テスト基盤がないため、これが唯一の回帰検知。
 * 仕様は閾値の真上に乗っている（残り24分→0件 / 25分→1件、バッファ20分は動かせない）ので、
 * 定数やソート順を触った瞬間に dev サーバのコンソールで気づけるようにしている。
 * ------------------------------------------------------------------ */

if (import.meta.env.DEV) {
  const BUFFER = 20
  const CAP = 3

  // ビート2: 残り25分・スレート0件 → 1件（t01 の5分が budget 5分とちょうど同値）
  const beat2 = selectDoableIds(TASKS, {
    remainingMinutes: 25,
    bufferMinutes: BUFFER,
    maxConcurrent: CAP,
    surfacedCount: 0,
    excludeIds: [],
  })
  if (beat2.length !== 1) {
    console.warn(
      `[taskSelector] 自己検査NG: 残り25分は doable 1件のはずが ${beat2.length} 件 (${beat2.join(', ')})。` +
        'バッファ20分・採用条件 <= ・prefix 打ち切りのどれかが壊れています。',
    )
  }

  // ビート4: 残り40分・done 1件 → doable 2件（スレート合計3件）
  const beat4 = selectDoableIds(TASKS, {
    remainingMinutes: 40,
    bufferMinutes: BUFFER,
    maxConcurrent: CAP,
    surfacedCount: 1,
    excludeIds: ['t01'],
  })
  if (beat4.length + 1 !== 3) {
    console.warn(
      `[taskSelector] 自己検査NG: 残り40分はスレート合計3件のはずが ${beat4.length + 1} 件 (doable: ${beat4.join(', ')})。` +
        '上限3件が done+doable ではなく doable のみに掛かっていると、ビート6の預かりが8件になりません。',
    )
  }

  // 全域検査: 残り0〜120分のどこでも joy（Facebook / Instagram / Netflix）は選ばれない
  const joyIds = new Set(TASKS.filter((t) => t.kind === 'joy').map((t) => t.id))
  for (let remaining = 0; remaining <= 120; remaining += 1) {
    const picked = selectDoableIds(TASKS, {
      remainingMinutes: remaining,
      bufferMinutes: BUFFER,
      maxConcurrent: CAP,
      surfacedCount: 0,
      excludeIds: [],
    })
    const leaked = picked.filter((id) => joyIds.has(id))
    if (leaked.length > 0) {
      console.warn(
        `[taskSelector] 自己検査NG: 残り${remaining}分で joy が提示されました (${leaked.join(', ')})。` +
          '「楽しみは移動時間に消化するものではない」という主張が崩れます。',
      )
      break
    }
  }
}
