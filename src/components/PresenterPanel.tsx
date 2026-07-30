import type { MouseEvent as ReactMouseEvent, ReactElement } from 'react'
import { useEffect, useState } from 'react'
import type { AudioStatus, BeatId } from '../lib/cabinState.ts'
import './PresenterPanel.css'

const BEAT_IDS: readonly BeatId[] = [1, 2, 3, 4, 5, 6, 7]

// Record<AudioStatus, ...> にしておくと、AudioStatus にメンバを足したとき
// ラベルの追加漏れがこのファイル内で型エラーになる
const AUDIO_STATUS_LABEL: Record<AudioStatus, string> = {
  idle: '未起動',
  ready: '再生できます',
  blocked: 'ブロックされました',
  unsupported: '非対応（字幕のみで進行）',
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
  readonly beatTitle: string
  readonly doableCount: number
  readonly workableMinutes: number
  readonly audioStatus: AudioStatus
  readonly onNext: () => void
  readonly onPrev: () => void
  readonly onGoTo: (beat: BeatId) => void
  readonly onEnableAudio: () => void
}

/**
 * 発表者用の操作パネル（Wizard of Oz 方式）。
 *
 * - 進行の操作は前 / 次 / 1〜7 の直接ジャンプ。押し間違えても戻れる。
 * - `doableCount` は実測値をそのまま出す。テスト基盤がないので、仕様の数値
 *   （ビート2で1件・ビート4で2件）が静かに壊れたことに発表者が気づける唯一の窓。
 * - 進行のキー操作は `useCabinState` の責務。ここで購読するのは
 *   自分自身の表示を切り替える `h` キーだけ。
 */
export function PresenterPanel({
  beatId,
  beatTitle,
  doableCount,
  workableMinutes,
  audioStatus,
  onNext,
  onPrev,
  onGoTo,
  onEnableAudio,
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
          発表者パネルを表示（h）
        </button>
      </div>
    )
  }

  const needsAudioUnlock = audioStatus === 'idle' || audioStatus === 'blocked'

  return (
    <section className="presenter-panel" aria-label="発表者パネル">
      <div className="presenter-panel__row">
        <p className="presenter-panel__beat">
          <span className="presenter-panel__beat-no">beat {beatId}</span>
          <span className="presenter-panel__beat-title">{beatTitle}</span>
        </p>

        <div className="presenter-panel__nav">
          <button
            type="button"
            className="presenter-panel__btn presenter-panel__btn--nav"
            onClick={onPrev}
            onMouseDown={preventFocusSteal}
          >
            ← 前
          </button>
          <button
            type="button"
            className="presenter-panel__btn presenter-panel__btn--nav"
            onClick={onNext}
            onMouseDown={preventFocusSteal}
          >
            次 →
          </button>
        </div>

        <div
          className="presenter-panel__jumps"
          role="group"
          aria-label="ビートへ直接ジャンプ"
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
        <p className="presenter-panel__metric presenter-panel__metric--watch">
          <span className="presenter-panel__metric-label">doable 実測</span>
          <span className="presenter-panel__metric-value">{doableCount}</span>
          <span className="presenter-panel__metric-unit">件</span>
        </p>

        <p className="presenter-panel__metric">
          <span className="presenter-panel__metric-label">作業可能</span>
          <span className="presenter-panel__metric-value presenter-panel__metric-value--sub">
            {workableMinutes}
          </span>
          <span className="presenter-panel__metric-unit">分</span>
        </p>

        <p className="presenter-panel__audio" data-audio-status={audioStatus}>
          <span className="presenter-panel__metric-label">音声</span>
          <span className="presenter-panel__audio-state">
            {AUDIO_STATUS_LABEL[audioStatus]}
          </span>
          {needsAudioUnlock ? (
            <button
              type="button"
              className="presenter-panel__btn presenter-panel__btn--audio"
              onClick={onEnableAudio}
              onMouseDown={preventFocusSteal}
            >
              音を有効化
            </button>
          ) : null}
        </p>

        <p className="presenter-panel__hint">
          ← → 送り / 1–7 ジャンプ（1 で最初に戻る） / h でこのパネルを隠す・出す
        </p>
      </div>
    </section>
  )
}
