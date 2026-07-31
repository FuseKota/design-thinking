import type { ReactElement } from 'react'
import type { CabinTask, TaskId } from '../lib/tasks.ts'
import { OWNER_LABEL } from '../lib/tasks.ts'
import type { TaskStatus } from '../lib/cabinState.ts'
import type { Locale, Localized } from '../lib/i18n.ts'
import { UI, countText, t } from '../lib/i18n.ts'
import './TaskPanel.css'

/**
 * 行に出す状態テキスト。**色だけに情報を載せないための一次表現**なので、
 * ここを空にしてはいけない（グレースケールでも6状態が判別できることが受入基準）。
 * 完了（`ai-done` / `human-done`）はチップを持たず、☑ と打ち消し線で区別する。
 *
 * ⚠️ 語法の要点は `human-later` の **「到着後」**。
 * 「あとで」「保留」ではなく、**いつやるかが決まっている**ことを出す。
 * 現地でしかできないという理由は列見出しの注記が担う（行の幅では書き切れない）。
 */
const EMPTY: Localized = { ja: '', en: '' }

const CHIP_TEXT: Readonly<Record<TaskStatus, Localized>> = {
  unsorted: EMPTY,
  'ai-queued': UI.chipAiQueued,
  'ai-done': EMPTY,
  'human-now': UI.chipHumanNow,
  'human-done': EMPTY,
  'human-later': UI.chipHumanLater,
}

/** スクリーンリーダー用。チェックボックスは装飾扱いにしてあるのでここで状態を補う */
const STATE_TEXT: Readonly<Record<TaskStatus, Localized>> = {
  unsorted: UI.stateUnsorted,
  'ai-queued': UI.stateAiQueued,
  'ai-done': UI.stateAiDone,
  'human-now': UI.stateHumanNow,
  'human-done': UI.stateHumanDone,
  'human-later': UI.stateHumanLater,
}

/** ☑ を出す状態 */
function isDone(status: TaskStatus): boolean {
  return status === 'ai-done' || status === 'human-done'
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
  /** 仕分け前は担当名を出さない（**担当が決まっていないことが問題提起**なので） */
  readonly showOwner: boolean
  readonly locale: Locale
}

function TaskItem({
  task,
  status,
  showOwner,
  locale,
}: TaskItemProps): ReactElement {
  const chip = t(CHIP_TEXT[status], locale)

  return (
    <li className={`task-row task-row--${status}`}>
      <CheckBox checked={isDone(status)} />
      <span className="task-row__label">{t(task.label, locale)}</span>
      <span className="task-row__meta">
        {showOwner ? (
          <span className="task-row__owner">
            {t(OWNER_LABEL[task.owner], locale)}
          </span>
        ) : null}
        {chip ? <span className="task-row__chip">{chip}</span> : null}
        <span className="task-row__duration">
          {t(task.durationLabel, locale)}
        </span>
        <span className="task-row__sr">{t(STATE_TEXT[status], locale)}</span>
      </span>
    </li>
  )
}

interface TaskColumnProps {
  readonly column: 'ai' | 'human'
  readonly title: Localized
  readonly note: Localized
  readonly tasks: readonly CabinTask[]
  readonly statuses: Readonly<Record<TaskId, TaskStatus>>
  readonly showOwner: boolean
  /** 仕分け前の人列は中身が空。支援技術からも外す */
  readonly hidden: boolean
  readonly locale: Locale
}

function TaskColumn(props: TaskColumnProps): ReactElement {
  const { column, title, note, tasks, statuses, showOwner, hidden, locale } =
    props

  return (
    <section
      className="task-column"
      data-column={column}
      aria-hidden={hidden}
      aria-label={t(title, locale)}
    >
      <h3 className="task-column__head">
        <span className="task-column__title">{t(title, locale)}</span>
        <span className="task-column__count">
          {countText(tasks.length, locale)}
        </span>
      </h3>
      <p className="task-column__note">{t(note, locale)}</p>
      <ul className="task-column__list" role="list">
        {tasks.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            status={statuses[task.id]}
            showOwner={showOwner}
            locale={locale}
          />
        ))}
      </ul>
    </section>
  )
}

export interface TaskPanelProps {
  readonly tasks: readonly CabinTask[]
  readonly statuses: Readonly<Record<TaskId, TaskStatus>>
  /** false = ビート1〜3。1列のまま（担当が決まっていない） */
  readonly sorted: boolean
  /** true = ビート7。人に残った仕事だけを浮かび上がらせる */
  readonly arrived: boolean
  readonly locale: Locale
}

/**
 * TaskPanel — このデモの見せ場を担う視覚要素。
 *
 * 背負っている落差は **「10件が1列に積まれた状態 → 2列に割れて、誰がやるかが決まる」**。
 * そのために次の3点を崩さない。
 *
 * 1. **仕分け前は担当名を出さない。** 「やることが多い」のではなく
 *    **誰がやるか決まっていないから全部が自分の重さに見える**、が問題提起なので、
 *    ここで担当が見えていると仕分けの価値が消える。
 * 2. **1列 → 2列の変化はレイアウトの跳ねとして見せる。** ここは transform / opacity
 *    だけで済ませる方針の唯一の例外。1回きりの変化で、跳ねること自体が
 *    「割れた」という意味になる（右列の行はそのあと opacity + translateX で入る）。
 * 3. **到着してもリストを消さない。** 消えるのではなく、車内で終えられなかった
 *    1件（商談での価格判断）だけが浮かび上がる。**残っていることが結論**であって、
 *    やり残しではない。移動時間で片付くものは片付き、本業だけが残る。
 */
export function TaskPanel({
  tasks,
  statuses,
  sorted,
  arrived,
  locale,
}: TaskPanelProps): ReactElement {
  // 仕分け前は全件を1列に積む。仕分け後だけ AI / 人に分かれる
  const aiTasks = sorted ? tasks.filter((task) => task.owner === 'ai') : tasks
  const humanTasks = sorted ? tasks.filter((task) => task.owner !== 'ai') : []

  return (
    <section
      className="task-panel"
      data-sorted={sorted ? 'true' : 'false'}
      data-arrived={arrived ? 'true' : 'false'}
    >
      {/* 到着時に前へ出る暖色のグロウ。空白を作るためではなく、
          「片づいた」を色温度で支えるために敷いてある。 */}
      <div className="task-panel__glow" aria-hidden="true" />

      <div className="task-panel__body">
        <div className="task-panel__columns">
          <TaskColumn
            column="ai"
            title={sorted ? UI.colAiTitle : UI.colUnsortedTitle}
            note={sorted ? UI.colAiNote : UI.colUnsortedNote}
            tasks={aiTasks}
            statuses={statuses}
            showOwner={sorted}
            hidden={false}
            locale={locale}
          />
          <TaskColumn
            column="human"
            title={UI.colHumanTitle}
            // **運転者に1件も渡していないこと**をここで一度だけ言う。行の幅では書き切れない
            note={UI.colHumanNote}
            tasks={humanTasks}
            statuses={statuses}
            showOwner={sorted}
            hidden={!sorted}
            locale={locale}
          />
        </div>
      </div>
    </section>
  )
}
