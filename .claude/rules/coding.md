---
paths:
  - "src/**/*.{ts,tsx,css}"
  - "index.html"
  - "vite.config.ts"
  - "tsconfig*.json"
  - ".oxlintrc.json"
---
# コード規約

## スタック固有の作法

- Vite 8 / React 19 / TypeScript 6 / oxlint 1.x は訓練データより新しい。書く前に `node_modules/<pkg>/package.json` で実際の版を確かめる（`.claude/rules/stack.md` 参照）。
- lint は oxlint（`.oxlintrc.json`）。ESLint を入れない・`eslint-disable` を書かない。型チェックは `npm run build` 内の `tsc -b`。
- React 19 では `forwardRef` 不要。`useEffect` のクリーンアップでリスナ・タイマー・`requestAnimationFrame`・`AudioContext` を必ず解放する。
- 色・余白などのデザイン値は CSS 変数経由。直値を散らさない。

## 設計原則の詳細

- **単一の状態モデル**: 照明色・音・振動・温度・シーンは `src/lib/cabinState.ts` の型に集約。各モダリティ（`CabinAudio` / `CabinLighting` / `CabinHaptics` / `CabinVisual`）はそれを購読して表現するだけ。別ファイルなので並列実装できる。型変更が複数タスクに跨るときだけ逐次にする。
- **ブラウザ API は使えない前提**: 音は操作起点で再生し、`play()` の reject を catch して視覚表現へ退避。`navigator.vibrate` は存在チェック後に呼ぶ。非対応で例外を投げて画面全体が落ちないこと。
- **発表者トリガー**: 自動再生・タイマー依存にせず、台本のビートに合わせて叩ける操作パネル＋キーボード操作（Wizard of Oz）。押し間違えても前のシーンに戻れる。
- **会場で見える**: プロジェクタ投影・遠距離を前提に文字サイズとコントラストを確保。色だけ・音だけで情報を伝えない。
- **外部依存を増やさない**: CDN や外部ホストの音源・画像を実行時に取りに行かない。アセットはリポジトリに置く。

## ディレクトリ規約

- `src/components/` モダリティ別 UI と発表者パネル / `src/scenes/` 寸劇の場面 / `src/hooks/` useCabinState 等 / `src/lib/` 状態モデル・遷移・センサ模擬 / `src/assets/` import する画像・音源 / `public/` そのまま配る静的ファイル。
- 生成 AI 音源（SUNO / AIVA 等）は `src/assets/` か `public/` に置き、出典と生成プロンプトを `docs/design/` に記録する。`docs/slides/*.pdf` は移さない。

## レビューで特に見る点

- 五感提示が定義文・HMW から導けるか、運転中に注意を奪わないか（`kansei-ux-reviewer`）。
- 音・色だけに依存していないか、点滅が発作閾値を超えないか（`accessibility-reviewer`）。
- 60fps の維持、音の再生遅延、シーン往復でのリーク（`performance-reviewer`）。
- 発表当日に壊れる経路（音が出ない・権限拒否・ネット不通）のフォールバック（`qa-test-engineer`）。
