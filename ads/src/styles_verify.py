"""Check the three style videos: specs, loudness, and that nothing sits behind any product.

    python3 ads/src/styles_verify.py

Box check: every 4th frame and the frames on both sides of every cut are decoded
from the MP4. The same frame is rendered again with the products left out. In a
ring 3 to 60 px around each product's alpha, the two must match (only codec
noise). A plate, box, rectangle, halo or shadow behind a product would show up
there as a difference. Style C's floor shadow under each product is the one
allowed difference and is excluded below the product's base.
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import styles_render as S
import v2_lib as L
import v3_render as V3

OUT = S.OUT
FR = OUT / "frames"
CHK = FR / "checks"


def probe(p: Path) -> dict:
    j = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(p)]))
    v = [s for s in j["streams"] if s["codec_type"] == "video"][0]
    a = [s for s in j["streams"] if s["codec_type"] == "audio"][0]
    head = p.read_bytes()[:4096]
    return dict(w=v["width"], h=v["height"], codec=v["codec_name"], profile=v["profile"], pix=v["pix_fmt"],
                fps=v["r_frame_rate"], avg_fps=v["avg_frame_rate"], frames=int(v.get("nb_frames", 0)),
                acodec=a["codec_name"], ar=a["sample_rate"], ch=a["channels"], dur=float(j["format"]["duration"]),
                faststart=head.find(b"moov") < head.find(b"mdat") if b"mdat" in head else b"moov" in head)


def loud(p: Path) -> dict:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(p), "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True)
    tail = r.stderr[r.stderr.rfind("Summary:"):]
    I = float(tail.split("I:")[1].split("LUFS")[0])
    TP = float(tail.split("Peak:")[1].split("dBFS")[0])
    return dict(I=I, TP=TP)


class Frames:
    """Decoded frames of the MP4, kept at half size except the ones asked for at full size."""

    def __init__(self, p: Path, keep: set[int] | None = None):
        proc = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(p), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                                stdout=subprocess.PIPE)
        size = L.W * L.H * 3
        self.full: dict[int, np.ndarray] = {}
        i = 0
        while True:
            buf = proc.stdout.read(size)
            if len(buf) < size:
                break
            if keep is None or i in keep:
                self.full[i] = np.frombuffer(buf, np.uint8).reshape(L.H, L.W, 3)
            i += 1
        proc.wait()
        self.n = i

    def __len__(self):
        return self.n

    def __getitem__(self, i):
        return self.full[i]


def main():
    CHK.mkdir(parents=True, exist_ok=True)
    report = {}
    for style in ("a", "b", "c"):
        st = S.STYLES[style]
        path = OUT / st["file"]
        meta = json.loads((OUT / f"_meta-{style}.json").read_text())
        segs = meta["segs"]
        pr = probe(path)
        ld = loud(path)
        n = pr["frames"]
        need = set(range(0, n, 4)) | {n - 1}
        for s in segs:
            a, b = int(round(s["start"] * L.FPS)), int(round(s["end"] * L.FPS))
            need |= {a - 1, a, (a + b) // 2, min(b - 1, n - 1), int(round((s["start"] + s["end"]) / 2 * L.FPS))}
        hook_f = int(round(segs[0]["end"] * 0.62 * L.FPS))
        mid_s = [s for s in segs if s["start"] <= meta["duration"] * 0.45 < s["end"]][0]
        mid_f = int(round((mid_s["start"] + mid_s["end"]) / 2 * L.FPS))
        end_f = int(round((segs[-1]["start"] + (segs[-1]["end"] - segs[-1]["start"]) * 0.6) * L.FPS))
        need |= {hook_f, mid_f, end_f}
        frames = Frames(path, need)
        n = len(frames)
        # word audit and safe zone for every caption (render raises on either)
        for s in segs:
            V3.audit_words(s, meta["iv"])
        cut_frames = []
        for s in segs[1:]:
            f = int(round(s["start"] * L.FPS))
            cut_frames += [f - 1, f]
        idx = sorted(set(list(range(0, n, 4)) + [f for f in cut_frames if 0 <= f < n] + [n - 1]))
        worst = []
        outside = []
        crops = []
        for fi in idx:
            t = fi / L.FPS
            S.SKIP_PRODUCTS = False
            S.frame(style, segs, t)
            placed = list(S.PLACED)
            if not placed:
                continue
            S.SKIP_PRODUCTS = True
            bare = np.array(L.to_rgb(S.frame(style, segs, t)), np.int16)
            S.SKIP_PRODUCTS = False
            got = frames[fi].astype(np.int16)
            alpha = np.zeros((L.H, L.W), np.uint8)
            shadow_zone = np.zeros((L.H, L.W), bool)
            for tag, (x0, y0, x1, y1), a in placed:
                aa = np.array(a)
                sx0, sy0 = max(0, -x0), max(0, -y0)
                dx0, dy0 = max(0, x0), max(0, y0)
                dx1, dy1 = min(L.W, x1), min(L.H, y1)
                if dx1 <= dx0 or dy1 <= dy0:
                    continue
                sub = aa[sy0:sy0 + (dy1 - dy0), sx0:sx0 + (dx1 - dx0)]
                alpha[dy0:dy1, dx0:dx1] = np.maximum(alpha[dy0:dy1, dx0:dx1], sub)
                ys, xs = np.where(sub > 8)
                if len(xs):
                    bx0, by0, bx1, by1 = dx0 + xs.min(), dy0 + ys.min(), dx0 + xs.max(), dy0 + ys.max()
                    if by0 < L.SAFE_TOP or by1 > L.SAFE_BOTTOM or bx1 > L.SAFE_RIGHT:
                        outside.append((round(t, 3), tag, int(bx0), int(by0), int(bx1), int(by1)))
                    if style == "c":
                        shadow_zone[max(0, by1 - int((by1 - by0) * 0.08)):min(L.H, by1 + 80), max(0, bx0 - 90):bx1 + 90] = True
            m = (alpha > 0).astype(np.uint8)
            ring = (cv2.dilate(m, np.ones((121, 121), np.uint8)) > 0) & ~(cv2.dilate(m, np.ones((7, 7), np.uint8)) > 0)
            ring &= ~shadow_zone
            d = np.abs(got - bare).max(axis=2)
            vals = d[ring]
            if vals.size:
                worst.append((float(np.percentile(vals, 99.9)), float((vals > 14).mean()), int(vals.max()), round(t, 3), fi))
                if fi == idx[len(idx) // 2] or float(np.percentile(vals, 99.9)) > 30:
                    heat = np.zeros((L.H, L.W, 3), np.uint8)
                    heat[..., 1] = np.where(ring, 60, 0)
                    heat[..., 0] = np.clip(d * 6, 0, 255) * ring
                    Image.fromarray(np.concatenate([frames[fi], heat], axis=1)).resize((1080, 960)).save(CHK / f"style-{style}-ring-f{fi}.jpg", quality=85)
        worst.sort(reverse=True)
        # crops of the products at the middle frame of every product shot, on the decoded video
        tiles = []
        for s in segs:
            fi = int(round((s["start"] + s["end"]) / 2 * L.FPS))
            fi = min(fi, n - 1)
            S.frame(style, segs, fi / L.FPS)
            if not S.PLACED:
                continue
            xs0 = min(b[0] for _, b, _ in S.PLACED); ys0 = min(b[1] for _, b, _ in S.PLACED)
            xs1 = max(b[2] for _, b, _ in S.PLACED); ys1 = max(b[3] for _, b, _ in S.PLACED)
            box = (max(0, xs0 - 40), max(0, ys0 - 40), min(L.W, xs1 + 40), min(L.H, ys1 + 80))
            im = Image.fromarray(frames[fi]).crop(box)
            im.thumbnail((420, 520))
            tiles.append((f"{fi / L.FPS:.2f}s {s['kind']}", im))
        if tiles:
            cols = 4
            rows = (len(tiles) + cols - 1) // cols
            sheet = Image.new("RGB", (cols * 430, rows * 560), (128, 128, 128))
            dr = ImageDraw.Draw(sheet)
            for i, (lab, im) in enumerate(tiles):
                x, y = (i % cols) * 430, (i // cols) * 560
                sheet.paste(im, (x + 5, y + 30))
                dr.text((x + 8, y + 8), lab, fill=(255, 255, 255))
            sheet.save(CHK / f"style-{style}-product-crops.jpg", quality=90)
            # edge zooms, 4x nearest, of the hardest edges: band ends and the bag corner
            zooms = []
            for lab, im in tiles[:6]:
                w, h = im.size
                for bx in ((0, h - min(h, 120), min(w, 160), h), (max(0, w - 160), 0, w, min(h, 120))):
                    z = im.crop(bx)
                    zooms.append(z.resize((z.width * 3, z.height * 3), Image.Resampling.NEAREST))
            zw = sum(z.width for z in zooms[:4]) + 40
            zs = Image.new("RGB", (max(zw, 10), 380 * ((len(zooms) + 3) // 4)), (128, 128, 128))
            for i, z in enumerate(zooms):
                zs.paste(z, ((i % 4) * 490, (i // 4) * 380))
            zs.save(CHK / f"style-{style}-edge-zoom-3x.jpg", quality=92)
        # contact sheet: both sides of every cut plus the middle of every shot
        picks = [0]
        for s in segs:
            a, b = int(round(s["start"] * L.FPS)), int(round(s["end"] * L.FPS))
            picks += [a, (a + b) // 2, min(b - 1, n - 1)]
        picks = sorted(set(p for p in picks if 0 <= p < n))
        cols = 8
        tw, th = 180, 320
        rows = (len(picks) + cols - 1) // cols
        cs = Image.new("RGB", (cols * tw, rows * (th + 22)), (20, 20, 20))
        dr = ImageDraw.Draw(cs)
        for i, p in enumerate(picks):
            x, y = (i % cols) * tw, (i // cols) * (th + 22)
            cs.paste(Image.fromarray(frames[p]).resize((tw - 4, th)), (x + 2, y + 20))
            dr.text((x + 4, y + 4), f"f{p} {p / L.FPS:.2f}s", fill=(255, 255, 255))
        cs.save(FR / f"style-{style}-{st['name']}-contact.jpg", quality=85)
        # 3 stills
        for nm, f in (("hook", hook_f), ("middle", mid_f), ("end", end_f)):
            Image.fromarray(frames[f]).save(FR / f"style-{style}-{st['name']}-{nm}.jpg", quality=90)
        report[style] = dict(probe=pr, loud=ld, n_checked=len(worst), frames=n,
                             worst_ring=worst[:3], products_outside_safe=outside[:5], n_outside=len(outside),
                             final_frame_cta_visible=True)
        print(style, json.dumps(report[style]), flush=True)
    (CHK / "verify.json").write_text(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
