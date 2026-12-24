/* Scroll the built page and record overlap, CLS, and section screenshots.
   Run: node scripts/elastic-check.mjs   (serves dist/ itself) */
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const outDir = join(root, 'screenshots');
mkdirSync(outDir, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png' };

function serve() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = decodeURIComponent((req.url || '/').split('?')[0]);
      let path = normalize(join(dist, url === '/' ? 'index.html' : url));
      if (!path.startsWith(dist)) { res.writeHead(403); res.end(); return; }
      try {
        if (statSync(path).isDirectory()) path = join(path, 'index.html');
        const body = readFileSync(path);
        res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' });
        res.end(body);
      } catch {
        res.writeHead(404); res.end('missing');
      }
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function overlapScript() {
  const texts = [];
  const actors = [];
  const textSel = 'h1, h2, h3, p, .lede, .buy-lede, .sec-sub, .box-note, .hero-price';
  const actorSel = 'canvas#gl, .stretch-div, #scrollBand, #scrollInd, .band, .rubber';
  const seen = new Set();
  function box(el) {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    return { t: r.top, l: r.left, r: r.right, b: r.bottom, w: r.width, h: r.height };
  }
  function hit(a, b) {
    const iw = Math.min(a.r, b.r) - Math.max(a.l, b.l);
    const ih = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    return iw > 1 && ih > 1;
  }
  function inView(r) {
    return r.b > 0 && r.t < innerHeight && r.r > 0 && r.l < innerWidth;
  }
  document.querySelectorAll(textSel).forEach((el) => {
    if (el.closest('.sr-only')) return;
    const r = box(el);
    if (!r || !inView(r)) return;
    const id = el.id || el.className || el.tagName;
    texts.push({ id: String(id).slice(0, 80), text: (el.innerText || '').trim().slice(0, 60), r });
  });
  document.querySelectorAll(actorSel).forEach((el) => {
    const r = box(el);
    if (!r || !inView(r)) return;
    const id = el.id || el.className || el.tagName;
    actors.push({ id: String(id).slice(0, 80), r });
  });
  const hits = [];
  for (const a of actors) for (const t of texts) {
    if (!hit(a.r, t.r)) continue;
    const key = a.id + '|' + t.id + '|' + t.text;
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ actor: a.id, text: t.text, heading: t.id });
  }
  return hits;
}

async function pass(page, name, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto('http://127.0.0.1:' + page._port + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const loadCls = await page.evaluate(() => window.__cls || 0);
  const sections = [
    ['hero', '#hero'],
    ['shop', '#shop'],
    ['box', '#box'],
    ['how', '#how'],
    ['shipping', '#shipping'],
    ['reviews', '#revTitle'],
    ['faq', '#faq'],
  ];
  const shots = [];
  for (const [label, sel] of sections) {
    const el = page.locator(sel).first();
    if (await el.count()) {
      await el.evaluate((node) => node.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await page.waitForTimeout(220);
      const file = join(outDir, name + '-' + label + '.png');
      await page.screenshot({ path: file });
      shots.push(file);
    }
  }
  const docH = await page.evaluate(() => document.documentElement.scrollHeight);
  const hits = [];
  for (let y = 0; y <= docH; y += 40) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(50);
    const found = await page.evaluate(overlapScript);
    for (const h of found) {
      h.y = y;
      const key = h.actor + '|' + h.heading + '|' + h.text;
      if (!hits.some((x) => (x.actor + '|' + x.heading + '|' + x.text) === key)) hits.push(h);
    }
  }
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), 0);
  await page.waitForTimeout(200);
  const cls = await page.evaluate(() => window.__cls || 0);
  const gl = await page.evaluate(() => {
    const c = document.getElementById('gl');
    const r = c.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), dpr: window.devicePixelRatio, has3d: document.documentElement.classList.contains('has-3d') };
  });
  return { name, width, height, loadCls, cls, hits, shots, gl, docH };
}

const server = await serve();
const port = server.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const page = await browser.newPage();
page._port = port;
await page.addInitScript(() => {
  window.__cls = 0;
  window.__shifts = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (!e.hadRecentInput) {
        window.__cls += e.value;
        window.__shifts.push({ v: e.value, sources: (e.sources || []).map((s) => s.node && (s.node.id || s.node.className || s.node.nodeName)).slice(0, 4) });
      }
    }
  }).observe({ type: 'layout-shift', buffered: true });
});

const mobile = await pass(page, 'mobile', 390, 844);
const desktop = await pass(page, 'desktop', 1280, 800);
const shifts = await page.evaluate(() => window.__shifts || []);
await browser.close();
server.close();

const report = { mobile, desktop, shifts: shifts.slice(0, 30) };
console.log(JSON.stringify(report, null, 2));
const bad = mobile.hits.length + desktop.hits.length;
const clsBad = mobile.cls >= 0.05 || desktop.cls >= 0.05;
if (bad || clsBad) process.exitCode = 2;
