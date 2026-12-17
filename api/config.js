// GET /api/config  Gives the browser the Stripe publishable key (safe to expose).
import { json } from '../lib/stripe.js';

export function GET() {
  const pk = process.env.STRIPE_PUBLISHABLE_KEY;
  if (!pk) {
    console.error('STRIPE_PUBLISHABLE_KEY is not set');
    return json(503, { error: 'Checkout is not set up yet.' });
  }
  return json(200, { publishableKey: pk });
}
