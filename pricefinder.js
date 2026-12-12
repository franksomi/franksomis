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
function pfRowsFromCsv(text) {
  const all = pfParseCsv(text); if (all.length < 2) throw new Error("The file has no rows.");
  const head = all[0].map(h => h.trim().toLowerCase()), ix = {}; PF_COLS.forEach(c => { ix[c] = head.indexOf(c); });
  if (ix.shop < 0 || ix.product_name < 0) throw new Error("The first line must have the columns shop and product_name (and normally listed_price, compare_price, in_stock, product_url).");
  if (ix.listed_price < 0 && ix.compare_price < 0) throw new Error("The file needs a listed_price or compare_price column.");
  const out = [];
  for (let r = 1; r < all.length; r++) { const o = {}; PF_COLS.forEach(c => { if (ix[c] >= 0) o[c] = all[r][ix[c]] ?? ""; }); if (o.shop && o.product_name) out.push(o); }
  return out;
}

async function pricesPage() {
  const st = await db.rpc("price_status");
  if (st.error) { $("#view").innerHTML = `<div class="card"><h2>Price finder</h2><p>${esc(st.error.message)}</p></div>`; return; }
  const S = st.data || {}, M = can("prices.manage"), age = S.loaded ? pfDays(S.collected_on) : null, shops = S.loaded ? Object.keys(S.shops || {}).sort() : [];
  const lo = S.loaded ? Number(S.min_price || 50) : 50;
  $("#view").innerHTML = `<h2>Price finder</h2><p style="color:var(--mut);margin-top:0">What other shops charge for the same part. Type the words of the item (every word must match), for example <i>samsung a10 lcd</i>. Your own price and stock show beside the results.</p>
    ${S.loaded ? `<div class="card" style="padding:10px 14px"><b>${Number(S.rows).toLocaleString("en-KE")}</b> products from <b>${shops.length}</b> shops · prices collected <b>${esc(pfDate(S.collected_on))}</b>${age != null ? ` (${age} day${age === 1 ? "" : "s"} ago)` : ""}.${age != null && age > 21 ? ` <span class="tag bad">Old prices: confirm on the shop's page before you rely on them</span>` : ""}${M ? ` <button class="btn sm ghost" id="pfload" style="float:right">Load a new price file</button>` : ""}</div>`
      : `<div class="card"><b>No prices are loaded yet.</b> ${M ? `<button class="btn" id="pfload">Load a price file</button>` : "Ask the owner to load the price file."}</div>`}
    ${S.loaded ? `<form id="pff" class="bar" style="margin-top:10px"><input name="q" placeholder="What are you looking for? e.g. samsung a10 lcd" autocomplete="off" style="flex:1;min-width:220px" autofocus>
      <input name="ex" placeholder="Leave out (one word)" autocomplete="off" style="max-width:170px"><select name="shop"><option value="">All shops</option>${shops.map(s => `<option>${esc(s)}</option>`).join("")}</select>
      <label style="white-space:nowrap"><input type="checkbox" name="stock" style="width:auto"> In stock only</label><label style="white-space:nowrap" title="Prices under KES ${lo} are usually placeholders"><input type="checkbox" name="low" style="width:auto"> Include prices under KES ${lo}</label></form>
      <div id="pfout"><p style="color:var(--mut)">Type at least one word.</p></div>` : ""}`;
  if ($("#pfload")) $("#pfload").onclick = pfImportDialog;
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

function pfImportDialog() {
  const f = $("#dlgForm"), dlg = $("#dlg"); f.oninput = f.onchange = f.onclick = null;
  f.innerHTML = `<h2>Load a price file</h2><p style="margin-top:0;color:var(--mut)">Choose the CSV price file (columns such as shop, product_name, brand, category, listed_price, compare_price, in_stock, product_url). The new list <b>replaces</b> the old one only when the whole file has loaded; if anything goes wrong the current list stays.</p>
    <div class="grid"><label class="full">Price file (.csv)<input type="file" name="file" accept=".csv,text/csv"></label><label class="full">Note (optional)<input name="note" placeholder="e.g. collected from 10 shops"></label></div>
    <div id="pfi" class="box" style="margin-top:10px" hidden></div><progress id="pfp" max="100" value="0" style="width:100%;display:none"></progress>
    <div class="bar" style="margin-top:14px"><button class="btn" value="go" disabled>Load it</button><button class="btn ghost" value="cancel" formnovalidate>Close</button></div>`;
  let rows = null; const el = f.elements, info = $("#pfi"), bar = $("#pfp"), go = f.querySelector("[value=go]"); let busy = false;
  el.file.onchange = async () => {
    rows = null; go.disabled = true; info.hidden = false; info.textContent = "Reading the file…";
    try {
      const file = el.file.files[0]; if (!file) { info.hidden = true; return; }
      rows = pfRowsFromCsv(await file.text()); const by = {}; rows.forEach(r => by[r.shop] = (by[r.shop] || 0) + 1);
      info.innerHTML = `<b>${rows.length.toLocaleString("en-KE")}</b> products from <b>${Object.keys(by).length}</b> shops: ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([s, n]) => esc(s) + " " + n.toLocaleString("en-KE")).join(", ")}.`; go.disabled = false;
    } catch (e) { info.innerHTML = `<span class="tag bad">${esc(e.message || "Could not read the file")}</span>`; }
  };
  f.onsubmit = async e => {
    const act = e.submitter && e.submitter.value; if (act === "cancel" || !act) { if (busy) { e.preventDefault(); toast("Please wait until it finishes."); } return; }
    e.preventDefault(); if (!rows || busy) return; busy = true; go.disabled = true; bar.style.display = "block"; bar.value = 0;
    const start = await db.rpc("price_import_start", { p_note: el.note.value.trim() || null, p_collected: null });
    if (start.error) { busy = false; go.disabled = false; return toast(start.error.message); }
    const id = start.data, CH = 1500;
    for (let i = 0; i < rows.length; i += CH) {
      const r = await db.rpc("price_import_rows", { p_import: id, p_rows: rows.slice(i, i + CH) });
      if (r.error) { await db.rpc("price_import_cancel", { p_import: id }); busy = false; go.disabled = false; bar.style.display = "none"; info.innerHTML = `<span class="tag bad">Stopped: ${esc(r.error.message)}</span> The current list was not changed.`; return; }
      bar.value = Math.round(Math.min(i + CH, rows.length) / rows.length * 95); info.textContent = `Loading… ${Math.min(i + CH, rows.length).toLocaleString("en-KE")} of ${rows.length.toLocaleString("en-KE")}`;
    }
    let c = await db.rpc("price_import_commit", { p_import: id, p_force: false });
    if (c.error && /less than half/.test(c.error.message)) { if (confirm(c.error.message + "\n\nLoad it anyway and replace the current list?")) c = await db.rpc("price_import_commit", { p_import: id, p_force: true }); else { await db.rpc("price_import_cancel", { p_import: id }); busy = false; go.disabled = false; bar.style.display = "none"; info.textContent = "Cancelled. The current list was not changed."; return; } }
    busy = false; bar.style.display = "none";
    if (c.error) { await db.rpc("price_import_cancel", { p_import: id }); go.disabled = false; info.innerHTML = `<span class="tag bad">${esc(c.error.message)}</span> The current list was not changed.`; return; }
    dlg.close(); toast("Price list loaded: " + Number(c.data.rows).toLocaleString("en-KE") + " products"); route();
  };
  dlg.showModal();
}
HR_PAGES.prices = pricesPage;
