// Server-side source of truth for what we sell, what it costs and how it maps to CJdropshipping.
// The browser sends only ids and quantities. Prices always come from here.

// Fulfilment groups: products from different CJ suppliers can't share one CJ order
// (CJ freight returns no option for a mixed cart), so each group becomes its own CJ order.
// logisticName values come from CJ freightCalculate, US warehouse to US, all $0 (checked 2026-12-15).
export const GROUPS = {
  A: { supplier: 'jiujiu2', logisticName: 'USPS US to US', aging: '3-7' },
  B: { supplier: 'dbjjj', logisticName: 'USPS US to US #7', aging: '3-5' },
  C: { supplier: 'Hangzhou Xiluo E-commerce', logisticName: 'USPS US to US', aging: '3-7' },
};

// cost = CJ product price in USD with free US shipping
export const PRODUCTS = {
  bands: { name: '5 TPE loop bands + carry bag', sku: 'CJJM3735725', vid: '2124074296869703682', cost: 7.75, group: 'A' },
  bands2: { name: '2 sets of 5 TPE loop bands + 2 bags', sku: 'CJJM3136547', vid: '2096920313053077506', cost: 11.8, group: 'B' },
  grip: { name: 'Adjustable hand grip', sku: 'CJJM2456458', vid: '1955941927276011521', cost: 8.51, group: 'B' },
  rope: {
    name: 'Jump rope with counter', sku: 'CJJM2616454', group: 'C',
    styles: {
      blue: { label: 'Blue', vid: '1992902990022615041', cost: 12.5 },
      'gray-pink': { label: 'Gray and pink', vid: '1992902990022615042', cost: 12.0 },
      'gray-blue': { label: 'Gray and blue', vid: '1992902990022615046', cost: 12.0 },
    },
  },
};

// price in cents
export const KITS = {
  starter: { name: 'Starter kit', price: 2499, items: [['bands', 1]] },
  duo: { name: 'Duo kit', price: 3999, items: [['bands2', 1]] },
  grip: { name: 'Grip & Loop kit', price: 3499, items: [['bands', 1], ['grip', 1]] },
  full: { name: 'Full Home Kit', price: 5499, items: [['bands', 1], ['grip', 1], ['rope', 1]], rope: true },
};

export const ADDONS = {
  'grip-addon': { name: 'Adjustable hand grip, add-on', price: 1200, items: [['grip', 1]] },
};

export const MAX_QTY = 10;
export const ROPE_STYLES = Object.keys(PRODUCTS.rope.styles);

function hasGrip(kitId) {
  return KITS[kitId].items.some(([p]) => p === 'grip');
}

export class CartError extends Error {
  constructor(message, code = 'bad_cart') { super(message); this.code = code; }
}

// Validates a cart from the browser and returns normalized lines with server prices.
// Input: [{ type: 'kit'|'addon', id, rope?, qty, unitPrice? }]
// unitPrice is optional and only checked: if the browser shows a different price, we refuse
// instead of charging something the customer didn't see.
export function normalizeCart(input) {
  if (!Array.isArray(input) || input.length === 0) throw new CartError('Your cart is empty.');
  if (input.length > 20) throw new CartError('Too many lines in the cart.');
  const lines = [];
  const seen = new Map();
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') throw new CartError('Unknown item in the cart.');
    const type = raw.type;
    const qty = Number(raw.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) throw new CartError('Quantity must be 1 to 10.');
    let def, rope = '';
    if (type === 'kit') {
      def = KITS[raw.id];
      if (!def) throw new CartError('Unknown kit.');
      if (def.rope) {
        rope = String(raw.rope || '');
        if (!PRODUCTS.rope.styles[rope]) throw new CartError('Pick a jump rope style.');
      }
    } else if (type === 'addon') {
      def = ADDONS[raw.id];
      if (!def) throw new CartError('Unknown add-on.');
    } else {
      throw new CartError('Unknown item in the cart.');
    }
    if (raw.unitPrice !== undefined && raw.unitPrice !== null) {
      const shown = Math.round(Number(raw.unitPrice) * 100);
      if (shown !== def.price) throw new CartError('Prices changed. Reload the page and try again.', 'price_mismatch');
    }
    const key = `${type}:${raw.id}:${rope}`;
    if (seen.has(key)) {
      const l = seen.get(key);
      l.qty = Math.min(MAX_QTY, l.qty + qty);
      continue;
    }
    const line = { type, id: raw.id, rope, qty, name: def.name, price: def.price };
    seen.set(key, line);
    lines.push(line);
  }
  // add-on price only applies next to a kit that has no hand grip
  const kits = lines.filter(l => l.type === 'kit');
  const addonQty = lines.filter(l => l.type === 'addon').reduce((n, l) => n + l.qty, 0);
  if (addonQty > 0) {
    if (kits.length === 0) throw new CartError('The hand grip add-on comes with a kit.');
    if (kits.some(l => hasGrip(l.id))) throw new CartError('Your kit already has a hand grip.');
    const kitQty = kits.reduce((n, l) => n + l.qty, 0);
    if (addonQty > kitQty) throw new CartError('One add-on grip per kit.');
  }
  return lines;
}

// Compact cart for Stripe metadata (max 500 chars per value): "full.blue.1,grip-addon..1"
export function encodeCart(lines) {
  return lines.map(l => `${l.type === 'kit' ? 'k' : 'a'}.${l.id}.${l.rope}.${l.qty}`).join(',');
}

export function decodeCart(str) {
  if (!str) return [];
  return str.split(',').map(part => {
    const [t, id, rope, qty] = part.split('.');
    return { type: t === 'k' ? 'kit' : 'addon', id, rope, qty: Number(qty) };
  });
}

// Turns cart lines into CJ order groups: { A: [{vid, quantity}], B: [...] }
export function cjGroups(lines) {
  const groups = {};
  const add = (group, vid, quantity) => {
    const list = (groups[group] = groups[group] || []);
    const found = list.find(p => p.vid === vid);
    if (found) found.quantity += quantity; else list.push({ vid, quantity });
  };
  for (const l of lines) {
    const def = l.type === 'kit' ? KITS[l.id] : ADDONS[l.id];
    if (!def) throw new CartError(`Unknown ${l.type} ${l.id}`);
    for (const [pid, n] of def.items) {
      const p = PRODUCTS[pid];
      let vid = p.vid;
      if (pid === 'rope') {
        const st = p.styles[l.rope];
        if (!st) throw new CartError(`Unknown rope style ${l.rope}`);
        vid = st.vid;
      }
      add(p.group, vid, n * l.qty);
    }
  }
  return groups;
}

// Cost of goods in USD for a kit or add-on (used for the margin report only)
export function costOf(def, rope = 'gray-pink') {
  return def.items.reduce((sum, [pid, n]) => {
    const p = PRODUCTS[pid];
    const c = pid === 'rope' ? p.styles[rope].cost : p.cost;
    return sum + c * n;
  }, 0);
}
