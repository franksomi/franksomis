/* Franksomi Records – My account page, part 2 (v33): quotations, invoice payment status, orders and quotation requests. Loaded by account.html. */
(function () {
  var E = WEB.esc, K = WEB.kes, $ = function (s) { return document.querySelector(s); };
  var n2 = function (v) { return Number(v || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var S = { D: null, cur: null, H: null, cart: {}, prods: null, zones: null, q: "" };
  var tag = function (t, kind) { return '<span class="tag" style="display:inline-block;padding:2px 9px;border-radius:99px;font-size:.78rem;font-weight:700;background:' + ({ ok: "#d1fadf", warn: "#fef0c7", bad: "#fee4e2", off: "#eaecf0" }[kind] || "#eaecf0") + ';color:' + ({ ok: "#05603a", warn: "#93370d", bad: "#912018", off: "#344054" }[kind] || "#344054") + '">' + E(t) + "</span>"; };
  var payTag = function (s) { return s === "Paid" ? tag("Paid", "ok") : s === "Part paid" ? tag("Part paid", "warn") : s === "Unpaid" ? tag("Unpaid", "bad") : tag("Not tracked", "off"); };
  var qTag = function (s) { return s === "Accepted" ? tag("Accepted", "ok") : s === "Open" ? tag("Open", "warn") : s === "Expired" ? tag("Expired", "bad") : tag(s || "Open", "off"); };
  var stTag = function (s) { return /Cancel/.test(s) ? tag(s, "bad") : /Deliver|Collect/.test(s) ? tag(s, "ok") : tag(s, "warn"); };
  var table = function (head, rows, empty) { return '<div style="overflow:auto"><table><thead><tr>' + head.map(function (h) { return "<th" + (h[1] ? ' style="text-align:right"' : "") + ">" + E(h[0]) + "</th>"; }).join("") + "</tr></thead><tbody>" + (rows.length ? rows.join("") : '<tr><td colspan="' + head.length + '" style="color:var(--mut)">' + E(empty) + "</td></tr>") + "</tbody></table></div>"; };
  var msg = function (el, t, k) { el.className = "msg" + (k ? " " + k : ""); el.textContent = t; };
  var ERR = { locked: "Too many wrong tries. Please wait an hour, or call the shop.", not_found: "We could not confirm your account. Please sign in again.", inactive: "Your account is switched off. Please call the shop.", phone: "We need a valid phone number on your account. Please call the shop.",
    too_many: "Too many requests just now. Please try again in a while, or call the shop.", subject: "Please write a short subject (at least 3 letters).", details: "Please describe what you need.", no_quote: "That quotation could not be found.", stock: "There is not enough stock of one item. Reduce the quantity.", gone: "One of the items is no longer available.", zone: "Choose a delivery area.", address: "Enter the delivery address.", no_items: "Add at least one item.", bad_qty: "Check the quantities (1 to 20 each)." };
  ERR.no_job = "We could not find that job card on your account."; ERR.not_complete = "This job is not marked complete yet, so it cannot be signed."; ERR.already = "This job card has already been signed."; ERR.name = "Please type the name of the person signing (at least 2 letters).";
  var why = function (r) { return r && ERR[r.error] ? ERR[r.error] : "Something went wrong. Please try again, or call the shop on " + WEB.W.phone + "."; };

  function qHtml(d) {
    var it = d.items || [], sub = it.reduce(function (a, i) { return a + Number(i.qty || 0) * Number(i.price || 0); }, 0);
    var rows = it.map(function (i) { return "<tr><td>" + E(i.desc) + "</td><td>" + E(i.qty) + "</td><td>" + n2(i.price) + "</td><td>" + n2(Number(i.qty) * Number(i.price)) + "</td></tr>"; }).join("");
    var info = [["Customer", d.customer], ["Customer KRA PIN", d.customer_pin], ["Address / site", d.address], ["Reference", d.reference], ["Date", d.doc_date], ["Valid until", d.valid_until]].filter(function (x) { return x[1]; }).map(function (x) { return '<tr><th style="width:30%">' + E(x[0]) + "</th><td>" + E(x[1]) + "</td></tr>"; }).join("");
    var tot = it.length ? '<tr><td colspan="3" align="right">Subtotal</td><td>' + n2(sub) + "</td></tr>" + (Number(d.discount) > 0 ? '<tr><td colspan="3" align="right">Discount</td><td>' + n2(d.discount) + "</td></tr>" : "") + (Number(d.vat_rate) > 0 ? '<tr><td colspan="3" align="right">VAT (' + E(d.vat_rate) + "%)</td><td>" + n2((sub - Number(d.discount || 0)) * Number(d.vat_rate) / 100) + "</td></tr>" : "") : "";
    return S.H.shell("QUOTATION", d.doc_no, "<table>" + info + '</table><table style="margin-top:10px"><thead><tr><th>Description</th><th>Qty</th><th>Unit price</th><th>Amount (KES)</th></tr></thead><tbody>' + rows + tot + '<tr><th colspan="3" align="right">TOTAL (KES)</th><th>' + n2(d.total) + "</th></tr></tbody></table><p>This is a quotation, not an invoice. To accept it, use My account at " + E(WEB.W.web) + " or call " + E(WEB.W.phone) + ".</p>");
  }

  function quotes() {
    var q = S.D.quotes || [];
    return '<h3 id="s-quotes" style="margin-top:34px">Quotations</h3>' + table([["Number"], ["Date"], ["Valid until"], ["Status"], ["Total (KES)", 1], [""]], q.map(function (x, i) {
      return '<tr><td><b>' + E(x.doc_no) + "</b></td><td>" + E(x.doc_date || "") + "</td><td>" + E(x.valid_until || "") + "</td><td>" + qTag(x.state) + '</td><td align="right">' + n2(x.total) + '</td><td style="white-space:nowrap"><button class="btn sm line" style="color:var(--txt)" data-qp="' + i + '" type="button">Print / PDF</button> ' + (x.state === "Open" ? '<button class="btn sm" data-qa="' + i + '" type="button">Accept</button>' : "") + "</td></tr>";
    }), "No quotations yet. Ask for one below.") + '<div id="qaBox"></div>';
  }
  function invoiceSummary() {
    var inv = (S.D.invoices || []).filter(function (x) { return x.doc_type === "Invoice" && x.pay_status && x.pay_status !== "Not tracked"; }), open = inv.filter(function (x) { return x.pay_status !== "Paid"; }), owed = open.reduce(function (a, x) { return a + Number(x.balance || 0); }, 0);
    if (!inv.length) return "";
    return '<p style="margin:0 0 10px">' + (open.length ? "<b>" + open.length + " invoice(s) not paid in full</b>, KES " + n2(owed) + " still to pay on them." : "<b>All your invoices are paid.</b> Thank you!") +
      (Number(S.D.applied) > 0 ? ' <small style="color:var(--mut)">Payments received on your account are applied to your oldest invoices first.</small>' : "") + "</p>";
  }
  function orders() {
    var o = S.D.orders || [];
    return '<h3 id="s-orders" style="margin-top:34px">Order from us</h3><div class="card" id="ordBox"></div><h3 style="margin-top:26px">Your orders</h3>' + table([["Order"], ["Placed"], ["Items"], ["Status"], ["Total (KES)", 1]], o.map(function (x) {
      return "<tr><td><b>" + E(x.order_no) + "</b>" + (x.lpo_no ? "<br><small>LPO " + E(x.lpo_no) + "</small>" : "") + "</td><td>" + E(String(x.placed || "").replace("T", " ").slice(0, 10)) + "</td><td><small>" + E((x.items || []).map(function (i) { return i.name + " × " + Number(i.qty); }).join(", ")) + "</small></td><td>" + stTag(x.status) + (x.note ? "<br><small>" + E(x.note) + "</small>" : "") + '</td><td align="right">' + n2(x.total) + "</td></tr>";
    }), "No orders yet.") + '<p style="color:var(--mut);font-size:.9rem">Orders are charged to your account when delivered or collected.</p>';
  }
  function requests() {
    var r = S.D.requests || [];
    return '<h3 id="s-req" style="margin-top:34px">Ask for a quotation</h3><div class="card"><form id="rqF" autocomplete="off"><label>What do you need quoted?<input name="subject" maxlength="100" placeholder="e.g. 12 CCTV cameras for the new wing" required></label>' +
      '<label>Details<textarea name="details" maxlength="1500" placeholder="Quantities, location, deadline, anything we should know" required></textarea></label><label>Your LPO / reference (optional)<input name="lpo" maxlength="60"></label>' +
      '<button class="btn" type="submit">Send request</button><p class="msg" id="rqM" role="status"></p></form></div>' +
      '<h4 style="margin:22px 0 8px">Your requests</h4>' + table([["Sent"], ["About"], ["Status"]], r.map(function (x) { return "<tr><td>" + E(String(x.at || "").replace("T", " ").slice(0, 10)) + "</td><td>" + E(x.topic || "") + "</td><td>" + tag(x.status || "New", x.status === "Closed" || x.status === "Won" ? "ok" : "warn") + "</td></tr>"; }), "Nothing sent yet.");
  }
  function orderForm() {
    var box = $("#ordBox"); if (!box) return;
    box.innerHTML = '<p style="margin-top:0">Choose what you need. Prices are today\'s shop prices. We confirm every order before it is sent, and it is charged to your account.</p><input id="oq" placeholder="Search products…" aria-label="Search products" style="margin-bottom:10px"><div id="oList" style="max-height:340px;overflow:auto;border:1px solid var(--line);border-radius:12px"></div>' +
      '<div id="oSum" style="margin:12px 0"></div><div class="grid2" style="display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))"><label>Collect or deliver<select id="oFul"><option value="pickup">Pick up at the shop</option><option value="delivery">Deliver to us</option></select></label>' +
      '<label id="oZl" hidden>Delivery area<select id="oZone"></select></label></div><label id="oAl" hidden>Delivery address<input id="oAddr" maxlength="300"></label><label>Your LPO / reference (optional)<input id="oLpo" maxlength="60"></label><label>Notes (optional)<input id="oNote" maxlength="300"></label>' +
      '<button class="btn" id="oGo" type="button">Place order</button><p class="msg" id="oMsg" role="status"></p>';
    Promise.all([WEB.products(), S.zones || WEB.db.rpc("shop_zones")]).then(function (a) {
      S.prods = (a[0].list || []).filter(function (p) { return p.available > 0; }); S.zones = a[1]; var z = (a[1].data || a[1] || []);
      var dz = z.filter(function (x) { return x.kind === "delivery"; }); $("#oZone").innerHTML = dz.map(function (x) { return '<option value="' + x.id + '">' + E(x.name) + " (KES " + n2(x.fee) + ")</option>"; }).join("");
      if (!dz.length) $("#oFul").querySelector('option[value="delivery"]').remove();
      drawList();
    });
    $("#oq").oninput = function () { S.q = this.value.toLowerCase(); drawList(); };
    $("#oFul").onchange = function () { var d = this.value === "delivery"; $("#oZl").hidden = !d; $("#oAl").hidden = !d; };
    $("#oList").oninput = function (e) { var i = e.target.closest("input[data-id]"); if (!i) return; var id = i.dataset.id, max = Math.min(20, Number(i.max) || 20), n = Math.floor(Number(i.value) || 0); n = Math.max(0, Math.min(max, n)); if (n) S.cart[id] = n; else delete S.cart[id]; drawSum(); };
    $("#oGo").onclick = placeOrder;
  }
  function drawList() {
    var el = $("#oList"); if (!el) return; var q = S.q, list = (S.prods || []).filter(function (p) { return !q || (p.title + " " + (p.category || "")).toLowerCase().indexOf(q) >= 0; }).slice(0, 60);
    el.innerHTML = list.length ? list.map(function (p) { return '<div style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--line)"><div style="flex:1"><b>' + E(p.title) + "</b><br><small style=\"color:var(--mut)\">" + E(p.category || "") + " · " + (p.available <= 5 ? "only " + p.available + " left" : "in stock") + '</small></div><div style="white-space:nowrap"><b>KES ' + n2(p.price) + '</b></div><input data-id="' + p.id + '" type="number" min="0" max="' + Math.min(20, p.available) + '" step="1" value="' + (S.cart[p.id] || "") + '" placeholder="0" aria-label="Quantity of ' + E(p.title) + '" style="width:78px"></div>'; }).join("") : '<p style="padding:12px;margin:0;color:var(--mut)">' + (S.prods ? "No products match." : "Loading products…") + "</p>";
    drawSum();
  }
  function drawSum() {
    var el = $("#oSum"); if (!el) return; var rows = Object.keys(S.cart).map(function (id) { var p = (S.prods || []).find(function (x) { return String(x.id) === id; }); return p ? { p: p, n: S.cart[id] } : null; }).filter(Boolean), t = rows.reduce(function (a, r) { return a + r.n * r.p.price; }, 0);
    el.innerHTML = rows.length ? "<b>Your order:</b> " + rows.map(function (r) { return E(r.p.title) + " × " + r.n; }).join(", ") + ". <b>Items total KES " + n2(t) + "</b> (delivery fee, if any, is added when you place it)." : '<span style="color:var(--mut)">Nothing chosen yet.</span>';
  }
  function placeOrder() {
    var m = $("#oMsg"), items = Object.keys(S.cart).map(function (id) { return { id: Number(id), qty: S.cart[id] }; });
    if (!items.length) return msg(m, ERR.no_items, "bad");
    var ful = $("#oFul").value, p = { items: items, fulfil: ful, zone_id: ful === "delivery" ? Number($("#oZone").value) : null, address: $("#oAddr").value.trim(), notes: $("#oNote").value.trim(), lpo_no: $("#oLpo").value.trim() };
    var b = $("#oGo"); b.disabled = true; msg(m, "Placing your order…");
    WEB.db.rpc("acct_order", { p_acc: S.cur.acc, p_phone: S.cur.phone, p: p }).then(function (r) {
      b.disabled = false; var d = r.data || {};
      if (r.error || !d.ok) return msg(m, why(d), "bad");
      S.cart = {}; msg(m, "Order " + d.order_no + " received (KES " + n2(d.total) + "). " + (d.over_limit ? "It is above your credit limit, so we will call you to confirm before sending." : "We will confirm it shortly."), "ok");
      setTimeout(function () { S.H.reload(); }, 1800);
    });
  }

  // ---- field job cards (v59): see the jobs linked to this account, sign the finished work, download the card
  var J = { list: null, err: null };
  var jTag = function (j) { return j.signoff ? tag("Signed", "ok") : j.status === "Completed" ? tag("Waiting for your signature", "warn") : tag(j.status || "In progress", "off"); };
  function jobHtml(j) {
    var s = j.signoff, info = [["Client", j.client_name], ["Site / location", j.site], ["Job type", j.job_type], ["Date started", j.started_on], ["Date completed", j.completed_on], ["Status", j.status], ["Scope of work", j.scope], ["Contract price (KES)", Number(j.contract_price) > 0 ? n2(j.contract_price) : ""]].filter(function (x) { return x[1]; }).map(function (x) { return "<tr><th align=\"left\" style=\"width:34%\">" + E(x[0]) + "</th><td>" + E(x[1]) + "</td></tr>"; }).join("");
    var ups = (j.updates || []).filter(function (u) { return u.stage || u.note; }).slice(0, 12).map(function (u) { return "<tr><td>" + E(String(u.at || "").replace("T", " ").slice(0, 10)) + "</td><td>" + E(u.stage || "") + "</td><td>" + E(u.note || "") + "</td></tr>"; }).join("");
    var ts = j.staff_sign ? '<p style="margin-top:12px"><b>Signed for Franksomi by ' + E(j.staff_sign.name) + "</b> on " + E(j.completed_on || String(j.staff_sign.at || "").slice(0, 10)) + "</p>" : "";
    var sig = s ? '<div class="box" style="margin-top:14px;border:1px solid #888;padding:10px"><b>Work accepted and signed off</b><br>Signed by: <b>' + E(s.name) + "</b>" + (s.title ? ", " + E(s.title) : "") + "<br>Date: <b>" + E(String(s.at || "").replace("T", " ").slice(0, 16)) + "</b> (signed on the customer account page)" + (s.note ? "<br>Comment: " + E(s.note) : "") + "</div>"
      : '<p style="margin-top:22px">Client name / signature / date: ______________________________________ &nbsp; Franksomi technician: ____________________</p>';
    return S.H.shell("FIELD JOB CARD", j.job_no, "<table>" + info + "</table>" + (ups ? '<h4 style="margin:14px 0 4px">Progress</h4><table><thead><tr><th>Date</th><th>Stage</th><th>Note</th></tr></thead><tbody>' + ups + "</tbody></table>" : "") + ts + sig);
  }
  function jobsSection() {
    var l = J.list;
    var head = '<h3 id="s-jobs" style="margin-top:34px">Field job cards</h3>';
    if (J.err) return head + '<p style="color:var(--mut)">We could not load your job cards just now. Please refresh in a moment.</p>';
    if (l === null) return head + '<p style="color:var(--mut)">Loading…</p>';
    var wait = l.filter(function (j) { return j.status === "Completed" && !j.signoff; }).length;
    return head + (wait ? '<p style="margin:0 0 10px"><b>' + wait + " finished job" + (wait > 1 ? "s are" : " is") + " waiting for your signature.</b> Open the job card and confirm the work.</p>" : "") +
      table([["Job"], ["Site / type"], ["Started"], ["Completed"], ["Status"], [""]], l.map(function (j, i) {
        return "<tr><td><b>" + E(j.job_no) + "</b></td><td>" + E(j.site || "") + "<br><small>" + E(j.job_type || "") + "</small></td><td>" + E(j.started_on || "") + "</td><td>" + E(j.completed_on || "") + "</td><td>" + jTag(j) + '</td><td style="white-space:nowrap">' +
          '<button class="btn line" type="button" data-jv="' + i + '" style="color:var(--txt)">' + (j.status === "Completed" && !j.signoff ? "Review &amp; sign" : "View") + '</button> <button class="btn line" type="button" data-jd="' + i + '" style="color:var(--txt)">Download</button></td></tr>';
      }), "No field job cards are linked to your account yet.") + '<div id="jBox"></div>';
  }
  function jobOpen(i) {
    var j = J.list[i], box = $("#jBox"); if (!j) return;
    var s = j.signoff;
    var ups = (j.updates || []).slice(0, 8).map(function (u) { return "<li><b>" + E(u.stage || "") + "</b>" + (u.note ? " — " + E(u.note) : "") + " <small style=\"color:var(--mut)\">" + E(String(u.at || "").replace("T", " ").slice(0, 10)) + "</small></li>"; }).join("");
    var html = '<div class="card" style="margin-top:14px"><h4 style="margin:0 0 6px">' + E(j.job_no) + " · " + E(j.job_type || "Field job") + "</h4><p style=\"margin:0 0 8px;color:var(--mut)\">" + E([j.site, j.started_on ? "started " + j.started_on : "", j.completed_on ? "completed " + j.completed_on : ""].filter(Boolean).join(" · ")) + "</p>" +
      (j.staff_sign ? "<p style=\"margin:0 0 8px\"><b>Signed for Franksomi by " + E(j.staff_sign.name) + "</b> on " + E(j.completed_on || String(j.staff_sign.at || "").slice(0, 10)) + "</p>" : "") + (j.scope ? "<p style=\"margin:0 0 8px\"><b>Scope of work:</b> " + E(j.scope) + "</p>" : "") + (Number(j.contract_price) > 0 ? "<p style=\"margin:0 0 8px\"><b>Contract price:</b> KES " + n2(j.contract_price) + "</p>" : "") + (ups ? "<ul style=\"margin:0 0 10px;padding-left:18px\">" + ups + "</ul>" : "");
    if (s) html += '<p class="msg ok" style="display:block">Signed by <b>' + E(s.name) + "</b>" + (s.title ? ", " + E(s.title) : "") + " on " + E(String(s.at || "").replace("T", " ").slice(0, 16)) + ".</p>";
    else if (j.status === "Completed") html += '<form id="jsF" autocomplete="off" data-i="' + i + '"><p style="margin:0 0 8px"><b>Confirm the work is complete.</b> By signing you confirm that the work described above was carried out and received.</p>' +
      '<label>Your full name<input name="name" maxlength="80" required></label><label>Your title (optional)<input name="title" maxlength="80" placeholder="e.g. Administrator"></label><label>Comment (optional)<textarea name="note" maxlength="500" rows="2"></textarea></label>' +
      '<label style="display:flex;gap:8px;align-items:flex-start;font-weight:400"><input type="checkbox" name="ok" required style="width:auto;margin-top:4px"><span>I confirm this work is complete and I am allowed to sign for ' + E(S.D.account.name) + ".</span></label>" +
      '<button class="btn" type="submit">Sign job card</button> <button class="btn line" type="button" id="jsNo" style="color:var(--txt)">Close</button><p class="msg" id="jsM" role="status"></p></form>';
    else html += '<p style="color:var(--mut)">This job is still <b>' + E(j.status || "in progress") + "</b>. You can sign it once we mark it complete.</p><button class=\"btn line\" type=\"button\" id=\"jsNo\" style=\"color:var(--txt)\">Close</button>";
    box.innerHTML = html + "</div>"; box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    var f = $("#jsF"); if (f) f.onsubmit = function (e) {
      e.preventDefault(); var m = $("#jsM"), b = f.querySelector("button[type=submit]"); b.disabled = true; msg(m, "Signing…");
      WEB.db.rpc("acct_job_sign", { p_acc: S.cur.acc, p_phone: S.cur.phone, p_job: j.job_no, p_name: f.name.value.trim(), p_title: f.title.value.trim() || null, p_note: f.note.value.trim() || null }).then(function (r) {
        var d = r.data || {}; if (r.error || !d.ok) { b.disabled = false; return msg(m, why(d), "bad"); }
        msg(m, "Signed. Thank you. You can download the signed card below.", "ok"); loadJobs(i);
      });
    };
  }
  function loadJobs(openIdx) {
    WEB.db.rpc("acct_jobs", { p_acc: S.cur.acc, p_phone: S.cur.phone }).then(function (r) {
      var d = r.data || {}; if (r.error || !d.ok) { J.err = true; J.list = []; } else { J.err = false; J.list = d.jobs || []; }
      var keep = $("#jsM") && $("#jsM").textContent; $("#xj").innerHTML = jobsSection();
      if (openIdx != null && J.list[openIdx]) { jobOpen(openIdx); if (keep) { var m = $("#jsM"); if (m) msg(m, keep, "ok"); } }
    });
  }

  function wire() {
    var root = $("#acct");
    root.onclick = function (e) {
      var jv = e.target.closest("button[data-jv]"); if (jv) { jobOpen(Number(jv.dataset.jv)); return; }
      var jd = e.target.closest("button[data-jd]"); if (jd) { var jj = J.list[Number(jd.dataset.jd)]; S.H.openPrint(jobHtml(jj), jj.job_no + " Field Job Card.pdf"); return; }
      if (e.target.id === "jsNo") { $("#jBox").innerHTML = ""; return; }
      var p = e.target.closest("button[data-qp]"); if (p) { var d = S.D.quotes[p.dataset.qp]; S.H.openPrint(qHtml(d), d.doc_no + " Quotation.pdf"); return; }
      var a = e.target.closest("button[data-qa]"); if (a) { var q = S.D.quotes[a.dataset.qa]; $("#qaBox").innerHTML = '<div class="card" style="margin-top:12px"><b>Accept quotation ' + E(q.doc_no) + " (KES " + n2(q.total) + ')?</b><p style="margin:6px 0">We will be told straight away and will confirm and schedule the work. Add your LPO number if you have one.</p><label>LPO / reference (optional)<input id="qaLpo" maxlength="60"></label><button class="btn" id="qaGo" data-id="' + q.id + '" type="button">Yes, accept it</button> <button class="btn line" style="color:var(--txt)" id="qaNo" type="button">Not now</button><p class="msg" id="qaM" role="status"></p></div>'; $("#qaBox").scrollIntoView({ block: "nearest" }); return; }
      if (e.target.id === "qaNo") { $("#qaBox").innerHTML = ""; return; }
      if (e.target.id === "qaGo") { var go = e.target; go.disabled = true; WEB.db.rpc("acct_request", { p_acc: S.cur.acc, p_phone: S.cur.phone, p: { kind: "accept", doc_id: Number(go.dataset.id), lpo_no: $("#qaLpo").value.trim() } }).then(function (r) { var d = r.data || {}; go.disabled = false; if (r.error || !d.ok) return msg($("#qaM"), why(d), "bad"); msg($("#qaM"), d.again ? "We already have your acceptance. Thank you." : "Thank you. We have your acceptance and will be in touch.", "ok"); setTimeout(function () { S.H.reload(); }, 1800); }); }
    };
    var f = $("#rqF"); if (f) f.onsubmit = function (e) {
      e.preventDefault(); var m = $("#rqM"), b = f.querySelector("button"); b.disabled = true; msg(m, "Sending…");
      WEB.db.rpc("acct_request", { p_acc: S.cur.acc, p_phone: S.cur.phone, p: { kind: "quote", subject: f.subject.value.trim(), details: f.details.value.trim(), lpo_no: f.lpo.value.trim() } }).then(function (r) {
        var d = r.data || {}; b.disabled = false; if (r.error || !d.ok) return msg(m, why(d), "bad"); msg(m, "Thank you. We have your request and will send a quotation.", "ok"); f.reset(); setTimeout(function () { S.H.reload(); }, 1800); });
    };
  }
  window.AcctX = {
    show: function (D, cur, H) {
      S.D = D; S.cur = cur; S.H = H;
      $("#xnav").innerHTML = '<a href="#s-quotes">Quotations</a><a href="#s-inv">Invoices</a><a href="#s-jobs">Job cards</a><a href="#s-orders">Order from us</a><a href="#s-req">Ask for a quotation</a><a href="#s-st">Statement</a>';
      J.list = null; J.err = false; $("#xq").innerHTML = quotes() + '<div id="xj"></div>'; $("#xj").innerHTML = jobsSection(); loadJobs(); $("#xo").innerHTML = orders() + requests();
      $("#invSum").innerHTML = invoiceSummary(); orderForm(); wire();
    }, tag: payTag
  };
})();
