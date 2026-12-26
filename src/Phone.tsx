// A page drawn onto the lit screen of a photographed phone. The four corners come from jan/quad.py.
import React from 'react';
import { Img, interpolate, spring, staticFile, useVideoConfig, Easing } from 'remotion';
export const UW = 1080, UH = 2360;
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const, F = 'TTS, sans-serif', INK = '#14161C';
export const quadMatrix = (q: number[][], w = UW, h = UH) => {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, a1 = x1 - x2, a2 = x3 - x2, a3 = x0 - x1 + x2 - x3, b1 = y1 - y2, b2 = y3 - y2, b3 = y0 - y1 + y2 - y3, D = a1 * b2 - a2 * b1, g = (a3 * b2 - a2 * b3) / D, k = (a1 * b3 - a3 * b1) / D;
  const m = [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.join(',')})`;
};
export const Screen: React.FC<{ q: number[][]; hole?: number[]; children: React.ReactNode; bg?: string }> = ({ q, children, bg = '#F6F5F8' }) => (
  <div style={{ position: 'absolute', left: 0, top: 0, width: UW, height: UH, transformOrigin: '0 0', transform: quadMatrix(q), borderRadius: 98, overflow: 'hidden', background: bg, fontFamily: F, color: INK }}>
    {children}
    <div style={{ position: 'absolute', left: UW / 2 - 34, top: 62, width: 68, height: 68, borderRadius: 68, background: '#0B0B0D' }} />
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(112deg, rgba(255,255,255,.16) 0%, rgba(255,255,255,.05) 28%, rgba(255,255,255,0) 46%, rgba(20,16,40,.07) 100%)' }} />
  </div>
);
const Status: React.FC<{ dark?: boolean }> = () => (
  <div style={{ position: 'absolute', left: 78, right: 78, top: 58, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, fontSize: 48 }}>
    <span>9:41</span><span style={{ display: 'flex', gap: 14, alignItems: 'center' }}><span style={{ fontSize: 40 }}>5G</span><span style={{ width: 66, height: 34, border: `5px solid ${INK}`, borderRadius: 11, display: 'inline-block', padding: 4 }}><span style={{ display: 'block', width: '78%', height: '100%', background: INK, borderRadius: 4 }} /></span></span>
  </div>
);
// sign-up page; press = seconds since the button was tapped (negative = not yet)
export const JoinPage: React.FC<{ press: number }> = ({ press }) => {
  const d = interpolate(press, [0, 0.07, 0.2], [0, 1, 0], cl), ok = press > 0.16, r = interpolate(press, [-0.16, 0.02, 0.34], [0, 1, 1.9], cl), ro = interpolate(press, [-0.16, -0.04, 0.12, 0.34], [0, 0.55, 0.45, 0], cl);
  return (
    <>
      <Status />
      <div style={{ position: 'absolute', left: 78, top: 210, fontWeight: 800, fontSize: 112, letterSpacing: -4, lineHeight: 1 }}>Membership</div>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 392, height: 640, borderRadius: 64, background: '#fff', boxShadow: '0 14px 44px rgba(30,24,60,.10), inset 0 0 0 4px rgba(20,22,28,.10)' }}>
        <div style={{ position: 'absolute', left: 60, top: 54, fontWeight: 700, fontSize: 60, color: '#5B6170' }}>Monthly gym plan</div>
        <div style={{ position: 'absolute', left: 50, top: 146, display: 'flex', alignItems: 'baseline' }}><span style={{ fontWeight: 900, fontSize: 310, letterSpacing: -16, lineHeight: 1 }}>$69</span><span style={{ fontWeight: 700, fontSize: 92, color: '#5B6170', marginLeft: 24, letterSpacing: -2 }}>/month</span></div>
        <div style={{ position: 'absolute', left: 60, right: 60, top: 494, borderTop: '4px solid rgba(20,22,28,.10)', paddingTop: 34, fontWeight: 600, fontSize: 54, color: '#5B6170', display: 'flex', justifyContent: 'space-between' }}><span>First payment</span><span style={{ color: INK, fontWeight: 800 }}>January 1</span></div>
      </div>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 1100, height: 204, borderRadius: 60, background: ok ? '#1E9E58' : d > 0.3 ? '#1C49C9' : '#2B62F6', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 92, letterSpacing: -2, transform: `scale(${1 - 0.045 * d})`, boxShadow: '0 16px 40px rgba(43,98,246,.28)' }}>{ok ? "You're in" : 'Join now'}</div>
      <div style={{ position: 'absolute', left: UW / 2 + 120 - 95, top: 1202 - 95, width: 190, height: 190, borderRadius: 190, background: 'rgba(20,22,28,.5)', transform: `scale(${0.35 + 0.65 * r})`, opacity: ro }} />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 1384, textAlign: 'center', fontWeight: 600, fontSize: 48, color: '#7C8291' }}>Billed every month until you cancel</div>
      {[0, 1, 2].map((i) => <div key={i} style={{ position: 'absolute', left: 60, right: 60, top: 1560 + i * 190, height: 150, borderRadius: 44, background: 'rgba(20,22,28,.045)' }} />)}
      <div style={{ position: 'absolute', left: UW / 2 - 190, bottom: 34, width: 380, height: 13, borderRadius: 13, background: INK }} />
    </>
  );
};
export type Pay = { at: number; month: string; visits: number };
export const Payments: React.FC<{ t: number; list: Pay[]; hot?: number }> = ({ t, list, hot = 99 }) => {
  const { fps } = useVideoConfig(), H = 322, G = 26, n = list.filter((x) => t >= x.at).length;
  return (
    <>
      {list.map((x, i) => {
        if (t < x.at) return null;
        const s = (d: number) => spring({ frame: (t - d) * fps, fps, config: { damping: 17, stiffness: 230, mass: 0.7 } }), slot = list.slice(i + 1).reduce((v, y) => v + (t >= y.at ? s(y.at) : 0), 0), p = s(x.at), last = i === list.length - 1, z = x.visits === 0, h = z ? interpolate(t, [hot, hot + 0.1, hot + 0.34], [0, 1, 0.9], { ...cl, easing: Easing.out(Easing.quad) }) : 0;
        return (
          <div key={i} style={{ position: 'absolute', left: 34, right: 34, top: 168 + slot * (H + G) - (1 - p) * 420, height: H, borderRadius: 66, background: 'rgba(255,255,255,.985)', boxShadow: '0 22px 60px rgba(24,18,50,.26), inset 0 0 0 3px rgba(20,22,28,.06)', transform: `scale(${1 + 0.035 * h})`, zIndex: i }}>
            <div style={{ position: 'absolute', left: 44, top: 50, width: 104, height: 104, borderRadius: 30, background: INK }}><div style={{ position: 'absolute', left: 20, right: 20, top: 30, height: 46, borderRadius: 9, border: '7px solid #fff' }} /><div style={{ position: 'absolute', left: 20, right: 20, top: 45, height: 11, background: '#fff' }} /></div>
            <div style={{ position: 'absolute', left: 180, top: 44, fontWeight: 700, fontSize: 60, letterSpacing: -1.5, whiteSpace: 'nowrap' }}>Gym membership</div>
            <div style={{ position: 'absolute', left: 180, top: 112, fontWeight: 600, fontSize: 48, color: '#747A89' }}>Monthly fee</div>
            <div style={{ position: 'absolute', right: 46, top: 40, fontWeight: 900, fontSize: 96, letterSpacing: -4 }}>-$69</div>
            <div style={{ position: 'absolute', left: 44, right: 46, top: 192, height: 98, borderRadius: 30, background: z ? `rgba(230,42,42,${0.12 + 0.88 * h})` : 'rgba(20,22,28,.055)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 34px', fontWeight: 800, fontSize: 60, letterSpacing: -1.5, color: z ? (h > 0.4 ? '#fff' : '#D42222') : INK }}><span>Visits in {x.month}</span><span style={{ fontWeight: 900, fontSize: 76 }}>{x.visits}</span></div>
          </div>
        );
      })}
    </>
  );
};
// the real plan: cover, then week 1, then the check-off page with days ticking
export const PlanPage: React.FC<{ t: number; at: number; week: number; grid: number; from: number; to: number }> = ({ t, week, grid, from, to }) => {
  const { fps } = useVideoConfig(), s = (d: number) => spring({ frame: (t - d) * fps, fps, config: { damping: 20, stiffness: 190, mass: 0.7 } }), p1 = s(week), p2 = s(grid), PH = UW * 11 / 8.5, top = 226, n = Math.floor(interpolate(t, [from, to], [0, 30.99], cl));
  const page = (src: string, y: number, k: React.ReactNode = null) => <div style={{ position: 'absolute', left: 0, top: top + y, width: UW, height: PH, boxShadow: '0 10px 46px rgba(20,16,40,.22)' }}><Img src={staticFile(src)} style={{ width: '100%', height: '100%' }} />{k}</div>, step = PH + 40, off = -(p1 + p2) * step;
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: '#E4E2E8' }} />
      {page('jan/pl-01.png', off)}{page('jan/pl-11.png', step + off)}
      {page('jan/pl-15.png', 2 * step + off, <>{Array.from({ length: 30 }, (_, i) => { if (i >= n) return null; const c = i % 6, r = Math.floor(i / 6), x = GRID.x + c * GRID.dx, y = GRID.y + r * GRID.dy; return <svg key={i} viewBox="0 0 100 100" style={{ position: 'absolute', left: x, top: y, width: GRID.w, height: GRID.h }}><path d="M22 54 L43 75 L82 26" fill="none" stroke="#E8352B" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" /></svg>; })}</>)}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: top, background: '#F6F5F8', boxShadow: '0 4px 0 rgba(20,22,28,.08)' }} />
      <Status />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 140, textAlign: 'center', fontWeight: 700, fontSize: 50 }}>30-Day Plan</div>
    </>
  );
};
// measured on the page at 1080 px width
export const GRID = { x: 89, y: 277, dx: 152.7, dy: 124.7, w: 138, h: 110 };
