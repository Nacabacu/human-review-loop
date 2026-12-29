#!/bin/sh
# The whole story: the first page, an answer, and a second page on which a better jump has spoiled a level that was approved.
set -e
cd "$(dirname "$0")/review"; K=../../../skills/human-review-loop/scripts; PY=${PY:-python3}
state() { node ../make.mjs $1; node $K/shots.mjs shots-levels.json & A=$!; node $K/shots.mjs shots-who.json; wait $A; }
rm -rf shots sound rounds kept approved.json shown.json used-numbers.json
state 1; $PY $K/build.py content.json; cp human-review.html page-1.html
node ../../answer.mjs page-1.html '{"pick": {"D1": "A"}, "good": ["L1", "L3", "L4", "L5", "L6", "C-puffin", "C-crab", "C-jelly", "C-seal", "S-jump", "S-letter", "S-splash", "S-delivered"],
  "say": {"L2": "The first crab stands exactly where I land. Move him back a little", "C-gull": "Much too friendly. He steals my letters!", "J-jump": "Feels like the moon. He should fall faster"}}' > answer-1.txt
$PY $K/answer.py content.json answer-1.txt
state 2
$PY $K/answer.py content.json --did D1 "You start again at the last letter." --did L2 "Both crabs stand two blocks further back." --see D1 L1 --did C-gull "An angry eye, an open beak, and a letter he has just stolen." --did J-jump "He falls faster: 0.57 seconds in the air instead of 0.83." --also L3 "The new gull is in this level too." --also L5 "The new gull is in this level too." --also L6 "The new gull is in this level too." --unchecked "Playing with a gamepad"
$PY $K/build.py content.json
