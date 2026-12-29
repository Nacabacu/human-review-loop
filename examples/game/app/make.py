"""Makes the small pictures and sounds of the example game. python3 make.py"""
import math, struct, wave
from pathlib import Path
O = Path(__file__).parent / "art"; O.mkdir(exist_ok=True)
C = {"frog": ("#5c9e52", "#dff0b8"), "newt": ("#d2773c", "#ffe3b0"), "heron": ("#6d86a8", "#eef3fa"), "beetle": ("#6a4c93", "#e6d6f5")}
def body(k, a, b, new):
    eyes = '<circle cx="82" cy="78" r="17" fill="#fff"/><circle cx="118" cy="78" r="17" fill="#fff"/><circle cx="85" cy="80" r="8" fill="#1b2430"/><circle cx="115" cy="80" r="8" fill="#1b2430"/>'
    if not new: return f'<circle cx="100" cy="108" r="58" fill="{a}"/>{eyes}'
    extra = {"frog": f'<path d="M40 150q-18 28 12 30l22-22zM160 150q18 28-12 30l-22-22z" fill="{a}"/><circle cx="78" cy="66" r="24" fill="{a}"/><circle cx="122" cy="66" r="24" fill="{a}"/>',
             "newt": f'<path d="M150 130q50 10 34-44-2 34-40 22z" fill="{a}"/><path d="M100 40l10 18H90zM74 48l12 14-18 4zM126 48l6 18-18-4z" fill="{a}"/>',
             "heron": f'<path d="M100 96l70 14-70 10z" fill="#e0a530"/><path d="M84 160v28M116 160v28" stroke="#e0a530" stroke-width="7"/>',
             "beetle": f'<path d="M80 52Q70 26 54 26M120 52q10-26 26-26" stroke="{a}" stroke-width="7" fill="none"/><path d="M46 100L26 90M44 122l-22 4M154 100l20-10M156 122l22 4" stroke="{a}" stroke-width="7"/>'}[k]
    return f'<ellipse cx="100" cy="186" rx="60" ry="8" fill="#0002"/>{extra}<ellipse cx="100" cy="112" rx="60" ry="56" fill="{a}"/><ellipse cx="100" cy="130" rx="36" ry="32" fill="{b}"/>{eyes}<path d="M86 104q14 12 28 0" stroke="#1b2430" stroke-width="4" fill="none" stroke-linecap="round"/>'
for k, (a, b) in C.items():
    for name, new in (("new", True), *((("old", False),) if k != "beetle" else ())): (O / f"{k}-{name}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><rect width="200" height="200" fill="{b if new else "#e8e8e8"}"/>{body(k, a, b, new)}</svg>')
def tone(name, notes, step=.12):
    s = b"".join(struct.pack("<h", int(9000 * math.sin(2 * math.pi * f * t / 22050) * (1 - t / (22050 * step)))) for f in notes for t in range(int(22050 * step)))
    with wave.open(str(O / name), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050); w.writeframes(s)
tone("hop.wav", [420, 640]); tone("splash.wav", [300, 180, 120]); tone("win.wav", [523, 659, 784, 1047]); tone("pond-song.wav", [392, 440, 523, 440, 392, 330, 392, 294], .28)
