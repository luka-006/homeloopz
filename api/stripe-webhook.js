// POST /api/stripe-webhook  (Stripe events: payment_intent.succeeded from the embedded checkout,
// and checkout.session.completed from the older hosted checkout)
// Verifies the Stripe signature on the raw body, then creates one CJ order per fulfilment group.
// Stripe retries failed deliveries for up to 3 days; CJ refuses a repeated orderNumber,
// so a retry never creates a second order.
import crypto from 'node:crypto';
import { getStripe, json } from '../lib/stripe.js';
import { decodeCart, normalizeCart, cjGroups } from '../lib/catalog.js';
import { createOrder } from '../lib/cj.js';
import { sendOrderEmail } from '../lib/email.js';

export const config = { maxDuration: 60 };

export function orderBase(session) {
  const pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent && session.payment_intent.id;
  if (pi && pi.length <= 45) return pi;
  return 'HL' + crypto.createHash('sha256').update(session.id).digest('hex').slice(0, 30);
}

export function shippingFrom(session) {
  const sd = (session.collected_information && session.collected_information.shipping_details) || session.shipping_details || null;
  const cd = session.customer_details || {};
  if (!sd || !sd.address) return null;
  return { name: sd.name || cd.name || '', address: sd.address, phone: cd.phone || '', email: cd.email || '' };
}

export function shippingFromIntent(pi) {
  let s = pi.shipping;
  if (!s || !s.address) { try { s = JSON.parse((pi.metadata && pi.metadata.ship) || 'null'); } catch { s = null; } }
  if (!s || !s.address) return null;
  return { name: s.name || '', address: s.address, phone: s.phone || '', email: pi.receipt_email || (pi.metadata && pi.metadata.email) || '' };
}

// Embedded checkout: one CJ order per fulfilment group, numbered <PaymentIntent id>-<group>.
export function planFromIntent(pi) {
  const lines = normalizeCart(decodeCart(pi.metadata && pi.metadata.cart));
  const expected = lines.reduce((n, l) => n + l.price * l.qty, 0);
  if (typeof pi.amount === 'number' && pi.amount !== expected) console.warn('amount mismatch', pi.id, pi.amount, expected);
  const ship = shippingFromIntent(pi);
  if (!ship) throw new Error(`No shipping address on ${pi.id}`);
  const groups = cjGroups(lines);
  return Object.keys(groups).sort().map(group => ({ orderNumber: `${pi.id}-${group}`, group, products: groups[group], ship }));
}

export async function fulfilIntent(pi) {
  const autoPay = process.env.CJ_AUTO_PAY === 'true';
  const results = [];
  for (const o of planFromIntent(pi)) results.push(await createOrder({ ...o, autoPay }));
  return results;
}

export async function fulfil(session) {
  const lines = normalizeCart(decodeCart(session.metadata && session.metadata.cart));
  const expected = lines.reduce((n, l) => n + l.price * l.qty, 0);
  if (typeof session.amount_total === 'number' && session.amount_total !== expected) {
    console.warn('amount mismatch', session.id, session.amount_total, expected);
  }
  let ship = shippingFrom(session);
  if (!ship) {
    const full = await getStripe().checkout.sessions.retrieve(session.id);
    ship = shippingFrom(full);
  }
  if (!ship) throw new Error(`No shipping address on ${session.id}`);
  const base = orderBase(session);
  const autoPay = process.env.CJ_AUTO_PAY === 'true';
  const groups = cjGroups(lines);
  const results = [];
  for (const group of Object.keys(groups).sort()) {
    results.push(await createOrder({ orderNumber: `${base}-${group}`, group, products: groups[group], ship, autoPay }));
  }
  return results;
}

export async function POST(request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) { console.error('STRIPE_WEBHOOK_SECRET is not set'); return json(500, { error: 'Webhook secret is not set.' }); }
  const sig = request.headers.get('stripe-signature');
  if (!sig) return json(400, { error: 'Missing signature.' });
  const raw = await request.text();
  let event;
  try {
    event = await getStripe().webhooks.constructEventAsync(raw, sig, secret);
  } catch (e) {
    return json(400, { error: 'Bad signature.' });
  }
  const type = event.type;
  // Safety: test-mode payments never create CJ orders unless CJ_TEST_ORDERS=true is set on purpose.
  if (!event.livemode && process.env.CJ_TEST_ORDERS !== 'true' && type === 'payment_intent.succeeded') {
    const pi = event.data.object;
    try { await sendOrderEmail(pi); } catch (e) { console.error('order email error', pi.id, e && e.message); }
    console.log('test mode: no CJ order for', pi.id, JSON.stringify(planFromIntent(pi).map(o => ({ orderNumber: o.orderNumber, products: o.products }))));
    return json(200, { received: true, test: true, cj: 'skipped in test mode' });
  }
  if (type === 'payment_intent.succeeded') {
    const pi = event.data.object;
    if (!process.env.CJ_API_KEY) console.error('CJ_API_KEY is not set: cannot send', pi.id, 'to CJ. Stripe will retry.');
    // email first, so the buyer gets the plan even if CJ fails; never blocks fulfilment
    try { await sendOrderEmail(pi); } catch (e) { console.error('order email error', pi.id, e && e.message); }
    try {
      const orders = await fulfilIntent(pi);
      console.log('cj orders', pi.id, JSON.stringify(orders));
      return json(200, { received: true, orders });
    } catch (e) {
      console.error('fulfil failed', pi.id, e && e.message);
      return json(500, { error: 'Fulfilment failed, will retry.' });
    }
  }
  if (type !== 'checkout.session.completed' && type !== 'checkout.session.async_payment_succeeded') {
    return json(200, { received: true, ignored: type });
  }
  const session = event.data.object;
  if (session.payment_status !== 'paid') return json(200, { received: true, waiting: session.payment_status });
  try {
    const orders = await fulfil(session);
    console.log('cj orders', session.id, JSON.stringify(orders));
    return json(200, { received: true, orders });
  } catch (e) {
    console.error('fulfil failed', session.id, e && e.message);
    // 500 makes Stripe retry later; orders already created are skipped on retry
    return json(500, { error: 'Fulfilment failed, will retry.' });
  }
}
