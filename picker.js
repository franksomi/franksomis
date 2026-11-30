/* Franksomi Records – item picker (v54). Turns any <select data-sp> of stock items into a search box with type chips,
   recent and most-used items. The original <select> stays in the page (hidden), so every form keeps reading and
   writing its value exactly as before. Loaded before app.js. */
(() => {
  const KEY = "fk_item_use", MAXR = 8, MAXC = 6, SHOW = 60;
  const norm = s => String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9.]+/g, " ").replace(/\s+/g, " ").trim();
  const esc2 = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const use = () => { try { const x = JSON.parse(localStorage.getItem(KEY) || "{}"); return { r: Array.isArray(x.r) ? x.r : [], c: x.c && typeof x.c === "object" ? x.c : {} }; } catch (_) { return { r: [], c: {} }; } };
  const remember = id => { try { const u = use(); id = String(id); u.r = [id, ...u.r.filter(x => x !== id)].slice(0, 40); u.c[id] = (u.c[id] || 0) + 1; const k = Object.keys(u.c); if (k.length > 200) k.sort((a, b) => u.c[a] - u.c[b]).slice(0, k.length - 200).forEach(z => delete u.c[z]); localStorage.setItem(KEY, JSON.stringify(u)); } catch (_) {} };
  const money = v => v === null || v === undefined || v === "" ? "" : Number(v).toLocaleString("en-KE", { maximumFractionDigits: 2 });
  const nativeValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  let panel = null, active = null;                       // one open panel at a time

  function itemsOf(sel) {
    const st = typeof stockItems !== "undefined" && Array.isArray(stockItems) ? new Map(stockItems.map(i => [String(i.id), i])) : new Map();
    return [...sel.options].filter(o => o.value !== "").map(o => {
      const s = st.get(o.value), code = s ? s.code : "", desc = s ? s.description : o.textContent.trim(), type = s ? (s.stock_type || "") : "";
      return { id: o.value, code, desc, type, onHand: s ? Number(s.on_hand) : null, price: s ? s.selling_price : (o.dataset.price || null), label: s ? `${code} – ${desc}` : o.textContent.trim(), hay: norm(`${code} ${desc} ${type}`), codeN: norm(code) };
    });
  }
  function score(it, toks) {
    let t = 0;
    for (const k of toks) {
      if (it.codeN.startsWith(k) || it.codeN.split(" ").some(w => w.startsWith(k))) t += 0;
      else if (it.hay.split(" ").some(w => w.startsWith(k))) t += 1;
      else if (it.hay.includes(k)) t += 2;
      else return -1;
    }
    return t;
  }
  function closePanel() { if (panel) { panel.remove(); panel = null; } if (active) { active.wrap.classList.remove("open"); active = null; } }
  function place() {
    if (!panel || !active) return; const r = active.inp.getBoundingClientRect(), vh = window.innerHeight, below = vh - r.bottom, h = Math.min(360, Math.max(160, below > 240 ? below - 12 : r.top - 12));
    panel.style.left = Math.max(4, Math.min(r.left, window.innerWidth - Math.min(r.width, window.innerWidth - 8) - 4)) + "px"; panel.style.width = Math.min(Math.max(r.width, 280), window.innerWidth - 8) + "px"; panel.style.maxHeight = h + "px";
    if (below > 240 || below >= r.top) { panel.style.top = r.bottom + 2 + "px"; panel.style.bottom = "auto"; } else { panel.style.bottom = vh - r.top + 2 + "px"; panel.style.top = "auto"; }
  }
  addEventListener("scroll", e => { if (panel && !panel.contains(e.target)) place(); }, true); addEventListener("resize", place);
  document.addEventListener("mousedown", e => { if (active && !active.wrap.contains(e.target) && !(panel && panel.contains(e.target))) { active.revert(); closePanel(); } }, true);

  function enhance(sel) {
    if (!sel || sel.dataset.spDone || sel.tagName !== "SELECT") return; sel.dataset.spDone = "1";
    const wrap = document.createElement("div"); wrap.className = "sp" + (sel.classList.contains("xi") ? " xi" : ""); sel.classList.remove("xi");
    const inp = document.createElement("input"); inp.type = "text"; inp.className = "sp-in"; inp.autocomplete = "off"; inp.spellcheck = false; inp.setAttribute("role", "combobox"); inp.setAttribute("aria-label", sel.getAttribute("aria-label") || "Item"); inp.placeholder = sel.dataset.spPlaceholder || "Search item, code or type…";
    const clr = document.createElement("button"); clr.type = "button"; clr.className = "sp-x"; clr.title = "Clear"; clr.setAttribute("aria-label", "Clear the chosen item"); clr.textContent = "✕";
    sel.parentNode.insertBefore(wrap, sel); wrap.append(inp, clr, sel); sel.classList.add("sp-sel"); sel.tabIndex = -1;
    let typed = false, chip = "", idx = 0, shown = [], list = [];
    const label = () => { const o = sel.selectedOptions[0]; if (!o || o.value === "") return ""; const it = itemsOf(sel).find(x => x.id === o.value); return it ? it.label : o.textContent.trim(); };
    const sync = () => { inp.value = label(); wrap.classList.toggle("has", !!sel.value); typed = false; };
    Object.defineProperty(sel, "value", { configurable: true, get() { return nativeValue.get.call(this); }, set(v) { nativeValue.set.call(this, v); sync(); } });
    sel.addEventListener("change", sync);
    const pick = it => { nativeValue.set.call(sel, it.id); remember(it.id); sync(); closePanel(); sel.dispatchEvent(new Event("change", { bubbles: true })); inp.blur(); };
    const revert = () => { sync(); };
    const render = () => {
      list = itemsOf(sel); const q = typed ? norm(inp.value) : "", toks = q ? q.split(" ") : [];
      const types = {}; list.forEach(i => { if (i.type) types[i.type] = (types[i.type] || 0) + 1; }); const tn = Object.keys(types).sort();
      if (chip && !types[chip]) chip = "";
      let pool = chip ? list.filter(i => i.type === chip) : list, rows = [], head = "";
      if (toks.length) { rows = pool.map(i => [score(i, toks), i]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0] || a[1].codeN.localeCompare(b[1].codeN)).map(x => x[1]); }
      else {
        const u = use(), byId = new Map(pool.map(i => [i.id, i])), rec = u.r.map(id => byId.get(id)).filter(Boolean).slice(0, MAXR), seen = new Set(rec.map(i => i.id));
        const often = Object.keys(u.c).sort((a, b) => u.c[b] - u.c[a]).map(id => byId.get(id)).filter(i => i && !seen.has(i.id)).slice(0, MAXC); often.forEach(i => seen.add(i.id));
        const rest = pool.filter(i => !seen.has(i.id)).sort((a, b) => a.codeN.localeCompare(b.codeN));
        rows = [...rec.map(i => ({ i, h: "Recent" })), ...often.map(i => ({ i, h: "Most used" })), ...rest.map(i => ({ i, h: rec.length || often.length ? "All items" : "" }))].map(x => (x.i.sec = x.h, x.i));
      }
      shown = rows.slice(0, SHOW); idx = Math.min(idx, Math.max(0, shown.length - 1));
      let last = null, body = shown.map((i, n) => { const s = !toks.length && i.sec !== last ? (last = i.sec, i.sec ? `<div class="sp-h">${esc2(i.sec)}</div>` : "") : "";
        const out = i.onHand !== null && i.onHand <= 0;
        return `${s}<div class="sp-r${n === idx ? " on" : ""}${out ? " out" : ""}" role="option" data-n="${n}"><div><b>${esc2(i.code || "")}</b> ${esc2(i.desc)}</div><small>${i.price !== null && i.price !== "" ? "KES " + esc2(money(i.price)) : ""}${i.onHand !== null ? (i.price !== null && i.price !== "" ? " · " : "") + (out ? '<span class="sp-no">none in stock</span>' : esc2(i.onHand) + " in stock") : ""}${i.type ? " · " + esc2(i.type) : ""}</small></div>`; }).join("");
      if (!shown.length) body = `<div class="sp-e">Nothing matches${q ? " “" + esc2(q) + "”" : ""}${chip ? " in " + esc2(chip) : ""}.${chip ? " <a href='#' data-all>Search all types</a>" : ""}</div>`;
      if (rows.length > SHOW) body += `<div class="sp-e">Showing ${SHOW} of ${rows.length}. Keep typing to narrow it down.</div>`;
      const chips = tn.length > 1 ? `<div class="sp-c">${tn.map(t => `<button type="button" class="sp-chip${t === chip ? " on" : ""}" data-t="${esc2(t)}">${esc2(t)} <span>${types[t]}</span></button>`).join("")}</div>` : "";
      if (!panel) { panel = document.createElement("div"); panel.className = "sp-panel"; panel.setAttribute("role", "listbox"); panel.addEventListener("mousedown", e => e.preventDefault());
        panel.addEventListener("click", e => { const c = e.target.closest("[data-t]"), r = e.target.closest("[data-n]"); if (e.target.closest("[data-all]")) { e.preventDefault(); chip = ""; render(); return; }
          if (c) { chip = chip === c.dataset.t ? "" : c.dataset.t; idx = 0; render(); inp.focus(); } else if (r) pick(shown[Number(r.dataset.n)]); });
        (inp.closest("dialog") || document.body).appendChild(panel); }
      panel.innerHTML = chips + `<div class="sp-l">${body}</div>`; wrap.classList.add("open"); place();
      const on = panel.querySelector(".sp-r.on"); if (on) on.scrollIntoView({ block: "nearest" });
    };
    const open = () => { active = { wrap, inp, revert }; if (!panel) idx = 0; render(); };
    inp.addEventListener("focus", () => { open(); inp.select(); });
    inp.addEventListener("click", () => { if (!panel) open(); });
    inp.addEventListener("input", () => { typed = true; idx = 0; if (!panel) open(); else render(); });
    inp.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!panel) { open(); return; } idx = Math.max(0, Math.min(shown.length - 1, idx + (e.key === "ArrowDown" ? 1 : -1))); render(); }
      else if (e.key === "Enter") { if (panel) { e.preventDefault(); if (shown[idx]) pick(shown[idx]); } }
      else if (e.key === "Escape") { if (panel) { e.preventDefault(); e.stopPropagation(); revert(); closePanel(); } }
      else if (e.key === "Tab") { if (panel && typed && shown[idx] && norm(inp.value)) pick(shown[idx]); else { revert(); closePanel(); } }
    });
    clr.addEventListener("click", () => { nativeValue.set.call(sel, ""); sync(); sel.dispatchEvent(new Event("change", { bubbles: true })); inp.focus(); });
    sel.addEventListener("focus", () => inp.focus());
    sync();
  }
  window.spEnhance = root => { (root || document).querySelectorAll("select[data-sp]").forEach(enhance); if (root && root.matches && root.matches("select[data-sp]")) enhance(root); };
  window.spFocus = el => { const i = el && el.querySelector(".sp-in"); (i || (el && el.querySelector("select"))).focus(); };
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches("select[data-sp]")) enhance(n); n.querySelectorAll("select[data-sp]").forEach(enhance); } }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", () => spEnhance());
})();
