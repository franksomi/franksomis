/* Franksomi Records – People (HR) core, v50: staff register, departments and positions, contracts, documents, checklists, pay terms. Loaded before app.js. */
window.HR_PAGES = window.HR_PAGES || {};
const HR_DOCK = ["ID copy", "KRA PIN certificate", "NSSF card", "SHIF card", "CV", "Certificate or diploma", "Signed contract", "Offer letter", "Warning or disciplinary", "Other"];
const HR_CK = ["Permanent", "Fixed-term", "Casual", "Probation", "Internship", "Commission only"];
const hrDay = t => String(t || "").slice(0, 10);
const hrTag = (st) => `<span class="tag ${st === "Active" ? "ok" : st === "Suspended" ? "imp" : "bad"}">${esc(st)}</span>`;
const hrDays = (n, word) => n < 0 ? `<span class="tag bad">${word} ${-n} d ago</span>` : n === 0 ? `<span class="tag bad">${word} today</span>` : `<span class="tag ${n <= 14 ? "bad" : "imp"}">${word} in ${n} d</span>`;
function hrDlg(title, body, onSave, saveText) {
  const f = $("#dlgForm"); f.innerHTML = `<h2>${title}</h2>${body}<p class="msg bad" id="hrdm"></p><div class="bar" style="margin-top:14px"><button class="btn" value="save">${saveText || "Save"}</button><button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div>`;
  f.oninput = null; f.onclick = null; f.onchange = null;
  f.onsubmit = async e => { if (e.submitter && e.submitter.value !== "save") return; e.preventDefault(); $("#hrdm").textContent = ""; const r = await onSave(f.elements); if (r === false) return; if (typeof r === "string") { $("#hrdm").textContent = r; return; } $("#dlg").close(); };
  $("#dlg").showModal();
}
const hrVal = (el, k) => (el[k].value || "").trim() || null;

async function hrPage() {
  const M = can("hr.manage");
  if (!M) {
    const d = await db.rpc("hr_directory"); if (d.error) { $("#view").innerHTML = `<div class="card"><h2>People</h2><p>${esc(d.error.message)}</p></div>`; return; }
    $("#view").innerHTML = `<h2>People</h2><p style="color:var(--mut);margin-top:0">The staff directory: names, jobs and phone numbers.</p><div class="wrap"><table><thead><tr><th>No.</th><th>Name</th><th>Department</th><th>Position</th><th>Phone</th><th>Since</th></tr></thead><tbody>${d.data.map(x => `<tr><td>${esc(x.emp_no)}</td><td><b>${esc(x.name)}</b></td><td>${esc(x.department || "")}</td><td>${esc(x.position || "")}</td><td>${esc(x.phone || "")}</td><td>${esc(x.hired_on || "")}</td></tr>`).join("") || '<tr><td colspan="6"><div class="empty">Nobody yet.</div></td></tr>'}</tbody></table></div>`;
    return;
  }
  const [emps, depts, poss, tasks, ctr, dash] = await Promise.all([db.from("employees").select("id,emp_no,full_name,phone,status,department_id,position_id,hired_on,probation_ends,exit_on").order("full_name"), db.from("departments").select("*").order("name"), db.from("positions").select("*").order("title"),
    db.from("employee_tasks").select("employee_id,kind,done_on"), db.from("employee_contracts").select("employee_id,kind,starts_on,ends_on"), db.rpc("hr_dashboard")]);
  const E = must(emps) || [], D = must(depts) || [], P = must(poss) || [], T = must(tasks) || [], C = must(ctr) || [], H = must(dash);
  const dn = Object.fromEntries(D.map(x => [x.id, x.name])), pn = Object.fromEntries(P.map(x => [x.id, x.title]));
  const prog = id => { const t = T.filter(x => x.employee_id === id && x.kind === "Onboarding"); return t.length ? [t.filter(x => x.done_on).length, t.length] : null; };
  const noC = new Set(C.map(x => x.employee_id));
  const alerts = [...H.contracts_ending.map(x => ({ id: x.employee_id, t: `${x.name}: ${x.kind.toLowerCase()} contract`, d: x.days, w: "ends" })), ...H.probation_ending.map(x => ({ id: x.employee_id, t: `${x.name}: probation`, d: x.days, w: "ends" })), ...(H.docs_expiring || []).map(x => ({ id: x.employee_id, t: `${x.name}: ${x.title}`, d: x.days, w: "expires" }))].sort((a, b) => a.d - b.d);
  $("#view").innerHTML = `<h2>People</h2><p style="color:var(--mut);margin-top:0">Your staff register: who works for you, in what job, on what contract, with which documents, and what is still outstanding when they join or leave. Personal details are visible only to people you give <b>Staff records</b>; pay terms only to people who may see Staff pay.</p>
    <div class="cards"><div class="card"><small>Active staff</small><b>${H.active}</b></div><div class="card"><small>Suspended</small><b>${H.suspended}</b></div><div class="card"><small>Left</small><b>${H.exited}</b></div><div class="card"><small>Joining checklist open</small><b>${H.onboarding_open}</b></div><div class="card"><small>Active, no contract on file</small><b>${H.no_contract}</b></div>
      ${H.by_department.map(x => `<div class="card"><small>${esc(x.name)}</small><b>${x.n}</b></div>`).join("")}</div>
    ${alerts.length ? `<div class="box"><b>Needs attention</b><ul style="margin:6px 0 0">${alerts.map(a => `<li><a href="#" data-emp="${a.id}">${esc(a.t)}</a> ${hrDays(a.d, a.w)}</li>`).join("")}</ul></div>` : ""}
    <div class="bar"><button class="btn" id="hrnew">+ New employee</button><button class="btn ghost" id="hrorg">Departments &amp; positions</button><button class="btn ghost" id="hrtpl">Checklists</button>
      <select id="hrf" aria-label="Show"><option value="Active">Active</option><option value="Suspended">Suspended</option><option value="Exited">Left</option><option value="all">Everyone</option></select><input id="hrq" placeholder="Search name, number or phone" style="max-width:240px"></div>
    <div class="wrap"><table><thead><tr><th>No.</th><th>Name</th><th>Department</th><th>Position</th><th>Phone</th><th>Since</th><th>Joining checklist</th><th>Status</th><th></th></tr></thead><tbody id="hrtb"></tbody></table></div>`;
  const draw = () => { const f = $("#hrf").value, q = $("#hrq").value.trim().toLowerCase();
    const rows = E.filter(x => (f === "all" || x.status === f) && (!q || (x.full_name + " " + x.emp_no + " " + (x.phone || "")).toLowerCase().includes(q)));
    $("#hrtb").innerHTML = rows.map(x => { const p = prog(x.id); return `<tr data-id="${x.id}"><td>${esc(x.emp_no)}</td><td><b>${esc(x.full_name)}</b></td><td>${esc(dn[x.department_id] || "")}</td><td>${esc(pn[x.position_id] || "")}</td><td>${esc(x.phone || "")}</td><td>${esc(x.hired_on || "")}</td>
      <td>${p ? (p[0] === p[1] ? '<span class="tag ok">Done</span>' : `${p[0]} of ${p[1]}`) : ""}${x.status === "Active" && !noC.has(x.id) ? ' <span class="tag imp">No contract</span>' : ""}</td><td>${hrTag(x.status)}</td><td class="acts"><button class="btn sm" data-open>Open</button></td></tr>`; }).join("") || '<tr><td colspan="9"><div class="empty">No one here. Press “+ New employee”.</div></td></tr>'; };
  $("#hrf").onchange = draw; $("#hrq").oninput = draw; draw();
  $("#view").onclick = e => { const a = e.target.closest("[data-emp]"); if (a) { e.preventDefault(); return hrEmployee(Number(a.dataset.emp)); } const r = e.target.closest("tr[data-id]"); if (r && e.target.closest("[data-open]")) hrEmployee(Number(r.dataset.id)); };
  $("#hrnew").onclick = () => hrEmpForm(null, D, P, async id => { hrEmployee(id); });
  $("#hrorg").onclick = () => hrOrg(D, P);
  $("#hrtpl").onclick = hrTemplates;
}
HR_PAGES.hr = hrPage;

function hrEmpFields(e, D, P) {
  const v = k => esc(e && e[k] != null ? e[k] : ""), sel = (k, rows, lab) => `<select name="${k}"><option value="">None</option>${rows.map(r => `<option value="${r.id}" ${e && e[k] === r.id ? "selected" : ""}>${esc(lab(r))}</option>`).join("")}</select>`;
  return `<div class="grid"><label>Full name<input name="full_name" value="${v("full_name")}" required maxlength="80" autocomplete="off"></label><label>Phone<input name="phone" value="${v("phone")}" inputmode="tel" placeholder="0712 345 678"></label>
    <label>National ID number<input name="national_id" value="${v("national_id")}" autocomplete="off"></label><label>KRA PIN<input name="kra_pin" value="${v("kra_pin")}" placeholder="A123456789B" autocomplete="off"></label>
    <label>NSSF number<input name="nssf_no" value="${v("nssf_no")}" autocomplete="off"></label><label>SHIF number<input name="shif_no" value="${v("shif_no")}" autocomplete="off"></label>
    <label>Email<input name="email" type="email" value="${v("email")}"></label><label>Date of birth<input name="dob" type="date" value="${v("dob")}"></label>
    <label>Department${sel("department_id", D.filter(d => d.active || (e && e.department_id === d.id)), d => d.name)}</label><label>Position${sel("position_id", P.filter(p => p.active || (e && e.position_id === p.id)), p => p.title + (D.find(d => d.id === p.department_id) ? " (" + D.find(d => d.id === p.department_id).name + ")" : ""))}</label>
    <label>Start date<input name="hired_on" type="date" value="${v("hired_on")}"></label><label>Probation ends<input name="probation_ends" type="date" value="${v("probation_ends")}"></label>
    <label>Pay goes to this M-Pesa number<input name="mpesa_phone" value="${v("mpesa_phone")}" inputmode="tel"></label><label>Home area / address<input name="address" value="${v("address")}"></label>
    <label>Next of kin<input name="kin_name" value="${v("kin_name")}"></label><label>Next of kin phone<input name="kin_phone" value="${v("kin_phone")}" inputmode="tel"></label>
    ${e ? `<label>Status<select name="status"><option ${e.status === "Active" ? "selected" : ""}>Active</option><option ${e.status === "Suspended" ? "selected" : ""}>Suspended</option>${e.status === "Exited" ? "<option selected>Exited</option>" : ""}</select></label>` : ""}
    <label class="full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="statutory" style="width:auto" ${!e || e.statutory !== false ? "checked" : ""}> Deduct PAYE, NSSF, SHIF and housing levy from their pay (untick for a contractor who looks after their own)</label>
    <label class="full">Notes<input name="notes" value="${v("notes")}"></label></div>`;
}
function hrEmpRow(el, extra) {
  const n = k => el[k].value ? Number(el[k].value) : null;
  return { full_name: el.full_name.value, phone: hrVal(el, "phone"), national_id: hrVal(el, "national_id"), kra_pin: hrVal(el, "kra_pin"), nssf_no: hrVal(el, "nssf_no"), shif_no: hrVal(el, "shif_no"), email: hrVal(el, "email"), dob: hrVal(el, "dob"),
    department_id: n("department_id"), position_id: n("position_id"), hired_on: hrVal(el, "hired_on"), probation_ends: hrVal(el, "probation_ends"), mpesa_phone: hrVal(el, "mpesa_phone"), statutory: el.statutory.checked, address: hrVal(el, "address"), kin_name: hrVal(el, "kin_name"), kin_phone: hrVal(el, "kin_phone"), notes: hrVal(el, "notes"), ...(extra || {}) };
}
function hrEmpForm(e, D, P, done) {
  hrDlg(e ? "Edit " + esc(e.full_name) : "New employee", hrEmpFields(e, D, P), async el => {
    const row = hrEmpRow(el, e ? { status: el.status.value } : null);
    const x = e ? await db.from("employees").update(row).eq("id", e.id).select("id").single() : await db.from("employees").insert(row).select("id").single();
    if (x.error) return x.error.message; toast("Saved"); done(x.data.id); });
}

function hrOrg(D, P) {
  const f = $("#dlgForm");
  f.innerHTML = `<h2>Departments &amp; positions</h2><div class="grid"><div><h3 style="margin-top:0">Departments</h3><table><tbody>${D.map(d => `<tr><td>${esc(d.name)} ${d.active ? "" : '<span class="tag bad">off</span>'}</td><td class="acts"><button class="btn sm ghost" type="button" data-dt="${d.id}">${d.active ? "Switch off" : "Switch on"}</button> <button class="btn sm warn" type="button" data-dd="${d.id}">Delete</button></td></tr>`).join("") || "<tr><td>None yet</td></tr>"}</tbody></table>
    <div class="bar"><input id="hdn" placeholder="New department" maxlength="60"><button class="btn sm" type="button" id="hda">Add</button></div></div>
    <div><h3 style="margin-top:0">Positions</h3><table><tbody>${P.map(p => `<tr><td>${esc(p.title)} <small>${esc((D.find(d => d.id === p.department_id) || {}).name || "")}</small> ${p.active ? "" : '<span class="tag bad">off</span>'}</td><td class="acts"><button class="btn sm ghost" type="button" data-pt="${p.id}">${p.active ? "Switch off" : "Switch on"}</button> <button class="btn sm warn" type="button" data-pd="${p.id}">Delete</button></td></tr>`).join("") || "<tr><td>None yet</td></tr>"}</tbody></table>
    <div class="bar"><input id="hpn" placeholder="New position" maxlength="60"><select id="hpd"><option value="">Any department</option>${D.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select><button class="btn sm" type="button" id="hpa">Add</button></div></div></div>
    <p class="msg bad" id="hrdm"></p><div class="bar" style="margin-top:14px"><button class="btn ghost" value="cancel" formnovalidate>Close</button></div>`;
  f.oninput = null; f.onchange = null; f.onsubmit = null;
  const go = async x => { if (x.error) { $("#hrdm").textContent = x.error.message; return; } $("#dlg").close(); hrPage(); };
  f.onclick = async e => { const b = e.target.closest("button"); if (!b || b.type !== "button") return; const d = b.dataset;
    if (b.id === "hda") return go(await db.from("departments").insert({ name: $("#hdn").value }));
    if (b.id === "hpa") return go(await db.from("positions").insert({ title: $("#hpn").value, department_id: $("#hpd").value ? Number($("#hpd").value) : null }));
    if (d.dt) { const r = D.find(x => x.id === Number(d.dt)); return go(await db.from("departments").update({ active: !r.active }).eq("id", r.id)); }
    if (d.pt) { const r = P.find(x => x.id === Number(d.pt)); return go(await db.from("positions").update({ active: !r.active }).eq("id", r.id)); }
    if (d.dd && confirm("Delete this department? People in it keep their record but lose the department.")) return go(await db.from("departments").delete().eq("id", Number(d.dd)));
    if (d.pd && confirm("Delete this position?")) return go(await db.from("positions").delete().eq("id", Number(d.pd))); };
  $("#dlg").showModal();
}

async function hrTemplates() {
  const T = must(await db.from("task_templates").select("*").order("kind").order("sort")) || [], f = $("#dlgForm");
  f.innerHTML = `<h2>Checklists</h2><p style="color:var(--mut);margin-top:0">These tasks are copied onto a person's checklist when you add them (joining) or mark them as left (leaving). Changing them does not change checklists already made.</p>
    ${["Onboarding", "Offboarding"].map(k => `<h3>${k === "Onboarding" ? "When someone joins" : "When someone leaves"}</h3><table><tbody>${T.filter(t => t.kind === k).map(t => `<tr><td>${esc(t.task)} ${t.active ? "" : '<span class="tag bad">off</span>'}</td><td class="acts"><button class="btn sm ghost" type="button" data-t="${t.id}">${t.active ? "Switch off" : "Switch on"}</button> <button class="btn sm warn" type="button" data-x="${t.id}">Delete</button></td></tr>`).join("")}</tbody></table>
      <div class="bar"><input data-new="${k}" placeholder="New task" maxlength="120"><button class="btn sm" type="button" data-add="${k}">Add</button></div>`).join("")}
    <p class="msg bad" id="hrdm"></p><div class="bar" style="margin-top:14px"><button class="btn ghost" value="cancel" formnovalidate>Close</button></div>`;
  f.oninput = null; f.onchange = null; f.onsubmit = null;
  f.onclick = async e => { const b = e.target.closest("button"); if (!b || b.type !== "button") return; let x;
    if (b.dataset.add) { const i = f.querySelector(`[data-new="${b.dataset.add}"]`); x = await db.from("task_templates").insert({ kind: b.dataset.add, task: i.value, sort: 200 }); }
    else if (b.dataset.t) { const t = T.find(r => r.id === Number(b.dataset.t)); x = await db.from("task_templates").update({ active: !t.active }).eq("id", t.id); }
    else if (b.dataset.x) x = await db.from("task_templates").delete().eq("id", Number(b.dataset.x)); else return;
    if (x.error) { $("#hrdm").textContent = x.error.message; return; } hrTemplates(); };
  $("#dlg").showModal();
}

async function hrEmployee(id) {
  const D_ = can("hr.docs"), PAY = can("payroll.manage");
  const [er, dr, pr, cr, tr, ur, dc, pt] = await Promise.all([db.from("employees").select("*").eq("id", id).single(), db.from("departments").select("*").order("name"), db.from("positions").select("*").order("title"), db.from("employee_contracts").select("*").eq("employee_id", id).order("starts_on", { ascending: false }),
    db.from("employee_tasks").select("*").eq("employee_id", id).order("sort").order("id"), db.rpc("hr_user_options"), D_ ? db.from("employee_docs").select("*").eq("employee_id", id).order("expires_on", { ascending: true, nullsFirst: false }) : { data: [] }, PAY ? db.from("emp_pay_terms").select("*").eq("employee_id", id).order("effective_from", { ascending: false }) : { data: [] }]);
  const e = must(er), D = must(dr) || [], P = must(pr) || [], C = must(cr) || [], T = must(tr) || [], U = ur.data || [], DOC = dc.data || [], PT = pt.data || [];
  const dn = Object.fromEntries(D.map(x => [x.id, x.name])), pn = Object.fromEntries(P.map(x => [x.id, x.title]));
  const linked = U.find(u => u.employee_id === e.id), free = U.filter(u => !u.employee_id);
  const tasks = k => T.filter(t => t.kind === k);
  const list = (k, title) => { const t = tasks(k); if (!t.length) return ""; return `<h3>${title} <small style="color:var(--mut)">${t.filter(x => x.done_on).length} of ${t.length} done</small></h3><div>${t.map(x => `<label style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" data-task="${x.id}" ${x.done_on ? "checked" : ""} style="width:auto"> <span style="${x.done_on ? "text-decoration:line-through;color:var(--mut)" : ""}">${esc(x.task)}</span> ${x.done_on ? `<small>${esc(x.done_on)}</small>` : ""}</label>`).join("")}</div>`; };
  const cur = C.find(c => !c.ends_on || c.ends_on >= iso(new Date()));
  $("#view").innerHTML = `<p><a href="#" id="hrback">← People</a></p><h2>${esc(e.full_name)} <small style="color:var(--mut)">${esc(e.emp_no)}</small> ${hrTag(e.status)}</h2>
    <p style="color:var(--mut);margin-top:0">${esc(pn[e.position_id] || "No position")}${dn[e.department_id] ? " · " + esc(dn[e.department_id]) : ""}${e.hired_on ? " · since " + esc(e.hired_on) : ""}${e.exit_on ? " · left " + esc(e.exit_on) + (e.exit_reason ? " (" + esc(e.exit_reason) + ")" : "") : ""}</p>
    <div class="bar"><button class="btn" id="hredit">Edit details</button>${e.status === "Exited" ? '<button class="btn ghost" id="hrre">Bring back</button>' : '<button class="btn warn" id="hrexit">Mark as left</button>'}</div>
    <div class="grid" style="margin-top:8px"><div class="card"><small>ID / KRA PIN</small><b style="font-size:1rem">${esc(e.national_id || "–")} / ${esc(e.kra_pin || "–")}</b><small>NSSF ${esc(e.nssf_no || "–")} · SHIF ${esc(e.shif_no || "–")}</small></div>
      <div class="card"><small>Contact</small><b style="font-size:1rem">${esc(e.phone || "–")}</b><small>${esc(e.email || "")}${e.mpesa_phone ? " · pay to " + esc(e.mpesa_phone) : ""}</small></div>
      <div class="card"><small>Next of kin</small><b style="font-size:1rem">${esc(e.kin_name || "–")}</b><small>${esc(e.kin_phone || "")}</small></div>
      <div class="card"><small>Contract now</small><b style="font-size:1rem">${cur ? esc(cur.kind) : "None on file"}</b><small>${cur && cur.ends_on ? "ends " + esc(cur.ends_on) : ""}${e.probation_ends ? " · probation to " + esc(e.probation_ends) : ""}</small></div></div>
    <h3>App login</h3><p style="margin-top:0">${linked ? `Linked to <b>${esc(linked.name)}</b> (${esc(linked.role)}${linked.active ? "" : ", switched off"}). They can see their own record and, from v52, ask for leave.` : "Not linked to an app login."} ${linked ? '<button class="btn sm ghost" id="hrunlink">Unlink</button>' : free.length ? `<select id="hrlu"><option value="">Choose a user…</option>${free.map(u => `<option value="${esc(u.id)}">${esc(u.name || "?")} (${esc(u.role)})</option>`).join("")}</select> <button class="btn sm" id="hrlink">Link</button>` : "<small>No unlinked users.</small>"}</p>
    <h3>Contracts</h3><div class="wrap"><table><thead><tr><th>Type</th><th>From</th><th>To</th><th>Title</th><th></th></tr></thead><tbody>${C.map(c => `<tr><td><b>${esc(c.kind)}</b></td><td>${esc(c.starts_on)}</td><td>${c.ends_on ? esc(c.ends_on) : "open-ended"}</td><td>${esc(c.title || "")}</td><td class="acts"><button class="btn sm warn" data-cd="${c.id}">Delete</button></td></tr>`).join("") || '<tr><td colspan="5"><div class="empty">No contract on file.</div></td></tr>'}</tbody></table></div><div class="bar"><button class="btn sm" id="hrcadd">+ Add a contract</button></div>
    ${D_ ? `<h3>Documents</h3><div class="wrap"><table><thead><tr><th>Document</th><th>Number</th><th>Expires</th><th>File</th><th></th></tr></thead><tbody>${DOC.map((d, i) => `<tr><td><b>${esc(d.title)}</b><br><small>${esc(d.kind)}</small></td><td>${esc(d.number || "")}</td><td>${d.expires_on ? dueTag(d.expires_on, 30, "Expires") : "<small>no expiry</small>"}</td><td>${d.file_path ? `<button class="btn sm ghost" data-do="${i}">Open</button>` : "<small>no file</small>"}</td><td class="acts"><button class="btn sm" data-de="${i}">Edit</button> <button class="btn sm warn" data-dd="${i}">Delete</button></td></tr>`).join("") || '<tr><td colspan="5"><div class="empty">No documents yet.</div></td></tr>'}</tbody></table></div><div class="bar"><button class="btn sm" id="hrdadd">+ Add a document</button></div>` : ""}
    ${list("Onboarding", "Joining checklist")}${list("Offboarding", "Leaving checklist")}
    ${PAY ? `<h3>Pay terms</h3><p style="color:var(--mut);margin-top:0">What this person is paid. Payroll uses the terms in force on the pay date; add a new line to change pay from a date.</p><div class="wrap"><table><thead><tr><th>From</th><th>Basis</th><th>Basic</th><th>Allowances</th><th>Note</th><th></th></tr></thead><tbody>${PT.map(p => `<tr><td>${esc(p.effective_from)}</td><td>${esc(p.basis)}</td><td class="n">${kes(p.basic)}</td><td class="n">${kes(p.allowances)}</td><td>${esc(p.notes || "")}</td><td class="acts"><button class="btn sm warn" data-pd="${p.id}">Delete</button></td></tr>`).join("") || '<tr><td colspan="6"><div class="empty">No pay terms yet.</div></td></tr>'}</tbody></table></div><div class="bar"><button class="btn sm" id="hrpadd">+ Set pay terms</button></div>` : ""}
    ${e.notes ? `<h3>Notes</h3><p>${esc(e.notes)}</p>` : ""}`;
  const back = () => hrEmployee(id);
  $("#hrback").onclick = ev => { ev.preventDefault(); hrPage(); };
  $("#hredit").onclick = () => hrEmpForm(e, D, P, back);
  if ($("#hrexit")) $("#hrexit").onclick = () => hrDlg("Mark " + esc(e.full_name) + " as left", `<div class="grid"><label>Last working day<input name="on" type="date" value="${iso(new Date())}" required></label><label>Reason<input name="why" placeholder="Resigned, contract ended, dismissed…"></label></div><p style="color:var(--mut)">A leaving checklist is started. Their app login is <b>not</b> switched off automatically.</p>`, async el => {
    const x = await db.rpc("employee_exit", { p_id: id, p_on: el.on.value, p_reason: el.why.value || null }); if (x.error) return x.error.message;
    const d = x.data, msg = [d.login_active ? "Their app login is still on: switch it off in Users & roles." : "", d.advance_balance > 0 ? "They still owe an advance of KES " + kes(d.advance_balance) + "." : ""].filter(Boolean).join(" ");
    toast("Marked as left. " + msg); setTimeout(back, 50); }, "Mark as left");
  if ($("#hrre")) $("#hrre").onclick = async () => { if (!confirm("Bring this person back as active?")) return; const x = await db.rpc("employee_reinstate", { p_id: id }); x.error ? toast(x.error.message) : back(); };
  if ($("#hrlink")) $("#hrlink").onclick = async () => { if (!$("#hrlu").value) return; const x = await db.rpc("employee_link_user", { p_emp: id, p_user: $("#hrlu").value }); x.error ? toast(x.error.message) : back(); };
  if ($("#hrunlink")) $("#hrunlink").onclick = async () => { const x = await db.rpc("employee_link_user", { p_emp: id, p_user: null }); x.error ? toast(x.error.message) : back(); };
  $("#hrcadd").onclick = () => hrDlg("Add a contract", `<div class="grid"><label>Type<select name="kind">${HR_CK.map(k => `<option>${k}</option>`).join("")}</select></label><label>Job title on the contract<input name="title"></label><label>Starts<input name="starts_on" type="date" required value="${esc(e.hired_on || iso(new Date()))}"></label><label>Ends (needed for fixed-term)<input name="ends_on" type="date"></label></div>`, async el => {
    const x = await db.from("employee_contracts").insert({ employee_id: id, kind: el.kind.value, title: hrVal(el, "title"), starts_on: el.starts_on.value, ends_on: hrVal(el, "ends_on") }); if (x.error) return x.error.message; setTimeout(back, 50); });
  $("#view").onchange = async ev => { const c = ev.target.closest("[data-task]"); if (!c) return; const x = await db.from("employee_tasks").update({ done_on: c.checked ? iso(new Date()) : null }).eq("id", Number(c.dataset.task)); x.error ? toast(x.error.message) : back(); };
  $("#view").onclick = async ev => { const b = ev.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.cd && confirm("Delete this contract?")) { const x = await db.from("employee_contracts").delete().eq("id", Number(d.cd)); x.error ? toast(x.error.message) : back(); }
    if (d.pd && confirm("Delete these pay terms?")) { const x = await db.rpc("pay_terms_delete", { p_id: Number(d.pd) }); x.error ? toast(x.error.message) : back(); }
    if (d.do != null) { if (!db.storage) return toast("Files are not available here."); const u = await db.storage.from("hrdocs").createSignedUrl(DOC[Number(d.do)].file_path, 120); if (u.error) return toast("Could not open the file: " + u.error.message + " (run database/storage_v50.sql once)"); window.open(u.data.signedUrl, "_blank"); }
    if (d.de != null) hrDocForm(id, DOC[Number(d.de)], back);
    if (d.dd != null && confirm("Delete this document and its file?")) { const r = DOC[Number(d.dd)]; if (r.file_path && db.storage) await db.storage.from("hrdocs").remove([r.file_path]); const x = await db.from("employee_docs").delete().eq("id", r.id); x.error ? toast(x.error.message) : back(); } };
  if ($("#hrdadd")) $("#hrdadd").onclick = () => hrDocForm(id, null, back);
  if ($("#hrpadd")) $("#hrpadd").onclick = () => hrDlg("Set pay terms", `<div class="grid"><label>From<input name="from" type="date" required value="${iso(new Date())}"></label><label>Basis<select name="basis"><option>Monthly</option><option>Daily</option><option>Hourly</option></select></label><label>Basic pay (KES)<input name="basic" type="number" min="1" step="0.01" required></label><label>Fixed allowances (KES)<input name="allow" type="number" min="0" step="0.01" value="0"></label><label class="full">Note<input name="notes"></label></div>`, async el => {
    const x = await db.rpc("pay_terms_set", { p_emp: id, p_from: el.from.value, p_basic: Number(el.basic.value), p_basis: el.basis.value, p_allow: Number(el.allow.value || 0), p_notes: hrVal(el, "notes") }); if (x.error) return x.error.message; setTimeout(back, 50); });
}

function hrDocForm(empId, r, done) {
  let path = r ? r.file_path : null, fname = r ? r.file_name : null;
  hrDlg((r ? "Edit" : "Add") + " staff document", `<div class="grid"><label>Type<select name="kind">${HR_DOCK.map(k => `<option ${r && r.kind === k ? "selected" : ""}>${esc(k)}</option>`).join("")}</select></label><label>Name<input name="title" value="${esc(r?.title || "")}" required placeholder="e.g. Electrical licence" autocomplete="off"></label>
    <label>Number<input name="number" value="${esc(r?.number || "")}" autocomplete="off"></label><label>Issued on<input name="issued_on" type="date" value="${esc(r?.issued_on || "")}"></label><label>Expires on (empty if never)<input name="expires_on" type="date" value="${esc(r?.expires_on || "")}"></label>
    <label class="full">File (PDF or photo, up to 5 MB)<input type="file" name="file" accept="application/pdf,image/*"><small style="color:var(--mut)">${fname ? "Current file: " + esc(fname) : ""}</small></label><label class="full">Notes<input name="notes" value="${esc(r?.notes || "")}"></label></div>`, async el => {
    const file = el.file.files[0];
    if (file) { if (!db.storage) return "Files are not available here."; if (file.size > 5 * 1024 * 1024) return "That file is over 5 MB.";
      const np = empId + "/" + Date.now() + "-" + file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-60), up = await db.storage.from("hrdocs").upload(np, file, { upsert: false });
      if (up.error) return "Upload failed: " + up.error.message + " (run database/storage_v50.sql once)"; if (path && db.storage) await db.storage.from("hrdocs").remove([path]); path = np; fname = file.name; }
    const row = { employee_id: empId, kind: el.kind.value, title: el.title.value.trim(), number: hrVal(el, "number"), issued_on: hrVal(el, "issued_on"), expires_on: hrVal(el, "expires_on"), notes: hrVal(el, "notes"), file_path: path, file_name: fname };
    const x = r ? await db.from("employee_docs").update(row).eq("id", r.id) : await db.from("employee_docs").insert(row); if (x.error) return x.error.message; await db.rpc("hr_remind", {}); setTimeout(done, 50); });
}
