/**
 * アンビエント照明。`LightState` を CSS カスタムプロパティに流すだけの層。
 *
 * 状態を作らない・タイマーを持たない。明滅は CSS の @keyframes 1つで、
 * 周期は `--light-pulse-ms` で受ける。
 *
 * 制約（demo-requirements.md）:
 *   - 明滅は 1400ms 以上（0.71Hz 以下）。光感受性発作の閾値 3Hz を大きく下回る
 *   - 色だけに依存しない。明度・明滅周期・テキストラベル（CabinScene が描画）の3重表現
 *   - transform / opacity / filter のみでアニメーションし、レイアウトを再計算させない
 */

import type { CSSProperties, ReactElement } from 'react'
import { MIN_PULSE_MS } from '../lib/cabinState.ts'
import type { LightState } from '../lib/cabinState.ts'
import './CabinLighting.css'

type CssVars = CSSProperties & Record<`--${string}`, string>

export interface CabinLightingProps {
  readonly light: LightState
}

export function CabinLighting(props: CabinLightingProps): ReactElement {
  const { light } = props

  // 表現側でクランプする（deriveCabinState は契約通り生の値を渡してくる）
  const pulseMs = Math.max(MIN_PULSE_MS, light.pulseMs)

  const style: CssVars = {
    '--light-pulse-ms': `${pulseMs}ms`,
    '--light-pulse-depth': String(light.pulseDepth),
  }

  return (
    <div
      className={`cabin-lighting cabin-lighting--${light.mood}`}
      style={style}
      aria-hidden="true"
    >
      <div className="cabin-lighting__glow" />
      <div className="cabin-lighting__rim" />
    </div>
  )
}
