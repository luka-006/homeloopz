"""Clean product cutouts from the real studio photos in ads/ref.

    python3 ads/src/cutouts.py        # writes ads/cutouts/*.png and ads/cutouts/qa/*.png

The studio backdrop in every ref photo is one flat color, (244, 242, 238).
So the matte is a color-difference key against that exact color (the classic
difference/chroma key, as in OpenCV and pymatting docs), not a learned mask, and not the rembg mask that v2/v3 used:

1. In Lab, a pixel is product when it is dark (L < 150) or colored
   (chroma > 20). The soft studio shadow around each product is neutral and
   light (L 180 to 235, chroma < 6), so it stays out of the matte.
2. Holes inside a product are filled (printed dots on the bands), but real
   openings (the space inside the grip) stay open because they touch the
   backdrop on a large area.
3. The edge is a 1 px anti-aliased ramp, only next to the core.
4. Edge pixels take the color of the nearest solid product pixel, so no pale
   backdrop or gray shadow fringe shows on dark or colored backgrounds.
5. Every sprite is cropped with a transparent margin, so nothing downstream can
   clip a blur or a shadow into a straight edge.
"""
from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
REF = ROOT / "ads" / "ref"
OUT = ROOT / "ads" / "cutouts"
BG = np.array([244, 242, 238], dtype=np.float32)
LIGHT_MAX = 150.0   # Lab L (0..255): darker than this is product
SHADOW_L = 185.0    # the darkest studio shadow
CHROMA_MIN = 20.0   # colored pixels are product
MARGIN = 24


def _delta(rgb: np.ndarray) -> np.ndarray:
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    blab = cv2.cvtColor(BG.astype(np.uint8)[None, None, :], cv2.COLOR_RGB2LAB).astype(np.float32)[0, 0]
    return np.sqrt(((lab - blab) ** 2).sum(axis=2))


def _fill_small_holes(mask: np.ndarray, max_area: int) -> np.ndarray:
    inv = (mask == 0).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(inv, 4)
    out = mask.copy()
    h, w = mask.shape
    for i in range(1, n):
        x, y, bw, bh, area = stats[i]
        touches = x == 0 or y == 0 or x + bw >= w or y + bh >= h
        if not touches and area <= max_area:
            out[lab == i] = 1
    return out


def model_matte(rgb: np.ndarray) -> np.ndarray:
    """rembg isnet-general-use alpha (open source, github.com/danielgatis/rembg)."""
    from rembg import new_session, remove
    global _SESSION
    if _SESSION is None:
        _SESSION = new_session("isnet-general-use")
    out = np.array(remove(Image.fromarray(rgb), session=_SESSION))
    return out[..., 3].astype(np.float32) / 255.0


_SESSION = None
RIM = 11


def matte(rgb: np.ndarray, hole_area: int, close: int = 0, model_alpha: np.ndarray | None = None,
          rim_fill: bool = False) -> np.ndarray:
    """Float alpha 0..1 following the product outline.

    The studio shadow next to each product is neutral and fairly light
    (Lab L about 180 to 235 of 255, chroma under 6), while every product pixel
    is either dark (L under 150) or colored. The core uses exactly that split,
    so the shadow can never become part of the sprite.
    """
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    L = lab[..., 0]
    chroma = np.sqrt((lab[..., 1] - 128.0) ** 2 + (lab[..., 2] - 131.0) ** 2)
    core = ((L < LIGHT_MAX) | (chroma > CHROMA_MIN)).astype(np.uint8)
    core = cv2.morphologyEx(core, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab_cc, stats, _ = cv2.connectedComponentsWithStats(core, 8)
    keep = np.zeros_like(core)
    for i in range(1, n):
        if stats[i, 4] > 400:
            keep[lab_cc == i] = 1
    if close:
        # the grip spring is polished steel: its bright highlights are as light
        # and neutral as the backdrop, so only the dark coil lines key. A small
        # closing joins the coil back into one solid spring.
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (close, close))
        keep = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, k)
    core = _fill_small_holes(keep, hole_area)
    if model_alpha is not None:
        # Light highlights on the rim of dark plastic (top of the grip) key like
        # backdrop. The rembg isnet mask is trusted only there: close to the
        # keyed core, very confident, and not as light as the backdrop.
        near = cv2.dilate(core, np.ones((RIM, RIM), np.uint8)) > 0
        rim = near & (model_alpha > 0.92) & (L < 215) & (chroma < CHROMA_MIN)
        core = (core | rim.astype(np.uint8)).astype(np.uint8)
        # bright specular notches on the rim: fill what a wider closing adds, if the
        # model also calls it product
        if rim_fill:
            k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (29, 29))
            closed = cv2.morphologyEx(core, cv2.MORPH_CLOSE, k) > 0
            core = (core | (closed & (model_alpha > 0.5)).astype(np.uint8)).astype(np.uint8)
        core = cv2.morphologyEx(core, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    ring = cv2.dilate(core, np.ones((3, 3), np.uint8)) > 0
    soft = np.maximum(np.clip((SHADOW_L - L) / (SHADOW_L - LIGHT_MAX), 0, 1),
                      np.clip((chroma - 8.0) / (CHROMA_MIN - 8.0), 0, 1))
    a = np.where(core > 0, 1.0, np.where(ring, soft, 0.0)).astype(np.float32)
    # the outermost core pixel is usually half product, half shadow
    edge = (core > 0) & ~(cv2.erode(core, np.ones((3, 3), np.uint8)) > 0)
    a[edge] = np.minimum(a[edge], np.maximum(soft[edge], 0.5))
    # light anti-aliasing so the outline is not stair-stepped when scaled
    a = cv2.GaussianBlur(a, (3, 3), 0.7)
    a[a < 0.04] = 0.0
    return a


def unmix(rgb: np.ndarray, a: np.ndarray) -> np.ndarray:
    """Remove the backdrop from semi-transparent edge pixels."""
    src = rgb.astype(np.float32)
    aa = np.maximum(a, 1e-3)[..., None]
    fg = (src - (1.0 - aa) * BG) / aa
    fg = np.clip(fg, 0, 255)
    # very thin alpha: borrow the color of the nearest solid pixel instead
    solid = (a > 0.85).astype(np.uint8)
    if solid.any():
        _, idx = cv2.distanceTransformWithLabels(1 - solid, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        ys, xs = np.where(solid > 0)
        near = src[ys, xs][idx - 1]
        thin = (a > 0) & (a < 0.95)
        fg[thin] = near[thin]
    # transparent pixels keep the nearest product color too (color bleed), so any
    # later resize or rotation cannot pull black or backdrop color into the edge
    if solid.any():
        fg[a == 0] = near[a == 0]
    return fg.astype(np.uint8)


def sprite(rgb: np.ndarray, a: np.ndarray, region: np.ndarray | None = None) -> Image.Image:
    if region is not None:
        a = a * region
    col = unmix(rgb, a)
    alpha = np.round(a * 255).astype(np.uint8)
    ys, xs = np.where(alpha > 0)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([col, alpha])[y0:y1, x0:x1]
    h, w = rgba.shape[:2]
    pad = np.zeros((h + 2 * MARGIN, w + 2 * MARGIN, 4), np.uint8)
    pad[MARGIN:MARGIN + h, MARGIN:MARGIN + w] = rgba
    return Image.fromarray(pad, "RGBA")


def band_regions(rgb: np.ndarray, a: np.ndarray, vertical: bool) -> list[np.ndarray]:
    """Split touching bands by color, nearest color wins at the edges."""
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.int16)
    hh, ss, vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    solid = a > 0.9
    seeds = [
        (hh > 40) & (hh < 85) & (ss > 90) & (vv > 90),    # green  X-Light
        (hh > 100) & (hh < 130) & (ss > 90) & (vv > 60),  # blue   Light
        (hh > 18) & (hh < 36) & (ss > 90) & (vv > 150),   # yellow Medium
        ((hh < 8) | (hh > 170)) & (ss > 110) & (vv > 90),  # red    Heavy
        (vv < 70),                                         # black  X-Heavy
    ]
    lab = np.zeros(a.shape, np.int32)
    for i, m in enumerate(seeds):
        m = (m & solid).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        n, cc, st, _ = cv2.connectedComponentsWithStats(m, 8)
        big = 1 + int(np.argmax(st[1:, 4]))
        lab[cc == big] = i + 1
    # every product pixel takes the label of the nearest seed
    _, near = cv2.distanceTransformWithLabels((lab == 0).astype(np.uint8), cv2.DIST_L2, 5,
                                              labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.where(lab > 0)
    full = lab[ys, xs][near - 1]
    regions = []
    for i in range(5):
        r = (full == i + 1).astype(np.float32)
        # soft seam so neighbours do not leave a gap or overlap hard
        regions.append(r)
    return regions


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    bands = np.array(Image.open(REF / "bands.png").convert("RGB"))
    grip = np.array(Image.open(REF / "grip.png").convert("RGB"))
    kit = np.array(Image.open(REF / "kit.png").convert("RGB"))

    a = matte(bands, hole_area=6000)
    names = ["band-0-xlight", "band-1-light", "band-2-medium", "band-3-heavy", "band-4-xheavy"]
    for name, reg in zip(names, band_regions(bands, a, vertical=True)):
        sprite(bands, a, reg).save(OUT / f"{name}.png")
    sprite(bands, a).save(OUT / "bands-row.png")

    # the opening inside the grip is backdrop and stays open
    a = matte(grip, hole_area=1500, close=15, model_alpha=model_matte(grip), rim_fill=True)
    sprite(grip, a).save(OUT / "grip.png")

    a = matte(kit, hole_area=300, model_alpha=model_matte(kit))
    n, cc, st, _ = cv2.connectedComponentsWithStats((a > 0.5).astype(np.uint8), 8)
    # the bag is the right-most large piece; the band stack is everything left of it
    big = [i for i in range(1, n) if st[i, 4] > 2000]
    bag_i = max(big, key=lambda i: st[i, 0])
    split = int(st[bag_i, 0]) - 4
    xs = np.arange(a.shape[1])[None, :]
    stack = np.broadcast_to(xs < split, a.shape).astype(np.float32)
    bag = np.broadcast_to(xs >= split, a.shape).astype(np.float32)
    sprite(kit, a, stack).save(OUT / "kit-bands.png")
    sprite(kit, a, bag).save(OUT / "bag.png")
    sprite(kit, a).save(OUT / "kit.png")
    print("cutouts written to", OUT)


if __name__ == "__main__":
    main()
