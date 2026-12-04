/* INet Lab activity dashboard. Reads the CSV files in data/ and draws every view.
   To update the dashboard, edit the CSV files and push them to GitHub. */

const C = {
  navy: "#1f3864", navy2: "#3b5b97", navy3: "#7e98c6", navy4: "#bccae4", orange: "#d9822b",
  green: "#2e8b4a", red: "#c8453f", amber: "#e0a21a", blue: "#3b7dd8", gray: "#9aa1b5",
};
const REPORT = [["Uploaded", C.green], ["Excused", C.amber], ["Not uploaded", C.red]];
const MEET = [["Attended", C.green], ["Slot booked", C.blue], ["Did not attend", C.red]];
const STAGES = [
  ["Published / accepted", C.navy], ["Written, awaiting submission", C.navy2],
  ["In implementation", C.navy3], ["Proposal / literature / planned", C.navy4],
];
const STATUS_CLASS = {
  "Uploaded": "s-up", "Not uploaded": "s-no", "Excused": "s-ex", "Attended": "s-up", "Attended (by proxy)": "s-up",
  "Slot booked": "s-bk", "Did not attend": "s-no", "Not tracked": "s-gr",
};
const PAPER_CLASS = { "Yes": "s-up", "No": "s-gr", "Not yet": "s-ex", "Planned": "s-pl" };
const ICONS = {
  people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.6c2.6.1 4.6 1.9 5.3 4.9"/></svg>',
  tracks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>',
  paper: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/></svg>',
  q: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/></svg>',
};

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const monthLabel = (m) => new Date(m + "-01T00:00:00").toLocaleString("en-US", { month: "short", year: "numeric" });
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);

function parseCSV(text) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { f += '"'; i++; }
      else if (ch === '"') q = false;
      else f += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(f); f = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(f); f = ""; if (row.some((x) => x !== "")) rows.push(row); row = [];
    } else f += ch;
  }
  if (f !== "" || row.length) { row.push(f); if (row.some((x) => x !== "")) rows.push(row); }
  const head = rows.shift().map((h) => h.trim());
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()])));
}

async function loadCSV(name) {
  const res = await fetch(`data/${name}.csv?v=${Date.now()}`);
  if (!res.ok) throw new Error(`Could not load data/${name}.csv`);
  return parseCSV(await res.text());
}

/* count-up numbers, rings and bars animate in after each render */
function animate(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelectorAll("[data-count]").forEach((el) => {
      const end = +el.dataset.count, t0 = performance.now(), dur = 1300;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(end * e);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    root.querySelectorAll("[data-w]").forEach((el, i) => setTimeout(() => (el.style.width = el.dataset.w + "%"), i * 25));
    root.querySelectorAll(".cols").forEach((cols) => cols.querySelectorAll("[data-h]").forEach((el, i) => setTimeout(() => (el.style.height = el.dataset.h + "%"), i * 90)));
    root.querySelectorAll(".ring .fg").forEach((el) => (el.style.strokeDashoffset = el.dataset.off));
    root.querySelectorAll(".cols").forEach((el) => setTimeout(() => el.classList.add("grown"), 50));
  }));
}

/* tooltip for anything with data-tip */
const tip = $("#tip");
document.addEventListener("mousemove", (e) => {
  const t = e.target.closest("[data-tip]");
  if (!t) { tip.classList.remove("show"); return; }
  tip.innerHTML = t.dataset.tip;
  tip.classList.add("show");
  const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 10);
  tip.style.left = x + "px"; tip.style.top = e.clientY + 16 + "px";
});

/* ---------- data model ---------- */
let D = {};
function buildModel(people, tracks, highlights, members) {
  const months = [...new Set(people.map((p) => p.month))].sort();
  const counted = people.filter((p) => REPORT.some(([r]) => r === p.report));
  counted.forEach((p) => {
    p.tracked = p.meeting !== "Not tracked" && p.meeting !== "";
    p.attended = p.meeting.startsWith("Attended");
    p.mg = p.attended ? "Attended" : p.meeting;
  });
  const stats = (m) => {
    const c = counted.filter((p) => p.month === m), ct = c.filter((p) => p.tracked);
    const up = c.filter((p) => p.report === "Uploaded").length, att = ct.filter((p) => p.attended).length;
    const nw = members.filter((x) => x.start_month === m).length;
    return {
      m, label: monthLabel(m), n: c.length, up, upPct: pct(up, c.length), attN: ct.length, att, attPct: pct(att, ct.length),
      booked: ct.filter((p) => p.meeting === "Slot booked").length, new: nw, cont: c.length - nw,
      tracks: new Set(tracks.filter((t) => t.month === m).map((t) => t.track)).size,
    };
  };
  D = { people, tracks, highlights, members, months, counted, stats: Object.fromEntries(months.map((m) => [m, stats(m)])) };
}

/* ---------- components ---------- */
function ring(p, color) {
  const r = 27, len = 2 * Math.PI * r;
  return `<div class="ring"><svg width="64" height="64"><circle class="bgc" cx="32" cy="32" r="${r}"/>
    <circle class="fg" cx="32" cy="32" r="${r}" stroke="${color}" stroke-dasharray="${len}" stroke-dashoffset="${len}" data-off="${len * (1 - p / 100)}"/></svg><b>${p}%</b></div>`;
}
const kpiRing = (v, of, label, p, color) =>
  `<div class="card kpi">${ring(p, color)}<div><div class="v"><span data-count="${v}">0</span><small> / ${of}</small></div><div class="l">${esc(label)}</div></div></div>`;
const kpiIcon = (v, label, icon, color) =>
  `<div class="card kpi"><div class="ico" style="background:${color}">${ICONS[icon]}</div><div><div class="v">${v === null ? "—" : `<span data-count="${v}">0</span>`}</div><div class="l">${esc(label)}</div></div></div>`;
const legend = (items) => `<div class="leg">${items.map(([n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join("")}</div>`;

/* vertical columns: data = [{label, segs:[{v,color,name}], total, value text, tip, href}] */
function columns(data, max, opts = {}) {
  const lines = (opts.ticks || []).map((t) => `<div class="gl" style="bottom:${(t / max) * 100}%">${opts.tickLabel ? opts.tickLabel(t) : t}</div>`).join("");
  const cols = data.map((d) => {
    const segs = d.segs.map((s) => `<span style="height:${d.total ? (100 * s.v) / d.total : 0}%;background:${s.color}"></span>`).join("");
    return `<div class="col" ${d.href ? `onclick="location.hash='${d.href}'"` : ""} data-tip="${esc(d.tip)}">
      <div class="val">${esc(d.text)}</div><div class="stack" data-h="${(100 * d.total) / max}">${segs}</div></div>`;
  }).join("");
  return `<div class="cols">${lines}${cols}</div><div class="xl">${data.map((d) => `<div>${esc(d.label)}</div>`).join("")}</div>`;
}

/* horizontal stacked bars by track */
function trackBars(rows, field, scheme) {
  const tracks = [...new Set(rows.map((r) => r.track))].sort();
  const max = Math.max(...tracks.map((t) => rows.filter((r) => r.track === t).length));
  return `<div class="hbars">${tracks.map((t) => {
    const rs = rows.filter((r) => r.track === t);
    const segs = scheme.map(([name, color]) => {
      const list = rs.filter((r) => r[field] === name);
      if (!list.length) return "";
      return `<span style="background:${color}" data-w="${(100 * list.length) / max}" data-tip="<b>${esc(t)}</b><br>${esc(name)}: ${list.length}<br>${list.map((r) => esc(r.person)).join(", ")}"></span>`;
    }).join("");
    return `<div class="hrow"><div class="name" title="${esc(t)}">${esc(t)}</div><div class="track-bar">${segs}</div><div class="n">${rs.length}</div></div>`;
  }).join("")}</div>`;
}

/* ---------- views ---------- */
function renderTabs(active) {
  const items = [["overview", "Overview"], ...[...D.months].reverse().map((m) => [m, monthLabel(m)])];
  $("#tabs").innerHTML = items.map(([h, l]) => `<a href="#${h}" class="${h === active ? "on" : ""}">${esc(l)}</a>`).join("");
}

function overview() {
  const S = D.months.map((m) => D.stats[m]);
  const last = S[S.length - 1];
  let h = `<div class="page"><div class="kpis">
    ${kpiIcon(last.n, `members reporting in ${last.label} (${last.new} new)`, "people", C.navy2)}
    ${kpiRing(last.up, last.n, `reports uploaded, ${last.label}`, last.upPct, C.green)}
    ${last.attN ? kpiRing(last.att, last.attN, `attended the meeting, ${last.label}`, last.attPct, C.blue) : kpiIcon(null, "meeting attendance not tracked", "q", C.gray)}
    ${kpiIcon(D.papers.filter((p) => p.status === "Accepted").length, `accepted papers · ${D.papers.filter((p) => p.status !== "Accepted").length} more being prepared`, "paper", C.orange)}
  </div><p class="note">Each month counts only the members who had started by then. Click a month to open its full statistics.</p>`;

  h += `<div class="months">${[...S].reverse().map((s, i) => `<a class="card mcard" href="#${s.m}" style="animation-delay:${i * 0.06}s">
      <h3>${esc(s.label)}</h3>
      <div class="mini"><span>Reports uploaded</span><b>${s.up} / ${s.n}</b></div><div class="pbar"><span style="background:${C.green}" data-w="${s.upPct}"></span></div>
      <div class="mini"><span>Meeting attendance</span><b>${s.attN ? `${s.att} / ${s.attN}` : "Not tracked"}</b></div><div class="pbar"><span style="background:${C.blue}" data-w="${s.attPct}"></span></div>
      <div class="mini"><span>New members</span><b>${s.new}</b></div></a>`).join("")}</div>`;

  const maxN = Math.max(...S.map((s) => s.n));
  h += `<div class="grid2">
    <div class="card"><h2>Reports uploaded</h2><div class="sub">% of members due each month · click a bar to open the month</div>
      ${columns(S.map((s) => ({ label: s.label, total: s.upPct, text: s.upPct + "%", href: s.m, segs: [{ v: s.upPct, color: C.navy }], tip: `<b>${s.label}</b><br>${s.up} of ${s.n} uploaded` })), 100, { ticks: [25, 50, 75, 100], tickLabel: (t) => t + "%" })}</div>
    <div class="card"><h2>Lab growth</h2><div class="sub">Members reporting each month</div>
      ${legend([["Continuing", C.navy], ["New this month", C.orange]])}
      ${columns(S.map((s) => ({ label: s.label, total: s.n, text: s.n, href: s.m, segs: [{ v: s.cont, color: C.navy }, { v: s.new, color: C.orange }], tip: `<b>${s.label}</b><br>${s.cont} continuing, ${s.new} new` })), maxN * 1.1)}</div>
  </div>`;

  const pipe = S.map((s) => {
    const tm = D.tracks.filter((t) => t.month === s.m);
    const segs = STAGES.map(([n, c]) => ({ v: tm.filter((t) => t.stage === n).length, color: c, name: n })).filter((x) => x.v);
    return { label: s.label, total: tm.length, text: tm.length, href: s.m, segs, tip: `<b>${s.label}</b><br>` + segs.map((x) => `${x.name}: ${x.v}`).join("<br>") };
  });
  const att = S.filter((s) => s.attN);
  h += `<div class="grid2">
    <div class="card"><h2>Research pipeline over time</h2><div class="sub">Tracks by most advanced output</div>${legend(STAGES)}
      ${columns(pipe, Math.max(...pipe.map((p) => p.total)) * 1.1)}</div>
    <div class="card"><h2>Meeting attendance</h2><div class="sub">% of members · tracked since the monthly meeting started</div>
      ${att.length ? columns(att.map((s) => ({ label: s.label, total: s.attPct, text: s.attPct + "%", href: s.m, segs: [{ v: s.attPct, color: C.blue }], tip: `<b>${s.label}</b><br>${s.att} of ${s.attN} attended` })), 100, { ticks: [25, 50, 75, 100], tickLabel: (t) => t + "%" }) : `<div class="info">Attendance has not been tracked yet.</div>`}
      ${att.length ? `<p class="note" style="margin-top:12px">Tracked since ${esc(att[0].label)}.</p>` : ""}</div>
  </div>`;

  const acc = D.papers.filter((p) => p.status === "Accepted"), prep = D.papers.filter((p) => p.status !== "Accepted");
  const paperList = (xs, cls) => xs.map((p, i) => `<div class="paper ${cls}" style="animation-delay:${i * 0.07}s"><b>${esc(p.title)}</b><small>${esc(p.track)}${p.venue ? " · " + esc(p.venue) : ""}</small></div>`).join("");
  h += `<div class="grid2">
    <div class="card"><h2>Accepted papers <span class="pill s-up">${acc.length}</span></h2><div class="sub">Papers by the lab's interns accepted for publication</div>${paperList(acc, "acc")}</div>
    <div class="card"><h2>Being prepared for publication <span class="pill s-bk">${prep.length}</span></h2><div class="sub">Manuscripts written or in final revision</div>${paperList(prep, "prep")}</div></div>`;
  h += `<div class="card"><h2>Reports by member</h2><div class="sub">Counted from each member's first reporting month · click a column to sort</div><div class="tablewrap" id="memberTable"></div></div></div>`;
  $("#app").innerHTML = h;
  memberTable();
}

let sortKey = "rate", sortAsc = true;
function memberTable() {
  const byP = {};
  D.counted.forEach((p) => (byP[p.person] ??= []).push(p));
  let rows = Object.entries(byP).map(([person, list]) => {
    const mem = D.members.find((m) => m.person === person) || {};
    const up = list.filter((p) => p.report === "Uploaded").length;
    return {
      person, track: list[list.length - 1].track, since: mem.start_month || list[0].month, due: list.length, up,
      ex: list.filter((p) => p.report === "Excused").length, rate: pct(up, list.length),
      missed: list.filter((p) => p.report === "Not uploaded").map((p) => monthLabel(p.month)).join(", "),
      hist: D.months.map((m) => list.find((p) => p.month === m)),
    };
  });
  rows.sort((a, b) => {
    const x = a[sortKey], y = b[sortKey];
    const r = typeof x === "number" ? x - y : String(x).localeCompare(String(y));
    return (sortAsc ? r : -r) || a.person.localeCompare(b.person);
  });
  const cols = [["person", "Member"], ["track", "Track"], ["since", "Since"], ["due", "Due"], ["up", "Uploaded"], ["ex", "Excused"], ["rate", "Upload rate"], ["hist", "Month by month"], ["missed", "Missed"]];
  const colorOf = { "Uploaded": C.green, "Excused": C.amber, "Not uploaded": C.red };
  $("#memberTable").innerHTML = `<table><thead><tr>${cols.map(([k, l]) => `<th data-k="${k}" class="${k === sortKey ? "sorted" + (sortAsc ? " asc" : "") : ""}">${l}</th>`).join("")}</tr></thead><tbody>
    ${rows.map((r) => `<tr><td><b>${esc(r.person)}</b></td><td>${esc(r.track)}</td><td>${esc(monthLabel(r.since))}</td>
      <td class="num">${r.due}</td><td class="num">${r.up}</td><td class="num">${r.ex}</td>
      <td><div class="rate"><div class="pbar"><span style="background:${r.rate === 100 ? C.green : r.rate >= 75 ? C.amber : C.red}" data-w="${r.rate}"></span></div><b>${r.rate}%</b></div></td>
      <td><div class="hist">${r.hist.map((p, i) => `<i style="background:${p ? colorOf[p.report] : "#eef0f6"}" data-tip="<b>${monthLabel(D.months[i])}</b><br>${p ? esc(p.report) : "Not started yet"}"></i>`).join("")}</div></td>
      <td>${esc(r.missed)}</td></tr>`).join("")}</tbody></table>`;
  $("#memberTable").querySelectorAll("th").forEach((th) => th.addEventListener("click", () => {
    const k = th.dataset.k; if (k === "hist") return;
    sortAsc = sortKey === k ? !sortAsc : true; sortKey = k; memberTable();
  }));
  animate($("#memberTable"));
}

function monthView(m) {
  const s = D.stats[m];
  const cm = D.counted.filter((p) => p.month === m);
  const tm = D.tracks.filter((t) => t.month === m);
  const hl = D.highlights.filter((x) => x.month === m);
  let h = `<div class="page"><div class="kpis">
    ${kpiRing(s.up, s.n, "reports uploaded", s.upPct, C.green)}
    ${s.attN ? kpiRing(s.att, s.attN, "attended the monthly meeting", s.attPct, C.blue) : kpiIcon(null, "meeting attendance not tracked this month", "q", C.gray)}
    ${kpiIcon(s.new, "new members this month", "plus", C.orange)}
    ${kpiIcon(s.tracks, "active research tracks", "tracks", C.navy2)}
  </div>`;

  h += `<div class="grid2">
    <div class="card"><h2>Report uploads by track</h2><div class="sub">Interns per track · hover a bar to see names</div>${legend(REPORT)}${trackBars(cm, "report", REPORT)}</div>
    <div class="card"><h2>Meeting participation by track</h2><div class="sub">Interns per track · hover a bar to see names</div>
      ${s.attN ? legend(MEET) + trackBars(cm, "mg", MEET) : `<div class="info">The monthly meeting was not tracked in ${esc(s.label)}.</div>`}</div></div>`;

  const blocks = STAGES.map(([n, c], i) => {
    const names = tm.filter((t) => t.stage === n).map((t) => t.track);
    return names.length ? `<div class="stg" style="background:${c};color:${i === 3 ? "#1b2440" : "#fff"};animation-delay:${i * 0.08}s"><em>${names.length}</em><b>${esc(n)}</b><span>${esc(names.join(", "))}</span></div>` : "";
  }).join("");
  const fu = cm.filter((p) => p.report !== "Uploaded");
  h += `<div class="grid2">
    <div class="card"><h2>Research pipeline</h2><div class="sub">Tracks by most advanced output</div>${blocks}</div>
    <div class="card"><h2>Needs follow-up</h2><div class="sub">Reports not uploaded, and members with an excuse</div>
      ${fu.length ? fu.map((p) => `<div class="fu"><div class="dot ${p.report === "Not uploaded" ? "red" : "amb"}"></div><div><b>${esc(p.person)}</b> · ${esc(p.track)}<small>${esc(p.report)}${p.note ? ". " + esc(p.note) : ""}</small></div></div>`).join("") : `<div class="ok">Everyone uploaded this month.</div>`}</div></div>`;

  const list = (kind) => { const xs = hl.filter((x) => x.kind === kind); return xs.length ? `<ul class="tl">${xs.map((x) => `<li>${esc(x.text)}</li>`).join("")}</ul>` : `<p class="note" style="margin:0">Nothing recorded for this month.</p>`; };
  h += `<div class="grid2"><div class="card"><h2>Highlights</h2><div class="sub">What the lab achieved in ${esc(s.label)}</div>${list("Highlight")}</div>
    <div class="card"><h2>Coming up</h2><div class="sub">Next steps and deadlines</div>${list("Upcoming")}</div></div>`;

  h += `<h3 class="sec">Tracks</h3>` + tm.map((t, i) => {
    const pp = D.people.filter((p) => p.month === m && p.track === t.track);
    return `<details class="trk" style="animation-delay:${i * 0.04}s"><summary><b>${esc(t.track)}</b>
      <span class="pill ${PAPER_CLASS[t.paper] || "s-gr"}">Paper: ${esc(t.paper || "—")}</span><span class="pill s-gr">${esc(t.stage)}</span></summary>
      <div class="body">${t.title ? `<div class="title">${esc(t.title)}</div>` : ""}<p>${esc(t.activity)}</p>
      ${t.paper_note ? `<p><b>Paper status:</b> ${esc(t.paper_note)}</p>` : ""}
      ${pp.length ? `<div class="tablewrap"><table><thead><tr><th>Member</th><th>Report</th>${s.attN ? "<th>Meeting</th>" : ""}<th>Note</th></tr></thead><tbody>
        ${pp.map((p) => `<tr><td>${esc(p.person)}</td><td><span class="pill ${STATUS_CLASS[p.report] || "s-gr"}">${esc(p.report)}</span></td>
        ${s.attN ? `<td><span class="pill ${STATUS_CLASS[p.meeting] || "s-gr"}">${esc(p.meeting)}</span></td>` : ""}<td>${esc(p.note)}</td></tr>`).join("")}</tbody></table></div>` : ""}
      </div></details>`;
  }).join("") + "</div>";
  $("#app").innerHTML = h;
}

/* ---------- router ---------- */
function route() {
  const key = location.hash.slice(1);
  const active = D.months.includes(key) ? key : "overview";
  renderTabs(active);
  active === "overview" ? overview() : monthView(active);
  animate($("#app"));
  if (key) window.scrollTo({ top: $("#tabs").offsetTop - 4, behavior: "smooth" });
}

/* ---------- hero network animation ---------- */
function heroNet() {
  const cv = $("#net"), ctx = cv.getContext("2d");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let W, H, pts;
  const size = () => {
    W = cv.width = cv.offsetWidth * devicePixelRatio; H = cv.height = cv.offsetHeight * devicePixelRatio;
    pts = Array.from({ length: Math.round(W / 38) }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35, o: Math.random() < 0.3 }));
  };
  size(); addEventListener("resize", size);
  const d2 = 140 * devicePixelRatio;
  (function frame() {
    ctx.clearRect(0, 0, W, H);
    for (const p of pts) { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1; }
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i], b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < d2) { ctx.strokeStyle = `rgba(255,255,255,${0.35 * (1 - d / d2)})`; ctx.lineWidth = devicePixelRatio; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    for (const p of pts) { ctx.fillStyle = p.o ? "#ffb26b" : "#fff"; ctx.beginPath(); ctx.arc(p.x, p.y, 2.6 * devicePixelRatio, 0, 7); ctx.fill(); }
    requestAnimationFrame(frame);
  })();
}

/* ---------- start ---------- */
(async function start() {
  heroNet();
  try {
    const [people, tracks, highlights, members, papers] = await Promise.all(["people", "tracks", "highlights", "members", "papers"].map(loadCSV));
    buildModel(people, tracks, highlights, members);
    D.papers = papers;
    const last = D.stats[D.months[D.months.length - 1]];
    $("#heroChips").innerHTML = [`${D.months.length} months tracked`, `${monthLabel(D.months[0])} to ${last.label}`, `${last.n} members`, `${last.tracks} tracks`]
      .map((t) => `<span class="chip">${esc(t)}</span>`).join("");
    $("#updated").textContent = `Data up to ${last.label}`;
    addEventListener("hashchange", route);
    route();
  } catch (e) {
    $("#app").innerHTML = `<div class="err"><b>The data could not be loaded.</b><br>${esc(e.message)}.<br>
      If you opened index.html straight from your computer, run it through a local server or open the GitHub Pages link instead.</div>`;
  }
})();
