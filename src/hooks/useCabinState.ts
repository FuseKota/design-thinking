/**
 * ビート進行フック。
 *
 * 状態は「今どのビートか」の1つだけ。画面はそこから deriveCabinState で毎回導出する。
 * **タイマーは一切使わない**（自動再生は発表事故の温床なので、発表者が手で叩く）。
 * 範囲外はクランプするので、押し間違えても壊れず前のビートに戻れる。
 *
 * キー操作:
 *   → / ArrowRight : 次のビート
 *   ← / ArrowLeft  : 前のビート
 *   1–7            : そのビートへ直接ジャンプ
 *
 * Space は bind しない（PresenterPanel のボタンにフォーカスがあると二重発火する）。
 *
 * **`r`（リセット）はキーに割り当てない。** 単独文字キーで最大の破壊力を持つ操作であり、
 * クライマックス（ビート7）で誤爆すると、空になった画面が11件の圧に戻る。
 * しかもビート7は「画面を空にしたまま黙る」最も長い無音区間で、暴発の窓そのもの。
 * `1` を押せば同じ結果になるので機能の損失はない。
 * `reset` は API としては残してあるが、呼ぶのは UI 側の明示操作に限る。
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { deriveCabinState } from '../lib/cabinState.ts'
import type { CabinState } from '../lib/cabinState.ts'
import { BEATS } from '../scenes/beats.ts'

const FIRST_INDEX = 0
const LAST_INDEX = BEATS.length - 1

function clampIndex(index: number): number {
  if (!Number.isFinite(index)) return FIRST_INDEX
  return Math.min(LAST_INDEX, Math.max(FIRST_INDEX, Math.trunc(index)))
}

/** input/textarea/select・contenteditable にフォーカスがあるときは矢印キーを奪わない */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

export interface UseCabinStateResult {
  /** 画面が購読する唯一の真実 */
  readonly state: CabinState
  /** 0 起点のインデックス（beat 1 は 0） */
  readonly beatIndex: number
  readonly beatCount: number
  readonly goNext: () => void
  readonly goPrev: () => void
  /** **0 起点のインデックス**で移動する。範囲外はクランプ */
  readonly goTo: (index: number) => void
  /** **1 起点のビート番号**（1–7）で移動する。PresenterPanel の直接ジャンプ用 */
  readonly goToBeat: (beatNumber: number) => void
  readonly reset: () => void
}

export function useCabinState(): UseCabinStateResult {
  const [beatIndex, setBeatIndex] = useState(FIRST_INDEX)

  const goTo = useCallback((index: number) => {
    setBeatIndex(clampIndex(index))
  }, [])

  const goToBeat = useCallback((beatNumber: number) => {
    setBeatIndex(clampIndex(beatNumber - 1))
  }, [])

  const goNext = useCallback(() => {
    setBeatIndex((current) => clampIndex(current + 1))
  }, [])

  const goPrev = useCallback(() => {
    setBeatIndex((current) => clampIndex(current - 1))
  }, [])

  const reset = useCallback(() => {
    setBeatIndex(FIRST_INDEX)
  }, [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // 長押しでビートが飛ぶのを防ぐ
      if (event.repeat) return
      // ブラウザ・OS のショートカット（Cmd+R など）を奪わない
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (isTypingTarget(event.target)) return

      const key = event.key

      if (key === 'ArrowRight') {
        goNext()
      } else if (key === 'ArrowLeft') {
        goPrev()
      } else if (key.length === 1 && key >= '1' && key <= '9') {
        const beatNumber = Number(key)
        if (beatNumber > BEATS.length) return
        goToBeat(beatNumber)
      } else {
        return
      }

      // 矢印での横スクロールなど、既定動作に画面をずらされないようにする
      event.preventDefault()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [goNext, goPrev, goToBeat, reset])

  const state = useMemo(() => deriveCabinState(BEATS[beatIndex]), [beatIndex])

  return {
    state,
    beatIndex,
    beatCount: BEATS.length,
    goNext,
    goPrev,
    goTo,
    goToBeat,
    reset,
  }
}
