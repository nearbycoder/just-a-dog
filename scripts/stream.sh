#!/usr/bin/env bash
# Only the 720p derivative is replaced, and only after it passes inspection.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .local
work=$(mktemp -d .local/trailer.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT

# A short VBV budget keeps one-second bursts around 2.8 Mbps even at hard
# cuts. A full first pass helps protect the small labels and spiral outlines.
# Single-threaded x264 avoids rate-control changes from frame scheduling.
encode=(
  ffmpeg -nostdin -v warning -nostats -y
  -threads 2 -filter_threads 2 -i site/media/trailer.mp4
  -map 0:v:0
  -vf 'scale=1280:720:in_range=tv:out_range=tv:flags=lanczos+accurate_rnd,setsar=1'
  -c:v libx264 -threads:v 1 -preset slow -profile:v high -level:v 3.1
  -pix_fmt yuv420p -refs 4 -b:v 2170k -maxrate:v 2200k -bufsize:v 860k
  -g 60 -keyint_min 12
  -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709
  -x264-params 'nal-hrd=vbr:lookahead-threads=1:sync-lookahead=0:vbv-init=0.92:aq-mode=3:aq-strength=0.84:bframes=2:qcomp=0.67'
  -passlogfile "$work/video" -sn -dn -map_metadata -1 -map_chapters -1
)
"${encode[@]}" -pass 1 -fastfirstpass 0 -an -f null -
"${encode[@]}" -pass 2 -map 0:a:0 -c:a copy -movflags +faststart \
  -metadata 'title=Just a Dog | Official gameplay trailer (720p)' \
  -metadata 'artist=nearbycoder' "$work/trailer-720.mp4"

node tests/media.mjs "$work/trailer-720.mp4"
mv "$work/trailer-720.mp4" site/media/trailer-720.mp4
