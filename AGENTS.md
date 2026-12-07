# ai-defined-cabin-demo

五感（音・光・振動・映像）をブラウザ内で模擬する AI-Defined Cabin の Web プロトタイプ（会津大学デザイン思考 WS 2026/7/30–31、Work(4) の寸劇連動デモ）。一次情報は `docs/`（講義要約・`docs/design/` の定義文と HMW）。迷ったら読み、矛盾があれば指摘する。

重さ: **試作**（授業・デモ・試し作り）。動くことを優先し、作り込みとレビューは頼まれた分だけにする。

## スタック・構成

Vite 8 / React 19 / TypeScript 6 / oxlint / npm（Node 24）。テスト未整備。

```
src/components/  キャビン UI（モダリティ別）＋発表者パネル
src/scenes/ hooks/ lib/  場面 / useCabinState / 状態モデル
docs/design/     ペルソナ・定義文・HMW（一次情報）
docs/slides/     講義 PDF（第三者著作物・ビルド対象外）
```

## 鉄則

- キャビン状態は `src/lib/cabinState.ts` の単一モデルに集約。各モダリティは購読して表現するだけ。互いに依存しない。
- 音・振動が使えなくても意味が伝わる視覚的代替を持つ。発表者が手で叩けるトリガーで進める。
- 実装が定義文・HMW から逸れないか常に確認する。五感提示・運転席 UI を変えたら、重さに関係なく `kansei-ux-reviewer` を通す。
- シークレットはサーバ側で秘匿し `VITE_*` に入れない。`.env` はコミットしない。
- `git push` は明示指示があるときだけ。`--force`・`reset --hard`・`git config` の変更はしない。
- 応答・ドキュメント・コミット本文は日本語（コード・識別子は英語）。

## 開発フロー

- 作業は `ROADMAP.md` のタスク起点。ブランチは `feat|fix|chore|docs/<topic>`、コミットは Conventional Commits。
- 品質ゲート（`npm run lint && npm run build`）が緑になるまで完了と言わない。完了したら `ROADMAP.md` を更新（`/progress update`）。
- 引き継ぎは `ROADMAP.md` に書く。ログや読んだファイルの全文は会話に貼らない。

## 細則（触る前に読む）

- `src/**/*.{ts,tsx,css}`・`index.html`・`vite.config.ts`・`tsconfig*.json`・`.oxlintrc.json` → `.claude/rules/coding.md`
- `src/**/*.{ts,tsx}`・`vite.config.ts`・`public/**`・`.gitignore` → `.claude/rules/security.md`
- 上記のコード・設定と `package.json`（版が訓練データより新しい）→ `.claude/rules/stack.md`
