"""Render the v3 Home Loopz Meta videos at a native 60 fps.

    python3 ads/src/v3_render.py preview
    python3 ads/src/v3_render.py all
    python3 ads/src/v3_render.py 1

Cuts are hard and land on the beat. Products are cutouts, with no card behind them.
Output is ads/videos-v3/. This does not write ads/videos-v2/.
"""
from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import v2_audio as audio
import v2_lib as L

OUT = L.ADS / "videos-v3"
HIT = 0.46  # the hook snap lands on this video time, which is a musical downbeat

LEVELS = [
    (0, "X-Light 5 to 10 lb"),
    (1, "Light 10 to 15 lb"),
    (2, "Medium 15 to 20 lb"),
    (3, "Heavy 20 to 30 lb"),
    (4, "X-Heavy 30 to 40 lb"),
]

KITS = [
    ("starter", "Starter", "$24.99"),
    ("duo", "Duo", "$39.99"),
    ("grip", "Grip & Loop", "$34.99"),
    ("full", "Full Home Kit", "$54.99"),
]


def shots_v1():
    return [
        dict(kind="photo", beats=1, img="u0", cap="Living room floor", fx=0.42, fy=0.40, z0=1.02, z1=1.14),
        dict(kind="stretch", beats=1, band=3, cap="Stretch it"),
        dict(kind="photo", beats=1, img="u5", cap="Light to heavy", fx=0.55, fy=0.46, z0=1.04, z1=1.14),
        dict(kind="fan", beats=1, cap="Five colors"),
        dict(kind="photo", beats=1, img="u1", cap="Around the room", fx=0.50, fy=0.58, z0=1.02, z1=1.12),
        dict(kind="bag", beats=1, cap="Carry bag"),
        dict(kind="photo", beats=1, img="u3", cap="Ten minutes", fx=0.48, fy=0.42, z0=1.04, z1=1.15),
        dict(kind="photo", beats=1, img="u2", cap="Open the bag", fx=0.52, fy=0.46, z0=1.02, z1=1.12),
        dict(kind="stretch", beats=1, band=4, cap="Top band"),
        dict(kind="photo", beats=1, img="u0", cap="On the floor", fx=0.38, fy=0.36, z0=1.08, z1=1.17),
        dict(kind="stretch", beats=1, band=0, cap="Start easy"),
        dict(kind="offer", beats=2, cap="Free US shipping"),
        dict(kind="offer", beats=2, cap="30-day returns"),
        dict(kind="offer", beats=2, cap="30-day plan included"),
        dict(kind="end", beats=0, lines=("Starter kit $24.99", "Shop at homeloopz.com"), product="starter"),
    ]


def shots_v2():
    seq = [dict(kind="level", beats=1, band=i, cap=cap) for i, cap in LEVELS]
    seq += [
        dict(kind="offer", beats=1, cap="Ranges are approximate"),
        dict(kind="photo", beats=2, img="u1", cap="Heavy 20 to 30 lb", fx=0.50, fy=0.62, z0=1.06, z1=1.16),
        dict(kind="stretch", beats=1, band=3, cap="Go one up"),
        dict(kind="photo", beats=1, img="u5", cap="Medium 15 to 20 lb", fx=0.52, fy=0.50, z0=1.05, z1=1.15),
        dict(kind="fan", beats=1, cap="Five levels"),
        dict(kind="offer", beats=2, cap="Free US shipping"),
        dict(kind="offer", beats=2, cap="30-day returns"),
        dict(kind="offer", beats=2, cap="30-day plan included"),
        dict(kind="end", beats=0, lines=("Starter kit $24.99", "Shop at homeloopz.com"), product="starter"),
    ]
    return seq


def shots_v3():
    seq = [dict(kind="flat", beats=1, cap="Five bands")]
    for key, name, price in KITS:
        seq.append(dict(kind="kit", beats=2, key=key, name=name, price=price))
    seq += [
        dict(kind="grip", beats=1, cap="Adjustable grip"),
        dict(kind="offer", beats=2, cap="Free US shipping"),
        dict(kind="offer", beats=2, cap="30-day returns"),
        dict(kind="offer", beats=2, cap="30-day plan included"),
        # The price line and the CTA together are 7 words, so the end card
        # shows the CTA first, then holds the price. Both sit with the logo.
        dict(kind="end", beats=0, lines=("Four kits from $24.99",),
             cta="Shop at homeloopz.com", cta_beats=2, product="full"),
    ]
    return seq


VIDEOS = {
    "1": dict(
        file="video-01-no-gym-60fps.mp4",
        music=L.ADS / "audio" / "motivating-mornings.mp3",
        title="Motivating Mornings",
        artist="Ahjay Stelino",
        page="https://mixkit.co/free-stock-music/tag/motivational/",
        mp3="https://assets.mixkit.co/music/33/33.mp3",
        hook="v1",
        shots=shots_v1,
        hook_steps=2,
    ),
    "2": dict(
        file="video-02-five-levels-60fps.mp4",
        music=L.ADS / "audio" / "sounds-good.mp3",
        title="Sounds Good",
        artist="Michael Ramir C.",
        page="https://mixkit.co/free-stock-music/funk/",
        mp3="https://assets.mixkit.co/music/1077/1077.mp3",
        hook="v2",
        shots=shots_v2,
        hook_steps=2,
    ),
    "3": dict(
        file="video-03-kits-60fps.mp4",
        music=L.ADS / "audio" / "pop-04.mp3",
        title="Pop 04",
        artist="Grigoriy Nuzhny",
        page="https://mixkit.co/free-stock-music/funk/",
        mp3="https://assets.mixkit.co/music/696/696.mp3",
        hook="v3",
        shots=shots_v3,
        hook_steps=2,
    ),
}


def on_screen_words(shot, local_t: float, iv: float) -> list[str]:
    kind = shot["kind"]
    if kind == "hook":
        return {"v1": ["No gym", "needed."], "v2": ["Too easy?", "Go one up."], "v3": ["What's in", "the box?"]}[shot["hook"]]
    if kind == "kit":
        if local_t < iv * 0.96:
            return [shot["name"]]
        return [f"{shot['name']} {shot['price']}"]
    if kind == "end":
        if shot.get("cta") and local_t < shot.get("cta_for", 0):
            return [shot["cta"]]
        return list(shot["lines"])
    if kind in ("photo", "stretch", "fan", "bag", "offer", "level", "grip", "flat", "cta"):
        return [shot["cap"]]
    raise KeyError(kind)


def audit_words(shot, iv: float) -> None:
    if shot["kind"] == "end" and shot.get("cta"):
        shot = {**shot, "cta_for": shot.get("cta_beats", 0) * iv}
    times = [0.0, iv * 0.5, max(iv * max(shot.get("beats", 0), 1) - 0.02, 0)]
    if shot["kind"] == "kit":
        times += [iv * 0.5, iv + 0.05]
    if shot["kind"] == "end" and shot.get("cta"):
        times += [shot["cta_for"] + 0.05]
    for t in times:
        text = " ".join(on_screen_words(shot, t, iv))
        n = len(L.words(text))
        if n > 6:
            raise RuntimeError(f"more than 6 words ({n}): {text}")


# ---------- drawing ----------

def _hook_p(t: float) -> float:
    return L.spring(t + 0.05, k=5.2, d=3.2)


def _headline(base, lines, t, size=118, gap=52):
    y = 360
    drawn = []
    for i, line in enumerate(lines):
        p = L.clamp(_hook_p(t - i * 0.03), 0, 1.22)
        im = L.text_image(line, size, L.INK, "black")
        sx = 0.82 + 0.20 * min(p, 1.08)
        im2 = im.resize((max(1, int(im.width * sx)), im.height), Image.Resampling.BILINEAR)
        slide = (1 - min(p, 1)) * 22
        x = int(L.CX + slide - im2.width / 2)
        x = int(L.clamp(x, L.SAFE_LEFT, L.SAFE_RIGHT - im2.width))
        L.blit(base, im2, x, y, check=True)
        drawn.append((x, y, im2))
        y += im2.height + gap
    return drawn


def fill_ink(base) -> None:
    ImageDraw.Draw(base).rectangle((0, 0, L.W, L.H), fill=L.INK + (255,))


def _sized_band(sprite: Image.Image, target_h: int, amount: float = 0.0) -> Image.Image:
    """Uniform scale. amount lengthens the real band without a mesh warp."""
    w, h = sprite.size
    nh = max(1, int(target_h * (1 + 0.22 * amount)))
    nw = max(1, int(nh * (w / float(h)) * (1 - 0.10 * amount)))
    return sprite.resize((nw, nh), Image.Resampling.BILINEAR)


def draw_hook_v1(base, t, dur, ctx):
    L.fill_yellow(base)
    lines = _headline(base, ["No gym", "needed."], t, 120, gap=56)
    # red band grows under the first line and is full width on the downbeat
    _x, y, im = lines[0]
    p = L.clamp(_hook_p(t), 0.0, 1.16)
    w = im.width * min(p * 1.15, 1.08)
    sag = math.sin(t * 22) * math.exp(-max(t - HIT, 0) * 7) * 18
    yb = y + im.height + 18
    L.elastic_line(base, L.CX - w / 2, L.CX + w / 2, yb, thick=22, sag=sag)
    _fan(base, t, scale=1.35, cy=1080, travel=160)


def draw_hook_v2(base, t, dur, ctx):
    L.fill_yellow(base)
    _headline(base, ["Too easy?", "Go one up."], t, 108)
    # the real red band is already stretching on frame 0 and peaks on the beat
    if t <= HIT:
        amount = 0.15 + 0.85 * math.sin(math.pi * L.clamp(t / max(HIT, 0.01), 0, 1))
    else:
        amount = 0.45 + 0.2 * math.sin((t - HIT) * 8) * math.exp(-(t - HIT) * 2.4)
    sp = _sized_band(L.assets().bands[3], 640, amount)
    bob = math.sin(t * 3.1) * 8
    L.paste_center(base, sp, L.CX, 1120 + bob, 1.0, rot=math.sin(t * 2.4) * 2.2)


def draw_hook_v3(base, t, dur, ctx):
    # full-bleed unboxing from the first frame, already zooming
    z1 = 1.16
    z = z1 - 0.08 * L.ease(min(t / 0.6, 1.0))
    # reuse cover's push by faking a short dur so the zoom moves fast, then keep drifting
    L.cover(base, "u2", t, max(dur, 0.01), fx=0.50, fy=0.48, z0=z, z1=max(z - 0.001, 1.02))
    y = 340
    for i, line in enumerate(["What's in", "the box?"]):
        p = L.clamp(_hook_p(t - i * 0.03), 0, 1.2)
        pop = 0.86 + 0.14 * min(p, 1.05)
        # chip at a scaled size: draw chip then we rely on chip() which checks the zone
        top = y + int((1 - min(p, 1)) * 16)
        L.chip(base, line, L.CX, top, size=int(92 * pop))
        y = top + 150


def _fan(base, t, scale=1.0, cy=1040, travel=320):
    n = 5
    for i in range(n):
        p = L.clamp(L.spring(t + 0.06 - i * 0.018, k=5.4, d=3.4), 0, 1.25)
        sprite = L.band_body(i)
        slot = L.CX - 250 + i * 125
        x = slot + (1 - min(p, 1)) * (-travel) + max(p - 1, 0) * 24
        rot = (1 - min(p, 1)) * (-16 + i * 2) + math.sin(t * 2.6 + i) * 2.4
        sc = (340 * scale) / sprite.height * (0.92 + 0.08 * math.sin(t * 2.1 + i))
        L.paste_center(base, sprite, x, cy + math.sin(t * 2.4 + i) * 8, sc, rot)


def draw_photo(base, t, dur, shot):
    L.cover(base, shot["img"], t, dur, fx=shot.get("fx", 0.5), fy=shot.get("fy", 0.45),
            z0=shot.get("z0", 1.02), z1=shot.get("z1", 1.14))
    p = L.ease_out(t * 10)
    top = 1210 + int((1 - p) * 22)
    L.chip(base, shot["cap"], L.CX, top, size=80)


def draw_stretch(base, t, dur, shot):
    L.fill_yellow(base)
    # already moving on the first frame, and still moving on the last
    amount = 0.28 + 0.22 * math.sin(t * 3.6 + 0.4)
    sp = _sized_band(L.assets().bands[shot["band"]], 740, amount)
    x = L.CX + 16 * math.sin(t * 2.2 + 0.8)
    L.paste_center(base, sp, x, 770 + 8 * math.sin(t * 1.8), 1.0, rot=2.2 * math.sin(t * 2.4))
    L.chip(base, shot["cap"], L.CX, 1240, size=80)


def draw_fan(base, t, dur, shot):
    # Ink, not yellow: the Medium band is yellow and would disappear on yellow.
    fill_ink(base)
    _fan(base, t + 0.2, scale=1.15, cy=860, travel=80)
    L.chip(base, shot["cap"], L.CX, 1220, size=84)


def _flat_stack(base, t, cx, cy, band_h=200, gap=78):
    """Five real bands turned flat. No plate behind them."""
    for i in range(5):
        sp = _sized_band(L.band_body(i), band_h).rotate(90, expand=True, resample=Image.Resampling.BICUBIC)
        y = cy + (i - 2) * gap + math.sin(t * 2.2 + i) * 3
        x = cx + math.sin(t * 1.7 + i * 0.4) * 4
        L.paste_center(base, sp, x, y, 1.0, rot=0, shadow=True)


def draw_bag(base, t, dur, shot):
    fill_ink(base)
    bag = L.assets().bag
    L.paste_center(base, bag, L.CX + 190 + math.sin(t * 1.4) * 8, 800, 480 / bag.height,
                   rot=-2 + math.sin(t * 1.6) * 1.2)
    _flat_stack(base, t, L.CX - 180, 800, band_h=230, gap=86)
    p = L.ease_out(t * 10)
    L.chip(base, shot["cap"], L.CX, 1248 + int((1 - p) * 12), size=80)


def draw_level(base, t, dur, shot):
    # The Medium band is yellow. On the yellow field it vanishes, so that shot is ink.
    if shot["band"] == 2:
        fill_ink(base)
    else:
        L.fill_yellow(base)
    amount = 0.16 + 0.14 * math.sin(t * 3.2 + shot["band"])
    sp = _sized_band(L.assets().bands[shot["band"]], 700, amount)
    x = L.CX + 20 * math.sin(t * 2.0 + 0.5)
    y = 740 + 10 * math.sin(t * 1.6 + 0.2)
    L.paste_center(base, sp, x, y, 1.0, rot=2.0 * math.sin(t * 1.9))
    L.chip(base, shot["cap"], L.CX, 1248, size=68)


def draw_flat(base, t, dur, shot):
    fill_ink(base)
    for i in range(5):
        sp = _sized_band(L.band_body(i), 520, 0.05 * math.sin(t * 3 + i))
        x = L.CX - 280 + i * 140 + math.sin(t * 2.4 + i) * 5
        slide = (1 - L.ease_out(min(t * 8 + i * 0.15, 1))) * 70
        L.paste_center(base, sp, x - slide, 800, 1.0, rot=math.sin(t * 2 + i) * 2)
    p = L.ease_out(t * 10)
    L.chip(base, shot["cap"], L.CX, 1248 + int((1 - p) * 12), size=80)


def draw_kit(base, t, dur, shot, iv):
    # Ink field: the kit includes a yellow band, which disappears on yellow.
    fill_ink(base)
    kit = L.assets().kit_cuts[shot["key"]]
    # Most of the arrival is in the first 8 frames, then a drift that never stops.
    arrive = 1.06 - 0.06 * L.ease(min(t / 0.13, 1.0))
    breathe = 1.0 + 0.02 * math.sin(t * 1.15 + 0.4)
    x = L.CX + 10 * math.sin(t * 1.55 + 0.3)
    y = 740 + 8 * math.sin(t * 1.2 + 0.9)
    L.paste_center(base, kit, x, y, (620 / kit.width) * arrive * breathe, rot=1.2 * math.sin(t * 1.4))
    show_price = t >= iv * 0.96
    label = f"{shot['name']} {shot['price']}" if show_price else shot["name"]
    L.chip(base, label, L.CX, 1224, size=72)


def draw_grip(base, t, dur, shot):
    L.fill_yellow(base)
    amount = 0.2 + 0.18 * math.sin(t * 4.2 + 0.6)
    sp = L.warp_grip(amount)
    x = L.CX + 12 * math.sin(t * 1.8 + 0.2)
    y = 780 + 8 * math.sin(t * 1.4)
    L.paste_center(base, sp, x, y, 640 / sp.height, rot=2 * math.sin(t * 1.6))
    L.chip(base, shot["cap"], L.CX, 1240, size=76)


def _end_products(base, t, dur, kind: str) -> None:
    """Cutouts only, so the printed level names are not a second caption."""
    z = 1.0 + 0.04 * L.ease(t / max(dur, 0.01))
    bob = math.sin(t * 1.5) * 4
    if kind == "full":
        _flat_stack(base, t, L.CX - 200, 760 + bob, band_h=200, gap=78)
        bag, grip, rope = L.assets().bag, L.assets().grip, L.assets().rope
        L.paste_center(base, grip, L.CX + 160, 640 + bob, (210 / grip.height) * z, rot=6, shadow=False)
        L.paste_center(base, rope, L.CX + 200, 900 + bob, (180 / rope.height) * z, rot=0, shadow=False)
        return
    bag = L.assets().bag
    L.paste_center(base, bag, L.CX + 180, 760 + bob, (400 / bag.height) * z, rot=-2, shadow=True)
    _flat_stack(base, t, L.CX - 190, 760 + bob, band_h=210, gap=80)


def draw_offer(base, t, dur, shot):
    L.fill_yellow(base)
    L.logo(base, L.CX, 300, width=460)
    amount = 0.22 + 0.12 * math.sin(t * 3.3 + 0.5)
    sp = _sized_band(L.assets().bands[3], 500, amount)
    x = L.CX + 14 * math.sin(t * 1.9)
    L.paste_center(base, sp, x, 760 + 6 * math.sin(t * 1.5), 1.0, rot=2 * math.sin(t * 2.1))
    L.chip(base, shot["cap"], L.CX, 1160, size=72)


def draw_cta(base, t, dur, shot):
    L.fill_yellow(base)
    L.logo(base, L.CX, 320, width=500)
    p = L.clamp(L.spring(t + 0.04, k=6, d=3.6), 0, 1.15)
    sc = 0.9 + 0.1 * min(p, 1)
    L.chip(base, shot["cap"], L.CX, 640, size=int(64 * (0.94 + 0.06 * sc)))
    # four kit thumbs so the range of the offer stays visible
    keys = ["starter", "duo", "grip", "full"]
    for i, k in enumerate(keys):
        im = L.assets().kit_cuts[k]
        x = L.CX - 270 + i * 180 + math.sin(t * 2 + i) * 4
        L.paste_center(base, im, x, 1040, 150 / im.width, rot=0, shadow=False)


def draw_end(base, t, dur, shot):
    # Ink, so the yellow band in the set is actually visible. No card behind it.
    fill_ink(base)
    L.logo(base, L.CX, 280, width=480, white=True)
    _end_products(base, t, dur, shot["product"])
    switch = shot.get("cta_for", 0)
    if shot.get("cta") and t < switch:
        lines = (shot["cta"],)
    else:
        lines = shot["lines"]
    y = 1120
    for i, line in enumerate(lines):
        L.chip(base, line, L.CX, y, size=64 if i else 72)
        y += 130


def draw_shot(base, shot, t, dur, ctx):
    kind = shot["kind"]
    if kind == "hook":
        {"v1": draw_hook_v1, "v2": draw_hook_v2, "v3": draw_hook_v3}[shot["hook"]](base, t, dur, ctx)
    elif kind == "photo":
        draw_photo(base, t, dur, shot)
    elif kind == "stretch":
        draw_stretch(base, t, dur, shot)
    elif kind == "fan":
        draw_fan(base, t, dur, shot)
    elif kind == "bag":
        draw_bag(base, t, dur, shot)
    elif kind == "level":
        draw_level(base, t, dur, shot)
    elif kind == "flat":
        draw_flat(base, t, dur, shot)
    elif kind == "kit":
        draw_kit(base, t, dur, shot, ctx["iv"])
    elif kind == "grip":
        draw_grip(base, t, dur, shot)
    elif kind == "offer":
        draw_offer(base, t, dur, shot)
    elif kind == "cta":
        draw_cta(base, t, dur, shot)
    elif kind == "end":
        draw_end(base, t, dur, shot)
    else:
        raise KeyError(kind)


def red_streak(base, local_t: float) -> None:
    if not (0.0 <= local_t <= 0.14):
        return
    p = L.ease(local_t / 0.14)
    x = int(-280 + p * (L.W + 560))
    overlay = Image.new("RGBA", (L.W, L.H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    d.rounded_rectangle((x, 0, x + 70, L.H), radius=30, fill=L.RED + (230,))
    base.alpha_composite(overlay)


# ---------- timeline ----------

def build_timeline(spec: dict, y: np.ndarray, tempo: float, times: np.ndarray):
    down_i = audio.choose_downbeat(y, times, need_s=16)
    down_t = float(times[down_i])
    # shift so this downbeat falls at HIT in the video
    video_beats = times - down_t + HIT
    # beats at or after the hit
    idx = [i for i, b in enumerate(video_beats) if b >= HIT - 0.03]
    if len(idx) < 40:
        raise RuntimeError("not enough beats after the chosen downbeat")
    i0 = idx[0]
    hook_steps = spec["hook_steps"]
    hook_end_i = i0 + hook_steps
    shots = spec["shots"]()
    for s in shots:
        audit_words(s, float(np.median(np.diff(video_beats[i0:i0 + 12]))))
    # Equal-spaced grid fit (video-shotcraft): beat_track's times are the data,
    # the tempo scalar is not. Cuts use the fitted grid, anchored so beat 0 is HIT.
    sample = np.asarray(video_beats[i0:i0 + 24], dtype=float)
    idx = np.arange(len(sample))
    (T, t0), *_ = np.linalg.lstsq(np.vstack([idx, np.ones_like(idx)]).T, sample, rcond=None)
    grid = HIT + np.arange(0, 80) * float(T)
    residual = sample - (t0 + idx * float(T))
    iv = float(T)
    video_beats = grid
    # hook_end_i was an index into the detected list. On the grid, beat 0 is HIT.
    hook_end_i = hook_steps
    segs = [dict(kind="hook", hook=spec["hook"], start=0.0, end=float(video_beats[hook_end_i]), beats=hook_steps)]
    cursor = hook_end_i
    for shot in shots:
        if shot["kind"] == "end":
            start = float(video_beats[cursor])
            cta_for = shot.get("cta_beats", 0) * iv if shot.get("cta") else 0.0
            # the closing line holds at least 2.25 s, and the cut lands on a beat
            j = cursor
            while j < len(video_beats) - 1 and float(video_beats[j]) < start + cta_for + 2.25:
                j += 1
            end = float(video_beats[j])
            segs.append({**shot, "start": start, "end": end, "cta_for": cta_for})
            cursor = j
            break
        n = shot["beats"]
        start = float(video_beats[cursor])
        end = float(video_beats[cursor + n])
        segs.append({**shot, "start": start, "end": end})
        cursor += n
    duration = segs[-1]["end"]
    if not (10.0 <= duration <= 15.0):
        raise RuntimeError(f"duration {duration:.2f}s is outside 10 to 15 s")
    if segs[-1]["end"] - segs[-1]["start"] < 2.0:
        raise RuntimeError("end card is shorter than 2 s")
    # The hook keeps moving the whole time, so it can run a little past 1.5 s.
    # Every later shot stays under 1.5 s. The end card is the one allowed hold.
    for s in segs[:-1]:
        limit = 2.2 if s["kind"] == "hook" else 1.5
        if s["end"] - s["start"] > limit:
            raise RuntimeError(f"segment {s['kind']} is {s['end']-s['start']:.2f}s")
    events = [(HIT, "snap"), (0.02, "whoosh")]
    for s in segs[1:]:
        events.append((max(0.0, s["start"] - 0.03), "whoosh"))
        if s["kind"] in ("stretch",):
            events.append((s["start"] + 0.02, "snap"))
        if s["kind"] in ("level", "offer", "kit", "end", "cta", "flat", "grip"):
            events.append((s["start"] + 0.03, "tick"))
        if s["kind"] == "kit":
            events.append((s["start"] + iv, "tick"))
    beat_map = [round(float(b), 4) for b in video_beats if 0 <= b <= duration + 0.01]
    cuts = [s["start"] for s in segs[1:]]
    # Frame the cut lands on, versus the frame of that grid beat. 60 fps, so half a frame is 8.3 ms.
    cut_err = []
    for c in cuts:
        rendered = round(c * L.FPS) / L.FPS
        cut_err.append((rendered - c) * L.FPS)
    return dict(segs=segs, duration=duration, t0=down_t - HIT, iv=iv, tempo=60.0 / iv,
                events=events, beat_map=beat_map, downbeat_in_track=down_t,
                grid_residual_ms=float(np.max(np.abs(residual)) * 1000),
                cut_frame_err=cut_err)


def render_frame(segs, t: float, ctx) -> Image.Image:
    i = len(segs) - 1
    for k, s in enumerate(segs):
        if s["start"] <= t < s["end"]:
            i = k
            break
    seg = segs[i]
    local = t - seg["start"]
    dur = seg["end"] - seg["start"]
    cur = L.new_canvas()
    draw_shot(cur, seg, local, dur, ctx)
    # Hard cut. The shot on each side is already moving, so the cut is on motion.
    return cur


def seg_at(segs, t):
    for s in segs:
        if s["start"] <= t < s["end"]:
            return s
    return segs[-1]


# ---------- encode ----------

def encode(path: Path, wav: Path, n_frames: int, paint) -> None:
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{L.W}x{L.H}", "-r", str(L.FPS), "-i", "-",
        "-i", str(wav),
        "-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p", "-r", str(L.FPS),
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-shortest", "-movflags", "+faststart",
        str(path),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    assert proc.stdin
    try:
        for i in range(n_frames):
            t = i / L.FPS
            frame = L.to_rgb(paint(t))
            proc.stdin.write(frame.tobytes())
            if i % L.FPS == 0:
                print(f"  {path.name} {i/L.FPS:.1f}s / {n_frames/L.FPS:.1f}s", flush=True)
    finally:
        proc.stdin.close()
        code = proc.wait()
    if code != 0:
        raise RuntimeError(f"ffmpeg exited {code}")


def _inside(seg, frac: float) -> float:
    """A time strictly inside the shot, at least two frames from either cut."""
    pad = 2 / L.FPS
    span = seg["end"] - seg["start"]
    t = seg["start"] + span * frac
    return max(seg["start"] + pad, min(seg["end"] - pad, t))


def save_stills(stem: str, segs, ctx, duration: float) -> None:
    frames = OUT / "frames"
    frames.mkdir(parents=True, exist_ok=True)
    mid = seg_at(segs, duration * 0.45)
    # For video 3 the end card opens on the CTA, then holds the price. The still is the hold.
    end_frac = 0.72 if segs[-1].get("cta_for") else 0.55
    picks = (("hook", _inside(segs[0], 0.62)),
             ("middle", _inside(mid, 0.5)),
             ("end", _inside(segs[-1], end_frac)))
    for name, t in picks:
        im = L.to_rgb(render_frame(segs, t, ctx))
        im.save(frames / f"{stem}-{name}.jpg", quality=90)


def render_one(key: str, preview: bool = False) -> dict:
    spec = VIDEOS[key]
    print(f"\n=== video {key} {spec['title']} ===", flush=True)
    y = audio.load_mono(spec["music"])
    tempo, times = audio.detect_beats(y)
    tl = build_timeline(spec, y, tempo, times)
    print(f"  bpm {tl['tempo']:.2f}  iv {tl['iv']*1000:.0f} ms  "
          f"track downbeat {tl['downbeat_in_track']:.2f}s  video {tl['duration']:.2f}s")
    for s in tl["segs"]:
        words = " ".join(on_screen_words(s, 0.0, tl["iv"]))
        print(f"  {s['start']:6.2f}-{s['end']:6.2f}  {s['end']-s['start']:4.2f}s  {s['kind']:8}  {words}")
    ctx = {"iv": tl["iv"], "hit": HIT}
    if preview:
        dest = Path("/tmp/hl-preview") / key
        dest.mkdir(parents=True, exist_ok=True)
        times_to_grab = [0.0, HIT]
        for s in tl["segs"]:
            times_to_grab.append(min(s["start"] + 0.08, s["end"] - 0.04))
            times_to_grab.append((s["start"] + s["end"]) / 2)
        times_to_grab.append(tl["duration"] - 1 / L.FPS)
        for n, t in enumerate(times_to_grab):
            im = render_frame(tl["segs"], max(t, 0), ctx)
            rgb = L.to_rgb(im)
            rgb.save(dest / f"{n:02d}_{t:05.2f}.jpg", quality=80)
            dbg = rgb.copy()
            ImageDraw.Draw(dbg).rectangle(
                (L.SAFE_LEFT, L.SAFE_TOP, L.SAFE_RIGHT, L.SAFE_BOTTOM), outline=(255, 0, 0), width=4
            )
            dbg.resize((270, 480)).save(dest / f"s{n:02d}.jpg", quality=70)
        print(f"  preview {dest}")
        return tl
    wav = OUT / f"_mix-{key}.wav"
    OUT.mkdir(parents=True, exist_ok=True)
    loud = audio.render_wav(y, tl["t0"], tl["duration"], tl["events"], wav)
    print(f"  loudness music {loud['music_I']:.2f} LUFS, gain {loud['music_gain_db']:+.2f} dB, "
          f"mix {loud['mix_I']:.2f} LUFS, true peak {loud['mix_TP']:.2f} dBTP")
    n = int(round(tl["duration"] * L.FPS))
    # lock duration to the frame count so every frame is 1/60 s
    tl["duration"] = n / L.FPS
    path = OUT / spec["file"]
    encode(path, wav, n, lambda t: render_frame(tl["segs"], t, ctx))
    stem = spec["file"].replace("-60fps.mp4", "")
    save_stills(stem, tl["segs"], ctx, tl["duration"])
    wav.unlink(missing_ok=True)
    tl["loudness"] = loud
    tl["file"] = spec["file"]
    return tl


def write_licenses(results: dict) -> None:
    lines = []
    lines.append("# Music, sound effects, and beat maps")
    lines.append("")
    lines.append("The three ads use three different tracks. Each one is background in a video, trimmed to the ad, with synthesized sound effects on top. They are not sold or posted as standalone songs.")
    lines.append("")
    lines.append("## License")
    lines.append("")
    lines.append("Source of the license text: the Mixkit Stock Music Free License, read on 16 Dec 2026 at https://mixkit.co/license/#musicFree and the license body at https://mixkit.co/license/modal/musicFree/.")
    lines.append("")
    lines.append("The license says: items under the Mixkit Stock Music Free License can be used in commercial and non-commercial projects for free. You are not allowed to use them in CDs or DVDs, video games, or TV or radio broadcast. You are also not allowed to remix them or incorporate them in a music-only track, claim them as your own, or register them on any rights management service.")
    lines.append("")
    lines.append("These files are online Meta ads (Reels and Stories), which is a commercial video project. They are not a TV or radio broadcast, and the music is not released on its own. Attribution is not required. The Mixkit music FAQ (https://mixkit.co/free-stock-music/) lists online advertisements as a use.")
    lines.append("")
    lines.append("Each track's own listing carries `copyrightNotice: Mixkit Stock Music Free License` and `license: https://mixkit.co/license/#musicFree` in the page JSON-LD. Those listing pages were fetched and checked. No track here is marked as a vocal song. Mixkit's tags for them are instrumental (bass, drums, brass). A spectrogram pass did not show sung lyrics. That check is not a vocal detector, so a buried chop is still possible. None of the listings say Content ID registered.")
    lines.append("")
    lines.append("The raw MP3s are kept in `ads/audio/` so the ads can be rebuilt. Mixkit hosts the same files for free. Do not reupload them to a stock site or a music distributor.")
    lines.append("")
    lines.append("## Sound effects")
    lines.append("")
    lines.append("Snap, whoosh, and tick are synthesized in `ads/src/v2_audio.py` (numpy oscillators and noise). No downloaded sound effect library, so there is no third-party SFX license to clear.")
    lines.append("")
    lines.append("## Tracks")
    lines.append("")
    for key in ("1", "2", "3"):
        spec = VIDEOS[key]
        tl = results[key]
        lines.append(f"### Video {key}: {spec['file']}")
        lines.append("")
        lines.append(f"- Track: {spec['title']}")
        lines.append(f"- Artist: {spec['artist']}")
        lines.append(f"- Listing page: {spec['page']}")
        lines.append(f"- File downloaded from: {spec['mp3']}")
        lines.append(f"- Local copy: ads/audio/{spec['music'].name}")
        lines.append(f"- License: Mixkit Stock Music Free License, https://mixkit.co/license/#musicFree")
        lines.append(f"- Detected tempo: {tl['tempo']:.2f} BPM")
        lines.append(f"- Downbeat used, in the source file: {tl['downbeat_in_track']:.3f} s")
        lines.append(f"- That downbeat is placed at {HIT:.2f} s in the video. The hook text and the band snap land there.")
        lines.append(f"- Video length: {tl['duration']:.3f} s")
        loud = tl["loudness"]
        lines.append(f"- Music before SFX: {loud['music_I']:.2f} LUFS integrated, then {loud['music_gain_db']:+.2f} dB so the bed sits near -16.3 LUFS.")
        lines.append(f"- Full mix: {loud['mix_I']:.2f} LUFS integrated, true peak {loud['mix_TP']:.2f} dBTP.")
        lines.append("- Beat times in the video (seconds):")
        lines.append("")
        bm = tl["beat_map"]
        # wrap the list
        chunk = ", ".join(f"{b:.3f}" for b in bm)
        lines.append(chunk)
        lines.append("")
        err = tl.get("cut_frame_err") or [0]
        lines.append(f"- Grid fit residual against the detected beats: {tl.get('grid_residual_ms', 0):.1f} ms max.")
        lines.append(f"- Cut-to-beat error after 60 fps frame rounding: max {max(abs(e) for e in err):.2f} frames (pass is 3 frames, ideal is 1.5).")
        lines.append("Cuts are hard, on this grid. Caption pops and price ticks use the same beats. Whooshes start about 30 ms before a cut. The band snap is on the hook downbeat and on each stretch shot.")
        lines.append("")
    lines.append("## Rebuild")
    lines.append("")
    lines.append("From the repo root, with ffmpeg on PATH:")
    lines.append("")
    lines.append("```")
    lines.append("python3 -m pip install pillow numpy opencv-python-headless librosa soundfile fonttools brotli \"rembg[cpu]\"")
    lines.append("python3 ads/src/v3_render.py all")
    lines.append("```")
    lines.append("")
    lines.append("The script reads product photos from `ads/ref`, `ads/ugc`, and `public/img`, the wordmark from `ads/src/logo-ink.png`, and Archivo from `public/fonts/archivo.woff2` (it writes static Black, Bold, and Medium instances into `ads/src/fonts/` on first run). Kit photos are cut out with rembg `isnet-general-use` (not the default bria model), then a hard alpha. Output lands in `ads/videos-v3/`. `preview` writes review frames to `/tmp/hl-preview` instead of the mp4s.")
    lines.append("")
    text = "\n".join(lines)
    # no em dash or en dash
    if "\u2014" in text or "\u2013" in text:
        raise RuntimeError("dash character in the license file")
    (OUT / "MUSIC-LICENSES.md").write_text(text)


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else "all"
    L.ensure_fonts()
    L.assets()
    preview = arg == "preview"
    keys = ["1", "2", "3"] if arg in ("all", "preview") else [arg]
    results = {}
    for k in keys:
        results[k] = render_one(k, preview=preview)
    if not preview and arg == "all":
        write_licenses(results)
        print("\nwrote", OUT / "MUSIC-LICENSES.md")


if __name__ == "__main__":
    main()
