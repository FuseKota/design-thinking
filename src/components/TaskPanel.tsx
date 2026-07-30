import type { ReactElement } from 'react'
import type { CabinTask, TaskId } from '../lib/tasks.ts'
import type { TaskStatus } from '../lib/cabinState.ts'
import './TaskPanel.css'

/**
 * 行に出す状態テキスト。**色だけに情報を載せないための一次表現**なので、
 * ここを空にしてはいけない（グレースケールでも4状態が判別できることが受入基準）。
 * pending / done はテキストを持たず、□ / ☑ + 打ち消し線で区別する。
 *
 * ⚠️ doable は「できます」ではなく **「手放せます」**（要件 v2「セリフの語法」）。
 * 「できます」は仕事を勧める言い方で、このデモが最も避けたい
 * 「効率化のデモ」に読まれる。チップはビート2〜6の間ずっと出続け、
 * 画面幅の 44% を占めるパネルの中にあるので、字幕以上に語法が効く。
 */
const CHIP_TEXT: Record<TaskStatus, string> = {
  pending: '',
  doable: 'いま手放せます',
  done: '',
  deferred: '車が預かりました',
}

/** スクリーンリーダー用。チェックボックスは装飾扱いにしてあるのでここで状態を補う */
const STATE_TEXT: Record<TaskStatus, string> = {
  pending: '未着手',
  doable: 'いま手放せます',
  done: '完了',
  deferred: '車が預かりました',
}

/**
 * □ / ☑ を SVG で描く。
 * U+2611 などの文字グリフは環境によって絵文字フォントに落ちて色が付く事故があるため、
 * currentColor を継承する SVG にして描画を確定させている。
 */
function CheckBox({ checked }: { readonly checked: boolean }): ReactElement {
  return (
    <svg
      className="task-row__box"
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1.6" y="1.6" width="16.8" height="16.8" rx="3.4" />
      {checked ? <path d="M5.4 10.3 8.7 13.6 14.9 6.7" /> : null}
    </svg>
  )
}

interface TaskItemProps {
  readonly task: CabinTask
  readonly status: TaskStatus
}

/**
 * 1行。`kind`（duty / joy）は**意図的に見た目を変えない**。
 * 「楽しみまで負債になっている」ことが動画フレームからの発見であり、
 * Netflix や Instagram が用事と同じ見た目で並んでいること自体が主張だから。
 */
function TaskItem({ task, status }: TaskItemProps): ReactElement {
  const chip = CHIP_TEXT[status]

  return (
    <li className={`task-row task-row--${status}`}>
      <CheckBox checked={status === 'done'} />
      <span className="task-row__label">{task.label}</span>
      <span className="task-row__meta">
        {chip ? <span className="task-row__chip">{chip}</span> : null}
        <span className="task-row__deadline">{task.deadlineLabel}</span>
        <span className="task-row__sep" aria-hidden="true">
          ・
        </span>
        <span className="task-row__minutes">{task.minutes}分</span>
        <span className="task-row__sr">{STATE_TEXT[status]}</span>
      </span>
    </li>
  )
}

export interface TaskPanelProps {
  readonly tasks: readonly CabinTask[]
  readonly statuses: Readonly<Record<TaskId, TaskStatus>>
  readonly listVisible: boolean
}

/**
 * TaskPanel — このデモのビフォー / アフターを担う視覚要素。
 *
 * 背負っている落差は **「11件が画面を埋めた状態 → リストが完全に消えて暖色の空白になる」**。
 * そのために次の3点を崩さない。
 *
 * 1. **行数11を常に保つ。** ビート2で沈む10件は薄くするだけで消さない
 *    （ここで消すとビート2で既に「空いた」ように見え、ビート7の落差が半減する）。
 * 2. **クライマックスはアンマウントではなく opacity 遷移。** レイアウトが跳ねると
 *    「壊れた」に見える。消えた後は暖色のグロウだけが残る。
 * 3. **件数・達成数・祝祭表示を一切出さない。** 出した瞬間に効率化デモに寄る。
 */
export function TaskPanel({
  tasks,
  statuses,
  listVisible,
}: TaskPanelProps): ReactElement {
  /**
   * ビート1は全件 pending。1件でも pending を抜けたら「車が絞り込んだ」状態とみなし、
   * 残る pending を沈ませる。props を増やさずにビート1（圧）とビート2以降（沈み）を
   * 描き分けるための導出。
   */
  const focused = tasks.some((task) => statuses[task.id] !== 'pending')

  return (
    <section
      className="task-panel"
      data-list-visible={listVisible ? 'true' : 'false'}
    >
      {/* 暖色のグロウ。常に敷いてあり、リストが消えたときだけ前に出る。
          これがあるのでリストが消えても白い穴・黒い穴が空かない。 */}
      <div className="task-panel__glow" aria-hidden="true" />

      <div className="task-panel__body" aria-hidden={!listVisible}>
        <ul
          className="task-panel__list"
          role="list"
          data-focused={focused ? 'true' : 'false'}
          aria-label="車内タスクリスト"
        >
          {tasks.map((task) => (
            <TaskItem key={task.id} task={task} status={statuses[task.id]} />
          ))}
        </ul>
      </div>
    </section>
  )
}
