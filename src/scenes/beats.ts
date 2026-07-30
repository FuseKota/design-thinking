/**
 * 寸劇の7ビート。発表者がキーボードで1つずつ送る（Wizard of Oz 方式）。
 * **タイマーは一切使わない。**
 *
 * 出典: docs/design/demo-requirements.md「シーン進行（7ビート）」
 *
 * 各ビートは「その瞬間の世界の事実」だけを宣言する。
 * doable が何件かは持たない（deriveCabinState が計算する）。
 * doneTaskIds は差分ではなく累積の明示列挙なので、どのビートに直接ジャンプしても
 * 画面が一意に決まり、巻き戻しても壊れない。
 */

import { deriveCabinState } from '../lib/cabinState.ts'
import type { Beat } from '../lib/cabinState.ts'

export const BEATS: readonly Beat[] = [
  {
    id: 1,
    title: '乗車・出発',
    remainingMinutes: 25,
    driveMode: 'moving',
    // 車はまだ介入しない。11件すべて未チェックのまま見せる
    carOffers: false,
    doneTaskIds: [],
    deferRest: false,
    clearList: false,
    cabinTempC: 22.0,
    light: {
      mood: 'restless',
      hue: 212,
      saturation: 58,
      luminance: 36,
      pulseMs: 1400,
      pulseDepth: 0.35,
      moodLabel: '落ち着かない',
    },
    audio: { cue: 'none', bed: 'road', caption: '' },
    haptics: 'none',
  },
  {
    id: 2,
    title: '車が絞る',
    remainingMinutes: 25,
    driveMode: 'moving',
    carOffers: true,
    doneTaskIds: [],
    deferRest: false,
    clearList: false,
    cabinTempC: 22.0,
    light: {
      mood: 'settling',
      hue: 205,
      saturation: 44,
      luminance: 41,
      pulseMs: 2400,
      pulseDepth: 0.22,
      moodLabel: '落ち着きはじめる',
    },
    audio: {
      cue: 'offer',
      bed: 'road',
      caption: '今なら、1つだけ手放せます。',
    },
    haptics: 'tick',
  },
  {
    id: 3,
    title: '1件完了',
    remainingMinutes: 20,
    driveMode: 'moving',
    carOffers: true,
    doneTaskIds: ['t01'],
    deferRest: false,
    clearList: false,
    cabinTempC: 22.5,
    light: {
      mood: 'warming',
      // hue 60 は R=G のオリーブ（黄緑）で、車載照明では警告・異常系の連想を持つ。
      // 212 → 205 → 46 → 40 → 32 → 28 → 26 の単調な暖色化に乗せる
      hue: 46,
      saturation: 38,
      luminance: 46,
      pulseMs: 3200,
      pulseDepth: 0.16,
      moodLabel: '暖かくなる',
    },
    // 数を数えない。1つ→2つ→3つ と読み上げるとスコアボードになり効率化に読まれる
    audio: { cue: 'complete', bed: 'road', caption: '手放せました。' },
    haptics: 'tick',
  },
  {
    id: 4,
    // 渋滞は損失ではなく、増えた時間である
    title: '渋滞に入る',
    remainingMinutes: 40,
    driveMode: 'jam',
    carOffers: true,
    doneTaskIds: ['t01'],
    deferRest: false,
    clearList: false,
    cabinTempC: 22.5,
    light: {
      mood: 'warming',
      hue: 40,
      saturation: 46,
      // 明滅を速めない・振幅を増やさない。
      // ここで pulseMs を短くすると、ビート1の restless（1400ms / 0.35）に
      // 最も近い時間的語彙になり、しかもタスクを2件差し出す瞬間なので
      // 「時間が増えた」ではなく「さあ働け」と読まれる。
      // 光は回復の指標であって作業量の指標ではないので、単調に緩め続ける。
      // 「20分増えた」の驚きは TripHeader の一度きりの演出と字幕で表現する。
      luminance: 48,
      pulseMs: 3600,
      pulseDepth: 0.15,
      moodLabel: '時間が増えた',
    },
    audio: {
      cue: 'offer',
      bed: 'jam',
      caption:
        '渋滞です。到着まで40分。20分増えました。この2つなら、着く前に手放せます。',
    },
    haptics: 'double',
  },
  {
    id: 5,
    // 渋滞を抜けて到着予測が縮む。渋滞のまま28分減るのは物理的に不自然なので moving に戻す
    title: '渋滞を抜ける・2件完了',
    remainingMinutes: 12,
    driveMode: 'moving',
    carOffers: true,
    doneTaskIds: ['t01', 't02', 't03'],
    deferRest: false,
    clearList: false,
    cabinTempC: 23.0,
    light: {
      mood: 'warm',
      hue: 32,
      saturation: 52,
      luminance: 50,
      pulseMs: 4200,
      pulseDepth: 0.14,
      moodLabel: 'さらに暖かい',
    },
    audio: { cue: 'complete', bed: 'road', caption: 'もう2つ、手放せました。' },
    haptics: 'double',
  },
  {
    id: 6,
    title: '残りを預かる',
    remainingMinutes: 8,
    driveMode: 'moving',
    carOffers: true,
    doneTaskIds: ['t01', 't02', 't03'],
    // 未完了8件を車が預かる。消すのではなく「移動中は見せない」
    deferRest: true,
    clearList: false,
    cabinTempC: 23.0,
    light: {
      mood: 'warm',
      hue: 28,
      saturation: 54,
      luminance: 52,
      pulseMs: 5600,
      pulseDepth: 0.12,
      moodLabel: 'ゆるむ',
    },
    audio: {
      cue: 'defer',
      bed: 'road',
      // 「3つ」の累計を出さない。ビート6は done 3件が最も目立つコマなので、
      // 字幕でも数えると絵と言葉の両方が達成の誇示になる
      caption: 'あとはお預かりします。到着後、1つずつお返しします。',
    },
    haptics: 'none',
  },
  {
    id: 7,
    // クライマックス。☑3件も消えてパネルが完全に空になる。
    // 件数・達成数・次の提案は一切出さない（効率化デモに寄るため明示的に禁止）
    title: '画面が空になる',
    remainingMinutes: 8,
    driveMode: 'moving',
    carOffers: true,
    doneTaskIds: ['t01', 't02', 't03'],
    deferRest: true,
    clearList: true,
    cabinTempC: 23.5,
    light: {
      mood: 'recovery',
      hue: 26,
      saturation: 58,
      luminance: 56,
      // 吸4秒・吐6秒＝10秒周期。CabinLighting.css の @keyframes は 40% でピークを
      // 打つ非対称形にしてあり、この値と合わせて初めて 4秒上昇・6秒下降になる。
      // 8000ms（対称キーフレーム）だと 4秒吸って4秒吐く動きになり、
      // 「なぜ4秒と6秒なのか」に画面が答えられない
      pulseMs: 10000,
      pulseDepth: 0.1,
      moodLabel: '呼吸している',
    },
    audio: {
      cue: 'recovery',
      bed: 'breathe',
      caption: '到着まであと8分。ゆっくりしてください。',
    },
    haptics: 'breathe',
  },
]

/*
  DEV 限定の自己検査。**このファイルが唯一の回帰検知の対象である。**

  taskSelector.ts 側にも自己検査があるが、あちらはハードコードした入力
  （25分/40分）を検査するだけなので、**この BEATS の数値が変わっても沈黙する。**
  たとえばビート4の remainingMinutes を 40 → 30 にすると doable は 1件になるが、
  字幕は「この2つなら、着く前に手放せます。」のまま舞台に出てしまう。
  リハーサル直前に最も触られるのがこのファイルなので、ここで実測値を突き合わせる。

  期待値の出典は docs/design/demo-requirements.md「シーン進行（7ビート）」。
  仕様を変えたときは、仕様書・字幕・この配列の3つを必ず揃えること。
*/
if (import.meta.env.DEV) {
  const EXPECTED = [
    { doable: 0, done: 0, deferred: 0, listVisible: true },
    { doable: 1, done: 0, deferred: 0, listVisible: true },
    { doable: 0, done: 1, deferred: 0, listVisible: true },
    { doable: 2, done: 1, deferred: 0, listVisible: true },
    { doable: 0, done: 3, deferred: 0, listVisible: true },
    { doable: 0, done: 3, deferred: 8, listVisible: true },
    { doable: 0, done: 3, deferred: 8, listVisible: false },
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
      doable: state.doableIds.length,
      done: state.doneIds.length,
      deferred: state.deferredIds.length,
      listVisible: state.listVisible,
    }

    for (const key of ['doable', 'done', 'deferred', 'listVisible'] as const) {
      if (actual[key] !== expected[key]) {
        console.warn(
          `[beats] 自己検査NG: ビート${String(beat.id)}「${beat.title}」の ${key} が ` +
            `${String(actual[key])}（期待 ${String(expected[key])}）。` +
            `字幕「${beat.audio.caption}」と件数が食い違っていないか確認すること`,
        )
      }
    }
  })
}
