# Home Loopz ad: three style directions

One video per style, all with the video-01 "No gym needed" content (hook, products, offer, end card), so they compare side by side. 60 fps, 1080x1920, beat-synced hard cuts.

| Style | File | Look |
|---|---|---|
| A, Real life | style-a-real-life-60fps.mp4 | Full-bleed lifestyle photos and the real studio product photos, with big white kinetic captions. No cutouts at all: every product is shown in its original photo. |
| B, Bold flat | style-b-bold-flat-60fps.mp4 | Solid color blocks (purple, yellow, cream, red, ink) that change on every beat, with large clean product cutouts and no shadows. No product ever sits on its own color. |
| C, Studio | style-c-studio-60fps.mp4 | Light warm studio backdrop with large, crisp cutouts. Each product has a soft floor shadow made from its own outline. Left-aligned editorial captions with a red rule. |

Stills: `frames/style-*-hook.jpg`, `-middle.jpg`, `-end.jpg`. Contact sheets with both sides of every cut: `frames/style-*-contact.jpg`. Product crops and 3x edge zooms: `frames/checks/`.

## Why the boxes were there, and the fix

- **v3 shadow boxes.** `paste_center` in v2_lib.py blurred a drop shadow on a layer cut to the sprite's tight bounding box, so the blur was clipped into a straight-edged rectangle (offset 10, 18 px). The old cutouts had only a 2 px margin.
- **Halo in the cutouts.** The site cutouts (`public/img/cut-*.webp`) have soft, blobby masks that are bigger than the product. The rembg mask on the studio photos also picked up the gray studio shadow, which left a light rim around the grip and bag.
- **Fix.** New cutouts come from the real photos in `ads/ref`, built by `ads/src/cutouts.py` (output in `ads/cutouts/`). The backdrop is one flat color, so the matte is a color key: a pixel counts as product when it is dark or colored, and the light, neutral studio shadow is left out. Real openings, like the inside of the grip, stay open. The light highlights on the grip rim are added back where the open-source rembg isnet model agrees. Edge pixels take the nearest product color, so there is no fringe. Each sprite has a 24 px transparent margin. The new renderer draws no shadows, plates or cards behind any cutout. Style C's floor shadow is drawn on a padded layer from the product's footprint, so it can't have a straight edge.

## Checks (ads/src/styles_verify.py, results in frames/checks/verify.json)

- All three: 1080x1920, 60/1 fps, H.264 High, yuv420p, AAC 48 kHz stereo, faststart.
- Loudness: A -16.0 LUFS / -4.2 dBTP, B -16.3 / -1.5, C -16.4 / -3.1.
- Length: A 12.35 s, B 12.45 s, C 13.55 s. End card 2.5 to 2.7 s, with "Shop at homeloopz.com", the logo and "Starter kit $24.99" on the final frame.
- Nothing behind the products: every 4th frame and both frames at every cut are decoded from the MP4 and compared with the same frame rendered without products. In a ring 3 to 60 px around each product, the largest difference is codec noise (99.9th percentile 9 of 255 in B, 8 in C). For C, the floor shadow under each base is left out of this check and was checked by eye.
- Safe zones: no text, logo or product outside y 250 to 1470 or x > 940. Captions are 6 words or fewer.

Music: Mixkit free license, the same tracks as v3 (A Motivating Mornings, B Sounds Good, C Pop 04). See ../videos-v3/MUSIC-LICENSES.md.

Rebuild: `python3 ads/src/cutouts.py && python3 ads/src/styles_render.py all && python3 ads/src/styles_verify.py`
