// Offline check of the owner's new-order email. Stripe, CJ and Resend are fakes. Run: node scripts/owner-mock-test.mjs
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { encodeCart } from '../lib/catalog.js';
process.env.RESEND_API_KEY = 're_test';
const { ownerEmail, notifyOwner } = await import('../lib/email.js');
const cart = encodeCart([{ type: 'kit', id: 'full', rope: 'gray-blue', qty: 1, name: 'Full Home Kit', price: 5499 }]);
const pi = { id: 'pi_3TestTestTestAB12CD34', amount: 5499, receipt_email: 'jane@example.com', metadata: { cart }, shipping: { name: 'Jane <Doe>', address: { line1: '100 Main St', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' } } };
const ok = ownerEmail(pi, { orders: [1, 2, 3] });
assert.match(ok.subject, /^Nova narudžba HL-AB12CD34, \$54\.99$/); assert.match(ok.text, /NIJE plaćena \(paketa: 3\)/); assert.ok(ok.html.includes('Jane &lt;Doe&gt;'));
const bad = ownerEmail(pi, { error: 'CJ down' }); assert.match(bad.subject, /^PROBLEM/); assert.match(bad.text, /CJ down/);
const keys = []; globalThis.fetch = async (u, o) => { keys.push(o.headers['Idempotency-Key']); return new Response('{}'); };
assert.deepEqual(await notifyOwner(pi, { orders: [] }), { sent: true }); await notifyOwner(pi, { error: 'x' });
assert.deepEqual(keys, ['owner-ok-' + pi.id, 'owner-fail-' + pi.id]);
globalThis.fetch = async () => { throw new Error('offline'); };
assert.deepEqual(await notifyOwner(pi, {}), { sent: false });
writeFileSync('/tmp/owner.html', ok.html); console.log(ok.text); console.log('owner email: all checks passed');
