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
- Detected tempo: 122.28 BPM
- Downbeat used, in the source file: 12.416 s
- That downbeat is placed at 0.46 s in the video. The hook text and the band snap land there.
- Video length: 12.350 s
- Music before SFX: -12.30 LUFS integrated, then -4.00 dB so the bed sits near -16.3 LUFS.
- Full mix, measured on the encoded mp4: -16.0 LUFS integrated, true peak -4.3 dBTP.
- Beat times in the video (seconds):

0.460, 0.951, 1.452, 1.943, 2.444, 2.935, 3.436, 3.927, 4.417, 4.919, 5.420, 5.911, 6.401, 6.903, 7.393, 7.895, 8.396, 8.887, 9.377, 9.879, 10.369, 10.871, 11.361, 11.863, 12.353

Cuts, caption pops, and the price ticks are placed on these beats. Whooshes start about 30 ms before a cut. The band snap is on the hook downbeat and on each stretch shot.

### Video 2: video-02-five-levels-60fps.mp4

- Track: Sounds Good
- Artist: Michael Ramir C.
- Listing page: https://mixkit.co/free-stock-music/funk/
- File downloaded from: https://assets.mixkit.co/music/1077/1077.mp3
- Local copy: ads/audio/sounds-good.mp3
- License: Mixkit Stock Music Free License, https://mixkit.co/license/#musicFree
- Detected tempo: 119.68 BPM
- Downbeat used, in the source file: 2.517 s
- That downbeat is placed at 0.46 s in the video. The hook text and the band snap land there.
- Video length: 12.460 s
- Music before SFX: -17.30 LUFS integrated, then +1.00 dB so the bed sits near -16.3 LUFS.
- Full mix, measured on the encoded mp4: -16.3 LUFS integrated, true peak -1.5 dBTP.
- Beat times in the video (seconds):

0.460, 0.961, 1.463, 1.964, 2.465, 2.956, 3.457, 3.969, 4.460, 4.972, 5.463, 5.964, 6.465, 6.956, 7.457, 7.969, 8.460, 8.961, 9.463, 9.953, 10.465, 10.956, 11.457, 11.959, 12.460

Cuts, caption pops, and the price ticks are placed on these beats. Whooshes start about 30 ms before a cut. The band snap is on the hook downbeat and on each stretch shot.

### Video 3: video-03-kits-60fps.mp4

- Track: Pop 04
- Artist: Grigoriy Nuzhny
- Listing page: https://mixkit.co/free-stock-music/funk/
- File downloaded from: https://assets.mixkit.co/music/696/696.mp3
- Local copy: ads/audio/pop-04.mp3
- License: Mixkit Stock Music Free License, https://mixkit.co/license/#musicFree
- Detected tempo: 110.29 BPM
- Downbeat used, in the source file: 7.093 s
- That downbeat is placed at 0.46 s in the video. The hook text and the band snap land there.
- Video length: 14.113 s
- Music before SFX: -11.90 LUFS integrated, then -4.40 dB so the bed sits near -16.3 LUFS.
- Full mix, measured on the encoded mp4: -16.4 LUFS integrated, true peak -3.3 dBTP.
- Beat times in the video (seconds):

0.460, 1.025, 1.569, 2.113, 2.657, 3.212, 3.745, 4.300, 4.844, 5.388, 5.932, 6.476, 7.031, 7.575, 8.108, 8.663, 9.196, 9.751, 10.295, 10.839, 11.393, 11.937, 12.481, 13.025, 13.569, 14.113

Cuts, caption pops, and the price ticks are placed on these beats. Whooshes start about 30 ms before a cut. The band snap is on the hook downbeat and on each stretch shot.

## Rebuild

From the repo root, with ffmpeg on PATH:

```
python3 -m pip install pillow numpy opencv-python-headless librosa soundfile fonttools brotli
python3 ads/src/v2_render.py all
```

The script reads product photos from `ads/ref`, `ads/ugc`, and `public/img`, the wordmark from `ads/src/logo-ink.png`, and Archivo from `public/fonts/archivo.woff2` (it writes static Black, Bold, and Medium instances into `ads/src/fonts/` on first run). Output lands in `ads/videos-v2/`. `preview` writes review frames to `/tmp/hl-preview` instead of the mp4s.
