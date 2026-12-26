// Voice-led edit: many short shots, words that pop with the voice, a timer and hand-drawn marks. No logo, price or end card.
import React from 'react';
import { AbsoluteFill, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
const Y = '#FFD23F', R = '#FF5A3C';
let loaded = false;
export const useBrandFont = () => {
  if (loaded || typeof document === 'undefined') return; loaded = true; const h = delayRender('font');
  new FontFace('XW', `url(${staticFile('fonts/ArchivoXWBlack.ttf')})`).load().then((f) => { (document as any).fonts.add(f); continueRender(h); });
};
export const noise = (t: number, s: number) => Math.sin(t * 12.9 + s) * 0.5 + Math.sin(t * 31.7 + s * 2.1) * 0.35 + Math.sin(t * 57.3 + s * 3.7) * 0.25;
const out = Easing.out(Easing.cubic), cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const Shot: React.FC<{ c: any; src: string; n: number }> = ({ c, src, n }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), p = spring({ frame: f, fps, config: { damping: 16, stiffness: 190, mass: 0.6 } });
  const z = 1 + (c.punch || 0) * (1 - p) + (c.push || 0) * (f / n) + (c.shake ? 0.025 : 0), k = c.shake || 0, t = f / fps;
  return <AbsoluteFill style={{ transform: `translate(${k * noise(t * 2.2, 1)}px,${k * noise(t * 2.2, 5)}px) rotate(${k * 0.02 * noise(t * 1.7, 9)}deg) scale(${z})`, filter: 'contrast(1.07) saturate(1.12)' }}><OffthreadVideo muted src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></AbsoluteFill>;
};

type W = { w: string; at: number; hot?: boolean; big?: number; under?: boolean };
const Word: React.FC<{ x: W; t0: number; size: number }> = ({ x, t0, size }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), l = f - (x.at - t0) * fps + 1.5, s = spring({ frame: l, fps, config: { damping: 12, stiffness: 260, mass: 0.5 } }), q = size * (x.big || 1);
  const u = (a: number) => interpolate(l, [3 + a, 11 + a], [1, 0], { ...cl, easing: out });
  return (
    <span style={{ display: 'inline-block', position: 'relative', fontSize: q, color: x.hot ? Y : '#fff', opacity: interpolate(l, [0, 2], [0, 1], cl), transform: `translateY(${(1 - s) * 34}px) scale(${0.6 + 0.4 * s})`, margin: '0 0.13em' }}>
      {x.w}
      {x.under ? <svg viewBox="0 0 300 40" preserveAspectRatio="none" style={{ position: 'absolute', left: '-3%', bottom: -q * 0.2, width: '106%', height: q * 0.3, overflow: 'visible' }}>
        <path d="M4 14 C 70 6, 180 2, 296 8" pathLength={1} strokeDasharray="1 1" strokeDashoffset={u(0)} fill="none" stroke={Y} strokeWidth={8} strokeLinecap="round" />
        <path d="M40 30 C 110 20, 190 18, 262 22" pathLength={1} strokeDasharray="1 1" strokeDashoffset={u(5)} fill="none" stroke={Y} strokeWidth={7} strokeLinecap="round" />
      </svg> : null}
    </span>
  );
};
export const Cap: React.FC<{ c: any }> = ({ c }) => (
  <div style={{ position: 'absolute', left: 40, right: 40, top: c.y ?? 1190, textAlign: 'center', fontFamily: 'XW', lineHeight: 1.0, letterSpacing: -2, transform: `rotate(${c.rot ?? -1.5}deg)`, textShadow: '0 6px 26px rgba(0,0,0,.6), 0 3px 6px rgba(0,0,0,.5)' }}>
    {c.lines.map((l: W[], i: number) => <div key={i} style={{ whiteSpace: 'nowrap', marginTop: i ? 10 : 0 }}>{l.map((x, j) => <Word key={j} x={x} t0={c.at} size={c.size ?? 104} />)}</div>)}
  </div>
);

const Timer: React.FC<{ at: number; n: number; big?: [number, number]; hide?: [number, number] }> = ({ at, n, big, hide }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps - at; if (t < 0 || (hide && t + at >= hide[0] && t + at < hide[1])) return null;
  const left = Math.max(0, n - t), num = Math.ceil(left), done = t >= n, inS = spring({ frame: t * fps, fps, config: { damping: 11, stiffness: 200, mass: 0.6 } }), tick = Math.exp(-(t % 1) * 9), hot = num <= 3;
  const g = big ? interpolate(t + at, [big[0], big[0] + 0.25, big[1] - 0.2, big[1]], [0, 1, 1, 0], cl) : 0, C = 2 * Math.PI * 100, d = done ? spring({ frame: (t - n) * fps, fps, config: { damping: 10, stiffness: 220, mass: 0.5 } }) : 0;
  return (
    <div style={{ position: 'absolute', left: 540 - 130, top: 290, width: 260, height: 260, transform: `scale(${(0.4 + 0.6 * inS) * (1 + 0.07 * tick + 0.42 * g + (done ? 0.16 * d : 0))}) rotate(${g * 5 * Math.sin(t * 16)}deg)`, opacity: inS }}>
      <svg viewBox="0 0 260 260" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <circle cx={130} cy={130} r={118} fill="rgba(22,18,14,.72)" />
        <circle cx={130} cy={130} r={100} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth={15} />
        <circle cx={130} cy={130} r={100} fill="none" stroke={done ? Y : hot ? R : Y} strokeWidth={15} strokeLinecap="round" strokeDasharray={`${C} ${C}`} strokeDashoffset={done ? 0 : C * (1 - left / n)} transform="rotate(-90 130 130)" />
        {done ? <path d="M84 134 L118 168 L180 98" fill="none" stroke="#fff" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={interpolate((t - n) * fps, [1, 9], [1, 0], cl)} /> : null}
      </svg>
      {done ? null : <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'XW', fontSize: num > 9 ? 100 : 122, color: '#fff', letterSpacing: -3 }}>{num}</div>}
    </div>
  );
};
const Draw: React.FC<{ m: any }> = ({ m }) => {
  const t = useCurrentFrame() / useVideoConfig().fps; if (t < m.at || t >= m.until) return null;
  return <svg viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, filter: 'drop-shadow(0 4px 8px rgba(0,0,0,.45))' }}>{m.d.map((d: string, i: number) => <path key={i} d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={interpolate(t, [m.at + i * 0.16, m.at + 0.26 + i * 0.16], [1, 0], { ...cl, easing: out })} fill="none" stroke={Y} strokeWidth={m.w || 14} strokeLinecap="round" strokeLinejoin="round" />)}</svg>;
};
const Count: React.FC<{ x: any }> = ({ x }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), s = spring({ frame: f, fps, config: { damping: 10, stiffness: 240, mass: 0.5 } });
  return <div style={{ position: 'absolute', left: 0, right: 0, top: x.y ?? 900, textAlign: 'center', fontFamily: 'XW', fontSize: 560, lineHeight: 1, color: Y, transform: `scale(${1.7 - 0.7 * s}) rotate(${-4 + 4 * s}deg)`, opacity: interpolate(f, [0, 2, 22, 29], [0, 1, 1, 0.0], cl), textShadow: '0 14px 60px rgba(0,0,0,.55), 0 6px 14px rgba(0,0,0,.45)' }}>{x.n}</div>;
};

export const Edit: React.FC<any> = (p) => {
  useBrandFont();
  const f = useCurrentFrame(), { fps, durationInFrames } = useVideoConfig(), t = f / fps, C = p.cuts || [];
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {C.map((c: any, i: number) => { const a = Math.round(c.at * fps), b = Math.round((C[i + 1]?.at ?? p.dur) * fps); return <Sequence key={i} from={a} durationInFrames={b - a}><Shot c={c} n={b - a} src={`cut/${p.id}-${i}.mp4`} /></Sequence>; })}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(14,11,8,.34) 0%, rgba(14,11,8,0) 22%, rgba(14,11,8,0) 48%, rgba(14,11,8,.34) 70%, rgba(14,11,8,.5) 100%)' }} />
      {p.bar ? <div style={{ position: 'absolute', left: 60, right: 60, top: 226, height: 16, borderRadius: 8, background: 'rgba(255,255,255,.32)', overflow: 'hidden' }}><div style={{ width: `${(100 * f) / (durationInFrames - 1)}%`, height: '100%', borderRadius: 8, background: Y }} /></div> : null}
      {p.timer ? <Timer {...p.timer} /> : null}
      {(p.marks || []).map((m: any, i: number) => <Draw key={i} m={m} />)}
      {(p.counts || []).map((x: any, i: number) => <Sequence key={i} from={Math.round(x.at * fps)} durationInFrames={Math.round(0.97 * fps)}><Count x={x} /></Sequence>)}
      {(p.caps || []).map((c: any, i: number) => { const a = Math.round(c.at * fps), b = Math.round(c.until * fps); return <Sequence key={i} from={a} durationInFrames={b - a}><Cap c={c} /></Sequence>; })}
    </AbsoluteFill>
  );
};
