import Stripe from 'stripe';

let client = null;
export function getStripe() {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY is not set');
  client = new Stripe(key, { maxNetworkRetries: 2 });
  return client;
}
export function _setStripe(c) { client = c; } // tests only

export function siteUrl() {
  return (process.env.SITE_URL || 'https://homeloopz.com').replace(/\/+$/, '');
}

export function json(status, data, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });
}
