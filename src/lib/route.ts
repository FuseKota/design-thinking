/**
 * ルート図の幾何。**純関数と定数だけ**（React も CSS も知らない）。
 *
 * 目的は1つ。**ビート5の「ルート再計算」を目に見える形にすること。**
 * それまでは到着予測が 32 → 18分に変わる数字でしか表現されておらず、
 * 「AI が経路を変えた」という2つ目の仕事が観客に伝わりにくかった。
 *
 * 地図タイルも外部 API も使わない（会場のネットワークを信頼しない・キーを持たない）。
 * **模式図で足りる。** 実際の道路形状はこのデモの主張と関係がなく、
 * 「工事で塞がった道を、分岐して回り込んで、同じ目的地に戻る」ことだけが伝わればよい。
 *
 * 座標系は SVG の viewBox に一致させてある。折れ線を点列で持ち、
 * 経路長にそって位置を求めるので、**車の位置は progress から一意に決まる**
 * （どのビートに直接ジャンプしても同じ絵になる = 巻き戻しても壊れない）。
 *
 * このモジュールは他の src/lib に依存しない（依存グラフの葉）。
 */

/** 走行ルート。ビート5で AI が `detour` に切り替える */
export type RouteId = 'original' | 'detour'

export interface RoutePoint {
  readonly x: number
  readonly y: number
}

/*
  SVG の viewBox。RouteMap.tsx と一致させる。

  **上下の死に領域を持たせない。** 描画が占めるのは y ≈ 27（ラベルの上端）から
  y ≈ 122（車のハローの下端）までで、原点から 150 まで取ると上下に 55px の空白が残る。
  ポップアップの高さは幅とこの比で決まるので、空白ぶんだけ縦に伸び、
  **座席表示や字幕を覆ってしまう。**
*/
export const ROUTE_VIEW_WIDTH = 360
export const ROUTE_VIEW_MIN_Y = 24
export const ROUTE_VIEW_HEIGHT = 106

/*
  目的地の**名前**は i18n.ts の DESTINATION が持つ（言語で変わるため）。
  このモジュールは幾何だけを持ち、文言を持たない。
*/

/** 出発地 */
export const START: RoutePoint = { x: 34, y: 58 }

/** 分岐点。**車がここを過ぎる前に迂回路へ入れなければ話が成立しない** */
export const BRANCH: RoutePoint = { x: 116, y: 58 }

/** 工事。元ルートはこの先が通行止め */
export const CONSTRUCTION: RoutePoint = { x: 188, y: 58 }

/** 合流点。迂回路はここで元の道に戻る */
export const REJOIN: RoutePoint = { x: 258, y: 58 }

/** 目的地 */
export const GOAL: RoutePoint = { x: 328, y: 58 }

/** 迂回路の底の高さ */
const DETOUR_Y = 112

/**
 * 2本のルートの折れ線。
 * どちらも START で始まり GOAL で終わる。**同じ目的地に着く**ことが要点で、
 * 迂回は「遠回り」ではなく「空いている道」であることを、到着予測の短縮が裏づける。
 */
export const ROUTE_POINTS: Readonly<Record<RouteId, readonly RoutePoint[]>> = {
  original: [START, BRANCH, CONSTRUCTION, REJOIN, GOAL],
  detour: [
    START,
    BRANCH,
    { x: BRANCH.x, y: DETOUR_Y },
    { x: REJOIN.x, y: DETOUR_Y },
    REJOIN,
    GOAL,
  ],
}

function distance(a: RoutePoint, b: RoutePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** 折れ線の全長。区間長の単純な総和 */
function totalLength(points: readonly RoutePoint[]): number {
  let sum = 0
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1]
    const curr = points[i]
    if (prev === undefined || curr === undefined) continue
    sum += distance(prev, curr)
  }
  return sum
}

/** SVG の `d` 属性。折れ線なので M/L だけで書ける */
export function toPathD(points: readonly RoutePoint[]): string {
  return points
    .map((point, index) => {
      const command = index === 0 ? 'M' : 'L'
      return `${command}${String(point.x)} ${String(point.y)}`
    })
    .join(' ')
}

/**
 * 経路長にそって進んだ位置を返す。`progress` は 0–1（範囲外は丸める）。
 *
 * **時間を持たない。** ビートが宣言した progress から毎回導出するので、
 * 発表者がビートを何度往復しても車の位置は同じところに戻る。
 */
export function pointAtProgress(
  points: readonly RoutePoint[],
  progress: number,
): RoutePoint {
  const head = points[0]
  const tail = points[points.length - 1]
  if (head === undefined || tail === undefined) return { x: 0, y: 0 }

  const clamped = Math.min(1, Math.max(0, progress))
  const target = totalLength(points) * clamped
  if (target <= 0) return head

  let walked = 0
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1]
    const curr = points[i]
    if (prev === undefined || curr === undefined) continue

    const segment = distance(prev, curr)
    if (segment <= 0) continue

    if (walked + segment >= target) {
      const ratio = (target - walked) / segment
      return {
        x: prev.x + (curr.x - prev.x) * ratio,
        y: prev.y + (curr.y - prev.y) * ratio,
      }
    }
    walked += segment
  }

  return tail
}

/**
 * 元ルート上で分岐点に達する progress。
 * **これを超えて進んでいたら、もう迂回路には入れない。**
 * ビート1〜4（元ルートを走行中）の progress がこれを下回っていることを
 * beats.ts の DEV 自己検査が確かめる。
 */
export const BRANCH_PROGRESS =
  distance(START, BRANCH) / totalLength(ROUTE_POINTS.original)
