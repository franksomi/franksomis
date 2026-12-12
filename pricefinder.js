/* Franksomi Records – Price finder (v57). Other shops' prices, with your own price and stock beside them. Loaded after payroll.js, before app.js. */
window.HR_PAGES = window.HR_PAGES || {};
const pfDays = d => { if (!d) return null; const t = new Date(); t.setHours(0, 0, 0, 0); const x = new Date(String(d).slice(0, 10) + "T00:00:00"); return Math.round((t.getTime() - x.getTime()) / 864e5); };
const pfDate = d => d ? new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "";
const pfSafe = u => /^https?:\/\//i.test(String(u || "")) ? String(u) : "";
let PF_SEQ = 0;

// a small CSV reader (quoted fields, commas and line breaks inside quotes, "" for a quote)
function pfParseCsv(text) {
  const rows = []; let row = [], f = "", q = false, i = 0; const n = text.length;
  if (text.charCodeAt(0) === 0xFEFF) i = 1;
  for (; i < n; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); f = ""; if (row.length > 1 || row[0] !== "") rows.push(row); row = []; }
    else f += c;
  }
  if (f !== "" || row.length) { row.push(f); if (row.length > 1 || row[0] !== "") rows.push(row); }
  return rows;
}
const PF_COLS = ["shop", "product_name", "brand", "category", "listed_price", "compare_price", "was_price", "in_stock", "price_ok", "note", "sku", "product_url", "image_url", "collected_on"];
// other people's price files name their columns differently ("Name", "Price (KSh)", "In Stock", "Product URL"): map the common ones
const PF_ALIAS = { shop: ["shop", "store", "seller", "supplier", "vendor"], product_name: ["productname", "name", "product", "title", "item", "itemname", "description"], brand: ["brand", "make", "manufacturer"], category: ["category", "type", "producttype"],
  listed_price: ["listedprice", "price", "pricekes", "priceksh", "pricekshs", "sellingprice", "currentprice", "saleprice"], compare_price: ["compareprice"], was_price: ["wasprice", "oldprice", "regularprice", "originalprice"],
  in_stock: ["instock", "stock", "availability", "available", "stockstatus"], price_ok: ["priceok"], note: ["note", "notes"], sku: ["sku", "code", "modelnumber", "model", "partnumber"],
  product_url: ["producturl", "url", "link", "productlink", "pageurl"], image_url: ["imageurl", "image", "imagelink", "picture", "photo"], collected_on: ["collectedon", "collecteddate", "date"] };
const pfNorm = h => String(h || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const pfNum = v => { const t = String(v ?? "").replace(/[, ]/g, "").replace(/^(ksh?s?\.?|kes)/i, "").replace(/[^0-9.]/g, ""); return t && /^\d+(\.\d+)?$/.test(t) ? t : ""; };
const pfStock = v => { const t = String(v ?? "").trim().toLowerCase(); return /^(yes|y|true|1|in stock|instock|available)$/.test(t) ? "Yes" : /^(no|n|false|0|out of stock|outofstock|sold out|unavailable)$/.test(t) ? "No" : ""; };
const pfToday = () => { const d = new Date(Date.now() + 3 * 3600e3); return d.toISOString().slice(0, 10); };   // Nairobi date
function pfRowsFromCsv(text, shopName) {
  const all = pfParseCsv(text); if (all.length < 2) throw new Error("The file has no rows.");
  const head = all[0].map(pfNorm), ix = {}, used = new Set();
  PF_COLS.forEach(c => { const k = PF_ALIAS[c].find(a => head.includes(a) && !used.has(head.indexOf(a))); ix[c] = k ? head.indexOf(k) : -1; if (ix[c] >= 0) used.add(ix[c]); });
  if (ix.product_name < 0) throw new Error("The first line must have a column for the product name (product_name, or Name) and one for the price (listed_price, or Price).");
  if (ix.listed_price < 0 && ix.compare_price < 0) throw new Error("The file needs a price column (listed_price or Price).");
  const hasShop = ix.shop >= 0, shop = String(shopName || "").trim();
  if (!hasShop && !shop) throw new Error("NEEDSHOP");
  const out = [], today = pfToday();
  for (let r = 1; r < all.length; r++) {
    const o = {}; PF_COLS.forEach(c => { if (ix[c] >= 0) o[c] = all[r][ix[c]] ?? ""; });
    if (!hasShop) o.shop = shop; else if (shop && !String(o.shop || "").trim()) o.shop = shop;
    ["listed_price", "compare_price", "was_price"].forEach(c => { if (c in o) o[c] = pfNum(o[c]); });
    if ("in_stock" in o) o.in_stock = pfStock(o.in_stock); if (!o.collected_on) o.collected_on = today;
    if (o.shop && o.product_name) out.push(o);
  }
  return { rows: out, hasShop, mapped: PF_COLS.filter(c => ix[c] >= 0 && c !== "shop") };
}

async function pricesPage() {
  const st = await db.rpc("price_status");
  if (st.error) { $("#view").innerHTML = `<div class="card"><h2>Price finder</h2><p>${esc(st.error.message)}</p></div>`; return; }
  const S = st.data || {}, M = can("prices.manage"), age = S.loaded ? pfDays(S.collected_on) : null, shops = S.loaded ? Object.keys(S.shops || {}).sort() : [];
  const lo = S.loaded ? Number(S.min_price || 50) : 50;
  $("#view").innerHTML = `<h2>Price finder</h2><p style="color:var(--mut);margin-top:0">What other shops charge for the same part. Type the words of the item (every word must match), for example <i>samsung a10 lcd</i>. Your own price and stock show beside the results.</p>
    ${S.loaded ? `<div class="card" style="padding:10px 14px"><b>${Number(S.rows).toLocaleString("en-KE")}</b> products from <b>${shops.length}</b> shops · oldest prices collected <b>${esc(pfDate(S.collected_on))}</b>${age != null ? ` (${age} day${age === 1 ? "" : "s"} ago)` : ""}.${age != null && age > 21 ? ` <span class="tag bad">Old prices: confirm on the shop's page before you rely on them</span>` : ""}${M ? ` <button class="btn sm ghost" id="pfload" style="float:right">Load prices</button>` : ""}
      <details style="margin-top:6px"><summary style="cursor:pointer;color:var(--mut)">Prices by shop</summary><div style="font-size:13px;margin-top:4px">${shops.map(n => `${esc(n)}: ${Number(S.shops[n]).toLocaleString("en-KE")} products, collected ${esc(pfDate((S.shop_dates || {})[n]) || "(date not given)")}`).join("<br>")}</div></details></div>`
      : `<div class="card"><b>No prices are loaded yet.</b> ${M ? `<button class="btn" id="pfload">Load prices</button>` : "Ask the owner to load the price file."}</div>`}
    ${S.loaded ? `<form id="pff" class="bar" style="margin-top:10px"><input name="q" placeholder="What are you looking for? e.g. samsung a10 lcd" autocomplete="off" style="flex:1;min-width:220px" autofocus>
      <input name="ex" placeholder="Leave out (one word)" autocomplete="off" style="max-width:170px"><select name="shop"><option value="">All shops</option>${shops.map(s => `<option>${esc(s)}</option>`).join("")}</select>
      <label style="white-space:nowrap"><input type="checkbox" name="stock" style="width:auto"> In stock only</label><label style="white-space:nowrap" title="Prices under KES ${lo} are usually placeholders"><input type="checkbox" name="low" style="width:auto"> Include prices under KES ${lo}</label></form>
      <div id="pfout"><p style="color:var(--mut)">Type at least one word.</p></div>` : ""}`;
  if ($("#pfload")) $("#pfload").onclick = () => pfImportDialog(S);
  const f = $("#pff"); if (!f) return;
  let tm = null; const run = () => { clearTimeout(tm); tm = setTimeout(pfSearch, 300); };
  f.oninput = run; f.onchange = run; f.onsubmit = e => { e.preventDefault(); clearTimeout(tm); pfSearch(); };
  async function pfSearch() {
    const words = f.q.value.trim().toLowerCase().split(/\s+/).filter(Boolean), out = $("#pfout"); if (!out) return;
    if (!words.length) { out.innerHTML = `<p style="color:var(--mut)">Type at least one word.</p>`; return; }
    const my = ++PF_SEQ; out.style.opacity = ".5";
    const r = await db.rpc("price_search", { p_words: words, p_exclude: f.ex.value.trim() || null, p_shop: f.shop.value || null, p_stock_only: f.stock.checked, p_include_low: f.low.checked, p_limit: 100 });
    if (my !== PF_SEQ || !out.isConnected) return; out.style.opacity = "";
    if (r.error) { out.innerHTML = `<div class="msg bad">${esc(r.error.message)}</div>`; return; }
    pfShow(out, r.data, words, lo);
  }
}
function pfShow(out, d, words, lo) {
  const own = d.own || [], res = d.results || [], sh = d.shops || [];
  const ownHtml = own.length ? `<div class="card" style="border-left:4px solid var(--blue,#0d6eae);margin:10px 0"><b>Your price and stock</b>
    <div class="wrap"><table><thead><tr><th>Code</th><th>Item</th><th>Your price</th><th>In stock</th>${Number(d.median) > 0 ? `<th>Market median ${kes(d.median)}</th>` : ""}</tr></thead><tbody>${own.map(o => { const diff = Number(d.median) > 0 && Number(o.selling_price) > 0 ? Math.round((Number(o.selling_price) / Number(d.median) - 1) * 100) : null;
      return `<tr><td>${esc(o.code || "")}</td><td>${esc(o.description)}</td><td class="n">${kes(o.selling_price)}</td><td class="n">${Number(o.on_hand)}</td>${Number(d.median) > 0 ? `<td>${diff == null ? "" : diff > 5 ? `<span class="tag bad">${diff}% above</span>` : diff < -5 ? `<span class="tag ok">${-diff}% below</span>` : `<span class="tag">about the same</span>`}</td>` : ""}</tr>`; }).join("")}</tbody></table></div></div>` : "";
  if (!res.length) { out.innerHTML = ownHtml + `<p style="color:var(--mut)">No matches for “${esc(words.join(" "))}”. Try fewer or shorter words.${Number(d.hidden_low) ? ` ${d.hidden_low} very low price${Number(d.hidden_low) === 1 ? " was" : "s were"} hidden (tick “Include prices under KES ${lo}” to see ${Number(d.hidden_low) === 1 ? "it" : "them"}).` : ""}</p>`; return; }
  out.innerHTML = ownHtml + `<div class="cards"><div class="card"><small>Matches</small><b>${Number(d.total).toLocaleString("en-KE")}</b></div><div class="card"><small>Cheapest</small><b>KES ${kes(d.best)}</b></div><div class="card"><small>Median</small><b>KES ${kes(d.median)}</b></div><div class="card"><small>Highest</small><b>KES ${kes(d.highest)}</b></div></div>
    ${Number(d.hidden_low) ? `<p style="color:var(--mut);margin:4px 0">${d.hidden_low} very low price${Number(d.hidden_low) === 1 ? " is" : "s are"} hidden (under KES ${lo}, usually placeholders).</p>` : ""}
    <h3>Cheapest at each shop</h3><div class="cards">${sh.map((s, i) => `<div class="card"><small>#${i + 1} · ${esc(s.shop)}</small><b>KES ${kes(s.compare_price)}</b><div style="font-size:13px">${esc(s.product_name)}</div><small>${Number(s.matches)} match${Number(s.matches) === 1 ? "" : "es"}</small>${pfSafe(s.product_url) ? `<br><a href="${esc(pfSafe(s.product_url))}" target="_blank" rel="noopener noreferrer">Open ↗</a>` : ""}</div>`).join("")}</div>
    <h3>All matches, cheapest first${Number(d.total) > res.length ? ` <small style="font-weight:400;color:var(--mut)">(first ${res.length} of ${Number(d.total).toLocaleString("en-KE")}: add a word to narrow it)</small>` : ""}</h3>
    <div class="wrap"><table><thead><tr><th>Price (KES)</th><th>Item</th><th>Shop</th><th>Brand</th><th>Stock</th><th></th></tr></thead><tbody>${res.map(r => `<tr><td class="n"><b>${kes(r.compare_price)}</b>${Number(r.was_price) > Number(r.compare_price) ? `<br><small style="text-decoration:line-through;color:var(--mut)">${kes(r.was_price)}</small>` : ""}</td>
      <td>${esc(r.product_name)}<br><small style="color:var(--mut)">${esc(r.category || "")}${r.note ? " · " + esc(r.note) : ""}</small></td><td>${esc(r.shop)}</td><td>${esc(r.brand || "")}</td>
      <td>${r.in_stock === "Yes" ? `<span class="tag ok">In stock</span>` : r.in_stock === "No" ? `<span class="tag bad">Out</span>` : `<small style="color:var(--mut)">not stated</small>`}</td>
      <td>${pfSafe(r.product_url) ? `<a href="${esc(pfSafe(r.product_url))}" target="_blank" rel="noopener noreferrer">Open ↗</a>` : ""}</td></tr>`).join("")}</tbody></table></div>
    <p style="color:var(--mut);font-size:13px">Prices come from the shops' own websites on the day they were collected. Some shops list prices without VAT (Secom World is shown with 16% added). Always confirm on the shop's page before buying.</p>`;
}

function pfImportDialog(S) {
  S = S || {}; const f = $("#dlgForm"), dlg = $("#dlg"); f.oninput = f.onchange = f.onclick = null;
  f.innerHTML = `<h2>Load prices</h2><p style="margin-top:0;color:var(--mut)">Choose a CSV price file. It can be your full list, or one shop's file (for example Oraimo). Common column names are understood: Name or product_name, Price or listed_price, In Stock, SKU, Brand, Category, Product URL, Image URL.</p>
    <div class="grid"><label class="full">Price file (.csv)<input type="file" name="file" accept=".csv,text/csv"></label>
    <label class="full" id="pfshop" hidden>Which shop are these prices from?<input name="shop" autocomplete="off" placeholder="e.g. Oraimo"><small>The file has no shop column, so every row is given this shop name.</small></label>
    <fieldset class="full" style="border:1px solid var(--line,#ddd);border-radius:8px;padding:8px 12px"><legend>How to load it</legend>
      <label style="display:flex;gap:8px;align-items:flex-start;font-weight:400"><input type="radio" name="mode" value="merge" style="width:auto;margin-top:4px" checked><span><b>Add to the list</b>: only the shops in this file are replaced; every other shop stays.</span></label>
      <label style="display:flex;gap:8px;align-items:flex-start;font-weight:400"><input type="radio" name="mode" value="replace" style="width:auto;margin-top:4px"><span><b>Replace the whole list</b>: use this for a complete new file of all shops.</span></label></fieldset>
    <label class="full">Note (optional)<input name="note" placeholder="e.g. Oraimo official shop"></label></div>
    <div id="pfi" class="box" style="margin-top:10px" hidden></div><progress id="pfp" max="100" value="0" style="width:100%;display:none"></progress>
    <div class="bar" style="margin-top:14px"><button class="btn" value="go" disabled>Load it</button><button class="btn ghost" value="cancel" formnovalidate>Close</button></div>`;
  let text = null, rows = null, busy = false; const el = f.elements, info = $("#pfi"), bar = $("#pfp"), go = f.querySelector("[value=go]");
  if (!S.loaded) { el.mode.forEach(r => { r.disabled = true; }); el.mode.forEach(r => { r.checked = r.value === "replace"; }); }
  const parse = () => {
    rows = null; go.disabled = true; if (text == null) return; info.hidden = false;
    try {
      const r = pfRowsFromCsv(text, el.shop.value); rows = r.rows; $("#pfshop").hidden = r.hasShop; const by = {}; rows.forEach(x => by[x.shop] = (by[x.shop] || 0) + 1);
      const nshop = Object.keys(by).length; if (S.loaded && !el.mode.disabled && !f.dataset.touched) el.mode.forEach(m => { m.checked = m.value === (nshop >= 5 ? "replace" : "merge"); });
      const skipped = rows.filter(x => !x.listed_price && !x.compare_price).length;
      info.innerHTML = `<b>${rows.length.toLocaleString("en-KE")}</b> products from <b>${nshop}</b> shop${nshop === 1 ? "" : "s"}: ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([s, n]) => esc(s) + " " + n.toLocaleString("en-KE")).join(", ")}.${skipped ? ` <span class="tag">${skipped} without a price will be left out of searches</span>` : ""}`; go.disabled = !rows.length;
    } catch (e) {
      if (e.message === "NEEDSHOP") { $("#pfshop").hidden = false; info.innerHTML = `Type the shop's name above, then the file can be loaded.`; }
      else info.innerHTML = `<span class="tag bad">${esc(e.message || "Could not read the file")}</span>`;
    }
  };
  el.file.onchange = async () => { text = null; info.hidden = false; info.textContent = "Reading the file…"; try { const file = el.file.files[0]; if (!file) { info.hidden = true; return; } text = await file.text(); if (!el.shop.value) { const base = file.name.replace(/\.csv$/i, "").replace(/[_-]+/g, " ").replace(/\b(kenya|products|prices|price|list|export)\b/gi, "").replace(/\s+/g, " ").trim(); if (base && !/^price finder/i.test(base)) el.shop.value = base.replace(/\b\w/g, c => c.toUpperCase()); } parse(); } catch (e) { info.innerHTML = `<span class="tag bad">${esc(e.message || "Could not read the file")}</span>`; } };
  el.shop.oninput = () => parse(); el.mode.forEach(m => { m.onchange = () => { f.dataset.touched = "1"; }; });
  f.onsubmit = async e => {
    const act = e.submitter && e.submitter.value; if (act === "cancel" || !act) { if (busy) { e.preventDefault(); toast("Please wait until it finishes."); } return; }
    e.preventDefault(); if (!rows || busy) return; busy = true; go.disabled = true; bar.style.display = "block"; bar.value = 0;
    const mode = (el.mode.value === "merge" && S.loaded) ? "merge" : "replace";
    const start = await db.rpc("price_import_start", { p_note: el.note.value.trim() || null, p_collected: null });
    if (start.error) { busy = false; go.disabled = false; return toast(start.error.message); }
    const id = start.data, CH = 1500;
    for (let i = 0; i < rows.length; i += CH) {
      const r = await db.rpc("price_import_rows", { p_import: id, p_rows: rows.slice(i, i + CH) });
      if (r.error) { await db.rpc("price_import_cancel", { p_import: id }); busy = false; go.disabled = false; bar.style.display = "none"; info.innerHTML = `<span class="tag bad">Stopped: ${esc(r.error.message)}</span> The current list was not changed.`; return; }
      bar.value = Math.round(Math.min(i + CH, rows.length) / rows.length * 95); info.textContent = `Loading… ${Math.min(i + CH, rows.length).toLocaleString("en-KE")} of ${rows.length.toLocaleString("en-KE")}`;
    }
    let c = await db.rpc("price_import_commit", { p_import: id, p_force: false, p_mode: mode });
    if (c.error && /less than half/.test(c.error.message)) { if (confirm(c.error.message + "\n\nLoad it anyway?")) c = await db.rpc("price_import_commit", { p_import: id, p_force: true, p_mode: mode }); else { await db.rpc("price_import_cancel", { p_import: id }); busy = false; go.disabled = false; bar.style.display = "none"; info.textContent = "Cancelled. The current list was not changed."; return; } }
    busy = false; bar.style.display = "none";
    if (c.error) { await db.rpc("price_import_cancel", { p_import: id }); go.disabled = false; info.innerHTML = `<span class="tag bad">${esc(c.error.message)}</span> The current list was not changed.`; return; }
    dlg.close(); toast(mode === "merge" ? `Added ${Number(c.data.rows).toLocaleString("en-KE")} products. The list now has ${Number(c.data.total).toLocaleString("en-KE")}.` : "Price list loaded: " + Number(c.data.rows).toLocaleString("en-KE") + " products"); route();
  };
  dlg.showModal();
}
HR_PAGES.prices = pricesPage;
