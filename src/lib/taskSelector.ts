/**
 * タスクの仕分けロジック。
 *
 * 基準は **「誰が・どこでできるか」**。残り時間はその次に効く。
 *
 *   1. AI ができるか → できるなら AI がやる（人の時間を1分も使わない）
 *   2. 現地でしかできない仕事か → 車内にいる限り誰にもできない。到着後に回す
 *   3. 人の仕事なら、誰の仕事か
 *        佐藤（運転席）  : 手が塞がっているので【いま不可】。到着後に回す
 *        鈴木（助手席）  : 手が空いているので候補になる
 *   4. 到着までに終わるか（作業可能時間 = max(0, 到着まで − 到着前バッファ)）
 *
 * このモジュールは cabinState.ts を import しない（バッファ値は引数で注入する）。
 * 依存は tasks.ts のみ = 一方向 DAG を保つための境界。
 */

import { TASKS, byPriorityThenDuration } from './tasks.ts'
import type { CabinTask, TaskId } from './tasks.ts'

export interface SelectInput {
  /** 到着までの残り時間（分） */
  readonly remainingMinutes: number
  /** 到着前バッファ（分）。駐車・降車の準備ぶん */
  readonly bufferMinutes: number
  /**
   * 運転者の手が空いているか。
   * **7ビートすべてで false**（＝手動運転）。
   * true にすると佐藤のタスクも「いまやる」側に入る = 自動運転の世界。
   */
  readonly driverHandsFree: boolean
  /** 完了済みで候補から外すもの */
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
 * そのタスクを「いま車内で人が手を動かせる」か。
 *
 * **時間の判定より手前に置くこと。** 「残り32分もあるのに商談での価格判断ができない」
 * ことがこのデモの主張であり、理由は時間の不足ではなく**まだ車の中にいるから**である。
 */
export function canWorkNow(
  task: CabinTask,
  driverHandsFree: boolean,
): boolean {
  // AI がやるものは人の候補ではない
  if (task.owner === 'ai') return false
  // 現地でしかできない仕事。車内では誰がやろうとしても不可（時間の問題ではない）
  if (task.onSiteOnly === true) return false
  // 運転席。運転中は時間がいくら余っていても不可（現在このタスクは0件）
  if (task.owner === 'takeru') return driverHandsFree
  // 助手席。手が空いている
  return true
}

/**
 * いま人がやるタスクを選ぶ。
 *
 * 仕様成立の必須点（docs/design/demo-requirements.md「実装上の必須3点」）:
 * 1. 担当の判定（`canWorkNow`）を時間の判定より先に行う
 * 2. `所要 <= budget` で採用（`<` にしない）
 * 3. 溢れたら【打ち切る】（prefix セマンティクス）。「入るものを探して拾い続ける」
 *    実装にすると、発表者が即興で残り時間をずらしたときに提示順が優先度順から崩れる
 */
export function selectNowIds(
  tasks: readonly CabinTask[],
  input: SelectInput,
): readonly TaskId[] {
  let budget = workableMinutes(input.remainingMinutes, input.bufferMinutes)
  const selected: TaskId[] = []

  // 元配列は readonly なのでコピーしてから並べ替える
  for (const task of [...tasks].sort(byPriorityThenDuration)) {
    if (!canWorkNow(task, input.driverHandsFree)) continue
    if (input.excludeIds.includes(task.id)) continue
    if (task.minutes > budget) break

    selected.push(task.id)
    budget -= task.minutes
  }

  return selected
}

/* ------------------------------------------------------------------ *
 * DEV 限定の自己検査
 *
 * テスト基盤がないため、これが唯一の回帰検知。
 * ------------------------------------------------------------------ */

if (import.meta.env.DEV) {
  const BUFFER = 5

  // ビート4: 到着32分 → 鈴木の車内3件（t08 / t07 / t10）が「いま」に入る
  const beat4 = selectNowIds(TASKS, {
    remainingMinutes: 32,
    bufferMinutes: BUFFER,
    driverHandsFree: false,
    excludeIds: [],
  })
  if (beat4.length !== 3) {
    console.warn(
      `[taskSelector] 自己検査NG: 到着32分は「いま」3件のはずが ${String(beat4.length)} 件 (${beat4.join(', ')})。` +
        '担当・場所の判定が時間の判定より先に来ているか確認してください。',
    )
  }

  /*
    **運転者には1件も割り当てない。** これが設計の中心条件なので、
    「運転者のタスクが『いま』に入らないか」ではなく「そもそも存在しないか」を検査する。
  */
  const driverTasks = TASKS.filter((t) => t.owner === 'takeru')
  if (driverTasks.length > 0) {
    console.warn(
      `[taskSelector] 自己検査NG: 運転者（佐藤）に ${String(driverTasks.length)} 件 ` +
        `(${driverTasks.map((t) => t.id).join(', ')}) 割り当てられています。` +
        '運転者には画面も仕事も渡さない、がこのデモの中心条件です。',
    )
  }

  /*
    運転席の分岐そのものが生きているかの検査。
    タスクが0件になっても分岐は残す（質疑「自動運転で手が空いたら？」への答えがこれ）。
    実タスクがないので、判定用のタスクを合成して直接検査する。
  */
  const driverProbe: CabinTask = {
    id: 't07',
    label: { ja: '（検査用）運転者のタスク', en: '(probe) driver task' },
    owner: 'takeru',
    minutes: 1,
    priority: 0,
    durationLabel: { ja: '1分', en: '1 min' },
  }
  if (canWorkNow(driverProbe, false)) {
    console.warn(
      '[taskSelector] 自己検査NG: 運転中なのに運転者のタスクが「いま」可能と判定されました。',
    )
  }
  if (!canWorkNow(driverProbe, true)) {
    console.warn(
      '[taskSelector] 自己検査NG: driverHandsFree の分岐が失われています。',
    )
  }

  /*
    結末の回帰検知（**この検査が最も重要**）。
    残り時間をどうずらしても、現地でしかできない仕事が「いま」に入ってはいけない。
    ここが崩れると、車内で商談の価格判断を済ませたことになり、
    「あとは商談だけ」という結末そのものが壊れる。
  */
  const onSiteIds = new Set(
    TASKS.filter((t) => t.onSiteOnly === true).map((t) => t.id),
  )
  for (let remaining = 0; remaining <= 120; remaining += 1) {
    const picked = selectNowIds(TASKS, {
      remainingMinutes: remaining,
      bufferMinutes: BUFFER,
      driverHandsFree: false,
      excludeIds: [],
    })
    const leaked = picked.filter((id) => onSiteIds.has(id))
    if (leaked.length > 0) {
      console.warn(
        `[taskSelector] 自己検査NG: 到着${String(remaining)}分で現地専用のタスクが提示されました (${leaked.join(', ')})。` +
          '車内で終えられない仕事が「いま」に入っています。',
      )
      break
    }
  }
}
