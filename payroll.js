/* Franksomi Records – Payroll runs and payslips (v53). Loaded after leave.js, before app.js. */
const pyMonth = p => new Date(String(p).slice(0, 10) + "T12:00:00").toLocaleDateString("en-KE", { month: "long", year: "numeric" });
const pyTag = s => `<span class="tag ${s === "Paid" ? "ok" : s === "Cancelled" ? "bad" : "imp"}">${esc(s)}</span>`;
const pyN = v => kes(Number(v || 0).toFixed(2));
const PY_AUTH = { KRA: "KRA (PAYE and Housing Levy)", NSSF: "NSSF", SHA: "SHA (SHIF)", NITA: "NITA" };
let PY_OPEN = null;

async function payrollPage() {
  if (PY_OPEN) { const id = PY_OPEN; return payrollRun(id); }
  const [lr, pol] = await Promise.all([db.rpc("payroll_runs_list"), db.rpc("payroll_policy")]);
  if (lr.error) { $("#view").innerHTML = `<div class="card"><h2>Payroll</h2><p>${esc(lr.error.message)}</p></div>`; return; }
  const R = lr.data || [], P = can("payroll.prepare"), M = can("payroll.manage"), sep = pol.data && pol.data.separate_duties, last = new Date(); last.setDate(1); last.setMonth(last.getMonth() - 1);
  $("#view").innerHTML = `<h2>Payroll</h2><p style="color:var(--mut);margin-top:0">One run a month: prepare it from People and the attendance register, check it, approve it, pay it, then pay the deductions to KRA, NSSF, SHA and NITA. Everyone's pay and advance balance flows into Staff pay and Expenses.</p>
    <div class="card" style="border-left:4px solid var(--warn,#c80)"><b>Check the rates before the first real run.</b> PAYE, NSSF, SHIF, housing levy and NITA rates were set from public sources and have <b>not</b> been confirmed with KRA, NSSF or SHA. See <a href="#" id="pyrates">Rates</a>.</div>
    <div class="bar">${P ? `<label>Month <input type="month" id="pym" value="${iso(last).slice(0, 7)}" max="${iso(new Date()).slice(0, 7)}"></label><button class="btn" id="pynew">Prepare a run</button>` : ""}<button class="btn ghost" id="pyrates2">Rates</button>${M ? `<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="pysep" ${sep ? "checked" : ""} style="width:auto"> Different people must prepare, approve and pay</label>` : ""}<span class="msg" id="pymsg"></span></div>
    <div class="wrap"><table><thead><tr><th>Month</th><th>Status</th><th>People</th><th>Gross</th><th>Take-home</th><th>Cost to business</th><th>Remitted</th><th></th></tr></thead><tbody>${R.map(r => `<tr data-id="${r.id}"><td><b>${esc(pyMonth(r.period))}</b></td><td>${pyTag(r.status)}</td><td class="n">${r.people}</td><td class="n">${pyN(r.gross)}</td><td class="n">${pyN(r.net)}</td><td class="n">${pyN(r.cost)}</td><td>${r.status === "Paid" ? r.remitted + " of 4" : ""}</td><td class="acts"><button class="btn sm" data-open>Open</button></td></tr>`).join("") || '<tr><td colspan="8"><div class="empty">No payroll runs yet. Pick a month and press Prepare a run.</div></td></tr>'}</tbody></table></div>`;
  const say = (t, bad) => { $("#pymsg").className = "msg " + (bad ? "bad" : "ok"); $("#pymsg").textContent = t; };
  $("#view").onclick = e => { const b = e.target.closest("[data-open]"); if (b) { PY_OPEN = Number(b.closest("tr").dataset.id); payrollPage(); } if (e.target.id === "pyrates") { e.preventDefault(); payrollRates(); } };
  $("#pyrates2").onclick = payrollRates;
  if ($("#pynew")) $("#pynew").onclick = async () => { const x = await db.rpc("payroll_prepare", { p_period: $("#pym").value + "-01" }); if (x.error) return say(x.error.message, true); PY_OPEN = x.data.id; payrollPage(); if (x.data.skipped && x.data.skipped.length) setTimeout(() => toast(x.data.skipped.length + " not included, see the note at the top."), 300); };
  if ($("#pysep")) $("#pysep").onchange = async e => { const x = await db.rpc("payroll_policy_set", { p_on: e.target.checked }); x.error ? (say(x.error.message, true), e.target.checked = !e.target.checked) : say("Saved."); };
}
HR_PAGES.payroll = payrollPage;

async function payrollRun(id) {
  const g = await db.rpc("payroll_run_get", { p_run: id }); if (g.error) { PY_OPEN = null; toast(g.error.message); return payrollPage(); }
  const D = g.data, r = D.run, L = D.lines, T = D.totals, st = r.status, P = can("payroll.prepare"), A = can("payroll.approve"), M = can("payroll.manage"), sk = r.skipped || [];
  const ded = l => Number(l.nssf_ee) + Number(l.shif) + Number(l.ahl_ee) + Number(l.paye);
  $("#view").innerHTML = `<div class="bar"><button class="btn ghost" id="pyback">&larr; All runs</button></div><h2>Payroll for ${esc(pyMonth(r.period))} ${pyTag(st)}</h2>
    ${r.cancel_reason ? `<p class="msg bad">Cancelled: ${esc(r.cancel_reason)}</p>` : ""}
    ${sk.length ? `<div class="card" style="border-left:4px solid var(--warn,#c80)"><b>Not in this run:</b> ${sk.map(s => `${esc(s.name)} (${esc(s.reason)})`).join("; ")}</div>` : ""}
    <div class="cards"><div class="card"><small>Gross pay</small><b>${pyN(T.gross)}</b></div><div class="card"><small>Take-home (after advances)</small><b>${pyN(T.net)}</b></div><div class="card"><small>PAYE, NSSF, SHIF, levy (staff)</small><b>${pyN(Number(T.paye) + Number(T.nssf_ee) + Number(T.shif) + Number(T.ahl_ee))}</b></div><div class="card"><small>Employer share (NSSF, levy, NITA)</small><b>${pyN(Number(T.nssf_er) + Number(T.ahl_er) + Number(T.nita))}</b></div><div class="card"><small>Total cost to business</small><b>${pyN(T.cost)}</b></div></div>
    <div class="bar">${st === "Draft" && A ? '<button class="btn" id="pyapp">Approve</button>' : ""}${st === "Approved" && M ? '<button class="btn" id="pypay">Pay everyone</button>' : ""}${(st === "Draft" && (P || A)) || (st === "Approved" && A) ? '<button class="btn ghost warn" id="pycan">Cancel this run</button>' : ""}<button class="btn ghost" id="pycsv">Download CSV</button>
      <span style="color:var(--mut)">${r.prepared_at ? "Prepared " + esc(String(r.prepared_at).slice(0, 10)) : ""}${r.approved_at ? " · approved " + esc(String(r.approved_at).slice(0, 10)) : ""}${r.paid_on ? " · paid " + esc(r.paid_on) + " by " + esc(r.payment) : ""}</span></div>
    <div class="wrap"><table id="pytb"><thead><tr><th>Name</th><th>Pay for</th><th>Gross</th><th>Deductions</th><th>Other</th><th>Advance</th><th>Net</th><th></th></tr></thead><tbody>${L.map(l => `<tr data-id="${l.id}"><td><b>${esc(l.name)}</b><br><small>${esc(l.emp_no || "")}${l.statutory ? "" : " · no statutory deductions"}${l.note ? " · " + esc(l.note) : ""}</small></td><td><small>${l.basis === "Monthly" ? (Number(l.units) < 1 ? Number(l.units).toFixed(2) + " of a month" : "Full month") : Number(l.units) + (l.basis === "Daily" ? " days" : " hours")}</small></td>
      <td class="n">${pyN(l.gross)}${Number(l.extras) ? `<br><small>incl. ${pyN(l.extras)} extra</small>` : ""}</td><td class="n" title="NSSF ${pyN(l.nssf_ee)}, SHIF ${pyN(l.shif)}, levy ${pyN(l.ahl_ee)}, PAYE ${pyN(l.paye)}">${pyN(ded(l))}</td><td class="n">${pyN(l.other_ded)}</td><td class="n">${pyN(l.advance_rec)}${Number(l.advance_balance) ? `<br><small>owed ${pyN(l.advance_balance)}</small>` : ""}</td><td class="n"><b>${pyN(l.net)}</b></td>
      <td class="acts">${st === "Draft" && P ? '<button class="btn sm" data-edit>Edit</button> <button class="btn sm ghost" data-rm>Remove</button>' : ""}${st === "Paid" || P || A || M ? '<button class="btn sm ghost" data-slip>Payslip</button>' : ""}</td></tr>`).join("")}</tbody></table></div>
    ${st === "Paid" ? `<h3>Pay the deductions</h3><p style="color:var(--mut);margin-top:0">Due by the ${esc(D.due_on)} (the 9th of the following month). Recording a payment adds it to Expenses under Statutory remittances. Pay each authority through its own system (iTax, NSSF, SHA, NITA), then record it here.</p>
      <div class="wrap"><table><thead><tr><th>Authority</th><th>Amount</th><th>Status</th><th></th></tr></thead><tbody>${D.remit.map(m => `<tr data-a="${esc(m.authority)}"><td>${esc(PY_AUTH[m.authority] || m.authority)}</td><td class="n">${pyN(m.amount)}</td><td>${m.paid_on ? `<span class="tag ok">Paid ${esc(m.paid_on)}</span> <small>${esc(m.payment)}${m.reference ? " · " + esc(m.reference) : ""}</small>` : `<span class="tag ${D.due_on < iso(new Date()) ? "bad" : "imp"}">Not yet</span>`}</td><td class="acts">${!m.paid_on && M ? '<button class="btn sm" data-remit>Record payment</button>' : ""}</td></tr>`).join("")}</tbody></table></div>` : ""}`;
  $("#pyback").onclick = () => { PY_OPEN = null; payrollPage(); };
  const again = () => payrollRun(id), fail = x => { toast(x.error.message); };
  if ($("#pyapp")) $("#pyapp").onclick = async () => { if (!confirm("Approve this run? Nobody can change the figures after this.")) return; const x = await db.rpc("payroll_approve", { p_run: id }); x.error ? fail(x) : again(); };
  if ($("#pycan")) $("#pycan").onclick = () => hrDlg("Cancel this run", `<label>Reason<input name="why" required maxlength="300"></label>`, async el => { const x = await db.rpc("payroll_cancel", { p_run: id, p_reason: el.why.value }); if (x.error) return x.error.message; PY_OPEN = null; setTimeout(payrollPage, 50); }, "Cancel run");
  if ($("#pypay")) $("#pypay").onclick = () => hrDlg("Pay everyone", `<p>This records ${L.length} payments of take-home pay (KES ${pyN(T.net)} in total) in Staff pay and Expenses, and recovers advances. It cannot be undone here.</p><div class="grid"><label>Paid by<select name="pm"><option>M-Pesa</option><option>Bank</option><option>Cash</option></select></label><label>Date<input name="d" type="date" value="${iso(new Date())}" max="${iso(new Date())}" required></label></div>`, async el => { const x = await db.rpc("payroll_pay", { p_run: id, p_payment: el.pm.value, p_date: el.d.value }); if (x.error) return x.error.message; setTimeout(again, 50); }, "Pay");
  $("#pycsv").onclick = () => { const q = v => '"' + String(v ?? "").replace(/"/g, '""') + '"', rows = [["Emp no", "Name", "Gross", "NSSF", "SHIF", "Housing levy", "PAYE", "Other deductions", "Advance recovered", "Net pay", "NSSF employer", "Levy employer", "NITA"], ...L.map(l => [l.emp_no, l.name, l.gross, l.nssf_ee, l.shif, l.ahl_ee, l.paye, l.other_ded, l.advance_rec, l.net, l.nssf_er, l.ahl_er, l.nita])];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + rows.map(x => x.map(q).join(",")).join("\r\n")], { type: "text/csv" })); a.download = "payroll-" + String(r.period).slice(0, 7) + ".csv"; a.click(); };
  $("#view").onclick = async e => {
    const tr = e.target.closest("tr[data-id]"), ra = e.target.closest("tr[data-a]");
    if (tr) { const lid = Number(tr.dataset.id), l = L.find(z => z.id === lid);
      if (e.target.closest("[data-slip]")) return payslipShow(lid);
      if (e.target.closest("[data-rm]")) { if (!confirm("Leave " + l.name + " out of this run?")) return; const x = await db.rpc("payroll_line_remove", { p_id: lid }); return x.error ? fail(x) : again(); }
      if (e.target.closest("[data-edit]")) return hrDlg("Pay for " + esc(l.name), `<div class="grid"><label>${l.basis === "Monthly" ? "Part of the month worked (1 = full)" : l.basis === "Daily" ? "Days worked" : "Hours worked"}<input name="u" type="number" step="0.01" min="0" value="${Number(l.units)}" required></label><label>Extra pay (bonus, overtime)<input name="x" type="number" step="0.01" min="0" value="${Number(l.extras)}"></label>
        <label>Advance to recover (owed ${pyN(l.advance_balance)})<input name="a" type="number" step="0.01" min="0" max="${Number(l.advance_balance)}" value="${Number(l.advance_rec)}"></label><label>Other deduction (kept by the business)<input name="o" type="number" step="0.01" min="0" value="${Number(l.other_ded)}"></label><label class="full">Note<input name="n" maxlength="200" value="${esc(l.note || "")}"></label></div>
        <p style="color:var(--mut)">Rate: ${pyN(l.basic_rate)}${Number(l.allow_rate) ? " + allowances " + pyN(l.allow_rate) : ""} per ${l.basis === "Monthly" ? "month" : l.basis === "Daily" ? "day" : "hour"}. Change the rate itself under People &gt; Pay terms and prepare the run again.</p>`,
        async el => { const x = await db.rpc("payroll_line_set", { p_id: lid, p_units: Number(el.u.value), p_extras: Number(el.x.value || 0), p_advance: Number(el.a.value || 0), p_other: Number(el.o.value || 0), p_note: el.n.value || null }); if (x.error) return x.error.message; setTimeout(again, 50); }); }
    if (ra && e.target.closest("[data-remit]")) { const a = ra.dataset.a, m = D.remit.find(z => z.authority === a);
      hrDlg("Record payment to " + esc(a), `<p>${esc(PY_AUTH[a])}: KES <b>${pyN(m.amount)}</b> for ${esc(pyMonth(r.period))}.</p><div class="grid"><label>Paid by<select name="pm"><option>Bank</option><option>M-Pesa</option><option>Cash</option></select></label><label>Date<input name="d" type="date" value="${iso(new Date())}" max="${iso(new Date())}" required></label><label class="full">Reference (payment slip or receipt number)<input name="ref" maxlength="60"></label></div>`,
        async el => { const x = await db.rpc("payroll_remit", { p_run: id, p_authority: a, p_payment: el.pm.value, p_date: el.d.value, p_ref: el.ref.value || null }); if (x.error) return x.error.message; setTimeout(again, 50); }, "Record"); } };
}

async function payslipShow(lineId) {
  const x = await db.rpc("payslip_data", { p_line: lineId }); if (x.error) return toast(x.error.message);
  const d = x.data, l = d.line, e = d.employee, row = (k, v, b) => Number(v) ? `<tr><td>${esc(k)}</td><td align="right">${b ? "<b>" : ""}${pyN(v)}${b ? "</b>" : ""}</td></tr>` : "";
  const html = head("PAYSLIP", e.emp_no) + `<table style="margin-top:6px"><tr><th style="width:22%">Name</th><td>${esc(e.name)}</td><th style="width:18%">Pay period</th><td>${esc(pyMonth(d.period))}</td></tr><tr><th>Position</th><td>${esc([e.position, e.department].filter(Boolean).join(", "))}</td><th>Paid on</th><td>${esc(d.paid_on || "Not yet paid")}${d.payment ? " (" + esc(d.payment) + ")" : ""}</td></tr>
    <tr><th>KRA PIN</th><td>${esc(e.kra_pin || "")}</td><th>NSSF no.</th><td>${esc(e.nssf_no || "")}</td></tr><tr><th>National ID</th><td>${esc(e.national_id || "")}</td><th>SHIF no.</th><td>${esc(e.shif_no || "")}</td></tr></table>
    <table style="margin-top:10px;width:100%"><thead><tr><th align="left">Earnings (KES)</th><th></th></tr></thead><tbody>${row(l.basis === "Monthly" ? "Basic pay" : "Basic pay (" + Number(l.units) + (l.basis === "Daily" ? " days" : " hours") + ")", l.basic_pay)}${row("Allowances", l.allow_pay)}${row("Extra pay", l.extras)}<tr><th align="left">Gross pay</th><th align="right">${pyN(l.gross)}</th></tr></tbody></table>
    <table style="margin-top:10px;width:100%"><thead><tr><th align="left">Deductions (KES)</th><th></th></tr></thead><tbody>${row("NSSF", l.nssf_ee)}${row("SHIF", l.shif)}${row("Affordable Housing Levy", l.ahl_ee)}${row("PAYE (after personal relief " + pyN(l.relief) + ")", l.paye)}${row("Other deduction", l.other_ded)}${row("Advance recovered", l.advance_rec)}</tbody></table>
    <table style="margin-top:10px;width:100%"><tr><th align="left" style="font-size:1.1em">NET PAY (KES)</th><th align="right" style="font-size:1.1em">${pyN(l.net)}</th></tr></table>
    <p style="font-size:.85em;margin-top:10px">Taxable pay: KES ${pyN(l.taxable)}. Employer also contributes NSSF KES ${pyN(l.nssf_er)}, housing levy KES ${pyN(l.ahl_er)} and NITA KES ${pyN(l.nita)}.${d.status !== "Paid" ? " <b>Draft: not yet paid.</b>" : ""}</p>`;
  printHtml(html, e.name + " payslip " + String(d.period).slice(0, 7) + ".pdf");
}

async function myPayslipsPage() {
  const x = await db.rpc("my_payslips"); if (x.error) { $("#view").innerHTML = `<div class="card"><h2>My payslips</h2><p>${esc(x.error.message)}</p></div>`; return; }
  if (!x.data) { $("#view").innerHTML = `<h2>My payslips</h2><div class="card"><p>Your login is not linked to a staff record, so there are no payslips to show. Ask the owner to link it in <b>People</b>.</p></div>`; return; }
  $("#view").innerHTML = `<h2>My payslips</h2><p style="color:var(--mut);margin-top:0">${esc(x.data.name)}. A payslip appears here once that month's pay has been paid.</p><div class="wrap"><table><thead><tr><th>Month</th><th>Gross</th><th>Net pay</th><th>Paid on</th><th></th></tr></thead><tbody>${x.data.slips.map(s => `<tr data-id="${s.id}"><td><b>${esc(pyMonth(s.period))}</b></td><td class="n">${pyN(s.gross)}</td><td class="n">${pyN(s.net)}</td><td>${esc(s.paid_on || "")}</td><td class="acts"><button class="btn sm" data-slip>Open</button></td></tr>`).join("") || '<tr><td colspan="5"><div class="empty">No payslips yet.</div></td></tr>'}</tbody></table></div>`;
  $("#view").onclick = e => { const b = e.target.closest("[data-slip]"); if (b) payslipShow(Number(b.closest("tr").dataset.id)); };
}
HR_PAGES.mypayslips = myPayslipsPage;

// ---- rates
const PY_RATE_LABEL = { paye: "PAYE (income tax)", nssf: "NSSF", shif: "SHIF (health)", ahl: "Affordable Housing Levy", nita: "NITA levy" };
const pyShow = (k, v) => k === "paye" ? v.bands.map(b => (b[0] == null ? "the rest" : "first " + kes(b[0])) + " at " + +(b[1] * 100).toFixed(2) + "%").join(", ") + "; relief " + kes(v.relief) + " a month" : k === "nssf" ? +(v.rate * 100).toFixed(2) + "% each (staff and employer) of pay up to " + kes(v.uel) + " (lower limit " + kes(v.lel) + ")" : k === "shif" ? +(v.rate * 100).toFixed(3) + "% of gross pay, at least " + kes(v.min) : k === "ahl" ? +(v.rate * 100).toFixed(2) + "% each (staff and employer) of gross pay" : kes(v.amount) + " per employee per month";
async function payrollRates() {
  const x = await db.rpc("payroll_rates_list"); if (x.error) return toast(x.error.message);
  const M = can("payroll.manage"), f = $("#dlgForm"), R = x.data;
  f.innerHTML = `<h2>Statutory rates</h2><div class="card" style="border-left:4px solid var(--warn,#c80)">These were set from public sources in November 2026. <b>They have not been confirmed with KRA, NSSF, SHA or NITA.</b> Confirm each one before running real payroll, and add a new dated rate whenever the law changes; old runs keep the rate they were made with.</div>
    <table><thead><tr><th>Rate</th><th>From</th><th>Details</th></tr></thead><tbody>${R.map(r => `<tr><td><b>${esc(PY_RATE_LABEL[r.key])}</b></td><td>${esc(r.effective_from)}</td><td><small>${esc(pyShow(r.key, r.value))}</small></td></tr>`).join("")}</tbody></table>
    ${M ? `<h3>Add or change a rate</h3><div class="grid"><label>Which<select id="pyk">${Object.entries(PY_RATE_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label><label>Applies from<input id="pyf" type="date" value="${iso(new Date()).slice(0, 8)}01"></label></div><div id="pyfields" class="grid"></div><div class="bar"><button class="btn sm" type="button" id="pysave">Save rate</button></div>` : ""}
    <p class="msg bad" id="hrdm"></p><div class="bar"><button class="btn ghost" value="cancel" formnovalidate>Close</button></div>`;
  f.oninput = null; f.onchange = null; f.onsubmit = null; f.onclick = null;
  const cur = k => R.find(r => r.key === k).value, pc = v => +(v * 100).toFixed(3);
  const draw = () => { if (!M) return; const k = $("#pyk").value, v = cur(k);
    $("#pyfields").innerHTML = k === "paye" ? `<label class="full">Bands, as "amount:percent" separated by commas; write rest for the last<input id="pyb" value="${v.bands.map(b => (b[0] == null ? "rest" : b[0]) + ":" + pc(b[1])).join(", ")}"></label><label>Personal relief a month<input id="pyr" type="number" step="0.01" value="${v.relief}"></label>`
      : k === "nssf" ? `<label>Rate %<input id="pyr" type="number" step="0.01" value="${pc(v.rate)}"></label><label>Lower limit<input id="pyl" type="number" value="${v.lel}"></label><label>Upper limit<input id="pyu" type="number" value="${v.uel}"></label>`
      : k === "shif" ? `<label>Rate %<input id="pyr" type="number" step="0.001" value="${pc(v.rate)}"></label><label>Minimum<input id="pym2" type="number" value="${v.min}"></label>`
      : k === "ahl" ? `<label>Rate %<input id="pyr" type="number" step="0.01" value="${pc(v.rate)}"></label>` : `<label>Amount per employee<input id="pya" type="number" step="0.01" value="${v.amount}"></label>`; };
  if (M) { $("#pyk").onchange = draw; draw();
    $("#pysave").onclick = async () => { const k = $("#pyk").value; let val;
      try { if (k === "paye") val = { bands: $("#pyb").value.split(",").map(s => { const [a, p] = s.split(":").map(z => z.trim()); return [/^rest$/i.test(a) ? null : Number(a), Number(p) / 100]; }), relief: Number($("#pyr").value) };
        else if (k === "nssf") val = { rate: Number($("#pyr").value) / 100, lel: Number($("#pyl").value), uel: Number($("#pyu").value) };
        else if (k === "shif") val = { rate: Number($("#pyr").value) / 100, min: Number($("#pym2").value) };
        else if (k === "ahl") val = { rate: Number($("#pyr").value) / 100 }; else val = { amount: Number($("#pya").value) }; } catch (_) { $("#hrdm").textContent = "Check the figures."; return; }
      if (JSON.stringify(val).includes("null,NaN") || JSON.stringify(val).includes("NaN")) { $("#hrdm").textContent = "Check the figures: use numbers only."; return; }
      const y = await db.rpc("payroll_rates_set", { p_key: k, p_from: $("#pyf").value, p_value: val, p_note: "Changed in the app" }); if (y.error) { $("#hrdm").textContent = y.error.message; return; } toast("Rate saved"); payrollRates(); }; }
  if (!$("#dlg").open) $("#dlg").showModal();
}
