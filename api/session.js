// GET /api/session?session_id=cs_...  Used by thanks.html for the order summary and the Pixel Purchase event.
// Answers only what the thank-you page shows: no address, no email.
import { getStripe, json } from '../lib/stripe.js';
import { decodeCart } from '../lib/catalog.js';

export async function GET(request) {
  const id = new URL(request.url).searchParams.get('session_id') || '';
  if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(id)) return json(400, { error: 'Bad session id.' });
  try {
    const s = await getStripe().checkout.sessions.retrieve(id);
    const lines = decodeCart(s.metadata && s.metadata.cart);
    const first = ((s.customer_details && s.customer_details.name) || '').split(' ')[0];
    return json(200, {
      paid: s.payment_status === 'paid',
      value: (s.amount_total || 0) / 100,
      currency: (s.currency || 'usd').toUpperCase(),
      firstName: first.slice(0, 40),
      items: lines.map(l => ({ id: l.id, type: l.type, qty: l.qty })),
      eventId: s.id,
    });
  } catch (e) {
    return json(404, { error: 'Order not found.' });
  }
}
