/**
 * 車窓。`windows.flowSpeed` が 0（渋滞）で流れが止まり、1（走行）で流れる。
 *
 * `work1.md` の構造的発見「渋滞では Moving だけが消える」を画面で示せる唯一の要素。
 * ビート5で渋滞を抜けると再び流れ出す（世界は動き出すが、彼女は休んでいる）。
 *
 * CSS のみ。<video> も外部画像も使わない（会場のネットワークを信頼しない）。
 */

import type { CSSProperties, ReactElement } from 'react'
import type { WindowState } from '../lib/cabinState.ts'
import './CabinVisual.css'

type CssVars = CSSProperties & Record<`--${string}`, string>

const STREAK_COUNT = 7

export interface CabinVisualProps {
  readonly windows: WindowState
}

export function CabinVisual(props: CabinVisualProps): ReactElement {
  const { windows } = props
  const stopped = windows.flowSpeed <= 0

  const style: CssVars = {
    '--visual-flow-state': stopped ? 'paused' : 'running',
    '--visual-streak-ms': `${String(windows.streakPeriodMs)}ms`,
  }

  return (
    <div
      className={`cabin-visual${stopped ? ' cabin-visual--stopped' : ''}`}
      style={style}
      aria-hidden="true"
    >
      {Array.from({ length: STREAK_COUNT }, (_unused, index) => (
        <span
          className="cabin-visual__streak"
          key={`streak-${String(index)}`}
          style={{ top: `${8 + index * 12}%`, animationDelay: `${index * 0.18}s` }}
        />
      ))}
    </div>
  )
}
