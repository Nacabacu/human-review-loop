#!/bin/sh
# All tests, silent and without a window. Needs Python 3.9+, Node 22+, Chrome
cd "$(dirname "$0")/.."; PY=${PY:-python3}; export PY; bad=0
sh examples/build.sh || exit 1
T=$(mktemp -d)
$PY -m unittest discover tests >"$T/a" 2>&1 & A=$!
node tests/changed.mjs >"$T/b" 2>&1 & B=$!
node tests/rounds.mjs >"$T/r" 2>&1 & E=$!
node tests/tree.mjs >"$T/c" 2>&1 & C=$!
node tests/shots.mjs >"$T/s" 2>&1 & G=$!
wait $E || bad=1; cat "$T/r"; wait $A || bad=1; wait $B || bad=1; wait $C || bad=1; wait $G || bad=1; cat "$T/a" "$T/b" "$T/c" "$T/s"
for e in game frontend flow noodles platformer clinic; do node skills/human-review-loop/scripts/check.mjs examples/$e/review/human-review.html >"$T/$e" 2>&1 & eval "P_$e=$!"; done
for e in game frontend flow noodles platformer clinic; do eval "wait \$P_$e" || { bad=1; cat "$T/$e"; }; echo "$e: $(tail -1 "$T/$e")"; done
rm -r "$T"; [ $bad = 0 ] && echo "all tests pass" || { echo "FAILED"; exit 1; }
