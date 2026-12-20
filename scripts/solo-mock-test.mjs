// Offline check of the Solo invoice path with a MOCK Solo response. Calls nothing real:
// Stripe, Solo, HNB and Resend are all fakes. Writes the receipt email HTML to /tmp/solo_email.html.
// Run: node scripts/solo-mock-test.mjs
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { encodeCart } from '../lib/catalog.js';
process.env.SOLO_API_KEY = 'test-token'; process.env.RESEND_API_KEY = 're_test'; process.env.SOLO_INVOICES = 'true';
const { invoiceFields, porezaQrUrl } = await import('../lib/solo.js');
const { invoiceEmail } = await import('../lib/invoice-email.js');
const { invoiceIntent } = await import('../api/stripe-webhook.js');

const cart = encodeCart([{ type: 'kit', id: 'full', rope: 'gray-blue', qty: 1, name: 'Full Home Kit', price: 5499 }, { type: 'kit', id: 'starter', rope: '', qty: 2, name: 'Starter kit', price: 2499 }]);
const pi = { id: 'pi_3TestTestTestAB12CD34', amount: 10497, receipt_email: 'info@homeloopz.com', metadata: { cart },
  shipping: { name: 'Jane Doe', address: { line1: '100 Main St', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' } } };

const pairs = invoiceFields(pi, { token: 'x', tecaj: 0.854 });
console.log('body', new URLSearchParams(pairs.map(([k, v]) => [k, k === 'token' ? '***' : v])).toString());
const f = Object.fromEntries(pairs);
assert.deepEqual(pairs.filter(([k]) => k === 'usluga').map(([, v]) => v), ['1', '2']);
assert.equal(f.nacin_placanja, '3'); assert.equal(f.valuta_racuna, '12'); assert.equal(f.jezik_racuna, '2'); 
assert.equal(f.cijena_1, '54,99'); assert.equal(f.kolicina_2, '2'); assert.equal(f.tecaj, '0,854000'); assert.equal(f.porez_stopa_1, '0');

const mockRacun = { id: 'abc123', broj_racuna: '7-1-1', datum_racuna: '20.12.2026. 09:14', operater: 'Luka Kasalo', racun_izdao: 'Luka Kasalo',
  nacin_placanja: 'Kartice', neto_suma: '104,97', porezi: [{ stopa: '0', osnovica: '104,97', porez: '0,00' }], bruto_suma: '104,97', valuta_racuna: 'USD', tecaj: '0,854000',
  zki: 'da7e6509dce2124eafa7238e3fe604c5', jir: 'e0b6bb4f-ec6f-4e7e-a571-1dbd9f5af9a9', pdf: 'https://solo.example/download/x.pdf',
  usluge: [{ opis_usluge: 'Full Home Kit, jump rope gray and blue', kolicina: '1', cijena: '54,99', porez_stopa: '0', suma: '54,99' }, { opis_usluge: 'Starter kit', kolicina: '2', cijena: '24,99', porez_stopa: '0', suma: '49,98' }] };
const q = porezaQrUrl({ ...mockRacun });
console.log('qr', q);
assert.ok(q.includes('datv=20261220_0914')); assert.ok(q.endsWith('izn=8964'));

const m = await invoiceEmail(pi, { ...mockRacun, usluge: mockRacun.usluge.map(u => ({ opis: u.opis_usluge, kolicina: u.kolicina, cijena: u.cijena, porez_stopa: u.porez_stopa, suma: u.suma })) });
writeFileSync('/tmp/solo_email.html', m.html.replace('cid:fiscal-qr', 'data:image/png;base64,' + m.qrPng.toString('base64')));
console.log('subject', m.subject);

// Fake Stripe + fetch: full flow, then a retry must not invoice again.
const store = { ...pi.metadata };
const stripe = { paymentIntents: { retrieve: async () => ({ ...pi, metadata: { ...store } }), update: async (id, { metadata }) => Object.assign(store, metadata) } };
const calls = [];
globalThis.fetch = async (url, opts = {}) => {
  calls.push(String(url).split('?')[0]);
  if (String(url).includes('hnb.hr')) return new Response(JSON.stringify([{ srednji_tecaj: '1,171000' }]));
  if (String(url).startsWith('https://api.solo.com.hr/racun') && opts.method === 'POST') return new Response(JSON.stringify({ status: 0, racun: mockRacun }));
  if (String(url).includes('solo.example')) return new Response(Buffer.alloc(1000, 1));
  if (String(url).includes('resend.com')) return new Response('{"id":"x"}');
  throw new Error('unexpected ' + url);
};
const r1 = await invoiceIntent(pi, { stripe });
console.log('first', r1, store);
assert.equal(r1.solo, 'done'); assert.equal(store.solo_id, 'abc123'); assert.equal(store.solo_mail, '1');
const r2 = await invoiceIntent(pi, { stripe });
assert.equal(r2.solo, 'done');
assert.equal(calls.filter(c => c === 'https://api.solo.com.hr/racun').length, 1, 'only one Solo POST');
// a stuck "pending" is held, not retried
delete store.solo_id; delete store.solo_mail; store.solo_state = 'pending';
const r3 = await invoiceIntent(pi, { stripe });
assert.equal(r3.solo, 'held');
assert.equal(calls.filter(c => c === 'https://api.solo.com.hr/racun').length, 1);
// off by default
process.env.SOLO_INVOICES = '';
assert.equal((await invoiceIntent(pi, { stripe })).solo, 'off');
console.log('all checks passed');
