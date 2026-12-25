// Minimal CJdropshipping API v2 client for creating orders.
// Docs: https://developers.cjdropshipping.com/en/api/api2/api/auth.html
//       https://developers.cjdropshipping.com/en/api/api2/api/shopping.html
//       https://developers.cjdropshipping.com/en/api/api2/api/logistic.html
import { GROUPS } from './catalog.js';

const BASE = 'https://developers.cjdropshipping.com/api2.0/v1';
const MIN_GAP_MS = 1100; // free accounts: 1 request per second

let fetchImpl = (...a) => fetch(...a);
export function _setFetch(fn) { fetchImpl = fn; }      // tests only
export function _resetToken() { token = null; }        // tests only
let gapMs = MIN_GAP_MS;
export function _setGap(ms) { gapMs = ms; }            // tests only

let token = null; // { value, expires } kept for the life of a warm function instance
let lastCall = 0;

async function pace() {
  const wait = lastCall + gapMs - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastCall = Date.now();
}

async function call(path, body, { auth = true } = {}) {
  await pace();
  const headers = { 'Content-Type': 'application/json' };
  if (auth) headers['CJ-Access-Token'] = await getToken();
  const res = await fetchImpl(BASE + path, { method: 'POST', headers, body: JSON.stringify(body) });
  let json;
  try { json = await res.json(); } catch { json = { success: false, message: `HTTP ${res.status}` }; }
  return json;
}

// GET helper for read-only CJ endpoints (order detail, order list).
async function get(path, params = {}) {
  await pace();
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') qs.append(k, String(v));
  const res = await fetchImpl(BASE + path + (qs.toString() ? '?' + qs : ''), { method: 'GET', headers: { 'CJ-Access-Token': await getToken() } });
  let json;
  try { json = await res.json(); } catch { json = { success: false, message: `HTTP ${res.status}` }; }
  return json;
}

// One CJ order by CJ order id or our own orderNumber. Read-only.
export async function getOrderDetail(orderId) {
  const json = await get('/shopping/order/getOrderDetail', { orderId });
  if (!json.success || !json.data) return null;
  return json.data;
}

// A page of CJ orders, newest first. Read-only.
// CJ takes createDateFrom only together with createDateTo (UTC milliseconds, at most 90 days apart).
// Throws when CJ refuses the call, so a broken check can't pass for "no orders".
export async function listOrders({ status, pageNum = 1, pageSize = 50, createDateFrom, createDateTo } = {}) {
  const to = createDateFrom && !createDateTo ? Date.now() : createDateTo;
  const json = await get('/shopping/order/list', { status, pageNum, pageSize, createDateFrom, createDateTo: to });
  if (!json.success) throw new Error(`CJ order list failed: ${json.code || ''} ${json.message || 'unknown error'}`);
  return json.data && Array.isArray(json.data.list) ? json.data.list : [];
}

// getAccessToken returns the same token for 24 hours and the token lives 180 days,
// so a warm instance reuses it and a cold start simply asks again.
export async function getToken() {
  if (token && token.expires > Date.now() + 60_000) return token.value;
  const apiKey = process.env.CJ_API_KEY;
  if (!apiKey) throw new Error('CJ_API_KEY is not set');
  // The CJ MCP token ("MCP@CJ123@CJ:eyJ...") already holds an access token: use it directly.
  if (/@CJ:/.test(apiKey) && !/@api@/.test(apiKey)) {
    token = { value: apiKey.replace(/^MCP@/, '').trim(), expires: Date.now() + 12 * 3600_000 };
    return token.value;
  }
  await pace();
  const res = await fetchImpl(BASE + '/authentication/getAccessToken', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey }),
  });
  const json = await res.json().catch(() => ({}));
  if (!json.success || !json.data || !json.data.accessToken) {
    throw new Error(`CJ auth failed: ${json.message || res.status}`);
  }
  const exp = Date.parse(json.data.accessTokenExpiryDate);
  token = { value: json.data.accessToken, expires: Number.isFinite(exp) ? exp : Date.now() + 12 * 3600_000 };
  return token.value;
}

const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico', GU: 'Guam', VI: 'Virgin Islands', AS: 'American Samoa', MP: 'Northern Mariana Islands', AA: 'Armed Forces Americas', AE: 'Armed Forces Europe', AP: 'Armed Forces Pacific' };

const cut = (s, n) => String(s || '').slice(0, n);

// Builds the createOrderV2 body for one fulfilment group. Pure function, tested directly.
export function buildOrderBody({ orderNumber, group, products, ship, autoPay, logisticName }) {
  const g = GROUPS[group];
  if (!g) throw new Error(`Unknown group ${group}`);
  const a = ship.address || {};
  return {
    orderNumber: cut(orderNumber, 50),
    shippingCountryCode: 'US',
    shippingCountry: 'United States',
    shippingProvince: cut(STATES[a.state] || a.state, 50),
    shippingCity: cut(a.city, 50),
    shippingZip: cut(a.postal_code, 20),
    shippingAddress: cut(a.line1, 500),
    shippingAddress2: cut(a.line2, 500),
    shippingCustomerName: cut(ship.name, 50),
    shippingPhone: cut(String(ship.phone || '').replace(/[^\d+]/g, ''), 20),
    email: cut(ship.email, 50),
    remark: '',
    logisticName: logisticName || g.logisticName,
    fromCountryCode: 'US',
    payType: autoPay ? 2 : 3, // 2 = pay from CJ balance, 3 = create only, owner pays in CJ
    products: products.map((p, i) => ({ vid: p.vid, quantity: p.quantity, storeLineItemId: `${orderNumber}-${i + 1}` })),
  };
}

function isDuplicate(json) {
  const s = `${json.code || ''} ${json.message || ''}`;
  return /ORDER_CODE_EXIST|order\s*(number|code)?\s*(already\s*)?exist/i.test(s);
}

export async function freightOptions(products, zip) {
  const json = await call('/logistic/freightCalculate', { startCountryCode: 'US', endCountryCode: 'US', zip, products });
  if (!json.success || !Array.isArray(json.data)) return [];
  return json.data;
}

// Creates one CJ order. Safe to repeat: CJ refuses a second order with the same orderNumber
// (ORDER_CODE_EXIST) and we treat that as already done.
export async function createOrder(opts) {
  const body = buildOrderBody(opts);
  let json = await call('/shopping/order/createOrderV2', body);
  if (json.success) return { status: 'created', orderNumber: body.orderNumber, orderId: json.data && json.data.orderId, logisticName: body.logisticName };
  if (isDuplicate(json)) return { status: 'exists', orderNumber: body.orderNumber };

  // The carrier name can change on CJ's side (the "#7" suffixes). Ask CJ for current free options once.
  const opts2 = await freightOptions(body.products.map(p => ({ vid: p.vid, quantity: p.quantity })), body.shippingZip);
  const pick = opts2
    .filter(o => Number(o.logisticPrice) === 0 && o.logisticName !== body.logisticName)
    .sort((x, y) => (/USPS/.test(y.logisticName) ? 1 : 0) - (/USPS/.test(x.logisticName) ? 1 : 0))[0];
  if (pick) {
    const retry = { ...body, logisticName: pick.logisticName };
    json = await call('/shopping/order/createOrderV2', retry);
    if (json.success) return { status: 'created', orderNumber: body.orderNumber, orderId: json.data && json.data.orderId, logisticName: pick.logisticName };
    if (isDuplicate(json)) return { status: 'exists', orderNumber: body.orderNumber };
  }
  const err = new Error(`CJ createOrderV2 failed for ${body.orderNumber}: ${json.message || 'unknown error'}`);
  err.cj = { code: json.code, message: json.message };
  throw err;
}
