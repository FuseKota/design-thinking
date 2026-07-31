/**
 * キャビン状態モデル — 全ての型の単一の源。
 *
 * 各モダリティ（光・音・振動・車窓・タスクパネル）は CabinState を購読して表現するだけにし、
 * モダリティ同士を直接依存させない。これを守ると並列実装できる。
 *
 * 時間は進めない。ビートは「その瞬間の世界の事実」を宣言し、画面はそこから毎回導出する。
 * 「いま人がやる」件数はビートが持たず deriveCabinState が計算し、完了は累積の明示列挙なので、
 * どのビートに直接ジャンプしても画面が一意に決まる（巻き戻しがタダで手に入る）。
 */

import { TASKS } from './tasks.ts'
import type { CabinTask, TaskId } from './tasks.ts'
import { selectNowIds, workableMinutes } from './taskSelector.ts'
import type { RouteId } from './route.ts'
import type { Localized } from './i18n.ts'

/**
 * 到着前バッファ（分）。駐車・降車の準備で手が離せないぶん。
 * v2（自動運転前提）の20分は「運転交代要求に備える余裕」だったので意味が違う。
 */
export const ARRIVAL_BUFFER_MIN = 5

/**
 * 明滅の最短周期。**仕様の下限（1400ms = 0.71Hz）と一致させてある。**
 *
 * 光感受性発作の閾値は 3Hz（333ms）だが、それを基準にガードを置くと
 * 当日「ビート2をもっと張りつめさせたい」と `pulseMs` を触った瞬間に
 * 危険域の手前まで通ってしまう。仕様の下限そのものをガードにする。
 */
export const MIN_PULSE_MS = 1400

export type BeatId = 1 | 2 | 3 | 4 | 5 | 6 | 7
export type DriveMode = 'moving' | 'jam'

/**
 * タスクの状態。
 *
 * `unsorted` がビート1〜3で10件すべてに付くことが問題提起になっている。
 * 「やることが多い」のではなく、**誰がやるか決まっていないから全部が自分の重さに見える**。
 */
export type TaskStatus =
  | 'unsorted'
  | 'ai-queued'
  | 'ai-done'
  | 'human-now'
  | 'human-done'
  /** 車内では終えられないので到着後に回すもの。**時間ではなく場所が理由** */
  | 'human-later'

export type LightMood =
  | 'restless'
  | 'tense'
  | 'listening'
  | 'sorted'
  | 'progressing'
  | 'easing'
  | 'arrived'

export interface LightState {
  readonly mood: LightMood
  /** 0-360。**怒りを赤で出さない**（車内の赤は警告色で、実車の警報と紛れる） */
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
  readonly moodLabel: Localized
}

export type AudioCue = 'none' | 'listen' | 'sort' | 'reroute' | 'done' | 'arrive'

/** 台詞の話者。AI / 佐藤（運転席）/ 鈴木（助手席）。 */
export type Speaker = 'none' | 'ai' | 'takeru' | 'aoi'

/**
 * 音は cue（節目の単発音）だけで、**継続音は持たない**。
 * BGM 的に鳴り続ける音は発表者の声と重なり、走行中の車内でも常時の刺激になる。
 * 渋滞・工事のうるささは TripHeader の表示と CabinVisual の車窓が担う。
 */
export interface AudioState {
  /** このビートで一度だけ鳴らす単発音 */
  readonly cue: AudioCue
  /**
   * そのビートの台詞。**画面には出さない**（演者が寸劇で口に出す）。
   * ここに残してあるのは、beats.ts の DEV 自己検査が「台詞と件数・余裕が
   * 食い違っていないか」を突き合わせるため。台本を直したらここも直す。
   */
  readonly caption: Localized
  readonly speaker: Speaker
}

/**
 * 触覚。**運転者への通知手段**として位置づける（画面を見せない代わり）。
 * 使うのは仕分け完了・AI 完了・到着の3回だけ。怒りのビートには足さない（煽らない）。
 */
export type HapticCue = 'none' | 'tick' | 'double'

/**
 * 音声出力の可用性。発表者パネルに表示し、`blocked` / `idle` のときは
 * 明示操作で `AudioContext.resume()` させる。
 * **音が鳴らなくてもデモは成立する**（字幕が一次表現）。
 */
export type AudioStatus = 'idle' | 'ready' | 'blocked' | 'unsupported'

/**
 * 走行ルート。**RouteMap はこれだけを読む**（到着予測や照明を参照しない）。
 *
 * ビート5で `activeRoute` が `original` → `detour` に変わることが、
 * 「AI の2つ目の仕事＝経路の再計算」の視覚表現になる。
 * 到着予測 32 → 18分という数字だけでは、経路が変わったことが伝わらない。
 */
export interface RouteState {
  /**
   * ルート図のポップアップを出すか。**ビートが宣言する（タイマーで消さない）。**
   * 出しっぱなしにしない理由は、ビート2〜4 の主役が怒り・依頼・仕分けだからで、
   * **ビート5で再びポップアップすること自体が「経路が変わった」の合図**になる。
   */
  readonly visible: boolean
  readonly activeRoute: RouteId
  /** 出発地から目的地までの進み具合（0–1）。時間ではなくビートが宣言する */
  readonly progress: number
}

/** 車窓の見え方。**CabinVisual はこれだけを読む**（照明ムードを参照しない） */
export interface WindowState {
  /** 0 = 停止（渋滞） … 1 = 通常走行 */
  readonly flowSpeed: number
  /** 流れる線の周期（ms）。到着時は減速する */
  readonly streakPeriodMs: number
}

/** 車窓の通常の流れ周期（ms） */
export const STREAK_PERIOD_MS = 2600

/** 到着時の流れ周期（ms）。速度を落として停まりに向かう */
export const STREAK_PERIOD_ARRIVAL_MS = 4200

/**
 * ビート = その瞬間の世界の事実の宣言。
 * 「いま人がやる」件数は持たない（導出する）。完了は差分ではなく累積の明示列挙。
 */
export interface Beat {
  readonly id: BeatId
  readonly title: Localized
  /** 到着までの予測（分） */
  readonly remainingMinutes: number
  /** 顧客との約束まで（分）。**焦りの源はこちら** */
  readonly promiseMinutes: number
  readonly driveMode: DriveMode
  /**
   * 運転者の手が空いているか。**7ビートすべて false**（手動運転）。
   * 質疑「自動運転ならどうなる？」への答えがこのフラグ。
   */
  readonly driverHandsFree: boolean
  /** false = ビート1〜3（AI はまだ仕分けていない） */
  readonly sorted: boolean
  /** 累積・明示列挙。差分にしない */
  readonly aiDoneTaskIds: readonly TaskId[]
  /** 累積・明示列挙。差分にしない */
  readonly humanDoneTaskIds: readonly TaskId[]
  /** true = 到着。人に残った仕事だけを浮かび上がらせる */
  readonly arrived: boolean
  readonly cabinTempC: number
  readonly light: LightState
  readonly audio: AudioState
  readonly haptics: HapticCue
  readonly route: RouteState
}

/** 画面が購読する唯一の真実 */
export interface CabinState {
  readonly beatId: BeatId
  readonly beatTitle: Localized
  readonly remainingMinutes: number
  readonly promiseMinutes: number
  /** 約束まで − 到着まで。**負なら遅刻確定** */
  readonly marginMinutes: number
  readonly workableMinutes: number
  readonly driveMode: DriveMode
  readonly driverHandsFree: boolean
  readonly cabinTempC: number
  readonly light: LightState
  readonly audio: AudioState
  readonly haptics: HapticCue
  readonly route: RouteState
  readonly windows: WindowState
  readonly taskStatuses: Readonly<Record<TaskId, TaskStatus>>
  readonly unsortedIds: readonly TaskId[]
  readonly aiQueuedIds: readonly TaskId[]
  readonly aiDoneIds: readonly TaskId[]
  readonly humanNowIds: readonly TaskId[]
  readonly humanDoneIds: readonly TaskId[]
  readonly humanLaterIds: readonly TaskId[]
  /** false = ビート1〜3。パネルは1列のまま */
  readonly sorted: boolean
  readonly arrived: boolean
}

/** ビートから画面の状態を導出する。副作用なし・時間に依存しない純関数 */
export function deriveCabinState(
  beat: Beat,
  tasks: readonly CabinTask[] = TASKS,
): CabinState {
  const aiDoneSet = new Set<TaskId>(beat.aiDoneTaskIds)
  const humanDoneSet = new Set<TaskId>(beat.humanDoneTaskIds)

  // 仕分け前は誰の仕事にもなっていない = 全部が本人の重さとして乗っている
  const nowIds = beat.sorted
    ? selectNowIds(tasks, {
        remainingMinutes: beat.remainingMinutes,
        bufferMinutes: ARRIVAL_BUFFER_MIN,
        driverHandsFree: beat.driverHandsFree,
        excludeIds: beat.humanDoneTaskIds,
      })
    : []
  const nowSet = new Set<TaskId>(nowIds)

  // tasks は既定で10件すべてなので、この Record は全 TaskId を網羅する
  const taskStatuses = {} as Record<TaskId, TaskStatus>
  const unsortedIds: TaskId[] = []
  const aiQueuedIds: TaskId[] = []
  const aiDoneIds: TaskId[] = []
  const humanNowIds: TaskId[] = []
  const humanDoneIds: TaskId[] = []
  const humanLaterIds: TaskId[] = []

  for (const task of tasks) {
    let status: TaskStatus

    if (!beat.sorted) {
      status = 'unsorted'
      unsortedIds.push(task.id)
    } else if (task.owner === 'ai') {
      if (aiDoneSet.has(task.id)) {
        status = 'ai-done'
        aiDoneIds.push(task.id)
      } else {
        status = 'ai-queued'
        aiQueuedIds.push(task.id)
      }
    } else if (humanDoneSet.has(task.id)) {
      status = 'human-done'
      humanDoneIds.push(task.id)
    } else if (nowSet.has(task.id)) {
      status = 'human-now'
      humanNowIds.push(task.id)
    } else {
      // 運転中は佐藤の仕事がここに落ちる。時間ではなく担当が理由
      status = 'human-later'
      humanLaterIds.push(task.id)
    }

    taskStatuses[task.id] = status
  }

  return {
    beatId: beat.id,
    beatTitle: beat.title,
    remainingMinutes: beat.remainingMinutes,
    promiseMinutes: beat.promiseMinutes,
    marginMinutes: beat.promiseMinutes - beat.remainingMinutes,
    workableMinutes: workableMinutes(beat.remainingMinutes, ARRIVAL_BUFFER_MIN),
    driveMode: beat.driveMode,
    driverHandsFree: beat.driverHandsFree,
    cabinTempC: beat.cabinTempC,
    light: beat.light,
    audio: beat.audio,
    haptics: beat.haptics,
    route: beat.route,
    windows: {
      flowSpeed: beat.driveMode === 'jam' ? 0 : 1,
      streakPeriodMs: beat.arrived
        ? STREAK_PERIOD_ARRIVAL_MS
        : STREAK_PERIOD_MS,
    },
    taskStatuses,
    unsortedIds,
    aiQueuedIds,
    aiDoneIds,
    humanNowIds,
    humanDoneIds,
    humanLaterIds,
    sorted: beat.sorted,
    arrived: beat.arrived,
  }
}
