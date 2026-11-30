/* Franksomi Records – Leave and attendance (v52). Loaded after recruit.js, before app.js. */
const lvDay = t => t ? new Date(String(t).slice(0, 10) + "T12:00:00").toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" }) : "";
const lvRange = (a, b) => a === b ? lvDay(a) : lvDay(a) + " to " + lvDay(b);
const lvTag = s => `<span class="tag ${s === "Approved" ? "ok" : s === "Pending" ? "imp" : "bad"}">${esc(s)}</span>`;
const lvNum = n => n == null ? "no limit" : String(Math.round(Number(n) * 10) / 10);

async function myLeavePage() {
  const r = await db.rpc("my_leave"); if (r.error) { $("#view").innerHTML = `<div class="card"><h2>My leave</h2><p>${esc(r.error.message)}</p></div>`; return; }
  const d = r.data;
  if (!d) { $("#view").innerHTML = `<h2>My leave</h2><div class="card"><p>Your login is not linked to a staff record yet, so there is no leave to show. Ask the owner to link it in <b>People</b>.</p></div>`; return; }
  $("#view").innerHTML = `<h2>My leave</h2><p style="color:var(--mut);margin-top:0">${esc(d.name)}. Ask for leave here; your manager approves or declines it and you get an SMS.</p>
    <div class="cards">${d.balances.filter(b => !b.unlimited).map(b => `<div class="card"><small>${esc(b.type)}</small><b>${lvNum(b.available)}</b><small>days left of ${lvNum(Number(b.earned) + Number(b.carried))} · ${lvNum(b.taken)} taken${Number(b.pending) ? " · " + lvNum(b.pending) + " waiting" : ""}</small></div>`).join("")}</div>
    <h3>Ask for leave</h3><form id="lvf" class="grid"><label>Type<select name="type">${d.types.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select></label><label>First day<input name="from" type="date" required></label><label>Last day<input name="to" type="date" required></label>
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="half" style="width:auto"> Half day (one day only)</label><label class="full">Reason (optional)<input name="reason" maxlength="500"></label><div class="full"><button class="btn sm">Send request</button> <span class="msg" id="lvm"></span></div></form>
    <h3>My requests</h3><div class="wrap"><table><thead><tr><th>Type</th><th>Dates</th><th>Days</th><th>Status</th><th>Note</th><th></th></tr></thead><tbody>${d.requests.map(q => `<tr data-id="${q.id}"><td>${esc(q.type)}</td><td>${esc(lvRange(q.starts_on, q.ends_on))}</td><td class="n">${lvNum(q.days)}</td><td>${lvTag(q.status)}</td><td><small>${esc(q.note || q.reason || "")}</small></td><td class="acts">${q.status === "Pending" || q.status === "Approved" ? '<button class="btn sm ghost" data-cancel>Cancel</button>' : ""}</td></tr>`).join("") || '<tr><td colspan="6"><div class="empty">No requests yet.</div></td></tr>'}</tbody></table></div>`;
  const f = $("#lvf"), say = (t, bad) => { $("#lvm").className = "msg " + (bad ? "bad" : "ok"); $("#lvm").textContent = t; };
  f.onsubmit = async e => { e.preventDefault(); const x = await db.rpc("leave_request", { p_emp: d.employee_id, p_type: Number(f.type.value), p_from: f.from.value, p_to: f.to.value, p_half: f.half.checked, p_reason: f.reason.value || null }); if (x.error) return say(x.error.message, true); toast("Request sent (" + x.data.days + " day(s))"); myLeavePage(); };
  $("#view").onclick = async e => { const b = e.target.closest("[data-cancel]"); if (!b) return; if (!confirm("Cancel this request?")) return; const x = await db.rpc("leave_cancel", { p_id: Number(b.closest("tr").dataset.id) }); x.error ? toast(x.error.message) : myLeavePage(); };
}
HR_PAGES.myleave = myLeavePage;

async function leavePage() {
  const [ov, pol, types, hol, emps] = await Promise.all([db.rpc("leave_overview"), db.rpc("leave_policy"), db.from("leave_types").select("*").order("sort").order("id"), db.from("public_holidays").select("*").order("on_date"), can("hr.manage") ? db.from("employees").select("id,full_name,status").order("full_name") : { data: [] }]);
  if (ov.error) { $("#view").innerHTML = `<div class="card"><h2>Leave</h2><p>${esc(ov.error.message)}</p></div>`; return; }
  const O = ov.data, T = types.data || [], H = hol.data || [], E = (emps.data || []).filter(e => e.status !== "Exited"), P = pol.data || { saturday: true }, A = can("leave.approve"), M = can("hr.manage"), today = iso(new Date());
  const bt = [...new Set(O.balances.flatMap(b => (b.by_type || []).map(x => x.type)))];
  $("#view").innerHTML = `<h2>Leave</h2><p style="color:var(--mut);margin-top:0">Requests waiting for you, who is away, and what everyone has left. Sundays and public holidays are not counted as leave days; Saturdays ${P.saturday ? "are" : "are not"} counted.</p>
    <div class="cards"><div class="card"><small>Waiting for a decision</small><b>${O.pending.length}</b></div><div class="card"><small>Away in the next 14 days</small><b>${O.away.length}</b></div></div>
    <div class="bar">${M ? '<button class="btn" id="lvrec">Record leave for someone</button><button class="btn ghost" id="lvtypes">Leave types</button><button class="btn ghost" id="lvhol">Public holidays</button>' : ""}</div>
    <h3>Waiting for a decision</h3><div class="wrap"><table><thead><tr><th>Who</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Asked</th><th></th></tr></thead><tbody>${O.pending.map(r => `<tr data-id="${r.id}"><td><b>${esc(r.name)}</b></td><td>${esc(r.type)}</td><td>${esc(lvRange(r.starts_on, r.ends_on))}</td><td class="n">${lvNum(r.days)}</td><td><small>${esc(r.reason || "")}</small></td><td><small>${esc(String(r.created_at).slice(0, 10))}</small></td><td class="acts">${A ? '<button class="btn sm" data-yes>Approve</button> <button class="btn sm warn" data-no>Decline</button>' : ""}</td></tr>`).join("") || '<tr><td colspan="7"><div class="empty">Nothing waiting.</div></td></tr>'}</tbody></table></div>
    <h3>Away soon</h3>${O.away.length ? `<ul style="margin:0">${O.away.map(a => `<li><b>${esc(a.name)}</b>: ${esc(a.type)}, ${esc(lvRange(a.starts_on, a.ends_on))}</li>`).join("")}</ul>` : '<p style="color:var(--mut);margin:0">Nobody.</p>'}
    <h3>Days left this year</h3><div class="wrap"><table><thead><tr><th>Name</th>${bt.map(n => `<th>${esc(n)}</th>`).join("")}</tr></thead><tbody>${O.balances.map(b => `<tr><td><b>${esc(b.name)}</b></td>${bt.map(n => { const x = (b.by_type || []).find(y => y.type === n); return `<td class="n">${x ? lvNum(x.available) + (Number(x.pending) ? ` <small>(+${lvNum(x.pending)} asked)</small>` : "") : ""}</td>`; }).join("")}</tr>`).join("") || `<tr><td colspan="${bt.length + 1}"><div class="empty">No staff yet.</div></td></tr>`}</tbody></table></div>
    <h3>Recent decisions</h3><div class="wrap"><table><thead><tr><th>Who</th><th>Type</th><th>Dates</th><th>Days</th><th>Status</th><th>Note</th><th></th></tr></thead><tbody>${O.recent.map(r => `<tr data-id="${r.id}"><td>${esc(r.name)}</td><td>${esc(r.type)}</td><td>${esc(lvRange(r.starts_on, r.ends_on))}</td><td class="n">${lvNum(r.days)}</td><td>${lvTag(r.status)}</td><td><small>${esc(r.note || "")}</small></td><td class="acts">${r.status === "Approved" ? '<button class="btn sm ghost" data-cancel>Cancel</button>' : ""}</td></tr>`).join("") || '<tr><td colspan="7"><div class="empty">None yet.</div></td></tr>'}</tbody></table></div>`;
  $("#view").onclick = async e => { const tr = e.target.closest("tr[data-id]"); if (!tr) return; const id = Number(tr.dataset.id);
    if (e.target.closest("[data-yes]")) { const x = await db.rpc("leave_decide", { p_id: id, p_approve: true, p_note: null }); return x.error ? toast(x.error.message) : leavePage(); }
    if (e.target.closest("[data-no]")) return hrDlg("Decline this request", `<label>Reason (they receive it by SMS)<input name="why" required maxlength="300"></label>`, async el => { const x = await db.rpc("leave_decide", { p_id: id, p_approve: false, p_note: el.why.value }); if (x.error) return x.error.message; setTimeout(leavePage, 50); }, "Decline");
    if (e.target.closest("[data-cancel]") && confirm("Cancel this approved leave?")) { const x = await db.rpc("leave_cancel", { p_id: id }); x.error ? toast(x.error.message) : leavePage(); } };
  if ($("#lvrec")) $("#lvrec").onclick = () => hrDlg("Record leave for someone", `<div class="grid"><label>Who<select name="emp">${E.map(e => `<option value="${e.id}">${esc(e.full_name)}</option>`).join("")}</select></label><label>Type<select name="type">${T.filter(t => t.active).map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select></label><label>First day<input name="from" type="date" required></label><label>Last day<input name="to" type="date" required></label>
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="half" style="width:auto"> Half day</label><label class="full">Reason<input name="reason"></label>${A ? '<label class="full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="now" style="width:auto" checked> Approve it now</label>' : ""}</div>`, async el => {
    const x = await db.rpc("leave_request", { p_emp: Number(el.emp.value), p_type: Number(el.type.value), p_from: el.from.value, p_to: el.to.value, p_half: el.half.checked, p_reason: el.reason.value || null }); if (x.error) return x.error.message;
    if (A && el.now && el.now.checked) { const y = await db.rpc("leave_decide", { p_id: x.data.id, p_approve: true, p_note: null }); if (y.error) return "Saved as waiting, but it could not be approved: " + y.error.message; } setTimeout(leavePage, 50); });
  if ($("#lvtypes")) $("#lvtypes").onclick = () => lvTypes(T, P);
  if ($("#lvhol")) $("#lvhol").onclick = () => lvHolidays(H);
}
HR_PAGES.leave = leavePage;

function lvTypes(T, P) {
  const f = $("#dlgForm");
  f.innerHTML = `<h2>Leave types</h2><p style="color:var(--mut);margin-top:0">Days a year, how they are earned, and whether sick days and the like count calendar days. The starting values follow the Employment Act minimums as publicly reported; check them with your own advisor and your contracts.</p>
    <table><thead><tr><th>Name</th><th>Days a year</th><th>Earned</th><th>Calendar days</th><th>Carry over</th><th>Active</th><th></th></tr></thead><tbody>${T.map(t => `<tr data-t="${t.id}"><td>${esc(t.name)}</td><td><input type="number" step="0.5" min="0" value="${t.days_per_year ?? ""}" placeholder="no limit" style="width:90px" data-k="days_per_year"></td><td><select data-k="accrual"><option ${t.accrual === "Monthly" ? "selected" : ""}>Monthly</option><option ${t.accrual === "Upfront" ? "selected" : ""}>Upfront</option></select></td>
      <td><input type="checkbox" data-k="calendar_days" ${t.calendar_days ? "checked" : ""} style="width:auto"></td><td><input type="number" step="0.5" min="0" value="${t.carry_over_max}" style="width:70px" data-k="carry_over_max"></td><td><input type="checkbox" data-k="active" ${t.active ? "checked" : ""} style="width:auto"></td><td><button class="btn sm" type="button" data-save>Save</button></td></tr>`).join("")}</tbody></table>
    <div class="bar"><input id="lvnn" placeholder="New leave type" maxlength="40"><button class="btn sm" type="button" id="lvna">Add</button></div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="lvsat" ${P.saturday ? "checked" : ""} style="width:auto"> Saturdays count as working days for leave</label>
    <p class="msg bad" id="hrdm"></p><div class="bar"><button class="btn ghost" value="cancel" formnovalidate>Close</button></div>`;
  f.oninput = null; f.onchange = null; f.onsubmit = null;
  f.onclick = async e => { const b = e.target.closest("button"); if (!b || b.type !== "button") return; let x;
    if (b.id === "lvna") x = await db.from("leave_types").insert({ name: $("#lvnn").value, days_per_year: null });
    else if (b.dataset.save != null) { const tr = b.closest("tr"), g = k => tr.querySelector(`[data-k="${k}"]`), row = { days_per_year: g("days_per_year").value === "" ? null : Number(g("days_per_year").value), accrual: g("accrual").value, calendar_days: g("calendar_days").checked, carry_over_max: Number(g("carry_over_max").value || 0), active: g("active").checked }; x = await db.from("leave_types").update(row).eq("id", Number(tr.dataset.t)); }
    else return; if (x.error) { $("#hrdm").textContent = x.error.message; return; } toast("Saved"); if (b.id === "lvna") { $("#dlg").close(); leavePage(); } };
  f.querySelector("#lvsat").onchange = async ev => { const x = await db.rpc("leave_policy_set", { p_saturday: ev.target.checked }); x.error ? toast(x.error.message) : toast("Saved"); };
  $("#dlg").showModal();
}
function lvHolidays(H) {
  const f = $("#dlgForm"), today = iso(new Date());
  f.innerHTML = `<h2>Public holidays</h2><p style="color:var(--mut);margin-top:0">These days are not counted as leave. Fixed-date holidays for 2026 to 2028 are included. <b>Add</b> the ones that move (Good Friday, Easter Monday, Eid) and any holiday moved to a Monday because it fell on a Sunday, from the Kenya Gazette.</p>
    <table><tbody>${H.filter(h => h.on_date >= today).map(h => `<tr><td>${esc(lvDay(h.on_date))} ${esc(h.on_date.slice(0, 4))}</td><td>${esc(h.name)}</td><td class="acts"><button class="btn sm warn" type="button" data-d="${esc(h.on_date)}">Remove</button></td></tr>`).join("") || "<tr><td>None ahead</td></tr>"}</tbody></table>
    <div class="bar"><input id="lvhd" type="date"><input id="lvhn" placeholder="Name, e.g. Good Friday" maxlength="60"><button class="btn sm" type="button" id="lvha">Add</button></div><p class="msg bad" id="hrdm"></p><div class="bar"><button class="btn ghost" value="cancel" formnovalidate>Close</button></div>`;
  f.oninput = null; f.onchange = null; f.onsubmit = null;
  f.onclick = async e => { const b = e.target.closest("button"); if (!b || b.type !== "button") return; let x;
    if (b.id === "lvha") x = await db.from("public_holidays").insert({ on_date: $("#lvhd").value, name: $("#lvhn").value }); else if (b.dataset.d) x = await db.from("public_holidays").delete().eq("on_date", b.dataset.d); else return;
    if (x.error) { $("#hrdm").textContent = x.error.message; return; } $("#dlg").close(); leavePage(); };
  $("#dlg").showModal();
}

// ---- attendance register ----
async function attendancePage() {
  const today = iso(new Date()), ST = ["Present", "Late", "Half day", "Absent", "Off"];
  $("#view").innerHTML = `<h2>Attendance</h2><p style="color:var(--mut);margin-top:0">A daily register: mark who came in. People on approved leave and Sundays or public holidays show up automatically. Changing a day more than 2 days back needs a reason, which is kept.</p>
    <div class="bar"><label>Day <input type="date" id="atd" value="${today}" max="${today}"></label><button class="btn sm ghost" id="atall">Mark everyone present</button><button class="btn sm" id="atsave">Save the day</button><span class="msg" id="atm"></span></div>
    <div class="wrap"><table><thead><tr><th>Name</th><th>Status</th><th>Note</th></tr></thead><tbody id="attb"></tbody></table></div>
    <h3>Month summary</h3><div class="bar"><input type="month" id="atmo" value="${today.slice(0, 7)}" max="${today.slice(0, 7)}"><button class="btn sm ghost" id="atcsv">Download CSV</button></div><div class="wrap"><table><thead><tr><th>Name</th><th>Present</th><th>Late</th><th>Half days</th><th>Absent</th><th>On leave</th></tr></thead><tbody id="atmt"></tbody></table></div>`;
  let rows = [], sum = [];
  const say = (t, bad) => { $("#atm").className = "msg " + (bad ? "bad" : "ok"); $("#atm").textContent = t; };
  const loadDay = async () => { const x = await db.rpc("attendance_day", { p_day: $("#atd").value }); if (x.error) { say(x.error.message, true); return; } rows = x.data;
    $("#attb").innerHTML = rows.map(r => `<tr data-e="${r.employee_id}"><td><b>${esc(r.name)}</b></td><td><select data-s><option value="">${r.auto ? esc(r.auto) + " (automatic)" : "Not recorded"}</option>${ST.map(s => `<option ${r.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></td><td><input data-n value="${esc(r.note || "")}" maxlength="200" placeholder="Optional"></td></tr>`).join("") || '<tr><td colspan="3"><div class="empty">No active staff. Add people under People.</div></td></tr>'; };
  const loadMonth = async () => { const [y, m] = $("#atmo").value.split("-").map(Number); const x = await db.rpc("attendance_month", { p_year: y, p_month: m }); if (x.error) return; sum = x.data;
    $("#atmt").innerHTML = sum.map(r => `<tr><td>${esc(r.name)}</td><td class="n">${r.present}</td><td class="n">${r.late}</td><td class="n">${r.half}</td><td class="n">${r.absent}</td><td class="n">${lvNum(r.leave_days)}</td></tr>`).join("") || '<tr><td colspan="6"><div class="empty">Nothing recorded.</div></td></tr>'; };
  $("#atd").onchange = loadDay; $("#atmo").onchange = loadMonth;
  $("#atall").onclick = () => { $("#attb").querySelectorAll("tr[data-e]").forEach(tr => { const s = tr.querySelector("[data-s]"); if (!s.value && !rows.find(r => r.employee_id === Number(tr.dataset.e)).auto) s.value = "Present"; }); };
  $("#atsave").onclick = async () => { const list = [...$("#attb").querySelectorAll("tr[data-e]")].filter(tr => tr.querySelector("[data-s]").value).map(tr => ({ employee_id: Number(tr.dataset.e), status: tr.querySelector("[data-s]").value, note: tr.querySelector("[data-n]").value || null }));
    if (!list.length) return say("Choose a status for at least one person.", true); const old = $("#atd").value < iso(new Date(Date.now() - 2 * 864e5)); let why = null;
    if (old && rows.some(r => r.status && list.find(l => l.employee_id === r.employee_id && l.status !== r.status))) { why = prompt("This day is more than 2 days ago. Why are you changing it?"); if (!why) return; }
    const x = await db.rpc("attendance_mark", { p_day: $("#atd").value, p_rows: list, p_reason: why }); if (x.error) return say(x.error.message, true); say(x.data.saved + " saved."); loadDay(); loadMonth(); };
  $("#atcsv").onclick = () => { const q = v => '"' + String(v ?? "").replace(/"/g, '""') + '"', csv = [["Name", "Present", "Late", "Half days", "Absent", "On leave"].map(q).join(","), ...sum.map(r => [r.name, r.present, r.late, r.half, r.absent, r.leave_days].map(q).join(","))].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })); a.download = "attendance-" + $("#atmo").value + ".csv"; a.click(); };
  loadDay(); loadMonth();
}
HR_PAGES.attendance = attendancePage;
