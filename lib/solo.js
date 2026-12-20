// Fiscalized invoices (računi) through the Solo API (solo.com.hr).
// One POST /racun per paid order. Solo numbers the invoice, fiscalizes it with Porezna (ZKI, JIR)
// and returns a PDF link. A fiscalized invoice can't be deleted, only storno'd, so callers must
// make sure an order is invoiced once (see invoiceIntent in api/stripe-webhook.js).
//
// Settings (Vercel env), with the values the account already uses as defaults:
//   SOLO_API_KEY     API token from Solo > Postavke (required)
//   SOLO_TIP_USLUGE  service type id (Solo > Usluge > Tipovi usluga), default 3
//   SOLO_TIP_KUPCA   1 B2C, 2 B2B, 3 B2G, 4 EU, 5 rest of world; default 1 (private person)
//   SOLO_TIP_RACUNA  1 R, 2 R1, 3 R2, 4 no marking; default 4
//   SOLO_TAX_RATE    0, 5, 13 or 25; default 0 (not in the VAT system)
//   SOLO_CURRENCY    USD or EUR; default USD
//   SOLO_USD_TECAJ   fallback EUR value of 1 USD if the HNB rate can't be fetched, e.g. 0,8540
//   SOLO_LANGUAGE    1 Croatian, 2 English; default 2
import { decodeCart, normalizeCart } from './catalog.js';

const API = 'https://api.solo.com.hr';
export const PAYMENT_CARD = 3;           // nacini-placanja: 3 = Kartice
export const CURRENCY_IDS = { EUR: 14, USD: 12 };

const env = (k, d) => (process.env[k] === undefined || process.env[k] === '' ? d : process.env[k]);
const comma = (n, dp) => Number(n).toFixed(dp).replace('.', ',');
// Solo and HNB write numbers as "1.234,56"; plain numbers pass through.
const num = s => {
  if (typeof s === 'number') return s;
  const t = String(s == null ? '' : s).trim();
  return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
};
const clip = (s, n) => String(s || '').slice(0, n);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// EUR value of 1 USD. HNB publishes USD per 1 EUR; Solo wants the inverse
// (its docs: a USD invoice rate of about 0.94, multiplied with the amounts).
export async function usdTecaj(fetchImpl = fetch) {
  try {
    const r = await fetchImpl('https://api.hnb.hr/tecajn-eur/v3?valuta=USD', { headers: { Accept: 'application/json' } });
    const j = await r.json();
    const perEur = num(j && j[0] && j[0].srednji_tecaj);
    if (perEur > 0.5 && perEur < 2) return Math.round((1 / perEur) * 1e6) / 1e6;
  } catch (e) { console.error('HNB rate fetch failed', e && e.message); }
  const fb = num(env('SOLO_USD_TECAJ', ''));
  if (fb > 0.4 && fb < 2) return fb;
  throw new Error('No USD exchange rate for the Solo invoice');
}

export function orderNumber(pi) { return 'HL-' + String(pi.id).slice(-8).toUpperCase(); }

function addressLine(ship) {
  const a = (ship && ship.address) || {};
  return [a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(' '), a.country].filter(Boolean).join(', ');
}

// Builds the form body for POST /racun (ordered [key, value] pairs) from a Stripe PaymentIntent. Pure, so it can be tested.
export function invoiceFields(pi, { token, tecaj = 1 } = {}) {
  const lines = normalizeCart(decodeCart(pi.metadata && pi.metadata.cart));
  const currency = String(env('SOLO_CURRENCY', 'USD')).toUpperCase() === 'EUR' ? 'EUR' : 'USD';
  const tax = String(env('SOLO_TAX_RATE', '0'));
  if (!['0', '5', '13', '25'].includes(tax)) throw new Error('SOLO_TAX_RATE must be 0, 5, 13 or 25');
  const ship = pi.shipping || {};
  const f = {
    token,
    tip_usluge: env('SOLO_TIP_USLUGE', '3'),
    tip_racuna: env('SOLO_TIP_RACUNA', '4'),
    tip_kupca: env('SOLO_TIP_KUPCA', '1'),
    kupac_naziv: clip(ship.name, 100),
    kupac_adresa: clip(addressLine(ship), 255),
    nacin_placanja: String(PAYMENT_CARD),
    jezik_racuna: env('SOLO_LANGUAGE', '2'),
    valuta_racuna: String(CURRENCY_IDS[currency]),
    tecaj: comma(currency === 'EUR' ? 1 : tecaj, 6),
    napomene: clip(`Home Loopz order ${orderNumber(pi)}. Paid online by card.`, 1000),
  };
  // EUR invoices convert the USD price at the same rate, so the total matches the card charge.
  const unit = cents => (currency === 'EUR' ? (cents / 100) * tecaj : cents / 100);
  // Solo takes one "usluga=<n>" per line followed by that line's fields, so the body has
  // repeated keys and is built as an ordered list of pairs, not an object.
  const pairs = Object.entries(f);
  lines.forEach((l, i) => {
    const n = i + 1;
    const item = {};
    const rope = l.rope ? `, jump rope ${String(l.rope).replace('-', ' and ')}` : '';
    pairs.push(['usluga', String(n)]);
    item[`opis_usluge_${n}`] = clip(`${l.name}${rope}`, 500);
    item[`jed_mjera_${n}`] = 'kom';
    item[`cijena_${n}`] = comma(unit(l.price), 2);
    item[`kolicina_${n}`] = String(l.qty);
    item[`popust_${n}`] = '0';
    item[`porez_stopa_${n}`] = tax;
    pairs.push(...Object.entries(item));
  });
  return pairs;
}

async function call(path, method, fields, fetchImpl) {
  const body = new URLSearchParams(fields);
  const opts = method === 'GET'
    ? { method, headers: { Accept: 'application/json' } }
    : { method, headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body };
  const url = method === 'GET' ? `${API}${path}?${body}` : `${API}${path}`;
  const r = await fetchImpl(url, opts);
  const t = await r.text();
  try { return JSON.parse(t); } catch { return { status: 'non-json', http: r.status, message: t.slice(0, 200) }; }
}

// Creates and fiscalizes the invoice. Returns the fields the receipt email needs.
export async function createInvoice(pi, { fetchImpl = fetch, wait = sleep } = {}) {
  const token = process.env.SOLO_API_KEY;
  if (!token) throw new Error('SOLO_API_KEY is not set');
  const currency = String(env('SOLO_CURRENCY', 'USD')).toUpperCase() === 'EUR' ? 'EUR' : 'USD';
  const tecaj = await usdTecaj(fetchImpl);
  const fields = invoiceFields(pi, { token, tecaj });
  let res = await call('/racun', 'POST', fields, fetchImpl);
  if (String(res.status) === '100') { await wait(11000); res = await call('/racun', 'POST', fields, fetchImpl); }
  if (String(res.status) !== '0' || !res.racun) {
    const err = new Error(`Solo ${res.status}: ${String(res.message || '').replaceAll(token, '***')}`);
    err.solo = res.status;
    throw err;
  }
  return { ...pickInvoice(res.racun), currency, tecaj };
}

export function pickInvoice(r) {
  return {
    id: r.id, broj_racuna: r.broj_racuna, datum_racuna: r.datum_racuna, operater: r.operater, racun_izdao: r.racun_izdao,
    nacin_placanja: r.nacin_placanja, neto_suma: r.neto_suma, porezi: r.porezi || [], bruto_suma: r.bruto_suma,
    valuta_racuna: r.valuta_racuna, tecaj: r.tecaj, zki: r.zki, jir: r.jir, pdf: r.pdf,
    usluge: (r.usluge || []).map(u => ({ opis: u.opis_usluge, kolicina: u.kolicina, cijena: u.cijena, porez_stopa: u.porez_stopa, suma: u.suma })),
  };
}

// Read-only: one invoice by id.
export async function getInvoice(id, { fetchImpl = fetch } = {}) {
  const token = process.env.SOLO_API_KEY;
  if (!token) throw new Error('SOLO_API_KEY is not set');
  const res = await call('/racun', 'GET', { token, id }, fetchImpl);
  return res && res.racun ? pickInvoice(res.racun) : null;
}

// QR link for checking a fiscalized invoice at Porezna (Pravilnik o fiskalizaciji, čl. 18.a):
// https://porezna.gov.hr/rn?jir=...&datv=yyyyMMdd_HHmm&izn=<amount in euro cents>
export function porezaQrUrl(inv) {
  const m = String(inv.datum_racuna || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})\.?\s+(\d{1,2}):(\d{2})/);
  const datv = m ? `${m[3]}${m[2].padStart(2, '0')}${m[1].padStart(2, '0')}_${m[4].padStart(2, '0')}${m[5]}` : '';
  const bruto = num(inv.bruto_suma);
  const rate = inv.currency === 'USD' || String(inv.valuta_racuna).toUpperCase() === 'USD' ? num(inv.tecaj) : 1;
  const izn = Math.round(bruto * (rate || 1) * 100);
  return `https://porezna.gov.hr/rn?jir=${encodeURIComponent(inv.jir || '')}&datv=${datv}&izn=${izn}`;
}
