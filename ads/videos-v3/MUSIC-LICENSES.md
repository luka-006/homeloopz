# Music, sound effects, and beat maps

The three ads use three different tracks. Each one is background in a video, trimmed to the ad, with synthesized sound effects on top. They are not sold or posted as standalone songs.

## License

Source of the license text: the Mixkit Stock Music Free License, read on 16 Dec 2026 at https://mixkit.co/license/#musicFree and the license body at https://mixkit.co/license/modal/musicFree/.

The license says: items under the Mixkit Stock Music Free License can be used in commercial and non-commercial projects for free. You are not allowed to use them in CDs or DVDs, video games, or TV or radio broadcast. You are also not allowed to remix them or incorporate them in a music-only track, claim them as your own, or register them on any rights management service.

These files are online Meta ads (Reels and Stories), which is a commercial video project. They are not a TV or radio broadcast, and the music is not released on its own. Attribution is not required. The Mixkit music FAQ (https://mixkit.co/free-stock-music/) lists online advertisements as a use.

Each track's own listing carries `copyrightNotice: Mixkit Stock Music Free License` and `license: https://mixkit.co/license/#musicFree` in the page JSON-LD. Those listing pages were fetched and checked. No track here is marked as a vocal song. Mixkit's tags for them are instrumental (bass, drums, brass). A spectrogram pass did not show sung lyrics. That check is not a vocal detector, so a buried chop is still possible. None of the listings say Content ID registered.

The raw MP3s are kept in `ads/audio/` so the ads can be rebuilt. Mixkit hosts the same files for free. Do not reupload them to a stock site or a music distributor.

## Sound effects

Snap, whoosh, and tick are synthesized in `ads/src/v2_audio.py` (numpy oscillators and noise). No downloaded sound effect library, so there is no third-party SFX license to clear.

## Tracks

### Video 1: video-01-no-gym-60fps.mp4

- Track: Motivating Mornings
- Artist: Ahjay Stelino
- Listing page: https://mixkit.co/free-stock-music/tag/motivational/
- File downloaded from: https://assets.mixkit.co/music/33/33.mp3
- Local copy: ads/audio/motivating-mornings.mp3
- License: Mixkit Stock Music Free License, https://mixkit.co/license/#musicFree
- Detected tempo: 121.03 BPM
- Downbeat used, in the source file: 12.416 s
- That downbeat is placed at 0.46 s in the video. The hook text and the band snap land there.
- Video length: 12.350 s
- Music before SFX: -12.30 LUFS integrated, then -4.00 dB so the bed sits near -16.3 LUFS.
- Full mix: -16.00 LUFS integrated, true peak -4.30 dBTP.
- Beat times in the video (seconds):

0.460, 0.956, 1.452, 1.947, 2.443, 2.939, 3.434, 3.930, 4.426, 4.922, 5.417, 5.913, 6.409, 6.905, 7.400, 7.896, 8.392, 8.888, 9.383, 9.879, 10.375, 10.870, 11.366, 11.862, 12.358

- Grid fit residual against the detected beats: 6.5 ms max.
- Cut-to-beat error after 60 fps frame rounding: max 0.47 frames (pass is 3 frames, ideal is 1.5).
Cuts are hard, on this grid. Caption pops and price ticks use the same beats. Whooshes start about 30 ms before a cut. The band snap is on the hook downbeat and on each stretch shot.

### Video 2: video-02-five-levels-60fps.mp4

- Track: Sounds Good
- Artist: Michael Ramir C.
- Listing page: https://mixkit.co/free-stock-music/funk/
- File downloaded from: https://assets.mixkit.co/music/1077/1077.mp3
- Local copy: ads/audio/sounds-good.mp3
- License: Mixkit Stock Music Free License, https://mixkit.co/license/#musicFree
- Detected tempo: 120.04 BPM
- Downbeat used, in the source file: 2.517 s
- That downbeat is placed at 0.46 s in the video. The hook text and the band snap land there.
- Video length: 12.450 s
- Music before SFX: -17.30 LUFS integrated, then +1.00 dB so the bed sits near -16.3 LUFS.
- Full mix: -16.30 LUFS integrated, true peak -1.50 dBTP.
- Beat times in the video (seconds):

0.460, 0.960, 1.460, 1.960, 2.459, 2.959, 3.459, 3.959, 4.459, 4.958, 5.458, 5.958, 6.458, 6.958, 7.458, 7.957, 8.457, 8.957, 9.457, 9.957, 10.457, 10.957, 11.456, 11.956, 12.456

- Grid fit residual against the detected beats: 10.0 ms max.
- Cut-to-beat error after 60 fps frame rounding: max 0.50 frames (pass is 3 frames, ideal is 1.5).
Cuts are hard, on this grid. Caption pops and price ticks use the same beats. Whooshes start about 30 ms before a cut. The band snap is on the hook downbeat and on each stretch shot.

### Video 3: video-03-kits-60fps.mp4

- Track: Pop 04
- Artist: Grigoriy Nuzhny
- Listing page: https://mixkit.co/free-stock-music/funk/
- File downloaded from: https://assets.mixkit.co/music/696/696.mp3
- Local copy: ads/audio/pop-04.mp3
- License: Mixkit Stock Music Free License, https://mixkit.co/license/#musicFree
- Detected tempo: 109.95 BPM
- Downbeat used, in the source file: 7.093 s
- That downbeat is placed at 0.46 s in the video. The hook text and the band snap land there.
- Video length: 14.100 s
- Music before SFX: -11.90 LUFS integrated, then -4.40 dB so the bed sits near -16.3 LUFS.
- Full mix: -16.40 LUFS integrated, true peak -1.80 dBTP.
- Beat times in the video (seconds):

0.460, 1.006, 1.551, 2.097, 2.643, 3.188, 3.734, 4.280, 4.825, 5.371, 5.917, 6.463, 7.008, 7.554, 8.100, 8.645, 9.191, 9.736, 10.282, 10.828, 11.374, 11.919, 12.465, 13.011, 13.556, 14.102

- Grid fit residual against the detected beats: 15.4 ms max.
- Cut-to-beat error after 60 fps frame rounding: max 0.49 frames (pass is 3 frames, ideal is 1.5).
Cuts are hard, on this grid. Caption pops and price ticks use the same beats. Whooshes start about 30 ms before a cut. The band snap is on the hook downbeat and on each stretch shot.

## Rebuild

From the repo root, with ffmpeg on PATH:

```
python3 -m pip install pillow numpy opencv-python-headless librosa soundfile fonttools brotli "rembg[cpu]"
python3 ads/src/v3_render.py all
```

The script reads product photos from `ads/ref`, `ads/ugc`, and `public/img`, the wordmark from `ads/src/logo-ink.png`, and Archivo from `public/fonts/archivo.woff2` (it writes static Black, Bold, and Medium instances into `ads/src/fonts/` on first run). Kit photos are cut out with rembg `isnet-general-use` (not the default bria model), then a hard alpha. Output lands in `ads/videos-v3/`. `preview` writes review frames to `/tmp/hl-preview` instead of the mp4s.
