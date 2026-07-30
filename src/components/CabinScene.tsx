/**
 * キャビン情景の器。光・音・振動・車窓の各モダリティを並べるだけで、
 * **モダリティ同士を直接依存させない**（CLAUDE.md §2）。
 *
 * 字幕はこのファイルが描画する。CabinAudio には描画させない。
 * 理由: 字幕は仕様上の最優先要件（音が出ない会場でもデモが成立するための一次表現）なので、
 * 音声実装のバグや AudioContext のブロックで消えてはならない。
 */

import type { ReactElement } from 'react'
import type {
  AudioState,
  AudioStatus,
  BeatId,
  HapticCue,
  LightState,
  WindowState,
} from '../lib/cabinState.ts'
import { CabinLighting } from './CabinLighting.tsx'
import { CabinVisual } from './CabinVisual.tsx'
import { CabinAudio } from './CabinAudio.tsx'
import { CabinHaptics } from './CabinHaptics.tsx'
import './CabinScene.css'

export interface CabinSceneProps {
  readonly light: LightState
  readonly audio: AudioState
  readonly haptics: HapticCue
  readonly windows: WindowState
  readonly beatId: BeatId
  readonly recoveryMode: boolean
  readonly audioEnabled: boolean
  readonly onAudioStatusChange: (status: AudioStatus) => void
}

export function CabinScene(props: CabinSceneProps): ReactElement {
  const {
    light,
    audio,
    haptics,
    windows,
    beatId,
    recoveryMode,
    audioEnabled,
    onAudioStatusChange,
  } = props

  return (
    <section
      className={`cabin-scene${recoveryMode ? ' cabin-scene--recovery' : ''}`}
      aria-label="キャビン"
    >
      <CabinLighting light={light} />
      <CabinVisual windows={windows} />
      {/* key でビートごとに remount し、単発パルスを再生させる。
          意図が呼び出し側に見えるよう、key は子側ではなくここに置く */}
      <CabinHaptics key={`haptic-${String(beatId)}`} cue={haptics} beatId={beatId} />
      <CabinAudio
        audio={audio}
        beatId={beatId}
        enabled={audioEnabled}
        onStatusChange={onAudioStatusChange}
      />

      <p className="cabin-scene__mood">{light.moodLabel}</p>

      {/* 字幕。音が出ない会場ではこれが唯一の車の声になる */}
      <div className="cabin-scene__caption" role="status" aria-live="polite">
        {audio.caption === '' ? null : (
          <p className="cabin-scene__caption-text">{audio.caption}</p>
        )}
      </div>
    </section>
  )
}
