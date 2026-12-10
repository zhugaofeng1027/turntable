#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"
REMOTE_URL="$(git -C "$ROOT_DIR" remote get-url origin)"

if [ ! -d "$DIST_DIR" ]; then
  echo "dist/ not found. Run 'npm run build' first." >&2
  exit 1
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

cp -R "$DIST_DIR"/. "$TMP_DIR"/
touch "$TMP_DIR/.nojekyll"

git -C "$TMP_DIR" init -b gh-pages
git -C "$TMP_DIR" add -A
git -C "$TMP_DIR" commit -m "deploy: publish turntable to GitHub Pages"
git -C "$TMP_DIR" push --force "$REMOTE_URL" gh-pages:gh-pages
