# Home Loopz video kit

**Status 2026-12-26:** Luka turned down the plain style (one label on a stock clip). Those specs are in `archive/`, don't post them. The new style is in `edits/`: voice, words that pop with the voice, a cut about every second, zooms, drawn marks, sound effects. It still needs his yes.

    python3 cutedit.py edits/e01-hold.json     # cuts the shots from the 4K clips in clips/<id>-4k.mp4
    python3 clean.py edits/e01-hold.json       # removes other brands' lettering from the band
    node edit.mjs --check e01-hold             # stills
    node edit.mjs e01-hold                     # out/e01-hold.mp4

Makes short vertical videos (1080x1920) that look like something a person posted, not like an ad. Everything runs locally and is free: Remotion, ffmpeg, TikTok Sans, Pexels clips, Mixkit music and sounds.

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

1. The first frame already moves and already has the text. No intro, no logo.
2. The first line is something the viewer has said or felt, or a question they want answered. Seven words is better than twelve.
3. Something changes by second 2 to 3 (cut, sound stops, the joke turns).
4. 7 to 11 seconds. End on the joke or the tip, then it loops.
5. No price, no logo, no link, no "shop now", no end card. The bio does the selling.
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
- TikTok Sans: SIL Open Font License (`public/fonts/OFL.txt`).
- Pexels clips: free for commercial use, no credit needed. We still name the author in the caption.
- Mixkit music and sounds: free for commercial social media posts and online ads.
