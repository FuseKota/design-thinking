/**
 * ルート図のポップアップ。**ビート5の「経路の再計算」を目に見えるようにする層。**
 *
 * それまで再計算は到着予測 32 → 18分という数字にしか現れておらず、
 * 「AI の仕事は2種類ある（誰がやるかを決める／どう回るかを提案する）」という
 * 主張の後半が観客に届きにくかった。**道が引き直される絵**でそれを補う。
 *
 * ## 設計上の約束
 *
 * - **`route` だけを読む。** 到着予測も照明ムードも参照しない（モダリティ間の相互依存を作らない）。
 * - **地図タイル・外部 API を使わない。** 会場のネットワークを信頼せず、キーも持たない。
 *   実際の道路形状はこの提案の主張と無関係なので、**模式図で足りる**。
 * - **時間を持たない。** 車の位置は `progress` から毎回導出する。
 *   どのビートに直接ジャンプしても同じ絵になり、巻き戻しても壊れない。
 * - **色だけに情報を載せない。** 通行止めは破線＋×印＋文言、迂回路は実線＋太さで区別する。
 *
 * ## ポップアップにしてある理由
 *
 * 出しっぱなしにすると、ビート4（10件が2列に割れる ★見せ場）で視線が割れる。
 * ビート1で「この道を行く・この先が工事」を見せたら一度引っ込め、
 * **ビート5でもう一度ポップアップすること自体を「経路が変わった」の合図にする。**
 * 表示・非表示はビートの宣言（`route.visible`）だけで決まり、タイマーは持たない。
 */

import type { CSSProperties, ReactElement } from 'react'
import type { RouteState } from '../lib/cabinState.ts'
import {
  CONSTRUCTION,
  GOAL,
  ROUTE_POINTS,
  ROUTE_VIEW_HEIGHT,
  ROUTE_VIEW_MIN_Y,
  ROUTE_VIEW_WIDTH,
  START,
  pointAtProgress,
  toPathD,
} from '../lib/route.ts'
import type { Locale } from '../lib/i18n.ts'
import { DESTINATION, UI, arrivedText, routeAriaText, t } from '../lib/i18n.ts'
import './RouteMap.css'

type CssVars = CSSProperties & Record<`--${string}`, string>

export interface RouteMapProps {
  readonly route: RouteState
  readonly locale: Locale
}

/** 工事マーカーの×の腕の長さ */
const CROSS = 7

const ORIGINAL_D = toPathD(ROUTE_POINTS.original)
const DETOUR_D = toPathD(ROUTE_POINTS.detour)

export function RouteMap({
  route,
  locale,
}: RouteMapProps): ReactElement | null {
  if (!route.visible) return null

  const onDetour = route.activeRoute === 'detour'
  const activeD = onDetour ? DETOUR_D : ORIGINAL_D
  const progress = Math.min(1, Math.max(0, route.progress))
  const car = pointAtProgress(ROUTE_POINTS[route.activeRoute], progress)

  /*
    車は **CSS モーションパス（offset-path）で道の上を走らせる。**

    transform: translate() の補間だと、ビート5→6 のように曲がり角を挟む移動で
    始点と終点を直線で結んでしまい、**道を無視して斜めに突っ切る**絵になる。
    offset-path なら経路長にそって補間されるので、迂回路を下って、右に走って、
    合流点で上がる、という道なりの動きになる。

    `offset-distance` の % は**パス長に対する割合**で、`pointAtProgress` も
    経路長で位置を出しているので、両者の静止位置は一致する
    （＝ offset-path 非対応環境の translate フォールバックと同じ場所に立つ）。
  */
  const carStyle: CssVars = {
    '--route-path': `path("${activeD}")`,
    '--route-car-distance': `${String(progress * 100)}%`,
    // フォールバック用。offset-path が使えない環境ではこちらで位置を決める
    '--route-car-x': `${String(car.x)}px`,
    '--route-car-y': `${String(car.y)}px`,
  }

  /*
    文言も `route` だけから決める（到着フラグを受け取らない＝依存を増やさない）。
    progress が 1 に達していることが「着いた」の事実なので、それを読む。
  */
  const arrived = route.progress >= 1
  const statusText = arrived
    ? arrivedText(locale)
    : onDetour
      ? t(UI.routeDetour, locale)
      : t(UI.routeBlocked, locale)

  return (
    <aside
      className="route-map"
      data-route={route.activeRoute}
      aria-live="polite"
    >
      <p className="route-map__head">
        <span className="route-map__title">{t(UI.routeTitle, locale)}</span>
        <span className="route-map__goal">
          {t(UI.routeGoalPrefix, locale)} {t(DESTINATION, locale)}
        </span>
      </p>

      <svg
        className="route-map__svg"
        viewBox={`0 ${String(ROUTE_VIEW_MIN_Y)} ${String(ROUTE_VIEW_WIDTH)} ${String(ROUTE_VIEW_HEIGHT)}`}
        role="img"
        aria-label={routeAriaText(statusText, locale)}
      >
        {/* 元ルート。迂回に切り替わったら破線で退く（消さない＝比較のために残す） */}
        <path
          className="route-map__line"
          data-line="original"
          data-active={onDetour ? 'false' : 'true'}
          d={ORIGINAL_D}
        />

        {/*
          迂回路。**マウント時に線が引かれる**（stroke-dashoffset の1回きりの
          アニメーション）。ポップアップ自体がビート5で出直すので、
          出た瞬間に道が描かれる絵になる。
        */}
        {onDetour ? (
          <path className="route-map__line" data-line="detour" d={DETOUR_D} />
        ) : null}

        {/* 工事。×＋破線＋文言の3重表現で、色が飛んでも意味が通る */}
        <g className="route-map__block" aria-hidden="true">
          <line
            x1={CONSTRUCTION.x - CROSS}
            y1={CONSTRUCTION.y - CROSS}
            x2={CONSTRUCTION.x + CROSS}
            y2={CONSTRUCTION.y + CROSS}
          />
          <line
            x1={CONSTRUCTION.x - CROSS}
            y1={CONSTRUCTION.y + CROSS}
            x2={CONSTRUCTION.x + CROSS}
            y2={CONSTRUCTION.y - CROSS}
          />
        </g>
        <text
          className="route-map__pin-label"
          x={CONSTRUCTION.x}
          y={CONSTRUCTION.y - 16}
          textAnchor="middle"
        >
          {t(UI.routeConstruction, locale)}
        </text>

        {/* 出発地と目的地 */}
        <circle className="route-map__node" cx={START.x} cy={START.y} r="5" />
        {/*
          出発地のラベルだけ言語で寄せ方を変える。
          日本語（3文字）は点の真上で収まるが、英語の "You are here" を中央寄せにすると
          **viewBox の左端をはみ出して見切れる**。英語では左端から始める。
        */}
        <text
          className="route-map__pin-label"
          x={locale === 'ja' ? START.x : 4}
          y={START.y - 16}
          textAnchor={locale === 'ja' ? 'middle' : 'start'}
        >
          {t(UI.routeHere, locale)}
        </text>

        <circle
          className="route-map__node"
          data-node="goal"
          cx={GOAL.x}
          cy={GOAL.y}
          r="7"
        />
        <text
          className="route-map__pin-label"
          data-pin="goal"
          x={GOAL.x}
          y={GOAL.y - 18}
          textAnchor="end"
        >
          {t(DESTINATION, locale)}
        </text>

        {/* 車。位置は progress から導出、移動は transform の transition だけ */}
        <g className="route-map__car" style={carStyle} aria-hidden="true">
          <circle className="route-map__car-halo" r="10" />
          <circle className="route-map__car-dot" r="5.5" />
        </g>
      </svg>

      <p
        className="route-map__status"
        data-route={arrived ? 'arrived' : route.activeRoute}
      >
        {statusText}
      </p>
    </aside>
  )
}
