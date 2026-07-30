import { useState } from 'react'
import type { ReactElement } from 'react'
import type { DriveMode } from '../lib/cabinState.ts'
import './TripHeader.css'

export interface TripHeaderProps {
  readonly remainingMinutes: number
  readonly driveMode: DriveMode
  readonly cabinTempC: number
}

/** 残り時間が前ビートから増えたか減ったか。演出を分けるためだけに使う */
type MinutesShift = 'up' | 'down' | 'none'

/**
 * 画面最上段の帯。到着までの残り時間・走行状態・室温を表示する。
 *
 * - 残り時間はプロジェクタで会場後方から読める大きさ（最低 48px）にしてある。
 * - 走行状態は「走行中 / 渋滞」のテキスト＋塗り／破線＋バーの間隔と動きで区別する
 *   （色だけに依存しない）。
 * - 残り時間が変わったときのフラッシュは **装飾のみ**。`key` による再マウントで
 *   CSS アニメーションを 1 回だけ流すので、タイマーは持たず、
 *   シーン進行には一切影響しない（演出は最長 1.2 秒で終わる）。
 *
 * ## 増加と減少を必ず描き分ける（コンセプトの中心）
 *
 * 一文でのコンセプトは **「渋滞は損失ではなく、増えた時間である」**。
 * 増加（20→40）と減少（25→20 / 40→12 / 12→8）が同じ演出だと、
 * デモの中心的主張が画面上のどこにも表現されていないことになる。
 * さらに「残り12分」（彼女が焦る側）に暖色の祝祭グロウが出るのは逆方向の演出。
 *
 * したがって
 * - **増加時のみ** pop（scale 1.07）＋暖色グロウ → ビート4が7ビート中で唯一
 *   「時間が暖かく光った瞬間」になる
 * - 減少時は scale なしの短い明度変化だけ（0.5 秒）
 * - 初回マウントと据え置き（25→25 / 8→8）は無演出
 */
export function TripHeader({
  remainingMinutes,
  driveMode,
  cabinTempC,
}: TripHeaderProps): ReactElement {
  const isJam = driveMode === 'jam'

  /*
   * 前回値をレンダー中に持ち替える React 公式パターン（props 由来の派生値）。
   * props シグネチャを変えずに「差の符号」を得るためにこれが必要。
   *
   * useRef ではなく useState にしてあるのは **StrictMode 対策**。
   * StrictMode はレンダー関数を2回呼ぶので、ref をレンダー中に書き換えると
   * 2回目の呼び出しでは前回値が既に上書きされており、符号が常に 'none' に潰れる。
   * setState-during-render なら2回目も同じ値を書くだけで結果が変わらない。
   */
  const [prevMinutes, setPrevMinutes] = useState(remainingMinutes)
  const [shift, setShift] = useState<MinutesShift>('none')

  if (prevMinutes !== remainingMinutes) {
    setShift(remainingMinutes > prevMinutes ? 'up' : 'down')
    setPrevMinutes(remainingMinutes)
  }

  return (
    <header className="trip-header" data-drive-mode={driveMode}>
      <p className="trip-header__trip" aria-live="polite">
        <span className="trip-header__label">到着まで</span>
        {/* key を残り時間にしているのは、値が変わった瞬間に再マウントさせて
            CSS アニメーションを再生するため。data-shift で増加/減少を描き分ける。 */}
        <span
          className="trip-header__value"
          data-shift={shift}
          key={remainingMinutes}
        >
          <span className="trip-header__minutes">{remainingMinutes}</span>
          <span className="trip-header__unit">分</span>
        </span>
      </p>

      <p className="trip-header__badge">
        <span className="trip-header__flow" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        {isJam ? '渋滞' : '走行中'}
      </p>

      <p className="trip-header__temp">
        <span className="trip-header__temp-label">室温</span>
        <span className="trip-header__temp-value">{cabinTempC.toFixed(1)}℃</span>
      </p>
    </header>
  )
}
