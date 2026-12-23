#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Test the packaged editor in a disposable profile on an active Linux desktop.
set -euo pipefail
cd "$(dirname "$0")/.."
app=$(realpath "${1:-dist/Kinojs-x86_64.AppImage}")
(cd "$(dirname "$app")" && sha256sum -c SHA256SUMS)
qa=$(mktemp -d)
export XAUTHORITY="${XAUTHORITY:-$HOME/.Xauthority}"
export HOME="$qa" XDG_CONFIG_HOME="$qa/config" XDG_DATA_HOME="$qa/data" XDG_CACHE_HOME="$qa/cache"
unset ELEVENLABS_API_KEY KINO_API_KEY
mkdir -p "$qa/Desktop" "$qa/Videos"
cd "$qa"
trap 'rc=$?; if ((rc)); then echo "Test failed. Inspect $qa"; else rm -rf "$qa"; fi' EXIT
ffmpeg -v error -f lavfi -i testsrc2=size=640x360:rate=30 -f lavfi -i sine=frequency=426 -t 3 -c:v libx264 -pix_fmt yuv420p -c:a aac fixture.mp4
"$app" --version
"$app" --schema > schema.json
python3 -c 'import json; assert json.load(open("schema.json"))'
timeout 90 "$app" --smoke
KINO_SMOKE_DIRECTOR=1 timeout 200 "$app" --smoke-export "$qa/fixture.mp4"
out=$(find "$qa" -type f -iname '*.mp4' ! -path "$qa/fixture.mp4" -print -quit)
test -n "$out"
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames "$out"
ffmpeg -v error -xerror -i "$out" -map 0:v:0 -map 0:a:0 -f null -
