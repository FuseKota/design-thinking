/**
 * AI の発話の読み上げ。**ブラウザ内蔵の Web Speech API だけ**を使う。
 *
 * 外部 TTS API を使わない理由は2つある。**キーをクライアントに置けない**こと（CLAUDE.md §8）と、
 * **会場のネットワークを信頼しない**こと。`speechSynthesis` は OS の音声合成を呼ぶので、
 * オフラインでも鳴り、追加の依存もない。
 *
 * ## 位置づけ
 *
 * 字幕が一次表現で、これはその上に乗る**補助**である。
 * 読み上げが落ちても（非対応・音声なし・権限拒否）**字幕が出ているのでデモは成立する**。
 * したがって例外で画面を落とさない。失敗はその発話を諦めるだけに留める。
 *
 * ただし**黙って落ちない**。`speechSynthesis` は存在するのに1音も出ない環境が実在する
 * （音声データが入っていない・ユーザー操作前・音声デバイスが掴まれている）。
 * その状態で発表者パネルが「読み上げる」と表示していると、
 * **無音なのに正常だと思い込む**という最悪の事故になる。
 * 実際の `onstart` / `onerror` を読んで、可用性を発表者パネルに返す。
 *
 * 読ませるのは **AI の発話だけ**。佐藤・鈴木の台詞は演者が舞台で話すので、
 * ここに渡ってくる `text` は CabinScene 側で AI 以外は空文字にしてある。
 * **合成音声が人物の声と混ざらない**ことが、この切り分けの目的でもある。
 *
 * ## 声を明示的に選ぶ
 *
 * `lang` を渡すだけだとブラウザが最初に見つけた声を使う。英語ではそれが好みに合わないので、
 * `src/lib/voices.ts` の優先リストで**名前を指定して選ぶ**。
 * 声の一覧は非同期に揃うため（`getVoices()` が最初は空を返す）、`voiceschanged` を購読して持ち直す。
 * 選べなければ何も指定しない＝ブラウザ既定に落ちるだけで、読み上げ自体は続く。
 *
 * ## 発話の開始を少し遅らせる
 *
 * ビートの頭では cue（単発音）が鳴る。とくにビート4の `sort` は見せ場の音なので、
 * そこに声を重ねると両方つぶれる。`SPEAK_DELAY_MS` だけ待ってから話し始める。
 * **これはシーン進行のタイマーではない**（進行は発表者のキー操作だけで決まる）。
 * ビートを送れば必ずクリーンアップで取り消されるので、溜まることもない。
 */

import { useEffect, useState } from 'react'
import type { BeatId } from '../lib/cabinState.ts'
import type { Locale } from '../lib/i18n.ts'
import { resolveVoice } from '../lib/voices.ts'

/** cue を鳴らし終えてから話し始めるまでの間（ms） */
const SPEAK_DELAY_MS = 650

/**
 * 読み上げの速さ。会場では少し遅いほうが聞き取れる。
 * 遅くしすぎると間延びして「機械が読んでいる」感じが強くなるので、わずかに落とすだけにする。
 */
const SPEAK_RATE = 0.96

/** `SpeechSynthesisUtterance.lang`。声そのものは voices.ts が名前で選ぶ */
const SPEECH_LANG: Readonly<Record<Locale, string>> = {
  ja: 'ja-JP',
  en: 'en-US',
}

export interface CabinSpeechProps {
  /** 読み上げる文。空なら黙る（AI 以外の話者はここが空になる） */
  readonly text: string
  readonly beatId: BeatId
  /** 音の解禁（自動再生ポリシー）と発表者の読み上げ ON/OFF の両方を満たしたときだけ true */
  readonly enabled: boolean
  readonly locale: Locale
  /** 発表者が「次の声」を押した回数。0 = 既定の方針 */
  readonly voiceOffset: number
  /**
   * 読み上げが**実際に使えているか**の通知。発表者パネルに出す。
   * API の有無だけでなく、`onstart` / `onerror` の実測でも更新する。
   */
  readonly onSupportChange: (supported: boolean) => void
  /** いま使っている声の名前（ブラウザ既定なら null）。発表者パネルに出す */
  readonly onVoiceChange: (voiceName: string | null) => void
}

function getSynth(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null
  if (!('speechSynthesis' in window)) return null
  return window.speechSynthesis
}

/**
 * こちらから止めたときの `onerror`。**故障ではない**ので可用性を下げない。
 * ビートを送るたびに cancel しているので、これを区別しないと
 * 正常な運用で「非対応」に落ちてしまう。
 */
const SELF_CANCEL_ERRORS: ReadonlySet<string> = new Set(['canceled', 'interrupted'])

/** 読み上げの失敗で画面を落とさない。字幕が出ているので意味は通る */
function silently(action: () => void): void {
  try {
    action()
  } catch {
    // 読み上げは補助表現。鳴らなくても字幕でデモは成立する
  }
}

export function CabinSpeech(props: CabinSpeechProps): null {
  const {
    text,
    beatId,
    enabled,
    locale,
    voiceOffset,
    onSupportChange,
    onVoiceChange,
  } = props

  /*
    声の一覧。**最初の `getVoices()` は空を返しうる**（読み込みが非同期）ので、
    `voiceschanged` を購読して揃った時点で持ち直す。
  */
  const [voices, setVoices] = useState<readonly SpeechSynthesisVoice[]>([])

  useEffect(() => {
    const synth = getSynth()
    if (synth === null) return

    function refresh(): void {
      silently(() => {
        setVoices(synth === null ? [] : synth.getVoices())
      })
    }

    refresh()
    synth.addEventListener('voiceschanged', refresh)
    return () => {
      synth.removeEventListener('voiceschanged', refresh)
    }
  }, [])

  const voice = resolveVoice(voices, locale, voiceOffset)

  // 可用性の判定。非対応でも例外を投げない
  useEffect(() => {
    onSupportChange(getSynth() !== null)
  }, [onSupportChange])

  // いま使っている声を発表者パネルに出す（何が鳴るかを押す前に知りたい）
  useEffect(() => {
    onVoiceChange(voice === null ? null : voice.name)
  }, [voice, onVoiceChange])

  useEffect(() => {
    if (!enabled) return
    if (text === '') return

    const synth = getSynth()
    if (synth === null) return

    const timer = window.setTimeout(() => {
      silently(() => {
        /*
          先に cancel する。発表者がビートを速く送ったときに、
          前の発話が読み終わるまで次が待たされて**画面と声がずれる**のを防ぐ。
          いま画面に出ている字幕と、いま聞こえる声を必ず一致させる。
        */
        synth.cancel()

        const utterance = new SpeechSynthesisUtterance(text)
        utterance.lang = SPEECH_LANG[locale]
        utterance.rate = SPEAK_RATE
        // 選べなかったときは指定しない。ブラウザ既定で読み上げは続く
        if (voice !== null) utterance.voice = voice

        // 実際に声が出たかどうかで可用性を上書きする（自己申告ではなく実測）
        utterance.onstart = () => {
          onSupportChange(true)
        }
        utterance.onerror = (event) => {
          if (SELF_CANCEL_ERRORS.has(event.error)) return
          onSupportChange(false)
        }

        synth.speak(utterance)
      })
    }, SPEAK_DELAY_MS)

    return () => {
      window.clearTimeout(timer)
      // ビートを送る・読み上げを切る・言語を変える。どの経路でも喋りかけを止める
      silently(() => {
        synth.cancel()
      })
    }
    // beatId を入れてあるので、同じ台詞のビートに戻っても読み直す
  }, [enabled, text, beatId, locale, voice, onSupportChange])

  return null
}
