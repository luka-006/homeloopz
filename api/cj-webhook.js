// POST /api/cj-webhook?k=<CJ_WEBHOOK_TOKEN>  (CJ ORDER and LOGISTIC messages)
// CJ wants 200 within 3 seconds and never resends, so this answers at once and does the work
// after the response (waitUntil). Nothing in the payload is trusted: the order is read again
// from the CJ API and the buyer comes from our own Stripe PaymentIntent.
// Auth: the secret token in the URL, plus CJ's `sign` header when CJ sends one.
import crypto from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import { json, getStripe } from '../lib/stripe.js';
import { getOrderDetail } from '../lib/cj.js';
import { validSign, idsFromMessage, parseOrderNumber, handleCjOrder } from '../lib/tracking.js';

export const config = { maxDuration: 60 };

function tokenOk(got) {
  const want = process.env.CJ_WEBHOOK_TOKEN;
  if (!want || !got) return false;
  const a = Buffer.from(String(got)), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function process_(msg, { stripe = getStripe(), detail = getOrderDetail } = {}) {
  const ids = idsFromMessage(msg);
  // prefer our own order number, then CJ's ids
  ids.sort((a, b) => (parseOrderNumber(b) ? 1 : 0) - (parseOrderNumber(a) ? 1 : 0));
  for (const id of ids) {
    const order = await detail(id);
    if (!order) continue;
    const r = await handleCjOrder(order, { stripe });
    console.log('cj tracking', JSON.stringify(r));
    return r;
  }
  return { skip: 'order not found', ids };
}

export async function POST(request, ctx = {}) {
  const url = new URL(request.url);
  if (!tokenOk(url.searchParams.get('k'))) return json(401, { error: 'Unauthorized.' });
  const raw = await request.text();
  const sign = request.headers.get('sign');
  if (sign && process.env.CJ_OPEN_ID && !validSign(raw, sign, process.env.CJ_OPEN_ID)) return json(401, { error: 'Bad signature.' });
  let msg = null;
  try { msg = JSON.parse(raw); } catch { return json(200, { received: true, ignored: 'not json' }); }
  const type = String(msg && msg.type || '').toUpperCase();
  if (type !== 'ORDER' && type !== 'LOGISTIC' && type !== 'LOGISTICS') return json(200, { received: true, ignored: type || 'unknown' });
  const job = process_(msg, ctx).catch(e => console.error('cj tracking error', e && e.message));
  if (ctx.inline) await job; else waitUntil(job);
  return json(200, { received: true });
}
