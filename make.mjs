// node make.mjs [--check] <id> [<id> ...]
// Reads specs/<id>.json, downloads the clips, music and sounds it needs (media.json), and writes out/<id>.mp4 plus a contact sheet out/<id>.jpg.
// --check renders only a few stills to out/<id>-check.jpg. Use it first: it takes seconds and shows wrong text positions.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync as x } from 'node:child_process';
import { bundle } from '@remotion/bundler'; import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
const args = process.argv.slice(2), check = args.includes('--check'), ids = args.filter((a) => !a.startsWith('--')), W = 1080, H = 1920, FPS = 30;
const exe = process.env.CHROME || ['/opt/pw-browsers/chromium_headless_shell', '/opt/pw-browsers/chromium'].find(fs.existsSync);
const M = JSON.parse(fs.readFileSync('media.json', 'utf8'));
for (const d of ['clips', 'audio/sfx', 'public/cut', 'out']) fs.mkdirSync(d, { recursive: true });
const ff = (...a) => x('ffmpeg', ['-v', 'error', '-y', ...a.map(String)], { stdio: 'inherit' });
const get = (file, url) => { if (fs.existsSync(file) && fs.statSync(file).size > 1000) return; if (!url) throw new Error('No link for ' + file + ' in media.json'); x('curl', ['-sfL', '-m', '180', '-A', 'Mozilla/5.0', '-o', file, url], { stdio: 'inherit' }); };
const specs = ids.map((id) => ({ ...JSON.parse(fs.readFileSync(`specs/${id}.json`, 'utf8')), id }));
for (const s of specs) {
  for (const c of s.scenes || []) get(`clips/${c.clip}.mp4`, M.clips[c.clip]?.url);
  if (s.music) get(`audio/m${s.music.id}.mp3`, M.music[s.music.id]?.url);
  for (const c of s.sfx || []) get(`audio/sfx/${c.id}.mp3`, M.sfx[c.id]?.url);
  (s.scenes || []).forEach((c, i) => {
    const z = c.zoom || 1, sp = c.speed || 1.2, zx = c.zx ?? 0.5, zy = c.zy ?? c.cy ?? 0.5;
    const slow = sp < 0.7 && !check ? `minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=aobmc:vsbmc=1` : `fps=${FPS}`;
    ff('-ss', c.from, '-t', (c.dur * sp + 0.2).toFixed(3), '-i', `clips/${c.clip}.mp4`, '-an', '-vf', `scale=${Math.round(W * z)}:-2:flags=lanczos,crop=${W}:'min(ih,${H})':(iw-${W})*${zx}:(ih-min(ih\\,${H}))*${zy},scale=${W}:${H},setpts=(PTS-STARTPTS)/${sp},${slow}${c.eq ? ',eq=' + c.eq : ''}`, '-t', c.dur + 0.1, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 13, '-pix_fmt', 'yuv420p', `public/cut/${s.id}-${i}.mp4`);
  });
}
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
for (const s of specs) {
  const comp = s.lines ? 'Chat' : 'Native', o = { serveUrl, inputProps: s, browserExecutable: exe, chromiumOptions: { gl: 'swangle' } };
  const composition = await selectComposition({ ...o, id: comp }), n = composition.durationInFrames, d = n / FPS;
  if (check) {
    const at = [...new Set([0, ...(s.texts || []).map((t) => (t.at + Math.min(t.until, d)) / 2), ...(s.lines ? [d * 0.3, d * 0.6, d - 0.1] : [])].map((t) => Math.min(n - 1, Math.round(t * FPS))))];
    const f = []; for (const k of at) { const p = `out/${s.id}-s${k}.jpg`; await renderStill({ ...o, composition, frame: k, output: path.resolve(p), imageFormat: 'jpeg', jpegQuality: 85, scale: 0.35 }); f.push(p); }
    x('python3', ['-c', 'import sys\nfrom PIL import Image\ni=[Image.open(f).convert("RGB") for f in sys.argv[2:]]\no=Image.new("RGB",(sum(a.width+6 for a in i),i[0].height),"#f0f")\nx=0\nfor a in i:\n o.paste(a,(x,0)); x+=a.width+6\no.save(sys.argv[1],quality=85)', `out/${s.id}-check.jpg`, ...f], { stdio: 'inherit' });
    f.forEach((p) => fs.unlinkSync(p)); console.log(`out/${s.id}-check.jpg`, d.toFixed(1) + 's'); continue;
  }
  await renderMedia({ ...o, composition, codec: 'h264', crf: 17, muted: true, concurrency: 2, outputLocation: `out/${s.id}-v.mp4`, imageFormat: 'jpeg', jpegQuality: 95 });
  x('python3', ['mix.py', `specs/${s.id}.json`, `out/${s.id}.wav`, String(d)], { stdio: 'inherit' });
  ff('-i', `out/${s.id}-v.mp4`, '-i', `out/${s.id}.wav`, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', 48000, '-shortest', '-movflags', '+faststart', `out/${s.id}.mp4`);
  ff('-i', `out/${s.id}.mp4`, '-vf', `fps=${(8 / d).toFixed(4)},scale=216:-2,tile=8x1`, '-frames:v', 1, `out/${s.id}.jpg`);
  for (const e of ['-v.mp4', '.wav']) fs.rmSync(`out/${s.id}${e}`, { force: true });
  console.log(`out/${s.id}.mp4`, d.toFixed(1) + 's', (fs.statSync(`out/${s.id}.mp4`).size / 1e6).toFixed(1) + ' MB');
}
