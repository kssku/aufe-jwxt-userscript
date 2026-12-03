#!/usr/bin/env bash
# 一键发布到 GitHub Release，触发 Greasy Fork webhook 同步。
#
#   GH_TOKEN=ghp_xxx ./scripts/release.sh           # 正式发布（成为 latest）
#   GH_TOKEN=ghp_xxx ./scripts/release.sh --draft   # 草稿，不影响 latest
#
# 依赖：git / curl / jq

set -euo pipefail

OWNER=kssku
REPO=aufe-jwxt-userscript
SCRIPT=aufe-jwxt-beautify.user.js
API="https://api.github.com/repos/$OWNER/$REPO"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

: "${GH_TOKEN:?缺少 GH_TOKEN（需 repo 权限）}"

[[ -f "$SCRIPT" ]] || { echo "找不到 $SCRIPT" >&2; exit 1; }

VERSION=$(grep -m1 '^// @version' "$SCRIPT" | awk '{print $3}')
[[ -n "${VERSION:-}" ]] || { echo "脚本头缺 @version" >&2; exit 1; }
TAG="v$VERSION"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "工作区不干净，先 commit" >&2
  exit 1
fi

if git rev-parse -q --verify "refs/tags/$TAG" >/dev/null; then
  echo "tag $TAG 已存在 —— 先升 @version 再发" >&2
  exit 1
fi

BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [[ "$BRANCH" != "main" ]]; then
  echo "当前分支是 $BRANCH，不是 main（确认后再改脚本里的判断）" >&2
fi

DRAFT=false
if [[ "${1:-}" == "--draft" ]]; then
  DRAFT=true
fi

echo "→ 发布 $TAG  ($SCRIPT)"

BODY=$(printf '自动发布 %s\n\n- 直链：https://github.com/%s/%s/releases/latest/download/%s\n' \
  "$TAG" "$OWNER" "$REPO" "$SCRIPT")

PAYLOAD=$(jq -n --arg tag "$TAG" --arg body "$BODY" --argjson draft "$DRAFT" \
  '{tag_name: $tag, name: $tag, body: $body, draft: $draft, prerelease: false, target_commitish: "main"}')

RESP=$(curl -fsS -X POST "$API/releases" \
  -H "Authorization: Bearer $GH_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  -d "$PAYLOAD") || { echo "创建 release 失败：$RESP" >&2; exit 1; }

ID=$(jq -r '.id' <<<"$RESP")
HTML=$(jq -r '.html_url' <<<"$RESP")
[[ "$ID" != "null" ]] || { echo "响应异常：$RESP" >&2; exit 1; }
echo "→ release id=$ID  $HTML"

echo "→ 上传 asset（文件名必须与 GF sync URL 末段一致）"
curl -fsS -X POST "https://uploads.github.com/repos/$OWNER/$REPO/releases/$ID/assets?name=$SCRIPT" \
  -H "Authorization: Bearer $GH_TOKEN" \
  -H "Content-Type: application/javascript" \
  -H "Accept: application/vnd.github+json" \
  --data-binary @"$SCRIPT" > /dev/null || { echo "asset 上传失败" >&2; exit 1; }

if [[ "$DRAFT" == "true" ]]; then
  echo "✅ 草稿已建（draft 不会成为 latest，GF 不会同步）"
  exit 0
fi

URL="https://github.com/$OWNER/$REPO/releases/latest/download/$SCRIPT"
CODE=$(curl -sL -o /dev/null -w '%{http_code}' "$URL")
echo "→ 直链校验 $URL => HTTP $CODE"
if [[ "$CODE" == "200" ]]; then
  echo "✅ 完成，GF webhook 应在数秒内拉取"
else
  echo "❌ 直链不可用（$CODE）。检查 asset 文件名 / release 是否被标为 prerelease" >&2
  exit 1
fi
