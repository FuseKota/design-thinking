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
import type { Locale } from './lib/i18n.ts'
import { DOCUMENT_TITLE, HTML_LANG } from './lib/i18n.ts'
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
  /*
    表示言語。**既定は日本語**にしてある。リハーサル済みの見た目を勝手に変えないため。
    英語にするのは発表者の明示操作（`l` キー / 発表者パネルのボタン）だけ。
  */
  const [locale, setLocale] = useState<Locale>('ja')
  /*
    AI の発話の読み上げ。**既定は ON**（この機能を足した目的がそれ）。
    会場の合成音声が耳障りだったときに `v` で即座に切れるようにしてある。
    切っても字幕は残るので、デモの意味は落ちない。
  */
  const [speechEnabled, setSpeechEnabled] = useState(true)
  const [speechSupported, setSpeechSupported] = useState(true)
  /*
    「次の声」を押した回数。0 は既定の方針（英語は優先リスト、日本語はブラウザ既定）。
    会場で聞きながら選べるようにしてあり、**言語をまたいで共有しない**理由はない
    （どちらの言語でも「n 回ぶん送った」という意味で通る）。
  */
  const [voiceOffset, setVoiceOffset] = useState(0)
  const [voiceName, setVoiceName] = useState<string | null>(null)

  const nextVoice = useCallback(() => {
    setVoiceOffset((current) => current + 1)
  }, [])

  const handleVoiceChange = useCallback((name: string | null) => {
    setVoiceName(name)
  }, [])

  const toggleSpeech = useCallback(() => {
    setSpeechEnabled((current) => !current)
  }, [])

  const handleSpeechSupportChange = useCallback((supported: boolean) => {
    setSpeechSupported(supported)
  }, [])

  const toggleLocale = useCallback(() => {
    setLocale((current) => (current === 'ja' ? 'en' : 'ja'))
  }, [])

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

  /*
    `l` で言語、`v` で AI の読み上げ、`n` で声を切り替える。
    進行キー（← → 1–7）は useCabinState、パネルの開閉（h）は PresenterPanel が持つ。
  */
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.repeat) return
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const key = event.key.toLowerCase()
      if (key !== 'l' && key !== 'v' && key !== 'n') return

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

      if (key === 'l') {
        toggleLocale()
      } else if (key === 'v') {
        toggleSpeech()
      } else {
        nextVoice()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [toggleLocale, toggleSpeech, nextVoice])

  // 支援技術とブラウザに言語を伝える。index.html の静的な値を上書きする
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale]
    document.title = DOCUMENT_TITLE[locale]
  }, [locale])

  const { light } = state

  // 照明の色を1本の CSS 変数にして配下すべてに配る。
  // 各モダリティはこれを color-mix で使うだけで、互いを参照しない。
  const shellStyle: CssVars = {
    '--cabin-light': `hsl(${String(light.hue)} ${String(light.saturation)}% ${String(light.luminance)}%)`,
  }

  return (
    <div
      className={`cabin-shell${state.arrived ? ' cabin-shell--arrived' : ''}`}
      style={shellStyle}
    >
      <TripHeader
        remainingMinutes={state.remainingMinutes}
        promiseMinutes={state.promiseMinutes}
        marginMinutes={state.marginMinutes}
        driveMode={state.driveMode}
        cabinTempC={state.cabinTempC}
        locale={locale}
      />

      <main className="cabin-shell__main">
        <TaskPanel
          tasks={TASKS}
          statuses={state.taskStatuses}
          sorted={state.sorted}
          arrived={state.arrived}
          locale={locale}
        />
        <CabinScene
          light={state.light}
          audio={state.audio}
          haptics={state.haptics}
          route={state.route}
          windows={state.windows}
          beatId={state.beatId}
          arrived={state.arrived}
          audioEnabled={audioEnabled}
          onAudioStatusChange={handleAudioStatusChange}
          speechEnabled={speechEnabled}
          voiceOffset={voiceOffset}
          onSpeechSupportChange={handleSpeechSupportChange}
          onVoiceChange={handleVoiceChange}
          locale={locale}
        />
      </main>

      <PresenterPanel
        beatId={state.beatId}
        beatTitle={state.beatTitle}
        aiCount={state.aiQueuedIds.length + state.aiDoneIds.length}
        humanNowCount={state.humanNowIds.length}
        humanLaterCount={state.humanLaterIds.length}
        marginMinutes={state.marginMinutes}
        audioStatus={audioStatus}
        onNext={goNext}
        onPrev={goPrev}
        onGoTo={goToBeat}
        onEnableAudio={handleEnableAudio}
        speechEnabled={speechEnabled}
        speechSupported={speechSupported}
        onToggleSpeech={toggleSpeech}
        voiceName={voiceName}
        onNextVoice={nextVoice}
        locale={locale}
        onToggleLocale={toggleLocale}
      />
    </div>
  )
}

export default App
