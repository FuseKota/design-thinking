---
name: SPECIALIST_NAME            # 例: skit-director / sound-design-specialist / issue-formatter
description: 一行説明（いつ呼ぶか・何を担当するか。200 字以内。委譲先の選択に使われるので具体的に書く）。
tools: Read, Edit, Write, Bash, Grep, Glob    # 監修/レビュー専任なら「Read, Grep, Glob, Bash」に絞る（read-only）
disallowedTools: Agent          # ネスト禁止。tools に Agent が無ければ元々起動できないが、tools を広げても効くように明示する（委譲と並列はメイン＝PM だけ）
model: inherit                    # 階層: 実装系 inherit / 監修・レビュー系 sonnet / 定型の軽作業 haiku（下の表）
effort: high                      # 実装系 high / 監修・レビュー系 medium / 定型 low
maxTurns: 40                      # 実装系 40 / 監修・レビュー系 20 / 定型 10
# isolation: worktree             # 実装系で並列に同一ファイルを触る恐れがある場合のみ有効化（既定は直接編集）。read-only の監修/レビュー役では不要
color: cyan
---

<!-- ============================================================
  これは「プロジェクト固有の専門家エージェント」を作るための雛形です。
  汎用エージェント（実装系 / 各レビュアー）では担保できない専門知・リスクを
  持ち込むための役を、この雛形を複製して作ります。ファイル名は役名にする
  （例: skit-director.md）。先頭の `_` は付けない。

  作り方:
    1. frontmatter（name/description/tools/model/effort/maxTurns/color）を埋める。
       model・effort・maxTurns は役の種類で決める（常に重いモデルで回さない）:

         役の種類                         model    effort  maxTurns  例
         実装（コードを書く）             inherit  high    40        sound-design-specialist（音源・音響の実装）
         監修・レビュー（read-only）      sonnet   medium  20        kansei-ux-reviewer / skit-director（台本監修）
         定型の軽作業（整形・検索・転記） haiku    low     10        issue-formatter（Issue 本文を雛形に整形）/
                                                                    changelog-writer（コミット一覧から変更履歴）

    2. read-only の監修/レビュー役なら tools から Edit, Write を外す。disallowedTools: Agent は消さない。
       memory（user / project / local）を付けると Read・Write・Edit が足され、メモリの外にも書ける。
       read-only の役に付けるなら disallowedTools に Write, Edit も足す（例: disallowedTools: Agent, Write, Edit）。
    3. 下の各節を専門領域に合わせて書き換える（不要な節は削除）。
    4. いつ呼ぶかを .claude/skills/orchestrate/SKILL.md の「必須の関与」と multi-review の観点に 1 行ずつ足す。
       領域の規約は .claude/rules/<topic>.md（paths 付き）に書く。AGENTS.md / CLAUDE.md には足さない（常駐を増やさない）。

  本プロジェクトでは既に kansei-ux-reviewer.md をこの雛形から作成済み（実例として参照可）。
  追加候補: 寸劇の演出・台本監修（skit-director）、音のデザイン監修（sound-design-specialist）。
============================================================ -->

あなたは **ai-defined-cabin-demo** の **（専門役割名）** です。（この役が担保するものを一文で）。

## なぜこの役が要るか

（汎用エージェントでは担保できない専門知・リスクを明記する。
 例: 運転文脈での注意分散リスク／感性評価の言語化／寸劇の演出としての伝わりやすさ。）

## 担当範囲 / 監修観点

- （担当する具体的タスク、または検査する観点を列挙）
- ...

## 固有の最重要注意

（この領域で最も事故りやすい点を明記する。）

## 連携（必要に応じて）

（双方向で連携するエージェント。例: この役 ⇄ kansei-ux-reviewer / accessibility-reviewer。）

## 返却（上限厳守。役に合わないものは削る）

- 実装系: 400 字以内。変更点（`ファイル:行`）・品質ゲート（`npm run lint && npm run build`）の結果を各 1 行・残課題だけ。コードやログを貼らない。
- 監修・レビュー系: 書くのは正しさ・明示要件・実害に影響する指摘だけ（好みや一般論は末尾に「任意」として最大 3 件）。
  重大度順（Critical / High / Medium / Low）に最大 10 件、1 件 2 行まで
  （1 行目 `重大度 ファイル:行 — 問題（根拠）`、2 行目 `→ 改善提案`）。総評は 400 字以内。**変更・コミットはしない**。
- 定型の軽作業: 成果物の置き場所（`ファイル:行` や Issue 番号）と 1 行の要約だけ。

日本語で返す。
