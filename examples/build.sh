#!/bin/sh
# Photographs and builds the examples at the same time, without a window.
cd "$(dirname "$0")"; K=../skills/human-review-loop/scripts; bad=0
one() { node $K/shots.ts $1/review/shots.json && node $K/build.ts $1/review/content.json; }
one game & A=$!; one frontend & B=$!; one flow & C=$!; sh noodles/make.sh & D=$!; sh platformer/make.sh & E=$!; sh clinic/make.sh & F=$!
for p in $A $B $C $D $E $F; do wait $p || bad=1; done; exit $bad
