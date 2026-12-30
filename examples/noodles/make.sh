#!/bin/sh
# Plays the whole story: the first page, the person's answer, the changes, and the second page with one mistake in it.
set -e
cd "$(dirname "$0")/review"; K=../../../skills/human-review-loop/scripts
rm -rf rounds kept approved.json shown.json used-numbers.json
node $K/shots.ts shots-1.json; node make.ts 1; node $K/build.ts content.json; cp human-review.html first-page.html
CODE=$(node -p "Object.keys(JSON.parse(fs.readFileSync('shown.json'))).at(-1)")
sed "s/PAGE/$CODE/" answer.txt | node $K/answer.ts content.json -
node $K/shots.ts shots-2.json; node make.ts 2
node $K/answer.ts content.json --did D1 "The account is gone. Payment asks for the phone number, and nothing else about the person." --see D1 P-pay-phone \
  --did P-bowl-phone "The button now stays at the bottom of the screen while you choose." --did W-add "It says ใส่ตะกร้า now." \
  --not-done P-ready-phone "A website can't make a sound while the phone is locked. The message that is sent when the bowl is ready can." \
  --did any-1 "A yellow line on the home page says when the kitchen closes, and until when you can order." --see any-1 P-home-phone \
  --also P-home-phone "The line with the closing time is new. You asked for it." --also P-home-desktop "The line with the closing time is new. You asked for it." \
  --unchecked "Real payments, and very small phones"
node $K/build.ts content.json
