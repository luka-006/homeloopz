// GET /api/cj-check  (owner only: header x-check must equal STRIPE_WEBHOOK_SECRET)
// Read-only: asks CJ for a freight quote to prove CJ_API_KEY works. Creates nothing.
import { json } from '../lib/stripe.js';
import { freightOptions } from '../lib/cj.js';
export async function GET(request) {
  const s = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s || request.headers.get('x-check') !== s) return json(404, { error: 'Not found.' });
  try {
    const opts = await freightOptions([{ vid: '2124074296869703682', quantity: 1 }], '78701');
    return json(200, { ok: true, options: (opts || []).slice(0, 3) });
  } catch (e) { return json(200, { ok: false, error: e && e.message }); }
}
