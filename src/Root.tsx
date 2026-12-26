import React from 'react';
import { Composition } from 'remotion';
import { Native, total } from './Native';
import { Chat, chatTotal } from './Chat';
import { Edit } from './Edit';
import { Body } from './Body';
import { Sales, PhoneStill } from './Sales';
export const FPS = 30;
export const Root: React.FC = () => (
  <>
    <Composition id="Native" component={Native as any} width={1080} height={1920} fps={FPS} durationInFrames={300} defaultProps={{ id: 'x', scenes: [], texts: [] } as any}
      calculateMetadata={({ props }: any) => ({ durationInFrames: Math.round(total(props) * FPS) })} />
    <Composition id="Chat" component={Chat as any} width={1080} height={1920} fps={FPS} durationInFrames={300} defaultProps={{ name: 'x', lines: [], hold: 1 } as any}
      calculateMetadata={({ props }: any) => ({ durationInFrames: Math.round(chatTotal(props) * FPS) })} />
    <Composition id="Edit" component={Edit as any} width={1080} height={1920} fps={FPS} durationInFrames={300} defaultProps={{ id: 'x', dur: 10, cuts: [] } as any}
      calculateMetadata={({ props }: any) => ({ durationInFrames: Math.round(props.dur * FPS) })} />
    <Composition id="Body" component={Body as any} width={1080} height={1920} fps={60} durationInFrames={300} defaultProps={{ id: 'x', dur: 10, texts: [], cam: [[1, 0, 0]] } as any}
      calculateMetadata={({ props }: any) => ({ durationInFrames: Math.round(props.dur * 60) })} />
    {['Sales', 'PhoneStill'].map((id) => <Composition key={id} id={id} component={(id === 'Sales' ? Sales : PhoneStill) as any} width={1080} height={1920} fps={60} durationInFrames={300} defaultProps={{ id: 'x', dur: 10 } as any}
      calculateMetadata={({ props }: any) => ({ durationInFrames: Math.round(props.dur * 60) })} />)}
  </>
);
