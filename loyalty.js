/* Franksomi Records – loyalty points and referral agents (v35). Loaded before app.js. */
const LY_PHONE = p => { const d = String(p || "").replace(/\D/g, ""); return /^(254|0)?[17]\d{8}$/.test(d) ? "254" + d.slice(-9) : ""; };
const lyShow = p => p ? "0" + p.slice(3, 6) + " " + p.slice(6, 9) + " " + p.slice(9) : "";
const lyMsg = e => (e && e.message) || "Something went wrong";

// ---------- Loyalty points ----------
async function loyaltyPage() {
  const st = (await db.rpc("loyalty_settings")).data || {}, rows = (await db.from("loyalty_members_v").select("*").order("last_at", { ascending: false, nullsFirst: false }).limit(2000)).data || [];
  const val = Number(st.value_kes || 1), live = rows.reduce((s, r) => s + Number(r.balance), 0);
  $("#view").innerHTML = `<h2>Loyalty points</h2>
    <p style="color:var(--mut);margin-top:0">${st.on ? `Customers earn <b>1 point for every KES ${kes(st.earn_kes)}</b> they pay, once a sale, shop order, repair or job is complete and fully paid (it needs the customer's mobile number). The points show on their receipt. Each point is worth <b>KES ${kes(val)}</b> off; at least <b>${st.min_points}</b> points are needed to redeem.` : `<b>Loyalty points are switched off.</b>`}</p>
    <div class="cards"><div class="card"><small>Members</small><b>${rows.length}</b></div><div class="card"><small>Points held</small><b>${live.toLocaleString("en-KE")}</b></div><div class="card"><small>Worth (what you owe in discounts)</small><b>KES ${kes(live * val)}</b></div></div>
    <div class="bar"><input id="lq" placeholder="Search name or phone" style="max-width:260px"><button class="btn" id="la">+ Award points for a sale</button><button class="btn ghost" id="lm">+ Add member</button>${can("loyalty.manage") ? `<button class="btn ghost" id="ls">Loyalty rules</button>` : ""}</div>
    <div class="wrap"><table><thead><tr><th>Customer</th><th>Phone</th><th class="n">Points</th><th class="n">Worth KES</th><th class="n">Earned</th><th class="n">Redeemed</th><th>Last</th><th></th></tr></thead><tbody id="tb">
    ${rows.map((r, i) => `<tr><td>${esc(r.name || "")}</td><td>${esc(lyShow(r.phone))}</td><td class="n"><b>${r.balance}</b></td><td class="n">${kes(r.balance * val)}</td><td class="n">${r.earned}</td><td class="n">${r.redeemed}</td><td>${esc(String(r.last_at || "").slice(0, 10))}</td>
    <td style="white-space:nowrap"><button class="btn sm" data-rd="${i}" ${r.balance >= st.min_points && st.on ? "" : "disabled"}>Redeem</button> <button class="btn sm ghost" data-hi="${i}">History</button>${can("loyalty.manage") ? ` <button class="btn sm ghost" data-ad="${i}">Correct</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="8">No members yet. They are added when a customer with a mobile number pays, or press Add member.</td></tr>`}</tbody></table></div>`;
  $("#lq").oninput = e => { const t = e.target.value.toLowerCase().replace(/\s/g, ""); document.querySelectorAll("#tb tr").forEach(tr => tr.hidden = !tr.textContent.toLowerCase().replace(/\s/g, "").includes(t)); };
  $("#la").onclick = () => lyAward(); $("#lm").onclick = () => lyMember();
  if ($("#ls")) $("#ls").onclick = () => lyRules(st);
  $("#tb").onclick = e => { const b = e.target.closest("button"); if (!b) return; const r = rows[b.dataset.rd ?? b.dataset.hi ?? b.dataset.ad];
    if (b.dataset.rd) lyRedeem(r, st); else if (b.dataset.hi) lyHistory(r); else if (b.dataset.ad) lyAdjust(r); };
}
function lyAward() {
  const f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null;
  f.innerHTML = `<h2>Award points for a sale</h2><p style="margin-top:0;color:var(--mut)">Use this for walk-in sales. Orders, repairs and jobs award points by themselves.</p><div class="grid">
    <label>Customer phone<input name="phone" required inputmode="tel" placeholder="07XX XXX XXX"></label><label>Name<input name="name"></label>
    <label>Amount the customer paid (KES)<input name="amt" type="number" min="1" step="any" required></label><label>Note (sale / receipt number)<input name="ref" maxlength="60"></label></div>
    <p id="lmsg" class="msg"></p><div class="bar"><button class="btn" value="save">Award points</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.onsubmit = async e => { if (e.submitter.value !== "save") return; e.preventDefault();
    const x = await db.rpc("loyalty_award", { p_phone: f.elements.phone.value, p_name: f.elements.name.value, p_amount: Number(f.elements.amt.value), p_ref: f.elements.ref.value });
    if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; }
    $("#dlg").close(); toast(`${x.data.points} points awarded. Balance ${x.data.balance}`); loyaltyPage(); };
  $("#dlg").showModal();
}
function lyMember() {
  const f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null;
  f.innerHTML = `<h2>Add a loyalty member</h2><div class="grid"><label>Phone<input name="phone" required inputmode="tel" placeholder="07XX XXX XXX"></label><label>Name<input name="name"></label><label class="full">Note<input name="note"></label></div>
    <p id="lmsg" class="msg"></p><div class="bar"><button class="btn" value="save">Save</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.onsubmit = async e => { if (e.submitter.value !== "save") return; e.preventDefault();
    const x = await db.rpc("loyalty_member_save", { p_phone: f.elements.phone.value, p_name: f.elements.name.value, p_note: f.elements.note.value });
    if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } $("#dlg").close(); toast("Saved"); loyaltyPage(); };
  $("#dlg").showModal();
}
function lyRules(st) {
  const f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null;
  f.innerHTML = `<h2>Loyalty rules</h2><div class="grid"><label class="full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="on" ${st.on ? "checked" : ""} style="width:auto"> Loyalty points are on</label>
    <label>Customer spends KES … to earn 1 point<input name="earn" type="number" min="1" step="any" value="${Number(st.earn_kes)}"></label><label>1 point is worth KES …<input name="val" type="number" min="0.01" step="any" value="${Number(st.value_kes)}"></label>
    <label>Least points that can be redeemed<input name="min" type="number" min="0" step="1" value="${Number(st.min_points)}"></label></div>
    <p style="color:var(--mut)">Changes apply to new points. Points already earned keep their value at the time they are redeemed using the rule in force then.</p><p id="lmsg" class="msg"></p>
    <div class="bar"><button class="btn" value="save">Save rules</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.onsubmit = async e => { if (e.submitter.value !== "save") return; e.preventDefault();
    const x = await db.rpc("loyalty_settings_set", { p: { on: f.elements.on.checked, earn_kes: String(f.elements.earn.value), value_kes: String(f.elements.val.value), min_points: String(f.elements.min.value) } });
    if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } $("#dlg").close(); toast("Rules saved"); loyaltyPage(); };
  $("#dlg").showModal();
}
function lyRedeem(r, st) {
  const f = $("#dlgForm"), val = Number(st.value_kes || 1); f.onsubmit = f.oninput = f.onclick = null;
  f.innerHTML = `<h2>Redeem points – ${esc(r.name || lyShow(r.phone))}</h2><p style="margin-top:0">${r.balance} points (worth KES ${kes(r.balance * val)}).</p><div class="grid">
    <label>Points to redeem<input name="pts" type="number" min="${st.min_points}" max="${r.balance}" step="1" value="${r.balance}" required></label><label>Used on (sale / receipt, optional)<input name="ref" maxlength="60"></label></div>
    <p id="lval" style="font-weight:600"></p><p id="lmsg" class="msg"></p><div class="bar"><button class="btn" value="save">Redeem</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  const upd = () => { $("#lval").textContent = "Give the customer a discount of KES " + kes((Number(f.elements.pts.value) || 0) * val); }; f.oninput = upd; upd();
  f.onsubmit = async e => { if (e.submitter.value !== "save") return; e.preventDefault();
    const x = await db.rpc("loyalty_redeem", { p_phone: r.phone, p_points: Number(f.elements.pts.value), p_ref: f.elements.ref.value });
    if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; }
    const d = x.data; $("#dlg").close(); toast(`${d.voucher}: discount KES ${kes(d.value_kes)}. ${d.balance} points left`);
    printHtml(head("LOYALTY VOUCHER", d.voucher) + `<p><b>${esc(r.name || "Customer")}</b> · ${esc(lyShow(r.phone))}</p><p style="font-size:22px"><b>KES ${kes(d.value_kes)}</b> discount for ${d.points} points</p><p>Points left: ${d.balance}. Give this discount on the customer's purchase${f.elements.ref.value ? " (" + esc(f.elements.ref.value) + ")" : ""}. Date: ${iso(new Date())}.</p>`, d.voucher + " Loyalty voucher.pdf");
    loyaltyPage(); };
  $("#dlg").showModal();
}
async function lyHistory(r) {
  const q = await db.from("loyalty_ledger").select("*").eq("phone", r.phone).order("id", { ascending: false }).limit(200), rows = q.data || [], f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null;
  const done = new Set(rows.filter(x => x.reverses).map(x => x.reverses));
  f.innerHTML = `<h2>Points history – ${esc(r.name || lyShow(r.phone))}</h2><p style="margin-top:0">Balance ${r.balance} points.</p><div class="wrap"><table><thead><tr><th>Date</th><th>What</th><th class="n">Points</th><th class="n">KES</th><th>Note</th><th></th></tr></thead><tbody>
    ${rows.map(x => `<tr><td>${esc(String(x.at).slice(0, 10))}</td><td>${esc({ earn: "Earned", redeem: "Redeemed", adjust: "Correction", reverse: "Reversed" }[x.kind])}${x.ref ? " · " + esc(x.ref) : ""}</td><td class="n">${x.points > 0 ? "+" : ""}${x.points}</td><td class="n">${kes(x.value_kes)}</td><td>${esc(x.note || "")}</td>
    <td>${can("loyalty.manage") && ["earn", "redeem"].includes(x.kind) && !done.has(x.id) ? `<button type="button" class="btn sm ghost" data-rv="${x.id}">Reverse</button>` : ""}</td></tr>`).join("")}</tbody></table></div>
    <div class="bar" style="margin-top:12px"><button class="btn ghost" value="cancel" formnovalidate>Close</button></div>`;
  f.onclick = async e => { const b = e.target.closest("[data-rv]"); if (!b) return; if (!confirm("Reverse this entry? The points go back the way they were.")) return;
    const x = await db.rpc("loyalty_reverse", { p_id: Number(b.dataset.rv), p_note: null }); if (x.error) return toast(lyMsg(x.error)); $("#dlg").close(); toast("Reversed"); loyaltyPage(); };
  $("#dlg").showModal();
}
function lyAdjust(r) {
  const f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null;
  f.innerHTML = `<h2>Correct points – ${esc(r.name || lyShow(r.phone))}</h2><p style="margin-top:0">Now ${r.balance} points.</p><div class="grid"><label>Points to add (use a minus to take off)<input name="pts" type="number" step="1" required></label><label>Why<input name="why" required></label></div>
    <p id="lmsg" class="msg"></p><div class="bar"><button class="btn" value="save">Save</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.onsubmit = async e => { if (e.submitter.value !== "save") return; e.preventDefault();
    const x = await db.rpc("loyalty_adjust", { p_phone: r.phone, p_points: Number(f.elements.pts.value), p_note: f.elements.why.value });
    if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } $("#dlg").close(); toast("Balance now " + x.data.balance); loyaltyPage(); };
  $("#dlg").showModal();
}

// ---------- Referral agents ----------
const agRule = a => a.mode === "percent" ? `${Number(a.rate)}% of sales` : a.mode === "profit" ? `${Number(a.rate)}% of profit` : `Tiered on ${a.basis}: ` + (a.tiers || []).map(t => `from ${kes(t.from)} → ${Number(t.rate)}%`).join(", ");
async function agentsPage() {
  const rows = (await db.from("agents_v").select("*").order("name")).data || [], st = (await db.rpc("loyalty_settings")).data || {}, M = can("agents.manage"), tx = (await db.rpc("agent_tax")).data || { on: false, rate: 5, min: 0 }, pol = (await db.rpc("agent_policy")).data || { approval: false, level_days: 90, levels: [] };
  const owed = rows.reduce((s, a) => s + Number(a.owed), 0);
  $("#view").innerHTML = `<h2>Referral agents</h2><p style="color:var(--mut);margin-top:0">Agents bring customers. The agent earns commission by the agent's rule when a sale, shop order, repair or job that came with the agent's referral code (or from a customer the agent referred) is complete and fully paid. ${Number(st.agent_window_months) ? `A referral earns for <b>${st.agent_window_months} months</b>.` : "A referral earns for ever."}</p>
    <div class="cards"><div class="card"><small>Agents</small><b>${rows.filter(a => a.active).length}</b></div><div class="card"><small>Commission owed</small><b>KES ${kes(owed)}</b></div><div class="card"><small>Paid so far</small><b>KES ${kes(rows.reduce((s, a) => s + Number(a.paid), 0))}</b></div></div>
    ${M ? `<div class="bar"><button class="btn" id="an">+ New agent</button><button class="btn ghost" id="aw">Referral period</button><button class="btn ghost" id="at">Withholding tax: ${tx.on ? tx.rate + "%" : "off"}</button><button class="btn ghost" id="ar">Approval and levels</button><button class="btn" id="ap2">Pay run and tax</button></div>` : ""}
    <div class="wrap"><table><thead><tr><th>Referral code</th><th>Agent</th><th>Commission rule</th><th class="n">Customers</th><th class="n">Sales</th><th class="n">Owed</th><th class="n">Paid</th><th></th></tr></thead><tbody id="tb">
    ${rows.map((a, i) => `<tr><td><b>${esc(a.ref_code)}</b><br><small>${esc(a.code)}</small></td><td>${esc(a.name)}${a.active ? "" : ' <span class="tag bad">Off</span>'}${a.level ? ` <span class="tag">${esc(a.level)}</span>` : ""}${Number(a.open_queries) ? ` <span class="tag bad">${a.open_queries} query</span>` : ""}${Number(a.awaiting) ? ` <span class="tag">${kes(a.awaiting)} to approve</span>` : ""}<br><small>${esc(lyShow(a.phone || ""))}</small></td><td>${esc(agRule(a))}</td><td class="n">${a.customers}</td><td class="n">${kes(a.sales)}</td><td class="n"><b>${kes(a.owed)}</b></td><td class="n">${kes(a.paid)}</td>
    <td style="white-space:nowrap"><button class="btn sm ghost" data-sh="${i}">Share code</button> <button class="btn sm ghost" data-cu="${i}">Customers</button> <button class="btn sm ghost" data-co="${i}">Commission</button>${M ? ` <button class="btn sm ghost" data-ed="${i}">Edit</button> <button class="btn sm ghost" data-pr="${i}" title="Let this agent look up selling prices on the agent page">Prices: ${a.can_check_prices ? "on" : "off"}</button> <button class="btn sm ghost" data-lg="${i}" title="Send the agent a temporary password so they can sign in on the agent page with their phone number">${a.has_login ? "Reset login" : "Issue login"}</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="8">No agents yet.</td></tr>`}</tbody></table></div>`;
  if ($("#an")) $("#an").onclick = () => agForm(null); if ($("#aw")) $("#aw").onclick = () => agWindow(st); if ($("#at")) $("#at").onclick = () => agTax(tx); if ($("#ar")) $("#ar").onclick = () => agPolicy(pol); if ($("#ap2")) $("#ap2").onclick = () => agentPayoutsPage();
  $("#tb").onclick = e => { const b = e.target.closest("button"); if (!b) return; const a = rows[b.dataset.sh ?? b.dataset.cu ?? b.dataset.co ?? b.dataset.ed ?? b.dataset.pr ?? b.dataset.lg]; if (b.dataset.lg) return agLogin(a); if (b.dataset.pr) { db.rpc("agent_set_prices", { p_id: a.id, p_on: !a.can_check_prices }).then(x => { if (x.error) toast(lyMsg(x.error)); else { toast(a.can_check_prices ? "Price check switched off for " + a.name : a.name + " can now check prices"); agentsPage(); } }); return; } if (b.dataset.sh) agShare(a); else if (b.dataset.cu) agCustomers(a); else if (b.dataset.co) agCommission(a); else if (b.dataset.ed) agForm(a); };
}
// the agent's referral code, link and a ready message to send; a card to print or hand over; change the code
function agShare(a) {
  const f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null; const M = can("agents.manage");
  const base = (window.APP_CONFIG && APP_CONFIG.SITE_URL ? APP_CONFIG.SITE_URL : "https://" + SHOP.web + "/").replace(/\/?$/, "/"), link = base + "shop.html?ref=" + encodeURIComponent(a.ref_code), stmt = base + "agent.html";
  const msg = `Hello! Use my Franksomi referral code ${a.ref_code} when you buy, book a repair or ask for an installation. Shop and order online: ${link}  ·  Call ${SHOP.phone}.`;
  f.innerHTML = `<h2>Referral code for ${esc(a.name)}</h2><p style="font-size:1.6em;margin:6px 0"><b style="letter-spacing:.08em">${esc(a.ref_code)}</b></p>
    <p style="color:var(--mut)">A customer gives this code when they buy, book a repair or start a job. Staff type it on the sale, repair or job; online customers type it at checkout, or arrive by the link below (it is remembered for 60 days).</p>
    <label>Link to share<input readonly id="shl" value="${esc(link)}"></label><label>Message to send<textarea readonly id="shm" rows="3">${esc(msg)}</textarea></label>
    <p style="color:var(--mut)"><small>The agent can see their own leads and commission at <b>${esc(stmt)}</b> with the code and phone number registered for them.</small></p>
    <div class="bar"><button type="button" class="btn" id="shc">Copy message</button><a class="btn ghost" id="shw" target="_blank" rel="noopener" href="https://wa.me/${esc(a.phone || "")}?text=${encodeURIComponent(msg)}">Send on WhatsApp</a><button type="button" class="btn ghost" id="shp">Print agent card</button>${M ? '<button type="button" class="btn ghost" id="shx">Change code</button>' : ""}<button class="btn ghost" value="cancel" formnovalidate>Close</button></div><p id="lmsg" class="msg"></p>`;
  f.onclick = async e => {
    if (e.target.id === "shc") { try { await navigator.clipboard.writeText(msg); toast("Copied"); } catch (_) { $("#shm").select(); toast("Press Ctrl+C to copy"); } }
    if (e.target.id === "shp") printHtml(head("REFERRAL AGENT CARD", a.code) + kv([["Agent", a.name], ["Referral code", a.ref_code], ["How it works", "Give this code when you buy, book a repair or start an installation. Online: shop.html?ref=" + a.ref_code], ["Your statement", stmt], ["Contact", SHOP.phone + " · " + SHOP.email]]) + `<p style="font-size:28px;text-align:center;margin:18px 0"><b style="letter-spacing:.1em">${esc(a.ref_code)}</b></p>`, a.ref_code + " agent card.pdf");
    if (e.target.id === "shx") { const c = prompt("New referral code (4 to 12 letters or numbers):", a.ref_code); if (!c) return; const x = await db.rpc("agent_set_code", { p_id: a.id, p_code: c }); if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } $("#dlg").close(); toast("Code is now " + x.data.code); agentsPage(); }
  };
  $("#dlg").showModal();
}
function agWindow(st) {
  const f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null;
  f.innerHTML = `<h2>Referral period</h2><label>How many months does a referred customer earn commission for? (0 = for ever)<input name="m" type="number" min="0" step="1" value="${Number(st.agent_window_months)}"></label><p id="lmsg" class="msg"></p>
    <div class="bar"><button class="btn" value="save">Save</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.onsubmit = async e => { if (e.submitter.value !== "save") return; e.preventDefault(); const x = await db.rpc("loyalty_settings_set", { p: { agent_window_months: String(f.elements.m.value) } });
    if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } $("#dlg").close(); toast("Saved"); agentsPage(); };
  $("#dlg").showModal();
}
function agForm(a) {
  const f = $("#dlgForm"), tiers = a && a.mode === "tiered" ? a.tiers.map(t => ({ ...t })) : [{ from: 0, rate: 3 }, { from: 50000, rate: 5 }]; f.onsubmit = f.oninput = f.onclick = null;
  const tierRows = () => tiers.map((t, i) => `<div class="bar" style="margin:4px 0"><label>From KES<input type="number" data-tf="${i}" min="0" step="any" value="${Number(t.from)}" ${i === 0 ? "readonly" : ""} style="width:130px"></label><label>Rate %<input type="number" data-tr="${i}" min="0" max="100" step="any" value="${Number(t.rate)}" style="width:90px"></label>${i ? `<button type="button" class="btn sm ghost" data-tx="${i}">Remove</button>` : ""}</div>`).join("");
  f.innerHTML = `<h2>${a ? "Edit agent " + esc(a.code) : "New agent"}</h2><div class="grid"><label>Name<input name="name" required value="${esc(a ? a.name : "")}"></label><label>Phone<input name="phone" inputmode="tel" value="${esc(a ? lyShow(a.phone || "") : "")}"></label>
    <label>Email<input name="email" type="email" value="${esc(a ? a.email || "" : "")}"></label>
    <label>How the agent is paid<select name="mode"><option value="percent">Percentage of the sale</option><option value="profit">Percentage of the profit</option><option value="tiered">Tiered (rate rises with the month's total)</option></select></label>
    <label id="rt">Rate %<input name="rate" type="number" min="0" max="100" step="any" value="${a ? Number(a.rate) : 5}"></label>
    <div class="full" id="tr" hidden><label>Tiers count the month's<select name="basis"><option value="sales">sales</option><option value="profit">profit</option></select></label><div id="trows"></div><button type="button" class="btn sm ghost" id="tadd">+ Add tier</button>
      <p style="color:var(--mut);margin:6px 0 0"><small>Each slice of the month's total earns its own rate. For example 0% … 3%, from 50,000 … 5%: a month of 60,000 pays 3% on the first 50,000 and 5% on the last 10,000.</small></p></div>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="active" ${!a || a.active ? "checked" : ""} style="width:auto"> Active</label><label class="full">Note<input name="note" value="${esc(a ? a.note || "" : "")}"></label></div>
    <p id="lmsg" class="msg"></p><div class="bar"><button class="btn" value="save">Save agent</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.elements.mode.value = a ? a.mode : "percent"; if (a && a.mode === "tiered") f.elements.basis.value = a.basis;
  const sync = () => { const t = f.elements.mode.value === "tiered"; $("#tr").hidden = !t; $("#rt").hidden = t; $("#rt").firstChild.textContent = f.elements.mode.value === "profit" ? "Rate % of profit" : "Rate % of sale"; $("#trows").innerHTML = tierRows(); }; sync();
  f.onchange = e => { if (e.target.name === "mode") sync(); if (e.target.dataset.tf !== undefined) tiers[e.target.dataset.tf].from = Number(e.target.value); if (e.target.dataset.tr !== undefined) tiers[e.target.dataset.tr].rate = Number(e.target.value); };
  f.onclick = e => { if (e.target.id === "tadd") { tiers.push({ from: (Number(tiers[tiers.length - 1].from) || 0) + 50000, rate: Number(tiers[tiers.length - 1].rate) + 2 }); sync(); } if (e.target.dataset.tx) { tiers.splice(Number(e.target.dataset.tx), 1); sync(); } };
  f.onsubmit = async e => { if (e.submitter.value !== "save") return; e.preventDefault();
    const x = await db.rpc("agent_save", { p_id: a ? a.id : null, p_name: f.elements.name.value, p_phone: f.elements.phone.value, p_email: f.elements.email.value, p_mode: f.elements.mode.value, p_rate: Number(f.elements.rate.value) || 0, p_tiers: tiers, p_basis: f.elements.basis.value, p_active: f.elements.active.checked, p_note: f.elements.note.value });
    if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } $("#dlg").close(); toast("Saved " + x.data.code); agentsPage(); };
  $("#dlg").showModal();
}
async function agCustomers(a) {
  const rows = (await db.from("agent_referrals").select("*").eq("agent_id", a.id).order("referred_on", { ascending: false })).data || [], f = $("#dlgForm"), M = can("agents.manage"); f.onsubmit = f.oninput = f.onclick = null;
  f.innerHTML = `<h2>Customers referred by ${esc(a.name)}</h2><div class="wrap"><table><thead><tr><th>Customer</th><th>Phone</th><th>Referred</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.name || "")}</td><td>${esc(lyShow(r.phone))}</td><td>${esc(r.referred_on)}</td><td>${M ? `<button type="button" class="btn sm ghost" data-rm="${esc(r.phone)}">Remove</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="4">None yet.</td></tr>`}</tbody></table></div>
    ${M && a.active ? `<h3>Add a referred customer</h3><div class="grid"><label>Phone<input name="phone" inputmode="tel" placeholder="07XX XXX XXX"></label><label>Name<input name="name"></label></div><p id="lmsg" class="msg"></p><button type="button" class="btn sm" id="radd">Add customer</button>` : ""}
    <div class="bar" style="margin-top:12px"><button class="btn ghost" value="cancel" formnovalidate>Close</button></div>`;
  f.onclick = async e => { const b = e.target.closest("[data-rm]"), add = e.target.id === "radd"; if (!b && !add) return;
    const x = b ? await db.rpc("agent_unrefer", { p_phone: b.dataset.rm }) : await db.rpc("agent_refer", { p_agent: a.id, p_phone: f.elements.phone.value, p_name: f.elements.name.value, p_note: null });
    if (x.error) { if ($("#lmsg")) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); } else toast(lyMsg(x.error)); return; } $("#dlg").close(); await agentsPage(); agCustomers((await db.from("agents_v").select("*").eq("id", a.id).single()).data || a); };
  $("#dlg").showModal();
}
async function agCommission(a) {
  const rows = (await db.from("agent_commissions").select("*").eq("agent_id", a.id).order("id", { ascending: false }).limit(300)).data || [], f = $("#dlgForm"), M = can("agents.manage"), pol = (await db.rpc("agent_policy")).data || {};
  const dis = (await db.from("agent_disputes").select("*").eq("agent_id", a.id).order("id", { ascending: false })).data || [], openD = {}; dis.filter(d => d.status === "Open").forEach(d => { openD[d.commission_id] = d; });
  const payable = r => r.status === "Accrued" && (r.approved_at || !pol.approval) && !openD[r.id], waiting = r => r.status === "Accrued" && !r.approved_at && pol.approval;
  const owed = rows.filter(payable).reduce((s, r) => s + Number(r.amount), 0), pend = rows.filter(waiting).reduce((s, r) => s + Number(r.amount), 0), held = rows.filter(r => r.status === "Accrued" && openD[r.id]).reduce((s, r) => s + Number(r.amount), 0); f.onsubmit = f.oninput = f.onclick = null;
  const src = { order: "Shop order", repair: "Repair", job: "Job", sale: "Sale", manual: "Entered by hand", service: "Service", reversal: "Reversal", adjustment: "Correction" };
  f.innerHTML = `<h2>Commission – ${esc(a.name)} (${esc(a.code)})</h2><p style="margin-top:0">${esc(agRule(a))} · <b>ready to pay KES ${kes(owed)}</b>${pend ? ` · <b>waiting for approval KES ${kes(pend)}</b>` : ""}${held ? ` · <b>under query KES ${kes(held)}</b>` : ""}</p>${M && pend ? `<div class="bar" style="margin-top:0"><button type="button" class="btn" id="aok">Approve KES ${kes(pend)}</button></div>` : ""}<div class="wrap"><table><thead><tr><th>Date</th><th>For</th><th class="n">Sale</th><th class="n">Profit</th><th class="n">Rate</th><th class="n">Commission</th><th>Status</th><th></th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${esc(r.earned_on)}</td><td>${esc(src[r.source] || r.source)}${r.ref ? " " + esc(r.ref) : ""}</td><td class="n">${kes(r.revenue)}</td><td class="n">${r.profit == null ? "" : kes(r.profit)}</td><td class="n">${Number(r.rate)}%</td><td class="n">${kes(r.amount)}</td><td><span class="tag ${r.status === "Paid" ? "ok" : r.status === "Void" ? "bad" : ""}">${r.status}</span>${waiting(r) ? ' <span class="tag">To approve</span>' : ""}${openD[r.id] ? ' <span class="tag bad">Query</span>' : ""}${openD[r.id] ? `<br><small>${esc(openD[r.id].raised_by === "agent" ? "Agent: " : "Staff: ")}${esc(openD[r.id].note)}</small>` : ""}</td>
    <td style="white-space:nowrap">${M && r.status === "Accrued" ? `<button type="button" class="btn sm ghost" data-vd="${r.id}">Void</button> ` : ""}${M && r.status === "Paid" && !["reversal", "adjustment"].includes(r.source) ? `<button type="button" class="btn sm ghost" data-rv="${r.id}">Reverse</button> ` : ""}${M && openD[r.id] ? `<button type="button" class="btn sm" data-rs="${openD[r.id].id}" data-am="${r.id}">Answer</button>` : M && !["reversal", "adjustment", "Void"].includes(r.source) && r.status !== "Void" ? `<button type="button" class="btn sm ghost" data-qa="${r.id}">Log query</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="8">No commission yet.</td></tr>`}</tbody></table></div>
    ${M ? `<h3>Pay the agent</h3><div class="grid"><label>Paid by<select name="pm"><option>M-Pesa</option><option>Cash</option><option>Bank</option></select></label><label>M-Pesa code / reference<input name="pref" maxlength="40"></label></div>
    <div class="bar"><button type="button" class="btn" id="apay" ${owed > 0 ? "" : "disabled"}>Pay KES ${kes(owed)}</button><button type="button" class="btn ghost" id="asale">+ Sale not captured</button><button type="button" class="btn ghost" id="aprint">Print statement</button></div>` : `<div class="bar"><button type="button" class="btn ghost" id="aprint">Print statement</button></div>`}
    <p id="lmsg" class="msg"></p><div class="bar" style="margin-top:6px"><button class="btn ghost" value="cancel" formnovalidate>Close</button></div>`;
  const again = async () => { $("#dlg").close(); await agentsPage(); agCommission((await db.from("agents_v").select("*").eq("id", a.id).single()).data || a); };
  f.onclick = async e => { const t = e.target;
    if (t.dataset.vd) { const why = prompt("Why is this commission cancelled?"); if (why === null) return; const x = await db.rpc("agent_void", { p_id: Number(t.dataset.vd), p_note: why }); return x.error ? toast(lyMsg(x.error)) : again(); }
    if (t.id === "aok") { if (!confirm(`Approve KES ${kes(pend)} of commission for ${a.name}? It can then be paid.`)) return; const x = await db.rpc("agent_approve", { p_agent: a.id, p_ids: null }); return x.error ? toast(lyMsg(x.error)) : (toast(`Approved ${x.data.count} line(s)`), again()); }
    if (t.dataset.rv) { const why = prompt("This commission was already paid. Why is it being reversed? (for example, the order was refunded). The amount is taken off the next payout."); if (why === null) return; const x = await db.rpc("agent_reverse", { p_id: Number(t.dataset.rv), p_reason: why }); return x.error ? toast(lyMsg(x.error)) : (toast("Reversal added: KES " + kes(x.data.amount) + " will come off the next payout"), again()); }
    if (t.dataset.qa) { const why = prompt("What is the agent querying? (a few words)"); if (why === null) return; const x = await db.rpc("agent_dispute_add", { p_commission: Number(t.dataset.qa), p_note: why }); return x.error ? toast(lyMsg(x.error)) : (toast("Query logged. It is held back from payment until you answer it."), again()); }
    if (t.dataset.rs) return agAnswer(a, openD[rows.find(r => String(r.id) === t.dataset.am).id], rows.find(r => String(r.id) === t.dataset.am), again);
    if (t.id === "apay") { if (!confirm(`Pay ${a.name} KES ${kes(owed)}? It is recorded under Expenses. Withholding tax is held back if it is switched on (Agents page).`)) return; const x = await db.rpc("agent_pay", { p_agent: a.id, p_ids: null, p_method: f.elements.pm.value, p_ref: f.elements.pref.value || null, p_date: null });
      if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } toast(Number(x.data.wht) > 0 ? `Commission KES ${kes(x.data.amount)}: pay ${a.name} KES ${kes(x.data.net)} after KES ${kes(x.data.wht)} withholding tax` : `Paid KES ${kes(x.data.amount)} to ${a.name}`); return again(); }
    if (t.id === "asale") { const amt = Number(prompt("Sale amount (KES)")); if (!(amt > 0)) return; let prof = null; if (a.mode === "profit" || (a.mode === "tiered" && a.basis === "profit")) { prof = Number(prompt("Profit on the sale (KES)")); if (!(prof >= 0)) return; }
      const x = await db.rpc("agent_sale", { p_agent: a.id, p_phone: null, p_revenue: amt, p_profit: prof, p_date: null, p_ref: prompt("Note (receipt number, optional)") || null }); if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } toast("Commission KES " + kes(x.data.amount)); return again(); }
    if (t.id === "aprint") printHtml(head("AGENT COMMISSION STATEMENT", a.code) + `<p><b>${esc(a.name)}</b> · ${esc(lyShow(a.phone || ""))}<br>Rule: ${esc(agRule(a))}<br>Printed ${iso(new Date())}</p>` + tbl(["Date", "For", "Sale", "Commission", "Status"], rows.filter(r => r.status !== "Void").map(r => [r.earned_on, (src[r.source] || r.source) + (r.ref ? " " + r.ref : ""), Number(r.revenue), Number(r.amount), r.status]), ["Owed (not yet paid)", "", "", owed, ""]), a.code + " commission statement.pdf"); };
  $("#dlg").showModal();
}

// withholding tax held back from commission payouts: on/off, the rate and the payout size from which it applies
function agTax(tx) {
  const f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null;
  f.innerHTML = `<h2>Withholding tax on commission</h2><p style="color:var(--mut);margin-top:0">When on, the tax is held back from each commission payout and recorded on every line. The agent is paid the commission less the tax, and the expense is the full commission. Confirm the rate that applies to your agents with your accountant or KRA.</p>
    <label><input type="checkbox" name="on" ${tx.on ? "checked" : ""}> Hold back withholding tax</label>
    <label>Rate (%)<input name="rate" type="number" min="0" max="30" step="0.01" value="${Number(tx.rate)}"></label>
    <label>Only when a payout is at least (KES, 0 = always)<input name="min" type="number" min="0" step="1" value="${Number(tx.min || 0)}"></label><p id="lmsg" class="msg"></p>
    <div class="bar"><button class="btn" value="save">Save</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.onsubmit = async e => { if (e.submitter.value !== "save") return; e.preventDefault(); const x = await db.rpc("agent_tax_set", { p_on: f.elements.on.checked, p_rate: Number(f.elements.rate.value), p_min: Number(f.elements.min.value || 0) });
    if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } $("#dlg").close(); toast("Saved"); agentsPage(); };
  $("#dlg").showModal();
}
// sign-in for an agent: phone number + a temporary password, sent by SMS (or shown here once)
function agLogin(a) {
  const f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null;
  const base = (window.APP_CONFIG && APP_CONFIG.SITE_URL ? APP_CONFIG.SITE_URL : "https://" + SHOP.web + "/").replace(/\/?$/, "/");
  f.innerHTML = `<h2>${a.has_login ? "Reset" : "Issue"} sign-in for ${esc(a.name)}</h2><p style="color:var(--mut);margin-top:0">The agent signs in at <b>${esc(base)}agent.html</b> with the phone number <b>${esc(lyShow(a.phone || "") || "(add one first)")}</b> and a temporary password, then chooses a password of their own. Referral code and commission rule stay as they are.</p>
    <label>How should they get it?<select name="d"><option value="sms">SMS to the agent (SMSLeopard)</option><option value="show">Show it here, I will tell them</option></select></label><p id="lmsg" class="msg"></p>
    <div class="bar"><button class="btn" value="go">${a.has_login ? "Reset password" : "Create sign-in"}</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.onsubmit = async e => { if (e.submitter.value !== "go") return; e.preventDefault(); const m = $("#lmsg"); m.className = "msg"; m.textContent = "Working\u2026";
    const r = await db.functions.invoke("manage-users", { body: { action: "agent_login", agent_id: a.id, delivery: f.elements.d.value, redirect_to: base } });
    let d = r.data; if (r.error && !d) { try { d = await r.error.context.json(); } catch (_) {} }
    if (!d || !d.ok) { m.className = "msg bad"; m.textContent = (d && d.message) || "Could not set up the sign-in. Check that the manage-users function is deployed."; return; }
    if (d.delivered) { $("#dlg").close(); toast("Temporary password sent to " + d.phone + " by SMS"); agentsPage(); return; }
    f.onsubmit = ev => { ev.preventDefault(); $("#dlg").close(); agentsPage(); };
    f.innerHTML = `<h2>Sign-in ready</h2>${d.delivery === "sms" ? `<p class="msg bad">The SMS could not be sent: ${esc(d.delivery_error || "unknown error")}. Give the agent these details yourself.</p>` : ""}<p>Phone: <b>${esc(d.phone)}</b><br>Temporary password: <b style="font-size:1.3em;letter-spacing:.05em">${esc(d.password)}</b></p><p style="color:var(--mut)">Shown only now. The agent must choose a new password at first sign-in.</p><div class="bar"><button class="btn" value="ok">Done</button></div>`; };
  $("#dlg").showModal();
}

// approval before payout, and the performance levels (levels are information only: nobody's commission rate changes)
function agPolicy(pol) {
  const f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null;
  f.innerHTML = `<h2>Approval and levels</h2>
    <label><input type="checkbox" name="ap" ${pol.approval ? "checked" : ""}> New commission must be approved by us before it can be paid</label>
    <p style="color:var(--mut);margin-top:0"><small>When on, commission earned from now on waits on the agent's page until you press Approve. Commission already earned stays payable. Switching it off makes everything payable again.</small></p>
    <label>Levels count each agent's sales over the last (days)<input name="days" type="number" min="7" max="730" step="1" value="${Number(pol.level_days)}"></label>
    <label>Levels, one per line as <b>Name = sales amount</b>, lowest first, the first at 0<textarea name="lv" rows="5">${esc((pol.levels || []).map(l => l.name + " = " + Number(l.min)).join("\n"))}</textarea></label>
    <p style="color:var(--mut);margin-top:0"><small>Levels are shown to the agent as encouragement. They do not change the commission rate you set for each agent.</small></p><p id="lmsg" class="msg"></p>
    <div class="bar"><button class="btn" value="save">Save</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.onsubmit = async e => { if (e.submitter.value !== "save") return; e.preventDefault(); const m = $("#lmsg"); m.className = "msg";
    const lv = []; for (const line of f.elements.lv.value.split("\n").map(x => x.trim()).filter(Boolean)) { const p = line.split("="); if (p.length !== 2 || !(Number(p[1].replace(/,/g, "")) >= 0) || !p[0].trim()) { m.className = "msg bad"; m.textContent = `"${line}" should look like  Silver = 50000`; return; } lv.push({ name: p[0].trim(), min: Number(p[1].replace(/,/g, "")) }); }
    const x = await db.rpc("agent_policy_set", { p_approval: f.elements.ap.checked, p_level_days: Number(f.elements.days.value), p_levels: lv });
    if (x.error) { m.className = "msg bad"; m.textContent = lyMsg(x.error); return; } $("#dlg").close(); toast("Saved"); agentsPage(); };
  $("#dlg").showModal();
}
// answer an agent's query: the commission stands, or it is corrected (to a new amount, 0 cancels it). The agent is told by SMS.
function agAnswer(a, d, r, again) {
  const f = $("#dlgForm"); f.onsubmit = f.oninput = f.onclick = null;
  f.innerHTML = `<h2>Query on ${esc(r.ref || "commission")}</h2><p style="margin-top:0">${esc(a.name)}: <i>${esc(d.note)}</i><br>Commission now: <b>KES ${kes(r.amount)}</b> (${esc(r.status)})</p>
    <label>Your answer (the agent gets this by SMS)<textarea name="why" rows="3" maxlength="300" required></textarea></label>
    <label>If the agent is right, the correct commission is (KES)<input name="amt" type="number" min="0" step="0.01" placeholder="leave empty if the commission stands"></label><p id="lmsg" class="msg"></p>
    <div class="bar"><button class="btn" value="go">Send answer</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.onsubmit = async e => { if (e.submitter.value !== "go") return; e.preventDefault(); const amt = f.elements.amt.value;
    const x = await db.rpc("agent_dispute_resolve", { p_id: d.id, p_outcome: amt === "" ? "Rejected" : "Upheld", p_note: f.elements.why.value, p_new_amount: amt === "" ? null : Number(amt) });
    if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } $("#dlg").close(); toast("Answered"); again(); };
  $("#dlg").showModal();
}

// ---- pay run (all agents at once), past runs, withholding tax and what is owed
function agCsv(name, header, rows) {
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`, csv = [header.map(q).join(",")].concat(rows.map(r => r.map(q).join(","))).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const agMsisdn = p => { const d = String(p || "").replace(/\D/g, ""); return /^0[17]\d{8}$/.test(d) ? "254" + d.slice(1) : /^[17]\d{8}$/.test(d) ? "254" + d : d; };
async function agentPayoutsPage(tab = "run") {
  if (!can("agents.view")) { $("#view").innerHTML = "<p>Not allowed.</p>"; return; }
  const M = can("agents.manage"), L = (await db.rpc("agent_liability")).data || {}, today = iso(new Date());
  const tabs = [["run", "Pay run"], ["past", "Past runs"], ["tax", "Tax"]];
  $("#view").innerHTML = `<div class="bar"><button class="btn ghost" id="pback">\u2190 Agents</button></div><h2>Agent payments and tax</h2>
    <div class="cards"><div class="card"><small>Ready to pay</small><b>KES ${kes(L.payable || 0)}</b></div><div class="card"><small>Waiting for approval</small><b>KES ${kes(L.awaiting || 0)}</b></div><div class="card"><small>Under query</small><b>KES ${kes(L.held || 0)}</b></div><div class="card"><small>Tax held, not yet paid to KRA</small><b>KES ${kes(L.wht_due || 0)}</b></div></div>
    ${Number(L.negative) < 0 ? `<p class="msg bad">Some agents are owed less than nothing after reversals (KES ${kes(L.negative)} in total). It is taken off their next commission.</p>` : ""}
    <div class="bar" id="ptabs">${tabs.map(([k, n]) => `<button class="btn ${k === tab ? "" : "ghost"}" data-t="${k}">${n}</button>`).join("")}</div><div id="pbody"></div>`;
  $("#pback").onclick = () => agentsPage(); $("#ptabs").onclick = e => { const b = e.target.closest("button[data-t]"); if (b) agentPayoutsPage(b.dataset.t); };
  const body = $("#pbody");
  if (tab === "run") {
    const pol = (await db.rpc("agent_policy")).data || {};
    body.innerHTML = `<p style="color:var(--mut);margin-top:0">Pays every agent's approved commission earned up to the date, in one go (for example every Monday for the week before). Each agent gets their own payment record under Expenses, with the run number as the reference. Tax is held back if it is switched on.</p>
      <div class="grid"><label>Commission earned up to<input type="date" id="pu" value="${today}" max="${today}"></label><label>Paid by<select id="pm"><option>M-Pesa</option><option>Cash</option><option>Bank</option></select></label>
      ${M ? `<label>Smallest payout (KES)<input type="number" id="pmin" min="0" step="1" value="${Number(pol.min_payout || 0)}"></label>` : ""}<label>Note (optional)<input id="pnote" maxlength="200" placeholder="Week 47"></label></div>
      <div class="bar"><button class="btn ghost" id="pshow">Show who is due</button>${M ? `<button class="btn ghost" id="pminsave">Save smallest payout</button>` : ""}</div><p id="lmsg" class="msg"></p><div id="pprev"></div>`;
    const show = async () => {
      const x = await db.rpc("agent_batch_preview", { p_upto: $("#pu").value }); if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; }
      const P = x.data, rows = P.agents || []; $("#lmsg").textContent = "";
      $("#pprev").innerHTML = rows.length ? `<div class="wrap"><table><thead><tr><th></th><th>Agent</th><th>Phone</th><th class="n">Lines</th><th class="n">Commission</th><th class="n">Tax</th><th class="n">To pay</th></tr></thead><tbody>
        ${rows.map((r, i) => `<tr><td><input type="checkbox" data-i="${i}" ${r.below_min || r.no_phone ? "" : "checked"} aria-label="Pay ${esc(r.name)}"></td><td>${esc(r.name)} <small>${esc(r.code)}</small>${r.below_min ? ' <span class="tag">under the smallest payout</span>' : ""}${r.no_phone ? ' <span class="tag bad">no valid phone</span>' : ""}${Number(r.wht) > 0 && !r.kra_pin ? ' <span class="tag">no KRA PIN</span>' : ""}</td><td>${esc(lyShow(r.phone || ""))}</td><td class="n">${r.lines}</td><td class="n">${kes(r.gross)}</td><td class="n">${kes(r.wht)}</td><td class="n"><b>${kes(r.net)}</b></td></tr>`).join("")}</tbody></table></div>
        <p id="ptot"></p><div class="bar"><button class="btn" id="ppay" ${M ? "" : "disabled"}>Pay</button><button class="btn ghost" id="pcsv">Download list (CSV)</button></div>` : `<p>Nobody is due anything for commission earned up to that date. (Commission must be approved, not under query, and add up to more than zero.)</p>`;
      if (!rows.length) return;
      const picked = () => [...document.querySelectorAll("#pprev input[data-i]:checked")].map(c => rows[Number(c.dataset.i)]);
      const tot = () => { const p = picked(); $("#ptot").innerHTML = `<b>${p.length}</b> agent(s): commission KES ${kes(p.reduce((s, r) => s + Number(r.gross), 0))}, tax KES ${kes(p.reduce((s, r) => s + Number(r.wht), 0))}, <b>to pay KES ${kes(p.reduce((s, r) => s + Number(r.net), 0))}</b>`; $("#ppay").disabled = !M || !p.length; };
      $("#pprev").onchange = tot; tot();
      $("#pcsv").onclick = () => agCsv(`pay-run-${$("#pu").value}.csv`, ["Agent", "Code", "M-Pesa number", "KRA PIN", "Commission", "Tax held", "To pay"], picked().map(r => [r.name, r.code, agMsisdn(r.phone), r.kra_pin || "", Number(r.gross), Number(r.wht), Number(r.net)]));
      $("#ppay").onclick = async () => { const p = picked(); if (!p.length) return;
        if (!confirm(`Record payment to ${p.length} agent(s), to pay KES ${kes(p.reduce((s, r) => s + Number(r.net), 0))} in total, by ${$("#pm").value}?\n\nThis marks their commission paid and adds the expenses. Make the actual payments from the downloaded list.`)) return;
        const r = await db.rpc("agent_batch_pay", { p_upto: $("#pu").value, p_method: $("#pm").value, p_agents: p.map(x => x.id), p_note: $("#pnote").value || null });
        if (r.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(r.error); return; } toast(`Run ${r.data.ref}: ${r.data.agents} agent(s), KES ${kes(r.data.net)} to pay`); agentPayoutsPage("past"); };
    };
    $("#pshow").onclick = show; if ($("#pminsave")) $("#pminsave").onclick = async () => { const x = await db.rpc("agent_min_payout_set", { p_min: Number($("#pmin").value || 0) }); if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } toast("Saved"); show(); }; show();
  } else if (tab === "past") {
    const B = L.batches || [];
    body.innerHTML = B.length ? `<div class="wrap"><table><thead><tr><th>Run</th><th>Date</th><th>Up to</th><th>Paid by</th><th class="n">Agents</th><th class="n">Commission</th><th class="n">Tax</th><th class="n">Paid out</th><th></th></tr></thead><tbody>
      ${B.map((b, i) => `<tr><td><b>${esc(b.ref)}</b>${b.note ? `<br><small>${esc(b.note)}</small>` : ""}</td><td>${esc(b.created_on)}</td><td>${esc(b.upto)}</td><td>${esc(b.method)}</td><td class="n">${b.agents}</td><td class="n">${kes(b.gross)}</td><td class="n">${kes(b.wht)}</td><td class="n"><b>${kes(b.net)}</b></td><td><button class="btn sm ghost" data-c="${i}">Download (CSV)</button> <button class="btn sm ghost" data-p="${i}">Print</button></td></tr>`).join("")}</tbody></table></div>` : "<p>No pay runs yet.</p>";
    body.onclick = async e => { const b = e.target.closest("button"); if (!b) return; const i = b.dataset.c ?? b.dataset.p; if (i === undefined) return; const run = B[Number(i)], x = await db.rpc("agent_batch_lines", { p_batch: run.id }), rows = x.data || [];
      if (b.dataset.c !== undefined) return agCsv(`${run.ref}.csv`, ["Agent", "Code", "M-Pesa number", "KRA PIN", "Lines", "Commission", "Tax held", "Paid out"], rows.map(r => [r.name, r.code, agMsisdn(r.phone), r.kra_pin || "", r.lines, Number(r.gross), Number(r.wht), Number(r.net)]));
      printHtml(head("AGENT PAY RUN " + run.ref, run.ref) + `<p>Commission earned up to ${esc(run.upto)} · paid by ${esc(run.method)} · recorded ${esc(run.created_on)}</p>` + tbl(["Agent", "KRA PIN", "Commission", "Tax held", "Paid out"], rows.map(r => [r.name + " (" + r.code + ")", r.kra_pin || "", Number(r.gross), Number(r.wht), Number(r.net)]), ["Total", "", Number(run.gross), Number(run.wht), Number(run.net)]), run.ref + ".pdf"); };
  } else {
    const first = today.slice(0, 8) + "01", R = L.remittances || [];
    body.innerHTML = `<div class="cards"><div class="card"><small>Tax held back from agents (all time)</small><b>KES ${kes(L.wht_held || 0)}</b></div><div class="card"><small>Paid over to KRA</small><b>KES ${kes(L.wht_paid || 0)}</b></div><div class="card"><small>Still to pay over</small><b>KES ${kes(L.wht_due || 0)}</b></div></div>
      <h3>Tax report</h3><div class="grid"><label>From<input type="date" id="tf" value="${first}"></label><label>To<input type="date" id="tt" value="${today}"></label></div><div class="bar"><button class="btn ghost" id="trep">Show report</button></div><p id="lmsg" class="msg"></p><div id="trb"></div>
      <h3>Tax paid over to KRA</h3>${R.length ? `<div class="wrap"><table><thead><tr><th>Paid on</th><th>Reference</th><th>Covers</th><th class="n">Amount</th><th>Note</th></tr></thead><tbody>${R.map(r => `<tr><td>${esc(r.paid_on)}</td><td>${esc(r.ref || "")}</td><td>${esc(r.period_from || "")}${r.period_to ? " to " + esc(r.period_to) : ""}</td><td class="n">${kes(r.amount)}</td><td>${esc(r.note || "")}</td></tr>`).join("")}</tbody></table></div>` : "<p>Nothing recorded yet.</p>"}
      ${M ? `<div class="grid"><label>Amount paid to KRA (KES)<input type="number" id="ra" min="0" step="0.01" value="${Number(L.wht_due) > 0 ? Number(L.wht_due) : ""}"></label><label>Date paid<input type="date" id="rd" value="${today}" max="${today}"></label><label>Payment reference<input id="rr" maxlength="40"></label><label>Note<input id="rn" maxlength="200" placeholder="November"></label></div><div class="bar"><button class="btn" id="rsave">Record payment to KRA</button></div><p style="color:var(--mut)"><small>This only records that you paid the tax over (so the amount still due goes down). Make the payment itself through iTax.</small></p>` : ""}`;
    let rep = null;
    $("#trep").onclick = async () => { const x = await db.rpc("agent_wht_report", { p_from: $("#tf").value, p_to: $("#tt").value }); if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } rep = x.data; $("#lmsg").textContent = "";
      const A = rep.agents || []; $("#trb").innerHTML = A.length ? `<div class="wrap"><table><thead><tr><th>Agent</th><th>KRA PIN</th><th class="n">Commission paid</th><th class="n">Tax held</th><th class="n">Paid to agent</th><th></th></tr></thead><tbody>${A.map((r, i) => `<tr><td>${esc(r.name)}<br><small>${esc(lyShow(r.phone || ""))}</small></td><td>${r.kra_pin ? esc(r.kra_pin) : '<span class="tag">missing</span>'}</td><td class="n">${kes(r.gross)}</td><td class="n">${kes(r.wht)}</td><td class="n">${kes(r.net)}</td><td>${M ? `<button class="btn sm ghost" data-pin="${i}">KRA PIN</button>` : ""}</td></tr>`).join("")}</tbody><tfoot><tr><th colspan="2">Total</th><th class="n">${kes(rep.gross)}</th><th class="n">${kes(rep.wht)}</th><th class="n">${kes(rep.net)}</th><th></th></tr></tfoot></table></div><div class="bar"><button class="btn ghost" id="tcsv">Download (CSV)</button><button class="btn ghost" id="tprint">Print</button></div>` : "<p>No commission was paid in that period.</p>";
      if (!A.length) return;
      $("#tcsv").onclick = () => agCsv(`agent-tax-${rep.from}-to-${rep.to}.csv`, ["Agent", "Code", "KRA PIN", "Commission paid", "Tax held", "Paid to agent"], A.map(r => [r.name, r.code, r.kra_pin || "", Number(r.gross), Number(r.wht), Number(r.net)]));
      $("#tprint").onclick = () => printHtml(head("AGENT WITHHOLDING TAX", rep.from + " to " + rep.to) + tbl(["Agent", "KRA PIN", "Commission paid", "Tax held", "Paid to agent"], A.map(r => [r.name + " (" + r.code + ")", r.kra_pin || "", Number(r.gross), Number(r.wht), Number(r.net)]), ["Total", "", Number(rep.gross), Number(rep.wht), Number(rep.net)]), "agent-tax.pdf");
      $("#trb").onclick = async e => { const b = e.target.closest("button[data-pin]"); if (!b) return; const r = A[Number(b.dataset.pin)], v = prompt(`KRA PIN for ${r.name} (like A123456789Z, empty to clear)`, r.kra_pin || ""); if (v === null) return;
        const y = await db.rpc("agent_set_pin", { p_agent: r.id, p_pin: v }); if (y.error) return toast(lyMsg(y.error)); toast("Saved"); $("#trep").click(); }; };
    if ($("#rsave")) $("#rsave").onclick = async () => { const x = await db.rpc("agent_wht_remit", { p_amount: Number($("#ra").value), p_date: $("#rd").value, p_ref: $("#rr").value || null, p_from: rep ? rep.from : null, p_to: rep ? rep.to : null, p_note: $("#rn").value || null });
      if (x.error) { $("#lmsg").className = "msg bad"; $("#lmsg").textContent = lyMsg(x.error); return; } toast("Recorded"); agentPayoutsPage("tax"); };
  }
}
