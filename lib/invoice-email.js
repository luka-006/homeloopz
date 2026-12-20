// Receipt email for a fiscalized Solo invoice, in the Home Loopz look of the order email.
// Carries what the Solo invoice carries (seller, number, date and time, operator, payment method,
// lines, totals, ZKI, JIR) plus the Porezna QR code, and attaches Solo's own PDF.
import QRCode from 'qrcode';
import { porezaQrUrl, orderNumber } from './solo.js';

const env = (k, d) => (process.env[k] ? process.env[k] : d);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export const SELLER = {
  name: env('SELLER_NAME', 'KASALO DIGITAL, obrt za web dizajn i razvoj aplikacija, vl. Luka Kasalo'),
  address: env('SELLER_ADDRESS', 'Tvrtkova 1, 22300 Knin, Croatia'),
  oib: env('SELLER_OIB', '05372595966'),
};
const VAT_NOTE = () => env('SOLO_VAT_NOTE', 'Tax details are on the attached official invoice.');
const PAY = { Kartice: 'Card', Gotovina: 'Cash', 'Transakcijski račun': 'Bank transfer' };

// Solo returns "1.234,56"; the buyer reads US style "$1,234.56".
function money(v, currency) {
  const t = String(v == null ? '' : v).trim();
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
  if (!Number.isFinite(n)) return t;
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (n < 0 ? '-' : '') + (currency === 'EUR' ? '€' : '$') + s;
}

export async function invoiceEmail(pi, inv) {
  const currency = String(inv.valuta_racuna || inv.currency || 'USD').toUpperCase().includes('EUR') ? 'EUR' : 'USD';
  const number = orderNumber(pi);
  const qrUrl = porezaQrUrl(inv);
  const qrPng = await QRCode.toBuffer(qrUrl, { type: 'png', width: 360, margin: 1, errorCorrectionLevel: 'M' });
  const rows = (inv.usluge || []).map(u => `<tr><td style="padding:6px 0">${esc(u.opis)}${Number(String(u.kolicina).replace(',', '.')) > 1 ? ' x' + esc(u.kolicina) : ''}</td><td style="padding:6px 0;text-align:right;white-space:nowrap">${esc(money(u.suma, currency))}</td></tr>`).join('');
  const taxRows = (inv.porezi || []).map(p => `<tr><td style="padding:2px 0;color:#555">VAT ${esc(p.stopa)}% on ${esc(money(p.osnovica, currency))}</td><td style="padding:2px 0;text-align:right;color:#555">${esc(money(p.porez, currency))}</td></tr>`).join('');
  const meta = [
    ['Receipt no.', inv.broj_racuna],
    ['Date and time', inv.datum_racuna],
    ['Order', number],
    ['Payment', PAY[inv.nacin_placanja] || inv.nacin_placanja],
    ['Operator', inv.operater],
  ].map(([k, v]) => `<tr><td style="padding:3px 0;color:#555">${k}</td><td style="padding:3px 0;text-align:right">${esc(v)}</td></tr>`).join('');
  const html = `<!doctype html><html><body style="margin:0;background:#ffd23f;font-family:Arial,Helvetica,sans-serif;color:#1e1b16">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="font-size:22px;font-weight:800;margin:0 0 24px">Home Loopz</p>
<div style="background:#fff;border-radius:14px;padding:28px 24px">
<h1 style="font-size:24px;margin:0 0 8px">Your receipt</h1>
<p style="margin:0 0 20px;color:#555">For order ${esc(number)}. Keep it for returns and warranty. The official PDF is attached.</p>
<table style="width:100%;border-collapse:collapse;font-size:14px;margin:0 0 16px">${meta}</table>
<table style="width:100%;border-collapse:collapse;border-top:1px solid #eee;font-size:15px">${rows}
<tr><td style="padding:10px 0;border-top:1px solid #eee">Shipping</td><td style="padding:10px 0;border-top:1px solid #eee;text-align:right">Free</td></tr>
${taxRows}
<tr><td style="padding:8px 0;font-weight:700;border-top:1px solid #eee">Total paid</td><td style="padding:8px 0;text-align:right;font-weight:700;border-top:1px solid #eee">${esc(money(inv.bruto_suma, currency))}</td></tr>${currency === 'EUR' && pi && pi.amount_received ? `<tr><td style="padding:2px 0;color:#555">Charged to your card</td><td style="padding:2px 0;text-align:right;color:#555">${esc(money((pi.amount_received / 100).toFixed(2), 'USD'))}</td></tr>` : ''}</table>
<p style="font-size:12px;color:#555;margin:12px 0 18px">${esc(VAT_NOTE())}</p>
<table style="width:100%;border-collapse:collapse;font-size:12px;border-top:1px solid #eee"><tr>
<td style="padding:14px 12px 0 0;vertical-align:top;width:120px"><img src="cid:fiscal-qr" width="120" height="120" alt="Fiscal QR code" style="display:block;border:0"></td>
<td style="padding:14px 0 0;vertical-align:top;color:#555;word-break:break-all">
<b style="color:#1e1b16">ZKI</b><br>${esc(inv.zki)}<br><br><b style="color:#1e1b16">JIR</b><br>${esc(inv.jir)}</td></tr></table>
<p style="font-size:12px;margin:10px 0 0"><a href="${esc(qrUrl)}" style="color:#1e1b16">Check this receipt with the Croatian Tax Administration</a></p>
<p style="font-size:12px;color:#555;margin:18px 0 0;border-top:1px solid #eee;padding-top:14px">Seller: ${esc(SELLER.name)}, ${esc(SELLER.address)}. OIB ${esc(SELLER.oib)}. Issued by ${esc(inv.racun_izdao || inv.operater)}.</p>
</div>
<p style="font-size:13px;margin:20px 4px 0">Questions? Reply to this email or write to info@homeloopz.com.</p>
</div></body></html>`;
  const text = `Your Home Loopz receipt\nReceipt no. ${inv.broj_racuna}, ${inv.datum_racuna}, order ${number}\nPayment: ${PAY[inv.nacin_placanja] || inv.nacin_placanja}. Operator: ${inv.operater}\n` +
    (inv.usluge || []).map(u => `${u.opis} x${u.kolicina}  ${money(u.suma, currency)}`).join('\n') +
    `\nShipping: Free\nTotal paid: ${money(inv.bruto_suma, currency)}\n${VAT_NOTE()}\nZKI: ${inv.zki}\nJIR: ${inv.jir}\nCheck: ${qrUrl}\n` +
    `Seller: ${SELLER.name}, ${SELLER.address}. OIB ${SELLER.oib}.\nThe official PDF is attached.`;
  return { number, html, text, qrPng, qrUrl, subject: `Your Home Loopz receipt ${number}` };
}

async function fetchPdf(url, fetchImpl) {
  if (!url) return null;
  try {
    const r = await fetchImpl(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const b = Buffer.from(await r.arrayBuffer());
    return b.length > 200 ? b : null;
  } catch (e) { console.error('Solo PDF fetch failed', e && e.message); return null; }
}

// to: defaults to the buyer; idempotent per PaymentIntent through Resend's Idempotency-Key.
export async function sendInvoiceEmail(pi, inv, { to, fetchImpl = fetch, idempotencyKey } = {}) {
  const key = process.env.RESEND_API_KEY;
  const dest = to || pi.receipt_email || (pi.metadata && pi.metadata.email);
  if (!key) { console.error('RESEND_API_KEY is not set: no receipt email for', pi.id); return { sent: false }; }
  if (!dest) { console.error('No customer email for receipt', pi.id); return { sent: false }; }
  const m = await invoiceEmail(pi, inv);
  const attachments = [{ filename: 'qr.png', content: m.qrPng.toString('base64'), content_id: 'fiscal-qr' }];
  const pdf = await fetchPdf(inv.pdf, fetchImpl);
  if (pdf) attachments.push({ filename: `Home-Loopz-receipt-${String(inv.broj_racuna).replace(/[^0-9A-Za-z-]/g, '-')}.pdf`, content: pdf.toString('base64') });
  const r = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey || `receipt-${pi.id}` },
    body: JSON.stringify({ from: 'Home Loopz <orders@homeloopz.com>', to: [dest], reply_to: 'info@homeloopz.com', subject: m.subject, html: m.html, text: m.text, attachments }),
  });
  if (!r.ok) { console.error('receipt email failed', pi.id, r.status, (await r.text()).slice(0, 300)); return { sent: false, pdf: !!pdf }; }
  return { sent: true, pdf: !!pdf };
}

export async function sendAlert(subject, body, fetchImpl = fetch) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  try {
    await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'Home Loopz <orders@homeloopz.com>', to: ['info@homeloopz.com'], subject, text: body }),
    });
  } catch (e) { console.error('alert email failed', e && e.message); }
}
