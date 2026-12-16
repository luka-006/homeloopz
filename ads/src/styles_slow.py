"""Slower cuts of the three Home Loopz style ads (Luka, 16 Dec: "this is too fast").

    python3 ads/src/styles_slow.py all

Each product shot and each offer holds 2 beats (about 1.0 to 1.1 s), and redundant
product shots are dropped so every video stays under 15 s. Motion inside shots is
gentler: eased scale settles instead of spring pops, slow push-ins and drifts, no wobble.
Cuts stay hard and land on every 2nd beat. Looks and clean cutouts are unchanged
from styles_render.py, except the style B end card, which moves from yellow to cream
so the yellow band reads. Output: ads/videos-styles-slow/. The earlier style videos
in ads/videos-styles/ are not touched.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import v2_audio as audio
import v2_lib as L
import v3_render as V3
import styles_render as S

OUT = L.ADS / "videos-styles-slow"
SETTLE = 0.45  # seconds for an eased entrance to finish


def settle(t: float, delay: float = 0.0) -> float:
    """Eased 0.6 -> 1.0 over SETTLE seconds. No overshoot, and on screen from the first frame."""
    u = L.clamp((t - delay) / SETTLE, 0.0, 1.0)
    return 0.6 + 0.4 * L.ease_out(u)


def shots_a_slow():
    P = lambda img, cap, **k: dict(kind="photo", beats=2, img=img, cap=cap, **k)
    return [
        P("u2", "Five colors", fx=0.50, fy=0.47, z0=1.06, z1=1.11),
        P("ref:bands", "Light to heavy", fx=0.42, fy=0.48, z0=1.0, z1=1.02, pan=(0.22, 0.0)),
        P("u0", "Living room floor", fx=0.42, fy=0.50, z0=1.02, z1=1.07),
        P("u2", "Carry bag", fx=0.66, fy=0.42, z0=1.30, z1=1.34),
        P("u3", "Ten minutes", fx=0.48, fy=0.45, z0=1.04, z1=1.09),
        P("u5", "Stretch it", fx=0.52, fy=0.62, z0=1.10, z1=1.15),
        P("ref:kit", "Bands plus bag"),
    ] + S.OFFERS + [S.END]


def shots_bc_slow():
    return [
        dict(kind="stretch", beats=2, band=3, cap="Stretch it"),
        dict(kind="fan", beats=2, cap="Five colors"),
        dict(kind="flat", beats=2, cap="Light to heavy"),
        dict(kind="bag", beats=2, cap="Carry bag"),
        dict(kind="flat", beats=2, cap="Bands plus bag", what="kit"),
        dict(kind="stretch", beats=2, band=4, cap="Top band"),
        dict(kind="stretch", beats=2, band=0, cap="Start easy"),
    ] + S.OFFERS + [S.END]


# gentle motion: replace the spring pop, slow the stretch and remove fast wobble
S.pop = settle


def _b_shot_slow(base, shot, t, dur, idx):
    kind = shot["kind"]
    cap = shot["cap"]
    bg = S.B_BGS[cap]
    import math
    if kind == "stretch":
        S.solid(base, bg)
        p = settle(t)
        # one slow stretch that eases out and back over the shot
        amt = 0.15 + 0.55 * math.sin(min(t / max(dur, 0.01), 1) * math.pi)
        tilt = -10 if idx % 2 else 10
        im = S.sized(S.C().bands[shot["band"]], 760 * (0.92 + 0.08 * p), stretch=amt * 0.6,
                     rot=tilt + math.sin(t * 1.6) * 0.8)
        S.put(base, im, S.CX, 840)
    elif kind == "fan":
        S.solid(base, bg)
        if shot.get("what") == "row":
            p = settle(t)
            im = S.sized(S.C().row, 760 * (0.93 + 0.07 * p))
            S.put(base, im, S.CX, 850)
        else:
            S.fan(base, t, h=700, cy_pivot=1240, spread=16)
    elif kind == "flat":
        S.solid(base, bg)
        p = settle(t)
        if shot.get("what") == "kit":
            im = S.sized(S.C().kit, 500 * (0.92 + 0.08 * p))
            S.put(base, im, S.CX, 880)
        else:
            for k in range(5):
                pk = settle(t, k * 0.06)
                hk = (500 + k * 80) * (0.93 + 0.07 * pk)
                imk = S.sized(S.C().bands[k], hk)
                S.put(base, imk, S.CX - 340 + k * 170, 1230 - imk.height / 2)
    elif kind == "bag":
        S.solid(base, bg)
        p = settle(t)
        sp = S.C().bag if shot.get("what") != "stack" else S.C().stack
        im = S.sized(sp, (780 if sp is S.C().bag else 760) * (0.92 + 0.08 * p), rot=(1 - p) * 4)
        S.put(base, im, S.CX, 850)
    else:
        raise KeyError(kind)
    p = settle(t, 0.03)
    S.text(base, cap, S.CX, 1310, 112, S.contrast(bg), "black", scale=1.10 - 0.10 * p)


_orig_b_offer = S.b_offer
_orig_c_shot = S.c_shot


def b_offer_slow(base, shot, t, dur):
    # same layout, but the product only breathes a little, no rotation sway beyond the original
    _orig_b_offer(base, shot, t, dur)


def b_end_slow(base, shot, t, dur):
    """End card on cream so every band, including the yellow one, reads."""
    S.solid(base, S.CREAM)
    S.logo(base, S.CX, 290, 560)
    p = settle(t)
    im = S.sized(S.C().kit, 470 * (0.95 + 0.05 * p))
    S.put(base, im, S.CX, 780)
    S.text(base, "Starter kit $24.99", S.CX, 1100, 100, S.INK, "black")
    S.text(base, "Shop at homeloopz.com", S.CX, 1250, 84, S.RED, "black")


def a_hook_slow(base, t, dur):
    S.cover_img(base, S.C().photos["u1"], t, dur + 0.6, 0.5, 0.56, 1.02, 1.07)
    for i, (line, top) in enumerate((("No gym", 300), ("needed.", 440))):
        p = settle(t, i * 0.12)
        sc = 1.12 - 0.12 * p
        S.text(base, line, S.CX, top, 150, S.WHITE, "black", stroke=S.INK, stroke_w=11, scale=sc)


def c_shot_slow(base, shot, t, dur, idx):
    import math
    if shot["kind"] == "stretch":
        S.studio_bg(base)
        amt = 0.45 * math.sin(min(t / max(dur, 0.01), 1) * math.pi)
        S.c_product(base, S.C().bands[shot["band"]], 780, t, dur, cy=920, stretch=amt * 0.6)
        S.c_label(base, shot["cap"], t)
        return
    _orig_c_shot(base, shot, t, dur, idx)


def c_label_slow(base, s, t, top=300, size=96):
    p = L.clamp(t / 0.35, 0, 1)
    im = S.text(base, s, S.CX, top + int((1 - L.ease(p)) * 16), size, S.INK, "black", align="left", left=L.SAFE_LEFT + 8)
    rule_w = int(120 * L.ease(L.clamp(t / 0.6, 0, 1)))
    if rule_w > 4:
        S.ImageDraw.Draw(base).rectangle((L.SAFE_LEFT + 10, top + im.height + 18, L.SAFE_LEFT + 10 + rule_w, top + im.height + 28),
                                         fill=S.RED + (255,))


S.b_shot = _b_shot_slow
S.b_end = b_end_slow
S.a_hook = a_hook_slow
S.c_shot = c_shot_slow
S.c_label = c_label_slow

FILES = {
    "a": "style-a-real-life-slow-60fps.mp4",
    "b": "style-b-bold-flat-slow-60fps.mp4",
    "c": "style-c-studio-slow-60fps.mp4",
}
S.STYLES["a"]["shots"] = shots_a_slow
S.STYLES["b"]["shots"] = shots_bc_slow
def shots_c_slow():
    # C's beat is slower (0.545 s), so one more redundant single-band shot goes
    return [s for s in shots_bc_slow() if s.get("cap") != "Start easy"]


S.STYLES["c"]["shots"] = shots_c_slow
for k, f in FILES.items():
    S.STYLES[k]["file"] = f
S.OUT = OUT


def render(style):
    return S.render(style, preview=False)


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else "all"
    for s in (["a", "b", "c"] if arg == "all" else [arg]):
        render(s)


if __name__ == "__main__":
    main()
