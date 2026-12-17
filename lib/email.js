// Order confirmation email through Resend's HTTP API (no extra dependency).
// Sent from the Stripe webhook; Resend's Idempotency-Key makes a Stripe retry send it only once.
import { decodeCart, normalizeCart } from './catalog.js';

const PLAN_URL = 'https://homeloopz.com/plan/269abcdafd1a84aa/home-loopz-30-day-plan.pdf';
const usd = c => '$' + (c / 100).toFixed(2);
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function orderEmail(pi) {
  const lines = normalizeCart(decodeCart(pi.metadata && pi.metadata.cart));
  const number = 'HL-' + String(pi.id).slice(-8).toUpperCase();
  const name = (pi.shipping && pi.shipping.name || '').split(' ')[0];
  const rows = lines.map(l => `<tr><td style="padding:6px 0">${esc(l.name || l.id)}${l.qty > 1 ? ' x' + l.qty : ''}</td><td style="padding:6px 0;text-align:right">${usd(l.price * l.qty)}</td></tr>`).join('');
  const total = usd(typeof pi.amount === 'number' ? pi.amount : lines.reduce((n, l) => n + l.price * l.qty, 0));
  const html = `<!doctype html><html><body style="margin:0;background:#ffd23f;font-family:Arial,Helvetica,sans-serif;color:#1e1b16">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="font-size:22px;font-weight:800;margin:0 0 24px">Home Loopz</p>
<div style="background:#fff;border-radius:14px;padding:28px 24px">
<h1 style="font-size:24px;margin:0 0 8px">Thanks${name ? ', ' + esc(name) : ''}. Your order is in.</h1>
<p style="margin:0 0 20px;color:#555">Order ${number}. Your kit ships from our US warehouse in 1 to 3 business days. We will email tracking when it leaves.</p>
<p style="margin:0 0 24px"><a href="${PLAN_URL}" style="display:inline-block;background:#1e1b16;color:#ffd23f;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:10px">Download your 30-day plan (PDF)</a></p>
<p style="margin:0 0 20px">Start with Day 1 today. It takes 10 minutes and you only need the X-Light and Light bands.</p>
<table style="width:100%;border-collapse:collapse;border-top:1px solid #eee;font-size:15px">${rows}
<tr><td style="padding:10px 0;border-top:1px solid #eee">Shipping</td><td style="padding:10px 0;border-top:1px solid #eee;text-align:right">Free</td></tr>
<tr><td style="padding:6px 0;font-weight:700">Total</td><td style="padding:6px 0;text-align:right;font-weight:700">${total}</td></tr></table>
</div>
<p style="font-size:13px;margin:20px 4px 0">Questions or a problem with your order? Reply to this email or write to info@homeloopz.com. 30-day returns.</p>
</div></body></html>`;
  const text = `Thanks${name ? ', ' + name : ''}. Your order is in.\nOrder ${number}. Ships from our US warehouse in 1 to 3 business days; tracking follows by email.\n\nDownload your 30-day plan (PDF): ${PLAN_URL}\n\nTotal ${total}, free shipping.\nQuestions: reply or write to info@homeloopz.com. 30-day returns.`;
  return { number, html, text };
}

export async function sendOrderEmail(pi) {
  const key = process.env.RESEND_API_KEY;
  const to = pi.receipt_email || (pi.metadata && pi.metadata.email);
  if (!key) { console.error('RESEND_API_KEY is not set: no order email for', pi.id); return { sent: false }; }
  if (!to) { console.error('No customer email on', pi.id); return { sent: false }; }
  const m = orderEmail(pi);
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `order-${pi.id}` },
    body: JSON.stringify({ from: 'Home Loopz <orders@homeloopz.com>', to: [to], reply_to: 'info@homeloopz.com', subject: `Your Home Loopz order ${m.number} and your 30-day plan`, html: m.html, text: m.text })
  });
  if (!r.ok) { console.error('order email failed', pi.id, r.status, (await r.text()).slice(0, 300)); return { sent: false }; }
  return { sent: true };
}
