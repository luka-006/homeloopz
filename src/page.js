/* Home Loopz page logic.
   CATALOG below drives what the page shows. The server (lib/catalog.js) has its own copy of
   prices and CJ ids and is the one that charges: keep both in step when a price changes. */
var CATALOG = {
  currency: "USD",
  products: {
    bands: { name: "5 TPE loop bands + carry bag", short: "5 loop bands", price: 24.99, cut: "cut-bands-flat",
      cj: { sku: "CJJM3735725", pid: "2124074296689348609", vid: "2124074296869703682" } },
    bands2: { name: "2 sets of 5 TPE loop bands + 2 carry bags", short: "10 loop bands (2 sets)", price: 49.98, cut: "cut-bands-flat",
      cj: { sku: "CJJM3136547", pid: "2096920312889499649", vid: "2096920313053077506" } },
    bag: { name: "Carry bag", short: "Carry bag", cut: "cut-bag", included: true },
    grip: { name: "Adjustable hand grip", short: "Adjustable hand grip (10 to 60 kg)", price: 14.99, cut: "cut-grip",
      cj: { sku: "CJJM2456458", pid: "1955941927074684929", vid: "1955941927276011521" } },
    rope: { name: "Jump rope with counter", short: "Jump rope with counter", price: 19.99,
      cj: { sku: "CJJM2616454", pid: "1992902989917757441", vid: null },
      styles: [
        { id: "blue", label: "Blue", swatch: ["#1c1c20", "#2f8fd8"], img: "rope-blue", cut: "cut-rope-blue", kitImg: "kit-full-blue", vid: "1992902990022615041" },
        { id: "gray-pink", label: "Gray and pink", swatch: ["#8e9094", "#f2a6b8"], img: "rope-gray-pink", cut: "cut-rope-gray-pink", kitImg: "kit-full-gray-pink", vid: "1992902990022615042" },
        { id: "gray-blue", label: "Gray and blue", swatch: ["#8e9094", "#7cc8e6"], img: "rope-gray-blue", cut: "cut-rope-gray-blue", kitImg: "kit-full-gray-blue", vid: "1992902990022615046" }
      ] },
    program: { name: "30-day program (PDF)", short: "30-day program with videos", digital: true }
  },
  kits: [
    { id: "starter", name: "Starter", label: "Starter kit", price: 24.99, img: "kit-starter", sets: 1,
      blurb: "5 bands, bag, program", items: [["bands", 1], ["bag", 1], ["program", 1]] },
    { id: "duo", name: "Duo", label: "Duo kit", price: 39.99, img: "kit-duo", sets: 2,
      blurb: "2 full sets, for two", items: [["bands2", 1], ["bag", 2], ["program", 1]] },
    { id: "grip", name: "Grip & Loop", label: "Grip & Loop kit", price: 34.99, img: "kit-grip", sets: 1,
      blurb: "Bands plus hand grip", items: [["bands", 1], ["bag", 1], ["grip", 1], ["program", 1]] },
    { id: "full", name: "Full Home Kit", label: "Full Home Kit", price: 54.99, img: "kit-full", sets: 1, ropeStyle: true,
      blurb: "Bands, grip and jump rope", items: [["bands", 1], ["bag", 1], ["grip", 1], ["rope", 1], ["program", 1]] }
  ],
  addons: [
    { id: "grip-addon", product: "grip", label: "Adjustable hand grip, add-on", price: 12.0, showUnlessKitHas: "grip" }
  ]
};

(function () {
  "use strict";

  var BRAND = "Home Loopz"; /* change the brand here */
  var P = CATALOG.products, IMG = window.HL_IMG || {};
  var pixel = function (ev, data) { if (window.HLPixel) window.HLPixel.track(ev, Object.assign({ currency: "USD" }, data)); };
  var reducedMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  function reduced() { return reducedMQ.matches; }
  var listeners = {};
  var HL = window.HL = {
    reduced: reduced,
    on: function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    emit: function (ev, a) { (listeners[ev] || []).forEach(function (fn) { fn(a); }); },
    has3d: false
  };
  var state = HL.state = { kit: "starter", rope: "blue", qty: 1 };

  document.querySelectorAll("[data-brand]").forEach(function (el) { el.textContent = BRAND; });
  document.title = BRAND + " | 30-Day Home Band Challenge kits";

  /* Headline lines. Stretch is applied later by the shared spring, on .tx only. */
  var heroLines = Array.prototype.slice.call(document.querySelectorAll(".h1 .ln"));
  heroLines.forEach(function (ln) {
    var t = ln.textContent;
    ln.textContent = "";
    var tx = document.createElement("span");
    tx.className = "tx";
    tx.textContent = t;
    ln.appendChild(tx);
  });
  HL.lettersDone = false;
  document.getElementById("heroTitle").addEventListener("animationend", function (e) {
    if (!e.target.classList || !e.target.classList.contains("tx")) return;
    if (e.target.parentElement && e.target.parentElement.classList.contains("l3")) {
      HL.lettersDone = true;
      HL.emit("letters");
    }
  });
  document.querySelectorAll("img[data-img]").forEach(function (im) { var k = im.getAttribute("data-img"); if (IMG[k]) im.src = IMG[k]; });

  function money(n) { return "$" + n.toFixed(2); }
  function kitById(id) { return CATALOG.kits.filter(function (k) { return k.id === id; })[0]; }
  function hasProduct(kit, pid) { return kit.items.some(function (it) { return it[0] === pid; }); }
  function ropeStyle(id) { return P.rope.styles.filter(function (s) { return s.id === id; })[0]; }
  /* a la carte value: sum of priced components; bags and program come with the bands */
  function alaCarte(kit) { return kit.items.reduce(function (n, it) { var p = P[it[0]]; return n + (p.price || 0) * it[1]; }, 0); }
  function savings(kit) { var s = Math.round((alaCarte(kit) - kit.price) * 100) / 100; return s > 0 ? s : 0; }
  function physicalProducts(kit) { return kit.items.filter(function (it) { var p = P[it[0]]; return p.cj; }); }
  function kitImage(kit, rope) { return kit.ropeStyle ? ropeStyle(rope).kitImg : kit.img; }

  /* ---------- Rolling price ---------- */
  function setPrice(el, text, animate) {
    var old = el.dataset.v || el.textContent;
    el.dataset.v = text;
    if (!animate || old === text || reduced()) { el.textContent = text; return; }
    var n = Math.max(old.length, text.length);
    var o = old.padStart(n, " "), t = text.padStart(n, " ");
    var html = '<span class="sr-only">' + text + '</span><span class="roll" aria-hidden="true">';
    for (var i = 0; i < n; i++) {
      var a = o[i] === " " ? "" : o[i], b = t[i] === " " ? "" : t[i];
      html += '<span class="rcol"><span class="rin' + (a !== b ? " js-r" : "") + '" style="--d:' + (i * 35) + 'ms"><span>' + a + "</span><span>" + b + "</span></span></span>";
    }
    el.innerHTML = html + "</span>";
    var cols = el.querySelectorAll(".rin.js-r");
    requestAnimationFrame(function () { requestAnimationFrame(function () { cols.forEach(function (c) { c.classList.add("go"); }); }); });
    clearTimeout(el._t);
    el._t = setTimeout(function () { if (el.dataset.v === text) el.textContent = text; }, 900);
  }
  function snapIn(el) {
    if (reduced() || !el.animate) return;
    el.animate([{ transform: "scaleX(.92)", opacity: 0.4 }, { transform: "scaleX(1.02)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], { duration: 480, easing: "cubic-bezier(.22,1,.36,1)" });
  }

  /* ---------- Kit selector ---------- */
  var kitsEl = document.getElementById("kits");
  CATALOG.kits.forEach(function (k, i) {
    var s = savings(k);
    var lab = document.createElement("label");
    lab.className = "kit";
    lab.innerHTML = '<input type="radio" name="kit" value="' + k.id + '"' + (i === 0 ? " checked" : "") + ">" +
      '<span class="kit-body"><span class="kit-top"><span class="kit-name">' + k.name.replace("&", "&amp;") + '</span><span class="kit-price">' + money(k.price) + "</span></span>" +
      '<span class="kit-blurb">' + k.blurb + "</span>" +
      '<span class="kit-foot"><span class="kit-icons" aria-hidden="true">' + k.items.filter(function (it) { return P[it[0]].cut || it[0] === "rope"; }).map(function (it) {
        var p = P[it[0]], src = it[0] === "rope" ? IMG[ropeStyle(state.rope).cut] : IMG[p.cut];
        return '<img src="' + (src || "") + '" alt="" data-ico="' + it[0] + '">' + (it[0] === "bands2" ? "<i>x2</i>" : "");
      }).join("") + "</span>" +
      (s ? '<span class="kit-save">Save ' + money(s) + "</span>" : "") + "</span></span>";
    kitsEl.appendChild(lab);
  });

  var styleRow = document.getElementById("styleRow");
  P.rope.styles.forEach(function (st, i) {
    var lab = document.createElement("label");
    lab.className = "style";
    lab.innerHTML = '<input type="radio" name="rope" value="' + st.id + '"' + (i === 0 ? " checked" : "") + '><span class="style-body"><img src="' + (IMG[st.cut] || "") + '" alt=""><span>' + st.label + "</span></span>";
    styleRow.appendChild(lab);
  });

  var contents = document.getElementById("kitContents");
  function renderContents(animate) {
    var kit = kitById(state.kit);
    contents.innerHTML = "";
    kit.items.forEach(function (it, i) {
      var p = P[it[0]], li = document.createElement("li");
      var src = it[0] === "rope" ? IMG[ropeStyle(state.rope).cut] : (p.cut ? IMG[p.cut] : "");
      var label = it[0] === "rope" ? p.short + ", " + ropeStyle(state.rope).label.toLowerCase() : (it[1] > 1 && it[0] === "bag" ? it[1] + " carry bags" : p.short);
      li.innerHTML = (src ? '<img src="' + src + '" alt="">' : '<span class="pdf-ico" aria-hidden="true">PDF</span>') + "<span>" + label + "</span>";
      if (animate && !reduced() && li.animate) li.animate([{ transform: "translateY(6px) scaleX(.9)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay: i * 45, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "backwards" });
      contents.appendChild(li);
    });
  }

  function renderBuy(animate) {
    var kit = kitById(state.kit), s = savings(kit);
    document.querySelectorAll("[data-price]").forEach(function (el) { setPrice(el, money(kit.price * state.qty), animate); });
    document.querySelectorAll("[data-option-label]").forEach(function (el) { el.textContent = kit.label; });
    document.getElementById("kitName").textContent = kit.label;
    var save = document.getElementById("kitSave");
    save.hidden = !s;
    if (s) save.textContent = "You save " + money(s * state.qty) + " vs buying separately";
    document.getElementById("ropeStyles").hidden = !kit.ropeStyle;
    document.getElementById("kitPackages").hidden = physicalProducts(kit).length < 2;
    document.querySelectorAll("[data-qty-out]").forEach(function (el) { el.textContent = state.qty; });
    document.querySelectorAll("[data-qty='-1']").forEach(function (el) { el.disabled = state.qty <= 1; });
  }

  kitsEl.addEventListener("change", function (e) {
    if (e.target.name !== "kit") return;
    state.kit = e.target.value;
    var kit = kitById(state.kit);
    renderBuy(true); renderContents(true); buildGallery(true);
    document.getElementById("stage").setAttribute("data-sets", kit.sets);
    document.getElementById("flatStack").setAttribute("data-sets", kit.sets);
    HL.emit("sets", kit.sets);
    HL.emit("kit", kit.id);
    if (kit.ropeStyle) snapIn(document.getElementById("ropeStyles"));
  });
  styleRow.addEventListener("change", function (e) {
    if (e.target.name !== "rope") return;
    state.rope = e.target.value;
    var st = ropeStyle(state.rope);
    kitsEl.querySelectorAll('img[data-ico="rope"]').forEach(function (im) { im.src = IMG[st.cut]; });
    var ex = document.getElementById("extraRope"); if (ex) ex.src = IMG[st.img];
    renderContents(false); buildGallery(true);
    HL.emit("rope", state.rope);
  });
  document.querySelectorAll("[data-qty]").forEach(function (b) {
    b.addEventListener("click", function () {
      state.qty = Math.max(1, Math.min(10, state.qty + parseInt(b.getAttribute("data-qty"), 10)));
      renderBuy(true);
      document.querySelectorAll("[data-qty-out]").forEach(function (o) { o.classList.remove("pop"); void o.offsetWidth; o.classList.add("pop"); });
    });
  });

  /* ---------- Gallery: real photos for the selected kit, plus the interactive 3D bands ---------- */
  var stage = document.getElementById("stage"), photoPanel = document.getElementById("photoPanel"), bandsPanel = document.getElementById("bandsPanel");
  var photoMain = document.getElementById("photoMain"), thumbsEl = document.getElementById("thumbs");
  var ALT = {
    "kit-starter": "Starter kit: five loop bands lying flat side by side and a black carry bag",
    "kit-duo": "Duo kit: two sets of five loop bands and two carry bags",
    "kit-grip": "Grip and Loop kit: five loop bands, a carry bag and an adjustable hand grip",
    "kit-full": "Full Home Kit: five loop bands, a carry bag, an adjustable hand grip and a jump rope with counter",
    "bands-set": "The five loop bands standing side by side, green, blue, yellow, red and black",
    "bands-flat": "The five loop bands lying flat, stacked from black at the top to green at the bottom, each printed with its level",
    "grip": "Adjustable hand grip with black frame, red handles and an orange dial",
    "rope": "Jump rope with counter"
  };
  var current = null;
  function galleryItems() {
    var kit = kitById(state.kit), st = ropeStyle(state.rope), list = [];
    var photo = { key: kitImage(kit, state.rope), alt: ALT[kit.ropeStyle ? "kit-full" : kit.img] + (kit.ropeStyle ? ", " + st.label.toLowerCase() : "") };
    if (HL.has3d) { list.push({ key: "3d", alt: "3D model of the " + kit.label }); list.push(photo); }
    else { list.push(photo); list.push({ key: "3d", alt: "Illustration of the bands" }); }
    list.push({ key: "bands-flat", alt: ALT["bands-flat"] });
    list.push({ key: "bands-set", alt: ALT["bands-set"] });
    if (hasProduct(kit, "grip")) list.push({ key: "grip", alt: ALT.grip });
    if (hasProduct(kit, "rope")) list.push({ key: st.img, alt: ALT.rope + ", " + st.label.toLowerCase() });
    return list;
  }
  function show(item, animate) {
    current = item.key;
    var is3d = item.key === "3d";
    photoPanel.hidden = is3d; bandsPanel.hidden = !is3d;
    if (!is3d) { photoMain.src = IMG[item.key] || ""; photoMain.alt = item.alt; if (animate) snapIn(photoMain); }
    var sp = document.getElementById("stagePhoto");
    if (sp) sp.src = IMG[kitImage(kitById(state.kit), state.rope)] || "";
    thumbsEl.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.key === item.key ? "true" : "false"); });
    HL.panel = item.key;
    HL.emit("panel", item.key);
  }
  HL.rebuildGallery = function () { buildGallery(false); };
  function buildGallery(animate) {
    var items = galleryItems();
    thumbsEl.innerHTML = "";
    items.forEach(function (it) {
      var b = document.createElement("button");
      b.type = "button"; b.dataset.key = it.key; b.setAttribute("aria-label", it.alt);
      b.innerHTML = it.key === "3d"
        ? '<span class="thumb-3d" aria-hidden="true"><span class="mini-strip"><i style="--c:#1d1d20"></i><i style="--c:#e3352a"></i><i style="--c:#f6d01f"></i><i style="--c:#1f3fb4"></i><i style="--c:#3bbf3a"></i></span><b>' + (HL.has3d ? "3D" : "Bands") + '</b></span>'
        : '<img src="' + (IMG[it.key] || "") + '" alt="">';
      b.addEventListener("click", function () { show(it, true); });
      thumbsEl.appendChild(b);
    });
    var keep = items.filter(function (it) { return it.key === current; })[0];
    /* switching kit always leads with that kit's photo; a rope style change keeps the rope view if it was open */
    if (keep && keep.key !== items[0].key && current !== null && current.indexOf("kit-") !== 0) show(keep, false);
    else show(items[0], animate);
  }

  /* ---------- Placeholder QR pattern (kept for the program sample, if used) ---------- */
  document.querySelectorAll("[data-qr]").forEach(function (el) { el.textContent = ""; });

  /* ---------- Inline cart ---------- */
  var cart = HL.cart = [];
  var cartEl = document.getElementById("cart"), list = document.getElementById("cartItems");
  var emptyEl = document.getElementById("cartEmpty"), foot = document.getElementById("cartFoot");
  var addonEl = document.getElementById("addon"), addon = CATALOG.addons[0];
  var cartLink = document.querySelector(".cart-btn");
  document.getElementById("addonImg").src = IMG[P.grip.cut] || "";

  /* components carry the CJ ids so checkout can be wired to CJ later */
  function componentsFor(kitOrAddon, rope) {
    if (kitOrAddon.product) { var p = P[kitOrAddon.product]; return [{ product: kitOrAddon.product, sku: p.cj.sku, pid: p.cj.pid, vid: p.cj.vid, qty: 1 }]; }
    return physicalProducts(kitOrAddon).map(function (it) {
      var p = P[it[0]], vid = p.cj.vid, extra = {};
      if (it[0] === "rope") { var st = ropeStyle(rope); vid = st.vid; extra.style = st.id; }
      return Object.assign({ product: it[0], sku: p.cj.sku, pid: p.cj.pid, vid: vid, qty: it[1] }, extra);
    });
  }
  function lineKey(l) { return l.type + ":" + l.id + ":" + (l.rope || ""); }
  function cartCount() { return cart.reduce(function (n, i) { return n + i.qty; }, 0); }
  function setCount(n) {
    document.querySelectorAll("[data-cart-count]").forEach(function (el) { el.textContent = n; });
    document.getElementById("cartWord").textContent = n === 1 ? "item" : "items";
    cartLink.setAttribute("aria-label", "Cart, " + n + (n === 1 ? " item" : " items"));
  }
  function morph(change) {
    var h0 = cartEl.offsetHeight;
    change();
    var h1 = cartEl.offsetHeight;
    if (reduced() || !cartEl.animate || Math.abs(h1 - h0) < 2) return;
    var over = h1 > h0 ? h1 + Math.min(24, (h1 - h0) * 0.08) : h1;
    cartEl.animate([{ height: h0 + "px" }, { height: over + "px", offset: 0.7 }, { height: h1 + "px" }], { duration: 520, easing: "cubic-bezier(.22,1,.36,1)" });
  }
  function needsAddon() {
    if (!cart.length) return false;
    var hasGrip = cart.some(function (l) { return l.components.some(function (c) { return c.product === "grip"; }); });
    return !hasGrip;
  }
  var paintCheckout = function () {};
  function renderCart(newKey) {
    list.innerHTML = "";
    cart.forEach(function (item, idx) {
      var li = document.createElement("li");
      li.className = "cart-line" + (lineKey(item) === newKey ? " is-new" : "");
      li.setAttribute("data-cj", JSON.stringify(item.components));
      li.innerHTML =
        '<div class="cart-thumb" aria-hidden="true"><img src="' + (IMG[item.img] || "") + '" alt=""></div>' +
        '<div><p class="cart-name">' + item.title.replace("&", "&amp;") + "</p>" +
        '<p class="cart-meta">' + item.meta + "</p>" +
        '<div class="cart-qty"><button type="button" data-line="' + idx + '" data-d="-1" aria-label="Decrease quantity">&minus;</button>' +
        "<span>" + item.qty + "</span>" +
        '<button type="button" data-line="' + idx + '" data-d="1" aria-label="Increase quantity">+</button>' +
        '<button type="button" class="cart-remove" data-remove="' + idx + '">Remove</button></div></div>' +
        '<p class="cart-line-price">' + money(item.price * item.qty) + "</p>";
      list.appendChild(li);
    });
    var sub = cart.reduce(function (n, i) { return n + i.price * i.qty; }, 0);
    document.getElementById("cartSubtotal").textContent = money(sub);
    emptyEl.hidden = cart.length > 0;
    foot.hidden = cart.length === 0;
    addonEl.hidden = !needsAddon();
    var products = {};
    cart.forEach(function (l) { l.components.forEach(function (c) { products[c.sku] = 1; }); });
    document.getElementById("cartPackages").hidden = Object.keys(products).length < 2;
    paintCheckout();
    if (!cart.length && HL.checkout && HL.checkout.state !== "cart") HL.checkout.setState("cart");
  }
  function addLine(line) {
    var k = lineKey(line), found = cart.filter(function (l) { return lineKey(l) === k; })[0];
    if (found) found.qty = Math.min(10, found.qty + line.qty); else cart.push(line);
    return k;
  }
  list.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    morph(function () {
      if (b.hasAttribute("data-remove")) cart.splice(+b.getAttribute("data-remove"), 1);
      else {
        var it = cart[+b.getAttribute("data-line")];
        it.qty = Math.max(0, Math.min(10, it.qty + +b.getAttribute("data-d")));
        if (it.qty === 0) cart.splice(+b.getAttribute("data-line"), 1);
      }
      renderCart();
    });
    setCount(cartCount());
  });
  document.getElementById("addonBtn").addEventListener("click", function () {
    var k;
    morph(function () {
      k = addLine({ type: "addon", id: addon.id, title: P.grip.name, meta: "Add-on, adjustable 10 to 60 kg", price: addon.price, qty: 1, img: P.grip.cut, components: componentsFor(addon) });
      renderCart(k);
    });
    setCount(cartCount()); bump();
    document.getElementById("cartStatus").textContent = "Added a hand grip to your cart";
    pixel("AddToCart", { value: addon.price, content_ids: [addon.id], content_name: addon.label, content_type: "product", num_items: 1 });
  });
  /* Checkout panel. Design only: no Stripe and no payment request.
     Owner hooks:
       HL.checkout.setState("cart" | "details" | "paying" | "done")
       HL.checkout.showError("plain message")
       HL.on("pay", function (order) { order.items, order.total, order.currency })
     Empty mounts for Stripe Elements: #express-checkout, #address-element, #payment-element.
     HL.cartForCheckout() is the line payload. InitiateCheckout still fires when Check out opens the panel. */
  var checkoutBtn = document.getElementById("checkout"), checkoutNote = document.getElementById("checkoutNote");
  var panel = document.getElementById("checkoutPanel");
  var coLines = document.getElementById("coLines"), coTotal = document.getElementById("coTotal");
  var coError = document.getElementById("coError"), coStatus = document.getElementById("coStatus");
  var payBtn = document.getElementById("payBtn"), coTitle = document.getElementById("coTitle");
  var fields = document.getElementById("coFields");
  var coState = "cart", lastFocus = null, closeTimer = 0;
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function cartTotal() {
    return Math.round(cart.reduce(function (n, i) { return n + i.price * i.qty; }, 0) * 100) / 100;
  }
  paintCheckout = function () {
    if (!coLines) return;
    coLines.innerHTML = "";
    cart.forEach(function (item) {
      var li = document.createElement("li");
      li.className = "co-line";
      var img = IMG[item.img] ? '<img src="' + esc(IMG[item.img]) + '" alt="">' : "<span></span>";
      li.innerHTML = img +
        '<span><span class="co-name">' + esc(item.title) + "</span>" +
        '<span class="co-meta">' + esc(item.meta) + (item.qty > 1 ? ", x " + item.qty : "") + "</span></span>" +
        '<span class="co-price">' + money(item.price * item.qty) + "</span>";
      coLines.appendChild(li);
    });
    if (coTotal) coTotal.textContent = money(cartTotal());
    if (payBtn && coState === "details") payBtn.textContent = "Pay " + money(cartTotal());
  };
  function setInert(on) {
    ["siteHead", "main"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.inert = on;
    });
    var foot = document.querySelector(".foot"), barEl = document.querySelector(".buybar");
    if (foot) foot.inert = on;
    if (barEl) barEl.inert = on;
  }
  function focusables() {
    return Array.prototype.filter.call(panel.querySelectorAll("button, a[href], input, select, textarea"), function (el) {
      if (el.disabled || el.hidden || el.tabIndex < 0) return false;
      return el.getClientRects().length > 0;
    });
  }
  function openPanel() {
    clearTimeout(closeTimer);
    if (!panel.hidden && panel.classList.contains("is-in")) return;
    lastFocus = document.activeElement;
    panel.hidden = false;
    panel.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("co-open");
    setInert(true);
    if (reduced()) panel.classList.add("is-in");
    else requestAnimationFrame(function () { requestAnimationFrame(function () { panel.classList.add("is-in"); }); });
  }
  function closePanel() {
    panel.classList.remove("is-in");
    document.documentElement.classList.remove("co-open");
    setInert(false);
    clearTimeout(closeTimer);
    var done = function () {
      panel.hidden = true;
      panel.setAttribute("aria-hidden", "true");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };
    if (reduced()) done();
    else closeTimer = setTimeout(done, 320);
  }
  HL.cartForCheckout = function () {
    return cart.map(function (l) { return { line: l.id, title: l.title, qty: l.qty, unitPrice: l.price, components: l.components.map(function (c) { return Object.assign({}, c, { qty: c.qty * l.qty }); }) }; });
  };
  HL.checkout = {
    get state() { return coState; },
    setState: function (next) {
      if (next !== "cart" && next !== "details" && next !== "paying" && next !== "done") return;
      if (next !== "cart" && !cart.length) next = "cart";
      if (next === coState && next !== "details") return;
      var prev = coState;
      coState = next;
      panel.setAttribute("data-state", next);
      panel.setAttribute("aria-busy", next === "paying" ? "true" : "false");
      if (checkoutBtn) checkoutBtn.setAttribute("aria-expanded", next === "cart" ? "false" : "true");
      if (coTitle) coTitle.textContent = "Checkout";
      if (next === "paying" || next === "cart" || next === "done") {
        coError.textContent = "";
        coError.hidden = true;
      }
      if (fields) fields.inert = next === "paying";
      if (next === "paying") {
        payBtn.disabled = true;
        payBtn.setAttribute("aria-busy", "true");
        payBtn.textContent = "Paying";
        coStatus.textContent = "Payment in progress";
      } else if (next === "done") {
        coStatus.textContent = "Order received. Check your email for tracking.";
      } else if (next === "details") {
        payBtn.disabled = !cart.length;
        payBtn.removeAttribute("aria-busy");
        payBtn.textContent = "Pay " + money(cartTotal());
        coStatus.textContent = "";
      } else {
        payBtn.disabled = false;
        payBtn.removeAttribute("aria-busy");
        payBtn.textContent = "Pay";
        coStatus.textContent = "";
      }
      if (next === "cart") closePanel();
      else {
        openPanel();
        paintCheckout();
        if (next === "done") document.getElementById("coDoneBtn").focus();
        else if (prev === "cart") panel.focus();
        else if (next === "details" && !coError.hidden) payBtn.focus();
      }
    },
    showError: function (msg) {
      var text = msg ? String(msg) : "";
      coError.textContent = text;
      coError.hidden = !text;
      if (!text) return;
      if (coState === "paying" || coState === "done") HL.checkout.setState("details");
      else if (payBtn) payBtn.focus();
    }
  };
  checkoutBtn.addEventListener("click", function () {
    if (!cart.length) return;
    checkoutNote.hidden = true;
    pixel("InitiateCheckout", { value: cartTotal(), num_items: cartCount(), content_ids: cart.map(function (l) { return l.id; }), content_type: "product" });
    HL.checkout.setState("details");
  });
  payBtn.addEventListener("click", function () {
    if (payBtn.disabled || coState === "paying" || !cart.length) return;
    HL.emit("pay", { items: HL.cartForCheckout(), currency: CATALOG.currency, total: cartTotal() });
    if (coState === "details") HL.checkout.setState("paying");
  });
  document.getElementById("coDoneBtn").addEventListener("click", function () { HL.checkout.setState("cart"); });
  panel.addEventListener("click", function (e) {
    if (e.target.closest("[data-co-close]")) HL.checkout.setState("cart");
  });
  document.addEventListener("keydown", function (e) {
    if (panel.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      HL.checkout.setState("cart");
      return;
    }
    if (e.key !== "Tab") return;
    var list = focusables();
    if (!list.length) { e.preventDefault(); return; }
    var first = list[0], last = list[list.length - 1], active = document.activeElement;
    if (e.shiftKey && (active === first || active === panel || !panel.contains(active))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (active === last || active === panel || !panel.contains(active))) { e.preventDefault(); first.focus(); }
  });

  function inView(el) { var r = el.getBoundingClientRect(); return r.top >= 0 && r.top < window.innerHeight * 0.7; }
  function showCart() {
    if (inView(cartEl)) return;
    if (location.hash === "#cart") cartEl.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
    else location.hash = "#cart";
  }
  var cartWobble = HLSpring.create(0);
  function bump() {
    if (reduced()) return;
    cartWobble.target = 0;
    cartWobble.v += 16;
    HLSpring.wake();
  }
  var flying = false;
  function bez(t, a, b, c) {
    var u = 1 - t;
    return u * u * a + 2 * u * t * b + t * t * c;
  }
  /* Kit photo flung to the cart on one spring, arcing above the straight line. */
  function elasticFly(btn, done) {
    if (flying) { done(); return; }
    flying = true;
    var kit = kitById(state.kit);
    var picked = kitsEl.querySelector("input:checked");
    var card = picked && picked.closest(".kit");
    var from = card ? card.getBoundingClientRect() : btn.getBoundingClientRect();
    if (from.bottom < 0 || from.top > window.innerHeight) from = btn.getBoundingClientRect();
    var cartBox = cartLink.getBoundingClientRect();
    var img = document.createElement("img");
    img.className = "fly-img";
    img.alt = "";
    img.width = 72;
    img.height = 72;
    img.src = IMG[kitImage(kit, state.rope)] || "";
    document.body.appendChild(img);
    var x0 = from.left + from.width / 2 - 36;
    var y0 = from.top + Math.min(from.height, 88) / 2 - 36;
    var x1 = cartBox.left + cartBox.width / 2 - 22;
    var y1 = cartBox.top + cartBox.height / 2 - 22;
    var dist = Math.hypot(x1 - x0, y1 - y0) || 1;
    var cx = (x0 + x1) / 2;
    var cy = Math.min(y0, y1) - Math.min(160, dist * 0.28);
    var prog = HLSpring.create(0);
    prog.target = 1;
    var landed = false;
    HLSpring.after(function () {
      var t = prog.x;
      var px = bez(t, x0, cx, x1);
      var py = bez(t, y0, cy, y1);
      var sc = 1 + (0.32 - 1) * Math.max(0, Math.min(1.15, t));
      img.style.transform = "translate3d(" + px.toFixed(1) + "px," + py.toFixed(1) + "px,0) scale(" + sc.toFixed(3) + ")";
      if (!landed && t >= 0.98) { landed = true; done(); }
      if (!prog.busy && t > 0.9) {
        HLSpring.untrack(prog);
        img.remove();
        flying = false;
        if (!landed) done();
        return "drop";
      }
      return true;
    });
    HLSpring.wake();
  }
  document.querySelectorAll(".js-add").forEach(function (b) {
    b.addEventListener("click", function () {
      var kit = kitById(state.kit), qty = state.qty, rope = state.rope, st = ropeStyle(rope);
      var line = {
        type: "kit", id: kit.id, rope: kit.ropeStyle ? rope : "", title: kit.label, qty: qty, price: kit.price,
        meta: kit.items.map(function (it) { var p = P[it[0]]; return it[0] === "rope" ? "jump rope (" + st.label.toLowerCase() + ")" : it[0] === "bag" ? (it[1] > 1 ? it[1] + " bags" : "bag") : it[0] === "program" ? "program" : it[0] === "grip" ? "hand grip" : it[0] === "bands2" ? "10 bands" : "5 bands"; }).join(", "),
        img: kitImage(kit, rope), components: componentsFor(kit, rope)
      };
      document.getElementById("cartStatus").textContent = "Added " + qty + " x " + kit.label + " to your cart";
      pixel("AddToCart", { value: Math.round(kit.price * qty * 100) / 100, content_ids: [kit.id], content_name: kit.label, content_type: "product", num_items: qty });
      var land = function () {
        var k;
        morph(function () { k = addLine(line); renderCart(k); });
        setCount(cartCount());
        bump();
        setTimeout(showCart, reduced() ? 0 : 280);
      };
      if (reduced()) land();
      else elasticFly(b, land);
    });
  });

  /* Sticky mobile buy bar: hidden while the main Add to cart button is on screen */
  var bar = document.querySelector(".buybar"), buyBtn = document.getElementById("addToCart");
  if (bar && buyBtn && "IntersectionObserver" in window) {
    var addOn = false, cartOn = false, kitsOn = false;
    function syncBar() {
      bar.classList.toggle("is-hidden", addOn || cartOn || kitsOn || document.documentElement.classList.contains("co-open"));
    }
    new IntersectionObserver(function (en) {
      en.forEach(function (e) { addOn = e.isIntersecting; });
      syncBar();
    }, { threshold: 0.1 }).observe(buyBtn);
    new IntersectionObserver(function (en) {
      en.forEach(function (e) { cartOn = e.isIntersecting; });
      syncBar();
    }, { threshold: 0.15 }).observe(cartEl);
    var kitsField = document.getElementById("kits");
    if (kitsField) {
      new IntersectionObserver(function (en) {
        en.forEach(function (e) { kitsOn = e.isIntersecting; });
        syncBar();
      }, { threshold: 0.2 }).observe(kitsField);
    }
  }

  /* ---------- FAQ: elastic open and close ---------- */
  document.querySelectorAll(".faq-item").forEach(function (item) {
    var sum = item.querySelector("summary"), p = item.querySelector("p");
    var band = document.createElement("span"); band.className = "fq-band"; band.setAttribute("aria-hidden", "true"); sum.appendChild(band);
    var body = document.createElement("div"); body.className = "faq-body"; item.insertBefore(body, p); body.appendChild(p);
    sum.addEventListener("click", function (e) {
      if (reduced() || !body.animate) return;
      e.preventDefault();
      if (item._anim) item._anim.cancel();
      if (item.open) {
        var h = body.offsetHeight;
        item._anim = body.animate([{ height: h + "px" }, { height: (h * 1.04) + "px", offset: 0.25 }, { height: "0px" }], { duration: 300, easing: "cubic-bezier(.5,0,.75,0)" });
        item._anim.onfinish = function () { item.open = false; item._anim = null; };
      } else {
        item.open = true;
        var h2 = body.offsetHeight;
        item._anim = body.animate([{ height: "0px" }, { height: (h2 * 1.08) + "px", offset: 0.62 }, { height: (h2 * 0.98) + "px", offset: 0.84 }, { height: h2 + "px" }], { duration: 560, easing: "cubic-bezier(.22,1,.36,1)" });
        item._anim.onfinish = function () { item._anim = null; };
      }
    });
  });

  /* ---------- Stretched-loop path, used by the SVG pieces ---------- */
  function stretchPath(w, hgt, strip) {
    var r = hgt / 2, ri = r - strip;
    return "M" + r + ",0 H" + (w - r) + " A" + r + "," + r + " 0 0 1 " + (w - r) + "," + hgt + " H" + r + " A" + r + "," + r + " 0 0 1 " + r + ",0 Z " +
      "M" + r + "," + strip + " H" + (w - r) + " A" + ri + "," + ri + " 0 0 1 " + (w - r) + "," + (hgt - strip) + " H" + r + " A" + ri + "," + ri + " 0 0 1 " + r + "," + strip + " Z";
  }
  function progress(el, start, end) {
    var r = el.getBoundingClientRect(), vh = window.innerHeight;
    var a = vh * start, b = -r.height + vh * end;
    return Math.max(0, Math.min(1, (a - r.top) / (a - b)));
  }
  HL.progress = progress;

  /* Fallback hero band (SVG), used when WebGL is not available */
  var svgs = [document.getElementById("bandSvg"), document.getElementById("bandSvg2")];
  var paths = [document.getElementById("bandPath"), document.getElementById("bandPath2")];
  var h1 = document.getElementById("heroTitle"), hero = document.getElementById("hero");
  var introSpring = HLSpring.create(0);
  var bandDrag = HLSpring.create(0);
  var bandThwack = HLSpring.create(0);
  var scrollThwack = HLSpring.create(0);
  var heroFs = 48;
  var heroW = 320;
  var heroH = 640;
  var lastBandW = -1;
  function readHeroBox() {
    heroFs = parseFloat(getComputedStyle(h1).fontSize) || heroFs;
    heroW = h1.clientWidth || heroW;
    heroH = hero.offsetHeight || heroH;
  }
  function drawBand() {
    if (HL.has3d) return;
    var H = heroFs * 0.82;
    var scroll = reduced() ? 0 : Math.min(1, window.scrollY / (heroH || 1));
    var intro = introSpring.x;
    var drag = reduced() ? 0 : Math.max(0, bandDrag.x);
    var base = H * 2.2;
    var W = base + (heroW * 0.98 - base) * intro + window.innerWidth * 0.35 * scroll + drag;
    var th = 1 + (reduced() ? 0 : Math.max(-0.25, bandThwack.x) * 0.14);
    if (Math.abs(W - lastBandW) > 0.6) {
      lastBandW = W;
      var d = stretchPath(Math.max(H * 1.6, W), H, H * (0.24 - 0.05 * scroll - 0.03 * intro));
      svgs.forEach(function (svg, i) {
        svg.setAttribute("width", W.toFixed(1));
        svg.setAttribute("height", H.toFixed(1));
        svg.setAttribute("viewBox", "0 0 " + W.toFixed(1) + " " + H.toFixed(1));
        paths[i].setAttribute("d", d);
        svg.style.transformOrigin = "0 50%";
      });
    }
    var tr = Math.abs(th - 1) < 0.002 ? "" : "scale(" + th.toFixed(4) + "," + (1 / Math.sqrt(Math.max(0.25, th))).toFixed(4) + ")";
    svgs.forEach(function (svg) {
      if (svg._tr !== tr) { svg._tr = tr; svg.style.transform = tr; }
    });
  }

  /* Fallback ladder (SVG) for In the box. Each band springs to its own reach. */
  var rungs = Array.prototype.map.call(document.querySelectorAll(".rung"), function (li) {
    var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
    var col = { green: "#3bbf3a", blue: "#1f3fb4", yellow: "#f6d01f", red: "#e3352a", black: "#1d1d20" }[li.dataset.band];
    p.setAttribute("fill", col); p.setAttribute("fill-rule", "evenodd"); svg.appendChild(p);
    li.querySelector(".rung-track").appendChild(svg);
    return { li: li, svg: svg, p: p, reach: parseFloat(li.dataset.reach), sp: HLSpring.create(0.18) };
  });
  var boxStage = document.getElementById("boxStage");
  var ladderReady = false;
  function layoutLadder() {
    rungs.forEach(function (r) {
      var trackW = r.li.querySelector(".rung-track").clientWidth - 8;
      var H = parseFloat(getComputedStyle(r.li).height) || 40;
      H = Math.max(28, Math.min(48, H * 0.62));
      r.full = Math.max(H * 1.6, trackW);
      r.svg.setAttribute("width", r.full.toFixed(1));
      r.svg.setAttribute("height", H.toFixed(1));
      r.svg.setAttribute("viewBox", "0 0 " + r.full.toFixed(1) + " " + H.toFixed(1));
      r.p.setAttribute("d", stretchPath(r.full, H, H * 0.22));
      r.svg.style.transformOrigin = "0 50%";
      r.svg._tr = "";
    });
    ladderReady = true;
  }
  function ladderFrame() {
    if (!ladderReady) return;
    if (HL.has3d) {
      rungs.forEach(function (r) { r.sp.snap(); });
      return;
    }
    rungs.forEach(function (r) {
      var s = reduced() ? r.sp.target : Math.max(0.08, r.sp.x);
      var tr = "scaleX(" + s.toFixed(4) + ") scaleY(" + (1 / Math.sqrt(Math.max(0.35, s))).toFixed(4) + ")";
      if (r.svg._tr !== tr) { r.svg._tr = tr; r.svg.style.transform = tr; }
    });
  }

  /* ---------- How it works: the progress band follows the same spring ---------- */
  var track = document.getElementById("track"), ticks = document.getElementById("ticks"), labels = document.getElementById("dayLabels"), weeksEl = document.getElementById("weeks");
  var pos = function (day) { return ((day - 1) / 29 * 100) + "%"; };
  for (var day = 1; day <= 30; day++) {
    var tick = document.createElement("i"); tick.style.left = pos(day); if (day % 7 === 0 || day === 1 || day === 30) tick.className = "big"; ticks.appendChild(tick);
    if (day === 1 || day % 7 === 0 || day === 30 || day % 7 === 4) { var lab = document.createElement("span"); lab.style.left = pos(day); lab.textContent = day; if (day === 1 || day === 14 || day === 30) lab.className = "k"; labels.appendChild(lab); }
  }
  var marks = [[7, "Week 1"], [14, "Week 2"], [21, "Week 3"], [28, "Week 4"]].map(function (m) {
    var w = document.createElement("span"); w.className = "week"; w.style.left = pos(m[0]); w.textContent = m[1]; weeksEl.appendChild(w); return { el: w, day: m[0] };
  });
  var how = document.getElementById("how"), dayNum = document.getElementById("dayNum");
  var progSvg = document.getElementById("progSvg"), progPath = document.getElementById("progPath");
  var desktop = window.matchMedia("(min-width: 1025px)");
  var lastDay = -1;
  var howSpring = HLSpring.create(0);
  var howReady = false;
  var howOn = false;
  function layoutHow() {
    var H = 40;
    var full = Math.max(H * 1.4, (track.clientWidth || 200) + 28);
    progSvg.setAttribute("width", full.toFixed(1));
    progSvg.setAttribute("height", H);
    progSvg.setAttribute("viewBox", "0 0 " + full.toFixed(1) + " " + H);
    progPath.setAttribute("d", stretchPath(full, H, H * 0.22));
    progSvg.style.transformOrigin = "0 50%";
    progSvg._tr = "";
    howReady = true;
  }
  function readHowTarget() {
    if (reduced()) return 1;
    if (desktop.matches) {
      var r = how.getBoundingClientRect(), run = r.height - window.innerHeight;
      return run > 0 ? Math.max(0, Math.min(1, (-r.top + 40) / (run * 0.9))) : 1;
    }
    if (!howOn) return howSpring.target;
    return progress(track, 0.85, 0.45);
  }
  function writeHow() {
    var p = reduced() ? 1 : Math.max(0, howSpring.x);
    HL.howP = Math.max(0, Math.min(1, p));
    if (howReady && !HL.has3d) {
      var tr = "scaleX(" + Math.max(0.06, Math.min(1.08, p)).toFixed(4) + ")";
      if (progSvg._tr !== tr) { progSvg._tr = tr; progSvg.style.transform = tr; }
    }
    var shown = Math.max(1, Math.min(30, Math.round(1 + HL.howP * 29)));
    if (shown !== lastDay) {
      dayNum.textContent = "Day " + shown;
      marks.forEach(function (m) { m.el.classList.toggle("on", shown >= m.day); });
      lastDay = shown;
    }
  }

  /* ---------- swipe hint (touch only): shown once, gone after the first touch on the hero ---------- */
  var hint = document.getElementById("swipeHint");
  try { if (localStorage.getItem("hl-swiped")) hint.classList.add("is-gone"); } catch (e) {}
  hero.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "touch" || hint.classList.contains("is-gone")) return;
    if (e.target.closest && e.target.closest("#scrollBand")) return;
    hint.classList.add("is-gone");
    try { localStorage.setItem("hl-swiped", "1"); } catch (err) {}
  });

  /* ---------- Elastic: one pull for headlines, bands, sections, overscroll ---------- */
  var pull = HLSpring.create(0);
  HL.pull = pull;
  var speed = 0;
  var speedKick = 0;
  var lastSY = window.scrollY;
  var lastST = performance.now();
  HL.touchGesture = false;
  document.addEventListener("pointerdown", function () { HL.touchGesture = true; }, { capture: true, passive: true });
  HL.buzz = function () {
    if (reduced() || !HL.touchGesture || !navigator.vibrate) return;
    try { navigator.vibrate(10); } catch (err) {}
  };

  function paintStretch(tx, amount) {
    if (!tx) return;
    if (reduced()) {
      if (tx._fs !== "110%") { tx._fs = "110%"; tx.style.fontStretch = "110%"; tx.style.transform = ""; tx._tr = ""; }
      return;
    }
    var pct = Math.round((110 + amount * 15) * 4) / 4;
    var scale = 1;
    if (pct > 125) { scale = 1 + (pct - 125) * 0.012; pct = 125; }
    else if (pct < 100) { scale = 1 + (pct - 100) * 0.003; pct = 100; }
    var fs = pct.toFixed(2) + "%";
    if (tx._fs !== fs) { tx._fs = fs; tx.style.fontStretch = fs; }
    var trs = Math.abs(scale - 1) < 0.001 ? "" : "scaleX(" + scale.toFixed(4) + ")";
    if (tx._tr !== trs) { tx._tr = trs; tx.style.transform = trs; }
  }

  var headings = [];
  document.querySelectorAll(".sec-title, .shop-head h2, .extras-title, .ship-item h3, #revTitle").forEach(function (el) {
    var tx = document.createElement("span");
    tx.className = "tx";
    tx.textContent = el.textContent;
    el.textContent = "";
    el.appendChild(tx);
    el.classList.add("elm-h");
    headings.push({ el: el, tx: tx, on: true });
  });
  function lockHeading(h) {
    var tx = h.tx;
    tx.style.fontStretch = "100%";
    var tall = tx.offsetHeight;
    tx.style.fontStretch = "110%";
    tall = Math.max(tall, tx.offsetHeight);
    tx.style.fontStretch = "";
    tx._fs = "";
    h.el.style.height = Math.ceil(tall) + "px";
    h.el.style.contain = "layout";
  }
  function fitHero() {
    h1.style.fontSize = "";
    var box = h1.clientWidth;
    if (box < 40) { readHeroBox(); return; }
    var txs = heroLines.map(function (ln) { return ln.querySelector(".tx"); });
    var guard = 0;
    while (guard++ < 16) {
      var fs = parseFloat(getComputedStyle(h1).fontSize) || 32;
      var wide = false;
      txs.forEach(function (tx) {
        tx.style.fontStretch = "125%";
        if (tx.getBoundingClientRect().width > box * 0.9) wide = true;
      });
      if (!wide || fs <= 26) break;
      h1.style.fontSize = (fs * 0.94) + "px";
      box = h1.clientWidth;
    }
    txs.forEach(function (tx) { tx.style.fontStretch = ""; tx._fs = ""; tx._tr = ""; });
    readHeroBox();
  }

  var heroOn = true;
  var boxOn = false;
  function bindIO(el, fn) {
    if (!el) return;
    if (!("IntersectionObserver" in window)) { fn(true); return; }
    el._io = fn;
    io.observe(el);
  }
  var io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) { if (e.target._io) e.target._io(e.isIntersecting); });
      HLSpring.wake();
    }, { rootMargin: "20% 0px", threshold: 0.04 });
  }
  bindIO(hero, function (on) { heroOn = on; });
  bindIO(boxStage, function (on) { boxOn = on; });
  bindIO(how, function (on) { howOn = on; });
  headings.forEach(function (h) {
    bindIO(h.el, function (on) {
      h.on = on;
      if (!on) {
        h.tx.style.fontStretch = "110%";
        h.tx.style.transform = "";
        h.tx._fs = "110%";
        h.tx._tr = "";
      }
    });
  });

  var lagBlocks = [];
  [document.querySelector(".shop"), document.getElementById("box"), document.querySelector("#how .wrap"), document.getElementById("shipping"), document.querySelector("section[aria-labelledby='revTitle']"), document.getElementById("faq")].forEach(function (el) {
    if (!el) return;
    var block = { el: el, spring: HLSpring.create(0), on: false };
    lagBlocks.push(block);
    bindIO(el, function (on) { block.on = on; });
  });

  var dividers = Array.prototype.map.call(document.querySelectorAll(".stretch-div"), function (el) {
    var d = { el: el, path: el.querySelector("path"), svg: el.querySelector("svg"), on: false, sp: HLSpring.create(0.16) };
    bindIO(el, function (on) { d.on = on; });
    return d;
  });
  function layoutDividers() {
    dividers.forEach(function (d) {
      var pad = parseFloat(getComputedStyle(d.el).paddingLeft) || 0;
      var full = Math.max(60, d.el.clientWidth - 2 * pad);
      var H = 22;
      d.el.style.setProperty("--w", full.toFixed(1) + "px");
      d.svg.setAttribute("width", (full + 12).toFixed(1));
      d.svg.setAttribute("height", H);
      d.svg.setAttribute("viewBox", "0 0 " + (full + 12).toFixed(1) + " " + H);
      d.path.setAttribute("d", stretchPath(full + 12, H, H * 0.2));
      d.svg.style.transformOrigin = "0 50%";
      d.svg._tr = "";
    });
  }

  var kitNodes = Array.prototype.slice.call(document.querySelectorAll(".kit"));
  kitNodes.forEach(function (k) {
    var body = k.querySelector(".kit-body");
    k._kb = body;
    var sp = HLSpring.create(0);
    k._press = sp;
    k.addEventListener("pointerdown", function () {
      if (reduced()) return;
      sp.target = 1;
      HLSpring.wake();
    });
    var up = function () { sp.target = 0; HLSpring.wake(); };
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { k.addEventListener(ev, up); });
  });

  var scrollBand = document.getElementById("scrollBand");
  var scrollInd = document.getElementById("scrollInd");
  var rubber = scrollBand.querySelector(".rubber");
  var bandSpring = HLSpring.create(0);
  var bandDragExtra = 0;
  var bandTop = 0;
  var bandDragging = false;
  var swallowClick = false;
  var bandHidden = false;
  var bandStartY = 0;
  var bandStartScroll = 0;
  function hideScrollBand() {
    if (bandHidden || !scrollInd) return;
    bandHidden = true;
    scrollInd.classList.add("is-gone");
    scrollBand.inert = true;
  }
  if (window.scrollY > 12) hideScrollBand();
  scrollBand.addEventListener("pointerdown", function (e) {
    if (e.button != null && e.button !== 0) return;
    bandDragging = true;
    swallowClick = false;
    bandStartY = e.clientY;
    bandStartScroll = window.scrollY;
    scrollBand.setPointerCapture(e.pointerId);
    e.preventDefault();
    e.stopPropagation();
  });
  scrollBand.addEventListener("pointermove", function (e) {
    if (!bandDragging) return;
    var dy = e.clientY - bandStartY;
    if (Math.abs(dy) > 4) swallowClick = true;
    window.scrollTo(0, bandStartScroll + dy);
    bandDragExtra = Math.max(0, dy / 90);
    HLSpring.wake();
    e.preventDefault();
    e.stopPropagation();
  });
  function endBandDrag() {
    if (!bandDragging) return;
    bandDragging = false;
    bandDragExtra = 0;
    bandSpring.v += 4.5;
    scrollThwack.target = 0;
    scrollThwack.v += 10;
    if (swallowClick) HL.buzz();
    HLSpring.wake();
    if (swallowClick && window.scrollY > 8) setTimeout(hideScrollBand, reduced() ? 0 : 420);
  }
  scrollBand.addEventListener("pointerup", endBandDrag);
  scrollBand.addEventListener("pointercancel", endBandDrag);
  scrollBand.addEventListener("click", function () {
    if (swallowClick) { swallowClick = false; return; }
    window.scrollBy({ top: Math.round(window.innerHeight * 0.86), behavior: reduced() ? "auto" : "smooth" });
    hideScrollBand();
  });

  var draggingSvg = false;
  var svgY = 0;
  document.querySelectorAll(".band").forEach(function (el) {
    el.addEventListener("pointerdown", function (e) {
      if (HL.has3d || reduced() || (e.button != null && e.button !== 0)) return;
      draggingSvg = true;
      svgY = e.clientY;
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
      e.stopPropagation();
    });
    el.addEventListener("pointermove", function (e) {
      if (!draggingSvg) return;
      bandDrag.target = Math.max(0, (e.clientY - svgY) * 0.9);
      HLSpring.wake();
    });
    var endSvg = function () {
      if (!draggingSvg) return;
      var pulled = bandDrag.x;
      draggingSvg = false;
      bandDrag.target = 0;
      bandDrag.v -= Math.min(480, pulled * 2.2);
      if (pulled > 10) {
        bandThwack.target = 0;
        bandThwack.v += 11;
        HL.buzz();
      }
      HLSpring.wake();
    };
    el.addEventListener("pointerup", endSvg);
    el.addEventListener("pointercancel", endSvg);
  });

  var ios = (function () {
    var ua = navigator.userAgent || "";
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  })();
  if (!ios) document.documentElement.classList.add("ov-grab");
  var topR = HLSpring.create(0);
  var botR = HLSpring.create(0);
  var headEl = document.getElementById("siteHead");
  var footEl = document.querySelector(".foot");
  var touchY = 0;
  var iosUntil = 0;
  var iosTop = 0;
  var iosBot = 0;
  var wheelTimer = 0;
  function maxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }
  document.addEventListener("touchstart", function (e) {
    if (e.touches.length) touchY = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!e.touches.length) return;
    var y = e.touches[0].clientY;
    var dy = y - touchY;
    touchY = y;
    if (ios) { iosUntil = performance.now() + 900; HLSpring.wake(); return; }
    if (reduced()) return;
    if (window.scrollY <= 0 && dy > 0) {
      topR.target = Math.min(150, topR.x + dy * 0.55);
      HLSpring.wake();
    } else if (window.scrollY >= maxScroll() - 1 && dy < 0) {
      botR.target = Math.min(150, botR.x + (-dy) * 0.55);
      HLSpring.wake();
    }
  }, { passive: true });
  document.addEventListener("touchend", function () {
    topR.target = 0;
    botR.target = 0;
    if (ios) iosUntil = performance.now() + 900;
    HLSpring.wake();
  }, { passive: true });
  window.addEventListener("wheel", function (e) {
    if (ios || reduced()) return;
    var atTop = window.scrollY <= 0;
    var atBot = window.scrollY >= maxScroll() - 1;
    if (atTop && e.deltaY < 0) {
      topR.target = Math.min(150, topR.target + Math.min(36, -e.deltaY) * 0.45);
      e.preventDefault();
      HLSpring.wake();
    } else if (atBot && e.deltaY > 0) {
      botR.target = Math.min(150, botR.target + Math.min(36, e.deltaY) * 0.45);
      e.preventDefault();
      HLSpring.wake();
    } else return;
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(function () {
      topR.target = 0;
      botR.target = 0;
      HLSpring.wake();
    }, 90);
  }, { passive: false });

  function writeEdge() {
    if (reduced()) {
      if (hero.style.transform) hero.style.transform = "";
      if (headEl && headEl.style.transform) headEl.style.transform = "";
      if (footEl && footEl.style.transform) footEl.style.transform = "";
      return;
    }
    if (ios) {
      if (iosTop > 0.6) {
        hero.style.transformOrigin = "center top";
        hero.style.transform = "scaleY(" + (1 + iosTop / 720).toFixed(4) + ")";
      } else if (hero.style.transform) hero.style.transform = "";
      if (headEl && headEl.style.transform) headEl.style.transform = "";
      if (footEl) {
        if (iosBot > 0.6) {
          footEl.style.transformOrigin = "center bottom";
          footEl.style.transform = "scaleY(" + (1 + iosBot / 720).toFixed(4) + ")";
        } else if (footEl.style.transform) footEl.style.transform = "";
      }
      return;
    }
    var t = topR.x;
    var b = botR.x;
    if (t > 0.4) {
      var tr = "translate3d(0," + (t * 0.42).toFixed(2) + "px,0) scaleY(" + (1 + t / 860).toFixed(4) + ")";
      hero.style.transformOrigin = "center top";
      hero.style.transform = tr;
      if (headEl) { headEl.style.transformOrigin = "center top"; headEl.style.transform = tr; }
    } else {
      if (hero.style.transform) hero.style.transform = "";
      if (headEl && headEl.style.transform) headEl.style.transform = "";
    }
    if (footEl) {
      if (b > 0.4) {
        footEl.style.transformOrigin = "center bottom";
        footEl.style.transform = "translate3d(0," + (-b * 0.4).toFixed(2) + "px,0) scaleY(" + (1 + b / 860).toFixed(4) + ")";
      } else if (footEl.style.transform) footEl.style.transform = "";
    }
  }

  function syncReduced() {
    if (reduced()) {
      pull.target = 0; pull.snap();
      introSpring.target = 1; introSpring.snap();
      bandDrag.target = 0; bandDrag.snap();
      bandThwack.snap(); scrollThwack.snap(); bandSpring.target = 0; bandSpring.snap();
      topR.target = 0; topR.snap(); botR.target = 0; botR.snap();
      howSpring.target = 1; howSpring.snap();
      lagBlocks.forEach(function (block) { block.spring.target = 0; block.spring.snap(); block.el.style.transform = ""; });
      document.querySelectorAll(".tx").forEach(function (tx) {
        tx.style.fontStretch = "110%"; tx.style.transform = ""; tx._fs = "110%"; tx._tr = "";
      });
      kitNodes.forEach(function (k) { if (k._kb) k._kb.style.transform = ""; });
      if (cartLink.style.transform) cartLink.style.transform = "";
      hero.style.transform = "";
      if (headEl) headEl.style.transform = "";
      if (footEl) footEl.style.transform = "";
      if (rubber) rubber.style.transform = "";
    }
    HLSpring.wake();
  }
  if (reducedMQ.addEventListener) reducedMQ.addEventListener("change", syncReduced);
  else if (reducedMQ.addListener) reducedMQ.addListener(syncReduced);

  var motionReady = false;
  var lastLayoutY = -1;
  HLSpring.before(function (dt) {
    speed = Math.max(0, speed * Math.exp(-dt * 4.2), speedKick);
    speedKick = 0;
    if (reduced()) {
      pull.target = 0;
      howSpring.target = 1;
      rungs.forEach(function (r) { r.sp.target = boxOn ? r.reach : 0.18; r.sp.snap(); });
      dividers.forEach(function (d) { d.sp.target = d.on ? 1 : 0.16; d.sp.snap(); });
      lagBlocks.forEach(function (block) { block.spring.target = 0; });
      bandSpring.target = 0;
      return;
    }
    pull.target = Math.min(1, speed / 2400);
    rungs.forEach(function (r) { r.sp.target = boxOn ? r.reach : 0.18; });
    dividers.forEach(function (d) { d.sp.target = d.on ? 1 : 0.16; });
    var yNow = window.scrollY;
    if (yNow === lastLayoutY && bandHidden && !(ios && performance.now() < iosUntil)) return;
    lastLayoutY = yNow;
    howSpring.target = readHowTarget();
    var vh = window.innerHeight;
    lagBlocks.forEach(function (block) {
      if (!block.on) { block.spring.target = 0; return; }
      var top = block.el.getBoundingClientRect().top;
      var influence = 0;
      if (top > 0 && top < vh) influence = top / vh;
      else if (top <= 0 && top > -vh * 0.25) influence = (top / vh) * 0.35;
      block.spring.target = influence * 42;
    });
    if (!bandHidden) {
      var prog = Math.max(0, Math.min(1, yNow / (heroH || 1)));
      bandSpring.target = Math.min(1.85, prog * 0.9 + bandDragExtra);
      var hr = hero.getBoundingClientRect();
      var barH = (window.innerWidth <= 760) ? 72 : 0;
      bandTop = Math.min(vh - 46 - barH, Math.max(64, hr.bottom - 46));
    }
    if (ios && performance.now() < iosUntil) {
      var br = document.body.getBoundingClientRect();
      iosTop = Math.max(0, br.top);
      iosBot = Math.max(0, window.innerHeight - br.bottom);
    } else if (ios) { iosTop = 0; iosBot = 0; }
  });
  HLSpring.after(function () {
    if (!motionReady) return false;
    var amt = pull.x;
    if (heroOn || Math.abs(amt) > 0.01) {
      heroLines.forEach(function (ln) { paintStretch(ln.querySelector(".tx"), amt); });
    }
    var half = amt * 0.5;
    headings.forEach(function (h) { if (h.on) paintStretch(h.tx, half); });
    drawBand();
    ladderFrame();
    writeHow();
    dividers.forEach(function (d) {
      var s = reduced() ? d.sp.target : d.sp.x;
      var tr = "scaleX(" + Math.max(0.05, s).toFixed(4) + ")";
      if (d.svg._tr !== tr) { d.svg._tr = tr; d.svg.style.transform = tr; }
    });
    lagBlocks.forEach(function (block) {
      if (reduced() || (!block.on && Math.abs(block.spring.x) < 0.25 && !block.spring.busy)) {
        if (block.el.style.transform) block.el.style.transform = "";
        return;
      }
      var y = block.spring.x;
      if (Math.abs(y) < 0.25) { if (block.el.style.transform) block.el.style.transform = ""; return; }
      block.el.style.transform = "translate3d(0," + y.toFixed(2) + "px,0)";
    });
    kitNodes.forEach(function (k) {
      var sp = k._press;
      var body = k._kb;
      if (!body || !sp) return;
      if (reduced() || (!sp.busy && Math.abs(sp.x) < 0.012)) {
        if (body.style.transform) body.style.transform = "";
        return;
      }
      var s = sp.x;
      body.style.transform = "scaleX(" + (1 - s * 0.055).toFixed(4) + ") scaleY(" + (1 + s * 0.03).toFixed(4) + ")";
    });
    var cw = cartWobble.x;
    if (reduced() || (Math.abs(cw) < 0.012 && !cartWobble.busy)) {
      if (cartLink.style.transform) cartLink.style.transform = "";
    } else {
      cartLink.style.transform = "rotate(" + (cw * 8).toFixed(3) + "deg) scale(" + (1 + Math.max(0, cw) * 0.07).toFixed(4) + ")";
    }
    if (!bandHidden && rubber) {
      if (scrollInd._top !== bandTop) { scrollInd._top = bandTop; scrollInd.style.top = bandTop + "px"; scrollInd.style.bottom = "auto"; }
      if (!reduced()) {
        var stretch = 1 + bandSpring.x * 1.7;
        var thw = 1 + scrollThwack.x * 0.2;
        rubber.style.transform = "scaleX(" + (stretch * thw).toFixed(4) + ") scaleY(" + (thw / Math.sqrt(Math.max(0.4, stretch))).toFixed(4) + ")";
      } else if (rubber.style.transform) rubber.style.transform = "";
    }
    writeEdge();
    return ios && performance.now() < iosUntil;
  });

  window.addEventListener("scroll", function () {
    var now = performance.now();
    var y = window.scrollY;
    var dt = Math.max(8, now - lastST);
    var inst = Math.abs(y - lastSY) / dt * 1000;
    lastSY = y;
    lastST = now;
    if (inst > speedKick) speedKick = inst;
    if (!bandDragging && y > 16) hideScrollBand();
    HLSpring.wake();
  }, { passive: true });

  var resizeT = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      fitHero();
      headings.forEach(lockHeading);
      layoutLadder();
      layoutHow();
      layoutDividers();
      readHeroBox();
      lastBandW = -1;
      HLSpring.wake();
    }, 140);
  });
  HL.refresh = function () { lastBandW = -1; readHeroBox(); HLSpring.wake(); };

  function start() {
    motionReady = true;
    fitHero();
    headings.forEach(lockHeading);
    layoutLadder();
    layoutHow();
    layoutDividers();
    readHeroBox();
    document.documentElement.classList.add("is-loaded");
    HL.emit("loaded");
    if (reduced()) {
      introSpring.target = 1;
      introSpring.snap();
      HL.lettersDone = true;
      HL.emit("letters");
      syncReduced();
    } else {
      introSpring.target = 1;
      setTimeout(function () {
        if (!HL.lettersDone) { HL.lettersDone = true; HL.emit("letters"); }
      }, 1400);
    }
    HLSpring.wake();
  }
  HL.fontsReady = (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve());
  HL.fontsReady.then(function () { requestAnimationFrame(start); });

  renderBuy(false);
  renderContents(false);
  buildGallery(false);
  renderCart();
  setCount(0);
})();
