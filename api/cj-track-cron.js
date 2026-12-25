// GET /api/cj-track-cron  (Vercel cron, once a day; see vercel.json)
// Safety net for the CJ webhook, which CJ never resends: looks at shipped CJ orders from the
// last 30 days and emails any tracking number the buyer hasn't had yet. Read-only on CJ.
import { json, getStripe } from '../lib/stripe.js';
import { listOrders } from '../lib/cj.js';
import { handleCjOrder, parseOrderNumber } from '../lib/tracking.js';
import { sendAlert } from '../lib/invoice-email.js';

export const config = { maxDuration: 60 };

export async function run({ stripe = getStripe(), list = listOrders, now = Date.now() } = {}) {
  const from = now - 30 * 86400_000;
  const results = [];
  for (const status of ['SHIPPED', 'DELIVERED']) {
    const orders = await list({ status, pageNum: 1, pageSize: 50, createDateFrom: from, createDateTo: now });
    for (const o of orders) {
      if (!parseOrderNumber(o.orderNum || o.orderNumber) || !(o.trackNumber || o.trackingNumber)) continue;
      try { results.push(await handleCjOrder(o, { stripe })); } catch (e) { results.push({ error: e && e.message, order: o.orderNum }); }
    }
  }
  return results;
}

export async function GET(request, ctx = {}) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return json(401, { error: 'Unauthorized.' });
  let results;
  try {
    results = await run(ctx);
  } catch (e) {
    console.error('cj tracking cron failed', e && e.message);
    await sendAlert('Provjera pošiljki na CJ-u ne radi', `Dnevna provjera brojeva za praćenje nije uspjela: ${e && e.message}\nAko CJ webhook radi, kupci i dalje dobivaju mail o slanju.`);
    return json(500, { error: 'CJ check failed.' });
  }
  const sent = results.filter(r => r.sent).length;
  console.log('cj tracking cron', sent, 'sent', JSON.stringify(results));
  return json(200, { ok: true, checked: results.length, sent });
}
