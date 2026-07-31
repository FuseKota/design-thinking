/**
 * 今日の営業タスク10件。
 *
 * 出典: docs/design/demo-requirements.md「タスクデータ（今日の営業タスク10件）」
 *
 * このデモの主張は **「誰がやるか」** なので、タスクが持つ最重要の属性は
 * 所要でも期限でもなく `owner`（AI / 佐藤 / 鈴木）である。
 *
 * 表示文字列は `Localized`（日本語と英語の両方が必須）。**片方だけ書くと型エラーになる**ので、
 * 翻訳漏れがビルド時に落ちる。所要・優先度・担当は言語に依存しないのでそのまま持つ。
 *
 * このモジュールは i18n.ts（葉）以外の src/lib に依存しない。
 */

import type { Localized } from './i18n.ts'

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

/**
 * 担当。
 * - `ai`     : AI がやる（人の時間を1分も使わない）
 * - `takeru` : 佐藤（**運転席**）。運転中は手が塞がっているので何もできない
 * - `aoi`    : 鈴木（**助手席**）。手が空いているので今できる
 *
 * **`takeru` のタスクは1件も置かない。** 運転者には画面も仕事も渡さない、が
 * このデモの中心条件だからである。型と `canWorkNow` の分岐は残してあり、
 * 質疑「自動運転で手が空いたら？」に対して**分岐が既にあること**を示せるようにしてある。
 */
export type TaskOwner = 'ai' | 'takeru' | 'aoi'

export interface CabinTask {
  readonly id: TaskId
  readonly label: Localized
  readonly owner: TaskOwner
  /** 所要（分）。`onSiteOnly` のものは 0（時間で判定しない） */
  readonly minutes: number
  /** 走査順。小さいほど先に手を付ける。同値なら所要が短い順 */
  readonly priority: number
  /** 画面表示用の所要表現。`minutes` が 0 のものはここで意味を補う */
  readonly durationLabel: Localized
  /**
   * **現地でしかできない仕事。** 車内にいる限り誰にもできない。
   * 所要0分だからではなく、場所が理由で「いま」に入らない。
   * これが最後まで残ることが、寸劇の結末（人は商談に向かう）になる。
   */
  readonly onSiteOnly?: boolean
}

/** 画面表示用の担当名 */
export const OWNER_LABEL: Readonly<Record<TaskOwner, Localized>> = {
  ai: { ja: 'AI', en: 'AI' },
  takeru: { ja: '佐藤', en: 'Sato' },
  aoi: { ja: '鈴木', en: 'Suzuki' },
}

/** 座席。**「運転席の人には画面を見せない」という主張を画面に出すため**に持つ */
export const OWNER_SEAT: Readonly<Record<TaskOwner, Localized>> = {
  ai: { ja: 'キャビン', en: 'Cabin' },
  takeru: { ja: '運転席', en: 'Driver' },
  aoi: { ja: '助手席', en: 'Passenger' },
}

/** 「25分」/「25 min」。所要表記は機械的に作れるので取り違えない */
function minutesLabel(minutes: number): Localized {
  return {
    ja: `${String(minutes)}分`,
    en: `${String(minutes)} min`,
  }
}

export const TASKS: readonly CabinTask[] = [
  {
    id: 't01',
    label: {
      ja: '15時提案の資料ドラフト作成',
      en: 'Draft the 15:00 pitch deck',
    },
    owner: 'ai',
    minutes: 25,
    priority: 0,
    durationLabel: minutesLabel(25),
  },
  {
    id: 't02',
    // ビート5で到着予測が 32 → 18分に縮む根拠。これがないと迂回路が唐突になる
    label: { ja: '訪問ルートの再計算', en: 'Recalculate the route' },
    owner: 'ai',
    minutes: 2,
    priority: 0,
    durationLabel: minutesLabel(2),
  },
  {
    id: 't03',
    label: {
      ja: '先方の直近プレスリリース要約',
      en: 'Summarize press release',
    },
    owner: 'ai',
    minutes: 3,
    priority: 1,
    durationLabel: minutesLabel(3),
  },
  {
    id: 't04',
    label: {
      ja: '昨日の商談メモを議事録に整形',
      en: "Format yesterday's notes",
    },
    owner: 'ai',
    minutes: 6,
    priority: 2,
    durationLabel: minutesLabel(6),
  },
  {
    id: 't05',
    label: { ja: '経費精算の入力', en: 'File the expense report' },
    owner: 'ai',
    minutes: 8,
    priority: 5,
    durationLabel: minutesLabel(8),
  },
  {
    id: 't06',
    label: { ja: '週報の下書き', en: 'Draft the weekly report' },
    owner: 'ai',
    minutes: 5,
    priority: 4,
    durationLabel: minutesLabel(5),
  },
  {
    id: 't07',
    // 提案の責任は人が負う。チェックは作業ではなく判断なので AI に渡さない。
    // 助手席の鈴木がやる（運転者には渡さない）。AI が資料を作り終えたビート6で「いま」に立つ
    label: { ja: '提案資料の最終チェック', en: 'Final review of the deck' },
    owner: 'aoi',
    minutes: 5,
    priority: 0,
    durationLabel: minutesLabel(5),
  },
  {
    id: 't08',
    label: {
      ja: '先方へ到着遅れの連絡（電話）',
      en: 'Call the client about delay',
    },
    owner: 'aoi',
    minutes: 3,
    priority: 0,
    durationLabel: minutesLabel(3),
  },
  {
    id: 't09',
    // **10件のうち唯一、車内で片付かない仕事。** ここだけが最後まで残り、
    // 「あとは商談だけ」という結末をつくる。時間ではなく場所が理由
    label: {
      ja: '商談での価格判断',
      en: 'Pricing decision at meeting',
    },
    owner: 'aoi',
    minutes: 0,
    priority: 0,
    durationLabel: { ja: '現地', en: 'On site' },
    onSiteOnly: true,
  },
  {
    id: 't10',
    label: {
      ja: '部長へ進捗共有（チャット）',
      en: 'Update the manager (chat)',
    },
    owner: 'aoi',
    minutes: 4,
    priority: 1,
    durationLabel: minutesLabel(4),
  },
]

/** AI ではなく人がやる仕事か */
export function isHumanTask(task: CabinTask): boolean {
  return task.owner !== 'ai'
}

/**
 * 優先度が高い順 → 同値なら所要が短い順。
 * 最後に id で決着させ、環境に依らず順序が一意に決まるようにしている。
 */
export function byPriorityThenDuration(a: CabinTask, b: CabinTask): number {
  if (a.priority !== b.priority) return a.priority - b.priority
  if (a.minutes !== b.minutes) return a.minutes - b.minutes
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}
