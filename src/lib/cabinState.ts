/**
 * キャビン状態モデル — 全ての型の単一の源。
 *
 * 各モダリティ（光・音・振動・車窓・タスクパネル）は CabinState を購読して表現するだけにし、
 * モダリティ同士を直接依存させない。これを守ると並列実装できる。
 *
 * 時間は進めない。ビートは「その瞬間の世界の事実」を宣言し、画面はそこから毎回導出する。
 * doable 件数はビートが持たず deriveCabinState が計算し、done は累積の明示列挙なので、
 * どのビートに直接ジャンプしても画面が一意に決まる（巻き戻しがタダで手に入る）。
 */

import { TASKS } from './tasks.ts'
import type { CabinTask, TaskId } from './tasks.ts'
import { selectDoableIds, workableMinutes } from './taskSelector.ts'

/**
 * 到着前バッファ（分）。**変更禁止**。
 * 21分にすると budget 4 < 5 でビート2が0件になり、デモが死ぬ。
 * 発表上は「自動運転の運転交代要求に備える余裕」として説明する。
 */
export const ARRIVAL_BUFFER_MIN = 20

/**
 * 同時に見せる上限。done + doable の「スレート」に掛ける。**変更禁止**。
 * doable のみに掛けるとビート4で3件提示され、ビート6の預かりが9件になって仕様が壊れる。
 */
export const MAX_CONCURRENT_TASKS = 3

/**
 * 明滅の最短周期。**仕様の下限（1400ms = 0.71Hz）と一致させてある。**
 *
 * 光感受性発作の閾値は 3Hz（333ms）だが、それを基準にガードを置くと
 * 当日「ビート1をもっと不安にしたい」と `pulseMs` を触った瞬間に
 * 危険域の手前まで通ってしまう。仕様の下限そのものをガードにする。
 */
export const MIN_PULSE_MS = 1400

export type BeatId = 1 | 2 | 3 | 4 | 5 | 6 | 7
export type DriveMode = 'moving' | 'jam'
export type TaskStatus = 'pending' | 'doable' | 'done' | 'deferred'

export type LightMood =
  | 'restless'
  | 'settling'
  | 'warming'
  | 'warm'
  | 'recovery'

export interface LightState {
  readonly mood: LightMood
  /** 0-360 */
  readonly hue: number
  /** % */
  readonly saturation: number
  /** % */
  readonly luminance: number
  /** 明滅1周期（ms）。MIN_PULSE_MS 以上 */
  readonly pulseMs: number
  /** 0-1 */
  readonly pulseDepth: number
  /** 色に依存しない冗長表現。会場で色が飛んでも意味が通るようにする */
  readonly moodLabel: string
}

export type AudioCue = 'none' | 'offer' | 'complete' | 'defer' | 'recovery'
export type AudioBed = 'silence' | 'road' | 'jam' | 'breathe'

export interface AudioState {
  /** このビートで一度だけ鳴らす単発音 */
  readonly cue: AudioCue
  /** 継続音 */
  readonly bed: AudioBed
  /** 車の語りかけ。音をミュートしても意味が通る一次表現。空文字なら字幕非表示 */
  readonly caption: string
}

export type HapticCue = 'none' | 'tick' | 'double' | 'breathe'

/**
 * 音声出力の可用性。発表者パネルに表示し、`blocked` / `idle` のときは
 * 明示操作で `AudioContext.resume()` させる。
 * **音が鳴らなくてもデモは成立する**（字幕が一次表現）。
 */
export type AudioStatus = 'idle' | 'ready' | 'blocked' | 'unsupported'

/** 車窓の見え方。**CabinVisual はこれだけを読む**（照明ムードを参照しない） */
export interface WindowState {
  /** 0 = 停止（渋滞） … 1 = 通常走行 */
  readonly flowSpeed: number
  /**
   * 流れる線の周期（ms）。
   *
   * 回復モードでは遅くする。クライマックスで車窓を止めるのは
   * 「世界は動き出すが、彼女は休んでいる」に反するので止めないが、
   * 通常速度のままだと呼吸する光（10000ms）に対して速すぎ、
   * 静けさを見せる画面で最も目立つ動きが車窓になってしまう。
   */
  readonly streakPeriodMs: number
}

/** 車窓の通常の流れ周期（ms） */
export const STREAK_PERIOD_MS = 2600

/** 回復モードの流れ周期（ms）。光の呼吸に対して主役を譲る */
export const STREAK_PERIOD_RECOVERY_MS = 6000

/**
 * ビート = その瞬間の世界の事実の宣言。
 * doable 件数は持たない（導出する）。done は差分ではなく累積の明示列挙。
 */
export interface Beat {
  readonly id: BeatId
  readonly title: string
  readonly remainingMinutes: number
  readonly driveMode: DriveMode
  /** false = ビート1（車はまだ介入していない） */
  readonly carOffers: boolean
  /** 累積・明示列挙。差分にしない */
  readonly doneTaskIds: readonly TaskId[]
  /** true = 未完了の残りを車が預かる */
  readonly deferRest: boolean
  /** true = クライマックス。☑ も含めてリストが完全に消える */
  readonly clearList: boolean
  readonly cabinTempC: number
  readonly light: LightState
  readonly audio: AudioState
  readonly haptics: HapticCue
}

/** 画面が購読する唯一の真実 */
export interface CabinState {
  readonly beatId: BeatId
  readonly beatTitle: string
  readonly remainingMinutes: number
  readonly workableMinutes: number
  readonly driveMode: DriveMode
  readonly cabinTempC: number
  readonly light: LightState
  readonly audio: AudioState
  readonly haptics: HapticCue
  readonly windows: WindowState
  readonly taskStatuses: Readonly<Record<TaskId, TaskStatus>>
  readonly doableIds: readonly TaskId[]
  readonly doneIds: readonly TaskId[]
  readonly deferredIds: readonly TaskId[]
  /** false = クライマックス（ビート7）。パネルが空になる */
  readonly listVisible: boolean
  readonly recoveryMode: boolean
}

/** ビートから画面の状態を導出する。副作用なし・時間に依存しない純関数 */
export function deriveCabinState(
  beat: Beat,
  tasks: readonly CabinTask[] = TASKS,
): CabinState {
  const doneIds = beat.doneTaskIds

  const doableIds = beat.carOffers
    ? selectDoableIds(tasks, {
        remainingMinutes: beat.remainingMinutes,
        bufferMinutes: ARRIVAL_BUFFER_MIN,
        maxConcurrent: MAX_CONCURRENT_TASKS,
        // 上限は done + doable のスレート合計に掛かる
        surfacedCount: doneIds.length,
        excludeIds: doneIds,
      })
    : []

  const doneSet = new Set<TaskId>(doneIds)
  const doableSet = new Set<TaskId>(doableIds)

  // 「預かる」= 消すのではなく移動中は見せない。到着後に1件ずつ返す
  const deferredIds = beat.deferRest
    ? tasks
        .filter((t) => !doneSet.has(t.id) && !doableSet.has(t.id))
        .map((t) => t.id)
    : []
  const deferredSet = new Set<TaskId>(deferredIds)

  // tasks は既定で11件すべてなので、この Record は全 TaskId を網羅する
  const taskStatuses = {} as Record<TaskId, TaskStatus>
  for (const task of tasks) {
    let status: TaskStatus = 'pending'
    if (doneSet.has(task.id)) status = 'done'
    else if (doableSet.has(task.id)) status = 'doable'
    else if (deferredSet.has(task.id)) status = 'deferred'
    taskStatuses[task.id] = status
  }

  return {
    beatId: beat.id,
    beatTitle: beat.title,
    remainingMinutes: beat.remainingMinutes,
    workableMinutes: workableMinutes(beat.remainingMinutes, ARRIVAL_BUFFER_MIN),
    driveMode: beat.driveMode,
    cabinTempC: beat.cabinTempC,
    light: beat.light,
    audio: beat.audio,
    haptics: beat.haptics,
    windows: {
      flowSpeed: beat.driveMode === 'jam' ? 0 : 1,
      streakPeriodMs:
        beat.light.mood === 'recovery'
          ? STREAK_PERIOD_RECOVERY_MS
          : STREAK_PERIOD_MS,
    },
    taskStatuses,
    doableIds,
    doneIds,
    deferredIds,
    listVisible: !beat.clearList,
    recoveryMode: beat.light.mood === 'recovery',
  }
}
