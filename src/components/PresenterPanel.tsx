import type { MouseEvent as ReactMouseEvent, ReactElement } from 'react'
import { useEffect, useState } from 'react'
import type { AudioStatus, BeatId } from '../lib/cabinState.ts'
import type { Locale, Localized } from '../lib/i18n.ts'
import { UI, t } from '../lib/i18n.ts'
import './PresenterPanel.css'

const BEAT_IDS: readonly BeatId[] = [1, 2, 3, 4, 5, 6, 7]

// Record<AudioStatus, ...> にしておくと、AudioStatus にメンバを足したとき
// ラベルの追加漏れがこのファイル内で型エラーになる
const AUDIO_STATUS_LABEL: Record<AudioStatus, Localized> = {
  idle: UI.audioIdle,
  ready: UI.audioReady,
  blocked: UI.audioBlocked,
  unsupported: UI.audioUnsupported,
}

/**
 * クリックでボタンにフォーカスが残ると、そのあと発表者が Space を押したときに
 * 「ボタンの活性化」と「グローバルなキー操作（useCabinState 側）」が二重発火し、
 * ビートが 2 つ進む事故になる。マウス操作時だけフォーカス移動を止めておく。
 * キーボードイベントは購読しない（Tab で入ってきた場合のフォーカスは保つ）。
 */
function preventFocusSteal(event: ReactMouseEvent<HTMLButtonElement>): void {
  event.preventDefault()
}

export interface PresenterPanelProps {
  readonly beatId: BeatId
  readonly beatTitle: Localized
  readonly aiCount: number
  readonly humanNowCount: number
  readonly humanLaterCount: number
  readonly marginMinutes: number
  readonly audioStatus: AudioStatus
  readonly onNext: () => void
  readonly onPrev: () => void
  readonly onGoTo: (beat: BeatId) => void
  readonly onEnableAudio: () => void
  /** AI の発話を読み上げるか。会場で合成音声が耳障りなら切れるようにしてある */
  readonly speechEnabled: boolean
  readonly speechSupported: boolean
  readonly onToggleSpeech: () => void
  /** いま使っている声の名前。null ならブラウザ既定 */
  readonly voiceName: string | null
  readonly onNextVoice: () => void
  readonly locale: Locale
  readonly onToggleLocale: () => void
}

/**
 * 発表者用の操作パネル（Wizard of Oz 方式）。
 *
 * - 進行の操作は前 / 次 / 1〜7 の直接ジャンプ。押し間違えても戻れる。
 * - 件数と余裕は実測値をそのまま出す。テスト基盤がないので、仕様の数値
 *   （ビート4で AI 6件・いま2件・到着後2件、ビート2で余裕 -4分）が
 *   静かに壊れたことに発表者が気づける唯一の窓。
 *   **特に「到着後」は運転者に残す件数**なので、ここが0になっていたら
 *   デモの主張そのものが壊れている。
 * - 進行のキー操作は `useCabinState` の責務。ここで購読するのは
 *   自分自身の表示を切り替える `h` キーだけ。
 */
export function PresenterPanel({
  beatId,
  beatTitle,
  aiCount,
  humanNowCount,
  humanLaterCount,
  marginMinutes,
  audioStatus,
  onNext,
  onPrev,
  onGoTo,
  onEnableAudio,
  speechEnabled,
  speechSupported,
  onToggleSpeech,
  voiceName,
  onNextVoice,
  locale,
  onToggleLocale,
}: PresenterPanelProps): ReactElement {
  const [hidden, setHidden] = useState(false)

  // 本番投影時にパネルごと消せるようにする。進行には触らない。
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.repeat) return
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.key.toLowerCase() !== 'h') return

      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return
      }

      setHidden((current) => !current)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  if (hidden) {
    // 投影面には何も出さない。Tab でフォーカスすると現れる復帰ボタンだけ残す。
    return (
      <div className="presenter-panel presenter-panel--hidden">
        <button
          type="button"
          className="presenter-panel__reveal"
          onClick={() => setHidden(false)}
          onMouseDown={preventFocusSteal}
        >
          {t(UI.panelReveal, locale)}
        </button>
      </div>
    )
  }

  const needsAudioUnlock = audioStatus === 'idle' || audioStatus === 'blocked'

  return (
    <section className="presenter-panel" aria-label={t(UI.panelLabel, locale)}>
      <div className="presenter-panel__row">
        <p className="presenter-panel__beat">
          <span className="presenter-panel__beat-no">beat {beatId}</span>
          <span className="presenter-panel__beat-title">
            {t(beatTitle, locale)}
          </span>
        </p>

        <div className="presenter-panel__nav">
          <button
            type="button"
            className="presenter-panel__btn presenter-panel__btn--nav"
            onClick={onPrev}
            onMouseDown={preventFocusSteal}
          >
            {t(UI.panelPrev, locale)}
          </button>
          <button
            type="button"
            className="presenter-panel__btn presenter-panel__btn--nav"
            onClick={onNext}
            onMouseDown={preventFocusSteal}
          >
            {t(UI.panelNext, locale)}
          </button>
        </div>

        <div
          className="presenter-panel__jumps"
          role="group"
          aria-label={t(UI.panelJumpGroup, locale)}
        >
          {BEAT_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className="presenter-panel__btn presenter-panel__btn--jump"
              aria-current={id === beatId ? 'step' : undefined}
              onClick={() => onGoTo(id)}
              onMouseDown={preventFocusSteal}
            >
              {id}
            </button>
          ))}
        </div>
      </div>

      <div className="presenter-panel__row presenter-panel__row--metrics">
        <p className="presenter-panel__metric">
          <span className="presenter-panel__metric-label">
            {t(UI.panelMetricAi, locale)}
          </span>
          <span className="presenter-panel__metric-value presenter-panel__metric-value--sub">
            {aiCount}
          </span>
          <span className="presenter-panel__metric-unit">
            {t(UI.panelCountUnit, locale)}
          </span>
        </p>

        <p className="presenter-panel__metric">
          <span className="presenter-panel__metric-label">
            {t(UI.panelMetricNow, locale)}
          </span>
          <span className="presenter-panel__metric-value presenter-panel__metric-value--sub">
            {humanNowCount}
          </span>
          <span className="presenter-panel__metric-unit">
            {t(UI.panelCountUnit, locale)}
          </span>
        </p>

        {/* 運転者に残す件数。ここが0だとデモの主張が崩れている */}
        <p className="presenter-panel__metric presenter-panel__metric--watch">
          <span className="presenter-panel__metric-label">
            {t(UI.panelMetricLater, locale)}
          </span>
          <span className="presenter-panel__metric-value">
            {humanLaterCount}
          </span>
          <span className="presenter-panel__metric-unit">
            {t(UI.panelCountUnit, locale)}
          </span>
        </p>

        <p className="presenter-panel__metric">
          <span className="presenter-panel__metric-label">
            {t(UI.panelMetricMargin, locale)}
          </span>
          <span className="presenter-panel__metric-value presenter-panel__metric-value--sub">
            {marginMinutes > 0 ? `+${String(marginMinutes)}` : marginMinutes}
          </span>
          <span className="presenter-panel__metric-unit">
            {t(UI.minuteUnit, locale)}
          </span>
        </p>

        <p className="presenter-panel__audio" data-audio-status={audioStatus}>
          <span className="presenter-panel__metric-label">
            {t(UI.panelAudio, locale)}
          </span>
          <span className="presenter-panel__audio-state">
            {t(AUDIO_STATUS_LABEL[audioStatus], locale)}
          </span>
          {needsAudioUnlock ? (
            <button
              type="button"
              className="presenter-panel__btn presenter-panel__btn--audio"
              onClick={onEnableAudio}
              onMouseDown={preventFocusSteal}
            >
              {t(UI.panelEnableAudio, locale)}
            </button>
          ) : null}
        </p>

        {/* AI の読み上げ。非対応なら切替を出さず、非対応であることを出す */}
        <p className="presenter-panel__metric">
          <span className="presenter-panel__metric-label">
            {t(UI.panelSpeech, locale)}
          </span>
          {speechSupported ? (
            <button
              type="button"
              className="presenter-panel__btn presenter-panel__btn--speech"
              aria-pressed={speechEnabled}
              aria-label={t(UI.panelToggleSpeechAria, locale)}
              onClick={onToggleSpeech}
              onMouseDown={preventFocusSteal}
            >
              {t(speechEnabled ? UI.speechOn : UI.speechOff, locale)}
            </button>
          ) : (
            <span className="presenter-panel__audio-state">
              {t(UI.speechUnsupported, locale)}
            </span>
          )}
        </p>

        {/* いま鳴る声。押すと次の候補に送れるので、会場で聞きながら選べる */}
        {speechSupported ? (
          <p className="presenter-panel__metric">
            <span className="presenter-panel__metric-label">
              {t(UI.panelVoice, locale)}
            </span>
            <button
              type="button"
              className="presenter-panel__btn presenter-panel__btn--voice"
              aria-label={t(UI.panelNextVoiceAria, locale)}
              onClick={onNextVoice}
              onMouseDown={preventFocusSteal}
            >
              {voiceName ?? t(UI.voiceDefault, locale)}
            </button>
          </p>
        ) : null}

        {/* 言語切替。**押すと何になるか**をラベルに出す（現在の言語ではなく切替先） */}
        <button
          type="button"
          className="presenter-panel__btn presenter-panel__btn--locale"
          aria-label={t(UI.panelToggleLocaleAria, locale)}
          onClick={onToggleLocale}
          onMouseDown={preventFocusSteal}
        >
          {t(UI.panelToggleLocale, locale)}
        </button>

        <p className="presenter-panel__hint">{t(UI.panelHint, locale)}</p>
      </div>
    </section>
  )
}
