// Shipping emails: when CJ gives one of our orders a tracking number, the buyer gets an email
// with the carrier link. Triggered by the CJ webhook (api/cj-webhook.js) and a daily poll
// (api/cj-track-cron.js). The CJ payload is never trusted: the order is read again from the CJ API.
//
// Our CJ orderNumber is "<PaymentIntent id>-<group>" (see api/stripe-webhook.js). The PaymentIntent
// metadata keeps trk_<group> = tracking number already emailed, so each package is emailed once,
// and a changed number sends one update.
import crypto from 'node:crypto';
import { decodeCart, normalizeCart, cjGroups, PRODUCTS } from './catalog.js';

const ORDER_RE = /^(pi_[A-Za-z0-9]{8,40})-([A-Z])$/;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function parseOrderNumber(n) {
  const m = ORDER_RE.exec(String(n || '').trim());
  return m ? { pi: m[1], group: m[2] } : null;
}

// CJ sends `sign` = Base64(HmacSHA256(key = openId, message = raw body)).
export function validSign(raw, sign, openId) {
  if (!sign || !openId) return false;
  const want = crypto.createHmac('sha256', String(openId)).update(raw).digest('base64');
  const a = Buffer.from(want), b = Buffer.from(String(sign));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Ids worth looking up from a CJ ORDER or LOGISTIC message.
export function idsFromMessage(msg) {
  const p = (msg && msg.params) || {};
  const out = [];
  for (const v of [p.orderNumber, p.orderNum, ...(Array.isArray(p.storeOrderNumbers) ? p.storeOrderNumbers : []), p.cjOrderId, p.orderId]) {
    if (v && !out.includes(String(v))) out.push(String(v));
  }
  return out;
}

const VID_NAMES = (() => {
  const m = {};
  for (const p of Object.values(PRODUCTS)) {
    if (p.vid) m[p.vid] = p.name;
    if (p.styles) for (const st of Object.values(p.styles)) m[st.vid] = `${p.name}, ${st.label.toLowerCase()}`;
  }
  return m;
})();

export function trackingUrl(number, carrier) {
  const n = encodeURIComponent(number);
  if (/usps/i.test(carrier || '') || /^9\d{15,25}$/.test(number)) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`;
  return `https://t.17track.net/en#nums=${n}`;
}

function carrierName(order) {
  const t = order.trackingProvider || order.logisticName || '';
  return /usps/i.test(t) ? 'USPS' : (order.trackingProvider || 'the carrier');
}

export function trackingEmail(pi, { group, number, carrier, changed }) {
  const lines = normalizeCart(decodeCart(pi.metadata && pi.metadata.cart));
  const groups = cjGroups(lines);
  const keys = Object.keys(groups).sort();
  const idx = keys.indexOf(group);
  const many = keys.length > 1;
  const items = (groups[group] || []).map(p => `${VID_NAMES[p.vid] || 'Item'}${p.quantity > 1 ? ' x' + p.quantity : ''}`);
  const orderNo = 'HL-' + String(pi.id).slice(-8).toUpperCase();
  const name = (pi.shipping && pi.shipping.name || '').split(' ')[0];
  const url = trackingUrl(number, carrier);
  const pkg = many ? `Package ${idx + 1} of ${keys.length}` : '';
  const head = changed ? 'Your tracking number changed.' : `Your order is on the way${name ? ', ' + name : ''}.`;
  const lead = many
    ? `${pkg} of order ${orderNo} has shipped. The rest of your order ships separately and gets its own email.`
    : `Order ${orderNo} has shipped from our US warehouse.`;
  const subject = changed ? `New tracking number for your Home Loopz order ${orderNo}` : `Your Home Loopz order is on the way${many ? ` (${pkg.toLowerCase()})` : ''}`;
  const html = `<!doctype html><html><body style="margin:0;background:#ffd23f;font-family:Arial,Helvetica,sans-serif;color:#1e1b16">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="font-size:22px;font-weight:800;margin:0 0 24px">Home Loopz</p>
<div style="background:#fff;border-radius:14px;padding:28px 24px">
<h1 style="font-size:24px;margin:0 0 8px">${esc(head)}</h1>
<p style="margin:0 0 20px;color:#555">${esc(lead)} Most orders arrive in 3 to 7 business days.</p>
<p style="margin:0 0 24px"><a href="${esc(url)}" style="display:inline-block;background:#1e1b16;color:#ffd23f;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:10px">Track your package</a></p>
<table style="width:100%;border-collapse:collapse;border-top:1px solid #eee;font-size:15px">
<tr><td style="padding:8px 0;color:#555">Carrier</td><td style="padding:8px 0;text-align:right">${esc(carrier)}</td></tr>
<tr><td style="padding:8px 0;color:#555">Tracking number</td><td style="padding:8px 0;text-align:right;word-break:break-all">${esc(number)}</td></tr>
<tr><td style="padding:8px 0;color:#555;vertical-align:top;border-top:1px solid #eee">In this package</td><td style="padding:8px 0;text-align:right;border-top:1px solid #eee">${items.map(esc).join('<br>') || 'Part of your order'}</td></tr>
</table>
<p style="font-size:13px;color:#555;margin:18px 0 0">Tracking can take up to 24 hours to show the first scan.</p>
</div>
<p style="font-size:13px;margin:20px 4px 0">Questions about your delivery? Reply to this email or write to info@homeloopz.com.</p>
</div></body></html>`;
  const text = `${head}\n${lead} Most orders arrive in 3 to 7 business days.\n\nCarrier: ${carrier}\nTracking number: ${number}\nTrack: ${url}\nIn this package: ${items.join(', ') || 'part of your order'}\n\nQuestions: reply or write to info@homeloopz.com.`;
  return { subject, html, text, orderNo, url };
}

async function resend(pi, m, key) {
  const to = pi.receipt_email || (pi.metadata && pi.metadata.email);
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !to) { console.error('tracking email skipped', pi.id, apiKey ? 'no customer email' : 'RESEND_API_KEY not set'); return { sent: false }; }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({ from: 'Home Loopz <orders@homeloopz.com>', to: [to], reply_to: 'info@homeloopz.com', subject: m.subject, html: m.html, text: m.text }),
  });
  if (!r.ok) { console.error('tracking email failed', pi.id, r.status, (await r.text()).slice(0, 300)); return { sent: false }; }
  return { sent: true };
}

// One CJ order (as read from the CJ API). Emails the buyer if its tracking number is new.
export async function handleCjOrder(order, { stripe, send = resend } = {}) {
  if (!order) return { skip: 'no order' };
  const number = String(order.trackNumber || order.trackingNumber || '').trim();
  const pl = Array.isArray(order.productList) ? order.productList : [];
  const ref = [order.orderNum, order.orderNumber, ...pl.map(p => p && p.orderNumber)].map(parseOrderNumber).find(Boolean);
  if (!ref) return { skip: 'not ours', order: order.orderNum || order.orderId };
  if (!number) return { skip: 'no tracking yet', order: order.orderNum };
  const pi = await stripe.paymentIntents.retrieve(ref.pi);
  if (!pi || pi.livemode !== true) return { skip: 'test mode', pi: ref.pi };
  if (pi.status !== 'succeeded') return { skip: 'not paid', pi: ref.pi };
  const md = pi.metadata || {};
  const key = 'trk_' + ref.group;
  if (md[key] === number) return { skip: 'already sent', pi: pi.id, group: ref.group };
  const m = trackingEmail(pi, { group: ref.group, number, carrier: carrierName(order), changed: Boolean(md[key]) });
  const r = await send(pi, m, `trk-${pi.id}-${ref.group}-${number}`);
  if (!r.sent) return { error: 'email not sent', pi: pi.id, group: ref.group };
  await stripe.paymentIntents.update(pi.id, { metadata: { [key]: number } });
  return { sent: true, pi: pi.id, group: ref.group, number, changed: Boolean(md[key]) };
}
