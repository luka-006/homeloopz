// Offline check of the shipping email path. Stripe, CJ and Resend are fakes; nothing real is called.
// Writes the email HTML to /tmp/tracking_email.html. Run: node scripts/tracking-mock-test.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { encodeCart } from '../lib/catalog.js';
process.env.RESEND_API_KEY = 're_test'; process.env.CJ_WEBHOOK_TOKEN = 'tok_123456'; process.env.CJ_OPEN_ID = '99999'; process.env.CRON_SECRET = 'cron_s';
const { handleCjOrder, trackingEmail, validSign } = await import('../lib/tracking.js');
const { POST } = await import('../api/cj-webhook.js');
const { GET } = await import('../api/cj-track-cron.js');

const one = encodeCart([{ type: 'kit', id: 'starter', rope: '', qty: 1 }]);
const multi = encodeCart([{ type: 'kit', id: 'full', rope: 'gray-blue', qty: 1 }]);
const pis = {
  pi_3Live1111aaaa: { id: 'pi_3Live1111aaaa', livemode: true, status: 'succeeded', receipt_email: 'info@homeloopz.com', shipping: { name: 'Jane Doe' }, metadata: { cart: one } },
  pi_3Live2222bbbb: { id: 'pi_3Live2222bbbb', livemode: true, status: 'succeeded', receipt_email: 'info@homeloopz.com', shipping: { name: 'Sam Lee' }, metadata: { cart: multi } },
  pi_3Test3333cccc: { id: 'pi_3Test3333cccc', livemode: false, status: 'succeeded', receipt_email: 'info@homeloopz.com', metadata: { cart: one } },
};
const stripe = { paymentIntents: {
  retrieve: async id => structuredClone(pis[id]),
  update: async (id, { metadata }) => Object.assign(pis[id].metadata, metadata),
} };
const sent = [];
globalThis.fetch = async (url, opts) => { assert.match(String(url), /api\.resend\.com/); const b = JSON.parse(opts.body); sent.push({ key: opts.headers['Idempotency-Key'], subject: b.subject, to: b.to[0] }); return { ok: true, text: async () => '' }; };

// new tracking sends once, repeat does not
let r = await handleCjOrder({ orderNum: 'pi_3Live1111aaaa-A', trackNumber: '9400111899223344556677', logisticName: 'USPS US to US' }, { stripe });
assert.equal(r.sent, true); assert.equal(sent.length, 1); assert.equal(sent[0].subject, 'Your Home Loopz order is on the way');
r = await handleCjOrder({ orderNum: 'pi_3Live1111aaaa-A', trackNumber: '9400111899223344556677' }, { stripe });
assert.equal(r.skip, 'already sent'); assert.equal(sent.length, 1);
// changed number sends an update
r = await handleCjOrder({ orderNum: 'pi_3Live1111aaaa-A', trackNumber: '9400111899223344559999', trackingProvider: 'USPS' }, { stripe });
assert.equal(r.sent, true); assert.equal(r.changed, true); assert.match(sent[1].subject, /New tracking number/);
// multi-package: Full Home Kit = groups A, B, C
for (const g of ['A', 'B', 'C']) await handleCjOrder({ orderNum: `pi_3Live2222bbbb-${g}`, trackNumber: `92001${g.charCodeAt(0)}00000000000001`, logisticName: 'USPS US to US' }, { stripe });
assert.deepEqual(sent.slice(2).map(s => s.subject), ['Your Home Loopz order is on the way (package 1 of 3)', 'Your Home Loopz order is on the way (package 2 of 3)', 'Your Home Loopz order is on the way (package 3 of 3)']);
assert.equal(pis.pi_3Live2222bbbb.metadata.trk_C, '9200167' + '00000000000001');
// test mode ignored, not ours ignored, no tracking ignored
r = await handleCjOrder({ orderNum: 'pi_3Test3333cccc-A', trackNumber: '9400100000000000000000' }, { stripe }); assert.equal(r.skip, 'test mode');
r = await handleCjOrder({ orderNum: 'shopify-1001', trackNumber: '1Z999' }, { stripe }); assert.equal(r.skip, 'not ours');
r = await handleCjOrder({ orderNum: 'pi_3Live1111aaaa-B', trackNumber: '' }, { stripe }); assert.equal(r.skip, 'no tracking yet');
assert.equal(sent.length, 5);

// webhook auth
const body = JSON.stringify({ messageId: 'm1', type: 'LOGISTIC', messageType: 'UPDATE', params: { orderId: '2108231000', storeOrderNumbers: ['pi_3Live1111aaaa-A'], trackingNumber: 'FAKE-FROM-PAYLOAD' } });
const sign = crypto.createHmac('sha256', '99999').update(body).digest('base64');
const req = (q, headers = {}) => new Request('https://homeloopz.com/api/cj-webhook' + q, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body });
assert.equal((await POST(req(''))).status, 401);
assert.equal((await POST(req('?k=wrong'))).status, 401);
assert.equal((await POST(req('?k=tok_123456', { sign: 'bad' }))).status, 401);
assert.ok(validSign(body, sign, '99999'));
// authenticated: payload tracking is ignored, the CJ API answer is used
const looked = [];
const detail = async id => { looked.push(id); return id === 'pi_3Live1111aaaa-A' ? { orderNum: id, trackNumber: '9400111899223344559999', logisticName: 'USPS US to US' } : null; };
const res = await POST(req('?k=tok_123456', { sign }), { inline: true, stripe, detail });
assert.equal(res.status, 200); assert.equal(looked[0], 'pi_3Live1111aaaa-A'); assert.equal(sent.length, 5); // same number as stored: no email
// cron auth and run
assert.equal((await GET(new Request('https://homeloopz.com/api/cj-track-cron'))).status, 401);
const list = async ({ status }) => status === 'SHIPPED' ? [{ orderNum: 'pi_3Live1111aaaa-A', trackNumber: '9400111899223344550000' }, { orderNum: 'x-1', trackNumber: '1' }] : [];
const cr = await GET(new Request('https://homeloopz.com/api/cj-track-cron', { headers: { authorization: 'Bearer cron_s' } }), { stripe, list });
assert.equal(cr.status, 200); assert.equal((await cr.json()).sent, 1); assert.equal(sent.length, 6);

const m = trackingEmail(pis.pi_3Live2222bbbb, { group: 'B', number: '9200166000000000000001', carrier: 'USPS', changed: false });
writeFileSync('/tmp/tracking_email.html', m.html);
assert.ok(!/\u2014/.test(m.html + m.text), 'no em dashes');
console.log('all checks passed');
