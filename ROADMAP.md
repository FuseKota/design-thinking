# ROADMAP — 進捗管理

このファイルは **最終ゴールに向けた進捗の source of truth**。各作業の完了時にチェックボックスとステータスを更新する。

> **最終ゴール**: 2026/7/31 16:00 の最終発表（1チーム10分・質疑5分含む）で、寸劇と連動して動く **Five-Senses AI-Defined Cabin の Web デモ**を見せ、共感 → 定義 → アイデア → プロトタイプ → テストの一貫した流れとして説明できる状態にする。

**関連ドキュメント**: `docs/260730-31-ws-slides-summary.md`（講義全体の要約）・`docs/slides/*.pdf`（原典スライド）・`docs/design/`（チームのペルソナ・定義文・HMW。Phase 1 で作成）・`CLAUDE.md`（開発規約）

**ステータス凡例**: ✅ 完了 ・ 🟡 進行中 ・ ⬜ 未着手 ・ 🔀 並列実行可

---

## 並列実行マップ

```mermaid
graph LR
  P0["Phase 0: 基盤・環境"]
  P1["Phase 1: 課題定義の確定"]
  P2["Phase 2: キャビン状態モデルと骨格"]
  P3A["Phase 3a: 音"]
  P3B["Phase 3b: 光"]
  P3C["Phase 3c: 振動"]
  P3D["Phase 3d: 映像"]
  P4["Phase 4: 寸劇連動・リハーサル"]
  P5["Phase 5: 最終発表"]
  P6["Phase 6: LLM連携（任意・発表後）"]
  P0 --> P1 --> P2
  P2 --> P3A & P3B & P3C & P3D
  P3A & P3B & P3C & P3D --> P4 --> P5
  P4 --> P6
```

---

## Phase 0 — 基盤・環境 🟡

Claude Code 基盤とビルド環境を整え、いつでも実装に入れる状態を作る（7/30 中）。

- [x] Vite 8 + React 19 + TypeScript 6 のスキャフォールド、`npm install` 完了
- [x] 講義スライド PDF と要約を `docs/` へ整理（`docs/slides/` は第三者著作物・ビルド対象外）
- [x] Claude Code 基盤の生成（`CLAUDE.md` / `AGENTS.md` / `.claude/agents/` / `.claude/commands/` / `.claude/settings.json`）
- [x] `git init` と初回コミット、GitHub private リポジトリ作成（https://github.com/FuseKota/design-thinking ・private ・main）
- [ ] `npm run dev` をブラウザで開き、初期画面が表示されることを目視確認

**Exit**: `npm run lint && npm run build` が緑。`npm run dev` で初期画面が表示される。初回コミットが済んでいる。

---

## Phase 1 — 課題定義の確定 ⬜

7/31 午前（9:00–12:30）の講義・Work(3) の成果を `docs/design/` に文字として確定させる。**ここが曖昧なまま実装に入ると、動いても評価されない。**

- [ ] ペルソナを確定（`docs/design/persona.md`）— AI が補った推測は `[assumption - check this]` を残す
- [ ] 共感マップ 6レンズを確定（`docs/design/empathy-map.md`）— 特に Thinks / Feels を証拠に紐づける
- [ ] **定義文を1本に確定**（`docs/design/definition.md`）— 型: 「ユーザー[X]は[Need]を求めている。なぜならば[Insight]だから」
- [ ] HMW を広く出して**1本を選定**（`docs/design/hmw.md`）
- [ ] アイデアを **10案以上**出し、クラスタリングして1案を選定（`docs/design/ideas.md`）
- [ ] 選定案が「どの感覚 → どの感情 → どんな感動」を狙うのかを1段落で書く（感性3層）

**Exit**: 定義文1本・選定 HMW 1本・アイデア10案以上と選定案が `docs/design/` に書かれており、選定案が定義文から論理的に導けることをチームが口頭で説明できる。

---

## Phase 2 — キャビン状態モデルと骨格 ✅

7/31 14:30–15:00。**単一のキャビン状態モデル**を作り、画面の枠とシーン切替を通す。ここを先に固めると Phase 3 を並列化できる。仕様は `docs/design/demo-requirements.md`。

- [x] `src/lib/tasks.ts` — 動画フレームの11タスク（`TaskId` リテラル union・種別 duty/joy・所要分・数値 `deadlineDays`）
- [x] `src/lib/cabinState.ts` — **全型定義の単一の源**＋`deriveCabinState`（純関数）
- [x] `src/lib/taskSelector.ts` — 出し分けロジック（作業可能時間 = 残り時間 − 20分、期限が近い順、**上限3件は done + doable のスレートに掛ける**）＋ DEV 自己検査
- [x] `src/hooks/useCabinState.ts` — `beatIndex` state ＋ キーボード購読 ＋ `useMemo` 導出。**タイマーゼロ**
- [x] `src/scenes/beats.ts` — 7ビートの宣言データ（`doneTaskIds` は累積の明示列挙なので直接ジャンプ・巻き戻しが壊れない）＋ **`BEATS` を実測する DEV 自己検査**
- [x] `src/App.tsx` — 3段レイアウト（ヘッダ / TODOパネル + キャビン情景 / 発表者パネル）
- [x] ビートを送るとタスクの提示件数と残り時間が変わることを確認（25分→1件、40分→スレート3件）

**Exit**: ✅ 達成。`code-reviewer` が headless Chrome（1024×768）で7ビート通し＋210遷移を実測し、全ビートで11行・縦溢れ0px・例外0件・`AudioContext` 1個・keydown リスナ2個（積み増しなし）を確認。ビート7で `listVisible === false`。`npm run lint && npm run build` 緑。モダリティ間の相互 import は0件。

---

## Phase 3 — 五感モダリティの実装 🔀 ⬜

7/31 15:00–15:40。**a・b が必須、c・d は任意**。別ファイルなので並列実行可（`frontend-dev` を複数並列、スコープ分離で直接編集）。共通の状態モデルを変える必要が出たら、そこだけ逐次にする。

### Phase 3a — 音（必須）🔀
- [x] `src/components/CabinAudio.tsx` — **Web Audio の合成音のみ**（音源ファイル・外部取得ゼロ）。cue 5種 × bed 4種
- [x] **字幕は `CabinScene` が描画**（`CabinAudio` から独立させたので、音が完全に落ちても車の声は消えない）
- [x] SUNO / AIVA は不使用 → 出典記録が必要な資産をそもそも作らない解法にした
- [x] 自動再生ブロック時に例外を投げない。`AudioContext` 未対応・`resume()` 拒否・`state !== 'running'` をすべて `blocked` / `unsupported` として発表者パネルに表示
- [x] **最初のキー入力で音を解禁**（`h` でパネルを隠しても復旧できる／自動再生ポリシーも同時に回避）
- [ ] ⚠️ **実際の発音が未確認。** 特にビート3・5の完了音が**ファンファーレに聞こえないか**を耳で確認する（派手なら `CUE_TONES.complete` の `peak` を下げる）。`road` / `jam` の低域がノートPCのスピーカーで聞こえるかも要確認（聞こえなければ `BEDS` の `lowpassHz` を上げる）

### Phase 3b — 光（必須）🔀
- [x] `src/components/CabinLighting.tsx` — `LightState` を CSS カスタムプロパティに流すだけの層
- [x] 焦り（寒色・速い明滅）→ 回復（暖色・**吸4秒/吐6秒の非対称呼吸**）。キーフレームのピークを 40% に置いて実現
- [x] 色だけに依存しない（明度・明滅周期・`moodLabel` の3重表現）。**最速でも 1400ms = 0.71Hz**（`MIN_PULSE_MS` も 1400 に上げてガードにした）
- [x] `pulseMs` 単調増加・`pulseDepth` 単調減少を確認（ビート4の逆行を解消）

### Phase 3c — 振動（任意）🔀
- [x] `src/components/CabinHaptics.tsx` — `'vibrate' in navigator` を確認してから呼ぶ
- [x] 非対応環境のフォールバック（画面のパルス表示）。ビート7の呼吸は光と同周期・同非対称に統一

### Phase 3d — 映像（任意）🔀
- [x] `src/components/CabinVisual.tsx` — 車窓の流れ（渋滞で停止）。周期は `WindowState.streakPeriodMs` から受ける

**Exit**: 🟡 **光は達成、音はコード完成だが発音未確認。** `npm run lint && npm run build` 緑。`kansei-ux-reviewer` のレビューを1周通し、Critical 1件・High 6件を反映済み（語法「できます」→「手放せます」の統一、ビート6の預かりを位置で表現、ビート4の光の逆行解消、呼吸の非対称化、周期の統一、琥珀をクライマックスに限定）。**残るのは実機での耳と目の確認だけ。**

---

## Phase 4 — 寸劇連動・リハーサル ⬜

7/31 15:40–16:00。**発表者が手で叩けるトリガー**を整え、台本を通しで走らせる（Wizard of Oz 方式）。

- [ ] 寸劇台本を `docs/design/skit-script.md` に確定（役割・ナレーション・シーンごとのセリフと演出）
- [ ] 台本のビート順に並んだ操作パネル（次のシーンへ進むボタン＋任意の個別トリガー）
- [ ] キーボードショートカットで進行できるようにする（クリック位置を探して詰まる事故の回避）
- [ ] 通しリハーサル1回。所要時間を計測し、10分（質疑5分含む）に収まるよう調整
- [ ] 発表 PC の実機確認（音量・スピーカー・プロジェクタ解像度・ブラウザの自動再生ポリシー）

**Exit**: 台本を通しで1回、操作に詰まらず流せる。想定所要時間が枠内。発表 PC の実機で音と表示が確認できている。

---

## Phase 5 — 最終発表 ⬜

7/31 16:00–16:50。各チーム10分（質疑・コメント5分含む）。

- [ ] 発表を実施
- [ ] 講評・他チームからの質問を `docs/design/feedback.md` に記録（テストフェーズの実データとして残す）

**Exit**: 発表完了し、受けたフィードバックが記録されている。

---

## Phase 6 — LLM 連携（任意・発表後） ⬜

クラスデモと同じ「自然言語でキャビンを制御する」構成に拡張する。**発表までの必須スコープではない。**

- [ ] 自然言語入力 → キャビン状態への変換をサーバ関数側で行う構成に変更（静的 SPA から API 直叩きはしない）
- [ ] API キーをサーバ側で秘匿（`VITE_*` に入れない）
- [ ] `security-reviewer` のレビューを通す（キー露出・入力検証）

**Exit**: ブラウザから自然言語でキャビン状態が変わり、API キーがクライアントバンドルに含まれていないことを実際のビルド出力で確認できている。

---

## 進め方の原則

- **実際に緑になるまで「完了」と言わない。**
- 作業完了ごとにチェックを更新する（`/progress update`）。
- Phase の順序は依存関係に従う。並列可 🔀 の Phase・タスクは同時に進められる（Phase 3 はスコープ分離で直接編集の並列が基本。worktree 隔離は同一ファイル衝突時のみ）。
- **7/31 は時間が固定されている。** Phase 3 が全部終わらなくても Phase 4（通しリハーサル）に必ず入る。動く2モダリティ＋通しで流せる方が、4モダリティ未完成より発表として強い。
