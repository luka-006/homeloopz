// GET /api/order?payment_intent=pi_...  Order summary for the confirmation screen.
// Answers only what the confirmation shows: no address, email masked.
import { getStripe, json } from '../lib/stripe.js';
import { decodeCart, KITS, ADDONS } from '../lib/catalog.js';

export function orderNumber(piId) {
  return 'HL-' + String(piId).slice(-8).toUpperCase();
}

function mask(email) {
  const [u, d] = String(email || '').split('@');
  if (!u || !d) return '';
  return u.slice(0, 2) + '***@' + d;
}

export async function GET(request) {
  const id = new URL(request.url).searchParams.get('payment_intent') || '';
  if (!/^pi_[A-Za-z0-9]{10,100}$/.test(id)) return json(400, { error: 'Bad order id.' });
  try {
    const pi = await getStripe().paymentIntents.retrieve(id);
    const items = decodeCart(pi.metadata && pi.metadata.cart).map(l => {
      const def = (l.type === 'kit' ? KITS : ADDONS)[l.id];
      return { name: def ? def.name : l.id, qty: l.qty, price: def ? def.price / 100 : null };
    });
    return json(200, {
      orderNumber: orderNumber(pi.id),
      status: pi.status,
      paid: pi.status === 'succeeded',
      total: pi.amount / 100,
      currency: (pi.currency || 'usd').toUpperCase(),
      email: mask(pi.receipt_email || (pi.metadata && pi.metadata.email)),
      items,
    });
  } catch (e) {
    return json(404, { error: 'Order not found.' });
  }
}
