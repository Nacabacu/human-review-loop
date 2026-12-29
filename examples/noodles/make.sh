#!/bin/sh
# Plays the whole story: the first page, the person's answer, the changes, and the second page with one mistake in it.
set -e
cd "$(dirname "$0")/review"; K=../../../skills/human-review-loop/scripts; PY=${PY:-python3}
rm -rf rounds kept approved.json shown.json used-numbers.json
node $K/shots.mjs shots-1.json; $PY make.py 1; $PY $K/build.py content.json; cp human-review.html first-page.html
CODE=$($PY -c "import json; print(list(json.load(open('shown.json')))[-1])")
sed "s/PAGE/$CODE/" answer.txt | $PY $K/answer.py content.json -
node $K/shots.mjs shots-2.json; $PY make.py 2
$PY $K/answer.py content.json --did D1 "The account is gone. Payment asks for the phone number, and nothing else about the person." --see D1 P-pay-phone \
  --did P-bowl-phone "The button now stays at the bottom of the screen while you choose." --did W-add "It says ใส่ตะกร้า now." \
  --not-done P-ready-phone "A website can't make a sound while the phone is locked. The message that is sent when the bowl is ready can." \
  --did any-1 "A yellow line on the home page says when the kitchen closes, and until when you can order." --see any-1 P-home-phone \
  --also P-home-phone "The line with the closing time is new. You asked for it." --also P-home-desktop "The line with the closing time is new. You asked for it." \
  --unchecked "Real payments, and very small phones"
$PY $K/build.py content.json
