@AGENTS.md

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
- シークレットはサーバ側で秘匿し `VITE_*` に入れない。`.env` はコミットしない。細則は `.claude/rules/`。
- `git push` は明示指示があるときだけ。`--force`・`reset --hard`・`git config` の変更はしない。
- 応答・ドキュメント・コミット本文は日本語（コード・識別子は英語）。

## 開発フロー

- 作業は `ROADMAP.md` のタスク起点。ブランチは `feat|fix|chore|docs/<topic>`、コミットは Conventional Commits。
- `/check` が緑になるまで完了と言わない。完了したら `ROADMAP.md` を更新（`/progress update`）。
- 委譲は `/orchestrate`、レビューは `/multi-review`。サブエージェントは会話履歴を見ないので、委譲プロンプトに文脈を全部書く。

## セッション規約

- 1 タスク = 1 セッション。区切りで `/clear` し、引き継ぎは `ROADMAP.md` に書く（`/progress handoff`）。
- 重い読み込み・ブラウザ確認はサブエージェントに任せ、要約だけ受け取る。ログを貼らない。

## compact で残すもの

作業中のタスク・ブランチ・変更したファイル・未解決の失敗（コマンドとエラー 1 行）・次の一手。
