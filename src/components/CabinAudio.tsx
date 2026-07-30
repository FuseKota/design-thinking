/**
 * 音。**Web Audio API の合成音だけで鳴らす**（OscillatorNode + GainNode + ローパス）。
 * 音源ファイルは使わない（外部取得ゼロ・404 リスクゼロ・著作権記録が不要）。
 *
 * 重要な前提: 字幕は CabinScene が描画するので、**このコンポーネントが完全に無音でも
 * デモは成立する**。したがって「音が鳴らないこと」で例外を投げたり画面を落としたりしない。
 * Web Audio の呼び出しはすべて silently() で包み、失敗はその声を諦めるだけに留める。
 *
 * 自動再生ポリシーにより、ユーザー操作前の AudioContext は suspended で始まる。
 * 発表者パネルの「音を有効化」ボタン（= `enabled` が true になる）で resume する。
 *
 * 構造:
 * - cue（単発音）は `beatId` をキーにした effect で鳴らす。`cue` だけをキーにすると
 *   ビート3→5（どちらも complete）で再生されないので、beatId を一意キーにする。
 * - bed（継続音）は `bed` だけをキーにする。**beatId に依存させない**
 *   （road が続く2→3で鳴り直すと、そこに切れ目が聞こえてしまう）。
 * - 生成した声は effect のクリーンアップで必ず停止・切断する。React が
 *   「次の実行前に必ずクリーンアップ」を保証するので、ビートを何度往復しても
 *   ノードは積み増さない（発表中にだんだん重くなる事故を構造で防ぐ）。
 * - dev の StrictMode は effect を2回走らせるが、1回目は 2回目の直前に
 *   クリーンアップされる（音量 0 のまま停止する）ので二重発音にならない。
 *
 * 音作りの方針（demo-requirements「発表で守る主張」より）:
 * **完了音を派手にしない。** 賑やかな達成音はこのデモを効率化デモに見せてしまう。
 * complete は小さく低く1つだけ。bed は「気づかれない程度」に抑える。
 */

import { useEffect, useRef } from 'react'
import type {
  AudioBed,
  AudioCue,
  AudioState,
  AudioStatus,
  BeatId,
} from '../lib/cabinState.ts'

export interface CabinAudioProps {
  readonly audio: AudioState
  readonly beatId: BeatId
  readonly enabled: boolean
  readonly onStatusChange: (status: AudioStatus) => void
}

/** exponentialRamp は 0 を扱えないので、実質無音の下限値を使う */
const NEAR_SILENT = 0.0001

/** 予約の先読み（秒）。エンベロープの起点を必ず未来に置く */
const LEAD_SEC = 0.02

/** 声を止めるときのフェード（秒）。ぶつ切りのクリックノイズを避ける */
const RELEASE_SEC = 0.08

/** bed の立ち上がり（秒）。走行音が唐突に始まらないようにする */
const BED_FADE_IN_SEC = 1.4

/** 呼吸: 吸4秒・吐6秒 = 10秒周期（光の呼吸と同じ比率にそろえる） */
const INHALE_SEC = 4
const EXHALE_SEC = 6

/** 呼吸の谷の音量比。0 まで落とすと「切れた」に聞こえる */
const BREATHE_FLOOR_RATIO = 0.3

/** 呼吸を何周期ぶん先に予約するか。10秒 × 180 = 30分。タイマーを使わずに済ませる */
const BREATHE_CYCLES = 180

/** 停止・切断の対象。これを取りこぼすとノードが積み増す */
interface Voice {
  readonly osc: OscillatorNode
  readonly gain: GainNode
  readonly filter: BiquadFilterNode | null
}

/** 単発音1つぶんの指定。時間の単位はすべて秒 */
interface ToneSpec {
  readonly type: OscillatorType
  readonly hz: number
  /** 立ち上がり〜保持のあいだに滑らせる先の周波数。省略で固定 */
  readonly glideToHz?: number
  /** cue の起点からの遅延 */
  readonly delay: number
  readonly attack: number
  readonly hold: number
  readonly release: number
  /** 最大音量（0-1）。会場で耳障りにならない範囲に収める */
  readonly peak: number
}

interface BedVoiceSpec {
  readonly type: OscillatorType
  readonly hz: number
  /** 最大音量（0-1）。bed は「気づかれない程度」に抑える */
  readonly peak: number
}

interface BedSpec {
  readonly voices: readonly BedVoiceSpec[]
  /** ローパスの遮断周波数（Hz）。低いほど遠く・こもった質感になる */
  readonly lowpassHz: number
  /** 吸4秒・吐6秒の音量呼吸をするか */
  readonly breathing: boolean
}

/**
 * cue = そのビートで一度だけ鳴る単発音。
 * sine 中心・ゆるい立ち上がりで、通知音や警告音に似ないようにする。
 */
const CUE_TONES: Readonly<Record<AudioCue, readonly ToneSpec[]>> = {
  none: [],
  // 柔らかい2音の上行。提案であって催促ではない
  offer: [
    {
      type: 'sine',
      hz: 587.33,
      delay: 0,
      attack: 0.09,
      hold: 0.1,
      release: 0.42,
      peak: 0.05,
    },
    {
      type: 'sine',
      hz: 783.99,
      delay: 0.26,
      attack: 0.1,
      hold: 0.1,
      release: 0.62,
      peak: 0.042,
    },
  ],
  // 短い上行チャイム。**小さく低く1つだけ。** 音を足してファンファーレにしないこと
  complete: [
    {
      type: 'sine',
      hz: 261.63,
      glideToHz: 329.63,
      delay: 0,
      attack: 0.05,
      hold: 0.06,
      release: 0.55,
      peak: 0.045,
    },
  ],
  // 下行2音。2音目を長く残して「降ろす・預ける」感じにする
  defer: [
    {
      type: 'sine',
      hz: 523.25,
      delay: 0,
      attack: 0.1,
      hold: 0.08,
      release: 0.4,
      peak: 0.04,
    },
    {
      type: 'sine',
      hz: 349.23,
      delay: 0.3,
      attack: 0.12,
      hold: 0.2,
      release: 1.1,
      peak: 0.038,
    },
  ],
  // 低いドローン。2声の立ち上がりをずらして、ゆっくりした音量の呼吸を作る
  recovery: [
    {
      type: 'sine',
      hz: 130.81,
      delay: 0,
      attack: 2.6,
      hold: 1.4,
      release: 5,
      peak: 0.03,
    },
    {
      type: 'sine',
      hz: 196,
      delay: 0.8,
      attack: 3.2,
      hold: 0.8,
      release: 5.4,
      peak: 0.02,
    },
  ],
}

/**
 * bed = 継続音。**極めて小さい音量**にする（会場で耳障りだと逆効果）。
 * road / jam は saw を深くローパスして「ノイズ的な唸り」にする。
 * 純粋な低い正弦波はノートPC・プロジェクタのスピーカーでは再生されず、
 * 何も鳴っていないのと同じになってしまうため。
 */
const BEDS: Readonly<Record<AudioBed, BedSpec | null>> = {
  silence: null,
  road: {
    voices: [
      { type: 'sawtooth', hz: 61, peak: 0.02 },
      // 0.8Hz ずらして唸りを作り、一定の機械音に聞こえないようにする
      { type: 'sawtooth', hz: 61.8, peak: 0.014 },
    ],
    lowpassHz: 240,
    breathing: false,
  },
  jam: {
    // 停止中の質感。road より低く静か
    voices: [
      { type: 'sawtooth', hz: 46, peak: 0.013 },
      { type: 'sawtooth', hz: 46.5, peak: 0.009 },
    ],
    lowpassHz: 170,
    breathing: false,
  },
  breathe: {
    // 回復モード。暖かい5度で、音量が吸4秒・吐6秒で呼吸する
    voices: [
      { type: 'sine', hz: 130.81, peak: 0.016 },
      { type: 'sine', hz: 196, peak: 0.01 },
    ],
    lowpassHz: 700,
    breathing: true,
  },
}

function hasAudioContext(): boolean {
  return typeof window !== 'undefined' && 'AudioContext' in window
}

/** Web Audio の呼び出しは環境差で例外を投げうる。音の失敗で画面を落とさない */
function silently(action: () => void): void {
  try {
    action()
  } catch {
    // 音は補助表現。鳴らなくても字幕と光でデモは成立する
  }
}

function disconnectVoice(voice: Voice): void {
  silently(() => {
    voice.osc.disconnect()
  })
  silently(() => {
    voice.gain.disconnect()
  })
  const { filter } = voice
  if (filter !== null) {
    silently(() => {
      filter.disconnect()
    })
  }
}

/**
 * osc → gain →（ローパス）→ destination をつないだ声を作る。まだ start しない。
 * `gain.value = 0` で作るのが要点。既定の 1 のままだと、まだエンベロープが
 * 始まっていない声を停止したときに全音量のブツッという音が出る（StrictMode の1回目がこれに当たる）。
 */
function createVoice(
  context: AudioContext,
  type: OscillatorType,
  lowpassHz: number | null,
): Voice | null {
  try {
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = type
    gain.gain.value = 0

    let filter: BiquadFilterNode | null = null
    osc.connect(gain)
    if (lowpassHz === null) {
      gain.connect(context.destination)
    } else {
      filter = context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = lowpassHz
      filter.Q.value = 0.6
      gain.connect(filter)
      filter.connect(context.destination)
    }

    const voice: Voice = { osc, gain, filter }
    // 自然終了・停止のどちらでもここを通って切断される
    osc.onended = () => {
      disconnectVoice(voice)
    }
    return voice
  } catch {
    // ノード生成に失敗する環境ではこの声を諦める（他の声と字幕は生きる）
    return null
  }
}

function playCueTone(
  context: AudioContext,
  spec: ToneSpec,
  cueStartAt: number,
): Voice | null {
  const voice = createVoice(context, spec.type, null)
  if (voice === null) return null

  const startAt = cueStartAt + spec.delay
  const sustainAt = startAt + spec.attack + spec.hold
  const endAt = sustainAt + spec.release

  silently(() => {
    const freq = voice.osc.frequency
    freq.setValueAtTime(spec.hz, startAt)
    if (spec.glideToHz !== undefined) {
      freq.linearRampToValueAtTime(spec.glideToHz, sustainAt)
    }

    const level = voice.gain.gain
    level.setValueAtTime(0, startAt)
    level.linearRampToValueAtTime(spec.peak, startAt + spec.attack)
    level.setValueAtTime(spec.peak, sustainAt)
    level.exponentialRampToValueAtTime(NEAR_SILENT, endAt)
    level.setValueAtTime(0, endAt)

    voice.osc.start(startAt)
    voice.osc.stop(endAt + LEAD_SEC)
  })

  return voice
}

function startBedVoice(
  context: AudioContext,
  spec: BedVoiceSpec,
  bed: BedSpec,
  startAt: number,
): Voice | null {
  const voice = createVoice(context, spec.type, bed.lowpassHz)
  if (voice === null) return null

  silently(() => {
    voice.osc.frequency.setValueAtTime(spec.hz, startAt)

    const level = voice.gain.gain
    level.setValueAtTime(0, startAt)
    if (bed.breathing) {
      const floor = spec.peak * BREATHE_FLOOR_RATIO
      // 最初の「吸う」がそのままフェードインになる
      let cycleAt = startAt
      for (let i = 0; i < BREATHE_CYCLES; i += 1) {
        level.linearRampToValueAtTime(spec.peak, cycleAt + INHALE_SEC)
        cycleAt += INHALE_SEC + EXHALE_SEC
        level.linearRampToValueAtTime(floor, cycleAt)
      }
    } else {
      level.linearRampToValueAtTime(spec.peak, startAt + BED_FADE_IN_SEC)
    }

    // bed は継続音なので stop は予約しない（effect のクリーンアップで止める）
    voice.osc.start(startAt)
  })

  return voice
}

/** 声を止めて切断する唯一の出口。ここを通らない声を作らない */
function stopVoice(voice: Voice): void {
  const { osc, gain } = voice
  const context = gain.context

  // suspended / closed では時刻が進まず onended が来ないので、その場で切断する
  if (context.state !== 'running') {
    silently(() => {
      osc.stop(0)
    })
    disconnectVoice(voice)
    return
  }

  const now = context.currentTime
  silently(() => {
    const level = gain.gain
    level.cancelScheduledValues(now)
    // 予約を消した直後の実効値から 0 へ落とす。未発音の声は 0 → 0 で無音のまま止まる
    level.setValueAtTime(level.value, now)
    level.linearRampToValueAtTime(0, now + RELEASE_SEC)
  })

  try {
    osc.stop(now + RELEASE_SEC + LEAD_SEC)
    // 停止後の onended で切断される
  } catch {
    // start していない・すでに停止した声。ノードを残さないためここで切断する
    disconnectVoice(voice)
  }
}

export function CabinAudio(props: CabinAudioProps): null {
  const { audio, beatId, enabled, onStatusChange } = props
  const { cue, bed } = audio
  const contextRef = useRef<AudioContext | null>(null)

  // 可用性の初回判定。非対応環境でも例外を投げない
  useEffect(() => {
    if (!hasAudioContext()) {
      onStatusChange('unsupported')
    }
  }, [onStatusChange])

  /*
    **このエフェクトは cue / bed より前に置くこと。**
    React は同一コミット内の passive effect をフック宣言順に flush するため、
    ここで AudioContext を作ってから下の cue / bed が contextRef を読む。
    順序を入れ替えると「音を有効化した直後の1回だけ cue が落ちる」という
    再現しにくい壊れ方をする。
  */
  useEffect(() => {
    if (!enabled) return
    if (!hasAudioContext()) {
      onStatusChange('unsupported')
      return
    }

    let context = contextRef.current
    if (context === null) {
      try {
        context = new AudioContext()
        contextRef.current = context
      } catch {
        onStatusChange('unsupported')
        return
      }
    }

    const target = context
    target.resume().then(
      () => {
        /*
          **resolve だけで 'ready' にしない。実態を読む。**
          Safari は resume() が resolve しても state が suspended / interrupted に
          留まることがある。それを 'ready'（「再生できます」）と表示すると、
          発表者パネルの再試行ボタンが消えて「無音なのに復旧手段がない」状態になる。
        */
        onStatusChange(target.state === 'running' ? 'ready' : 'blocked')
      },
      () => {
        onStatusChange('blocked')
      },
    )
  }, [enabled, onStatusChange])

  // cue: そのビートで一度だけ鳴る単発音
  useEffect(() => {
    if (!enabled) return
    const context = contextRef.current
    if (context === null || context.state === 'closed') return

    const specs = CUE_TONES[cue]
    if (specs.length === 0) return

    // suspended のまま予約しても、resume した時点から予約どおりに鳴る
    const cueStartAt = context.currentTime + LEAD_SEC
    const voices: Voice[] = []
    for (const spec of specs) {
      const voice = playCueTone(context, spec, cueStartAt)
      if (voice !== null) voices.push(voice)
    }

    return () => {
      for (const voice of voices) stopVoice(voice)
    }
    // beatId が一意キー。cue は複数ビートに現れる（offer=2,4 / complete=3,5）ので、
    // cue だけを見ていると 3→5 で鳴らず、再レンダーだけで鳴る事故も起きる
  }, [enabled, cue, beatId])

  // bed: 継続音。**beatId に依存させない**（road が続くビート間で鳴り直さない）
  useEffect(() => {
    if (!enabled) return
    const context = contextRef.current
    if (context === null || context.state === 'closed') return

    const spec = BEDS[bed]
    if (spec === null) return

    const startAt = context.currentTime + LEAD_SEC
    const voices: Voice[] = []
    for (const voiceSpec of spec.voices) {
      const voice = startBedVoice(context, voiceSpec, spec, startAt)
      if (voice !== null) voices.push(voice)
    }

    return () => {
      for (const voice of voices) stopVoice(voice)
    }
  }, [enabled, bed])

  // アンマウント時に必ず解放する（リスナ・ノードの積み増しを防ぐ）
  useEffect(() => {
    return () => {
      const context = contextRef.current
      contextRef.current = null
      if (context !== null && context.state !== 'closed') {
        void context.close()
      }
    }
  }, [])

  return null
}
