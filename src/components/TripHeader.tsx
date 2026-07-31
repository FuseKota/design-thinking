import { useState } from 'react'
import type { ReactElement } from 'react'
import type { DriveMode } from '../lib/cabinState.ts'
import type { Locale } from '../lib/i18n.ts'
import { UI, promiseSubText, t } from '../lib/i18n.ts'
import './TripHeader.css'

export interface TripHeaderProps {
  readonly remainingMinutes: number
  /** 顧客との約束まで（分） */
  readonly promiseMinutes: number
  /** 約束まで − 到着まで。**負なら遅刻確定** */
  readonly marginMinutes: number
  readonly driveMode: DriveMode
  readonly cabinTempC: number
  readonly locale: Locale
}

/**
 * 前ビートからの変化が良い知らせか悪い知らせか。演出を分けるためだけに使う。
 * **増減ではなく良し悪しで持つ。** 到着予測は減るほど良く、余裕は増えるほど良いので、
 * 増減で持つと2つの指標で意味が逆になり、CSS 側で取り違える。
 */
type Shift = 'good' | 'bad' | 'none'

/** 余裕がどのくらい危ういか。色だけに頼らずラベルも切り替える */
type MarginState = 'late' | 'tight' | 'ok'

/** これを下回る余裕は「間に合うが危うい」扱いにする（分） */
const TIGHT_MARGIN_MIN = 5

function marginStateOf(marginMinutes: number): MarginState {
  if (marginMinutes < 0) return 'late'
  if (marginMinutes < TIGHT_MARGIN_MIN) return 'tight'
  return 'ok'
}

/**
 * 画面最上段の帯。到着予測・**約束までの余裕**・走行状態・室温を表示する。
 *
 * - 数値はプロジェクタで会場後方から読める大きさ（最低 48px）にしてある。
 * - 走行状態は「走行中 / 渋滞・工事」のテキスト＋塗り／破線＋バーの間隔と動きで
 *   区別する（色だけに依存しない）。
 * - 値が変わったときのフラッシュは **装飾のみ**。`key` による再マウントで
 *   CSS アニメーションを 1 回だけ流すので、タイマーは持たず、
 *   シーン進行には一切影響しない（演出は最長 1.2 秒で終わる）。
 *
 * ## 主指標は残り時間ではなく「余裕」
 *
 * チームが観察した感情は **「仕事に間に合うか」**（顧客との約束）である。
 * だから帯の主役は到着予測そのものではなく、**約束までの余裕**にした。
 * ビート2で余裕が −4分に落ちる＝遅刻が確定することが、焦りと怒りの根拠になる。
 *
 * ## 増加と減少の描き分け（v2 から反転）
 *
 * v2（Erika 版）は「渋滞は損失ではなく、増えた時間である」がコンセプトだったので、
 * **残り時間の増加**を暖色で祝福していた。v3 は営業で約束に向かう話なので意味が逆転する。
 *
 * - **到着予測の増加は悪い知らせ**（遅れる）→ scale なしの短い沈みだけ
 * - **短縮は好転**（ビート5の 32 → 18分。AI のルート再計算が効いた瞬間）→ pop ＋ 暖色グロウ
 * - **余裕が増える向きにも同じグロウ**を当てる。7ビート中で最も強く光るのは
 *   余裕が −6 → +4 に反転するビート5になる
 */
export function TripHeader({
  remainingMinutes,
  promiseMinutes,
  marginMinutes,
  driveMode,
  cabinTempC,
  locale,
}: TripHeaderProps): ReactElement {
  const isJam = driveMode === 'jam'
  const marginState = marginStateOf(marginMinutes)
  const isLate = marginState === 'late'

  /*
   * 前回値をレンダー中に持ち替える React 公式パターン（props 由来の派生値）。
   * props シグネチャを変えずに「差の符号」を得るためにこれが必要。
   *
   * useRef ではなく useState にしてあるのは **StrictMode 対策**。
   * StrictMode はレンダー関数を2回呼ぶので、ref をレンダー中に書き換えると
   * 2回目の呼び出しでは前回値が既に上書きされており、符号が常に 'none' に潰れる。
   * setState-during-render なら2回目も同じ値を書くだけで結果が変わらない。
   */
  const [prevRemaining, setPrevRemaining] = useState(remainingMinutes)
  const [remainingShift, setRemainingShift] = useState<Shift>('none')

  if (prevRemaining !== remainingMinutes) {
    // 到着予測は**短縮が good**。増加は遅れる知らせ（v2 とは逆）
    setRemainingShift(remainingMinutes < prevRemaining ? 'good' : 'bad')
    setPrevRemaining(remainingMinutes)
  }

  const [prevMargin, setPrevMargin] = useState(marginMinutes)
  const [marginShift, setMarginShift] = useState<Shift>('none')

  if (prevMargin !== marginMinutes) {
    // 余裕は**増加が good**
    setMarginShift(marginMinutes > prevMargin ? 'good' : 'bad')
    setPrevMargin(marginMinutes)
  }

  return (
    <header className="trip-header" data-drive-mode={driveMode}>
      <p className="trip-header__trip" aria-live="polite">
        <span className="trip-header__label">{t(UI.eta, locale)}</span>
        {/* key を値にしているのは、変わった瞬間に再マウントさせて
            CSS アニメーションを再生するため。data-shift で好転/悪化を描き分ける。 */}
        <span
          className="trip-header__value"
          data-shift={remainingShift}
          key={remainingMinutes}
        >
          <span className="trip-header__minutes">{remainingMinutes}</span>
          <span className="trip-header__unit">{t(UI.minuteUnit, locale)}</span>
        </span>
      </p>

      {/* 主指標。「間に合うか」がこのデモの焦りの源 */}
      <p
        className="trip-header__margin"
        data-state={marginState}
        aria-live="polite"
      >
        <span className="trip-header__margin-label">
          {isLate ? t(UI.marginLate, locale) : t(UI.marginOk, locale)}
        </span>
        <span
          className="trip-header__margin-value"
          data-shift={marginShift}
          key={marginMinutes}
        >
          {isLate ? Math.abs(marginMinutes) : marginMinutes}
          <span className="trip-header__margin-unit">
            {t(UI.minuteUnit, locale)}
          </span>
        </span>
        <span className="trip-header__margin-sub">
          {promiseSubText(promiseMinutes, locale)}
        </span>
      </p>

      <p className="trip-header__badge">
        <span className="trip-header__flow" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        {isJam ? t(UI.driveJam, locale) : t(UI.driveMoving, locale)}
      </p>

      <p className="trip-header__temp">
        <span className="trip-header__temp-label">{t(UI.tempLabel, locale)}</span>
        <span className="trip-header__temp-value">{cabinTempC.toFixed(1)}℃</span>
      </p>
    </header>
  )
}
