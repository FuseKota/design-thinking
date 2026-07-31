/**
 * 読み上げに使う声の選択。**純関数だけ**（React も speechSynthesis も呼ばない）。
 *
 * 既定のままだとブラウザが最初に見つけた声を使う。英語ではそれが日本語の声と
 * 同じ系統に聞こえたり、そもそも好みに合わなかったりするので、**明示的に選ぶ**。
 *
 * ## 名前で選ぶ理由
 *
 * 声の並び順は OS・ブラウザ・インストール状況で変わるので、
 * 「n 番目の声」で指定すると**機械が変わった瞬間に別人になる**。
 * 名前の優先リストで指定し、無ければ次の候補に落ちる形にしてある。
 *
 * ## ネットワーク由来の声を避ける
 *
 * Chrome は "Google US English" のようなクラウド合成も候補に出すが、
 * **会場のネットワークを信頼しない**方針なので、端末内で完結する声
 * （`localService`）を優先する。1件も無ければ諦めて全候補から選ぶ。
 *
 * このモジュールは i18n.ts（葉）以外に依存しない。
 */

import type { Locale } from './i18n.ts'

/** `voice.lang` の前方一致に使う */
const LANG_PREFIX: Readonly<Record<Locale, string>> = {
  ja: 'ja',
  en: 'en',
}

/**
 * 言語ごとの声の優先順。**先頭から探して最初に見つかったものを使う。**
 *
 * - `en`: 既定（多くの環境で Samantha）とは**はっきり別人に聞こえる**声を先に置く。
 *   Daniel（英）→ Alex（米）の順。どちらも端末内蔵で、落ち着いた読み方をする。
 * - `ja`: **空にしてある＝ブラウザ既定のまま。** 既に発話を確認できているので、
 *   ここを触って本番直前に声が変わるリスクを作らない。
 */
const PREFERRED_VOICE_NAMES: Readonly<Record<Locale, readonly string[]>> = {
  ja: [],
  en: ['Daniel', 'Alex', 'Arthur', 'Oliver', 'Rishi', 'Moira', 'Tessa', 'Karen'],
}

/**
 * その言語で使える声を、選びたい順に並べて返す。
 * 端末内の声を優先し、優先リストにある名前を前に出し、残りは名前順で安定させる。
 */
export function voiceCandidates(
  voices: readonly SpeechSynthesisVoice[],
  locale: Locale,
): readonly SpeechSynthesisVoice[] {
  const prefix = LANG_PREFIX[locale]
  const matching = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith(prefix),
  )
  if (matching.length === 0) return []

  // 端末内の声だけで足りるならそれだけを使う（会場のネットワークに依存させない）
  const local = matching.filter((voice) => voice.localService)
  const pool = local.length > 0 ? local : matching

  const preferred = PREFERRED_VOICE_NAMES[locale]
  const rankOf = (voice: SpeechSynthesisVoice): number => {
    const index = preferred.indexOf(voice.name)
    return index === -1 ? preferred.length : index
  }

  return [...pool].sort((a, b) => {
    const rank = rankOf(a) - rankOf(b)
    if (rank !== 0) return rank
    // 優先リストに無いもの同士は名前順。環境が同じなら毎回同じ声になる
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  })
}

/**
 * 実際に使う声を1つ決める。`offset` は発表者が「次の声」を押した回数。
 *
 * - `offset === 0` は**既定の方針**。優先リストに載っている声があればそれを使い、
 *   1つも無ければ `null`（＝ブラウザに任せる）。日本語は優先リストが空なので常に `null` になり、
 *   **これまでと同じ声のまま**である。
 * - `offset >= 1` は発表者が明示的に選んだ状態。候補を順に巡回する。
 */
export function resolveVoice(
  voices: readonly SpeechSynthesisVoice[],
  locale: Locale,
  offset: number,
): SpeechSynthesisVoice | null {
  const candidates = voiceCandidates(voices, locale)
  if (candidates.length === 0) return null

  if (offset <= 0) {
    const preferred = PREFERRED_VOICE_NAMES[locale]
    if (preferred.length === 0) return null
    const head = candidates[0]
    if (head === undefined) return null
    // 先頭が優先リストの声でなければ、優先する声が1つも無かったということ
    return preferred.includes(head.name) ? head : null
  }

  // offset 1 が候補の先頭。既定と同じ声から始めて、押すたびに次へ送る
  const index = (offset - 1) % candidates.length
  return candidates[index] ?? null
}
