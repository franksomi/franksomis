"use strict";
// Shared code for the public website and online shop: header, footer, cart, product cards, database connection.
(function (root) {
  const W = { name: "Franksomi Solution Ltd", phone: "0711 952 924", tel: "+254711952924", wa: "254711952924", email: "franksomi@gmail.com", web: "www.franksomi.com", addr: "Meru-Maua Rd, Meru", google: "https://share.google/K3MOh3uD9Yg3E8Lst", tagline: "For Quality Solutions in Tech" };
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const kes = v => "KES " + Number(v || 0).toLocaleString("en-KE", { maximumFractionDigits: 0 });
  const waLink = msg => "https://wa.me/" + W.wa + (msg ? "?text=" + encodeURIComponent(msg) : "");
  const $ = (s, r = document) => r.querySelector(s);
  const safe = (fn, d) => { try { return fn(); } catch (_) { return d; } };

  // ---- database (public key only: visitors can call a few safe functions and nothing else) ----
  const cfg = root.APP_CONFIG || {};
  const configured = !!root.__MOCK_DB__ || (cfg.SUPABASE_URL && !/YOUR-/.test(cfg.SUPABASE_URL) && root.supabase);
  const db = root.__MOCK_DB__ || (configured ? root.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: false } }) : null);

  // ---- icons (stroke icons, 24x24) ----
  const IC = {
    phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>', plug: '<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0zM12 17v5"/>',
    audio: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1"/><rect x="17" y="14" width="4" height="7" rx="1"/>',
    cctv: '<path d="M3 7l13-4 2.2 6.6L5.2 13.6z"/><path d="M18 9l3 .8M10 14l-1.5 6h6"/>', laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 20h20"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r="1"/>', printer: '<path d="M6 9V2h12v7M6 18H4v-7h16v7h-2"/><rect x="6" y="14" width="12" height="8"/>',
    tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>', truck: '<path d="M2 6h12v10H2zM14 9h4l4 4v3h-8z"/><circle cx="6.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-5.4A8 8 0 1 1 21 12z"/><path d="M9 12h.01M13 12h.01M17 12h.01"/>',
    network: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 7v5M12 12l-6 5M12 12l6 5"/>', router: '<rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 17h.01M11 17h.01M8 14l-2-4M16 14l2-4M12 14V8"/>',
    box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>', check: '<path d="M5 12l5 5 9-10"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'
  };
  const svgIcon = (k, size = 26, extra = "") => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${IC[k] || IC.chip}</svg>`;
  const iconFor = t => { t = String(t || "").toLowerCase();
    const pick = s => /head|ear|speaker|audio|sound|buds/.test(s) ? "audio" : /charg|cable|power|plug|bank|adapter|battery/.test(s) ? "plug" : /cctv|camera|dvr|nvr/.test(s) ? "cctv"
      : /laptop|computer|keyboard|mouse|desktop/.test(s) ? "laptop" : /electric|bulb|socket|switch|wire|breaker/.test(s) ? "bolt" : /router|wifi|network|modem/.test(s) ? "wifi" : /print|toner|ink|paper|stationery/.test(s) ? "printer"
      : /smartphone|phone|itel|tecno|infinix|samsung|redmi|oppo/.test(s) ? "phone" : null;
    const [title, cat] = t.split("|"); return pick(title) || pick(cat || "") || "chip"; };
  // a branded picture for products that have no photo yet
  const art = p => `<svg viewBox="0 0 200 200" role="img" aria-label="${esc(p.title)}" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g${p.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B4DA2"/><stop offset="1" stop-color="#34B2F9"/></linearGradient></defs>
    <rect width="200" height="200" fill="url(#g${p.id})"/><path d="M0 40h60l20 20h50M200 150h-70l-20-20H60M30 200v-40l20-20" stroke="#fff" stroke-opacity=".28" stroke-width="2" fill="none"/>
    <g fill="#0E152B" stroke="#FF914D" stroke-width="3"><circle cx="150" cy="60" r="6"/><circle cx="50" cy="150" r="6"/></g>
    <g transform="translate(64 64) scale(3.1)" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${IC[iconFor(p.title + "|" + p.category)]}</g></svg>`;
  const picture = p => p.image ? `<img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" data-id="${esc(p.id)}" data-c="${esc(p.category || "")}" onerror="this.onerror=null;var d=document.createElement('div');d.innerHTML=WEB.art({id:this.dataset.id,title:this.alt,category:this.dataset.c});this.replaceWith(d.firstChild)">` : art(p);

  // ---- products ----
  let _prods = null;
  async function products() {
    if (_prods) return _prods;
    if (!db) return (_prods = { list: [], offline: true });
    const r = await db.rpc("shop_products");
    if (r.error) return (_prods = { list: [], error: true });
    const list = (r.data || []).map(p => ({ avail: "in_stock", images: [], specs: [], ...p, price: Number(p.price), available: Number(p.available) }));
    safe(() => localStorage.setItem("fk_pc", JSON.stringify(Object.fromEntries(list.map(p => [p.id, p])))));
    return (_prods = { list });
  }
  // a visit or an add-to-cart, counted for the owner's Shop insights (never blocks the page)
  const sid = () => safe(() => { let v = sessionStorage.getItem("fk_sid"); if (!v) { v = Math.random().toString(36).slice(2, 12); sessionStorage.setItem("fk_sid", v); } return v; }, "");
  function ev(kind, id) { try { if (db && id) Promise.resolve(db.rpc("shop_event", { p_kind: kind, p_item: Number(id), p_sid: sid() })).catch(() => {}); } catch (_) {} }
  const starsTxt = r => { r = Math.round(Number(r) || 0); return "★★★★★".slice(0, r) + "☆☆☆☆☆".slice(0, 5 - r); };
  const rateTag = p => Number(p.reviews) > 0 ? `<div class="rate" style="font-size:.82rem;color:#b45309" title="${esc(p.rating)} out of 5">★ ${esc(p.rating)} <span style="color:var(--mut)">(${Number(p.reviews)})</span></div>` : "";
  const cachedProduct = id => safe(() => (JSON.parse(localStorage.getItem("fk_pc") || "{}"))[id]);
  const maxQty = p => p.avail === "in_stock" ? Math.min(20, p.available) : p.avail === "on_order" ? 20 : 0;
  // a temporary sale price: "was / now", a -% badge and the end date (the server decides what is on sale and charges it)
  const onSale = p => p.avail !== "quote" && Number(p.was) > Number(p.price) && Number(p.price) > 0;
  const offPct = p => Math.max(1, Math.round((Number(p.was) - Number(p.price)) * 100 / Number(p.was)));
  const priceTxt = p => p.avail === "quote" ? "Request a quote" : onSale(p) ? `${kes(p.price)} <s style="color:var(--mut);font-size:.8em;font-weight:400">${kes(p.was)}</s>` : kes(p.price);
  const offerNote = p => { if (!onSale(p)) return ""; const d = p.offer_ends ? new Date(p.offer_ends + "T12:00:00").toLocaleDateString("en-KE", { day: "numeric", month: "short" }) : "";
    return `<span style="display:inline-block;margin-top:4px;padding:2px 10px;border-radius:99px;background:#fee2e2;color:#b91c1c;font-size:.85rem;font-weight:600">${esc(p.offer_label || "Offer")} · save ${kes(Number(p.was) - Number(p.price))}${d ? " · ends " + esc(d) : ""}</span>`; };
  const card = p => `<article class="prod" data-id="${p.id}" tabindex="0" aria-label="${esc(p.title)}"><div class="img">${picture(p)}${onSale(p) ? `<span class="badge" style="background:#dc2626;color:#fff">−${offPct(p)}%</span>` : p.avail === "on_order" ? '<span class="badge low">On order</span>' : p.avail === "quote" ? '<span class="badge low">Quote</span>' : p.featured ? '<span class="badge">Popular</span>' : p.available <= 3 ? `<span class="badge low">Only ${p.available} left</span>` : ""}</div>
    <div class="body"><span class="cat-l">${esc(p.category || "")}</span><h3>${esc(p.title)}</h3>${rateTag(p)}<div class="buy"><span class="price">${priceTxt(p)}</span><button class="btn sm" data-add="${p.id}" type="button">${p.avail === "quote" ? "Ask" : "Add"}</button></div></div></article>`;

  // ---- cart (kept in this browser only) ----
  const cart = {
    get() { return safe(() => JSON.parse(localStorage.getItem("fk_cart") || "{}"), {}); },
    set(c) { safe(() => localStorage.setItem("fk_cart", JSON.stringify(c))); root.dispatchEvent(new Event("cart")); },
    add(id, n = 1, max = 20) { ev("cart", id); const c = this.get(); c[id] = Math.min(max, Math.max(1, (Number(c[id]) || 0) + n)); this.set(c); },
    setQty(id, n, max = 20) { const c = this.get(); if (n < 1) delete c[id]; else c[id] = Math.min(max, n); this.set(c); },
    remove(id) { const c = this.get(); delete c[id]; this.set(c); }, clear() { this.set({}); },
    count() { return Object.values(this.get()).reduce((s, n) => s + Number(n || 0), 0); }
  };
  async function cartLines() {
    const c = cart.get(), ids = Object.keys(c); if (!ids.length) return [];
    const all = await products(), by = Object.fromEntries(all.list.map(p => [p.id, p]));
    return ids.map(id => { const p = by[id]; return p && p.avail !== "quote" ? { ...p, max: maxQty(p), qty: Math.min(Number(c[id]), maxQty(p)) } : { id, gone: true, qty: Number(c[id]), title: (cachedProduct(id) || {}).title || "Item no longer available", price: 0, available: 0 }; });
  }

  // ---- header, footer, cart drawer ----
  const NAV = [["index.html", "Home"], ["services.html", "Services"], ["about.html", "About"], ["shop.html", "Shop"], ["track.html", "Track my order"], ["my.html", "My account"], ["airtime.html", "Buy airtime"], ["https://franksomiwifi.com/buy/packages", "Buy WiFi"], ["index.html#contact", "Contact"]];
  // ---- opening hours (set in the staff app: Website text & hours). Shown wherever an element has data-hours, and added to the page's search-engine data.
  const T12 = t => { const [h, m] = String(t).split(":").map(Number), ap = h < 12 ? "am" : "pm", hh = h % 12 || 12; return hh + (m ? ":" + String(m).padStart(2, "0") : "") + " " + ap; };
  const DN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], DFULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  function hoursText(rows) {   // "Mon–Fri 8 am – 6 pm · Sat 9 am – 4:30 pm · Sun closed"
    const by = {}; (rows || []).forEach(r => by[r.day] = r); const parts = []; let i = 1;
    const key = r => !r ? "-" : r.closed ? "closed" : r.opens + "-" + r.closes;
    while (i <= 7) { if (!by[i]) { i++; continue; } let j = i; while (j < 7 && by[j + 1] && key(by[j + 1]) === key(by[i])) j++;
      parts.push((i === j ? DN[i - 1] : DN[i - 1] + "–" + DN[j - 1]) + " " + (by[i].closed ? "closed" : T12(by[i].opens) + " – " + T12(by[i].closes))); i = j + 1; }
    return parts.join(" · ");
  }
  function hoursInit() {
    if (!db) return; let q; try { q = Promise.resolve(db.rpc("site_hours")); } catch (_) { return; } q.then(r => { const rows = r && r.data; if (!Array.isArray(rows) || !rows.length) return;
      const t = hoursText(rows); document.querySelectorAll("[data-hours]").forEach(el => { el.textContent = "Open: " + t; });
      document.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { const j = JSON.parse(s.textContent); if (j["@type"] !== "LocalBusiness") return;
        j.openingHoursSpecification = rows.filter(x => !x.closed).map(x => ({ "@type": "OpeningHoursSpecification", dayOfWeek: DFULL[x.day - 1], opens: x.opens, closes: x.closes })); s.textContent = JSON.stringify(j); } catch (_) {} });
    }).catch(() => {});
  }
  function chrome(active) {
    const hd = $("#siteHeader"); if (hd) hd.outerHTML = `<header class="top"><div class="wrap"><a class="brand" href="index.html"><img src="media/emblem.png" alt="" width="42" height="42"><span>Franksomi Solution Ltd<small>${W.tagline}</small></span></a>
      <a class="cartmini" href="#" data-cart aria-label="Open cart">Cart <b data-count>0</b></a><button class="burger" aria-label="Menu" aria-expanded="false">☰</button>
      <nav class="nav" aria-label="Main">${NAV.map(([h, l]) => `<a href="${h}" class="${h === active ? "on" : ""}"${/^http/.test(h) ? ' target="_blank" rel="noopener"' : ""}>${l}</a>`).join("")}<a href="#" class="cartbtn" data-cart>Cart <b data-count>0</b></a></nav></div></header>`;
    const ft = $("#siteFooter"); if (ft) ft.outerHTML = `<footer class="foot"><div class="wrap"><div class="grid"><div><a class="brand" href="index.html"><img src="media/emblem.png" alt="" width="46" height="46"><span>Franksomi Solution Ltd<small>${W.tagline}</small></span></a>
      <p style="margin-top:14px">Phones, laptops, CCTV, electrical, Landlord WiFi, printing and cyber. Fixed right. Tracked live.</p></div>
      <div><h4>Visit the website</h4><a href="services.html">Services</a><a href="about.html">About us</a><a href="projects.html">Our projects</a><a href="policies.html">Policies</a><a href="my.html">My account (orders)</a><a href="account.html">Credit customer account</a><a href="shop.html">Online shop</a><a href="track.html">Track an order or repair</a><a href="airtime.html">Buy airtime</a><a href="request.html">Request an item</a><a href="careers.html">Careers</a><a href="index.html#contact">Request a quote</a></div>
      <div><h4>Landlord WiFi</h4><a href="https://franksomiwifi.com/buy/packages" target="_blank" rel="noopener">Buy a hotspot package</a><a href="https://franksomiwifi.com/portal/login" target="_blank" rel="noopener">Customer portal login</a></div>
      <div><h4>Talk to us</h4><a href="tel:${W.tel}">Call ${W.phone}</a><a href="${waLink("Hello Franksomi, ")}" target="_blank" rel="noopener">WhatsApp ${W.phone}</a><a href="mailto:${W.email}">${W.email}</a><a href="https://${W.web}">${W.web}</a><span>${W.addr}, Kenya</span><span data-hours></span><a href="${W.google}" target="_blank" rel="noopener">Find us on Google</a></div>
      <div><h4>Pay safely</h4><span>M-Pesa prompt to your phone, or pay on delivery / pickup. A receipt every time.</span></div></div>
      <div class="copy"><span>© ${new Date().getFullYear()} Franksomi Solution Ltd. All rights reserved.</span><a href="app.html" style="display:inline">Staff sign-in</a></div></div></footer>
      <a class="wa" href="${waLink("Hello Franksomi, ")}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${svgIcon("phone", 20)} <span>WhatsApp</span></a>
      <div class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Your cart"><div class="bg" data-close></div><div class="panel"><header><h3>Your cart</h3><button class="btn sm line" data-close style="color:var(--txt)" type="button">Close</button></header><div class="lines" id="cartLines"></div><footer id="cartFoot"></footer></div></div>`;
    hoursInit();
    const b = $(".burger"); if (b) b.onclick = () => { const n = $(".nav"); const o = n.classList.toggle("open"); b.setAttribute("aria-expanded", o); };
    document.addEventListener("click", e => {
      const c = e.target.closest("[data-cart]"); if (c) { e.preventDefault(); openCart(); }
      if (e.target.closest("[data-close]")) $("#drawer").classList.remove("open");
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape") $("#drawer").classList.remove("open"); });
    chatWidget();
    const upd = () => document.querySelectorAll("[data-count]").forEach(x => x.textContent = cart.count()); upd(); root.addEventListener("cart", () => { upd(); if ($("#drawer").classList.contains("open")) drawCart(); });
  }

  // ---- live chat with our staff (works through the same public key; the database allows only these four calls) ----
  function chatWidget() {
    if (!db || $("#fkchat") || (root.location && /checkout|track/.test(root.location.pathname) && false)) return;
    const KEY = "fk_chat", load = () => safe(() => JSON.parse(localStorage.getItem(KEY) || "null"), null), save = v => safe(() => v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY));
    let st = load(), online = null, timer = null, openNow = false, unread = 0;
    const el = document.createElement("div"); el.id = "fkchat"; el.innerHTML = `<button class="cbtn" type="button" aria-label="Chat with us" aria-expanded="false">${svgIcon("chat", 20)}<span>Chat with us</span><i class="dot" hidden></i></button>
      <section class="cpanel" role="dialog" aria-label="Chat with Franksomi" hidden><header><div><b>Chat with Franksomi</b><small class="cst">Checking…</small></div><button type="button" class="cx" aria-label="Close chat">×</button></header>
      <div class="cbody" aria-live="polite"></div><form class="cfoot" hidden><input name="m" maxlength="1000" placeholder="Type a message…" autocomplete="off" aria-label="Message"><button class="btn sm" type="submit">Send</button></form></section>`;
    document.body.appendChild(el);
    const btn = $(".cbtn", el), panel = $(".cpanel", el), body = $(".cbody", el), foot = $(".cfoot", el), stat = $(".cst", el), dot = $(".dot", el);
    const setStat = o => { online = o; stat.textContent = o ? "We are online" : "We are offline. Leave a message"; stat.className = "cst " + (o ? "on" : "off"); };
    const bubble = m => `<div class="m ${m.sender}">${m.sender === "staff" ? `<small>${esc(m.name || "Franksomi")}</small>` : ""}${esc(m.body)}</div>`;
    const scroll = () => { body.scrollTop = body.scrollHeight; };
    function showForm(msg) {
      foot.hidden = true;
      body.innerHTML = `<form class="cstart"><p style="margin:0 0 8px">${online ? "Hi! Ask us anything. A member of our team will reply here." : "Nobody is online right now. Leave your message and phone number and we will get back to you."}</p>
        ${msg ? `<p class="cerr">${esc(msg)}</p>` : ""}<label>Your name<input name="name" required maxlength="60" autocomplete="name"></label><label>Phone number${online ? " (optional)" : ""}<input name="phone" type="tel" maxlength="20" autocomplete="tel" ${online ? "" : "required"} placeholder="07xx xxx xxx"></label>
        <label>How can we help?<textarea name="message" required maxlength="1000" rows="3"></textarea></label><button class="btn" type="submit">Start chat</button></form>`;
      $("form", body).onsubmit = async e => { e.preventDefault(); const f = e.target, b = $("button", f); b.disabled = true;
        const r = await db.rpc("chat_start", { p: { name: f.name.value, phone: f.phone.value, message: f.message.value, page: root.location ? root.location.pathname : "" } });
        const d = r.data; b.disabled = false;
        if (r.error || !d) return showForm("We could not send that. Please try again, or WhatsApp us on " + W.phone + ".");
        if (!d.ok) return showForm(d.error === "slow_down" ? "You have started several chats in a short time. Please wait a while, or call " + W.phone + "." : d.error === "name" ? "Please type your name." : "Please type a message.");
        st = { t: d.token, last: 0 }; save(st); setStat(d.online); foot.hidden = false; body.innerHTML = ""; poll(); };
    }
    async function poll() {
      if (!st) return; const r = await db.rpc("chat_poll", { p_token: st.t, p_after: st.last }); const d = r.data;
      if (r.error || !d) return; if (!d.ok) { save(null); st = null; return openNow ? showForm() : null; }
      setStat(d.online);
      if (d.messages.length) {
        st.last = Math.max(st.last, ...d.messages.map(m => m.id)); save(st);
        if (openNow) { body.insertAdjacentHTML("beforeend", d.messages.map(bubble).join("")); scroll(); } else { unread += d.messages.filter(m => m.sender === "staff").length; dot.hidden = !unread; }
      }
      foot.hidden = !openNow || d.status === "Closed";
      if (d.status === "Closed" && openNow && !body.querySelector(".again")) body.insertAdjacentHTML("beforeend", `<p class="again"><button class="btn sm" type="button">Start a new chat</button></p>`), $(".again button", body).onclick = () => { save(null); st = null; showForm(); };
    }
    async function openPanel() {
      openNow = true; panel.hidden = false; btn.setAttribute("aria-expanded", "true"); unread = 0; dot.hidden = true;
      const s = await db.rpc("chat_status"); setStat(!!(s.data && s.data.online));
      if (!st) { showForm(); } else { body.innerHTML = ""; const keep = st.last; st.last = 0; foot.hidden = false; await poll(); scroll(); }
      clearInterval(timer); timer = setInterval(() => { if (!document.hidden) poll(); }, 3500);
    }
    function closePanel() { openNow = false; panel.hidden = true; btn.setAttribute("aria-expanded", "false"); clearInterval(timer); timer = st ? setInterval(() => { if (!document.hidden) poll(); }, 20000) : null; }
    btn.onclick = () => openNow ? closePanel() : openPanel(); $(".cx", el).onclick = closePanel;
    el.addEventListener("keydown", e => { if (e.key === "Escape" && openNow) closePanel(); });
    foot.onsubmit = async e => { e.preventDefault(); const m = foot.m.value.trim(); if (!m || !st) return; foot.m.value = "";
      const r = await db.rpc("chat_send", { p_token: st.t, p_body: m }); const d = r.data;
      if (r.error || !d || !d.ok) { body.insertAdjacentHTML("beforeend", `<div class="m system">${d && d.error === "slow_down" ? "Please slow down a little." : d && d.error === "closed" ? "This chat was closed." : "That message was not sent. Please try again."}</div>`); scroll(); return; }
      poll(); };
    if (st) closePanel();   // a chat from earlier: keep an eye out for replies
    root.addEventListener("pagehide", () => clearInterval(timer));
  }
  async function drawCart() {
    const L = await cartLines(), el = $("#cartLines"), ft = $("#cartFoot"); if (!el) return;
    if (!L.length) { el.innerHTML = `<div class="empty"><img src="media/emblem.png" alt="">Your cart is empty.<br><a href="shop.html">Browse the shop</a></div>`; ft.innerHTML = ""; return; }
    el.innerHTML = L.map(l => `<div class="cl"><div class="t">${l.gone ? "" : picture(l)}</div><div><b>${esc(l.title)}</b><br>${l.gone ? '<small style="color:var(--bad)">No longer available</small>' : `<small>${kes(l.price)} each</small>`}
      <div style="margin-top:6px">${l.gone ? "" : `<span class="qty"><button data-q="${l.id}" data-d="-1" aria-label="Fewer">−</button><span>${l.qty}</span><button data-q="${l.id}" data-d="1" aria-label="More" ${l.qty >= l.max ? "disabled" : ""}>+</button></span>`} <button class="x2" data-rm="${l.id}">Remove</button></div></div><b>${kes(l.price * l.qty)}</b></div>`).join("");
    const sub = L.filter(l => !l.gone).reduce((s, l) => s + l.price * l.qty, 0);
    ft.innerHTML = `<div class="sum"><span>Items</span><span>${kes(sub)}</span></div><small style="color:var(--mut)">Delivery fee is added at checkout.</small><a class="btn" href="checkout.html" ${L.some(l => l.gone) || !sub ? 'aria-disabled="true" style="opacity:.5;pointer-events:none"' : ""}>Checkout</a>`;
    el.onclick = e => { const q = e.target.closest("[data-q]"), r = e.target.closest("[data-rm]"); if (q) { const l = L.find(x => String(x.id) === q.dataset.q); cart.setQty(l.id, l.qty + Number(q.dataset.d), l.max); } if (r) cart.remove(r.dataset.rm); };
  }
  async function openCart() { $("#drawer").classList.add("open"); await drawCart(); }

  // reviews and "often bought with", shown under a product (in the dialog and on the product's own page)
  async function productExtras(p, revEl, relEl, open) {
    try {
      if (revEl) { const r = await db.rpc("shop_reviews_for", { p_item: Number(p.id) }), rows = r.data || [];
        if (rows.length) revEl.innerHTML = `<h3 style="font-size:1.05rem;margin:14px 0 6px">What buyers say</h3>` + rows.slice(0, 6).map(x => `<div style="border-top:1px solid var(--line,#e5e7eb);padding:8px 0"><span style="color:#b45309" aria-label="${x.rating} out of 5">${starsTxt(x.rating)}</span> <b>${esc(x.name)}</b>${x.body ? `<p style="margin:4px 0">${esc(x.body)}</p>` : ""}${x.reply ? `<p style="margin:4px 0;color:var(--mut)"><b>Franksomi:</b> ${esc(x.reply)}</p>` : ""}</div>`).join(""); }
      if (relEl) { const r = await db.rpc("shop_related", { p_item: Number(p.id) }), ids = r.data || [], all = (await products()).list, by = Object.fromEntries(all.map(x => [String(x.id), x]));
        const rel = ids.map(i => by[String(i)]).filter(Boolean).slice(0, 4);
        if (rel.length) { relEl.innerHTML = `<h3 style="font-size:1.05rem;margin:14px 0 6px">You may also like</h3><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px">${rel.map(x => `<button type="button" data-rel-id="${esc(x.id)}" class="btn line sm" style="color:var(--txt);text-align:left;white-space:normal">${esc(x.title)}<br><b>${priceTxt(x)}</b></button>`).join("")}</div>`;
          relEl.onclick = e => { const b = e.target.closest("[data-rel-id]"); if (b && open) open(by[b.dataset.relId]); }; } }
    } catch (_) {}
  }

  // product detail dialog
  function showProduct(p) {
    let dlg = $("#pdlg"); if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "pdlg"; document.body.appendChild(dlg); }
    const max = maxQty(p), q = p.avail === "quote", oo = p.avail === "on_order", pics = [p.image, ...(p.images || [])].filter(Boolean);
    const gal = pics.length > 1 ? `<div class="gal" style="display:flex;gap:6px;padding:8px;overflow-x:auto">${pics.map((u, i) => `<img src="${esc(u)}" alt="Photo ${i + 1}" data-pic="${i}" style="width:54px;height:54px;object-fit:cover;border-radius:8px;cursor:pointer;border:2px solid transparent">`).join("")}</div>` : "";
    const specs = (p.specs || []).length ? `<table class="specs" style="width:100%;border-collapse:collapse;font-size:.9rem">${p.specs.map(x => `<tr><th style="text-align:left;font-weight:600;padding:3px 8px 3px 0;vertical-align:top">${esc(x.k)}</th><td style="padding:3px 0">${esc(x.v)}</td></tr>`).join("")}</table>` : "";
    const status = q ? '<span class="pill">Price on request</span>' : oo ? `<span class="pill">Available on order${p.lead ? " · " + esc(p.lead) : ""}</span>` : p.available <= 5 ? `<span class="pill">Only ${p.available} left</span>` : '<span class="pill ok">In stock</span>';
    const act = q ? `<form id="qf" style="display:grid;gap:8px;margin-top:auto"><input name="name" placeholder="Your name" required maxlength="80" autocomplete="name"><input name="phone" type="tel" placeholder="Phone, e.g. 0712 345 678" required autocomplete="tel"><input name="message" placeholder="What do you need? (quantity, site, budget)" maxlength="300"><input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><button class="btn" type="submit">Request a quote</button><small id="qm" role="status"></small></form>`
      : `${oo ? '<small style="color:var(--mut)">We order this in for you. You pay by M-Pesa when you check out, and we tell you when it arrives.</small>' : ""}<div style="display:flex;gap:12px;align-items:center;margin-top:auto"><span class="qty"><button data-d="-1" aria-label="Fewer">−</button><span id="pq">1</span><button data-d="1" aria-label="More">+</button></span><button class="btn" id="padd" type="button">${oo ? "Order it" : "Add to cart"}</button></div>`;
    dlg.innerHTML = `<div class="pd" style="position:relative"><button class="x" aria-label="Close" data-x>×</button><div><div class="img" id="pmain">${picture(p)}</div>${gal}</div><div class="info"><span class="cat-l" style="color:var(--mut)">${esc([p.category, p.subcategory].filter(Boolean).join(" › "))}${p.brand ? " · " + esc(p.brand) : ""}</span><h2 style="font-size:1.5rem">${esc(p.title)}</h2>
      <div class="price" style="font-size:1.6rem">${priceTxt(p)}</div>${offerNote(p)}<p style="color:var(--mut)">${esc(p.descr || "Genuine, tested before you leave. Pay by M-Pesa or on delivery.")}</p>${specs}
      <p style="margin:0">${status}</p>${act}
      <a href="${waLink("Hello Franksomi, I'm interested in: " + p.title)}" target="_blank" rel="noopener" style="font-size:.9rem">Ask about this on WhatsApp</a>
      <a href="product.html?id=${encodeURIComponent(p.id)}" style="font-size:.9rem">Open this product's own page</a><div data-rev></div><div data-rel></div></div></div>`;
    ev("view", p.id); productExtras(p, dlg.querySelector("[data-rev]"), dlg.querySelector("[data-rel]"), np => showProduct(np));
    let n = 1; dlg.onclick = e => { if (e.target === dlg || e.target.closest("[data-x]")) dlg.close(); const d = e.target.closest("[data-d]"); if (d) { n = Math.min(max, Math.max(1, n + Number(d.dataset.d))); $("#pq").textContent = n; }
      const pi = e.target.closest("[data-pic]"); if (pi) { $("#pmain").innerHTML = `<img src="${esc(pics[Number(pi.dataset.pic)])}" alt="${esc(p.title)}">`; } };
    if (!q) $("#padd").onclick = () => { cart.add(p.id, n, max); dlg.close(); openCart(); };
    else $("#qf").onsubmit = async e => { e.preventDefault(); const f = e.target, m = $("#qm"); m.textContent = "Sending…";
      const r = await db.rpc("shop_enquiry", { p: { name: f.name.value, phone: f.phone.value, message: f.message.value, item_id: Number(p.id), website: f.website.value, agent_code: ref.get() } });
      if (r.error || !r.data || !r.data.ok) { m.textContent = r.data && r.data.error === "phone" ? "Please enter a valid phone number." : r.data && r.data.error === "too_many" ? "Too many requests just now. Please call us." : "We could not send that. Please try again or call us."; return; }
      f.innerHTML = '<p class="pill ok">Thank you. We will call you with a quote soon.</p>'; };
    dlg.showModal();
  }
  function wireProducts(container, byId) {
    container.addEventListener("click", e => {
      const a = e.target.closest("[data-add]"); if (a) { e.stopPropagation(); const p = byId(a.dataset.add); if (p.avail === "quote") { showProduct(p); return; } cart.add(p.id, 1, maxQty(p)); openCart(); return; }
      const c = e.target.closest(".prod"); if (c) showProduct(byId(c.dataset.id));
    });
    container.addEventListener("keydown", e => { if (e.key === "Enter") { const c = e.target.closest(".prod"); if (c && e.target === c) showProduct(byId(c.dataset.id)); } });
  }

  // M-Pesa prompt for an order, then wait for the result. Used by checkout and the tracking page.
  async function payOrder(orderNo, phone, amount, say) {
    say("Sending a payment prompt to your phone…");
    const res = await db.functions.invoke("stk-push", { body: { job: orderNo, phone, amount } });
    if (res.error || !res.data || !res.data.ok) {
      let msg = "We could not start the payment. You can pay on delivery or at the shop instead.";
      try { const j = res.error && res.error.context ? await res.error.context.json() : res.data; if (j && j.message) msg = j.message; } catch (_) {}
      return { ok: false, message: msg };
    }
    say("Check your phone and enter your M-Pesa PIN…");
    const id = res.data.public_id;
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, root.__POLL_MS__ || 3000));
      if (i === 14) await db.functions.invoke("stk-push", { body: { action: "check", public_id: id } });
      const s = await db.rpc("pay_status", { p_public: id }); const st = s.data && s.data.status;
      if (st === "Success") return { ok: true, receipt: s.data.receipt, id };
      if (st === "Cancelled" || st === "Failed") return { ok: false, message: (s.data.message || "The payment did not go through.") + " You can try again." };
      if (st === "Review") return { ok: true, review: true };
    }
    return { ok: false, message: "We did not get a reply yet. If money left your M-Pesa, we will confirm it shortly. You can check again from the tracking page." };
  }

  // Receipt a customer can save or print after an M-Pesa payment is complete (data comes from pay_receipt, which only answers for a successful payment)
  const receipt = {
    async get(id) { try { const r = await db.rpc("pay_receipt", { p_public: id }); return r.data && r.data.ok ? r.data : null; } catch (_) { return null; } },
    html(r) {
      const n2 = v => Number(v || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const when = r.paid_at ? new Date(r.paid_at).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" }) : "";
      const row = (k, v) => v ? `<tr><th style="width:34%">${esc(k)}</th><td>${esc(v)}</td></tr>` : "";
      return `<h1 style="display:flex;justify-content:space-between;gap:12px"><span><img src="logo.png" alt="" height="30" style="vertical-align:middle;margin-right:8px;background:#fff;border-radius:4px;padding:2px">FRANKSOMI SOLUTION LTD</span><span>PAYMENT RECEIPT</span></h1><p>Tel: ${esc(W.phone)} | ${esc(W.email)} | ${esc(W.web)} | ${esc(W.addr)}, Kenya</p>
        <table>${row("Receipt no.", r.receipt_no)}${row("Date", when)}${row("Received from", r.phone)}${row("For", [r.ref, r.purpose].filter(Boolean).join(" · "))}${row("Paid by", "M-Pesa")}${row("M-Pesa code", r.mpesa_receipt)}
        <tr><th>Amount received (KES)</th><td><b style="font-size:18px">${n2(r.amount)}</b></td></tr></table>
        ${r.points_on ? `<p class="box"><b>Loyalty points</b>${Number(r.points_earned) > 0 ? ` &nbsp; earned on this: <b>+${Number(r.points_earned)}</b>` : ""} &nbsp; your balance: <b>${Number(r.points_balance || 0)}</b> point${Number(r.points_balance) === 1 ? "" : "s"} (worth KES ${n2(Number(r.points_balance || 0) * Number(r.points_value_kes || 1))})<br><small>You earn 1 point for every KES ${Number(r.points_per_kes || 100)} once your order, repair or job is complete and fully paid. Ask us to redeem your points.</small></p>` : ""}
        <p>Thank you for your payment. This receipt confirms money received by ${esc(W.name)}. Keep it for your records.</p>`;
    },
    open(r) {
      const body = '<div id="docbody">' + this.html(r) + '<div class="docfoot"><img src="logo.png" alt="" height="26"><b>' + esc(W.tagline) + '</b><span>' + esc(W.name) + ' · ' + esc(W.phone) + ' · ' + esc(W.email) + '</span></div><div class="doccopy">© ' + new Date().getFullYear() + ' ' + esc(W.name) + '. All rights reserved.</div></div>';
      try { localStorage.setItem("fk_print", JSON.stringify({ html: body, filename: (r.receipt_no || "Receipt") + " Payment receipt.pdf" })); if (!window.open("print.html", "_blank")) throw 0; return true; } catch (_) { return false; }
    },
    // after a successful payment: fetch the receipt and put a "Download receipt" button after `el`
    async attach(el, id) {
      if (!el || !id) return; const r = await this.get(id); if (!r) return; const old = el.parentNode && el.parentNode.querySelector("[data-receipt]"); if (old) old.remove();
      const b = document.createElement("button"); b.type = "button"; b.className = "btn line"; b.style.cssText = "margin-top:8px;color:var(--txt)"; b.textContent = "Download receipt"; b.setAttribute("data-receipt", r.receipt_no);
      b.onclick = () => { if (!receipt.open(r)) { const m = document.createElement("p"); m.className = "msg bad"; m.textContent = "Your browser blocked the receipt window. Allow pop-ups for this site and try again."; b.after(m); } };
      el.after(b);
    }
  };

  // a referral code arrives as ?ref=CODE on any page; it is remembered for 60 days and offered at checkout and on the quote form
  const ref = {
    get() { try { const o = JSON.parse(localStorage.getItem("fk_ref") || "null"); if (o && o.c && Date.now() - o.t < 60 * 864e5) return o.c; } catch (_) {} return ""; },
    set(c) { c = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12); if (c.length < 4) return; try { localStorage.setItem("fk_ref", JSON.stringify({ c, t: Date.now() })); } catch (_) {} }
  };
  try { const q = new URLSearchParams(location.search).get("ref"); if (q) ref.set(q); } catch (_) {}
  const api = { maxQty, ref, receipt, W, esc, kes, waLink, $, db, configured: !!db, svgIcon, iconFor, art, picture, products, card, cart, ev, starsTxt, rateTag, productExtras, priceTxt, onSale, offerNote, cartLines, chrome, openCart, showProduct, wireProducts, payOrder, safe };
  root.WEB = api; if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
