// A made-up group-chat joke. Generic bubbles, no real app's design.
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from 'remotion';
import { FONT, useFont } from './font';
export type Line = { who: 'them' | 'me' | 'note'; t: string; at: number; typing?: number };
export type ChatProps = { name: string; initial?: string; hook?: string; lines: Line[]; hold: number };
export const chatTotal = (p: ChatProps) => (p.lines.length ? p.lines[p.lines.length - 1].at : 0) + p.hold;
const Dots: React.FC<{ f: number }> = ({ f }) => (
  <div style={{ display: 'flex', gap: 12, padding: '34px 36px' }}>{[0, 1, 2].map((i) => <div key={i} style={{ width: 20, height: 20, borderRadius: 20, background: '#8b8b90', opacity: 0.35 + 0.65 * Math.max(0, Math.sin((f - i * 5) / 4.2)) }} />)}</div>
);
export const Chat: React.FC<ChatProps> = (p) => {
  useFont();
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps;
  const shown = p.lines.filter((l) => t >= l.at), next = p.lines[shown.length], typing = next && next.who === 'them' && next.typing && t >= next.at - next.typing;
  return (
    <AbsoluteFill style={{ background: '#fff', fontFamily: FONT }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 400, background: '#f6f6f7', borderBottom: '2px solid #dcdce0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 26 }}>
        <div style={{ width: 132, height: 132, borderRadius: 132, background: '#d9534a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 66, fontWeight: 700 }}>{p.initial || p.name[0].toUpperCase()}</div>
        <div style={{ fontSize: 46, fontWeight: 700, marginTop: 14, color: '#111' }}>{p.name}</div>
      </div>
      {p.hook ? <div style={{ position: 'absolute', top: 432, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: 54, fontWeight: 700, lineHeight: 1.12, color: '#fff', zIndex: 2 }}>{p.hook.split('\n').map((l, i) => <div key={i} style={{ background: '#000', borderRadius: 18, padding: '12px 28px 16px', marginTop: i ? -8 : 0, whiteSpace: 'pre' }}>{l}</div>)}</div> : null}
      <div style={{ position: 'absolute', left: 44, right: 44, top: p.hook ? 610 : 440, bottom: 400, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}><div style={{ display: 'flex', flexDirection: 'column', marginBottom: 'auto' }}>
        {shown.map((l, i) => {
          const age = f - l.at * fps, s = interpolate(age, [0, 4], [0.86, 1], { extrapolateRight: 'clamp' }), same = i > 0 && shown[i - 1].who === l.who;
          if (l.who === 'note') return <div key={i} style={{ alignSelf: 'center', color: '#6d6d72', fontSize: 40, fontWeight: 600, marginTop: 44 }}>{l.t}</div>;
          const me = l.who === 'me';
          return <div key={i} style={{ alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: 780, marginTop: same ? 10 : 26, background: me ? '#2f7cf6' : '#e9e9eb', color: me ? '#fff' : '#111', fontSize: 54, fontWeight: 500, lineHeight: 1.2, padding: '22px 36px 26px', borderRadius: 44, transform: `scale(${s})`, transformOrigin: me ? '100% 100%' : '0% 100%' }}>{l.t}</div>;
        })}
        {typing ? <div style={{ alignSelf: 'flex-start', marginTop: 26, background: '#e9e9eb', borderRadius: 44 }}><Dots f={f} /></div> : null}
      </div></div>
      <div style={{ position: 'absolute', left: 44, right: 44, top: 1550, height: 104, borderRadius: 52, border: '3px solid #d3d3d8', display: 'flex', alignItems: 'center', padding: '0 40px', color: '#a3a3a9', fontSize: 46, fontWeight: 500 }}>Message</div>
    </AbsoluteFill>
  );
};
