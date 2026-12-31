#!/bin/sh
# All tests, silent and without a window: npm test. Needs Node 22.18+ and Chrome. The types and the page are checked too after "npm install".
cd "$(dirname "$0")/.."; bad=0; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
# runs up to three at a time, because each starts a Chrome, and prints what failed
go() { name=$1; shift; { "$@" >"$T/$name" 2>&1 </dev/null; echo $? >"$T/$name.code"; } & n=$((n + 1)); [ $((n % 3)) = 0 ] && wait; names="$names $name"; }
done_() { wait; for t in $names; do if [ "$(cat "$T/$t.code")" = 0 ]; then echo "ok    $t"; else bad=1; echo "FAIL  $t"; grep -v "^ok " "$T/$t" | head -40; fi; done; names=; n=0; }
n=0; names=
sh examples/build.sh >"$T/examples" 2>&1 || { cat "$T/examples"; exit 1; }
[ -d node_modules ] && { go types npm run --silent types; go page node page/build.ts --check; }
go build node --test tests/build.test.ts; go loop node --test tests/loop.test.ts; go setup node --test tests/setup.test.ts
for t in missing flows codes latest easier skill advice changed rounds tree shots serve film pairs window; do go $t node tests/$t.test.ts; done
done_
for e in game frontend flow noodles platformer clinic; do go "example-$e" node skills/human-review-loop/scripts/check.ts examples/$e/review/human-review.html; done
done_
[ $bad = 0 ] && echo "all tests pass" || { echo "FAILED"; exit 1; }
