# Music + effects for one spec, at about -14 LUFS. "cut" = seconds where the music stops for the punchline.
import json, sys, subprocess, numpy as np
s = json.load(open(sys.argv[1])); out = sys.argv[2]; D = float(sys.argv[3]); SR = 48000; N = int(D * SR)
def load(p, ss=0.0, t=None):
    a = ['ffmpeg', '-v', 'error', '-ss', str(ss)] + (['-t', str(t)] if t else []) + ['-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, dtype=np.float32).reshape(-1, 2).copy()
mix = np.zeros((N, 2), np.float32); rng = np.random.default_rng(3)
n = rng.standard_normal((N, 2)).astype(np.float32); n = np.stack([np.convolve(n[:, c], np.ones(24) / 24, 'same') for c in (0, 1)], 1); mix += n * 0.006   # room tone
m = s.get('music')
if m:
    a = load(f"audio/m{m['id']}.mp3", m.get('from', 0), D + 0.3)[:N]; a /= max(1e-6, np.sqrt((a ** 2).mean())) / 0.16; g = np.ones(len(a), np.float32) * m.get('vol', 1.0)
    for x, y in m.get('cut', []): g[int(x * SR):int(y * SR)] = 0
    k = int(0.012 * SR); g = np.convolve(np.pad(g, (k, k), 'edge'), np.ones(k) / k, 'same')[k:-k]; e = int(0.03 * SR); a[:e] *= np.linspace(0, 1, e)[:, None]; a[-e:] *= np.linspace(1, 0, e)[:, None]; mix[:len(a)] += a * g[:, None]
for x in s.get('sfx', []):
    a = load(f"audio/sfx/{x['id']}.mp3", x.get('from', 0), x.get('dur')); a /= max(1e-6, np.abs(a).max()); e = min(len(a), int(0.02 * SR)); a[-e:] *= np.linspace(1, 0, e)[:, None]
    i = int(x['at'] * SR); j = min(N, i + len(a)); mix[i:j] += a[:j - i] * x.get('vol', 0.5)
mix = np.tanh(mix * 1.05); raw = out + '.raw'; mix.astype(np.float32).tofile(raw)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR), out], check=True); subprocess.run(['rm', raw])
