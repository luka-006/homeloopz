// Sales video: a phone with a gym page, the bands land on it, levels, moves, the plan, end card. Everything is driven by edits/<id>.json.
import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { useBrandFont, noise } from './Edit';
import { useFont } from './font';
import { JoinPage, Payments, PlanPage, Screen } from './Phone';
const Y = '#FFD23F', cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const, out = Easing.out(Easing.cubic), IW = 2160, IH = 3840;
const useT = () => { const f = useCurrentFrame(), { fps } = useVideoConfig(); return { f, fps, t: f / fps }; };
const pop = (l: number, fps: number, d = 12, k = 260, m = 0.5) => spring({ frame: l, fps, config: { damping: d, stiffness: k, mass: m } });

// ---- captions: words pop when they are said; at < 0 means "already there"
type W = { w: string; at: number; hot?: boolean; big?: number; under?: number };
const Word: React.FC<{ x: W; size: number }> = ({ x, size }) => {
  const { t, fps } = useT(), l = (t - x.at) * fps + 1.5, s = pop(l, fps), q = size * (x.big || 1), u = (a: number) => interpolate((t - (x.under ?? 0)) * fps, [a, 14 + a], [1, 0], { ...cl, easing: out });
  return (
    <span style={{ display: 'inline-block', position: 'relative', fontSize: q, color: x.hot ? Y : '#fff', opacity: interpolate(l, [0, 3], [0, 1], cl), transform: `translateY(${(1 - s) * 34}px) scale(${0.6 + 0.4 * s})`, margin: '0 0.12em' }}>
      {x.w}
      {x.under !== undefined ? <svg viewBox="0 0 300 40" preserveAspectRatio="none" style={{ position: 'absolute', left: '-3%', bottom: -q * 0.21, width: '106%', height: q * 0.3, overflow: 'visible' }}>
        <path d="M4 14 C 70 6, 180 2, 296 8" pathLength={1} strokeDasharray="1 1" strokeDashoffset={u(0)} fill="none" stroke={Y} strokeWidth={8} strokeLinecap="round" opacity={u(0) > 0.995 ? 0 : 1} />
        <path d="M40 30 C 110 20, 190 18, 262 22" pathLength={1} strokeDasharray="1 1" strokeDashoffset={u(8)} fill="none" stroke={Y} strokeWidth={7} strokeLinecap="round" opacity={u(8) > 0.995 ? 0 : 1} />
      </svg> : null}
    </span>
  );
};
const Caption: React.FC<{ c: any }> = ({ c }) => {
  const { t } = useT(); if (t < c.a - 1e-6 || t >= c.b - 1e-6) return null;
  return (
    <div style={{ position: 'absolute', left: 30, right: 30, top: c.y, textAlign: 'center', fontFamily: 'XW', lineHeight: 1.02, letterSpacing: -2, transform: `rotate(${c.rot ?? 0}deg)`, textShadow: '0 5px 24px rgba(0,0,0,.6), 0 2px 5px rgba(0,0,0,.55)' }}>
      {c.lines.map((l: W[], i: number) => <div key={i} style={{ whiteSpace: 'nowrap', marginTop: i ? c.gap ?? 8 : 0 }}>{l.map((x, j) => <Word key={j} x={x} size={c.size ?? 104} />)}</div>)}
      {c.note ? <div style={{ fontFamily: 'TTS', fontWeight: 700, fontSize: 32, letterSpacing: 0, marginTop: c.noteGap ?? 24, color: 'rgba(255,255,255,.95)' }}>{c.note}</div> : null}
    </div>
  );
};
const Shade: React.FC<{ top?: number; bottom?: number }> = ({ top = 0, bottom = 0 }) => <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(14,11,8,${top}) 0%, rgba(14,11,8,${top * 0.86}) 15%, rgba(14,11,8,0) 36%, rgba(14,11,8,0) 52%, rgba(14,11,8,${bottom}) 78%, rgba(14,11,8,${bottom}) 100%)` }} />;

// ---- camera over a picture of 2160x3840: keys [time, zoom, picture x, picture y, screen x, screen y, turn]
const useCam = (keys: number[][]) => {
  const { t } = useT(), T = keys.map((k) => k[0]), g = (i: number) => keys.length < 2 ? keys[0][i] : interpolate(t, T, keys.map((k) => k[i]), { ...cl, easing: Easing.inOut(Easing.cubic) }), z = g(1) * 0.5, r = g(6);
  return `translate(${g(4)}px,${g(5)}px) rotate(${r}deg) scale(${z}) translate(${-g(2)}px,${-g(3)}px)`;
};
const Pic: React.FC<{ src: string }> = ({ src }) => <Img src={staticFile(src)} style={{ position: 'absolute', left: 0, top: 0, width: IW, height: IH }} />;

export const PhoneShot: React.FC<{ p: any }> = ({ p }) => {
  const { t } = useT(), S = p.phone, cam = useCam(S.cam), b = S.pays.reduce((v: number, x: any) => { const u = t - x.at; return v + (u >= 0 ? Math.exp(-u * 7) : 0); }, 0), jx = 11 * b * Math.sin(t * 2 * Math.PI * 27), jy = 5 * b * Math.sin(t * 2 * Math.PI * 31 + 1), jr = 0.28 * b * Math.sin(t * 2 * Math.PI * 29);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#6b6257' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: IW, height: IH, transformOrigin: '0 0', transform: cam }}>
        <Pic src="jan/phone.jpg" />
        <div style={{ position: 'absolute', left: 0, top: 0, width: IW, height: IH, transformOrigin: '1080px 1920px', transform: `translate(${jx}px,${jy}px) rotate(${jr}deg)` }}>
          <Pic src="jan/phone-cut.png" />
          <Screen q={p.quads.phone}><JoinPage press={t - S.press} /><Payments t={t} list={S.pays} hot={S.hot} /></Screen>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---- the drop: generated clip (time keys: [video time, clip time]) with a hard hit when the bands land
const Drop: React.FC<{ p: any }> = ({ p }) => {
  const { f, fps } = useT(), t = f / fps + p.drop.at, S = p.drop, cam = useCamAt(S.cam, t), hs = S.hits.reduce((v: number, x: number[]) => { const u = t - x[0]; return v + (u >= 0 ? x[1] * Math.exp(-u * 9) : 0); }, 0);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#6b6257' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: IW, height: IH, transformOrigin: '0 0', transform: `translate(${16 * hs * noise(t * 2.6, 2)}px,${20 * hs * noise(t * 2.6, 6)}px) ${cam}` }}>
        <OffthreadVideo muted src={staticFile(S.src)} style={{ position: 'absolute', left: 0, top: 0, width: IW, height: IH }} />
      </div>
      <AbsoluteFill style={{ background: '#fff', opacity: 0.32 * Math.max(0, ...S.hits.map((x: number[]) => (t >= x[0] ? x[1] * Math.exp(-(t - x[0]) * 26) : 0))) }} />
    </AbsoluteFill>
  );
};
const useCamAt = (keys: number[][], t: number) => {
  const T = keys.map((k) => k[0]), g = (i: number) => interpolate(t, T, keys.map((k) => k[i]), { ...cl, easing: Easing.inOut(Easing.cubic) });
  return `translate(${g(4)}px,${g(5)}px) rotate(${g(6)}deg) scale(${g(1) * 0.5}) translate(${-g(2)}px,${-g(3)}px)`;
};

// ---- five real bands on the rug, each pulled and let go
const NAMES = ['X-Light', 'Light', 'Medium', 'Heavy', 'X-Heavy'], TURN = [-1.6, 1.1, -0.8, 1.4, -1.0], DX = [-14, 12, -4, 16, -8];
const Levels: React.FC<{ p: any }> = ({ p }) => {
  const { f, fps } = useT(), S = p.levels, t = f / fps + S.at, BW = 900, BH = 166, G = 30, y0 = S.y;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Img src={staticFile('jan/rug.jpg')} style={{ position: 'absolute', width: '100%', height: '100%', transform: `scale(${1.04 + 0.035 * (f / fps)})`, filter: 'brightness(.62) saturate(.9)' }} />
      {NAMES.map((n, i) => {
        const inn = pop((t - S.at - i * 0.035) * fps + 1, fps, 15, 210, 0.7), u = t - S.pull[i], pull = u < 0 ? 0 : u < 0.13 ? Easing.out(Easing.quad)(u / 0.13) : Math.exp(-(u - 0.13) * 11) * Math.cos((u - 0.13) * 34), sx = 1 + 0.17 * pull, sy = 1 - 0.13 * pull, nm = pop((u - 0.02) * fps, fps, 13, 300, 0.5);
        return (
          <div key={i} style={{ position: 'absolute', left: (1080 - BW) / 2 + DX[i], top: y0 + i * (BH + G), width: BW, height: BH, transform: `translateX(${(1 - inn) * (i % 2 ? 1150 : -1150)}px) rotate(${TURN[i]}deg)`, filter: `drop-shadow(0 ${10 + 10 * Math.max(0, pull)}px ${12 + 10 * Math.max(0, pull)}px rgba(0,0,0,.5))` }}>
            <div style={{ position: 'absolute', inset: 0, transform: `scale(${sx},${sy})` }}><Img src={staticFile(`jan/b${i}.png`)} style={{ width: '100%', height: '100%' }} /></div>
            {u >= 0 ? <div style={{ position: 'absolute', left: 250, right: 30, top: 0, height: BH, lineHeight: `${BH}px`, textAlign: 'center', fontFamily: 'XW', fontSize: 92, letterSpacing: -2, color: i === 2 ? '#1B1505' : '#fff', opacity: Math.min(1, nm * 1.4), transform: `scale(${0.6 + 0.4 * nm + 0.05 * Math.max(0, pull)})`, textShadow: i === 2 ? 'none' : '0 3px 10px rgba(0,0,0,.35)' }}>{n}</div> : null}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---- real clips
const Clip: React.FC<{ c: any; id: string; k: number }> = ({ c, id, k }) => {
  const { f, fps } = useT(), s = pop(f, fps, 16, 190, 0.6), z = 1 + (c.punch ?? 0.1) * (1 - s) + (c.push ?? 0.03) * (f / fps);
  return <AbsoluteFill style={{ overflow: 'hidden' }}><AbsoluteFill style={{ transform: `scale(${z})`, filter: 'contrast(1.04) saturate(1.06)' }}><OffthreadVideo muted src={staticFile(`cut/${id}-m${k}.mp4`)} style={{ width: '100%', height: '100%' }} /></AbsoluteFill></AbsoluteFill>;
};

const PlanShot: React.FC<{ p: any }> = ({ p }) => {
  const { f, fps } = useT(), S = p.plan, t = f / fps + S.at, cam = useCamAt(S.cam, t);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#6b6257' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: IW, height: IH, transformOrigin: '0 0', transform: cam }}><Pic src="jan/plan.jpg" /><Screen q={p.quads.plan}><PlanPage t={f / fps} at={0} week={S.week - S.at} grid={S.grid - S.at} from={S.from - S.at} to={S.to - S.at} /></Screen></div>
    </AbsoluteFill>
  );
};

const End: React.FC<{ p: any }> = ({ p }) => {
  const { f, fps } = useT(), S = p.end, t = f / fps + S.at, a = (at: number, d = 13) => pop((t - at) * fps + 1, fps, d, 220, 0.6), up = (k: number) => ({ opacity: Math.min(1, k * 1.5), transform: `translateY(${(1 - k) * 46}px)` }), k0 = a(S.at), k1 = a(S.at + 0.06, 12), kp = a(S.price, 10), ks = a(S.ship), ku = a(S.url, 10), beat = 1 + 0.035 * Math.max(0, Math.sin((t - S.url) * Math.PI * 2 * 1.1)) * (t > S.url + 0.5 ? 1 : 0);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#17130d', fontFamily: 'XW', color: '#fff', textAlign: 'center' }}>
      <OffthreadVideo muted src={staticFile(`cut/${p.id}-end.mp4`)} style={{ position: 'absolute', width: '100%', height: '100%' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 236, ...up(k0) }}><div style={{ display: 'inline-block', background: '#fff', borderRadius: 20, padding: '24px 36px 22px', transform: 'rotate(-1.5deg)' }}><Img src={staticFile('jan/logo.png')} style={{ height: 78, display: 'block' }} /></div></div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 398, fontSize: 70, letterSpacing: -1.5, ...up(k0) }}>Starter kit</div>
      <div style={{ position: 'absolute', left: -60, top: 380, width: 1200, height: 780, background: 'radial-gradient(closest-side, rgba(255,240,214,.62), rgba(255,240,214,.3) 55%, rgba(255,240,214,0))', opacity: Math.min(1, k1) }} />{/* light behind the kit, so the black bag and its cord stand out */}
      <div style={{ position: 'absolute', left: 84, top: 520, width: 840, height: 500, transform: `rotate(-3.5deg) scale(${0.72 + 0.28 * k1})`, opacity: Math.min(1, k1 * 1.6), filter: 'drop-shadow(0 26px 34px rgba(0,0,0,.6))' }}>
        <Img src={staticFile('jan/bag.png')} style={{ position: 'absolute', right: -52, top: 8, width: 344, transform: `translateX(${(1 - k1) * -120}px) rotate(6deg) scaleX(-1)`, filter: 'brightness(1.45)' }} />
        {[4, 3, 2, 1, 0].map((b, i) => { const q = a(S.at + 0.1 + i * 0.045, 13); return <Img key={b} src={staticFile(`jan/b${b}.png`)} style={{ position: 'absolute', left: 0, top: i * 97, width: 560, height: 92, transform: `translateX(${(1 - q) * -700}px)` }} />; })}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1044, fontSize: 47, letterSpacing: -0.8, ...up(a(S.at + 0.3)) }}>5 bands, bag, 30-day plan</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1112, fontSize: 190, letterSpacing: -7, lineHeight: 1.05, color: Y, opacity: Math.min(1, kp * 1.6), transform: `scale(${0.6 + 0.4 * kp})`, textShadow: '0 8px 30px rgba(0,0,0,.5)' }}>$24.99</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1312, fontSize: 60, letterSpacing: -1.2, ...up(ks) }}>Free US shipping</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1404, opacity: Math.min(1, ku * 1.6), transform: `scale(${(0.7 + 0.3 * ku) * beat})` }}><span style={{ display: 'inline-block', background: Y, color: '#15110A', borderRadius: 80, padding: '15px 46px 17px', fontSize: 61, letterSpacing: -1.4, boxShadow: '0 12px 34px rgba(0,0,0,.45)' }}>homeloopz.com</span></div>
    </AbsoluteFill>
  );
};

export const Sales: React.FC<any> = (p) => {
  useBrandFont(); useFont(); const { fps } = useVideoConfig(), F = (s: number) => Math.round(s * fps), seq = (a: number, b: number, el: React.ReactNode) => <Sequence from={F(a)} durationInFrames={F(b) - F(a)}>{el}</Sequence>, M = p.moves;
  return (
    <AbsoluteFill style={{ background: '#111' }}>
      {seq(0, p.drop.at, <PhoneShot p={p} />)}
      {seq(p.drop.at, p.levels.at, <Drop p={p} />)}
      {seq(p.levels.at, M[0].at, <Levels p={p} />)}
      {M.map((c: any, k: number) => <React.Fragment key={k}>{seq(c.at, M[k + 1]?.at ?? p.plan.at, <Clip c={c} id={p.id} k={k} />)}</React.Fragment>)}
      {seq(p.plan.at, p.end.at, <PlanShot p={p} />)}
      {seq(0, p.levels.at, <Shade top={0.66} />)}{M.map((c: any, k: number) => <React.Fragment key={k}>{seq(c.at, M[k + 1]?.at ?? p.plan.at, c.capTop ? <Shade top={0.7} /> : <Shade bottom={0.6} />)}</React.Fragment>)}{seq(p.plan.at, p.end.at, <Shade top={0.66} />)}
      {p.caps.map((c: any, i: number) => <Caption key={i} c={c} />)}
      {seq(p.end.at, p.dur, <End p={p} />)}
    </AbsoluteFill>
  );
};
// one picture of the phone in the wide framing, the start frame for the generated drop
export const PhoneStill: React.FC<any> = (p) => { useBrandFont(); useFont(); return <PhoneShot p={{ ...p, phone: { ...p.phone, cam: [[0, 1, 1080, 1920, 540, 960, 0]] } }} />; };
