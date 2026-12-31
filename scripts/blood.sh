#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
bin=${BLOOD:-"$HOME/.blood/toolchains/v0.0.28/blood"}
if ! "$bin" --version | grep -q '^blood 0\.0\.28 '; then
  echo "Set BLOOD to a Blood 0.0.28 executable." >&2
  exit 1
fi
cache="${XDG_CACHE_HOME:-$HOME/.cache}/just-a-dog/$(printf "%s" "$root" | cksum | cut -d" " -f1)"
mkdir -p "$cache"
export XDG_CACHE_HOME="$cache"
export BLOOD_DB="$cache/db"
cd game
if [[ $1 == wasm ]]; then
  "$bin" build kennel --target wasm32-unknown-unknown --emit cdylib -o "$root/site/play/kennel.wasm"
  chmod 644 "$root/site/play/kennel.wasm"
  node "$root/scripts/abi.mjs"
else
  exec "$bin" "$@"
fi
