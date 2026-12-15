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

  /* Headline letters: each one stretches in on load */
  var heroLines = Array.prototype.slice.call(document.querySelectorAll(".h1 .ln"));
  var lastChar = null;
  heroLines.forEach(function (ln) {
    var t = ln.textContent; ln.textContent = "";
    for (var k = 0; k < t.length; k++) { var c = document.createElement("span"); c.className = "ch"; c.style.setProperty("--k", k); c.textContent = t[k]; ln.appendChild(c); lastChar = c; }
  });
  HL.lettersDone = false;
  document.getElementById("heroTitle").addEventListener("animationend", function (e) { if (e.target === lastChar) { HL.lettersDone = true; HL.emit("letters"); } });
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
  function bump() {
    if (reduced()) return;
    cartLink.classList.remove("bump"); void cartLink.offsetWidth; cartLink.classList.add("bump");
  }
  function fly2D(btn, done) {
    var a = btn.getBoundingClientRect(), c = cartLink.getBoundingClientRect();
    var x1 = a.left + a.width / 2, y1 = a.top + a.height / 2, x2 = c.left + 22, y2 = c.top + c.height / 2;
    var dx = x2 - x1, dy = y2 - y1, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI;
    var el = document.createElement("div");
    el.className = "flyband"; el.style.left = x1 + "px"; el.style.top = (y1 - 6) + "px"; el.style.width = dist + "px";
    document.body.appendChild(el);
    var r = "rotate(" + ang + "deg) ";
    var anim = el.animate([
      { transform: r + "translateX(0px) scaleX(.03)", easing: "cubic-bezier(.22,1,.36,1)" },
      { transform: r + "translateX(0px) scaleX(1)", offset: 0.58, easing: "cubic-bezier(.7,0,.84,0)" },
      { transform: r + "translateX(" + dist + "px) scaleX(.03)" }
    ], { duration: 620, fill: "forwards" });
    anim.onfinish = function () { el.remove(); done(); };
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
      else if (HL.has3d && HL.fly3d) HL.fly3d(b, cartLink, land);
      else fly2D(b, land);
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
  var intro = 0;
  function drawBand() {
    if (HL.has3d) return;
    var fs = parseFloat(getComputedStyle(h1).fontSize), H = fs * 0.82, full = h1.getBoundingClientRect().width;
    var scroll = reduced() ? 0 : Math.min(1, window.scrollY / hero.offsetHeight);
    var base = H * 2.2, W = base + (full * 0.98 - base) * intro + window.innerWidth * 0.5 * scroll;
    var d = stretchPath(W, H, H * (0.24 - 0.06 * scroll - 0.03 * intro));
    svgs.forEach(function (svg, i) {
      svg.setAttribute("width", W.toFixed(1)); svg.setAttribute("height", H.toFixed(1));
      svg.setAttribute("viewBox", "0 0 " + W.toFixed(1) + " " + H.toFixed(1)); paths[i].setAttribute("d", d);
    });
  }

  /* Fallback ladder (SVG) for In the box */
  var rungs = Array.prototype.map.call(document.querySelectorAll(".rung"), function (li) {
    var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
    var col = { green: "#3bbf3a", blue: "#1f3fb4", yellow: "#f6d01f", red: "#e3352a", black: "#1d1d20" }[li.dataset.band];
    p.setAttribute("fill", col); p.setAttribute("fill-rule", "evenodd"); svg.appendChild(p);
    li.querySelector(".rung-track").appendChild(svg);
    return { li: li, svg: svg, p: p, reach: parseFloat(li.dataset.reach) };
  });
  var boxStage = document.getElementById("boxStage");
  function ladderFrame() {
    if (HL.has3d) return;
    var p = reduced() ? 1 : progress(boxStage, 0.95, 0.6);
    rungs.forEach(function (r, i) {
      var track = r.li.querySelector(".rung-track").clientWidth - 8, H = r.svg.getBoundingClientRect().height || 40;
      var local = Math.max(0, Math.min(1, p * 1.5 - i * 0.08)), ease = 1 - Math.pow(1 - local, 3);
      var W = Math.max(H * 1.6, track * (0.22 + (r.reach - 0.22) * ease));
      r.svg.setAttribute("width", W.toFixed(1)); r.svg.setAttribute("viewBox", "0 0 " + W.toFixed(1) + " " + H.toFixed(1));
      r.p.setAttribute("d", stretchPath(W, H, H * (0.3 - 0.1 * ease * r.reach)));
    });
  }

  /* ---------- How it works: progress band across 30 days ---------- */
  var track = document.getElementById("track"), ticks = document.getElementById("ticks"), labels = document.getElementById("dayLabels"), weeksEl = document.getElementById("weeks");
  var pos = function (d) { return ((d - 1) / 29 * 100) + "%"; };
  for (var d = 1; d <= 30; d++) {
    var t = document.createElement("i"); t.style.left = pos(d); if (d % 7 === 0 || d === 1 || d === 30) t.className = "big"; ticks.appendChild(t);
    if (d === 1 || d % 7 === 0 || d === 30 || d % 7 === 4) { var l = document.createElement("span"); l.style.left = pos(d); l.textContent = d; if (d === 1 || d === 14 || d === 30) l.className = "k"; labels.appendChild(l); }
  }
  var marks = [[7, "Week 1"], [14, "Week 2"], [21, "Week 3"], [28, "Week 4"]].map(function (m) {
    var w = document.createElement("span"); w.className = "week"; w.style.left = pos(m[0]); w.textContent = m[1]; weeksEl.appendChild(w); return { el: w, day: m[0] };
  });
  var how = document.getElementById("how"), dayNum = document.getElementById("dayNum");
  var progSvg = document.getElementById("progSvg"), progPath = document.getElementById("progPath");
  var desktop = window.matchMedia("(min-width: 1025px)");
  var lastDay = -1;
  function howFrame() {
    var p;
    if (reduced()) p = 1;
    else if (desktop.matches) {
      var r = how.getBoundingClientRect(), run = r.height - window.innerHeight;
      p = run > 0 ? Math.max(0, Math.min(1, (-r.top + 40) / (run * 0.9))) : 1;
    } else p = progress(track, 0.85, 0.45);
    HL.howP = p;
    var day = Math.max(1, Math.round(1 + p * 29));
    var H = 40, x = (day - 1) / 29 * track.clientWidth, W = Math.max(H * 1.4, 12 + x + 14);
    progSvg.setAttribute("width", W.toFixed(1)); progSvg.setAttribute("height", H); progSvg.setAttribute("viewBox", "0 0 " + W.toFixed(1) + " " + H);
    progPath.setAttribute("d", stretchPath(W, H, H * (0.3 - 0.12 * p)));
    if (day !== lastDay) {
      dayNum.textContent = "Day " + day;
      marks.forEach(function (m) { m.el.classList.toggle("on", day >= m.day); });
      lastDay = day;
    }
  }


  /* ---------- swipe hint (touch only): shown once, gone after the first touch on the hero ---------- */
  var hint = document.getElementById("swipeHint");
  try { if (localStorage.getItem("hl-swiped")) hint.classList.add("is-gone"); } catch (e) {}
  document.getElementById("hero").addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "touch" || hint.classList.contains("is-gone")) return;
    hint.classList.add("is-gone");
    try { localStorage.setItem("hl-swiped", "1"); } catch (err) {}
  });

  /* ---------- v5 motion: headline reacts to scroll speed ---------- */
  var heroEl = document.getElementById("hero");
  var vel = { x: 1, v: 0, target: 1 }, lastSY = window.scrollY, lastST = performance.now(), velRaf = 0;
  function velTick(now) {
    velRaf = 0;
    vel.target += (1 - vel.target) * 0.12;
    var a = -170 * (vel.x - vel.target) - 16 * vel.v;
    vel.v += a / 60; vel.x += vel.v / 60;
    heroLines.forEach(function (ln) { ln.style.transform = "scaleX(" + vel.x.toFixed(4) + ")"; });
    if (Math.abs(vel.x - 1) > 0.0005 || Math.abs(vel.v) > 0.001 || vel.target > 1.0005) velRaf = requestAnimationFrame(velTick);
    else heroLines.forEach(function (ln) { ln.style.transform = ""; });
  }
  window.addEventListener("scroll", function () {
    var now = performance.now(), dy = Math.abs(window.scrollY - lastSY), dt = Math.max(8, now - lastST);
    lastSY = window.scrollY; lastST = now;
    if (reduced() || window.scrollY > heroEl.offsetHeight) return;
    vel.target = Math.max(vel.target, 1 + Math.min(0.05, (dy / dt) * 0.012));
    if (!velRaf) velRaf = requestAnimationFrame(velTick);
  }, { passive: true });

  /* ---------- v5 motion: section headings wipe in behind a band stroke ---------- */
  var wipes = document.querySelectorAll(".wipe");
  if (reduced() || !("IntersectionObserver" in window)) wipes.forEach(function (w) { w.classList.add("in"); });
  else {
    var wio = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); wio.unobserve(e.target); } }); }, { threshold: 0.6 });
    wipes.forEach(function (w) { wio.observe(w); });
  }

  /* ---------- v5 motion: stretch dividers between sections ---------- */
  var dividers = Array.prototype.map.call(document.querySelectorAll(".stretch-div"), function (el) { return { el: el, path: el.querySelector("path"), svg: el.querySelector("svg") }; });
  function dividerFrame() {
    dividers.forEach(function (d) {
      var r = d.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > window.innerHeight + 50) return;
      var pad = parseFloat(getComputedStyle(d.el).paddingLeft) || 0;
      var full = d.el.clientWidth - 2 * pad, p = reduced() ? 1 : progress(d.el, 1.0, 0.35);
      var e = 1 - Math.pow(1 - Math.min(1, p * 1.25), 3);
      var w = Math.max(60, full * (0.16 + 0.84 * e)), H = 22;
      d.el.style.setProperty("--w", w.toFixed(1) + "px");
      d.svg.setAttribute("width", (w + 12).toFixed(1)); d.svg.setAttribute("height", H); d.svg.setAttribute("viewBox", "0 0 " + (w + 12).toFixed(1) + " " + H);
      d.path.setAttribute("d", stretchPath(w + 12, H, H * (0.32 - 0.14 * e)));
    });
  }

  /* ---------- v5 motion: kit cards tilt under your finger ---------- */
  document.querySelectorAll(".kit").forEach(function (k) {
    var body = k.querySelector(".kit-body");
    k.addEventListener("pointerdown", function (e) {
      if (reduced()) return;
      var r = k.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      body.style.setProperty("--rx", (-py * 12).toFixed(2) + "deg"); body.style.setProperty("--ry", (px * 14).toFixed(2) + "deg"); body.style.setProperty("--ks", ".97");
      k.classList.add("is-press");
    });
    var up = function () { body.style.removeProperty("--rx"); body.style.removeProperty("--ry"); body.style.removeProperty("--ks"); k.classList.remove("is-press"); };
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { k.addEventListener(ev, up); });
  });

  /* ---------- Scroll loop ---------- */
  var ticking = false;
  function onFrame() { ticking = false; drawBand(); ladderFrame(); howFrame(); dividerFrame(); }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onFrame); } }, { passive: true });
  window.addEventListener("resize", onFrame);
  HL.refresh = onFrame;

  /* ---------- Load moment ---------- */
  function start() {
    document.documentElement.classList.add("is-loaded");
    HL.emit("loaded");
    if (reduced()) { intro = 1; HL.lettersDone = true; drawBand(); return; }
    var t0 = null;
    (function step(t) {
      if (t0 === null) t0 = t;
      var k = Math.max(0, Math.min(1, (t - t0 - 250) / 1100));
      intro = 1 - Math.pow(1 - k, 4);
      drawBand();
      if (k < 1) requestAnimationFrame(step);
    })(performance.now());
  }
  HL.fontsReady = (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve());
  HL.fontsReady.then(function () { requestAnimationFrame(start); });

  renderBuy(false);
  renderContents(false);
  buildGallery(false);
  renderCart();
  setCount(0);
  onFrame();
})();
