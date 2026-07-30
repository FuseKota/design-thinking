/**
 * 動画フレームの TODO リスト11件を再現したタスクデータ。
 *
 * 出典: docs/design/demo-requirements.md「タスクデータ（動画フレームの11件を再現）」
 * ラベルは動画の英語表記のまま（観察への忠実さを保つため意訳しない）。
 *
 * このモジュールは他の src/lib に依存しない（依存グラフの葉）。
 */

export type TaskId =
  | 't01'
  | 't02'
  | 't03'
  | 't04'
  | 't05'
  | 't06'
  | 't07'
  | 't08'
  | 't09'
  | 't10'
  | 't11'

/** duty = 片付けるべき用事 / joy = 本来は回復の手段（タスクとして消化させない） */
export type TaskKind = 'duty' | 'joy'

export interface CabinTask {
  readonly id: TaskId
  /** 画面表示用。動画フレームの英語表記をそのまま使う */
  readonly label: string
  readonly kind: TaskKind
  /** 所要（分） */
  readonly minutes: number
  /** ソートキー。小さいほど期限が近い。文字列では「数日」と「5日」の順序が決まらないため数値で持つ */
  readonly deadlineDays: number
  /** 画面表示用の期限表現 */
  readonly deadlineLabel: string
}

/** 期限が未定のタスク。duty の最後尾に来るが joy よりは前 */
export const DEADLINE_UNDECIDED = 9_000
/** 期限が存在しないタスク（joy）。ソート上の最後尾 */
export const DEADLINE_NONE = 9_999

export const TASKS: readonly CabinTask[] = [
  {
    id: 't01',
    label: "Dan's medication schedule",
    kind: 'duty',
    minutes: 5,
    deadlineDays: 0,
    deadlineLabel: '今日',
  },
  {
    id: 't02',
    label: 'Dan Field trip volunteer',
    kind: 'duty',
    minutes: 4,
    deadlineDays: 3,
    deadlineLabel: '数日後',
  },
  {
    id: 't03',
    label: "Clair's birthday in 5 days",
    kind: 'duty',
    minutes: 7,
    deadlineDays: 5,
    deadlineLabel: '5日後',
  },
  {
    id: 't04',
    label: 'Lunch with Julia (Thai)',
    kind: 'duty',
    minutes: 3,
    deadlineDays: DEADLINE_UNDECIDED,
    deadlineLabel: '未定',
  },
  {
    id: 't05',
    label: 'Medical appointment',
    kind: 'duty',
    minutes: 6,
    deadlineDays: DEADLINE_UNDECIDED,
    deadlineLabel: '未定',
  },
  {
    id: 't06',
    label: 'Credit card balance',
    kind: 'duty',
    minutes: 8,
    deadlineDays: 30,
    deadlineLabel: '月内',
  },
  {
    id: 't07',
    label: 'Car maintenance due in 2 months',
    kind: 'duty',
    minutes: 10,
    deadlineDays: 60,
    deadlineLabel: '2か月後',
  },
  {
    id: 't08',
    label: "Alan's wedding in 3 months",
    kind: 'duty',
    minutes: 20,
    deadlineDays: 90,
    deadlineLabel: '3か月後',
  },
  {
    id: 't09',
    label: '5 notifications in Facebook',
    kind: 'joy',
    minutes: 2,
    deadlineDays: DEADLINE_NONE,
    deadlineLabel: '—',
  },
  {
    id: 't10',
    label: '16 in Instagram',
    kind: 'joy',
    minutes: 5,
    deadlineDays: DEADLINE_NONE,
    deadlineLabel: '—',
  },
  {
    id: 't11',
    label: '3 unfinished movie / series in Netflix',
    kind: 'joy',
    minutes: 60,
    deadlineDays: DEADLINE_NONE,
    deadlineLabel: '—',
  },
]

/**
 * 期限が近い順 → 同期限なら所要が短い順。
 * 最後に id で決着させ、環境に依らず順序が一意に決まるようにしている。
 */
export function byDeadlineThenDuration(a: CabinTask, b: CabinTask): number {
  if (a.deadlineDays !== b.deadlineDays) return a.deadlineDays - b.deadlineDays
  if (a.minutes !== b.minutes) return a.minutes - b.minutes
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}
