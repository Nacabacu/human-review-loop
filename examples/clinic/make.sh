#!/bin/sh
# Three rounds: a wish that is misunderstood once, a price that changes by mistake, and one way of speaking for all texts.
set -e
cd "$(dirname "$0")/review"; K=../../../skills/human-review-loop/scripts; PY=${PY:-python3}
state() { $PY make.py $1; node $K/shots.mjs shots-phone.json & A=$!; node $K/shots.mjs shots-sheet.json & B=$!; node $K/shots.mjs shots-animal.json & C=$!; node $K/shots.mjs shots-computer.json; wait $A; wait $B; wait $C; }
rm -rf shots rounds kept approved.json shown.json used-numbers.json
state 1; $PY $K/build.py content.json; cp human-review.html page-1.html
node ../../answer.mjs page-1.html '{"pick": {"D1": "A"}, "good": ["P-who", "P-why", "P-confirm", "P-booked", "P-full", "P-patient", "W-who", "W-booked", "W-full", "N-visit", "N-rabies", "N-claws", "N-teeth", "N-chip", "N-night"],
  "say": {"D1": "with the number as large as it fits", "P-when": "The times are too small for my thumb", "P-today": "We must see at once which animals are afraid of dogs, or bite", "W-cancel": "We say usted to our clients, never tú"}}' > answer-1.txt
$PY $K/answer.py content.json answer-1.txt
state 2
$PY $K/answer.py content.json --did D1 "Booking stops there. The client sees the number, a red button to call, and what to do on the way." --see D1 P-urgent --did P-when "Each time is more than twice as high now." --did P-today "A yellow mark beside the name says it." --did W-cancel "This one and every other Spanish text says usted now." \
  --also W-booked "It said tú as well." --unchecked "The Spanish texts, by someone who speaks it at home"
$PY $K/build.py content.json; cp human-review.html page-2.html
node ../../answer.mjs page-2.html '{"pick": {"D2": "A"}, "good": ["D1", "P-today", "W-cancel", "W-booked", "P-urgent", "W-remind", "W-urgent"],
  "say": {"P-when": "Large enough, but now I see only three. Show the whole morning", "N-rabies": "It is €48. Why did this change?"}}' > answer-2.txt
$PY $K/answer.py content.json answer-2.txt
state 3
$PY $K/answer.py content.json --did P-when "All times of the day are there, and still large." --did N-rabies "€48 again. I had used an old list when I put all prices in one file. The other five were right." --did D2 "Vets and nurses no longer see them." --see D2 R-invoices
$PY $K/build.py content.json
