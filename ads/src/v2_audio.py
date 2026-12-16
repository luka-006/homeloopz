"""Beat detection, synthesized sound effects, and the loudness mix.

Sound effects are synthesized here (no third-party recording). Music is a
trimmed Mixkit track. See ads/videos-v2/MUSIC-LICENSES.md.
"""
from __future__ import annotations

import subprocess
from pathlib import Path

import numpy as np

SR = 48000


def load_mono(path: Path) -> np.ndarray:
    import librosa
    y, _sr = librosa.load(str(path), sr=SR, mono=True)
    return y.astype(np.float32)


def detect_beats(y: np.ndarray) -> tuple[float, np.ndarray]:
    import librosa
    tempo, frames = librosa.beat.beat_track(y=y, sr=SR, units="frames", tightness=100)
    tempo = float(np.atleast_1d(tempo)[0])
    times = librosa.frames_to_time(frames, sr=SR)
    # Keep the tempo in a range where a beat is a cut, not a half-bar.
    if tempo < 85 and len(times) > 4:
        tempo *= 2
        mid = (times[:-1] + times[1:]) / 2
        times = np.sort(np.concatenate([times, mid]))
    elif tempo > 165 and len(times) > 4:
        tempo /= 2
        times = times[::2]
    return tempo, times


def _rms(y: np.ndarray, t: float, win: float = 1.2) -> float:
    a = int(t * SR)
    b = int((t + win) * SR)
    if b <= a or a >= len(y):
        return 0.0
    seg = y[a:min(b, len(y))]
    return float(np.sqrt(np.mean(seg * seg) + 1e-12))


def choose_downbeat(y: np.ndarray, times: np.ndarray, need_s: float = 16.0) -> int:
    """Earliest strong downbeat that stays energetic for the whole ad.

    Skips a quiet intro and any window that drops out (an EDM-style hole).
    """
    if len(times) < 16:
        raise RuntimeError("not enough beats in the track")
    energies = np.array([_rms(y, t, 0.5) for t in times])
    hi = float(np.quantile(energies, 0.72))
    floor = hi * 0.62
    for i in range(len(times) - 8):
        if i % 4 != 0:
            continue
        t = float(times[i])
        if t < 0.8 or t + need_s > len(y) / SR - 0.2:
            continue
        window = energies[i:i + 24]
        if len(window) < 16:
            continue
        if float(window.min()) < floor * 0.55:
            continue
        if float(np.median(window[:8])) < floor:
            continue
        return i
    # fall back to the loudest downbeat with enough tail
    best, best_e = None, -1.0
    for i in range(0, len(times) - 8, 4):
        t = float(times[i])
        if t + need_s > len(y) / SR - 0.2:
            break
        e = float(np.median(energies[i:i + 12]))
        if e > best_e:
            best, best_e = i, e
    if best is None:
        raise RuntimeError("no usable downbeat")
    return best


def _env(n: int, decay: float) -> np.ndarray:
    t = np.arange(n, dtype=np.float32) / SR
    return np.exp(-decay * t)


def sfx_snap() -> np.ndarray:
    """Short rubber-band snap: a click, a low thump, and a decaying twang."""
    n = int(0.22 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(7)
    noise = rng.standard_normal(n).astype(np.float32)
    click = np.sin(2 * np.pi * 2100 * t) * _env(n, 70)
    body = np.sin(2 * np.pi * 120 * t) * _env(n, 22)
    freq = 380 + 140 * np.exp(-t * 18)
    twang = np.sin(2 * np.pi * freq * t) * _env(n, 11)
    rustle = noise * _env(n, 28)
    y = 0.42 * click + 0.55 * body + 0.38 * twang + 0.18 * rustle
    return _peak(y, 0.55)


def sfx_whoosh() -> np.ndarray:
    n = int(0.20 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    rng = np.random.default_rng(11)
    noise = rng.standard_normal(n).astype(np.float32)
    # A simple one-pole lowpass whose cutoff opens then closes.
    out = np.empty(n, dtype=np.float32)
    acc = 0.0
    for i in range(n):
        # cutoff follows a hump
        u = i / (n - 1)
        openness = math_sin_hump(u)
        coef = 0.08 + 0.55 * openness
        acc += coef * (noise[i] - acc)
        out[i] = acc
    hump = np.maximum(np.sin(np.pi * np.clip(t / t[-1], 0, 1)), 0) ** 2
    return _peak(out * hump.astype(np.float32), 0.32)


def math_sin_hump(u: float) -> float:
    import math
    return math.sin(math.pi * u)


def sfx_tick() -> np.ndarray:
    n = int(0.07 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    y = np.sin(2 * np.pi * 2600 * t) * _env(n, 85)
    y += 0.45 * np.sin(2 * np.pi * 620 * t) * _env(n, 40)
    return _peak(y.astype(np.float32), 0.40)


def _peak(y: np.ndarray, level: float) -> np.ndarray:
    p = float(np.max(np.abs(y))) + 1e-9
    return (y / p * level).astype(np.float32)


SFX = {
    "snap": sfx_snap,
    "whoosh": sfx_whoosh,
    "tick": sfx_tick,
}


def _place(buf: np.ndarray, sig: np.ndarray, t: float, gain: float = 1.0) -> None:
    a = int(t * SR)
    if a >= len(buf) or a < -len(sig):
        return
    if a < 0:
        sig = sig[-a:]
        a = 0
    b = min(len(buf), a + len(sig))
    buf[a:b] += sig[: b - a] * gain


def render_wav(music: np.ndarray, t0: float, duration: float, events: list[tuple[float, str]],
               out: Path, music_lufs: float = -16.3) -> dict:
    """Trim music, lay synthesized SFX on top, hit about -16 LUFS, true peak under -1 dBTP.

    events are (time_in_video_seconds, 'snap'|'whoosh'|'tick').
    """
    n = int(round(duration * SR))
    a0 = int(t0 * SR)
    bed = np.zeros(n, dtype=np.float32)
    src = music[a0:a0 + n]
    bed[: len(src)] = src
    # tiny fade so the trim does not click, and a short tail fade
    fi = int(0.04 * SR)
    fo = int(0.35 * SR)
    bed[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
    if fo < n:
        bed[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)

    music_path = out.with_suffix(".music.wav")
    _write(music_path, np.stack([bed, bed], axis=1))
    measured = measure_loudness(music_path)
    gain_db = music_lufs - measured["I"]
    gain = float(10 ** (gain_db / 20))
    bed *= gain

    fx = np.zeros(n, dtype=np.float32)
    for t, kind in events:
        _place(fx, SFX[kind](), t, gain=1.0)
    # SFX sit on top but stay short and quieter than the music peaks.
    mix = bed + fx * 0.72
    stereo = np.stack([mix, mix], axis=1)
    raw = out.with_suffix(".raw.wav")
    _write(raw, stereo)
    # True-peak limiter. Sample-peak limiters still overshoot on inter-sample peaks,
    # so this pass targets -1.5 dBTP and keeps the mix near -16 LUFS.
    subprocess.check_call([
        "ffmpeg", "-y", "-loglevel", "error", "-i", str(raw),
        "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
        str(out),
    ])
    final = measure_loudness(out)
    if final["TP"] > -1.0:
        # one more hard ceiling, low enough that the true peak stays under -1 dBTP
        again = out.with_suffix(".lim.wav")
        subprocess.check_call([
            "ffmpeg", "-y", "-loglevel", "error", "-i", str(out),
            "-af", "alimiter=limit=0.71:attack=1:release=40:level=0:latency=1",
            str(again),
        ])
        again.replace(out)
        final = measure_loudness(out)
    music_path.unlink(missing_ok=True)
    raw.unlink(missing_ok=True)
    return {
        "music_I": measured["I"],
        "music_gain_db": gain_db,
        "mix_I": final["I"],
        "mix_TP": final["TP"],
    }


def _write(path: Path, stereo: np.ndarray) -> None:
    import soundfile as sf
    sf.write(str(path), stereo, SR, subtype="PCM_16")


def measure_loudness(path: Path) -> dict:
    """ffmpeg ebur128 integrated LUFS and true peak."""
    p = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    text = p.stderr
    I = TP = None
    # The summary block is at the end. Take the last I: and the last Peak: under True peak.
    lines = text.splitlines()
    for i, line in enumerate(lines):
        s = line.strip()
        if s.startswith("I:") and "LUFS" in s:
            I = float(s.split()[1])
        if s.startswith("Peak:") and "dBFS" in s:
            TP = float(s.split()[1])
    if I is None or TP is None:
        raise RuntimeError(f"ebur128 parse failed for {path}:\n{text[-800:]}")
    return {"I": I, "TP": TP}
