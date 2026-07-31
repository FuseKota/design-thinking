/**
 * キャビン情景の器。光・音・振動・車窓の各モダリティを並べるだけで、
 * **モダリティ同士を直接依存させない**（CLAUDE.md §2）。
 *
 * **字幕を出すのは AI の発話だけ。** 佐藤・鈴木の台詞は演者が自分の原稿で口に出すので
 * 画面には出さない（同じ文字を並べると観客の視線が読み上げに取られる）。
 * AI だけは違う。**AI は舞台に立てない**ので、字幕がないと発話が観客に届かず、
 * 「AI が話している」という体験そのものが成立しない。
 * `speaker !== 'ai'` の caption はデータとして残っており、beats.ts の DEV 自己検査が
 * 「その台詞と件数・余裕が食い違っていないか」を突き合わせるのに使う。
 *
 * **その字幕は CabinSpeech が読み上げもする**（ブラウザ内蔵の音声合成）。
 * 字幕と声の出どころを1つにしてあるので、両者がずれることがない。
 * 読み上げが落ちても字幕は残るので、デモは成立する。
 *
 * 座席の表示はここが担う。**「運転している人には画面を見せていない」**という
 * 設計の中心条件は、画面に書かれていなければ観客に伝わらない。
 */

import type { ReactElement } from 'react'
import type {
  AudioState,
  AudioStatus,
  BeatId,
  HapticCue,
  LightState,
  RouteState,
  WindowState,
} from '../lib/cabinState.ts'
import { OWNER_LABEL } from '../lib/tasks.ts'
import { CabinLighting } from './CabinLighting.tsx'
import { CabinVisual } from './CabinVisual.tsx'
import { CabinAudio } from './CabinAudio.tsx'
import { CabinHaptics } from './CabinHaptics.tsx'
import { CabinSpeech } from './CabinSpeech.tsx'
import { RouteMap } from './RouteMap.tsx'
import type { Locale } from '../lib/i18n.ts'
import { UI, t } from '../lib/i18n.ts'
import './CabinScene.css'

export interface CabinSceneProps {
  readonly light: LightState
  readonly audio: AudioState
  readonly haptics: HapticCue
  readonly route: RouteState
  readonly windows: WindowState
  readonly beatId: BeatId
  readonly arrived: boolean
  readonly audioEnabled: boolean
  readonly onAudioStatusChange: (status: AudioStatus) => void
  /** AI の発話を読み上げるか。発表者が `v` で切れる */
  readonly speechEnabled: boolean
  readonly voiceOffset: number
  readonly onSpeechSupportChange: (supported: boolean) => void
  readonly onVoiceChange: (voiceName: string | null) => void
  readonly locale: Locale
}

export function CabinScene(props: CabinSceneProps): ReactElement {
  const {
    light,
    audio,
    haptics,
    route,
    windows,
    beatId,
    arrived,
    audioEnabled,
    onAudioStatusChange,
    speechEnabled,
    voiceOffset,
    onSpeechSupportChange,
    onVoiceChange,
    locale,
  } = props

  // AI の発話だけを字幕にする。人の台詞は演者が話すので画面に出さない
  const aiCaption = audio.speaker === 'ai' ? t(audio.caption, locale) : ''

  return (
    <section
      className={`cabin-scene${arrived ? ' cabin-scene--arrived' : ''}`}
      aria-label={t(UI.cabinLabel, locale)}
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
      {/* 字幕と同じ文を読み上げる。**AI 以外の話者では aiCaption が空**なので黙る */}
      <CabinSpeech
        text={aiCaption}
        beatId={beatId}
        enabled={audioEnabled && speechEnabled}
        locale={locale}
        voiceOffset={voiceOffset}
        onSupportChange={onSpeechSupportChange}
        onVoiceChange={onVoiceChange}
      />

      {/* ルート図。**浮かせてあるので出入りしてもレイアウトが動かない。**
          key を activeRoute にして、迂回に切り替わった瞬間にもう一度ポップさせる。 */}
      <RouteMap
        key={`route-${route.activeRoute}`}
        route={route}
        locale={locale}
      />

      {/* 誰がどの席にいるか。受け取り方の説明は口頭とタスクパネルの列見出しが担うので、
          ここには置かない（帯が長くなり、英語では2行に折り返して図に重なるため）。 */}
      <div className="cabin-scene__seats">
        <p className="cabin-scene__seat" data-seat="driver">
          <span className="cabin-scene__seat-role">
            {t(UI.seatDriver, locale)}
          </span>
          <span className="cabin-scene__seat-name">
            {t(OWNER_LABEL.takeru, locale)}
          </span>
        </p>
        <p className="cabin-scene__seat" data-seat="passenger">
          <span className="cabin-scene__seat-role">
            {t(UI.seatPassenger, locale)}
          </span>
          <span className="cabin-scene__seat-name">
            {t(OWNER_LABEL.aoi, locale)}
          </span>
        </p>
      </div>

      {/* 光の状態を色に頼らず言葉でも出す。会場のプロジェクタで色が飛んでも意味が通る */}
      <p className="cabin-scene__mood">{t(light.moodLabel, locale)}</p>

      {/* AI の声。ここが空になるビート1〜3では、車はまだ一度も話していない */}
      <div className="cabin-scene__caption" role="status" aria-live="polite">
        {aiCaption === '' ? null : (
          <p className="cabin-scene__caption-text">
            <span className="cabin-scene__speaker">AI</span>
            {aiCaption}
          </p>
        )}
      </div>
    </section>
  )
}
