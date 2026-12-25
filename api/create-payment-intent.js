// POST /api/create-payment-intent
// Body: { cart: [{ type, id, rope?, qty, unitPrice? }], shipping: { name, phone, address }, email }
// The amount comes only from the server price table in lib/catalog.js.
import { getStripe, json } from '../lib/stripe.js';
import { normalizeCart, encodeCart, CartError } from '../lib/catalog.js';

const cut = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// CJ has no route from its US warehouses to Alaska, Hawaii, Puerto Rico, the other US territories
// or military mail (CJ freight quotes, checked on 2026-12-25), so refuse before the card is charged.
const NO_SHIP_STATE = /^(AK|HI|PR|VI|GU|AS|MP|FM|MH|PW|AA|AE|AP|Alaska|Hawaii|Puerto Rico|Guam)$/i;
const NO_SHIP_ZIP = /^(00[6-9]|09\d|340|96[2-9]|99[5-9])/;
export function noShip(a) {
  return NO_SHIP_STATE.test(String((a && a.state) || '').trim()) || NO_SHIP_ZIP.test(String((a && a.postal_code) || '').trim());
}

export function parseShipping(s) {
  if (!s || typeof s !== 'object') throw new CartError('Add a shipping address.', 'bad_address');
  const a = s.address || {};
  const ship = {
    name: cut(s.name, 120),
    phone: cut(s.phone, 30),
    address: {
      line1: cut(a.line1, 200), line2: cut(a.line2, 200), city: cut(a.city, 100),
      state: cut(a.state, 50), postal_code: cut(a.postal_code, 20), country: cut(a.country || 'US', 2).toUpperCase(),
    },
  };
  if (ship.address.country !== 'US') throw new CartError('We ship to US addresses only.', 'bad_address');
  if (noShip(ship.address)) throw new CartError("Sorry, we can't ship to Alaska, Hawaii, US territories or military addresses yet. You were not charged.", 'no_ship');
  if (!ship.name) throw new CartError('Add the name for the shipping label.', 'bad_address');
  if (!ship.address.line1 || !ship.address.city || !ship.address.state || !ship.address.postal_code) {
    throw new CartError('Finish the shipping address.', 'bad_address');
  }
  if (ship.phone.replace(/\D/g, '').length < 10) throw new CartError('Add a phone number for the carrier.', 'bad_phone');
  return ship;
}

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'Bad request.' }); }
  let lines, ship;
  try {
    lines = normalizeCart(body && body.cart);
    ship = parseShipping(body && body.shipping);
  } catch (e) {
    if (e instanceof CartError) return json(400, { error: e.message, code: e.code });
    return json(400, { error: 'Bad request.' });
  }
  const email = cut(body.email, 200);
  if (email && !EMAIL.test(email)) return json(400, { error: 'Check your email address.', code: 'bad_email' });
  const amount = lines.reduce((n, l) => n + l.price * l.qty, 0);
  try {
    const pi = await getStripe().paymentIntents.create({
      amount,
      currency: 'usd',
      automatic_payment_methods: { enabled: true },
      receipt_email: email || undefined,
      description: 'Home Loopz order',
      // Stripe.js sets PaymentIntent.shipping from the Address or Express Checkout Element at confirm
      // (a secret-key shipping value would lock it). The checked copy here is the fallback for CJ.
      metadata: { cart: encodeCart(lines), email: email || '', site: 'homeloopz', ship: JSON.stringify(ship).slice(0, 500) },
    });
    return json(200, { clientSecret: pi.client_secret, id: pi.id, amount });
  } catch (e) {
    console.error('create PaymentIntent failed', e && e.message);
    return json(502, { error: 'We could not start the payment. You were not charged. Try again in a moment.' });
  }
}
