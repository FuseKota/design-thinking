/**
 * AI-Defined Cabin デモの統合層。
 *
 * ここが持つ状態は「音を有効化したか」と「音声の可用性」の2つだけ。
 * ビート進行は useCabinState、画面表示は CabinState からの導出で、
 * このファイルは配線しかしない（CLAUDE.md §2 の単一状態モデル）。
 *
 * 進行はキーボードのみ（→ / ← / 1–7 / r）。タイマーは一切使わない。
 */

import { useCallback, useEffect, useState } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import { useCabinState } from './hooks/useCabinState.ts'
import { TASKS } from './lib/tasks.ts'
import type { AudioStatus } from './lib/cabinState.ts'
import { TripHeader } from './components/TripHeader.tsx'
import { TaskPanel } from './components/TaskPanel.tsx'
import { CabinScene } from './components/CabinScene.tsx'
import { PresenterPanel } from './components/PresenterPanel.tsx'
import './App.css'

type CssVars = CSSProperties & Record<`--${string}`, string>

function App(): ReactElement {
  const { state, goNext, goPrev, goToBeat } = useCabinState()
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [audioStatus, setAudioStatus] = useState<AudioStatus>('idle')

  const handleEnableAudio = useCallback(() => {
    setAudioEnabled(true)
  }, [])

  const handleAudioStatusChange = useCallback((status: AudioStatus) => {
    setAudioStatus(status)
  }, [])

  /*
    最初のキー入力で音を解禁する。

    2つの失敗モードを同時に消すための配線である。
    1. 発表者パネルを `h` で隠すと「音を有効化」ボタンも消えるため、
       「投影前に隠す → 本番開始 → 音が出ないことに気づく」の時点で
       キーボードからの復旧手段が無くなる
    2. ブラウザの自動再生ポリシー。keydown はユーザー操作（user activation）
       として扱われるので、この経路なら resume() が通る

    進行キー（→）を1回押すだけで解禁されるので、発表者は何も意識しなくてよい。
  */
  useEffect(() => {
    if (audioEnabled) return

    function handleFirstKey(event: KeyboardEvent) {
      if (event.repeat) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      setAudioEnabled(true)
    }

    window.addEventListener('keydown', handleFirstKey)
    return () => {
      window.removeEventListener('keydown', handleFirstKey)
    }
  }, [audioEnabled])

  const { light } = state

  // 照明の色を1本の CSS 変数にして配下すべてに配る。
  // 各モダリティはこれを color-mix で使うだけで、互いを参照しない。
  const shellStyle: CssVars = {
    '--cabin-light': `hsl(${String(light.hue)} ${String(light.saturation)}% ${String(light.luminance)}%)`,
  }

  return (
    <div
      className={`cabin-shell${state.listVisible ? '' : ' cabin-shell--climax'}`}
      style={shellStyle}
    >
      <TripHeader
        remainingMinutes={state.remainingMinutes}
        driveMode={state.driveMode}
        cabinTempC={state.cabinTempC}
      />

      <main className="cabin-shell__main">
        <TaskPanel
          tasks={TASKS}
          statuses={state.taskStatuses}
          listVisible={state.listVisible}
        />
        <CabinScene
          light={state.light}
          audio={state.audio}
          haptics={state.haptics}
          windows={state.windows}
          beatId={state.beatId}
          recoveryMode={state.recoveryMode}
          audioEnabled={audioEnabled}
          onAudioStatusChange={handleAudioStatusChange}
        />
      </main>

      <PresenterPanel
        beatId={state.beatId}
        beatTitle={state.beatTitle}
        doableCount={state.doableIds.length}
        workableMinutes={state.workableMinutes}
        audioStatus={audioStatus}
        onNext={goNext}
        onPrev={goPrev}
        onGoTo={goToBeat}
        onEnableAudio={handleEnableAudio}
      />
    </div>
  )
}

export default App
