---
name: check
description: 品質ゲート（lint・型チェック・ビルド・コンテキスト予算）を静かに実行し、成功は 1 行・失敗は該当箇所だけ報告する。完了報告や進捗更新の前に使う
argument-hint: "[対象を絞る場合は指定]"
---

対象: **$ARGUMENTS**（省略時はプロジェクト全体。絞る場合は各コマンドに対象を付ける）

**静かなゲート**：ログを会話に流さない。次のブロックを 1 回の Bash でそのまま実行する
（成功は `OK` の 1 行、失敗は `NG` と末尾 40 行だけが出る）。

```bash
log="${TMPDIR:-/tmp}/gate.$$.log"; rc=0
run() { if "$@" >"$log" 2>&1; then echo "OK  $*"; else rc=1; echo "NG  $*"; tail -n 40 "$log"; fi; }
run npm run lint
run npm run build
run sh .claude/scripts/context-budget.sh
[ "$rc" = 0 ] && [ -f .claude/hooks/gate.sh ] && sh .claude/hooks/gate.sh --record
rm -f "$log"; exit $rc
```

- `npm run lint` = oxlint（**ESLint ではない**。設定は `.oxlintrc.json`）
- `npm run build` = `tsc -b && vite build`（型チェックはここに含まれる。`tsc --noEmit` 単体では project references をカバーしない）
- 非対話シェルで Node が見つからなければ、ブロックの先頭に `. /opt/homebrew/opt/nvm/nvm.sh` を足す。

## 報告ルール

- 全部 `OK` なら「ゲート緑（3 件）」の 1 行で報告する。
- `NG` があれば、出た末尾から原因の当たりを付けて 3 行以内で報告する。全文が要るときはサブエージェントに読ませ、要約だけ受け取る。
- `context-budget` が `NG` なら、AGENTS.md・CLAUDE.md・rules・description を削って予算内に戻す（細則は `.claude/rules/<topic>.md` へ）。
- **すべて緑になるまで「完了」と言わない。** `ROADMAP.md` のチェックボックスは緑の後にだけ更新する。
- **テストは未整備**（Vitest 未導入）。ロジックの検証が必要な変更では、その事実を明示し、必要なら Vitest 導入を提案する。
- ビルドが緑でも、**ブラウザでの目視確認は別**。音の再生・振動・アニメーションは `npm run dev` で実際に開いて確かめ、確認したかどうかを正直に書く。
