import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

test('build writes dist and keeps the legal placeholders', () => {
  const run = spawnSync(process.execPath, ['build.mjs'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, SITE_URL: 'https://homeloopz.com' },
  });
  assert.equal(run.status, 0, run.stderr || run.stdout);

  for (const name of ['index.html', 'shipping.html', 'returns.html', 'privacy.html', 'terms.html', 'contact.html', 'thanks.html']) {
    assert.equal(existsSync(join(dist, name)), true, name);
  }
  assert.equal(existsSync(join(dist, 'fonts', 'archivo.woff2')), true);
  assert.equal(existsSync(join(dist, 'img', 'kit-starter.webp')), true);
  assert.equal(existsSync(join(dist, 'favicon.svg')), true);

  const index = readFileSync(join(dist, 'index.html'), 'utf8');
  assert.match(index, /<div id="express-checkout"><\/div>/);
  assert.match(index, /<div id="address-element"><\/div>/);
  assert.match(index, /<div id="payment-element"><\/div>/);
  assert.match(index, /Which kit should I pick\?/);
  assert.match(index, /src="\/js\/pixel\.js"/);
  assert.match(index, /window\.HL_IMG=/);
  assert.match(index, /HL\.checkout/);
  assert.match(index, /font-family:'Archivo'/);
  assert.doesNotMatch(index, /\{\{SITE_URL\}\}/);
  assert.match(index, /https:\/\/homeloopz\.com/);
  assert.doesNotMatch(index, /\/api\/checkout/);
  assert.doesNotMatch(index, /js\.stripe\.com/);
  assert.match(index, /href="\/#faq"/);
  assert.match(index, /"kit-starter":"\/img\/kit-starter\.webp"/);

  const thanks = readFileSync(join(dist, 'thanks.html'), 'utf8');
  assert.match(thanks, /data-order-number/);
  assert.match(thanks, /data-order-items/);
  assert.match(thanks, /data-order-total/);
  assert.match(thanks, /data-order-email/);
  assert.match(thanks, /data-session-id/);
  assert.doesNotMatch(thanks, /fetch\s*\(/);

  for (const name of ['contact.html', 'terms.html', 'privacy.html', 'returns.html', 'shipping.html']) {
    const html = readFileSync(join(dist, name), 'utf8');
    assert.match(html, /\{\{SUPPORT_EMAIL\}\}/, name);
    assert.doesNotMatch(html, /\{\{SITE_URL\}\}/, name);
    assert.match(html, /id="mainNav"/, name);
    assert.match(html, /--red:#e3352a/, name);
  }
  const terms = readFileSync(join(dist, 'terms.html'), 'utf8');
  assert.match(terms, /\{\{LEGAL_NAME\}\}/);
  assert.match(terms, /\{\{ADDRESS\}\}/);
  assert.match(terms, /\{\{OIB\}\}/);
  const contact = readFileSync(join(dist, 'contact.html'), 'utf8');
  assert.match(contact, /\{\{LEGAL_NAME\}\}/);
  assert.doesNotMatch(contact, /<form[\s>]/);

  const bad = [];
  for (const path of walk(dist)) {
    if (!/\.(html|css|js|svg|txt|json)$/i.test(path)) continue;
    const text = readFileSync(path, 'utf8');
    if (text.includes('\u2014') || text.includes('\u2013')) bad.push(path.replace(dist, ''));
  }
  assert.deepEqual(bad, []);

  const spring = readFileSync(join(root, 'src', 'spring.js'), 'utf8');
  assert.match(spring, /var stiffness = 120/);
  assert.match(spring, /var damping = 11/);
  assert.match(spring, /var mass = 1/);
  assert.equal((spring.match(/var stiffness = /g) || []).length, 1);
  const page = readFileSync(join(root, 'src', 'page.js'), 'utf8');
  const bands = readFileSync(join(root, 'src', 'bands3d.js'), 'utf8');
  assert.equal((page.match(/var stiffness = /g) || []).length, 0);
  assert.equal((bands.match(/var stiffness = /g) || []).length, 0);
  assert.doesNotMatch(bands, /class Spring/);
  assert.match(page, /HLSpring/);
  assert.match(bands, /HLSpring/);
  assert.match(index, /HLSpring/);
  assert.match(index, /id="scrollBand"/);
  assert.match(index, /Drag down to scroll/);
  assert.match(index, /<canvas id="gl"/);
});

test('the deployed storefront shows the delivery window and a separate one-page preview', () => {
  const { outputDirectory } = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  const site = join(root, outputDirectory);
  const html = readFileSync(join(site, 'index.html'), 'utf8');
  const shipping = readFileSync(join(site, 'shipping.html'), 'utf8');
  const delivery = shipping.match(/Most orders take (\d+ to \d+ business days) in total/)[1];
  for (const id of ['shop', 'cart', 'shipping', 'faq']) {
    const section = html.split('id="' + id + '"')[1].split('</section>')[0];
    assert.ok(section.includes(delivery), id + ' must use the shipping policy estimate');
  }
  assert.doesNotMatch(html, /after launch|revTitle|in 3 to 7 days/);
  assert.match(html, /href="\/week-one\.pdf"/);
  assert.match(html, /src="\/week-one\.webp"/);
  assert.ok(existsSync(join(site, 'week-one.webp')));
  const sample = readFileSync(join(site, 'week-one.pdf'), 'latin1');
  assert.equal((sample.match(/\/Type\s*\/Page\b/g) || []).length, 1);
  assert.match(html, /class="[^"]*plan-dl" href="\/plan\/[^"]+\.pdf"/);
});
