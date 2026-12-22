// POST /api/stripe-webhook  (Stripe events: payment_intent.succeeded from the embedded checkout,
// and checkout.session.completed from the older hosted checkout)
// Verifies the Stripe signature on the raw body, then creates one CJ order per fulfilment group.
// Stripe retries failed deliveries for up to 3 days; CJ refuses a repeated orderNumber,
// so a retry never creates a second order.
import crypto from 'node:crypto';
import { getStripe, json } from '../lib/stripe.js';
import { decodeCart, normalizeCart, cjGroups } from '../lib/catalog.js';
import { createOrder } from '../lib/cj.js';
import { sendOrderEmail, notifyOwner } from '../lib/email.js';
import { createInvoice, getInvoice } from '../lib/solo.js';
import { sendInvoiceEmail, sendAlert } from '../lib/invoice-email.js';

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

// Fiscalized Solo invoice for a live paid order, then the receipt email. Off unless SOLO_INVOICES=true.
// A fiscalized invoice can't be deleted, so this never invoices twice: the PaymentIntent's metadata
// records "pending" before the Solo call and the invoice id after it. A retry that finds "pending"
// (Solo may or may not have issued it) does nothing and emails the owner to check Solo by hand.
// Never throws: the order itself must not fail because of invoicing.
export async function invoiceIntent(pi, { stripe = getStripe() } = {}) {
  if (process.env.SOLO_INVOICES !== 'true') return { solo: 'off' };
  try {
    const cur = await stripe.paymentIntents.retrieve(pi.id);
    const md = cur.metadata || {};
    if (md.solo_id) {
      if (md.solo_mail === '1') return { solo: 'done', broj: md.solo_broj };
      const inv = await getInvoice(md.solo_id);
      if (inv) {
        const m = await sendInvoiceEmail(cur, inv);
        if (m.sent) await stripe.paymentIntents.update(pi.id, { metadata: { solo_mail: '1' } });
      }
      return { solo: 'done', broj: md.solo_broj, resent: true };
    }
    if (md.solo_state) {
      await sendAlert(`Solo invoice needs a check: ${pi.id}`, `The webhook found solo_state=${md.solo_state} (${md.solo_at || ''}) on ${pi.id} and did not try again, so the order is not invoiced twice.\nCheck Solo: if the invoice exists, put its id in the PaymentIntent metadata as solo_id. If not, delete solo_state and resend the webhook event from Stripe.`);
      return { solo: 'held', state: md.solo_state };
    }
    await stripe.paymentIntents.update(pi.id, { metadata: { solo_state: 'pending', solo_at: new Date().toISOString() } });
    let inv;
    try {
      inv = await createInvoice(cur);
    } catch (e) {
      // A Solo error code means Solo refused it, so no invoice exists. Anything else (timeout, network) is unknown.
      const refused = e && e.solo !== undefined && String(e.solo) !== 'non-json';
      if (refused) await stripe.paymentIntents.update(pi.id, { metadata: { solo_state: 'refused-' + String(e.solo).slice(0, 20) } });
      console.error('solo invoice failed', pi.id, e && e.message);
      await sendAlert(`Solo invoice failed: ${pi.id}`, `${e && e.message}\n${refused ? 'Solo refused it, so no invoice was issued.' : 'Unknown result: check Solo for an invoice for this order before doing anything.'}`);
      return { solo: 'failed' };
    }
    await stripe.paymentIntents.update(pi.id, { metadata: { solo_state: 'done', solo_id: inv.id, solo_broj: String(inv.broj_racuna), solo_jir: String(inv.jir || '') } });
    console.log('solo invoice', pi.id, inv.broj_racuna, inv.jir);
    const m = await sendInvoiceEmail(cur, inv);
    if (m.sent) await stripe.paymentIntents.update(pi.id, { metadata: { solo_mail: '1' } });
    return { solo: 'done', broj: inv.broj_racuna, mail: m.sent, pdf: m.pdf };
  } catch (e) {
    console.error('solo step error', pi.id, e && e.message);
    await sendAlert(`Solo step error: ${pi.id}`, String(e && e.message));
    return { solo: 'error' };
  }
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
    await notifyOwner(pi, { test: true });
    console.log('test mode: no CJ order for', pi.id, JSON.stringify(planFromIntent(pi).map(o => ({ orderNumber: o.orderNumber, products: o.products }))));
    return json(200, { received: true, test: true, cj: 'skipped in test mode' });
  }
  if (type === 'payment_intent.succeeded') {
    const pi = event.data.object;
    if (!process.env.CJ_API_KEY) console.error('CJ_API_KEY is not set: cannot send', pi.id, 'to CJ. Stripe will retry.');
    // email first, so the buyer gets the plan even if CJ fails; never blocks fulfilment
    try { await sendOrderEmail(pi); } catch (e) { console.error('order email error', pi.id, e && e.message); }
    let orders = null, failed = false, why = '';
    try {
      orders = await fulfilIntent(pi);
      console.log('cj orders', pi.id, JSON.stringify(orders));
    } catch (e) {
      failed = true;
      why = String(e && e.message || 'unknown').slice(0, 300);
      console.error('fulfil failed', pi.id, e && e.message);
    }
    await notifyOwner(pi, failed ? { error: why } : { orders });
    // the sale is paid either way, so the invoice doesn't wait for CJ
    const invoice = await invoiceIntent(pi);
    if (failed) return json(500, { error: 'Fulfilment failed, will retry.', invoice });
    return json(200, { received: true, orders, invoice });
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
