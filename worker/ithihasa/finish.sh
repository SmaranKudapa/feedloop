#!/usr/bin/env bash
# Frames + sound -> one finished video: a touch of colour, loudness YouTube plays at.
set -euo pipefail
F="$1"; A="$2"; O="$3"; test "$(ls "$F" | wc -l)" -gt 0
ffmpeg -y -loglevel error -framerate 24 -i "$F/f%05d.jpg" -i "$A" -vf "eq=saturation=1.05,format=yuv420p" -map 0:v -map 1:a -af "loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 -c:v libx264 -preset slow -crf 18 -maxrate 5M -bufsize 10M -c:a aac -b:a 192k -movflags +faststart -shortest "$O"
