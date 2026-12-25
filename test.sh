#!/bin/sh
set -eu
case "$0" in ./*) ;; */*) cd "$(dirname "$0")" ;; esac
export npm_config_cache="$PWD/node_modules/.npm"
export TMPDIR="$PWD/node_modules/.tmp"
export NODE_COMPILE_CACHE="$PWD/node_modules/.compile-cache"
mkdir -p node_modules/.tmp
if ! node --preserve-symlinks --input-type=module -e "import 'jsdom'; import '@napi-rs/canvas'" 2>/dev/null; then
  npm install --include=dev --ignore-scripts --no-audit --no-fund --prefer-offline
fi
exec node --preserve-symlinks --preserve-symlinks-main --test test/*.test.js
