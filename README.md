# Home Loopz video kit

**Status 2026-12-26**

- **Sales video (`edits/s01-january.json`): the current direction.** Built after Luka said the videos must make people buy the kit. Still waiting for his yes. How it works is below.
- 3D body style (`archive/b01` to `b03`): Luka turned it down, it only shows exercises and does not sell anything. Don't post them.
- Voice-led edit of stock clips (`archive/e01-hold.json`): Luka turned it down. Don't post it.
- Plain style, one label on a stock clip (`archive/h01` to `h14`): Luka turned it down. Don't post them.

To run an old spec anyway, copy it from `archive/` back to `edits/` or `specs/`.

## Sales video

Every video has to sell. Order: a reason to stop scrolling, the product early, what is in the kit, how it is used, the price, where to buy. The style Luka likes is voice, word-by-word captions in white and yellow in the heavy wide font, fast cuts, real product photos, an end card with the price.

    npm ci
    pip install numpy opencv-python-headless pillow --break-system-packages   # only if they are missing
    python3 salesprep.py                                      # once, about 1 min: makes the drop clip and the phone layer
    python3 salescut.py edits/s01-january.json                # crops the exercise clips, makes the end card background
    node sales.mjs --check --at=0,3.5,5.6,9.4,13,19.5 s01-january   # stills, look at them first
    node sales.mjs s01-january                                # picture, out/s01-january-v.mp4, about 5 min
    python3 mixbody.py edits/s01-january.json out/s01-january.wav   # voice, music, effects
    ffmpeg -i out/s01-january-v.mp4 -i out/s01-january.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/no-gym-this-january.mp4

`s01-january` (20.3 s): "Don't join a gym this January", $69 payments pile up on a phone while the visits drop to 0, five bands land on it, $24.99 once, five levels, three moves, the 30-day plan, end card.

- `src/Phone.tsx` draws our own pages on the lit screen of a photographed phone (`jan/quads.json` holds the screen corners, `jan/quad.py` finds them in a new picture). `src/Sales.tsx` holds the scenes. All times, words and camera moves are in the spec.
- Pictures (`public/jan/phone.jpg`, `plan.jpg`) and the drop (`jan/drop-raw.mp4`) are AI-made from the real product photos: check band colors and labels on every new one. The bands in the level shot and on the end card are cut from the supplier's real photos. `moves/` are the realistic clips from the first ads.
- Cost: nano_banana_3 0.75 credits per 2K picture and 2 per 4K, minimax_h3 8 per 4 s clip, elevenlabs_v4 (voice Quinn) about 2 per script.
- The gym price is the US average of the Health & Fitness Association for 2024. Keep the source line on screen, and check the number again before using it in a new year.
- The voice speaks for the shop. Never let it sound like a customer.
- AI label on when posting. Every video needs Luka's yes before it is scheduled or posted.

## 3D body style (turned down)

The specs are in `archive/`, copy one back to `edits/` to run it. The look: a silver faceless mannequin in a dark studio, a plain green loop band, and muscles that light up orange when they work. One idea or joke per video, few words, hard cuts on the beat, a loop that makes sense. No voice, price, logo or link, and that is why it was turned down.

    npm ci
    pip install numpy opencv-python-headless pillow --break-system-packages   # only if they are missing
    python3 bodyprep.py                                       # once, a few minutes: smooth 72 fps versions of the clips
    python3 bodybase.py edits/b02-trainer.json --stills 0,5.9,10.3 look.jpg   # picture only, a few frames
    python3 bodybase.py edits/b02-trainer.json                # picture track in public/cut/, about 1 min
    node body.mjs --check --at=0,5.9,10.3 b02-trainer         # stills with the text, look at them first
    node body.mjs b02-trainer                                 # picture, text and sound in out/, about 3 min

| Spec | Idea | Length |
|---|---|---|
| `b01-desk` | glutes are OFF from 9 to 5, two exercises with a band, same chair 10 minutes later, ON | 11.7 s |
| `b02-trainer` | trainer says "10 more seconds" and the count gets stuck, then starts again | 11.7 s |
| `b03-reps` | 15 banded squats, rep 1 to rep 15 get hotter, then "Round 1 of 3" | 8.7 s |

The three clips (`body/`, made with Higgsfield minimax_h3 from still images, static camera). Frames are those of the 72 fps versions, 316 in all:

- `desk`: slumped and cold up to 100, the glutes light up from 105, brightest around 192, sits upright by 230. Frames 105 to 130 are lit but still slumped, good for a flicker.
- `bridge`: starts to move at 45, at the top from 245 on. The glow grows from 96 to 230. Hips drop about 11 px in the close-up between frame 250 and 225, that is how the tremble works.
- `squat`: stands up to 28, lowest at 210. The glow grows from 120 to 216.
- `band.jpg`: close-up of hands pulling the band over the knees.

A new exercise costs about 8 Higgsfield credits per 4 s clip and about 1 per image (start and end pose). New videos from the clips that are here cost nothing.

In a spec (`edits/b0*.json`): `cuts` say which clip, how time runs (`rep` = one repetition, `hold` = stay at the top and tremble, `grind` = one slow repetition, `keys`, `lin`), the camera, `glow` (1 = as filmed, below 1 cooler, above 1 hotter), `embers`, `quake`, `warm` (heat that stays in the metal). `hits` are the beats that shake the picture. `texts`, `switch`, `timer` and `counter` are drawn by `src/Body.tsx`. `audio` is mixed by `mixbody.py`. The music has a beat of 0.728 s and a bar of 2.913 s, cuts sit on it.

These videos are AI-made pictures: post them with the AI label on (`isAiGenerated` for TikTok and Instagram). Every video needs Luka's yes before it is scheduled or posted.

## Older styles

    python3 cutedit.py edits/e01-hold.json     # cuts the shots from the 4K clips in clips/<id>-4k.mp4
    python3 clean.py edits/e01-hold.json       # removes other brands' lettering from the band
    node edit.mjs --check e01-hold             # stills
    node edit.mjs e01-hold                     # out/e01-hold.mp4

The first version made short vertical videos (1080x1920) that look like something a person posted, not like an ad. Everything runs locally and is free: Remotion, ffmpeg, TikTok Sans, Pexels clips, Mixkit music and sounds.

## How to make a video

    npm ci
    pip install numpy pillow --break-system-packages     # only if they are missing
    node make.mjs --check h08-stairs                      # a few stills in out/h08-stairs-check.jpg, look at them first
    node make.mjs h08-stairs                              # out/h08-stairs.mp4 and a contact sheet out/h08-stairs.jpg

Clips, music and sounds are downloaded on first use from the links in `media.json`. They are not stored here because their licenses don't allow passing the files on.

## Posting it through vidIQ

1. `vidiq_social_post_list` with `_save_result_to_file: true`, then `python3 plan.py <that file>`: days already scheduled, next free slots, specs not posted yet.
2. `vidiq_video_upload` with `localFile` (path, `stat -c %s`, video/mp4) and `_save_result_to_file: true`, then `python3 upload.py <that file>`, then `vidiq_video_upload` with only the `uploadId` until `status` is `ready`.
3. `vidiq_social_post_draft_create` with the `uploadId` as media, the spec's `caption` as text, and the next free slot as `publishAt`. A draft is not public. Publishing needs Luka's yes for that video.

## A spec (`specs/<id>.json`)

- `scenes`: clip id from `media.json`, `from` (second in the clip), `dur` (seconds in the video), `speed`. Optional: `zoom`, `zx`, `zy` (0 to 1, which part to keep), `shake` (pixels), `push` (slow zoom).
- `texts`: `t`, `at`, `until`, `y` (top edge, 0 to 1920). `kind`: none = white label with black text, `dark` = black label for bright clips, `outline` = white text with a black edge, `list`. Optional `size`, `x`.
- `marks`: red hand-drawn lines (SVG path), for "look here".
- `music`: id, `from`, `vol`, `cut` = parts where the music stops for the punchline.
- `sfx`: id, `at`, `vol`, `dur`.
- A chat video has `name`, `hook`, `lines` (who: them, me, note) and `hold` instead of scenes.
- `caption`: the text for the post.

## Rules for every video

1. The first frame already moves and already has the text. No intro.
2. The first line is something the viewer has said or felt, or a question they want answered. Seven words is better than twelve.
3. Something changes by second 2 to 3 (cut, sound stops, the joke turns).
4. 15 to 21 seconds for a sales video. End on the price and the address, held for at least 2.5 seconds.
5. It has to sell: product early, a reason to buy, what is in the kit, the price, where to buy. (The old rule was no price and no logo. Luka turned those videos down.)
6. No made-up reviews, customers or results. No medical claims, no before and after, no comments about anyone's body or weight.
7. People in the clips are models. Never say they use or recommend the product, and never make them look bad.
8. Tips must be true and safe for a beginner.
9. Keep text between y 200 and 1550 and off faces. The app's buttons cover the rest.
10. No brand names or logos of other companies in the picture.
11. Plain, short English for the US. No em dashes, no emojis in the video.

## What works in this niche (checked December 2026)

- Someone already doing the exercise in frame one, one line of text, music only, 8 to 12 seconds.
- Jokes about how hard a small band is, partner and dog jokes, "texts from my glutes".
- One simple tip that saves money or fixes an annoying problem.
- Motion graphics and product shots did worst for us: 88 % skipped.

## Licenses

- Remotion: free for a company of up to 3 people.
- TikTok Sans and Archivo: SIL Open Font License (`public/fonts/OFL.txt`, `public/fonts/OFL-Archivo.txt`).
- Pexels clips: free for commercial use, no credit needed. We still name the author in the caption.
- Mixkit music and sounds: free for commercial social media posts and online ads.
