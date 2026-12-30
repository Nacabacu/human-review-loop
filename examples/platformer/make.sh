#!/bin/sh
# The whole story: the first page, an answer, and a second page on which a better jump has spoiled a level that was approved.
set -e
cd "$(dirname "$0")/review"; K=../../../skills/human-review-loop/scripts
state() { node ../make.ts $1; node $K/shots.ts shots-levels.json & A=$!; node $K/shots.ts shots-who.json; wait $A; node $K/shots.ts shots-feel.json --again jump; }
rm -rf shots sound rounds kept approved.json shown.json used-numbers.json
state 1; node $K/build.ts content.json; cp human-review.html page-1.html
node ../../answer.ts page-1.html '{"pick": {"D1": "A"}, "good": ["L1", "L3", "L4", "L5", "L6", "C-puffin", "C-crab", "C-jelly", "C-seal", "S-jump", "S-letter", "S-splash", "S-delivered"],
  "at": {"L2": [56, 63, "The first crab stands exactly where I land. Move him back a little"], "C-gull": [47, 50, "Much too friendly. He steals my letters!"]}, "say": {"J-jump": "Feels like the moon. He should fall faster"}}' > answer-1.txt
node $K/answer.ts content.json answer-1.txt
state 2
node $K/answer.ts content.json --did D1 "You start again at the last letter." --did L2 "Both crabs stand two blocks further back." --see D1 L1 --did C-gull "An angry eye, an open beak, and a letter he has just stolen." --did J-jump "He falls faster: 0.57 seconds in the air instead of 0.83." --also L3 "The new gull is in this level too." --also L5 "The new gull is in this level too." --also L6 "The new gull is in this level too." --unchecked "Playing with a gamepad"
node $K/build.ts content.json
