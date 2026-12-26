// A real clip with TikTok-style text on it. No logo, no price, no end card.
import React from 'react';
import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig, random } from 'remotion';
import { FONT, useFont } from './font';

export type Scene = { clip: string; from: number; dur: number; speed?: number; cy?: number; zoom?: number; zx?: number; zy?: number; shake?: number; push?: number };
export type Txt = { t: string; at: number; until: number; y: number; kind?: 'label' | 'dark' | 'outline' | 'list'; size?: number; x?: number };
export type Mark = { at: number; until: number; d: string; w?: number };
export type Props = { id: string; scenes: Scene[]; texts: Txt[]; marks?: Mark[] };
export const total = (p: Props) => p.scenes.reduce((n, s) => n + s.dur, 0) || 1;

const Clip: React.FC<{ s: Scene; src: string }> = ({ s, src }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), n = s.dur * fps;
  const k = s.shake ? s.shake : 0, dx = k * (random('x' + Math.floor(f / 1)) - 0.5) * 2, dy = k * (random('y' + Math.floor(f / 1)) - 0.5) * 2;
  const z = 1 + (s.push || 0) * (f / n) + (k ? 0.03 : 0);
  return <AbsoluteFill style={{ transform: `translate(${dx}px,${dy}px) scale(${z})` }}><OffthreadVideo muted src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></AbsoluteFill>;
};

const Text: React.FC<{ x: Txt }> = ({ x }) => {
  const lines = x.t.split('\n'), size = x.size || (x.kind === 'list' ? 46 : 62);
  if (x.kind === 'list')
    return (
      <div style={{ position: 'absolute', top: x.y, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
        <div style={{ background: 'rgba(255,255,255,.95)', borderRadius: 26, padding: '34px 44px 38px', fontFamily: FONT, fontWeight: 600, fontSize: size, lineHeight: 1.34, color: '#111', whiteSpace: 'pre' }}>
          {lines.map((l, i) => <div key={i} style={{ fontWeight: i === 0 ? 800 : 600, minHeight: size * 0.62 }}>{l}</div>)}
        </div>
      </div>
    );
  if (x.kind === 'outline')
    return (
      <div style={{ position: 'absolute', top: x.y, left: 60, right: 60, textAlign: 'center', transform: `translateX(${x.x || 0}px)`, fontFamily: FONT, fontWeight: 800, fontSize: size, lineHeight: 1.16, color: '#fff', WebkitTextStroke: `${Math.round(size * 0.17)}px #000`, paintOrder: 'stroke fill', whiteSpace: 'pre-line' } as any}>{x.t}</div>
    );
  return (
    <div style={{ position: 'absolute', top: x.y, left: 0, right: 0, transform: `translateX(${x.x || 0}px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: FONT, fontWeight: 700, fontSize: size, lineHeight: 1.12, color: x.kind === 'dark' ? '#fff' : '#000' }}>
      {lines.map((l, i) => <div key={i} style={{ background: x.kind === 'dark' ? '#000' : '#fff', borderRadius: 18, padding: '12px 30px 16px', marginTop: i ? -8 : 0, whiteSpace: 'pre' }}>{l}</div>)}
    </div>
  );
};

export const Native: React.FC<Props> = (p) => {
  useFont();
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps;
  let at = 0;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {p.scenes.map((s, i) => { const from = Math.round(at * fps); at += s.dur; return <Sequence key={i} from={from} durationInFrames={Math.round(at * fps) - from}><Clip s={s} src={`cut/${p.id}-${i}.mp4`} /></Sequence>; })}
      {(p.marks || []).filter((m) => t >= m.at && t < m.until).map((m, i) => { const q = Math.min(1, (t - m.at) / 0.28); return <svg key={i} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}><path d={m.d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - q} fill="none" stroke="#ff2d2d" strokeWidth={m.w || 13} strokeLinecap="round" strokeLinejoin="round" /></svg>; })}
      {p.texts.filter((x) => t >= x.at && t < x.until).map((x, i) => <Text key={i} x={x} />)}
    </AbsoluteFill>
  );
};
