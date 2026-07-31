/**
 * 言語切り替え。**日本語と英語の2言語だけ**を持つ。
 *
 * 会津大学のワークショップは国際色があり、発表を英語で行う可能性がある。
 * ただし**日本語を既定にする**。リハーサル済みの見た目を変えないためで、
 * 英語は発表者が `l` キー（または発表者パネルのボタン）で明示的に切り替える。
 *
 * ## 方針
 *
 * - **文言はすべてここか、データ側の `Localized` に集める。** コンポーネントに
 *   生の文字列を書かない。書いた瞬間に片方の言語だけ翻訳漏れになる。
 * - `Localized` は `{ ja, en }` の両方を必須にしてある。**片方だけ書くと型エラー**になり、
 *   翻訳漏れがビルド時に落ちる（テスト基盤がないので、型を検査の代わりに使う）。
 * - 数値を差し込む文言は関数で持つ。テンプレートを言語ごとに分けられるようにするため
 *   （英語は「Meeting in 30 min」で語順が違う）。
 *
 * このモジュールは他の src/lib に依存しない（依存グラフの葉）。
 */

export type Locale = 'ja' | 'en'

/** 両言語を必須にする。片方だけ書くと型エラーになるのが要点 */
export interface Localized {
  readonly ja: string
  readonly en: string
}

/** `Localized` から現在の言語の文言を取り出す唯一の入口 */
export function t(text: Localized, locale: Locale): string {
  return text[locale]
}

/** `<html lang>` に入れる値 */
export const HTML_LANG: Readonly<Record<Locale, string>> = {
  ja: 'ja',
  en: 'en',
}

/** ブラウザのタブに出す題名 */
export const DOCUMENT_TITLE: Localized = {
  ja: 'AI-Defined Cabin — 移動時間 × TODO',
  en: 'AI-Defined Cabin — Travel time × To-dos',
}

/** 目的地。**仮の営業先**（実在の顧客名は出さない） */
export const DESTINATION: Localized = {
  ja: '営業先A',
  en: 'Client A',
}

/**
 * 画面の静的な文言。
 *
 * 英語は**会場後方から読める短さ**を優先している。日本語の直訳にすると
 * 帯やチップからあふれるので、意味を保ったまま切り詰めてある
 * （例: 「約束に遅れます」→「Late by」）。
 */
export const UI = {
  // --- TripHeader ---
  eta: { ja: '到着まで', en: 'Arrive in' },
  minuteUnit: { ja: '分', en: 'min' },
  marginLate: { ja: '約束に遅れます', en: 'Late by' },
  marginOk: { ja: '約束まで余裕', en: 'Buffer' },
  driveJam: { ja: '渋滞・工事', en: 'Jam · Roadwork' },
  driveMoving: { ja: '走行中', en: 'Driving' },
  tempLabel: { ja: '室温', en: 'Cabin' },

  // --- TaskPanel ---
  colUnsortedTitle: { ja: '今日のタスク', en: "Today's tasks" },
  colUnsortedNote: {
    ja: '誰がやるかが決まっていません',
    en: 'Nobody is assigned yet',
  },
  colAiTitle: { ja: 'AI がやる', en: 'AI does' },
  colAiNote: {
    ja: '人の時間を使わずに進みます',
    en: "Runs without using anyone's time",
  },
  colHumanTitle: { ja: '人がやる', en: 'People do' },
  colHumanNote: {
    ja: 'すべて鈴木＝助手席／佐藤＝運転席には渡しません',
    en: 'All Suzuki (passenger). Nothing goes to Sato (driver)',
  },
  chipAiQueued: { ja: '処理中', en: 'Working' },
  chipHumanNow: { ja: 'いま', en: 'Now' },
  chipHumanLater: { ja: '到着後', en: 'On arrival' },
  stateUnsorted: {
    ja: '担当が決まっていません',
    en: 'No one is assigned',
  },
  stateAiQueued: { ja: 'AI が処理中', en: 'AI is working on it' },
  stateAiDone: { ja: 'AI が完了しました', en: 'AI has finished it' },
  stateHumanNow: { ja: '人がいまできます', en: 'A person can do it now' },
  stateHumanDone: { ja: '人が完了しました', en: 'A person has finished it' },
  stateHumanLater: {
    ja: '現地でしかできないため到着後にやります',
    en: 'Only possible on site, so it waits until arrival',
  },

  // --- CabinScene ---
  cabinLabel: { ja: 'キャビン', en: 'Cabin' },
  seatDriver: { ja: '運転席', en: 'Driver' },
  seatPassenger: { ja: '助手席', en: 'Passenger' },

  // --- RouteMap ---
  routeTitle: { ja: 'ルート', en: 'Route' },
  routeGoalPrefix: { ja: '目的地', en: 'Destination' },
  routeHere: { ja: '現在地', en: 'You are here' },
  routeConstruction: { ja: '工事', en: 'Roadwork' },
  routeBlocked: {
    ja: 'この先 工事で通行止め',
    en: 'Road closed ahead — roadwork',
  },
  routeDetour: {
    ja: '迂回路に切り替えました',
    en: 'Switched to a detour',
  },

  // --- PresenterPanel ---
  panelLabel: { ja: '発表者パネル', en: 'Presenter panel' },
  panelReveal: {
    ja: '発表者パネルを表示（h）',
    en: 'Show presenter panel (h)',
  },
  panelPrev: { ja: '← 前', en: '← Prev' },
  panelNext: { ja: '次 →', en: 'Next →' },
  panelJumpGroup: { ja: 'ビートへ直接ジャンプ', en: 'Jump straight to a beat' },
  panelMetricAi: { ja: 'AI', en: 'AI' },
  panelMetricNow: { ja: 'いま人', en: 'Now' },
  panelMetricLater: { ja: '到着後', en: 'On arrival' },
  panelMetricMargin: { ja: '余裕', en: 'Buffer' },
  panelCountUnit: { ja: '件', en: '' },
  panelAudio: { ja: '音声', en: 'Audio' },
  panelSpeech: { ja: 'AI の声', en: 'AI voice' },
  speechOn: { ja: '読み上げる', en: 'On' },
  speechOff: { ja: '読み上げない', en: 'Off' },
  speechUnsupported: { ja: '非対応', en: 'Unsupported' },
  panelVoice: { ja: '声', en: 'Voice' },
  voiceDefault: { ja: 'ブラウザ既定', en: 'Browser default' },
  panelNextVoiceAria: {
    ja: '次の声に切り替える',
    en: 'Switch to the next voice',
  },
  panelToggleSpeechAria: {
    ja: 'AI の発話を読み上げるかどうかを切り替える',
    en: 'Toggle whether the AI lines are read aloud',
  },
  panelEnableAudio: { ja: '音を有効化', en: 'Enable sound' },
  panelHint: {
    ja: '← → 送り / 1–7 ジャンプ / h でパネル / l で日本語⇄English / v で読み上げ ON・OFF / n で声を変える',
    en: '← → step / 1–7 jump / h panel / l switches 日本語⇄English / v toggles the voice / n changes the voice',
  },
  /** 言語切り替えボタン。**切り替え先**を出す（押すと何になるかが分かる） */
  panelToggleLocale: { ja: 'English', en: '日本語' },
  panelToggleLocaleAria: {
    ja: 'Switch the interface to English',
    en: '画面を日本語に切り替える',
  },

  audioIdle: { ja: '未起動', en: 'Not started' },
  audioReady: { ja: '再生できます', en: 'Ready' },
  audioBlocked: { ja: 'ブロックされました', en: 'Blocked' },
  audioUnsupported: {
    ja: '非対応（字幕のみで進行）',
    en: 'Unsupported — subtitles carry the demo',
  },
} as const satisfies Record<string, Localized>

/** 「約束まで 30分」。英語は語順が違うのでテンプレートごと分ける */
export function promiseSubText(minutes: number, locale: Locale): string {
  return locale === 'ja'
    ? `約束まで ${String(minutes)}分`
    : `Meeting in ${String(minutes)} min`
}

/** 列見出しの件数。英語で「6件」は不自然なので単位語を変える */
export function countText(count: number, locale: Locale): string {
  return locale === 'ja' ? `${String(count)}件` : `${String(count)} items`
}

/** 到着の知らせ。目的地名を差し込む */
export function arrivedText(locale: Locale): string {
  const destination = DESTINATION[locale]
  return locale === 'ja'
    ? `${destination}に到着しました`
    : `Arrived at ${destination}`
}

/** ルート図の読み上げ用の説明 */
export function routeAriaText(status: string, locale: Locale): string {
  const destination = DESTINATION[locale]
  return locale === 'ja'
    ? `現在地から${destination}へのルート。${status}`
    : `Route from your current position to ${destination}. ${status}`
}
