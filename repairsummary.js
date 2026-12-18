/* Repairs summary and "needs attention" (v62). Pure functions: analyse(rows, lastActivity, today) and panelHtml(a, esc, kes).
   Open repair = not returned yet. Thresholds are in days since the repair last moved (a stage change or a message), or since it was received. */
(function () {
  var STAGES = ["Received", "Diagnosing", "Waiting for approval", "Waiting for parts", "Repairing", "Testing", "Ready for collection"];
  var RULES = {   // stage: [medium after, high after, text]
    "Received": [2, 5, "Not looked at yet"],
    "Diagnosing": [3, 7, "Still being diagnosed"],
    "Waiting for approval": [3, 7, "Customer has not approved the quote"],
    "Waiting for parts": [7, 14, "Parts have not arrived"],
    "Repairing": [7, 14, "Taking long to repair"],
    "Testing": [4, 8, "Still in testing"],
    "Ready for collection": [7, 30, "Customer has not collected it"]
  };
  function dayNum(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || "")); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : null; }
  function daysBetween(a, b) { var x = dayNum(a), y = dayNum(b); return x == null || y == null ? 0 : Math.max(0, y - x); }
  function nairobiToday() { return new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); }
  function analyse(rows, last, today) {
    today = today || nairobiToday(); last = last || {};
    var a = { open: 0, byStage: {}, issues: [], byId: {}, ready: 0, unpaidAfter: 0, unpaidCount: 0, depositsHeld: 0, depositCount: 0, writtenOff: 0, writtenCount: 0, month: today.slice(0, 7) };
    STAGES.forEach(function (s) { a.byStage[s] = 0; });
    function add(r, sev, code, text, extra) { var i = { id: r.id, sev: sev, code: code, text: text, days: extra && extra.days || 0, r: r, act: extra && extra.act || "" }; a.issues.push(i); var cur = a.byId[r.id]; if (!cur || (sev === "high" && cur.sev !== "high")) a.byId[r.id] = i; }
    (rows || []).forEach(function (r) {
      var isOpen = !r.returned_on && r.stage !== "Collected", bal = Number(r.balance_due) || 0, dep = Number(r.deposit_held) || 0;
      if (r.outcome && r.returned_on && String(r.returned_on).slice(0, 7) === a.month) { a.writtenOff += Number(r.waived) || 0; a.writtenCount++; }
      if (isOpen) {
        a.open++; var st = STAGES.indexOf(r.stage) >= 0 ? r.stage : "Received"; a.byStage[st]++;
        if (st === "Ready for collection") a.ready++;
        var since = String(last[r.id] || r.received_on || "").slice(0, 10), d = daysBetween(since, today), rule = RULES[st];
        if (rule && d >= rule[0]) add(r, d >= rule[1] ? "high" : "medium", "stuck", rule[2] + " for " + d + " day" + (d === 1 ? "" : "s"), { days: d });
        if (!String(r.contact || "").replace(/\D/g, "") && !(r.alt || "")) add(r, "medium", "nocontact", "No phone number to reach the customer", { days: daysBetween(r.received_on, today) });
        if (st === "Ready for collection" && bal > 0 && d < rule[0]) add(r, "low", "collectpay", "Ready: collect KES " + bal + " on handover", { days: d });
      } else {
        if (dep > 0) { a.depositsHeld += dep; a.depositCount++; add(r, "medium", "deposit", "Deposit of KES " + dep + " still held on a closed repair: refund it or apply it", { days: daysBetween(r.returned_on, today) }); }
        if (bal > 0 && !r.outcome) {
          var rd = daysBetween(r.returned_on, today); a.unpaidAfter += bal; a.unpaidCount++;
          add(r, rd >= 14 ? "high" : "medium", "unpaid", "Handed over with KES " + bal + " unpaid" + (rd ? " (" + rd + " days ago)" : "") + ". If it was returned unrepaired, write it off", { days: rd, act: "writeoff" });
        }
      }
    });
    var rank = { high: 0, medium: 1, low: 2 };
    a.issues.sort(function (x, y) { return rank[x.sev] - rank[y.sev] || y.days - x.days; });
    a.attention = a.issues.filter(function (i) { return i.sev !== "low"; }).length;
    a.attentionRepairs = Object.keys(a.byId).filter(function (k) { return a.byId[k].sev !== "low"; }).length;
    return a;
  }
  function panelHtml(a, esc, kes, canWriteOff, limit) {
    limit = limit || 10;
    var card = function (l, v, sub, cls) { return '<div class="card sc ' + (cls || "") + '"><small>' + esc(l) + '</small><b>' + v + '</b>' + (sub ? '<span>' + sub + '</span>' : "") + "</div>"; };
    var cards = card("Open repairs", a.open, a.ready ? a.ready + " ready for collection" : "") +
      card("Need attention", a.attentionRepairs, a.attentionRepairs ? "see the list below" : "all moving", a.attentionRepairs ? "warn" : "") +
      card("Unpaid after handover", "KES " + kes(a.unpaidAfter), a.unpaidCount ? a.unpaidCount + " repair" + (a.unpaidCount > 1 ? "s" : "") : "none", a.unpaidCount ? "warn" : "") +
      card("Deposits held", "KES " + kes(a.depositsHeld), a.depositCount ? a.depositCount + " on closed repairs" : "") +
      card("Written off (this month)", "KES " + kes(a.writtenOff), a.writtenCount ? a.writtenCount + " returned unrepaired" : "");
    var chips = STAGES.map(function (s) { return a.byStage[s] ? '<button type="button" class="chip" data-stg="' + esc(s) + '">' + esc(s) + " <b>" + a.byStage[s] + "</b></button>" : ""; }).join("");
    var list = a.issues.filter(function (i) { return i.sev !== "low"; });
    var rows = list.slice(0, limit).map(function (i) {
      var r = i.r, jc = "JC-" + String(r.id).padStart(4, "0");
      return '<tr class="sev-' + i.sev + '"><td><span class="tag ' + (i.sev === "high" ? "bad" : "ok") + '">' + (i.sev === "high" ? "Urgent" : "Check") + "</span></td><td><b>" + esc(jc) + "</b></td><td>" + esc(r.customer_name || "") + "<br><small>" + esc([r.item_type, r.brand_model].filter(Boolean).join(" ")) + "</small></td><td>" + esc(i.text) + "</td><td style=\"white-space:nowrap\"><button type=\"button\" class=\"btn sm ghost\" data-ao=\"" + r.id + "\">Open</button>" + (i.act === "writeoff" && canWriteOff ? ' <button type="button" class="btn sm" data-aw="' + r.id + '">Returned unrepaired</button>' : "") + "</td></tr>";
    }).join("");
    return '<div class="rsum"><div class="cards">' + cards + "</div>" + (chips ? '<div class="chips">' + chips + "</div>" : "") +
      (list.length ? '<h3 style="margin:14px 0 6px">Needs attention <small style="font-weight:400;color:var(--mut)">' + list.length + " item" + (list.length > 1 ? "s" : "") + "</small></h3><div class=\"wrap\"><table><tbody>" + rows + "</tbody></table></div>" + (list.length > limit ? '<p><button type="button" class="btn sm ghost" id="attMore">Show all ' + list.length + "</button></p>" : "")
        : '<p style="color:var(--mut);margin:10px 0">Nothing needs attention right now.</p>') + "</div>";
  }
  window.RS = { analyse: analyse, panelHtml: panelHtml, STAGES: STAGES, daysBetween: daysBetween };
  if (typeof module !== "undefined") module.exports = window.RS;
})();
