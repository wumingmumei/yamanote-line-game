#!/usr/bin/env bash
# Publish the frontend to GitHub Pages (gh-pages branch).
# Usage: bash deploy/pages.sh
# Requires a build-time .env.local with VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
# and an existing git remote named "origin" with push access.
set -euo pipefail
cd "$(dirname "$0")/.."

export BASE_PATH="/yamanote-line-game/"
npm run build
cp dist/index.html dist/404.html
touch dist/.nojekyll

REMOTE=$(git remote get-url origin)
NAME=$(git config user.name || echo woshg)
EMAIL=$(git config user.email || echo woshg@users.noreply.github.com)

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cp -r dist/. "$TMP/"
cd "$TMP"
git init -q -b gh-pages
git config user.name "$NAME"
git config user.email "$EMAIL"
git add -A
git commit -q -m "Deploy GitHub Pages build"
git push -f "$REMOTE" gh-pages
echo "Published to https://<user>.github.io/yamanote-line-game/"
