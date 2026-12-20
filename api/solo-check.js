// GET /api/solo-check  (owner only: header x-check must equal SOLO_CHECK_KEY)
// Read-only: lists the latest Solo invoices and the setup of the newest one, without customer data,
// so the integration can match the account's settings. Only GET calls to api.solo.com.hr; creates nothing.
import { json } from '../lib/stripe.js';

const pick = (o, keys) => Object.fromEntries(keys.filter(k => o && k in o).map(k => [k, o[k]]));
const SETUP = ['id', 'broj_racuna', 'tip_usluge', 'tip_racuna', 'tip_kupca', 'neto_suma', 'porezi', 'bruto_suma', 'nacin_placanja',
  'operater', 'racun_izdao', 'datum_racuna', 'jezik_racuna', 'valuta_racuna', 'tecaj', 'status', 'iban', 'zki', 'jir'];

export async function GET(request) {
  const k = process.env.SOLO_CHECK_KEY;
  if (!k || request.headers.get('x-check') !== k) return json(404, { error: 'Not found.' });
  const token = process.env.SOLO_API_KEY;
  if (!token) return json(200, { ok: false, error: 'SOLO_API_KEY is not set' });
  const get = async (q) => {
    const r = await fetch('https://api.solo.com.hr/racun?' + new URLSearchParams({ token, ...q }), { headers: { Accept: 'application/json' } });
    const t = await r.text();
    try { return JSON.parse(t); } catch { return { status: 'non-json', http: r.status, body: t.slice(0, 200).replaceAll(token, '***') }; }
  };
  try {
    const list = await get({});
    const racuni = Array.isArray(list.racuni) ? list.racuni : [];
    const out = { ok: list.status === 0 || list.status === '0', status: list.status, message: list.message, count: racuni.length,
      latest: racuni.slice(0, 5).map(r => pick(r, ['id', 'broj_racuna', 'datum_racuna', 'bruto_suma', 'status'])) };
    if (racuni[0] && racuni[0].id) {
      await new Promise(r => setTimeout(r, 11000)); // Solo: at least 10 s between requests
      const one = await get({ id: racuni[0].id });
      const r = one.racun || {};
      out.newest = { ...pick(r, SETUP), usluge: (r.usluge || []).map(u => pick(u, ['broj', 'kpd', 'opis_usluge', 'jed_mjera', 'kolicina', 'cijena', 'porez_stopa', 'suma'])) };
    }
    return json(200, out);
  } catch (e) { return json(200, { ok: false, error: e && e.message }); }
}
export const config = { maxDuration: 30 };
