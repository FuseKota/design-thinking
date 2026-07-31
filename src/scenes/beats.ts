/**
 * 寸劇の7ビート（起承転結）。発表者がキーボードで1つずつ送る（Wizard of Oz 方式）。
 * **タイマーは一切使わない。**
 *
 * 出典: docs/design/demo-requirements.md「シーン進行（7ビート・起承転結）」
 *
 * 各ビートは「その瞬間の世界の事実」だけを宣言する。
 * 「いま人がやる」件数は持たない（deriveCabinState が計算する）。
 * 完了は差分ではなく累積の明示列挙なので、どのビートに直接ジャンプしても
 * 画面が一意に決まり、巻き戻しても壊れない。
 *
 * ## 数値の骨格
 *
 * 到着まで: 25 → 32 → 32 → 32 → 18 → 10 → 0
 * 約束まで: 30 → 28 → 27 → 26 → 22 → 15 → 5
 * 余裕    : +5 → -4 → -5 → -6 → +4 → +5 → +5
 *
 * **ビート2で余裕が負に落ちる（遅刻確定）ことが焦りと怒りの根拠**であり、
 * **ビート5で正に戻すのは仕分けではなくルート再計算（t02）**である。
 * AI の仕事が「誰がやるかを決めること」と「どう回るかを提案すること」の
 * 2種類あることが、別々のビートで見えるようにしてある。
 */

import { deriveCabinState } from '../lib/cabinState.ts'
import { MIN_PULSE_MS } from '../lib/cabinState.ts'
import type { Beat } from '../lib/cabinState.ts'
import { BRANCH_PROGRESS } from '../lib/route.ts'

/** AI が担当する6件。ビート6で全部終わる */
const AI_TASK_IDS = ['t01', 't02', 't03', 't04', 't05', 't06'] as const

/**
 * 鈴木（助手席）がビート5までに終える短い2件（電話・チャット）。
 * **運転者の佐藤には1件も割り当てていない。** 人の仕事4件はすべて鈴木のもの。
 */
const AOI_EARLY_TASK_IDS = ['t08', 't10'] as const

/**
 * ビート7までに鈴木が終える3件。
 * t07（提案資料の最終チェック）は AI が資料を作り終えたビート6で「いま」に立ち、
 * ビート7で完了する。**残るのは t09（商談での価格判断）だけ**で、それが結末になる。
 */
const AOI_DONE_TASK_IDS = ['t07', 't08', 't10'] as const

export const BEATS: readonly Beat[] = [
  {
    id: 1,
    title: { ja: '渋滞にはまる', en: 'Stuck in the jam' },
    remainingMinutes: 25,
    promiseMinutes: 30,
    driveMode: 'jam',
    // 手動運転。7ビートすべてで false
    driverHandsFree: false,
    // AI はまだ仕分けていない。10件すべてが「誰がやるか決まっていない」
    sorted: false,
    aiDoneTaskIds: [],
    humanDoneTaskIds: [],
    arrived: false,
    cabinTempC: 24.0,
    light: {
      mood: 'restless',
      hue: 232,
      saturation: 58,
      luminance: 34,
      pulseMs: 1600,
      pulseDepth: 0.32,
      moodLabel: { ja: '落ち着かない', en: 'Unsettled' },
    },
    audio: { cue: 'none', caption: { ja: '', en: '' }, speaker: 'none' },
    haptics: 'none',
    // 起点でルートを見せる。「この道を行く・この先が工事」を先に置かないと、
    // ビート5で道が引き直されても何が変わったのか分からない
    route: { visible: true, activeRoute: 'original', progress: 0.1 },
  },
  {
    id: 2,
    // 到着予測が 25 → 32分に悪化し、約束に間に合わなくなる（余裕 -4分）
    title: { ja: '遅刻が確定する', en: 'Now certainly late' },
    remainingMinutes: 32,
    promiseMinutes: 28,
    driveMode: 'jam',
    driverHandsFree: false,
    sorted: false,
    aiDoneTaskIds: [],
    humanDoneTaskIds: [],
    arrived: false,
    cabinTempC: 24.5,
    light: {
      // 怒りのピーク。**赤にしない**（車内の赤は警告色で、実車の警報表示と紛れる）。
      // 色相は寒色のまま、彩度を上げ・明度を下げ・明滅を最速にして張りつめを作る。
      // 7ビート中ここだけ pulseMs が前ビートより短い（1600 → 1400）。意図的な逆行で、
      // 感情が「上がってから下がる」曲線をこの1点だけで作っている。
      mood: 'tense',
      hue: 236,
      saturation: 68,
      luminance: 29,
      pulseMs: 1400,
      pulseDepth: 0.4,
      moodLabel: { ja: '張りつめている', en: 'Tense' },
    },
    // 怒りのビートに音を足さない。煽らないための無音
    audio: {
      cue: 'none',
      caption: {
        ja: 'ちゃんと道調べてこいよ!!',
        en: 'You should have checked the route!!',
      },
      speaker: 'takeru',
    },
    // 振動も足さない
    haptics: 'none',
    // ここから仕分けまでは引っ込める。主役は怒り・依頼・仕分けであって地図ではない。
    // 車は分岐点の手前で止まったまま（まだ迂回路に入れる位置にいる）
    route: { visible: false, activeRoute: 'original', progress: 0.13 },
  },
  {
    id: 3,
    // 運転者ではなく助手席が音声で頼む。**運転者に操作させない**
    title: { ja: '助手席から音声で頼む', en: 'The passenger asks out loud' },
    remainingMinutes: 32,
    promiseMinutes: 27,
    driveMode: 'jam',
    driverHandsFree: false,
    sorted: false,
    aiDoneTaskIds: [],
    humanDoneTaskIds: [],
    arrived: false,
    cabinTempC: 24.5,
    light: {
      mood: 'listening',
      hue: 220,
      saturation: 54,
      luminance: 38,
      pulseMs: 2200,
      pulseDepth: 0.26,
      moodLabel: { ja: 'AI が聞いている', en: 'The AI is listening' },
    },
    audio: {
      cue: 'listen',
      caption: {
        ja: '今できること、仕分けて。',
        en: 'Sort out what we can do right now.',
      },
      speaker: 'aoi',
    },
    haptics: 'none',
    route: { visible: false, activeRoute: 'original', progress: 0.13 },
  },
  {
    id: 4,
    // 見せ場。10件が2列に割れる
    title: { ja: 'AI が仕分ける', en: 'The AI sorts the work' },
    remainingMinutes: 32,
    promiseMinutes: 26,
    driveMode: 'jam',
    driverHandsFree: false,
    sorted: true,
    aiDoneTaskIds: [],
    humanDoneTaskIds: [],
    arrived: false,
    cabinTempC: 24.0,
    light: {
      mood: 'sorted',
      hue: 200,
      saturation: 46,
      luminance: 44,
      pulseMs: 3000,
      pulseDepth: 0.2,
      moodLabel: { ja: '仕分けができた', en: 'Sorted out' },
    },
    audio: {
      cue: 'sort',
      // テーマの言い切り。「全部やっておきました」にしない。
      // 内訳は画面の3状態（AI / いま / 到着後）と一致させる
      caption: {
        ja: '10件のうち6件は私がやります。3件は鈴木さん、1件は到着してからです。',
        en: "I'll take 6 of the 10. Three are for Suzuki, and one waits until we arrive.",
      },
      speaker: 'ai',
    },
    // 画面を見ていない運転者に、仕分いたことを触覚で伝える
    haptics: 'tick',
    // ★見せ場のビート。**地図は出さない**（10件が2列に割れるところに視線を集める）
    route: { visible: false, activeRoute: 'original', progress: 0.13 },
  },
  {
    id: 5,
    // 遅刻を解くのは仕分けではなくルート再計算（t02）
    title: { ja: '迂回路・AI が片付ける', en: 'Detour, and the AI clears work' },
    remainingMinutes: 18,
    promiseMinutes: 22,
    driveMode: 'moving',
    driverHandsFree: false,
    sorted: true,
    // 短いものから4件。t01（資料25分）と t05（経費8分）はまだ処理中
    aiDoneTaskIds: ['t02', 't03', 't04', 't06'],
    // 鈴木は走り出すまでに電話と進捗共有を終えている
    humanDoneTaskIds: [...AOI_EARLY_TASK_IDS],
    arrived: false,
    cabinTempC: 23.5,
    light: {
      mood: 'progressing',
      hue: 176,
      saturation: 44,
      luminance: 48,
      pulseMs: 3800,
      pulseDepth: 0.16,
      moodLabel: { ja: '進んでいる', en: 'Moving forward' },
    },
    audio: {
      cue: 'reroute',
      caption: {
        ja: '迂回路が空いています。到着予定を18分に更新しました。',
        en: 'The detour is clear. Arrival updated to 18 minutes.',
      },
      speaker: 'ai',
    },
    haptics: 'none',
    /*
      ★ここがルート図の存在理由。**ポップアップが出直し、迂回路が引かれる。**
      分岐点の手前で止まっていた車が、工事を回り込む位置まで進む。
      到着 32 → 18分という数字と、同じことを絵でもう一度言っている。
    */
    route: { visible: true, activeRoute: 'detour', progress: 0.42 },
  },
  {
    id: 6,
    title: { ja: '人の仕事が片付く', en: 'The human work lands' },
    remainingMinutes: 10,
    promiseMinutes: 15,
    driveMode: 'moving',
    driverHandsFree: false,
    sorted: true,
    aiDoneTaskIds: [...AI_TASK_IDS],
    // 最終チェック（t07）はここで「いま」に立つ。資料が完成した直後だから成立する
    humanDoneTaskIds: [...AOI_EARLY_TASK_IDS],
    arrived: false,
    cabinTempC: 23.0,
    light: {
      mood: 'easing',
      hue: 140,
      saturation: 42,
      luminance: 52,
      pulseMs: 4800,
      pulseDepth: 0.13,
      moodLabel: { ja: '片づいてきた', en: 'Clearing up' },
    },
    audio: {
      cue: 'done',
      // 「終わらせました」ではなく「お願いします」。AI は仕分け役であって代行者ではない
      caption: {
        ja: '資料ができました。最終チェックだけお願いします。',
        en: 'The deck is ready. Please just do the final review.',
      },
      speaker: 'ai',
    },
    haptics: 'tick',
    // 迂回路を抜けて合流済み。目的地が近づいている
    route: { visible: true, activeRoute: 'detour', progress: 0.86 },
  },
  {
    id: 7,
    // 結。**リストは消さない。** 車内で終わらなかった1件が浮かび上がることが結論
    title: { ja: '到着', en: 'Arrival' },
    remainingMinutes: 0,
    promiseMinutes: 5,
    driveMode: 'moving',
    driverHandsFree: false,
    sorted: true,
    aiDoneTaskIds: [...AI_TASK_IDS],
    humanDoneTaskIds: [...AOI_DONE_TASK_IDS],
    arrived: true,
    cabinTempC: 22.5,
    light: {
      // 7ビート中ここだけ暖色。到着＝場面の切り替わりなので色相の跳躍を許す。
      // 他のビートで暖色を使わないから、ここが効く。
      mood: 'arrived',
      hue: 40,
      saturation: 54,
      luminance: 57,
      pulseMs: 6400,
      pulseDepth: 0.1,
      moodLabel: { ja: '整った', en: 'Settled' },
    },
    audio: {
      cue: 'arrive',
      // **結末。** 車内で片付いたことを言い切ってから、人を商談に送り出す。
      // 「残りは1件です」で止めない。移動時間を使い切った先にあるのは本業である
      caption: {
        ja: 'まもなく到着です。車内の仕事は終わりました。あとは商談だけ——頑張ってください。',
        en: "We're almost there. The in-car work is done. All that's left is the meeting — good luck.",
      },
      speaker: 'ai',
    },
    haptics: 'double',
    // 到着。車が目的地に重なる
    route: { visible: true, activeRoute: 'detour', progress: 1 },
  },
]

/*
  DEV 限定の自己検査。**このファイルが唯一の回帰検知の対象である。**

  taskSelector.ts 側にも自己検査があるが、あちらはハードコードした入力を
  検査するだけなので、**この BEATS の数値が変わっても沈黙する。**
  たとえばビート4の remainingMinutes を 32 → 6 にすると「いま」が0件になるが、
  字幕は「4件はお願いします。」のまま舞台に出てしまう。
  リハーサル直前に最も触られるのがこのファイルなので、ここで実測値を突き合わせる。

  期待値の出典は docs/design/demo-requirements.md「シーン進行（7ビート・起承転結）」。
  仕様を変えたときは、仕様書・字幕・この配列の3つを必ず揃えること。
*/
if (import.meta.env.DEV) {
  const EXPECTED = [
    { unsorted: 10, aiQueued: 0, aiDone: 0, now: 0, humanDone: 0, later: 0, margin: 5 },
    { unsorted: 10, aiQueued: 0, aiDone: 0, now: 0, humanDone: 0, later: 0, margin: -4 },
    { unsorted: 10, aiQueued: 0, aiDone: 0, now: 0, humanDone: 0, later: 0, margin: -5 },
    { unsorted: 0, aiQueued: 6, aiDone: 0, now: 3, humanDone: 0, later: 1, margin: -6 },
    { unsorted: 0, aiQueued: 2, aiDone: 4, now: 1, humanDone: 2, later: 1, margin: 4 },
    { unsorted: 0, aiQueued: 0, aiDone: 6, now: 1, humanDone: 2, later: 1, margin: 5 },
    { unsorted: 0, aiQueued: 0, aiDone: 6, now: 0, humanDone: 3, later: 1, margin: 5 },
  ] as const

  if (BEATS.length !== EXPECTED.length) {
    console.warn(
      `[beats] 自己検査NG: ビート数が ${String(BEATS.length)} 件（期待 ${String(EXPECTED.length)} 件）`,
    )
  }

  BEATS.forEach((beat, index) => {
    const expected = EXPECTED[index]
    if (expected === undefined) return

    const state = deriveCabinState(beat)
    const actual = {
      unsorted: state.unsortedIds.length,
      aiQueued: state.aiQueuedIds.length,
      aiDone: state.aiDoneIds.length,
      now: state.humanNowIds.length,
      humanDone: state.humanDoneIds.length,
      later: state.humanLaterIds.length,
      margin: state.marginMinutes,
    }

    for (const key of [
      'unsorted',
      'aiQueued',
      'aiDone',
      'now',
      'humanDone',
      'later',
      'margin',
    ] as const) {
      if (actual[key] !== expected[key]) {
        console.warn(
          `[beats] 自己検査NG: ビート${String(beat.id)}「${beat.title.ja}」の ${key} が ` +
            `${String(actual[key])}（期待 ${String(expected[key])}）。` +
            `字幕「${beat.audio.caption.ja}」と件数・余裕が食い違っていないか確認すること`,
        )
      }
    }
  })

  /*
    結末が壊れていないことの検査。
    **7ビートのどこでも、t09（商談での価格判断）が「いま」に入ってはいけない。**
    ここが崩れると、車内で商談の判断を済ませたことになり、
    「あとは商談だけ——頑張ってください」という結末が意味を失う。
  */
  BEATS.forEach((beat) => {
    const state = deriveCabinState(beat)
    if (beat.driverHandsFree) {
      console.warn(
        `[beats] 自己検査NG: ビート${String(beat.id)} の driverHandsFree が true です。` +
          'このデモは手動運転が前提なので、7ビートすべて false のはずです。',
      )
    }
    if (state.humanNowIds.includes('t09')) {
      console.warn(
        `[beats] 自己検査NG: ビート${String(beat.id)} で t09（商談での価格判断）が「いま」に入っています。` +
          '現地でしかできない仕事を車内で片付けたことになり、結末が壊れます。',
      )
    }
  })

  /*
    ビート7で残るのは t09 の1件だけ、という結末の検査。
    ここが2件以上になっていたら、AI の締めの台詞（車内の仕事は終わりました）と食い違う。
  */
  const finalBeat = BEATS[BEATS.length - 1]
  if (finalBeat !== undefined) {
    const finalState = deriveCabinState(finalBeat)
    const remaining = [...finalState.humanNowIds, ...finalState.humanLaterIds]
    if (remaining.length !== 1 || remaining[0] !== 't09') {
      console.warn(
        `[beats] 自己検査NG: ビート7に残るのは t09 の1件だけのはずが (${remaining.join(', ')}) です。` +
          '「車内の仕事は終わりました。あとは商談だけ」という締めの台詞と食い違っています。',
      )
    }
  }

  /*
    ルートの整合性の検査。

    1. **元ルートにいるあいだ、車が分岐点を過ぎていてはいけない。**
       過ぎていたら迂回路にはもう入れず、ビート5の「迂回路が空いています」が嘘になる。
    2. **進み具合は後戻りしない。** 発表者が progress を触ったときの逆走を検知する。
    3. **一度 detour に入ったら元ルートに戻らない。**
  */
  let prevProgress = -1
  let seenDetour = false
  BEATS.forEach((beat) => {
    const { activeRoute, progress } = beat.route

    if (activeRoute === 'original' && progress >= BRANCH_PROGRESS) {
      console.warn(
        `[beats] 自己検査NG: ビート${String(beat.id)} の車が分岐点を過ぎています ` +
          `(progress ${String(progress)} >= ${BRANCH_PROGRESS.toFixed(3)})。` +
          'この位置からは迂回路に入れないので、ビート5の経路変更が成立しません。',
      )
    }

    if (progress < prevProgress) {
      console.warn(
        `[beats] 自己検査NG: ビート${String(beat.id)} で進み具合が後戻りしています ` +
          `(${String(prevProgress)} → ${String(progress)})。`,
      )
    }
    prevProgress = progress

    if (activeRoute === 'detour') {
      seenDetour = true
    } else if (seenDetour) {
      console.warn(
        `[beats] 自己検査NG: ビート${String(beat.id)} で元ルートに戻っています。` +
          '迂回路に入ったあとは合流するまで detour のままのはずです。',
      )
    }
  })

  /*
    光の時間的な曲線の検査。
    ビート2が張りつめのピーク（最短周期）で、そこから到着まで単調に緩む。
    当日 pulseMs を触ったときに、緩みの逆行と危険域への接近を検知する。
  */
  BEATS.forEach((beat, index) => {
    if (beat.light.pulseMs < MIN_PULSE_MS) {
      console.warn(
        `[beats] 自己検査NG: ビート${String(beat.id)} の pulseMs が ${String(beat.light.pulseMs)}ms で` +
          `下限 ${String(MIN_PULSE_MS)}ms を下回っています。`,
      )
    }
    // ビート2以降は単調増加（1→2 の逆行だけが意図的）
    if (index >= 2) {
      const prev = BEATS[index - 1]
      if (prev !== undefined && beat.light.pulseMs <= prev.light.pulseMs) {
        console.warn(
          `[beats] 自己検査NG: ビート${String(beat.id)} の pulseMs が前ビートより緩んでいません ` +
            `(${String(prev.light.pulseMs)} → ${String(beat.light.pulseMs)})。` +
            'ビート2をピークに、到着まで単調に緩める設計です。',
        )
      }
    }
  })
}
