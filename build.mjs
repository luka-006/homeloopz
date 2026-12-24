/* Home Loopz static build. Node >= 20, no dependencies.
   Reads src/*.html, fills the slots, writes dist/, and copies public/.
   Replaces {{SITE_URL}} only. Leaves {{LEGAL_NAME}}, {{ADDRESS}}, {{OIB}}, and {{SUPPORT_EMAIL}}. */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const dist = join(root, 'dist');
const pages = ['index.html', 'shipping.html', 'returns.html', 'privacy.html', 'terms.html', 'contact.html', 'thanks.html'];

const SLOT = [
  '/*@FONTS@*/',
  '/*@BASE@*/',
  '/*@CHECKOUT@*/',
  '/*@NAVJS@*/',
  '/*@IMGS@*/',
  '/*@SPRING@*/',
  '/*@PAGEJS@*/',
  '/*@BANDS3D@*/',
  '<!--@HEADER@-->',
  '<!--@FOOTER@-->',
  '<!--@CHECKOUT_HTML@-->',
  '<!--@FAQ@-->',
  '<!--@LOGO@-->',
  '<!--@LOGO_FOOT@-->',
  '{{SITE_URL}}',
];

function read(path) {
  return readFileSync(path, 'utf8');
}

function logoSvg(raw, cls) {
  return raw.replace('<svg ', `<svg class="${cls}" aria-hidden="true" focusable="false" `);
}

function inlineScript(code) {
  return code.replace(/<\/script/gi, '<\\/script');
}

function imageMap() {
  const dir = join(root, 'public', 'img');
  const map = {};
  for (const name of readdirSync(dir)) {
    const m = name.match(/^(.+)\.(webp|png|jpe?g)$/i);
    if (m) map[m[1]] = `/img/${name}`;
  }
  return Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
}

export function build() {
  const siteUrl = (process.env.SITE_URL || 'https://homeloopz.com').replace(/\/$/, '');
  const fonts = "@font-face{font-family:'Archivo Fallback';src:local('Arial'),local('Liberation Sans'),local('Nimbus Sans'),local('Helvetica');size-adjust:101.6%;ascent-override:86.42%;descent-override:20.67%;line-gap-override:0%;}"
    + "@font-face{font-family:'Archivo';src:url('/fonts/archivo.woff2') format('woff2');font-weight:100 900;font-style:normal;font-display:swap;font-stretch:62% 125%;}";
  const base = read(join(src, 'partials', 'base.css')).trim();
  const checkoutCss = read(join(src, 'partials', 'checkout.css')).trim();
  const nav = inlineScript(read(join(src, 'partials', 'nav.js')).trim());
  const spring = inlineScript(read(join(src, 'spring.js')).trim());
  const pageJs = inlineScript(read(join(src, 'page.js')).trim());
  const bands = inlineScript(read(join(src, 'bands3d.js')).trim());
  const faq = read(join(src, 'faq.html')).trim();
  const checkoutHtml = read(join(src, 'partials', 'checkout.html')).trim();
  const logoRaw = read(join(src, 'header-logo.svg')).trim();
  let header = read(join(src, 'partials', 'header.html')).trim();
  let footer = read(join(src, 'partials', 'footer.html')).trim();
  header = header.replace('<!--@LOGO@-->', logoSvg(logoRaw, 'logo-svg'));
  footer = footer.replace('<!--@LOGO_FOOT@-->', logoSvg(logoRaw, 'foot-svg'));
  const imgs = `window.HL_IMG=${JSON.stringify(imageMap())};`;

  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  cpSync(join(root, 'public'), dist, { recursive: true });

  for (const name of pages) {
    let html = read(join(src, name));
    html = html
      .replaceAll('/*@FONTS@*/', fonts)
      .replaceAll('/*@BASE@*/', base)
      .replaceAll('/*@CHECKOUT@*/', checkoutCss)
      .replaceAll('/*@NAVJS@*/', nav)
      .replaceAll('/*@IMGS@*/', imgs)
      .replaceAll('/*@SPRING@*/', spring)
      .replaceAll('/*@PAGEJS@*/', pageJs)
      .replaceAll('/*@BANDS3D@*/', bands)
      .replaceAll('<!--@HEADER@-->', header)
      .replaceAll('<!--@FOOTER@-->', footer)
      .replaceAll('<!--@CHECKOUT_HTML@-->', checkoutHtml)
      .replaceAll('<!--@FAQ@-->', faq)
      .replaceAll('{{SITE_URL}}', siteUrl);
    const left = SLOT.filter((token) => html.includes(token));
    if (left.length) throw new Error(`${name} still has ${left.join(', ')}`);
    writeFileSync(join(dist, name), html);
  }
}

const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) {
  try { build(); }
  catch (err) {
    console.error(err);
    process.exit(1);
  }
}
