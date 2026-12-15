// POST /api/checkout  body: { items: [{ type, id, rope?, qty, unitPrice? }] }
// Answers { url } of a Stripe Checkout page. Prices come from lib/catalog.js only.
import { normalizeCart, encodeCart, CartError, PRODUCTS } from '../lib/catalog.js';
import { getStripe, siteUrl, json } from '../lib/stripe.js';

const KIT_IMG = { starter: 'kit-starter', duo: 'kit-duo', grip: 'kit-grip' };
const ROPE_IMG = { blue: 'kit-full-blue', 'gray-pink': 'kit-full-gray-pink', 'gray-blue': 'kit-full-gray-blue' };
const CONTENTS = {
  starter: '5 TPE loop bands, carry bag, 30-day program',
  duo: '10 TPE loop bands (2 sets), 2 carry bags, 30-day program',
  grip: '5 TPE loop bands, carry bag, adjustable hand grip, 30-day program',
  full: '5 TPE loop bands, carry bag, adjustable hand grip, jump rope with counter, 30-day program',
};

export function buildSessionParams(lines, site) {
  const line_items = lines.map(l => {
    let name = l.name, description, image;
    if (l.type === 'kit') {
      description = CONTENTS[l.id];
      image = l.id === 'full' ? ROPE_IMG[l.rope] : KIT_IMG[l.id];
      if (l.id === 'full') name += `, ${PRODUCTS.rope.styles[l.rope].label.toLowerCase()} jump rope`;
    } else {
      description = 'Adjustable 10 to 60 kg (22 to 132 lb)';
      image = 'grip';
    }
    return {
      quantity: l.qty,
      price_data: {
        currency: 'usd',
        unit_amount: l.price,
        product_data: { name, description, images: [`${site}/img/stripe/${image}.jpg`] },
      },
    };
  });
  const cart = encodeCart(lines);
  return {
    mode: 'payment',
    line_items,
    shipping_address_collection: { allowed_countries: ['US'] },
    phone_number_collection: { enabled: true },
    billing_address_collection: 'auto',
    shipping_options: [{
      shipping_rate_data: {
        type: 'fixed_amount',
        display_name: 'Free shipping from our US warehouse',
        fixed_amount: { amount: 0, currency: 'usd' },
        delivery_estimate: { minimum: { unit: 'business_day', value: 4 }, maximum: { unit: 'business_day', value: 10 } },
      },
    }],
    custom_text: {
      shipping_address: { message: 'US addresses only. Kits with more than one product may arrive in separate packages.' },
      submit: { message: 'Returns within 30 days of delivery. Terms and returns: homeloopz.com/terms' },
    },
    metadata: { cart },
    payment_intent_data: { metadata: { cart } },
    success_url: `${site}/thanks.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/#kits`,
  };
}

export async function POST(request) {
  let body;
  try {
    const text = await request.text();
    if (text.length > 10_000) return json(413, { error: 'Cart is too large.' });
    body = JSON.parse(text || '{}');
  } catch {
    return json(400, { error: 'Bad request.' });
  }
  let lines;
  try {
    lines = normalizeCart(body.items);
  } catch (e) {
    if (e instanceof CartError) return json(400, { error: e.message, code: e.code });
    throw e;
  }
  try {
    const session = await getStripe().checkout.sessions.create(buildSessionParams(lines, siteUrl()));
    return json(200, { url: session.url });
  } catch (e) {
    console.error('stripe checkout error', e && e.message);
    return json(502, { error: 'Checkout is not available right now. Please try again in a minute.' });
  }
}

export function GET() {
  return json(405, { error: 'Use POST.' }, { Allow: 'POST' });
}

