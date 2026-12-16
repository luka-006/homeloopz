"""Three style directions for the Home Loopz "No gym needed" Meta ad, 60 fps.

    python3 ads/src/cutouts.py                 # clean product cutouts -> ads/cutouts/
    python3 ads/src/styles_render.py all       # all three styles
    python3 ads/src/styles_render.py a|b|c     # one style

Style A  Real life: full-bleed photos, products only in their real photos, kinetic captions.
Style B  Bold flat: solid color blocks that change on every beat, big clean cutouts, no shadows.
Style C  Studio: light studio backdrop, large crisp cutouts, a soft contact shadow under each product.

Timing, beat grid, word audit, SFX and encode come from v3_render.py (unchanged).
Cutouts come from ads/cutouts/, built by cutouts.py from the real photos in ads/ref.
Output: ads/videos-styles/.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import v2_audio as audio
import v2_lib as L
import v3_render as V3

OUT = L.ADS / "videos-styles"
CUT = L.ADS / "cutouts"
HIT = V3.HIT
W, H, CX = L.W, L.H, L.CX
INK, YEL, RED, WHITE = L.INK, L.YEL, L.RED, L.WHITE
CREAM = (255, 248, 236)
STUDIO = (243, 241, 237)
BLUE_BG = (34, 64, 160)
PURPLE = (86, 44, 140)   # not a band color, so no band blends into it

# where products were drawn, per frame, for the box check
PLACED: list[tuple[str, tuple[int, int, int, int], Image.Image]] = []


# ---------- assets ----------

class Cuts:
    def __init__(self):
        o = lambda n: Image.open(CUT / f"{n}.png").convert("RGBA")
        self.bands = [o(n) for n in ("band-0-xlight", "band-1-light", "band-2-medium", "band-3-heavy", "band-4-xheavy")]
        self.row = o("bands-row")
        self.kit = o("kit")
        self.stack = o("kit-bands")
        self.bag = o("bag")
        self.grip = o("grip")
        self.photos = {k: Image.open(L.ADS / "ugc" / f"{k}.png").convert("RGB") for k in ("u0", "u1", "u2", "u3", "u5")}
        self.refs = {k: Image.open(L.ADS / "ref" / f"{k}.png").convert("RGB") for k in ("bands", "kit")}


_C: Cuts | None = None


def C() -> Cuts:
    global _C
    if _C is None:
        _C = Cuts()
    return _C


# ---------- drawing helpers ----------

def solid(base, col) -> None:
    ImageDraw.Draw(base).rectangle((0, 0, W, H), fill=col + (255,))


def sized(sp: Image.Image, height: float, stretch: float = 0.0, rot: float = 0.0) -> Image.Image:
    """Scale a cutout to a height. stretch lengthens it like a pulled band."""
    s = height / sp.height
    nw = max(1, int(round(sp.width * s * (1 - 0.10 * stretch))))
    nh = max(1, int(round(sp.height * s * (1 + 0.22 * stretch))))
    im = sp.resize((nw, nh), Image.Resampling.LANCZOS)
    if abs(rot) > 0.05:
        im = im.rotate(rot, expand=True, resample=Image.Resampling.BICUBIC)
    return im


SKIP_PRODUCTS = False  # styles_verify.py renders frames without products to diff against


def put(base, im: Image.Image, cx: float, cy: float, tag: str = "product") -> tuple[int, int]:
    """Paste a cutout centred at cx, cy. No shadow, no plate, nothing behind it."""
    x = cx - im.width / 2
    y = cy - im.height / 2
    xi, yi = math.floor(x), math.floor(y)
    im = L._shift_subpixel(im, x - xi, y - yi)
    if not SKIP_PRODUCTS:
        L.blit(base, im, xi, yi)
    PLACED.append((tag, (xi, yi, xi + im.width, yi + im.height), im.split()[-1]))
    return xi, yi


def contact_shadow(base, im: Image.Image, cx: float, bottom: float, strength: float = 0.30) -> None:
    """Soft shadow on the floor under a standing product.

    It is the product's own footprint (its alpha squashed flat), blurred on a
    padded layer, so it follows the product's width and can never show a straight edge.
    """
    if SKIP_PRODUCTS:
        return
    a = im.split()[-1]
    bb = a.getbbox()
    if bb:
        # cutouts carry a transparent margin: measure from the real base of the product
        bottom = bottom - (im.height - bb[3])
    fh = max(2, int(im.height * 0.05))
    foot = a.resize((im.width, fh), Image.Resampling.BILINEAR)
    pad = 90
    layer = Image.new("L", (im.width + pad * 2, fh + pad * 2), 0)
    layer.paste(foot, (pad, pad))
    layer = layer.filter(ImageFilter.GaussianBlur(14))
    layer = layer.point(lambda p: int(p * strength))
    sh = Image.new("RGBA", layer.size, (60, 52, 40, 0))
    sh.putalpha(layer)
    # the footprint's centre sits just above the base, so the shadow touches the product
    L.blit(base, sh, int(cx - layer.width / 2), int(bottom - fh - pad + 2))


def text(base, s: str, cx: int, top: int, size: int, fill, weight="black", stroke=None, stroke_w=0, scale=1.0,
         align="center", left: int | None = None):
    max_w = int((L.SAFE_RIGHT - L.SAFE_LEFT - 16) / max(scale, 1.0))
    im = L.text_image(s, size, fill, weight, stroke, stroke_w)
    while im.width > max_w and size > 30:
        size -= 2
        im = L.text_image(s, size, fill, weight, stroke, stroke_w)
    if abs(scale - 1) > 0.005:
        im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.Resampling.BICUBIC)
    if align == "left":
        x = left if left is not None else L.SAFE_LEFT
    else:
        x = int(cx - im.width / 2)
    x = int(L.clamp(x, L.SAFE_LEFT, L.SAFE_RIGHT - im.width))
    L.blit(base, im, x, top, check=True)
    return im


def pop(t: float, delay: float = 0.0) -> float:
    """0 -> ~1.08 -> 1 spring, fast."""
    return L.clamp(L.spring(max(t - delay, 0) * 1.6 + 0.02), 0, 1.25)


def cover_img(base, src: Image.Image, t: float, dur: float, fx=0.5, fy=0.5, z0=1.0, z1=1.1, pan=(0.0, 0.0)) -> None:
    """Full-bleed photo with a float push-in (no stepping)."""
    import cv2
    z = z0 + (z1 - z0) * L.ease(L.clamp(t / max(dur, 1e-3), 0, 1))
    s0 = max(W / src.width, H / src.height) * z
    u = L.ease(L.clamp(t / max(dur, 1e-3), 0, 1))
    cxs = (fx + pan[0] * (u - 0.5)) * src.width
    cys = (fy + pan[1] * (u - 0.5)) * src.height
    vw, vh = W / s0, H / s0
    x0 = L.clamp(cxs - vw / 2, 0, src.width - vw)
    y0 = L.clamp(cys - vh / 2, 0, src.height - vh)
    M = np.array([[s0, 0, -x0 * s0], [0, s0, -y0 * s0]], dtype=np.float32)
    out = cv2.warpAffine(np.array(src), M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    base.paste(Image.fromarray(out).convert("RGBA"), (0, 0))


def contain_ref(base, src: Image.Image, t: float, dur: float, width: float, cy: float, z=(1.0, 1.06)) -> None:
    """A real studio photo on its own flat backdrop color, which fills the frame seamlessly."""
    solid(base, (244, 242, 238))
    zz = z[0] + (z[1] - z[0]) * L.ease(L.clamp(t / max(dur, 1e-3), 0, 1))
    w = width * zz
    s = w / src.width
    im = src.resize((int(src.width * s), int(src.height * s)), Image.Resampling.LANCZOS).convert("RGBA")
    x = CX - im.width / 2
    y = cy - im.height / 2
    base.alpha_composite(im, (int(x), int(y))) if x >= 0 and y >= 0 else L.blit(base, im, int(x), int(y))


def darken(base, amount: float, grad: bool = False) -> None:
    if grad:
        g = np.linspace(0, 1, H, dtype=np.float32)
        a = (amount * (0.55 + 0.45 * np.abs(g - 0.5) * 2) * 255).astype(np.uint8)
        layer = Image.new("RGBA", (W, H), INK + (0,))
        layer.putalpha(Image.fromarray(np.repeat(a[:, None], W, axis=1)))
    else:
        layer = Image.new("RGBA", (W, H), INK + (int(amount * 255),))
    base.alpha_composite(layer)


def logo(base, cx, top, width=520, white=False):
    L.logo(base, cx, top, width, white)


# ---------- shot lists (video-01 content) ----------
# kinds match v3_render.on_screen_words so the 6-word audit runs on every caption

END = dict(kind="end", beats=0, lines=("Starter kit $24.99", "Shop at homeloopz.com"), product="starter")
OFFERS = [
    dict(kind="offer", beats=2, cap="Free US shipping"),
    dict(kind="offer", beats=2, cap="30-day returns"),
    dict(kind="offer", beats=2, cap="30-day plan included"),
]


def shots_a():
    P = lambda img, cap, **k: dict(kind="photo", beats=1, img=img, cap=cap, **k)
    return [
        P("u2", "Five colors", fx=0.50, fy=0.47, z0=1.06, z1=1.16),
        P("ref:bands", "Light to heavy", fx=0.30, fy=0.48, z0=1.0, z1=1.04, pan=(0.40, 0.0)),
        P("u0", "Living room floor", fx=0.42, fy=0.50, z0=1.02, z1=1.12),
        P("u2", "Carry bag", fx=0.66, fy=0.42, z0=1.30, z1=1.38),
        P("u3", "Ten minutes", fx=0.48, fy=0.45, z0=1.04, z1=1.14),
        P("u5", "Stretch it", fx=0.52, fy=0.62, z0=1.10, z1=1.22),
        P("ref:kit", "Bands plus bag"),
        P("u1", "Around the room", fx=0.50, fy=0.55, z0=1.04, z1=1.14),
        P("ref:bands", "Top band", fx=0.80, fy=0.48, z0=1.08, z1=1.14),
        P("u0", "On the floor", fx=0.38, fy=0.56, z0=1.12, z1=1.22),
        P("ref:bands", "Start easy", fx=0.18, fy=0.48, z0=1.08, z1=1.14),
    ] + OFFERS + [END]


def shots_bc():
    return [
        dict(kind="stretch", beats=1, band=3, cap="Stretch it"),
        dict(kind="fan", beats=1, cap="Five colors"),
        dict(kind="flat", beats=1, cap="Light to heavy"),
        dict(kind="bag", beats=1, cap="Carry bag"),
        dict(kind="stretch", beats=1, band=1, cap="Around the room"),
        dict(kind="stretch", beats=1, band=2, cap="Ten minutes"),
        dict(kind="flat", beats=1, cap="Bands plus bag", what="kit"),
        dict(kind="stretch", beats=1, band=4, cap="Top band"),
        dict(kind="fan", beats=1, cap="On the floor", what="row"),
        dict(kind="stretch", beats=1, band=0, cap="Start easy"),
        dict(kind="bag", beats=1, cap="All in one bag", what="stack"),
    ] + OFFERS + [END]


# ---------- style A: real life ----------

def a_caption(base, s, t, top=1240, size=104):
    p = pop(t)
    sc = 1.18 - 0.18 * min(p, 1.0)
    text(base, s, CX, top, size, WHITE, "black", stroke=INK, stroke_w=9, scale=sc)


def a_photo(base, shot, t, dur):
    img = shot["img"]
    if img == "ref:kit":
        contain_ref(base, C().refs["kit"], t, dur, width=1500, cy=820)
        text(base, shot["cap"], CX, 1240, 104, INK, "black", scale=1.18 - 0.18 * min(pop(t), 1))
        return
    if img.startswith("ref:"):
        cover_img(base, C().refs[img[4:]], t, dur, shot["fx"], shot["fy"], shot["z0"], shot["z1"], shot.get("pan", (0, 0)))
        text(base, shot["cap"], CX, 1240, 104, INK, "black", stroke=(244, 242, 238), stroke_w=9,
             scale=1.18 - 0.18 * min(pop(t), 1))
        return
    cover_img(base, C().photos[img], t, dur, shot["fx"], shot["fy"], shot["z0"], shot["z1"])
    a_caption(base, shot["cap"], t)


def a_hook(base, t, dur):
    cover_img(base, C().photos["u1"], t, dur + 0.6, 0.5, 0.56, 1.02, 1.14)
    for i, (line, top) in enumerate((("No gym", 300), ("needed.", 440))):
        p = pop(t, i * 0.10)
        if p <= 0.02:
            continue
        sc = 1.35 - 0.35 * min(p, 1.0)
        text(base, line, CX, top, 150, WHITE, "black", stroke=INK, stroke_w=11, scale=sc)


def a_offer(base, shot, t, dur):
    bg = {"Free US shipping": ("u2", 0.5, 0.5), "30-day returns": ("u3", 0.5, 0.45),
          "30-day plan included": ("u0", 0.42, 0.5)}[shot["cap"]]
    cover_img(base, C().photos[bg[0]], t, dur, bg[1], bg[2], 1.08, 1.16)
    darken(base, 0.55)
    words = shot["cap"].split()
    lines = [" ".join(words[:2]), " ".join(words[2:])] if len(words) > 2 else [shot["cap"]]
    y = 640
    for i, ln in enumerate(lines):
        p = pop(t, i * 0.08)
        if p > 0.02:
            text(base, ln, CX, y, 136, YEL if i == 0 else WHITE, "black", scale=1.25 - 0.25 * min(p, 1))
        y += 170


def a_end(base, shot, t, dur):
    contain_ref(base, C().refs["kit"], t, dur, width=1380, cy=860, z=(1.0, 1.03))
    logo(base, CX, 300, 560)
    text(base, "Starter kit $24.99", CX, 1150, 96, INK, "black")
    text(base, "Shop at homeloopz.com", CX, 1290, 84, RED, "black")


# ---------- style B: bold flat ----------

B_BG = [INK, YEL, RED, CREAM, BLUE_BG]


def b_bg_for(shot_i: int, avoid: tuple | None = None):
    order = [YEL, INK, RED, CREAM, INK, RED, YEL, RED, INK, YEL, RED]
    return order[shot_i % len(order)]


def contrast(bg):
    return {INK: YEL, YEL: INK, RED: WHITE, CREAM: INK, BLUE_BG: WHITE, PURPLE: YEL}.get(bg, INK)


# background per caption: never put a product on its own color
B_BGS = {
    "Stretch it": YEL, "Five colors": CREAM, "Light to heavy": PURPLE, "Carry bag": YEL,
    "Around the room": RED, "Ten minutes": INK, "Bands plus bag": CREAM, "Top band": RED,
    "On the floor": PURPLE, "Start easy": INK, "All in one bag": CREAM,
}


BAND_BG = {0: INK, 1: YEL, 2: INK, 3: YEL, 4: RED}


def b_band_bg(i):
    return BAND_BG[i]


def fan(base, t, n_scale=1.0, cy_pivot=1330, h=640, spread=15.0, tag="band"):
    order = [0, 1, 2, 3, 4]
    for k, bi in enumerate(order):
        p = pop(t, k * 0.035)
        ang = (k - 2) * spread * min(p, 1.1)
        im = sized(C().bands[bi], h * n_scale * (0.85 + 0.15 * min(p, 1)), rot=ang)
        rad = math.radians(ang)
        cx = CX + math.sin(-rad) * (-h / 2) * -1
        cx = CX - math.sin(rad) * h * 0.5
        cy = cy_pivot - math.cos(rad) * h * 0.5
        put(base, im, cx, cy, tag)


def b_hook(base, t, dur):
    solid(base, PURPLE)
    # the fan is already half open on frame one
    fan(base, t + 0.12, h=680, cy_pivot=1370, spread=14)
    for i, (line, top) in enumerate((("No gym", 290), ("needed.", 440))):
        p = pop(t, i * 0.08)
        sc = 1.3 - 0.3 * min(p, 1.0)
        text(base, line, CX, top, 156, YEL, "black", scale=sc)


def b_shot(base, shot, t, dur, idx):
    kind = shot["kind"]
    cap = shot["cap"]
    bg = B_BGS[cap]
    if kind == "stretch":
        solid(base, bg)
        p = pop(t)
        amt = 0.15 + 0.85 * abs(math.sin(min(t / max(dur, 0.01), 1) * math.pi * 0.9))
        tilt = -14 if idx % 2 else 14
        im = sized(C().bands[shot["band"]], 760 * (0.8 + 0.2 * min(p, 1)), stretch=amt * 0.6,
                   rot=tilt * min(p, 1) + math.sin(t * 5) * 2)
        put(base, im, CX, 840)
    elif kind == "fan":
        solid(base, bg)
        if shot.get("what") == "row":
            p = pop(t)
            im = sized(C().row, 760 * (0.82 + 0.18 * min(p, 1)))
            put(base, im, CX, 850)
        else:
            fan(base, t, h=700, cy_pivot=1240, spread=16)
    elif kind == "flat":
        solid(base, bg)
        p = pop(t)
        if shot.get("what") == "kit":
            im = sized(C().kit, 500 * (0.8 + 0.2 * min(p, 1)))
        else:
            # five bands in a rising stair, light to heavy
            for k in range(5):
                pk = pop(t, k * 0.04)
                hk = (500 + k * 80) * (0.85 + 0.15 * min(pk, 1))
                imk = sized(C().bands[k], hk)
                bottom = 1230
                put(base, imk, CX - 340 + k * 170, bottom - imk.height / 2)
            im = None
        if im is not None:
            put(base, im, CX, 880)
    elif kind == "bag":
        solid(base, bg)
        p = pop(t)
        sp = C().bag if shot.get("what") != "stack" else C().stack
        im = sized(sp, (780 if sp is C().bag else 760) * (0.8 + 0.2 * min(p, 1)), rot=(1 - min(p, 1)) * 10)
        put(base, im, CX, 850)
    else:
        raise KeyError(kind)
    p = pop(t, 0.03)
    text(base, cap, CX, 1310, 112, contrast(bg), "black", scale=1.22 - 0.22 * min(p, 1))


def b_offer(base, shot, t, dur):
    bg = {"Free US shipping": PURPLE, "30-day returns": YEL, "30-day plan included": CREAM}[shot["cap"]]
    solid(base, bg)
    sp = {"Free US shipping": C().stack, "30-day returns": C().bag, "30-day plan included": C().row}[shot["cap"]]
    p = pop(t)
    hgt = {"Free US shipping": 760, "30-day returns": 700, "30-day plan included": 660}[shot["cap"]]
    im = sized(sp, hgt * (0.85 + 0.15 * min(p, 1)), rot=math.sin(t * 3) * 1.5)
    put(base, im, CX, 1050)
    words = shot["cap"].split()
    lines = [" ".join(words[:2]), " ".join(words[2:])] if len(words) > 2 else [shot["cap"]]
    y = 300
    for i, ln in enumerate(lines):
        pi = pop(t, i * 0.06)
        text(base, ln, CX, y, 132, contrast(bg), "black", scale=1.25 - 0.25 * min(pi, 1))
        y += 160


def b_end(base, shot, t, dur):
    solid(base, YEL)
    logo(base, CX, 290, 560)
    p = pop(t)
    im = sized(C().kit, 470 * (0.85 + 0.15 * min(p, 1)))
    put(base, im, CX, 780)
    text(base, "Starter kit $24.99", CX, 1100, 100, INK, "black")
    text(base, "Shop at homeloopz.com", CX, 1250, 84, RED, "black")


# ---------- style C: studio ----------

def studio(base, t=0.0):
    # flat warm studio sweep, slightly lighter at the top
    top = np.array((248, 246, 242), np.float32)
    bot = np.array(STUDIO, np.float32) - 8
    g = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    col = (top * (1 - g) + bot * g).astype(np.uint8)
    arr = np.repeat(col[:, None, :], W, axis=1)
    base.paste(Image.fromarray(arr).convert("RGBA"), (0, 0))


_STUDIO_CACHE: Image.Image | None = None


def studio_bg(base):
    global _STUDIO_CACHE
    if _STUDIO_CACHE is None:
        _STUDIO_CACHE = Image.new("RGBA", (W, H))
        studio(_STUDIO_CACHE)
    base.paste(_STUDIO_CACHE, (0, 0))


def c_label(base, s, t, top=300, size=96):
    """Left-aligned editorial caption with a short red rule."""
    p = L.clamp(t / 0.12, 0, 1)
    im = text(base, s, CX, top + int((1 - L.ease(p)) * 24), size, INK, "black", align="left", left=L.SAFE_LEFT + 8)
    rule_w = int(120 * L.ease(L.clamp(t / 0.25, 0, 1)))
    if rule_w > 2:
        ImageDraw.Draw(base).rectangle((L.SAFE_LEFT + 10, top + im.height + 18, L.SAFE_LEFT + 10 + rule_w, top + im.height + 28),
                                       fill=RED + (255,))


def c_product(base, sp, height, t, dur, cy=900, stretch=0.0):
    z = 1.0 + 0.05 * L.ease(L.clamp(t / max(dur, 1e-3), 0, 1))
    im = sized(sp, height * z, stretch=stretch)
    bottom = cy + im.height / 2
    contact_shadow(base, im, CX, bottom)
    put(base, im, CX, cy)


def c_hook(base, t, dur):
    studio_bg(base)
    for i, (line, top) in enumerate((("No gym", 300), ("needed.", 440))):
        # the headline is already on screen on frame one and settles into place
        p = L.clamp(0.55 + (t - i * 0.06) / 0.25, 0, 1)
        text(base, line, CX, top + int((1 - L.ease(p)) * 30), 150, INK, "black", align="left", left=L.SAFE_LEFT + 8)
    c_product(base, C().row, 700, t, dur + 1.0, cy=1060)
    rw = int(150 * L.ease(L.clamp(t / 0.4, 0, 1)))
    if rw > 4:
        ImageDraw.Draw(base).rectangle((L.SAFE_LEFT + 10, 610, L.SAFE_LEFT + 10 + rw, 622), fill=RED + (255,))


def c_shot(base, shot, t, dur, idx):
    studio_bg(base)
    kind = shot["kind"]
    if kind == "stretch":
        amt = 0.6 * abs(math.sin(min(t / max(dur, 0.01), 1) * math.pi * 0.9))
        c_product(base, C().bands[shot["band"]], 780, t, dur, cy=920, stretch=amt * 0.6)
    elif kind == "fan":
        if shot.get("what") == "row":
            c_product(base, C().row, 760, t, dur, cy=930)
        else:
            # five bands standing in a line, spaced
            for k in range(5):
                im = sized(C().bands[k], 700 * (1 + 0.04 * L.ease(L.clamp(t / dur, 0, 1))))
                cx = CX - 360 + k * 180
                contact_shadow(base, im, cx, 940 + im.height / 2)
                put(base, im, cx, 940)
    elif kind == "flat":
        if shot.get("what") == "kit":
            c_product(base, C().kit, 500, t, dur, cy=920)
        else:
            for k in range(5):
                imk = sized(C().bands[k], 480 + k * 85)
                cx = CX - 340 + k * 170
                bottom = 1300
                contact_shadow(base, imk, cx, bottom)
                put(base, imk, cx, bottom - imk.height / 2)
    elif kind == "bag":
        sp = C().bag if shot.get("what") != "stack" else C().stack
        c_product(base, sp, 800 if sp is C().bag else 760, t, dur, cy=920)
    c_label(base, shot["cap"], t)


def c_offer(base, shot, t, dur):
    studio_bg(base)
    sp = {"Free US shipping": C().stack, "30-day returns": C().bag, "30-day plan included": C().row}[shot["cap"]]
    hgt = {"Free US shipping": 720, "30-day returns": 720, "30-day plan included": 640}[shot["cap"]]
    c_product(base, sp, hgt, t, dur, cy=1080)
    words = shot["cap"].split()
    lines = [" ".join(words[:2]), " ".join(words[2:])] if len(words) > 2 else [shot["cap"]]
    y = 300
    for ln in lines:
        text(base, ln, CX, y, 118, INK, "black", align="left", left=L.SAFE_LEFT + 8)
        y += 140
    rw = int(150 * L.ease(L.clamp(t / 0.3, 0, 1)))
    if rw > 4:
        ImageDraw.Draw(base).rectangle((L.SAFE_LEFT + 10, y + 10, L.SAFE_LEFT + 10 + rw, y + 22), fill=RED + (255,))


def c_end(base, shot, t, dur):
    studio_bg(base)
    logo(base, CX, 300, 520)
    c_product(base, C().kit, 470, t, dur, cy=790)
    text(base, "Starter kit $24.99", CX, 1110, 96, INK, "black")
    text(base, "Shop at homeloopz.com", CX, 1250, 82, RED, "black")


# ---------- styles ----------

def draw_a(base, seg, t, dur, idx):
    k = seg["kind"]
    if k == "hook":
        a_hook(base, t, dur)
    elif k == "offer":
        a_offer(base, seg, t, dur)
    elif k == "end":
        a_end(base, seg, t, dur)
    else:
        a_photo(base, seg, t, dur)


def draw_b(base, seg, t, dur, idx):
    k = seg["kind"]
    if k == "hook":
        b_hook(base, t, dur)
    elif k == "offer":
        b_offer(base, seg, t, dur)
    elif k == "end":
        b_end(base, seg, t, dur)
    else:
        b_shot(base, seg, t, dur, idx)


def draw_c(base, seg, t, dur, idx):
    k = seg["kind"]
    if k == "hook":
        c_hook(base, t, dur)
    elif k == "offer":
        c_offer(base, seg, t, dur)
    elif k == "end":
        c_end(base, seg, t, dur)
    else:
        c_shot(base, seg, t, dur, idx)


STYLES = {
    "a": dict(name="real-life", file="style-a-real-life-60fps.mp4", draw=draw_a, shots=shots_a,
              music=L.ADS / "audio" / "motivating-mornings.mp3", track="Motivating Mornings"),
    "b": dict(name="bold-flat", file="style-b-bold-flat-60fps.mp4", draw=draw_b, shots=shots_bc,
              music=L.ADS / "audio" / "sounds-good.mp3", track="Sounds Good"),
    "c": dict(name="studio", file="style-c-studio-60fps.mp4", draw=draw_c, shots=shots_bc,
              music=L.ADS / "audio" / "pop-04.mp3", track="pop-04 (see MUSIC-LICENSES.md)"),
}


def frame(style, segs, t):
    for idx, s in enumerate(segs):
        if s["start"] <= t < s["end"]:
            break
    else:
        idx, s = len(segs) - 1, segs[-1]
    base = L.new_canvas()
    PLACED.clear()
    STYLES[style]["draw"](base, s, t - s["start"], s["end"] - s["start"], idx)
    return base


def timeline(style):
    st = STYLES[style]
    spec = dict(hook="v1", hook_steps=2, shots=st["shots"])
    y = audio.load_mono(st["music"])
    tempo, times = audio.detect_beats(y)
    tl = V3.build_timeline(spec, y, tempo, times)
    return y, tl


def render(style, preview=False):
    st = STYLES[style]
    y, tl = timeline(style)
    print(f"=== style {style} {st['name']}: {tl['duration']:.2f}s, beat {tl['iv']*1000:.0f} ms", flush=True)
    for s in tl["segs"]:
        print(f"  {s['start']:6.2f}-{s['end']:6.2f} {s['kind']:8} {' / '.join(V3.on_screen_words(s, 0.0, tl['iv']))}")
    if preview:
        d = Path("/tmp/hl-styles") / style
        d.mkdir(parents=True, exist_ok=True)
        for n, s in enumerate(tl["segs"]):
            for frac in (0.04, 0.5, 0.96):
                t = s["start"] + (s["end"] - s["start"]) * frac
                L.to_rgb(frame(style, tl["segs"], t)).resize((360, 640)).save(d / f"{n:02d}_{frac:.2f}.jpg", quality=80)
        return tl
    OUT.mkdir(parents=True, exist_ok=True)
    wav = OUT / f"_mix-{style}.wav"
    loud = audio.render_wav(y, tl["t0"], tl["duration"], tl["events"], wav)
    n = int(round(tl["duration"] * L.FPS))
    tl["duration"] = n / L.FPS
    log = []

    def paint(t):
        im = frame(style, tl["segs"], t)
        log.append([round(t, 4), [(tag, box) for tag, box, _ in PLACED]])
        return im

    V3.encode(OUT / st["file"], wav, n, paint)
    wav.unlink(missing_ok=True)
    meta = dict(style=style, file=st["file"], duration=tl["duration"], iv=tl["iv"], loudness=loud,
                segs=[{k: v for k, v in s.items() if isinstance(v, (int, float, str, tuple, list))} for s in tl["segs"]],
                placed=log)
    (OUT / f"_meta-{style}.json").write_text(json.dumps(meta))
    return tl


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else "all"
    prev = "preview" in sys.argv
    for s in (["a", "b", "c"] if arg == "all" else [arg]):
        render(s, prev)


if __name__ == "__main__":
    main()
