#!/usr/bin/env bash
# The free data Ithihasa's people are made from: MakeHuman's body (CC0, via MPFB) and CMU motion capture (free to use). Pinned.
set -euo pipefail
D="${EPIC_DATA:-$HOME/epic-data}"; mkdir -p "$D/mocap"
if [ ! -f "$D/mpfb2/ok" ]; then rm -rf "$D/mpfb2"; git clone -q --filter=blob:none --no-checkout https://github.com/makehumancommunity/mpfb2 "$D/mpfb2"; (cd "$D/mpfb2" && git sparse-checkout set src/mpfb/data && git checkout -q 30c159e4632ce72a6c0c6ec9650987cf432608cc && touch ok); fi
for c in 009/09_01; do f="$D/mocap/$(basename $c).bvh"; [ -s "$f" ] || curl -sSfL --retry 4 -o "$f" "https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/09a07f54f3bbb58797325f009282d0b2048a2871/data/$c.bvh"; done
