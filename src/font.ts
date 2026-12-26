import { continueRender, delayRender, staticFile } from 'remotion';
let started = false;
export const useFont = () => {
  if (started || typeof document === 'undefined') return;
  started = true;
  const h = delayRender('font');
  Promise.all([
    new FontFace('TTS', `url(${staticFile('fonts/tts.woff2')})`, { weight: '300 900' }).load(),
    new FontFace('TTS', `url(${staticFile('fonts/tts-ext.woff2')})`, { weight: '300 900', unicodeRange: 'U+0100-02AF' }).load(),
  ]).then((f) => { f.forEach((x) => (document as any).fonts.add(x)); continueRender(h); });
};
export const FONT = 'TTS, sans-serif';
