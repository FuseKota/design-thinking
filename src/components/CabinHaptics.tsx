/**
 * 振動。任意モダリティ。
 *
 * **位置づけ: 画面を見せていない運転者への通知手段。**
 * 佐藤は運転中なのでタスクリストを見ない。仕分いたこと（ビート4）・
 * AI が終えたこと（ビート6）・到着（ビート7）だけを短く触覚で伝える。
 * **怒りのビート2には振動を出さない**（煽らない）。多用すると運転の妨げになるので、
 * 7ビート中3回に絞ってある。
 *
 * `navigator.vibrate` は Chrome デスクトップ / Safari では存在しない（または no-op）。
 * **存在チェックなしで呼ぶと即クラッシュするので、必ず `in` で確認する。**
 *
 * 非対応環境では視覚パルスにフォールバックする。パルスは光の明滅と同期させない
 * （別モダリティとして独立していることが分かるようにする）。
 */

import { useEffect } from 'react'
import type { ReactElement } from 'react'
import type { BeatId, HapticCue } from '../lib/cabinState.ts'
import './CabinHaptics.css'

const PATTERNS: Readonly<Record<HapticCue, readonly number[]>> = {
  none: [],
  tick: [18],
  double: [16, 70, 16],
}

export interface CabinHapticsProps {
  readonly cue: HapticCue
  readonly beatId: BeatId
}

export function CabinHaptics(props: CabinHapticsProps): ReactElement | null {
  const { cue, beatId } = props

  useEffect(() => {
    if (cue === 'none') return
    if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return

    const pattern = PATTERNS[cue]
    if (pattern.length === 0) return

    try {
      navigator.vibrate([...pattern])
    } catch {
      // 非対応・拒否は無視する。視覚パルスが代替になる
    }
    // beatId をキーにして、同じビートに戻ったときの重複を避ける
  }, [cue, beatId])

  if (cue === 'none') return null

  // remount は CabinScene 側の key で行う（呼び出し側に意図が見えるように）
  return <div className={`cabin-haptics cabin-haptics--${cue}`} aria-hidden="true" />
}
