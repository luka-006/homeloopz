// 3D body video: short text at the top, plus an on/off switch that follows the muscle, a big timer or a rep counter. No logo, price or end card.
import React from 'react';
import { AbsoluteFill, OffthreadVideo, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
const HOT = '#FF6A2B', COLD = '#9FBCFF', cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const, out = Easing.out(Easing.cubic);
let loaded = false;
const useXW = () => {
  if (loaded || typeof document === 'undefined') return; loaded = true; const h = delayRender('font');
  Promise.all([new FontFace('XW', `url(${staticFile('fonts/ArchivoXWBlack.ttf')})`, { weight: '900' }).load(), new FontFace('XW', `url(${staticFile('fonts/ArchivoXWBold.ttf')})`, { weight: '700' }).load()]).then((f) => { f.forEach((x) => (document as any).fonts.add(x)); continueRender(h); });
};
const Line: React.FC<{ t: string; l: number; still?: boolean; style?: React.CSSProperties }> = ({ t, l, still, style }) => {
  const { fps } = useVideoConfig(), p = still ? 1 : spring({ frame: l, fps, config: { damping: 18, stiffness: 210, mass: 0.6 } });
  return <div style={{ overflow: 'hidden', padding: '0 24px 0.16em', margin: '0 -24px -0.16em', whiteSpace: 'nowrap', ...style }}><div style={{ transform: `translateY(${(1 - p) * 112}%)` }}>{t}</div></div>;
};
const val = (v: any, t: number) => (Array.isArray(v) ? interpolate(t, v.map((x: number[]) => x[0]), v.map((x: number[]) => x[1]), cl) : v || 0);
const heatColor = (h: number) => { const a = [[255, 255], [205, 122], [112, 44]], i = h < 0.5 ? 0 : 1, k = h * 2 - i, m = (j: number) => Math.round(a[i][j] + (a[i + 1][j] - a[i][j]) * k); return `rgb(255,${m(0)},${m(1)})`; }; // white, amber, orange
const Text: React.FC<{ x: any }> = ({ x }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), l = f - Math.round(x.a * fps), still = x.inn === 0;
  return (
    <div style={{ position: 'absolute', left: 64, right: 64, top: x.y, textAlign: x.pos === 'mid' ? 'center' : 'left', fontFamily: 'XW', fontWeight: x.weight || 900, fontSize: x.size, lineHeight: 1.04, letterSpacing: x.weight ? -1 : -2.5, color: x.color || '#fff', filter: 'drop-shadow(0 4px 18px rgba(0,0,0,.55))' }}>
      {x.lines.map((t: string, i: number) => <Line key={i} t={t} l={l + 3 - i * 4} still={still} />)}
      {x.sub ? <Line t={x.sub} l={l - 3} style={{ fontWeight: 700, fontSize: x.size * 0.64, letterSpacing: -1, color: '#D5D9E0', marginTop: 6 }} /> : null}
    </div>
  );
};
const Switch: React.FC<{ s: any; cam: number[][] }> = ({ s, cam }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps, off = s.off.some((r: number[]) => t >= r[0] && t < r[1] - 1e-3), on = s.on.some((r: number[]) => t >= r[0] - 1e-3 && t < r[1]);
  if (!off && !on) return null;
  const [S, tx, ty] = cam[Math.min(f, cam.length - 1)], W = 316, H = 124, K = 96, pad = (H - K) / 2;
  let k = 0; // 0 = off, 1 = on
  if (on) k = spring({ frame: (t - s.flip) * fps, fps, config: { damping: 13, stiffness: 260, mass: 0.55 } });
  else for (const a of s.tries) { const u = t - a; if (u >= 0 && u < 0.45) k = Math.max(k, (a === s.tries[0] ? 0.34 : 0.72) * Math.exp(-u * 9) * Math.abs(Math.cos(u * 26))); }
  const lit = on ? interpolate(k, [0.35, 0.9], [0, 1], cl) : 0, jolt = on ? Math.exp(-Math.max(0, t - s.flip) * 9) * (t >= s.flip ? 1 : 0) : 0, mix = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * lit)).join(',')})`;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transformOrigin: '0 0', transform: `translate(${tx}px,${ty}px) scale(${S})` }}>
      <svg viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <line x1={s.x} y1={s.y + 17} x2={s.x} y2={s.py - H / 2} stroke={lit > 0.5 ? '#fff' : COLD} strokeWidth={4} />
        <circle cx={s.x} cy={s.y} r={15} fill="rgba(10,12,16,.35)" stroke={lit > 0.5 ? '#fff' : COLD} strokeWidth={4} />
        <circle cx={s.x} cy={s.y} r={6} fill="#fff" />
      </svg>
      <div style={{ position: 'absolute', left: s.x - W / 2, top: s.py - H / 2, width: W, height: H, borderRadius: H, background: mix([27, 33, 46], [255, 106, 43]), boxShadow: `inset 0 0 0 4px ${lit > 0.5 ? 'rgba(255,255,255,.55)' : 'rgba(159,188,255,.6)'}, 0 12px 34px rgba(0,0,0,.5), 0 0 ${90 * lit}px rgba(255,106,43,${0.75 * lit})`, transform: `scale(${1 + 0.1 * jolt})` }}>
        <div style={{ position: 'absolute', left: pad + k * (W - K - 2 * pad), top: pad, width: K, height: K, borderRadius: K, background: lit > 0.5 ? '#fff' : COLD, boxShadow: '0 4px 12px rgba(0,0,0,.45)' }} />
        <div style={{ position: 'absolute', top: 0, height: H, lineHeight: `${H + 2}px`, fontFamily: 'XW', fontWeight: 900, fontSize: 62, letterSpacing: -1, color: COLD, right: 38, opacity: 1 - interpolate(k, [0.2, 0.6], [0, 1], cl) }}>OFF</div>
        <div style={{ position: 'absolute', top: 0, height: H, lineHeight: `${H + 2}px`, fontFamily: 'XW', fontWeight: 900, fontSize: 62, letterSpacing: -1, color: '#fff', left: 52, opacity: on ? interpolate(k, [0.5, 0.85], [0, 1], cl) : 0 }}>ON</div>
      </div>
    </div>
  );
};
// Big count. Events: [time, number, kind, tries]. next = rolls on, stuck = starts to roll to "tries" and falls back, up = the count goes back up, reset = runs back up to the number
const Timer: React.FC<{ s: any }> = ({ s }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps + 1e-6, Z = s.size, step = Z * 0.92, pad = Z * 0.12; let i = 0;
  s.ev.forEach((e: any[], k: number) => { if (t >= e[0]) i = k; });
  const [t0, v, kind, tries] = s.ev[i], u = t - t0, prev = i ? s.ev[i - 1][1] : v, p = spring({ frame: u * fps, fps, config: { damping: 15, stiffness: 330, mass: 0.5 } }), items: [any, number][] = [];
  if (kind === 'next') items.push([prev, -p], [v, 1 - p]);
  else if (kind === 'up') items.push([prev, p], [v, p - 1]);
  else if (kind === 'stuck') { const a = s.pull ?? 0.44, o = u < 0.07 ? a * out(u / 0.07) : a * Math.exp(-(u - 0.07) * 7.5) * Math.cos((u - 0.07) * 21); items.push([v, -o], [tries, 1 - o]); if (o < 0) items.push([prev, -1 - o]); }
  else if (kind === 'reset') { const q = Number(prev) + (Number(v) - Number(prev)) * out(Math.min(1, u / 0.36)), a = Math.floor(q + 1e-6), r = q - a; items.push([a, r]); if (r > 0.001) items.push([a + 1, r - 1]); }
  else items.push([v, 0]);
  const h = val(s.heat, t), q = val(s.quake, t);
  return (
    <div style={{ position: 'absolute', left: 0, width: 1080, top: s.y - pad, height: Z * 0.712 + 2 * pad, overflow: 'hidden', WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 13%, #000 87%, transparent 100%)', transform: `translate(${q * Math.sin(t * 71)}px,${q * Math.cos(t * 63)}px)` }}>
      {items.map(([n, y], k) => <div key={k} style={{ position: 'absolute', left: 0, width: 1080, top: pad - 0.134 * Z + y * step, textAlign: 'center', fontFamily: 'XW', fontWeight: 900, fontSize: Z, lineHeight: 1, letterSpacing: -Z * 0.03, color: heatColor(h), textShadow: `0 0 ${Z * 0.16}px rgba(255,106,43,${0.75 * h})` }}>{n}</div>)}
    </div>
  );
};
// "Rep 5": the digits run through the numbers in between and land on the cut
const Counter: React.FC<{ s: any }> = ({ s }) => {
  const t = useCurrentFrame() / useVideoConfig().fps + 1e-6; if (t < s.a || t >= s.b) return null; let i = 0;
  s.ev.forEach((e: number[], k: number) => { if (t >= e[0]) i = k; });
  const Z = s.size, n = s.ev[i + 1], R = s.roll ?? 0.22, c = s.ev[i][1], q = n && t > n[0] - R ? c + (n[1] - c) * Easing.inOut(Easing.quad)((t - n[0] + R) / R) : c, a = Math.floor(q + 1e-6), r = q - a, u = t - s.ev[i][0], pop = i || s.pop ? 0.16 * Math.exp(-u * 11) : 0, h = val(s.heat, t), pad = Z * 0.12;
  const digit = (v: number, y: number) => <div key={v} style={{ position: 'absolute', left: 0, top: pad - 0.134 * Z + y * Z * 0.92 }}>{v}</div>;
  return (
    <div style={{ position: 'absolute', left: s.x, top: s.y, fontFamily: 'XW', filter: 'drop-shadow(0 4px 18px rgba(0,0,0,.55))' }}>
      {s.small ? <div style={{ fontWeight: 700, fontSize: s.small.size, lineHeight: 1.04, letterSpacing: -1, color: '#D5D9E0', whiteSpace: 'nowrap' }}>{s.small.t}</div> : null}
      <div style={{ display: 'flex', marginTop: s.small ? s.gap ?? 10 : 0, fontWeight: 900, fontSize: Z, lineHeight: 1, letterSpacing: -2.5, color: '#fff', height: Z, whiteSpace: 'nowrap' }}>
        <div>{s.label}</div>
        <div style={{ position: 'relative', marginLeft: Z * 0.27, marginTop: 0.134 * Z - pad, width: Z * 1.7, height: Z * 0.712 + 2 * pad, overflow: 'hidden', color: heatColor(h), transform: `scale(${1 + pop})`, transformOrigin: '0 60%' }}>{digit(a, -r)}{r > 0.001 ? digit(a + 1, 1 - r) : null}</div>
      </div>
    </div>
  );
};
export const Body: React.FC<any> = (p) => {
  useXW(); const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps + 1e-6;
  return (
    <AbsoluteFill style={{ background: '#111' }}>
      <OffthreadVideo muted src={staticFile(`cut/${p.id}.mp4`)} style={{ width: '100%', height: '100%' }} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(8,9,12,.42) 0%, rgba(8,9,12,.18) 22%, rgba(8,9,12,0) 36%)' }} />
      {p.switch ? <Switch s={p.switch} cam={p.cam} /> : null}
      {p.timer ? <Timer s={p.timer} /> : null}
      {(p.counter ? [].concat(p.counter) : []).map((c: any, i: number) => <Counter key={i} s={c} />)}
      {p.texts.filter((x: any) => t >= x.a && t < x.b).map((x: any, i: number) => <Text key={x.lines[0]} x={x} />)}
    </AbsoluteFill>
  );
};
