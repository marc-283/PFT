/* PFT 2.3.0 – Charts and all screens. */
"use strict";
  /* ================= Derived data (rebuilt when data changes) ================= */
  let memo = { ver: -1 };
  function derived() {
    if (memo.ver === ver) return memo;
    const asc = db.sessions.slice().sort(cmpAsc);
    const byEx = new Map(), prs = new Map(), tot = new Map(), fat = new Map();
    for (const s of asc) {
      if (!isLift(s)) continue;
      let vol = 0, sets = 0;
      for (const [e, f] of sessionFatigue(s)) fat.set(e, f);
      for (const e of s.ex || []) {
        const x = exOf(e.id), st = exStats(e, x.kind);
        sets += st.sets; if (x.kind === "kg") vol += st.vol;
        if (!st.sets) continue;
        if (!byEx.has(e.id)) byEx.set(e.id, []);
        byEx.get(e.id).push({ s, e, st, lv: lvKey(x, e.lv) });
      }
      tot.set(s.id, { vol, sets });
    }
    for (const [id, list] of byEx) {
      const x = exOf(id), kind = x.kind, types = kind === "kg" ? ["e1rm", "max"] : kind === "bw" ? ["reps", "max"] : ["time"], best = {};
      list.forEach((h) => {
        h.pr = []; let first = null;
        const bk = best[h.lv] || (best[h.lv] = {});
        for (const t of types) {
          const v = h.st[t] || 0, b = bk[t] || 0;
          if (v > b + 1e-9) { if (b > 0) { h.pr.push(t); if (!first) first = { ex: id, type: t, value: v, prev: b, kind, lv: h.lv }; } bk[t] = v; }
        }
        if (first) { if (!prs.has(h.s.id)) prs.set(h.s.id, []); prs.get(h.s.id).push(first); }
      });
    }
    const cal = orderPass(byEx, fat);
    memo = { ver, asc, desc: asc.slice().reverse(), byEx, prs, tot, cal };
    return memo;
  }
  const sessionTot = (s) => derived().tot.get(s.id) || { vol: 0, sets: 0 };
  const sessionById = (id) => db.sessions.find((s) => s.id === id);
  const tplById = (id) => db.templates.find((t) => t.id === id);
  const histOf = (id, lv) => { const x = exOf(id), l = derived().byEx.get(id) || []; return hasLv(x) && lv != null ? l.filter((h) => h.lv === +lv) : l; };
  function lastFor(exId, d, lv) {
    const x = exOf(exId), list = derived().byEx.get(exId) || [];
    for (let k = list.length - 1; k >= 0; k--) {
      const h = list[k];
      if (d && (h.s.id === d.editOf || h.s.date > d.date)) continue;
      if (hasLv(x) && h.lv !== lvKey(x, lv)) continue;
      return h;
    }
    return null;
  }
  function bestBefore(exId, kind, d, lv) {
    const x = exOf(exId), t = kind === "kg" ? "e1rm" : kind === "bw" ? "reps" : "time";
    let b = 0;
    for (const h of derived().byEx.get(exId) || []) if ((!d || h.s.id !== d.editOf) && (!hasLv(x) || h.lv === lvKey(x, lv))) b = Math.max(b, h.st[t] || 0);
    return { t, b };
  }
  const topLevel = (id) => { const l = derived().byEx.get(id) || []; return l.reduce((a, h) => (h.lv != null && h.lv > a ? h.lv : a), -1); };
  function autoName(ex, sport) {
    if (sport === "cali") return "Calisthenics";
    const c = {}; for (const e of ex) { const g = exOf(e.id).group; c[g] = (c[g] || 0) + e.sets.length; }
    const top = Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, 2).map(groupName);
    return top.length ? top.join(" & ") : T("Workout", "Training");
  }
  function weekBuckets(n) { const ws = weekStart(todayISO()); return Array.from({ length: n }, (_, k) => { const from = addDays(ws, -7 * (n - 1 - k)); return { from, to: addDays(from, 6) }; }); }
  function monthBuckets(n) { const m0 = todayISO().slice(0, 8) + "01"; return Array.from({ length: n }, (_, k) => { const from = addMonths(m0, k - (n - 1)); return { from, to: addDays(addMonths(from, 1), -1) }; }); }
  function bucketsFor(rg) { return rg === "1y" ? { list: monthBuckets(12), unit: "m" } : rg === "6m" ? { list: weekBuckets(26), unit: "w" } : { list: weekBuckets(12), unit: "w" }; }
  const bucketLabel = (b, unit) => (unit === "m" ? monthFmt.format(isoDate(b.from)) : `${wkLabel(b.from)} · ${dayMonth.format(isoDate(b.from))} – ${dayMonth.format(isoDate(b.to))}`);
  const bucketTicks = (list, unit) => list.map((b, i) => ({ i, text: unit === "m" ? monShort.format(isoDate(b.from)).replace(".", "") : LANG === "de" ? `${isoDate(b.from).getDate()}.${isoDate(b.from).getMonth() + 1}.` : `${isoDate(b.from).getDate()}/${isoDate(b.from).getMonth() + 1}` }));
  const perUnit = (unit) => (unit === "m" ? T("per month", "pro Monat") : T("per week", "pro Woche"));
  const curUnit = (unit) => (unit === "m" ? T("This month", "Dieser Monat") : T("This week", "Diese Woche"));
  function sumIn(list, b, fn) { let v = 0; for (const s of list) if (s.date >= b.from && s.date <= b.to) v += fn(s); return v; }
  const RANGES = { "3m": 3, "6m": 6, "1y": 12, all: 0 };
  const rangePills = (action, cur, opts) => pills(action, cur, opts.map((k) => [k, { "12w": T("12 W", "12 W"), "3m": T("3 M", "3 M"), "6m": T("6 M", "6 M"), "1y": T("1 Y", "1 J"), all: T("All", "Alle"), "14d": T("14 D", "14 T"), "30d": T("30 D", "30 T"), "90d": T("90 D", "90 T") }[k]]), T("Period", "Zeitraum"));
  function monthTicks(from, to) {
    const out = [], span = daysBetween(from, to) || 1;
    let m = addMonths(from, 1);
    if (from.slice(8) === "01") m = from;
    while (m <= to) { const d = isoDate(m); out.push({ x: daysBetween(from, m) / span, text: d.getMonth() === 0 ? String(d.getFullYear()) : monShort.format(d).replace(".", "") }); m = addMonths(m, 1); }
    return span > 500 ? out.filter((t, k) => k % 3 === 0) : out;
  }

  /* ================= State ================= */
  const state = {
    stack: null, tab: "today", stacks: null, progSeg: "strength", wRange: "90d", wAll: false, enter: false, armed: null, histFilter: "all", histN: 60,
    pRange: "12w", pMetric: "vol", gWin: "week", exRange: "all", exMetric: {}, exLv: {}, spRange: "12w", spMetric: {}, exAll: false, pGroup: "",
    pick: null, full: null, foodDay: null, fRange: "14d", fMetric: "kcal", fOpen: false, histMonth: null, histDay: null, rirOpen: null, exQ: "", foodQ: "", repType: "m", repCmp: "prev", repMetric: "dur", xm: null
  };
  state.stacks = { today: [{ v: "hub" }], train: [{ v: "train" }], food: [{ v: "food" }], prog: [{ v: "prog" }], more: [{ v: "settings" }] };
  state.stack = state.stacks.today;
  let charts = [];

  /* ================= Chart (from PFM: SVG, touch to read values, full screen replay) ================= */
  function niceStep(range, minStep, steps) {
    const raw = range / 4; if (!(raw > 0)) return minStep || (steps && steps[0]) || 1;
    if (steps) return steps.find((x) => x >= raw) || steps[steps.length - 1];
    const p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return Math.max(minStep || 0, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p);
  }
  let gradCount = 0;
  function drawChart(host, cfg) {
    if (!host) return;
    const all = cfg.points, n = all.length;
    if (!n) { host.innerHTML = ""; return; }
    const W = Math.max(170, Math.round(host.clientWidth || 320)), Hh = cfg.height || 220, L = cfg.left || 50, R = 14, Tp = 18, B = 26;
    const pw = W - L - R, ph = Hh - Tp - B;
    const frOf = (p, i) => (cfg.bars ? (i + 0.5) / n : p.x != null ? p.x : n <= 1 ? 0.5 : i / (n - 1));
    const X = (fr) => L + fr * pw;
    const vals = all.map((p) => p.value).concat(cfg.limit ? [cfg.limit] : [], cfg.line2 ? cfg.line2.filter((v) => v > 0) : []);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (cfg.bars || cfg.zero) lo = Math.min(0, lo);
    else { const padv = (hi - lo) * 0.15 || Math.abs(hi) * 0.1 || 1; const allPos = lo >= 0; lo -= padv; hi += padv; if (allPos) lo = Math.max(0, lo); }
    if (hi <= lo) hi = lo + (cfg.minStep || 1);
    const step = niceStep(hi - lo, cfg.minStep, cfg.steps);
    const yMin = Math.floor(lo / step + 1e-9) * step, yMax = Math.max(yMin + step, Math.ceil(hi / step - 1e-9) * step);
    const Y = (v) => Tp + ph - ((v - yMin) / (yMax - yMin)) * ph, f = (v) => v.toFixed(1);
    let pts = all.map((p, i) => ({ ...p, fr: frOf(p, i), v2: cfg.line2 ? cfg.line2[i] : null }));
    if (cfg.reveal != null) {
      const k = clamp(cfg.reveal, 0, n - 1), ki = Math.floor(k), fr = k - ki, nx = pts[ki + 1];
      const cut = pts.slice(0, ki + 1);
      if (fr > 0.001 && nx) cut.push(cfg.bars ? { ...nx, value: nx.value * fr, ghost: true } : { value: pts[ki].value + (nx.value - pts[ki].value) * fr, fr: pts[ki].fr + (nx.fr - pts[ki].fr) * fr, v2: cfg.line2 ? pts[ki].v2 + (nx.v2 - pts[ki].v2) * fr : null, ghost: true });
      pts = cut;
    }
    if (cfg.conv && !cfg.conved) { const f = cfg.conv === "w" ? toW : toD; cfg = { ...cfg, conved: true, points: cfg.points.map((p) => (p && p.value != null ? { ...p, value: f(p.value) } : p)), ...(cfg.limit ? { limit: f(cfg.limit) } : {}) }; }
    const yf = cfg.yfmt || ((v) => nf.format(v));
    let s = "";
    for (let v = yMin, g = 0; v <= yMax + step / 2 && g < 24; v += step, g++) {
      s += `<line class="grid${Math.abs(v) < 1e-9 ? " base" : ""}" x1="${L}" x2="${W - R}" y1="${f(Y(v))}" y2="${f(Y(v))}"/><text class="ylab" x="${L - 8}" y="${f(Y(v) + 4)}" text-anchor="end">${esc(yf(v))}</text>`;
    }
    let lastX = -1e9;
    for (const t of cfg.ticks || []) {
      const fr = t.i != null ? (cfg.bars ? (t.i + 0.5) / n : n <= 1 ? 0.5 : t.i / (n - 1)) : t.x;
      const x = X(fr); if (x - lastX < (cfg.tickGap || 46)) continue; lastX = x;
      const anchor = !cfg.bars && fr < 0.04 ? "start" : !cfg.bars && fr > 0.96 ? "end" : "middle";
      s += `<text class="xlab" x="${f(x)}" y="${Hh - 6}" text-anchor="${anchor}">${esc(t.text)}</text>`;
    }
    if (cfg.limit) {
      // the label sits at the right end – unless the latest point is right there, then on the left
      const y = Y(cfg.limit), lp = all[n - 1], near = !cfg.bars && [lp.value, cfg.line2 ? cfg.line2[n - 1] : null].some((v) => v != null && y - Y(v) > -8 && y - Y(v) < 26);
      s += `<line class="lim" x1="${L}" x2="${W - R}" y1="${f(y)}" y2="${f(y)}"/><text class="limlab" x="${near ? L + 4 : W - R}" y="${f(y - 6)}" text-anchor="${near ? "start" : "end"}">${esc(cfg.limitLabel || T("Record", "Rekord"))} ${esc(cfg.limitFmt ? cfg.limitFmt(cfg.limit) : yf(cfg.limit))}</text>`; }
    if (cfg.bars) {
      const bw = clamp((pw / n) * 0.62, 3, 26), y0 = Y(Math.max(0, yMin));
      pts.forEach((p, i) => { const y1 = Y(p.value); s += `<rect x="${f(X(p.fr) - bw / 2)}" y="${f(Math.min(y0, y1))}" width="${f(bw)}" height="${f(Math.max(p.value ? 2 : 0, Math.abs(y1 - y0)))}" rx="2" style="fill:${cfg.color};opacity:${cfg.partialLast && i === n - 1 ? 0.5 : 1}"/>`; });
    } else {
      const d = pts.map((p, i) => `${i ? "L" : "M"}${f(X(p.fr))},${f(Y(p.value))}`).join("");
      if (pts.length > 1) {
        const gid = "grad" + (++gradCount);
        s += `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${cfg.color};stop-opacity:0.3"/><stop offset="1" style="stop-color:${cfg.color};stop-opacity:0"/></linearGradient></defs>`;
        s += `<path d="${d}L${f(X(pts[pts.length - 1].fr))},${f(Tp + ph)}L${f(X(pts[0].fr))},${f(Tp + ph)}Z" style="fill:url(#${gid})"/><path class="line" d="${d}" style="stroke:${cfg.color}"/>`;
      }
      if (cfg.line2 && pts.length > 1) {   // second line: the order-adjusted values – dotted, only where it leaves the real line
        const dev = (p) => p.v2 != null && Math.abs(p.v2 - p.value) > Math.abs(p.value) * 0.005;
        let d2 = "";
        pts.forEach((p, i) => { const q = pts[i - 1]; if (q && (dev(p) || dev(q))) d2 += `M${f(X(q.fr))},${f(Y(q.v2))}L${f(X(p.fr))},${f(Y(p.v2))}`; });
        if (d2) s += `<path class="line2" d="${d2}"/>`;
        pts.forEach((p) => { if (!p.ghost && dev(p)) s += `<circle class="dot2" cx="${f(X(p.fr))}" cy="${f(Y(p.v2))}" r="3.5"/>`; });
      }
      if (n <= 80) pts.forEach((p) => { if (!p.ghost) s += p.pr ? `<circle class="pr" cx="${f(X(p.fr))}" cy="${f(Y(p.value))}" r="4.5"/>` : `<circle cx="${f(X(p.fr))}" cy="${f(Y(p.value))}" r="3" style="fill:${cfg.color}"/>`; });
      const lp = pts[pts.length - 1];
      s += `<circle class="ring" cx="${f(X(lp.fr))}" cy="${f(Y(lp.value))}" r="5" style="fill:${cfg.color}"/>`;
    }
    s += `<g class="cur" visibility="hidden"><line class="cursor" x1="0" x2="0" y1="${Tp}" y2="${Tp + ph}"/><circle class="ring" r="6" style="fill:${cfg.color}"/></g>`;
    host.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" style="height:${Hh}px" role="img" aria-label="${esc(cfg.aria || "Chart")}">${s}</svg>`;
    const svg = host.firstElementChild, cur = svg.querySelector(".cur"), li = pts.filter((p) => !p.ghost).length - 1;
    if (li < 0) return;
    const hide = () => { cur.setAttribute("visibility", "hidden"); cfg.onScrub && cfg.onScrub(null); };
    const at = (ev) => {
      const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * (W / r.width);
      let i = 0;
      if (cfg.bars) i = Math.floor(((x - L) / pw) * n);
      else { let bd = 1e9; for (let k = 0; k <= li; k++) { const dd = Math.abs(X(pts[k].fr) - x); if (dd < bd) { bd = dd; i = k; } } }
      i = clamp(i, 0, li);
      const cx = f(X(pts[i].fr)), cy = f(Y(pts[i].value));
      cur.firstElementChild.setAttribute("x1", cx); cur.firstElementChild.setAttribute("x2", cx);
      cur.lastElementChild.setAttribute("cx", cx); cur.lastElementChild.setAttribute("cy", cy);
      cur.setAttribute("visibility", "visible");
      cfg.onScrub && cfg.onScrub(i);
    };
    svg.addEventListener("pointerdown", at); svg.addEventListener("pointermove", at);
    svg.addEventListener("pointerleave", hide); svg.addEventListener("pointercancel", hide);
    svg.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") hide(); });
  }
  function heroHTML(text) { const m = String(text).match(/^([−+-]?[\d.:,]*\d)(.*)$/); if (!m) return esc(text); const big = m[1].replace(/[,.](\d{1,2})$/, ""), dec = m[1].slice(big.length) + m[2]; return `${esc(big)}<span class="dec">${esc(dec)}</span>`; }
  const expandBtn = (id) => `<button class="expbtn" data-action="chart-full" data-arg="${id}" aria-label="${esc(T("Show chart full screen", "Chart im Vollbild"))}">⤢ ${esc(T("Full screen", "Vollbild"))}</button>`;
  function chartBlock(id, cfg, hero, legend) {
    charts.push({ id, cfg, hero });
    return `
      <section class="hero">
        <span class="label">${esc(hero.label)}</span>
        <div class="heroval" id="${id}Val">${heroHTML(hero.base.v)}</div>
        <div class="herosub" id="${id}Sub">${hero.base.sub}</div>
      </section>
      <section class="chartblock" aria-label="Chart">
        <div class="chart" id="${id}"></div>
        <div class="cfoot"><div class="legend">${legend || ""}</div>${expandBtn(id)}</div>
      </section>`;
  }
  const scrubTo = (c, i, vEl, sEl) => { const h = i == null ? c.hero.base : c.hero.at(i); if (vEl) vEl.innerHTML = heroHTML(h.v); if (sEl) sEl.innerHTML = h.sub; };
  function spark(vals, color, w) {
    if (vals.length < 2 || vals.every((v) => v === 0)) return "";
    const max = Math.max(...vals), min = Math.min(...vals), W = w || 84, Hs = 30, n = vals.length;
    const pts = vals.map((v, i) => `${((i * W) / (n - 1)).toFixed(1)},${(Hs - 3 - ((v - min) / (max - min || 1)) * (Hs - 6)).toFixed(1)}`).join(" ");
    return `<svg class="spark" viewBox="0 0 ${W} ${Hs}" style="width:${W}px" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" style="fill:none;stroke:${color};stroke-width:2;stroke-linejoin:round;stroke-linecap:round"/></svg>`;
  }
  const pills = (action, cur, opts, label) => `<div class="pills" role="group" aria-label="${esc(label)}">${opts.map(([k, t]) => `<button data-action="${action}" data-arg="${k}" aria-pressed="${k === cur}">${esc(t)}</button>`).join("")}</div>`;

  /* ================= Building blocks ================= */
  const badge = (text, color) => `<span class="badge" style="--c:${color}" aria-hidden="true">${esc(String(text || "?").slice(0, 2))}</span>`;
  const badgeEx = (x) => badge(exName(x).replace(/[^A-Za-zÄÖÜäöü]+/g, ""), GROUP_COLORS[x.group] || "#D4D4D8");
  const badgeSport = (sp) => badge(sportAb(sp), SPORTS[sp].color);
  const viewLabel = (e) => ({
    hub: T("Today", "Heute"), train: "Training", prog: T("Progress", "Fortschritt"), body: T("Body", "Körper"), live: T("Workout", "Training"), session: T("Workout", "Training"), history: T("History", "Verlauf"), progress: T("Progress", "Fortschritt"),
    exercise: T("Exercise", "Übung"), workouts: "Workouts", tpl: "Workout", settings: T("More", "Mehr"), exlist: T("Exercises", "Übungen"),
    sport: e && SPORTS[e.p] ? sportName(e.p) : "", hx: "Hyrox", week: T("Week plan", "Wochenplan"), hxset: "Simulation", hxgoal: T("Target time", "Zielzeit"), cali: "Calisthenics", food: T("Nutrition", "Ernährung"), meal: T("Meal", "Mahlzeit"), foods: T("Foods", "Lebensmittel"), mymeals: T("My meals", "Meine Mahlzeiten"), reports: T("Reports", "Berichte"), report: T("Report", "Bericht")
  }[e && e.v] || T("Back", "Zurück"));
  const backBar = (label) => { if (state.stack.length < 2 && !label) return ""; const prev = state.stack[state.stack.length - 2]; const t = label || (prev ? viewLabel(prev) : T("Menu", "Menü")); return `<button class="backbtn" data-action="back"><span aria-hidden="true">‹</span>${esc(t)}</button>`; };
  const ICON_TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.8c0-.4.4-.8.8-.8h4.4c.4 0 .8.4.8.8V7M6.5 7l.9 12.2c.1.9.8 1.8 1.8 1.8h5.6c1 0 1.7-.9 1.8-1.8L17.5 7M10 11v6M14 11v6"/></svg>';
  function navRow(action, arg, title, sub, val, b) {
    return `<button class="row${b ? "" : " nobadge"}" data-action="${action}" data-arg="${esc(arg)}">${b || ""}<span class="main"><span class="t1${title.includes('class="tx"') ? " t1f" : ""}">${title}</span>${sub ? `<span class="t2">${sub}</span>` : ""}</span><span class="val">${val || ""}</span><span class="chev" aria-hidden="true">›</span></button>`;
  }
  function sessionLine(s) {
    if (isLift(s)) { const t = sessionTot(s); return { t1: esc(s.name || T("Workout", "Training")), t2: `${durTxt(s.dur)} · ${pl((s.ex || []).length, "exercise")}${t.vol ? ` · ${tons(t.vol)}` : ` · ${pl(t.sets, "set")}`}` }; }
    const bits = [];
    if (s.sport === "run") { if (s.dur) bits.push(clock(s.dur)); if (s.dist && s.dur) bits.push(paceTxt(s.dur / s.dist)); return { t1: `${esc(s.kind ? typeName(s.kind) : T("Run", "Lauf"))}${s.dist ? ` · ${nf.format(s.dist)} km` : ""}`, t2: bits.join(" · ") }; }
    if (hasHx(s)) { const q = hxStats(s.hx); bits.push(clock(s.dur)); if (q.runN && q.runT === q.runN && q.stN) bits.push(`${T("running", "Laufen")} ${clock(q.run)}`); if (s.hx.f !== "full") bits.push(s.hx.seg.length === 1 ? hxName(s.hx.seg[0].k) : hxFmt(s.hx.f)); }
    else { bits.push(durTxt(s.dur)); if (s.dist) bits.push(`${nf.format(s.dist)} km`); }
    if (s.sport === "fb" && (s.goals || s.assists)) bits.push([s.goals ? pl(s.goals, "goal") : "", s.assists ? pl(s.assists, "assist") : ""].filter(Boolean).join(", "));
    if (s.rpe) bits.push(`RPE ${s.rpe}`);
    return { t1: s.sport === "other" ? esc(s.name || sportName("other")) : `${esc(sportName(s.sport))}${s.kind ? ` · ${esc(typeName(s.kind))}` : ""}`, t2: bits.join(" · ") };
  }
  function sessionRow(s, withDate) {
    const l = sessionLine(s), prs = isLift(s) ? (derived().prs.get(s.id) || []).length : 0;
    const action = isLift(s) ? "session" : hasHx(s) ? "hx" : "act";
    return `<button class="row" data-action="${action}" data-arg="${esc(s.id)}">${badgeSport(s.sport)}<span class="main"><span class="t1 t1f"><span class="tx">${l.t1}</span>${prs ? `<span class="tag attn">${prs} PR</span>` : ""}${s.example ? `<span class="tag">${esc(T("Sample", "Beispiel"))}</span>` : ""}</span><span class="t2">${withDate ? `${esc(dayTxt(s.date))} · ` : ""}${l.t2}</span></span><span class="val"></span><span class="chev" aria-hidden="true">›</span></button>`;
  }
  function monthGroups(list, max) {
    let out = "", cur = "", shown = 0;
    const byMonth = new Map(); for (const s of list) { const m = s.date.slice(0, 7); if (!byMonth.has(m)) byMonth.set(m, []); byMonth.get(m).push(s); }
    for (const s of list) {
      if (shown >= max) break;
      const m = s.date.slice(0, 7);
      if (m !== cur) { cur = m; const g = byMonth.get(m), t = g.reduce((a, x) => a + (x.dur || 0), 0); out += `<div class="dayhead"><span>${esc(monthFmt.format(isoDate(m + "-01")))}</span><span>${pl(g.length, "session")} · ${durTxt(t)}</span></div>`; }
      out += sessionRow(s, true); shown++;
    }
    return out;
  }
  const ICON_GEAR = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="7.6" fill="none" stroke="currentColor" stroke-width="3.4" stroke-dasharray="2.9 3.07"/><circle cx="12" cy="12" r="5.4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>';
  const ICON_SEARCH = '<svg class="ic" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5L20.5 20.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const emptyBox = (title, text, btns) => `<div class="empty"><strong>${esc(title)}</strong><p>${text}</p>${btns ? `<div class="btnrow">${btns}</div>` : ""}</div>`;
  const st3 = (...a) => `<div class="stats">${a.map(([l, v, cls]) => `<div class="stat"><span class="label">${esc(l)}</span><span class="v"${cls ? ` style="color:${cls}"` : ""}>${esc(v)}</span></div>`).join("")}</div>`;
  const recLine = (l, v, d) => `<div><span>${esc(l)}</span><b>${esc(v)}<small>${esc(dateFmt.format(isoDate(d)))}</small></b></div>`;
  const ladder = (x, top) => (hasLv(x) ? `<span class="ladder" aria-hidden="true">${x.lv.map((_, i) => `<i class="${i <= top ? "on" : ""}"></i>`).join("")}</span>` : "");

  /* ================= Exercise order: pre-fatigue from earlier exercises =================
     Every hard set done before an exercise tires it a little: fully for the same muscle group, about half for muscles
     that help (bench press: shoulders, triceps), a little for everything else. From that load F the expected loss of
     strength is d(F) = 15 % × (1 − e^(−F/7)) – about 2 % after one set for the same muscles, 9 % after six.
     "Adjusted" = as if you had done the exercise at its usual place: real × (1 − d(F usual)) / (1 − d(F)).
     How strongly order affects *you* is learnt from your own workouts (personal factor m, starts at 1). */
  const FTG = {
    "Brust": { "Brust": 1, "Schultern": 0.5, "Trizeps": 0.5 },
    "Schultern": { "Schultern": 1, "Brust": 0.4, "Trizeps": 0.4, "Rücken": 0.2 },
    "Trizeps": { "Trizeps": 1, "Brust": 0.35, "Schultern": 0.35 },
    "Rücken": { "Rücken": 1, "Bizeps": 0.5, "Schultern": 0.2, "Beine": 0.2, "Po": 0.2 },
    "Bizeps": { "Bizeps": 1, "Rücken": 0.35 },
    "Beine": { "Beine": 1, "Po": 0.7, "Rücken": 0.2 },
    "Po": { "Po": 1, "Beine": 0.6, "Rücken": 0.2 },
    "Bauch": { "Bauch": 1 }
  };
  const FTG_BASE = 0.1, FTG_CAP = 0.15, FTG_K = 7;
  const ftgW = (from, to) => { if (from === "Ganzkörper" || to === "Ganzkörper") return from === to ? 1 : 0.3; const v = (FTG[from] || {})[to]; return v != null ? v : FTG_BASE; };
  const ftgDrop0 = (F) => FTG_CAP * (1 - Math.exp(-Math.max(0, F) / FTG_K));
  const ftgLog = (F) => Math.log(1 - ftgDrop0(F));                 // ≤ 0: log of the share of strength that is left
  /* expected performance at load F relative to load F0 (1 = same, 0.95 = 5 % weaker), with the personal factor m */
  const ftgRatio = (F, F0, m) => Math.exp((m == null ? 1 : m) * (ftgLog(F) - ftgLog(F0)));
  const ADJ_METRIC = { kg: "e1rm", bw: "reps" };                   // holds are not adjusted
  /* hard sets of one exercise as fatigue: work sets 1, drop sets ½, warm-ups 0 */
  const ftgSets = (sets, live) => { let n = 0; for (const q of sets || []) { if (q.wu) continue; if (live || +q.r > 0 || +q.t > 0) n += q.drop ? 0.5 : 1; } return n; };   // live: planned sets count too
  /* the order you really did it in: by the time of the first ticked set if every exercise has one, else the list order */
  function sessionOrder(ex) {
    const L = (ex || []).map((e, i) => ({ e, i }));
    if (L.length > 1 && L.every(({ e }) => e.t0 != null && Number.isFinite(+e.t0))) L.sort((a, b) => +a.e.t0 - +b.e.t0 || a.i - b.i);
    return L.map(({ e }) => e);
  }
  /* list: [{ e, group, n, ss }] in order → per entry { F, pos, of, by: [[exerciseId, part, sets]] } – superset partners share a place and count half */
  function orderFatigue(list) {
    const out = []; let pos = 0, prevSS = null;
    list.forEach((a, k) => {
      if (!(a.ss && a.ss === prevSS)) pos++;
      prevSS = a.ss || null;
      let F = 0; const by = [];
      list.forEach((b, j) => {
        if (j === k || !b.n) return;
        const partner = !!a.ss && b.ss === a.ss;
        if (j > k && !partner) return;
        const part = b.n * ftgW(b.group, a.group) * (partner ? 0.5 : 1);
        if (part > 0) { F += part; by.push([b.e.id, part, b.n]); }
      });
      by.sort((p, q) => q[1] - p[1]);
      out.push({ F, pos, by });
    });
    const of = pos; out.forEach((o) => { o.of = of; });
    return out;
  }
  /* fatigue for every exercise of a saved session: Map exercise entry → info */
  function sessionFatigue(s) {
    const L = sessionOrder(s.ex).map((e) => ({ e, group: exOf(e.id).group, n: ftgSets(e.sets), ss: e.ss || null })), f = orderFatigue(L), map = new Map();
    L.forEach((a, k) => map.set(a.e, f[k]));
    return map;
  }
  const median = (a) => { if (!a.length) return 0; const b = a.slice().sort((p, q) => p - q), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
  /* Personal factor m: compares neighbouring workouts of the same exercise (≤ 4 weeks apart) –
     Δ log e1RM = trend × Δweeks + m × Δ log(1 − d0(F)). Least squares with a prior (m ≈ 1 ± 0.4, trend ≈ +0.4 %/week),
     so a few workouts only nudge it. Only weight × reps exercises, big jumps (>25 %) are ignored. */
  function calibrate(byEx) {
    const S2 = 0.002, LM = 6.25, LB = 1e4, B0 = 0.004;
    let tt = 0, tg = 0, gg = 0, ty = 0, gy = 0, n = 0;
    for (const [id, list] of byEx) {
      if (exOf(id).kind !== "kg") continue;
      for (let k = 1; k < list.length; k++) {
        const a = list[k - 1], b = list[k];
        if (!a.f || !b.f || !(a.st.e1rm > 0) || !(b.st.e1rm > 0)) continue;
        const dt = daysBetween(a.s.date, b.s.date) / 7; if (dt < 0 || dt > 4) continue;
        const dy = Math.log(b.st.e1rm / a.st.e1rm); if (Math.abs(dy) > 0.25) continue;
        const dg = ftgLog(b.f.F) - ftgLog(a.f.F);
        tt += dt * dt; tg += dt * dg; gg += dg * dg; ty += dt * dy; gy += dg * dy;
        if (Math.abs(dg) > 0.01) n++;
      }
    }
    const A11 = tt / S2 + LB, A12 = tg / S2, A22 = gg / S2 + LM, r1 = ty / S2 + LB * B0, r2 = gy / S2 + LM;
    const det = A11 * A22 - A12 * A12;
    const m = det > 0 ? clamp((A11 * r2 - A12 * r1) / det, 0.3, 2.5) : 1;
    return { m, n, share: gg / S2 / (gg / S2 + LM) };   // share: how much of m comes from your data (0 … 1)
  }
  /* adjusted value of a history entry for metric k (falls back to the real one) */
  const adjOf = (h, k) => (h.adj && h.adj[k] != null ? h.adj[k] : h.st[k]);
  const repsAt = (r, ratio) => Math.max(0, 30 * ((1 + r / 30) * ratio - 1));   // Epley: the same strength change in reps
  /* called by derived(): fatigue per entry, the personal factor and the adjusted values */
  function orderPass(byEx, fat) {
    for (const list of byEx.values()) for (const h of list) h.f = fat.get(h.e) || { F: 0, pos: 1, of: 1, by: [] };
    const cal = calibrate(byEx);
    for (const [id, list] of byEx) {
      const x = exOf(id), k = ADJ_METRIC[x.kind];
      const recent = list.slice(-12), Fu = median(recent.map((h) => h.f.F)), Pu = Math.round(median(recent.map((h) => h.f.pos)));
      list.usual = { F: Fu, pos: Math.max(1, Pu) };
      if (!k) continue;
      for (const h of list) {
        const ratio = ftgRatio(h.f.F, Fu, cal.m);   // < 1: weaker than usual because of the order
        h.f.ratio = ratio;
        const v = h.st[k]; if (!(v > 0)) continue;
        h.adj = { [k]: k === "reps" ? repsAt(v, 1 / ratio) : v / ratio };
      }
    }
    return cal;
  }
  /* "after Pec deck 3 sets, Shoulder press 3 sets" – the exercises before that tired it the most */
  function byText(by, max) {
    const top = by.filter((p) => p[1] >= 0.3 * p[2] || p[1] >= 1).slice(0, max || 3);
    return top.map(([id, , n]) => `${exName(exOf(id))} ${pl(n, "set")}`).join(", ");
  }
  const ordinal = (n) => (LANG === "de" ? `${n}.` : n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);
  /* live workout: compare today's place with last time's – "later than last time, about 1 rep less is normal" */
  function orderHint(d, i, last) {
    if (!d || d.editOf || !last || !last.f) return "";
    const L = d.ex.map((e) => ({ e, group: exOf(e.id).group, n: ftgSets(e.sets, true), ss: e.ss || null }));
    const f = orderFatigue(L)[i], x = exOf(d.ex[i].id), m = derived().cal.m;
    const ratio = ftgRatio(f.F, last.f.F, m);
    if (ratio > 0.97 && ratio < 1.03) return "";
    if (ratio >= 1.03) return `<p class="ordhint up">${esc(T("Earlier than last time – there's probably more in it today.", "Heute früher dran als letztes Mal – da ist eher mehr drin."))}</p>`;
    const after = f.by.length ? exName(exOf(f.by[0][0])) : "";
    let tail;
    if (x.kind === "time") tail = T("expect a shorter hold.", "eine kürzere Haltezeit ist normal.");
    else {
      const r = last.st.best ? +last.st.best.r : 8, k = Math.max(1, Math.round(r - repsAt(r, ratio)));
      tail = k === 1 ? T("expect about 1 rep fewer.", "ca. 1 Wdh. weniger ist normal.") : T(`expect about ${k} fewer reps.`, `ca. ${k} Wdh. weniger sind normal.`);
    }
    return `<p class="ordhint">${esc(T(`Later than last time${after ? ` (after ${after})` : ""} – ${tail}`, `Heute später dran als letztes Mal${after ? ` (nach ${after})` : ""} – ${tail}`))}</p>`;
  }
  /* exercise view: where it was in the last workout, what came before, real vs adjusted – and how it is calculated */
  function orderCard(x, list) {
    const k = ADJ_METRIC[x.kind]; if (!k || !list || list.length < 2) return "";
    const dev = (h) => h.st[k] > 0 && h.f && Math.abs(adjOf(h, k) / h.st[k] - 1) >= 0.01;
    const last = list[list.length - 1], h = dev(last) ? last : list.slice().reverse().find(dev);
    if (!h) return "";
    const u = list.usual || { pos: 1 }, cal = derived().cal, fmt = (v) => METRIC[k].fmt(k === "reps" ? Math.round(v * 10) / 10 : v);
    const pct = (adjOf(h, k) / h.st[k] - 1) * 100, when = dayMonth.format(isoDate(h.s.date)), before = byText(h.f.by);
    const place = T(`${ordinal(h.f.pos)} of ${h.f.of} exercises`, `${ordinal(h.f.pos)} von ${h.f.of} Übungen`);
    const intro = h === last ? "" : `<p class="hint">${esc(T(`Last time at the usual place (${ordinal(last.f.pos)} exercise). Order last made a difference on ${when}:`, `Zuletzt an der üblichen Stelle (${ordinal(last.f.pos)} Übung). Zuletzt anders war es am ${when}:`))}</p>`;
    const what = h === last ? T(`Last time (${when}): ${place}`, `Zuletzt (${when}): ${place}`) : place;
    const p1 = `${what}${before ? T(` – before it ${before}`, ` – davor ${before}`) : ""}. ${pct > 0 ? T(`Usually it's your ${ordinal(u.pos)} exercise.`, `Sonst ist sie meist deine ${ordinal(u.pos)} Übung.`) : T(`Usually it comes later (${ordinal(u.pos)} exercise) – this time you were fresher.`, `Sonst kommt sie später (${ordinal(u.pos)} Übung) – diesmal warst du frischer.`)}`;
    const learnt = cal.n >= 3 && cal.share >= 0.3;
    const calTxt = learnt ? (cal.m >= 1.15 ? T("Exercise order slows you down more than the standard assumes", "Die Reihenfolge bremst dich stärker als im Standard angenommen") : cal.m <= 0.85 ? T("Exercise order slows you down less than the standard assumes", "Die Reihenfolge bremst dich weniger als im Standard angenommen") : T("Exercise order affects you about as much as the standard assumes", "Die Reihenfolge wirkt bei dir etwa so stark wie im Standard angenommen"))
      + T(` (factor ${nf1.format(cal.m)}, learnt from ${cal.n} comparisons).`, ` (Faktor ${nf1.format(cal.m)}, gelernt aus ${cal.n} Vergleichen).`)
      : T("How strongly order affects you is learnt from your workouts – for now the standard values apply. The more often you change the order, the more precise it gets.", "Wie stark dich die Reihenfolge bremst, lernt die App aus deinen Trainings – bisher gelten die Standardwerte. Je öfter du die Reihenfolge wechselst, desto genauer wird es.");
    return `<section class="card ordcard"><span class="label">${esc(T("Exercise order", "Reihenfolge"))}</span>${intro}
      <p>${esc(p1)}</p>
      <div class="kpis"><div class="kpirow"><span class="k">${esc(T("Real", "Echt"))}</span><span class="v"><b>${esc(fmt(h.st[k]))}</b></span><span class="dl"></span></div>
        <div class="kpirow"><span class="k">${esc(T("Adjusted", "Bereinigt"))}</span><span class="v"><b>≈ ${esc(fmt(adjOf(h, k)))}</b></span><span class="dl">${pct > 0 ? "+" : "−"}${nf0.format(Math.abs(pct))} %</span></div></div>
      <details class="ordhow"><summary>${esc(T("How is it adjusted?", "Wie wird bereinigt?"))}</summary>
        <p>${esc(T("Adjusted means: calculated as if you had done the exercise at its usual place in the workout. Every hard set before it counts – fully for the same muscle group, about half for helping muscles (bench press: shoulders and triceps), a little for everything else. From that the app estimates the fatigue: about 2 % after one set, 9 % after six, at most 15 %.", "Bereinigt heißt: so gerechnet, als hättest du die Übung an ihrer üblichen Stelle im Training gemacht. Jeder harte Satz davor zählt – voll für dieselbe Muskelgruppe, etwa halb für mithelfende Muskeln (beim Bankdrücken Schultern und Trizeps), wenig für alles andere. Daraus schätzt die App die Ermüdung: etwa 2 % nach einem Satz, 9 % nach sechs, höchstens 15 %."))}</p>
        <p>${esc(calTxt)}</p>
        <p>${esc(T("The order comes from when you ticked the first set of each exercise – for older workouts from the list. Records and personal bests stay real.", "Die Reihenfolge nimmt die App aus der Zeit, zu der du den ersten Satz jeder Übung abhakst – bei älteren Trainings aus der Liste. Rekorde und Bestwerte bleiben echt."))}</p>
      </details></section>`;
  }

  /* ================= Views ================= */
  /* ---------- Live workout ---------- */
  const blankSet = (wu) => ({ w: "", r: "", t: "", done: false, wu: !!wu });
  /* rest after a set: the exercise's own → the one you last chose for this exercise → the default */
  const restFor = (e) => (e && e.rest != null ? +e.rest : e && db.settings.restEx && db.settings.restEx[e.id] != null ? +db.settings.restEx[e.id] : +db.settings.rest || 0);
  const restTxt = (sec) => (sec ? clock(sec) : T("off", "aus"));
  /* supersets: neighbours with the same ss belong together; letters A, B, C … in order */
  function ssInfo(list, i) {
    const g = list[i] && list[i].ss; if (!g) return null;
    const ids = []; list.forEach((e) => { if (e.ss && !ids.includes(e.ss)) ids.push(e.ss); });
    let a = i, b = i; while (a > 0 && list[a - 1].ss === g) a--; while (b < list.length - 1 && list[b + 1].ss === g) b++;
    return { letter: String.fromCharCode(65 + ids.indexOf(g)), pos: i - a + 1, len: b - a + 1, first: i === a, last: i === b, next: i < b ? i + 1 : null, start: a };
  }
  function fixSS(list) { list.forEach((e, i) => { if (e.ss && !(list[i - 1] && list[i - 1].ss === e.ss) && !(list[i + 1] && list[i + 1].ss === e.ss)) delete e.ss; }); }
  function placeholders(e, x, last) {
    const out = [], tr = String(e.tr || "").match(/\d+/);
    const lastW = last ? last.e.sets.filter((q) => !q.wu && !q.drop) : [], lastA = last ? last.e.sets.filter((q) => q.wu) : [], lastD = last ? last.e.sets.filter((q) => q.drop) : [];
    let pw = "", pr = "", pt = "", nw = 0, na = 0, nd = 0;
    e.sets.forEach((s, j) => {
      if (s.drop) {   // drop set: what you did last time as drop, otherwise about 20 % less than the set before
        const ld = lastD[nd++], before = e.sets[j - 1], bw = before ? parseNum(before.w !== "" ? before.w : out[j - 1] ? out[j - 1].w : "") : null;
        out.push({ w: ld ? fmtIn(dispW(ld.w)) : bw ? fmtIn(Math.max(0, Math.floor((bw * 0.8) / (uW() === "lb" ? 5 : 2.5)) * (uW() === "lb" ? 5 : 2.5))) : "", r: ld ? fmtIn(ld.r) : "", t: "", prev: ld ? setTxt(ld, x.kind) : "–" });
        return;
      }
      const ls = s.wu ? lastA[na++] : lastW[nw++], match = !!ls;
      let w = match ? fmtIn(dispW(ls.w)) : pw, r = match ? fmtIn(ls.r) : pr || (tr && !s.wu && x.kind !== "time" ? tr[0] : ""), t = match ? fmtIn(ls.t) : pt || (tr && x.kind === "time" ? tr[0] : "");
      if (x.kind === "bw" && (w === "0" || w === "")) w = "";
      if (s.wu && s.sug) { w = s.sug.w; r = s.sug.r; }   // 2.1 · suggested warm-up set
      out.push({ w, r, t, prev: ls ? setTxt(ls, x.kind) : "–" });
      if (!s.wu) { pw = s.w !== "" ? s.w : w; pr = s.r !== "" ? s.r : r; pt = s.t !== "" ? s.t : t; }
    });
    return out;
  }
  /* 2.0 · focus view: only the current exercise (or superset) is open, the others are one line */
  const focusOn = () => db.settings.focus !== false;
  function liveOpenIdx(d) {
    if (state.liveOpen != null && d.ex[state.liveOpen]) return state.liveOpen;
    return d.ex.findIndex((e) => e.sets.some((q) => !q.done));
  }
  const inOpenGroup = (d, i, o) => o >= 0 && (i === o || (!!d.ex[o].ss && d.ex[o].ss === d.ex[i].ss));
  /* the set you're on: first open set of the exercise; its value typed or suggested */
  function curSet(e, x, d) {
    const ph = placeholders(e, x, lastFor(e.id, d, e.lv)); let j = e.sets.findIndex((q) => !q.done);
    const open = j >= 0; if (j < 0) j = e.sets.length - 1; const q = e.sets[j]; if (!q) return null;
    const v = (f) => (q[f] !== "" ? q[f] : ph[j] ? ph[j][f] : "");
    return { j, open, w: v("w"), r: v("r"), t: v("t"), no: e.sets.slice(0, j + 1).filter((z) => !z.wu && !z.drop).length };
  }
  const curTxt = (x, c) => (!c ? "" : x.kind === "time" ? (c.t ? `${c.t} s` : "") : x.kind === "kg" ? (c.w !== "" ? `${String(c.w).replace(".", LANG === "de" ? "," : ".")} ${uW()}${c.r ? ` × ${c.r}` : ""}` : "") : `${parseNum(c.w) ? `${parseNum(c.w) > 0 ? "+" : "−"}${nf.format(Math.abs(parseNum(c.w)))} ${uW()} × ` : ""}${c.r || ""}${c.r ? ` ${T("reps", "Wdh.")}` : ""}`);
  /* − / + for the set you're on: weight in the exercise's step, reps by 1, holds by 5 s – keyboard only if you tap the field */
  function stepBar(x, i, j) {
    const b = (f, dir, lab, aria) => `<button type="button" class="stp" data-action="set-step" data-arg="${i}:${j}:${f}:${dir}" aria-label="${esc(aria)}">${lab}</button>`;
    if (x.kind === "time") return `<div class="stepbar"><span class="label">${esc(T("Seconds", "Sekunden"))}</span>${b("t", -1, "−5", T("5 s less", "5 s weniger"))}${b("t", 1, "+5", T("5 s more", "5 s mehr"))}</div>`;
    const st = stepD(x), sl = nf.format(st), u = uW();
    return `<div class="stepbar"><span class="grp">${b("w", -1, "−", T(`${sl} ${u} less`, `${sl} ${u} weniger`))}<span class="label">${x.kind === "kg" ? `${sl} ${u}` : `±${sl} ${u}`}</span>${b("w", 1, "+", T(`${sl} ${u} more`, `${sl} ${u} mehr`))}</span><span class="grp">${b("r", -1, "−", T("One rep less", "Eine Wdh. weniger"))}<span class="label">${esc(T("Reps", "Wdh."))}</span>${b("r", 1, "+", T("One rep more", "Eine Wdh. mehr"))}</span></div>`;
  }
  function exCompact(e, i, d) {
    const x = exOf(e.id), work = e.sets.filter((q) => !q.wu), done = work.filter((q) => q.done).length, c = curSet(e, x, d), all = work.length && done >= work.length;
    return `<section class="card excard compact${all ? " alldone" : ""}" data-ex="${i}"><button type="button" class="exline" data-action="ex-open" data-arg="${i}">${badgeEx(x)}<span class="main"><b>${esc(exName(x))}</b><span>${done}/${work.length}${!all && c ? ` · ${esc(curTxt(x, c))}` : ""}</span></span><span class="${all ? "ok" : "chev"}" aria-hidden="true">${all ? "✓" : "›"}</span></button></section>`;
  }
  function exCard(e, i, d) {
    if (focusOn() && !d.editOf && d.ex.length > 1 && !inOpenGroup(d, i, liveOpenIdx(d))) return exCompact(e, i, d);
    const x = exOf(e.id), last = lastFor(e.id, d, e.lv), tm = x.kind === "time", ph = placeholders(e, x, last), rir = db.settings.rir && !tm;
    let n = 0;
    const lastWork = (() => { let k = -1; e.sets.forEach((s, j) => { if (s.done && !s.wu && !s.drop) k = j; }); return k; })();
    const act = e.sets.findIndex((q) => !q.done);
    const rows = e.sets.map((s, j) => {
      const label = s.wu ? T("W", "A") : s.drop ? "D" : String(++n), p = ph[j], id = `s-${i}-${j}`;
      const dropBtn = x.kind === "kg" && j === lastWork && !(e.sets[j + 1] && e.sets[j + 1].drop) ? `<button type="button" class="dropadd" data-action="set-drop" data-arg="${i}:${j}">+ ${esc(T("Drop set", "Dropsatz"))} <span>${esc(T("less weight, right away", "weniger Gewicht, direkt danach"))}</span></button>` : "";
      const rirPick = rir && state.rirOpen === `${i}:${j}` ? `<div class="rirpick" role="group" aria-label="${esc(T("Reps in reserve", "Wiederholungen in Reserve"))}"><span class="label">RIR</span>${[0, 1, 2, 3, 4].map((v) => `<button type="button" data-action="rir-pick" data-arg="${i}:${j}:${v}" aria-pressed="${s.rir === v}">${v}</button>`).join("")}<button type="button" data-action="rir-pick" data-arg="${i}:${j}:x" aria-label="${esc(T("No RIR", "Kein RIR"))}">–</button></div>` : "";
      return `<div class="setgrid setrow${s.done ? " done" : ""}${tm ? " tm" : ""}${s.drop ? " drop" : ""}${rir ? " rir" : ""}">
        <button type="button" class="setno${s.wu ? " wu" : ""}${s.drop ? " dr" : ""}" data-action="set-wu" data-arg="${i}:${j}" aria-label="${esc(T(`Set ${label} – tap: warm-up / drop set / normal`, `Satz ${label} – antippen: Aufwärmsatz / Dropsatz / normal`))}">${label}</button>
        ${s.wu && s.sug && !s.done ? `<button type="button" class="wux" data-action="set-x" data-arg="${i}:${j}" aria-label="${esc(T("Remove this warm-up set", "Diesen Aufwärmsatz entfernen"))}">✕ <span>${esc(T("Warm-up", "Aufwärmen"))}</span></button>` : `<span class="prev">${esc(rir ? p.prev.replace(/ kg × /, "×").replace(/ Wdh\.| reps/, "") : p.prev)}</span>`}
        ${tm ? `<input class="sin" id="${id}-t" data-i="${i}" data-j="${j}" data-f="t" inputmode="numeric" autocomplete="off" placeholder="${esc(p.t)}" value="${esc(s.t)}" aria-label="${esc(T("Seconds", "Sekunden"))}">`
          : `<input class="sin" id="${id}-w" data-i="${i}" data-j="${j}" data-f="w" inputmode="${x.kind === "bw" ? "text" : "decimal"}" autocomplete="off" placeholder="${esc(p.w || (x.kind === "bw" ? "0" : ""))}" value="${esc(s.w)}" aria-label="${esc(x.kind === "bw" ? T("Added weight in kg – negative for assistance, e.g. -20", "Zusatzgewicht in kg – negativ für Unterstützung, z. B. -20") : T(`Weight in ${uW()}`, `Gewicht in ${uW()}`))}"><input class="sin" id="${id}-r" data-i="${i}" data-j="${j}" data-f="r" inputmode="numeric" autocomplete="off" placeholder="${esc(p.r)}" value="${esc(s.r)}" aria-label="${esc(T("Reps", "Wiederholungen"))}">`}
        ${rir ? `<button type="button" class="rirchip${s.rir != null ? " on" : ""}" data-action="set-rir" data-arg="${i}:${j}" aria-label="${esc(T(`RIR for set ${label}`, `RIR für Satz ${label}`))}">${s.rir != null ? s.rir : "RIR"}</button>` : ""}
        <button type="button" class="setchk" data-action="set-done" data-arg="${i}:${j}" aria-pressed="${s.done}" aria-label="${esc(T(`Tick off set ${label}`, `Satz ${label} abhaken`))}">✓</button>
      </div>${rirPick}${j === act && !d.editOf ? stepBar(x, i, j) : ""}${dropBtn}`;
    }).join("");
    const goal = todayGoal(e, x, last), ss = ssInfo(d.ex, i), rs = restFor(e);
    const lastDay = last ? esc(T(`last time ${dayMonth.format(isoDate(last.s.date))}`, `letztes Mal ${dayMonth.format(isoDate(last.s.date))}`)) : "";
    const note = (db.settings.exNotes || {})[e.id] || "";
    const armed = state.armed === `ex-del:${i}`;
    const lvSel = hasLv(x) ? `<label class="lvrow"><span class="label">${esc(T("Level", "Stufe"))}</span><select class="psel lvsel" data-i="${i}" aria-label="${esc(T("Level", "Stufe"))}">${x.lv.map((_, k) => `<option value="${k}"${lvKey(x, e.lv) === k ? " selected" : ""}>${k + 1}. ${esc(lvName(x, k))}</option>`).join("")}</select></label>` : "";
    return `<section class="card excard${ss ? ` ss${ss.first ? " ssfirst" : ""}${ss.last ? " sslast" : ""}` : ""}" data-ex="${i}">
      ${ss ? `<span class="sstag">${esc(T("Superset", "Supersatz"))} ${ss.letter}${ss.pos} <small>${esc(ss.last ? T("rest after this one", "danach Pause") : T("straight to the next, no rest", "direkt weiter, ohne Pause"))}</small></span>` : ""}
      <div class="exhead">${badgeEx(x)}<button type="button" class="exname" data-action="xm" data-arg="d:${i}" aria-label="${esc(T(`${exName(x)} – options: swap, edit, move, remove`, `${exName(x)} – Optionen: tauschen, bearbeiten, verschieben, entfernen`))}"><b>${esc(exName(x))}</b><span class="exmeta"><i style="background:${GROUP_COLORS[x.group] || "#D4D4D8"}"></i>${esc(groupName(x.group))} · ${esc(kindShort(x.kind))}${e.tr ? ` · ${esc(T("Target", "Ziel"))} ${esc(e.tr)} ${tm ? "s" : T("reps", "Wdh.")}` : ""}</span></button>
        <span class="exbtns">${armed ? `<button type="button" class="btn sm danger armed" data-action="ex-del" data-arg="${i}">${esc(T("Remove?", "Weg?"))}</button>` : `<button type="button" class="mbtn sm xmbtn" data-action="xm" data-arg="d:${i}" aria-label="${esc(T("Exercise options", "Optionen zur Übung"))}">⋯</button>`}</span></div>
      ${note ? `<button type="button" class="exnote" data-action="ex-note" data-arg="${esc(e.id)}" aria-label="${esc(T("Edit note", "Notiz bearbeiten"))}">${esc(note)}</button>` : ""}
      ${lvSel}
      ${goal ? `<p class="todaygoal"><span class="label">${esc(T("Today", "Heute"))}</span><span>${goal} <small>· ${lastDay}</small></span></p>`
        : `<p class="lasttime">${last ? `${lastDay.charAt(0).toUpperCase()}${lastDay.slice(1)}` : esc(T("First time – good luck!", "Zum ersten Mal dabei – viel Erfolg!"))}</p>`}
      ${orderHint(d, i, last)}
      <div class="sets">
        <div class="setgrid sethead${tm ? " tm" : ""}${rir ? " rir" : ""}" aria-hidden="true"><span>${esc(T("Set", "Satz"))}</span><span>${esc(T("Previous", "Vorher"))}</span>${tm ? `<span>${esc(T("Sec", "Sek."))}</span>` : `<span>${x.kind === "bw" ? "±" + uW() : uW()}</span><span>${esc(T("Reps", "Wdh."))}</span>`}${rir ? "<span>RIR</span>" : ""}<span>✓</span></div>
        ${rows}
      </div>
      <div class="btnrow"><button type="button" class="btn sm" data-action="set-add" data-arg="${i}">+ ${esc(T("Set", "Satz"))}</button>${e.sets.length ? `<button type="button" class="btn sm" data-action="set-del" data-arg="${i}">− ${esc(T("Set", "Satz"))}</button>` : ""}<button type="button" class="btn sm restchip" data-action="rest-ex" data-arg="d:${i}" aria-label="${esc(T("Rest for this exercise", "Pause für diese Übung"))}">⏱ ${esc(ss && !ss.last ? T("no rest", "ohne Pause") : restTxt(rs))}</button></div>
    </section>`;
  }
  /* "Today: 82.5 kg × 8" – the progression tip, right where you need it. Returns the text and a check whether a
     finished exercise reached it (for "goals reached" after the workout); null without history. */
  const workSets = (e, kind) => (e.sets || []).filter((q) => !q.wu && !q.drop && (kind === "time" ? +q.t > 0 : +q.r > 0));
  /* 1.9.1 · weight step per exercise: barbell legs/deadlift 5, other barbell 2.5, dumbbell 2, cable/machine 2.5, small raises 1 –
     changeable in the ⋯ menu (db.settings.exStep) */
  const STEPS = [0.5, 1, 1.25, 2, 2.5, 5];
  const STEP_ID = { squat: 5, "front-squat": 5, deadlift: 5, rdl: 5, "hip-thrust": 5, "lat-raise": 1 };
  const DB_IDS = new Set(["incline-db", "db-bench", "db-row", "db-ohp", "db-curl", "hammer", "goblet", "lunge", "bss", "kb-swing", "farmer"]);
  function stepOf(x) {
    const o = (db.settings.exStep || {})[x.id]; if (STEPS.includes(+o)) return +o;
    const key = String(x.id).replace(/^x:/, "");
    if (STEP_ID[key]) return STEP_ID[key];
    if (DB_IDS.has(key)) return 2;
    const n = fold(`${x.de || ""} ${x.en || ""} ${x.name || ""}`);
    if (/seitheb|frontheb|lateral raise|front raise|reverse fly|rear delt|handgelenk|wrist/.test(n)) return 1;
    if (/\(kh\)|kurzhantel|dumbbell|\bdb\b/.test(n)) return 2;
    return 2.5;
  }
  const LBSTEP = { 0.5: 1, 1: 2.5, 1.25: 2.5, 2: 5, 2.5: 5, 5: 10 };
  const stepD = (x) => { const k = x.kind === "kg" ? stepOf(x) : 2.5; return uW() === "lb" ? LBSTEP[k] || 5 : k; };   // the step as you see it
  const roundStep = (v, st) => Math.max(st, Math.floor(v / st + 1e-9) * st);
  const e1 = (w, r) => w * (1 + r / 30);
  const repTxt = (lo, hi) => (lo && hi && lo !== hi ? `${lo}–${hi}` : `${hi || lo}`);
  /* one source for the card in the workout ("Heute: …") and the tip on the exercise page.
     last = the previous entry of this exercise, tr = rep target ("6–8", "8"), on = the date you train */
  /* 2.0.2 · a training break is 3 weeks without any strength training – not one exercise you haven't done for a while */
  function lastLiftBefore(on, skip) { for (const s of derived().desc) if (s.date <= on && isLift(s) && s.id !== skip) return s.date; return null; }
  function kgPlan(x, last, tr, on, skip) {
    const work = workSets(last.e, "kg"); if (!work.length) return null;
    const w = Math.max(...work.map((q) => +q.w || 0)); if (!(w > 0)) return null;
    const top = work.filter((q) => (+q.w || 0) === w), reps = top.map((q) => +q.r), minR = Math.min(...reps);
    const nums = String(tr || "").match(/\d+/g), hiR = nums ? +nums[nums.length - 1] : 12, loR = nums ? +nums[0] : null, lo = loR || hiR;
    const st = stepD(x), gap = daysBetween(last.s.date, on || todayISO()), K = (v) => fromW(v);   // st and the rounding in your unit, K back to kg
    let wd = dispW(w);
    // 2.0.1 · a weight logged in the other unit (135 kg shown as 297.6 lb) is snapped to your step, so the plan is loadable
    const off = Math.abs(wd * 4 - Math.round(wd * 4)) > 0.02;
    if (off) wd = Math.max(st, Math.round(wd / st) * st);
    const wH = off ? K(wd) : w, wM = Math.min(w, wH);
    const day = on || todayISO(), ll = gap >= 21 ? lastLiftBefore(day, skip) : null, brk = ll ? daysBetween(ll, day) : gap;
    // back after a training break: ~90 % after 3 weeks, ~80 % after 8 weeks – rounded down to the step
    if (gap >= 21 && brk >= 21) {
      const f = gap >= 56 ? 0.8 : 0.9, nw = K(roundStep(wd * f, st));
      return { kind: "back", w: nw, html: T(`<b>${esc(kg(nw))} × ${repTxt(loR, hiR)}</b> – easing back in`, `<b>${esc(kg(nw))} × ${repTxt(loR, hiR)}</b> zum Reinkommen`),
        tip: T(`After the break (${pl(Math.round(brk / 7), "week")}): <b>${esc(kg(nw))} × ${repTxt(loR, hiR)}</b> to ease back in – about ${Math.round(f * 100)} % of last time (${esc(kg(w))}).`, `Nach der Pause (${pl(Math.round(brk / 7), "week")}): <b>${esc(kg(nw))} × ${repTxt(loR, hiR)}</b> zum Reinkommen – etwa ${Math.round(f * 100)} % vom letzten Mal (${esc(kg(w))}).`),
        met: (e2) => workSets(e2, "kg").some((q) => (+q.w || 0) >= nw && +q.r >= lo) };
    }
    // you kept training, only this exercise is a while ago: 3–8 weeks the same as last time, after 8 weeks a little less
    if (gap >= 56) {
      const nw = K(roundStep(wd * 0.9, st));
      return { kind: "rusty", w: nw, html: T(`<b>${esc(kg(nw))} × ${repTxt(loR, hiR)}</b> – not done for a while`, `<b>${esc(kg(nw))} × ${repTxt(loR, hiR)}</b> – länger nicht gemacht`),
        tip: T(`Not done for ${pl(Math.round(gap / 7), "week")}: <b>${esc(kg(nw))} × ${repTxt(loR, hiR)}</b> – about 90 % of last time (${esc(kg(w))}).`, `Seit ${Math.round(gap / 7)} Wochen nicht gemacht: <b>${esc(kg(nw))} × ${repTxt(loR, hiR)}</b> – etwa 90 % vom letzten Mal (${esc(kg(w))}).`),
        met: (e2) => workSets(e2, "kg").some((q) => (+q.w || 0) >= nw && +q.r >= lo) };
    }
    if (gap >= 21) {
      return { kind: "hold", w: wH, html: T(`<b>${esc(kg(wH))} × ${reps.join(" · ")}</b> – not done for a while, same as last time`, `<b>${esc(kg(wH))} × ${reps.join(" · ")}</b> – länger nicht gemacht, erst mal wie beim letzten Mal`),
        tip: T(`Not done for ${pl(Math.round(gap / 7), "week")} – first the same as last time: <b>${esc(kg(wH))} × ${reps.join(", ")}</b>.`, `Seit ${Math.round(gap / 7)} Wochen nicht gemacht – erst mal wie beim letzten Mal: <b>${esc(kg(wH))} × ${reps.join(", ")}</b>.`),
        met: (e2) => workSets(e2, "kg").some((q) => (+q.w || 0) >= wM && +q.r >= minR) };
    }
    // three workouts in a row at this weight without more reps → offer a lighter restart (an option, not a must)
    const H = (derived().byEx.get(x.id) || []).filter((h) => h.s.date <= last.s.date).slice(-3);
    const topR = (h) => { const ws = workSets(h.e, "kg"), m = Math.max(0, ...ws.map((q) => +q.w || 0)); return { m, r: ws.filter((q) => (+q.w || 0) === m).reduce((t, q) => t + (+q.r || 0), 0) }; };
    const T3 = H.map(topR), stall = T3.length === 3 && T3.every((t) => t.m === w) && T3[2].r <= T3[0].r && minR < hiR;
    const light = K(roundStep(wd * 0.9, st));
    const stallTxt = stall ? T(` · stuck for 3 workouts? Option: ${kg(light)} (10 % lighter) and build up again`, ` · 3 Trainings ohne Fortschritt? Option: ${kg(light)} (10 % leichter) und neu aufbauen`) : "";
    if (minR >= hiR) {
      const nw = K(wd + st);
      // a step of more than 10 %: first more reps above the target, until the next weight fits your range
      if (st > wd * 0.1 + 1e-9 && e1(w, minR) < e1(nw, lo)) {
        return { kind: "over", w: wH, html: `<b>${esc(kg(wH))} × ${minR + 1}</b>`,
          tip: T(`All sets with ${kg(w)} done (${reps.join(", ")} reps). +${kg(K(st))} would be more than 10 % – first go for <b>${minR + 1} reps</b>, then ${esc(kg(nw))}.`, `Alle Sätze mit ${kg(w)} geschafft (${reps.join(", ")} Wdh.). +${kg(K(st))} wären mehr als 10 % – erst <b>${minR + 1} Wdh.</b>, dann ${esc(kg(nw))}.`),
          met: (e2) => workSets(e2, "kg").some((q) => (+q.w || 0) >= wM && +q.r >= minR + 1) };
      }
      return { kind: "up", w: nw, html: `<b>${esc(kg(nw))} × ${repTxt(loR, hiR)}</b>`,
        tip: T(`All sets with ${kg(w)} done (${reps.join(", ")} reps). Next time: try <b>${esc(kg(nw))}</b>.`, `Alle Sätze mit ${kg(w)} geschafft (${reps.join(", ")} Wdh.). Nächstes Mal: <b>${esc(kg(nw))}</b> versuchen.`),
        met: (e2) => workSets(e2, "kg").some((q) => (+q.w || 0) >= nw && +q.r >= lo) };
    }
    const want = reps.map((r) => Math.min(hiR, r + 1)).sort((p, q) => q - p);
    return { kind: stall ? "stall" : "reps", w: wH, light: stall ? light : null, html: `<b>${esc(kg(wH))} × ${reps.map((r) => Math.min(hiR, r + 1)).join(" · ")}</b>${stall ? `<small class="opt">${esc(T(`or ${kg(light)} and build up again`, `oder ${kg(light)} und neu aufbauen`))}</small>` : ""}`,
      tip: T(`Last time ${esc(kg(w))} × ${reps.join(", ")}. Next time: same weight, <b>one more rep</b> per set – up to ${hiR}, then ${esc(kg(K(wd + st)))}.`, `Letztes Mal ${esc(kg(w))} × ${reps.join(", ")}. Nächstes Mal: gleiches Gewicht, <b>eine Wiederholung mehr</b> pro Satz – bis ${hiR} Wdh., dann ${esc(kg(K(wd + st)))}.`) + esc(stallTxt),
      met: (e2) => { const got = workSets(e2, "kg").filter((q) => (+q.w || 0) >= wM).map((q) => +q.r).sort((p, q) => q - p); return want.every((r, k) => got[k] >= r); } };
  }
  function goalOf(e, x, last, on, skip) {
    if (!last) return null;
    const work = workSets(last.e, x.kind); if (!work.length) return null;
    const lv = hasLv(x) ? lvKey(x, e.lv) : null, sameLv = !hasLv(x) || last.e.lv == null || lvKey(x, last.e.lv) === lv;
    const lvUp = (e2) => hasLv(x) && lvKey(x, e2.lv) > lvKey(x, last.e.lv);
    if (x.kind === "time") {
      const best = Math.max(...work.map((q) => +q.t));
      if (!sameLv) return { html: esc(T("New level – start with short holds.", "Neue Stufe – mit kurzen Haltezeiten starten.")) };
      return { html: hasLv(x) && lv < x.lv.length - 1 && best >= 30 ? T(`<b>${best + 5} s</b> – or try <b>${esc(lvName(x, lv + 1))}</b>`, `<b>${best + 5} s</b> – oder <b>${esc(lvName(x, lv + 1))}</b> probieren`) : T(`<b>${best + 5} s</b> in your best set`, `<b>${best + 5} s</b> im besten Satz`),
        met: (e2) => lvUp(e2) || workSets(e2, "time").some((q) => +q.t >= best + 5) };
    }
    if (x.kind === "bw") {
      const best = Math.max(...work.map((q) => +q.r)), add = Math.max(...work.map((q) => +q.w || 0));
      if (!sameLv) return { html: esc(T("New level – find your rep count.", "Neue Stufe – erst mal Wiederholungen finden.")) };
      return { html: hasLv(x) && lv < x.lv.length - 1 && best >= 8 ? T(`<b>${best + 1} reps</b> – or try <b>${esc(lvName(x, lv + 1))}</b>`, `<b>${best + 1} Wdh.</b> – oder <b>${esc(lvName(x, lv + 1))}</b> probieren`) : add < 0 ? T(`<b>${addTxt(add)} × ${best + 1} reps</b> – or ${addTxt(Math.min(0, add + 5))} × ${best}`, `<b>${addTxt(add)} × ${best + 1} Wdh.</b> – oder ${addTxt(Math.min(0, add + 5))} × ${best}`) : T(`<b>${add ? `${addTxt(add)} × ` : ""}${best + 1} reps</b> in your best set`, `<b>${add ? `${addTxt(add)} × ` : ""}${best + 1} Wdh.</b> im besten Satz`),
        met: (e2) => lvUp(e2) || workSets(e2, "bw").some((q) => +q.r >= best + 1 && (+q.w || 0) >= add) };
    }
    return kgPlan(x, last, e.tr || last.e.tr, on || (draft && !draft.editOf && draft.date) || todayISO(), skip);
  }
  const todayGoal = (e, x, last) => { const g = goalOf(e, x, last); return g ? g.html : ""; };
  function draftTotals(d) {
    let done = 0, vol = 0;
    for (const e of d.ex) { const k = exOf(e.id).kind; for (const s of e.sets) if (s.done && !s.wu) { if (!s.drop) done++; if (k === "kg") vol += fromW(parseNum(s.w) || 0) * (parseNum(s.r) || 0); } }
    return { done, vol };
  }
  function viewLive() {
    const d = draft;
    if (d && d.sim) return viewSim(d);   // 2.1 · Hyrox stopwatch
    if (!d) return `${backBar()}${emptyBox(T("No workout running", "Kein Training aktiv"), esc(T("Start a new one from the menu.", "Starte ein neues Training im Menü.")), `<button class="btn primary" data-action="start">${esc(T("Start workout", "Training starten"))}</button>`)}`;
    const edit = !!d.editOf, t = draftTotals(d), armed = state.armed === "discard";
    const ph = autoName(d.ex, d.sport);
    return `
      ${backBar(edit ? T("Cancel", "Abbrechen") : "")}
      <header class="livehead">
        <span class="label">${esc(edit ? T("Edit workout", "Training bearbeiten") : d.sport === "cali" ? T("Calisthenics session", "Calisthenics-Einheit") : T("Workout running", "Training läuft"))}</span>
        <textarea class="titlein grow" id="liveName" rows="1" placeholder="${esc(ph === T("Workout", "Training") ? T("Name, e.g. Push", "Name, z. B. Push") : ph)}" maxlength="40" autocomplete="off" enterkeyhint="done" aria-label="${esc(T("Workout name", "Name des Trainings"))}">${esc(d.name)}</textarea>
      </header>
      <div class="livebar" id="liveBar"><div class="livemeta">${edit ? `<span>${esc(dayTxt(d.date))}</span>` : `<span class="lclock">${esc(T("Time", "Zeit"))} <b class="clock" id="liveClock">${clock((Date.now() - d.start) / 1000)}</b></span>`}<span>${esc(T("Sets", "Sätze"))} <b id="liveSets">${t.done}</b></span><span>${esc(T("Volume", "Volumen"))} <b id="liveVol">${tons(t.vol)}</b></span></div></div>
      ${d.ex.length ? d.ex.map((e, i) => exCard(e, i, d)).join("") : emptyBox(T("No exercise yet", "Noch keine Übung"), esc(T("Add exercises – or start a saved workout next time.", "Füge Übungen hinzu – oder starte beim nächsten Mal direkt ein gespeichertes Workout.")))}
      <button class="addex" data-action="pick-open" data-arg="draft">+ ${esc(T("Add exercise", "Übung hinzufügen"))}</button>
      ${d.ex.length ? `<p class="hint">${esc(T("Change the order: press and hold an exercise name, then drag it up or down. Tap the name or ⋯ to swap, edit or remove it.", "Reihenfolge ändern: Übungsnamen gedrückt halten und nach oben oder unten ziehen. Antippen oder ⋯ zum Tauschen, Bearbeiten oder Entfernen."))}</p>` : ""}
      <details class="more" id="liveMore"${d.moreOpen ? " open" : ""}><summary>${esc(T("Date, duration & note", "Datum, Dauer & Notiz"))}</summary><div class="morebody">
        <div class="two"><div class="field"><label class="label" for="liveDate">${esc(T("Date", "Datum"))}</label><input type="date" id="liveDate" value="${esc(d.date)}" max="${todayISO()}"></div><div class="field"><label class="label" for="liveTime">${esc(T("Start", "Beginn"))}</label><input type="time" id="liveTime" value="${esc(d.time)}"></div></div>
        <div class="field"><label class="label" for="liveDur">${esc(T("Duration in minutes", "Dauer in Minuten"))}</label><input id="liveDur" inputmode="numeric" autocomplete="off" placeholder="${edit ? "" : esc(T("automatic from the timer", "automatisch aus der Zeit"))}" value="${esc(d.dur)}"></div>
        <div class="field"><label class="label" for="liveNote">${esc(T("Note", "Notiz"))}</label><textarea id="liveNote" maxlength="400" placeholder="${esc(T("How did it go? Sleep, form, pain …", "Wie lief's? Schlaf, Form, Schmerzen …"))}">${esc(d.note)}</textarea></div>
        <p class="hint">${esc(T("Tip: tap a set number for a warm-up set (W) – no records, no volume – or a drop set (D) – counts for volume, not for records.", "Tipp: Tippe auf die Satznummer: Aufwärmsatz (A) – zählt nicht für Rekorde und Volumen – oder Dropsatz (D) – zählt fürs Volumen, nicht für Rekorde."))}</p>
      </div></details>
      <div class="btnrow">
        <button class="btn primary grow1" data-action="finish">${esc(edit ? T("Save changes", "Änderungen speichern") : T("Finish workout", "Training beenden"))}</button>
        <button class="btn danger${armed ? " armed" : ""}" data-action="discard">${esc(armed ? (edit ? T("Really delete?", "Wirklich löschen?") : T("Really discard?", "Wirklich verwerfen?")) : edit ? T("Delete", "Löschen") : T("Discard", "Verwerfen"))}</button>
      </div>`;
  }
  function updateLiveMeta() { if (!draft) return; const t = draftTotals(draft); const a = $("liveSets"), b = $("liveVol"); if (a) a.textContent = t.done; if (b) b.textContent = tons(t.vol); }
  function rerenderCard(i) { const card = document.querySelector(`.excard[data-ex="${i}"]`); if (!card || !draft || !draft.ex[i]) { render(); return; } const tmp = document.createElement("div"); tmp.innerHTML = exCard(draft.ex[i], i, draft); card.replaceWith(tmp.firstElementChild); updateLiveMeta(); }

  /* ---------- Session detail ---------- */
  function viewSession(v) {
    const s = sessionById(v.p);
    if (!s) return `${backBar()}${emptyBox(T("Not found", "Nicht gefunden"), esc(T("This workout no longer exists.", "Dieses Training gibt es nicht mehr.")))}`;
    const D = derived(), t = sessionTot(s), prs = D.prs.get(s.id) || [];
    const blocks = (s.ex || []).map((e) => {
      const x = exOf(e.id), st = exStats(e, x.kind); let n = 0;
      const lines = e.sets.map((q) => {
        const lab = q.wu ? T("W", "A") : q.drop ? "D" : String(++n), best = q === st.best;
        const extra = x.kind === "kg" && !q.wu && !q.drop && +q.r > 0 ? `e1RM ${nf1.format(e1rmOf(+q.w, +q.r))}` : q.drop ? T("drop set", "Dropsatz") : "";
        return `<div class="sline${best ? " best" : ""}"><span class="n${q.wu ? " wu" : ""}${q.drop ? " dr" : ""}">${lab}</span><span class="w">${esc(setTxt(q, x.kind))}${q.rir != null ? ` <small class="rirtag">RIR ${q.rir}</small>` : ""}</span><span class="e">${extra}</span></div>`;
      }).join("");
      const key = x.kind === "kg" ? `e1RM ${nf1.format(st.e1rm)} kg` : x.kind === "bw" ? pl(st.total, "rep") : st.time ? secTxt(st.time) : "";
      return `<section class="sec"><div class="sechead"><button class="more" style="color:var(--ink);text-align:left" data-action="ex" data-arg="${esc(e.id)}"><span class="sectitle" style="font-size:20px">${esc(exName(x))} ›</span></button><span class="label">${esc(key)}</span></div>${hasLv(x) ? `<p class="hint" style="margin:-2px 0 4px">${esc(T("Level", "Stufe"))}: ${esc(lvName(x, lvKey(x, e.lv)))}</p>` : ""}<div class="setlines">${lines}</div></section>`;
    }).join("");
    const prHTML = prs.length ? `<section class="card prcard"><span class="label">${esc(prs.length === 1 ? T("New record", "Neuer Rekord") : T(`${prs.length} new records`, `${prs.length} neue Rekorde`))}</span><div class="prlist">${prs.map((p) => {
      const m = METRIC[p.type], x = exOf(p.ex); return `<div><span>${esc(exName(x))}${hasLv(x) ? ` (${esc(lvName(x, p.lv))})` : ""} · ${esc(metricLabel(p.type, p.kind))}</span><b>${esc(m.fmt(p.value))} <span class="pos">+${esc(m.fmt(p.value - p.prev).replace(/^\+/, ""))}</span></b></div>`;
    }).join("")}</div></section>` : "";
    return `
      ${backBar()}
      <h1 class="vtitle">${esc(s.name || T("Workout", "Training"))}</h1>
      <p class="meta">${esc(dayTxt(s.date))}${s.time ? ` · ${esc(s.time)}${LANG === "de" ? " Uhr" : ""}` : ""} · ${esc(sportName(s.sport))}${s.example ? ` · ${esc(T("Sample", "Beispiel"))}` : ""}</p>
      ${v.fresh ? `<div class="notice" style="border-style:solid">${esc(T("Workout saved. Strong – keep it up!", "Training gespeichert. Stark – weiter so!"))}</div>` : ""}
      ${st3([T("Duration", "Dauer"), durTxt(s.dur)], [T("Volume", "Volumen"), tons(t.vol)], [T("Sets", "Sätze"), String(t.sets)])}
      ${v.fresh ? compareCard(s, prs.length) : ""}
      ${prHTML}
      ${blocks}
      ${s.note ? `<section class="card"><span class="label">${esc(T("Note", "Notiz"))}</span><p style="white-space:pre-wrap">${esc(s.note)}</p></section>` : ""}
      <div class="btnrow"><button class="btn primary grow1" data-action="repeat" data-arg="${esc(s.id)}">${esc(T("Train this again", "Nochmal trainieren"))}</button><button class="btn" data-action="edit-session" data-arg="${esc(s.id)}">${esc(T("Edit", "Bearbeiten"))}</button></div>
      <div class="btnrow"><button class="btn" data-action="tpl-from" data-arg="${esc(s.id)}">${esc(T("Save as workout", "Als Workout speichern"))}</button></div>`;
  }

  /* the session to compare with: the last one of the same workout plan, otherwise the last one of the same sport */
  function prevSession(s) {
    const key = (q) => `${q.date} ${q.time || ""} ${q.created || ""}`, k = key(s), D = derived();
    const before = (q) => q.id !== s.id && key(q) < k;
    return (s.tpl && D.desc.find((q) => before(q) && q.tpl === s.tpl)) || D.desc.find((q) => before(q) && q.sport === s.sport) || null;
  }
  /* "Compared with last time": volume ±%, duration, hard sets, Today goals reached, new records */
  function compareCard(s, nPr) {
    const p = prevSession(s);
    if (!p) return `<section class="card cmpcard"><span class="label">${esc(T("Compared with last time", "Im Vergleich zum letzten Mal"))}</span><p>${esc(T("Your first workout of this kind – next time you'll see the comparison here.", "Dein erstes Training dieser Art – beim nächsten Mal siehst du hier den Vergleich."))}</p>${nPr ? `<p>${esc(T(`${pl(nPr, "record")} today.`, `${nPr} ${nPr === 1 ? "Rekord" : "Rekorde"} heute.`))}</p>` : ""}</section>`;
    const a = sessionTot(s), b = sessionTot(p), cs = dayMonth.format(isoDate(p.date));
    let gN = 0, gY = 0;
    for (const e of s.ex || []) {
      const x = exOf(e.id), g = goalOf(e, x, lastFor(e.id, { editOf: s.id, date: s.date }, e.lv), s.date, s.id);
      if (g && g.met) { gY++; if (g.met(e)) gN++; }
    }
    return `<section class="card cmpcard"><span class="label">${esc(T("Compared with last time", "Im Vergleich zum letzten Mal"))}</span>
      <p class="hint">${esc(p.name || sportName(p.sport))} · ${esc(dayTxt(p.date))}</p>
      ${(s.dur || 0) && p.dur && s.dur < p.dur * 0.7 ? `<p class="shortnote">${esc(T("Short session – it counts too.", "Kurze Einheit – zählt auch."))}</p>` : ""}
      <div class="kpis">${kpiRows([[T("Volume", "Volumen"), a.vol, b.vol, tons], [T("Duration", "Dauer"), s.dur || 0, p.dur || 0, durTxt, { neutral: true }], [T("Hard sets", "Harte Sätze"), a.sets, b.sets, (v) => nf0.format(v)]], cs)}
      ${gY ? `<div class="kpirow"><span class="k">${esc(T("Today goals reached", "„Heute“-Ziele erreicht"))}</span><span class="v"><b>${esc(T(`${gN} of ${gY} exercises`, `${gN} von ${gY} Übungen`))}</b></span><span class="dl ${gN === gY ? "up" : ""}">${gN === gY ? "✓" : ""}</span></div>` : ""}
      <div class="kpirow"><span class="k">${esc(T("New records", "Neue Rekorde"))}</span><span class="v"><b>${nPr ? `🏆 ${nPr}` : "–"}</b></span><span class="dl"></span></div></div></section>`;
  }

  /* ---------- History ---------- */
  /* month grid Mo–Su with a coloured dot per sport; tap a day to filter the list, tap again to clear */
  function histCalendar(list) {
    const today = todayISO(), mon = state.histMonth || today.slice(0, 7), first = `${mon}-01`, d0 = isoDate(first);
    const nDays = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate(), pad = (d0.getDay() + 6) % 7;
    const byDay = new Map();
    for (const q of list) { if (q.date.slice(0, 7) !== mon) continue; const set = byDay.get(q.date) || new Set(); set.add(q.sport); byDay.set(q.date, set); }
    const wd = Array.from({ length: 7 }, (_, k) => `<span class="wd">${esc(wdShort.format(isoDate(addDays(weekStart(first), k))).replace(".", "").slice(0, 2))}</span>`).join("");
    let cells = "";
    for (let k = 0; k < pad; k++) cells += `<span class="cblank"></span>`;
    for (let n = 1; n <= nDays; n++) {
      const day = `${mon}-${String(n).padStart(2, "0")}`, sp = byDay.get(day), fut = day > today;
      const dots = sp ? [...sp].slice(0, 4).map((k) => `<i style="background:${SPORTS[k].color}"></i>`).join("") : "";
      cells += `<button type="button" class="cday${day === today ? " today" : ""}${state.histDay === day ? " sel" : ""}${sp ? " has" : ""}" data-action="cal-day" data-arg="${day}"${fut ? " disabled" : ""} aria-label="${esc(dateFmt.format(isoDate(day)))}${sp ? ` – ${esc([...sp].map(sportName).join(", "))}` : ""}" aria-pressed="${state.histDay === day}"><span class="dn">${n}</span><span class="dots">${dots}</span></button>`;
    }
    const isNow = mon >= today.slice(0, 7), nMon = byDay.size;
    return `<section class="cal" aria-label="${esc(T("Calendar", "Kalender"))}">
      <div class="calhead"><button type="button" class="mbtn" data-action="cal-m" data-arg="-1" aria-label="${esc(T("Previous month", "Vorheriger Monat"))}">‹</button><b>${esc(monthLong.format(d0))} ${d0.getFullYear()}</b><button type="button" class="mbtn" data-action="cal-m" data-arg="1"${isNow ? " disabled" : ""} aria-label="${esc(T("Next month", "Nächster Monat"))}">›</button></div>
      <div class="calgrid">${wd}${cells}</div>
      <p class="hint calsub">${esc(nMon ? T(`Trained on ${pl(nMon, "day")} – tap a day to see it`, `An ${nMon} ${nMon === 1 ? "Tag" : "Tagen"} trainiert – Tag antippen zum Anzeigen`) : T("No training this month", "Kein Training in diesem Monat"))}</p></section>`;
  }
  function viewHistory(v, emb) {
    const D = derived(), f = state.histFilter, day = state.histDay;
    const all = D.desc.filter((s) => f === "all" || s.sport === f), list = day ? all.filter((s) => s.date === day) : all;
    const chips = [["all", T("All", "Alle"), ""]].concat(Object.keys(SPORTS).map((k) => [k, sportName(k), SPORTS[k].color]))
      .map(([k, t, c]) => `<button class="fchip" data-action="hist-filter" data-arg="${k}" aria-pressed="${f === k}">${c ? `<i style="background:${c}"></i>` : ""}${esc(t)}</button>`).join("");
    return `
      ${emb ? "" : `${backBar()}<h1 class="vtitle">${esc(T("History", "Verlauf"))}</h1>`}
      ${histCalendar(all)}
      ${day ? `<button class="fchip dayfilter" data-action="cal-day" data-arg="${day}" aria-pressed="true">${esc(dateFmt.format(isoDate(day)))} <span aria-hidden="true">✕</span><span class="sr">${esc(T("Show all days", "Alle Tage zeigen"))}</span></button>` : ""}
      <p class="meta">${pl(list.length, "session")}${list.length ? ` · ${esc(T("total", "insgesamt"))} ${durTxt(list.reduce((a, s) => a + (s.dur || 0), 0))}` : ""}</p>
      <div class="chiprow" role="group" aria-label="${esc(T("Sport", "Sportart"))}">${chips}</div>
      <section class="sec">${list.length ? monthGroups(list, state.histN) : day ? `<p class="hint" style="padding:8px 0">${esc(T("Nothing logged on this day.", "An diesem Tag nichts eingetragen."))}</p>` : emptyBox(T("Nothing here yet", "Noch nichts hier"), esc(T("As soon as you finish a workout or log a run, it shows up here.", "Sobald du ein Training beendest oder einen Lauf einträgst, erscheint es hier.")), `<button class="btn primary" data-action="start">${esc(T("Start workout", "Training starten"))}</button>`)}
        ${list.length > state.histN ? `<button class="more" data-action="hist-more">${esc(T("Show more", "Weitere anzeigen"))} (${list.length - state.histN})</button>` : ""}</section>`;
  }

  /* ---------- Gym progress ---------- */
  function viewProgress(v, emb) {
    const D = derived(), gym = D.desc.filter((s) => s.sport === "gym"), head = emb ? "" : `${backBar()}<h1 class="vtitle">${esc(T("Gym progress", "Gym-Fortschritt"))}</h1>`;
    const skills = skillsSec(D);
    if (!gym.length) return `${head}${emptyBox(T("No workouts yet", "Noch keine Trainings"), esc(T("Start your first workout – then you'll see volume, records and the history of every exercise as charts here.", "Starte dein erstes Training – danach siehst du hier Volumen, Rekorde und den Verlauf jeder Übung als Grafik.")), `<button class="btn primary" data-action="start">${esc(T("Start workout", "Training starten"))}</button><button class="btn" data-action="examples">${esc(T("Load sample data", "Beispieldaten laden"))}</button>`)}${skills}`;
    const rg = state.pRange, m = state.pMetric, { list: bk, unit } = bucketsFor(rg);
    const fn = m === "vol" ? (s) => sessionTot(s).vol : m === "sets" ? (s) => sessionTot(s).sets : () => 1;
    const vals = bk.map((b) => sumIn(gym, b, fn));
    const fmt = m === "vol" ? tons : m === "sets" ? (v) => pl(v, "set") : (v) => pl(v, "workout");
    const full = vals.slice(0, -1), avg = full.length ? full.reduce((a, b) => a + b, 0) / full.length : vals[0];
    const avgTxt = m === "vol" ? tons(avg) : m === "sets" ? `${nf0.format(avg)} ${nounOnly(2, "set")}` : `${nf1.format(avg)} ${nounOnly(2, "workout")}`;
    const mName = { vol: T("Volume", "Volumen"), count: T("Workouts", "Trainings"), sets: T("Sets", "Sätze") }[m];
    const chart = chartBlock("chProg", { conv: m === "vol" ? "w" : null,
      bars: true, points: vals.map((v) => ({ value: v })), ticks: bucketTicks(bk, unit), color: "var(--main)", partialLast: true, minStep: m === "vol" ? 500 : 1,
      yfmt: m === "vol" ? (v) => (uW() === "lb" ? (v >= 1000 ? `${nf1.format(v / 1000)}k` : nf0.format(v)) : v >= 1000 ? `${nf1.format(v / 1000)} t` : nf0.format(v)) : (v) => nf0.format(v), aria: `${mName} ${perUnit(unit)}`
    }, {
      label: `${mName} ${perUnit(unit)} · Ø`, base: { v: avgTxt, sub: `${esc(curUnit(unit))}: ${esc(fmt(vals[vals.length - 1]))}` },
      at: (i) => ({ v: fmt(vals[i]), sub: esc(bucketLabel(bk[i], unit)) + (i === vals.length - 1 ? ` · ${esc(T("in progress", "läuft noch"))}` : "") })
    }, `<span><i style="border-color:var(--main);border-top-width:6px"></i>${esc(mName)} ${esc(perUnit(unit))}</span>`) + (m === "vol" ? `<details class="qmark"><summary aria-label="${esc(T("What does t mean?", "Was heißt t?"))}">? <span>${esc(T("What does t mean?", "Was heißt t?"))}</span></summary><p class="hint volhint">${esc(T("Volume = weight × reps, added up over all work sets (no warm-ups). t = tonnes: 1 t = 1,000 kg – 18.8 t means 18,800 kg moved, e.g. 80 kg × 8 reps = 640 kg for one set.", "Volumen = Gewicht × Wiederholungen, zusammengezählt über alle Arbeitssätze (ohne Aufwärmsätze). t = Tonnen: 1 t = 1.000 kg – 18,8 t heißt 18.800 kg bewegt, z. B. 80 kg × 8 Wdh. = 640 kg für einen Satz."))}</p></details>` : "");
    const from = bk[0].from, inR = gym.filter((s) => s.date >= from);
    let prN = 0; for (const s of inR) prN += (D.prs.get(s.id) || []).length;
    const win = state.gWin, gFrom = win === "week" ? weekStart(todayISO()) : addDays(weekStart(todayISO()), -28), gTo = win === "week" ? todayISO() : addDays(weekStart(todayISO()), -1);
    const gc = {}; for (const s of D.desc) { if (!isLift(s) || s.date < gFrom || s.date > gTo) continue; for (const e of s.ex) { const x = exOf(e.id), st = exStats(e, x.kind); gc[x.group] = (gc[x.group] || 0) + st.sets; } }
    const div = win === "week" ? 1 : 4, gmax = Math.max(20, ...Object.values(gc).map((v) => v / div));
    const groups = GROUPS.filter((g) => gc[g]).sort((a, b) => gc[b] - gc[a]).map((g) => {
      const v = gc[g] / div;
      return `<div class="grow">${badge(groupName(g), GROUP_COLORS[g])}<div class="main"><div class="split"><b>${esc(groupName(g))}</b><span class="val">${win === "week" ? pl(v, "set") : `Ø ${nf1.format(v)} ${nounOnly(2, "set")}`}</span></div><div class="bar"><span style="width:${((v / gmax) * 100).toFixed(1)}%;background:${GROUP_COLORS[g]}"></span><i style="left:${((10 / gmax) * 100).toFixed(1)}%"></i></div></div><span></span></div>`;
    }).join("");
    const exAll = [...D.byEx.entries()].filter(([id]) => !exOf(id).cali || exOf(id).cali === "basic").map(([exId, hist]) => ({ exId, hist, last: hist[hist.length - 1].s.date })).sort((a, b) => b.last.localeCompare(a.last));
    // filter by muscle group: chips for the groups that have exercises, tap again (or "All") to clear
    const cnt = {}; for (const r of exAll) { const g = exOf(r.exId).group; cnt[g] = (cnt[g] || 0) + 1; }
    const pg = cnt[state.pGroup] ? state.pGroup : "", exRows = pg ? exAll.filter((r) => exOf(r.exId).group === pg) : exAll;
    const gList = GROUPS.filter((g) => cnt[g]);
    const gChips = gList.length > 1 ? `<div class="chiprow exgroups" role="group" aria-label="${esc(T("Muscle group", "Muskelgruppe"))}">${[["", T("All", "Alle"), exAll.length]].concat(gList.map((g) => [g, groupName(g), cnt[g]])).map(([g, t, n]) => `<button class="fchip" data-action="p-group" data-arg="${esc(g)}" aria-pressed="${pg === g}">${g ? `<i style="background:${GROUP_COLORS[g]}"></i>` : ""}${esc(t)}<small>${n}</small></button>`).join("")}</div>` : "";
    const shown = state.exAll || pg ? exRows : exRows.slice(0, 10), adj = db.settings.adjView !== "real";
    const canAdj = exAll.some((r) => ADJ_METRIC[exOf(r.exId).kind]);
    const exHTML = shown.map(({ exId, hist }) => exProgressRow(exId, hist, adj)).join("");
    const skillsF = pg ? skillsSec(D, pg) : skills;   // the group filter applies to the skills too
    return `
      ${head}
      ${strongerHTML()}
      <section class="sec exsec"><div class="sechead"><h2 class="sectitle">${esc(T("Exercises", "Übungen"))}</h2>${canAdj ? pills("p-adj", adj ? "adj" : "real", [["real", T("Real", "Echt")], ["adj", T("Adjusted", "Bereinigt")]], T("Values", "Werte")) : `<span class="label">${esc(T("Latest best", "Bester Wert zuletzt"))}</span>`}</div>
        ${gChips}
        ${canAdj ? `<details class="qmark"><summary>? <span>${esc(T("Real or adjusted?", "Echt oder bereinigt?"))}</span></summary><p class="hint exhint">${esc(adj ? T("Latest best, adjusted for exercise order – ≈ marks values that order changed.", "Bester Wert zuletzt, bereinigt um die Reihenfolge – ≈ markiert Werte, die die Reihenfolge verändert hat.") : T("Latest best, as lifted.", "Bester Wert zuletzt, so wie gehoben."))}</p></details>` : ""}
        ${exHTML}
        ${exRows.length > 10 && !state.exAll && !pg ? `<button class="more" data-action="ex-all">${esc(T(`Show all ${exRows.length} exercises`, `Alle ${exRows.length} Übungen anzeigen`))}</button>` : ""}</section>
      ${skillsF}
      <section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("Volume & figures", "Volumen & Kennzahlen"))}</h2></div>
      <div class="ctlrow">${pills("p-metric", m, [["vol", T("Volume", "Volumen")], ["count", T("Workouts", "Trainings")], ["sets", T("Sets", "Sätze")]], T("Metric", "Kennzahl"))}${rangePills("p-range", rg, ["12w", "6m", "1y"])}</div>
      ${chart}
      ${st3([T("Workouts", "Trainings"), String(inR.length)], [T("Sets", "Sätze"), nf0.format(inR.reduce((a, s) => a + sessionTot(s).sets, 0))], [T("Records", "Rekorde"), String(prN), "var(--accent-text)"])}</section>
      <section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("Muscle groups", "Muskelgruppen"))}</h2><span class="label">${esc(T("Sets", "Sätze"))}</span></div>${pills("g-win", win, [["week", T("This week", "Diese Woche")], ["4w", T("Avg. 4 weeks", "Ø 4 Wochen")]], T("Period", "Zeitraum"))}
        ${groups || `<p class="hint" style="padding:10px 0">${esc(win === "week" ? T("No sets this week yet.", "Diese Woche noch keine Sätze.") : T("No sets in the last 4 weeks.", "Keine Sätze in den letzten 4 Wochen."))}</p>`}
        <p class="hint" style="margin-top:10px">${esc(T("Counts hard sets without warm-ups, gym and calisthenics. The mark shows 10 sets a week – a common guideline for muscle growth is about 10–20.", "Gezählt werden harte Sätze ohne Aufwärmsätze, Gym und Calisthenics. Der Strich markiert 10 Sätze pro Woche – ein gängiger Richtwert für Muskelaufbau liegt bei etwa 10–20."))}</p></section>`;
  }
  /* 2.0 · the answer first: stronger in how many exercises over the last 4 weeks, and the three biggest gains */
  function strongerHTML() {
    const D = derived(), t = todayISO(), from = addDays(t, -27), before = addDays(from, -84), res = [];
    for (const [id, hist] of D.byEx) {
      const x = exOf(id); if (x.missing || x.hidden) continue;
      const mm = metricsFor(x.kind)[0], top = hasLv(x) ? Math.max(...hist.map((h) => h.lv)) : null, H = hasLv(x) ? hist.filter((h) => h.lv === top) : hist;
      const now = H.filter((h) => h.s.date >= from), was = H.filter((h) => h.s.date < from && h.s.date >= before);
      if (!now.length || !was.length) continue;
      const a = Math.max(...now.map((h) => h.st[mm] || 0)), b = Math.max(...was.map((h) => h.st[mm] || 0)); if (!(b > 0)) continue;
      res.push({ x, d: a / b - 1 });
    }
    if (!res.length) return "";
    const up = res.filter((r) => r.d > 0.005).sort((p, q) => q.d - p.d);
    return `<section class="card stronger"><p class="sg-h">${esc(up.length ? T(`In 4 weeks stronger in ${up.length} of ${res.length} exercises`, `In 4 Wochen stärker bei ${up.length} von ${res.length} Übungen`) : T(`In 4 weeks: ${res.length} exercises about the same – consistency counts too`, `In 4 Wochen: ${res.length} Übungen etwa gleich – dranbleiben zählt auch`))}</p>
      ${up.length ? `<div class="sg-top">${up.slice(0, 3).map((r) => `<button class="sg-row" data-action="ex" data-arg="${esc(r.x.id)}"><span>${esc(exName(r.x))}</span><b>+${nf0.format(Math.round(r.d * 100))} %</b></button>`).join("")}</div>` : ""}
      <p class="hint">${esc(T("Best value of the last 4 weeks against the 12 weeks before.", "Bester Wert der letzten 4 Wochen gegen die 12 Wochen davor."))}</p></section>`;
  }
  function exProgressRow(exId, hist, adj) {
    const x = exOf(exId), mm = metricsFor(x.kind)[0], top = hasLv(x) ? hist.reduce((a, h) => Math.max(a, h.lv), 0) : null;
    const useAdj = adj && ADJ_METRIC[x.kind] === mm, val = (h) => (useAdj ? adjOf(h, mm) : h.st[mm]);
    const H = hasLv(x) ? hist.filter((h) => h.lv === top) : hist, series = H.map(val);
    const lastV = series[series.length - 1], cut = addDays(todayISO(), -84), base = H.find((h) => h.s.date >= cut);
    const delta = base && base !== H[H.length - 1] && val(base) ? (lastV - val(base)) / val(base) : null;
    const lastH = H[H.length - 1], moved = useAdj && lastH.st[mm] > 0 && Math.abs(lastV / lastH.st[mm] - 1) >= 0.01;
    const shownV = mm === "reps" ? Math.round(lastV * 10) / 10 : lastV;
    const dTxt = delta == null ? `<small>${esc(rel(H[H.length - 1].s.date))}</small>` : `<small class="${delta >= 0 ? "pos" : "dn-n"}">${delta >= 0 ? "+" : "−"}${nf0.format(Math.abs(delta * 100))} % ${esc(T("in 12 W", "in 12 W"))}</small>`;
    const sub = hasLv(x) ? `${ladder(x, top)} ${esc(lvName(x, top))}` : `${pl(hist.length, "workout")} · ${esc(metricLabel(mm, x.kind))}`;
    return `<button class="row" data-action="ex" data-arg="${esc(exId)}" style="grid-template-columns:auto minmax(0,1fr) auto auto auto;gap:10px">${badgeEx(x)}<span class="main"><span class="t1">${esc(exName(x))}</span><span class="t2">${sub}</span></span><span>${spark(series.slice(-10), GROUP_COLORS[x.group], 54)}</span><span class="val">${moved ? "≈ " : ""}${esc(METRIC[mm].fmt(shownV))}${dTxt}</span><span class="chev" aria-hidden="true">›</span></button>`;
  }

  /* ---------- One exercise ---------- */
  function viewExercise(v) {
    const x = exOf(v.p), all = derived().byEx.get(x.id) || [];
    const lvOn = hasLv(x), lv = lvOn ? (state.exLv[x.id] != null ? state.exLv[x.id] : Math.max(0, topLevel(x.id))) : null;
    const hist = lvOn ? all.filter((h) => h.lv === lv) : all;
    const ms = metricsFor(x.kind), m = ms.includes(state.exMetric[x.kind]) ? state.exMetric[x.kind] : ms[0], M = METRIC[m];
    const rg = state.exRange, months = RANGES[rg], today = todayISO();
    const from = months ? addMonths(today.slice(0, 8) + "01", -(months - 1)) : hist.length ? hist[0].s.date : today;
    const H = hist.filter((h) => h.s.date >= from && h.st[m] > 0);
    const span = Math.max(1, daysBetween(from, today));
    const allBest = hist.reduce((a, h) => Math.max(a, h.st[m] || 0), 0);
    const head = `${backBar()}<h1 class="vtitle">${esc(exName(x))}</h1><p class="meta">${esc(groupName(x.group))} · ${esc(kindText(x.kind))}${x.cali ? " · Calisthenics" : ""}${x.base ? "" : ` · ${esc(T("own exercise", "eigene Übung"))}`}</p>`;
    const note = (db.settings.exNotes || {})[x.id] || "";
    const noteCard = note ? `<button class="card notecard" data-action="ex-note" data-arg="${esc(x.id)}"><span class="label">${esc(T("Note", "Notiz"))} <span class="edit">${esc(T("change", "ändern"))} ›</span></span><span class="nt">${esc(note)}</span></button>` : "";
    const editBtn = `<div class="btnrow"><button class="btn" data-action="ex-edit" data-arg="${esc(x.id)}">${esc(T("Edit exercise", "Übung bearbeiten"))}</button>${note ? "" : `<button class="btn" data-action="ex-note" data-arg="${esc(x.id)}">+ ${esc(T("Note", "Notiz"))}</button>`}</div>`;
    const lvPills = lvOn ? `<div class="chiprow" role="group" aria-label="${esc(T("Level", "Stufe"))}">${x.lv.map((_, k) => { const has = all.some((h) => h.lv === k); return `<button class="fchip" data-action="ex-lv" data-arg="${k}" aria-pressed="${k === lv}">${has ? `<i style="background:${GROUP_COLORS[x.group]}"></i>` : ""}${k + 1}. ${esc(lvName(x, k))}</button>`; }).join("")}</div>` : "";
    const ladderCard = lvOn ? `<section class="card"><span class="label">${esc(T("Progression", "Progression"))}</span><div class="prlist">${x.lv.map((_, k) => {
      const hk = all.filter((h) => h.lv === k), b = hk.reduce((a, h) => (!a || h.st[ms[0]] > a.st[ms[0]] ? h : a), null);
      return `<div><span>${k + 1}. ${esc(lvName(x, k))}</span><b>${b ? `${esc(METRIC[ms[0]].fmt(b.st[ms[0]]))}<small>${esc(dateFmt.format(isoDate(b.s.date)))}</small>` : `<span class="hint">–</span>`}</b></div>`;
    }).join("")}</div></section>` : "";
    if (!all.length) return `${head}${noteCard}${lvOn ? ladderCard : ""}${emptyBox(T("No data yet", "Noch keine Daten"), esc(T("As soon as you log this exercise in a workout, your progress shows up here as a chart.", "Sobald du diese Übung in einem Training einträgst, siehst du hier deinen Fortschritt als Grafik.")))}${editBtn}`;
    const ctl = `<div class="ctlrow">${ms.length > 1 ? pills("ex-metric", m, ms.map((k) => [k, metricLabel(k, x.kind)]), T("Metric", "Kennzahl")) : `<span class="label">${esc(metricLong(m, x.kind))}</span>`}${rangePills("ex-range", rg, ["3m", "6m", "1y", "all"])}</div>`;
    let chart;
    if (!H.length) chart = `<div class="chart-empty">${esc(lvOn ? T("No sessions at this level in this period.", "Keine Einheit auf dieser Stufe im Zeitraum.") : T("No workout in this period.", "Kein Training in diesem Zeitraum."))}</div>`;
    else {
      const first = H[0], lastH = H[H.length - 1], d0 = lastH.st[m] - first.st[m];
      const dTxt = (dv) => `<span class="${dv >= 0 ? "pos" : "dn-n"}">${dv >= 0 ? "+" : "−"}${esc(M.fmt(Math.abs(dv)))}</span> ${esc(T("since", "seit"))} ${esc(dateFmt.format(isoDate(first.s.date)))}`;
      const deltaTxt = H.length > 1 ? dTxt(d0) : esc(T("First entry in this period", "Erster Eintrag im Zeitraum"));
      // order-adjusted line: only where the exercise order changed something
      const fmtA = (v) => M.fmt(m === "reps" ? Math.round(v * 10) / 10 : v);
      const adjOn = ADJ_METRIC[x.kind] === m && H.some((h) => h.st[m] > 0 && Math.abs(adjOf(h, m) / h.st[m] - 1) >= 0.005);
      const adjSub = (h) => (adjOn && Math.abs(adjOf(h, m) / h.st[m] - 1) >= 0.005 ? ` · ${esc(T("adj.", "ber."))} ≈ ${esc(fmtA(adjOf(h, m)))}` : "");
      const adjLine = adjOn ? `<span class="adjsub">${esc(T("Adjusted", "Bereinigt"))} ≈ ${esc(fmtA(adjOf(lastH, m)))}${H.length > 1 ? ` · ${dTxt(adjOf(lastH, m) - adjOf(first, m))}` : ""}</span>` : "";
      const subOf = (h) => `${esc(dateFmt.format(isoDate(h.s.date)))} · ${esc(setsSummary(h.e, x.kind))}${adjSub(h)}`;
      chart = chartBlock("chEx", { conv: ["e1rm", "max", "vol", "best"].includes(m) && x.kind === "kg" ? "w" : null,
        points: H.map((h) => ({ value: h.st[m], x: clamp(daysBetween(from, h.s.date) / span, 0, 1), pr: (h.pr || []).includes(m) })),
        line2: adjOn ? H.map((h) => adjOf(h, m)) : null,
        ticks: monthTicks(from, today), color: GROUP_COLORS[x.group] || "var(--main)", minStep: M.step, steps: m === "time" ? [5, 10, 15, 30, 60, 120] : null,
        limit: allBest, limitLabel: T("Record", "Rekord"), limitFmt: M.fmt, yfmt: yfmtFor(m), aria: `${metricLong(m, x.kind)} ${exName(x)}`
      }, {
        label: `${metricLong(m, x.kind)}${lvOn ? ` · ${lvName(x, lv)}` : ""} · ${T("latest", "zuletzt")}`, base: { v: M.fmt(lastH.st[m]), sub: deltaTxt + adjLine },
        at: (i) => ({ v: M.fmt(H[i].st[m]), sub: subOf(H[i]) })
      }, `<span><i style="border-color:${GROUP_COLORS[x.group]}"></i>${esc(metricLabel(m, x.kind))} ${esc(T("per workout", "je Training"))}</span>${adjOn ? `<span><i class="dots2"></i>${esc(T("adjusted", "bereinigt"))}</span>` : ""}<span><i style="border-color:var(--accent);border-top-style:dashed"></i>${esc(T("Record", "Rekord"))}</span>`);
    }
    const rec = (t) => { let best = null; for (const h of hist) if (!best || (h.st[t] || 0) > (best.st[t] || 0)) best = h; return best && best.st[t] ? best : null; };
    const recRow = (lab, h, val) => (h ? `<div><span>${esc(lab)}</span><b>${esc(val)}<small>${esc(dateFmt.format(isoDate(h.s.date)))}</small></b></div>` : "");
    let recs = "";
    if (x.kind === "kg") {
      const a = rec("e1rm"), b = rec("max"), c = rec("vol");
      let bs = null; for (const h of hist) for (const q of h.e.sets) if (!q.wu && +q.r > 0 && (!bs || +q.w * +q.r > +bs.q.w * +bs.q.r)) bs = { h, q };
      recs = recRow(T("Estimated 1RM", "Geschätztes 1RM"), a, a && `${kg(Math.round(a.st.e1rm * 2) / 2)} (${setTxt(a.st.best, "kg")})`) + recRow(T("Heaviest weight", "Schwerstes Gewicht"), b, b && kg(b.st.max)) + (bs ? recRow(T("Best set (kg × reps)", "Bester Satz (kg × Wdh.)"), bs.h, setTxt(bs.q, "kg")) : "") + recRow(T("Most volume", "Meistes Volumen"), c, c && tons(c.st.vol));
    } else if (x.kind === "bw") {
      const a = rec("reps"), b = rec("total"), c = rec("max");
      recs = recRow(T("Most reps in a set", "Meiste Wdh. in einem Satz"), a, a && pl(a.st.reps, "rep")) + recRow(T("Most reps per workout", "Meiste Wdh. pro Training"), b, b && pl(b.st.total, "rep")) + recRow(T("Most added weight", "Höchstes Zusatzgewicht"), c, c && `+${kg(c.st.max)}`);
    } else { const a = rec("time"), b = rec("total"); recs = recRow(T("Longest hold", "Längste Haltezeit"), a, a && secTxt(a.st.time)) + recRow(T("Total hold per workout", "Haltezeit pro Training"), b, b && secTxt(b.st.total)); }
    const lastH = hist.length ? hist[hist.length - 1] : all[all.length - 1];
    const tip = progressTip(lastH, x, hist.length ? lv : null);
    const ak = ADJ_METRIC[x.kind];
    const rowAdj = (h) => { if (!ak || !(h.st[ak] > 0)) return ""; const a = adjOf(h, ak); return Math.abs(a / h.st[ak] - 1) >= 0.01 ? `<small>${esc(T("adj.", "ber."))} ≈ ${esc(METRIC[ak].fmt(ak === "reps" ? Math.round(a * 10) / 10 : a))}</small>` : ""; };
    const posTxt = (h) => (h.f && all.usual && h.f.pos !== all.usual.pos ? ` · ${esc(T(`${ordinal(h.f.pos)} exercise`, `${ordinal(h.f.pos)} Übung`))}` : "");
    const rows = hist.slice().reverse().slice(0, 30).map((h) => `<button class="row" data-action="session" data-arg="${esc(h.s.id)}">${badgeSport(h.s.sport)}<span class="main"><span class="t1">${esc(setsSummary(h.e, x.kind))}${(h.pr || []).length ? `<span class="tag attn">PR</span>` : ""}</span><span class="t2">${esc(dayTxt(h.s.date))} · ${esc(h.s.name || T("Workout", "Training"))}${posTxt(h)}</span></span><span class="val">${esc(METRIC[ms[0]].fmt(h.st[ms[0]]))}${rowAdj(h)}</span><span class="chev" aria-hidden="true">›</span></button>`).join("");
    return `
      ${head}
      ${noteCard}
      ${lvPills}
      ${ctl}
      ${chart}
      ${st3([T("Workouts", "Trainings"), String(hist.length)], [T("Record", "Rekord"), allBest ? M.fmt(allBest) : "–", "var(--accent-text)"], [T("Last", "Zuletzt"), rel(lastH.s.date)])}
      ${tip}
      ${orderCard(x, all)}
      ${ladderCard}
      ${recs ? `<section class="card"><span class="label">${esc(T("Personal bests", "Bestwerte"))}${lvOn ? ` · ${esc(lvName(x, lv))}` : ""}</span><div class="prlist">${recs}</div></section>` : ""}
      ${rows ? `<section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("History", "Verlauf"))}</h2><span class="label">${esc(metricLabel(ms[0], x.kind))}</span></div>${rows}</section>` : ""}
      ${editBtn}`;
  }
  /* Double progression: all work sets at the top of the rep range → more weight, otherwise one more rep. Holds: +5 s; at 30 s+ try the next level. */
  function progressTip(h, x, lv) {
    if (!h) return "";
    const work = h.e.sets.filter((q) => !q.wu && (x.kind === "time" ? +q.t > 0 : +q.r > 0)); if (!work.length) return "";
    let text = "";
    if (x.kind === "time") {
      const best = Math.max(...work.map((q) => +q.t));
      const next = hasLv(x) && lv != null && lv < x.lv.length - 1 && best >= 30;
      text = next ? T(`You held ${best} s at <b>${esc(lvName(x, lv))}</b>. Time to try <b>${esc(lvName(x, lv + 1))}</b> – a few seconds count.`, `Du hältst ${best} s auf <b>${esc(lvName(x, lv))}</b>. Zeit für <b>${esc(lvName(x, lv + 1))}</b> – schon ein paar Sekunden zählen.`)
        : T(`Best hold last time: ${best} s. Next goal: <b>${best + 5} s</b>.`, `Beste Haltezeit letztes Mal: ${best} s. Nächstes Ziel: <b>${best + 5} s</b>.`);
    } else if (x.kind === "bw") {
      const best = Math.max(...work.map((q) => +q.r));
      const next = hasLv(x) && lv != null && lv < x.lv.length - 1 && best >= 8;
      text = next ? T(`${best} reps at <b>${esc(lvName(x, lv))}</b> – ready for <b>${esc(lvName(x, lv + 1))}</b>.`, `${best} Wdh. auf <b>${esc(lvName(x, lv))}</b> – bereit für <b>${esc(lvName(x, lv + 1))}</b>.`)
        : T(`Best set last time: ${best} reps. Next goal: <b>${best + 1}</b> in your best set.`, `Bester Satz letztes Mal: ${best} Wdh. Nächstes Ziel: <b>${best + 1}</b> im besten Satz.`);
    } else {
      const pl0 = kgPlan(x, h, h.e.tr, todayISO()); if (!pl0) return "";
      text = pl0.tip;
    }
    return `<section class="card"><span class="label">${esc(T("Next goal", "Nächstes Ziel"))}</span><p style="color:var(--ink)">${text}</p></section>`;
  }

  /* ---------- Calisthenics ---------- */
  /* one skill: level ladder + current level (or sessions) and the best value at that level */
  function skillRow(x, D) {
    const hist = D.byEx.get(x.id) || [], top = hasLv(x) ? topLevel(x.id) : null;
    const H = hasLv(x) ? hist.filter((h) => h.lv === top) : hist, mm = metricsFor(x.kind)[0];
    const best = H.reduce((a, h) => Math.max(a, h.st[mm] || 0), 0);
    const sub = hasLv(x) ? (top >= 0 ? `${ladder(x, top)} ${esc(lvName(x, top))}` : `${ladder(x, -1)} ${esc(T("not started", "noch nicht begonnen"))}`) : hist.length ? `${pl(hist.length, "session")} · ${esc(rel(hist[hist.length - 1].s.date))}` : esc(T("not started", "noch nicht begonnen"));
    return `<button class="row" data-action="ex" data-arg="${esc(x.id)}">${badgeEx(x)}<span class="main"><span class="t1">${esc(exName(x))}</span><span class="t2">${sub}</span></span><span class="val">${best ? esc(METRIC[mm].fmt(best)) : ""}</span><span class="chev" aria-hidden="true">›</span></button>`;
  }
  /* skills that already have entries, most recent first – for Progress → Strength */
  function skillsSec(D, g) {
    const xs = [...EX.values()].filter((x) => (x.cali === "static" || x.cali === "dynamic") && !x.hidden && (!g || x.group === g) && (D.byEx.get(x.id) || []).length)
      .map((x) => ({ x, last: D.byEx.get(x.id).slice(-1)[0].s.date })).sort((a, b) => b.last.localeCompare(a.last));
    if (!xs.length) return "";
    return `<section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("Skills", "Skills"))}</h2><span class="label">${esc(T("Level · best", "Stufe · Bestwert"))}</span></div>${xs.map(({ x }) => skillRow(x, D)).join("")}</section>`;
  }
  function viewCali() {
    const D = derived(), cali = D.desc.filter((s) => s.sport === "cali"), d30 = addDays(todayISO(), -30);
    const in30 = cali.filter((s) => s.date >= d30);
    let pr30 = 0; for (const s of D.desc) { if (s.date < d30) break; for (const p of D.prs.get(s.id) || []) if (exOf(p.ex).cali) pr30++; }
    const lvls = CALI_EX.filter((c) => c[6]).reduce((a, c) => a + Math.max(0, topLevel("c:" + c[0]) + 1), 0);
    const bk = weekBuckets(12), vals = bk.map((b) => sumIn(cali, b, () => 1));
    const chart = cali.length ? chartBlock("chCali", { bars: true, points: vals.map((v) => ({ value: v })), ticks: bucketTicks(bk, "w"), color: SPORTS.cali.color, partialLast: true, minStep: 1, yfmt: (v) => nf0.format(v), aria: T("Sessions per week", "Einheiten pro Woche") }, {
      label: T("Sessions per week · last 12 weeks", "Einheiten pro Woche · letzte 12 Wochen"), base: { v: pl(in30.length, "session"), sub: esc(T("in the last 30 days", "in den letzten 30 Tagen")) },
      at: (i) => ({ v: pl(vals[i], "session"), sub: esc(bucketLabel(bk[i], "w")) })
    }, `<span><i style="border-color:${SPORTS.cali.color};border-top-width:6px"></i>${esc(T("Sessions per week", "Einheiten pro Woche"))}</span>`) : "";
    const sec = (ct) => {
      const xs = [...EX.values()].filter((x) => x.cali === ct && !x.hidden);
      const rows = xs.map((x) => skillRow(x, D)).join("");
      const [, en, de] = CTYPES.find((c) => c[0] === ct);
      return `<section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T(en, de))}</h2><span class="label">${esc(ct === "static" ? T("Best hold", "Beste Haltezeit") : T("Best set", "Bester Satz"))}</span></div>${rows}</section>`;
    };
    return `
      ${backBar()}
      <h1 class="vtitle">Calisthenics</h1>
      <p class="meta">${esc(T("Skills with progression levels – log holds in seconds and reps per set. Tap a skill for its chart and levels.", "Skills mit Progressionsstufen – Haltezeiten in Sekunden und Wiederholungen pro Satz. Tippe auf einen Skill für Verlauf und Stufen."))}</p>
      <button class="addbig" data-action="start-cali"><span aria-hidden="true">+</span>${esc(draft && !draft.editOf ? T("Resume workout", "Weiter trainieren") : T("Start session", "Einheit starten"))}</button>
      ${chart}
      ${st3([T("30 days", "30 Tage"), pl(in30.length, "session")], [T("Levels reached", "Stufen erreicht"), String(lvls)], [T("Records", "Rekorde"), String(pr30), "var(--accent-text)"])}
      ${sec("static")}${sec("dynamic")}${sec("basic")}
      <p class="hint">${esc(T("Own calisthenics exercises: Training → Exercises → + Exercise, tick “Calisthenics”.", "Eigene Calisthenics-Übungen: Training → Übungen → + Übung, „Calisthenics\" anhaken."))}</p>`;
  }

  /* ---------- Workouts (templates) ---------- */
  function viewWorkouts() {
    const D = derived();
    const lastUse = (t) => { const s = D.desc.find((q) => q.tpl === t.id); return s ? rel(s.date) : null; };
    const tplRow = (t) => {
      const sets = t.items.reduce((a, it) => a + (it.sets || 0), 0), lu = lastUse(t), cali = t.items.length && t.items.every((it) => exOf(it.ex).cali);
      return navRow("tpl", t.id, `<span class="tx">${esc(t.name || T("Untitled", "Ohne Namen"))}</span>${t.example ? `<span class="tag">${esc(T("Sample", "Beispiel"))}</span>` : ""}`, `${pl(t.items.length, "exercise")} · ${pl(sets, "set")}${lu ? ` · ${esc(T("last", "zuletzt"))} ${esc(lu)}` : ""}`, "", badge(t.name || "W", cali ? SPORTS.cali.color : SPORTS.gym.color));
    };
    const rows = db.templates.filter((t) => !t.arch).map(tplRow).join(""), arch = db.templates.filter((t) => t.arch);
    return `
      ${backBar()}
      <h1 class="vtitle">Workouts</h1>
      <p class="meta">${esc(T("Your plans. When you start one, exercises and sets are already there – you only enter weight and reps.", "Deine Trainingspläne. Beim Start sind Übungen und Sätze schon da – du trägst nur noch Gewicht und Wiederholungen ein."))}</p>
      <section class="sec">${rows || emptyBox(T("No workouts yet", "Noch keine Workouts"), esc(T("Build e.g. Push, Pull and Legs – or load ready-made templates and adjust them.", "Bau dir z. B. Push, Pull und Beine – oder lade fertige Vorlagen und pass sie an.")), `<button class="btn primary" data-action="tpl-new">${esc(T("New workout", "Neues Workout"))}</button><button class="btn" data-action="tpl-samples">${esc(T("Load templates", "Vorlagen laden"))}</button>`)}</section>`;
  }
  function viewTpl(v) {
    const t = tplById(v.p);
    if (!t) return `${backBar()}${emptyBox(T("Not found", "Nicht gefunden"), esc(T("This workout no longer exists.", "Dieses Workout gibt es nicht mehr.")))}`;
    const sets = t.items.reduce((a, it) => a + (it.sets || 0), 0);
    const rows = t.items.map((it, i) => {
      const x = exOf(it.ex), last = lastFor(it.ex, null, it.lv), armed = state.armed === `tpl-ex:${i}`, ss = ssInfo(t.items, i);
      return `<div class="tplrow${ss ? ` ss${ss.first ? " ssfirst" : ""}${ss.last ? " sslast" : ""}` : ""}">${ss ? `<span class="sstag">${esc(T("Superset", "Supersatz"))} ${ss.letter}${ss.pos}</span>` : ""}
        <div class="top">${badgeEx(x)}<button type="button" class="tplname" data-action="xm" data-arg="t:${i}"><span class="t1">${esc(exName(x))}${hasLv(x) ? ` <span class="tag">${esc(lvName(x, lvKey(x, it.lv)))}</span>` : ""}</span><span class="t2 exmeta"><i style="background:${GROUP_COLORS[x.group] || "#D4D4D8"}"></i>${esc(groupName(x.group))} · ${esc(kindShort(x.kind))}${last ? ` · ${esc(T("last", "zuletzt"))} ${esc(setsSummary(last.e, x.kind))}` : ""}</span></button>
          <span class="exbtns">${armed ? `<button class="btn sm danger armed" data-action="tpl-ex-del" data-arg="${i}">${esc(T("Remove?", "Weg?"))}</button>` : `<button class="mbtn sm xmbtn" data-action="xm" data-arg="t:${i}" aria-label="${esc(T("Exercise options", "Optionen zur Übung"))}">⋯</button>`}</span></div>
        <div class="ctl"><span class="stepper"><span class="label">${esc(T("Sets", "Sätze"))}</span><button class="mbtn sm" data-action="tpl-sets" data-arg="${i}:-1" aria-label="${esc(T("One set less", "Ein Satz weniger"))}"${it.sets <= 1 ? " disabled" : ""}>−</button><b>${it.sets}</b><button class="mbtn sm" data-action="tpl-sets" data-arg="${i}:1" aria-label="${esc(T("One set more", "Ein Satz mehr"))}">+</button></span>
          <span class="stepper"><label class="label" for="rep-${i}">${esc(x.kind === "time" ? T("Sec", "Sek.") : T("Reps", "Wdh."))}</label><input class="repin" id="rep-${i}" data-i="${i}" value="${esc(it.reps || "")}" placeholder="${x.kind === "time" ? "20–30" : "8–12"}" maxlength="9" autocomplete="off"></span>
          ${hasLv(x) ? `<select class="psel tpllv" data-i="${i}" aria-label="${esc(T("Level", "Stufe"))}">${x.lv.map((_, k) => `<option value="${k}"${lvKey(x, it.lv) === k ? " selected" : ""}>${k + 1}. ${esc(lvName(x, k))}</option>`).join("")}</select>` : ""}
          <button type="button" class="btn sm restchip" data-action="rest-ex" data-arg="t:${i}">⏱ ${esc(ss && !ss.last ? T("no rest", "ohne Pause") : it.rest != null ? restTxt(+it.rest) : `${T("Default", "Standard")} ${restTxt(+db.settings.rest || 0)}`)}</button></div>
      </div>`;
    }).join("");
    const armed = state.armed === "tpl-del";
    return `
      ${backBar()}
      <input class="titlein" id="tplName" value="${esc(t.name)}" placeholder="${esc(T("Name, e.g. Push", "Name, z. B. Push"))}" maxlength="40" autocomplete="off" aria-label="${esc(T("Workout name", "Name des Workouts"))}">
      <p class="meta" style="margin:0">${pl(t.items.length, "exercise")} · ${pl(sets, "set")} · ${esc(T("approx.", "ca."))} ${Math.max(10, Math.round((sets * 2.6) / 5) * 5)} min</p>
      <button class="addbig sm" data-action="tpl-start" data-arg="${esc(t.id)}"${t.items.length ? "" : ' disabled style="opacity:.4"'}><span aria-hidden="true">▶</span>${esc(T("Start workout", "Training starten"))}</button>
      <section class="sec">${rows || `<p class="hint">${esc(T("Still empty. Add exercises in the order you train them.", "Noch leer. Füge die Übungen in der Reihenfolge hinzu, in der du sie trainierst."))}</p>`}</section>
      <button class="addex" data-action="pick-open" data-arg="tpl:${esc(t.id)}">+ ${esc(T("Add exercise", "Übung hinzufügen"))}</button>
      <p class="hint">${esc(T("A rep range (e.g. 8–12) enables the “Next goal” tip: once you hit the top of the range in all sets, PFT suggests more weight.", "Wdh. als Spanne (z. B. 8–12) aktiviert den Tipp „Nächstes Ziel\": Schaffst du in allen Sätzen die obere Grenze, schlägt PFT mehr Gewicht vor."))}</p>
      <div class="btnrow">${t.items.length ? `<button class="btn" data-action="plan-share" data-arg="${esc(t.id)}">${esc(T("Share", "Teilen"))}</button>` : ""}<button class="btn" data-action="tpl-dup" data-arg="${esc(t.id)}">${esc(T("Duplicate", "Duplizieren"))}</button><button class="btn danger${armed ? " armed" : ""}" data-action="tpl-del" data-arg="${esc(t.id)}">${esc(armed ? T("Really delete?", "Wirklich löschen?") : T("Delete workout", "Workout löschen"))}</button></div>`;
  }

  /* ---------- Other sports ---------- */
  function viewSport(v) {
    const sp = v.p, S = SPORTS[sp], D = derived();
    const list = D.desc.filter((s) => s.sport === sp);
    const ms = sp === "run" ? [["dist", T("Distance", "Distanz")], ["pace", "Pace"], ["time", T("Time", "Zeit")]] : [["time", T("Time", "Zeit")], ["count", T("Sessions", "Einheiten")]];
    const m = ms.some(([k]) => k === state.spMetric[sp]) ? state.spMetric[sp] : ms[0][0];
    const rg = state.spRange, { list: bk, unit } = bucketsFor(rg), from = bk[0].from;
    const inR = list.filter((s) => s.date >= from);
    let chart = "";
    if (!list.length) chart = emptyBox(T("No session yet", "Noch keine Einheit"), esc(sp === "run" ? T("Log your first run – distance and time are enough, PFT works out the pace.", "Trag deinen ersten Lauf ein – Distanz und Zeit reichen, die Pace rechnet PFT aus.") : T("Log your first session – the duration is enough, everything else is optional.", "Trag deine erste Einheit ein – Dauer reicht, alles andere ist optional.")), `<button class="btn primary" data-action="act-new" data-arg="${sp}">${esc(T("Log", "Eintragen"))}</button>`);
    else if (m === "pace") {
      const runs = inR.filter((s) => s.dist > 0 && s.dur > 0).slice().reverse(), span = Math.max(1, daysBetween(from, todayISO()));
      if (!runs.length) chart = `<div class="chart-empty">${esc(T("No runs in this period.", "Keine Läufe in diesem Zeitraum."))}</div>`;
      else {
        const paces = runs.map((s) => s.dur / s.dist), best = Math.min(...paces), avgP = runs.reduce((a, s) => a + s.dur, 0) / runs.reduce((a, s) => a + s.dist, 0);
        chart = chartBlock("chSport", {
          points: runs.map((s, i) => ({ value: paces[i], x: clamp(daysBetween(from, s.date) / span, 0, 1) })), ticks: monthTicks(from, todayISO()), color: S.color, steps: [5, 10, 15, 20, 30, 60, 120, 300],
          yfmt: (vv) => clock(vv), aria: T("Pace per run", "Pace pro Lauf")
        }, {
          label: T("Average pace in period", "Ø Pace im Zeitraum"), base: { v: paceTxt(avgP), sub: `${esc(T("Fastest run", "Schnellster Lauf"))}: ${esc(paceTxt(best))}` },
          at: (i) => ({ v: paceTxt(paces[i]), sub: `${esc(dateFmt.format(isoDate(runs[i].date)))} · ${nf.format(runs[i].dist)} km ${esc(T("in", "in"))} ${clock(runs[i].dur)}` })
        }, `<span><i style="border-color:${S.color}"></i>${esc(T("Pace per run (min/km) – lower is faster", "Pace je Lauf (min/km) – niedriger ist schneller"))}</span>`);
      }
    } else {
      const fn = m === "dist" ? (s) => s.dist || 0 : m === "time" ? (s) => s.dur || 0 : () => 1;
      const vals = bk.map((b) => sumIn(list, b, fn)), full = vals.slice(0, -1), avg = full.length ? full.reduce((a, b) => a + b, 0) / full.length : vals[0];
      const fmt = m === "dist" ? (x) => `${nf1.format(x)} km` : m === "time" ? (x) => durTxt(x) : (x) => pl(x, "session");
      const avgFmt = m === "count" ? (x) => `${nf1.format(x)} ${nounOnly(2, "session")}` : fmt, mName = ms.find(([k]) => k === m)[1];
      chart = chartBlock("chSport", {
        bars: true, points: vals.map((x) => ({ value: m === "time" ? x / 60 : x })), ticks: bucketTicks(bk, unit), color: S.color, partialLast: true, minStep: 1,
        steps: m === "time" ? [15, 30, 60, 90, 120, 180, 240, 360, 480, 600, 900] : null,
        yfmt: m === "time" ? (x) => (x >= 60 ? `${Math.floor(x / 60)}:${pad(Math.round(x % 60))} h` : `${nf0.format(x)} min`) : (x) => nf.format(x), aria: `${sportName(sp)} ${perUnit(unit)}`
      }, {
        label: `${mName} ${perUnit(unit)} · Ø`, base: { v: avgFmt(avg), sub: `${esc(curUnit(unit))}: ${esc(fmt(vals[vals.length - 1]))}` },
        at: (i) => ({ v: fmt(vals[i]), sub: esc(bucketLabel(bk[i], unit)) + (i === vals.length - 1 ? ` · ${esc(T("in progress", "läuft noch"))}` : "") })
      }, `<span><i style="border-color:${S.color};border-top-width:6px"></i>${esc(mName)} ${esc(perUnit(unit))}</span>`);
    }
    let stats = "", recs = "";
    if (sp === "run") {
      const km = inR.reduce((a, s) => a + (s.dist || 0), 0), t = inR.reduce((a, s) => a + (s.dur || 0), 0);
      stats = st3([T("Runs", "Läufe"), String(inR.length)], [T("Kilometres", "Kilometer"), nf1.format(km)], [T("Avg. pace", "Ø Pace"), km ? paceTxt(t / km).replace(" /km", "") : "–"]);
      const longest = list.reduce((a, s) => (!a || (s.dist || 0) > (a.dist || 0) ? s : a), null);
      const fast = list.filter((s) => s.dist >= 3 && s.dur).reduce((a, s) => (!a || s.dur / s.dist < a.dur / a.dist ? s : a), null);
      const wk = {}; for (const s of list) { const w = weekStart(s.date); wk[w] = (wk[w] || 0) + (s.dist || 0); }
      const bestW = Object.entries(wk).sort((a, b) => b[1] - a[1])[0];
      const pb = (k, lab) => { const c = list.filter((s) => s.dist >= k * 0.98 && s.dist <= k * 1.05 && s.dur).reduce((a, s) => (!a || s.dur / s.dist < a.dur / a.dist ? s : a), null); return c ? recLine(lab, `${clock((c.dur / c.dist) * k)}`, c.date) : ""; };
      recs = (longest ? recLine(T("Longest run", "Längster Lauf"), `${nf.format(longest.dist)} km`, longest.date) : "") + (fast ? recLine(T("Fastest pace (3 km+)", "Schnellste Pace (ab 3 km)"), paceTxt(fast.dur / fast.dist), fast.date) : "") + pb(5, T("Best 5 km", "Bestzeit 5 km")) + pb(10, T("Best 10 km", "Bestzeit 10 km")) + pb(21.0975, T("Best half marathon", "Bestzeit Halbmarathon")) + (bestW ? recLine(T("Most km in a week", "Meiste km in einer Woche"), `${nf1.format(bestW[1])} km`, bestW[0]) : "");
    } else if (sp === "hyrox") {
      const races = list.filter((s) => s.kind === "Wettkampf" || s.kind === "Simulation"), best = races.filter((s) => !hasHx(s) || (s.hx.f === "full" && hxStats(s.hx).full)).reduce((a, s) => (!a || s.dur < a.dur ? s : a), null);
      stats = st3([T("Sessions", "Einheiten"), String(inR.length)], [T("Time", "Zeit"), durTxt(inR.reduce((a, s) => a + s.dur, 0))], [T("Races/sims", "Rennen/Sim."), String(inR.filter((s) => races.includes(s)).length)]);
      recs = (best ? recLine(`${T("Best time", "Beste Zeit")} (${typeName(best.kind)})`, clock(best.dur), best.date) : "") + hxStationBests();
    } else if (sp === "fb") {
      const games = inR.filter((s) => s.kind === "Spiel");
      stats = st3([T("Sessions", "Einheiten"), String(inR.length)], [T("Matches", "Spiele"), String(games.length)], [T("Goals / assists", "Tore / Vorl."), `${inR.reduce((a, s) => a + (s.goals || 0), 0)} / ${inR.reduce((a, s) => a + (s.assists || 0), 0)}`]);
    } else {
      stats = st3([T("Sessions", "Einheiten"), String(inR.length)], [T("Time", "Zeit"), durTxt(inR.reduce((a, s) => a + s.dur, 0))], [T("Avg. duration", "Ø Dauer"), inR.length ? durTxt(inR.reduce((a, s) => a + s.dur, 0) / inR.length) : "–"]);
    }
    return `
      ${backBar()}
      <h1 class="vtitle">${esc(sportName(sp))}</h1>
      ${sp === "hyrox" ? hxSportTop() : ""}
      ${list.length ? `<div class="ctlrow">${pills("sp-metric", m, ms, T("Metric", "Kennzahl"))}${rangePills("sp-range", rg, ["12w", "6m", "1y"])}</div>` : ""}
      ${chart}
      ${list.length ? stats : ""}
      ${recs ? `<section class="card"><span class="label">${esc(T("Personal bests", "Bestwerte"))}</span><div class="prlist">${recs}</div></section>` : ""}
      ${list.length ? `<section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("Sessions", "Einheiten"))}</h2><span class="label">${pl(list.length, "entry")}</span></div>${monthGroups(list, state.histN)}</section>` : ""}`;
  }

  /* ---------- Settings ---------- */
  function viewSettings(top) {
    const sub = top && top.p;
    const nEx = [...EX.values()].filter((x) => !x.hidden).length, hasEx = db.sessions.some((s) => s.example) || db.templates.some((t) => t.example) || db.meals.some((m) => m.example);
    const restOpts = [[0, T("Off", "Aus")], [30, "0:30"], [45, "0:45"], [60, "1:00"], [90, "1:30"], [120, "2:00"], [150, "2:30"], [180, "3:00"], [240, "4:00"], [300, "5:00"]];
    const g = db.settings.goals;
    const secTheme = `
      <section class="card">
        <span class="label">${esc(T("Appearance", "Darstellung"))}</span>
        <div class="seg theme" role="group" aria-label="${esc(T("Appearance", "Darstellung"))}">${[["auto", T("Auto", "Automatisch"), '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4v16" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>'], ["light", T("Light", "Hell"), '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'], ["dark", T("Dark", "Dunkel"), '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>']].map(([k, l, ic]) => `<button data-action="theme" data-arg="${k}" aria-pressed="${(db.settings.theme || "auto") === k}">${ic}${esc(l)}</button>`).join("")}</div>
        <p>${esc(T("Automatic follows your iPhone (light by day, dark at night if set so). On the home screen app the status bar adapts the next time you open PFT.", "Automatisch folgt deinem iPhone (tagsüber hell, nachts dunkel, wenn es so eingestellt ist). In der Home-Bildschirm-App passt sich die Statusleiste beim nächsten Öffnen an."))}</p>
      </section>`,
      secLang = `
      <section class="card">
        <span class="label">${esc(T("Language", "Sprache"))}</span>
        <div class="seg" role="group" aria-label="${esc(T("Language", "Sprache"))}"><button data-action="lang" data-arg="en" aria-pressed="${LANG === "en"}">English</button><button data-action="lang" data-arg="de" aria-pressed="${LANG === "de"}">Deutsch</button></div>
        <p>${esc(T("Food and exercise names work in both languages when typing – e.g. “5 eggs” or “5 Eier”.", "Lebensmittel und Übungen verstehen beim Eintippen beide Sprachen – z. B. „5 Eier\" oder „5 eggs\"."))}</p>
      </section>`,
      secSports = `
      <section class="card">
        <span class="label">${esc(T("Areas in the app", "Bereiche in der App"))}</span>
        ${AREAS.map((k) => `<label class="check sportrow"><input type="checkbox" class="sportchk" data-sp="${k}"${areaOn(k) ? " checked" : ""}><span>${k === "food" ? `<span class="badge" style="--c:#71EBD0" aria-hidden="true">E</span>` : badgeSport(k)} ${esc(areaName(k))}</span></label>`).join("")}
        <p>${esc(T("Switched-off areas disappear from Today, Training and the start sheet – food also from the tab bar. Your entries stay and still count in History and Reports.", "Ausgeschaltete Bereiche verschwinden aus Heute, Training und dem Start-Menü – Ernährung auch aus der Tab-Leiste. Deine Einträge bleiben und zählen weiter in Verlauf und Berichten."))}</p>
      </section>`,
      secRest = `
      <section class="card">
        <span class="label">${esc(T("Rest timer", "Pausen-Timer"))}</span>
        <label class="field"><span class="hint">${esc(T("Default after each set – each exercise can have its own (tap ⏱ on the exercise)", "Standard nach jedem Satz – jede Übung kann eine eigene haben (⏱ an der Übung antippen)"))}</span><select class="psel" id="restSel">${restOpts.map(([k, t]) => `<option value="${k}"${+db.settings.rest === k ? " selected" : ""}>${esc(t)}${k ? " min" : ""}</option>`).join("")}</select></label>
        <label class="check"><input type="checkbox" id="soundChk"${db.settings.sound ? " checked" : ""}><span>${esc(T("Sound when the rest is over", "Ton am Ende der Pause"))}<br><span class="hint">${esc(T("On iPhone only audible with the silent switch off and PFT open.", "Auf dem iPhone nur hörbar, wenn der Stummschalter aus ist und PFT offen ist."))}</span></span></label>
        <label class="check"><input type="checkbox" id="rirChk"${db.settings.rir ? " checked" : ""}><span>${esc(T("Log RIR (reps in reserve)", "RIR erfassen (Wiederholungen in Reserve)"))}<br><span class="hint">${esc(T("A small 0–4 field per set: how many more reps you could have done. Off by default.", "Ein kleines Feld 0–4 pro Satz: wie viele Wiederholungen noch gegangen wären. Standardmäßig aus."))}</span></span></label>
      </section>`,
      secGoals = `
      <section class="card" id="goalsCard">
        <span class="label">${esc(T("Daily nutrition goals (optional)", "Tagesziele Ernährung (optional)"))}</span>
        ${hideK() ? "" : `<label class="field"><span class="hint">kcal</span><input id="goalKcal" inputmode="numeric" autocomplete="off" placeholder="${esc(T("e.g. 2600", "z. B. 2600"))}" value="${g.kcal || ""}"></label>`}
        <span class="hint">${esc(T("Protein", "Eiweiß"))}</span>
        <div class="seg" role="group" aria-label="${esc(T("Protein goal", "Eiweißziel"))}"><button data-action="p-mode" data-arg="fixed" aria-pressed="${g.pMode !== "auto"}">${esc(T("Fixed (g)", "Fester Wert (g)"))}</button><button data-action="p-mode" data-arg="auto" aria-pressed="${g.pMode === "auto"}">${esc(T("From body weight", "Aus Körpergewicht"))}</button></div>
        ${g.pMode === "auto" ? `<label class="field"><span class="hint">${esc(T("Grams of protein per kg body weight", "Gramm Eiweiß pro kg Körpergewicht"))}</span><input id="goalPkg" inputmode="decimal" autocomplete="off" value="${esc(fmtIn(+g.pPerKg || 1.8))}"></label><p>${esc(curWeight() ? T(`= ${proteinGoal()} g a day at ${nf1.format(curWeight())} kg (7-day average).`, `= ${proteinGoal()} g pro Tag bei ${nf1.format(curWeight())} kg (Ø 7 Tage).`) : T("Log your weight under Progress → Body, then the goal is calculated.", "Trag dein Gewicht unter Fortschritt → Körper ein, dann wird das Ziel berechnet."))}</p>`
          : `<label class="field"><span class="hint">${esc(T("Protein (g)", "Eiweiß (g)"))}</span><input id="goalP" inputmode="numeric" autocomplete="off" placeholder="${esc(T("e.g. 150", "z. B. 150"))}" value="${g.p || ""}"></label>`}
        <p>${esc(T("Shown as bars in Food and on Today. Leave empty for no goal.", "Werden unter Essen und Heute als Balken angezeigt. Leer lassen für kein Ziel."))}</p>
      </section>`,
      secData = `
      <section class="card">
        <span class="label">${esc(T("Your data", "Deine Daten"))}</span>
        <p>${esc(STANDALONE ? T(`Everything is stored only on this ${deviceName}, inside PFT. Nothing is sent anywhere and it works offline. If you remove PFT from your Home Screen, its data is deleted too – so save a backup now and then, e.g. to iCloud Drive.`, `Alles liegt nur auf diesem ${deviceName}, direkt in PFT. Nichts wird irgendwohin geschickt, und es funktioniert ohne Internet. Wenn du PFT vom Home-Bildschirm löschst, sind auch die Daten weg – sichere also regelmäßig ein Backup, z. B. in iCloud Drive.`) : T("In this view the data lives only in this browser. Add PFT to your Home Screen and save backups regularly.", "In dieser Ansicht liegen die Daten nur in diesem Browser. Füge PFT zum Home-Bildschirm hinzu und sichere regelmäßig ein Backup."))}</p>
        <p>${esc(T("Last backup", "Letztes Backup"))}: ${esc(lastBackupText())} · ${pl(db.sessions.length, "session")}, ${pl(db.meals.length, "meal")}${db.weights.length ? `, ${pl(db.weights.length, "entry")} ${T("weight", "Gewicht")}` : ""}.</p>
        <p class="hint" id="storeInfo">${esc(storeMode === "idb" ? T("Storage: IndexedDB – room for many years of data.", "Speicher: IndexedDB – Platz für viele Jahre Daten.") : T("Storage: browser storage (limited). Make backups regularly.", "Speicher: Browser-Speicher (begrenzt). Bitte regelmäßig Backups sichern."))}</p>
        <div class="btnrow">
          <button class="btn primary" data-action="export-json">${esc(T("Save backup", "Backup sichern"))}</button>
          <label class="btn filebtn">${esc(T("Load backup", "Backup laden"))}<input type="file" id="importFile" accept=".json,application/json"></label>
          
        </div>
        ${undoInfo ? `<div class="undorow"><p class="hint">${esc(T(`Before the last backup was loaded (${dateFmt.format(new Date(undoInfo.at))}) your data was kept as a safety copy – for 7 days.`, `Vor dem letzten Backup-Laden (${dateFmt.format(new Date(undoInfo.at))}) wurde dein Stand als Sicherheitskopie behalten – 7 Tage lang.`))}</p><button class="btn" data-action="undo-import">${esc(T("Restore previous state", "Vorherigen Stand wiederherstellen"))}</button></div>` : ""}
        <p>${esc(T("A backup contains everything and can be loaded here again – also on a new phone.", "Ein Backup enthält alles und kann hier wieder geladen werden – auch auf einem neuen Handy."))}</p>
      </section>`,
      secOpen = `
      <section class="card">
        <label class="field"><span class="label">${esc(T("When PFT opens", "Wenn PFT öffnet"))}</span><select class="psel" id="openModeSel">
          ${[["splash", T("Start screen, then Today", "Startbildschirm, dann Heute")], ["menu", T("Today", "Heute")], ["start", T("Start a workout right away", "Direkt Training starten")]].map(([k, t]) => `<option value="${k}"${openMode() === k ? " selected" : ""}>${esc(t)}</option>`).join("")}
        </select></label>
        <p>${esc(T("Tap or swipe up to leave the start screen. Pull down on Today to bring it back.", "Den Startbildschirm antippen oder nach oben wischen. Unter „Heute“ holst du ihn mit einem Zug nach unten zurück."))}</p>
      </section>`,
      secSample = `
      <section class="card">
        <span class="label">${esc(T("Sample data", "Beispieldaten"))}</span>
        <p>${esc(hasEx ? T("Sample entries are tagged. Remove them before you start for real.", "Beispiel-Einträge sind markiert. Entferne sie, bevor du richtig loslegst.") : T("Loads 12 weeks of push/pull/legs with rising weights, calisthenics with levels, runs, Hyrox, football and a week of meals – to try the charts.", "Lädt 12 Wochen Push/Pull/Beine mit steigenden Gewichten, Calisthenics mit Stufen, Läufe, Hyrox, Fußball und eine Woche Mahlzeiten – zum Ausprobieren."))}</p>
        <div class="btnrow">${hasEx ? `<button class="btn danger${state.armed === "clear-ex" ? " armed" : ""}" data-action="clear-examples">${esc(state.armed === "clear-ex" ? T("Really remove?", "Wirklich entfernen?") : T("Remove sample data", "Beispieldaten entfernen"))}</button>` : `<button class="btn" data-action="examples">${esc(T("Load sample data", "Beispieldaten laden"))}</button>`}</div>
      </section>`,
      secHap = `<section class="card"><span class="label">${esc(T("Feel", "Gefühl"))}</span><label class="check"><input type="checkbox" id="hapChk"${db.settings.haptics !== false ? " checked" : ""}><span>${esc(T("Haptic feedback", "Haptisches Feedback"))}<br><span class="hint">${esc(T("A light tick when you tick a set, switch tabs or pick an option. On the iPhone from iOS 18.", "Ein leichtes Ticken beim Abhaken, Tab-Wechsel und Auswählen. Auf dem iPhone ab iOS 18."))}</span></span></label></section>`;
    const foot = `      <footer class="motto"><span>${esc(T("A little more every week.", "Jede Woche ein bisschen mehr."))}</span><span>${esc(T("That's the whole secret.", "Das ist das ganze Geheimnis."))}</span></footer>
      <p class="hint">PFT ${esc(VERSION)}</p>`;
    const wg = db.settings.weekGoal || 3;
    const secWeek = `<section class="card"><span class="label">${esc(T("Weekly goal", "Wochenziel"))}</span>
        <div class="wgstep" role="group" aria-label="${esc(T("Workouts per week", "Trainings pro Woche"))}"><button class="btn" data-action="week-goal" data-arg="${Math.max(1, wg - 1)}"${wg <= 1 ? " disabled" : ""} aria-label="${esc(T("One less", "Eins weniger"))}">−</button><span class="wgval"><b>${wg}</b> ${esc(T("per week", "pro Woche"))}</span><button class="btn" data-action="week-goal" data-arg="${Math.min(7, wg + 1)}"${wg >= 7 ? " disabled" : ""} aria-label="${esc(T("One more", "Eins mehr"))}">+</button></div>
        <p>${esc(T(`${wg}× a week – every sport counts, at most once a day. Your streak counts weeks with the goal reached; one week off in six doesn't break it.`, `${wg}× pro Woche – jede Sportart zählt, höchstens einmal pro Tag. Deine Serie zählt Wochen mit erreichtem Ziel; eine Pausenwoche in sechs Wochen bricht sie nicht.`))}</p></section>`;
    const secKcal = `<section class="card"><span class="label">${esc(T("Calories", "Kalorien"))}</span>
        <label class="check"><input type="checkbox" id="hideKcalChk"${db.settings.hideKcal ? " checked" : ""}><span>${esc(T("Hide calories", "Kalorien ausblenden"))}<br><span class="hint">${esc(T("PFT then only shows protein and your meals.", "Dann zeigt PFT nur Eiweiß und deine Mahlzeiten."))}</span></span></label>
        ${db.settings.hideKcal ? "" : kGoalSettingsHTML()}</section>`;
    const fx = "wakeLock" in navigator;
    const secLive = `<section class="card"><span class="label">${esc(T("During a workout", "Während des Trainings"))}</span>
        <label class="check"><input type="checkbox" id="focusChk"${db.settings.focus !== false ? " checked" : ""}><span>${esc(T("Focus view", "Fokus-Ansicht"))}<br><span class="hint">${esc(T("Only the current exercise is open, the others are one line. The next one opens by itself.", "Nur die aktuelle Übung ist offen, die anderen sind einzeilig. Die nächste klappt von selbst auf."))}</span></span></label>
        ${fx ? `<label class="check"><input type="checkbox" id="wakeChk"${db.settings.wake !== false ? " checked" : ""}><span>${esc(T("Keep the screen on", "Bildschirm anlassen"))}<br><span class="hint">${esc(T("While a workout is running the display stays on.", "Solange ein Training läuft, bleibt das Display an."))}</span></span></label>` : ""}</section>`;
    const U = db.settings.units || { w: "kg", d: "km" };
    const secUnits = `<section class="card"><span class="label">${esc(T("Units", "Einheiten"))}</span>
        <div class="seg" role="group" aria-label="${esc(T("Weight", "Gewicht"))}"><button data-action="unit-w" data-arg="kg" aria-pressed="${U.w === "kg"}">kg</button><button data-action="unit-w" data-arg="lb" aria-pressed="${U.w === "lb"}">lb</button></div>
        <div class="seg" role="group" aria-label="${esc(T("Distance", "Strecke"))}"><button data-action="unit-d" data-arg="km" aria-pressed="${U.d === "km"}">km</button><button data-action="unit-d" data-arg="mi" aria-pressed="${U.d === "mi"}">mi</button></div>
        <p>${esc(T("Only the display and input change – PFT always stores kg and km, so switching never changes your data.", "Nur Anzeige und Eingabe ändern sich – PFT speichert immer kg und km, Umschalten ändert also nie deine Daten."))}</p></section>`;
    const secTrust = `<section class="card trust"><span class="label">${esc(T("Your data stays yours", "Deine Daten bleiben deine"))}</span>
        <p>✓ ${esc(T("No account", "Kein Konto"))}<br>✓ ${esc(T("No ads, no tracking", "Keine Werbung, kein Tracking"))}<br>✓ ${esc(STANDALONE ? T(`Data only on this ${deviceName}`, `Daten nur auf diesem ${deviceName}`) : T("Data only in this browser", "Daten nur in diesem Browser"))}</p>
        <p class="hint">${esc(T("One exception: when you search Open Food Facts, the search word or barcode goes to their server.", "Eine Ausnahme: Suchst du in Open Food Facts, gehen Suchbegriff oder Barcode an deren Server."))}</p></section>`;
    const secMore = `<section class="card"><span class="label">${esc(T("More data", "Weitere Daten"))}</span>
        <div class="btnrow"><button class="btn" data-action="export-csv" data-arg="train">${esc(T("CSV training", "CSV Training"))}</button><button class="btn" data-action="export-csv" data-arg="food">${esc(T("CSV food", "CSV Ernährung"))}</button><button class="btn" data-action="export-csv" data-arg="weight">${esc(T("CSV weight", "CSV Gewicht"))}</button></div>
        <p class="hint">${esc(T("Three files that open straight in Excel or Numbers.", "Drei Dateien, die sich direkt in Excel oder Numbers öffnen."))}</p>
        <div class="btnrow"><label class="btn filebtn">${esc(T("Import from another app", "Aus anderer App importieren"))}<input type="file" id="importOther" accept=".csv,text/csv,text/plain"></label></div>
        <p class="hint">${esc(T("Workout history from Hevy or Strong (CSV export) – nothing is doubled, and you can undo the import.", "Trainings-Historie aus Hevy oder Strong (CSV-Export) – nichts wird doppelt, und du kannst den Import rückgängig machen."))}</p>
        ${importUndoHTML()}
        <div class="btnrow"><button class="btn danger" data-action="wipe">${esc(T("Delete all data", "Alle Daten löschen"))}</button></div></section>`;
    const secHelp = `<section class="card"><span class="label">${esc(T("Home Screen", "Home-Bildschirm"))}</span><p>${esc(T("iPhone: Safari → Share → Add to Home Screen. Android: menu → Install. The Home Screen app on iPhone has its own storage – save a backup first and load it there.", "iPhone: Safari → Teilen → Zum Home-Bildschirm. Android: Menü → Installieren. Die Home-Bildschirm-App hat auf dem iPhone einen eigenen Speicher – vorher ein Backup sichern und dort laden."))}</p></section>
      <section class="card"><span class="label">${esc(T("Getting started", "Erster Start"))}</span><p>${esc(T("Choose your sports, weekly goal and a plan again.", "Sportarten, Wochenziel und Plan noch einmal wählen."))}</p><div class="btnrow"><button class="btn" data-action="onb-open">${esc(T("Show again", "Noch einmal zeigen"))}</button></div></section>
      <section class="card"><span class="label">${esc(T("Tips", "Tipps"))}</span><p>${esc(T("Swipe right to go back · tap a tab again to go one step up · long-press an exercise name in a workout to move it · tap the rest bar for a big timer.", "Nach rechts wischen = zurück · Tab nochmal antippen = einen Schritt zurück · Übungsname im Training lange drücken = verschieben · Pausenleiste antippen = große Uhr."))}</p></section>`;
    const secProb = `<section class="card"><span class="label">${esc(T("Report a problem", "Problem melden"))}</span><p>${esc(T("Something isn't working? PFT puts together a short text with version and device – you see all of it before you share it.", "Etwas klappt nicht? PFT stellt einen kurzen Text mit Version und Gerät zusammen – du siehst ihn komplett, bevor du ihn teilst."))}</p><div class="btnrow"><button class="btn" data-action="problem">${esc(T("Report a problem", "Problem melden"))}</button></div></section>`;
    const page = (title, html) => `${backBar()}<h1 class="vtitle">${esc(title)}</h1>${html}`;
    if (sub === "goals") return page(T("Goals", "Ziele"), secWeek + secGoals + secKcal);
    if (sub === "training") return page("Training", secRest + secLive);
    if (sub === "app") return page("App", secLang + secTheme + secUnits + secSports + secHap + secOpen);
    if (sub === "data") return page(T("Your data", "Deine Daten"), secData + secTrust + secMore + secSample);
    /* 2.0.1 · device check: what only a real iPhone can answer, one tap each */
    const dtRow = (k, title, note, btn) => `<div class="dtrow"><span class="main"><b>${esc(title)}</b><span class="hint" id="dt-${k}">${esc(note)}</span></span>${btn ? `<button class="btn sm" data-action="dev-test" data-arg="${k}">${esc(btn)}</button>` : ""}</div>`;
    const secDev = `<details class="card devtest"><summary><span class="label">${esc(T("Device check", "Funktionstest"))}</span><span class="hint">${esc(T("Does everything work on this phone?", "Klappt auf diesem Gerät alles?"))}</span></summary>
        ${dtRow("wake", T("Keep screen on", "Bildschirm anlassen"), "wakeLock" in navigator ? T("Tap to test for 10 seconds.", "Antippen – 10 Sekunden Test.") : T("Not available here – on iPhone from iOS 18.4 in the Home Screen app.", "Hier nicht verfügbar – auf dem iPhone ab iOS 18.4 in der Home-Bildschirm-App."), "wakeLock" in navigator ? T("Test", "Testen") : "")}
        ${dtRow("hap", T("Haptics", "Haptik"), db.settings.haptics === false ? T("Switched off under More → App.", "Unter Mehr → App ausgeschaltet.") : T("Tap – you should feel a short tick.", "Antippen – du solltest ein kurzes Klicken spüren."), db.settings.haptics === false ? "" : T("Try", "Ausprobieren"))}
        ${dtRow("cam", T("Camera (barcode)", "Kamera (Barcode)"), T("Asks for camera access once.", "Fragt einmal nach Kamera-Zugriff."), T("Test", "Testen"))}
        ${dtRow("home", T("Home Screen app", "Home-Bildschirm-App"), STANDALONE ? T("Yes – running as an app.", "Ja – läuft als App.") : T("No – running in the browser. Saving works, but iPhone may clear browser data after weeks without use.", "Nein – läuft im Browser. Speichern klappt, aber das iPhone kann Browser-Daten nach Wochen ohne Nutzung löschen."), "")}
        ${dtRow("store", T("Storage", "Speicher"), T("Checking …", "Wird geprüft …"), "")}
        ${dtRow("tab", T("Only one window at a time", "Nur ein Fenster gleichzeitig"), navigator.locks ? T("Yes (Web Locks).", "Ja (Web Locks).") : "BroadcastChannel" in window ? T("Yes (fallback).", "Ja (Ersatzweg).") : T("Not supported – don't open PFT twice.", "Nicht unterstützt – PFT nicht doppelt öffnen."), "")}
        ${dtRow("upd", T("Updates", "Updates"), `PFT ${VERSION} · ${navigator.serviceWorker && navigator.serviceWorker.controller ? T("works offline", "läuft offline") : T("offline mode not active yet", "Offline-Modus noch nicht aktiv")}`, T("Check", "Prüfen"))}
      </details>`;
    if (sub === "help") return page(T("Help & about PFT", "Hilfe & Über PFT"), secHelp + secProb + secDev + foot);
    const bd = lastBackupDays();
    const subs = [["goals", T("Goals", "Ziele"), T(`${wg}× a week${db.settings.goals.kcal && !db.settings.hideKcal ? ` · ${nf0.format(db.settings.goals.kcal)} kcal` : ""}${proteinGoal() ? ` · ${proteinGoal()} g ${T("protein", "Eiweiß")}` : ""}`, `${wg}× pro Woche${db.settings.goals.kcal && !db.settings.hideKcal ? ` · ${nf0.format(db.settings.goals.kcal)} kcal` : ""}${proteinGoal() ? ` · ${proteinGoal()} g Eiweiß` : ""}`)],
      ["training", "Training", T("Rest, sound, RIR, focus view, screen", "Pause, Ton, RIR, Fokus-Ansicht, Bildschirm")],
      ["app", "App", T("Language, design, units, areas, haptics, start", "Sprache, Design, Einheiten, Bereiche, Haptik, Start")],
      ["data", T("Your data", "Deine Daten"), T("Backup, import, CSV, sample data", "Backup, Import, CSV, Beispieldaten")],
      ["help", T("Help & about PFT", "Hilfe & Über PFT"), `PFT ${VERSION}`]];
    return `
      <h1 class="vtitle">${esc(T("More", "Mehr"))}</h1>
      <button class="backupline${bd == null || bd > 14 ? " due" : ""}" data-action="export-json"><span>${esc(T("Last backup", "Letztes Backup"))}: ${esc(lastBackupText())}</span><b>${esc(T("Save now", "Jetzt sichern"))}</b></button>
      <section class="sec">${subs.map(([k, t, d]) => navRow("more-sub", k, esc(t), esc(d), "")).join("")}</section>
      ${foot}`;
  }
  function viewExlist() {
    const D = derived(), q = state.exQ || "";
    const match = (x) => !q || fold(exName(x)).includes(fold(q)) || fold(x.de).includes(fold(q)) || fold(x.en).includes(fold(q));
    const row = (x) => { const h = D.byEx.get(x.id) || []; return `<div class="swipe" data-ex="${esc(x.id)}"><button type="button" class="swipe-del" data-action="exlib-del" data-arg="${esc(x.id)}" tabindex="-1" aria-label="${esc(T(`Delete ${exName(x)}`, `${exName(x)} löschen`))}">${ICON_TRASH}<span>${esc(T("Delete", "Löschen"))}</span></button>${navRow("ex", x.id, `${esc(exName(x))}${x.base ? "" : `<span class="tag">${esc(T("Own", "Eigene"))}</span>`}`, `${esc(kindText(x.kind))}${hasLv(x) ? ` · ${pl(x.lv.length, "level")}` : ""}${h.length ? ` · ${pl(h.length, "workout")}` : ""}`, "", badgeEx(x))}</div>`; };
    const gone = [...EX.values()].filter((x) => x.hidden).sort((a, b) => exName(a).localeCompare(exName(b), LANG));
    const caliXs = [...EX.values()].filter((x) => x.cali && !x.hidden && match(x));
    const secs = GROUPS.map((g) => {
      const xs = [...EX.values()].filter((x) => x.group === g && !x.hidden && !(x.cali && x.cali !== "basic") && match(x)).sort((a, b) => exName(a).localeCompare(exName(b), LANG));
      return xs.length ? `<section class="sec"><div class="sechead"><h2 class="sectitle">${esc(groupName(g))}</h2><span class="label">${xs.length}</span></div>${xs.map(row).join("")}</section>` : "";
    }).join("") + (caliXs.length ? `<section class="sec"><div class="sechead"><h2 class="sectitle">Calisthenics</h2><span class="label">${caliXs.length}</span></div>${caliXs.map(row).join("")}</section>` : "");
    return `
      ${backBar()}
      <h1 class="vtitle">${esc(T("Exercises", "Übungen"))}</h1>
      <label class="searchbar">${ICON_SEARCH}<input type="search" id="exQ" placeholder="${esc(T("Search exercise", "Übung suchen"))}" autocomplete="off" value="${esc(q)}" aria-label="${esc(T("Search exercise", "Übung suchen"))}"></label>
      ${q ? "" : `<p class="hint swipehint">${esc(T("Swipe an exercise to the left to delete it.", "Übung nach links wischen, um sie zu löschen."))}</p>`}
      ${secs || `<p class="hint">${esc(T("No exercise found. Add it with “+ Exercise”.", "Keine Übung gefunden. Leg sie mit „+ Übung\" an."))}</p>`}
      ${gone.length && !q ? `<details class="more"><summary>${esc(T(`Deleted exercises (${gone.length})`, `Gelöschte Übungen (${gone.length})`))}</summary><div class="sec">${gone.map((x) => `<div class="row nochev nobadge"><span class="main"><span class="t1">${esc(exName(x))}</span><span class="t2">${esc(groupName(x.group))}</span></span><button type="button" class="linkbtn" data-action="exlib-restore" data-arg="${esc(x.id)}">${esc(T("Restore", "Wiederherstellen"))}</button></div>`).join("")}</div></details>` : ""}`;
  }

  /* ================= Tabs: Heute · Training · Essen · Fortschritt · Mehr ================= */
  const TABS = [
    ["today", "hub", "Today", "Heute", '<path d="M4 11.2 12 4l8 7.2V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>'],
    ["train", "train", "Training", "Training", '<path d="M3 9.5v5M6 7v10M18 7v10M21 9.5v5M6 12h12"/>'],
    ["food", "food", "Food", "Essen", '<path d="M7 3v8a2 2 0 0 0 2 2v8M5 3v5M9 3v5M16.5 21V3c-2 1.2-3 3.6-3 6.5 0 2 1 3.5 3 3.5"/>'],
    ["prog", "prog", "Progress", "Fortschritt", '<path d="M4 19h16M5.5 15.5l4.2-4.4 3.3 3 5.5-6.6"/><path d="M15 7.5h3.5V11"/>'],
    ["more", "settings", "More", "Mehr", '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>']
  ];
  const TAB_ROOT = Object.fromEntries(TABS.map((t) => [t[0], t[1]]));
  /* where a view lives when it is opened from somewhere else */
  const TAB_OF = { hub: "today", train: "train", workouts: "train", food: "food", settings: "more", prog: "prog", progress: "prog", history: "prog", reports: "prog", body: "prog" };
  const PROG_SEG = { progress: "strength", history: "history", reports: "reports", body: "body" };
  const OPT_SPORTS = ["run", "hyrox", "fb", "other"];
  const sportOn = (k) => !OPT_SPORTS.includes(k) || !db.settings.hide[k];
  /* 2.0 · areas you can switch off (first start, More → App): also gym, calisthenics and food */
  const AREAS = ["gym", "cali", "run", "hyrox", "fb", "other", "food"];
  const areaOn = (k) => !db.settings.hide[k];
  const areaName = (k) => (k === "food" ? T("Food", "Ernährung") : sportName(k));
  /* 2.0 · the plan up next: active plans (not archived) in your order – the one after the plan you trained last.
     "Skip" sets the next one explicitly until you train again. */
  const activeTpls = () => db.templates.filter((t) => t.items.length && !t.arch);
  function nextTemplate() {
    const L = activeTpls(); if (!L.length) return null;
    const D = derived(), last = D.desc.find((q) => q.tpl && L.some((t) => t.id === q.tpl));
    const tn = db.settings.tplNext;
    if (tn && L.some((t) => t.id === tn.id) && !(last && (last.created || "") > tn.at)) return L.find((t) => t.id === tn.id);
    if (!last) return L[0];
    const k = L.findIndex((t) => t.id === last.tpl);
    return L[(k + 1) % L.length];
  }
  /* 2.0 · weekly goal instead of a strict streak: distinct training days per week (every sport, once a day);
     a week counts if it reached the goal that was set back then, is marked as a break (ill, holiday), or is the one free
     week per 6 weeks. 2.0.2: the free week also covers the week that just ended – it only counts if a streak lies before it. */
  const trainDays = (from, to) => new Set(db.sessions.filter((x) => x.date >= from && x.date <= to).map((x) => x.date)).size;
  const goalAt = (ws) => { const H = db.settings.goalHist || []; let g = H.length ? H[0].goal : db.settings.weekGoal || 3; for (const h of H) if (h.from <= ws) g = h.goal; return g; };
  function setWeekGoal(n) {
    const S = db.settings, ws = weekStart(todayISO()), H = (S.goalHist || [{ from: "", goal: S.weekGoal || 3 }]).filter((h) => h.from < ws || h.from === "");
    if (!H.length || !db.sessions.length) H.splice(0, H.length, { from: "", goal: n });   // nothing trained yet (first start, before an import): one goal for everything
    else if (H[H.length - 1].goal !== n) H.push({ from: ws, goal: n });
    S.weekGoal = n; S.goalHist = H;
  }
  function weekStreak() {
    const marked = new Set(db.settings.pauseWeeks || []), cur = weekStart(todayISO()), days = new Map(), seen = new Set();
    for (const x of db.sessions) if (!seen.has(x.date)) { seen.add(x.date); const w = weekStart(x.date); days.set(w, (days.get(w) || 0) + 1); }
    const reached = (w) => (days.get(w) || 0) >= goalAt(w);
    let ws = cur, n = 0, free = null, used = false, open = false;
    if (!reached(ws) && !marked.has(ws)) ws = addDays(ws, -7);   // this week isn't over yet
    for (let k = 0; k < 520; k++, ws = addDays(ws, -7)) {
      if (reached(ws)) { n++; if (open) { used = used || daysBetween(free, cur) < 42; open = false; } continue; }
      if (marked.has(ws)) continue;
      if (!free || daysBetween(ws, free) >= 42) { free = ws; open = true; continue; }   // one free week per 6 weeks
      break;
    }
    return { n, used };
  }
  function streakWeeks() { return weekStreak().n; }

  /* 2.0 · calorie goal that adapts: lose · keep · gain at a pace. From the corrected estimate (complete days) PFT suggests a
     new goal at most once a week – only taken over when you confirm. Limits: at most 20 % below your need, at most 0.7 % of
     your body weight per week, never below 1,200 or above 5,000 kcal. */
  const PACES = { lose: [0.25, 0.5, 0.75], gain: [0.1, 0.25, 0.5] };
  function kGoalSuggest() {
    const G = db.settings.kGoal || {}; if (!G.mode) return null;
    const est = energyEstimate(); if (!est || est.tdee == null) return { need: est ? est.need : 14, weightOk: est && est.weightOk };
    const cw = curWeight() || 0, tdee = est.tdee;
    const { pace, kcal } = kGoalFrom(tdee, G, cw);   // same limits as the starting value (2.1)
    const why = G.mode === "keep" ? T(`Your need is about ${nf0.format(tdee)} kcal (from ${est.days} complete days) – that's the goal to keep your weight.`, `Dein Bedarf liegt bei etwa ${nf0.format(tdee)} kcal (aus ${est.days} vollständigen Tagen) – das ist das Ziel, um dein Gewicht zu halten.`)
      : T(`Your need is about ${nf0.format(tdee)} kcal (from ${est.days} complete days); ${G.mode === "lose" ? "minus" : "plus"} ${nf.format(Math.round(pace * 100) / 100)} kg a week ≈ ${nf0.format(Math.abs(kcal - tdee))} kcal a day.`, `Dein Bedarf liegt bei etwa ${nf0.format(tdee)} kcal (aus ${est.days} vollständigen Tagen); ${nf.format(Math.round(pace * 100) / 100)} kg pro Woche ${G.mode === "lose" ? "weniger" : "mehr"} ≈ ${nf0.format(Math.abs(kcal - tdee))} kcal pro Tag.`);
    return { kcal, tdee, why, capped: G.mode === "lose" && (kcal <= Math.round(tdee * 0.8 / 50) * 50 + 1 || (cw && +G.pace > cw * 0.007)) };
  }
  function kGoalSettingsHTML() {
    const G = db.settings.kGoal || {}, sg = kGoalSuggest(), cur = +db.settings.goals.kcal || 0;
    return `<span class="hint">${esc(T("Calorie goal that adapts", "Kalorienziel, das sich anpasst"))}</span>
      <div class="seg four" role="group" aria-label="${esc(T("Goal", "Ziel"))}">${[[null, T("Off", "Aus")], ["lose", T("Lose", "Abnehmen")], ["keep", T("Keep", "Halten")], ["gain", T("Gain", "Zunehmen")]].map(([k, t]) => `<button data-action="kgoal-mode" data-arg="${k || ""}" aria-pressed="${(G.mode || null) === k}">${esc(t)}</button>`).join("")}</div>
      ${G.mode && G.mode !== "keep" ? `<div class="seg three" role="group" aria-label="${esc(T("Pace", "Tempo"))}">${PACES[G.mode].map((v) => `<button data-action="kgoal-pace" data-arg="${v}" aria-pressed="${Math.abs((+G.pace || 0.5) - v) < 1e-9}">${esc(nf.format(v))} kg/${esc(T("wk", "Wo."))}</button>`).join("")}</div>` : ""}
      ${!G.mode ? "" : sg && sg.kcal ? `<p style="color:var(--ink)">${esc(T(`Suggestion: ${nf0.format(sg.kcal)} kcal a day`, `Vorschlag: ${nf0.format(sg.kcal)} kcal pro Tag`))}${cur ? ` <span class="hint">(${esc(T(`now ${nf0.format(cur)}`, `jetzt ${nf0.format(cur)}`))})</span>` : ""}</p><p>${esc(sg.why)}${sg.capped ? " " + esc(T("Limited for safety (at most 0.7 % of your weight a week, at most 20 % below your need).", "Zur Sicherheit begrenzt (höchstens 0,7 % deines Gewichts pro Woche, höchstens 20 % unter dem Bedarf).")) : ""}</p>${sg.kcal !== cur ? `<div class="btnrow"><button class="btn primary" data-action="kgoal-take" data-arg="${sg.kcal}">${esc(T("Use this goal", "Ziel übernehmen"))}</button></div>` : ""}`
        : `<p>${esc(sg && sg.weightOk ? T(`PFT needs ${sg.need} more complete days with meals for a suggestion.`, `PFT braucht noch ${sg.need} vollständige Tage mit Mahlzeiten für einen Vorschlag.`) : T("For a suggestion PFT needs your weight a few times a week and 14 complete days with meals within 4 weeks.", "Für einen Vorschlag braucht PFT dein Gewicht ein paar Mal pro Woche und 14 vollständige Tage mit Mahlzeiten innerhalb von 4 Wochen."))}</p>`}
      ${sg && sg.kcal ? "" : kStartHTML()}
      <p class="hint">${esc(T("A guide, no medical advice.", "Orientierung, keine medizinische Beratung."))}</p>`;
  }
  /* at most once a week on Food: "new goal?" – only with a real change */
  function kGoalPromptHTML() {
    const G = db.settings.kGoal || {}; if (!G.mode || db.settings.hideKcal) return "";
    if (G.asked && daysBetween(G.asked, todayISO()) < 7) return "";
    const sg = kGoalSuggest(), cur = +db.settings.goals.kcal || 0; if (!sg || !sg.kcal || Math.abs(sg.kcal - cur) < 50) return "";
    return `<section class="card kprompt"><span class="label">${esc(T("Calorie goal", "Kalorienziel"))}</span><p style="color:var(--ink)">${esc(cur ? T(`New suggestion: ${nf0.format(sg.kcal)} kcal instead of ${nf0.format(cur)}.`, `Neuer Vorschlag: ${nf0.format(sg.kcal)} kcal statt ${nf0.format(cur)}.`) : T(`Suggestion: ${nf0.format(sg.kcal)} kcal a day.`, `Vorschlag: ${nf0.format(sg.kcal)} kcal pro Tag.`))}</p><p>${esc(sg.why)}</p>
      <div class="btnrow"><button class="btn primary" data-action="kgoal-take" data-arg="${sg.kcal}">${esc(T("Use it", "Übernehmen"))}</button><button class="btn" data-action="kgoal-later">${esc(T("Not now", "Nicht jetzt"))}</button></div></section>`;
  }
  function importUndoHTML() {
    const L = db.settings.lastImport; if (!L || !L.ids.length) return "";
    const n = db.sessions.filter((x) => L.ids.includes(x.id)).length; if (!n) return "";
    return `<div class="undorow"><p class="hint">${esc(T(`Last import (${L.app === "hevy" ? "Hevy" : "Strong"}, ${dateFmt.format(new Date(L.at))}): ${pl(n, "session")}.`, `Letzter Import (${L.app === "hevy" ? "Hevy" : "Strong"}, ${dateFmt.format(new Date(L.at))}): ${pl(n, "session")}.`))}</p><button class="btn" data-action="import-undo">${esc(T("Undo this import", "Diesen Import rückgängig machen"))}</button></div>`;
  }
  /* ---------- Heute ---------- */
  function weekGoalHTML(today) {
    const goal = db.settings.weekGoal || 3, ws = weekStart(today), got = trainDays(ws, addDays(ws, 6)), marked = (db.settings.pauseWeeks || []).includes(ws);
    const left = 7 - daysBetween(ws, today);   // days left including today
    return `<div class="acc-total wgoal">${heroHTML(`${Math.min(got, 99)} ${T("of", "von")} ${goal}`)}<span class="wg-sub">${esc(marked ? T("Break week – doesn't count against your streak", "Pausenwoche – zählt nicht gegen deine Serie") : got >= goal ? T("Weekly goal reached 🎉", "Wochenziel erreicht 🎉") : T(`${pl(goal - got, "workout")} to go`, `noch ${goal - got} ${goal - got === 1 ? "Training" : "Trainings"}`))}</span>
      ${got < goal ? `<button class="linkbtn wg-pause" data-action="week-pause">${esc(marked ? T("Undo break week", "Pausenwoche aufheben") : T("Ill or on holiday? Mark as break", "Krank oder Urlaub? Als Pause markieren"))}</button>` : ""}</div>`;
  }
  /* 2.0.2 · exactly one hint on Heute, by priority: welcome back > missed in the week plan (2.1) > new report > backup due (> 14 days) > install > records.
     A running workout shows only its button. */
  const backGap = () => { const last = derived().desc[0]; return last ? daysBetween(last.date, todayISO()) : 0; };
  function hubNotice(live, nr, bk, prs7) {
    if (live) return "";
    const gap = backGap();
    if (gap >= 7) return `<p class="notice back">${esc(T(`Welcome back! Your last workout was ${pl(gap, "day")} ago. Start easy – every session counts.`, `Schön, dass du da bist! Dein letztes Training ist ${gap} Tage her. Fang locker an – jede Einheit zählt.`))}</p>`;
    const miss = missedHTML(); if (miss) return miss;   // 2.1 · from the week plan, one at most, never red
    if (nr.length) return `<button class="notice live report" data-action="rep-new"><span><span class="dot" aria-hidden="true"></span>${esc(nr.length === 1 ? T("New report", "Neuer Bericht") : T("New reports", "Neue Berichte"))}: <b>${esc(`${repKindName(nr[nr.length - 1].type)} ${periodName(nr[nr.length - 1])}`)}</b>${nr.length > 1 ? ` ${esc(T(`+ ${nr.length - 1} more`, `+ ${nr.length - 1} weitere`))}` : ""}</span><span>${esc(T("Open", "Ansehen"))} ›</span></button>`;
    if (db.sessions.length >= 5 && (bk == null || bk > 14)) return `<button class="notice" data-action="export-json">${esc(T("Last backup", "Letztes Backup"))}: ${esc(lastBackupText())} · ${esc(T("Save one now", "Jetzt sichern"))} ›</button>`;
    if (!STANDALONE && !db.settings.noInstall) return `<div class="installrow"><button class="inst" data-action="install-how"><span class="inst-i" aria-hidden="true">＋</span><span>${esc(T("Put PFT on your Home Screen", "Auf den Home-Bildschirm legen"))}</span><span class="chev" aria-hidden="true">›</span></button><button class="inst-x" data-action="install-x" aria-label="${esc(T("Don't show again", "Nicht mehr zeigen"))}">✕</button></div>`;
    if (prs7.length) return `<button class="notice prnote" data-action="nav" data-arg="progress"><span>🏆 ${esc(T(`${prs7.length} new records this week`, `${prs7.length} neue Rekorde in den letzten 7 Tagen`))} – ${esc(exName(exOf(prs7[0].ex)))}${prs7.length > 1 ? " …" : ""}</span><span>›</span></button>`;
    return "";
  }
  /* which kinds of training are switched on? */
  const liftOn = () => areaOn("gym") || areaOn("cali");
  const sportsOn = () => { const S = ["run", "hyrox", "fb"].filter(areaOn); return S.length || areaOn("food") || !areaOn("other") ? S : ["other"]; };
  const logSport = (k) => (k === "run" ? T("Log a run", "Lauf eintragen") : k === "hyrox" ? T("Log Hyrox", "Hyrox eintragen") : k === "fb" ? T("Log football", "Fußball eintragen") : T("Log a sport", "Sport eintragen"));
  /* the one main button: running workout > next plan (short after 7+ days off) > your sport > free training – or the meal, if you only track food */
  function hubMain(live, nt) {
    if (live) return `<button class="addbig resume" data-action="resume" aria-label="${esc(T("Resume workout", "Training fortsetzen"))}"><span aria-hidden="true">▶</span><span class="rs"><span>${esc(T("Resume", "Weiter"))} · <span data-clock>${clock(draftSec())}</span></span><small>${esc(draft.name || (draft.sport === "cali" ? "Calisthenics" : T("Free workout", "Freies Training")))}</small></span></button>`;
    const link = (action, arg, t) => `<button class="linkbtn" data-action="${action}"${arg ? ` data-arg="${esc(arg)}"` : ""}>${esc(t)}</button>`;
    const wp = hubPlanMain(link); if (wp && wp.html) return wp.html;   // 2.1 · week plan
    if (wp) nt = wp.tpl;
    if (nt) {
      const names = (n) => nt.items.slice(0, n).map((it) => exName(exOf(it.ex))).join(", ") + (nt.items.length > n ? " …" : ""), nm = nt.name || T("workout", "Training");
      if (backGap() >= 7 && nt.items.length > 1) return `<button class="addbig next" data-action="start-short" data-arg="${esc(nt.id)}"><span aria-hidden="true">▶</span><span class="rs"><span>${esc(T(`Start short ${nm}`, `${nm} kurz starten`))}</span><small>${esc(T(`${Math.min(3, nt.items.length)} exercises, 2 sets each`, `${Math.min(3, nt.items.length)} Übungen, je 2 Sätze`))}</small></span></button>
        <div class="altrow">${link("start-tpl", nt.id, T("full workout", "ganzes Training"))}${wp ? wp.alt : link("start", "", T("other workout", "anderes Training"))}</div>`;
      return `<button class="addbig next" data-action="start-tpl" data-arg="${esc(nt.id)}"><span aria-hidden="true">▶</span><span class="rs"><span>${esc(T(`Start ${nm}`, `${nm} starten`))}</span><small>${esc(names(3))}</small></span></button>
        <div class="altrow">${wp ? wp.alt : link("start", "", T("other workout", "anderes Training"))}${wp ? "" : activeTpls().length > 1 ? link("tpl-skip", nt.id, T("Skip", "Überspringen") + " ›") : ""}</div>`;
    }
    if (!liftOn()) {
      const S = sportsOn(); if (!S.length) return "";
      const last = derived().desc.find((s) => S.includes(s.sport)), main = last ? last.sport : S[0], rest = S.filter((k) => k !== main);
      return `<button class="addbig" data-action="act-new" data-arg="${main}"><span aria-hidden="true">+</span>${esc(logSport(main))}</button>${rest.length || main === "hyrox" ? `<div class="altrow">${main === "hyrox" ? link("hx-setup", "", T("Start simulation", "Simulation starten")) : ""}${rest.map((k) => link("act-new", k, logSport(k))).join("")}</div>` : ""}`;
    }
    return `<button class="addbig" data-action="start"><span aria-hidden="true">+</span>${esc(T("Workout", "Training"))}</button>`;
  }
  function viewHub() {
    const D = derived(), today = todayISO(), ws = weekStart(today), we = addDays(ws, 6);
    const week = D.desc.filter((s) => s.date >= ws && s.date <= we);
    const gymW = week.filter((s) => s.sport === "gym"), caliW = week.filter((s) => s.sport === "cali"), runW = week.filter((s) => s.sport === "run");
    const volW = gymW.reduce((a, s) => a + sessionTot(s).vol, 0), kmW = runW.reduce((a, s) => a + (s.dist || 0), 0), minW = week.reduce((a, s) => a + (s.dur || 0), 0);
    const streak = streakWeeks();
    const wd = Array.from({ length: 7 }, (_, k) => wdShort.format(isoDate(addDays(ws, k))).replace(".", "").slice(0, 2));
    const days = wd.map((t, k) => { const d = addDays(ws, k), on = week.some((s) => s.date === d); return `<span class="${d === today ? "today" : ""}"><i class="${on ? "on" : ""}"></i>${esc(t)}</span>`; }).join("");
    const live = draft && !draft.editOf, bk = lastBackupDays(), nr = newReports("repNoted");
    const fd = mealsTot(db.meals.filter((m) => m.date === today)), g = goalsNow(), wt = weightOn(today), cw = curWeight();
    const nt = !live && liftOn() && nextTemplate(), lastS = D.desc[0];
    let prs7 = []; const d7 = addDays(today, -6); for (const s of D.desc) { if (s.date < d7) break; for (const p of D.prs.get(s.id) || []) prs7.push(p); }
    const bar = (v, goal, color) => (goal ? `<div class="bar"><span style="width:${Math.min(100, (v / goal) * 100).toFixed(1)}%;background:${v > goal ? "var(--muted)" : color}"></span></div>` : "");
    const tile = { gym: () => ["progress", "Gym", `${gymW.length}× · ${tons(volW)}`], cali: () => ["cali", "Cali", `${caliW.length}×`], run: () => ["", sportName("run"), `${nf1.format(kmW)} km`] };
    const tiles = AREAS.filter((k) => k !== "food" && k !== "other" && areaOn(k)).slice(0, 3).map((k) => { const [nav, lab, val] = tile[k] ? tile[k]() : ["", sportName(k), `${week.filter((x) => x.sport === k).length}×`]; return `<button class="acc" data-action="${nav ? "nav" : "sport"}" data-arg="${nav || k}"><span class="label">${esc(lab)}</span><b>${val}</b></button>`; });
    const trains = tiles.length > 0 || D.desc.length > 0;
    return `
      <header class="hubhead">
        <div class="brand"><h1 class="wordmark lg" aria-label="PFT">${LOGO}</h1>${logoBars(logoNow())}<span class="label claim" aria-label="Push Further Today"><i>P</i>ush <b>F</b>urther <i>T</i>oday</span></div>
        ${STANDALONE ? `<div class="hubright"><span class="sync" data-mode="device">${esc(T(`On this ${deviceName}`, `Auf diesem ${deviceName}`))}</span></div>` : ""}
      </header>
      <div class="mainbtns${live || nt || planOn() || !liftOn() || !areaOn("food") ? " one" : ""}">
        ${hubMain(live, nt)}
        ${areaOn("food") ? `<button class="addbig${hubMain(live, nt) ? " alt" : ""}" data-action="meal-quick"><span aria-hidden="true">+</span>${esc(T("Meal", "Mahlzeit"))}</button>` : ""}
      </div>
      ${hubNotice(live, nr, bk, prs7)}
      <section class="todaycard${areaOn("food") ? "" : " nofood"}">
        ${areaOn("food") ? `<button class="tc-food" data-action="nav" data-arg="food">
          <span class="label">${esc(T("Eaten today", "Heute gegessen"))}</span>
          ${db.settings.hideKcal ? `<b>${nf0.format(fd.p)}${g.p ? ` <small>/ ${g.p} g</small>` : " <small>g</small>"}</b>${bar(fd.p, g.p, "#71C3EB")}<span class="tc-sub">${esc(T("Protein", "Eiweiß"))} · ${esc(pl(db.meals.filter((m) => m.date === today).length, "meal"))}</span>`
            : `<b>${nf0.format(fd.kcal)} <small>${g.kcal ? `/ ${nf0.format(g.kcal)} kcal` : "kcal"}</small></b>${bar(fd.kcal, g.kcal, "var(--pos)")}${g.kcal && fd.kcal > g.kcal ? `<span class="tc-sub over">${esc(T(`${nf0.format(fd.kcal - g.kcal)} kcal over the goal`, `${nf0.format(fd.kcal - g.kcal)} kcal über dem Ziel`))}</span>` : ""}
          <span class="tc-sub">${esc(T("Protein", "Eiweiß"))} <b>${nf0.format(fd.p)}${g.p ? ` / ${g.p}` : ""} g</b></span>${bar(fd.p, g.p, "#71C3EB")}`}
        </button>` : ""}
        <button class="tc-w" data-action="${wt ? "nav" : "w-new"}" data-arg="${wt ? "body" : ""}">
          <span class="label">${esc(T("Weight", "Gewicht"))}</span>
          ${wt ? `<b>${esc(nf1.format(toW(wt.kg)))} <small>${uW()}</small></b><span class="tc-sub">Ø 7 ${esc(T("days", "Tage"))} ${esc(kg1(cw))}</span>` : `<b class="tc-add">+</b><span class="tc-sub">${esc(cw ? T(`Log today · last ${nf1.format(lastWeight().kg)} kg`, `Heute eintragen · zuletzt ${nf1.format(lastWeight().kg)} kg`) : T("Log today", "Heute eintragen"))}</span>`}
        </button>
      </section>
      ${lastS ? `<section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("Last workout", "Zuletzt"))}</h2><button class="more" data-action="nav" data-arg="history">${esc(T("History", "Verlauf"))} ›</button></div>${sessionRow(lastS)}</section>` : ""}
      ${!trains ? "" : `<section class="accounts" aria-label="${esc(T("This week", "Diese Woche"))}">
        <span class="label">${esc(T("This week", "Diese Woche"))} · ${esc(wkLabel(today))}</span>
        ${weekGoalHTML(today)}
        <div class="week" aria-hidden="true">${days}</div>
        ${tiles.length ? `<div class="acc-split" style="--n:${tiles.length}">${tiles.join("")}</div>` : ""}
        <div class="ytd"><span class="label">${esc(T("Time", "Zeit"))}</span><b>${durTxt(minW)}</b><span class="label">${esc(T("Streak", "Serie"))}</span><b class="${streak ? "pos" : ""}">${streak ? pl(streak, "week") : "–"}${weekStreak().used ? ` <small class="hint">· ${esc(T("break week used", "Pausenwoche genutzt"))}</small>` : ""}</b></div>
        ${D.desc.length ? "" : `<p class="hint">${esc(T("Tip: load sample data under More to try everything out.", "Tipp: Unter „Mehr“ kannst du Beispieldaten laden, um alles auszuprobieren."))}</p>`}
      </section>`}`;
  }

  /* ---------- Training ---------- */
  function viewTrain() {
    const D = derived(), live = draft && !draft.editOf, m0 = todayISO().slice(0, 8) + "01", mName = monthLong.format(new Date());
    const lastUse = (t) => { const s = D.desc.find((q) => q.tpl === t.id); return s ? rel(s.date) : null; };
    const nt = nextTemplate();
    const tplRow = (t) => {
      const sets = t.items.reduce((a, it) => a + (it.sets || 0), 0), lu = lastUse(t), cali = t.items.length && t.items.every((it) => exOf(it.ex).cali);
      return `<div class="tplline" data-tpl-long="${esc(t.id)}"><button class="row" data-action="tpl" data-arg="${esc(t.id)}">${badge(t.name || "W", cali ? SPORTS.cali.color : SPORTS.gym.color)}<span class="main"><span class="t1 t1f"><span class="tx">${esc(t.name || T("Untitled", "Ohne Namen"))}</span>${t.example ? `<span class="tag">${esc(T("Sample", "Beispiel"))}</span>` : ""}${t === nt && db.templates.length > 1 ? `<span class="tag attn">${esc(T("Up next", "Als Nächstes"))}</span>` : ""}</span><span class="t2">${pl(t.items.length, "exercise")} · ${pl(sets, "set")}${lu ? ` · ${esc(T("last", "zuletzt"))} ${esc(lu)}` : ""}</span></span><span class="chev" aria-hidden="true">›</span></button>${t.items.length ? `<button class="mbtn playbtn" data-action="start-tpl" data-arg="${esc(t.id)}" aria-label="${esc(T(`Start ${t.name}`, `${t.name} starten`))}">▶</button>` : ""}</div>`;
    };
    const rows = db.templates.filter((t) => !t.arch).map(tplRow).join(""), arch = db.templates.filter((t) => t.arch);
    const skills = CALI_EX.filter((c) => c[6]).map((c) => ({ x: exOf("c:" + c[0]), top: topLevel("c:" + c[0]) })).filter((r) => r.top >= 0).sort((a, b) => b.top / b.x.lv.length - a.top / a.x.lv.length).slice(0, 2);
    const month = (sp) => D.desc.filter((s) => s.sport === sp && s.date >= m0);
    const sub = { run: () => { const l = month("run"); return l.length ? `${nf1.format(l.reduce((a, s) => a + (s.dist || 0), 0))} km ${T("in", "im")} ${mName}` : T("Pace & distance", "Pace & Distanz"); }, hyrox: () => { const l = month("hyrox"); return l.length ? `${pl(l.length, "session")} ${T("in", "im")} ${mName}` : T("Training & races", "Training & Rennen"); }, fb: () => { const l = month("fb"); return l.length ? `${pl(l.length, "session")} ${T("in", "im")} ${mName}` : T("Training & matches", "Training & Spiele"); }, other: () => { const l = month("other"); return l.length ? `${pl(l.length, "session")} ${T("in", "im")} ${mName}` : T("Bike, tennis …", "Rad, Tennis …"); } };
    const sports = OPT_SPORTS.filter(sportOn).map((k) => navRow("sport", k, esc(sportName(k)), esc(sub[k]()), "", badgeSport(k))).join("");
    return `
      <h1 class="vtitle">Training</h1>
      ${live ? `<button class="notice live" data-action="resume"><span><span class="dot" aria-hidden="true"></span>${esc(T("Workout running", "Training läuft"))} · <span data-clock>${clock(draftSec())}</span></span><span>${esc(T("Resume", "Weiter"))} ›</span></button>`
        : `<button class="addbig" data-action="start"><span aria-hidden="true">+</span>${esc(T("Start workout", "Training starten"))}</button>`}
      <section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("My workouts", "Meine Workouts"))}</h2><span class="label">${esc(T("Plans", "Pläne"))}</span></div>
        ${rows || `<p class="hint" style="padding:6px 0">${esc(T("Build plans like Push, Pull and Legs – when you start one, exercises and sets are already there.", "Bau dir Pläne wie Push, Pull und Beine – beim Start sind Übungen und Sätze schon da."))}</p><div class="btnrow"><button class="btn" data-action="tpl-samples">${esc(T("Load templates", "Vorlagen laden"))}</button></div>`}
        ${db.templates.filter((t) => !t.arch).length > 1 ? `<p class="hint tplhint">${esc(T("Long-press a plan to change the order or archive it. Up next is always the plan after the one you trained last.", "Plan lange drücken: Reihenfolge ändern oder archivieren. Vorgeschlagen wird immer der Plan nach dem zuletzt trainierten."))}</p>` : ""}
        ${arch.length ? `<details class="more archived"><summary>${esc(T(`Archived (${arch.length})`, `Archiviert (${arch.length})`))}</summary>${arch.map(tplRow).join("")}</details>` : ""}
        <div class="addrow2"><button class="addex" data-action="tpl-new">+ ${esc(T("New workout", "Neues Workout"))}</button><button class="addex" data-action="plan-paste">${esc(T("Paste a link", "Link einfügen"))}</button></div>
        ${weekCard()}</section>
      <section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("Skills & sports", "Skills & Sportarten"))}</h2></div>
        ${navRow("nav", "cali", "Calisthenics", skills.length ? `${esc(exName(skills[0].x))}: ${esc(lvName(skills[0].x, skills[0].top))}` : esc(T("Handstand, muscle-up, front lever … with levels", "Handstand, Muscle-up, Front Lever … mit Stufen")), "", badgeSport("cali"))}
        ${sports}
      </section>
      <section class="sec">${navRow("nav", "exlist", esc(T("Exercises", "Übungen")), esc(T("All exercises – add your own, rename, change muscle group", "Alle Übungen – eigene anlegen, umbenennen, Muskelgruppe ändern")), "")}</section>
      ${OPT_SPORTS.some((k) => !sportOn(k)) ? `<p class="hint">${esc(T("Hidden sports can be switched back on under More.", "Ausgeblendete Sportarten kannst du unter „Mehr“ wieder einschalten."))}</p>` : ""}`;
  }

  /* ---------- Fortschritt: strength · body · history · reports in one place ---------- */
  function viewProg() {
    const seg = state.progSeg || "strength";
    const segs = [["strength", T("Strength", "Kraft")], ["body", T("Body", "Körper")], ["history", T("History", "Verlauf")], ["reports", T("Reports", "Berichte")]];
    const nr = newReports("repNoted").length;
    const body = seg === "body" ? viewBody(null, true) : seg === "history" ? viewHistory(null, true) : seg === "reports" ? viewReports(null, true) : viewProgress(null, true);
    return `
      <h1 class="vtitle">${esc(T("Progress", "Fortschritt"))}</h1>
      <div class="seg four progseg" role="tablist" aria-label="${esc(T("Progress", "Fortschritt"))}">${segs.map(([k, t]) => `<button role="tab" data-action="prog-seg" data-arg="${k}" aria-selected="${seg === k}">${esc(t)}${k === "reports" && nr ? `<i class="ndot" aria-label="${esc(T("new", "neu"))}"></i>` : ""}</button>`).join("")}</div>
      ${body}`;
  }

  /* ================= Nutrition ================= */
  const MEAL_TYPES = [["breakfast", "Breakfast", "Frühstück", "Br", "Fr"], ["lunch", "Lunch", "Mittag", "Lu", "Mi"], ["dinner", "Dinner", "Abend", "Di", "Ab"], ["snack", "Snack", "Snack", "Sn", "Sn"]];
  const MEAL_COLORS = { breakfast: "#E7EB71", lunch: "#71EBD0", dinner: "#CB71EB", snack: "#EB719F" };
  const mealTypeName = (k) => { const m = MEAL_TYPES.find((x) => x[0] === k) || MEAL_TYPES[3]; return T(m[1], m[2]); };
  const mealBadge = (k) => { const m = MEAL_TYPES.find((x) => x[0] === k) || MEAL_TYPES[3]; return badge(T(m[3], m[4]), MEAL_COLORS[m[0]]); };
  const guessMealType = () => { const h = new Date().getHours(); return h < 11 ? "breakfast" : h < 15 ? "lunch" : h >= 17 && h < 22 ? "dinner" : "snack"; };
  const foodDay = () => state.foodDay || todayISO();
  const dayMeals = (d) => db.meals.filter((m) => m.date === d).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  const itemName = (it) => { const f = FOOD_BY.get(it.id); return f ? foodName(f) : it.n || ""; };
  const mealSummary = (m) => (m.items || []).map(itemName).filter(Boolean).join(", ") || m.text || "";
  const mealSig = (m) => (m.items || []).map((it) => `${it.id}:${Math.round(it.g)}`).join("|");
  const tplById2 = (id) => db.mealTpls.find((t) => t.id === id) || null;
  const tplsSorted = () => db.mealTpls.slice().sort((a, b) => (b.last || "").localeCompare(a.last || "") || (b.used || 0) - (a.used || 0) || a.name.localeCompare(b.name));
  const pctKcal = (g, k, kcal) => (kcal > 0 ? Math.round((g * k / kcal) * 100) : 0);
  function macroBoxes(t, goals) {
    const box = (lab, g, color, goal, factor) => `<div class="mbox"><span class="label">${esc(lab)}</span><b>${nf0.format(g)} g</b>${hideK() ? "" : `<small>${pctKcal(g, factor, t.kcal)} % kcal</small>`}${goal ? `<small>${esc(T("goal", "Ziel"))} ${goal} g</small>` : ""}${goal ? `<div class="bar"><span style="width:${Math.min(100, (g / goal) * 100).toFixed(1)}%;background:${color}"></span></div>` : `<div class="mbar"><span style="width:${Math.min(100, pctKcal(g, factor, t.kcal))}%;background:${color}"></span></div>`}</div>`;
    return `<div class="macros">${box(T("Protein", "Eiweiß"), t.p, "#71C3EB", goals.p, 4)}${box(T("Fat", "Fett"), t.f, "#EBAD71", 0, 9)}${box(T("Carbs", "Kohlenhydrate"), t.c, "#E7EB71", 0, 4)}</div>`;
  }
  /* one "My meal" line: tap the name to open it, the button logs it in one tap */
  function tplRowHTML(t, mainAction, d) {
    const s = sumMacros(t.items);
    return `<div class="againrow"><button class="main linkish" data-action="${mainAction}" data-arg="${esc(t.id)}"><span class="t1"><span class="star" aria-label="${esc(T("My meal", "Meine Mahlzeit"))}">★</span> ${esc(t.name || T("Untitled", "Ohne Namen"))}</span><span class="t2">${hideK() ? "" : `${nf0.format(s.kcal)} kcal · `}${esc(macroLine(s))} g · ${esc(pl(t.items.length, "item"))}</span></button><button class="btn sm" data-action="mt-add" data-arg="${esc(t.id)}">+ ${esc(dayLabel(d))}</button></div>`;
  }
  /* 2.0 · take over yesterday: per meal type or the whole day, amounts can be changed afterwards */
  function yesterdayHTML(d) {
    const y = addDays(d, -1), L = dayMeals(y); if (!L.length) return "";
    const types = MEAL_TYPES.filter(([k]) => L.some((m) => m.type === k));
    return `<section class="sec yday"><div class="sechead"><h2 class="sectitle">${esc(T("From yesterday", "Von gestern"))}</h2><span class="label">${esc(pl(L.length, "meal"))}</span></div>
      <div class="chipline">${types.map(([k]) => `<button class="fchip" data-action="yday-copy" data-arg="${k}">+ ${esc(mealTypeName(k))}</button>`).join("")}<button class="fchip" data-action="yday-copy" data-arg="all">+ ${esc(T("Whole day", "Ganzer Tag"))}</button></div></section>`;
  }
  function viewFood() {
    const d = foodDay(), meals = dayMeals(d), t = mealsTot(meals), g = goalsNow();
    const n = state.fRange === "30d" ? 30 : 14, days = Array.from({ length: n }, (_, k) => addDays(todayISO(), k - (n - 1)));
    const hk = !!db.settings.hideKcal, m = hk ? "p" : state.fMetric, vals = days.map((x) => mealsTot(dayMeals(x))[m === "kcal" ? "kcal" : "p"]);
    const logged = vals.filter((v) => v > 0), avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : 0;
    const fmt = (v) => (m === "kcal" ? `${nf0.format(v)} kcal` : `${nf0.format(v)} g`);
    const goal = m === "kcal" ? +g.kcal || 0 : +g.p || 0;
    const chart = db.meals.length ? chartBlock("chFood", {
      bars: true, points: vals.map((v) => ({ value: v })), ticks: days.map((x, i) => ({ i, text: LANG === "de" ? `${isoDate(x).getDate()}.${isoDate(x).getMonth() + 1}.` : `${isoDate(x).getDate()}/${isoDate(x).getMonth() + 1}` })),
      color: m === "kcal" ? "var(--pos)" : "#71C3EB", minStep: m === "kcal" ? 250 : 10, limit: goal || 0, limitLabel: T("Goal", "Ziel"), limitFmt: fmt, yfmt: (v) => nf0.format(v), aria: T("Per day", "Pro Tag")
    }, {
      label: `${m === "kcal" ? T("Calories", "Kalorien") : T("Protein", "Eiweiß")} ${T("per day", "pro Tag")} · Ø`, base: { v: fmt(avg), sub: esc(T(`average of ${logged.length} logged days`, `Schnitt aus ${logged.length} erfassten Tagen`)) },
      at: (i) => ({ v: fmt(vals[i]), sub: esc(dateFmt.format(isoDate(days[i]))) })
    }, `<span><i style="border-color:${m === "kcal" ? "var(--pos)" : "#71C3EB"};border-top-width:6px"></i>${esc(m === "kcal" ? "kcal" : T("Protein (g)", "Eiweiß (g)"))} ${esc(T("per day", "pro Tag"))}</span>${goal ? `<span><i style="border-color:var(--accent);border-top-style:dashed"></i>${esc(T("Goal", "Ziel"))}</span>` : ""}`) : "";
    const rows = MEAL_TYPES.map(([k]) => meals.filter((x) => x.type === k)).flat().map((x) => {
      const s = sumMacros(x.items);
      return `<button class="row" data-action="meal" data-arg="${esc(x.id)}">${mealBadge(x.type)}<span class="main"><span class="t1 t1f"><span class="tx">${esc(x.name || mealSummary(x))}</span>${x.example ? `<span class="tag">${esc(T("Sample", "Beispiel"))}</span>` : ""}</span><span class="t2">${esc(mealTypeName(x.type))}${x.time ? ` · ${esc(x.time)}` : ""} · ${esc(macroLine(s))} g</span></span><span class="val">${db.settings.hideKcal ? `${nf0.format(s.p)}<small>g E</small>` : `${nf0.format(s.kcal)}<small>kcal</small>`}</span><span class="chev" aria-hidden="true">›</span></button>`;
    }).join("");
    // Quick add: up to 5 of My meals, then up to 3 recent meals that aren't a My meal – one tap each
    const slot = guessMealType(), bySlot = (L, typ) => L.map((x, k) => ({ x, k })).sort((p, q) => (typ(q.x) === slot) - (typ(p.x) === slot) || p.k - q.k).map((o) => o.x);
    const tpls = bySlot(tplsSorted(), (x) => x.type), tplRows = tpls.slice(0, 5).map((x) => tplRowHTML(x, "mt-use", d)).join("");
    const seen = new Set(), recent = [];
    for (const x of db.meals.slice().sort((a, b) => (b.date + (b.time || "")).localeCompare(a.date + (a.time || "")))) {
      if (x.tpl && tplById2(x.tpl)) continue;
      const k = mealSig(x); if (!k || seen.has(k)) continue; seen.add(k); recent.push(x); if (recent.length >= 6) break;
    }
    recent.splice(0, recent.length, ...bySlot(recent, (x) => x.type).slice(0, 3));
    const again = recent.map((x) => `<div class="againrow"><span class="main"><span class="t1">${esc(x.name || mealSummary(x))}</span><span class="t2">${esc(T("recent", "zuletzt"))} ${esc(rel(x.date))} · ${esc(enTxt(sumMacros(x.items)))}${hideK() ? "" : ` · ${esc(macroLine(sumMacros(x.items)))} g`}</span></span><button class="btn sm" data-action="meal-again" data-arg="${esc(x.id)}">+ ${esc(dayLabel(d))}</button></div>`).join("");
    const quick = `<section class="sec quick"><div class="sechead"><h2 class="sectitle">${esc(T("Quick add", "Schnell eintragen"))}</h2><span class="label">${esc(T("One tap", "Ein Tipp"))}</span></div>
      ${tplRows}${again}
      ${tplRows || again ? "" : `<p class="hint" style="padding:4px 0 8px">${esc(T("Meals you eat often show up here – save one in the meal editor with “★ Save as My meal”, e.g. your porridge.", "Hier erscheinen Mahlzeiten, die du oft isst – im Mahlzeit-Editor mit „★ Als meine Mahlzeit speichern“ ablegen, z. B. dein Porridge."))}</p>`}
      <button class="linkbtn quicklink" data-action="nav" data-arg="mymeals">${esc(tpls.length ? T(`Manage my meals${tpls.length > 5 ? ` (${tpls.length})` : ""}`, `Meine Mahlzeiten verwalten${tpls.length > 5 ? ` (${tpls.length})` : ""}`) : T("Create a My meal", "Meine Mahlzeit anlegen"))} ›</button></section>`;
    const isToday = d === todayISO();
    return `
      ${backBar()}
      <h1 class="vtitle">${esc(T("Nutrition", "Ernährung"))}</h1>
      <div class="daynav"><button class="mbtn" data-action="food-day" data-arg="-1" aria-label="${esc(T("Previous day", "Vorheriger Tag"))}">‹</button><b>${esc(dayLabel(d))}${isToday ? "" : ` · ${esc(dateFmt.format(isoDate(d)))}`}</b><button class="mbtn" data-action="food-day" data-arg="1"${isToday ? " disabled" : ""} aria-label="${esc(T("Next day", "Nächster Tag"))}">›</button></div>
      ${hk ? `<section class="hero"><span class="label">${esc(T("Protein", "Eiweiß"))} · ${esc(dayLabel(d))}</span><div class="heroval">${heroHTML(`${nf0.format(t.p)} g`)}</div><div class="herosub">${esc(g.p ? T(`of ${g.p} g goal`, `von ${g.p} g Ziel`) : pl(meals.length, "meal"))}</div>${g.p ? `<div class="bar"><span style="width:${Math.min(100, (t.p / g.p) * 100).toFixed(1)}%;background:#71C3EB"></span></div>` : ""}</section>`
        : `<section class="hero">
        <span class="label">${esc(T("Calories", "Kalorien"))} · ${esc(dayLabel(d))}</span>
        <div class="heroval">${heroHTML(`${nf0.format(t.kcal)} kcal`)}</div>
        <div class="herosub">${g.kcal ? esc(t.kcal > g.kcal ? T(`${nf0.format(t.kcal - g.kcal)} kcal over the goal of ${nf0.format(g.kcal)}`, `${nf0.format(t.kcal - g.kcal)} kcal über dem Ziel von ${nf0.format(g.kcal)}`) : T(`of ${nf0.format(g.kcal)} kcal goal · ${nf0.format(g.kcal - t.kcal)} left`, `von ${nf0.format(g.kcal)} kcal Ziel · noch ${nf0.format(g.kcal - t.kcal)}`)) : esc(pl(meals.length, "meal"))}</div>
        ${g.kcal ? `<div class="bar"><span style="width:${Math.min(100, (t.kcal / g.kcal) * 100).toFixed(1)}%;background:${t.kcal > g.kcal ? "var(--muted)" : "var(--pos)"}"></span></div>` : ""}
      </section>`}
      ${kGoalPromptHTML()}
      ${macroBoxes(t, g)}
      ${(() => { const ex = extrasOf(meals.flatMap((x) => x.items)); return ex.n ? `<p class="hint xline">${esc(extrasLine(ex))} <span>· ${esc(T("only foods with these values", "nur Lebensmittel mit Angaben"))}</span></p>` : ""; })()}
      <div class="addrow"><button class="addbig" data-action="meal-new"><span aria-hidden="true">+</span>${esc(T("Add meal", "Mahlzeit eintragen"))}</button><button class="addbig alt scanbig" data-action="scan-meal" aria-label="${esc(T("Scan a barcode into a new meal", "Barcode in eine neue Mahlzeit scannen"))}">${ICON_SCAN}<b>${esc(T("Scan", "Scannen"))}</b></button></div>
      <section class="sec">${rows || `<p class="hint" style="padding:6px 0">${esc(T("Nothing logged for this day yet.", "Für diesen Tag ist noch nichts eingetragen."))}</p>`}
        ${meals.length && d <= todayISO() ? `<button class="daydone${db.settings.dayDone[d] ? " on" : ""}" data-action="day-done" data-arg="${d}" aria-pressed="${!!db.settings.dayDone[d]}"><span class="checkc${db.settings.dayDone[d] ? " on" : ""}" aria-hidden="true">${db.settings.dayDone[d] ? "✓" : ""}</span><span>${esc(T("Day complete – everything logged", "Tag vollständig – alles eingetragen"))}<small>${esc(hideK() ? T("counts towards your averages", "zählt für deine Durchschnittswerte") : T("makes the calorie estimate more accurate", "macht die Kalorienschätzung genauer"))}</small></span></button>` : ""}
      </section>
      ${yesterdayHTML(d)}
      ${quick}
      <section class="sec">${navRow("food-new", "", esc(T("Add your own food", "Eigenes Lebensmittel anlegen")), esc(T(`${hideK() ? "Protein" : "Calories, protein"}, fat, carbs, sugar … from the pack${db.foods.length ? ` · ${db.foods.length} saved` : ""}`, `${hideK() ? "Eiweiß" : "Kalorien, Eiweiß"}, Fett, KH, Zucker … von der Packung${db.foods.length ? ` · ${db.foods.length} gespeichert` : ""}`)))}${navRow("nav", "foods", esc(T("Foods", "Lebensmittel")), esc(T(`${FOODS.length} foods built in + search Open Food Facts`, `${FOODS.length} Lebensmittel eingebaut + Suche in Open Food Facts`)))}${navRow("goals", "", esc(T("Daily goals", "Tagesziele")), g.kcal || g.p ? esc(`${g.kcal ? `${nf0.format(g.kcal)} kcal` : ""}${g.kcal && g.p ? " · " : ""}${g.p ? `${g.p} g ${T("protein", "Eiweiß")}` : ""}`) : esc(T("Not set – under More", "Nicht gesetzt – unter Mehr")))}</section>
      ${chart ? `<details class="fhist" id="fHist"${state.fOpen ? " open" : ""}><summary>${esc(T("History 14/30 days", "Verlauf 14/30 Tage"))}</summary><div class="ctlrow">${pills("f-metric", m, [["kcal", "kcal"], ["p", T("Protein", "Eiweiß")]], T("Metric", "Kennzahl"))}${rangePills("f-range", state.fRange, ["14d", "30d"])}</div>${chart}</details>` : ""}
      <p class="hint">${esc(T("Values are typical averages per 100 g. For exact numbers, add the product from its pack or from Open Food Facts under Foods.", "Die Werte sind typische Durchschnittswerte pro 100 g. Für exakte Zahlen das Produkt von der Packung oder aus Open Food Facts unter Lebensmittel anlegen."))}</p>`;
  }

  /* ---------- My meals (saved meals to log again) ---------- */
  function viewMyMeals() {
    const d = foodDay(), list = db.mealTpls.slice().sort((a, b) => a.name.localeCompare(b.name, LANG));
    return `
      ${backBar()}
      <h1 class="vtitle">${esc(T("My meals", "Meine Mahlzeiten"))}</h1>
      <p class="meta">${esc(T("Meals you eat often. Add them to any day with one tap – or open one to change the amounts first.", "Mahlzeiten, die du oft isst. Mit einem Tipp an jedem Tag eintragen – oder öffnen und vorher die Mengen anpassen."))}</p>
      <button class="addbig sm" data-action="mt-new"><span aria-hidden="true">+</span>${esc(T("New my meal", "Neue Mahlzeit anlegen"))}</button>
      ${list.length ? `<section class="sec"><div class="sechead"><h2 class="sectitle">${esc(pl(list.length, "meal"))}</h2><span class="label">${esc(T("Tap to edit", "Antippen zum Bearbeiten"))}</span></div>${list.map((t) => tplRowHTML(t, "mt-edit", d)).join("")}</section>`
        : emptyBox(T("No saved meals yet", "Noch keine gespeicherten Mahlzeiten"), esc(T("Create one here, or save a logged meal with “★ Save as My meal”.", "Lege hier eine an oder speichere eine eingetragene Mahlzeit mit „★ Als meine Mahlzeit speichern“.")))}`;
  }

  /* ---------- Meal editor ----------
     mealDraft.items = foods already in the list (amount + unit adjustable, q0 = amount at portion ×1),
     mealDraft.text  = what's still in the text box – parsed live and shown below the list, taken over on the first change or on save. */
  let mealDraft = null;
  /* what a meal looks like when it's opened – to notice unsaved changes */
  const mealSigOf = (d) => JSON.stringify([d.type, d.name, d.date, d.time, d.fx, d.items.map((it) => [it.id, it.g, it.unit, it.qty])]);
  const markMeal = () => { if (mealDraft) mealDraft.sig = mealSigOf(mealDraft); };
  const mealChanged = () => !!mealDraft && (mealDraft.text.trim() !== "" || mealSigOf(mealDraft) !== mealDraft.sig);
  const FX = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];
  const dItem = (it) => { const c = calcItem(cloneItem(it)); c.q0 = c.qty; return c; };
  function blankDraft(mode, extra) { return { mode, id: newId(), edit: false, date: foodDay(), time: nowTime(), type: guessMealType(), name: "", tpl: null, items: [], fx: 1, text: "", ov: {}, ...(extra || {}) }; }
  function openMeal(id) {
    const m = id && db.meals.find((x) => x.id === id);
    mealDraft = m ? { mode: "meal", id: m.id, edit: true, date: m.date, time: m.time || "", type: m.type, name: m.name || "", tpl: m.tpl || null, items: m.items.map(dItem), fx: 1, text: "", ov: {}, example: !!m.example }
      : blankDraft("meal");
    markMeal();
    go("meal");
    if (!m) setTimeout(() => { const ta = $("mealText"); if (ta && !scanOpen()) ta.focus(); }, 80);
  }
  function openTplMeal(id, asLog) {
    const t = tplById2(id); if (!t) return;
    mealDraft = asLog ? blankDraft("meal", { type: t.type || guessMealType(), name: t.name, tpl: t.id, items: t.items.map(dItem) })
      : { ...blankDraft("tpl"), id: t.id, edit: true, type: t.type || "snack", name: t.name, items: t.items.map(dItem) };
    markMeal();
    go("meal");
  }
  function newTplMeal() { mealDraft = blankDraft("tpl"); markMeal(); go("meal"); setTimeout(() => { const n = $("mealName"); if (n) n.focus(); }, 80); }
  let pendCache = { k: "", v: [] };
  function pendParse() {
    const d = mealDraft; if (!d || !d.text.trim()) return [];
    const k = `${ver}|${d.text}|${JSON.stringify(d.ov)}`;
    if (pendCache.k !== k) pendCache = { k, v: parseMeal(d.text, d.ov).map((r) => (r.food ? Object.assign(r, { item: Object.assign(itemFromParse(r), r.guess ? { gs: 1 } : {}, r.warn ? { wn: 1 } : {}) }) : r)) };
    return pendCache.v;
  }
  /* move recognised lines from the text box into the list; returns pending index → list index */
  function commitPending() {
    const d = mealDraft, map = {}; if (!d) return map;
    const pend = pendParse(); if (!pend.length) return map;
    const keep = [];
    pend.forEach((r, i) => { if (r.food) { const it = cloneItem(r.item); it.q0 = it.qty / d.fx; map[i] = d.items.length; d.items.push(it); } else keep.push(r.raw); });
    d.text = keep.join("\n");
    return map;
  }
  /* "c3" = list item 3, "p1" = pending line 1 (taken over first) → list index or null */
  function itemIdx(key) {
    const d = mealDraft; if (!d || !key) return null;
    const i = +key.slice(1);
    if (key[0] === "c") return d.items[i] ? i : null;
    const r = pendParse()[i]; if (!r || !r.food) return null;
    const map = commitPending(); return map[i] != null ? map[i] : null;
  }
  const allItems = () => (mealDraft ? mealDraft.items.concat(pendParse().filter((r) => r.food).map((r) => r.item)) : []);
  const unitLabel = (u, w) => (isMass(u) ? u : `${unitTxt(u, 1)} (${nf0.format(w)} g)`);
  const itemSub = (it) => `${isMass(it.unit) ? "" : `${nf0.format(it.g)} g · `}${macroLine1(it)} g`;
  function itemRowHTML(it, key) {
    const tags = `${it.gs ? `<span class="tag attn">?</span>` : ""}${it.wn ? `<span class="tag attn">≈</span>` : ""}`;
    return `<div class="irow">
      <button class="iname" data-action="mi-pick" data-arg="${key}"><span class="t1">${esc(itemName(it))}${tags}</span><span class="t2" id="im-${key}">${esc(itemSub(it))}</span></button>
      <span class="ival" id="ik-${key}">${db.settings.hideKcal ? `${nf0.format(it.p)}<small>g E</small>` : `${nf0.format(it.kcal)}<small>kcal</small>`}</span>
      <div class="iamt"><button class="mbtn" data-action="mi-step" data-arg="${key}:-1" aria-label="${esc(T("Less", "Weniger"))}">−</button><input class="iqty" id="iq-${key}" data-k="${key}" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(fmtIn(it.qty))}" aria-label="${esc(T("Amount", "Menge"))}"><select class="iunit" data-k="${key}" aria-label="${esc(T("Unit", "Einheit"))}">${itemUnits(it).map(([u, w]) => `<option value="${u}"${u === it.unit ? " selected" : ""}>${esc(unitLabel(u, w))}</option>`).join("")}</select><button class="mbtn" data-action="mi-step" data-arg="${key}:1" aria-label="${esc(T("More", "Mehr"))}">+</button></div>
      <button class="ix" data-action="mi-del" data-arg="${key}" aria-label="${esc(T("Remove", "Entfernen"))}">×</button>
    </div>`;
  }
  /* "Did you mean …" – up to three close foods as chips; one tap takes it */
  function sugHTML(r, i) {
    const list = suggestFoods(r.name || r.raw, 3); if (!list.length) return "";
    return `<div class="sugrow"><span class="label">${esc(T("Did you mean", "Meintest du"))}</span>${list.map((x) => `<button type="button" class="sugchip" data-action="mi-sug" data-arg="p${i}:${esc(x.id)}">${esc(foodName(x))}</button>`).join("")}</div>`;
  }
  function mealListHTML() {
    const d = mealDraft, pend = pendParse();
    const rows = d.items.map((it, i) => itemRowHTML(it, "c" + i)).concat(pend.map((r, i) => (r.food ? itemRowHTML(r.item, "p" + i) + (r.without ? `<p class="ileft">${esc(r.without.map((w) => T(`without ${w}`, `ohne ${w}`)).join(" · "))}</p>` : "") + (r.left ? `<p class="ileft">${esc(T(`Not counted: ${r.left.join(", ")}`, `Nicht berücksichtigt: ${r.left.join(", ")}`))}</p>` : "")
      : r.note ? `<p class="ileft">${esc(r.without.map((w) => T(`without ${w}`, `ohne ${w}`)).join(" · "))}</p>` : `<div class="row mrow nf"><span class="main"><span class="t1">„${esc(r.raw)}"</span><span class="t2">${esc(T("Not found – pick a food or add your own", "Nicht gefunden – Lebensmittel wählen oder eigenes anlegen"))}</span></span><span class="btnrow" style="flex-wrap:nowrap"><button class="btn sm" data-action="mi-pick" data-arg="p${i}">${esc(T("Pick", "Wählen"))}</button><button class="btn sm" data-action="mi-new" data-arg="p${i}">${esc(T("New", "Neu"))}</button></span></div>${sugHTML(r, i)}`)));
    return rows.join("") || `<p class="hint" style="padding:8px 0">${esc(T("Your ingredients appear here with grams, protein, fat and carbs as you type – then change any amount with − / +.", "Hier erscheinen beim Tippen deine Zutaten mit Gramm, Eiweiß, Fett und Kohlenhydraten – danach jede Menge mit − / + anpassen."))}</p>`;
  }
  function portionHTML() {
    const d = mealDraft; if (!d || !allItems().length) return "";
    // − / + jump through the usual steps, the field takes any factor (1,15 · 0,8 · 2,3 …)
    return `<div class="portion"><span class="main"><span class="label">${esc(T("Portion", "Portion"))}</span><span class="hint">${esc(T("scales all amounts – type any factor", "ändert alle Mengen – beliebiger Faktor"))}</span></span><span class="pv"><button class="mbtn" data-action="m-fx" data-arg="-1"${d.fx <= FX[0] ? " disabled" : ""} aria-label="${esc(T("Smaller portion", "Kleinere Portion"))}">−</button><label class="fxwrap"><span aria-hidden="true">×</span><input id="mFxIn" class="fxin" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(fmtIn(d.fx))}" aria-label="${esc(T("Portion factor", "Portionsfaktor"))}"></label><button class="mbtn" data-action="m-fx" data-arg="1"${d.fx >= FX[FX.length - 1] ? " disabled" : ""} aria-label="${esc(T("Bigger portion", "Größere Portion"))}">+</button></span></div>`;
  }
  function mealTotalsHTML() {
    const all = allItems(), t = sumMacros(all), miss = pendParse().filter((x) => !x.food).length, ex = extrasOf(all);
    return `<div class="mtotal"><div><span class="label">${esc(T("Total", "Gesamt"))}</span><b>${db.settings.hideKcal ? `${nf0.format(t.p)} <small>g ${esc(T("protein", "Eiweiß"))}</small>` : `${nf0.format(t.kcal)} <small>kcal</small>`}</b></div>${macroBoxes(t, { p: 0 })}${ex.n ? `<p class="hint xline">${esc(extrasLine(ex))} <span>· ${esc(T(`from ${ex.n} of ${all.length} foods with these values`, `aus ${ex.n} von ${all.length} Zutaten mit Angaben`))}</span></p>` : ""}${miss ? `<p class="err" style="margin:0">${esc(T(`${miss} not recognised – not counted`, `${miss} nicht erkannt – nicht mitgezählt`))}</p>` : ""}</div>`;
  }
  const textLabel = () => (mealDraft && mealDraft.items.length ? T("Add more", "Weitere Zutaten") : T("What did you eat?", "Was hast du gegessen?"));
  function refreshMeal() {
    const d = mealDraft; if (!d) return;
    const L = $("mealList"), P = $("mealPortion"), S = $("mealTotals"), ta = $("mealText"), lab = $("mealTextLab");
    if (L) L.innerHTML = mealListHTML();
    if (P) P.innerHTML = portionHTML();
    if (S) S.innerHTML = mealTotalsHTML();
    if (ta && ta.value !== d.text) { ta.value = d.text; ta.classList.toggle("sm", d.items.length > 0); ta.rows = d.items.length ? 2 : 4; if (d.items.length) ta.placeholder = T("e.g. 1 tsp honey, 10 g chia seeds", "z. B. 1 TL Honig, 10 g Chiasamen"); }
    if (lab) lab.textContent = textLabel();
  }
  /* only the numbers of one row + the totals – keeps the keyboard open while typing an amount */
  function refreshItemRow(key, it) {
    const a = $("im-" + key), b = $("ik-" + key), S = $("mealTotals");
    if (a) a.textContent = itemSub(it);
    if (b) b.innerHTML = hideK() ? `${nf0.format(it.p)}<small>g E</small>` : `${nf0.format(it.kcal)}<small>kcal</small>`;
    if (S) S.innerHTML = mealTotalsHTML();
  }
  function setFx(dir) {
    const d = mealDraft; if (!d) return;
    commitPending();
    // from any factor to the next usual step below / above it
    const k = dir > 0 ? FX.find((v) => v > d.fx + 1e-9) : FX.slice().reverse().find((v) => v < d.fx - 1e-9);
    if (k == null) return;
    d.fx = k;
    d.items.forEach((it) => setItemQty(it, it.q0 * d.fx));
    refreshMeal();
  }
  /* a typed factor: amounts follow while typing, the field keeps the keyboard */
  function typeFx(v) {
    const d = mealDraft; if (!d || !(v > 0) || v > 20) return;
    commitPending();
    d.fx = Math.round(v * 1000) / 1000;
    d.items.forEach((it) => setItemQty(it, it.q0 * d.fx));
    const L = $("mealList"), S = $("mealTotals"), ta = $("mealText");
    if (L) L.innerHTML = mealListHTML();
    if (S) S.innerHTML = mealTotalsHTML();
    if (ta && ta.value !== d.text) ta.value = d.text;
    document.querySelectorAll('[data-action="m-fx"]').forEach((b) => { b.disabled = +b.dataset.arg < 0 ? d.fx <= FX[0] : d.fx >= FX[FX.length - 1]; });
  }
  const touchItem = (it) => { it.q0 = it.qty / mealDraft.fx; delete it.wn; return it; };
  function viewMeal() {
    const d = mealDraft;
    if (!d) return `${backBar()}${emptyBox(T("No meal open", "Keine Mahlzeit offen"), "")}`;
    const tpl = d.mode === "tpl", armed = state.armed === "meal-del", linked = !tpl && d.tpl ? tplById2(d.tpl) : null;
    const title = tpl ? (d.edit ? T("Edit my meal", "Meine Mahlzeit bearbeiten") : T("New my meal", "Neue Mahlzeit anlegen")) : d.edit ? T("Edit meal", "Mahlzeit bearbeiten") : T("Add meal", "Mahlzeit eintragen");
    const nameField = `<div class="field"><label class="label" for="mealName">${esc(tpl ? T("Name", "Name") : T("Name (optional)", "Name (optional)"))}</label><input id="mealName" maxlength="40" autocomplete="off" value="${esc(d.name)}" placeholder="${esc(T("e.g. Porridge, Post-workout shake", "z. B. Porridge, Shake nach dem Training"))}"></div>`;
    return `
      ${backBar()}
      <h1 class="vtitle">${esc(title)}</h1>
      ${tpl ? `<p class="meta">${esc(T("Saved under My meals – add it to any day with one tap.", "Wird unter Meine Mahlzeiten gespeichert – mit einem Tipp an jedem Tag eintragen."))}</p>${nameField}` : ""}
      <div class="seg four" role="group" aria-label="${esc(T("Meal", "Mahlzeit"))}">${MEAL_TYPES.map(([k]) => `<button data-action="meal-type" data-arg="${k}" aria-pressed="${d.type === k}">${esc(mealTypeName(k))}</button>`).join("")}</div>
      <div class="field"><label class="label" for="mealText" id="mealTextLab">${esc(textLabel())}</label>
        <textarea id="mealText" class="mealtext${d.items.length ? " sm" : ""}" rows="${d.items.length ? 2 : 4}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(d.items.length ? T("e.g. 1 tsp honey, 10 g chia seeds", "z. B. 1 TL Honig, 10 g Chiasamen") : T("80 g oats, 30 g almonds, 150 ml milk, 1 banana\n2 slices of bread, 1 tbsp butter", "80 g Haferflocken, 30 g Mandeln, 150 ml Milch, 1 Banane\n2 Scheiben Brot, 1 EL Butter"))}">${esc(d.text)}</textarea>
        <span class="hint">${esc(T("One per line or separated by commas. Amounts: g, ml, pcs, slices, tbsp, tsp, glass, cup, handful, can, serving, half … – also in German.", "Eins pro Zeile oder mit Komma getrennt. Mengen: g, ml, Stk, Scheiben, EL, TL, Glas, Tasse, Handvoll, Dose, Portion, halbe … – auch auf Englisch."))}</span></div>
      <section class="sec ilist" id="mealList">${mealListHTML()}</section>
      <div class="linkrow"><button class="linkbtn" data-action="food-new-meal">+ ${esc(T("Add your own food (from the pack)", "Eigenes Lebensmittel anlegen (von der Packung)"))}</button><button class="linkbtn scanlink" data-action="scan" data-arg="meal">${ICON_SCAN}${esc(T("Scan barcode", "Barcode scannen"))}</button></div>
      <details class="qkcal"><summary>${esc(hideK() ? T("Only protein (eating out)", "Nur Eiweiß eintragen (Restaurant)") : T("Only calories & protein (eating out)", "Nur kcal & Eiweiß eintragen (Restaurant)"))}</summary>
        <div class="qkrow"><label class="field"><span class="hint">${esc(T("What", "Was"))}</span><input id="qkName" autocomplete="off" placeholder="${esc(T("e.g. Pizza at Luigi's", "z. B. Pizza beim Italiener"))}"></label>
        ${hideK() ? "" : `<label class="field"><span class="hint">kcal</span><input id="qkKcal" inputmode="numeric" autocomplete="off"></label>`}<label class="field"><span class="hint">${esc(T("Protein g", "Eiweiß g"))}</span><input id="qkP" inputmode="decimal" autocomplete="off"></label></div>
        <button type="button" class="btn" data-action="meal-quickkcal">${esc(T("Add", "Hinzufügen"))}</button></details>
      <div id="mealPortion">${portionHTML()}</div>
      <section id="mealTotals">${mealTotalsHTML()}</section>
      ${tpl ? "" : `${nameField}<div class="two"><div class="field"><label class="label" for="mealDate">${esc(T("Date", "Datum"))}</label><input type="date" id="mealDate" value="${esc(d.date)}" max="${todayISO()}"></div><div class="field"><label class="label" for="mealTime">${esc(T("Time", "Uhrzeit"))}</label><input type="time" id="mealTime" value="${esc(d.time)}"></div></div>`}
      <div class="btnrow"><button class="btn primary grow1" data-action="meal-save">${esc(tpl ? T("Save my meal", "Mahlzeit speichern") : T("Save meal", "Mahlzeit speichern"))}</button>${d.edit ? `<button class="btn danger${armed ? " armed" : ""}" data-action="meal-del">${esc(armed ? T("Really delete?", "Wirklich löschen?") : T("Delete", "Löschen"))}</button>` : ""}</div>
      ${tpl ? "" : `<button class="btn star" data-action="meal-tpl">★ ${esc(linked ? T(`Update “${linked.name}” in My meals`, `„${linked.name}“ in Meine Mahlzeiten aktualisieren`) : T("Save as My meal", "Als meine Mahlzeit speichern"))}</button>`}
      <p class="hint">${esc(T("Change amounts with − / + or type them in, switch between grams and pieces, slices, tbsp … with the unit. Tap a food to swap it. “?” = best guess, please check. “≈” = weight per piece estimated.", "Mengen mit − / + ändern oder eintippen, über die Einheit zwischen Gramm und Stück, Scheiben, EL … wechseln. Tippe auf ein Lebensmittel, um es zu tauschen. „?\" = beste Vermutung, bitte prüfen. „≈\" = Stückgewicht geschätzt."))}</p>`;
  }
  const cleanItem = (it) => { const c = { ...it }; delete c.q0; delete c.gs; delete c.wn; return calcItem(c); };
  function saveMeal() {
    const d = mealDraft; if (!d) return;
    commitPending();
    const items = d.items.filter((it) => it.g > 0).map(cleanItem);
    if (!items.length) { refreshMeal(); toast(T("Add at least one food", "Mindestens ein Lebensmittel eintragen")); return; }
    const kc = enTxt(sumMacros(items)), name = d.name.trim().replace(/\s+/g, " ");
    if (d.mode === "tpl") {
      if (!name) { refreshMeal(); toast(T("Give it a name", "Gib ihr einen Namen")); const n = $("mealName"); if (n) n.focus(); return; }
      const t = tplById2(d.id), rec = { ...(t || { id: d.id, created: todayISO(), used: 0 }), name, type: d.type, items };
      db.mealTpls = db.mealTpls.filter((x) => x.id !== rec.id).concat(rec);
      persist(); mealDraft = null; state.stack.pop(); render(); window.scrollTo(0, 0);
      toast(T(`“${name}” saved · ${kc}`, `„${name}“ gespeichert · ${kc}`));
      return;
    }
    const meal = { id: d.id, date: d.date || todayISO(), time: d.time || "", type: d.type, ...(name ? { name } : {}), ...(d.tpl && tplById2(d.tpl) ? { tpl: d.tpl } : {}), items, ...(d.example ? { example: true } : {}) };
    if (!d.edit && meal.tpl) { const t = tplById2(meal.tpl); t.used = (t.used || 0) + 1; if ((t.last || "") < meal.date) t.last = meal.date; }
    db.meals = db.meals.filter((x) => x.id !== meal.id).concat(meal);
    state.foodDay = meal.date === todayISO() ? null : meal.date;
    persist(); mealDraft = null; state.stack.pop(); render(); window.scrollTo(0, 0);
    toast(T(`Saved · ${kc}`, `Gespeichert · ${kc}`));
  }
  /* "★ Save as My meal" from the meal editor (same name → that one gets updated) */
  function saveDraftAsTpl() {
    const d = mealDraft; if (!d) return;
    commitPending();
    const items = d.items.filter((it) => it.g > 0).map(cleanItem), name = d.name.trim().replace(/\s+/g, " ");
    if (!items.length) { refreshMeal(); toast(T("Add at least one food", "Mindestens ein Lebensmittel eintragen")); return; }
    if (!name) { refreshMeal(); toast(T("Give the meal a name first", "Gib der Mahlzeit zuerst einen Namen")); const n = $("mealName"); if (n) { n.focus(); n.scrollIntoView({ block: "center", behavior: "smooth" }); } return; }
    let t = (d.tpl && tplById2(d.tpl)) || db.mealTpls.find((x) => fold(x.name) === fold(name));
    const upd = !!t;
    if (t) Object.assign(t, { name, type: d.type, items }); else { t = { id: newId(), name, type: d.type, items, created: todayISO(), used: 0 }; db.mealTpls.push(t); }
    d.tpl = t.id; d.name = name;
    persist(); render();
    toast(upd ? T(`“${name}” updated in My meals`, `„${name}“ in Meine Mahlzeiten aktualisiert`) : T(`“${name}” saved to My meals`, `„${name}“ in Meine Mahlzeiten gespeichert`));
  }
  function logTpl(id) {
    const t = tplById2(id); if (!t) return;
    const date = foodDay(), prev = { used: t.used, last: t.last };
    const m = { id: newId(), date, time: date === todayISO() ? nowTime() : "", type: t.type || guessMealType(), name: t.name, tpl: t.id, items: t.items.map((it) => calcItem({ ...it })) };
    db.meals.push(m); t.used = (t.used || 0) + 1; if ((t.last || "") < date) t.last = date;
    persist(); render();
    toast(T(`${t.name} added · ${enTxt(sumMacros(m.items))}`, `${t.name} eingetragen · ${enTxt(sumMacros(m.items))}`), { label: T("Undo", "Rückgängig"), fn: () => { db.meals = db.meals.filter((x) => x.id !== m.id); Object.assign(t, prev); persist(); render(); } });
  }

  /* ---------- Open Food Facts: millions of packed products, searched only when you tap the button ---------- */
  const OFF_FIELDS = "code,product_name,product_name_de,product_name_en,brands,quantity,serving_quantity,nutriments";
  let offState = null, offLast = 0;
  const offCache = new Map();
  function offFood(p) {
    const n = (p && p.nutriments) || {}, num = (k) => { const v = parseFloat(n[k]); return Number.isFinite(v) && v >= 0 ? v : null; };
    const pr = num("proteins_100g"), f = num("fat_100g"), c = num("carbohydrates_100g");
    let kcal = num("energy-kcal_100g");
    if (kcal == null) { const kj = num("energy-kj_100g") ?? num("energy_100g"); if (kj != null) kcal = kj / 4.184; }
    if (pr == null || f == null || c == null || pr + f + c > 101) return null;
    const nm = String((LANG === "de" ? p.product_name_de || p.product_name : p.product_name_en || p.product_name) || p.product_name_de || p.product_name_en || "").replace(/\s+/g, " ").trim();
    if (!nm) return null;
    const sq = parseFloat(p.serving_quantity), qty = String(p.quantity || "").trim(), pk = /^(\d+(?:[.,]\d+)?)\s*(g|ml)$/i.exec(qty);
    const opt = (k) => { const v = num(k); return v != null && v <= 100 ? r1(v) : null; };
    return { code: String(p.code || ""), name: nm, brand: String(p.brands || "").split(",")[0].trim(), qty, kcal: kcal != null ? Math.round(kcal) : 0, p: r1(pr), f: r1(f), c: r1(c), pc: sq > 0 && sq < 2000 ? r1(sq) : 0,
      pack: pk ? parseFloat(pk[1].replace(",", ".")) : 0, liq: pk ? pk[2].toLowerCase() === "ml" : false, sf: opt("saturated-fat_100g"), su: opt("sugars_100g"), fi: opt("fiber_100g"), sa: opt("salt_100g") };
  }
  async function offSearch(q) {
    const key = fold(q); if (offCache.has(key)) return offCache.get(key);
    const wait = offLast + 3000 - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    offLast = Date.now();
    const code = q.replace(/[\s-]/g, ""), bar = /^\d{8,14}$/.test(code);
    const url = bar ? `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`
      : `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&sort_by=unique_scans_n&page_size=30&fields=${OFF_FIELDS}`;
    const ctl = typeof AbortController === "function" ? new AbortController() : null, tm = setTimeout(() => ctl && ctl.abort(), 15000);
    try {
      const res = await fetch(url, ctl ? { signal: ctl.signal } : {});
      if (bar && res.status === 404) { offCache.set(key, []); return []; }
      if (!res.ok) throw new Error("HTTP " + res.status);
      const j = await res.json();
      const raw = bar ? (j && j.product && j.status !== 0 ? [{ code, ...j.product }] : []) : (j && j.products) || [];
      const seen = new Set(), list = [];
      for (const x of raw.map(offFood)) { if (!x) continue; const k = fold(`${x.brand} ${x.name} ${x.kcal}`); if (seen.has(k)) continue; seen.add(k); list.push(x); }
      offCache.set(key, list);
      return list;
    } finally { clearTimeout(tm); }
  }
  function offBlockHTML(ctx, q) {
    q = (q || "").trim();
    if (!q) return "";
    const st = offState && offState.ctx === ctx && offState.q === q ? offState : null;
    const credit = `<p class="hint offnote">${esc(T("Data from Open Food Facts (ODbL) – check the values against your pack.", "Daten von Open Food Facts (ODbL) – Werte bitte mit der Packung vergleichen."))}</p>`;
    if (!st) return `<button type="button" class="btn offbtn" data-action="off-search" data-arg="${ctx}"><span>${esc(/^\d[\d\s-]{6,}$/.test(q) ? T("Look up barcode", "Barcode nachschlagen") : T("Search Open Food Facts", "In Open Food Facts suchen"))}</span><small>„${esc(q)}" · ${esc(T("packed products from the internet", "Produkte aus dem Internet"))}</small></button>`;
    if (st.loading) return `<p class="hint offwait" role="status">${esc(T("Searching Open Food Facts …", "Suche in Open Food Facts …"))}</p>`;
    if (st.err) return `<div class="offerr"><p class="err" style="margin:0">${esc(T("Open Food Facts couldn't be reached – are you online? Try again in a moment.", "Open Food Facts war nicht erreichbar – bist du online? Gleich nochmal versuchen."))}</p><button type="button" class="btn sm" data-action="off-search" data-arg="${ctx}">${esc(T("Try again", "Nochmal"))}</button></div>`;
    if (!st.list.length) return `<p class="hint">${esc(T("Nothing found on Open Food Facts. Try fewer or other words – or the barcode number.", "Nichts in Open Food Facts gefunden. Weniger oder andere Wörter versuchen – oder die Barcode-Nummer."))}</p>`;
    return `<div class="sechead offhead"><h2 class="sectitle">Open Food Facts</h2><span class="label">${esc(T("per 100 g", "pro 100 g"))}</span></div>${st.list.map((x, i) => `<button type="button" class="pickrow offrow" data-action="off-pick" data-arg="${i}"><span class="main"><span class="t1">${esc(x.name)}</span><span class="t2">${esc([x.brand, x.qty].filter(Boolean).join(" · "))}${x.brand || x.qty ? " · " : ""}${hideK() ? "" : `${nf0.format(x.kcal)} kcal · `}${esc(macroLine1(x))} g</span></span><span class="chev" aria-hidden="true">›</span></button>`).join("")}${credit}`;
  }
  function renderOff() {
    if (!offState) return;
    const el = offState.ctx === "pick" ? $("fpickOff") : $("foodsOff");
    if (el) el.innerHTML = offBlockHTML(offState.ctx, offState.q);
  }
  function runOff(ctx) {
    const q = (ctx === "pick" ? ($("fpickQ") || {}).value : state.foodQ) || "";
    if (!q.trim()) return;
    const st = offState = { ctx, q: q.trim(), loading: true, list: [] };
    renderOff();
    offSearch(st.q).then((list) => { st.list = list; }).catch(() => { st.err = true; }).finally(() => { st.loading = false; if (offState === st) renderOff(); });
  }

  /* ---------- Foods list ---------- */
  function viewFoods() {
    const q = state.foodQ || "";
    const list = q ? searchFoods(q, 30) : FOODS;
    const row = (x) => `<button class="row" data-action="food-open" data-arg="${esc(x.id)}">${badge(foodName(x), x.own ? "#84F230" : "#71EBD0")}<span class="main"><span class="t1">${esc(foodName(x))}${x.own ? `<span class="tag">${esc(T("Own", "Eigene"))}</span>` : ""}</span><span class="t2">${x.brand ? `${esc(x.brand)} · ` : ""}${hideK() ? "" : `${nf0.format(x.kcal)} kcal · `}${esc(macroLine1(x))} g · ${esc(foodSrc(x))}${x.u.pc ? ` · 1 ${esc(unitTxt("pc", 1))} = ${nf.format(x.u.pc)} g` : x.u.slice ? ` · 1 ${esc(unitTxt("slice", 1))} = ${nf.format(x.u.slice)} g` : ""}</span></span><span class="val"></span><span class="chev" aria-hidden="true">›</span></button>`;
    let body;
    const sug = q && !list.length ? suggestFoods(q, 5) : [];
    if (q) body = `<section class="sec">${list.map(row).join("") || (sug.length ? `<div class="sechead"><h2 class="sectitle">${esc(T("Did you mean", "Meintest du"))}</h2></div>${sug.map(row).join("")}` : `<p class="hint">${esc(T("Nothing found in the app.", "In der App nichts gefunden."))}</p>`)}</section><section class="sec offsec" id="foodsOff">${offBlockHTML("foods", q)}</section>`;
    else body = `<section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("My foods", "Meine Lebensmittel"))}</h2><span class="label">${esc(pl(db.foods.length, "food"))}</span></div>
        <button class="addbig sm" data-action="food-new"><span aria-hidden="true">+</span>${esc(T("Add your own food", "Eigenes Lebensmittel anlegen"))}</button>
        ${list.filter((x) => x.own).map(row).join("") || `<p class="hint" style="padding:8px 0">${esc(T("Your products with the values from the pack – calories, protein, fat, carbs, sugar, fibre, salt. Then just type their name in a meal.", "Deine Produkte mit den Werten von der Packung – Kalorien, Eiweiß, Fett, Kohlenhydrate, Zucker, Ballaststoffe, Salz. Danach in einer Mahlzeit einfach den Namen eintippen."))}</p>`}</section>`
      + FOOD_CATS.filter(([k]) => k !== "own").map(([k, en, de]) => { const xs = list.filter((x) => x.cat === k); return xs.length ? `<section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T(en, de))}</h2><span class="label">${esc(pl(xs.length, "food"))}</span></div>${xs.map(row).join("")}</section>` : ""; }).join("");
    return `
      ${backBar()}
      <h1 class="vtitle">${esc(T("Foods", "Lebensmittel"))}</h1>
      <p class="meta">${esc(T(`${FOODS.length} foods with typical values per 100 g. Search a product, type its barcode number or scan it to find it on Open Food Facts. Tap a food to save your own version.`, `${FOODS.length} Lebensmittel mit typischen Werten pro 100 g. Ein Produkt suchen, die Barcode-Nummer eintippen oder scannen, um es in Open Food Facts zu finden. Tippe auf ein Lebensmittel, um eine eigene Version zu speichern.`))}</p>
      <div class="searchrow"><label class="searchbar">${ICON_SEARCH}<input type="search" id="foodQ" placeholder="${esc(T("Search food or barcode", "Lebensmittel oder Barcode suchen"))}" autocomplete="off" value="${esc(q)}" aria-label="${esc(T("Search food", "Lebensmittel suchen"))}"></label>${scanBtnHTML("foods")}</div>
      ${body}`;
  }

  /* ================= Reports: month, quarter, half-year, year – compared with the period before or the same period last year =================
     A report "appears" as soon as its period is over (and has entries). The running period can be opened any time ("so far"),
     then it is compared with the same number of days of the comparison period. */
  const REP_TYPES = [["w", "Week", "Woche", "Weekly report", "Wochenbericht"], ["m", "Month", "Monat", "Monthly report", "Monatsbericht"], ["q", "Quarter", "Quartal", "Quarterly report", "Quartalsbericht"], ["h", "Half-year", "Halbjahr", "Half-year report", "Halbjahresbericht"], ["y", "Year", "Jahr", "Annual report", "Jahresbericht"]];
  const REP_N = { m: 1, q: 3, h: 6, y: 12 };
  function mkPeriod(type, y, m0) {
    const n = REP_N[type], from = `${y}-${pad(m0 + 1)}-01`, to = addDays(addMonths(from, n), -1), k = m0 / n + 1;
    const key = type === "m" ? from.slice(0, 7) : type === "q" ? `${y}-Q${k}` : type === "h" ? `${y}-H${k}` : String(y);
    return { type, y, m0, k, from, to, key, id: `${type}:${key}` };
  }
  /* 2.2 · a week, Monday to Sunday – "w:2026-12-21", k = ISO week number */
  function mkWeek(iso) {
    const from = weekStart(iso), th = addDays(from, 3), y = +th.slice(0, 4), w1 = weekStart(`${y}-01-04`), k = daysBetween(w1, from) / 7 + 1;
    return { type: "w", y, m0: 0, k, from, to: addDays(from, 6), key: from, id: `w:${from}` };
  }
  /* 1.7: a free date range "c:2026-10-01_2026-11-15" – compared with the same number of days before it or last year */
  function mkCustom(from, to) { if (to < from) [from, to] = [to, from]; return { type: "c", y: +from.slice(0, 4), m0: 0, k: 0, from, to, key: `${from}_${to}`, id: `c:${from}_${to}` }; }
  const periodOf = (type, iso) => { if (type === "w") return mkWeek(iso); const n = REP_N[type], m = +iso.slice(5, 7) - 1; return mkPeriod(type, +iso.slice(0, 4), Math.floor(m / n) * n); };
  const periodShift = (p, k) => { if (p.type === "w") return mkWeek(addDays(p.from, 7 * k)); if (p.type === "c") { const n = periodLen(p); return mkCustom(addDays(p.from, k * n), addDays(p.to, k * n)); } const t = p.y * 12 + p.m0 + k * REP_N[p.type]; return mkPeriod(p.type, Math.floor(t / 12), ((t % 12) + 12) % 12); };
  function periodFromId(id) {
    const cm = /^c:(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(id || ""); if (cm) return mkCustom(cm[1], cm[2]);
    const wm = /^w:(\d{4}-\d{2}-\d{2})$/.exec(id || ""); if (wm && !isNaN(isoDate(wm[1]))) return mkWeek(wm[1]);
    const m = /^([mqhy]):(\d{4})(?:-(\d{2})|-Q([1-4])|-H([12]))?$/.exec(id || ""); if (!m) return null;
    const t = m[1], y = +m[2];
    if (t === "m" && m[3] && +m[3] >= 1 && +m[3] <= 12) return mkPeriod("m", y, +m[3] - 1);
    if (t === "q" && m[4]) return mkPeriod("q", y, (+m[4] - 1) * 3);
    if (t === "h" && m[5]) return mkPeriod("h", y, (+m[5] - 1) * 6);
    if (t === "y" && !m[3] && !m[4] && !m[5]) return mkPeriod("y", y, 0);
    return null;
  }
  const capF = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const monAb = (iso) => monShort.format(isoDate(iso)).replace(".", "");
  function periodName(p) {
    if (p.type === "w") return T(`Week ${p.k}`, `KW ${p.k}`) + (p.y !== +todayISO().slice(0, 4) ? ` ${p.y}` : "");
    if (p.type === "c") return `${p.from.slice(0, 4) === p.to.slice(0, 4) ? dayMonth.format(isoDate(p.from)) : dateFmt.format(isoDate(p.from))} – ${dateFmt.format(isoDate(p.to))}`;
    if (p.type === "m") return capF(monthFmt.format(isoDate(p.from)));
    if (p.type === "q") return `Q${p.k} ${p.y}`;
    if (p.type === "h") return T(`H${p.k} ${p.y}`, `${p.k}. Halbjahr ${p.y}`);
    return String(p.y);
  }
  const weekSpan = (p) => `${dayMonth.format(isoDate(p.from))} – ${dateFmt.format(isoDate(p.to))}`;
  const periodLong = (p) => (p.type === "w" ? `${periodName(p)} · ${weekSpan(p)}` : periodName(p));
  const periodTick = (p) => (p.type === "w" ? T(`W${p.k}`, `KW${p.k}`) : p.type === "m" ? monAb(p.from).slice(0, 4) : p.type === "q" ? `Q${p.k}` : p.type === "h" ? `H${p.k}` : String(p.y));
  const periodShort = (p) => (p.type === "w" ? T(`W${p.k}`, `KW ${p.k}`) : p.type === "c" ? `${dayMonth.format(isoDate(p.from))}–${dayMonth.format(isoDate(p.to))}` : p.type === "m" ? `${capF(monAb(p.from))} ${p.y}` : p.type === "h" ? T(`H${p.k} ${p.y}`, `${p.k}. Hj. ${p.y}`) : periodName(p));
  const repRow = (t) => REP_TYPES.find((x) => x[0] === t) || REP_TYPES[0];
  const repTypeName = (t) => T(repRow(t)[1], repRow(t)[2]);
  const repKindName = (t) => T(repRow(t)[3], repRow(t)[4]);
  const isRunning = (p) => p.to >= todayISO() && p.from <= todayISO();
  const periodEnd = (p) => (isRunning(p) ? todayISO() : p.to);
  const periodLen = (p) => daysBetween(p.from, p.to) + 1;
  const minIso = (a, b) => (a < b ? a : b);
  function cmpName(type, mode) {
    if (type === "c") return mode === "yoy" ? T("Same dates last year", "Vorjahreszeitraum") : T("Days before", "Zeitraum davor");
    if (type === "w") return mode === "yoy" ? T("Same week last year", "Vorjahreswoche") : T("Previous week", "Vorwoche");
    if (mode === "yoy" && type !== "y") return { m: T("Same month last year", "Vorjahresmonat"), q: T("Same quarter last year", "Vorjahresquartal"), h: T("Same half last year", "Vorjahreshalbjahr") }[type];
    return { m: T("Previous month", "Vormonat"), q: T("Previous quarter", "Vorquartal"), h: T("Previous half-year", "Vorheriges Halbjahr"), y: T("Previous year", "Vorjahr") }[type];
  }

  /* ---------- What happened in a date range ---------- */
  const repMemo = new Map();
  function repStats(from, to) {
    const key = `${ver}|${from}|${to}`;
    if (repMemo.has(key)) return repMemo.get(key);
    if (repMemo.size > 400) repMemo.clear();
    const D = derived(), r = {
      from, to, n: 0, dur: 0, dayN: 0, weekN: 0, sp: {}, grp: {}, vol: 0, sets: 0, reps: 0, hold: 0, prs: [], best: new Map(), lvTop: new Map(), lvUp: [], newEx: [], daily: new Map(),
      run: { n: 0, km: 0, dur: 0, longest: null, fastest: null }, hyrox: { n: 0, dur: 0, best: null }, fb: { n: 0, games: 0, goals: 0, assists: 0, dur: 0 }, other: { n: 0, dur: 0 }, food: null, has: false
    };
    const days = new Set(), weeks = new Set();
    const day = (d) => { let x = r.daily.get(d); if (!x) { x = { dur: 0, n: 0, vol: 0, km: 0, sets: 0 }; r.daily.set(d, x); } return x; };
    for (const s of D.asc) {
      if (s.date < from) continue;
      if (s.date > to) break;
      const dur = s.dur || 0, dd = day(s.date);
      r.n++; r.dur += dur; days.add(s.date); weeks.add(weekStart(s.date)); dd.n++; dd.dur += dur;
      const sp = r.sp[s.sport] || (r.sp[s.sport] = { n: 0, dur: 0 }); sp.n++; sp.dur += dur;
      if (isLift(s)) {
        for (const e of s.ex || []) {
          const x = exOf(e.id), st = exStats(e, x.kind); if (!st.sets) continue;
          r.sets += st.sets; dd.sets += st.sets; r.grp[x.group] = (r.grp[x.group] || 0) + st.sets;
          if (x.kind === "kg") { r.vol += st.vol; dd.vol += st.vol; r.reps += st.total; } else if (x.kind === "bw") r.reps += st.total; else r.hold += st.total;
          const lv = lvKey(x, e.lv), v = x.kind === "kg" ? st.e1rm : x.kind === "bw" ? st.reps : st.time, k = `${e.id}|${lv == null ? "" : lv}`, b = r.best.get(k);
          if (v > 0 && (!b || v > b.v)) r.best.set(k, { id: e.id, lv, kind: x.kind, v, date: s.date, sid: s.id });
          if (lv != null) r.lvTop.set(e.id, Math.max(r.lvTop.has(e.id) ? r.lvTop.get(e.id) : -1, lv));
        }
        for (const p of D.prs.get(s.id) || []) r.prs.push({ ...p, date: s.date, sid: s.id });
      } else if (s.sport === "run") {
        const R = r.run; R.n++;
        if (s.dist > 0) { R.km += s.dist; dd.km += s.dist; if (dur) R.dur += dur; if (!R.longest || s.dist > R.longest.dist) R.longest = s; if (s.dist >= 3 && dur && (!R.fastest || dur / s.dist < R.fastest.dur / R.fastest.dist)) R.fastest = s; }
      } else if (s.sport === "hyrox") { r.hyrox.n++; r.hyrox.dur += dur; if ((s.kind === "Wettkampf" || s.kind === "Simulation") && dur && (!r.hyrox.best || dur < r.hyrox.best.dur)) r.hyrox.best = s; }
      else if (s.sport === "fb") { const F = r.fb; F.n++; F.dur += dur; if (s.kind === "Spiel") F.games++; F.goals += s.goals || 0; F.assists += s.assists || 0; }
      else { r.other.n++; r.other.dur += dur; }
    }
    r.dayN = days.size; r.weekN = weeks.size;
    // new calisthenics levels: highest level in the range above the highest level before it
    for (const [id, top] of r.lvTop) {
      let before = -1;
      for (const h of D.byEx.get(id) || []) { if (h.s.date >= from) break; if (h.lv != null && h.lv > before) before = h.lv; }
      if (before >= 0 && top > before) r.lvUp.push({ id, from: before, to: top });
    }
    // exercises done for the very first time
    const ids = new Set([...r.best.values()].map((b) => b.id));
    for (const id of ids) { const l = D.byEx.get(id); if (l && l.length && l[0].s.date >= from) r.newEx.push(id); }
    // nutrition: averages over the days with entries
    const md = new Map();
    for (const m of db.meals) {
      if (m.date < from || m.date > to) continue;
      const t = sumMacros(m.items), a = md.get(m.date) || { kcal: 0, p: 0, f: 0, c: 0 };
      a.kcal += t.kcal; a.p += t.p; a.f += t.f; a.c += t.c; md.set(m.date, a);
    }
    // 1.9.1 · the averages only use complete days (not today, not days far below the usual) – "full" says how many
    const fd = md.size, g = goalsNow(), vals = [...md.values()], cmp = completeDays(md).map(([, x]) => x), full = cmp.length, avg = (k) => (full ? cmp.reduce((s, x) => s + x[k], 0) / full : 0);
    let pGoal = 0, pHas = false;
    for (const [day, x] of md) { const pg = proteinGoalOn(day); if (pg) { pHas = true; if (x.p >= pg) pGoal++; } } // each day against its own goal
    r.food = { daily: md, days: fd, full, kcal: avg("kcal"), p: avg("p"), f: avg("f"), c: avg("c"), pGoal, pHas, kGoal: g.kcal ? vals.filter((x) => Math.abs(x.kcal - g.kcal) <= g.kcal * 0.1).length : 0 };
    // body weight: average of the entries; change = last week vs. first week of entries (single days jump around too much)
    const ws = db.weights.filter((w) => w.date >= from && w.date <= to), wav = (l) => l.reduce((x, w) => x + w.kg, 0) / l.length;
    r.body = { n: ws.length, avg: ws.length ? wav(ws) : 0, ch: null };
    if (ws.length >= 2 && daysBetween(ws[0].date, ws[ws.length - 1].date) >= 7) {
      const a = ws.filter((w) => w.date <= addDays(ws[0].date, 6)), b = ws.filter((w) => w.date >= addDays(ws[ws.length - 1].date, -6));
      r.body.ch = wav(b) - wav(a);
    }
    r.has = r.n > 0 || fd > 0 || ws.length > 0;
    repMemo.set(key, r);
    return r;
  }
  function buildReport(p, mode) {
    const running = isRunning(p), end = periodEnd(p), elapsed = daysBetween(p.from, end);
    const c = p.type === "c" ? (mode === "yoy" ? mkCustom(addMonths(p.from, -12), addMonths(p.to, -12)) : periodShift(p, -1)) : mode === "yoy" && p.type === "w" ? mkWeek(addDays(p.from, -364)) : mode === "yoy" && p.type !== "y" ? periodShift(p, -12 / REP_N[p.type]) : periodShift(p, -1);
    const cEnd = running ? minIso(addDays(c.from, elapsed), c.to) : c.to;
    return { p, c, mode, running, end, cEnd, cur: repStats(p.from, end), cmp: repStats(c.from, cEnd), cmpFull: repStats(c.from, c.to) };
  }
  function firstDataDate() {
    const D = derived(); let f = D.asc.length ? D.asc[0].date : "";
    for (const m of db.meals) if (!f || m.date < f) f = m.date;
    if (db.weights.length && (!f || db.weights[0].date < f)) f = db.weights[0].date;
    return f;
  }
  /* periods newest first, from the running one back to the first entry */
  function periodList(type) {
    const first = firstDataDate(); if (!first) return [];
    const out = []; for (let p = periodOf(type, todayISO()); p.to >= first && out.length < 120; p = periodShift(p, -1)) out.push(p);
    return out;
  }
  /* "new" = the last finished period has entries and wasn't opened yet */
  const lastDone = (type) => { const p = periodShift(periodOf(type, todayISO()), -1); return repStats(p.from, p.to).has ? p : null; };
  const newReports = (field) => { const st = db.settings[field] || {}; return REP_TYPES.filter(([t]) => t !== "w").map(([t]) => lastDone(t)).filter((p) => p && (st[p.type] || "") < p.key); };
  const isNewRep = (p) => { const st = db.settings.repSeen || {}, l = lastDone(p.type); return !!l && l.id === p.id && (st[p.type] || "") < p.key; };
  function markRep(field, list) {
    const st = db.settings[field] = { ...(db.settings[field] || {}) }; let ch = false;
    for (const p of list) if ((st[p.type] || "") < p.key) { st[p.type] = p.key; ch = true; }
    if (ch) persist();
  }

  /* ---------- Small building blocks ---------- */
  function dlt(cur, prev, opt) {
    const o = opt || {};
    if (!(prev > 0)) return cur > 0 ? `<span class="dl new">${esc(T("new", "neu"))}</span>` : `<span class="dl">–</span>`;
    const d = (cur - prev) / prev;
    if (Math.abs(d) < 0.005) return `<span class="dl">±0 %</span>`;
    const cls = o.neutral ? "" : (o.lower ? d < 0 : d > 0) ? "up" : "down";
    return `<span class="dl ${cls}">${d > 0 ? "▲ +" : "▼ −"}${nf0.format(Math.min(999, Math.abs(d * 100)))} %</span>`;
  }
  const repDur = (v) => (v >= 100 * 3600 ? `${nf0.format(v / 3600)} h` : durTxt(v));
  const onDays = (n) => (LANG === "de" ? `${nf.format(n)} ${n === 1 ? "Tag" : "Tagen"}` : pl(n, "day"));
  const endDot = (t) => (/[.!?]$/.test(t) ? t : t + ".");
  const paceOf = (r) => (r.run.km > 0 && r.run.dur > 0 ? r.run.dur / r.run.km : 0);
  const n0 = (v) => nf0.format(v);
  const bestFmt = (kind, v) => (kind === "kg" ? kg(Math.round(v * 2) / 2) : kind === "bw" ? pl(v, "rep") : secTxt(v));
  const bestLab = (kind) => (kind === "kg" ? "e1RM" : kind === "bw" ? T("best set", "bester Satz") : T("longest hold", "längste Haltezeit"));
  function kpiRows(list, cs) {
    return list.filter((r) => r[1] > 0 || r[2] > 0).map(([lab, a, b, fmt, opt]) => `<div class="kpirow"><span class="k">${esc(lab)}</span><span class="v"><b>${esc(a > 0 ? fmt(a) : "–")}</b><small>${esc(cs)}: ${esc(b > 0 ? fmt(b) : "–")}</small></span>${dlt(a, b, opt)}</div>`).join("");
  }

  /* ---------- Comparison chart: cumulative lines or grouped bars, touch to read ---------- */
  let cmpCharts = [];
  function cmpBlock(id, cfg, legend) {
    cmpCharts.push({ id, cfg });
    return `<div class="cmpread" id="${id}R" aria-live="polite">${cfg.read(null)}</div><div class="chart cmpchart" id="${id}"></div><div class="legend">${legend}</div>`;
  }
  function drawCmp(host, cfg) {
    if (!host) return;
    if (cfg.kind === "body") { drawBody(host, cfg); return; }
    const W = Math.max(170, Math.round(host.clientWidth || 320)), Hh = 200, L = 46, R = 12, Tp = 14, B = 26, pw = W - L - R, ph = Hh - Tp - B;
    const A = cfg.a, Bv = cfg.b, n = cfg.n, f = (v) => v.toFixed(1);
    const hi = Math.max(0, ...A, ...Bv);
    const step = niceStep(hi || cfg.minStep || 1, cfg.minStep || 1, cfg.steps), yMax = Math.max(step, Math.ceil(hi / step - 1e-9) * step);
    const Y = (v) => Tp + ph - (v / yMax) * ph;
    let s = "";
    for (let v = 0, g = 0; v <= yMax + step / 2 && g < 12; v += step, g++) s += `<line class="grid${v === 0 ? " base" : ""}" x1="${L}" x2="${W - R}" y1="${f(Y(v))}" y2="${f(Y(v))}"/><text class="ylab" x="${L - 8}" y="${f(Y(v) + 4)}" text-anchor="end">${esc(cfg.yfmt(v))}</text>`;
    const gw = pw / n, X = cfg.bars ? (i) => L + gw * (i + 0.5) : (i) => L + (n <= 1 ? 0.5 : i / (n - 1)) * pw;
    let lastX = -1e9;
    for (const t of cfg.ticks) { const x = X(t.i); if (x - lastX < 34) continue; lastX = x; const anchor = !cfg.bars && t.i === 0 ? "start" : !cfg.bars && t.i >= n - 1 ? "end" : "middle"; s += `<text class="xlab" x="${f(x)}" y="${Hh - 6}" text-anchor="${anchor}">${esc(t.text)}</text>`; }
    if (cfg.bars) {
      const bw = clamp(gw * 0.3, 3, 18), y0 = Y(0);
      for (let i = 0; i < n; i++) {
        const cx = X(i), vb = Bv[i] || 0, va = A[i] || 0;
        if (vb > 0) s += `<rect class="oldbar" x="${f(cx - bw * 1.08)}" y="${f(Y(vb))}" width="${f(bw)}" height="${f(Math.max(2, y0 - Y(vb)))}" rx="2"/>`;
        if (va > 0) s += `<rect x="${f(cx + bw * 0.08)}" y="${f(Y(va))}" width="${f(bw)}" height="${f(Math.max(2, y0 - Y(va)))}" rx="2" style="fill:${cfg.color};opacity:${cfg.partial === i ? 0.55 : 1}"/>`;
      }
    } else {
      const path = (vals) => vals.map((v, i) => `${i ? "L" : "M"}${f(X(i))},${f(Y(v))}`).join("");
      if (Bv.length > 1) s += `<path class="line oldline" d="${path(Bv)}"/>`;
      if (A.length > 1) {
        const gid = "cgrad" + (++gradCount), d = path(A);
        s += `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${cfg.color};stop-opacity:0.28"/><stop offset="1" style="stop-color:${cfg.color};stop-opacity:0"/></linearGradient></defs>`;
        s += `<path d="${d}L${f(X(A.length - 1))},${f(Tp + ph)}L${f(X(0))},${f(Tp + ph)}Z" style="fill:url(#${gid})"/><path class="line" d="${d}" style="stroke:${cfg.color}"/>`;
      }
      if (A.length) s += `<circle class="ring" cx="${f(X(A.length - 1))}" cy="${f(Y(A[A.length - 1]))}" r="5" style="fill:${cfg.color}"/>`;
    }
    s += `<g class="cur" visibility="hidden"><line class="cursor" x1="0" x2="0" y1="${Tp}" y2="${Tp + ph}"/></g>`;
    host.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" style="height:${Hh}px" role="img" aria-label="${esc(cfg.aria || "Chart")}">${s}</svg>`;
    const svg = host.firstElementChild, cur = svg.querySelector(".cur"), out = $(host.id + "R");
    const hide = () => { cur.setAttribute("visibility", "hidden"); if (out) out.innerHTML = cfg.read(null); };
    const at = (ev) => {
      const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * (W / r.width);
      const i = clamp(cfg.bars ? Math.floor((x - L) / gw) : Math.round(((x - L) / pw) * (n - 1)), 0, n - 1), cx = f(X(i));
      cur.firstElementChild.setAttribute("x1", cx); cur.firstElementChild.setAttribute("x2", cx); cur.setAttribute("visibility", "visible");
      if (out) out.innerHTML = cfg.read(i);
    };
    svg.addEventListener("pointerdown", at); svg.addEventListener("pointermove", at);
    svg.addEventListener("pointerleave", hide); svg.addEventListener("pointercancel", hide);
    svg.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") hide(); });
  }


  /* ---------- Reports list ---------- */
  /* ================= Body weight: daily entries, 7-day average, protein goal from g per kg ================= */
  const kg1 = (v) => (uW() === "lb" ? `${nf1.format(v * LB)} lb` : `${nf1.format(v)} kg`);
  const wSorted = () => db.weights;
  function wAvgAt(date, days) {
    const from = addDays(date, -((days || 7) - 1)); let s = 0, n = 0;
    for (const w of db.weights) { if (w.date < from) continue; if (w.date > date) break; s += w.kg; n++; }
    return n ? s / n : null;
  }
  /* current weight: 7-day average if there are entries in the last 7 days, otherwise the last entry */
  /* body weight on a day: Ø of the 7 days up to it, else the last entry before it, else the first entry */
  function weightAt(date) {
    const L = db.weights; if (!L.length) return null;
    const a = wAvgAt(date, 7); if (a) return a;
    let last = null; for (const w of L) { if (w.date > date) break; last = w; }
    return (last || L[0]).kg;
  }
  const curWeight = () => weightAt(todayISO());
  const lastWeight = () => (db.weights.length ? db.weights[db.weights.length - 1] : null);
  const weightOn = (d) => db.weights.find((w) => w.date === d) || null;
  /* protein goal of a day – from that day's weight when it is set per kg, so old reports keep their own goal */
  function proteinGoalOn(date) {
    const g = db.settings.goals, w = g.pMode === "auto" ? weightAt(date) : null;
    if (g.pMode === "auto" && w) return Math.round((+g.pPerKg || 1.8) * w);
    return +g.p || 0;
  }
  const proteinGoal = () => proteinGoalOn(todayISO());
  // the logo's two bars, live: Volt = trained today (half while a workout runs), Mint = kcal today against the goal
  const LOGO = `<svg class="pftlogo" viewBox="0 0 562.75 250" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><use href="#pftMark"/></svg>`;
  function logoNow() {
    const td = todayISO(), trained = db.sessions.some((s) => s.date === td), live = !!(draft && !draft.editOf);
    const fd = mealsTot(db.meals.filter((m) => m.date === td)), hk = hideK(), g = hk ? proteinGoal() || 0 : +db.settings.goals.kcal || 0, v = hk ? fd.p : fd.kcal;
    const t = trained ? 1 : live ? 0.5 : 0, f = g ? Math.min(1, v / g) : v > 0 ? 1 : 0;
    const lab = `${trained ? T("Trained today", "Heute trainiert") : live ? T("Workout running", "Training läuft") : T("No workout yet today", "Heute noch kein Training")} · ${hk ? T("protein", "Eiweiß") : T("eaten", "gegessen")} ${nf0.format(v)}${g ? ` / ${nf0.format(g)}` : ""} ${hk ? "g" : "kcal"}`;
    return { t, f, lab };
  }
  const logoBars = (st) => `<button type="button" class="lgbars" data-action="logo-info" aria-label="${esc(st.lab)}"><i class="lb-t"><b style="width:${(st.t * 100).toFixed(1)}%"></b></i><i class="lb-f"><b style="width:${(st.f * 100).toFixed(1)}%"></b></i></button>`;
  function paintSplashBars() {
    const el = $("splashBars"); if (!el) return;
    const st = logoNow(); el.setAttribute("role", "img"); el.setAttribute("aria-label", st.lab);
    el.querySelector(".lb-t b").style.width = `${(st.t * 100).toFixed(1)}%`; el.querySelector(".lb-f b").style.width = `${(st.f * 100).toFixed(1)}%`;
  }
  const goalsNow = () => ({ kcal: +db.settings.goals.kcal || 0, p: proteinGoal() });
  function saveWeight(date, kgv) {
    const v = Math.round(kgv * 10) / 10;
    db.weights = db.weights.filter((w) => w.date !== date).concat({ date, kg: v }).sort((a, b) => a.date.localeCompare(b.date));
    persist();
  }
  /* rough maintenance estimate from 4 weeks of eating + the weight trend (7 700 kcal ≈ 1 kg) */
  /* 1.9.1 · which logged days count as complete: never today (still running), and not days with less than half of the
     median of the other logged days (breakfast only, forgot dinner …) – those would pull every average down */
  function completeDays(md) {
    const td = todayISO(), done = db.settings.dayDone || {}, L = [...md].filter(([d, x]) => (d !== td || done[d]) && x.kcal > 0);
    if (!L.length) return [];
    const ks = L.map(([, x]) => x.kcal).sort((x, y) => x - y), n = ks.length, med = n % 2 ? ks[(n - 1) / 2] : (ks[n / 2 - 1] + ks[n / 2]) / 2;
    return L.filter(([d, x]) => done[d] || x.kcal >= med * 0.5);
  }
  /* maintenance calories from the last 4 weeks up to yesterday: Ø of the complete days − weight trend × 7,700 kcal/kg */
  const EST_MIN = 14;
  function energyEstimate() {
    const end = addDays(todayISO(), -1), start = addDays(end, -27), a = wAvgAt(addDays(start, 6), 7), b = wAvgAt(end, 7);
    const ws = db.weights.filter((w) => w.date >= start && w.date <= end), early = ws.filter((w) => w.date <= addDays(start, 6)).length, late = ws.filter((w) => w.date > addDays(end, -7)).length;
    const md = new Map(); for (const m of db.meals) if (m.date >= start && m.date <= end) { const t = sumMacros(m.items).kcal; md.set(m.date, { kcal: (md.get(m.date) || { kcal: 0 }).kcal + t }); }
    const full = completeDays(md), n = full.length;
    const weightOk = a != null && b != null && early >= 2 && late >= 2;
    if (!weightOk || n < EST_MIN) return { need: Math.max(0, EST_MIN - n), n, weightOk };
    const ks = full.map(([, x]) => x.kcal), kcal = ks.reduce((x, y) => x + y, 0) / n;
    const sd = Math.sqrt(ks.reduce((x, y) => x + (y - kcal) ** 2, 0) / Math.max(1, n - 1));
    const perWeek = ((b - a) / 21) * 7, tdee = kcal - (perWeek * 7700) / 7;
    // range: the day-to-day spread of what you ate (2 × standard error) plus ~75 kcal for the noise in the weight trend
    const r50 = (v) => Math.round(v / 50) * 50, spread = Math.max(100, r50((2 * sd) / Math.sqrt(n) + 75));
    return { kcal, perWeek, tdee: r50(tdee), lo: r50(tdee) - spread, hi: r50(tdee) + spread, days: n };
  }

  /* ---------- weight chart: daily entries as dots, 7-day average as line ---------- */
  function drawBody(host, cfg) {
    const W = Math.max(170, Math.round(host.clientWidth || 320)), Hh = 210, L = 46, R = 12, Tp = 14, B = 26, pw = W - L - R, ph = Hh - Tp - B, f = (v) => v.toFixed(1);
    if (uW() === "lb" && !cfg.conved) cfg = { ...cfg, conved: true, pts: cfg.pts.map((p) => ({ ...p, kg: p.kg * LB })), avg: cfg.avg.map((p) => (p.v != null ? { ...p, v: p.v * LB } : p)) };
    const vals = cfg.pts.map((p) => p.kg).concat(cfg.avg.filter((p) => p.v != null).map((p) => p.v));
    let lo = Math.min(...vals), hi = Math.max(...vals); if (hi - lo < 2) { const m = (hi + lo) / 2; lo = m - 1; hi = m + 1; }
    const step = niceStep(hi - lo, 0.5), y0 = Math.floor((lo - step * 0.3) / step) * step, y1 = Math.ceil((hi + step * 0.3) / step) * step;
    const X = (i) => L + (cfg.n <= 1 ? 0.5 : i / (cfg.n - 1)) * pw, Y = (v) => Tp + ph - ((v - y0) / (y1 - y0)) * ph;
    let s = "";
    for (let v = y0, g = 0; v <= y1 + step / 2 && g < 12; v += step, g++) s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${f(Y(v))}" y2="${f(Y(v))}"/><text class="ylab" x="${L - 8}" y="${f(Y(v) + 4)}" text-anchor="end">${esc(nf1.format(v))}</text>`;
    let lastX = -1e9;
    for (const t of cfg.ticks) { const x = X(t.i); if (x - lastX < 40) continue; lastX = x; s += `<text class="xlab" x="${f(x)}" y="${Hh - 6}" text-anchor="${t.i === 0 ? "start" : "middle"}">${esc(t.text)}</text>`; }
    for (const p of cfg.pts) s += `<circle class="wdot" cx="${f(X(p.i))}" cy="${f(Y(p.kg))}" r="3.2"/>`;
    const seg = []; let cur = [];
    cfg.avg.forEach((p) => { if (p.v == null) { if (cur.length) seg.push(cur); cur = []; } else cur.push(p); }); if (cur.length) seg.push(cur);
    for (const sg of seg) if (sg.length > 1) s += `<path class="line" d="${sg.map((p, k) => `${k ? "L" : "M"}${f(X(p.i))},${f(Y(p.v))}`).join("")}" style="stroke:var(--main-light)"/>`;
    const lastA = [...cfg.avg].reverse().find((p) => p.v != null); if (lastA) s += `<circle class="ring" cx="${f(X(lastA.i))}" cy="${f(Y(lastA.v))}" r="5" style="fill:var(--main-light)"/>`;
    s += `<g class="cur" visibility="hidden"><line class="cursor" x1="0" x2="0" y1="${Tp}" y2="${Tp + ph}"/></g>`;
    host.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" style="height:${Hh}px" role="img" aria-label="${esc(T("Body weight", "Körpergewicht"))}">${s}</svg>`;
    const svg = host.firstElementChild, cr = svg.querySelector(".cur"), out = $(host.id + "R");
    const hide = () => { cr.setAttribute("visibility", "hidden"); if (out) out.innerHTML = cfg.read(null); };
    const at = (ev) => { const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * (W / r.width), i = clamp(Math.round(((x - L) / pw) * (cfg.n - 1)), 0, cfg.n - 1); cr.firstElementChild.setAttribute("x1", f(X(i))); cr.firstElementChild.setAttribute("x2", f(X(i))); cr.setAttribute("visibility", "visible"); if (out) out.innerHTML = cfg.read(i); };
    svg.addEventListener("pointerdown", at); svg.addEventListener("pointermove", at); svg.addEventListener("pointerleave", hide); svg.addEventListener("pointercancel", hide);
    svg.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") hide(); });
  }

  /* ---------- Körper (inside Progress) ---------- */
  function viewBody(v, emb) {
    const head = emb ? "" : `${backBar()}<h1 class="vtitle">${esc(T("Body weight", "Körpergewicht"))}</h1>`;
    const L = db.weights, today = todayISO(), g = db.settings.goals;
    const addBtn = `<button class="addbig sm" data-action="w-new"><span aria-hidden="true">+</span>${esc(weightOn(today) ? T("Change today's weight", "Heutiges Gewicht ändern") : T("Log weight", "Gewicht eintragen"))}</button>`;
    if (!L.length) return `${head}${addBtn}${emptyBox(T("No weight logged yet", "Noch kein Gewicht eingetragen"), esc(T("Weigh yourself in the morning, ideally after the toilet and before breakfast – a few times a week is enough. PFT shows the curve and the weekly average, and can set your protein goal from it.", "Am besten morgens nach dem Toilettengang und vor dem Frühstück wiegen – ein paar Mal pro Woche reicht. PFT zeigt die Kurve und den Wochenschnitt und kann daraus dein Eiweißziel berechnen.")))}`;
    const rg = state.wRange || "90d", days = { "30d": 30, "90d": 90, "1y": 365, all: Math.max(30, daysBetween(L[0].date, today) + 1) }[rg] || 90;
    const from = addDays(today, -(days - 1)), n = days;
    const pts = L.filter((w) => w.date >= from).map((w) => ({ i: daysBetween(from, w.date), kg: w.kg, date: w.date }));
    const avg = Array.from({ length: n }, (_, i) => { const d = addDays(from, i); return { i, v: L.some((w) => w.date <= d && w.date > addDays(d, -7)) ? wAvgAt(d, 7) : null }; });
    const ticks = rg === "30d" ? [0, 7, 14, 21, 28].map((i) => ({ i, text: dayMonth.format(isoDate(addDays(from, i))) })) : monthTicks(from, today).map((t) => ({ i: Math.round(t.x * (n - 1)), text: t.text }));
    const cw = curWeight(), a28 = wAvgAt(addDays(today, -28), 7), first = L[0];
    const d28 = cw != null && a28 != null ? cw - a28 : null, dAll = cw != null ? cw - first.kg : null;
    const sign = (x) => (x > 0.05 ? "+" : x < -0.05 ? "−" : "±");
    const chart = pts.length ? cmpBlock("bwChart", {
      kind: "body", pts, avg, n, ticks,
      read: (i) => { if (i == null) return `<b>Ø 7 ${esc(T("days", "Tage"))}: ${esc(kg1(cw))}</b><span>${esc(T("tap the chart", "Grafik antippen"))}</span>`; const d = addDays(from, i), e = weightOn(d), a = avg[i].v; return `<b>${esc(dayMonth.format(isoDate(d)))}: ${esc(e ? kg1(e.kg) : "–")}</b><span>Ø 7 ${esc(T("days", "Tage"))}: ${esc(a != null ? kg1(a) : "–")}</span>`; }
    }, `<span><i style="border-color:var(--main-light)"></i>${esc(T("7-day average", "Ø 7 Tage"))}</span><span><i class="dotkey"></i>${esc(T("Entries", "Einträge"))}</span>`) : `<div class="chart-empty">${esc(T("No entries in this period.", "Keine Einträge in diesem Zeitraum."))}</div>`;
    // weekly averages with the calories of the same week – this is where the kcal numbers get a reference
    const weeks = [];
    for (let k = 0; k < 10; k++) {
      const ws = addDays(weekStart(today), -7 * k), we = addDays(ws, 6), wl = L.filter((w) => w.date >= ws && w.date <= we);
      if (!wl.length) continue;
      const md = new Map(); for (const m of db.meals) if (m.date >= ws && m.date <= we) md.set(m.date, (md.get(m.date) || 0) + sumMacros(m.items).kcal);
      weeks.push({ ws, avg: wl.reduce((x, w) => x + w.kg, 0) / wl.length, n: wl.length, kcal: md.size ? [...md.values()].reduce((x, y) => x + y, 0) / md.size : null });
    }
    const wkRows = weeks.map((w, k) => { const prev = weeks[k + 1], d = prev && daysBetween(prev.ws, w.ws) === 7 ? w.avg - prev.avg : null; return `<div class="kpirow"><span class="k">${esc(wkLabel(w.ws))}<small class="hint" style="display:block;font-weight:400">${esc(pl(w.n, "entry"))}${w.kcal && !hideK() ? ` · Ø ${nf0.format(w.kcal)} kcal` : ""}</small></span><span class="v"><b>${esc(kg1(w.avg))}</b></span>${d == null ? `<span class="dl">–</span>` : `<span class="dl">${sign(d)}${nf1.format(Math.abs(d))} kg</span>`}</div>`; }).join("");
    const est = hideK() ? null : energyEstimate();
    const estHead = `<span class="label">${esc(T("Your calories in context", "Deine Kalorien im Bezug"))}</span>`;
    const estCard = hideK() ? "" : est && est.tdee != null ? `<section class="card">${estHead}<p style="color:var(--ink)">${T(`Last 4 weeks: Ø <b>${nf0.format(est.kcal)} kcal</b> a day eaten, weight <b>${sign(est.perWeek)}${nf1.format(Math.abs(est.perWeek))} kg</b> per week. Estimated maintenance: <b>${nf0.format(est.lo)}–${nf0.format(est.hi)} kcal</b> a day (about ${nf0.format(est.tdee)}).`, `Letzte 4 Wochen: Ø <b>${nf0.format(est.kcal)} kcal</b> pro Tag gegessen, Gewicht <b>${sign(est.perWeek)}${nf1.format(Math.abs(est.perWeek))} kg</b> pro Woche. Geschätzter Erhaltungsbedarf: <b>${nf0.format(est.lo)}–${nf0.format(est.hi)} kcal</b> pro Tag (etwa ${nf0.format(est.tdee)}).`)}</p><p>${esc(T(`From ${est.days} complete days – today and days with much less than usual don't count. A rough estimate (7,700 kcal ≈ 1 kg), no medical advice.`, `Aus ${est.days} vollständigen Tagen – heute und Tage mit deutlich weniger als sonst zählen nicht. Grobe Schätzung (7.700 kcal ≈ 1 kg), keine medizinische Beratung.`))}</p></section>`
      : `<section class="card">${estHead}<p>${esc(est && est.weightOk ? T(`${est.need} more complete ${est.need === 1 ? "day" : "days"} with meals, then PFT estimates how many calories keep your weight (${est.n} of 14 so far).`, `Noch ${est.need} vollständige ${est.need === 1 ? "Tag" : "Tage"} mit Mahlzeiten, dann schätzt PFT, wie viele Kalorien dein Gewicht halten (bisher ${est.n} von 14).`) : T("Log your weight a few times a week and your meals on at least 14 complete days within 4 weeks – then PFT estimates how many calories you need to keep your weight.", "Trag dein Gewicht ein paar Mal pro Woche und deine Mahlzeiten an mindestens 14 vollständigen Tagen innerhalb von 4 Wochen ein – dann schätzt PFT, wie viele Kalorien du brauchst, um dein Gewicht zu halten."))}</p></section>`;
    const auto = g.pMode === "auto", f = +g.pPerKg || 1.8;
    // the goal itself is set in one place only (More → Daily goals); here just the result
    const pg = proteinGoal();
    const protCard = `<section class="card protcard"><div class="pc-head"><span class="label">${esc(T("Protein goal", "Eiweißziel"))}</span><button class="linkbtn" data-action="goals">${esc(T("change", "ändern"))} ›</button></div>
      <p class="pc-val">${pg ? `<b>${pg} g</b> ${esc(T("a day", "pro Tag"))}` : esc(T("Not set", "Nicht gesetzt"))}${auto && pg ? ` <small>(${esc(nf1.format(f))} g × ${esc(kg1(cw))})</small>` : !auto && pg ? ` <small>(${esc(T("fixed value", "fester Wert"))})</small>` : ""}</p>
      ${!pg || !auto ? `<p class="hint">${esc(T("Under More → Goals it can follow your body weight (e.g. 1.8 g per kg).", "Unter Mehr → Ziele kann es sich nach deinem Körpergewicht richten (z. B. 1,8 g pro kg)."))}</p>` : ""}</section>`;
    const list = L.slice().reverse().slice(0, state.wAll ? 400 : 8).map((w) => `<button class="row nobadge" data-action="w-edit" data-arg="${w.date}"><span class="main"><span class="t1">${esc(kg1(w.kg))}</span><span class="t2">${esc(dayTxt(w.date))}</span></span><span class="val"></span><span class="chev" aria-hidden="true">›</span></button>`).join("");
    return `
      ${head}
      <section class="hero"><span class="label">${esc(T("Body weight · 7-day average", "Körpergewicht · Ø 7 Tage"))}</span><div class="heroval">${heroHTML(kg1(cw))}</div>
        <div class="herosub">${d28 != null ? `<span class="dl">${sign(d28)}${nf1.format(Math.abs(d28))} kg</span> ${esc(T("in 4 weeks", "in 4 Wochen"))} · ` : ""}${esc(T("last entry", "letzter Eintrag"))} ${esc(rel(lastWeight().date))}: ${esc(kg1(lastWeight().kg))}</div></section>
      ${addBtn}
      <div class="ctlrow">${rangePills("w-range", rg, ["30d", "90d", "1y", "all"])}</div>
      ${chart}
      ${st3([T("Ø 7 days", "Ø 7 Tage"), kg1(cw)], [T("4 weeks", "4 Wochen"), d28 != null ? `${sign(d28)}${nf1.format(Math.abs(d28))} kg` : "–"], [T("Since start", "Seit Beginn"), dAll != null ? `${sign(dAll)}${nf1.format(Math.abs(dAll))} kg` : "–"])}
      ${protCard}
      ${estCard}
      ${wkRows ? `<section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("Weekly average", "Wochenschnitt"))}</h2><span class="label">${esc(T("vs. week before", "vs. Vorwoche"))}</span></div>${wkRows}</section>` : ""}
      <section class="sec"><div class="sechead"><h2 class="sectitle">${esc(T("Entries", "Einträge"))}</h2><span class="label">${esc(pl(L.length, "entry"))}</span></div>${list}${L.length > 8 && !state.wAll ? `<button class="more" data-action="w-all">${esc(T(`Show all ${L.length}`, `Alle ${L.length} anzeigen`))}</button>` : ""}</section>
      <p class="hint">${esc(T("Daily weight jumps by 1–2 kg through water and food. Watch the 7-day average and the weekly trend, not single days.", "Das Tagesgewicht schwankt durch Wasser und Essen um 1–2 kg. Achte auf den 7-Tage-Schnitt und den Wochentrend, nicht auf einzelne Tage."))}</p>`;
  }

  /* ---------- weight entry sheet ---------- */
  let wEditing = null;
  function openWeight(date) {
    const d = date || todayISO(), e = weightOn(d), last = lastWeight();
    wEditing = e ? d : null;
    $("wTitle").textContent = e ? T("Edit weight", "Gewicht ändern") : T("Log weight", "Gewicht eintragen");
    $("wDate").value = d; $("wDate").max = todayISO();
    $("wKg").value = e ? fmtIn(e.kg) : last ? fmtIn(last.kg) : "";
    $("wErr").textContent = "";
    const del = $("wDelete"); del.hidden = !e; del.classList.remove("armed"); del.textContent = T("Delete", "Löschen");
    showSheet("wSheet");
    setTimeout(() => { const k = $("wKg"); k.focus(); try { k.select(); } catch { /* ignore */ } }, 80);
  }

  /* ================= 1.7 Reports: analysis =================
     Any period (month, quarter, half-year, year or a free date range). On top of what you did: how hard you trained
     compared with what you are used to (training load), whether you got stronger (order-adjusted best values),
     what you ate (per day, per kg body weight) – and a plain verdict: keep going, watch your recovery, or rest. */
  const repCut = (p) => ({ from: p.from, to: periodEnd(p) });
  /* intensity of a session for the training load: your RPE if you entered one, RIR from the sets, else a typical value */
  function sessionLoad(s) {
    const min = (s.dur || 0) / 60; if (!min) return 0;
    let rpe = +s.rpe || 0;
    if (!rpe && isLift(s)) {
      let n = 0, sum = 0;
      for (const e of s.ex || []) for (const q of e.sets || []) if (q.rir != null && !q.wu) { sum += +q.rir; n++; }
      rpe = n ? clamp(10 - sum / n, 5, 10) : 6.5;
    }
    if (!rpe) rpe = s.sport === "run" ? 6 : s.sport === "hyrox" ? 7.5 : s.sport === "fb" ? 6.5 : 5;
    return min * rpe;
  }
  const loadMemo = new Map();
  /* the four weeks up to `end`: load of the last 7 days against the weekly average, rest days, streak, sets per muscle group,
     and whether your lifts went up or down (latest value against the median of the three before it, order-adjusted) */
  function loadAt(end) {
    const key = `${ver}|${end}`; if (loadMemo.has(key)) return loadMemo.get(key);
    if (loadMemo.size > 60) loadMemo.clear();
    const D = derived(), f28 = addDays(end, -27), f7 = addDays(end, -6), f14 = addDays(end, -13);
    let acute = 0, chronic = 0, first = D.asc.length ? D.asc[0].date : null, n28 = 0;
    const days = new Set(), days7 = new Set(), grp7 = {}, grp28 = {};
    for (const s of D.asc) {
      if (s.date < f28) continue; if (s.date > end) break;
      const L = sessionLoad(s); chronic += L; n28++; days.add(s.date);
      if (s.date >= f7) { acute += L; days7.add(s.date); }
      if (isLift(s)) for (const e of s.ex || []) { const x = exOf(e.id), st = exStats(e, x.kind); if (!st.sets) continue; grp28[x.group] = (grp28[x.group] || 0) + st.sets; if (s.date >= f7) grp7[x.group] = (grp7[x.group] || 0) + st.sets; }
    }
    let streak = 0, run = 0;
    for (let i = 13; i >= 0; i--) { const d = addDays(end, -i); if (days.has(d)) { run++; streak = Math.max(streak, run); } else run = 0; }
    const perf = { up: 0, down: 0, flat: 0, list: [] };
    for (const [id, hist] of D.byEx) {
      const x = exOf(id), k = ADJ_METRIC[x.kind]; if (!k) continue;
      const inWin = hist.filter((h) => h.s.date >= f28 && h.s.date <= end); if (!inWin.length) continue;
      const last = inWin[inWin.length - 1], lv = last.lv;
      const before = hist.filter((h) => h.s.date < last.s.date && h.s.date >= addDays(end, -83) && h.lv === lv && h.st[k] > 0).slice(-3);
      if (!before.length || !(last.st[k] > 0)) continue;
      const ref = median(before.map((h) => adjOf(h, k))), v = adjOf(last, k), ch = (v - ref) / ref;
      const t = ch >= 0.02 ? "up" : ch <= -0.03 ? "down" : "flat"; perf[t]++;
      perf.list.push({ id, k, v, ref, ch, t, date: last.s.date });
    }
    perf.list.sort((a, b) => a.ch - b.ch);
    const weekly = chronic / 4, avg28 = {};
    for (const g of Object.keys(grp28)) avg28[g] = grp28[g] / 4;
    const r = { end, acute, weekly, acwr: weekly > 0 ? acute / weekly : null, days7: days7.size, rest7: 7 - days7.size, streak, grp7, avg28, perf, n28,
      young: !first || daysBetween(first, end) < 21, active14: [...days].some((d) => d >= f14) };
    loadMemo.set(key, r);
    return r;
  }
  const acwrTxt = (v) => (v == null ? "–" : (Math.round(v * 100) / 100).toLocaleString(LANG === "de" ? "de-DE" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const zoneHex = (v) => (v == null ? "#8E8E96" : v < 0.8 ? "#8E8E96" : v <= 1.3 ? "#51D694" : v <= 1.5 ? "#F2A93B" : "#F56353");
  const pctTxt = (x) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${nf0.format(Math.abs(Math.round(x * 100)))} %`;
  /* the verdict: signals add up – 3 points and more: rest, 1.5 and more: watch your recovery, else keep going */
  function loadVerdict(R) {
    const Lo = loadAt(R.end), a = R.cur, sig = [];
    let score = 0;
    const add = (tone, h, d, pts, tag) => { sig.push({ tone, h, d, ...(tag ? (typeof tag === "object" ? tag : { tag }) : {}) }); score += pts || 0; };
    if (!Lo.n28) return { level: "none", score: 0, sig, Lo };
    if (Lo.acwr != null && !Lo.young) {
      const q = Lo.acwr - 1;
      if (Lo.acwr > 1.5) add("warn", T("Load jumped up", "Belastung stark gestiegen"), T(`Last 7 days ${pctTxt(q)} above your 4-week average (ratio ${acwrTxt(Lo.acwr)}) – clearly more than you're used to. Pay attention to how you feel.`, `Letzte 7 Tage ${pctTxt(q)} über deinem 4-Wochen-Schnitt (Verhältnis ${acwrTxt(Lo.acwr)}) – deutlich mehr, als du gewohnt bist. Achte darauf, wie du dich fühlst.`), 2);
      else if (Lo.acwr > 1.3) add("warn", T("Load clearly up", "Belastung deutlich gestiegen"), T(`Last 7 days ${pctTxt(q)} above your 4-week average (ratio ${acwrTxt(Lo.acwr)}) – more than usual. Notice how you recover.`, `Letzte 7 Tage ${pctTxt(q)} über deinem 4-Wochen-Schnitt (Verhältnis ${acwrTxt(Lo.acwr)}) – mehr als sonst. Achte darauf, wie du dich erholst.`), 1);
      else if (Lo.acwr < 0.8) add("info", T("Less than usual", "Weniger als sonst"), T(`Last 7 days ${pctTxt(q)} below your 4-week average – a recovery week, or room for more.`, `Letzte 7 Tage ${pctTxt(q)} unter deinem 4-Wochen-Schnitt – eine Erholungswoche oder Luft nach oben.`));
      else add("good", T("Load in your usual range", "Belastung im üblichen Bereich"), T(`Last 7 days close to your 4-week average (ratio ${acwrTxt(Lo.acwr)}, usual range 0.8–1.3).`, `Letzte 7 Tage nah an deinem 4-Wochen-Schnitt (Verhältnis ${acwrTxt(Lo.acwr)}, üblicher Bereich 0,8–1,3).`));
    }
    if (Lo.active14) {
      const s0 = score;
      if (Lo.rest7 === 0) add("warn", T("No rest day in 7 days", "Kein Ruhetag in 7 Tagen"), T("Muscles grow during rest – plan at least one or two days off a week.", "Muskeln wachsen in der Pause – plane mindestens ein bis zwei freie Tage pro Woche ein."), 1.5, "tired");
      else if (Lo.rest7 === 1) add("info", T("1 rest day in the last 7 days", "1 Ruhetag in den letzten 7 Tagen"), T("OK for a strong week – two are better in the long run.", "Für eine starke Woche okay – auf Dauer sind zwei besser."), 0.5);
      else add("good", T(`${Lo.rest7} rest days in the last 7 days`, `${Lo.rest7} Ruhetage in den letzten 7 Tagen`), T("Enough time to recover between sessions.", "Genug Zeit zur Erholung zwischen den Einheiten."));
      if (Lo.streak >= 7) add("warn", T(`${Lo.streak} days in a row`, `${Lo.streak} Tage am Stück`), T("Long streaks without a break pile up fatigue – even if every session feels fine.", "Lange Serien ohne Pause stauen Ermüdung an – auch wenn sich jede Einheit gut anfühlt."), 1, "tired");
      score = s0 + Math.min(2, score - s0);   // rest days and streak are the same story – together at most 2 points
    }
    const P = Lo.perf, tr = P.up + P.down + P.flat;
    if (tr >= 3 && P.down / tr >= 0.5) add("warn", T(`Weaker in ${P.down} of ${tr} exercises`, `Schwächer bei ${P.down} von ${tr} Übungen`), T("Your latest values are below your usual ones (adjusted for exercise order) – a typical sign of fatigue.", "Deine letzten Werte liegen unter deinen üblichen (bereinigt um die Reihenfolge) – ein typisches Zeichen für Ermüdung."), 2, "tired");
    else if (tr >= 2 && P.down / tr >= 0.34) add("info", T(`Weaker in ${P.down} of ${tr} exercises`, `Schwächer bei ${P.down} von ${tr} Übungen`), T("Keep an eye on it – one bad day is normal.", "Im Auge behalten – ein schwacher Tag ist normal."), 0.5);
    else if (tr && P.up >= P.down && P.up) add("good", T(`Stronger in ${P.up} of ${tr} exercises`, `Stärker bei ${P.up} von ${tr} Übungen`), T("Your latest values beat your usual ones – your body is keeping up.", "Deine letzten Werte übertreffen deine üblichen – dein Körper kommt mit."), tr >= 3 && !P.down && P.up / tr >= 0.6 ? -0.5 : 0);
    const high = Object.entries(Lo.avg28).filter(([, v]) => v > 22).sort((x, y) => y[1] - x[1]);
    if (high.length) add("warn", T(`A lot of volume: ${high.map(([g]) => groupName(g)).join(", ")}`, `Viel Volumen: ${high.map(([g]) => groupName(g)).join(", ")}`), T(`${high.map(([g, v]) => `${groupName(g)} ${nf0.format(v)}`).join(", ")} hard sets a week (last 4 weeks). 10–20 per muscle group is plenty for most people.`, `${high.map(([g, v]) => `${groupName(g)} ${nf0.format(v)}`).join(", ")} harte Sätze pro Woche (letzte 4 Wochen). 10–20 pro Muskelgruppe reichen den meisten.`), 1);
    const F = a.food, w = R.wAvg;
    if (F.full >= 5 && w) {
      const pk = F.p / w;
      if (pk < 1.4) add("warn", T("Little protein for your training", "Wenig Eiweiß fürs Training"), T(`Ø ${nf1.format(pk)} g per kg body weight – for building muscle 1.6–2.2 g are recommended.`, `Ø ${nf1.format(pk)} g pro kg Körpergewicht – für Muskelaufbau werden 1,6–2,2 g empfohlen.`), 0.5, { dom: "f" });
      else if (pk >= 1.6) add("good", T("Enough protein", "Genug Eiweiß"), T(`Ø ${nf1.format(pk)} g per kg body weight.`, `Ø ${nf1.format(pk)} g pro kg Körpergewicht.`), 0, { dom: "f" });
    }
    const kg = +db.settings.goals.kcal || 0;
    if (!hideK() && F.full >= 5 && kg && F.kcal < kg * 0.75 && Lo.acwr != null && Lo.acwr >= 1) add("warn", T("Eating well below your goal", "Deutlich unter deinem Kalorienziel"), T(`Ø ${nf0.format(F.kcal)} of ${nf0.format(kg)} kcal while training a lot – recovery suffers.`, `Ø ${nf0.format(F.kcal)} von ${nf0.format(kg)} kcal bei viel Training – das bremst die Erholung.`), 0.5, { dom: "f" });
    if (a.body.ch != null && w && a.body.ch / w < -0.01 * Math.max(1, daysBetween(R.p.from, R.end) / 7) && Lo.acwr != null && Lo.acwr >= 1) add("info", T("Losing weight fast", "Schnelle Gewichtsabnahme"), T(`${nf1.format(a.body.ch)} kg in this period while training hard – keep protein up.`, `${nf1.format(a.body.ch)} kg im Zeitraum bei hartem Training – Eiweiß hochhalten.`), 0.5, { dom: "b" });
    // 1.9.1 · "time to recover" needs a real fatigue signal (weaker performance, no rest day, long streak) – the ratio alone never does it
    const tired = sig.some((x) => x.tag === "tired");
    const level = score >= 3 && tired ? "rest" : score >= 1.5 ? "care" : "go";
    return { level, score, sig, Lo };
  }
  const VERDICT = {
    go: { col: "var(--pos)", hex: "#51D694", h: () => T("Keep going.", "Weitermachen."), d: () => T("Your load fits what you are used to and nothing points to fatigue. No reason to slow down.", "Deine Belastung passt zu dem, was du gewohnt bist, und nichts deutet auf Ermüdung hin. Kein Grund, kürzerzutreten.") },
    care: { col: "var(--warn)", hex: "#F2A93B", h: () => T("Watch your recovery.", "Auf Erholung achten."), d: () => T("One or two signals point to fatigue. Add an extra rest day or an easy session in the next days and sleep enough.", "Ein, zwei Signale deuten auf Ermüdung. Plane in den nächsten Tagen einen zusätzlichen Ruhetag oder eine lockere Einheit ein und schlaf genug.") },
    rest: { col: "var(--neg)", hex: "#F56353", h: () => T("Time to recover.", "Gönn dir Ruhe."), d: () => T("Several signals together – including tiredness in your training – suggest your body could use a break. Consider 2–3 days off or a lighter week: same weights, about half the sets.", "Mehrere Signale zusammen – auch Müdigkeit im Training – sprechen dafür, dass dir eine Pause guttut. Denk über 2–3 freie Tage oder eine leichtere Woche nach: gleiche Gewichte, etwa halb so viele Sätze.") },
    none: { col: "var(--faint)", hex: "#5B555D", h: () => T("Not enough training data.", "Zu wenig Trainingsdaten."), d: () => T("No workouts in the four weeks before the end of this period – the load check needs a few weeks of training.", "Keine Trainings in den vier Wochen vor Ende des Zeitraums – für die Einschätzung braucht es ein paar Wochen Training.") }
  };
  /* weeks (up to 4 months) or months: training, food and body weight per bucket – for the charts */
  /* 2.2 · buckets for the charts: days (a week), weeks (up to 4 months) or months */
  const bucketUnit = (p) => (periodLen(p) <= 10 ? "d" : periodLen(p) > 122 ? "m" : "w");
  const bucketName = (p) => ({ d: T("day", "Tag"), w: T("week", "Woche"), m: T("month", "Monat") })[bucketUnit(p)];
  const bucketPer = (p) => ({ d: T("Per day", "Pro Tag"), w: T("Per week", "Pro Woche"), m: T("Per month", "Pro Monat") })[bucketUnit(p)];
  function repBuckets(R) {
    const p = R.p, long = bucketUnit(p) === "m", out = [];
    if (bucketUnit(p) === "d") for (let d = p.from; d <= p.to; d = addDays(d, 1)) out.push({ from: d, to: d, tick: WD_SHORT()[wdOf(d)], lab: dayTxt(d) });
    else if (long) for (let m = p.from; m <= p.to; m = addMonths(m, 1)) out.push({ from: m, to: minIso(addDays(addMonths(m, 1), -1), p.to), tick: capF(monAb(m)), lab: capF(monthFmt.format(isoDate(m))) });
    else for (let w = weekStart(p.from); w <= p.to; w = addDays(w, 7)) { const a = w < p.from ? p.from : w, b = minIso(addDays(w, 6), p.to); out.push({ from: a, to: b, tick: dayMonth.format(isoDate(a)).replace(/\.$/, ""), lab: `${dayMonth.format(isoDate(a))} – ${dayMonth.format(isoDate(b))}` }); }
    const D = derived(), fd = R.cur.food.daily;
    const cAll = R.cmpFull, shift = daysBetween(R.c.from, p.from);
    return out.map((bk) => {
      const run = bk.from > R.end, to = minIso(bk.to, R.end);
      let dur = 0, n = 0, vol = 0, sets = 0, km = 0;
      for (const [d, x] of R.cur.daily) if (d >= bk.from && d <= to) { dur += x.dur; n += x.n; vol += x.vol; sets += x.sets; km += x.km; }
      let pd = 0; const cf = addDays(bk.from, -shift), ct = addDays(bk.to, -shift);
      for (const [d, x] of cAll.daily) if (d >= cf && d <= ct) pd += x.dur;
      let k = 0, pr = 0, fn = 0; if (fd) for (const [d, x] of fd) if (d >= bk.from && d <= to) { k += x.kcal; pr += x.p; fn++; }
      const ws = db.weights.filter((w) => w.date >= bk.from && w.date <= to);
      void D;
      return { ...bk, run, part: !run && to < bk.to, dur, n, vol, sets, km, cdur: pd, kcal: fn ? k / fn : 0, p: fn ? pr / fn : 0, fdays: fn, w: ws.length ? ws.reduce((s, x) => s + x.kg, 0) / ws.length : null };
    });
  }
  /* best values compared with the comparison period (same level for skills) */
  function repImprovements(R) {
    const a = R.cur, b = R.cmp, all = [];
    for (const [k, cb] of a.best) { const pb = b.best.get(k); if (pb && pb.v > 0) all.push({ ...cb, pv: pb.v, d: cb.v - pb.v, pct: (cb.v - pb.v) / pb.v }); }
    return all.sort((x, y) => y.pct - x.pct);
  }
  /* what to watch and what went well – plain sentences, like a coach would note them */
  function repAlerts2(R, V) {
    const a = R.cur, b = R.cmp, W = [], G = [], I = [], cs = periodShort(R.c);
    const imp = repImprovements(R), up = imp.filter((x) => x.d > 1e-9), down = imp.filter((x) => x.pct < -0.03);
    if (b.dur > 0 && a.n) {
      const q = (a.dur - b.dur) / b.dur;
      if (q >= 0.1) G.push({ h: T(`${pctTxt(q)} more training`, `${pctTxt(q)} mehr Training`), d: T(`${repDur(a.dur)} – ${cs}: ${repDur(b.dur)}.`, `${repDur(a.dur)} – ${cs}: ${repDur(b.dur)}.`) });
      else if (q <= -0.2) W.push({ h: T(`${pctTxt(q)} less training`, `${pctTxt(q)} weniger Training`), d: T(`${repDur(a.dur)} – ${cs}: ${repDur(b.dur)}.`, `${repDur(a.dur)} – ${cs}: ${repDur(b.dur)}.`) });
    }
    if (!a.n && b.n) W.push({ h: T("No training", "Kein Training"), d: T(`Nothing logged – ${cs}: ${pl(b.n, "session")}.`, `Nichts eingetragen – ${cs}: ${pl(b.n, "session")}.`) });
    if (a.prs.length) G.push({ h: pl(a.prs.length, "record"), d: T(`New all-time bests – most recent: ${exName(exOf(a.prs[a.prs.length - 1].ex))}.`, `Neue Bestwerte aller Zeiten – zuletzt: ${exName(exOf(a.prs[a.prs.length - 1].ex))}.`) });
    if (up.length) { const t = up[0], x = exOf(t.id); G.push({ h: T(`Stronger in ${up.length} exercise${up.length === 1 ? "" : "s"}`, `Stärker in ${up.length} Übung${up.length === 1 ? "" : "en"}`), d: T(`Biggest step: ${exName(x)} ${bestFmt(t.kind, t.pv)} → ${bestFmt(t.kind, t.v)} (${pctTxt(t.pct)}).`, `Größter Schritt: ${exName(x)} ${bestFmt(t.kind, t.pv)} → ${bestFmt(t.kind, t.v)} (${pctTxt(t.pct)}).`) }); }
    if (down.length >= 2) W.push({ h: T(`Weaker in ${down.length} exercises`, `Schwächer in ${down.length} Übungen`), d: T(`Below their best value of the comparison period (${cs}): ${down.slice(-3).map((x) => exName(exOf(x.id))).join(", ")}.`, `Unter dem Bestwert des Vergleichszeitraums (${cs}): ${down.slice(-3).map((x) => exName(exOf(x.id))).join(", ")}.`) });
    for (const u of a.lvUp.slice(0, 2)) { const x = exOf(u.id); G.push({ h: T(`New level: ${exName(x)}`, `Neue Stufe: ${exName(x)}`), d: `${lvName(x, u.from)} → ${lvName(x, u.to)}.` }); }
    const wk = Math.max(1, Math.floor(daysBetween(weekStart(R.p.from), weekStart(R.end)) / 7) + 1);
    if (wk >= 3 && a.n) { if (a.weekN === wk) G.push({ h: T(`Trained every week`, `Jede Woche trainiert`), d: T(`${wk} of ${wk} weeks with at least one session.`, `${wk} von ${wk} Wochen mit mindestens einer Einheit.`) }); else if (a.weekN <= wk - 2) W.push({ h: T(`${wk - a.weekN} weeks without training`, `${wk - a.weekN} Wochen ohne Training`), d: T(`Trained in ${a.weekN} of ${wk} weeks.`, `In ${a.weekN} von ${wk} Wochen trainiert.`) }); }
    // muscle groups you trained before and not now
    const gone = GROUPS.filter((g) => (b.grp[g] || 0) >= 6 && !(a.grp[g] || 0));
    if (gone.length && a.sets) W.push({ h: T(`Not trained: ${gone.map(groupName).join(", ")}`, `Nicht trainiert: ${gone.map(groupName).join(", ")}`), d: T(`Comparison period (${cs}): ${gone.map((g) => `${b.grp[g]} sets ${groupName(g)}`).join(", ")}.`, `Im Vergleichszeitraum (${cs}): ${gone.map((g) => `${b.grp[g]} Sätze ${groupName(g)}`).join(", ")}.`) });
    const F = a.food, days = daysBetween(R.p.from, R.end) + 1;
    if (F.days) {
      if (F.pHas) { const q = F.pGoal / F.days; (q >= 0.7 ? G : q < 0.4 ? W : I).push({ dom: "f", h: T(`Protein goal on ${F.pGoal} of ${F.days} days`, `Eiweißziel an ${F.pGoal} von ${F.days} Tagen`), d: T(`Ø ${nf0.format(F.p)} g a day${R.wAvg ? ` · ${nf1.format(F.p / R.wAvg)} g per kg` : ""}.`, `Ø ${nf0.format(F.p)} g pro Tag${R.wAvg ? ` · ${nf1.format(F.p / R.wAvg)} g pro kg` : ""}.`) }); }
      const g = +db.settings.goals.kcal || 0;
      if (g && F.full && !hideK()) { const q = (F.kcal - g) / g; if (Math.abs(q) <= 0.08) G.push({ dom: "f", h: T("Calories on target", "Kalorien im Ziel"), d: T(`Ø ${nf0.format(F.kcal)} kcal against a goal of ${nf0.format(g)}.`, `Ø ${nf0.format(F.kcal)} kcal bei einem Ziel von ${nf0.format(g)}.`) }); else I.push({ dom: "f", h: T(`Calories ${pctTxt(q)} vs. goal`, `Kalorien ${pctTxt(q)} ggü. Ziel`), d: T(`Ø ${nf0.format(F.kcal)} kcal against a goal of ${nf0.format(g)}.`, `Ø ${nf0.format(F.kcal)} kcal bei einem Ziel von ${nf0.format(g)}.`) }); }
      if (F.days < days * 0.5 && days >= 7) I.push({ dom: "f", h: T(`Food logged on ${F.days} of ${days} days`, `Essen an ${F.days} von ${days} Tagen erfasst`), d: T("The averages only count complete days.", "Die Durchschnitte zählen nur vollständige Tage.") });
    }
    if (a.body.ch != null) I.push({ dom: "b", h: T(`Body weight ${a.body.ch > 0 ? "+" : a.body.ch < 0 ? "−" : "±"}${nf1.format(Math.abs(a.body.ch))} kg`, `Körpergewicht ${a.body.ch > 0 ? "+" : a.body.ch < 0 ? "−" : "±"}${nf1.format(Math.abs(a.body.ch))} kg`), d: T(`From the first to the last week, Ø ${nf1.format(a.body.avg)} kg.`, `Von der ersten bis zur letzten Woche, Ø ${nf1.format(a.body.avg)} kg.`) });
    for (const s of V.sig) (s.tone === "warn" ? W : s.tone === "good" ? G : I).push({ h: s.h, d: s.d, load: true, dom: s.dom || "t" });
    if (R.bal) for (const it of R.bal.rec) (it.tone === "warn" ? W : it.tone === "good" ? G : I).push(it);
    const nb = (it) => ({ ...it, h: it.h.replace(/ %/g, " %"), d: it.d.replace(/ %/g, " %") });
    return { warn: W.map(nb), good: G.map(nb), info: I.map(nb) };
  }
  /* the summary in a few plain sentences */
  function repSummary2(R, V) {
    const a = R.cur, b = R.cmp, S = [], cs = periodShort(R.c);
    if (a.n) {
      S.push(T(`${pl(a.n, "session")} with ${repDur(a.dur)} of training on ${pl(a.dayN, "day")}.`, `${pl(a.n, "session")} mit ${repDur(a.dur)} Training an ${onDays(a.dayN)}.`));
      if (b.dur > 0) { const q = (a.dur - b.dur) / b.dur; S.push(Math.abs(q) < 0.03 ? T(`About as much as in the comparison period (${cs}).`, `Etwa so viel wie im Vergleichszeitraum (${cs}).`) : T(`That is ${pctTxt(Math.abs(q)).replace("+", "")} ${q > 0 ? "more" : "less"} than in the comparison period (${cs}${R.running ? ", same number of days" : ""}).`, `Das sind ${pctTxt(Math.abs(q)).replace("+", "")} ${q > 0 ? "mehr" : "weniger"} als im Vergleichszeitraum (${cs}${R.running ? ", bis zum gleichen Tag" : ""}).`)); }
      if (a.vol) S.push(T(`In the gym you moved ${tons(a.vol)} in ${pl(a.sets, "set")}.`, `Im Gym hast du ${tons(a.vol)} in ${pl(a.sets, "set")} bewegt.`));
      if (a.run.km) S.push(T(`You ran ${nf1.format(a.run.km)} km.`, `Du bist ${nf1.format(a.run.km)} km gelaufen.`));
      const rh = R.rh;
      if (rh && rh.top >= 0 && a.n >= 4) S.push(T(`You trained most often on ${WD_LONG()[rh.top]}s${rh.todTop >= 0 ? `, usually ${TOD_NAME()[rh.todTop]}` : ""}.`, `Am häufigsten hast du ${WD_LONG()[rh.top]}s trainiert${rh.todTop >= 0 ? `, meist ${TOD_NAME()[rh.todTop]}` : ""}.`));
      if (a.prs.length) S.push(T(`${pl(a.prs.length, "record")} fell.`, `${capF(pl(a.prs.length, "record"))} ${a.prs.length === 1 ? "ist" : "sind"} gefallen.`));
    } else S.push(T("No training was logged in this period.", "In diesem Zeitraum wurde kein Training eingetragen."));
    const F = a.food;
    if (F.full) S.push(hideK() ? T(`On ${pl(F.full, "day")} with complete food logs you ate Ø ${nf0.format(F.p)} g protein.`, `An ${onDays(F.full)} mit vollständig erfasstem Essen waren es Ø ${nf0.format(F.p)} g Eiweiß.`) : T(`On ${pl(F.full, "day")} with complete food logs you ate Ø ${nf0.format(F.kcal)} kcal and ${nf0.format(F.p)} g protein.`, `An ${onDays(F.full)} mit vollständig erfasstem Essen waren es Ø ${nf0.format(F.kcal)} kcal und ${nf0.format(F.p)} g Eiweiß.`));
    if (a.body.n) S.push(T(`Body weight averaged ${nf1.format(a.body.avg)} kg.`, `Das Körpergewicht lag im Schnitt bei ${nf1.format(a.body.avg)} kg.`));
    if (V.level !== "none") S.push(T(`Load check: ${VERDICT[V.level].h()}`, `Belastung: ${VERDICT[V.level].h()}`));
    return S.map((x) => x.replace(/ %/g, " %"));
  }
  /* ================= 1.8 Reports: more analysis – rhythm, strength curves, balance ================= */
  const WD_SHORT = () => (LANG === "de" ? ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  const WD_LONG = () => (LANG === "de" ? ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"] : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
  const wdOf = (iso) => (isoDate(iso).getDay() + 6) % 7;
  /* when and how regularly you trained: load per day (for the calendar), weekdays, time of day, streaks and breaks */
  function repRhythm(R) {
    const p = R.p, end = R.end, D = derived(), map = new Map(), wd = [0, 0, 0, 0, 0, 0, 0], wdDur = [0, 0, 0, 0, 0, 0, 0], tod = [0, 0, 0, 0];
    for (const s of D.asc) {
      if (s.date < p.from) continue; if (s.date > end) break;
      let x = map.get(s.date); if (!x) map.set(s.date, (x = { L: 0, dur: 0, n: 0, sp: [], names: [] }));
      x.L += sessionLoad(s) || ((s.dur || 0) / 60) * 5; x.dur += s.dur || 0; x.n++;
      if (!x.sp.includes(s.sport)) x.sp.push(s.sport);
      x.names.push(s.name || sportName(s.sport));
      const k = wdOf(s.date); wd[k]++; wdDur[k] += s.dur || 0;
      const h = /^\d{1,2}:/.test(s.time || "") ? parseInt(s.time, 10) : -1;
      if (h >= 0) tod[h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 2 : 3]++;
    }
    const len = daysBetween(p.from, end) + 1;
    let active = 0, streak = 0, run = 0, gap = 0, g = -1;
    for (let i = 0; i < len; i++) {
      const d = addDays(p.from, i);
      if (map.has(d)) { active++; run++; streak = Math.max(streak, run); if (g > gap) gap = g; g = 0; } else { run = 0; if (g >= 0) g++; }
    }
    const Ls = [...map.values()].map((x) => x.L).sort((a, b) => a - b), med = Ls.length ? Ls[Ls.length >> 1] : 0;
    const level = (L) => (!L ? 0 : !med ? 2 : L < med * 0.6 ? 1 : L < med * 1.15 ? 2 : L < med * 1.7 ? 3 : 4);
    const top = wd.indexOf(Math.max(...wd)), todTop = tod.some((v) => v) ? tod.indexOf(Math.max(...tod)) : -1;
    return { map, wd, wdDur, tod, todTop, len, active, streak, gap, perWeek: active / Math.max(1, len / 7), level, top: wd[top] ? top : -1 };
  }
  const TOD_NAME = () => [T("in the morning", "morgens"), T("around noon", "mittags"), T("in the afternoon", "nachmittags"), T("in the evening", "abends")];
  /* strength curves: the order-adjusted best value per workout of your most frequent exercises, with a trend per week (least squares) */
  function repCurves(R, max) {
    const D = derived(), p = R.p, end = R.end, out = [];
    for (const [id, hist] of D.byEx) {
      const x = exOf(id), k = ADJ_METRIC[x.kind]; if (!k) continue;
      let pts = hist.filter((h) => h.s.date >= p.from && h.s.date <= end && h.st[k] > 0);
      if (!pts.length) continue;
      const lv = pts[pts.length - 1].lv; if (hasLv(x)) pts = pts.filter((h) => h.lv === lv);
      if (pts.length < 2) continue;
      const vals = pts.map((h) => ({ d: h.s.date, v: adjOf(h, k), r: h.st[k] }));
      const xs = vals.map((q) => daysBetween(vals[0].d, q.d) / 7), ys = vals.map((q) => q.v), n = vals.length;
      const mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
      let sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); }
      const slope = sxx > 1e-9 ? sxy / sxx : 0, f0 = my + slope * (xs[0] - mx), f1 = my + slope * (xs[n - 1] - mx);
      out.push({ id, x, k, lv: hasLv(x) ? lv : null, vals, n, slope, a: f0, b: f1, ch: f0 > 0 ? (f1 - f0) / f0 : 0, kg: x.kind === "kg", my });
    }
    // most frequent first; on a tie the heavier lift (your main exercises); one per muscle group while there is a choice
    out.sort((a, b) => b.n - a.n || b.kg - a.kg || b.my - a.my);
    const pick = [], groups = new Set(), want = max || 3;
    for (const c of out) if (pick.length < want && !groups.has(c.x.group)) { pick.push(c); groups.add(c.x.group); }
    for (const c of out) if (pick.length < want && !pick.includes(c)) pick.push(c);
    return pick;
  }
  const curveFmt = (c, v) => (c.k === "reps" ? pl(Math.round(v * 10) / 10, "rep") : METRIC[c.k].fmt(v));
  const slopeTxt = (c) => { const v = c.slope, a = Math.abs(v), s = v > 0 ? "+" : v < 0 ? "−" : "±"; return c.k === "reps" ? T(`${s}${nf1.format(a)} reps a week`, `${s}${nf1.format(a)} Wdh. pro Woche`) : T(`${s}${nf1.format(a)} kg a week`, `${s}${nf1.format(a)} kg pro Woche`); };
  /* push / pull / legs / core: sets per side, with a plain recommendation */
  const BAL_GROUPS = { push: ["Brust", "Schultern", "Trizeps"], pull: ["Rücken", "Bizeps"], legs: ["Beine", "Po"], core: ["Bauch"] };
  const BAL_COL = { push: "#EBAD71", pull: "#71C3EB", legs: "#71EBD0", core: "#EB8471" };
  const balName = (k) => ({ push: T("Push", "Drücken"), pull: T("Pull", "Ziehen"), legs: T("Legs", "Beine"), core: T("Core", "Rumpf") })[k];
  function repBalance(R) {
    const g = R.cur.grp, fb = (g["Ganzkörper"] || 0) / 3, sum = (l) => l.reduce((s, k) => s + (g[k] || 0), 0);
    const v = { push: sum(BAL_GROUPS.push) + fb, pull: sum(BAL_GROUPS.pull) + fb, legs: sum(BAL_GROUPS.legs) + fb, core: sum(BAL_GROUPS.core) };
    const tot = v.push + v.pull + v.legs + v.core; if (tot < 24) return null;
    const wks = Math.max(1, (daysBetween(R.p.from, R.end) + 1) / 7), ratio = v.push > 0 ? v.pull / v.push : null, upper = v.push + v.pull, legShare = (v.push + v.pull + v.legs) ? v.legs / (v.push + v.pull + v.legs) : 0;
    const rt = ratio == null ? "–" : `1 : ${nf1.format(ratio)}`, rec = [], perW = (x) => Math.max(2, Math.ceil(x / wks));
    if (v.push >= 8 && v.pull < v.push * 0.8) rec.push({ tone: "warn", bal: true, h: T("Pulling falls short", "Ziehen kommt zu kurz"), d: T(`Push : pull = ${rt}. About ${perW(v.push - v.pull)} more sets of back or biceps a week would even it out – good for shoulders and posture.`, `Drücken : Ziehen = ${rt}. Rund ${perW(v.push - v.pull)} Sätze Rücken oder Bizeps mehr pro Woche gleichen es aus – gut für Schultern und Haltung.`) });
    else if (v.pull >= 8 && v.push < v.pull * 0.6) rec.push({ tone: "info", bal: true, h: T("Pushing falls short", "Drücken kommt zu kurz"), d: T(`Push : pull = ${rt}. About ${perW(v.pull * 0.8 - v.push)} more sets of chest, shoulders or triceps a week.`, `Drücken : Ziehen = ${rt}. Rund ${perW(v.pull * 0.8 - v.push)} Sätze Brust, Schultern oder Trizeps mehr pro Woche.`) });
    if (upper >= 12 && v.legs < upper * 0.3) rec.push({ tone: "warn", bal: true, h: T("Legs fall short", "Beine kommen zu kurz"), d: T(`Only ${nf0.format(legShare * 100)} % of your sets were legs or glutes. About ${perW(upper * 0.5 - v.legs)} more leg sets a week – your biggest muscles.`, `Nur ${nf0.format(legShare * 100)} % deiner Sätze waren Beine oder Po. Rund ${perW(upper * 0.5 - v.legs)} Beinsätze mehr pro Woche – deine größten Muskeln.`) });
    if (!rec.length) rec.push({ tone: "good", bal: true, h: T("Balanced training", "Ausgewogen trainiert"), d: T(`Push : pull = ${rt}, legs ${nf0.format(legShare * 100)} % of the sets.`, `Drücken : Ziehen = ${rt}, Beine ${nf0.format(legShare * 100)} % der Sätze.`) });
    return { v, tot, ratio, rt, legShare, rec, wks };
  }
  /* everything a report needs, computed once */
  function buildReport2(p, mode, focus) {
    const R = buildReport(p, mode), f = focus || "all";
    R.focus = f; R.rlen = daysBetween(p.from, R.end) + 1;
    R.wAvg = R.cur.body.n ? R.cur.body.avg : weightAt(R.end);
    R.rh = repRhythm(R); R.cv = repCurves(R, 3); R.bal = repBalance(R);
    R.V = loadVerdict(R);
    R.fx = repFoodX(p.from, R.end); R.fxB = repFoodX(R.c.from, R.cEnd);   // 2.2 · food in detail
    R.wg = repWeekGoal(R); R.rep = repRepeat(p.from, R.end); R.repB = repRepeat(R.c.from, R.cEnd);
    R.Aall = repAlerts2(R, R.V); R.A = repAlertsFor(R, f);
    R.S = f === "food" ? repSummaryFood(R) : f === "train" ? repSummaryTrain(R) : repSummary2(R, R.V);
    R.imp = repImprovements(R);
    R.bk = repBuckets(R);
    return R;
  }

  /* ================= 1.7 Reports: the story – full-bleed scenes that unfold while you scroll ================= */
  const REP_LONG_KEY = "pft.repLong", PDF_THEME_KEY = "pft.pdfTheme";
  const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const repLong = () => (state.repLong == null ? (state.repLong = lsGet(REP_LONG_KEY, "0") === "1") : state.repLong);
  const pdfTheme = () => state.pdfTheme || (state.pdfTheme = lsGet(PDF_THEME_KEY, "light") === "dark" ? "dark" : "light");
  const rf = (v) => (Math.round(v * 10) / 10).toString();
  const stNum = (v, fmt) => `<span data-count="${v}" data-fmt="${fmt}">${esc(stFmt(v, fmt))}</span>`;
  function stFmt(v, fmt) {
    if (fmt === "h") return repDur(v);
    if (fmt === "kcal") return `${nf0.format(v)}`;
    if (fmt === "t") return tons(v);
    if (fmt === "km") return `${nf1.format(v)} km`;
    if (fmt === "kg1") return `${nf1.format(v)} kg`;
    if (fmt === "n1") return nf1.format(v);
    return nf0.format(v);
  }
  const stSvg = (inner, ratio) => `<svg viewBox="0 0 400 800" preserveAspectRatio="${ratio || "xMidYMid slice"}">${inner}</svg>`;
  const stGlow = (id, col, cx, cy, r, op) => `<defs><radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${col}" stop-opacity="${op}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient></defs><rect width="400" height="800" fill="url(#${id})"/>`;
  /* hero: your training days of the period as a heartbeat line, repeated like contour lines */
  function stBgHero(R) {
    const len = Math.max(2, daysBetween(R.p.from, R.end) + 1), vals = [];
    for (let i = 0; i < len; i++) { const x = R.cur.daily.get(addDays(R.p.from, i)); vals.push(x ? x.dur : 0); }
    let acc = 0; const cum = vals.map((v) => (acc += v)), max = Math.max(1, acc);
    let s = stGlow("stg-hero", "#4E64F2", "78%", "14%", "70%", ".24");
    for (let k = 0; k < 18; k++) {
      const d = cum.map((v, i) => `${i ? "L" : "M"}${rf(-30 + i * 460 / Math.max(1, len - 1))},${rf(470 - v / max * 330 + k * 19)}`).join("");
      s += `<path d="${d}" fill="none" stroke="#5B6CD2" stroke-opacity="${Math.max(0.03, 0.46 - k * 0.026).toFixed(3)}" stroke-width="${k ? 1 : 2}"/>`;
    }
    return stSvg(s);
  }
  const stBgRings = (col) => stSvg(stGlow("stg-ring", col, "50%", "40%", "58%", ".2") + Array.from({ length: 10 }, (_, i) => `<circle cx="200" cy="320" r="${70 + i * 44}" fill="none" stroke="#fff" stroke-opacity="${(0.075 - i * 0.006).toFixed(3)}"/>`).join(""));
  const stBgGrid = () => { let s = stGlow("stg-grid", "#4E64F2", "50%", "30%", "45%", ".08"); for (let i = -9; i <= 9; i++) s += `<line x1="200" y1="250" x2="${200 + i * 64}" y2="830" stroke="#fff" stroke-opacity=".055"/>`; for (let j = 0; j < 11; j++) { const yy = 270 + Math.pow(j / 10, 1.9) * 560; s += `<line x1="0" x2="400" y1="${rf(yy)}" y2="${rf(yy)}" stroke="#fff" stroke-opacity="${(0.015 + j * 0.006).toFixed(3)}"/>`; } return stSvg(s); };
  const stBgAurora = (cols) => { const pos = [[16, 20], [86, 34], [28, 80], [80, 88], [55, 55]]; return `<div class="aurora" style="background:${cols.slice(0, 5).map((c, i) => `radial-gradient(circle at ${pos[i][0]}% ${pos[i][1]}%, ${c}38 0, ${c}00 ${48}%)`).join(",") || "none"}"></div>`; };
  const stBgTint = (id, col) => stSvg(stGlow(id, col, "12%", "86%", "80%", ".26") + Array.from({ length: 24 }, (_, i) => `<line x1="${-420 + i * 40}" y1="800" x2="${i * 40 + 380}" y2="0" stroke="${col}" stroke-opacity=".05"/>`).join(""));
  const stBgBars = (vals) => { const max = Math.max(1, ...vals), w = 400 / Math.max(1, vals.length); return stSvg(vals.map((v, i) => `<rect x="${rf(i * w + w * 0.16)}" y="${rf(800 - v / max * 540)}" width="${rf(w * 0.68)}" height="${rf(v / max * 540)}" fill="#fff" fill-opacity="${i === vals.length - 1 ? ".085" : ".04"}"/>`).join(""), "none"); };
  const stBgFood = () => stSvg(stGlow("stg-food", "#71EBD0", "80%", "18%", "70%", ".2") + Array.from({ length: 9 }, (_, i) => `<circle cx="${rf(330 - i * 12)}" cy="${rf(140 + i * 8)}" r="${rf(40 + i * 46)}" fill="none" stroke="#71EBD0" stroke-opacity="${(0.09 - i * 0.008).toFixed(3)}"/>`).join(""));
  const stScene = (cls, bg, inner) => `<section class="scene ${cls}"><div class="sc-bg" aria-hidden="true">${bg}</div><div class="sc-in">${inner}</div></section>`;
  const stCard = (it, tone, i) => `<div class="st-card ${tone} rv" style="--d:${i * 80}ms"><b>${esc(it.h)}</b><span>${esc(it.d)}</span></div>`;
  /* ---------- static charts for the story ---------- */
  /* axis: a round step (1, 2, 5 × 10ⁿ) for about four lines, the top a whole number of steps */
  function niceAxis(v) { if (!(v > 0)) return { hi: 1, n: 4 }; const r = v / 4, e = Math.pow(10, Math.floor(Math.log10(r))), m = r / e, st = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e, n = Math.max(1, Math.ceil(v / st - 1e-9)); return { hi: st * n, n }; }
  const niceMax = (v) => niceAxis(v).hi;
  /* bars (this period) with the comparison as thin grey bars behind; optional goal line */
  function stBarsSVG(vals, prev, ticks, o) {
    o = o || {};
    const W = 340, H = o.h || 180, L0 = 40, R0 = 4, T0 = 10, B0 = 20, pw = W - L0 - R0, ph = H - T0 - B0, n = Math.max(1, vals.length);
    const ax = niceAxis(Math.max(1e-9, ...vals, ...(prev || []), o.goal || 0)), hi = ax.hi, Y = (v) => T0 + ph - (v / hi) * ph;
    let s = "";
    for (let k = 0; k <= ax.n; k++) { const v = (hi * k) / ax.n; s += `<line class="g${k ? "" : " z"}" x1="${L0}" x2="${W - R0}" y1="${rf(Y(v))}" y2="${rf(Y(v))}"/><text x="${L0 - 5}" y="${rf(Y(v) + 3)}" text-anchor="end">${esc(o.yfmt ? o.yfmt(v) : nf0.format(v))}</text>`; }
    const slot = pw / n, bw = Math.max(2.5, Math.min(16, slot * 0.46)), stride = Math.ceil(n / 7);
    vals.forEach((v, i) => {
      const cx = L0 + slot * (i + 0.5);
      if (prev && prev[i] > 0) s += `<rect class="bp" x="${rf(cx - bw / 2 - 3)}" y="${rf(Y(prev[i]))}" width="${rf(bw)}" height="${rf(Math.max(0.8, Y(0) - Y(prev[i])))}" rx="2"/>`;
      if (v > 0) s += `<rect class="bc${o.part && o.part[i] ? " part" : ""}" data-i="${i}" style="fill:${o.hl && o.hl.includes(i) ? "var(--accent)" : o.color || "var(--main)"}" x="${rf(cx - bw / 2 + (prev ? 3 : 0))}" y="${rf(Y(v))}" width="${rf(bw)}" height="${rf(Math.max(0.8, Y(0) - Y(v)))}" rx="2"/>`;
      if ((n - 1 - i) % stride === 0) s += `<text x="${rf(cx)}" y="${H - 5}" text-anchor="middle">${esc(ticks[i])}</text>`;
    });
    if (o.goal) s += `<line class="goal" x1="${L0}" x2="${W - R0}" y1="${rf(Y(o.goal))}" y2="${rf(Y(o.goal))}"/>`;
    const vf = o.vfmt || o.yfmt || ((v) => nf0.format(v));
    vals.forEach((v, i) => { s += `<rect class="hit" data-i="${i}" x="${rf(L0 + slot * i)}" y="${T0}" width="${rf(slot)}" height="${ph + B0}"${tipAttr(o.tip ? o.tip(i) : [o.labs ? o.labs[i] : ticks[i], vf(v), prev ? `${o.cmpLab || T("Comparison", "Vergleich")}: ${vf(prev[i] || 0)}` : "", o.goal ? `${T("Goal", "Ziel")}: ${vf(o.goal)}` : ""])}/>`; });
    return `<svg class="rsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || "")}">${s}</svg>`;
  }
  /* a line (body weight): only the points with values */
  function stLineSVG(vals, ticks, o) {
    o = o || {};
    const pts = vals.map((v, i) => [i, v]).filter((q) => q[1] != null); if (pts.length < 2) return "";
    const W = 340, H = o.h || 160, L0 = 40, R0 = 6, T0 = 10, B0 = 20, pw = W - L0 - R0, ph = H - T0 - B0, n = vals.length;
    let lo = Math.min(...pts.map((q) => q[1])), hi = Math.max(...pts.map((q) => q[1])); const pad = Math.max(0.5, (hi - lo) * 0.25); lo -= pad; hi += pad;
    const X = (i) => L0 + (n <= 1 ? 0.5 : i / (n - 1)) * pw, Y = (v) => T0 + ph - ((v - lo) / (hi - lo)) * ph;
    let s = "";
    for (let k = 0; k <= 3; k++) { const v = lo + ((hi - lo) * k) / 3; s += `<line class="g" x1="${L0}" x2="${W - R0}" y1="${rf(Y(v))}" y2="${rf(Y(v))}"/><text x="${L0 - 5}" y="${rf(Y(v) + 3)}" text-anchor="end">${esc(nf1.format(v))}</text>`; }
    const P = pts.map((q) => `${rf(X(q[0]))},${rf(Y(q[1]))}`).join(" ");
    s += `<polygon class="ar" points="${rf(X(pts[0][0]))},${rf(T0 + ph)} ${P} ${rf(X(pts[pts.length - 1][0]))},${rf(T0 + ph)}"/><polyline class="ml" points="${P}"/>`;
    s += pts.map((q, j) => `<circle class="nd" data-i="${j}" cx="${rf(X(q[0]))}" cy="${rf(Y(q[1]))}" r="2.6"/>`).join("");
    pts.forEach((q, j) => { const xa = j ? (X(pts[j - 1][0]) + X(q[0])) / 2 : L0, xb = j < pts.length - 1 ? (X(q[0]) + X(pts[j + 1][0])) / 2 : W - R0; s += `<rect class="hit" data-i="${j}" x="${rf(xa)}" y="${T0}" width="${rf(Math.max(3, xb - xa))}" height="${ph + B0}"${tipAttr([o.labs ? o.labs[q[0]] : ticks[q[0]], o.vfmt ? o.vfmt(q[1]) : nf1.format(q[1])])}/>`; });
    const stride = Math.ceil(n / 6);
    vals.forEach((_, i) => { if ((n - 1 - i) % stride === 0) s += `<text x="${rf(X(i))}" y="${H - 5}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${esc(ticks[i])}</text>`; });
    return `<svg class="rsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || "")}">${s}</svg>`;
  }
  /* tap a bar, a point or a day: a small label with the values (data-tip = "title|line|line") */
  const tipAttr = (lines) => ` data-tip="${esc(lines.filter((x) => x != null && x !== "").join("|"))}"`;
  /* training calendar: a month as a calendar sheet with sport dots, longer periods as a year grid (weeks × weekdays) */
  const CAL_LV = ["#14151C", "#0E1545", "#17237C", "#4E64F2", "#8F97CF"];
  const CAL_LV_LIGHT = ["#ECEEF5", "#D3D9FB", "#A6B2F8", "#6B7EF4", "#2F43C9"];
  const calLv = () => (document.documentElement.dataset.theme === "light" ? CAL_LV_LIGHT : CAL_LV);
  function stCalSVG(rh, R) {
    const p = R.p, end = R.end, today = todayISO(), first = weekStart(p.from), total = daysBetween(p.from, p.to) + 1;
    const tip = (d, x) => (x ? [dayTxt(d), x.names.slice(0, 3).join(", ") + (x.names.length > 3 ? " …" : ""), `${durTxt(x.dur)}${x.n > 1 ? ` · ${pl(x.n, "session")}` : ""}`] : [dayTxt(d), d === today ? T("Not trained yet", "Noch kein Training") : T("Rest day", "Ruhetag")]);
    let s = "";
    if (total <= 42) {
      const W = 340, gap = 4, cw = (W - 6 * gap) / 7, ch = 36, head = 16, rows = Math.ceil((daysBetween(first, p.to) + 1) / 7), H = head + rows * (ch + gap);
      WD_SHORT().forEach((w, c) => { s += `<text x="${rf(c * (cw + gap) + cw / 2)}" y="10" text-anchor="middle">${esc(w)}</text>`; });
      for (let i = 0; i < total; i++) {
        const d = addDays(p.from, i), idx = daysBetween(first, d), c = idx % 7, r = Math.floor(idx / 7), x = c * (cw + gap), y = head + r * (ch + gap), fut = d > end;
        const it = rh.map.get(d), lv = fut ? 0 : rh.level(it ? it.L : 0), dl = `style="--k:${Math.round((i / total) * 600)}ms"`;
        s += `<g class="cell${d === today ? " today" : ""}" data-i="${i}" ${dl}><rect x="${rf(x)}" y="${rf(y)}" width="${rf(cw)}" height="${ch}" rx="8" class="${fut ? "fut" : ""}" style="fill:${fut ? "none" : calLv()[lv]}"/>`;
        s += `<text class="dn${document.documentElement.dataset.theme === "light" ? (lv >= 3 ? " wt" : "") : lv >= 4 ? " dk" : lv ? " lt" : ""}" x="${rf(x + 7)}" y="${rf(y + 14)}">${+d.slice(8)}</text>`;
        if (it) it.sp.slice(0, 3).forEach((sp, j) => { s += `<circle cx="${rf(x + cw - 8 - j * 8)}" cy="${rf(y + ch - 8)}" r="2.8" style="fill:${(SPORTS[sp] || {}).color || "#90929E"}" class="sd"/>`; });
        if (!fut) s += `<rect class="hit" data-i="${i}" x="${rf(x)}" y="${rf(y)}" width="${rf(cw)}" height="${ch}"${tipAttr(tip(d, it))}/>`;
        s += "</g>";
      }
      return `<svg class="rsvg rcal" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T("Training calendar", "Trainingskalender"))}">${s}</svg>`;
    }
    const weeks = Math.ceil((daysBetween(first, p.to) + 1) / 7), L0 = 22, T0 = 14, W = 340, cell = Math.min(18, (W - L0) / weeks), sz = cell * 0.8, H = T0 + 7 * cell;
    [0, 2, 4].forEach((r) => { s += `<text x="0" y="${rf(T0 + r * cell + sz * 0.8)}">${esc(WD_SHORT()[r])}</text>`; });
    let lastX = -99;
    for (let w = 0; w < weeks; w++) {
      const ws = addDays(first, w * 7);
      for (let k = 0; k < 7; k++) { const d = addDays(ws, k); if (d.slice(8) === "01" && d >= p.from && d <= p.to) { const x = L0 + w * cell; if (x - lastX >= 24) { s += `<text x="${rf(x)}" y="9">${esc(capF(monAb(d)))}</text>`; lastX = x; } } }
    }
    for (let i = 0; i < total; i++) {
      const d = addDays(p.from, i), idx = daysBetween(first, d), w = Math.floor(idx / 7), r = idx % 7, x = L0 + w * cell, y = T0 + r * cell, fut = d > end, it = rh.map.get(d), lv = fut ? 0 : rh.level(it ? it.L : 0);
      s += `<g class="cell${d === today ? " today" : ""}" data-i="${i}" style="--k:${Math.round((w / weeks) * 700)}ms"><rect x="${rf(x)}" y="${rf(y)}" width="${rf(sz)}" height="${rf(sz)}" rx="${rf(sz * 0.24)}" class="${fut ? "fut" : ""}" style="fill:${fut ? "none" : calLv()[lv]}"/>`;
      if (!fut) s += `<rect class="hit" data-i="${i}" x="${rf(x - (cell - sz) / 2)}" y="${rf(y - (cell - sz) / 2)}" width="${rf(cell)}" height="${rf(cell)}"${tipAttr(tip(d, it))}/>`;
      s += "</g>";
    }
    return `<svg class="rsvg rcal grid" viewBox="0 0 ${W} ${rf(H)}" role="img" aria-label="${esc(T("Training calendar", "Trainingskalender"))}">${s}</svg>`;
  }
  const calLegend = (month) => `<div class="legend rv"><span class="calkey">${esc(T("less", "weniger"))}${calLv().map((c) => `<i style="background:${c}"></i>`).join("")}${esc(T("more", "mehr"))}</span>${month ? `<span><i class="dotkey" style="background:var(--main-light)"></i>${esc(T("dots = sports", "Punkte = Sportarten"))}</span>` : ""}</div>`;
  /* one exercise: order-adjusted value per workout as a line, the trend dashed in yellow */
  function stCurveSVG(c, R) {
    const W = 340, H = 124, L0 = 44, R0 = 8, T0 = 10, B0 = 18, pw = W - L0 - R0, ph = H - T0 - B0, span = Math.max(1, daysBetween(R.p.from, R.end));
    const X = (d) => L0 + clamp(daysBetween(R.p.from, d) / span, 0, 1) * pw, vs = c.vals.flatMap((q) => [q.v, q.r]).concat([c.a, c.b]);
    let lo = Math.min(...vs), hi = Math.max(...vs); const pad = Math.max(c.k === "reps" ? 0.6 : 1.2, (hi - lo) * 0.2); lo -= pad; hi += pad; if (lo < 0) lo = 0;
    const Y = (v) => T0 + ph - ((v - lo) / (hi - lo)) * ph, yl = (v) => (c.k === "reps" ? nf1.format(v) : nf.format(Math.round(v)));
    let s = "";
    for (let k = 0; k <= 2; k++) { const v = lo + ((hi - lo) * k) / 2; s += `<line class="g" x1="${L0}" x2="${W - R0}" y1="${rf(Y(v))}" y2="${rf(Y(v))}"/><text x="${L0 - 5}" y="${rf(Y(v) + 3)}" text-anchor="end">${esc(yl(v))}</text>`; }
    const P = c.vals.map((q) => `${rf(X(q.d))},${rf(Y(q.v))}`).join(" "), x0 = X(c.vals[0].d), x1 = X(c.vals[c.n - 1].d);
    s += `<polygon class="ar" points="${rf(x0)},${rf(T0 + ph)} ${P} ${rf(x1)},${rf(T0 + ph)}"/><polyline class="ml" points="${P}"/>`;
    s += `<line class="tr" x1="${rf(x0)}" y1="${rf(Y(c.a))}" x2="${rf(x1)}" y2="${rf(Y(c.b))}"/>`;
    c.vals.forEach((q, i) => { if (Math.abs(q.r - q.v) > q.v * 0.005) s += `<circle class="rl" cx="${rf(X(q.d))}" cy="${rf(Y(q.r))}" r="2.4" data-i="${i}"/>`; s += `<circle class="nd" cx="${rf(X(q.d))}" cy="${rf(Y(q.v))}" r="3" data-i="${i}"/>`; });
    s += `<text x="${L0}" y="${H - 4}">${esc(dayMonth.format(isoDate(R.p.from)))}</text><text x="${W - R0}" y="${H - 4}" text-anchor="end">${esc(dayMonth.format(isoDate(R.end)))}</text>`;
    c.vals.forEach((q, i) => {
      const xa = i ? (X(c.vals[i - 1].d) + X(q.d)) / 2 : L0, xb = i < c.n - 1 ? (X(q.d) + X(c.vals[i + 1].d)) / 2 : W - R0;
      s += `<rect class="hit" data-i="${i}" x="${rf(xa)}" y="${T0}" width="${rf(Math.max(4, xb - xa))}" height="${ph + B0}"${tipAttr([dayTxt(q.d), `${c.k === "reps" ? T("adjusted", "bereinigt") : T("e1RM adjusted", "e1RM bereinigt")}: ${curveFmt(c, q.v)}`, Math.abs(q.r - q.v) > q.v * 0.005 ? `${T("as logged", "tatsächlich")}: ${curveFmt(c, q.r)}` : ""])}/>`;
    });
    return `<svg class="rsvg rcurve" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(exName(c.x))}">${s}</svg>`;
  }
  /* daily calories against the goal */
  function foodDays(R) {
    const out = [], len = daysBetween(R.p.from, R.end) + 1, fd = R.cur.food.daily;
    for (let i = 0; i < len && i < 400; i++) { const d = addDays(R.p.from, i), x = fd && fd.get(d); out.push({ d, kcal: x ? x.kcal : 0, p: x ? x.p : 0, f: x ? x.f : 0, c: x ? x.c : 0, pg: proteinGoalOn(d) }); }
    return out;
  }
  /* load gauge: ratio of the last 7 days to the 4-week average, 0.8–1.3 the usual range */
  function stGauge(acwr, col) {
    const C = 2 * Math.PI * 86 * 0.75, pos = (v) => clamp(v / 2, 0, 1), k = acwr == null ? 0 : pos(acwr);
    const seg = (a, b, c) => `<circle cx="100" cy="100" r="86" fill="none" stroke="${c}" stroke-width="12" stroke-dasharray="${rf(C * (pos(b) - pos(a)))} 999" stroke-dashoffset="${rf(-C * pos(a))}" transform="rotate(135 100 100)" opacity=".28"/>`;
    return `<div class="st-ring st-gauge rv"><svg viewBox="0 0 200 200" aria-hidden="true">${seg(0, 0.8, "#8E8E96")}${seg(0.8, 1.3, "#51D694")}${seg(1.3, 1.5, "#F2A93B")}${seg(1.5, 2, "#F56353")}
      <circle cx="100" cy="100" r="86" class="prog" transform="rotate(135 100 100)" style="stroke:${col};stroke-dasharray:${rf(C)} 999;--c:${rf(C)};--off:${rf(C * (1 - k))}"/></svg>
      <div class="st-ring-in"><b>${esc(acwrTxt(acwr))}</b><span>${esc(T("load ratio", "Belastung"))}</span></div></div>`;
  }
  /* push / pull / legs / core as one bar, the ratio and what to do */
  function balHTML(R) {
    const B = R.bal; if (!B) return "";
    const ks = ["push", "pull", "legs", "core"].filter((k) => B.v[k] > 0);
    return `<h3 class="st-h3 rv">${esc(T("Balance", "Balance"))}</h3>
      <div class="st-bal rv" data-tiphost>${ks.map((k, i) => `<span class="hit" data-i="${i}" style="--w:${(B.v[k] / B.tot).toFixed(3)};background:${BAL_COL[k]}"${tipAttr([balName(k), `${nf0.format((B.v[k] / B.tot) * 100)} % ${T("of the sets", "der Sätze")}`, `${nf1.format(B.v[k] / B.wks)} ${T("sets a week", "Sätze pro Woche")}`, BAL_GROUPS[k].map(groupName).join(", ")])}></span>`).join("")}</div>
      <div class="legend rv">${ks.map((k) => `<span><i style="border-color:${BAL_COL[k]};border-top-width:6px"></i>${esc(balName(k))} ${nf0.format((B.v[k] / B.tot) * 100)} %</span>`).join("")}</div>
      <div class="st-ratio rv"><span class="label">${esc(T("Push : pull", "Drücken : Ziehen"))}</span><b>${esc(B.rt)}</b><small>${esc(T("goal about 1 : 1 or more pull", "Ziel etwa 1 : 1 oder mehr Ziehen"))}</small></div>
      <div class="st-cards">${B.rec.map((it, i) => stCard(it, it.tone === "warn" ? "warn" : it.tone === "good" ? "good" : "", i)).join("")}</div>`;
  }
  /* detailed report: tables */
  function repDetailsHTML(R) {
    if (R.focus === "food") return repDetailsFood(R);
    const a = R.cur, b = R.cmp, cs = periodShort(R.c), out = [];
    const tbl = (head, rows) => `<div class="tablewrap"><table class="reptable"><thead><tr>${head.map((h, i) => `<th${i ? ' class="r"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="r"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    const kp = [[T("Sessions", "Einheiten"), a.n, b.n, n0], [T("Training time", "Trainingszeit"), a.dur, b.dur, repDur], [T("Active days", "Aktive Tage"), a.dayN, b.dayN, n0], [T("Records", "Rekorde"), a.prs.length, b.prs.length, n0], [T("Gym volume", "Gym-Volumen"), a.vol, b.vol, tons], [T("Hard sets", "Harte Sätze"), a.sets, b.sets, n0], [T("Reps", "Wiederholungen"), a.reps, b.reps, n0], [T("Hold time", "Haltezeit"), a.hold, b.hold, secTxt], [T("Runs", "Läufe"), a.run.n, b.run.n, n0], [T("Running distance", "Laufdistanz"), a.run.km, b.run.km, (x) => `${nf1.format(x)} km`], [T("Avg. pace", "Ø Pace"), paceOf(a), paceOf(b), paceTxt, { lower: true }]].filter((r) => r[1] > 0 || r[2] > 0);
    out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("Overview", "Überblick"))}</h2>${tbl(["", T("This period", "Zeitraum"), cs], kp.map(([l, x, y, f, o]) => [esc(l), `<b>${esc(x > 0 ? f(x) : "–")}</b>`, `${esc(y > 0 ? f(y) : "–")}<br>${dlt(x, y, o)}`]))}</section>`);
    if (R.imp.length) out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("All exercises", "Alle Übungen"))}</h2>${tbl([T("Exercise", "Übung"), cs, T("Now", "Jetzt"), "±"], R.imp.map((u) => { const x = exOf(u.id); return [esc(exName(x)) + (u.lv != null && hasLv(x) ? ` <small class="hint">${esc(lvName(x, u.lv))}</small>` : ""), esc(bestFmt(u.kind, u.pv)), `<b>${esc(bestFmt(u.kind, u.v))}</b>`, `<span class="${u.d > 1e-9 ? "pos" : u.pct < -0.03 ? "dn-n" : ""}">${esc(pctTxt(u.pct))}</span>`]; }))}<p class="hint">${esc(T("Best value per exercise: e1RM, best set or longest hold – same level for skills.", "Bestwert je Übung: e1RM, bester Satz oder längste Haltezeit – bei Skills auf derselben Stufe."))}</p></section>`);
    const Lo = R.V.Lo;
    if (Lo.perf.list.length) out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("Form check (last 4 weeks)", "Formcheck (letzte 4 Wochen)"))}</h2>${tbl([T("Exercise", "Übung"), T("Usual", "Üblich"), T("Latest", "Zuletzt"), "±"], Lo.perf.list.slice().reverse().map((q) => { const x = exOf(q.id), fm = (v) => METRIC[q.k].fmt(q.k === "reps" ? Math.round(v * 10) / 10 : v); return [esc(exName(x)), esc(fm(q.ref)), `<b>${esc(fm(q.v))}</b>`, `<span class="${q.t === "up" ? "pos" : q.t === "down" ? "dn-n" : ""}">${esc(pctTxt(q.ch))}</span>`]; }))}<p class="hint">${esc(T("Latest value against the median of the three before it, adjusted for exercise order.", "Letzter Wert gegenüber dem Median der drei davor, bereinigt um die Reihenfolge."))}</p></section>`);
    const g7 = Object.entries(Lo.avg28).sort((x, y) => y[1] - x[1]);
    if (g7.length) out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("Sets per muscle group", "Sätze pro Muskelgruppe"))}</h2>${tbl([T("Muscle group", "Muskelgruppe"), T("Last 7 days", "Letzte 7 Tage"), T("Ø week (4 wks)", "Ø Woche (4 Wo.)")], g7.map(([g, v]) => [`<i class="dot" style="background:${GROUP_COLORS[g]}"></i>${esc(groupName(g))}`, nf0.format(Lo.grp7[g] || 0), `<b class="${v > 22 ? "neg" : v >= 10 ? "pos" : ""}">${nf1.format(v)}</b>`]))}</section>`);
    const bk = R.bk.filter((x) => !x.run);
    if (bk.length > 1 && R.focus === "train") out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(bucketPer(R.p))}</h2>${tbl([T("Period", "Zeitraum"), T("Time", "Zeit"), T("Sessions", "Einh."), T("Volume", "Volumen"), "km"], bk.slice().reverse().map((x) => [esc(x.lab), x.dur ? esc(repDur(x.dur)) : "–", x.n || "–", x.vol ? esc(tons(x.vol)) : "–", x.km ? nf1.format(x.km) : "–"]))}</section>`);
    else if (bk.length > 1) out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(bucketPer(R.p))}</h2>${hideK() ? tbl([T("Period", "Zeitraum"), T("Time", "Zeit"), T("Sessions", "Einh."), T("Protein", "Eiweiß"), "kg"], bk.slice().reverse().map((x) => [esc(x.lab), x.dur ? esc(repDur(x.dur)) : "–", x.n || "–", x.fdays ? `${nf0.format(x.p)} g` : "–", x.w ? nf1.format(x.w) : "–"])) : tbl([T("Period", "Zeitraum"), T("Time", "Zeit"), T("Sessions", "Einh."), "kcal", T("Protein", "Eiweiß"), "kg"], bk.slice().reverse().map((x) => [esc(x.lab), x.dur ? esc(repDur(x.dur)) : "–", x.n || "–", x.fdays ? nf0.format(x.kcal) : "–", x.fdays ? `${nf0.format(x.p)} g` : "–", x.w ? nf1.format(x.w) : "–"]))}</section>`);
    const fd = R.focus === "train" ? [] : foodDays(R).filter((x) => x.kcal > 0 || x.p > 0);
    if (fd.length) out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("Food per day", "Essen pro Tag"))}</h2>${tbl([T("Day", "Tag")].concat(hideK() ? [] : ["kcal"], [T("P", "E"), T("F", "F"), T("C", "KH")]), fd.slice().reverse().slice(0, 120).map((x) => [esc(dayTxt(x.d))].concat(hideK() ? [] : [`<b>${nf0.format(x.kcal)}</b>`], [`<span class="${x.pg && x.p >= x.pg ? "pos" : ""}">${nf0.format(x.p)}</span>`, nf0.format(x.f), nf0.format(x.c)])))}</section>`);
    return out.join("");
  }
  /* scenes reveal once when they come into view; numbers count up; backgrounds move a little slower than the page */
  let storyIO = null, storyTick = 0;
  function countUp(el) {
    const to = Number(el.dataset.count), fmt = el.dataset.fmt, t0 = performance.now(), dur = 1100;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = stFmt(fmt === "kg1" || fmt === "n1" ? to * e : Math.round(to * e), fmt); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
    el.textContent = stFmt(0, fmt); requestAnimationFrame(step);
  }
  function storyAttach(root) {
    if (storyIO) { storyIO.disconnect(); storyIO = null; }
    const st = root.querySelector(".story"); if (!st) return;
    const reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (reduce || !("IntersectionObserver" in window) || state.storyStatic) { st.classList.add("static"); st.querySelectorAll(".rv").forEach((el) => el.classList.add("in")); return; }
    storyIO = new IntersectionObserver((list) => list.forEach((e) => { if (!e.isIntersecting) return; e.target.classList.add("in"); e.target.querySelectorAll("[data-count]").forEach(countUp); storyIO.unobserve(e.target); }), { rootMargin: "0px 0px -6% 0px", threshold: 0.1 });
    st.querySelectorAll(".rv").forEach((el) => storyIO.observe(el));
    storyScroll();
  }
  function storyScroll() {
    const st = document.querySelector("#view .story"); if (!st) return;
    const vh = window.innerHeight;
    if (!st.classList.contains("static")) st.querySelectorAll(".sc-bg").forEach((bg) => { const s = bg.parentElement.getBoundingClientRect(); if (s.bottom < -80 || s.top > vh + 80) return; bg.style.transform = `translate3d(0,${(-s.top * 0.12).toFixed(1)}px,0)`; });
    const pr = st.querySelector(".st-prog"); if (pr) { const b = st.getBoundingClientRect(), k = Math.max(0, Math.min(1, -b.top / Math.max(1, b.height - vh))); pr.style.transform = `scaleX(${k.toFixed(3)})`; }
  }
  window.addEventListener("scroll", () => { if (!storyTick) storyTick = requestAnimationFrame(() => { storyTick = 0; storyScroll(); }); }, { passive: true });

  /* ================= 1.7 Reports: PDF – light (print look: ivory, navy, Source Serif) or dark (the app: Barlow, yellow) =================
     Short = two pages; detailed = cover with contents, numbered chapters, tables and an appendix with every workout. */
  const PDF_THEMES = {
    light: { name: "light", bg: "#FBF9F4", panel: "#F3EFE6", ink: "#15171C", soft: "#3A3E46", muted: "#736E64", faint: "#A59F93", line: "#D9D2C4", hair: "#E8E2D6", acc: "#13294B", gold: "#9A7A42",
      pos: "#2B6A4A", neg: "#9F3129", warn: "#9A7A42", prevBar: "#D2C9B8", bar: "#13294B", food: "#3E7A6A", fT: "sr", fB: "r", fBB: "s", fK: "s", kTrack: 1.15, upper: false },
    dark: { name: "dark", bg: "#07080A", panel: "#0F1015", ink: "#F0F6F7", soft: "#C6D0D2", muted: "#90929E", faint: "#585A61", line: "#252930", hair: "#171822", acc: "#84F230", gold: "#84F230",
      pos: "#51D694", neg: "#F56353", warn: "#F2A93B", prevBar: "#2E303C", bar: "#4E64F2", food: "#71EBD0", fT: "c", fB: "r", fBB: "s", fK: "cs", kTrack: 1, upper: true }
  };
  let pdfLoading = null;
  function loadPdfLib() {
    if (window.PFTPDF) return Promise.resolve();
    if (!pdfLoading) pdfLoading = new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "pdf.js?v=cbf6e112"; sc.onload = () => res(); sc.onerror = () => { pdfLoading = null; rej(new Error("pdf.js")); }; document.head.appendChild(sc); });
    return pdfLoading;
  }
  function repPdfBytes(R, long, themeName) {
    const P = window.PFTPDF, Tm = PDF_THEMES[themeName === "dark" ? "dark" : "light"], dark = Tm.name === "dark";
    const D = P.doc(), M = 52, CW = D.W - 2 * M, TOP = 92, BOT = D.H - 68, a = R.cur, b = R.cmp, p = R.p, V = R.V, A = R.A;
    const created = dateFmt.format(new Date()), range = `${dayMonth.format(isoDate(p.from))} – ${dateFmt.format(isoDate(p.to))}`;
    const FT = R.focus !== "food", FF = R.focus !== "train", repWord = R.focus === "food" ? T("Personal nutrition report", "Persönlicher Ernährungsbericht") : R.focus === "train" ? T("Personal training report", "Persönlicher Trainingsbericht") : T("Personal report · training & food", "Persönlicher Bericht · Training & Essen");
    const cs = periodShort(R.c), kindTxt = (p.type === "c" ? T("Report", "Bericht") : repKindName(p.type)) + (R.focus && R.focus !== "all" ? ` · ${focusName(R.focus)}` : ""), title = periodName(p), up = (s) => (Tm.upper ? String(s).toUpperCase() : String(s));
    const tx = (x, y, s, font, size, color, o) => D.text(x, y, unitize(s), { font, size, color, ...(o || {}) });
    const kick = (x, y, s, col, o) => tx(x, y, String(s).toUpperCase(), Tm.fK, 6.8, col || Tm.muted, { track: Tm.kTrack, ...(o || {}) });
    const hair = (x1, y1, x2, col, lw) => D.line([[x1, y1], [x2, y1]], { color: col || Tm.line, lw: lw || 0.5, cap: 0 });
    let y = 0, chap = 0, coverIdx = null; const toc = [];
    const paint = () => D.rect(0, 0, D.W, D.H, { fill: Tm.bg });
    const brand = (x, yb, big) => {
      if (dark) { let xx = x; for (const [ch, col] of [["P", Tm.ink], ["F", Tm.acc], ["T", Tm.ink]]) xx += tx(xx, yb, ch, "c", big ? 26 : 15, col); return; }
      const w = tx(x, yb, "PFT", "ss", big ? 21 : 13, Tm.acc, { track: big ? 1.4 : 0.9 });
      D.line([[x + w + (big ? 10 : 8), yb - (big ? 16 : 10)], [x + w + (big ? 10 : 8), yb + 2]], { color: Tm.gold, lw: 0.6, cap: 0 });
      tx(x + w + (big ? 19 : 15), yb - (big ? 2 : 1.2), "PERSONAL FITNESS", "s", big ? 7.6 : 6.2, Tm.muted, { track: 1.9 });
    };
    const newPage = () => { D.page(); paint(); brand(M, 46); tx(M + CW, 45, P.fit(`${kindTxt} · ${title}`.toUpperCase(), CW - 170, 6.6, Tm.fK, Tm.kTrack), Tm.fK, 6.6, Tm.muted, { track: Tm.kTrack, align: "right" }); hair(M, 60, M + CW, dark ? Tm.line : Tm.acc, dark ? 0.5 : 0.7); y = TOP; };
    const ensure = (h) => { if (y + h > BOT) newPage(); };
    const sec = (t, need) => {
      if (y > TOP + 4) { if (y > TOP + (BOT - TOP) * 0.55) newPage(); else { y += 22; ensure((need || 80) + 60); } }
      chap++; const num = String(chap).padStart(2, "0"); toc.push({ num, t, page: D.pages.length });
      if (dark) { tx(M, y + 18, num, "c", 18, Tm.acc); tx(M + 29, y + 18, String(t).toUpperCase(), "c", 18, Tm.ink, { track: 0.3 }); } else { kick(M, y + 4, num, Tm.gold); tx(M, y + 27, t, "sr", 21, Tm.ink); }
      hair(M, y + 37, M + CW); y += 56;
    };
    const h2 = (t, need, note) => { ensure((need || 50) + 30); if (dark) tx(M, y + 12, String(t).toUpperCase(), "c", 12.5, Tm.ink, { track: 0.4 }); else { D.rect(M, y - 2, 16, 1.1, { fill: Tm.gold }); tx(M, y + 13, t, "sr", 13.5, Tm.ink); } if (note) tx(M + CW, y + 12, note, Tm.fB, 7.4, Tm.muted, { align: "right" }); y += 26; };
    const para = (text, o) => { o = o || {}; const f = o.font || Tm.fB, size = o.size || 9, lh = o.lh || size * 1.5, w = o.w || CW, x = o.x || M; for (const ln of P.wrap(text, size, f, w)) { ensure(lh); tx(x, y + size, ln, f, size, o.color || Tm.soft); y += lh; } y += o.after != null ? o.after : 6; };
    const legend = (x, yy, items) => { let xx = x; for (const [label, col, kind] of items) { if (kind === "line") D.line([[xx, yy - 2.6], [xx + 12, yy - 2.6]], { color: col, lw: 1.4 }); else if (kind === "dash") D.line([[xx, yy - 2.6], [xx + 12, yy - 2.6]], { color: col, lw: 1, dash: [2.2, 1.8] }); else D.rect(xx, yy - 5.6, 7, 6, { fill: col }); xx += 16 + tx(xx + 16, yy, label, Tm.fB, 7.2, Tm.muted) + 14; } };
    const delta = (x, yy, cur, prev, lower) => { if (!(prev > 0)) { if (cur > 0) tx(x, yy, T("new", "neu"), Tm.fB, 7.4, Tm.muted); return; } const q = (cur - prev) / prev, good = Math.abs(q) < 0.005 ? null : lower ? q < 0 : q > 0; const w = tx(x, yy, pctTxt(q), Tm.fBB, 7.4, good ? Tm.pos : Tm.muted); tx(x + w + 4, yy, `${T("vs", "ggü.")} ${cs}`, Tm.fB, 7.4, Tm.muted); };
    /* four key figures between two rules */
    const figures = (cols) => {
      ensure(90); const y0 = y, w4 = CW / cols.length;
      D.line([[M, y0], [M + CW, y0]], { color: dark ? Tm.line : Tm.acc, lw: dark ? 0.6 : 1, cap: 0 });
      cols.forEach(([lab, val, cur, prev, lower, col], i) => {
        const x = M + i * w4 + (i ? 12 : 0), w = w4 - (i ? 12 : 0) - 4;
        if (i) D.line([[M + i * w4, y0 + 12], [M + i * w4, y0 + 66]], { color: Tm.hair, lw: 0.6, cap: 0 });
        kick(x, y0 + 19, P.fit(lab, w, 6.8, Tm.fK, Tm.kTrack));
        const fnt = dark ? "c" : "sr"; let size = dark ? 21 : 19; while (size > 11 && P.width(val, size, fnt) > w) size -= 0.5;
        tx(x, y0 + 45, val, fnt, size, col || Tm.ink);
        if (prev != null) delta(x, y0 + 60, cur, prev, lower);
      });
      y = y0 + 76; hair(M, y, M + CW); y += 20;
    };
    const itemH = (it, w) => 25 + P.wrap(it.d, 8.1, Tm.fB, w - 11).length * 10.8;
    const twoLists = (L1, L2, t1, t2, c1, c2) => {
      const gap = 26, colW = (CW - gap) / 2, h = (l) => l.reduce((s, it) => s + itemH(it, colW), 0) || 18, need = 22 + Math.max(h(L1), h(L2)); ensure(need); const y0 = y;
      [[L1, t1, c1, M], [L2, t2, c2, M + colW + gap]].forEach(([list, t, col, x]) => {
        let yy = y0; D.rect(x, yy, colW, 1.4, { fill: col }); kick(x, yy + 13, t, Tm.ink); yy += 22;
        if (!list.length) tx(x, yy + 8, T("Nothing stands out.", "Keine Auffälligkeiten."), Tm.fB, 8.2, Tm.muted);
        for (const it of list) { D.rect(x, yy + 3.6, 3.4, 3.4, { fill: col }); tx(x + 11, yy + 8.5, P.fit(it.h, colW - 11, 8.9, Tm.fBB), Tm.fBB, 8.9, Tm.ink); let ly = yy + 20; for (const ln of P.wrap(it.d, 8.1, Tm.fB, colW - 11)) { tx(x + 11, ly, ln, Tm.fB, 8.1, Tm.muted); ly += 10.8; } yy = ly + 5; }
      });
      y = y0 + need + 10;
    };
    const list1 = (list, t, col) => {
      if (!list.length) return; ensure(40); D.rect(M, y, CW, 1.4, { fill: col }); kick(M, y + 13, t, Tm.ink); y += 24;
      for (const it of list) { const lines = P.wrap(it.d, 8.4, Tm.fB, CW - 190); ensure(Math.max(16, lines.length * 11.4) + 8); D.rect(M, y + 3.6, 3.4, 3.4, { fill: col }); tx(M + 11, y + 8.5, P.fit(it.h, 168, 8.9, Tm.fBB), Tm.fBB, 8.9, Tm.ink); let ly = y + 8.5; for (const ln of lines) { tx(M + 190, ly, ln, Tm.fB, 8.4, Tm.soft); ly += 11.4; } y = Math.max(y + 16, ly - 3) + 4; hair(M, y, M + CW, Tm.hair, 0.4); y += 7; }
      y += 8;
    };
    /* horizontal bars with value and an optional comparison bar */
    const hbars = (rows, o) => {
      o = o || {}; if (!rows.length) return; const lab = 120, valW = 74, dW = 44, bx = M + lab, bw = CW - lab - valW - dW - 6, rh = 21, max = o.max || Math.max(1e-9, ...rows.map((r) => Math.max(r.v, r.pv || 0)));
      ensure(16 + rows.length * rh);
      if (o.legend) { legend(M, y + 6, o.legend); y += 16; }
      rows.forEach((r, i) => {
        const yy = y + i * rh;
        if (dark && r.col) D.rect(M, yy + 4.5, 5, 5, { fill: r.col });
        tx(M + (dark && r.col ? 9 : 0), yy + 9.6, P.fit(r.name, lab - 12, 8.6, Tm.fB), Tm.fB, 8.6, Tm.ink);
        if (o.zone) { const z0 = bx + bw * o.zone[0] / max, z1 = bx + bw * Math.min(o.zone[1], max) / max; D.rect(z0, yy + 1.5, z1 - z0, 13, { fill: dark ? "#162426" : "#E7EDE4" }); }
        D.rect(bx, yy + 3, Math.max(0.8, bw * Math.min(r.v, max) / max), 7, { fill: dark ? r.col || Tm.bar : Tm.bar });
        if (r.pv != null) D.rect(bx, yy + 11.6, Math.max(0.8, bw * Math.min(r.pv, max) / max), 2.6, { fill: Tm.prevBar });
        tx(M + CW - dW - 6, yy + 9.6, r.vt, Tm.fBB, 8.6, Tm.ink, { align: "right" });
        if (r.dt) tx(M + CW, yy + 9.6, r.dt, Tm.fB, 8.2, r.dc || Tm.muted, { align: "right" });
        hair(M, yy + rh - 2.5, M + CW, Tm.hair, 0.4);
      });
      y += rows.length * rh + 8;
    };
    /* bar chart in a box: bars (+ comparison), optional goal line */
    const barChart = (x, yy, w, h, vals, prev, ticks, o) => {
      o = o || {}; const L0 = 40, B0 = 16, T0 = 6, pw = w - L0 - 2, ph = h - B0 - T0, n = Math.max(1, vals.length);
      const ax = niceAxis(Math.max(1e-9, ...vals, ...(prev || []), o.goal || 0)), hi = ax.hi, Y = (v) => yy + T0 + ph - (v / hi) * ph;
      for (let k = 0; k <= ax.n; k++) { const v = hi * k / ax.n; D.line([[x + L0, Y(v)], [x + w, Y(v)]], { color: k ? Tm.hair : Tm.line, lw: k ? 0.45 : 0.7, cap: 0 }); tx(x + L0 - 6, Y(v) + 2.4, o.yfmt ? o.yfmt(v) : nf0.format(v), Tm.fB, 6.3, Tm.muted, { align: "right" }); }
      const slot = pw / n, bw = Math.max(1.6, Math.min(12, slot * 0.4)), stride = Math.ceil(n / 8);
      vals.forEach((v, i) => {
        const cx = x + L0 + slot * (i + 0.5);
        if (prev && prev[i] > 0) D.rect(cx - bw / 2 - 2, Y(prev[i]), bw, Math.max(0.7, Y(0) - Y(prev[i])), { fill: Tm.prevBar });
        if (v > 0) D.rect(cx - bw / 2 + (prev ? 2 : 0), Y(v), bw, Math.max(0.7, Y(0) - Y(v)), { fill: o.hl === i ? (dark ? Tm.acc : Tm.gold) : o.col || Tm.bar });
        if ((n - 1 - i) % stride === 0) tx(cx, yy + h - 2, ticks[i], Tm.fB, 6.3, Tm.muted, { align: "center" });
      });
      if (o.goal) D.line([[x + L0, Y(o.goal)], [x + w, Y(o.goal)]], { color: Tm.ink, lw: 0.8, dash: [2.2, 1.8] });
    };
    const lineChart = (x, yy, w, h, vals, ticks) => {
      const pts = vals.map((v, i) => [i, v]).filter((q) => q[1] != null); if (pts.length < 2) return;
      const L0 = 40, B0 = 16, T0 = 6, pw = w - L0 - 4, ph = h - B0 - T0, n = vals.length;
      let lo = Math.min(...pts.map((q) => q[1])), hi = Math.max(...pts.map((q) => q[1])); const pad = Math.max(0.5, (hi - lo) * 0.25); lo -= pad; hi += pad;
      const X = (i) => x + L0 + (n <= 1 ? 0.5 : i / (n - 1)) * pw, Y = (v) => yy + T0 + ph - (v - lo) / (hi - lo) * ph;
      for (let k = 0; k <= 3; k++) { const v = lo + (hi - lo) * k / 3; D.line([[x + L0, Y(v)], [x + w, Y(v)]], { color: Tm.hair, lw: 0.45, cap: 0 }); tx(x + L0 - 6, Y(v) + 2.4, nf1.format(v), Tm.fB, 6.3, Tm.muted, { align: "right" }); }
      D.poly([[X(pts[0][0]), yy + T0 + ph]].concat(pts.map((q) => [X(q[0]), Y(q[1])]), [[X(pts[pts.length - 1][0]), yy + T0 + ph]]), { fill: P.mix(Tm.acc, Tm.bg, 0.86) });
      D.line(pts.map((q) => [X(q[0]), Y(q[1])]), { color: Tm.acc, lw: 1.5 });
      pts.forEach((q) => D.circle(X(q[0]), Y(q[1]), 1.6, { fill: Tm.acc }));
      const stride = Math.ceil(n / 6); vals.forEach((_, i) => { if ((n - 1 - i) % stride === 0) tx(X(i), yy + h - 2, ticks[i], Tm.fB, 6.3, Tm.muted, { align: i === 0 ? "left" : i === n - 1 ? "right" : "center" }); });
    };
    const twoCharts = (L, Rr) => { const gap = 24, w = (CW - gap) / 2, h = 150; ensure(h + 52); const y0 = y; [[L, M], [Rr, M + w + gap]].forEach(([ch, x]) => { if (!ch) return; kick(x, y0 + 6, ch.t, dark ? Tm.muted : Tm.gold); ch.draw(x, y0 + 14, w, h); if (ch.legend) legend(x, y0 + h + 30, ch.legend); }); y = y0 + h + 44; };
    const table = (cols, rows, o) => {
      o = o || {}; const rh = o.rh || 17, fs = o.fs || 8.2;
      const head = () => { ensure(rh * 2 + 14); let xx = M; cols.forEach((cl) => { kick(cl.r ? xx + cl.w : xx, y + 8, cl.t, Tm.muted, cl.r ? { align: "right" } : {}); xx += cl.w; }); y += 13; hair(M, y, M + CW, dark ? Tm.line : Tm.acc, dark ? 0.6 : 0.8); y += 1; };
      head();
      rows.forEach((row) => {
        const cells = Array.isArray(row) ? row : row.cells, bold = !Array.isArray(row) && row.bold;
        if (y + rh > BOT) { newPage(); head(); }
        let xx = M;
        cells.forEach((cell, i) => { const cl = cols[i], cc = cell && typeof cell === "object" ? cell : { t: cell }, f = cc.b || bold ? Tm.fBB : Tm.fB; let x0 = cl.r ? xx + cl.w : xx; if (cc.dot) { D.rect(xx, y + rh / 2 - 2.6, 5.2, 5.2, { fill: cc.dot }); x0 += 10; } tx(x0, y + rh / 2 + 3, P.fit(cc.t ?? "", cl.w - (cc.dot ? 10 : 0) - 6, fs, f), f, fs, cc.color || Tm.ink, cl.r ? { align: "right" } : {}); xx += cl.w; });
        y += rh; hair(M, y, M + CW, Tm.hair, 0.4);
      });
      y += 10;
    };
    const pc = (q) => ({ t: pctTxt(q), color: Math.abs(q) < 0.03 ? Tm.muted : q > 0 ? Tm.pos : Tm.muted });
    const verdictBlock = () => {
      const Vd = VERDICT[V.level], col = V.level === "go" ? Tm.pos : V.level === "rest" ? Tm.neg : V.level === "care" ? Tm.warn : Tm.muted, Lo = V.Lo;
      ensure(120); const y0 = y;
      D.rrect(M, y0, CW, 74, 6, { fill: dark ? Tm.panel : Tm.panel });
      D.rect(M, y0, 4, 74, { fill: col });
      tx(M + 18, y0 + 26, up(Vd.h()), dark ? "c" : "sr", dark ? 20 : 18, col);
      let ly = y0 + 42; for (const ln of P.wrap(Vd.d(), 8.4, Tm.fB, CW - 200)) { tx(M + 18, ly, ln, Tm.fB, 8.4, Tm.soft); ly += 11; }
      if (V.level !== "none") {
        // scale 0–2 with the usual range and a marker
        const sx = M + CW - 168, sw = 150, sy = y0 + 22, X = (v) => sx + sw * clamp(v / 2, 0, 1);
        kick(sx, sy - 6, T("Load ratio 7 d / 4 wk", "Belastung 7 T. / 4 Wo."));
        [[0, 0.8, Tm.prevBar], [0.8, 1.3, P.mix(Tm.pos, Tm.bg, 0.45)], [1.3, 1.5, P.mix(Tm.warn, Tm.bg, 0.45)], [1.5, 2, P.mix(Tm.neg, Tm.bg, 0.45)]].forEach(([a0, a1, c]) => D.rect(X(a0), sy, X(a1) - X(a0) - 0.6, 6, { fill: c }));
        if (Lo.acwr != null && !Lo.young) { D.tri(X(Lo.acwr) - 4, sy + 9, 8, true, Tm.ink); tx(X(Lo.acwr), sy + 27, acwrTxt(Lo.acwr), Tm.fBB, 8.6, Tm.ink, { align: "center" }); } else tx(sx, sy + 24, T("not enough weeks yet", "noch zu wenige Wochen"), Tm.fB, 7.4, Tm.muted);
        tx(sx, sy + 44, `${T("Rest days", "Ruhetage")} ${Lo.rest7}/7 · ${T("streak", "Serie")} ${Lo.streak} · ↑${Lo.perf.up} ↓${Lo.perf.down}`, Tm.fB, 7.2, Tm.muted);
      }
      y = y0 + 88;
    };
    const finePrint = () => {
      ensure(80); y += 6; hair(M, y, M + CW); y += 14; kick(M, y, T("Notes", "Erläuterungen")); y += 6;
      [!FT ? (hideK() ? T("Protein and macros from your logged meals – food database values or your own entries. Categories as in the food search.", "Eiweiß und Makros aus deinen eingetragenen Mahlzeiten – Werte aus der Lebensmittel-Datenbank oder deine eigenen Angaben. Kategorien wie in der Lebensmittelsuche.") : T("Calories and macros from your logged meals – food database values or your own entries. Categories as in the food search.", "Kalorien und Makros aus deinen eingetragenen Mahlzeiten – Werte aus der Lebensmittel-Datenbank oder deine eigenen Angaben. Kategorien wie in der Lebensmittelsuche.")) : T("Training time and sessions from your logged workouts and activities. Volume = weight × reps of all work sets (warm-ups don't count, drop sets do).", "Trainingszeit und Einheiten aus deinen eingetragenen Trainings und Aktivitäten. Volumen = Gewicht × Wiederholungen aller Arbeitssätze (Aufwärmsätze zählen nicht, Dropsätze schon)."),
        R.running ? T(`Interim report up to ${dateFmt.format(isoDate(R.end))}; comparisons use the same number of days.`, `Zwischenstand bis ${dateFmt.format(isoDate(R.end))}; Vergleiche jeweils bis zum gleichen Tag.`) : T(`Compared with ${periodName(R.c)}.`, `Verglichen mit ${periodName(R.c)}.`),
        !FT ? "" : T("Load = minutes × effort (RPE, RIR or a typical value); the ratio compares the last 7 days with the 4-week average. Strength changes are adjusted for exercise order. A guide, not medical advice.", "Belastung = Minuten × Anstrengung (RPE, RIR oder ein typischer Wert); das Verhältnis vergleicht die letzten 7 Tage mit dem 4-Wochen-Schnitt. Kraftveränderungen sind um die Reihenfolge bereinigt. Eine Orientierung, keine medizinische Beratung."),
        a.food.days ? T(`Nutrition averages count only complete days (${a.food.full} of ${a.food.days} logged) – not today and not days far below your usual.`, `Ernährungs-Durchschnitte zählen nur vollständige Tage (${a.food.full} von ${a.food.days} erfassten) – nicht heute und nicht Tage weit unter dem Üblichen.`) : ""].filter(Boolean).forEach((t) => para(t, { size: 7, lh: 9.8, color: Tm.muted, after: 2 }));
    };
    /* 1.8 · calendar, strength curves and balance */
    const calCols = dark ? CAL_LV : ["#EEE9DE", "#CBD3DD", "#8EA1BB", "#4B678F", "#13294B"];
    const pdfCal = (x, yy, w, h) => {
      const RH = R.rh, first = weekStart(p.from), total = daysBetween(p.from, p.to) + 1;
      if (total <= 42) {
        const rows = Math.ceil((daysBetween(first, p.to) + 1) / 7), g = 3, cw = (w - 6 * g) / 7, chh = Math.min((h - 14 - (rows - 1) * g) / rows, cw * 0.82);
        WD_SHORT().forEach((d, c) => tx(x + c * (cw + g) + cw / 2, yy + 7, d, Tm.fB, 6.3, Tm.muted, { align: "center" }));
        for (let i = 0; i < total; i++) {
          const d = addDays(p.from, i), idx = daysBetween(first, d), c = idx % 7, r = Math.floor(idx / 7), cx = x + c * (cw + g), cy = yy + 12 + r * (chh + g), fut = d > R.end, it = RH.map.get(d), lv = fut ? 0 : RH.level(it ? it.L : 0);
          if (fut) D.rrect(cx, cy, cw, chh, 3, { stroke: Tm.line, lw: 0.5 }); else D.rrect(cx, cy, cw, chh, 3, { fill: calCols[lv] });
          tx(cx + 3.5, cy + 8.5, String(+d.slice(8)), Tm.fB, 6.4, lv >= (dark ? 4 : 3) ? (dark ? "#0E1545" : "#FFFFFF") : lv ? (dark ? "#E6F2F4" : Tm.ink) : Tm.faint);
          if (it) it.sp.slice(0, 3).forEach((sp, j) => D.circle(cx + cw - 4.5 - j * 5, cy + chh - 4.5, 1.6, { fill: (SPORTS[sp] || {}).color || Tm.muted }));
        }
        return;
      }
      const weeks = Math.ceil((daysBetween(first, p.to) + 1) / 7), L0 = 16, cell = Math.min((w - L0) / weeks, (h - 14) / 7), sz = cell * 0.82;
      [0, 2, 4].forEach((r) => tx(x, yy + 12 + r * cell + sz * 0.8, WD_SHORT()[r], Tm.fB, 5.6, Tm.muted));
      let lastX = -99;
      for (let wk = 0; wk < weeks; wk++) for (let k = 0; k < 7; k++) { const d = addDays(first, wk * 7 + k); if (d.slice(8) === "01" && d >= p.from && d <= p.to) { const lx = x + L0 + wk * cell; if (lx - lastX >= 20) { tx(lx, yy + 7, capF(monAb(d)), Tm.fB, 5.8, Tm.muted); lastX = lx; } } }
      for (let i = 0; i < total; i++) {
        const d = addDays(p.from, i), idx = daysBetween(first, d), cx = x + L0 + Math.floor(idx / 7) * cell, cy = yy + 12 + (idx % 7) * cell, fut = d > R.end, it = RH.map.get(d), lv = fut ? 0 : RH.level(it ? it.L : 0);
        if (!fut) D.rect(cx, cy, sz, sz, { fill: calCols[lv] });
      }
    };
    const curveChart = (x, yy, w, h, c) => {
      const L0 = 26, B0 = 12, T0 = 4, pw = w - L0 - 2, ph = h - B0 - T0, span = Math.max(1, daysBetween(p.from, R.end));
      const X = (d) => x + L0 + clamp(daysBetween(p.from, d) / span, 0, 1) * pw, vs = c.vals.map((q) => q.v).concat([c.a, c.b]);
      let lo = Math.min(...vs), hi = Math.max(...vs); const pad = Math.max(c.k === "reps" ? 0.6 : 1.2, (hi - lo) * 0.2); lo = Math.max(0, lo - pad); hi += pad;
      const Y = (v) => yy + T0 + ph - ((v - lo) / (hi - lo)) * ph;
      for (let k = 0; k <= 2; k++) { const v = lo + ((hi - lo) * k) / 2; D.line([[x + L0, Y(v)], [x + w, Y(v)]], { color: k ? Tm.hair : Tm.line, lw: 0.45, cap: 0 }); tx(x + L0 - 4, Y(v) + 2.2, c.k === "reps" ? nf1.format(v) : nf.format(Math.round(v)), Tm.fB, 5.8, Tm.muted, { align: "right" }); }
      const pts = c.vals.map((q) => [X(q.d), Y(q.v)]);
      D.poly([[pts[0][0], yy + T0 + ph]].concat(pts, [[pts[pts.length - 1][0], yy + T0 + ph]]), { fill: P.mix(Tm.bar, Tm.bg, 0.86) });
      D.line(pts, { color: Tm.bar, lw: 1.3 }); pts.forEach((q) => D.circle(q[0], q[1], 1.5, { fill: Tm.bar }));
      D.line([[pts[0][0], Y(c.a)], [pts[pts.length - 1][0], Y(c.b)]], { color: dark ? Tm.acc : Tm.gold, lw: 1, dash: [2.6, 2] });
      tx(x + L0, yy + h - 1, dayMonth.format(isoDate(p.from)), Tm.fB, 5.8, Tm.muted); tx(x + w, yy + h - 1, dayMonth.format(isoDate(R.end)), Tm.fB, 5.8, Tm.muted, { align: "right" });
    };
    const extraTraining = () => {
      const RH = R.rh, wdl = WD_LONG();
      if (RH.active) {
        h2(T("Rhythm", "Rhythmus"), 200, T(`${nf1.format(RH.perWeek)} training days a week`, `${nf1.format(RH.perWeek)} Trainingstage pro Woche`));
        twoCharts({ t: T("Training calendar", "Trainingskalender"), draw: (x, yy, w, h) => pdfCal(x, yy, w, h), legend: [[T("darker = less, lighter = more load", "Farbe = Belastung des Tages"), calCols[3], "bar"]] },
          { t: T("Sessions per weekday", "Einheiten pro Wochentag"), draw: (x, yy, w, h) => barChart(x, yy, w, h, RH.wd, null, WD_SHORT(), { hl: RH.top, yfmt: (v) => nf0.format(v) }) });
        para([T(`Active on ${RH.active} of ${RH.len} days`, `Aktiv an ${RH.active} von ${RH.len} Tagen`), T(`longest streak ${pl(RH.streak, "day")}`, `längste Serie ${pl(RH.streak, "day")}`), RH.gap ? T(`longest break ${pl(RH.gap, "day")}`, `längste Pause ${pl(RH.gap, "day")}`) : "", RH.top >= 0 ? T(`most often on ${wdl[RH.top]}s`, `am häufigsten ${wdl[RH.top]}s`) : "", RH.todTop >= 0 ? T(`usually ${TOD_NAME()[RH.todTop]}`, `meist ${TOD_NAME()[RH.todTop]}`) : ""].filter(Boolean).join(" · ") + ".", { size: 8.2, color: Tm.soft, after: 10 });
      }
      if (R.cv.length) {
        h2(T("Strength curves", "Kraftkurven"), 150, T("order-adjusted · dashed: trend", "bereinigt um die Reihenfolge · gestrichelt: Trend"));
        const gap = 18, n = R.cv.length, w = (CW - gap * (n - 1)) / n, h = 92; ensure(h + 40); const y0 = y;
        R.cv.forEach((c, i) => {
          const x = M + i * (w + gap), pt = pctTxt(c.ch), pw2 = P.width(pt, 8.4, Tm.fBB);
          tx(x, y0 + 8, P.fit(exName(c.x), w - pw2 - 8, 8.4, Tm.fBB), Tm.fBB, 8.4, Tm.ink);
          tx(x + w, y0 + 8, pt, Tm.fBB, 8.4, c.ch > 0.005 ? Tm.pos : Tm.muted, { align: "right" });
          tx(x, y0 + 19, P.fit(`${curveFmt(c, c.a)} → ${curveFmt(c, c.b)} · ${slopeTxt(c)}`, w, 6.6, Tm.fB), Tm.fB, 6.6, Tm.muted);
          curveChart(x, y0 + 26, w, h, c);
        });
        y = y0 + 26 + h + 16;
      }
    };
    const balCols = dark ? BAL_COL : { push: "#B0603F", pull: "#13294B", legs: "#3E7A6A", core: "#9A7A42" };
    const balBlock = () => {
      const B = R.bal; if (!B) return;
      const ks = ["push", "pull", "legs", "core"].filter((k) => B.v[k] > 0);
      h2(T("Balance", "Balance"), 70 + B.rec.length * 24, `${T("Push : pull", "Drücken : Ziehen")} ${B.rt}`);
      let xx = M; ks.forEach((k) => { const w = (CW * B.v[k]) / B.tot; D.rect(xx, y, Math.max(0.6, w - 1.6), 11, { fill: balCols[k] }); xx += w; });
      y += 24; legend(M, y, ks.map((k) => [`${balName(k)} ${nf0.format((B.v[k] / B.tot) * 100)} % · ${nf1.format(B.v[k] / B.wks)} ${T("sets/wk", "Sätze/Wo.")}`, balCols[k], "bar"])); y += 14;
      for (const it of B.rec) { ensure(24); D.rect(M, y + 3.6, 3.4, 3.4, { fill: it.tone === "warn" ? Tm.neg : it.tone === "good" ? Tm.pos : Tm.muted }); tx(M + 11, y + 8.5, it.h, Tm.fBB, 8.6, Tm.ink); y += 12; para(it.d, { x: M + 11, w: CW - 11, size: 8.1, color: Tm.soft, after: 4 }); }
      y += 6;
    };
    const wks = Math.max(1, (daysBetween(p.from, R.end) + 1) / 7), bk = R.bk.filter((x) => !x.run), per = bucketName(p);
    const sports = Object.keys(SPORTS).map((k) => ({ name: sportName(k), col: SPORTS[k].color, v: (a.sp[k] || {}).dur || 0, pv: (b.sp[k] || {}).dur || 0 })).filter((x) => x.v || x.pv).sort((x, y2) => y2.v - x.v);
    const groups = GROUPS.map((g) => ({ name: groupName(g), col: GROUP_COLORS[g], v: (a.grp[g] || 0) / wks })).filter((x) => x.v).sort((x, y2) => y2.v - x.v);
    const fd = foodDays(R);
    /* 2.2 · food in detail: meals, categories, foods, weekdays */
    const foodExtra = () => {
      const FX = R.fx, HK = hideK(), ev = (x) => (HK ? x.p : x.kcal), tot = HK ? FX.P : FX.K; if (!tot) return;
      const ml = MEAL_TYPES.map(([k]) => ({ k, ...(FX.meals[k] || { kcal: 0, p: 0, n: 0, days: new Set() }) })).filter((x) => x.n);
      if (ml.length) { h2(T("Meals", "Mahlzeiten"), 40 + ml.length * 21, HK ? T("share of protein · Ø per day", "Anteil am Eiweiß · Ø pro Tag") : T("share of calories · Ø kcal per day", "Anteil an den Kalorien · Ø kcal pro Tag")); hbars(ml.map((x) => ({ name: mealTypeName(x.k), col: MEAL_COLORS[x.k], v: ev(x), vt: `${nf0.format((ev(x) / tot) * 100)} %`, dt: HK ? `${nf0.format(x.p / Math.max(1, x.days.size))} g` : nf0.format(x.kcal / Math.max(1, x.days.size)) }))); }
      const cats = FX.cats.filter((c) => ev(c) > 0).slice(0, long ? 14 : 6);
      if (cats.length > 1) { h2(HK ? T("Where your protein comes from", "Woher dein Eiweiß kommt") : T("Where your calories come from", "Woher die Kalorien kommen"), 40 + cats.length * 21, T("by category", "nach Kategorie")); hbars(cats.map((c) => ({ name: foodCatName(c.k), col: FOOD_CAT_COL[c.k], v: ev(c), vt: `${nf0.format((ev(c) / tot) * 100)} %`, dt: HK ? `${nf0.format(c.p)} g` : nf0.format(c.kcal) }))); }
      const fl = FX.foods.slice(0, long ? 25 : 8);
      if (fl.length) { h2(T("What you eat most", "Was du am meisten isst"), 40 + fl.length * 18, T(`${FX.foods.length} different foods`, `${FX.foods.length} verschiedene Lebensmittel`)); table([{ t: T("Food", "Lebensmittel"), w: CW - 3 * 80 }, { t: T("Meals", "Mahlzeiten"), w: 80, r: 1 }, { t: HK ? "" : "kcal", w: 80, r: 1 }, { t: T("Protein", "Eiweiß"), w: 80, r: 1 }], fl.map((g) => [{ t: g.name, dot: FOOD_CAT_COL[g.cat] }, String(g.n), HK ? "" : nf0.format(g.kcal), `${nf0.format(g.p)} g`])); }
      const wdN = FX.wd.filter((x) => x.n).length, trd = FX.train.n >= 3 && FX.rest.n >= 3;
      if ((wdN >= 4 && daysBetween(p.from, p.to) > 10) || trd) {
        const wdCh = wdN >= 4 && daysBetween(p.from, p.to) > 10 ? { t: HK ? T("Ø protein per weekday", "Ø Eiweiß pro Wochentag") : T("Ø calories per weekday", "Ø Kalorien pro Wochentag"), draw: (x, yy, w, h) => barChart(x, yy, w, h, FX.wd.map(ev), null, WD_SHORT(), { col: Tm.food, hl: FX.wd.map(ev).indexOf(Math.max(...FX.wd.map(ev))), goal: HK ? 0 : FX.goal, yfmt: (v) => nf0.format(v) }) } : null;
        const trCh = trd ? { t: T("Training days vs. rest days", "Trainingstage vs. Ruhetage"), draw: (x, yy, w, h) => barChart(x, yy, w, h, HK ? [FX.train.p, FX.rest.p] : [FX.train.kcal, FX.rest.kcal, ], HK ? null : null, [T("Training", "Training"), T("Rest", "Ruhe")], { col: Tm.food, yfmt: (v) => nf0.format(v) }), legend: [[HK ? T(`protein ${nf0.format(FX.train.p)} g vs. ${nf0.format(FX.rest.p)} g`, `Eiweiß ${nf0.format(FX.train.p)} g ggü. ${nf0.format(FX.rest.p)} g`) : T(`protein ${nf0.format(FX.train.p)} vs. ${nf0.format(FX.rest.p)} g`, `Eiweiß ${nf0.format(FX.train.p)} ggü. ${nf0.format(FX.rest.p)} g`), Tm.food, "bar"]] } : null;
        if (wdCh || trCh) { h2(T("Patterns", "Muster"), 190); twoCharts(wdCh || trCh, wdCh ? trCh : null); }
      }
    };
    const foodFigs = () => { const F = a.food, G = b.food, HK = hideK(), FX = R.fx;
      return [HK ? [T("Ø protein a day", "Ø Eiweiß pro Tag"), F.days ? `${nf0.format(F.p)} g` : "–", F.p, G.days ? G.p : null] : [T("Ø kcal a day", "Ø kcal pro Tag"), F.full ? nf0.format(F.kcal) : "–", F.kcal, G.full ? G.kcal : null],
        HK ? [T("Protein goal", "Eiweißziel"), F.pHas ? `${F.pGoal} / ${F.days}` : "–", 0, null] : [T("Ø protein a day", "Ø Eiweiß pro Tag"), F.days ? `${nf0.format(F.p)} g` : "–", F.p, G.days ? G.p : null],
        !HK && FX.goal && F.full ? [T("Days in goal", "Tage im Ziel"), `${FX.inG} / ${F.full}`, 0, null] : [T("Days logged", "Erfasste Tage"), String(F.days), F.days, G.days || null],
        a.body.n ? [T("Ø body weight", "Ø Körpergewicht"), `${nf1.format(a.body.avg)} kg`, 0, null] : [T("Days logged", "Erfasste Tage"), String(F.days), 0, null]]; };
    /* ---------- pages ---------- */
    if (long) { D.page(); coverIdx = 0; }
    newPage();
    if (!long) {
      kick(M, y + 2, `${kindTxt}${R.running ? " · " + T("interim report", "Zwischenstand") : ""}`, dark ? Tm.acc : Tm.gold);
      tx(M, y + 36, up(title), dark ? "c" : "sr", dark ? 34 : 31, Tm.ink, { track: dark ? 0.4 : 0 });
      tx(M, y + 54, `${range} · ${T("created", "erstellt am")} ${created}`, Tm.fB, 8.4, Tm.muted);
      y += 78;
    }
    if (long) sec(T("Overview", "Überblick"), 300);
    if (!FT) figures(foodFigs()); else figures([[T("Training time", "Trainingszeit"), repDur(a.dur), a.dur, b.dur], [T("Sessions", "Einheiten"), String(a.n), a.n, b.n],
      a.vol || b.vol ? [T("Gym volume", "Gym-Volumen"), tons(a.vol), a.vol, b.vol] : [T("Running", "Laufen"), `${nf1.format(a.run.km)} km`, a.run.km, b.run.km],
      a.food.full && FF ? (hideK() ? [T("Ø protein a day", "Ø Eiweiß pro Tag"), `${nf0.format(a.food.p)} g`, a.food.p, null] : [T("Ø kcal a day", "Ø kcal pro Tag"), nf0.format(a.food.kcal), a.food.kcal, null]) : [T("Records", "Rekorde"), String(a.prs.length), a.prs.length, b.prs.length]]);
    h2(T("Summary", "Zusammenfassung"), 60);
    para(R.S.join(" "), dark ? { size: 9.8, lh: 14.6, color: Tm.soft, after: 12 } : { font: "sr", size: 10.8, lh: 15.8, color: Tm.ink, after: 12 });
    if (FT) { h2(T("Load & recovery", "Belastung & Erholung"), 110, R.running ? "" : T("as of the end of the period", "Stand Ende des Zeitraums"));
    verdictBlock(); }
    {  // 2.3 · the heading moves to the next page together with its lists (no lonely heading at the bottom of a page)
      const aw = A.warn.slice(0, long ? 6 : 4), ag = A.good.slice(0, long ? 6 : 4), cw2 = (CW - 26) / 2, hh = (l) => l.reduce((s, it) => s + itemH(it, cw2), 0) || 18;
      h2(T("Assessment", "Einschätzung"), Math.min(560, 22 + Math.max(hh(aw), hh(ag))));
      twoLists(aw, ag, T("To watch", "Zu beachten"), T("Went well", "Positiv"), Tm.neg, Tm.pos);
    }
    /* progress */
    if (FT) {
    const upL = R.imp.filter((x) => x.d > 1e-9);
    if (long) sec(T("Training & progress", "Training & Fortschritt"), 220);
    if (upL.length || a.lvUp.length) {
      h2(T(`Where you got stronger (vs. ${cs})`, `Wo du stärker wurdest (ggü. ${cs})`), 80);
      const rows = a.lvUp.map((u) => { const x = exOf(u.id); return [exName(x), { t: lvName(x, u.from), color: Tm.soft }, { t: lvName(x, u.to), b: 1 }, { t: `${T("Level", "Stufe")} ${u.to + 1}`, color: Tm.pos }]; })
        .concat((long ? upL : upL.slice(0, 6)).map((u) => [exName(exOf(u.id)), { t: bestFmt(u.kind, u.pv), color: Tm.soft }, { t: bestFmt(u.kind, u.v), b: 1 }, pc(u.pct)]));
      table([{ t: T("Exercise", "Übung"), w: CW - 3 * 96 }, { t: cs, w: 96, r: 1 }, { t: T("Now", "Jetzt"), w: 96, r: 1 }, { t: "±", w: 96, r: 1 }], rows);
    }
    if (sports.length) { h2(T("Sports", "Sportarten"), 40 + sports.length * 21, T("training time", "Trainingszeit")); hbars(sports.map((x) => ({ name: x.name, col: x.col, v: x.v, pv: x.pv, vt: repDur(x.v), dt: x.pv ? pctTxt((x.v - x.pv) / x.pv) : x.v ? T("new", "neu") : "", dc: x.pv && (x.v - x.pv) / x.pv >= 0.005 ? Tm.pos : Tm.muted })), { legend: [[periodShort(p), Tm.bar, "bar"], [cs, Tm.prevBar, "bar"]] }); }
    { const HR = hxReport(p.from, R.end);   // 2.1 · Hyrox times
      if (HR) {
        h2(`Hyrox · ${HR.s.kind ? typeName(HR.s.kind) : "Hyrox"}`, 150, `${dayTxt(HR.s.date)}${HR.s.hx.cat ? ` · ${hxCat(HR.s.hx.cat)}` : ""}`);
        figures([[T("Total", "Gesamt"), clock(HR.s.dur), 0, null], [T("Running", "Laufen"), HR.st.runN ? clock(HR.st.run) : "–", 0, null], [T("Stations", "Stationen"), HR.st.stN ? clock(HR.st.st) : "–", 0, null], ["Roxzone", HR.st.rox != null ? clock(HR.st.rox) : "–", 0, null]]);
        if (long) { const runs = HR.parts.filter((q) => q.run), sts = HR.parts.filter((q) => !q.run), nR = Math.max(runs.length, sts.length), w4 = CW / 4;
        table([{ t: T("Run", "Lauf"), w: w4 }, { t: T("Time", "Zeit"), w: w4 * 0.7, r: 1 }, { t: "", w: w4 * 0.3 }, { t: "Station", w: w4 * 1.3 }, { t: T("Time", "Zeit"), w: w4 * 0.7, r: 1 }], Array.from({ length: nR }, (_, k) => [runs[k] ? `${runs[k].name} · ${runs[k].sub}` : "", { t: runs[k] ? clock(runs[k].t) : "", b: 1 }, "", sts[k] ? `${sts[k].name} · ${sts[k].sub}` : "", { t: sts[k] ? clock(sts[k].t) : "", b: 1 }])); }
        const bits = [HR.fade != null ? T(`Pace from the first to the last run: ${hxDelta(Math.round(HR.fade))} per km.`, `Tempo vom ersten zum letzten Lauf: ${hxDelta(Math.round(HR.fade))} pro km.`) : "", HR.peers.last ? T(`Same simulation before (${dayTxt(HR.peers.last.date)}): ${clock(HR.peers.last.dur)}.`, `Gleiche Simulation davor (${dayTxt(HR.peers.last.date)}): ${clock(HR.peers.last.dur)}.`) : ""].filter(Boolean); if (bits.length) para(bits.join(" "));
      } }
    if (groups.length) { h2(T("Hard sets per week", "Harte Sätze pro Woche"), 40 + groups.length * 21, T("band: 10–20 sets", "Band: 10–20 Sätze")); hbars(groups.map((x) => ({ name: x.name, col: x.col, v: x.v, vt: nf1.format(x.v) })), { zone: [10, 20], max: Math.max(24, ...groups.map((x) => x.v)) }); }
    if (long) { balBlock(); extraTraining(); }
    if (long && a.prs.length) { h2(T("Records", "Rekorde"), 60, pl(a.prs.length, "record")); table([{ t: T("Date", "Datum"), w: 70 }, { t: T("Exercise", "Übung"), w: CW - 70 - 110 - 90 }, { t: T("Value", "Wert"), w: 110, r: 1 }, { t: "+", w: 90, r: 1 }], a.prs.slice().sort((x, y2) => x.date.localeCompare(y2.date)).map((q) => [{ t: dayMonth.format(isoDate(q.date)), color: Tm.muted }, `${exName(exOf(q.ex))} · ${metricLabel(q.type, q.kind)}`, { t: METRIC[q.type].fmt(q.value), b: 1 }, { t: `+${METRIC[q.type].fmt(q.value - q.prev)}`, color: Tm.pos }])); }
    }
    /* nutrition */
    if (FF && a.food.days) {
      if (long) sec(T("Nutrition & body", "Ernährung & Körper"), 220); else h2(T("Nutrition", "Ernährung"), 200);
      const HK = hideK(), F = a.food, g = HK ? proteinGoal() || 0 : +db.settings.goals.kcal || 0, ev = (x) => (HK ? x.p : x.kcal);
      figures([HK ? [T(`Days complete`, `Vollständige Tage`), String(F.full || 0), 0, null] : [T(`Ø calories (${F.full} days)`, `Ø Kalorien (${F.full} Tage)`), F.full ? `${nf0.format(F.kcal)} kcal` : "–", F.kcal, b.food.full ? b.food.kcal : null], [T("Ø protein", "Ø Eiweiß"), `${nf0.format(F.p)} g`, F.p, b.food.p], [T("Protein per kg", "Eiweiß pro kg"), R.wAvg ? `${nf1.format(F.p / R.wAvg)} g` : "–", 0, null], [T("Protein goal", "Eiweißziel"), F.pHas ? `${F.pGoal} / ${F.days}` : "–", 0, null]]);
      const days = fd.length <= 62 ? fd : null;
      ensure(176); kick(M, y + 4, HK ? (days ? T("Protein per day", "Eiweiß pro Tag") : T(`Ø protein per ${per}`, `Ø Eiweiß pro ${per}`)) : days ? T("Calories per day", "Kalorien pro Tag") : T(`Ø calories per ${per}`, `Ø Kalorien pro ${per}`), dark ? Tm.muted : Tm.gold); y += 10;
      if (days) barChart(M, y, CW, 140, days.map(ev), null, days.map((x) => String(+x.d.slice(8))), { col: Tm.food, goal: g }); else barChart(M, y, CW, 140, bk.map(ev), null, bk.map((x) => x.tick), { col: Tm.food, goal: g });
      y += 148; legend(M, y, [[HK ? T("g protein", "g Eiweiß") : "kcal", Tm.food, "bar"]].concat(g ? [[`${T("Goal", "Ziel")} ${nf0.format(g)}`, Tm.ink, "dash"]] : [])); y += 18;
      if (long && HK) table([{ t: T("Day", "Tag"), w: CW - 3 * 80 }, { t: T("Protein", "Eiweiß"), w: 80, r: 1 }, { t: T("Fat", "Fett"), w: 80, r: 1 }, { t: T("Carbs", "KH"), w: 80, r: 1 }], fd.filter((x) => x.kcal > 0 || x.p > 0).map((x) => [{ t: dayTxt(x.d), color: Tm.soft }, { t: `${nf0.format(x.p)} g`, b: 1, color: x.pg && x.p >= x.pg ? Tm.pos : Tm.ink }, `${nf0.format(x.f)} g`, `${nf0.format(x.c)} g`]), { rh: 14.5, fs: 7.6 });
      else if (long) table([{ t: T("Day", "Tag"), w: CW - 4 * 80 }, { t: "kcal", w: 80, r: 1 }, { t: T("Protein", "Eiweiß"), w: 80, r: 1 }, { t: T("Fat", "Fett"), w: 80, r: 1 }, { t: T("Carbs", "KH"), w: 80, r: 1 }], fd.filter((x) => x.kcal > 0).map((x) => [{ t: dayTxt(x.d), color: Tm.soft }, { t: nf0.format(x.kcal), b: 1 }, { t: `${nf0.format(x.p)} g`, color: x.pg && x.p >= x.pg ? Tm.pos : Tm.ink }, `${nf0.format(x.f)} g`, `${nf0.format(x.c)} g`]), { rh: 14.5, fs: 7.6 });
      if (R.focus === "food" || long) foodExtra();
    }
    /* development */
    const ws = db.weights.filter((w) => w.date >= p.from && w.date <= R.end);
    const trendCh = FT && bk.length > 1 && a.n ? { t: `${T("Training time per", "Trainingszeit pro")} ${per}`, draw: (x, yy, w, h) => barChart(x, yy, w, h, bk.map((q) => q.dur / 3600), bk.map((q) => q.cdur / 3600), bk.map((q) => q.tick), { yfmt: (v) => `${nf.format(Math.round(v * 10) / 10)} h` }), legend: [[periodShort(p), Tm.bar, "bar"], [cs, Tm.prevBar, "bar"]] } : null;
    const wCh = ws.length >= 2 ? { t: T("Body weight", "Körpergewicht"), draw: (x, yy, w, h) => lineChart(x, yy, w, h, ws.map((q) => q.kg), ws.map((q) => dayMonth.format(isoDate(q.date)).replace(/\.$/, ""))), legend: [[`Ø ${nf1.format(a.body.avg)} kg`, Tm.acc, "line"]] } : null;
    const volCh = FT && bk.length > 1 && a.vol ? { t: `${T("Gym volume per", "Gym-Volumen pro")} ${per}`, draw: (x, yy, w, h) => barChart(x, yy, w, h, bk.map((q) => q.vol / 1000), null, bk.map((q) => q.tick), { yfmt: (v) => `${nf.format(Math.round(v * 10) / 10)} t` }), legend: [[T("1 t = 1,000 kg", "1 t = 1.000 kg"), Tm.bar, "bar"]] } : null;
    const fTr = !FT && bk.length > 1 && bucketUnit(p) !== "d" && bk.some((q) => q.fdays) ? { t: hideK() ? `${T("Ø protein per", "Ø Eiweiß pro")} ${per}` : `${T("Ø calories per", "Ø Kalorien pro")} ${per}`, draw: (x, yy, w, h) => barChart(x, yy, w, h, bk.map((q) => (hideK() ? q.p : q.kcal)), null, bk.map((q) => q.tick), { col: Tm.food, goal: hideK() ? proteinGoalOn(R.end) : R.fx.goal, yfmt: (v) => nf0.format(v) }) } : null;
    if (trendCh || wCh || volCh || fTr) {
      if (long) sec(T("Development", "Entwicklung"), 220); else h2(T("Development", "Entwicklung"), 200);
      twoCharts(trendCh || volCh || fTr, wCh || (trendCh ? volCh : null));
      if (long && !FT && bk.length > 1) table([{ t: T("Period", "Zeitraum"), w: CW - 4 * 80 }, { t: T("Days", "Tage"), w: 80, r: 1 }, { t: hideK() ? "" : "kcal", w: 80, r: 1 }, { t: T("Protein", "Eiweiß"), w: 80, r: 1 }, { t: "kg", w: 80, r: 1 }], bk.slice().reverse().map((q) => [q.lab, q.fdays ? String(q.fdays) : "–", hideK() || !q.fdays ? "" : nf0.format(q.kcal), q.fdays ? `${nf0.format(q.p)} g` : "–", q.w ? nf1.format(q.w) : "–"]));
      else if (long && bk.length > 1) table([{ t: T("Period", "Zeitraum"), w: CW - 5 * 70 }, { t: T("Time", "Zeit"), w: 70, r: 1 }, { t: T("Sessions", "Einheiten"), w: 70, r: 1 }, { t: T("Volume", "Volumen"), w: 70, r: 1 }, { t: hideK() ? T("Protein", "Eiweiß") : "kcal", w: 70, r: 1 }, { t: "kg", w: 70, r: 1 }], bk.slice().reverse().map((x) => [x.lab, x.dur ? repDur(x.dur) : "–", String(x.n || "–"), x.vol ? tons(x.vol) : "–", x.fdays ? (hideK() ? `${nf0.format(x.p)} g` : nf0.format(x.kcal)) : "–", x.w ? nf1.format(x.w) : "–"]), { rh: 16 });
    }
    if (long) {
      sec(FT ? T("Notes & load", "Hinweise & Belastung") : T("Notes", "Hinweise"), 120);
      list1(A.warn, T("To watch", "Zu beachten"), Tm.neg); list1(A.good, T("Went well", "Positiv"), Tm.pos); list1(A.info, T("For information", "Zur Information"), dark ? Tm.muted : Tm.gold);
      const Lo = V.Lo, g7 = Object.entries(Lo.avg28).sort((x, y2) => y2[1] - x[1]);
      if (FT && g7.length) { h2(T("Sets per muscle group", "Sätze pro Muskelgruppe"), 60, T("last 4 weeks of the period", "letzte 4 Wochen des Zeitraums")); table([{ t: T("Muscle group", "Muskelgruppe"), w: CW - 2 * 110 }, { t: T("Last 7 days", "Letzte 7 Tage"), w: 110, r: 1 }, { t: T("Ø week", "Ø Woche"), w: 110, r: 1 }], g7.map(([g, v]) => [{ t: groupName(g), dot: GROUP_COLORS[g] }, String(Lo.grp7[g] || 0), { t: nf1.format(v), b: 1, color: v > 22 ? Tm.neg : v >= 10 ? Tm.pos : Tm.ink }])); }
      if (FT && Lo.perf.list.length) { h2(T("Form check", "Formcheck"), 60, T("latest vs. usual, order-adjusted", "zuletzt vs. üblich, bereinigt")); table([{ t: T("Exercise", "Übung"), w: CW - 3 * 96 }, { t: T("Usual", "Üblich"), w: 96, r: 1 }, { t: T("Latest", "Zuletzt"), w: 96, r: 1 }, { t: "±", w: 96, r: 1 }], Lo.perf.list.slice().reverse().map((q) => { const fm = (v) => METRIC[q.k].fmt(q.k === "reps" ? Math.round(v * 10) / 10 : v); return [exName(exOf(q.id)), { t: fm(q.ref), color: Tm.soft }, { t: fm(q.v), b: 1 }, pc(q.ch)]; })); }
      /* appendix: every workout */
      const D2 = derived(), list = D2.asc.filter((s) => s.date >= p.from && s.date <= R.end);
      if (FT && list.length) {
        sec(T("Appendix: workouts", "Anhang: Trainings"), 80);
        table([{ t: T("Date", "Datum"), w: 62 }, { t: T("Workout", "Training"), w: CW - 62 - 90 - 70 - 70 - 70 }, { t: T("Sport", "Sport"), w: 90 }, { t: T("Time", "Zeit"), w: 70, r: 1 }, { t: T("Sets", "Sätze"), w: 70, r: 1 }, { t: T("Volume", "Volumen"), w: 70, r: 1 }],
          list.map((s) => { const t2 = isLift(s) ? sessionTot(s) : null; return [{ t: dayMonth.format(isoDate(s.date)), color: Tm.muted }, s.name || sportName(s.sport), { t: sportName(s.sport), dot: SPORTS[s.sport] ? SPORTS[s.sport].color : Tm.faint }, durTxt(s.dur || 0), t2 ? String(t2.sets) : "–", t2 && t2.vol ? tons(t2.vol) : s.dist ? `${nf1.format(s.dist)} km` : "–"]; }), { rh: 14.5, fs: 7.6 });
      }
    }
    finePrint();
    /* cover (detailed report) */
    if (coverIdx != null) {
      D.use(coverIdx); paint();
      if (dark) D.rect(0, 0, 7, D.H, { fill: Tm.acc }); else { D.rect(0, 0, D.W, 6, { fill: Tm.acc }); D.rect(0, 6, D.W, 1.2, { fill: Tm.gold }); }
      brand(M, 78, true);
      let cy = 292;
      D.rect(M, cy - 34, 38, 1.4, { fill: Tm.gold });
      kick(M, cy - 14, `${kindTxt}${R.running ? " · " + T("interim report", "Zwischenstand") : ""}`, dark ? Tm.acc : Tm.gold);
      const main = up(title), f = dark ? "c" : "sr"; let size = dark ? 62 : 52; while (size > 22 && P.width(main, size, f) > CW) size -= 2;
      tx(M, cy + size * 0.78, main, f, size, Tm.ink, { track: dark ? 0.4 : 0 }); cy += size * 0.78 + 30;
      tx(M, cy, repWord, dark ? "cs" : "si", dark ? 15 : 16, Tm.soft); cy += 24;
      tx(M, cy, `${T("Period", "Zeitraum")}  ${range}`, Tm.fB, 9, Tm.muted); cy += 14;
      tx(M, cy, `${T("Created on", "Erstellt am")}  ${created}`, Tm.fB, 9, Tm.muted);
      cy = 540; kick(M, cy, T("Contents", "Inhalt"), dark ? Tm.acc : Tm.gold); cy += 12;
      for (const t of toc) {
        hair(M, cy, M + CW, Tm.hair, 0.5);
        tx(M, cy + 15, t.num, dark ? "c" : "ss", dark ? 11 : 10, dark ? Tm.acc : Tm.gold);
        const tw = tx(M + 28, cy + 15, t.t, dark ? Tm.fB : "sr", dark ? 10.5 : 11, Tm.ink), pn = String(t.page), pw2 = P.width(pn, 9.5, Tm.fB);
        D.line([[M + 28 + tw + 8, cy + 14.5], [M + CW - pw2 - 8, cy + 14.5]], { color: Tm.faint, lw: 0.6, dash: [0.6, 2.6] });
        tx(M + CW, cy + 15, pn, Tm.fB, 9.5, Tm.muted, { align: "right" }); cy += 22;
      }
      hair(M, cy, M + CW, Tm.hair, 0.5); hair(M, D.H - 72, M + CW);
      tx(M, D.H - 58, T("Prepared by PFT from your logged workouts, meals and body weight. A guide for your training – not medical advice.", "Erstellt von PFT aus deinen eingetragenen Trainings, Mahlzeiten und Gewichten. Eine Orientierung fürs Training – keine medizinische Beratung."), Tm.fB, 7.4, Tm.faint);
    }
    const n = D.pages.length;
    D.pages.forEach((_, i) => { if (i === coverIdx) return; D.use(i); hair(M, D.H - 48, M + CW); tx(M, D.H - 35, `${repWord} · ${T("created", "erstellt am")} ${created}`, Tm.fB, 6.8, Tm.faint); tx(M + CW, D.H - 35, T(`Page ${i + 1} of ${n}`, `Seite ${i + 1} von ${n}`), Tm.fB, 6.8, Tm.muted, { align: "right" }); });
    return D.bytes(`${kindTxt} ${title}`);
  }
  async function pdfShare(bytes, name) {
    const nv = await nativeShare(name, bytes); if (nv) return nv === "aborted" ? "shared" : nv;
    const blob = new Blob([bytes], { type: "application/pdf" });
    try { const file = new File([blob], name, { type: "application/pdf" }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return "shared"; } } catch (e) { if (e && e.name === "AbortError") return "aborted"; }
    const url = URL.createObjectURL(blob), el = document.createElement("a"); el.href = url; el.download = name; document.body.appendChild(el); el.click(); el.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return "downloaded";
  }
  async function repPdf(kind) {
    const top = state.stack[state.stack.length - 1], p = top && top.v === "report" ? periodFromId(top.p) : null; if (!p) return;
    toast(T("Creating PDF …", "PDF wird erstellt …"));
    try {
      await loadPdfLib();
      const f = repFocus(), R = buildReport2(p, p.type === "y" ? "prev" : state.repCmp, f), long = kind === "long";
      const bytes = repPdfBytes(R, long, pdfTheme());
      state.lastPdf = bytes;
      const name = `PFT ${p.type === "c" ? T("Report", "Bericht") : repKindName(p.type)}${f !== "all" ? ` ${focusName(f)}` : ""} ${p.type === "c" ? `${p.from} bis ${p.to}` : periodName(p)}${long ? ` (${T("detailed", "ausführlich")})` : ""}.pdf`.replace(/[\\/:*?"<>|]/g, "-").replace(/[–—]/g, "-");
      const r = await pdfShare(bytes, name);
      if (r === "downloaded") toast(T("PDF saved", "PDF gespeichert"));
    } catch (e) { toast(T("The PDF could not be created – are you online for the first time?", "Das PDF konnte nicht erstellt werden – zum ersten Mal online?")); }
  }
  /* 2.1 · Hyrox in the report: best simulation or race of the period */
  function hxReportHTML(R) {
    const H = hxReport(R.p.from, R.end); if (!H) return "";
    const it = (l, v) => `<div><span class="label">${esc(l)}</span><b>${esc(v)}</b></div>`;
    return `<h3 class="st-h3 rv">Hyrox</h3><div class="st-facts rv">${it(H.s.kind ? typeName(H.s.kind) : "Hyrox", clock(H.s.dur))}${it(T("Running", "Laufen"), H.st.runN ? clock(H.st.run) : "–")}${it(T("Stations", "Stationen"), H.st.stN ? clock(H.st.st) : "–")}${it("Roxzone", H.st.rox != null ? clock(H.st.rox) : "–")}</div>
      <p class="st-p small rv">${esc(dayTxt(H.s.date))}${H.s.hx.cat ? ` · ${esc(hxCat(H.s.hx.cat))}` : ""}${H.fade != null ? ` · ${esc(T(`first to last run ${hxDelta(Math.round(H.fade))} per km`, `vom ersten zum letzten Lauf ${hxDelta(Math.round(H.fade))} pro km`))}` : ""}${H.peers.last ? ` · ${esc(T(`the same one before: ${clock(H.peers.last.dur)}`, `die gleiche davor: ${clock(H.peers.last.dur)}`))}` : ""}</p>`;
  }


  /* ================= 2.1 · Hyrox: calculations and pages ================= */
  const hxAmount = (g) => (g.n ? T(`${nf0.format(g.n)} reps`, `${nf0.format(g.n)} Wdh.`) : `${nf0.format(g.d)} m`);
  const hxWeight = (g) => (g.w ? `${HX[g.k].w === 2 ? "2 × " : ""}${kg(g.w)}` : "");
  const hxSub = (g) => [hxAmount(g), hxWeight(g)].filter(Boolean).join(" · ");
  const hxFmt = (f) => ({ full: T("Full race", "Ganzes Rennen"), h1: T("Stations 1–4", "Stationen 1–4"), h2: T("Stations 5–8", "Stationen 5–8"), half: T("Everything halved", "Alles halb"), st: T("Single stations", "Einzelne Stationen"), own: T("Own order", "Eigene Reihenfolge") })[f] || "";
  const hasHx = (s) => !!(s && s.sport === "hyrox" && s.hx && s.hx.seg && s.hx.seg.length);
  const hxOf = () => (db.settings.hx = db.settings.hx || cleanHxSet(null));
  /* number of the run in front of every part: "Laufen 3" */
  const hxLabel = (seg, i) => { const g = seg[i], runs = seg.filter((x) => x.k === "run").length; return g.k === "run" && runs > 1 ? `${hxName("run")} ${seg.slice(0, i + 1).filter((x) => x.k === "run").length}` : hxName(g.k); };

  /* totals: only what was measured. full = every part has a time */
  function hxStats(hx) {
    const r = { run: 0, runN: 0, runT: 0, st: 0, stN: 0, stT: 0, rox: null, runs: [], full: hx.seg.length > 0 };
    hx.seg.forEach((g, i) => {
      if (g.k === "run") { r.runN++; if (g.t) { r.run += g.t; r.runT++; } r.runs.push({ i, d: g.d, t: g.t || null, pace: g.t && g.d ? (g.t / g.d) * 1000 : null }); }
      else { r.stN++; if (g.t) { r.st += g.t; r.stT++; } }
      if (!g.t) r.full = false;
      if (g.rx != null) r.rox = (r.rox || 0) + g.rx;
    });
    if (hx.rox != null) r.rox = hx.rox;
    r.sum = r.run + r.st + (r.rox || 0);
    return r;
  }
  /* the same simulation = same parts in the same order, same category */
  const hxKey = (hx) => `${hx.cat}|${hx.seg.map((g) => `${g.k}${g.n ? "x" + g.n : g.d}`).join(",")}`;
  const hxTime = (s) => `${s.date} ${s.time || "00:00"} ${s.created || ""}`;
  function hxPeers(s) {
    const key = hxKey(s.hx), all = db.sessions.filter((x) => x.id !== s.id && hasHx(x) && hxKey(x.hx) === key && hxStats(x.hx).full && x.dur > 0);
    const before = all.filter((x) => hxTime(x) < hxTime(s)).sort((a, b) => hxTime(b).localeCompare(hxTime(a)));
    return { last: before[0] || null, best: all.reduce((a, x) => (!a || x.dur < a.dur ? x : a), null), n: all.length };
  }
  /* best time per station with the same distance/reps and weight – also from single-station sessions */
  const hxPartKey = (g) => `${g.k}|${g.n ? "x" + g.n : g.d}|${g.w || ""}`;
  function hxBests(skip) {
    const m = new Map();
    for (const s of db.sessions) { if (!hasHx(s) || s.id === skip) continue; for (const g of s.hx.seg) { if (!g.t) continue; const k = hxPartKey(g), c = m.get(k); if (!c || g.t < c.t) m.set(k, { t: g.t, date: s.date, g }); } }
    return m;
  }
  function hxMost(s) {
    const B = hxBests(s.id); let any = false, top = null;
    s.hx.seg.forEach((g, i) => { if (g.k === "run" || !g.t) return; const b = B.get(hxPartKey(g)); if (!b) return; any = true; const d = g.t - b.t; if (d > 0 && (!top || d > top.d)) top = { d, g, i, best: b }; });
    return { any, top };
  }
  const hxDelta = (d) => (d === 0 ? "±0:00" : `${d > 0 ? "+" : "−"}${clock(Math.abs(d))}`);

  /* ---------- running simulation ---------- */
  const simPhases = (m) => m.seg.flatMap((_, i) => (m.rox && i < m.seg.length - 1 ? [{ i }, { i, rx: true }] : [{ i }]));
  function simState(m, now) {
    const P = simPhases(m), k = m.taps.length - 1, done = k >= P.length, t0 = m.taps[0], end = done ? m.taps[P.length] : Math.max(now, m.taps[Math.max(0, k)] || now);
    const at = (j) => Math.round((m.taps[j] - t0) / 1000);
    return { P, k, done, on: k >= 0 && !done, total: k < 0 ? 0 : (end - t0) / 1000, part: k < 0 || done ? 0 : (end - m.taps[k]) / 1000, dur: (j) => (j < m.taps.length - 1 ? at(j + 1) - at(j) : null), at };
  }
  /* whole seconds from the tap times, so the parts always add up to the total */
  function simHx(m) {
    const S = simState(m, 0), seg = m.seg.map((g) => ({ ...g, t: null }));
    S.P.forEach((p, j) => { const t = S.dur(j); if (t == null) return; if (p.rx) seg[p.i].rx = t; else seg[p.i].t = Math.max(1, t); });
    return { hx: { f: m.f, cat: m.cat, seg }, total: m.taps.length > 1 ? S.at(m.taps.length - 1) : 0 };
  }
  /* seconds shown for the running workout (Heute, Training, live) */
  const draftSec = () => (!draft ? 0 : draft.sim ? simState(draft.sim, Date.now()).total : (Date.now() - draft.start) / 1000);

  const simPhaseName = (m, p) => (p.rx ? T("Roxzone", "Roxzone") : hxLabel(m.seg, p.i));
  function viewSim(d) {
    const m = d.sim, S = simState(m, Date.now()), head = `${esc(hxFmt(m.f))}${m.cat ? ` · ${esc(hxCat(m.cat))}` : ""}`;
    const cur = S.on ? S.P[S.k] : null, next = S.k < 0 ? S.P[0] : S.on ? S.P[S.k + 1] : null, segOf = (p) => m.seg[p.i];
    const rows = S.P.map((p, j) => { const t = S.dur(j), on = S.on && j === S.k; return `<div class="simrow${p.rx ? " rx" : ""}${on ? " on" : ""}"><span>${esc(simPhaseName(m, p))}${p.rx ? "" : ` <small>${esc(hxSub(segOf(p)))}</small>`}</span><b>${t != null ? clock(t) : on ? "●" : "–"}</b></div>`; }).join("");
    if (S.done) {
      const H = simHx(m).hx, st = hxStats(H), kind = m.kind || (m.f === "st" || m.f === "own" ? "Training" : "Simulation");
      return `<div class="sim done">${backBar()}<span class="label">${head}</span><h1 class="vtitle">${esc(T("Done!", "Geschafft!"))}</h1><div class="simtot">${clock(S.total)}</div>
        ${st3([T("Running", "Laufen"), st.runN ? clock(st.run) : "–"], [T("Stations", "Stationen"), st.stN ? clock(st.st) : "–"], ["Roxzone", st.rox != null ? clock(st.rox) : "–"])}
        <div class="seg three" role="group" aria-label="${esc(T("Type", "Art"))}">${SPORTS.hyrox.types.map((k) => `<button data-action="sim-kind" data-arg="${k}" aria-pressed="${k === kind}">${esc(typeName(k))}</button>`).join("")}</div>
        <button class="addbig" data-action="sim-save">${esc(T("Save", "Speichern"))}</button>
        <div class="simfoot"><button class="linkbtn" data-action="sim-back">‹ ${esc(T("Undo last tap", "Letzten Tipp zurücknehmen"))}</button><button class="linkbtn danger" data-action="sim-end">${esc(T("Discard", "Verwerfen"))}</button></div>
        <section class="card simlist">${rows}</section></div>`;
    }
    const g = cur && !cur.rx ? segOf(cur) : null;
    return `<div class="sim">${backBar()}
      <div class="simtop"><span class="label">${head}</span><div class="simtot" data-simtot role="timer" aria-label="${esc(T("Total time", "Gesamtzeit"))}">${clock(S.total)}</div></div>
      <div class="simcur${cur && cur.rx ? " rx" : ""}">${cur ? `<span class="label">${esc(cur.rx ? T(`Change to part ${cur.i + 2} of ${m.seg.length}`, `Wechsel zu Abschnitt ${cur.i + 2} von ${m.seg.length}`) : T(`Part ${cur.i + 1} of ${m.seg.length}`, `Abschnitt ${cur.i + 1} von ${m.seg.length}`))}</span><h2>${esc(simPhaseName(m, cur))}</h2><p>${g ? esc(hxSub(g)) : esc(T("On your way to the next part", "Auf dem Weg zum nächsten Abschnitt"))}</p><b class="simseg" data-simseg>${clock(S.part)}</b>`
        : `<span class="label">${esc(T("Ready?", "Bereit?"))}</span><h2>${esc(simPhaseName(m, next))}</h2><p>${esc(hxSub(segOf(next)))}</p>`}</div>
      <button class="simgo" data-action="${cur ? "sim-next" : "sim-go"}"><b>${esc(!cur ? T("Go", "Los") : next ? T("Next", "Weiter") : T("Finish", "Ziel"))}</b>${cur && next ? `<small>→ ${esc(simPhaseName(m, next))}${next.rx ? "" : ` · ${esc(hxSub(segOf(next)))}`}</small>` : !cur ? `<small>${esc(T(`${m.seg.length} ${m.seg.length === 1 ? "part" : "parts"}${m.seg.length > 1 ? ` · ${m.rox ? "two taps" : "one tap"} per change` : ""}`, `${m.seg.length} ${m.seg.length === 1 ? "Abschnitt" : "Abschnitte"}${m.seg.length > 1 ? ` · ${m.rox ? "zwei Tipps" : "ein Tipp"} pro Wechsel` : ""}`))}</small>` : ""}</button>
      <div class="simfoot"><button class="linkbtn" data-action="sim-back"${S.k < 1 ? " disabled" : ""}>‹ ${esc(T("Back", "Zurück"))}</button><button class="linkbtn" data-action="sim-end">${esc(cur ? T("Stop", "Beenden") : T("Discard", "Verwerfen"))}</button></div>
      <section class="card simlist">${rows}</section></div>`;
  }

  /* ---------- set up a simulation ---------- */
  const hxSetup = () => { const h = hxOf(); if (!state.hxs) state.hxs = { f: h.f, cat: h.cat, rox: h.rox, runs: h.runs, w: { ...h.w }, st: h.st.slice(), own: h.own.map((s) => ({ ...s })) }; return state.hxs; };
  const hxSetupPlan = (x) => hxPlan(x.f, x.w, { st: x.st, runs: x.runs, own: x.own });
  const hxCatChips = (cur, action) => `<div class="chips" role="group" aria-label="${esc(T("Category", "Kategorie"))}">${HX_CAT.map(([k, n]) => `<button type="button" class="chipbtn" data-action="${action}" data-arg="${k}" aria-pressed="${k === cur}">${esc(n)}</button>`).join("")}</div>`;
  /* weights per station: official values only for the four singles categories, everything can be typed over */
  function hxWeightFields(w, kinds, cat, pre) {
    const list = ["push", "pull", "farm", "lunge", "wall"].filter((k) => kinds.includes(k)); if (!list.length) return "";
    const off = HX_W[cat], same = off && list.every((k) => w[k] === off[k]);
    return `<div class="hxw">${list.map((k) => `<label class="field"><span class="hint">${esc(hxName(k))}${HX[k].w === 2 ? ` ${esc(T("(per hand)", "(pro Hand)"))}` : ""}</span><span class="amount"><input inputmode="decimal" autocomplete="off" data-${pre}w="${k}" value="${esc(w[k] ? fmtIn(dispW(w[k])) : "")}" placeholder="–" aria-label="${esc(hxName(k))} ${uW()}"><span>${uW()}</span></span></label>`).join("")}</div>
      <p class="hint">${esc(off ? (same ? T("Official weights, season 26/27 (sleds included).", "Offizielle Gewichte, Saison 26/27 (mit Schlitten).") : T("Your own weights.", "Deine eigenen Gewichte.")) : cat ? T("For Doubles and Relay it depends on your team. Take over:", "Bei Doubles und Relay kommt es auf euer Team an. Übernehmen:") : T("Pick a category for the official weights – or type your own.", "Wähle eine Kategorie für die offiziellen Gewichte – oder trag eigene ein."))}</p>
      ${off || !cat ? "" : `<div class="chips">${[["w", "Women"], ["m", cat === "d" ? "Men · Mixed · Women Pro" : "Men"], ...(cat === "d" ? [["mp", "Men Pro"]] : [])].map(([k, n]) => `<button type="button" class="chipbtn" data-action="${pre}-wset" data-arg="${k}">${esc(n)}</button>`).join("")}</div>`}`;
  }
  function viewHxSetup() {
    const x = hxSetup(), plan = hxSetupPlan(x), kinds = plan.map((g) => g.k), half = ["h1", "h2", "half"].includes(x.f), km = plan.filter((g) => g.k === "run").reduce((a, g) => a + g.d, 0) / 1000;
    const top = half ? "half" : x.f;
    const own = x.f !== "own" ? "" : `<div class="hxown">${x.own.map((g, i) => `<div class="hxownrow"><span class="no">${i + 1}</span><span class="nm">${esc(hxName(g.k))}</span><span class="amount"><input inputmode="numeric" autocomplete="off" data-hxown="${i}" value="${g.n || g.d}" aria-label="${esc(hxName(g.k))} ${g.n ? esc(T("reps", "Wdh.")) : "m"}"><span>${g.n ? esc(T("reps", "Wdh.")) : "m"}</span></span><button type="button" data-action="hx-own-up" data-arg="${i}" aria-label="${esc(T("Move up", "Nach oben"))}"${i ? "" : " disabled"}>▲</button><button type="button" data-action="hx-own-down" data-arg="${i}" aria-label="${esc(T("Move down", "Nach unten"))}"${i < x.own.length - 1 ? "" : " disabled"}>▼</button><button type="button" data-action="hx-own-del" data-arg="${i}" aria-label="${esc(T("Remove", "Entfernen"))}">✕</button></div>`).join("") || `<p class="hint">${esc(T("Still empty – add the parts in your order.", "Noch leer – füge die Abschnitte in deiner Reihenfolge hinzu."))}</p>`}
      <select class="psel" id="hxOwnAdd" aria-label="${esc(T("Add a part", "Abschnitt hinzufügen"))}"><option value="">+ ${esc(T("Add a part", "Abschnitt hinzufügen"))}</option>${Object.keys(HX).map((k) => `<option value="${k}">${esc(hxName(k))} · ${esc(hxAmount(HX[k]))}</option>`).join("")}</select>${x.own.length ? "" : `<button type="button" class="btn" data-action="hx-own-full">${esc(T("Start from the full race", "Mit dem ganzen Rennen beginnen"))}</button>`}</div>`;
    return `${backBar()}<h1 class="vtitle">Simulation</h1>
      <div class="seg four hxf" role="group" aria-label="Format">${[["full", T("Full", "Ganz")], ["half", T("Half", "Halb")], ["st", T("Stations", "Stationen")], ["own", T("Own", "Eigene")]].map(([k, t]) => `<button data-action="hx-f" data-arg="${k}" aria-pressed="${k === top}">${esc(t)}</button>`).join("")}</div>
      ${half ? `<div class="seg three" role="group" aria-label="${esc(T("Half", "Halb"))}">${[["h1", "1–4"], ["h2", "5–8"], ["half", T("All halved", "Alles halb")]].map(([k, t]) => `<button data-action="hx-f" data-arg="${k}:" aria-pressed="${k === x.f}">${esc(t)}</button>`).join("")}</div><p class="hint">${esc(x.f === "half" ? T("8 × 500 m and half of every station.", "8 × 500 m und die Hälfte jeder Station.") : T(`4 × 1,000 m with stations ${x.f === "h1" ? "1–4" : "5–8"}.`, `4 × 1.000 m mit den Stationen ${x.f === "h1" ? "1–4" : "5–8"}.`))}</p>` : ""}
      ${x.f === "st" ? `<div class="chips">${HX_ST.map((k) => `<button type="button" class="chipbtn" data-action="hx-st" data-arg="${k}" aria-pressed="${x.st.includes(k)}">${esc(hxName(k))}</button>`).join("")}</div><label class="check"><input type="checkbox" id="hxRuns"${x.runs ? " checked" : ""}><span>${esc(T("Run 1,000 m before each one", "Vor jeder 1.000 m laufen"))}</span></label>` : ""}
      ${own}
      <section class="card"><span class="label">${esc(T("Category", "Kategorie"))}</span>${hxCatChips(x.cat, "hx-cat")}${hxWeightFields(x.w, kinds, x.cat, "hx")}</section>
      <label class="check"><input type="checkbox" id="hxRox"${x.rox ? " checked" : ""}><span>${esc(T("Measure the changes (Roxzone)", "Wechsel (Roxzone) mitstoppen"))}<br><span class="hint">${esc(T("Two taps per change: one when you leave, one when you start.", "Zwei Tipps pro Wechsel: einer beim Verlassen, einer beim Loslegen."))}</span></span></label>
      <p class="hint">${plan.length ? `${esc(T(`${plan.length} parts`, `${plan.length} ${plan.length === 1 ? "Abschnitt" : "Abschnitte"}`))}${km ? ` · ${nf.format(km)} km ${esc(T("running", "Laufen"))}` : ""} · ${esc(T("the screen stays on", "der Bildschirm bleibt an"))}` : esc(T("Pick at least one station.", "Wähle mindestens eine Station."))}</p>
      <button class="addbig" data-action="hx-start"${plan.length ? "" : ' disabled style="opacity:.4"'}><span aria-hidden="true">▶</span>${esc(T("To the stopwatch", "Zur Stoppuhr"))}</button>`;
  }

  /* ---------- one session: analysis ---------- */
  function viewHx(v) {
    const s = sessionById(v.p); if (!hasHx(s)) return `${backBar()}${emptyBox(T("Not found", "Nicht gefunden"), "")}`;
    const hx = s.hx, st = hxStats(hx), P = hxPeers(s), M = hxMost(s), B = hxBests(s.id), un = st.full && s.dur ? s.dur - st.sum : 0;
    const part = (n, all) => (n < all ? ` <small>${esc(T(`${n} of ${all}`, `${n} von ${all}`))}</small>` : "");
    const stat = (l, val) => `<div class="stat"><span class="label">${esc(l)}</span><span class="v">${val}</span></div>`;
    const tot = Math.max(1, st.sum), bar = st.sum ? `<div class="hxbar" aria-hidden="true">${hx.seg.map((g) => `${g.t ? `<i class="${g.k === "run" ? "r" : "s"}" style="flex:${(g.t / tot).toFixed(4)}"></i>` : ""}${g.rx ? `<i class="x" style="flex:${(g.rx / tot).toFixed(4)}"></i>` : ""}`).join("")}</div><div class="legend"><span><i class="hxl r"></i>${esc(T("Running", "Laufen"))}</span><span><i class="hxl s"></i>${esc(T("Stations", "Stationen"))}</span>${st.rox != null && hx.rox == null ? `<span><i class="hxl x"></i>Roxzone</span>` : ""}</div>` : "";
    const runs = st.runs.filter((r) => r.pace), f = st.runs[0], l = st.runs[st.runs.length - 1], fade = st.runs.length > 1 && f.pace && l.pace ? l.pace - f.pace : null, mx = Math.max(1, ...runs.map((r) => r.pace)), mn = Math.min(...runs.map((r) => r.pace));
    const paceCard = !runs.length ? "" : `<section class="card"><span class="label">${esc(T("Pace per run", "Tempo pro Lauf"))}</span>
      <div class="hxruns">${st.runs.map((r, i) => `<div><span>${i + 1}</span><i style="--w:${r.pace ? (0.35 + 0.65 * (mx > mn ? (r.pace - mn) / (mx - mn) : 0.5)).toFixed(3) : 0}"></i><b>${r.pace ? esc(paceTxt(r.pace)) : "–"}</b></div>`).join("")}</div>
      ${fade != null ? `<p>${esc(Math.abs(fade) < 1 ? T(`Run 1 to run ${st.runs.length}: the same pace.`, `Von Lauf 1 zu Lauf ${st.runs.length}: gleiches Tempo.`) : T(`Run 1 to run ${st.runs.length}: ${hxDelta(Math.round(fade))} per km (${fade > 0 ? "+" : "−"}${nf0.format(Math.abs(fade / f.pace) * 100)} %).`, `Von Lauf 1 zu Lauf ${st.runs.length}: ${hxDelta(Math.round(fade))} pro km (${fade > 0 ? "+" : "−"}${nf0.format(Math.abs(fade / f.pace) * 100)} %).`))}</p>` : ""}</section>`;
    const cmpCol = (o) => { const q = o && hxStats(o.hx); return o ? { tot: o.dur, run: q.run, st: q.st, rox: q.rox } : null; }, L = cmpCol(P.last), Q = P.best && (!P.last || P.best.id !== P.last.id) ? cmpCol(P.best) : null;
    const cmpRow = (n, a, k) => `<div class="kpirow"><span class="k">${esc(n)}</span><span class="v"><b>${a != null && a > 0 ? clock(a) : "–"}</b></span><span class="dl2">${[L, Q].filter(Boolean).map((c) => `<small class="${a > 0 && c[k] > 0 && a < c[k] ? "pos" : ""}">${a > 0 && c[k] > 0 ? hxDelta(a - c[k]) : "–"}</small>`).join("")}</span></div>`;
    const cmp = !L && !Q ? "" : `<section class="card cmpcard hxcmp"><span class="label">${esc(T("Same simulation", "Gleiche Simulation"))}</span><p class="hint">${[L ? `${T("last", "letzte")} ${dayTxt(P.last.date)}: ${clock(P.last.dur)}` : "", Q ? `${T("best", "beste")} ${dayTxt(P.best.date)}: ${clock(P.best.dur)}` : L && P.best && P.best.id === P.last.id ? T("also your best one", "zugleich deine beste") : ""].filter(Boolean).map(esc).join(" · ")}</p>
      <div class="kpis"><div class="kpirow head"><span class="k"></span><span class="v"></span><span class="dl2">${[L ? T("vs. last", "zur letzten") : "", Q ? T("vs. best", "zur besten") : ""].filter(Boolean).map((t) => `<small>${esc(t)}</small>`).join("")}</span></div>
      ${cmpRow(T("Total", "Gesamt"), st.full ? s.dur : null, "tot")}${st.runN ? cmpRow(T("Running", "Laufen"), st.runT === st.runN ? st.run : null, "run") : ""}${st.stN ? cmpRow(T("Stations", "Stationen"), st.stT === st.stN ? st.st : null, "st") : ""}${st.rox != null ? cmpRow("Roxzone", st.rox, "rox") : ""}</div></section>`;
    const most = !st.stT ? "" : `<section class="card"><span class="label">${esc(T("Most to gain here", "Hier liegt am meisten drin"))}</span><p style="color:var(--ink)">${M.top ? `<b>${esc(hxName(M.top.g.k))}</b> – ${esc(T(`${clock(M.top.d)} slower than your own best (${clock(M.top.best.t)}, ${dayTxt(M.top.best.date)}).`, `${clock(M.top.d)} langsamer als deine eigene Bestzeit (${clock(M.top.best.t)}, ${dayTxt(M.top.best.date)}).`))}` : esc(M.any ? T("No station was slower than your own best. Strong!", "Keine Station war langsamer als deine eigene Bestzeit. Stark!") : T("No comparison yet – next time with the same distance and weight you'll see it here.", "Noch kein Vergleich – beim nächsten Mal mit gleicher Distanz und gleichem Gewicht siehst du es hier."))}</p></section>`;
    const list = hx.seg.map((g, i) => { const b = B.get(hxPartKey(g)), d = g.t && b ? g.t - b.t : null; return `<div class="kpirow"><span class="k">${esc(hxLabel(hx.seg, i))}<small>${esc(hxSub(g))}${g.rx != null ? ` · ${esc(T("change", "Wechsel"))} ${clock(g.rx)}` : ""}</small></span><span class="v"><b>${g.t ? clock(g.t) : "–"}</b></span><span class="dl ${d != null && d < 0 ? "up" : ""}">${d == null ? "" : d < 0 ? `🏆 ${hxDelta(d)}` : hxDelta(d)}</span></div>`; }).join("");
    return `${backBar()}
      <span class="label">${esc(dayTxt(s.date))}${s.time ? ` · ${esc(s.time)}` : ""}${hx.cat ? ` · ${esc(hxCat(hx.cat))}` : ""}</span>
      <h1 class="vtitle">${esc(s.kind ? typeName(s.kind) : "Hyrox")}</h1>
      <div class="simtot">${clock(s.dur)}</div><p class="hint" style="margin:0">${esc(hxFmt(hx.f))}${s.rpe ? ` · RPE ${s.rpe}` : ""}</p>
      <div class="stats">${stat(T("Running", "Laufen"), st.runT ? clock(st.run) + part(st.runT, st.runN) : "–")}${stat(T("Stations", "Stationen"), st.stT ? clock(st.st) + part(st.stT, st.stN) : "–")}${stat("Roxzone", st.rox != null ? clock(st.rox) : "–")}</div>
      ${bar}${un > 0 ? `<p class="hint">${esc(T(`${clock(un)} of the total time isn't assigned to a part.`, `${clock(un)} der Gesamtzeit sind keinem Abschnitt zugeordnet.`))}</p>` : ""}
      ${most}${cmp}${paceCard}
      <section class="card hxparts"><span class="label">${esc(T("Parts", "Abschnitte"))} · ${esc(T("vs. your best so far", "zu deiner Bestzeit"))}</span><div class="kpis">${list}</div></section>
      ${s.note ? `<section class="card"><span class="label">${esc(T("Note", "Notiz"))}</span><p style="color:var(--ink)">${esc(s.note)}</p></section>` : ""}
      <div class="btnrow"><button class="btn grow1" data-action="act-edit" data-arg="${esc(s.id)}">${esc(T("Edit", "Bearbeiten"))}</button><button class="btn" data-action="hx-again" data-arg="${esc(s.id)}">${esc(T("Do it again", "Nochmal machen"))}</button></div>`;
  }

  /* ---------- Hyrox page: buttons, station bests ---------- */
  function hxSportTop() {
    const live = draft && draft.sim, G = hxOf().goal;
    return `<div class="hxtop"><button class="addbig" data-action="${live ? "resume" : "hx-setup"}"><span aria-hidden="true">▶</span>${esc(live ? T("Resume", "Weiter") : T("Start simulation", "Simulation starten"))}</button>
      <div class="altrow"><button class="linkbtn" data-action="act-new" data-arg="hyrox">${esc(T("Log afterwards", "Nachträglich eintragen"))}</button><button class="linkbtn" data-action="hx-goal">${esc(G ? T(`Target ${clock(G.T)}`, `Zielzeit ${clock(G.T)}`) : T("Target time", "Zielzeit-Rechner"))} ›</button></div></div>`;
  }
  function hxStationBests() {
    const best = {}; for (const s of db.sessions) if (hasHx(s)) for (const g of s.hx.seg) { if (!g.t || (g.n || g.d) !== (HX[g.k].n || HX[g.k].d)) continue; const b = best[g.k]; if (!b || g.t < b.t) best[g.k] = { t: g.t, date: s.date, w: g.w }; }
    return ["run", ...HX_ST].filter((k) => best[k]).map((k) => recLine(`${hxName(k)} ${hxAmount(HX[k])}${best[k].w ? ` · ${hxWeight({ k, w: best[k].w })}` : ""}`, clock(best[k].t), best[k].date)).join("");
  }

  /* ---------- target time: running + stations + changes = target, always ---------- */
  /* starting split: your own last full simulation – without one simply half running, 7 % changes, the rest evenly over the stations */
  function hxGoalStart(T0) {
    const own = db.sessions.filter((s) => hasHx(s) && s.hx.f === "full" && hxStats(s.hx).full).sort((a, b) => hxTime(b).localeCompare(hxTime(a)))[0];
    let sh; if (own) { const q = hxStats(own.hx), rx = q.rox != null ? q.rox : Math.max(0, own.dur - q.sum), all = q.run + q.st + rx; sh = { rx: rx / all, st: own.hx.seg.filter((g) => g.k !== "run").map((g) => g.t / all) }; }
    else sh = { rx: 0.07, st: Array(8).fill(0.43 / 8) };
    return { T: T0, st: sh.st.map((x) => Math.round(x * T0)), rx: Math.round(sh.rx * T0), own: own || null };
  }
  const hxGoalRun = (G) => G.T - G.rx - G.st.reduce((a, b) => a + b, 0);
  const HX_MINRUN = 8 * 120, HX_MINST = 20;
  /* change one block; the balance goes to running (or, when running changes, evenly in proportion to the stations) */
  function hxGoalShift(G, what, d) {
    const g = { T: G.T, st: G.st.slice(), rx: G.rx };
    const spread = (sum) => { const old = g.st.reduce((a, b) => a + b, 0) || 1, raw = g.st.map((x) => Math.max(HX_MINST, (x / old) * sum)), fl = raw.map(Math.floor); let rest = Math.round(sum) - fl.reduce((a, b) => a + b, 0); const ord = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]); for (let k = 0; rest > 0 && k < 800; k++, rest--) fl[ord[k % 8][1]]++; for (let k = 0; rest < 0 && k < 800; k++) { const i = ord[k % 8][1]; if (fl[i] > HX_MINST) { fl[i]--; rest++; } } g.st = fl; };
    if (what === "rx") g.rx = Math.max(0, g.rx + d);
    else if (what === "run") spread(g.st.reduce((a, b) => a + b, 0) - d);
    else if (what === "st") spread(g.st.reduce((a, b) => a + b, 0) + d);
    else g.st[+what] = Math.max(HX_MINST, g.st[+what] + d);
    return hxGoalRun(g) >= HX_MINRUN && g.st.every((x) => x >= HX_MINST) ? g : null;
  }
  function viewHxGoal() {
    const G = hxOf().goal, base = G ? hxGoalStart(G.T) : null;
    const row = (k, name, sec, sub, step, lab) => `<div class="hxgrow"><span class="k"><b>${esc(name)}</b><small>${esc(sub)}</small></span><button type="button" class="stp" data-action="hx-g" data-arg="${k}:-${step}" aria-label="${esc(name)} −${lab}">−</button><b class="val">${clock(sec)}</b><button type="button" class="stp" data-action="hx-g" data-arg="${k}:${step}" aria-label="${esc(name)} +${lab}">+</button></div>`;
    let body = "";
    if (G) {
      const run = hxGoalRun(G), st = G.st.reduce((a, b) => a + b, 0), sum = run + st + G.rx;
      body = `<section class="card hxg">
        ${row("run", T("Running", "Laufen"), run, T(`8 × 1,000 m · ${paceTxt(run / 8)}`, `8 × 1.000 m · ${paceTxt(run / 8)}`), 8, "1 s/km")}
        ${row("st", T("Stations", "Stationen"), st, T(`Ø ${clock(st / 8)} each`, `Ø ${clock(st / 8)} pro Station`), 16, "16 s")}
        ${row("rx", T("Changes (Roxzone)", "Wechsel (Roxzone)"), G.rx, T(`Ø ${clock(G.rx / 15)} per change`, `Ø ${clock(G.rx / 15)} pro Wechsel`), 15, "15 s")}
        <div class="hxgsum"><span>${esc(T("Total", "Summe"))}</span><b id="hxgSum">${clock(sum)}</b></div>
        <p class="hint">${esc(T("Change stations or changes and the running pace adapts. Change running and the stations adapt. The total always stays your target.", "Änderst du Stationen oder Wechsel, passt sich das Lauftempo an. Änderst du das Laufen, passen sich die Stationen an. Die Summe bleibt immer deine Zielzeit."))}</p></section>
        <details class="more" id="hxgMore"${state.hxgOpen ? " open" : ""}><summary>${esc(T("Per station", "Pro Station"))}</summary><section class="card hxg">${HX_ST.map((k, i) => row(String(i), hxName(k), G.st[i], hxAmount(HX[k]), 5, "5 s")).join("")}</section></details>
        <p class="hint">${esc(base && base.own ? T(`A guide. The starting split comes from your simulation on ${dateFmt.format(isoDate(base.own.date))}.`, `Nur zur Orientierung. Die Startaufteilung kommt aus deiner Simulation vom ${dateFmt.format(isoDate(base.own.date))}.`) : T("A guide. The starting split is a simple rule of thumb (half running, the stations all equal), no statistics. After your first full simulation PFT uses your own times.", "Nur zur Orientierung. Die Startaufteilung ist eine einfache Rechenhilfe (halb Laufen, alle Stationen gleich), keine Statistik. Nach deiner ersten ganzen Simulation nimmt PFT deine eigenen Zeiten."))}</p>
        <div class="btnrow"><button class="btn" data-action="hx-g-reset">${esc(T("Split again", "Neu aufteilen"))}</button><button class="btn" data-action="hx-g-clear">${esc(T("Remove target", "Zielzeit entfernen"))}</button></div>`;
    }
    return `${backBar()}<h1 class="vtitle">${esc(T("Target time", "Zielzeit"))}</h1>
      <form class="hxgin" id="hxgForm" novalidate><label class="field"><span class="hint">${esc(T("For the full race, e.g. 1:20:00", "Für das ganze Rennen, z. B. 1:20:00"))}</span><input id="hxgT" inputmode="numeric" autocomplete="off" value="${G ? clock(G.T) : ""}" placeholder="1:20:00"></label><button type="submit" class="btn primary">${esc(T("Split it", "Aufteilen"))}</button></form><p class="err" id="hxgErr" role="alert"></p>
      ${body}`;
  }

  /* ---------- report + PDF: the best simulation or race of the period that has times ---------- */
  function hxReport(from, to) {
    const L = db.sessions.filter((s) => hasHx(s) && s.date >= from && s.date <= to && s.kind !== "Training" && hxStats(s.hx).full); if (!L.length) return null;
    const s = L.reduce((a, x) => (["full"].includes(x.hx.f) && a.hx.f !== "full" ? x : a.hx.f === "full" && x.hx.f !== "full" ? a : x.dur < a.dur ? x : a)), st = hxStats(s.hx), r = st.runs, fade = r.length > 1 && r[0].pace && r[r.length - 1].pace ? r[r.length - 1].pace - r[0].pace : null;
    return { s, st, n: L.length, fade, peers: hxPeers(s), parts: s.hx.seg.map((g, i) => ({ name: hxLabel(s.hx.seg, i), sub: hxSub(g), t: g.t, run: g.k === "run" })) };
  }


  /* ================= 2.1 · Week plan ================= */
  const planOf = () => (db.settings.plan = db.settings.plan || cleanPlan(null));
  /* an entry only counts while its plan still exists and its sport is switched on */
  const dayOk = (e) => { if (!e) return null; if (e.t === "tpl") { const t = tplById(e.id); return t && t.items.length ? e : null; } return areaOn(e.k) ? e : null; };
  const planOn = () => planOf().days.some(dayOk);
  const dayName = (e) => (!e ? T("Rest day", "Ruhetag") : e.t === "tpl" ? (tplById(e.id) || {}).name || T("Workout", "Training") : e.kind && !(e.k === "hyrox" && e.kind === "Training") ? `${sportName(e.k)} · ${typeName(e.kind)}` : sportName(e.k));
  const wdS = (i) => WD_SHORT()[i], wdL = (i) => WD_LONG()[i];
  const planMv = (ws) => { const w = planOf().wk; return w && w.ws === ws ? w.mv : {}; };
  /* this week: every entry with the day it is on now, done or not */
  function planWeek(today) {
    today = today || todayISO(); const ws = weekStart(today), mv = planMv(ws), td = daysBetween(ws, today), P = planOf();
    const L = P.days.map((e, i) => ({ i, e: dayOk(e), day: mv[i] == null ? i : mv[i], moved: Number.isInteger(mv[i]) && mv[i] !== i })).filter((q) => q.e);
    const ses = db.sessions.filter((s) => s.date >= ws && s.date <= addDays(ws, 6)).map((s) => ({ s, d: daysBetween(ws, s.date), used: false }));
    const fits = (q, s, same) => (q.e.t === "tpl" ? s.tpl === q.e.id || (same && isLift(s)) : s.sport === q.e.k);
    const live = L.filter((q) => q.day !== "x").sort((a, b) => a.day - b.day);
    const take = (q, f) => { const h = ses.find((z) => !z.used && f(z)); if (h) { h.used = true; q.done = h.s; } };
    for (const q of live) take(q, (z) => z.d === q.day && fits(q, z.s, false));          // on its day, exactly this one
    for (const q of live) if (!q.done) take(q, (z) => z.d === q.day && fits(q, z.s, true)); // … or another strength workout that day
    for (const q of live) if (!q.done) take(q, (z) => fits(q, z.s, false));              // … or on another day of the week
    const todays = live.filter((q) => q.day === td).sort((a, b) => (b.moved ? 1 : 0) - (a.moved ? 1 : 0)), late = live.filter((q) => q.day < td && !q.done);
    const w = P.wk && P.wk.ws === ws ? P.wk : null;
    return { ws, td, L, todays, open: todays.filter((q) => !q.done), missed: late.filter((q) => !w || w.seen == null || q.day > w.seen).pop() || null };
  }
  /* leg day right before something hard for the legs */
  function legSets(t) { let l = 0, all = 0; for (const it of t.items) { const g = exOf(it.ex).group, n = it.sets || 0; all += n; if (g === "Beine" || g === "Po") l += n; } return { l, all }; }
  const isLegDay = (e) => { if (!e || e.t !== "tpl") return false; const t = tplById(e.id); if (!t) return false; const { l, all } = legSets(t); return l >= 5 || (l > 0 && l / all >= 0.5); };
  const isLegHard = (e) => !!e && e.t === "sport" && ((e.k === "run" && ["Intervalle", "Langer Lauf", "Wettkampf"].includes(e.kind)) || (e.k === "hyrox" && ["Simulation", "Wettkampf"].includes(e.kind)) || (e.k === "fb" && e.kind === "Spiel"));
  function legHints() {
    const W = planWeek(), byDay = Array.from({ length: 7 }, () => []); for (const q of W.L) if (q.day !== "x") byDay[q.day].push(q.e);
    const out = [], std = planOf().days.map(dayOk);
    const pair = (a, b, i, j) => out.push(T(`${wdL(i)} ${dayName(a)}, ${wdL(j)} ${dayName(b)}: your legs may still be tired. Just a hint.`, `${wdL(i)} ${dayName(a)}, ${wdL(j)} ${dayName(b)}: Die Beine sind dann vielleicht noch müde. Nur ein Hinweis.`));
    for (let i = 0; i < 6; i++) for (const a of byDay[i]) for (const b of byDay[i + 1]) if (isLegDay(a) && isLegHard(b)) pair(a, b, i, i + 1);
    if (isLegDay(std[6]) && isLegHard(std[0])) pair(std[6], std[0], 6, 0);
    return out;
  }
  const planVal = (e) => (!e ? "" : e.t === "tpl" ? `t:${e.id}` : `s:${e.k}:${e.kind || ""}`);
  function planOptions(e) {
    const cur = planVal(e), o = (v, t) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(t)}</option>`;
    const tp = activeTpls(), sp = ["run", "hyrox", "fb", "other"].filter(sportOn), miss = e && !dayOk(e);
    return o("", T("Rest day", "Ruhetag")) + (miss ? o(cur, T("(no longer there)", "(gibt es nicht mehr)")) : "") + (liftOn() && tp.length ? `<optgroup label="${esc(T("Plans", "Pläne"))}">${tp.map((t) => o(`t:${t.id}`, t.name || T("Untitled", "Ohne Namen"))).join("")}</optgroup>` : "")
      + (areaOn("cali") ? o("s:cali:", "Calisthenics") : "") + sp.map((k) => (SPORTS[k].types ? `<optgroup label="${esc(sportName(k))}">${SPORTS[k].types.map((t) => o(`s:${k}:${t}`, `${sportName(k)} · ${typeName(t)}`)).join("")}</optgroup>` : o(`s:${k}:`, sportName(k)))).join("");
  }
  function viewWeek() {
    const P = planOf(), W = planWeek(), on = planOn(), hints = on ? legHints() : [];
    const rows = P.days.map((e, i) => {
      const q = W.L.find((z) => z.i === i), left = q && q.day === "x", into = W.L.filter((z) => z.i !== i && z.day === i);
      const st = !q ? "" : left ? `<span>${esc(T("left out this week", "diese Woche ausgelassen"))}</span><button type="button" class="linkbtn" data-action="wk-undo" data-arg="${i}">${esc(T("Undo", "Rückgängig"))}</button>`
        : q.done ? `<span class="pos">✓ ${esc(T("done", "geschafft"))}${q.done.date !== addDays(W.ws, i) ? ` (${esc(wdS(daysBetween(W.ws, q.done.date)))})` : ""}</span>`
          : `<span>${q.moved ? esc(T(`this week on ${wdL(q.day)}`, `diese Woche am ${wdL(q.day)}`)) : i === W.td ? esc(T("today", "heute")) : ""}</span>${q.moved ? `<button type="button" class="linkbtn" data-action="wk-undo" data-arg="${i}">${esc(T("Undo", "Rückgängig"))}</button>` : `<button type="button" class="linkbtn" data-action="wk-move" data-arg="${i}">${esc(T("Move", "Verschieben"))}</button>`}`;
      return `<div class="wkrow${i === W.td ? " today" : ""}"><span class="wd">${esc(wdS(i))}<small>${+addDays(W.ws, i).slice(8)}.</small></span><div class="wkm"><select class="psel wksel" data-wk="${i}" aria-label="${esc(wdL(i))}">${planOptions(e)}</select>${st ? `<div class="wkst">${st}</div>` : ""}${into.map((z) => `<div class="wkst"><span>+ ${esc(dayName(z.e))} (${esc(T("from", "von"))} ${esc(wdS(z.i))})${z.done ? " ✓" : ""}</span></div>`).join("")}</div></div>`;
    }).join("");
    return `${backBar()}<h1 class="vtitle">${esc(T("Week plan", "Wochenplan"))}</h1>
      <p class="hint">${esc(T("Optional. Pick something for each day – Today then starts with it. “Move” only changes this week.", "Freiwillig. Wähle pro Tag etwas aus – „Heute“ startet dann genau das. „Verschieben“ ändert nur diese Woche."))}</p>
      ${!activeTpls().length && liftOn() ? `<p class="hint">${esc(T("Build a workout under Training first, then you can plan it here.", "Leg unter Training zuerst einen Plan an, dann kannst du ihn hier einplanen."))}</p>` : ""}
      <section class="wklist">${rows}</section>
      ${hints.map((h) => `<p class="wkhint">${esc(h)}</p>`).join("")}
      ${on ? `<div class="btnrow"><button class="btn" data-action="wk-clear">${esc(T("Clear the week plan", "Wochenplan leeren"))}</button></div>` : ""}`;
  }
  /* card under Training */
  function weekCard() {
    if (!planOn()) return `<button class="row nobadge wkcard" data-action="wk-open"><span class="main"><span class="t1">${esc(T("Week plan", "Wochenplan"))}</span><span class="t2">${esc(T("Mo–Su, optional – Today then starts the right thing", "Mo–So, freiwillig – „Heute“ startet dann das Richtige"))}</span></span><span class="val"></span><span class="chev" aria-hidden="true">›</span></button>`;
    const W = planWeek(), at = (i) => W.L.filter((q) => q.day === i);
    return `<button class="wkmini" data-action="wk-open" aria-label="${esc(T("Open week plan", "Wochenplan öffnen"))}"><span class="wkmt"><b>${esc(T("Week plan", "Wochenplan"))}</b><span class="chev" aria-hidden="true">›</span></span><span class="wkd">${Array.from({ length: 7 }, (_, i) => { const L = at(i), q = L[0]; return `<span class="${i === W.td ? "today" : ""}${q ? "" : " rest"}"><small>${esc(wdS(i))}</small><i style="--c:${q ? (q.e.t === "tpl" ? SPORTS.gym.color : SPORTS[q.e.k].color) : "transparent"}">${q ? (L.every((z) => z.done) ? "✓" : "") : "–"}</i><em>${esc(q ? (q.e.t === "tpl" ? (tplById(q.e.id).name || "?") : sportName(q.e.k)) : "")}</em></span>`; }).join("")}</span></button>`;
  }
  /* Heute: main button from the week plan. null = no week plan, everything as before */
  function hubPlanMain(link) {
    if (!planOn()) return null; const W = planWeek(), q = W.open[0];
    const other = link("start", "", T("other workout", "anderes Training")), move = q ? link("wk-move", String(q.i), T("Move", "Verschieben") + " ›") : "";
    if (!q) {
      const done = W.todays.filter((z) => z.done);
      return { html: `<div class="restday${done.length ? " done" : ""}"><b>${esc(done.length ? T("Done for today", "Heute geschafft") : T("Rest day today", "Heute Ruhetag"))}</b><small>${esc(done.length ? done.map((z) => dayName(z.e)).join(", ") : nextPlanned(W))}</small></div><div class="altrow">${link("start", "", done.length ? T("train once more", "noch ein Training") : T("train anyway", "trotzdem trainieren"))}${link("wk-open", "", T("Week plan", "Wochenplan") + " ›")}</div>` };
    }
    if (q.e.t === "tpl") return { tpl: tplById(q.e.id), alt: other + move };
    const k = q.e.k, sim = k === "hyrox" && (q.e.kind === "Simulation" || q.e.kind === "Wettkampf"), sub = q.e.kind && k !== "other" ? typeName(q.e.kind) : T("from your week plan", "aus deinem Wochenplan");
    const act = k === "cali" ? ["start-cali", "", T("Start Calisthenics", "Calisthenics starten")] : sim ? ["hx-setup", "", T("Start simulation", "Simulation starten")] : ["wk-log", `${k}:${q.e.kind || ""}`, logSport(k)];
    return { html: `<button class="addbig next" data-action="${act[0]}" data-arg="${esc(act[1])}"><span aria-hidden="true">${k === "cali" || sim ? "▶" : "+"}</span><span class="rs"><span>${esc(act[2])}</span><small>${esc(k === "cali" ? T("from your week plan", "aus deinem Wochenplan") : sim ? "Hyrox" : sub)}</small></span></button><div class="altrow">${other}${move}</div>` };
  }
  function nextPlanned(W) { const n = W.L.filter((q) => q.day !== "x" && q.day > W.td && !q.done).sort((a, b) => a.day - b.day)[0]; return n ? T(`Next: ${dayName(n.e)} on ${wdL(n.day)}`, `Als Nächstes: ${dayName(n.e)} am ${wdL(n.day)}`) : T("Recovery is part of training.", "Erholung gehört dazu."); }
  function missedHTML() {
    if (!planOn()) return ""; const m = planWeek().missed; if (!m) return "";
    return `<div class="notice missed"><span>${esc(T(`${dayName(m.e)} from ${wdL(m.day)} is still open.`, `${dayName(m.e)} vom ${wdL(m.day)} ist noch offen.`))}</span><span class="mbs"><button type="button" class="linkbtn" data-action="wk-today" data-arg="${m.i}">${esc(T("Move to today", "Auf heute verschieben"))}</button><button type="button" class="linkbtn" data-action="wk-skip" data-arg="${m.i}">${esc(T("leave out", "auslassen"))}</button></span></div>`;
  }

  /* ================= 2.1 · Share a plan ================= */
  const APP_URL = "https://marc-283.github.io/PFT/";
  const planLink = (t) => `${NATIVE || !/^https?:$/.test(location.protocol) ? APP_URL : location.origin + location.pathname.replace(/index\.html$/, "")}#plan=${b64u(JSON.stringify(planPayload(t)))}`;
  const sameItems = (a, b) => a.length === b.length && a.every((x, i) => x.ex === b[i].ex && (x.sets || 3) === (b[i].sets || 3) && String(x.reps || "") === String(b[i].reps || "") && (x.lv == null ? 0 : +x.lv) === (b[i].lv == null ? 0 : +b[i].lv) && (x.rest == null ? -1 : +x.rest) === (b[i].rest == null ? -1 : +b[i].rest) && !!x.ss === !!b[i].ss);
  /* exercise in this app: built-in, one of your own with the same name and kind – or still to be created */
  const ownMatch = (o) => { const k = keyName(o.n); for (const x of EX.values()) if (!x.hidden && x.kind === o.k && (keyName(x.de) === k || keyName(x.en) === k)) return x.id; return null; };
  function planResolve(plan) { let miss = 0; const items = plan.items.map((it) => { const { own, ...r } = it, id = it.ex || ownMatch(own); if (!id) miss++; return { ...r, ex: id || "new:" + keyName(own.n) }; }); const news = new Set(items.filter((i) => i.ex.startsWith("new:")).map((i) => i.ex)); const twin = miss ? null : db.templates.find((t) => (t.name || "").trim() === plan.name && sameItems(t.items, items)); return { items, news: news.size, twin }; }
  function planPreviewHTML(plan) {
    const R = planResolve(plan);
    return `<div class="planpv">${plan.items.map((it) => { const x = it.ex ? exOf(it.ex) : null, id = it.ex || ownMatch(it.own), nm = x ? exName(x) : it.own.n; return `<div><span><b>${esc(nm)}</b>${it.ss ? ` <small class="tag">${esc(T("Superset", "Supersatz"))}</small>` : ""}${!id ? ` <small class="tag attn">${esc(T("new", "neu"))}</small>` : ""}<small>${esc([x && it.lv != null ? lvName(x, it.lv) : "", it.rest != null ? `${T("rest", "Pause")} ${restTxt(it.rest)}` : ""].filter(Boolean).join(" · "))}</small></span><b>${it.sets} × ${esc(it.reps || "–")}</b></div>`; }).join("")}</div>
      ${R.news ? `<p class="hint">${esc(T(`${pl(R.news, "exercise")} will be added to your exercises.`, `${R.news} ${R.news === 1 ? "Übung wird" : "Übungen werden"} neu angelegt.`))}</p>` : ""}
      <p class="hint">${esc(T("Contains no weights and no personal data.", "Enthält keine Gewichte und keine persönlichen Daten."))}</p>`;
  }


  /* ================= 2.1 · Starting value for the calorie goal (optional) =================
     Mifflin-St Jeor (1990): 10 × kg + 6.25 × cm − 5 × age + 5 (male) / − 161 (female); no answer → the mean (− 78).
     × activity (PAL, DGE reference values). Rough: ± 10 %. Only from 18, same limits as the adaptive goal, only used when you confirm. */
  const PALS = [[1.4, "Mostly sitting", "Meist sitzend"], [1.6, "Sitting, some walking", "Sitzend, etwas auf den Beinen"], [1.8, "Mostly on my feet", "Viel auf den Beinen"], [2.0, "Hard physical work", "Körperlich schwere Arbeit"]];
  const kstOf = () => { if (!state.kst) { const b = db.settings.body || {}, y = new Date().getFullYear(); state.kst = { h: b.h || "", age: b.by ? y - b.by : "", sex: b.sex || "", pal: b.pal || 1.6, sport: b.sport !== false }; } return state.kst; };
  /* the limits of the adaptive goal, for any need: at most 0.7 % of your weight a week, at most 20 % below, 1,200–5,000 kcal */
  function kGoalFrom(tdee, G, cw) {
    let pace = !G.mode || G.mode === "keep" ? 0 : +G.pace || 0.5; if (G.mode === "lose" && cw) pace = Math.min(pace, cw * 0.007);
    let kcal = G.mode === "lose" ? tdee - (pace * 7700) / 7 : G.mode === "gain" ? tdee + (pace * 7700) / 7 : tdee; if (G.mode === "lose") kcal = Math.max(kcal, tdee * 0.8);
    return { pace, kcal: Math.round(Math.min(5000, Math.max(1200, kcal)) / 50) * 50 };
  }
  function kStart(x, G) {
    const h = +x.h, age = +x.age, cw = curWeight();
    if (!cw) return { err: "w" }; if (!x.h || !x.age) return { err: "" };
    if (!(age >= 18)) return { err: "age" }; if (!(h >= 120 && h <= 230) || age > 100) return { err: "val" };
    if (G.mode === "lose" && cw / (h / 100) ** 2 < 18.5) return { err: "low" };
    const ree = 10 * cw + 6.25 * h - 5 * age + (x.sex === "m" ? 5 : x.sex === "f" ? -161 : -78), pal = PALS.some((p) => p[0] === +x.pal) ? +x.pal : 1.6, tdee = ree * pal, r = (v) => Math.round(v / 50) * 50;
    return { tdee, lo: r(tdee * 0.9), hi: r(tdee * 1.1), ...kGoalFrom(tdee, G, cw) };
  }
  function kStartOut() {
    const G = db.settings.kGoal || {}, R = kStart(kstOf(), G);
    if (R.err != null) return `<p class="hint">${esc(({ w: T("Log your weight first (Progress → Body).", "Trag zuerst dein Gewicht ein (Fortschritt → Körper)."), age: T("PFT only offers a starting value from the age of 18. Growing bodies need more than a formula knows – better ask a doctor or dietitian.", "Einen Startwert gibt PFT erst ab 18. Wer noch wächst, braucht mehr, als eine Formel weiß – frag lieber eine Ärztin, einen Arzt oder eine Ernährungsberatung."), val: T("Please check height and age.", "Bitte Größe und Alter prüfen."), low: T("At your height and weight PFT doesn't suggest a deficit.", "Bei deiner Größe und deinem Gewicht schlägt PFT kein Defizit vor."), "": T("Enter height and age.", "Trag Größe und Alter ein.") })[R.err])}</p>`;
    const goal = G.mode === "lose" ? T("lose", "Abnehmen") : G.mode === "gain" ? T("gain", "Zunehmen") : T("keep", "Halten");
    return `<p style="color:var(--ink)">${esc(T(`Your need is roughly ${nf0.format(R.lo)}–${nf0.format(R.hi)} kcal a day.`, `Dein Bedarf liegt grob bei ${nf0.format(R.lo)}–${nf0.format(R.hi)} kcal am Tag.`))}</p><p style="color:var(--ink)">${esc(T(`Starting value for “${goal}”: `, `Startwert für „${goal}“: `))}<b>${nf0.format(R.kcal)} kcal</b></p>
      <p class="hint">${esc(T("Starting value – replaced by your real data after 14 complete days.", "Startwert, wird nach 14 vollständigen Tagen durch deine echten Daten ersetzt."))}</p><button type="button" class="btn primary" data-action="kst-take" data-arg="${R.kcal}">${esc(T("Use as goal", "Als Ziel übernehmen"))}</button>`;
  }
  function kStartHTML() {
    const x = kstOf(), S = db.settings.kStart, cur = +db.settings.goals.kcal || 0;
    return `<details class="more" id="kstMore"${state.kstOpen ? " open" : ""}><summary>${esc(T("Work out a starting value", "Startwert berechnen"))}</summary><div class="morebody">
      ${S && S === cur ? `<p class="hint">${esc(T(`Your goal of ${nf0.format(cur)} kcal is still the starting value.`, `Dein Ziel von ${nf0.format(cur)} kcal ist noch der Startwert.`))}</p>` : ""}
      <div class="two"><label class="field"><span class="label">${esc(T("Height (cm)", "Größe (cm)"))}</span><input id="kstH" inputmode="numeric" autocomplete="off" value="${esc(x.h)}" placeholder="178"></label><label class="field"><span class="label">${esc(T("Age", "Alter"))}</span><input id="kstA" inputmode="numeric" autocomplete="off" value="${esc(x.age)}" placeholder="30"></label></div>
      <div class="field"><span class="label">${esc(T("Sex (for the formula)", "Geschlecht (für die Formel)"))}</span><div class="seg three" role="group">${[["f", T("Female", "Weiblich")], ["m", T("Male", "Männlich")], ["", T("No answer", "Keine Angabe")]].map(([k, t]) => `<button type="button" data-action="kst-sex" data-arg="${k}" aria-pressed="${(x.sex || "") === k}">${esc(t)}</button>`).join("")}</div></div>
      <label class="field"><span class="label">${esc(T("Everyday activity", "Aktivität im Alltag"))}</span><select class="psel" id="kstP">${PALS.map(([v, en, de]) => `<option value="${v}"${+x.pal === v ? " selected" : ""}>${esc(T(en, de))}</option>`).join("")}</select></label>
      <div id="kstOut" aria-live="polite">${kStartOut()}</div></div></details>`;
  }

  /* ================= 2.1 · Warm-up sets (only when you ask for them) ================= */
  const BAR_IDS = new Set(["bench", "incline-bench", "deadlift", "bb-row", "ohp", "squat", "front-squat", "rdl", "hip-thrust", "bb-curl", "cgbp"]);
  const isBar = (x) => BAR_IDS.has(String(x.id).replace(/^x:/, "")) || (!x.base && /langhantel|\(lh\)|barbell/.test(fold(`${x.de} ${x.en}`)));
  /* work = the weight of the first work set, as you see it (kg or lb) → [{ w, r }] ascending, rounded down to the step, no weight twice */
  function warmups(work, x) {
    const st = stepD(x), bar = isBar(x) ? (uW() === "lb" ? +db.settings.barLb || 45 : +db.settings.bar || 20) : 0, out = [];
    const add = (w, r) => { w = Math.round(w * 100) / 100; if (w > 0 && w < work - 1e-9 && (!out.length || w > out[out.length - 1].w + 1e-9)) out.push({ w, r }); };
    if (bar) add(bar, 10); for (const [q, r] of [[0.5, 6], [0.7, 3], [0.85, 1]]) { const w = bar ? bar + Math.floor((work * q - bar) / st + 1e-9) * st : roundStep(work * q, st); if (!bar || w >= bar) add(w, r); }
    return out;
  }

  /* ================= 2.1 · Report a problem: a text you see completely before you send it ================= */
  function problemText() {
    const ua = navigator.userAgent, dev = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(ua) ? (ua.match(/Android [\d.]+; ([^;)]+)/) || [0, "Android"])[1] : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "?";
    const os = (ua.match(/OS (\d+[_\d]*) like Mac/) || [])[1], and = (ua.match(/Android ([\d.]+)/) || [])[1], v = (re) => (ua.match(re) || [])[1];
    const br = v(/CriOS\/([\d.]+)/) ? `Chrome ${v(/CriOS\/([\d.]+)/)}` : v(/FxiOS\/([\d.]+)/) ? `Firefox ${v(/FxiOS\/([\d.]+)/)}` : v(/Edg\/([\d.]+)/) ? `Edge ${v(/Edg\/([\d.]+)/)}` : v(/SamsungBrowser\/([\d.]+)/) ? `Samsung Internet ${v(/SamsungBrowser\/([\d.]+)/)}` : v(/Chrome\/([\d.]+)/) ? `Chrome ${v(/Chrome\/([\d.]+)/)}` : v(/Firefox\/([\d.]+)/) ? `Firefox ${v(/Firefox\/([\d.]+)/)}` : v(/Version\/([\d.]+).*Safari/) ? `Safari ${v(/Version\/([\d.]+).*Safari/)}` : /AppleWebKit/.test(ua) ? "WebKit" : "?";
    let e = null; try { e = JSON.parse(localStorage.getItem("pft.err") || "null"); } catch { /* none */ }
    return [T("What happened? (please write here)", "Was ist passiert? (bitte hier schreiben)"), "", "", "—", `PFT ${VERSION} (${window.PFT_BUILD || "?"})`, `${T("Device", "Gerät")}: ${dev}${os ? `, iOS ${os.replace(/_/g, ".")}` : and ? `, Android ${and}` : ""}`, `Browser: ${br}${STANDALONE ? T(", Home Screen app", ", Home-Bildschirm-App") : ""}`, `${T("Screen", "Bildschirm")}: ${innerWidth} × ${innerHeight} (${Math.round((window.devicePixelRatio || 1) * 100) / 100}×), ${document.documentElement.dataset.theme === "light" ? T("light", "hell") : T("dark", "dunkel")}`,
      `${T("Language", "Sprache")}: ${LANG}`, `${T("Storage", "Speicher")}: ${storeMode === "idb" ? "IndexedDB" : "localStorage"}`, `${T("Last error", "Letzter Fehler")}: ${e && e.m ? `${e.m}${e.at ? ` (${e.at})` : ""}${e.scr ? `, ${T("page", "Seite")} ${e.scr}` : ""}${e.v ? `, PFT ${e.v}` : ""}${e.t ? `, ${String(e.t).slice(0, 16).replace("T", " ")} UTC` : ""}` : T("none", "keiner")}`].join("\n");
  }


  /* ================= 2.2 · Reports like in PFM: week to year · total, training or food =================
     The menu: what the report is about (total · training · food), the period (week … year), the last finished report large,
     the running one, then the earlier ones. The report itself shows the scenes that fit what you picked. */
  const REP_FOCUS_KEY = "pft.repFocus";
  /* a topic counts when it is switched on and has entries */
  const repHasTrain = () => db.sessions.length > 0 && ["gym", "cali", "run", "hyrox", "fb", "other"].some(areaOn);
  const repHasFood = () => db.meals.length > 0 && areaOn("food");
  const repBoth = () => repHasTrain() && repHasFood();
  function repFocus() {
    if (state.repFocus == null) state.repFocus = lsGet(REP_FOCUS_KEY, "all");
    const f = ["all", "train", "food"].includes(state.repFocus) ? state.repFocus : "all";
    if (!repHasFood()) return repHasTrain() ? "train" : "all";
    if (!repHasTrain()) return "food";
    return f;
  }
  const focusName = (f) => ({ all: T("Total", "Gesamt"), train: T("Training", "Training"), food: T("Food", "Essen") })[f];
  const repFocusSeg = (cls) => (repBoth() ? `<div class="seg three ${cls || ""}" role="group" aria-label="${esc(T("Report on", "Bericht über"))}">${["all", "train", "food"].map((k) => `<button type="button" data-action="rep-focus" data-arg="${k}" aria-pressed="${repFocus() === k}">${esc(focusName(k))}</button>`).join("")}</div>` : "");
  /* does the period have something for this focus? */
  const repHasFocus = (s, f) => (f === "train" ? s.n > 0 : f === "food" ? s.food.days > 0 : s.has);
  const repStatsP = (p) => repStats(p.from, periodEnd(p));
  /* the comparison period, up to the same day while a period is running */
  function repPrevStats(p) {
    const pr = periodShift(p, -1), run = isRunning(p);
    return repStats(pr.from, run ? minIso(addDays(pr.from, daysBetween(p.from, todayISO())), pr.to) : pr.to);
  }
  const kcalOrP = (F) => (hideK() ? (F.full || F.days ? `${n0(F.p)} g` : "–") : F.full ? `${n0(F.kcal)} kcal` : "–");
  /* three numbers for the big card */
  function repCells(s, f) {
    const F = s.food, food = hideK() ? [T("Ø protein", "Ø Eiweiß"), F.days ? `${n0(F.p)} g` : "–", ""] : [T("Ø calories", "Ø Kalorien"), F.full ? `${n0(F.kcal)}` : "–", ""];
    if (f === "food") return hideK() ? [food, [T("Protein goal", "Eiweißziel"), F.pHas ? `${F.pGoal}/${F.days}` : "–", F.pHas && F.pGoal / Math.max(1, F.days) >= 0.7 ? "pos" : ""], [T("Logged", "Erfasst"), `${F.days} ${F.days === 1 ? T("day", "Tag") : T("days", "Tage")}`, ""]]
      : [food, [T("Ø protein", "Ø Eiweiß"), F.days ? `${n0(F.p)} g` : "–", ""], [T("Logged", "Erfasst"), `${F.days} ${F.days === 1 ? T("day", "Tag") : T("days", "Tage")}`, ""]];
    const train = [[T("Training", "Training"), s.n ? repDur(s.dur) : "–", ""], [T("Sessions", "Einheiten"), String(s.n), ""]];
    if (f === "train") return train.concat([[T("Records", "Rekorde"), String(s.prs.length), s.prs.length ? "pos" : ""]]);
    return train.concat([F.days ? food : [T("Records", "Rekorde"), String(s.prs.length), s.prs.length ? "pos" : ""]]);
  }
  /* one line under the name, the main value on the right */
  function repRowInfo(s, f) {
    const F = s.food;
    if (f === "food") return { t2: hideK() ? T(`${F.pHas ? `protein goal ${F.pGoal}/${F.days} · ` : ""}${pl(F.days, "day")} logged`, `${F.pHas ? `Eiweißziel ${F.pGoal}/${F.days} · ` : ""}${F.days} ${F.days === 1 ? "Tag" : "Tage"} erfasst`) : T(`Ø ${n0(F.p)} g protein · ${pl(F.days, "day")} logged`, `Ø ${n0(F.p)} g Eiweiß · ${F.days} ${F.days === 1 ? "Tag" : "Tage"} erfasst`), v: hideK() ? (F.days ? `${n0(F.p)} g` : "–") : F.full ? `${n0(F.kcal)} kcal` : "–", raw: hideK() ? F.p : F.kcal, up: hideK() };
    const bits = [pl(s.n, "session")];
    if (f === "train") { if (s.prs.length) bits.push(pl(s.prs.length, "record")); if (s.run.km) bits.push(`${nf1.format(s.run.km)} km`); else if (s.vol) bits.push(tons(s.vol)); }
    else if (F.days) bits.push(hideK() ? `Ø ${n0(F.p)} g ${T("protein", "Eiweiß")}` : F.full ? `Ø ${n0(F.kcal)} kcal` : T(`food on ${pl(F.days, "day")}`, `Essen an ${F.days} ${F.days === 1 ? "Tag" : "Tagen"}`));
    if (!s.n && f === "all") {
      bits[0] = F.days ? T("Food only", "Nur Essen") : s.body.n ? T("Body weight only", "Nur Körpergewicht") : bits[0];
      if (F.days) return { t2: T(`Food only · ${pl(F.days, "day")} logged`, `Nur Essen · ${F.days} ${F.days === 1 ? "Tag" : "Tage"} erfasst`), v: kcalOrP(F), raw: 0, up: false };
    }
    return { t2: bits.join(" · "), v: s.n ? repDur(s.dur) : "–", raw: s.dur, up: true };
  }
  function repCustomHTML() {
    const t = todayISO(), cu = state.repCustom || { from: addDays(t, -29), to: t };
    return `<section class="card repcustom"><div class="two"><div class="field"><label class="label" for="repFrom">${esc(T("From", "Von"))}</label><input type="date" id="repFrom" value="${esc(cu.from)}" max="${t}"></div><div class="field"><label class="label" for="repTo">${esc(T("To", "Bis"))}</label><input type="date" id="repTo" value="${esc(cu.to)}" max="${t}"></div></div>
      <button class="btn primary" data-action="rep-custom">${esc(T("Open report", "Bericht öffnen"))}</button>
      <div class="presets">${[[7, T("Last 7 days", "Letzte 7 Tage")], [30, T("30 days", "30 Tage")], [42, T("6 weeks", "6 Wochen")], [90, T("90 days", "90 Tage")], [0, T("This year", "Dieses Jahr")]].map(([n, l]) => `<button class="sugchip" data-action="rep-preset" data-arg="${n}">${esc(l)}</button>`).join("")}</div>
      <p class="hint">${esc(T("Compared with the same number of days before it or last year.", "Im Vergleich zu den gleich vielen Tagen davor oder zum Vorjahr."))}</p></section>`;
  }

  /* ================= 2.2 · Food: what, when and how much ================= */
  const fxMemo = new Map();
  const OUT_CAT = ["out", "Quick adds", "Schnell eingetragen"], OTHER_CAT = ["other", "Other", "Sonstiges"];
  const foodCatName = (k) => { const c = FOOD_CATS.find((x) => x[0] === k) || (k === "out" ? OUT_CAT : OTHER_CAT); return T(c[1], c[2]); };
  const FOOD_CAT_COL = { dairy: "#E7EB71", bread: "#EBAD71", sides: "#D4B483", meat: "#EB8471", fish: "#71C3EB", plant: "#71EBA8", nuts: "#C6A06B", fruit: "#EB719F", veg: "#71EBD0", sweet: "#CB71EB", sauce: "#EBD071", drink: "#7181EB", dish: "#4E64F2", own: "#84F230", out: "#A8A9B4", other: "#6E6F7A" };
  /* meals, foods, categories and days of a range – complete days only for the averages */
  function repFoodX(from, to) {
    const key = `${ver}|${from}|${to}`; if (fxMemo.has(key)) return fxMemo.get(key);
    if (fxMemo.size > 80) fxMemo.clear();
    const D = derived(), trained = new Set(), day = new Map(), meals = {}, foods = new Map(), cats = new Map();
    for (const s of D.asc) { if (s.date < from) continue; if (s.date > to) break; trained.add(s.date); }
    let K = 0, P = 0;
    for (const m of db.meals) {
      if (m.date < from || m.date > to) continue;
      const mt = MEAL_TYPES.some((x) => x[0] === m.type) ? m.type : "snack", mm = meals[mt] || (meals[mt] = { kcal: 0, p: 0, n: 0, days: new Set() });
      const dd = day.get(m.date) || { kcal: 0, p: 0, f: 0, c: 0, names: new Map() }; day.set(m.date, dd);
      const seen = new Set(); let any = false;
      for (const it of m.items || []) {
        if (it.kcal == null && it.p == null) continue;
        const k = +it.kcal || 0, pp = +it.p || 0, fo = it.id && it.id !== "quick" ? FOOD_BY.get(it.id) : null;
        const gk = fo ? fo.id : `n:${fold(it.n || "")}`;
        let g = foods.get(gk);
        if (!g) foods.set(gk, (g = { key: gk, name: fo ? foodName(fo) : it.n || T("Without ingredients", "Ohne Zutaten"), cat: fo ? fo.cat || "other" : it.id === "quick" ? "out" : "other", n: 0, kcal: 0, p: 0, days: new Set() }));
        if (!seen.has(gk)) { g.n++; seen.add(gk); }
        g.kcal += k; g.p += pp; g.days.add(m.date); any = true;
        const c = cats.get(g.cat) || { kcal: 0, p: 0 }; c.kcal += k; c.p += pp; cats.set(g.cat, c);
        mm.kcal += k; mm.p += pp; K += k; P += pp;
        dd.kcal += k; dd.p += pp; dd.f += +it.f || 0; dd.c += +it.c || 0; dd.names.set(g.name, (dd.names.get(g.name) || 0) + k);
      }
      if (any) { mm.n++; mm.days.add(m.date); }
    }
    const full = completeDays(new Map([...day].map(([d, x]) => [d, x]))), fullSet = new Set(full.map(([d]) => d));
    const wd = Array.from({ length: 7 }, () => ({ kcal: 0, p: 0, n: 0 })), tr = { kcal: 0, p: 0, n: 0 }, rs = { kcal: 0, p: 0, n: 0 };
    for (const [d, x] of full) { const w = wd[wdOf(d)]; w.kcal += x.kcal; w.p += x.p; w.n++; const o = trained.has(d) ? tr : rs; o.kcal += x.kcal; o.p += x.p; o.n++; }
    const avg = (o) => ({ kcal: o.n ? o.kcal / o.n : 0, p: o.n ? o.p / o.n : 0, n: o.n });
    const g = +db.settings.goals.kcal || 0;
    let inG = 0, over = 0, under = 0;
    if (g) for (const [, x] of full) { if (x.kcal > g * 1.1) over++; else if (x.kcal < g * 0.9) under++; else inG++; }
    const r = { from, to, day, full, fullSet, meals, foods: [...foods.values()].sort((a, b) => b.n - a.n || b.kcal - a.kcal), cats: [...cats].map(([k, x]) => ({ k, ...x })).sort((a, b) => b.kcal - a.kcal), K, P, wd: wd.map(avg), train: avg(tr), rest: avg(rs), trained, goal: g, inG, over, under };
    fxMemo.set(key, r);
    return r;
  }
  /* 2.2 · weeks of the period with your week goal: training days per week (each day counts once, every sport).
     A week belongs to the period that holds its Thursday – like calendar weeks – and always counts as a whole week. */
  function repWeekGoal(R) {
    const D = derived(), out = [], p = R.p, t = todayISO();
    for (let ws = weekStart(p.from); ws <= p.to; ws = addDays(ws, 7)) {
      const th = addDays(ws, 3); if (th < p.from || th > p.to || ws > t) continue;
      const we = addDays(ws, 6), lim = minIso(we, t), days = new Set();
      for (const s of D.asc) { if (s.date < ws) continue; if (s.date > lim) break; days.add(s.date); }
      const goal = goalAt(ws) || 0, run = we >= t, n = days.size;
      out.push({ ws, we, n, goal, run, ok: goal > 0 && n >= goal, paused: (db.settings.pauseWeeks || []).includes(ws) });
    }
    const counted = out.filter((w) => !w.run && !w.paused && w.goal);
    return { weeks: out, ok: counted.filter((w) => w.ok).length, of: counted.length };
  }
  /* 2.2 · what you do most: exercises (sessions with it, sets) and plans, against the comparison period */
  function repRepeat(from, to) {
    const D = derived(), ex = new Map(), tp = new Map();
    for (const s of D.asc) {
      if (s.date < from) continue; if (s.date > to) break;
      if (s.tpl || (isLift(s) && s.name)) { const k = s.tpl || `n:${s.name}`, t = tp.get(k) || { k, name: s.name || sportName(s.sport), n: 0, dur: 0 }; t.n++; t.dur += s.dur || 0; tp.set(k, t); }
      if (!isLift(s)) continue;
      for (const e of s.ex || []) { const x = exOf(e.id), st = exStats(e, x.kind); if (!st.sets) continue; const q = ex.get(e.id) || { id: e.id, n: 0, sets: 0, vol: 0 }; q.n++; q.sets += st.sets; q.vol += st.vol || 0; ex.set(e.id, q); }
    }
    return { ex: [...ex.values()].sort((a, b) => b.n - a.n || b.sets - a.sets), tpl: [...tp.values()].sort((a, b) => b.n - a.n) };
  }
  /* 2.2 · a straight line through the weigh-ins: kg per week */
  function weightSlope(ws) {
    if (ws.length < 4 || daysBetween(ws[0].date, ws[ws.length - 1].date) < 10) return null;
    const xs = ws.map((w) => daysBetween(ws[0].date, w.date)), ys = ws.map((w) => w.kg), n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
    let sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); }
    return sxx > 0 ? (sxy / sxx) * 7 : null;
  }

  /* ---------- 2 · load ---------- */
  function scLoad(X) {
    const { R, long } = X, V = R.V, Vd = VERDICT[V.level], Lo = V.Lo;
    if (!R.cur.n && V.level === "none") return "";
    const facts = V.level === "none" ? "" : `<div class="st-facts rv d2">
      <div><span class="label">${esc(T("Last 7 days", "Letzte 7 Tage"))}</span><b>${esc(pl(Lo.days7, "session-day"))}</b></div>
      <div><span class="label">${esc(T("Rest days", "Ruhetage"))}</span><b>${Lo.rest7}</b></div>
      <div><span class="label">${esc(T("Longest streak", "Längste Serie"))}</span><b>${esc(pl(Lo.streak, "day"))}</b></div>
      <div><span class="label">${esc(T("Lifts up / down", "Übungen ↑ / ↓"))}</span><b><span class="pos">${Lo.perf.up}</span> / <span class="${Lo.perf.down ? "dn-n" : ""}">${Lo.perf.down}</span></b></div></div>`;
    const sig = X.f === "train" ? V.sig.filter((s) => s.dom !== "f" && s.dom !== "b") : V.sig;
    return stScene(`sc-load ${V.level}`, stBgRings(Vd.hex), `
      <span class="st-kick rv" style="color:${Vd.col}">${esc(T("Load & recovery", "Belastung & Erholung"))}${R.running ? "" : ` · ${esc(T("end of period", "Stand Ende des Zeitraums"))}`}</span>
      ${V.level === "none" ? "" : stGauge(Lo.young ? null : Lo.acwr, zoneHex(Lo.young ? null : Lo.acwr))}
      <h2 class="st-h rv d1">${esc(Vd.h())}</h2>
      <p class="st-p rv d2">${esc(Vd.d())}</p>
      ${facts}
      <div class="st-cards">${sig.slice(0, long ? 9 : 4).map((s, i) => stCard(s, s.tone === "warn" ? "warn" : s.tone === "good" ? "good" : "", i)).join("")}</div>
      <p class="st-p small rv">${esc(T("Load = minutes × effort (your RPE, RIR or a typical value). Ratio of the last 7 days to your 4-week average: 0.8–1.3 is the usual range. It describes, it doesn't predict injuries – a guide from your data, no medical advice. Listen to your body, too.", "Belastung = Minuten × Anstrengung (deine RPE, RIR oder ein typischer Wert). Verhältnis der letzten 7 Tage zu deinem 4-Wochen-Schnitt: 0,8–1,3 ist der übliche Bereich. Das beschreibt, es sagt keine Verletzungen voraus – eine Orientierung aus deinen Daten, keine medizinische Beratung. Hör auch auf deinen Körper."))}${Lo.young ? " " + esc(T("Fewer than 3 weeks of training so far – the ratio isn't meaningful yet.", "Erst weniger als 3 Wochen Training – das Verhältnis ist noch nicht aussagekräftig.")) : ""}</p>`);
  }
  /* ---------- progress ---------- */
  function scProgress(X) {
    const { R, a, long, cs } = X, up = R.imp.filter((x) => x.d > 1e-9), rows = up.slice(0, long ? 12 : 5), prs = a.prs.slice().sort((x, y) => y.date.localeCompare(x.date)), mx = Math.max(1e-9, ...rows.map((x) => x.pct));
    if (!rows.length && !a.lvUp.length && !prs.length) return "";
    return stScene("sc-prog", stBgTint("stg-prog", "#51D694"), `<span class="st-kick pos rv">${esc(T("Progress", "Fortschritt"))}</span><h2 class="st-h rv d1">${esc(T("Where you got stronger.", "Wo du stärker wurdest."))}</h2>
      <div class="st-cats">${a.lvUp.map((u, i) => { const x = exOf(u.id); return `<div class="st-cat rv" style="--d:${i * 70}ms"><div class="st-cat-top"><span><i style="background:${GROUP_COLORS[x.group]}"></i>${esc(exName(x))}</span><b class="pos">${esc(T("Level", "Stufe"))} ${u.to + 1}</b></div><small>${esc(lvName(x, u.from))} → ${esc(lvName(x, u.to))}</small></div>`; }).join("")}
      ${rows.map((u, i) => { const x = exOf(u.id); return `<div class="st-cat rv" style="--d:${(i + a.lvUp.length) * 70}ms"><div class="st-cat-top"><span><i style="background:${GROUP_COLORS[x.group]}"></i>${esc(exName(x))}</span><b class="pos">${esc(pctTxt(u.pct))}</b></div><div class="st-cat-bar"><span style="--w:${(u.pct / mx).toFixed(3)};background:var(--pos)"></span></div><small>${esc(bestFmt(u.kind, u.pv))} → ${esc(bestFmt(u.kind, u.v))} · ${esc(bestLab(u.kind))}</small></div>`; }).join("")}</div>
      ${!rows.length && !a.lvUp.length ? `<p class="st-p rv">${esc((prs.length ? T(`No exercise beat its best value of the comparison period (${cs}) – but ${pl(prs.length, "record")} still fell.`, `Keine Übung hat ihren Bestwert aus dem Vergleichszeitraum (${cs}) übertroffen – trotzdem ${prs.length === 1 ? "ist" : "sind"} ${pl(prs.length, "record")} gefallen.`) : T(`No exercise beat its best value of the comparison period (${cs}).`, `Keine Übung hat ihren Bestwert aus dem Vergleichszeitraum (${cs}) übertroffen.`)))}</p>` : ""}
      ${prs.length ? `<p class="st-p small rv">${esc(T(`${pl(prs.length, "record")} in this period – best values of all time.`, `${capF(pl(prs.length, "record"))} in diesem Zeitraum – Bestwerte aller Zeiten.`))}${long ? " " + esc(prs.slice(0, 12).map((q) => `${exName(exOf(q.ex))} ${METRIC[q.type].fmt(q.value)}`).join(" · ")) : ""}</p>` : ""}
      ${up.length > rows.length ? `<p class="st-p small rv">${esc(T(`+ ${up.length - rows.length} more in the detailed report.`, `+ ${up.length - rows.length} weitere im ausführlichen Bericht.`))}</p>` : ""}`);
  }
  function scCurves(X) {
    const { R } = X; if (!R.cv.length) return "";
    return stScene("sc-curves", stBgTint("stg-cv", "#4E64F2"), `<span class="st-kick rv" style="color:var(--main-light)">${esc(T("Strength curves", "Kraftkurven"))}</span><h2 class="st-h rv d1">${esc(T("How your strength developed.", "So hat sich deine Kraft entwickelt."))}</h2>
      ${R.cv.map((c, i) => `<div class="st-curve rv" style="--d:${i * 90}ms"><div class="st-cat-top"><span><i style="background:${GROUP_COLORS[c.x.group]}"></i>${esc(exName(c.x))}${c.lv != null ? ` <small>${esc(lvName(c.x, c.lv))}</small>` : ""}</span><b class="${c.ch > 0.005 ? "pos" : c.ch < -0.01 ? "dn-n" : ""}">${esc(pctTxt(c.ch))}</b></div>
        <small>${esc(curveFmt(c, c.a))} → ${esc(curveFmt(c, c.b))} · ${esc(slopeTxt(c))} · ${esc(pl(c.n, "session"))}</small><div class="st-chart" data-tiphost>${stCurveSVG(c, R)}</div></div>`).join("")}
      <div class="legend rv"><span><i style="border-color:var(--main-light)"></i>${esc(T("adjusted for order", "bereinigt um die Reihenfolge"))}</span><span><i class="dash" style="border-color:var(--accent)"></i>${esc(T("trend", "Trend"))}</span><span><i class="dotkey" style="background:var(--faint)"></i>${esc(T("as logged", "tatsächlich"))}</span></div>
      <p class="st-p small rv">${esc(T("Your most frequent exercises. Each point is the best value of one workout (e1RM, for bodyweight exercises reps), adjusted for what you did before it – so a later spot in the workout doesn't look like a step back.", "Deine häufigsten Übungen. Jeder Punkt ist der Bestwert eines Trainings (e1RM, bei Körpergewichtsübungen Wiederholungen), bereinigt um das, was du davor gemacht hast – so sieht ein späterer Platz im Training nicht wie ein Rückschritt aus."))}</p>`);
  }
  /* ---------- 2.2 · total: training and food together ---------- */
  function scTogether(X) {
    const { R, a } = X, FX = R.fx; if (!FX || FX.train.n < 3 || FX.rest.n < 3 || !a.n) return "";
    const HK = hideK(), t = FX.train, r = FX.rest, dk = t.kcal - r.kcal, dp = t.p - r.p, mx = Math.max(t.kcal, r.kcal, 1), mp = Math.max(t.p, r.p, 1);
    const pair = (lab, x, y, m, fmt) => `<div class="st-cmp rv"><span class="label">${esc(lab)}</span><div class="st-pair two"><span style="--w:${(x / m).toFixed(3)}"></span><span class="prev" style="--w:${(y / m).toFixed(3)}"></span></div><small><b>${esc(fmt(x))}</b> ${esc(T("on training days", "an Trainingstagen"))} · ${esc(fmt(y))} ${esc(T("on rest days", "an Ruhetagen"))}</small></div>`;
    const w = R.wAvg, h = HK ? (Math.abs(dp) < 5 ? T("Same protein on both.", "Gleich viel Eiweiß an beiden.") : dp > 0 ? T(`${n0(dp)} g more protein when you train.`, `${n0(dp)} g mehr Eiweiß, wenn du trainierst.`) : T(`${n0(-dp)} g less protein when you train.`, `${n0(-dp)} g weniger Eiweiß, wenn du trainierst.`))
      : Math.abs(dk) < 80 ? T("You eat about the same on both.", "Du isst an beiden etwa gleich viel.") : dk > 0 ? T(`${n0(dk)} kcal more when you train.`, `${n0(dk)} kcal mehr, wenn du trainierst.`) : T(`${n0(-dk)} kcal less when you train.`, `${n0(-dk)} kcal weniger, wenn du trainierst.`);
    return stScene("sc-together", stBgFood(), `<span class="st-kick rv kc" style="--c:#71EBD0">${esc(T("Training & food", "Training & Essen"))}</span><h2 class="st-h rv d1">${esc(h)}</h2>
      <div class="st-cmps">${HK ? "" : pair(T("Ø calories", "Ø Kalorien"), t.kcal, r.kcal, mx, (v) => `${n0(v)} kcal`)}${pair(T("Ø protein", "Ø Eiweiß"), t.p, r.p, mp, (v) => `${n0(v)} g`)}</div>
      ${w ? `<p class="st-p rv d2">${esc(T(`That is ${nf1.format(t.p / w)} g protein per kg on training days and ${nf1.format(r.p / w)} g on rest days – 1.6–2.2 g help building muscle.`, `Das sind ${nf1.format(t.p / w)} g Eiweiß pro kg an Trainingstagen und ${nf1.format(r.p / w)} g an Ruhetagen – 1,6–2,2 g helfen beim Muskelaufbau.`))}</p>` : ""}
      ${a.body.ch != null ? `<p class="st-p rv d2">${esc(T(`Body weight ${a.body.ch > 0 ? "+" : a.body.ch < 0 ? "−" : "±"}${nf1.format(Math.abs(a.body.ch))} kg with ${pl(a.n, "session")} in this period.`, `Körpergewicht ${a.body.ch > 0 ? "+" : a.body.ch < 0 ? "−" : "±"}${nf1.format(Math.abs(a.body.ch))} kg bei ${pl(a.n, "session")} in diesem Zeitraum.`))}</p>` : ""}
      <p class="st-p small rv">${esc(T(`From ${t.n} complete days with training and ${r.n} without.`, `Aus ${t.n} vollständigen Tagen mit Training und ${r.n} ohne.`))}</p>`);
  }
  /* ---------- to watch · went well ---------- */
  function scNotes(X) {
    const { R, long } = X, A = R.A, own = (l) => l.filter((x) => !x.load && !x.bal), nW = long ? 99 : 3, nG = long ? 99 : 3, Wl = own(A.warn), Gl = own(A.good);
    let s = "";
    if (Wl.length) s += stScene("sc-warn", stBgTint("stg-warn", "#F56353"), `<span class="st-kick neg rv">${esc(pl(Wl.length, "point"))}</span><h2 class="st-h rv d1">${esc(T("To watch.", "Zu beachten."))}</h2><div class="st-cards">${Wl.slice(0, nW).map((it, i) => stCard(it, "warn", i)).join("")}</div>${Wl.length > nW ? `<p class="st-p small rv">${esc(T(`+ ${Wl.length - nW} more in the detailed report.`, `+ ${Wl.length - nW} weitere im ausführlichen Bericht.`))}</p>` : ""}`);
    if (Gl.length) s += stScene("sc-good", stBgTint("stg-good", "#51D694"), `<span class="st-kick pos rv">${esc(pl(Gl.length, "point"))}</span><h2 class="st-h rv d1">${esc(T("Went well.", "Gut gelaufen."))}</h2><div class="st-cards">${Gl.slice(0, nG).map((it, i) => stCard(it, "good", i)).join("")}</div>${Gl.length > nG ? `<p class="st-p small rv">${esc(T(`+ ${Gl.length - nG} more in the detailed report.`, `+ ${Gl.length - nG} weitere im ausführlichen Bericht.`))}</p>` : ""}`);
    return s;
  }
  /* ================= 2.2 · the food report ================= */
  /* the ring: days in your calorie goal – or protein goal, or simply logged */
  function scFoodRing(X) {
    const { R, a } = X, F = a.food, FX = R.fx, HK = hideK(), C = 540.35, g = FX.goal;
    let q, cap, h, d, good;
    if (!HK && g && F.full) { q = FX.inG / F.full; cap = T("in your goal", "im Ziel"); good = q >= 0.6;
      h = T(`On ${FX.inG} of ${pl(F.full, "day")} in your goal.`, `An ${FX.inG} von ${F.full} Tagen im Ziel.`);
      d = T(`Ø ${n0(F.kcal)} kcal at a goal of ${n0(g)} (± 10 %). Above: ${pl(FX.over, "day")}, below: ${pl(FX.under, "day")}.`, `Ø ${n0(F.kcal)} kcal bei einem Ziel von ${n0(g)} (± 10 %). Darüber: ${FX.over} ${FX.over === 1 ? "Tag" : "Tage"}, darunter: ${FX.under} ${FX.under === 1 ? "Tag" : "Tage"}.`);
    } else if (F.pHas && F.days) { q = F.pGoal / F.days; cap = T("protein goal", "Eiweißziel"); good = q >= 0.6;
      h = T(`Protein goal on ${F.pGoal} of ${pl(F.days, "day")}.`, `Eiweißziel an ${F.pGoal} von ${F.days} Tagen.`);
      d = T(`Ø ${n0(F.p)} g a day${R.wAvg ? ` – ${nf1.format(F.p / R.wAvg)} g per kg body weight` : ""}.`, `Ø ${n0(F.p)} g pro Tag${R.wAvg ? ` – ${nf1.format(F.p / R.wAvg)} g pro kg Körpergewicht` : ""}.`);
    } else { q = F.days / Math.max(1, R.rlen); cap = T("logged", "erfasst"); good = q >= 0.7;
      h = T(`Food logged on ${F.days} of ${pl(R.rlen, "day")}.`, `Essen an ${F.days} von ${R.rlen} Tagen erfasst.`);
      d = HK ? T("Set a protein goal under More → Goals – then you see here how often you hit it.", "Setz unter Mehr → Ziele ein Eiweißziel – dann siehst du hier, wie oft du es triffst.") : T("Set a calorie or protein goal under More → Goals – then you see here how often you hit it.", "Setz unter Mehr → Ziele ein Kalorien- oder Eiweißziel – dann siehst du hier, wie oft du es triffst.");
    }
    const k = clamp(q, 0, 1);
    return stScene(`sc-result ${good ? "good" : ""}`, stBgRings(good ? "#51D694" : "#71EBD0"), `
      <div class="st-ring rv"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="86" class="trk"/><circle cx="100" cy="100" r="86" class="prog" transform="rotate(-90 100 100)" style="stroke-dasharray:${C};--c:${C};--off:${rf(C * (1 - k))};stroke:${good ? "var(--pos)" : "var(--food-c)"}"/></svg>
        <div class="st-ring-in"><b>${stNum(Math.round(q * 100), "int")} %</b><span>${esc(cap)}</span></div></div>
      <h2 class="st-h rv d1">${esc(h)}</h2><p class="st-p rv d2">${esc(d)}</p>
      ${F.days > F.full ? `<p class="st-p small rv">${esc(T(`${pl(F.days - F.full, "day")} with gaps or today don't count for the averages – mark a day as complete under Food if it was.`, `${F.days - F.full} ${F.days - F.full === 1 ? "Tag" : "Tage"} mit Lücken oder heute zählen nicht für die Durchschnitte – markier unter Essen einen Tag als vollständig, wenn er es war.`))}</p>` : ""}`);
  }
  function scMeals(X) {
    const { R } = X, FX = R.fx, HK = hideK(), ev = (x) => (HK ? x.p : x.kcal), tot = MEAL_TYPES.reduce((s, [k]) => s + (FX.meals[k] ? ev(FX.meals[k]) : 0), 0);
    if (!tot) return "";
    const L = MEAL_TYPES.map(([k]) => ({ k, ...(FX.meals[k] || { kcal: 0, p: 0, n: 0, days: new Set() }) })).filter((x) => x.n), mx = Math.max(...L.map(ev)), top = L.slice().sort((x, y) => ev(y) - ev(x))[0];
    return stScene("sc-meals", stBgFood(), `<span class="st-kick rv kc" style="--c:#71EBD0">${esc(T("Meals", "Mahlzeiten"))}</span><h2 class="st-h rv d1">${esc(T(`${mealTypeName(top.k)} brings the most.`, `${mealTypeName(top.k)} bringt am meisten.`))}</h2>
      <div class="st-macros rv d2">${L.map((x) => `<span style="--w:${(ev(x) / tot).toFixed(3)};background:${MEAL_COLORS[x.k]}"></span>`).join("")}</div>
      <div class="st-cats">${L.map((x, i) => `<div class="st-cat rv" style="--d:${i * 70}ms"><div class="st-cat-top"><span><i style="background:${MEAL_COLORS[x.k]}"></i>${esc(mealTypeName(x.k))}</span><b>${nf0.format((ev(x) / tot) * 100)} %</b></div><div class="st-cat-bar"><span style="--w:${(ev(x) / mx).toFixed(3)};background:${MEAL_COLORS[x.k]}"></span></div><small>${esc(T(`on ${pl(x.days.size, "day")}`, `an ${x.days.size} ${x.days.size === 1 ? "Tag" : "Tagen"}`))} · Ø ${HK ? `${n0(x.p / Math.max(1, x.days.size))} g ${esc(T("protein", "Eiweiß"))}` : `${n0(x.kcal / Math.max(1, x.days.size))} kcal`} · ${esc(T("protein", "Eiweiß"))} ${n0(x.p / Math.max(1, x.days.size))} g</small></div>`).join("")}</div>
      <p class="st-p small rv">${esc(HK ? T("Share of the protein per meal type, Ø per day on which you had it.", "Anteil am Eiweiß je Mahlzeit, Ø pro Tag, an dem du sie hattest.") : T("Share of the calories per meal type, Ø per day on which you had it.", "Anteil an den Kalorien je Mahlzeit, Ø pro Tag, an dem du sie hattest."))}</p>`);
  }
  /* ================= 2.2 · notes by topic: food (f), body (b) or training (t) ================= */
  function repFoodAlerts(R) {
    const a = R.cur, FX = R.fx, FB = R.fxB, W = [], G = [], I = [], HK = hideK(), cs = periodShort(R.c);
    if (!a.food.days) return { W, G, I };
    const wd = FX.wd, ev = (x) => (HK ? x.p : x.kcal), we = (ev(wd[5]) * wd[5].n + ev(wd[6]) * wd[6].n) / Math.max(1, wd[5].n + wd[6].n), wkN = wd.slice(0, 5).reduce((s, x) => s + x.n, 0), wk = wd.slice(0, 5).reduce((s, x) => s + ev(x) * x.n, 0) / Math.max(1, wkN);
    if (!HK && wkN >= 3 && wd[5].n + wd[6].n >= 2 && wk && (we - wk) / wk >= 0.15) W.push({ dom: "f", h: T("More at the weekend", "Am Wochenende deutlich mehr"), d: T(`Ø ${n0(we)} kcal on Saturdays and Sundays, ${n0(wk)} kcal Monday to Friday.`, `Ø ${n0(we)} kcal samstags und sonntags, ${n0(wk)} kcal von Montag bis Freitag.`) });
    const sw = FX.cats.find((c) => c.k === "sweet"), tot = FX.K;
    if (!HK && sw && tot && sw.kcal / tot >= 0.15) I.push({ dom: "f", h: T(`${nf0.format((sw.kcal / tot) * 100)} % from sweets & snacks`, `${nf0.format((sw.kcal / tot) * 100)} % aus Süßem & Snacks`), d: T(`${n0(sw.kcal)} kcal in this period – a lot of energy with little protein.`, `${n0(sw.kcal)} kcal in diesem Zeitraum – viel Energie mit wenig Eiweiß.`) });
    if (FX.train.n >= 3 && FX.rest.n >= 3 && FX.train.p < FX.rest.p - 10) W.push({ dom: "f", h: T("Less protein on training days", "Weniger Eiweiß an Trainingstagen"), d: T(`Ø ${n0(FX.train.p)} g when you train, ${n0(FX.rest.p)} g on rest days – your muscles need it most after training.`, `Ø ${n0(FX.train.p)} g, wenn du trainierst, ${n0(FX.rest.p)} g an Ruhetagen – deine Muskeln brauchen es gerade nach dem Training.`) });
    const b = R.cmp.food;
    if (b.days && a.food.p && b.p && (a.food.p - b.p) / b.p >= 0.1) G.push({ dom: "f", h: T(`${pctTxt((a.food.p - b.p) / b.p)} protein`, `${pctTxt((a.food.p - b.p) / b.p)} Eiweiß`), d: T(`Ø ${n0(a.food.p)} g a day – ${cs}: ${n0(b.p)} g.`, `Ø ${n0(a.food.p)} g pro Tag – ${cs}: ${n0(b.p)} g.`) });
    if (FB && FX.foods.length >= 8 && FB.foods.length >= 8 && FX.foods.length >= FB.foods.length * 1.25) G.push({ dom: "f", h: T("More variety", "Mehr Abwechslung"), d: T(`${FX.foods.length} different foods – ${cs}: ${FB.foods.length}.`, `${FX.foods.length} verschiedene Lebensmittel – ${cs}: ${FB.foods.length}.`) });
    const veg = FX.cats.filter((c) => c.k === "veg" || c.k === "fruit").reduce((s, c) => s + c.kcal, 0);
    if (!HK && a.food.full >= 7 && tot && veg / tot < 0.04) I.push({ dom: "f", h: T("Hardly any fruit or vegetables logged", "Kaum Obst oder Gemüse erfasst"), d: T("If you eat them, log them too – they bring fibre and vitamins and keep you full.", "Wenn du sie isst, trag sie mit ein – sie bringen Ballaststoffe und Vitamine und machen satt.") });
    return { W, G, I };
  }
  /* which notes belong to which report */
  function repAlertsFor(R, f) {
    const A = R.Aall, keep = (it) => (f === "all" ? true : f === "food" ? it.dom === "f" || it.dom === "b" : it.dom !== "f" && it.dom !== "b");
    const X = f === "train" ? { W: [], G: [], I: [] } : repFoodAlerts(R);
    if (f === "train" && R.wg && R.wg.of >= 3) { const q = R.wg.ok / R.wg.of; (q >= 0.8 ? X.G : q < 0.5 ? X.W : X.I).push({ dom: "t", h: T(`Week goal in ${R.wg.ok} of ${R.wg.of} weeks`, `Wochenziel in ${R.wg.ok} von ${R.wg.of} Wochen`), d: q >= 0.8 ? T("Very consistent.", "Sehr beständig.") : T("Plan your sessions in advance – the week plan under Training helps.", "Plan deine Einheiten vorher – der Wochenplan unter Training hilft.") }); }
    return { warn: A.warn.filter(keep).concat(X.W), good: A.good.filter(keep).concat(X.G), info: A.info.filter(keep).concat(X.I) };
  }
  /* the summary for the PDF, by topic */
  function repSummaryFood(R) {
    const a = R.cur, F = a.food, FX = R.fx, S = [], HK = hideK(), cs = periodShort(R.c);
    if (!F.days) return [T("No food was logged in this period.", "In diesem Zeitraum wurde kein Essen eingetragen.")];
    S.push(T(`Food logged on ${F.days} of ${pl(R.rlen, "day")}, ${F.full} of them complete.`, `Essen an ${F.days} von ${R.rlen} Tagen erfasst, ${F.full} davon vollständig.`));
    if (F.full) S.push(HK ? T(`Ø ${n0(F.p)} g protein a day.`, `Ø ${n0(F.p)} g Eiweiß pro Tag.`) : T(`Ø ${n0(F.kcal)} kcal and ${n0(F.p)} g protein a day.`, `Ø ${n0(F.kcal)} kcal und ${n0(F.p)} g Eiweiß pro Tag.`));
    if (R.cmp.food.full && !HK) { const q = (F.kcal - R.cmp.food.kcal) / R.cmp.food.kcal; S.push(Math.abs(q) < 0.03 ? T(`About as much as in ${cs}.`, `Etwa so viel wie ${cs}.`) : T(`${pctTxt(q)} calories against ${cs}.`, `${pctTxt(q)} Kalorien gegenüber ${cs}.`)); }
    if (!HK && FX.goal && F.full) S.push(T(`In your calorie goal on ${FX.inG} of ${pl(F.full, "day")}.`, `Im Kalorienziel an ${FX.inG} von ${F.full} Tagen.`));
    if (F.pHas) S.push(T(`Protein goal on ${F.pGoal} of ${pl(F.days, "day")}.`, `Eiweißziel an ${F.pGoal} von ${F.days} Tagen.`));
    if (FX.foods.length) S.push(T(`Most often: ${FX.foods.slice(0, 3).map((g) => `${g.name} (${g.n}×)`).join(", ")}.`, `Am häufigsten: ${FX.foods.slice(0, 3).map((g) => `${g.name} (${g.n}×)`).join(", ")}.`));
    if (a.body.n) S.push(T(`Body weight averaged ${nf1.format(a.body.avg)} kg${a.body.ch != null ? ` (${a.body.ch > 0 ? "+" : a.body.ch < 0 ? "−" : "±"}${nf1.format(Math.abs(a.body.ch))} kg)` : ""}.`, `Das Körpergewicht lag im Schnitt bei ${nf1.format(a.body.avg)} kg${a.body.ch != null ? ` (${a.body.ch > 0 ? "+" : a.body.ch < 0 ? "−" : "±"}${nf1.format(Math.abs(a.body.ch))} kg)` : ""}.`));
    return S.map((x) => x.replace(/ %/g, " %"));
  }
  /* the summary of the training report: the total one without food and body */
  const repSummaryTrain = (R) => repSummary2(R, R.V).filter((s) => !/kcal|protein|Eiweiß|Körpergewicht|Body weight/.test(s));
  /* detailed food report: tables */
  function repDetailsFood(R) {
    const a = R.cur, b = R.cmp, F = a.food, G = b.food, FX = R.fx, cs = periodShort(R.c), out = [], HK = hideK();
    const tbl = (head, rows) => `<div class="tablewrap"><table class="reptable"><thead><tr>${head.map((h, i) => `<th${i ? ' class="r"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="r"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    const kp = [[T("Ø calories", "Ø Kalorien"), F.kcal, G.kcal, (x) => `${n0(x)} kcal`, { neutral: true }], [T("Ø protein", "Ø Eiweiß"), F.p, G.p, (x) => `${n0(x)} g`], [T("Ø fat", "Ø Fett"), F.f, G.f, (x) => `${n0(x)} g`, { neutral: true }], [T("Ø carbs", "Ø Kohlenhydrate"), F.c, G.c, (x) => `${n0(x)} g`, { neutral: true }],
      [T("Days logged", "Erfasste Tage"), F.days, G.days, n0], [T("Complete days", "Vollständige Tage"), F.full, G.full, n0], [T("Protein goal reached", "Eiweißziel erreicht"), F.pGoal, G.pGoal, n0], [T("Ø body weight", "Ø Körpergewicht"), a.body.avg, b.body.avg, (x) => `${nf1.format(x)} kg`, { neutral: true }]].filter((r) => (r[1] > 0 || r[2] > 0) && !(HK && r[0] === T("Ø calories", "Ø Kalorien")));
    out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("Overview", "Überblick"))}</h2>${tbl(["", T("This period", "Zeitraum"), cs], kp.map(([l, x, y, f, o]) => [esc(l), `<b>${esc(x > 0 ? f(x) : "–")}</b>`, `${esc(y > 0 ? f(y) : "–")}<br>${dlt(x, y, o)}`]))}<p class="hint">${esc(T("Averages from complete days.", "Durchschnitte aus vollständigen Tagen."))}</p></section>`);
    if (FX.foods.length) out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("All foods", "Alle Lebensmittel"))}</h2>${tbl([T("Food", "Lebensmittel"), "×"].concat(HK ? [] : ["kcal"], [T("Protein", "Eiweiß")]), FX.foods.slice(0, 200).map((g) => [`<i class="dot" style="background:${FOOD_CAT_COL[g.cat] || "#71EBD0"}"></i>${esc(g.name)}`, String(g.n)].concat(HK ? [] : [`<b>${n0(g.kcal)}</b>`], [`${n0(g.p)} g`])))}</section>`);
    if (FX.cats.length) out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("Categories", "Kategorien"))}</h2>${tbl([T("Category", "Kategorie")].concat(HK ? [] : ["kcal", "%"], [T("Protein", "Eiweiß")]), FX.cats.map((c) => [`<i class="dot" style="background:${FOOD_CAT_COL[c.k] || "#71EBD0"}"></i>${esc(foodCatName(c.k))}`].concat(HK ? [] : [n0(c.kcal), `${nf0.format(FX.K ? (c.kcal / FX.K) * 100 : 0)} %`], [`${n0(c.p)} g`])))}</section>`);
    const ml = MEAL_TYPES.filter(([k]) => FX.meals[k] && FX.meals[k].n);
    if (ml.length) out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("Meals", "Mahlzeiten"))}</h2>${tbl([T("Meal", "Mahlzeit"), T("Days", "Tage")].concat(HK ? [] : [T("Ø kcal", "Ø kcal")], [T("Ø protein", "Ø Eiweiß")]), ml.map(([k]) => { const x = FX.meals[k], d = Math.max(1, x.days.size); return [`<i class="dot" style="background:${MEAL_COLORS[k]}"></i>${esc(mealTypeName(k))}`, String(x.days.size)].concat(HK ? [] : [n0(x.kcal / d)], [`${n0(x.p / d)} g`]); }))}</section>`);
    if (FX.wd.some((x) => x.n)) out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("By weekday", "Nach Wochentag"))}</h2>${tbl([T("Day", "Tag"), T("Days", "Tage")].concat(HK ? [] : [T("Ø kcal", "Ø kcal")], [T("Ø protein", "Ø Eiweiß")]), FX.wd.map((x, i) => [esc(WD_LONG()[i]), String(x.n)].concat(HK ? [] : [x.n ? n0(x.kcal) : "–"], [x.n ? `${n0(x.p)} g` : "–"])))}</section>`);
    const bk = R.bk.filter((x) => !x.run);
    if (bk.length > 1 && bucketUnit(R.p) !== "d") out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(bucketPer(R.p))}</h2>${tbl([T("Period", "Zeitraum"), T("Days", "Tage")].concat(HK ? [] : ["kcal"], [T("Protein", "Eiweiß"), "kg"]), bk.slice().reverse().map((x) => [esc(x.lab), String(x.fdays || "–")].concat(HK ? [] : [x.fdays ? nf0.format(x.kcal) : "–"], [x.fdays ? `${nf0.format(x.p)} g` : "–", x.w ? nf1.format(x.w) : "–"])))}</section>`);
    const fd = foodDays(R).filter((x) => x.kcal > 0 || x.p > 0);
    if (fd.length) out.push(`<section class="sec repsec"><h2 class="sectitle">${esc(T("Food per day", "Essen pro Tag"))}</h2>${tbl([T("Day", "Tag")].concat(HK ? [] : ["kcal"], [T("P", "E"), T("F", "F"), T("C", "KH")]), fd.slice().reverse().slice(0, 120).map((x) => [esc(dayTxt(x.d)) + (FX.fullSet.has(x.d) ? "" : ` <small class="hint">${esc(T("incomplete", "unvollständig"))}</small>`)].concat(HK ? [] : [`<b>${nf0.format(x.kcal)}</b>`], [`<span class="${x.pg && x.p >= x.pg ? "pos" : ""}">${nf0.format(x.p)}</span>`, nf0.format(x.f), nf0.format(x.c)])))}</section>`);
    return out.join("");
  }


  /* ================= 2.3 · Reports exactly like in PFM =================
     Same menu (what about · period · the last finished report large · the running one · the earlier ones) and the same report:
     hero, ring, comparison with the period before, last year and the average, categories, split, day by day, what repeats,
     to watch / went well, budgets, the trend over the last periods, a curve with projection, details, PDF, previous / next.
     The look (system font, sentence case, calm depth) comes from PFM 1.17 – only inside the reports, the rest of PFT stays as it is. */
  const prevOf = (p) => periodShift(p, -1);
  /* the same period a year before (null for years and own periods) */
  const lyOf = (p) => (p.type === "y" || p.type === "c" ? null : p.type === "w" ? mkWeek(addDays(p.from, -364)) : periodShift(p, -12 / REP_N[p.type]));
  /* stats of a comparison period – while a period is running, only up to the same day */
  function cmpStats(p, q) {
    const run = isRunning(p), to = run ? minIso(addDays(q.from, daysBetween(p.from, todayISO())), q.to) : q.to;
    return repStats(q.from, to);
  }
  const periodsName = (p) => ({ w: T("weeks", "Wochen"), m: T("months", "Monate"), q: T("quarters", "Quartale"), h: T("half-years", "Halbjahre"), y: T("years", "Jahre") })[p.type] || "";
  const prevCol = (p) => ({ w: T("Prev. week", "Vorwoche"), m: T("Prev. month", "Vormonat"), q: T("Prev. quarter", "Vorquartal"), h: T("Prev. half-year", "Vorhalbjahr"), y: T("Prev. year", "Vorjahr"), c: T("Before", "Davor") })[p.type];
  /* Ø of the last up to 6 finished periods before this one (not for own periods) */
  function avgPrev(p, pick) {
    if (p.type === "c") return null;
    const first = firstDataDate(), vals = [];
    for (let k = 1, q = prevOf(p); k <= 6; k++, q = prevOf(q)) { if (!first || q.to < first) break; const v = pick(repStats(q.from, q.to)); if (v != null && v > 0) vals.push(v); }
    return vals.length >= 2 ? { v: vals.reduce((x, y) => x + y, 0) / vals.length, n: vals.length } : null;
  }
  /* 2.3 · fast "has this period entries for the topic?" – sorted dates and a binary search instead of full stats for every period */
  let dateIdx = null;
  function hasIn(from, to, f) {
    if (!dateIdx || dateIdx.ver !== ver) { const D = derived(); dateIdx = { ver, s: D.asc.map((x) => x.date), m: db.meals.filter((m) => m.items && m.items.length).map((m) => m.date).sort(), w: db.weights.map((x) => x.date).sort() }; }
    const any = (L) => { let lo = 0, hi = L.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (L[mid] < from) lo = mid + 1; else hi = mid; } return lo < L.length && L[lo] <= to; };
    return f === "train" ? any(dateIdx.s) : f === "food" ? any(dateIdx.m) : any(dateIdx.s) || any(dateIdx.m) || any(dateIdx.w);
  }
  const stSize = (s) => (s.length > 13 ? " xl3" : s.length > 10 ? " xl2" : "");
  /* the main number of a report: training time – or calories (protein when calories are hidden) */
  function mainMetric(f) {
    if (f === "food") return hideK() ? { pick: (s) => s.food.p, fmt: (v) => `${n0(v)} g`, num: "g", up: true, name: T("Ø protein a day", "Ø Eiweiß pro Tag"), kick: T("Protein", "Eiweiß") }
      : { pick: (s) => (s.food.full ? s.food.kcal : 0), fmt: (v) => `${n0(v)} kcal`, num: "kcal", up: null, name: T("Ø calories a day", "Ø Kalorien pro Tag"), kick: T("Calories", "Kalorien") };
    return { pick: (s) => s.dur, fmt: (v) => repDur(v), num: "h", up: true, name: T("Training time", "Trainingszeit"), kick: T("Training time", "Trainingszeit") };
  }
  const deltaCls = (q, up) => (q == null || Math.abs(q) < 0.03 || up == null ? "" : (up ? q > 0 : q < 0) ? "pos" : "");

  /* ================= the menu ================= */
  function viewReports(v, emb) {
    if (state.repType === "c") { state.repType = "m"; state.repCustomOpen = true; }
    const type = REP_TYPES.some((x) => x[0] === state.repType) ? state.repType : "m", f = repFocus(), t = todayISO();
    const head = `${emb ? "" : `${backBar()}<h1 class="vtitle">${esc(T("Reports", "Berichte"))}</h1>`}<div class="repview pfm">${repFocusSeg("repfocus")}
      <div class="seg five repkinds" role="group" aria-label="${esc(T("Period", "Zeitraum"))}">${REP_TYPES.map(([k]) => `<button type="button" data-action="rep-type" data-arg="${k}" aria-pressed="${k === type}">${esc(repTypeName(k))}</button>`).join("")}</div>`;
    if (!firstDataDate()) return `${head}<div class="empty"><strong>${esc(T("No reports yet", "Noch keine Berichte"))}</strong><span>${esc(T("As soon as you log workouts, runs or meals, PFT writes a report for every week, month, quarter, half-year and year.", "Sobald du Trainings, Läufe oder Mahlzeiten einträgst, schreibt PFT für jede Woche, jeden Monat, jedes Quartal, Halbjahr und Jahr einen Bericht."))}</span></div></div>`;
    const list = periodList(type), cur = list.find((p) => isRunning(p)), done = list.filter((p) => !isRunning(p) && hasIn(p.from, p.to, f));
    let feat = "";
    if (done.length) {
      const p = done[0], s = repStatsP(p), isNew = isNewRep(p);
      feat = `<button class="card repfeat" data-action="rep-open" data-arg="${esc(p.id)}">
        <span class="split"><span class="label">${esc(repKindName(type))}${f !== "all" ? ` · ${esc(focusName(f))}` : ""}${isNew ? ` <span class="repnew">${esc(T("New", "Neu"))}</span>` : ""}</span><span class="more">${esc(T("Open ›", "Öffnen ›"))}</span></span>
        <span class="repfeat-t">${esc(periodLong(p))}</span>
        <span class="repcells">${repCells(s, f).map(([l, val, c]) => `<span><span class="label">${esc(l)}</span><b class="${c}">${esc(val)}</b></span>`).join("")}</span></button>`;
    }
    const row = (p, run) => {
      const s = repStatsP(p), info = repRowInfo(s, f);
      return `<button class="row" data-action="rep-open" data-arg="${esc(p.id)}"><span class="badge repbadge" aria-hidden="true">${run ? "…" : esc(periodTick(p))}</span><span class="main"><span class="t1">${esc(periodLong(p))}</span><span class="t2">${esc(run ? T("Running – interim report up to today", "Läuft noch – Zwischenstand bis heute") : info.t2)}</span></span><span class="val">${esc(info.v)}</span><span class="chev" aria-hidden="true">›</span></button>`;
    };
    const rest = done.slice(1), shown = state.repMore ? rest : rest.slice(0, 11);
    return `${head}
      ${feat || `<p class="hint">${esc(T("The first report is ready as soon as the first period is over.", "Der erste Bericht ist fertig, sobald der erste Zeitraum vorbei ist."))}</p>`}
      <section class="sec">${cur && cur.from <= t ? row(cur, true) : ""}${shown.map((p) => row(p)).join("")}
        ${rest.length > shown.length ? `<div class="btnrow" style="margin-top:12px"><button class="btn" data-action="rep-more">${esc(T(`Show all ${rest.length + 1}`, `Alle ${rest.length + 1} zeigen`))}</button></div>` : ""}
        <button class="row" data-action="rep-custom-open" aria-expanded="${!!state.repCustomOpen}"><span class="badge repbadge" aria-hidden="true">↔</span><span class="main"><span class="t1">${esc(T("Your own period", "Eigener Zeitraum"))}</span><span class="t2">${esc(T("A training block, your holidays, the last 6 weeks …", "Ein Trainingsblock, dein Urlaub, die letzten 6 Wochen …"))}</span></span><span class="val"></span><span class="chev" aria-hidden="true">${state.repCustomOpen ? "⌄" : "›"}</span></button>
        ${state.repCustomOpen ? repCustomHTML() : ""}</section>
      <p class="hint">${esc(T("A report is finished as soon as its period is over – new ones are marked “New”. Every report comes short or detailed and can be saved as a PDF.", "Ein Bericht ist fertig, sobald sein Zeitraum vorbei ist – neue sind mit „Neu“ markiert. Jeden Bericht gibt es kurz oder ausführlich, auch als PDF."))}</p></div>`;
  }

  /* ================= the report ================= */
  const navLab = (q) => (q.type === "w" ? `<b>${esc(periodName(q))}</b><small>${esc(`${dayMonth.format(isoDate(q.from))} – ${dayMonth.format(isoDate(q.to))}`)}</small>` : `<b>${esc(periodName(q))}</b>`);
  function viewReport(v) {
    const p = periodFromId(v.p);
    if (!p) return `${backBar()}<p class="hint">${esc(T("Report not found.", "Bericht nicht gefunden."))}</p>`;
    const f = repFocus(), R = buildReport2(p, "prev", f), a = R.cur, b = R.cmp, long = repLong(), th = pdfTheme();
    if (!R.running && isNewRep(p)) markRep("repSeen", [p]);
    const pv = prevOf(p), nx = periodShift(p, 1), first = firstDataDate();
    const canPrev = !!first && first <= pv.to, canNext = nx.from <= todayISO();
    const main = p.type === "w" ? periodShort(p) : periodName(p);
    const bar = `<div class="st-bar"><span class="st-bar-t"><span class="lg">${esc(main)}</span><span class="sm">${esc(periodShort(p))}</span></span>
      <div class="miniseg" role="group" aria-label="${esc(T("Report length", "Umfang"))}"><button type="button" data-action="rep-long" data-arg="0" aria-pressed="${!long}">${esc(T("Short", "Kurz"))}</button><button type="button" data-action="rep-long" data-arg="1" aria-pressed="${long}">${esc(T("Detailed", "Ausführlich"))}</button></div>
      <button type="button" class="st-pdfpill" data-action="st-pdf">PDF</button><i class="st-prog" aria-hidden="true"></i></div>`;
    const more = `<div class="st-more">
      <button class="st-nav" data-action="rep-go" data-arg="${esc(pv.id)}"${canPrev ? "" : " disabled"}><span class="label">‹ ${esc(T("Previous", "Vorheriger"))}</span>${navLab(pv)}</button>
      <button class="st-nav" data-action="rep-go" data-arg="${esc(nx.id)}"${canNext ? "" : " disabled"}><span class="label">${esc(T("Next", "Nächster"))} ›</span>${navLab(nx)}</button></div>`;
    const ly = lyOf(p), X = { R, a, b, p, f, long, cs: periodShort(R.c), M: mainMetric(f), pv, ly, lyS: ly && first && first <= ly.to ? cmpStats(p, ly) : null, hasPrev: !!first && first <= pv.to };
    const S = [sHero(X, main)];
    if (!repHasFocus(a, f)) {
      S.push(`<div class="st-empty"><strong>${esc(f === "food" ? T("No food logged in this period", "In diesem Zeitraum ist kein Essen eingetragen") : f === "train" ? T("No training in this period", "In diesem Zeitraum ist kein Training eingetragen") : T("Nothing in this period", "In diesem Zeitraum ist nichts eingetragen"))}</strong><span>${esc(f === "food" ? T("Log meals – the report fills itself.", "Trag Mahlzeiten ein – der Bericht füllt sich von selbst.") : T("Log workouts, runs or meals – the report fills itself.", "Trag Trainings, Läufe oder Mahlzeiten ein – der Bericht füllt sich von selbst."))}</span></div>`);
      return `${backBar()}<div class="repview pfm story">${bar}${S.join("")}${more}</div>`;
    }
    const order = f === "food" ? [sRing, sCmp, sFoodCats, sMacros, sDays, scMeals, sRepeat, sNotes, sKcalWeeks, sTrend, sWeight]
      : f === "train" ? [sRing, sCmp, scLoad, sSports, sDays, scProgress, scCurves, sMuscles, sSportDetail, sRepeat, sNotes, sWeekGoal, sTrend, sWeight]
        : [sRing, sCmp, scLoad, sSports, sDays, scTogether, scProgress, sFoodAll, sRepeat, sNotes, sWeekGoal, sTrend, sWeight];
    for (const fn of order) { const h = fn(X); if (h) S.push(h); }
    if (long) S.push(`<div class="st-details"><span class="st-kick">${esc(T("For reference", "Zum Nachschlagen"))}</span><h2 class="st-h">${esc(T("All details.", "Alle Details."))}</h2>${repDetailsHTML(R)}</div>`);
    const paper = (t) => `<span class="st-paper ${t}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>`;
    S.push(stScene("sc-pdf", `<div class="paperglow"></div>`, `<span class="st-kick rv">${esc(T("Export", "Export"))}</span><h2 class="st-h rv d1">${esc(T("As a PDF.", "Als PDF."))}</h2>
      <p class="st-p rv d2">${esc(T("For your records, to print or to send – in a light print look or in the dark app design.", "Zum Ablegen, Drucken oder Weiterschicken – im hellen Drucklook oder im dunklen App-Design."))}</p>
      <div class="st-themes rv d2" role="group" aria-label="Look"><button type="button" data-action="pdf-theme" data-arg="light" aria-pressed="${th === "light"}">${paper("light")}<span>${esc(T("Light", "Hell"))}</span></button><button type="button" data-action="pdf-theme" data-arg="dark" aria-pressed="${th === "dark"}">${paper("dark")}<span>${esc(T("Dark", "Dunkel"))}</span></button></div>
      <div class="st-pdfbtns rv d3"><button class="btn${long ? "" : " primary"}" data-action="rep-pdf" data-arg="short">${esc(T("Short report", "Kurzbericht"))}</button><button class="btn${long ? " primary" : ""}" data-action="rep-pdf" data-arg="long">${esc(T("Detailed report", "Ausführlicher Bericht"))}</button></div>
      <p class="st-p small rv">${esc(T("On the iPhone you can then save it to Files, send it by mail or AirDrop, or print it.", "Auf dem iPhone kannst du es danach in „Dateien“ sichern, per Mail oder AirDrop schicken oder drucken."))}</p>`));
    return `${backBar()}<div class="repview pfm story${long ? " long" : ""}">${bar}${S.join("")}${more}</div>`;
  }

  /* ---------- 1 · hero ---------- */
  function sHero(X, main) {
    const { R, a, p, f, M } = X, F = a.food, HK = hideK(), kind = (p.type === "c" ? T("Report", "Bericht") : repKindName(p.type)) + (f !== "all" ? ` · ${focusName(f)}` : "");
    const val = M.pick(a), big = M.fmt(val);
    let sub;
    if (f === "food") sub = `${HK ? "" : `<span class="nw">${esc(T("Protein", "Eiweiß"))} <b>Ø ${n0(F.p)} g</b></span><span class="dotsep">·</span>`}<span class="nw">${esc(T("Logged", "Erfasst"))} <b>${F.days} / ${R.rlen}</b> ${esc(T("days", "Tage"))}</span>${a.body.n ? `<span class="dotsep">·</span> <span class="nw">${esc(T("Weight", "Gewicht"))} <b>Ø ${esc(kg1(a.body.avg))}</b></span>` : ""}`;
    else sub = `<span class="nw">${esc(T("Sessions", "Einheiten"))} <b>${a.n}</b></span><span class="dotsep">·</span> <span class="nw">${esc(T("Training days", "Trainingstage"))} <b>${a.dayN}</b></span>${a.prs.length ? `<span class="dotsep">·</span> <span class="nw">${esc(T("Records", "Rekorde"))} <b class="pos">${a.prs.length}</b></span>` : ""}${f === "all" && F.days ? `<span class="dotsep">·</span> <span class="nw">${HK ? `${esc(T("Protein", "Eiweiß"))} <b>Ø ${n0(F.p)} g</b>` : `${esc(T("Food", "Essen"))} <b>Ø ${F.full ? n0(F.kcal) : "–"} kcal</b>`}</span>` : ""}`;
    const note = R.running ? T(`Interim report up to today – finished on ${dateFmt.format(isoDate(addDays(p.to, 1)))}. Comparisons use the same number of days.`, `Zwischenstand bis heute – fertig ab ${dateFmt.format(isoDate(addDays(p.to, 1)))}. Verglichen wird bis zum gleichen Tag.`)
      : p.type === "c" || p.type === "w" ? `${dateFmt.format(isoDate(p.from))} – ${dateFmt.format(isoDate(p.to))}` : "";
    return stScene("sc-hero", f === "food" ? stBgFood() : stBgHero(R), `
      <span class="st-kick rv">${esc(kind)}${R.running ? ` · ${esc(T("so far", "Zwischenstand"))}` : ""}</span>
      <h1 class="st-title rv d1">${esc(main)}</h1>
      <div class="st-figure rv d2"><span class="label">${esc(M.name)}</span><b class="st-big${stSize(big)}">${val ? (M.num === "h" ? stNum(val, "h") : `${stNum(val, "int")}<small> ${M.num}</small>`) : "–"}</b></div>
      <p class="st-sub rv d3">${sub}</p>
      ${note ? `<p class="st-note rv d3">${esc(note)}</p>` : ""}
      <span class="st-scroll rv d3" aria-hidden="true">${esc(T("Scroll", "Scrollen"))}<i></i></span>`);
  }
  /* ---------- 2 · the ring: week goal – or days in the calorie goal ---------- */
  const ringSVG = (q, col) => { const C = 540.35, k = clamp(q, 0, 1); return `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="86" class="trk"/><circle cx="100" cy="100" r="86" class="prog" transform="rotate(-90 100 100)" style="stroke-dasharray:${C};--c:${C};--off:${rf(C * (1 - k))};stroke:${col}"/></svg>`; };
  function sRing(X) {
    const { R, f, p } = X;
    if (f === "food") return scFoodRing(X);
    const W = R.wg; if (!W || !W.weeks.length) return "";
    let q, h, d;
    if (W.weeks.length === 1) {
      const w = W.weeks[0]; q = w.goal ? w.n / w.goal : 0;
      h = w.ok ? T("Week goal reached.", "Wochenziel erreicht.") : w.run ? T(`${pl(w.goal - w.n, "training day")} to go.`, `Noch ${w.goal - w.n} ${w.goal - w.n === 1 ? "Trainingstag" : "Trainingstage"} bis zum Ziel.`) : T(`${w.goal - w.n} short of the goal.`, `${w.goal - w.n} unter dem Ziel.`);
      d = T(`${w.n} of ${w.goal} training days – every sport counts, at most once a day.`, `${w.n} von ${w.goal} Trainingstagen – jede Sportart zählt, höchstens einmal pro Tag.`);
    } else {
      if (!W.of) return "";
      q = W.ok / W.of;
      const P = repWeekGoal({ p: X.pv, end: X.pv.to });
      h = W.ok === W.of ? T("Every week reached.", "Jede Woche erreicht.") : T(`Reached in ${W.ok} of ${W.of} weeks.`, `In ${W.ok} von ${W.of} Wochen erreicht.`);
      d = T(`Your goal: ${pl(goalAt(W.weeks[W.weeks.length - 1].ws) || 0, "training day")} a week.`, `Dein Ziel: ${goalAt(W.weeks[W.weeks.length - 1].ws) || 0} Trainingstage pro Woche.`) + (P.of ? " " + T(`${prevCol(p)}: ${P.ok} of ${P.of}.`, `${prevCol(p)}: ${P.ok} von ${P.of}.`) : "");
    }
    const good = q >= 0.75;
    return stScene(`sc-result ${good ? "good" : ""}`, stBgRings(good ? "#51D694" : "#4E64F2"), `
      <div class="st-ring rv">${ringSVG(q, good ? "var(--pos)" : "var(--main)")}<div class="st-ring-in"><b>${stNum(Math.round(q * 100), "int")} %</b><span>${esc(T("week goal", "Wochenziel"))}</span></div></div>
      <h2 class="st-h rv d1">${esc(h)}</h2><p class="st-p rv d2">${esc(d)}</p>`);
  }
  /* ---------- 3 · comparison: the period before, last year, the average ---------- */
  const cmpRow = (label, cur, other, sub, i, up) => {
    const q = other ? (cur - other) / other : null, mx = Math.max(1e-9, cur, other);
    return `<div class="st-cmp rv" style="--d:${i * 90}ms"><span class="label">${esc(label)}</span><b class="st-delta ${deltaCls(q, up)}">${esc(q == null ? T("new", "neu") : pctTxt(q))}</b>
      <div class="st-pair"><span style="--w:${(cur / mx).toFixed(3)}"></span><span class="prev" style="--w:${(other / mx).toFixed(3)}"></span></div><small>${esc(sub)}</small></div>`;
  };
  function sCmp(X) {
    const { a, b, p, M, ly, lyS, hasPrev } = X, c = M.pick(a), rows = [];
    if (!c) return "";
    const ag = (o) => T(`${M.fmt(c)} against ${M.fmt(o)}`, `${M.fmt(c)} gegenüber ${M.fmt(o)}`);
    if (hasPrev && M.pick(b)) rows.push(cmpRow(`${T("vs", "ggü.")} ${periodName(X.pv)}`, c, M.pick(b), ag(M.pick(b)), rows.length, M.up));
    if (lyS && M.pick(lyS)) rows.push(cmpRow(`${T("vs", "ggü.")} ${periodName(ly)}`, c, M.pick(lyS), ag(M.pick(lyS)), rows.length, M.up));
    const av = X.R.running ? null : avgPrev(p, M.pick);
    if (av) rows.push(cmpRow(T(`vs the average of the last ${av.n} ${periodsName(p)}`, `ggü. Ø der letzten ${av.n} ${periodsName(p)}`), c, av.v, ag(av.v), rows.length, M.up));
    if (!rows.length) return "";
    return stScene("sc-cmp", stBgGrid(), `<span class="st-kick rv">${esc(M.kick)}</span><h2 class="st-h rv d1">${esc(T("In comparison.", "Im Vergleich."))}</h2><div class="st-cmps">${rows.join("")}</div>
      ${X.f === "food" && !hideK() ? `<p class="st-p small rv">${esc(T("Calories are neither good nor bad by themselves – what counts is your goal.", "Kalorien sind für sich weder gut noch schlecht – entscheidend ist dein Ziel."))}</p>` : ""}`);
  }
  /* ---------- 4 · categories: sports – or where the calories come from ---------- */
  function sSports(X) {
    const { a, b, long, hasPrev, p } = X, tot = a.dur || 1;
    const rows = Object.keys(SPORTS).map((k) => ({ k, name: sportName(k), color: SPORTS[k].color, cur: (a.sp[k] || {}).dur || 0, prev: (b.sp[k] || {}).dur || 0, n: (a.sp[k] || {}).n || 0 })).filter((x) => x.cur).sort((x, y) => y.cur - x.cur);
    if (!rows.length) return "";
    const L = rows.slice(0, long ? 14 : 5), mx = L[0].cur;
    return stScene("sc-cats", stBgAurora(rows.map((x) => x.color)), `<span class="st-kick rv">${esc(T("Sports", "Sportarten"))}</span><h2 class="st-h rv d1">${esc(T("How you trained.", "Wie du trainiert hast."))}</h2>
      <div class="st-cats">${L.map((x, i) => { const q = hasPrev && x.prev ? (x.cur - x.prev) / x.prev : null;
        return `<div class="st-cat rv" style="--d:${i * 70}ms"><div class="st-cat-top"><span><i style="background:${x.color}"></i>${esc(x.name)}</span><b>${esc(repDur(x.cur))}</b></div>
          <div class="st-cat-bar"><span style="--w:${(x.cur / mx).toFixed(3)};background:${x.color}"></span></div>
          <small>${Math.round((x.cur / tot) * 100)} % ${esc(T("of training time", "der Trainingszeit"))} · ${esc(pl(x.n, "session"))}${hasPrev ? ` · <span class="${deltaCls(q, true)}">${esc(q == null ? (x.prev ? "" : T("new", "neu")) : pctTxt(q))}</span> ${esc(T(`vs ${prevCol(p).toLowerCase()}`, `ggü. ${prevCol(p)}`))}` : ""}</small></div>`; }).join("")}</div>
      ${!long && rows.length > 5 ? `<p class="st-p small rv">${esc(T("All sports in the detailed report.", "Alle Sportarten im ausführlichen Bericht."))}</p>` : ""}`);
  }
  function sFoodCats(X) {
    const { R, long, p, hasPrev } = X, FX = R.fx, FB = R.fxB, HK = hideK(), ev = (x) => (HK ? x.p : x.kcal), tot = HK ? FX.P : FX.K;
    if (!tot || !FX.cats.length) return "";
    const prevShare = new Map(), pt = FB ? (HK ? FB.P : FB.K) : 0; if (FB && pt) for (const c of FB.cats) prevShare.set(c.k, ev(c) / pt);
    const all = FX.cats.filter((c) => ev(c) > 0), rows = all.slice(0, long ? 14 : 5), mx = ev(rows[0]);
    return stScene("sc-cats", stBgAurora(rows.map((c) => FOOD_CAT_COL[c.k] || "#71EBD0")), `<span class="st-kick rv">${esc(T("Categories", "Kategorien"))}</span><h2 class="st-h rv d1">${esc(HK ? T("Where your protein comes from.", "Woher dein Eiweiß kommt.") : T("Where the calories come from.", "Woher die Kalorien kommen."))}</h2>
      <div class="st-cats">${rows.map((c, i) => { const sh = ev(c) / tot, ps = prevShare.get(c.k), dq = hasPrev && ps != null ? sh - ps : null;
        return `<div class="st-cat rv" style="--d:${i * 70}ms"><div class="st-cat-top"><span><i style="background:${FOOD_CAT_COL[c.k] || "#71EBD0"}"></i>${esc(foodCatName(c.k))}</span><b>${HK ? `${n0(c.p)} g` : `${n0(c.kcal)} kcal`}</b></div>
          <div class="st-cat-bar"><span style="--w:${(ev(c) / mx).toFixed(3)};background:${FOOD_CAT_COL[c.k] || "#71EBD0"}"></span></div>
          <small>${Math.round(sh * 100)} % ${esc(HK ? T("of protein", "des Eiweißes") : T("of calories", "der Kalorien"))}${dq != null ? ` · ${Math.abs(dq) < 0.01 ? "±0" : `${dq > 0 ? "+" : "−"}${nf0.format(Math.abs(dq) * 100)}`} ${esc(T(`points vs ${prevCol(p).toLowerCase()}`, `Punkte ggü. ${prevCol(p)}`))}` : ""}</small></div>`; }).join("")}</div>
      ${!long && all.length > 5 ? `<p class="st-p small rv">${esc(T("All categories in the detailed report.", "Alle Kategorien im ausführlichen Bericht."))}</p>` : ""}`);
  }
  /* ---------- 4c · the split: protein, fat, carbs ---------- */
  function splitHTML(F) {
    const HK = hideK(), mf = HK ? [1, 1, 1] : [4, 9, 4], kc = F.p * mf[0] + F.f * mf[1] + F.c * mf[2]; if (!kc) return "";
    const sh = [F.p * mf[0] / kc, F.f * mf[1] / kc, F.c * mf[2] / kc];
    return `<div class="st-split three rv d2"><span class="a" style="--w:${sh[0].toFixed(3)}"></span><span class="b" style="--w:${sh[1].toFixed(3)}"></span><span class="c" style="--w:${sh[2].toFixed(3)}"></span></div>
      <div class="st-splitlab rv d2"><span><i class="a"></i>${esc(T("Protein", "Eiweiß"))} <b>${n0(F.p)} g</b> <small>${Math.round(sh[0] * 100)} %</small></span><span><i class="b"></i>${esc(T("Fat", "Fett"))} <b>${n0(F.f)} g</b> <small>${Math.round(sh[1] * 100)} %</small></span><span><i class="c"></i>${esc(T("Carbs", "KH"))} <b>${n0(F.c)} g</b> <small>${Math.round(sh[2] * 100)} %</small></span></div>`;
  }
  const pkTxt = (pk) => (pk >= 1.6 ? T(`${nf1.format(pk)} g protein per kg – enough for building muscle (1.6–2.2 g).`, `${nf1.format(pk)} g Eiweiß pro kg – genug für Muskelaufbau (1,6–2,2 g).`)
    : pk >= 1.2 ? T(`${nf1.format(pk)} g protein per kg – for building muscle 1.6–2.2 g are recommended. A protein-rich snack a day closes the gap.`, `${nf1.format(pk)} g Eiweiß pro kg – für Muskelaufbau werden 1,6–2,2 g empfohlen. Ein eiweißreicher Snack am Tag schließt die Lücke.`)
      : T(`${nf1.format(pk)} g protein per kg – quite little if you train. 1.6–2.2 g are recommended for building muscle.`, `${nf1.format(pk)} g Eiweiß pro kg – recht wenig, wenn du trainierst. Für Muskelaufbau werden 1,6–2,2 g empfohlen.`));
  function sMacros(X) {
    const { R, a } = X, F = a.food; if (!F.days) return "";
    const s = splitHTML(F); if (!s) return "";
    const pk = R.wAvg ? F.p / R.wAvg : null;
    return stScene("sc-fix", stBgGrid(), `<span class="st-kick rv">${esc(T("Macros", "Makros"))}</span><h2 class="st-h rv d1">${esc(T("What it was made of.", "Woraus es bestand."))}</h2>${s}
      <p class="st-p rv d2">${esc(pk == null ? T("Log your body weight to see protein per kg.", "Trag dein Körpergewicht ein, dann siehst du Eiweiß pro kg.") : pkTxt(pk))}</p>
      <p class="st-p small rv">${esc(hideK() ? T("Grams a day on average, shares by weight.", "Gramm pro Tag im Schnitt, Anteile nach Gewicht.") : T("Grams a day on average, shares of the calories (protein and carbs 4 kcal per g, fat 9 kcal).", "Gramm pro Tag im Schnitt, Anteile an den Kalorien (Eiweiß und Kohlenhydrate 4 kcal pro g, Fett 9 kcal)."))}</p>`);
  }
  /* the total report: food in short */
  function sFoodAll(X) {
    const { a, R } = X, F = a.food, HK = hideK(); if (!F.days) return "";
    const pk = R.wAvg ? F.p / R.wAvg : null;
    return stScene("sc-food", stBgFood(), `<span class="st-kick rv">${esc(T("Food", "Ernährung"))}</span><h2 class="st-h rv d1">${esc(T("What you ate.", "Was du gegessen hast."))}</h2>
      <b class="st-big rv d1">${HK ? `${stNum(F.p, "int")}<small> g</small>` : F.full ? `${stNum(F.kcal, "int")}<small> kcal</small>` : "–"}</b>
      <p class="st-p rv d2">${esc(HK ? T(`Ø protein a day, on ${pl(F.days, "day")} logged.`, `Ø Eiweiß pro Tag, an ${F.days} erfassten Tagen.`) : T(`Ø per complete day, from ${pl(F.full, "day")}.`, `Ø pro vollständigem Tag, aus ${F.full} ${F.full === 1 ? "Tag" : "Tagen"}.`))}${pk ? " " + esc(pkTxt(pk)) : ""}</p>
      ${splitHTML(F)}
      ${repBoth() ? `<p class="st-p small rv"><button type="button" class="textlink" data-action="rep-focus" data-arg="food">${esc(T("Open the food report", "Essensbericht öffnen"))} ›</button></p>` : ""}`);
  }
  /* ---------- 4d · day by day (month, week, short own periods) or by weekday ---------- */
  function dayVals(X) {
    const { R, p, f } = X, total = daysBetween(p.from, p.to) + 1, upto = daysBetween(p.from, R.end) + 1, D = derived(), FX = R.fx, HK = hideK();
    const vals = new Array(total).fill(0);
    if (f === "food") { for (let i = 0; i < upto; i++) { const x = FX.day.get(addDays(p.from, i)); if (x) vals[i] = HK ? x.p : x.kcal; } }
    else for (const s of D.asc) { if (s.date < p.from) continue; if (s.date > R.end) break; vals[daysBetween(p.from, s.date)] += (s.dur || 0) / 60; }
    return { vals, total, upto };
  }
  function sDays(X) {
    const { R, p, f, a } = X, FX = R.fx, HK = hideK(), food = f === "food";
    if (food ? !a.food.days : !a.n) return "";
    const { vals, total, upto } = dayVals(X), seen = vals.slice(0, upto), mxI = seen.indexOf(Math.max(...seen)), mx = Math.max(1, ...seen);
    const unit = food ? (HK ? "g" : "kcal") : "min", fmtV = (v) => (food ? (HK ? `${n0(v)} g` : `${n0(v)} kcal`) : durTxt(v * 60));
    const rh = R.rh;
    const facts = food ? T(`${pl(a.food.days, "day")} logged`, `${a.food.days} ${a.food.days === 1 ? "Tag" : "Tage"} erfasst`) + (FX.goal && !HK && a.food.full ? T(` · ${FX.inG} in your goal`, ` · ${FX.inG} im Ziel`) : "")
      : T(`${pl(a.dayN, "training day")} · ${pl(Math.max(0, upto - a.dayN), "rest day")}`, `${a.dayN} ${a.dayN === 1 ? "Trainingstag" : "Trainingstage"} · ${Math.max(0, upto - a.dayN)} ${upto - a.dayN === 1 ? "Ruhetag" : "Ruhetage"}`) + (rh && rh.streak > 1 ? T(` · longest streak ${pl(rh.streak, "day")}`, ` · längste Serie ${rh.streak} Tage`) : "") + (rh && rh.todTop >= 0 ? T(` · mostly ${TOD_NAME()[rh.todTop]}`, ` · meistens ${TOD_NAME()[rh.todTop]}`) : "");
    const top = mxI >= 0 && seen[mxI] > 0 ? (food ? T(` · most: ${dayTxt(addDays(p.from, mxI))} with ${fmtV(seen[mxI])}`, ` · am meisten: ${dayTxt(addDays(p.from, mxI))} mit ${fmtV(seen[mxI])}`) : T(` · longest: ${dayTxt(addDays(p.from, mxI))} with ${fmtV(seen[mxI])}`, ` · längster Tag: ${dayTxt(addDays(p.from, mxI))} mit ${fmtV(seen[mxI])}`)) : "";
    if (total <= 42) {
      const nz = seen.filter((v) => v > 0), lo = nz.length ? Math.min(...nz) : 0;
      const lvOf = (v) => (v <= 0 ? 0 : food ? (mx - lo < 1 ? 0.7 : 0.22 + 0.78 * clamp((v - lo) / (mx - lo), 0, 1)) : Math.max(0.14, Math.sqrt(v / mx)));
      const lead = p.type === "w" ? 0 : wdOf(p.from), wd = WD_SHORT();
      const cells = Array.from({ length: lead }, () => `<i class="cal-x"></i>`).concat(vals.map((v, i) => {
        const di = addDays(p.from, i), fut = i >= upto, dn = +di.slice(8), ok = food && !HK && FX.goal && FX.fullSet.has(di) && v >= FX.goal * 0.9 && v <= FX.goal * 1.1;
        const cls = `cal-d${fut ? " fut" : v <= 0 ? " zero" : ""}${i === mxI && v > 0 ? " top" : ""}${ok ? " ok" : ""}${food && v > 0 && !FX.fullSet.has(di) ? " part" : ""}`;
        const inner = `<small>${dn}</small>${!fut && v > 0 ? `<b>${food ? (HK ? n0(v) : v >= 1000 ? nf1.format(v / 1000) + "k" : n0(v)) : n0(v)}</b>` : ""}`;
        return fut ? `<span class="${cls}" style="--lv:0">${inner}</span>` : `<button type="button" class="${cls}" style="--lv:${lvOf(v).toFixed(2)}" data-action="rcal-day" data-arg="${di}" aria-label="${esc(dayTxt(di))}: ${esc(v > 0 ? fmtV(v) : food ? T("nothing logged", "nichts erfasst") : T("rest day", "Ruhetag"))}">${inner}</button>`;
      }));
      return stScene("sc-cal", "", `<span class="st-kick rv">${esc(T("Day by day", "Tag für Tag"))}</span><h2 class="st-h rv d1">${esc(p.type === "w" ? T("Your week.", "Deine Woche.") : p.type === "m" ? T("Your month in days.", "Dein Monat in Tagen.") : T("Your days.", "Deine Tage."))}</h2>
        <div class="cal pcal rv d2${p.type === "w" ? " wk" : ""}${food ? " food" : " trn"}" data-focus="${f}"><div class="cal-h">${wd.map((x) => `<span>${esc(x)}</span>`).join("")}</div><div class="cal-g">${cells.join("")}</div><div class="cal-panel" aria-live="polite"></div></div>
        <p class="st-p rv d2">${esc(facts + top)}. ${esc(food ? (HK ? T("Grams of protein per day – tap a day to see what you ate.", "Gramm Eiweiß pro Tag – tippe auf einen Tag, um zu sehen, was du gegessen hast.") : T("Calories per day (k = thousand) – tap a day to see what you ate.", "Kalorien pro Tag (k = Tausend) – tippe auf einen Tag, um zu sehen, was du gegessen hast.")) : T("Minutes per day – tap a day to see what you trained.", "Minuten pro Tag – tippe auf einen Tag, um zu sehen, was du trainiert hast."))}</p>`);
    }
    /* longer periods: by weekday – food Ø per complete day, training sessions per weekday */
    const wdl = WD_LONG();
    let avg;
    if (food) { if (FX.wd.filter((x) => x.n).length < 4) return ""; avg = FX.wd.map((x) => (HK ? x.p : x.kcal)); }
    else avg = rh.wd.slice();
    const mxa = Math.max(1, ...avg), topI = avg.indexOf(Math.max(...avg));
    return stScene("sc-wday", "", `<span class="st-kick rv">${esc(T("By weekday", "Nach Wochentag"))}</span><h2 class="st-h rv d1">${esc(food ? (HK ? T(`Most protein on ${wdl[topI]}s.`, `${wdl[topI]}s am meisten Eiweiß.`) : T(`${wdl[topI]}s you eat most.`, `${wdl[topI]}s isst du am meisten.`)) : T(`${wdl[topI]} is your day.`, `${wdl[topI]} ist dein Tag.`))}</h2>
      <div class="wdays rv d2">${avg.map((v, k) => `<div class="wday${k === topI ? " top" : ""}"><span style="--h:${(v / mxa).toFixed(3)}"></span><b class="tn">${food ? (HK ? n0(v) : v >= 1000 ? nf1.format(v / 1000) + "k" : n0(v)) : n0(v)}</b><small>${esc(WD_SHORT()[k])}</small></div>`).join("")}</div>
      <p class="st-p rv d2">${esc(food ? (HK ? T("Ø grams of protein per weekday, from complete days.", "Ø Gramm Eiweiß je Wochentag, aus vollständigen Tagen.") : T("Ø calories per weekday, from complete days (k = thousand).", "Ø Kalorien je Wochentag, aus vollständigen Tagen (k = Tausend).")) : T(`Sessions per weekday · Ø ${nf1.format(rh.perWeek)} training days a week`, `Einheiten je Wochentag · Ø ${nf1.format(rh.perWeek)} Trainingstage pro Woche`) + (rh.gap >= 7 ? T(` · longest break ${rh.gap} days`, ` · längste Pause ${rh.gap} Tage`) : "") + ".")}</p>`);
  }
  /* tap a day: a small panel opens under the calendar with what you trained or ate */
  function calDay(cell, d) {
    const cal = cell && cell.closest(".cal"); if (!cal) return;
    const panel = cal.querySelector(".cal-panel"), cur = cal.querySelector(".cal-d.sel");
    if (cur) cur.classList.remove("sel");
    if (!d || (cur === cell && panel.classList.contains("open"))) { panel.classList.remove("open"); panel.style.height = "0px"; return; }
    cell.classList.add("sel"); haptic("select");
    const f = cal.dataset.focus || "all", HK = hideK(), wd = `${WD_LONG()[wdOf(d)]}, ${dayMonth.format(isoDate(d))}`;
    const ss = derived().asc.filter((s) => s.date === d), ms = db.meals.filter((m) => m.date === d).sort((x, y) => (x.time || "").localeCompare(y.time || ""));
    const dur = ss.reduce((s, x) => s + (x.dur || 0), 0), K = ms.reduce((s, m) => s + mealTot(m).kcal, 0), Pp = ms.reduce((s, m) => s + mealTot(m).p, 0);
    const food = f === "food", sum = food ? (HK ? `${n0(Pp)} g` : `${n0(K)} kcal`) : dur ? durTxt(dur) : "–";
    const sub = food ? (ms.length ? `${pl(ms.length, "meal")}${HK ? "" : ` · ${T("protein", "Eiweiß")} ${n0(Pp)} g`}` : T("Nothing logged", "Nichts eingetragen"))
      : ss.length ? `${pl(ss.length, "session")}${f === "all" && ms.length ? ` · ${HK ? `${T("protein", "Eiweiß")} ${n0(Pp)} g` : `${n0(K)} kcal`}` : ""}` : T("Rest day", "Ruhetag");
    const sRows = ss.map((s) => `<button type="button" class="row nochev" data-action="session" data-arg="${esc(s.id)}">${badgeSport(s.sport)}<span class="main"><span class="t1">${esc(s.name || sportName(s.sport))}</span><span class="t2">${esc(sessionSub(s))}</span></span><span class="val">${esc(s.dur ? durTxt(s.dur) : "")}</span></button>`).join("");
    const mRows = ms.map((m) => { const t = mealTot(m); return `<div class="row nochev"><span class="badge" style="color:${MEAL_COLORS[m.type] || "#71EBD0"};background:${(MEAL_COLORS[m.type] || "#71EBD0")}24" aria-hidden="true">${esc(mealTypeName(m.type).slice(0, 2))}</span><span class="main"><span class="t1">${esc(m.name || mealTypeName(m.type))}</span><span class="t2">${esc(m.items.map((it) => it.n).filter(Boolean).slice(0, 4).join(", "))}</span></span><span class="val">${esc(HK ? `${n0(t.p)} g` : `${n0(t.kcal)} kcal`)}</span></div>`; }).join("");
    const listH = food ? mRows : sRows + (f === "all" ? mRows : "");
    panel.innerHTML = `<div class="calp">
      <div class="calp-h"><span><b>${esc(wd)}</b><small>${esc(sub)}</small></span><b class="calp-sum tn">${esc(sum)}</b><button type="button" class="calp-x" data-action="rcal-close" aria-label="${esc(T("Close", "Schließen"))}">×</button></div>
      ${listH ? `<div class="calp-list">${listH}</div>` : `<p class="hint">${esc(food ? T("Nothing logged on this day.", "An diesem Tag ist nichts eingetragen.") : T("No training – rest counts too.", "Kein Training – Erholung zählt auch."))}</p>`}
    </div>`;
    panel.classList.add("open");
    panel.style.height = `${panel.firstElementChild.scrollHeight}px`;
    setTimeout(() => { if (panel.classList.contains("open")) { panel.style.height = "auto"; const r = panel.getBoundingClientRect(); if (r.bottom > innerHeight - 90) window.scrollBy({ top: Math.min(r.bottom - innerHeight + 110, r.top - 120), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }, 380);
  }
  const mealTot = (m) => m.items.reduce((o, it) => { o.kcal += +it.kcal || 0; o.p += +it.p || 0; return o; }, { kcal: 0, p: 0 });
  function sessionSub(s) {
    if (isLift(s)) { let n = 0; for (const e of s.ex || []) n += exStats(e, exOf(e.id).kind).sets || 0; return `${sportName(s.sport)} · ${pl(n, "set")}`; }
    if (s.sport === "run" && s.dist) return `${sportName("run")} · ${nf1.format(s.dist)} km`;
    return sportName(s.sport);
  }
  /* ---------- muscles and balance (training) ---------- */
  function sMuscles(X) {
    const { R, a } = X, wks = Math.max(1, (daysBetween(R.p.from, R.end) + 1) / 7);
    const groups = GROUPS.map((g) => ({ g, name: groupName(g), color: GROUP_COLORS[g], a: a.grp[g] || 0 })).filter((x) => x.a).sort((x, y) => y.a - x.a);
    if (!groups.length) return "";
    const gmx = Math.max(22, ...groups.map((x) => x.a / wks));
    return stScene("sc-musc", stBgGrid(), `<span class="st-kick rv">${esc(T("Muscles", "Muskeln"))}</span><h2 class="st-h rv d1">${esc(T("Hard sets per week.", "Harte Sätze pro Woche."))}</h2>
      <div class="st-cats st-groups">${groups.map((x, i) => { const pw = x.a / wks; return `<div class="st-cat rv" style="--d:${i * 60}ms"><div class="st-cat-top"><span><i style="background:${x.color}"></i>${esc(x.name)}</span><b>${esc(nf1.format(pw))}</b></div><div class="st-cat-bar zone" style="--z0:${(10 / gmx * 100).toFixed(1)}%;--z1:${(20 / gmx * 100).toFixed(1)}%"><span style="--w:${(pw / gmx).toFixed(3)};background:${x.color}"></span></div></div>`; }).join("")}</div>
      <p class="st-p small rv">${esc(T("The light band marks 10–20 hard sets a week – the range most studies find enough for muscle growth.", "Das helle Band markiert 10–20 harte Sätze pro Woche – der Bereich, den die meisten Studien für Muskelaufbau ausreichend finden."))}</p>${balHTML(R)}`);
  }
  /* ---------- per sport: the numbers of every sport, as a list ---------- */
  function sSportDetail(X) {
    const { R, a, b, hasPrev, p } = X, items = [];
    const it = (k, name, sub, val) => `<div class="st-src rv" style="--d:${items.length * 60}ms"><span><span class="nw"><i class="sdot" style="background:${SPORTS[k] ? SPORTS[k].color : "var(--faint)"}"></i>${esc(name)}</span><small>${esc(sub)}</small></span><b>${esc(val)}</b></div>`;
    const dv = (x, y, unit) => (hasPrev && y > 0 && x > 0 ? ` · ${pctTxt((x - y) / y)} ${T(`vs ${prevCol(p).toLowerCase()}`, `ggü. ${prevCol(p)}`)}` : "");
    if ((a.sp.gym || {}).n) items.push(it("gym", "Gym", `${pl(a.sp.gym.n, "session")} · ${pl(a.sets, "hard set")} · ${pl(a.prs.length, "record")}${dv(a.vol, b.vol)}`, a.vol ? tons(a.vol) : repDur(a.sp.gym.dur)));
    if ((a.sp.cali || {}).n) items.push(it("cali", "Calisthenics", `${pl(a.sp.cali.n, "session")}${a.hold ? ` · ${T("hold", "Halten")} ${secTxt(a.hold)}` : ""}${a.lvUp.length ? ` · ${T(`${a.lvUp.length} new levels`, `${a.lvUp.length} neue Stufen`)}` : ""}`, repDur(a.sp.cali.dur)));
    if (a.run.n) { const pc = paceOf(a); items.push(it("run", sportName("run"), `${pl(a.run.n, "run")}${pc ? ` · Ø ${paceTxt(pc)}` : ""}${a.run.longest ? ` · ${T("longest", "längster")} ${nf1.format(a.run.longest.dist)} km` : ""}${dv(a.run.km, b.run.km)}`, `${nf1.format(a.run.km)} km`)); }
    if (a.hyrox.n) items.push(it("hyrox", "Hyrox", `${pl(a.hyrox.n, "session")}${a.hyrox.best ? ` · ${T("best", "beste")} ${clock(a.hyrox.best.dur)}` : ""}`, repDur(a.hyrox.dur)));
    if (a.fb.n) items.push(it("fb", sportName("fb"), `${pl(a.fb.games, "match")} · ${T(`${a.fb.goals} goals, ${a.fb.assists} assists`, `${a.fb.goals} Tore, ${a.fb.assists} Vorlagen`)}`, repDur(a.fb.dur)));
    if (a.other.n) items.push(it("other", sportName("other"), pl(a.other.n, "session"), repDur(a.other.dur)));
    if (items.length < 2 && !a.hyrox.n) return "";
    return stScene("sc-inc", stBgTint("stg-inc", "#51D694"), `<span class="st-kick pos rv">${esc(T("Per sport", "Pro Sportart"))}</span><h2 class="st-h rv d1">${esc(T("Every sport.", "Jede Sportart."))}</h2>
      <div class="st-srcs">${items.join("")}</div>${a.hyrox.n ? hxReportHTML(R) : ""}`);
  }
  /* ---------- what repeats: exercises – or foods ---------- */
  function topTxt(names, n, noun) {
    const w = pl(n, noun);
    if (names.length === 1) return noun === "workout" ? T(`${names[0]} was in ${w} – more than any other exercise.`, `${names[0]} war in ${w} dabei – öfter als jede andere Übung.`) : T(`${names[0]} was in ${w} – more than anything else.`, `${names[0]} war in ${w} dabei – öfter als alles andere.`);
    const who = names.length === 2 ? T(`${names[0]} and ${names[1]}`, `${names[0]} und ${names[1]}`) : T(`${names[0]}, ${names[1]} and ${names.length - 2} more`, `${names[0]}, ${names[1]} und ${names.length - 2} weitere`);
    return T(`${who} were in ${w} each.`, `${who} waren in je ${w} dabei.`);
  }
  function sRepeat(X) {
    const { R, long, f, p, hasPrev } = X, HK = hideK();
    let list, all, prevN, more, intro, row;
    if (f === "food") {
      const FX = R.fx; all = FX.foods; if (!all.length) return "";
      prevN = new Map((R.fxB ? R.fxB.foods : []).map((g) => [g.key, g.n]));
      list = all.slice(0, long ? 15 : 6);
      intro = topTxt(all.filter((g) => g.n === list[0].n).map((g) => g.name), list[0].n, "meal");
      more = all.filter((g) => g.n >= 3 && (prevN.get(g.key) || 0) > 0 && g.n >= (prevN.get(g.key) || 0) * 1.5 + 1).slice(0, long ? 5 : 2).map((g) => ({ name: g.name, n: g.n, pn: prevN.get(g.key) }));
      row = (g) => ({ col: FOOD_CAT_COL[g.cat] || "#71EBD0", name: g.name, right: HK ? `${n0(g.p)} g` : `${n0(g.kcal)} kcal`, n: g.n, pn: prevN.get(g.key) || 0, mid: `Ø ${HK ? `${n0(g.p / g.n)} g` : `${n0(g.kcal / g.n)} kcal`} · ${foodCatName(g.cat)}` });
    } else {
      const A = R.rep; all = A ? A.ex : []; if (!all.length) return "";
      prevN = new Map(R.repB.ex.map((q) => [q.id, q.n]));
      list = all.slice(0, long ? 15 : 6);
      intro = topTxt(all.filter((q) => q.n === list[0].n).map((q) => exName(exOf(q.id))), list[0].n, "workout");
      more = all.filter((q) => q.n >= 3 && (prevN.get(q.id) || 0) > 0 && q.n >= (prevN.get(q.id) || 0) * 1.5 + 1).slice(0, long ? 5 : 2).map((q) => ({ name: exName(exOf(q.id)), n: q.n, pn: prevN.get(q.id) }));
      row = (q) => { const x = exOf(q.id); return { col: GROUP_COLORS[x.group], name: exName(x), right: q.vol ? tons(q.vol) : pl(q.sets, "set"), n: q.n, pn: prevN.get(q.id) || 0, mid: `${pl(q.sets, "set")} · ${groupName(x.group)}` }; };
    }
    const rows = list.map(row), mx = Math.max(1, ...rows.map((r) => r.n));
    return stScene("sc-rep", stBgGrid(), `<span class="st-kick rv">${esc(T("Added up", "Zusammengefasst"))}</span><h2 class="st-h rv d1">${esc(T("What repeats.", "Was sich wiederholt."))}</h2>
      <p class="st-p rv d2">${esc(intro)}</p>
      ${more.length ? `<div class="st-cards">${more.map((g, i) => stCard({ h: T(`${g.name}: more often`, `${g.name}: öfter als sonst`), d: T(`${g.n}× in this period, ${g.pn}× ${prevCol(p).toLowerCase()}.`, `${g.n}× in diesem Zeitraum, ${prevCol(p)} ${g.pn}×.`) }, "", i)).join("")}</div>` : ""}
      <div class="st-cats">${rows.map((r, i) => `<div class="st-cat rv" style="--d:${i * 60}ms"><div class="st-cat-top"><span><i style="background:${r.col}"></i>${esc(r.name)}</span><b>${esc(r.right)}</b></div>
        <div class="st-cat-bar"><span style="--w:${(r.n / mx).toFixed(3)};background:${r.col}"></span></div>
        <small><b class="st-n">${r.n}×</b> · ${esc(r.mid)}${hasPrev ? ` · ${esc(prevCol(p))} ${r.pn}×${r.n !== r.pn ? ` <span class="${r.n > r.pn ? "pos" : ""}">(${r.n > r.pn ? "+" : "−"}${Math.abs(r.n - r.pn)}×)</span>` : ""}` : ""}</small></div>`).join("")}</div>
      ${!long && all.length > list.length ? `<p class="st-p small rv">${esc(T(`+ ${all.length - list.length} more in the detailed report.`, `+ ${all.length - list.length} weitere im ausführlichen Bericht.`))}</p>` : ""}`);
  }
  /* ---------- budgets: the week goal week by week – or calories per week against the goal ---------- */
  function sWeekGoal(X) {
    const { R } = X, W = R.wg; if (!W || W.weeks.length < 2 || !W.weeks.some((w) => w.goal)) return "";
    return stScene("sc-bud", stBgGrid(), `<span class="st-kick rv">${esc(T("Your week goal", "Dein Wochenziel"))}</span><h2 class="st-h rv d1">${esc(T("Week by week.", "Woche für Woche."))}</h2>
      <div class="st-buds">${W.weeks.map((w, i) => { const sc = Math.max(w.goal, w.n, 1), st = w.paused ? "" : w.ok ? "ok" : w.run ? "" : "warn";
        return `<div class="st-bud rv" style="--d:${i * 70}ms"><div class="st-cat-top"><span>${esc(T(`Week ${mkWeek(w.ws).k}`, `KW ${mkWeek(w.ws).k}`))} <small>${esc(dayMonth.format(isoDate(w.ws)))} – ${esc(dayMonth.format(isoDate(w.we)))}</small></span><b>${w.n} <small>/ ${w.goal}</small></b></div>
          <div class="st-bud-bar ${st}"><span style="--w:${(Math.min(w.n, sc) / sc).toFixed(3)}"></span><i style="left:${(w.goal / sc * 100).toFixed(1)}%"></i></div>
          <small>${esc(w.paused ? T("marked as a break", "als Pause markiert") : w.ok ? T("goal reached", "Ziel erreicht") : w.run ? T(`running – ${w.goal - w.n} to go`, `läuft – noch ${w.goal - w.n}`) : T(`${w.goal - w.n} short`, `${w.goal - w.n} zu wenig`))}</small></div>`; }).join("")}</div>
      <p class="st-p small rv">${esc(T("Training days per week – every sport counts, at most once a day. A week belongs to the period that holds its Thursday.", "Trainingstage pro Woche – jede Sportart zählt, höchstens einmal pro Tag. Eine Woche gehört zu dem Zeitraum, in dem ihr Donnerstag liegt."))}</p>`);
  }
  function sKcalWeeks(X) {
    const { R, p } = X, HK = hideK(), goal = HK ? proteinGoalOn(R.end) : R.fx.goal; if (!goal) return "";
    const t = todayISO(), out = [];
    for (let ws = weekStart(p.from); ws <= p.to; ws = addDays(ws, 7)) {
      const th = addDays(ws, 3); if (th < p.from || th > p.to || ws > t) continue;
      const FX = repFoodX(ws, minIso(addDays(ws, 6), R.end)); if (!FX.full.length) continue;
      const v = FX.full.reduce((s, [, x]) => s + (HK ? x.p : x.kcal), 0) / FX.full.length;
      out.push({ ws, we: addDays(ws, 6), v, n: FX.full.length, run: addDays(ws, 6) >= t });
    }
    if (out.length < 2) return "";
    const u = HK ? "g" : "kcal";
    return stScene("sc-bud", stBgGrid(), `<span class="st-kick rv">${esc(HK ? T("Your protein goal", "Dein Eiweißziel") : T("Your calorie goal", "Dein Kalorienziel"))}</span><h2 class="st-h rv d1">${esc(T("Week by week.", "Woche für Woche."))}</h2>
      <div class="st-buds">${out.map((w, i) => { const sc = Math.max(goal, w.v) * 1.08, d = w.v - goal, near = Math.abs(d) <= goal * 0.1, st = HK ? (w.v >= goal * 0.95 ? "ok" : "") : near ? "ok" : d > 0 ? "warn" : "";
        return `<div class="st-bud rv" style="--d:${i * 70}ms"><div class="st-cat-top"><span>${esc(T(`Week ${mkWeek(w.ws).k}`, `KW ${mkWeek(w.ws).k}`))} <small>${esc(dayMonth.format(isoDate(w.ws)))} – ${esc(dayMonth.format(isoDate(w.we)))}</small></span><b>Ø ${n0(w.v)} <small>/ ${n0(goal)} ${u}</small></b></div>
          <div class="st-bud-bar ${st}"><span style="--w:${(w.v / sc).toFixed(3)}"></span><i style="left:${(goal / sc * 100).toFixed(1)}%"></i></div>
          <small>${esc((HK ? (w.v >= goal * 0.95 ? T("goal reached", "Ziel erreicht") : T(`${n0(goal - w.v)} g below the goal`, `${n0(goal - w.v)} g unter dem Ziel`)) : near ? T("in your goal (± 10 %)", "im Ziel (± 10 %)") : d > 0 ? T(`${n0(d)} kcal above the goal`, `${n0(d)} kcal über dem Ziel`) : T(`${n0(-d)} kcal below the goal`, `${n0(-d)} kcal unter dem Ziel`)) + ` · ${T(`from ${pl(w.n, "complete day")}`, `aus ${w.n} vollständigen ${w.n === 1 ? "Tag" : "Tagen"}`)}${w.run ? T(" · running", " · läuft") : ""}`)}</small></div>`; }).join("")}</div>
      <p class="st-p small rv">${esc(T("Ø per complete day of each week.", "Ø pro vollständigem Tag jeder Woche."))}</p>`);
  }
  /* ---------- the trend: the last periods ---------- */
  const TREND_N = { w: 12, m: 12, q: 8, h: 6, y: 5 };
  function trendData(X) {
    const { p, M, f } = X, first = firstDataDate(), t = todayISO(), out = [];
    if (p.type === "c") return out;
    for (let j = TREND_N[p.type] - 1; j >= 0; j--) {
      let q = p; for (let k = 0; k < j; k++) q = prevOf(q);
      if (first && q.to < first && j > 0) continue;
      const s = repStats(q.from, q.to < t ? q.to : t);
      out.push({ p: q, tick: periodTick(q), lab: periodLong(q), v: M.pick(s), n: s.n, cur: j === 0 });
    }
    return out;
  }
  function trendSVG(tr, o) {
    const W = 340, H = 190, L0 = 44, R0 = 4, T0 = 8, B0 = 20, pw = W - L0 - R0, ph = H - T0 - B0, n = Math.max(1, tr.length);
    const ax = niceAxis(Math.max(o.goal || 0, ...tr.map((x) => x.v))), hi = ax.hi, Y = (v) => T0 + ph - (v / hi) * ph;
    let s = ""; for (let k = 0; k <= ax.n; k++) { const v = (hi / ax.n) * k; s += `<line class="g${k === 0 ? " z" : ""}" x1="${L0}" x2="${W - R0}" y1="${rf(Y(v))}" y2="${rf(Y(v))}"/><text x="${L0 - 5}" y="${rf(Y(v) + 3)}" text-anchor="end">${esc(o.yfmt(v))}</text>`; }
    const slot = pw / n, bw = Math.max(3, Math.min(18, slot * 0.5)), stride = Math.ceil(n / 7);
    tr.forEach((x, i) => {
      const cx = L0 + slot * (i + 0.5);
      if (x.cur) s += `<rect class="hl" x="${rf(L0 + slot * i + 1)}" y="${T0}" width="${rf(slot - 2)}" height="${ph}" rx="5"/>`;
      s += `<rect class="bt" x="${rf(cx - bw / 2)}" y="${rf(Y(x.v))}" width="${rf(bw)}" height="${rf(Math.max(0.8, Y(0) - Y(x.v)))}" rx="2" style="fill:${o.color}"${x.cur ? "" : ' opacity="0.55"'}/>`;
      s += `<rect class="hit" x="${rf(L0 + slot * i)}" y="${T0}" width="${rf(slot)}" height="${ph}"${tipAttr([x.lab, o.vfmt(x.v), x.n ? pl(x.n, "session") : ""])}/>`;
      if ((n - 1 - i) % stride === 0) s += `<text x="${rf(cx)}" y="${H - 5}" text-anchor="middle"${x.cur ? ' class="cur"' : ""}>${esc(x.tick)}</text>`;
    });
    if (o.goal) s += `<line class="goal" x1="${L0}" x2="${W - R0}" y1="${rf(Y(o.goal))}" y2="${rf(Y(o.goal))}"/>`;
    return `<svg class="rsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria)}">${s}</svg>`;
  }
  function sTrend(X) {
    const { R, p, f, M, long } = X, tr = trendData(X), food = f === "food", HK = hideK();
    const inner = R.bk.filter((x) => !x.run);
    const withinTr = long && inner.length > 1 ? (food ? inner.filter((x) => x.fdays) : inner) : [];
    if (tr.length < 2 && withinTr.length < 2) return "";
    const col = food ? "var(--food-c)" : "var(--main)", goal = food ? (HK ? proteinGoalOn(R.end) : R.fx.goal) : 0;
    const vfmt = (v) => (food ? (HK ? `${n0(v)} g` : `${n0(v)} kcal`) : repDur(v)), yfmt = (v) => (food ? n0(v) : v >= 3600 ? `${nf0.format(v / 3600)} h` : `${nf0.format(v / 60)}′`);
    const head = tr.length > 1 ? `<div class="st-chart rv d2" data-tiphost>${trendSVG(tr, { color: col, goal, vfmt, yfmt, aria: M.name })}</div>
      <div class="legend rv d2"><span><i style="border-color:${col};border-top-width:6px"></i>${esc(M.name)}</span>${goal ? `<span><i style="border-color:var(--ink);border-top-style:dashed"></i>${esc(T("Goal", "Ziel"))}</span>` : ""}</div>` : "";
    const within = withinTr.length > 1 ? `<h3 class="st-h3 rv">${esc(T("Within the period", "Im Zeitraum"))} · ${esc(bucketPer(p))}</h3><div class="st-chart rv" data-tiphost>${food
      ? stBarsSVG(withinTr.map((x) => (HK ? x.p : x.kcal)), null, withinTr.map((x) => x.tick), { color: "#71EBD0", goal, labs: withinTr.map((x) => x.lab), vfmt: (v) => vfmt(v), aria: M.name })
      : stBarsSVG(withinTr.map((x) => x.dur / 3600), withinTr.map((x) => x.cdur / 3600), withinTr.map((x) => x.tick), { part: withinTr.map((x) => x.part), yfmt: (v) => `${nf.format(Math.round(v * 10) / 10)} h`, vfmt: (v) => durTxt(v * 3600), labs: withinTr.map((x) => x.lab), cmpLab: periodShort(R.c), aria: M.name })}</div>` : "";
    return stScene("sc-trend", stBgBars(tr.map((x) => x.v)), `<span class="st-kick rv">${esc(tr.length > 1 ? T(`Last ${tr.length} ${periodsName(p)}`, `Letzte ${tr.length} ${periodsName(p)}`) : bucketPer(p))}</span><h2 class="st-h rv d1">${esc(T("The trend.", "Der Verlauf."))}</h2>${head}${within}`);
  }
  /* ---------- body weight over time, with a projection (like "money over time" in PFM) ---------- */
  function weightSVG(pts, ahead, labels) {
    const W = 340, H = 170, L0 = 44, R0 = 6, T0 = 10, B0 = 20, pw = W - L0 - R0, ph = H - T0 - B0, n = pts.length + ahead.length;
    const all = pts.concat(ahead), lo0 = Math.min(...all), hi0 = Math.max(...all), pad = Math.max(0.5, (hi0 - lo0) * 0.15), lo = Math.floor(lo0 - pad), hi = Math.ceil(hi0 + pad);
    const Y = (v) => T0 + ph - ((v - lo) / Math.max(0.1, hi - lo)) * ph, Xx = (i) => L0 + i * (pw / Math.max(1, n - 1));
    let s = ""; for (let k = 0; k <= 3; k++) { const v = lo + ((hi - lo) / 3) * k; s += `<line class="g" x1="${L0}" x2="${W - R0}" y1="${rf(Y(v))}" y2="${rf(Y(v))}"/><text x="${L0 - 5}" y="${rf(Y(v) + 3)}" text-anchor="end">${esc(nf1.format(v))}</text>`; }
    const li = pts.length - 1, hp = pts.map((v, i) => `${rf(Xx(i))},${rf(Y(v))}`).join(" ");
    if (pts.length > 1) s += `<polygon class="ar" points="${rf(Xx(0))},${rf(Y(lo))} ${hp} ${rf(Xx(li))},${rf(Y(lo))}"/><polyline class="ml" points="${hp}"/>`;
    s += `<line class="today" x1="${rf(Xx(li))}" x2="${rf(Xx(li))}" y1="${T0}" y2="${T0 + ph}"/>`;
    if (ahead.length) s += `<polyline class="pl" points="${rf(Xx(li))},${rf(Y(pts[li]))} ${ahead.map((v, j) => `${rf(Xx(li + 1 + j))},${rf(Y(v))}`).join(" ")}"/>`;
    s += `<circle class="md" cx="${rf(Xx(li))}" cy="${rf(Y(pts[li]))}" r="3.6"/>`;
    const stride = Math.ceil(n / 6);
    labels.forEach((l, i) => { if ((i - li) % stride === 0) s += `<text x="${rf(Xx(i))}" y="${H - 5}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}"${i === li ? ' class="cur"' : ""}>${esc(l)}</text>`; });
    return `<svg class="rsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T("Body weight", "Körpergewicht"))}">${s}</svg>`;
  }
  function sWeight(X) {
    const { R, a, f } = X, end = R.end, from = addDays(weekStart(end), -7 * 15), F = a.food, HK = hideK();
    const ws = db.weights.filter((w) => w.date >= from && w.date <= end); if (ws.length < 4) return "";
    const wk = []; for (let st = weekStart(from); st <= end; st = addDays(st, 7)) { const L = ws.filter((w) => w.date >= st && w.date <= addDays(st, 6)); if (L.length) wk.push({ st, v: L.reduce((s, w) => s + w.kg, 0) / L.length }); }
    if (wk.length < 3) return "";
    const sl = weightSlope(ws), last = wk[wk.length - 1].v;
    const ah = sl != null ? Array.from({ length: 8 }, (_, k) => last + sl * (k + 1)) : [];
    const labels = wk.map((x) => dayMonth.format(isoDate(x.st)).replace(/\.$/, "")).concat(ah.map((_, k) => dayMonth.format(isoDate(addDays(wk[wk.length - 1].st, 7 * (k + 1)))).replace(/\.$/, "")));
    const status = sl == null ? null : Math.abs(sl) < 0.05 ? "flat" : sl > 0 ? "up" : "down";
    const need = f !== "train" && !HK && sl != null && F.full >= 7 ? Math.round((F.kcal - (sl * 7700) / 7) / 50) * 50 : null;
    return stScene("sc-wealth", stBgMountain(wk.map((x) => x.v)), `<span class="st-kick rv">${esc(T("Body weight", "Körpergewicht"))}</span>
      <b class="st-big rv d1">${stNum(last, "kg1")}</b>
      <p class="st-p rv d2">${esc(status === "down" ? T(`Going down by ${nf1.format(-sl)} kg a week on average. At this pace about ${nf1.format(last + sl * 8)} kg in 8 weeks.`, `Sinkt im Schnitt um ${nf1.format(-sl)} kg pro Woche. Bei diesem Tempo in 8 Wochen etwa ${nf1.format(last + sl * 8)} kg.`)
        : status === "up" ? T(`Going up by ${nf1.format(sl)} kg a week on average. At this pace about ${nf1.format(last + sl * 8)} kg in 8 weeks.`, `Steigt im Schnitt um ${nf1.format(sl)} kg pro Woche. Bei diesem Tempo in 8 Wochen etwa ${nf1.format(last + sl * 8)} kg.`)
          : status === "flat" ? T("About the same as in recent weeks.", "Etwa so viel wie in den letzten Wochen.") : T("Not enough weigh-ins for a trend yet.", "Noch zu wenige Messungen für einen Trend."))}</p>
      <div class="st-chart rv d2">${weightSVG(wk.map((x) => x.v), ah, labels)}</div>
      <div class="legend rv"><span><i style="border-color:var(--main-light)"></i>${esc(T("Ø per week", "Ø pro Woche"))}</span>${ah.length ? `<span><i style="border-color:var(--main-light);border-top-style:dashed"></i>${esc(T("Projection", "Hochrechnung"))}</span>` : ""}</div>
      ${need ? `<p class="st-p rv">${esc(T(`You ate Ø ${n0(F.kcal)} kcal – your need was roughly ${n0(need)} kcal a day.`, `Du hast Ø ${n0(F.kcal)} kcal gegessen – dein Bedarf lag grob bei ${n0(need)} kcal pro Tag.`))}</p>` : ""}
      <p class="st-p small rv">${esc(need ? T("The projection continues the trend of recent weeks; the need comes from what you ate and how your weight changed (7,700 kcal per kg) – a guide, no forecast and no medical advice.", "Die Hochrechnung schreibt den Trend der letzten Wochen fort; der Bedarf ergibt sich aus dem, was du gegessen hast, und wie sich dein Gewicht verändert hat (7.700 kcal pro kg) – eine Orientierung, keine Prognose und keine medizinische Beratung.") : T("The projection continues the trend of recent weeks – a guide, not a forecast.", "Die Hochrechnung schreibt den Trend der letzten Wochen fort – eine Orientierung, keine Prognose."))}</p>`);
  }
  const stBgMountain = (vals) => {
    const lo = Math.min(...vals), hi = Math.max(...vals), n = vals.length;
    const pts = vals.map((v, i) => `${rf(i * 400 / Math.max(1, n - 1))},${rf(770 - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * 360)}`).join(" ");
    return stSvg(`<defs><linearGradient id="stg-m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4E64F2" stop-opacity=".2"/><stop offset="1" stop-color="#4E64F2" stop-opacity="0"/></linearGradient></defs><polygon points="0,800 ${pts} 400,800" fill="url(#stg-m)"/><polyline points="${pts}" fill="none" stroke="#4E64F2" stroke-opacity=".38" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`, "none");
  };
  /* ---------- to watch · went well ---------- */
  function sNotes(X) { return scNotes(X); }
