"""Drawing helpers for the Home Loopz 60 fps ads.

Paths are relative to this file, so the scripts run from the repo.
Fonts are static instances of public/fonts/archivo.woff2 (Archivo, SIL OFL).
"""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
ADS = ROOT / "ads"
IMG = ROOT / "public" / "img"
FONT_DIR = ADS / "src" / "fonts"
WOFF = ROOT / "public" / "fonts" / "archivo.woff2"

W, H = 1080, 1920
FPS = 60
# Reels / Stories safe zone. All drawn text and the logo stay inside it.
SAFE_TOP = 250
SAFE_BOTTOM = 1920 - 450  # 1470
SAFE_LEFT = 72
SAFE_RIGHT = 1080 - 140  # 940
CX = (SAFE_LEFT + SAFE_RIGHT) // 2  # 506

YEL = (255, 210, 63)       # #ffd23f
INK = (30, 27, 22)         # #1e1b16
RED = (227, 53, 42)        # #e3352a
WHITE = (255, 255, 255)
CREAM = (255, 248, 236)

_FONTS: dict[tuple[str, int], ImageFont.FreeTypeFont] = {}
_TEXT: dict[tuple, Image.Image] = {}


def ensure_fonts() -> None:
    FONT_DIR.mkdir(parents=True, exist_ok=True)
    need = {"Archivo-Black.ttf": 900, "Archivo-Bold.ttf": 700, "Archivo-Medium.ttf": 500}
    if all((FONT_DIR / n).exists() for n in need):
        return
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    for name, wght in need.items():
        font = TTFont(str(WOFF))
        inst = instantiateVariableFont(font, {"wght": wght, "wdth": 100}, inplace=False)
        inst.save(str(FONT_DIR / name))


def font(weight: str, size: int) -> ImageFont.FreeTypeFont:
    ensure_fonts()
    key = (weight, size)
    if key not in _FONTS:
        path = {
            "black": FONT_DIR / "Archivo-Black.ttf",
            "bold": FONT_DIR / "Archivo-Bold.ttf",
            "medium": FONT_DIR / "Archivo-Medium.ttf",
        }[weight]
        _FONTS[key] = ImageFont.truetype(str(path), size)
    return _FONTS[key]


def words(s: str) -> list[str]:
    return [w for w in s.replace("&", " & ").split() if w]


def clamp(v, a, b):
    return max(a, min(b, v))


def ease(t: float) -> float:
    t = clamp(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def ease_out(t: float) -> float:
    t = clamp(t, 0.0, 1.0)
    return 1 - (1 - t) ** 3


def spring(t: float, k: float = 5.2, d: float = 3.2) -> float:
    """Damped cosine. With the defaults, a call of spring(t+0.05) is mid-flight
    at t=0 and peaks just after 0.46 s, which is where the hook beat lands."""
    if t <= 0:
        return 0.0
    return 1 - math.exp(-d * t) * math.cos(k * t)


def new_canvas() -> Image.Image:
    return Image.new("RGBA", (W, H), (*YEL, 255))


def to_rgb(im: Image.Image) -> Image.Image:
    if im.mode == "RGB":
        return im
    bg = Image.new("RGB", im.size, YEL)
    bg.paste(im, mask=im.split()[-1])
    return bg


def _open(path: Path) -> Image.Image:
    return Image.open(path).convert("RGBA")


_REMBG = None


def studio_cut(im: Image.Image) -> Image.Image:
    """Cut a kit photo off its studio backdrop with rembg isnet-general-use.

    The model's alpha on the yellow band sits around 140, so a flat threshold
    of 180 deletes that band. Saturated product pixels are kept from a lower
    alpha, and pale backdrop pixels are dropped so the rim does not come back.
    Colors come from the source photo. The default bria model is not used.
    """
    import cv2
    from rembg import new_session, remove
    global _REMBG
    if _REMBG is None:
        _REMBG = new_session("isnet-general-use")
    src = np.array(im.convert("RGB"))
    alpha = np.array(remove(Image.fromarray(src), session=_REMBG))[:, :, 3]
    sat = src.max(axis=2).astype(np.int16) - src.min(axis=2).astype(np.int16)
    mean = src.astype(np.int16).mean(axis=2)
    pale = (mean > 185) & (sat < 40)
    product = ((alpha > 40) & (sat > 45)).astype(np.uint8)
    product = cv2.erode(product, np.ones((3, 3), np.uint8), iterations=1)
    hard = ((alpha > 180) & ~pale).astype(np.uint8)
    keep = np.where((hard > 0) | (product > 0), 255, 0).astype(np.uint8)
    trans = cv2.dilate((keep == 0).astype(np.uint8), np.ones((5, 5), np.uint8))
    keep[pale & (trans > 0)] = 0
    out = np.dstack([src, keep])
    ys, xs = np.where(keep > 8)
    if len(xs) == 0:
        return Image.fromarray(out)
    pad = 2
    x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
    x1 = min(out.shape[1], int(xs.max()) + pad + 1)
    y1 = min(out.shape[0], int(ys.max()) + pad + 1)
    return Image.fromarray(out[y0:y1, x0:x1])


class Assets:
    def __init__(self):
        self.logo_ink = _open(ADS / "src" / "logo-ink.png")
        self.logo_white = _open(ADS / "src" / "logo-white.png")
        self.ugc = {n: _open(ADS / "ugc" / f"{n}.png") for n in ("u0", "u1", "u2", "u3", "u4", "u5")}
        self.kits = {
            "starter": _open(IMG / "kit-starter.webp"),
            "duo": _open(IMG / "kit-duo.webp"),
            "grip": _open(IMG / "kit-grip.webp"),
            "full": _open(IMG / "kit-full-blue.webp"),
        }
        self.bag = _open(IMG / "cut-bag.webp")
        self.grip = _open(IMG / "cut-grip.webp")
        self.rope = _open(IMG / "cut-rope-blue.webp")
        self.bands = self._bands()
        self.kit_cuts = {k: studio_cut(im) for k, im in self.kits.items()}
        self.covers = {}

    def _bands(self) -> list[Image.Image]:
        """Five loop bands, green to black, cut out of the real studio photo by color.

        The loops touch, so a plain background key cannot split them. Each band is
        one solid color, which is enough to separate them without redrawing anything.
        """
        import cv2
        rgb = np.array(Image.open(ADS / "ref" / "bands.png").convert("RGB"))
        r = rgb[:, :, 0].astype(np.int16)
        g = rgb[:, :, 1].astype(np.int16)
        b = rgb[:, :, 2].astype(np.int16)
        bg = (r > 220) & (g > 220) & (b > 210) & (np.abs(r - g) < 18)
        masks = [
            (g > r + 40) & (g > b + 40) & (g > 140) & ~bg,          # green, X-Light
            (b > r + 40) & (b > g + 30) & (b > 120) & ~bg,          # blue, Light
            (r > 180) & (g > 150) & (b < 140) & (g > b + 40) & ~bg,  # yellow, Medium
            (r > 160) & (g < 130) & (b < 130) & (r > g + 60) & ~bg,  # red, Heavy
            (r < 90) & (g < 90) & (b < 90) & ~bg,                    # black, X-Heavy
        ]
        kernel = np.ones((9, 9), np.uint8)
        out = []
        for m in masks:
            u = cv2.morphologyEx(m.astype(np.uint8) * 255, cv2.MORPH_CLOSE, kernel)
            n, labels, stats, _ = cv2.connectedComponentsWithStats(u, 8)
            big = max(range(1, n), key=lambda i: stats[i, 4])
            x, y, w, h, _area = stats[big]
            pad = 2
            x0, y0 = max(0, x - pad), max(0, y - pad)
            x1, y1 = min(rgb.shape[1], x + w + pad), min(rgb.shape[0], y + h + pad)
            crop = rgb[y0:y1, x0:x1]
            alpha = u[y0:y1, x0:x1]
            out.append(Image.fromarray(np.dstack([crop, alpha])))
        return out

    def cover_base(self, key: str, zoom_max: float = 1.18) -> Image.Image:
        if key not in self.covers:
            src = self.ugc[key]
            scale = max(W / src.width, H / src.height) * zoom_max
            self.covers[key] = src.resize(
                (max(1, int(src.width * scale)), max(1, int(src.height * scale))),
                Image.Resampling.LANCZOS,
            )
        return self.covers[key]


ASSETS: Assets | None = None


def assets() -> Assets:
    global ASSETS
    if ASSETS is None:
        ASSETS = Assets()
    return ASSETS


def text_image(s: str, size: int, fill, weight: str = "black", stroke=None, stroke_w: int = 0) -> Image.Image:
    key = (s, size, fill, weight, stroke, stroke_w)
    if key in _TEXT:
        return _TEXT[key]
    f = font(weight, size)
    bbox = f.getbbox(s, stroke_width=stroke_w)
    pad = stroke_w + 4
    im = Image.new("RGBA", (bbox[2] - bbox[0] + pad * 2, bbox[3] - bbox[1] + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.text((pad - bbox[0], pad - bbox[1]), s, font=f, fill=fill + (255,),
           stroke_width=stroke_w, stroke_fill=(stroke + (255,)) if stroke else None)
    _TEXT[key] = im
    return im


def fit_size(s: str, size: int, max_w: int, weight: str = "black") -> int:
    while size > 28 and text_image(s, size, INK, weight).width > max_w:
        size -= 2
    return size


def blit(base: Image.Image, sprite: Image.Image, x: int, y: int, check: bool = False) -> None:
    """Composite. If check, the sprite must sit fully inside the safe zone."""
    if check:
        if y < SAFE_TOP or y + sprite.height > SAFE_BOTTOM or x < SAFE_LEFT or x + sprite.width > SAFE_RIGHT:
            raise RuntimeError(
                f"outside safe zone: x={x}..{x+sprite.width} y={y}..{y+sprite.height} "
                f"size={sprite.size} zone=({SAFE_LEFT},{SAFE_TOP})-({SAFE_RIGHT},{SAFE_BOTTOM})"
            )
    # clip to canvas
    if x >= W or y >= H or x + sprite.width <= 0 or y + sprite.height <= 0:
        return
    sx0 = max(0, -x)
    sy0 = max(0, -y)
    dx, dy = max(0, x), max(0, y)
    cw, ch = min(sprite.width - sx0, W - dx), min(sprite.height - sy0, H - dy)
    if cw <= 0 or ch <= 0:
        return
    piece = sprite.crop((sx0, sy0, sx0 + cw, sy0 + ch))
    base.alpha_composite(piece, (dx, dy))


def draw_text(base: Image.Image, s: str, cx: int, top: int, size: int, fill=INK,
              weight: str = "black", stroke=None, stroke_w: int = 0, max_w: int | None = None) -> Image.Image:
    if max_w is None:
        max_w = SAFE_RIGHT - SAFE_LEFT - 8
    size = fit_size(s, size, max_w, weight)
    im = text_image(s, size, fill, weight, stroke, stroke_w)
    x = int(cx - im.width / 2)
    blit(base, im, x, top, check=True)
    return im


def chip(base: Image.Image, s: str, cx: int, top: int, size: int = 78) -> None:
    size = fit_size(s, size, SAFE_RIGHT - SAFE_LEFT - 80)
    tim = text_image(s, size, INK, "black")
    pad_x, pad_y = 32, 14
    w, h = tim.width + pad_x * 2, tim.height + pad_y * 2
    x, y = int(cx - w / 2), int(top)
    if y < SAFE_TOP or y + h > SAFE_BOTTOM or x < SAFE_LEFT or x + w > SAFE_RIGHT:
        raise RuntimeError(f"chip outside safe zone '{s}' x={x}..{x+w} y={y}..{y+h}")
    plate = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(plate).rounded_rectangle((0, 0, w - 1, h - 1), radius=h // 2, fill=YEL + (255,))
    plate.alpha_composite(tim, (pad_x, pad_y))
    blit(base, plate, x, y, check=False)


def logo(base: Image.Image, cx: int, top: int, width: int = 520, white: bool = False) -> None:
    src = assets().logo_white if white else assets().logo_ink
    scale = width / src.width
    im = src.resize((width, max(1, int(src.height * scale))), Image.Resampling.LANCZOS)
    x, y = int(cx - im.width / 2), int(top)
    if y < SAFE_TOP or y + im.height > SAFE_BOTTOM or x + im.width > SAFE_RIGHT or x < SAFE_LEFT:
        raise RuntimeError(f"logo outside safe zone x={x}..{x+im.width} y={y}..{y+im.height}")
    blit(base, im, x, y)


def _shift_subpixel(sprite: Image.Image, fx: float, fy: float) -> Image.Image:
    """Move sprite content by a fraction of a pixel so slow drifts do not step."""
    if abs(fx) < 1e-3 and abs(fy) < 1e-3:
        return sprite
    # output (x, y) reads input (x - fx, y - fy): the picture lands fx, fy to the right and down
    return sprite.transform(
        sprite.size,
        Image.Transform.AFFINE,
        (1, 0, -fx, 0, 1, -fy),
        resample=Image.Resampling.BICUBIC,
    )


def paste_center(base: Image.Image, sprite: Image.Image, cx: float, cy: float,
                 scale: float = 1.0, rot: float = 0.0, shadow: bool = True) -> None:
    w, h = sprite.size
    nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    sp = sprite.resize((nw, nh), Image.Resampling.LANCZOS)
    if abs(rot) > 0.05:
        sp = sp.rotate(rot, expand=True, resample=Image.Resampling.BICUBIC)
    x = float(cx) - sp.width / 2
    y = float(cy) - sp.height / 2
    xi, yi = math.floor(x), math.floor(y)
    fx, fy = x - xi, y - yi
    sp = _shift_subpixel(sp, fx, fy)
    if shadow:
        alpha = sp.split()[-1]
        sh = Image.new("RGBA", sp.size, (30, 27, 22, 0))
        sh.putalpha(alpha.point(lambda p: int(p * 0.45)))
        sh = sh.filter(ImageFilter.GaussianBlur(18))
        blit(base, sh, int(xi) + 10, int(yi) + 18)
    blit(base, sp, int(xi), int(yi))


def cover(base: Image.Image, key: str, t: float, dur: float, fx: float = 0.5, fy: float = 0.45,
          z0: float = 1.0, z1: float = 1.12) -> None:
    """Slow push-in. zoom_max on the cached bitmap is 1.18."""
    import cv2
    zoom_max = 1.18
    z = z0 + (z1 - z0) * ease(t / max(dur, 0.001))
    z = clamp(z, 1.0, zoom_max)
    big = assets().cover_base(key, zoom_max)
    bw, bh = big.size
    # float window so the push-in moves every frame, not in whole pixels
    zw, zh = (W * zoom_max / z), (H * zoom_max / z)
    zw, zh = min(zw, bw - 1), min(zh, bh - 1)
    cx = fx * bw + math.sin(t * 1.3) * 10
    cy = fy * bh + math.cos(t * 0.9) * 8
    x0 = clamp(cx - zw / 2, 0, bw - zw)
    y0 = clamp(cy - zh / 2, 0, bh - zh)
    scx, scy = W / zw, H / zh
    M = np.array([[scx, 0, -x0 * scx], [0, scy, -y0 * scy]], dtype=np.float32)
    warped = cv2.warpAffine(np.array(big), M, (W, H), flags=cv2.INTER_LINEAR,
                            borderMode=cv2.BORDER_REPLICATE)
    base.paste(Image.fromarray(warped), (0, 0))


def band_body(index: int) -> Image.Image:
    """Lower part of a band, the colored loop, without the printed level name."""
    sp = assets().bands[index]
    # the printed level name sits in the top of the loop
    top = int(sp.height * 0.42)
    return sp.crop((0, top, sp.width, sp.height))


def warp_stretch(sprite: Image.Image, amount: float, wobble: float) -> Image.Image:
    """Lengthen the real band image. amount 0..1, wobble in pixels."""
    import cv2
    arr = np.array(sprite)
    h, w = arr.shape[:2]
    extra = int(h * 0.42 * clamp(amount, 0, 1.4))
    oh = h + extra
    ys = np.linspace(0, h - 1, oh).astype(np.float32)
    xs = np.tile(np.linspace(0, w - 1, w, dtype=np.float32), (oh, 1))
    map_y = np.tile(ys[:, None], (1, w))
    phase = np.sin(np.linspace(0, math.pi, oh)).astype(np.float32)
    map_x = xs + (wobble * phase)[:, None]
    map_x = np.clip(map_x, 0, w - 1).astype(np.float32)
    map_y = np.clip(map_y, 0, h - 1).astype(np.float32)
    out = cv2.remap(arr, map_x, map_y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    nw = max(1, int(w * (1 - 0.14 * clamp(amount, 0, 1))))
    out = cv2.resize(out, (nw, oh), interpolation=cv2.INTER_LINEAR)
    return Image.fromarray(out)


def warp_grip(amount: float) -> Image.Image:
    """Compress the coil and ease the handles together. amount 0..1."""
    import cv2
    arr = np.array(assets().grip)
    h, w = arr.shape[:2]
    yy = np.linspace(0, 1, h, dtype=np.float32)[:, None]
    xx = np.linspace(0, 1, w, dtype=np.float32)[None, :]
    yy = np.broadcast_to(yy, (h, w)).copy()
    xx = np.broadcast_to(xx, (h, w)).copy()
    # spring sits in the top third; sample it from a taller source span so it looks squeezed
    spring_zone = np.clip((0.42 - yy) / 0.42, 0, 1) * np.clip(yy / 0.02, 0, 1)
    src_y = np.clip(yy - amount * 0.07 * spring_zone, 0, 1)
    # handles occupy the lower 70%. Pull source samples outward so the handles move inward.
    handle = np.clip((yy - 0.28) / 0.5, 0, 1)
    src_x = np.clip(xx + amount * 0.045 * (xx - 0.5) * handle, 0, 1)
    map_x = (src_x * (w - 1)).astype(np.float32)
    map_y = (src_y * (h - 1)).astype(np.float32)
    out = cv2.remap(arr, map_x, map_y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    return Image.fromarray(out)


def elastic_line(base: Image.Image, x0: float, x1: float, y: float, thick: int, sag: float) -> None:
    if x1 - x0 < 8:
        return
    n = 28
    pts = []
    for i in range(n + 1):
        u = i / n
        x = x0 + (x1 - x0) * u
        yy = y + sag * math.sin(u * math.pi)
        pts.append((x, yy))
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(overlay).line(pts, fill=RED + (255,), width=thick, joint="curve")
    base.alpha_composite(overlay)


def fill_yellow(base: Image.Image) -> None:
    d = ImageDraw.Draw(base)
    d.rectangle((0, 0, W, H), fill=YEL + (255,))


def blend(a: Image.Image, b: Image.Image, p: float) -> Image.Image:
    p = clamp(p, 0.0, 1.0)
    if p <= 0.001:
        return a
    if p >= 0.999:
        return b
    return Image.blend(a, b, p)
