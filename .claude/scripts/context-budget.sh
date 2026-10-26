#!/bin/sh
# context-budget.sh — 毎ターン常駐するコンテキストの予算チェック（POSIX sh・依存ゼロ）
#
# 使い方: sh .claude/scripts/context-budget.sh [プロジェクトのルート]
#         （省略時は git のトップ、git 外ならカレント）
#
# 上限（環境変数で上書きできる）:
#   BUDGET_ROOT_BYTES=4096  ルート CLAUDE.md（.claude/CLAUDE.md も）。@import の展開分と
#                           paths の無い .claude/rules/*.md（起動時に常駐する）を合算する
#   BUDGET_FILE_BYTES=3072  ネストした CLAUDE.md（@import 込み）と .claude/rules/**/*.md の各ファイル
#   BUDGET_DESC_CHARS=200   .claude/agents・skills・commands の description（各、文字数）
#
# 出力: 成功時は 1 行だけ。超過があれば一覧を出して exit 1。

set -u
LC_ALL=C
export LC_ALL

ROOT=${1:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}
cd "$ROOT" 2>/dev/null || { echo "context-budget: ディレクトリに移動できない: $ROOT" >&2; exit 2; }
ROOT_ABS=$(pwd -P)

ROOT_MAX=${BUDGET_ROOT_BYTES:-4096}
FILE_MAX=${BUDGET_FILE_BYTES:-3072}
DESC_MAX=${BUDGET_DESC_CHARS:-200}
MAX_HOPS=5

nl='
'
violations=""
nviol=0

add_violation() {
  violations="$violations  $1$nl"
  nviol=$((nviol + 1))
}

fsize() {
  wc -c < "$1" | tr -d ' '
}

kb() {
  awk -v b="$1" 'BEGIN { printf "%.1fKB", b / 1024 }'
}

# UTF-8 の文字数（継続バイト 0x80-0xBF を除いたバイト数）
nchars() {
  printf '%s' "$1" | tr -d '\200-\277' | wc -c | tr -d ' '
}

# @import の候補を列挙する（コードブロック・インラインコード内は除く）
extract_imports() {
  awk '
    /^[[:space:]]*(```|~~~)/ { fence = !fence; next }
    fence { next }
    {
      line = $0
      gsub(/`[^`]*`/, "", line)
      n = split(line, w, /[[:space:]]+/)
      for (i = 1; i <= n; i++) if (w[i] ~ /^@[^@[:space:]]/) print substr(w[i], 2)
    }' "$1"
}

# 実在するファイルの絶対パス（.. やシンボリックリンクを解決。循環検出に使う）
canon() {
  _d=$(cd "$(dirname "$1")" 2>/dev/null && pwd -P) || return 1
  printf '%s/%s\n' "$_d" "$(basename "$1")"
}

# ルートからの相対表示
rel() {
  case $1 in "$ROOT_ABS"/*) printf '%s' "${1#"$ROOT_ABS"/}" ;; *) printf '%s' "$1" ;; esac
}

# import トークンを実在するファイルの絶対パスに解決する（$1: トークン, $2: 取り込み元のディレクトリ）
resolve_import() {
  # shellcheck disable=SC2088 # リテラルの "~/" に一致させる
  case $1 in
    "~/"*) _p=$HOME/${1#"~/"} ;;
    /*) _p=$1 ;;
    *) _p=$2/$1 ;;
  esac
  if [ ! -f "$_p" ]; then
    _p=$(printf '%s' "$_p" | sed 's/[].,;:)]*$//')
  fi
  [ -f "$_p" ] && canon "$_p"
}

# $1 と、そこから @import で辿れるファイルの合計バイト数
#   → EXP_BYTES（合計）と EXP_DETAIL（内訳）に入れる
expand_size() {
  EXP_BYTES=0
  EXP_DETAIL=""
  _seen=$nl
  _level=$(canon "$1")
  _depth=0
  while [ -n "$_level" ] && [ "$_depth" -le "$MAX_HOPS" ]; do
    _next=""
    while IFS= read -r _f; do
      [ -n "$_f" ] || continue
      case $_seen in *"$nl$_f$nl"*) continue ;; esac
      _seen=$_seen$_f$nl
      _b=$(fsize "$_f")
      EXP_BYTES=$((EXP_BYTES + _b))
      EXP_DETAIL="$EXP_DETAIL $(rel "$_f")=$_b"
      _dir=$(dirname "$_f")
      _imps=$(extract_imports "$_f")
      while IFS= read -r _t; do
        [ -n "$_t" ] || continue
        _r=$(resolve_import "$_t" "$_dir") && _next=$_next$_r$nl
      done <<EOF_IMPORTS
$_imps
EOF_IMPORTS
    done <<EOF_LEVEL
$_level
EOF_LEVEL
    _level=$_next
    _depth=$((_depth + 1))
  done
}

# frontmatter に paths: があれば 0
has_paths() {
  awk '
    NR == 1 { if ($0 !~ /^---[[:space:]]*$/) exit; fm = 1; next }
    fm && /^---[[:space:]]*$/ { exit }
    fm && /^paths:/ { found = 1; exit }
    END { exit found ? 0 : 1 }' "$1"
}

# frontmatter の description を 1 行にして出す（ブロック・複数行・引用符に対応）
get_desc() {
  awk '
    BEGIN { sq = sprintf("%c", 39) }
    NR == 1 { if ($0 !~ /^---[[:space:]]*$/) exit; fm = 1; next }
    fm && /^---[[:space:]]*$/ { exit }
    collecting {
      if ($0 ~ /^[[:space:]]+[^[:space:]]/ || $0 ~ /^[[:space:]]*$/) {
        line = $0
        sub(/^[[:space:]]+/, "", line)
        if (line != "") desc = desc (desc == "" ? "" : " ") line
        next
      }
      collecting = 0
    }
    fm && /^description:/ {
      v = $0
      sub(/^description:[[:space:]]*/, "", v)
      sub(/[[:space:]]+$/, "", v)
      found = 1
      collecting = 1
      if (v ~ /^[>|]/) { desc = ""; next }
      q = substr(v, 1, 1)
      if ((q == "\"" || q == sq) && length(v) >= 2 && substr(v, length(v), 1) == q) v = substr(v, 2, length(v) - 2)
      else sub(/[[:space:]]+#.*$/, "", v)
      desc = v
    }
    END { if (found) printf "%s", desc }' "$1"
}

PRUNE='( -name node_modules -o -name .git -o -name dist -o -name build -o -name .next -o -name .turbo -o -name .venv -o -name venv -o -name vendor -o -name Pods -o -name DerivedData -o -path ./.claude/worktrees )'

# ---- 1. ルート（常駐分） ------------------------------------------------------
root_total=0
root_detail=""
for f in ./CLAUDE.md ./.claude/CLAUDE.md; do
  [ -f "$f" ] || continue
  expand_size "$f"
  root_total=$((root_total + EXP_BYTES))
  root_detail="$root_detail$EXP_DETAIL"
done

# ---- 2. .claude/rules（各 3KB。paths なしはルートに合算） ---------------------
nrules=0
if [ -d .claude/rules ]; then
  rules=$(find -L .claude/rules -name '*.md' 2>/dev/null | sort)
  while IFS= read -r f; do
    [ -n "$f" ] && [ -f "$f" ] || continue
    nrules=$((nrules + 1))
    b=$(fsize "$f")
    [ "$b" -gt "$FILE_MAX" ] && add_violation "${f#./}: $b / $FILE_MAX bytes（rules は各 $(kb "$FILE_MAX") 以内）"
    if ! has_paths "$f"; then
      root_total=$((root_total + b))
      root_detail="$root_detail ${f#./}=$b(paths なし)"
    fi
  done <<EOF_RULES
$rules
EOF_RULES
fi

if [ "$root_total" -gt "$ROOT_MAX" ]; then
  add_violation "ルートの常駐分: $root_total / $ROOT_MAX bytes（CLAUDE.md・@import・paths なし rules の合計）"
  violations="$violations    内訳:$root_detail$nl"
fi

# ---- 3. ネストした CLAUDE.md（各 3KB、@import 込み） --------------------------
nnested=0
# shellcheck disable=SC2086
nested=$(find . $PRUNE -prune -o -name CLAUDE.md -print 2>/dev/null | sort)
while IFS= read -r f; do
  case $f in ''|./CLAUDE.md|./.claude/CLAUDE.md) continue ;; esac
  nnested=$((nnested + 1))
  expand_size "$f"
  if [ "$EXP_BYTES" -gt "$FILE_MAX" ]; then
    add_violation "${f#./}: $EXP_BYTES / $FILE_MAX bytes（ネストした CLAUDE.md は @import 込みで各 $(kb "$FILE_MAX") 以内）"
  fi
done <<EOF_NESTED
$nested
EOF_NESTED

# ---- 4. description（agents / skills / commands、各 200 字） -----------------
ndesc=0
descs=""
for d in .claude/agents .claude/skills .claude/commands; do
  [ -d "$d" ] || continue
  descs="$descs$(find -L "$d" -name '*.md' 2>/dev/null | sort)$nl"
done
while IFS= read -r f; do
  [ -n "$f" ] && [ -f "$f" ] || continue
  case $f in .claude/skills/*) [ "$(basename "$f")" = SKILL.md ] || continue ;; esac
  desc=$(get_desc "$f")
  [ -n "$desc" ] || continue
  ndesc=$((ndesc + 1))
  c=$(nchars "$desc")
  [ "$c" -gt "$DESC_MAX" ] && add_violation "${f#./} の description: $c / $DESC_MAX 字"
done <<EOF_DESCS
$descs
EOF_DESCS

# ---- 結果 ---------------------------------------------------------------------
if [ "$nviol" -gt 0 ]; then
  printf 'context-budget: NG — 予算超過\n%s' "$violations"
  echo "→ 細則は .claude/rules/<topic>.md（paths 付き）・スキル・commands に逃がす。description は「いつ使うか」だけに絞る。"
  exit 1
fi

echo "context-budget: OK（常駐 $(kb "$root_total")/$(kb "$ROOT_MAX")・rules ${nrules}・ネスト CLAUDE.md ${nnested}・description ${ndesc} 件 ≤${DESC_MAX} 字）"
