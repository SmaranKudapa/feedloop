#!/usr/bin/env bash
# Frames + sound -> one finished video: a soft glow on the brightest light, a touch of colour, loudness YouTube plays at.
set -euo pipefail
F="$1"; A="$2"; O="$3"; test "$(ls "$F" | wc -l)" -gt 0
ffmpeg -y -loglevel error -framerate 24 -i "$F/f%05d.png" -i "$A" -filter_complex "[0:v]format=gbrp,split[a][b];[b]scale=iw/4:-2,curves=all='0/0 0.62/0 0.85/0.35 1/0.8',gblur=sigma=14,scale=iw*4:-2[g];[a][g]blend=all_mode=screen:all_opacity=0.42,eq=saturation=1.08:contrast=1.03,vignette=PI/9,format=yuv420p[v]" -map "[v]" -map 1:a -af "loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 -c:v libx264 -preset slow -crf 17 -c:a aac -b:a 192k -movflags +faststart -shortest "$O"
