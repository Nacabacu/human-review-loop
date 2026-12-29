"""Writes content.json for one version of the noodle bar: python3 make.py 1   or   python3 make.py 2
A small script like this is worth it when a page has many things, or is made more than once."""
import json, sys
from pathlib import Path
v = int(sys.argv[1]) if len(sys.argv) > 1 else 2
shot = lambda size, name: f"shots/{size}/{name}.png"

decide = []
if v == 1: decide.append({"id": "D1", "name": "When do we ask for the phone number?", "text": "Now: at the start, as part of an account with name, email and password.",
    "options": {"A": "At the start, with an account", "B": "At payment, as one field", "C": "Never. The number on the screen is enough"}, "advice": "B", "why": "We only need it to say that the bowl is ready. An account costs three fields before anyone has eaten."})
decide.append({"id": "D2", "name": "Where does the bowl go on a computer?", "text": "The phone looks the same either way.",
    "options": {"A": {"text": "At the side, large and cut off", "pic": shot("desktop", "home-side")}, "B": {"text": "Below, with the words in the middle", "pic": shot("desktop", "home-middle")}}, "advice": "A", "why": "The headline can be larger, and the egg stays in the picture."})
if v == 2: decide.append({"id": "D3", "name": "What happens when a bowl sells out while it is in a basket?", "text": "Now: nothing. The person pays for a bowl that does not exist.",
    "options": {"A": "Say so in the basket and offer the nearest bowl", "B": "Keep one bowl for each open basket, for 10 minutes"}, "advice": "A", "why": "With B, a full basket that nobody pays for blocks the kitchen at its busiest hour."})

pages = [("home", "phone", "Home, phone", "The first thing people see."), ("home", "desktop", "Home, computer", "The first thing people see."), ("menu", "phone", "Menu, phone", "Six bowls. One is sold out."), ("menu", "desktop", "Menu, computer", "Six bowls. One is sold out."),
    ("bowl", "phone", "One bowl, phone", "Noodles, how hot, and what else goes in."), ("basket", "phone", "Basket, phone", "Two bowls and the time to pick them up."), ("pay", "phone", "Payment, phone", "The last step before cooking starts."), ("ready", "phone", "Your number, phone", "What people show at the counter.")]
states = [("declined", "Card declined", "Nothing was paid, and the bowls are kept."), ("closed", "Kitchen closed", "Before 18:00 and after 3:00.")]
thing = lambda i, name, text, pic, **k: {"id": i, "name": name, "text": text, "tick": True, "pics": [pic], **k}

words = [("choose", "Choose a bowl", "เลือกก๋วยเตี๋ยว"), ("add", "Add to basket", "หยิบใส่รถเข็น" if v == 1 else "ใส่ตะกร้า"), ("pay", "Go to payment", "ไปชำระเงิน"), ("counter", "Pay at the counter", "จ่ายที่ร้าน"), ("sold", "Sold out", "หมดแล้ว"), ("no", "The bank said no to this card", "ธนาคารไม่อนุมัติบัตรนี้"), ("ready", "Show this number at the counter", "แสดงหมายเลขนี้ที่เคาน์เตอร์")]
if v == 2: words.append(("closes", "Kitchen closes at 3:00", "ครัวปิดตี 3"))

step = lambda i, name, text, pic, *to, kind="step": {"id": "F-" + i, "name": name, "text": text, "kind": kind, "next": [{"to": "F-" + t, "label": l} for t, l in to], **({"pics": [shot("phone", pic)]} if pic else {})}
flow = [step("home", "Open the page", "No account is needed to look.", "home", ("menu", ""), ("closed", "Kitchen closed"), kind="start"), step("menu", "Choose a bowl", "Sold out bowls stay in the list, in gray.", "menu", ("bowl", "")), step("bowl", "Make it yours", "Noodles, how hot, and more.", "bowl", ("basket", "")),
    step("basket", "Check the basket", "Shows when the bowls are ready.", "basket", ("pay", "Go on"), ("menu", "Another bowl")), step("pay", "Pay", "Card, or money at the counter." if v == 2 else "An account comes first.", "pay", ("ready", "Paid"), ("declined", "Declined")), step("ready", "Show the number", "47, and the time.", "ready", kind="end"),
    step("declined", "Card declined", "The bowls are kept until 1:20.", "declined", ("pay", "Try again"), ("ready", "Pay at counter")), step("closed", "Kitchen closed", "Order now for the evening.", "closed", ("menu", "For tonight"))]

numbers = [("open", "Open", "18:00 to 3:00"), ("last", "Last order", "2:40"), ("wait", "Time until a bowl is ready", "12 minutes"), ("most", "Most bowls in one order", "8"), ("keep", "How long a basket is kept after a declined card", "7 minutes")]
Path(__file__).with_name("content.json").write_text(json.dumps({"project": "Red Stool Noodles", "id": "example-noodles", "lang2": "th", "theme": {"accent": "#c22534", "mode": "light"}, "parts": [
    {"id": "decide", "name": "Decide", "group": "Your turn", "say": "Questions only you can answer.", "items": decide},
    {"id": "pages", "name": "Pages", "group": "Your turn", "say": "Every page. Tick what is good, comment on the rest.", "layout": "grid", "items": [thing(f"P-{p}-{s}", n, t, shot(s, p), tags=[s]) for p, s, n, t in pages]},
    {"id": "states", "name": "When something goes wrong", "group": "Your turn", "say": "Pages that nobody hopes to see.", "layout": "grid", "items": [thing("S-" + p, n, t, shot("phone", p)) for p, n, t in states]},
    {"id": "words", "name": "Words", "group": "Your turn", "say": "I wrote the Thai myself, so please read it.", "cols": ["Where", "English", "ไทย"], "colLangs": ["en", "en", "th"], "items": [{"id": "W-" + k, "cells": ["Button" if k not in ("sold", "no", "ready", "closes") else "Text", en, th], "tick": True} for k, en, th in words]},
    {"id": "flow", "name": "From hungry to eating", "group": "To look up", "say": "The whole way, with the ways back.", "flow": True, "items": flow},
    {"id": "numbers", "name": "Numbers", "group": "To look up", "say": "Every rule with a number.", "cols": ["Rule", "Now"], "items": [{"id": "N-" + k, "cells": [a, b]} for k, a, b in numbers]}]}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
