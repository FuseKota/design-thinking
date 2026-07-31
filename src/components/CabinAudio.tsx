/**
 * 音。**Web Audio API の合成音だけで鳴らす**（OscillatorNode + GainNode）。
 * 音源ファイルは使わない（外部取得ゼロ・404 リスクゼロ・著作権記録が不要）。
 *
 * **鳴るのは cue（節目で一度だけ鳴る単発音）だけ。継続音は持たない。**
 * BGM 的に鳴り続ける音は発表者の声と重なるうえ、走行中の車内で常時鳴る音は
 * それ自体が運転者への刺激になる。工事渋滞のうるささは TripHeader の
 * 「渋滞・工事」表示と CabinVisual の止まった車窓で見せる。
 *
 * 重要な前提: 字幕は CabinScene が描画するので、**このコンポーネントが完全に無音でも
 * デモは成立する**。したがって「音が鳴らないこと」で例外を投げたり画面を落としたりしない。
 * Web Audio の呼び出しはすべて silently() で包み、失敗はその声を諦めるだけに留める。
 *
 * 自動再生ポリシーにより、ユーザー操作前の AudioContext は suspended で始まる。
 * 発表者パネルの「音を有効化」ボタン（= `enabled` が true になる）で resume する。
 *
 * 構造:
 * - cue は `beatId` をキーにした effect で鳴らす。`cue` だけをキーにすると、
 *   同じ cue が続くビート間で鳴らず、再レンダーだけで鳴る事故も起きる。
 * - 生成した声は effect のクリーンアップで必ず停止・切断する。React が
 *   「次の実行前に必ずクリーンアップ」を保証するので、ビートを何度往復しても
 *   ノードは積み増さない（発表中にだんだん重くなる事故を構造で防ぐ）。
 * - dev の StrictMode は effect を2回走らせるが、1回目は 2回目の直前に
 *   クリーンアップされる（音量 0 のまま停止する）ので二重発音にならない。
 *
 * 音作りの方針（demo-requirements「音の設計」より）:
 * **完了音を派手にしない。** ここは運転中の車内で、音は運転者にも届く。
 * 賑やかな達成音は注意を奪い、通知音・警告音と紛れる。
 * done は小さく低く1つだけ。
 * **怒りのビート2には cue を置かない**（煽らないための無音）。
 */

import { useEffect, useRef } from 'react'
import type {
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

/** 停止・切断の対象。これを取りこぼすとノードが積み増す */
interface Voice {
  readonly osc: OscillatorNode
  readonly gain: GainNode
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

/**
 * cue = そのビートで一度だけ鳴る単発音。
 * sine 中心・ゆるい立ち上がりで、通知音や警告音に似ないようにする。
 * **ここは走行中の車内**なので、運転者の注意を引きすぎる音を置かない。
 */
const CUE_TONES: Readonly<Record<AudioCue, readonly ToneSpec[]>> = {
  // ビート1・2。**怒りの場面に音を足さない**
  none: [],
  // 受付。短い1音だけ。上行させると催促に聞こえる
  listen: [
    {
      type: 'sine',
      hz: 493.88,
      delay: 0,
      attack: 0.04,
      hold: 0.06,
      release: 0.3,
      peak: 0.04,
    },
  ],
  /*
    仕分け（ビート4・見せ場の音）。
    **同じ高さから始まった2声が、上と下に分かれていく。**
    画面で10件が2列に割れるのと同じことを、音でもう一度やる。
    上下対称にしてあるので「昇格／降格」ではなく「振り分け」に聞こえる。
  */
  sort: [
    {
      type: 'sine',
      hz: 523.25,
      glideToHz: 659.25,
      delay: 0,
      attack: 0.06,
      hold: 0.12,
      release: 0.5,
      peak: 0.042,
    },
    {
      type: 'sine',
      hz: 523.25,
      glideToHz: 392,
      delay: 0,
      attack: 0.06,
      hold: 0.12,
      release: 0.5,
      peak: 0.038,
    },
  ],
  // 経路更新。柔らかい2音の上行で「見通しが開けた」を出す
  reroute: [
    {
      type: 'sine',
      hz: 440,
      delay: 0,
      attack: 0.05,
      hold: 0.07,
      release: 0.32,
      peak: 0.04,
    },
    {
      type: 'sine',
      hz: 587.33,
      delay: 0.2,
      attack: 0.06,
      hold: 0.08,
      release: 0.5,
      peak: 0.036,
    },
  ],
  // 完了。**小さく低く1つだけ。** 音を足してファンファーレにしないこと
  done: [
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
  // 到着。下行2音。2音目を長く残して着地させる
  arrive: [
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
}

/**
 * osc → gain → destination をつないだ声を作る。まだ start しない。
 * `gain.value = 0` で作るのが要点。既定の 1 のままだと、まだエンベロープが
 * 始まっていない声を停止したときに全音量のブツッという音が出る（StrictMode の1回目がこれに当たる）。
 */
function createVoice(context: AudioContext, type: OscillatorType): Voice | null {
  try {
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = type
    gain.gain.value = 0

    osc.connect(gain)
    gain.connect(context.destination)

    const voice: Voice = { osc, gain }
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
  const voice = createVoice(context, spec.type)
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
  const { cue } = audio
  const contextRef = useRef<AudioContext | null>(null)

  // 可用性の初回判定。非対応環境でも例外を投げない
  useEffect(() => {
    if (!hasAudioContext()) {
      onStatusChange('unsupported')
    }
  }, [onStatusChange])

  /*
    **このエフェクトは cue より前に置くこと。**
    React は同一コミット内の passive effect をフック宣言順に flush するため、
    ここで AudioContext を作ってから下の cue が contextRef を読む。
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
    // beatId が一意キー。cue は複数ビートに現れうる（v3 では none がビート1・2）ので、
    // cue だけを見ていると同じ cue が続くビート間で鳴らず、
    // 再レンダーだけで鳴る事故も起きる
  }, [enabled, cue, beatId])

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
