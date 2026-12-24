/* PFT 2.3.0 – Taps, sheets, gestures, timers, barcode scanner and app start. */
"use strict";

  /* ================= 2.1 · extra actions (Hyrox, week plan, sharing …) – looked up by the click handler ================= */
  const MOREACT = {};

  /* ---------- Hyrox: stopwatch ---------- */
  function startSim(x) {
    if (draft && !draft.editOf) { toast(T("A workout is already running", "Es läuft schon ein Training")); openLive(); return; }
    const plan = hxSetupPlan(x); if (!plan.length) return;
    const h = hxOf(); Object.assign(h, { f: x.f, cat: x.cat, rox: x.rox, runs: x.runs, w: cleanHxW(x.w), st: x.st.slice(), own: x.own.map((g) => ({ ...g })) }); persist();
    draft = { id: newId(), sport: "hyrox", name: x.f === "st" ? T("Hyrox stations", "Hyrox-Stationen") : T("Hyrox simulation", "Hyrox-Simulation"), tpl: null, date: todayISO(), time: nowTime(), start: Date.now(), dur: "", note: "", ex: [], sim: { f: x.f, cat: x.cat, rox: x.rox, seg: plan, taps: [] } };
    state.hxs = null; saveDraft(); closeSheets(); home(); state.stack.push({ v: "live" }); state.enter = true; render(); window.scrollTo(0, 0);
  }
  let simTapAt = 0;
  MOREACT["hx-setup"] = () => { closeSheets(); if (draft && !draft.editOf) { toast(T("A workout is already running", "Es läuft schon ein Training")); openLive(); return; } state.hxs = null; if (state.stack[state.stack.length - 1].v !== "hxset") { if (state.tab !== "train") openIn("train", "hxset"); else go("hxset"); } };
  MOREACT["hx-start"] = () => startSim(hxSetup());
  MOREACT["sim-go"] = () => { const m = draft && draft.sim; if (!m || m.taps.length) return; const n = Date.now(); m.taps = [n]; draft.start = n; draft.date = todayISO(); draft.time = nowTime(); simTapAt = n; saveDraft(); haptic("success"); render(); };
  MOREACT["sim-next"] = () => {
    const m = draft && draft.sim; if (!m || !m.taps.length) return; const n = Math.max(Date.now(), m.taps[m.taps.length - 1]);
    if (n - simTapAt < 600 || m.taps.length > simPhases(m).length) return;   // a double tap is one tap
    simTapAt = n; m.taps.push(n); saveDraft(); haptic("success"); render(); window.scrollTo(0, 0);
  };
  MOREACT["sim-back"] = () => {
    const m = draft && draft.sim; if (!m || m.taps.length < 2) return; const t = m.taps.pop(); simTapAt = 0; saveDraft(); haptic("light"); render(); window.scrollTo(0, 0);
    toast(T("Last tap taken back", "Letzter Tipp zurückgenommen"), { label: T("Restore", "Wiederherstellen"), fn: () => { if (draft && draft.sim === m && (!m.taps.length || t >= m.taps[m.taps.length - 1])) { m.taps.push(t); saveDraft(); render(); } } }, 6000);
  };
  MOREACT["sim-kind"] = (arg) => { if (draft && draft.sim) { draft.sim.kind = arg; saveDraft(); render(); } };
  MOREACT["sim-end"] = () => {
    const m = draft && draft.sim; if (!m) return; const n = m.taps.length - 1;
    if (n < 0) { discardDraft(); return; }
    if (n >= simPhases(m).length) { ask(T("Discard this simulation?", "Diese Simulation verwerfen?"), `<p>${esc(T("The times are gone then.", "Die Zeiten sind dann weg."))}</p>`, [{ label: T("Keep", "Behalten"), cls: "primary" }, { label: T("Discard", "Verwerfen"), cls: "danger", fn: () => discardDraft() }]); return; }
    ask(T("Stop the simulation?", "Simulation beenden?"), `<p>${esc(n > 0 ? T("Everything finished so far can be saved. Parts you didn't get to stay empty.", "Alles bisher Geschaffte kannst du speichern. Was fehlt, bleibt leer.") : T("No part is finished yet.", "Noch ist kein Abschnitt fertig."))}</p>`,
      [{ label: T("Keep going", "Weitermachen"), cls: "primary" }, ...(n > 0 ? [{ label: T("Save up to here", "Bis hier speichern"), fn: () => saveSim() }] : []), { label: T("Discard", "Verwerfen"), cls: "danger", fn: () => discardDraft() }]);
  };
  MOREACT["sim-save"] = () => saveSim();
  function saveSim() {
    const d = draft, m = d && d.sim; if (!m) return; const { hx, total } = simHx(m); if (!(total > 0)) return;
    const km = hx.seg.reduce((a, g) => a + (g.k === "run" && g.t ? g.d : 0), 0) / 1000;
    const s = { id: d.id, sport: "hyrox", date: d.date, time: d.time, dur: total, ...(km ? { dist: Math.round(km * 100) / 100 } : {}), kind: m.kind || (m.f === "st" || m.f === "own" || !hxStats(hx).full ? "Training" : "Simulation"), hx: cleanHx(hx), note: (d.note || "").trim(), created: new Date().toISOString() };
    db.sessions = db.sessions.filter((x) => x.id !== s.id).concat(s); draft = null; saveDraft(); persist();
    home(); state.stack.push({ v: "sport", p: "hyrox" }, { v: "hx", p: s.id }); state.enter = true; render(); window.scrollTo(0, 0); haptic("success"); toast(T("Saved", "Gespeichert"));
  }
  setInterval(() => {
    const el = draft && draft.sim && document.querySelector("[data-simtot]"); if (!el || document.hidden) return;
    const S = simState(draft.sim, Date.now()), a = clock(Math.floor(S.total)), p = document.querySelector("[data-simseg]"), b = clock(Math.floor(S.part));
    if (el.textContent !== a) el.textContent = a; if (p && p.textContent !== b) p.textContent = b;
  }, 200);

  /* ---------- Hyrox: set-up page ---------- */
  MOREACT["hx-f"] = (arg) => { const x = hxSetup(), k = String(arg).replace(":", ""); x.f = k === "half" && !String(arg).endsWith(":") ? (["h1", "h2", "half"].includes(x.f) ? x.f : "h1") : k; render(); };
  MOREACT["hx-st"] = (arg) => { const x = hxSetup(); x.st = x.st.includes(arg) ? x.st.filter((k) => k !== arg) : x.st.concat(arg); render(); };
  MOREACT["hx-cat"] = (arg) => { const x = hxSetup(); x.cat = x.cat === arg ? "" : arg; x.w = { ...(HX_W[x.cat] || {}) }; render(); };
  MOREACT["hx-wset"] = (arg) => { hxSetup().w = { ...HX_W[arg] }; render(); };
  MOREACT["hx-own-up"] = (arg) => { const L = hxSetup().own, i = +arg; if (i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]]; render(); };
  MOREACT["hx-own-down"] = (arg) => { const L = hxSetup().own, i = +arg; if (i < L.length - 1) [L[i + 1], L[i]] = [L[i], L[i + 1]]; render(); };
  MOREACT["hx-own-del"] = (arg) => { hxSetup().own.splice(+arg, 1); render(); };
  MOREACT["hx-own-full"] = () => { hxSetup().own = hxPlan("full", {}); render(); };
  MOREACT["hx-again"] = (arg) => { const s = sessionById(arg); if (!hasHx(s)) return; const w = {}; for (const g of s.hx.seg) if (g.w) w[g.k] = g.w; state.hxs = null; const x = hxSetup(); Object.assign(x, { f: s.hx.f, cat: s.hx.cat, w, rox: s.hx.seg.some((g) => g.rx != null) });
    if (x.f === "st" || x.f === "own") { x.f = "own"; x.own = s.hx.seg.map((g) => ({ k: g.k, ...(g.n ? { n: g.n } : { d: g.d }) })); }
    state.tab === "train" ? go("hxset") : openIn("train", "hxset"); };
  document.addEventListener("input", (ev) => {
    const t = ev.target, d = t.dataset || {}, x = state.hxs;
    if (d.hxw && x) { const v = fromW(parseNum(t.value) || 0); if (v > 0 && v <= 500) x.w[d.hxw] = Math.round(v * 100) / 100; else delete x.w[d.hxw]; }
    if (d.hxown != null && x) { const g = x.own[+d.hxown], v = Math.round(parseNum(t.value) || 0); if (g && v > 0) { if (g.n) g.n = Math.min(1000, v); else g.d = Math.min(50000, v); } }
    if (d.ahw) { const v = fromW(parseNum(t.value) || 0); if (v > 0 && v <= 500) actHx.w[d.ahw] = Math.round(v * 100) / 100; else delete actHx.w[d.ahw]; }
    if (d.aht != null) { actHx.t[+d.aht] = t.value; paintActHxSum(); }
    if (t.id === "actHxRox") { actHx.rox = t.value; actHx.roxOwn = true; paintActHxSum(); }
  });
  document.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.id === "hxRox" && state.hxs) state.hxs.rox = t.checked;
    if (t.id === "hxRuns" && state.hxs) { state.hxs.runs = t.checked; render(); }
    if (t.id === "hxOwnAdd" && state.hxs && HX[t.value]) { const k = t.value; if (state.hxs.own.length < 40) state.hxs.own.push({ k, ...(HX[k].n ? { n: HX[k].n } : { d: HX[k].d }) }); render(); }
    if (t.id === "actHxF") { const f = t.value; actHx.f = f; actHx.seg = actHxSeg(f); actHx.t = actHx.seg.map(() => ""); actHx.rx = null; paintActHx(); }
    // times are tidied up when you leave the field: "432" → 4:32
    if (t.dataset && t.dataset.aht != null || t.id === "actHxRox") { const v = parseClock(t.value); if (v != null && !Number.isNaN(v)) { t.value = clock(v); if (t.id === "actHxRox") actHx.rox = t.value; else actHx.t[+t.dataset.aht] = t.value; } t.classList.toggle("bad", Number.isNaN(v)); paintActHxSum(); }
  });

  /* ---------- Hyrox: log afterwards (part of the form for sports) ---------- */
  let actHx = { f: "full", cat: "", w: {}, seg: [], t: [], rox: "", rx: null, open: false };
  function actHxSeg(f) { return f.startsWith("st:") ? hxPlan("st", {}, { st: [f.slice(3)] }) : f === "own" ? hxPlan("own", {}, { own: hxOf().own }) : f === "keep" ? actHx.keep : hxPlan(f, {}); }
  function actHxInit(s) {
    const h = s && s.hx, L = hxOf();
    if (h) { const w = {}; for (const g of h.seg) if (g.w) w[g.k] = g.w; actHx = { f: h.seg.length ? "keep" : "full", kf: h.f, cat: h.cat, w, keep: h.seg.map(({ k, d, n }) => ({ k, ...(n ? { n } : { d }) })), seg: [], t: [], rox: "", rx: null, open: true };
      if (h.seg.length) { actHx.seg = actHx.keep; actHx.t = h.seg.map((g) => (g.t ? clock(g.t) : "")); const st = hxStats(h); actHx.rox = st.rox != null ? clock(st.rox) : ""; actHx.rx = h.rox == null ? h.seg.map((g) => (g.rx != null ? g.rx : null)) : null; actHx.roxOwn = false; } else { actHx.seg = hxPlan("full", {}); actHx.t = actHx.seg.map(() => ""); } }
    else { actHx = { f: "full", cat: s ? "" : L.cat, w: s ? {} : { ...(Object.keys(L.w).length ? L.w : HX_W[L.cat] || {}) }, seg: hxPlan("full", {}), t: Array(16).fill(""), rox: "", rx: null, open: false }; }
    paintActHx();
  }
  function paintActHx() {
    const box = $("actHx"); if (!box) return; const x = actHx, kinds = x.seg.map((g) => g.k), own = hxOf().own;
    box.innerHTML = `<details class="more" id="actHxMore"${x.open ? " open" : ""}><summary>${esc(T("Times per part (optional)", "Zeiten pro Abschnitt (optional)"))}</summary><div class="morebody">
      <label class="field"><span class="label">${esc(T("What did you do?", "Was hast du gemacht?"))}</span><select class="psel" id="actHxF">${x.keep ? `<option value="keep"${x.f === "keep" ? " selected" : ""}>${esc(T("As saved", "Wie gespeichert"))} · ${esc(hxFmt(x.kf))}</option>` : ""}${["full", "h1", "h2", "half"].map((k) => `<option value="${k}"${x.f === k ? " selected" : ""}>${esc(hxFmt(k))}</option>`).join("")}${own.length ? `<option value="own"${x.f === "own" ? " selected" : ""}>${esc(T("Own order (last used)", "Eigene Reihenfolge (zuletzt)"))}</option>` : ""}<optgroup label="${esc(T("Single station", "Einzelne Station"))}">${HX_ST.map((k) => `<option value="st:${k}"${x.f === "st:" + k ? " selected" : ""}>${esc(hxName(k))} · ${esc(hxAmount(HX[k]))}</option>`).join("")}</optgroup></select></label>
      <div class="field"><span class="label">${esc(T("Category", "Kategorie"))}</span>${hxCatChips(x.cat, "ah-cat")}</div>
      <div class="hxtimes">${x.seg.map((g, i) => `<label class="${g.k === "run" ? "r" : ""}"><span>${esc(hxLabel(x.seg, i))} <small>${esc(hxAmount(g))}</small></span><input inputmode="numeric" autocomplete="off" data-aht="${i}" value="${esc(x.t[i] || "")}" placeholder="m:ss" aria-label="${esc(hxLabel(x.seg, i))}"></label>`).join("")}${x.seg.length > 1 ? `<label class="x"><span>Roxzone <small>${esc(T("all changes", "alle Wechsel"))}</small></span><input inputmode="numeric" autocomplete="off" id="actHxRox" value="${esc(x.rox || "")}" placeholder="m:ss"></label>` : ""}</div>
      <p class="hint" id="actHxSum" aria-live="polite"></p>
      <p class="hint">${esc(T("Type just the digits: 432 = 4:32. What you don't know stays empty.", "Nur Ziffern tippen: 432 = 4:32. Was du nicht weißt, bleibt leer."))}</p>
      ${kinds.some((k) => HX[k].w) ? `<div class="field"><span class="label">${esc(T("Weights", "Gewichte"))}</span>${hxWeightFields(x.w, kinds, x.cat, "ah")}</div>` : ""}</div></details>`;
    paintActHxSum();
  }
  const actHxVals = () => actHx.t.map((v) => parseClock(v)), actHxRest = () => { const v = actHxVals(), sum = v.reduce((a, b) => a + (b || 0), 0), all = v.length > 0 && v.every((x) => x > 0), rox = parseClock(actHx.rox), dur = Math.round(actDur()); return { v, sum, all, rox, dur, tot: sum + (rox || 0), rest: dur - sum - (rox || 0), bad: v.some(Number.isNaN) || Number.isNaN(rox) }; };
  function paintActHxSum() {
    const el = $("actHxSum"); if (!el) return; const r = actHxRest(); if (r.bad) { el.innerHTML = `<span class="neg">${esc(T("Please check the times – minutes and seconds like 4:32.", "Bitte die Zeiten prüfen – Minuten und Sekunden wie 4:32."))}</span>`; return; }
    el.innerHTML = !r.sum ? "" : `${esc(T("Sum", "Summe"))} <b>${clock(r.tot)}</b>${r.dur ? ` · ${esc(T("total time", "Gesamtzeit"))} <b>${clock(r.dur)}</b>` : r.all ? ` · ${esc(T("becomes the total time", "wird zur Gesamtzeit"))}` : ""}${r.dur && r.all && r.rox == null && r.rest > 0 ? ` · <button type="button" class="linkbtn" data-action="ah-rest">${esc(T(`${clock(r.rest)} left → Roxzone`, `${clock(r.rest)} übrig → Roxzone`))}</button>` : r.dur && r.rest < 0 ? ` · <span class="neg">${esc(T("longer than the total time", "länger als die Gesamtzeit"))}</span>` : ""}`;
  }
  MOREACT["ah-cat"] = (arg) => { actHx.cat = actHx.cat === arg ? "" : arg; actHx.w = { ...(HX_W[actHx.cat] || {}) }; actHx.open = true; paintActHx(); };
  MOREACT["ah-wset"] = (arg) => { actHx.w = { ...HX_W[arg] }; paintActHx(); };
  MOREACT["ah-rest"] = () => { const r = actHxRest(); if (r.rest > 0) { actHx.rox = clock(r.rest); actHx.roxOwn = true; $("actHxRox").value = actHx.rox; paintActHxSum(); } };
  /* → { hx, dur } or { err } */
  function actHxRead() {
    const r = actHxRest(); if (r.bad) return { err: T("Please check the times per part – like 4:32.", "Bitte die Zeiten pro Abschnitt prüfen – wie 4:32.") };
    if (r.dur && r.tot > r.dur) return { err: T(`The parts add up to ${clock(r.tot)} – more than the total time.`, `Die Abschnitte ergeben zusammen ${clock(r.tot)} – mehr als die Gesamtzeit.`) };
    const any = r.v.some((x) => x > 0), open = $("actHxMore") && $("actHxMore").open;
    if (!any && r.rox == null && !(open && actHx.cat)) return { hx: null, dur: 0 };
    const keepRx = actHx.rx && !actHx.roxOwn && actHx.f === "keep";
    const f = actHx.f === "keep" ? actHx.kf : actHx.f.startsWith("st:") ? "st" : actHx.f;
    const seg = any || r.rox != null ? actHx.seg.map((g, i) => ({ ...g, ...(HX[g.k].w && actHx.w[g.k] > 0 ? { w: actHx.w[g.k] } : {}), t: r.v[i] > 0 ? r.v[i] : null, ...(keepRx && actHx.rx[i] != null ? { rx: actHx.rx[i] } : {}) })) : [];
    return { hx: cleanHx({ f, cat: actHx.cat, seg, ...(!keepRx && r.rox != null ? { rox: r.rox } : {}) }), dur: r.all ? r.tot : 0, km: seg.reduce((a, g) => a + (g.k === "run" && g.t ? g.d : 0), 0) / 1000 };
  }
  document.addEventListener("toggle", (ev) => { if (ev.target.id === "actHxMore") actHx.open = ev.target.open; if (ev.target.id === "hxgMore") state.hxgOpen = ev.target.open; }, true);
  MOREACT["act-edit"] = (arg) => { const s = sessionById(arg); if (s) openAct(s); };

  /* ---------- Hyrox: target time ---------- */
  MOREACT["hx-goal"] = () => { state.tab === "train" ? go("hxgoal") : openIn("train", "hxgoal"); };
  MOREACT["hx-g"] = (arg) => { const i = String(arg).lastIndexOf(":"), h = hxOf(); if (!h.goal) return; const g = hxGoalShift(h.goal, arg.slice(0, i), +arg.slice(i + 1)); if (!g) { haptic("warning"); toast(T("That doesn't fit into your target time.", "Das passt nicht mehr in deine Zielzeit.")); return; } h.goal = g; queuePersist(); render(); };
  MOREACT["hx-g-reset"] = () => { const h = hxOf(); if (h.goal) { const { T: T0, st, rx } = hxGoalStart(h.goal.T); h.goal = { T: T0, st, rx }; persist(); render(); } };
  MOREACT["hx-g-clear"] = () => { hxOf().goal = null; persist(); render(); };
  document.addEventListener("submit", (ev) => {
    if (ev.target.id !== "hxgForm") return; ev.preventDefault();
    let v = parseClock($("hxgT").value); if (v != null && v < 600 && /^\d{1,2}[:.,]\d{2}$/.test($("hxgT").value.trim())) v *= 60;   // "1:20" means 1 h 20 min here
    if (v == null || Number.isNaN(v) || v < 45 * 60 || v > 5 * 3600) { $("hxgErr").textContent = T("Enter a time between 0:45:00 and 5:00:00.", "Trag eine Zeit zwischen 0:45:00 und 5:00:00 ein."); return; }
    const { T: T0, st, rx } = hxGoalStart(v); hxOf().goal = { T: T0, st, rx }; persist(); document.activeElement && document.activeElement.blur(); render();
  });


  /* ---------- week plan ---------- */
  const wkState = () => { const P = planOf(), ws = weekStart(todayISO()); if (!P.wk || P.wk.ws !== ws) P.wk = { ws, mv: {} }; return P.wk; };
  MOREACT["wk-open"] = () => { state.tab === "train" ? go("week") : openIn("train", "week"); };
  MOREACT["wk-log"] = (arg) => { const [k, kind] = String(arg).split(":"); openAct(null, k); if (kind && SPORTS[k].types && SPORTS[k].types.includes(kind)) { actKind = kind; setActSport(k); } };
  MOREACT["wk-undo"] = (arg) => { delete wkState().mv[+arg]; persist(); render(); };
  MOREACT["wk-skip"] = (arg) => { const i = +arg, w = wkState(), old = { mv: { ...w.mv }, seen: w.seen }, m = planWeek().L.find((q) => q.i === i); if (!m) return; const day = m.day; w.mv[i] = "x"; if (day < planWeek().td) w.seen = Math.max(w.seen == null ? -1 : w.seen, day); persist(); render();
    toast(T(`${dayName(m.e)} left out this week`, `${dayName(m.e)} diese Woche ausgelassen`), { label: T("Undo", "Rückgängig"), fn: () => { w.mv = old.mv; if (old.seen == null) delete w.seen; else w.seen = old.seen; persist(); render(); } }); };
  const wkMoveTo = (i, day) => { const w = wkState(), W = planWeek(), m = W.L.find((q) => q.i === i); if (!m) return; const from = m.day; if (day === i) delete w.mv[i]; else w.mv[i] = day; if (from !== "x" && from < W.td) w.seen = Math.max(w.seen == null ? -1 : w.seen, from); persist(); render(); toast(day === W.td ? T(`${dayName(m.e)} is on today`, `${dayName(m.e)} ist jetzt heute dran`) : T(`${dayName(m.e)} moved to ${wdL(day)}`, `${dayName(m.e)} auf ${wdL(day)} verschoben`)); };
  MOREACT["wk-today"] = (arg) => wkMoveTo(+arg, planWeek().td);
  MOREACT["wk-move"] = (arg) => {
    const i = +arg, W = planWeek(), m = W.L.find((q) => q.i === i); if (!m) return; const days = []; for (let d = W.td; d < 7; d++) if (d !== m.day) days.push(d);
    ask(T(`Move ${dayName(m.e)}`, `${dayName(m.e)} verschieben`), `<p>${esc(days.length ? T("Only for this week – next week the plan is back to normal.", "Nur für diese Woche – nächste Woche gilt wieder der normale Plan.") : T("No other day is left this week.", "Diese Woche ist kein anderer Tag mehr übrig."))}</p>`,
      [...days.map((d) => ({ label: d === W.td ? T("Today", "Heute") : wdL(d), fn: () => wkMoveTo(i, d) })), { label: T("Leave out this week", "Diese Woche auslassen"), fn: () => MOREACT["wk-skip"](String(i)) }]);
  };
  MOREACT["wk-clear"] = () => { const old = db.settings.plan; db.settings.plan = cleanPlan(null); persist(); render(); toast(T("Week plan cleared", "Wochenplan geleert"), { label: T("Undo", "Rückgängig"), fn: () => { db.settings.plan = old; persist(); render(); } }); };
  document.addEventListener("change", (ev) => {
    const t = ev.target; if (!t.dataset || t.dataset.wk == null) return; const i = +t.dataset.wk, v = t.value, P = planOf();
    const p = v.split(":"); P.days[i] = !v ? null : v.startsWith("t:") ? cleanDay({ t: "tpl", id: v.slice(2) }) : cleanDay({ t: "sport", k: p[1], kind: p[2] });
    if (P.wk) delete P.wk.mv[i]; persist(); render();
  });

  /* ---------- share a plan ---------- */
  const planSheet = (title, html) => { $("planTitle").textContent = title; $("planBody").innerHTML = html; showSheet("planSheet"); };
  let planShare = null, planIn = null;
  async function copyText(s) { try { await navigator.clipboard.writeText(s); return true; } catch { /* old way */ } try { const t = document.createElement("textarea"); t.value = s; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); const ok = document.execCommand("copy"); t.remove(); return ok; } catch { return false; } }
  MOREACT["plan-share"] = (arg) => {
    const t = tplById(arg); if (!t || !t.items.length) return; const link = planLink(t); planShare = { name: t.name || T("Workout", "Training"), link };
    const cut = t.items.length > PLAN_EX;
    planSheet(T("Share plan", "Plan teilen"), `<p>${esc(T("The whole plan is inside the link: name, exercises, sets, reps, level, rest and supersets. No weights, no history, no notes. Nothing is uploaded.", "Der Plan steckt komplett im Link: Name, Übungen, Sätze, Wiederholungen, Stufe, Pause und Supersätze. Keine Gewichte, kein Verlauf, keine Notizen. Es wird nichts hochgeladen."))}</p>${cut ? `<p class="hint">${esc(T(`Only the first ${PLAN_EX} exercises fit.`, `Nur die ersten ${PLAN_EX} Übungen passen hinein.`))}</p>` : ""}
      <div class="planlink">${esc(link)}</div><div class="btnrow">${navigator.share || NATIVE ? `<button type="button" class="btn primary grow1" data-action="plan-send">${esc(T("Share", "Teilen"))}</button>` : ""}<button type="button" class="btn${navigator.share || NATIVE ? "" : " primary"} grow1" data-action="plan-copy">${esc(T("Copy link", "Link kopieren"))}</button></div>`);
  };
  MOREACT["plan-send"] = async () => { if (!planShare) return; try { await navigator.share({ title: `PFT – ${planShare.name}`, url: planShare.link }); closeSheetsAnimated(); } catch (e) { if (!e || e.name !== "AbortError") MOREACT["plan-copy"](); } };
  MOREACT["plan-copy"] = async () => { const l = planShare ? planShare.link : planIn && planIn.link; if (!l) return; toast((await copyText(l)) ? T("Link copied", "Link kopiert") : T("Copying isn't possible here – select the link and copy it.", "Kopieren geht hier nicht – markiere den Link und kopiere ihn.")); };
  const PLAN_ERR = { empty: () => T("Paste a link first.", "Füg zuerst einen Link ein."), big: () => T("This link is too long for a plan.", "Dieser Link ist zu lang für einen Plan."), new: () => T("This plan comes from a newer PFT. Update PFT first.", "Dieser Plan kommt aus einem neueren PFT. Aktualisiere zuerst PFT."), bad: () => T("There is no valid plan in this link. Maybe it was cut off – ask for it again.", "In diesem Link steckt kein gültiger Plan. Vielleicht wurde er abgeschnitten – lass ihn dir nochmal schicken.") };
  function openPlanLink(raw) {
    const r = readPlanLink(raw); planShare = null;
    if (r.err) { planSheet(T("Shared plan", "Geteilter Plan"), `<p>${esc(PLAN_ERR[r.err]())}</p><div class="btnrow"><button type="button" class="btn primary grow1" data-close>OK</button></div>`); return; }
    const R = planResolve(r.plan); planIn = { plan: r.plan, link: String(raw).trim() };
    planSheet(r.plan.name, planPreviewHTML(r.plan) + (R.twin ? `<p>${esc(T("You already have this plan.", "Diesen Plan hast du schon."))}</p>` : "")
      + `<div class="btnrow"><button type="button" class="btn primary grow1" data-action="${R.twin ? "plan-have" : "plan-take"}"${R.twin ? ` data-arg="${esc(R.twin.id)}"` : ""}>${esc(R.twin ? T("Open it", "Öffnen") : T("Take over", "Übernehmen"))}</button></div>`
      + (!STANDALONE && !NATIVE ? `<p class="hint">${esc(T("PFT already on your Home Screen? It has its own storage, separate from this browser. Copy the link and paste it there under Training → “Paste a link”.", "PFT liegt schon auf deinem Home-Bildschirm? Die App hat dort einen eigenen Speicher, getrennt von diesem Browser. Kopier den Link und füg ihn dort unter Training → „Link einfügen“ ein."))}</p><div class="btnrow"><button type="button" class="btn grow1" data-action="plan-copy">${esc(T("Copy link", "Link kopieren"))}</button></div>` : ""));
  }
  MOREACT["plan-have"] = (arg) => { closeSheets(); openIn("train", "tpl", arg); };
  MOREACT["plan-take"] = () => {
    if (!planIn) return; const plan = planIn.plan; planIn = null; const made = new Map();
    const items = plan.items.map((it) => { const { own, ss, ...r } = it; let id = it.ex || ownMatch(own); if (!id) { const k = keyName(own.n) + "|" + own.k; if (!made.has(k)) { const e = { id: "c" + newId() + made.size, name: own.n, group: own.g, kind: own.k, cali: own.c ? (own.k === "time" ? "static" : "basic") : null }; made.set(k, e.id); db.exercises.push(e); } id = made.get(k); } return { ex: id, sets: r.sets, reps: r.reps || "", ...(r.lv != null ? { lv: r.lv } : {}), ...(r.rest != null ? { rest: r.rest } : {}), ...(ss ? { ss } : {}) }; });
    fixSS(items); const t = { id: newId(), name: plan.name, items }; db.templates.push(t); persist(); db.settings.onb = true; persist(); closeSheets(); openIn("train", "tpl", t.id); haptic("success"); toast(T(`“${t.name}” is in your workouts`, `„${t.name}“ ist in deinen Workouts`));
  };
  MOREACT["plan-paste"] = () => { planSheet(T("Paste a link", "Link einfügen"), `<p>${esc(T("Got a plan from a friend? Paste the link here.", "Hast du einen Plan bekommen? Füg den Link hier ein."))}</p><textarea id="planIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…#plan=…" aria-label="Link"></textarea><p class="err" id="planErr" role="alert"></p><div class="btnrow">${navigator.clipboard && navigator.clipboard.readText ? `<button type="button" class="btn" data-action="plan-clip">${esc(T("From clipboard", "Aus Zwischenablage"))}</button>` : ""}<button type="submit" class="btn primary grow1">${esc(T("Show plan", "Plan anzeigen"))}</button></div>`); };
  MOREACT["plan-clip"] = async () => { try { const s = await navigator.clipboard.readText(); const el = $("planIn"); if (el) el.value = s.slice(0, PLAN_MAX + 1); } catch { const e = $("planErr"); if (e) e.textContent = T("Tap into the field and choose “Paste”.", "Tipp in das Feld und wähle „Einsetzen“."); } };
  document.addEventListener("submit", (ev) => { if (ev.target.id !== "planForm") return; ev.preventDefault(); const el = $("planIn"); if (!el) return; const r = readPlanLink(el.value); if (r.err) { $("planErr").textContent = PLAN_ERR[r.err](); return; } openPlanLink(el.value); });
  window.addEventListener("hashchange", () => { if (!/^#plan=/.test(location.hash) || !booted || !tabActive) return; const h = location.href; try { history.replaceState(null, "", location.pathname + location.search); } catch { /* ignore */ } openPlanLink(h); });

  /* ---------- calorie starting value ---------- */
  const kstPaint = () => { const o = $("kstOut"); if (o) o.innerHTML = kStartOut(); };
  document.addEventListener("input", (ev) => { const t = ev.target; if (t.id === "kstH") { kstOf().h = Math.round(parseNum(t.value) || 0) || ""; kstPaint(); } if (t.id === "kstA") { kstOf().age = Math.floor(parseNum(t.value) || 0) || ""; kstPaint(); } });
  document.addEventListener("change", (ev) => { if (ev.target.id === "kstP") { kstOf().pal = +ev.target.value; kstPaint(); } });
  document.addEventListener("toggle", (ev) => { if (ev.target.id === "kstMore") state.kstOpen = ev.target.open; }, true);
  MOREACT["kst-sex"] = (arg) => { kstOf().sex = arg; document.querySelectorAll('[data-action="kst-sex"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.arg === arg))); kstPaint(); };
  MOREACT["kst-take"] = (arg) => {   // nothing is stored before this tap
    const x = kstOf(), R = kStart(x, db.settings.kGoal || {}); if (R.err != null || R.kcal !== +arg) { kstPaint(); return; }
    const G = db.settings.kGoal || {}; db.settings.body = cleanBody({ h: x.h, by: new Date().getFullYear() - x.age, sex: x.sex, pal: x.pal }); db.settings.goals = { ...db.settings.goals, kcal: R.kcal }; db.settings.kGoal = { ...G, mode: G.mode || "keep", asked: todayISO() }; db.settings.kStart = R.kcal; state.kstOpen = false;
    persist(); render(); toast(T(`Calorie goal: ${nf0.format(R.kcal)} kcal (starting value)`, `Kalorienziel: ${nf0.format(R.kcal)} kcal (Startwert)`));
  };

  /* ---------- warm-up sets ---------- */
  MOREACT["xm-warm"] = () => {
    const c = state.xm, e = c && c.w === "d" && draft && draft.ex[c.i]; if (!e) return; const x = exOf(e.id), work = plateStart(c); closeSheets();
    const at = e.sets.findIndex((q) => !q.done && !q.wu); if (at < 0) return; if (!(work > 0)) { toast(T("Enter the weight of your first set first.", "Trag zuerst das Gewicht für den ersten Satz ein.")); return; }
    const have = e.sets.filter((q) => q.wu).map((q) => parseNum(q.w !== "" ? q.w : q.sug ? q.sug.w : "")), L = warmups(work, x).filter((q) => !have.some((h) => h != null && Math.abs(h - q.w) < 1e-6));
    if (!L.length) { toast(have.length ? T("The warm-up sets are already there.", "Die Aufwärmsätze sind schon da.") : T("At this weight you don't need warm-up sets.", "Bei diesem Gewicht brauchst du keine Aufwärmsätze.")); return; }
    e.sets.splice(at, 0, ...L.map((q) => ({ ...blankSet(true), sug: { w: fmtIn(q.w), r: String(q.r) } }))); saveDraft(); render(); haptic("success");
    toast(T(`${L.length} warm-up ${L.length === 1 ? "set" : "sets"} added`, `${L.length} ${L.length === 1 ? "Aufwärmsatz" : "Aufwärmsätze"} eingefügt`), { label: T("Undo", "Rückgängig"), fn: () => { e.sets = e.sets.filter((q) => !(q.wu && q.sug && !q.done)); saveDraft(); render(); } });
  };
  MOREACT["set-x"] = (arg) => { const [i, j] = String(arg).split(":").map(Number), e = draft && draft.ex[i]; if (!e || !e.sets[j] || !e.sets[j].wu) return; const [s] = e.sets.splice(j, 1); saveDraft(); rerenderCard(i); toast(T("Warm-up set removed", "Aufwärmsatz entfernt"), { label: T("Undo", "Rückgängig"), fn: () => { e.sets.splice(j, 0, s); saveDraft(); render(); } }); };

  /* ---------- report a problem ---------- */
  MOREACT["problem"] = () => { planSheet(T("Report a problem", "Problem melden"), `<p>${esc(T("This is everything that is shared – no workouts, no meals, no body data. PFT sends nothing by itself.", "Das ist alles, was geteilt wird – keine Trainings, kein Essen, keine Körperdaten. PFT verschickt nichts von selbst."))}</p><textarea id="probText" rows="13" aria-label="${esc(T("Text to share", "Text zum Teilen"))}">${esc(problemText())}</textarea><div class="btnrow">${navigator.share || NATIVE ? `<button type="button" class="btn primary grow1" data-action="prob-share">${esc(T("Share", "Teilen"))}</button>` : ""}<button type="button" class="btn${navigator.share || NATIVE ? "" : " primary"} grow1" data-action="prob-copy">${esc(T("Copy", "Kopieren"))}</button></div>`); };
  MOREACT["prob-copy"] = async () => { const el = $("probText"); if (el) toast((await copyText(el.value)) ? T("Copied", "Kopiert") : T("Copying isn't possible here – select the text and copy it.", "Kopieren geht hier nicht – markiere den Text und kopiere ihn.")); };
  MOREACT["prob-share"] = async () => { const el = $("probText"); if (!el) return; try { await navigator.share({ title: T("PFT – problem", "PFT – Problem"), text: el.value }); closeSheetsAnimated(); } catch (e) { if (!e || e.name !== "AbortError") MOREACT["prob-copy"](); } };

  const VIEWS = { hub: viewHub, train: viewTrain, prog: viewProg, body: viewBody, live: viewLive, session: viewSession, history: viewHistory, progress: viewProgress, exercise: viewExercise, workouts: viewTrain, tpl: viewTpl, sport: viewSport, hx: viewHx, week: viewWeek, hxset: viewHxSetup, hxgoal: viewHxGoal, settings: viewSettings, exlist: viewExlist, cali: viewCali, food: viewFood, meal: viewMeal, foods: viewFoods, mymeals: viewMyMeals, reports: viewReports, report: viewReport };
  const FAB = {
    exlist: [() => T("Exercise", "Übung"), () => openEx(null)], sport: [() => T("Log", "Eintragen"), () => openAct(null, state.stack[state.stack.length - 1].p)],
    foods: [() => T("Food", "Lebensmittel"), () => openFood(null)]
  };
  const fabOf = (top) => (top.v === "sport" && top.p === "hyrox" ? null : FAB[top.v]);   // Hyrox has its own buttons at the top
  function render() {
    const top = state.stack[state.stack.length - 1], root = $("view");
    const focusId = document.activeElement && document.activeElement.id;
    const caret = focusId && document.activeElement.selectionStart != null ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    const chipRow = root.querySelector(".chiprow"), keepScroll = chipRow ? chipRow.scrollLeft : 0;
    charts = []; cmpCharts = [];
    try { root.innerHTML = unitize((VIEWS[top.v] || viewHub)(top)); }
    catch (e) { root.innerHTML = `<p class="hint viewerr">${esc(T("This page can't be shown right now.", "Diese Seite kann gerade nicht angezeigt werden."))}</p>`; console.error(e); showErr(e); }
    root.classList.toggle("hub", top.v === "hub");
    root.classList.toggle("live-view", top.v === "live"); root.classList.remove("reorder");
    document.body.classList.toggle("hubmode", top.v === "hub");
    // tab bar: hidden while you're in a workout or a meal (focus + no accidental leaving)
    const noTabs = top.v === "live" || top.v === "meal";
    document.body.classList.toggle("notabs", noTabs);
    $("tabbar").hidden = noTabs;
    document.querySelectorAll("#tabbar [data-tab]").forEach((b) => { const on = b.dataset.tab === state.tab; b.setAttribute("aria-current", on ? "page" : "false"); b.classList.toggle("on", on); });
    const nb = $("tabbar").querySelector('[data-tab="prog"] .ndot'); if (nb) nb.hidden = !newReports("repNoted").length;
    root.classList.remove("enter", "goback");
    const key = `${state.tab}|${state.stack.length}|${top.v}|${top.p || ""}`, fresh = key !== revKey && !state.backNav; revKey = key; state.backNav = false;
    if (state.enter) { void root.offsetWidth; root.classList.add("enter"); state.enter = false; }
    else if (state.goback) { void root.offsetWidth; root.classList.add("goback"); }
    state.goback = false;
    const newRow = root.querySelector(".chiprow"); if (newRow) newRow.scrollLeft = keepScroll;
    if (focusId && root.contains($(focusId))) { const el = $(focusId); el.focus({ preventScroll: true }); if (caret && el.setSelectionRange) try { el.setSelectionRange(caret[0], caret[1]); } catch { /* not a text field */ } }
    root.querySelectorAll("textarea.grow").forEach(growTitle);
    if (root.querySelector(".devtest")) devStore();
    if (root.querySelector("#storeInfo")) storeInfo();
    charts.forEach((c) => drawChart($(c.id), { ...c.cfg, onScrub: (i) => scrubTo(c, i, $(c.id + "Val"), $(c.id + "Sub")) }));
    cmpCharts.forEach((c) => drawCmp($(c.id), c.cfg));
    if (state.full) renderFull();
    if (top.v === "report") storyAttach(root); else if (storyIO) { storyIO.disconnect(); storyIO = null; }
    revealAttach(root, top, fresh);
    const fab = fabOf(top), fabTxt = fab && fab[0]();
    $("fab").hidden = !fabTxt || !!rest;
    if (fabTxt) $("fabText").textContent = fabTxt;
    if (top.v === "hub" && pendingStart) { pendingStart = false; openStart(); }
    paintSplashBars(); renderTabs(); wakeSync(); updateNotice();
  }
  /* 2.0.1 · long workout names wrap instead of running off the right edge */
  function growTitle(el) { if (!el) return; el.style.height = "auto"; el.style.height = el.scrollHeight + 1 + "px"; }
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target && e.target.id === "liveName") { e.preventDefault(); e.target.blur(); } });
  /* 2.0 · the food tab disappears when food is switched off */
  function renderTabs() {
    const f = document.querySelector('#tabbar [data-tab="food"]'); if (!f) return;
    const off = !areaOn("food"); f.hidden = off; $("tabbar").classList.toggle("four", off);
    if (off && state.tab === "food") { state.tab = "today"; state.stack = state.stacks.today; }
  }
  let resizeTimer;
  // the nutrition chart sits in a closed <details>: remember it, and draw it at its real width once opened
  document.addEventListener("toggle", (e) => {
    const el = e.target; if (!el || el.id !== "fHist") return;
    state.fOpen = el.open;
    if (el.open) charts.forEach((c) => { const h = $(c.id); if (h && el.contains(h)) drawChart(h, { ...c.cfg, onScrub: (i) => scrubTo(c, i, $(c.id + "Val"), $(c.id + "Sub")) }); });
  }, true);
  window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { charts.forEach((c) => drawChart($(c.id), { ...c.cfg, onScrub: (i) => scrubTo(c, i, $(c.id + "Val"), $(c.id + "Sub")) })); cmpCharts.forEach((c) => drawCmp($(c.id), c.cfg)); if (state.full) drawFull(); }, 120); });
  function setLang(l) {
    LANG = l; try { localStorage.setItem(LANG_KEY, l); } catch { /* ignore */ }
    setLocale(); applyStatic(); buildEx(); buildFoodIndex(); ver++; render(); placeSplash(true);
  }

  /* ================= 1.8: haptics =================
     In the native app (Capacitor) the Taptic Engine; on Android a short vibration; in Safari on the iPhone (iOS 18+)
     a hidden system switch gives a light tick – it only works inside a tap, so every call comes from a tap handler. */
  let hapLabel = null;
  function haptic(kind) {
    if (db && db.settings && db.settings.haptics === false) return;
    try {
      const H = capPlugin("Haptics");
      if (H) {
        if (kind === "success" || kind === "warning" || kind === "error") H.notification({ type: kind.toUpperCase() });
        else if (kind === "select" && H.selectionStart) { H.selectionStart(); H.selectionChanged(); H.selectionEnd(); }
        else H.impact({ style: kind === "heavy" ? "HEAVY" : kind === "medium" ? "MEDIUM" : "LIGHT" });
        return;
      }
      if (navigator.vibrate && !/iP(hone|ad|od)/.test(navigator.userAgent)) { navigator.vibrate(kind === "success" ? [12, 60, 18] : kind === "medium" || kind === "heavy" ? 16 : 8); return; }
      if (!hapLabel) { hapLabel = document.createElement("label"); hapLabel.setAttribute("aria-hidden", "true"); hapLabel.style.cssText = "position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none"; hapLabel.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.appendChild(hapLabel); }
      if (!hapLabel.dataset.quiet) { hapLabel.dataset.quiet = "1"; hapLabel.addEventListener("click", (e) => e.stopPropagation()); }   // the tick's own clicks stay out of the app's tap handling
      hapLabel.click();
    } catch { /* no haptics here */ }
  }
  /* which taps get a tick: choices, toggles and the moments that matter – not every button */
  const HAPTIC = { "set-done": "medium", "rir-pick": "select", "prog-seg": "select", "p-group": "select", "p-adj": "select", "rep-cmp": "select", "rep-long": "select", "rep-focus": "select", "pdf-theme": "select", "rep-type": "select", "meal-save": "success", "finish": "success", "w-save": "success", "m-fx": "select", "mi-sug": "select" };

  /* ================= 1.8: content appears while you scroll =================
     On a new screen the first blocks come in one after another; blocks further down fade up when they scroll into view.
     A re-render of the same screen (a tap on a filter, a ticked set) shows everything at once – no flicker. */
  let revIO = null, revKey = null;
  function revealAttach(root, top, fresh) {
    if (revIO) { revIO.disconnect(); revIO = null; }
    const reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (!fresh || reduce || !("IntersectionObserver" in window) || ["live", "meal", "report"].includes(top.v)) return;
    // blocks of the screen; a tall block (a long list) is split into its rows, so every row comes in on its own
    const vh = window.innerHeight, els = [];
    const take = (el, depth) => {
      const h = el.offsetHeight; if (!h) return;
      const kids = [...el.children].filter((k) => k.matches(".row, .grow, .navrow, .card, .hrow, .tplline, .tile, .todaycard, .sec, section, .tablewrap, .chartbox, .calendar, .kpis"));
      if (h > vh * 0.9 && kids.length >= 2 && depth < 3) { for (const k of kids) take(k, depth + 1); return; }
      els.push(el);
    };
    for (const el of root.children) if (!el.matches(".backbar, .vtitle, h1, script, .story")) take(el, 0);
    let k = 0;
    revIO = new IntersectionObserver((list) => {
      let j = 0;
      for (const e of list) { if (!e.isIntersecting) continue; e.target.style.setProperty("--rd", `${Math.min(j++, 6) * 45}ms`); e.target.classList.add("rv-in"); revIO.unobserve(e.target); }
    }, { rootMargin: "0px 0px -4% 0px", threshold: 0.06 });
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.top < vh) { el.style.setProperty("--rd", `${Math.min(k++, 8) * 38}ms`); el.classList.add("rv-first"); continue; }
      el.classList.add("rv-wait"); revIO.observe(el);
    }
  }


  /* ===== 1.8: tap a bar, point or day in a report chart → a small label with the values ===== */
  let tipOn = null;
  function tipClose() {
    if (!tipOn) return;
    tipOn.box.remove(); tipOn.grp.classList.remove("tipping"); tipOn.grp.querySelectorAll(".on").forEach((el) => el.classList.remove("on"));
    tipOn = null;
  }
  function tipShow(hit) {
    const host = hit.closest("[data-tiphost]"), grp = hit.closest("svg") || hit.parentElement; if (!host) return;
    const same = tipOn && tipOn.hit === hit; tipClose(); if (same) return;
    const lines = (hit.dataset.tip || "").split("|"), box = document.createElement("div");
    box.className = "st-tip"; box.innerHTML = `<b>${esc(lines[0])}</b>${lines.slice(1).map((l) => `<span>${esc(l)}</span>`).join("")}`;
    host.appendChild(box);
    const i = hit.dataset.i; grp.classList.add("tipping");
    grp.querySelectorAll(`[data-i="${i}"]`).forEach((el) => el.classList.add("on"));
    const hr = hit.getBoundingClientRect(), H = host.getBoundingClientRect(), bw = box.offsetWidth;
    box.style.left = `${Math.round(clamp(hr.left + hr.width / 2 - H.left, bw / 2 + 2, H.width - bw / 2 - 2))}px`;
    box.style.top = `${Math.round(Math.max(-box.offsetHeight - 6, hr.top - H.top - box.offsetHeight - 8))}px`;
    tipOn = { hit, box, grp };
    haptic("select");
  }
  document.addEventListener("click", (ev) => {
    const hit = ev.target.closest && ev.target.closest("[data-tip]");
    if (hit) { tipShow(hit); return; }
    if (tipOn && !(ev.target.closest && ev.target.closest(".st-tip"))) tipClose();
  });

  /* ================= Navigation ================= */
  function go(v, p, extra) {
    const cur = state.stack[state.stack.length - 1];
    cur.scroll = window.scrollY; cur.snap = $("view").innerHTML; cur.snapCls = $("view").className.replace(/\b(enter|goback)\b/g, "").trim();
    state.stack.push({ v, p, ...(extra || {}) }); state.enter = true; state.armed = null; state.histN = 60; state.exAll = false;
    render(); window.scrollTo(0, 0);
  }
  /* unsaved changes? editing an old workout or a meal asks before throwing them away */
  const draftSig = (d) => JSON.stringify([d.name, d.date, d.time, d.dur, d.note, d.ex.map((e) => [e.id, e.lv, e.rest, e.ss, e.sets.map((s) => [s.w, s.r, s.t, !!s.wu, !!s.drop, !!s.done])])]);
  function leaveNeedsConfirm() {
    const top = state.stack[state.stack.length - 1];
    if (top.v === "live" && draft && draft.editOf) return draftSig(draft) !== draft.sig;
    if (top.v === "meal" && mealDraft) return mealChanged();
    return false;
  }
  function askLeave() {
    const top = state.stack[state.stack.length - 1], meal = top.v === "meal";
    $("leaveTitle").textContent = meal ? T("Discard this meal?", "Mahlzeit verwerfen?") : T("Discard your changes?", "Änderungen verwerfen?");
    $("leaveText").textContent = meal ? T("You haven't saved it yet.", "Du hast sie noch nicht gespeichert.") : T("You changed this workout but haven't saved it.", "Du hast dieses Training geändert, aber noch nicht gespeichert.");
    $("leaveSave").textContent = meal ? T("Save meal", "Mahlzeit speichern") : T("Save changes", "Änderungen speichern");
    showSheet("leaveSheet");
  }
  /* can we go back from here? within the tab, or back to the tab you came from */
  const canBack = () => state.stack.length >= 2 || !!(state.stack[0] && state.stack[0].from && state.stacks[state.stack[0].from]);
  function goBack(force) {
    if (state.stack.length < 2) {
      const root0 = state.stack[0];
      if (root0 && root0.from && state.stacks[root0.from]) { const f = root0.from; delete root0.from; state.stack[0].scroll = window.scrollY; state.tab = f; state.stack = state.stacks[f]; state.goback = !state.noBackAnim; state.noBackAnim = false; state.backNav = true; render(); window.scrollTo(0, state.stack[state.stack.length - 1].scroll || 0); }
      return true;
    }
    if (!force && leaveNeedsConfirm()) { askLeave(); return false; }
    const top = state.stack.pop();
    if (top.v === "live" && draft && draft.editOf) draft = null;
    if (top.v === "tpl") { const t = tplById(top.p); if (t && !t.items.length && !t.name.trim()) { db.templates = db.templates.filter((x) => x !== t); persist(); } else { clearTimeout(tplTimer); persist(); } }
    if (top.v === "live") saveDraft();
    if (top.v === "meal") mealDraft = null;
    state.armed = null; state.histN = 60;
    // opened from another tab (e.g. a report from Today): back leads to where you came from
    if (top.from && state.stacks[top.from] && state.stack.length === 1 && state.tab !== top.from) { state.tab = top.from; state.stack = state.stacks[top.from]; }
    const nt = state.stack[state.stack.length - 1]; delete nt.fresh;
    if (state.noBackAnim) state.noBackAnim = false; else state.goback = true;
    state.backNav = true;
    render(); window.scrollTo(0, nt.scroll || 0);
    return true;
  }
  /* ---------- tabs: each tab keeps its own stack of screens ---------- */
  function selectTab(t, reset) {
    if (!state.stacks[t]) return;
    const cur = state.stack[state.stack.length - 1]; cur.scroll = window.scrollY;
    if (t === state.tab && !reset) {
      if (state.stack.length > 1) { goBack(); return; }          // one step back per tap, like a back button that is always under your thumb
      window.scrollTo({ top: 0, behavior: "smooth" }); return;
    }
    if (reset) state.stacks[t] = [{ v: TAB_ROOT[t] }];
    state.tab = t; state.stack = state.stacks[t]; state.armed = null; delete state.stack[0].from;
    render(); window.scrollTo(0, reset ? 0 : state.stack[state.stack.length - 1].scroll || 0);
  }
  /* open a tab fresh and push screens on top: openIn("prog", "report", id) */
  function openIn(t, v, p, extra) {
    const from = state.tab, cur = state.stack[state.stack.length - 1];
    if (cur && from !== t) { cur.scroll = window.scrollY; cur.snap = $("view").innerHTML; cur.snapCls = $("view").className.replace(/\b(enter|goback)\b/g, "").trim(); }
    state.stacks[t] = [{ v: TAB_ROOT[t] }]; state.tab = t; state.stack = state.stacks[t];
    if (v) { state.stack.push({ v, p, ...(extra || {}), ...(from !== t ? { from } : {}) }); state.enter = true; }
    state.armed = null; render(); window.scrollTo(0, 0);
  }
  const home = () => { state.stacks.train = [{ v: "train" }]; state.tab = "train"; state.stack = state.stacks.train; };
  function navTo(v) {
    const t = TAB_OF[v];
    if (!t) { go(v); return; }
    if (PROG_SEG[v]) state.progSeg = PROG_SEG[v];
    if (v === "body" && state.tab !== "prog") { state.progSeg = "body"; }
    openIn(t);
  }
  function openLive() {
    if (state.stack[state.stack.length - 1].v === "live") return;
    state.tab = "train"; state.stack = state.stacks.train;
    if (state.stack[state.stack.length - 1].v !== "live") { const cur = state.stack[state.stack.length - 1]; cur.scroll = window.scrollY; state.stack.push({ v: "live" }); state.enter = true; }
    render(); window.scrollTo(0, 0);
  }

  /* ================= Actions ================= */
  function startWorkout(tplId, fromSessionId, sport, short) {
    if (draft && !draft.editOf) { toast(T("A workout is already running", "Es läuft schon ein Training")); closeSheets(); openLive(); return; }
    const t = tplId && tplById(tplId), s = fromSessionId && sessionById(fromSessionId);
    const sp = sport || (t ? (t.items.length && t.items.every((it) => exOf(it.ex).cali) ? "cali" : "gym") : s ? s.sport : "gym");
    draft = { id: newId(), sport: sp, name: "", tpl: null, date: todayISO(), time: nowTime(), start: Date.now(), dur: "", note: "", ex: [] };
    const extra = (o) => ({ ...(o.lv != null ? { lv: o.lv } : {}), ...(o.rest != null ? { rest: o.rest } : {}), ...(o.ss ? { ss: o.ss } : {}) });
    if (t) { draft.name = t.name; draft.tpl = t.id; draft.ex = (short ? t.items.slice(0, 3) : t.items).map((it) => ({ id: it.ex, tr: it.reps || "", ...extra(it), sets: Array.from({ length: short ? 2 : Math.max(1, it.sets || 3) }, () => blankSet()) })); if (short) { draft.ex.forEach((e) => delete e.ss); draft.short = true; } }
    else if (s) { draft.name = s.name; draft.tpl = s.tpl || null; draft.ex = s.ex.map((e) => ({ id: e.id, tr: e.tr || "", ...extra(e), sets: e.sets.filter((q) => !q.drop).map((q) => blankSet(q.wu)) })); }
    saveDraft(); closeSheets(); home(); state.stack.push({ v: "live" }); state.enter = true; render(); window.scrollTo(0, 0);
    if (!draft.ex.length) setTimeout(() => openPick("draft"), 260);
  }
  function editSession(id) {
    if (draft && !draft.editOf) { toast(T("Finish the running workout first", "Beende zuerst das laufende Training")); return; }
    const s = sessionById(id); if (!s) return;
    draft = {
      id: s.id, editOf: s.id, sport: s.sport, name: s.name || "", tpl: s.tpl || null, date: s.date, time: s.time || "", start: 0, dur: String(Math.round((s.dur || 0) / 60)), note: s.note || "",
      ex: s.ex.map((e) => ({ id: e.id, tr: e.tr || "", ...(e.lv != null ? { lv: e.lv } : {}), ...(e.rest != null ? { rest: e.rest } : {}), ...(e.ss ? { ss: e.ss } : {}), ...(Number.isFinite(e.t0) ? { t0: e.t0 } : {}), sets: e.sets.map((q) => ({ w: fmtIn(dispW(q.w)), r: fmtIn(q.r), t: fmtIn(q.t), done: true, wu: !!q.wu, ...(q.drop ? { drop: true } : {}), ...(q.rir != null ? { rir: q.rir } : {}) })) }))
    };
    draft.sig = draftSig(draft);
    go("live");
  }
  function cleanSet(s, kind) {
    if (!s.done && (kind === "time" ? s.t === "" : s.r === "" || (kind === "kg" && s.w === ""))) return null;
    const flags = { ...(s.wu ? { wu: 1 } : {}), ...(s.drop ? { drop: 1 } : {}) };
    if (kind === "time") { const t = parseNum(s.t); return t > 0 ? { t: Math.round(t), ...flags } : null; }
    if (Number.isInteger(s.rir) && s.rir >= 0 && s.rir <= 4) flags.rir = s.rir;
    const r = parseNum(s.r); if (!(r > 0)) return null;
    const w = fromW(kind === "bw" ? Math.max(-500, parseNum(s.w) || 0) : Math.max(0, parseNum(s.w) || 0));
    return { w: Math.round(w * 1e4) / 1e4, r: Math.round(r), ...flags };
  }
  function finishDraft(force) {
    const d = draft; if (!d) return;
    // 1.9.1 · sets still open → ask once; all done → save right away
    const open = d.editOf ? 0 : d.ex.reduce((n, e) => n + e.sets.filter((q) => !q.done && !q.sug).length, 0), all = d.ex.reduce((n, e) => n + e.sets.filter((q) => q.done || !q.sug).length, 0);
    if (open && !force) {
      ask(T(`${pl(open, "set")} still open`, `Noch ${open} ${open === 1 ? "Satz" : "Sätze"} offen`), `<p>${esc(T(`${all - open} of ${all} sets are ticked off. Open sets with values you entered are saved too, empty ones are left out.`, `${all - open} von ${all} Sätzen sind abgehakt. Offene Sätze mit eingetragenen Werten werden mitgespeichert, leere fallen weg.`))}</p>`,
        [{ label: T("Keep training", "Weiter trainieren"), cls: "primary" }, { label: T("Finish anyway", "Trotzdem beenden"), fn: () => finishDraft(true) }]);
      return;
    }
    const ex = [];
    for (const e of d.ex) { const x = exOf(e.id), sets = e.sets.map((s) => cleanSet(s, x.kind)).filter(Boolean); if (sets.length) ex.push({ id: e.id, sets, ...(e.tr ? { tr: e.tr } : {}), ...(hasLv(x) ? { lv: lvKey(x, e.lv) } : {}), ...(e.rest != null ? { rest: e.rest } : {}), ...(e.ss ? { ss: e.ss } : {}), ...(Number.isFinite(e.t0) ? { t0: e.t0 } : {}) }); }
    fixSS(ex);
    if (!ex.length) { toast(T("No sets entered yet", "Noch keine Sätze eingetragen")); return; }
    const manual = parseNum(d.dur), orig = d.editOf ? sessionById(d.editOf) : null;
    const end = d.last ? Math.min(Date.now(), d.last + 10 * 60e3) : Date.now();
    const dur = manual > 0 ? Math.round(manual * 60) : orig ? orig.dur : Math.max(60, Math.min(5 * 3600, Math.round((end - d.start) / 1000)));
    const s = { id: d.editOf || d.id, sport: d.sport || "gym", date: d.date || todayISO(), time: d.time || "", dur, name: (d.name || "").trim() || autoName(ex, d.sport), tpl: d.tpl || null, ex, note: (d.note || "").trim(), created: orig ? orig.created : new Date().toISOString(), ...(orig && orig.example ? { example: true } : {}), ...(orig && orig.imp ? { imp: orig.imp } : {}) };
    db.sessions = db.sessions.filter((x) => x.id !== s.id).concat(s);
    const wasEdit = !!d.editOf;
    if (!wasEdit && db.settings.tplNext) db.settings.tplNext = null;
    draft = null; saveDraft(); stopRest(); persist();
    if (wasEdit) { state.stack.pop(); toast(T("Changes saved", "Änderungen gespeichert")); render(); window.scrollTo(0, 0); }
    else { home(); state.stack.push({ v: "session", p: s.id, fresh: true }); state.enter = true; render(); window.scrollTo(0, 0); }
  }
  function discardDraft() {
    if (!draft) return;
    if (draft.editOf) {
      const s = sessionById(draft.editOf); draft = null;
      if (s) { db.sessions = db.sessions.filter((x) => x !== s); persist(); toast(T("Workout deleted", "Training gelöscht"), { label: T("Undo", "Rückgängig"), fn: () => { db.sessions.push(s); persist(); render(); } }); }
      state.stack.pop(); state.stack.pop(); if (!state.stack.length) state.stack.push({ v: TAB_ROOT[state.tab] }); render(); return;
    }
    // 1.9.1 · 10 seconds to take it back – all sets and the start time come back
    const keep = JSON.parse(JSON.stringify(draft));
    draft = null; saveDraft(); stopRest(); home(); state.armed = null; render(); window.scrollTo(0, 0);
    toast(T("Workout discarded", "Training verworfen"), { label: T("Undo", "Rückgängig"), fn: () => { if (draft) { toast(T("Another workout is running", "Es läuft schon ein anderes Training")); return; } draft = keep; saveDraft(); go("live"); toast(T("Workout restored", "Training wiederhergestellt")); } }, 10000);
  }
  function newTemplate(items) {
    const t = { id: newId(), name: "", items: items || [] };
    db.templates.push(t); persist(); go("tpl", t.id);
    setTimeout(() => { const n = $("tplName"); if (n && !items) n.focus(); }, 60);
  }

  /* ---------- Click handling ---------- */
  document.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-close]")) { closeSheetsAnimated(); return; }
    const a = ev.target.closest("[data-action]");
    if (!a || a.tagName === "SELECT" || a.tagName === "INPUT" || a.disabled) return;
    const act = a.dataset.action, arg = a.dataset.arg;
    if (HAPTIC[act]) haptic(HAPTIC[act]); else if (a.closest(".pills, .seg, .miniseg, .chiprow")) haptic("select");
    const ARMABLE = { "discard": "discard", "ex-del": `ex-del:${arg}`, "tpl-ex-del": `tpl-ex:${arg}`, "tpl-del": "tpl-del", "clear-examples": "clear-ex", "meal-del": "meal-del" };
    if (state.armed && ARMABLE[act] !== state.armed) { state.armed = null; if (!ARMABLE[act] && !a.closest(".sheet")) render(); }
    const arm = (key) => { if (state.armed === key) { state.armed = null; return true; } state.armed = key; render(); return false; };
    const ij = () => String(arg).split(":").map(Number);
    const topP = () => state.stack[state.stack.length - 1].p;
    if (Object.prototype.hasOwnProperty.call(MOREACT, act)) { MOREACT[act](arg, a); return; }   // 2.1
    switch (act) {
      case "nav": navTo(arg); break;
      case "prog-seg": state.progSeg = arg; state.histN = 60; state.exAll = false; render(); break;
      case "meal-quick": openIn("today"); openMeal(null); break;
      case "w-new": openWeight(); break;
      case "w-edit": openWeight(arg); break;
      case "w-all": state.wAll = true; render(); break;
      case "w-range": state.wRange = arg; render(); break;
      case "p-mode": db.settings.goals.pMode = arg; if (arg === "auto" && !db.weights.length) toast(T("Log your weight first – Progress → Body", "Trag zuerst dein Gewicht ein – Fortschritt → Körper")); persist(); render(); break;
      case "p-perkg": db.settings.goals.pPerKg = +arg; persist(); render(); break;
      case "back": goBack(); break;
      case "logo-info": toast(logoNow().lab); break;
      case "theme": if (["auto", "light", "dark"].includes(arg) && arg !== (db.settings.theme || "auto")) { db.settings.theme = arg; persist(); applyTheme(); render(); toast(arg === "auto" ? T("Appearance: automatic", "Darstellung: automatisch") : arg === "light" ? T("Appearance: light", "Darstellung: hell") : T("Appearance: dark", "Darstellung: dunkel")); } break;
      case "lang": if (arg !== LANG) { setLang(arg); toast(arg === "de" ? "Sprache: Deutsch" : "Language: English"); } break;
      case "start": openStart(); break;
      case "start-cali": if (draft && !draft.editOf) openLive(); else startWorkout(null, null, "cali"); break;
      case "resume": openLive(); break;
      case "start-tpl": startWorkout(arg); break;
      case "start-short": startWorkout(arg, null, null, true); break;
      case "tpl-skip": { const L = activeTpls(), k = L.findIndex((t) => t.id === arg); if (L.length > 1 && k >= 0) { const nx = L[(k + 1) % L.length]; db.settings.tplNext = { id: nx.id, at: new Date().toISOString() }; persist(); render(); toast(T(`Up next: ${nx.name || "workout"}`, `Als Nächstes: ${nx.name || "Training"}`)); } break; }
      case "week-pause": { const ws = weekStart(todayISO()), L = new Set(db.settings.pauseWeeks || []); if (L.has(ws)) L.delete(ws); else L.add(ws); db.settings.pauseWeeks = [...L].sort().slice(-60); persist(); render(); break; }
      case "install-x": db.settings.noInstall = true; persist(); render(); break;
      case "install-how": ask(T("Put PFT on your Home Screen", "Auf den Home-Bildschirm legen"), `<p><b>iPhone:</b> ${esc(T("In Safari tap Share (□↑), then “Add to Home Screen”.", "In Safari auf Teilen (□↑) tippen, dann „Zum Home-Bildschirm“."))}</p><p><b>Android:</b> ${esc(T("Open the browser menu (⋮) and tap “Install app”.", "Browser-Menü (⋮) öffnen und „App installieren“ tippen."))}</p><p class="warnline">${esc(T("Important on iPhone: the Home Screen app has its own storage. Save a backup here first (More → Your data) and load it in the app.", "Wichtig auf dem iPhone: Die Home-Bildschirm-App hat einen eigenen Speicher. Sichere hier zuerst ein Backup (Mehr → Deine Daten) und lade es in der App."))}</p>`, [{ label: T("Save backup now", "Jetzt Backup sichern"), cls: "primary", fn: exportJson }, { label: T("Don't show this again", "Nicht mehr zeigen"), fn: () => { db.settings.noInstall = true; persist(); render(); } }, { label: T("Close", "Schließen") }]); break;
      case "start-free": startWorkout(null, null, arg || "gym"); break;
      case "nav-workouts": closeSheets(); openIn("train"); break;
      case "session": go("session", arg); break;
      case "hx": go("hx", arg); break;
      case "act": { const s = sessionById(arg); if (s) openAct(s); break; }
      case "act-new": closeSheets(); openAct(null, arg); break;
      case "sport": go("sport", arg); break;
      case "ex": go("exercise", arg); break;
      case "exlib-del": exRemove(arg, a.closest(".swipe")); break;
      case "exlib-restore": exRestore(arg); break;
      case "ex-edit": openEx(arg); break;
      case "ex-lv": state.exLv[topP()] = +arg; render(); break;
      case "hist-filter": state.histFilter = arg; state.histN = 60; render(); break;
      case "hist-more": state.histN += 100; render(); break;
      case "p-range": state.pRange = arg; render(); break;
      case "p-metric": state.pMetric = arg; render(); break;
      case "g-win": state.gWin = arg; render(); break;
      case "ex-all": state.exAll = true; render(); break;
      case "p-group": state.pGroup = arg === state.pGroup ? "" : arg; render(); break;
      case "p-adj": db.settings.adjView = arg === "real" ? "real" : "adj"; queuePersist(); render(); break;
      case "ex-range": state.exRange = arg; render(); break;
      case "ex-metric": state.exMetric[exOf(topP()).kind] = arg; render(); break;
      case "sp-range": state.spRange = arg; render(); break;
      case "sp-metric": state.spMetric[topP()] = arg; render(); break;
      case "repeat": startWorkout(null, arg); break;
      case "edit-session": editSession(arg); break;
      case "tpl-from": {
        const s = sessionById(arg); if (!s) break;
        const items = s.ex.map((e) => { const x = exOf(e.id), w = e.sets.filter((q) => !q.wu && !q.drop), reps = w.map((q) => +(x.kind === "time" ? q.t : q.r)).filter(Boolean); return { ex: e.id, sets: Math.max(1, w.length), reps: e.tr || (reps.length ? (Math.min(...reps) === Math.max(...reps) ? String(reps[0]) : `${Math.min(...reps)}–${Math.max(...reps)}`) : ""), ...(e.lv != null ? { lv: e.lv } : {}), ...(e.rest != null ? { rest: e.rest } : {}), ...(e.ss ? { ss: e.ss } : {}) }; });
        const t = { id: newId(), name: s.name || "Workout", items }; db.templates.push(t); persist(); toast(T("Saved as workout", "Als Workout gespeichert")); go("tpl", t.id); break;
      }
      /* live workout */
      case "finish": finishDraft(); break;
      case "discard": if (arm("discard")) discardDraft(); break;
      case "set-done": toggleDone(...ij()); break;
      case "ex-open": { const k = +arg; state.liveOpen = k; render(); setTimeout(() => { const c = document.querySelector(`.excard[data-ex="${k}"]`); if (c) c.scrollIntoView({ block: "start" }); }, 30); break; }
      case "set-step": {
        const [si, sj, f, dir] = String(arg).split(":"), e = draft && draft.ex[+si], q = e && e.sets[+sj]; if (!q) break;
        const x = exOf(e.id), ph = placeholders(e, x, lastFor(e.id, draft, e.lv))[+sj] || {};
        const cur = parseNum(q[f] !== "" ? q[f] : ph[f]) || 0, st = f === "w" ? stepD(x) : f === "t" ? 5 : 1;
        let v = Math.round((cur + (+dir) * st) * 1000) / 1000; if (!(f === "w" && x.kind === "bw")) v = Math.max(0, v);
        q[f] = fmtIn(v); haptic("light"); queueDraftSave(); rerenderCard(+si); break; }
      case "rest-big": { const el = $("restBig"); el.hidden = !el.hidden; if (!el.hidden) tickRest(); break; }
      case "set-wu": {   // normal → warm-up → drop set (kg exercises) → normal
        const [i, j] = ij(), e = draft && draft.ex[i], s = e && e.sets[j]; if (!s) break;
        const canDrop = exOf(e.id).kind === "kg" && j > 0;
        if (!s.wu && !s.drop) s.wu = true; else if (s.wu) { s.wu = false; if (canDrop) s.drop = true; } else s.drop = false;
        saveDraft(); rerenderCard(i); break;
      }
      case "set-drop": {
        const [i, j] = ij(), e = draft && draft.ex[i]; if (!e || !e.sets[j]) break;
        e.sets.splice(j + 1, 0, { ...blankSet(), drop: true }); stopRest(); saveDraft(); rerenderCard(i);
        focusSet(i, j + 1, "r"); break;
      }
      case "rest-ex": openRestSheet(arg); break;
      case "rest-pick": pickRest(arg); break;
      case "xm-ss": xmSuperset(); break;
      case "xm-note": { const c = state.xm, id = c && xmId(c); if (!id) break; closeSheets(); openNote(id); break; }
      case "ex-note": openNote(arg); break;
      case "xm-plates": { const c = state.xm; if (!c) break; const w = plateStart(c); closeSheets(); openPlates(w); break; }
      case "set-rir": { const [i] = ij(); state.rirOpen = state.rirOpen === arg ? null : arg; rerenderCard(i); break; }
      case "rir-pick": {
        const [i, j, v] = String(arg).split(":"), e = draft && draft.ex[+i], q = e && e.sets[+j]; if (!q) break;
        if (v === "x") delete q.rir; else q.rir = +v;
        state.rirOpen = null; saveDraft(); rerenderCard(+i); break;
      }
      case "cal-m": {
        const m = state.histMonth || todayISO().slice(0, 7), d = isoDate(`${m}-01`); d.setMonth(d.getMonth() + +arg);
        const nm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        if (nm > todayISO().slice(0, 7)) break;
        state.histMonth = nm; state.histDay = null; state.histN = 60; render(); break;
      }
      case "cal-day": state.histDay = state.histDay === arg ? null : arg; state.histN = 60; render(); break;
      case "set-add": { const e = draft && draft.ex[+arg]; if (!e) break; e.sets.push(blankSet()); saveDraft(); rerenderCard(+arg); break; }
      case "set-del": { const e = draft && draft.ex[+arg]; if (!e || !e.sets.length) break; e.sets.pop(); saveDraft(); rerenderCard(+arg); break; }
      case "ex-move": { const [i, dir] = ij(), L = draft.ex, k = i + dir; if (k < 0 || k >= L.length) break; [L[i], L[k]] = [L[k], L[i]]; saveDraft(); render(); break; }
      case "ex-del": {
        const i = +arg, e = draft && draft.ex[i]; if (!e) break;
        const has = e.sets.some((s) => s.done || s.w !== "" || s.r !== "" || s.t !== "");
        if (has && !arm(`ex-del:${i}`)) break;
        draft.ex.splice(i, 1); state.armed = null; saveDraft(); render(); break;
      }
      case "pick-open": openPick(arg); break;
      case "pick-swap": { const P = state.pick; if (!P || !P.swap) break; const tg = P.target; closeSheetsAnimated(); applySwap(tg, arg); break; }
      /* exercise menu (in a workout or a template) */
      case "xm": openXm(arg); break;
      case "xm-swap": { const c = state.xm; if (!c) break; closeSheets(); openPick(c.w === "d" ? `swap:d:${c.i}` : `swap:t:${c.t}:${c.i}`); break; }
      case "xm-edit": { const c = state.xm, id = c && xmId(c); if (!id) break; closeSheets(); openEx(id); break; }
      case "xm-hist": { const c = state.xm, id = c && xmId(c); if (!id) break; closeSheets(); go("exercise", id); break; }
      case "xm-move": xmMove(+arg); break;
      case "xm-del": xmDel(a); break;
      case "pick-toggle": { const P = state.pick; if (!P) break; const k = P.sel.indexOf(arg); if (k >= 0) P.sel.splice(k, 1); else P.sel.push(arg); renderPick(); break; }
      case "pick-group": if (state.pick) { state.pick.group = arg; renderPick(true); } break;
      case "ex-new-from-pick": { const P = state.pick; closeSheets(); openEx(null, P); break; }
      case "rest-add": if (rest) { rest.end += +arg * 1000; rest.total = Math.max(5, rest.total + +arg); if (rest.end > Date.now()) rest.rang = false; saveRest(); tickRest(); } break;
      case "rest-stop": stopRest(); break;
      /* templates */
      case "tpl": go("tpl", arg); break;
      case "tpl-new": newTemplate(); break;
      case "tpl-samples": loadSampleTemplates(); toast(T("Templates loaded – adjust them to you", "Vorlagen geladen – passe sie an")); render(); break;
      case "tpl-start": startWorkout(arg); break;
      case "tpl-sets": { const t = tplById(topP()), [i, d] = ij(); if (!t || !t.items[i]) break; t.items[i].sets = clamp((t.items[i].sets || 3) + d, 1, 12); persist(); render(); break; }
      case "tpl-move": { const t = tplById(topP()), [i, d] = ij(), k = i + d; if (!t || k < 0 || k >= t.items.length) break; [t.items[i], t.items[k]] = [t.items[k], t.items[i]]; persist(); render(); break; }
      case "tpl-ex-del": { const t = tplById(topP()); if (!t || !arm(`tpl-ex:${arg}`)) break; t.items.splice(+arg, 1); persist(); render(); break; }
      case "tpl-dup": { const t = tplById(arg); if (!t) break; const c = { id: newId(), name: `${t.name || "Workout"} (${T("copy", "Kopie")})`, items: t.items.map((it) => ({ ...it })) }; db.templates.push(c); persist(); state.stack.pop(); go("tpl", c.id); toast(T("Copy created", "Kopie erstellt")); break; }
      case "tpl-del": { const t = tplById(arg); if (!t || !arm("tpl-del")) break; db.templates = db.templates.filter((x) => x !== t); persist(); state.stack.pop(); render(); toast(T("Workout deleted", "Workout gelöscht"), { label: T("Undo", "Rückgängig"), fn: () => { db.templates.push(t); persist(); render(); } }); break; }
      /* nutrition */
      case "food-day": { const d = addDays(foodDay(), +arg); state.foodDay = d >= todayISO() ? null : d; render(); break; }
      case "meal-new": openMeal(null); break;
      case "meal": openMeal(arg); break;
      case "meal-type": if (mealDraft) { mealDraft.type = arg; document.querySelectorAll('[data-action="meal-type"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.arg === arg))); } break;
      case "meal-save": saveMeal(); break;
      case "meal-del": {
        if (!mealDraft || !arm("meal-del")) break;
        if (mealDraft.mode === "tpl") {
          const t = tplById2(mealDraft.id); db.mealTpls = db.mealTpls.filter((x) => x.id !== mealDraft.id); persist(); mealDraft = null; state.stack.pop(); render();
          if (t) toast(T(`“${t.name}” deleted – logged meals stay`, `„${t.name}“ gelöscht – eingetragene Mahlzeiten bleiben`), { label: T("Undo", "Rückgängig"), fn: () => { db.mealTpls.push(t); persist(); render(); } });
          break;
        }
        const m = db.meals.find((x) => x.id === mealDraft.id); db.meals = db.meals.filter((x) => x.id !== mealDraft.id); persist(); mealDraft = null; state.stack.pop(); render(); if (m) toast(T("Meal deleted", "Mahlzeit gelöscht"), { label: T("Undo", "Rückgängig"), fn: () => { db.meals.push(m); persist(); render(); } }); break;
      }
      case "meal-tpl": saveDraftAsTpl(); break;
      case "mi-pick": openFoodPick(arg); break;
      case "mi-new": { const r = mealDraft && pendParse()[+String(arg).slice(1)]; if (r) openFood(null, { ret: { pend: r.key }, name: r.name || r.raw }); break; }
      case "mi-step": { const [k, dir] = String(arg).split(":"), i = itemIdx(k); if (i == null) break; touchItem(stepItem(mealDraft.items[i], +dir)); refreshMeal(); break; }
      case "mi-del": { const i = itemIdx(arg); if (i != null) removeItem(i); break; }
      case "m-fx": setFx(+arg); break;
      case "mi-sug": { const [k, id] = String(arg).split(":"), r = pendParse()[+k.slice(1)]; if (r && mealDraft && FOOD_BY.get(id)) { mealDraft.ov[r.key] = id; refreshMeal(); } break; }
      case "mt-add": logTpl(arg); break;
      case "mt-use": openTplMeal(arg, true); break;
      case "mt-edit": openTplMeal(arg, false); break;
      case "mt-new": newTplMeal(); break;
      case "off-search": runOff(arg); break;
      case "scan": openScan(arg); break;
      case "goals": selectTab("more", true); requestAnimationFrame(() => { const el = $("goalsCard"); if (el) el.scrollIntoView({ block: "start" }); }); break;
      case "scan-meal": openMeal(null); openScan("meal"); break;
      case "off-pick": {
        const x = offState && offState.list[+arg]; if (!x) break;
        const ctx = offState.ctx === "pick" ? fpick : null;
        closeSheets(); openFood(null, { off: x, ret: ctx });
        break;
      }
      case "meal-again": {
        const m = db.meals.find((x) => x.id === arg); if (!m) break;
        const c = { ...m, id: newId(), date: foodDay(), time: foodDay() === todayISO() ? nowTime() : m.time || "", type: m.type || guessMealType(), items: m.items.map((it) => calcItem({ ...it })) }; delete c.example; delete c.text; delete c.ov;
        db.meals.push(c); persist(); render(); toast(T(`Added · ${enTxt(sumMacros(c.items))}`, `Hinzugefügt · ${enTxt(sumMacros(c.items))}`), { label: T("Undo", "Rückgängig"), fn: () => { db.meals = db.meals.filter((x) => x.id !== c.id); persist(); render(); } });
        break;
      }
      case "food-new": openFood(null); break;
      case "food-new-meal": if (mealDraft) openFood(null, { ret: { add: true } }); break;
      case "food-open": { const f = FOOD_BY.get(arg); if (f && f.own) openFood(arg); else if (f) openFood(null, { base: f }); break; }
      case "f-metric": state.fMetric = arg; render(); break;
      case "f-range": state.fRange = arg; render(); break;
      case "fpick-choose": chooseFood(arg); break;
      /* reports */
      case "rep-list": markRep("repNoted", newReports("repNoted")); if (arg) state.repType = arg; state.progSeg = "reports"; openIn("prog"); break;
      case "rep-new": {
        const nr = newReports("repNoted"); markRep("repNoted", nr); state.progSeg = "reports";
        if (nr.length === 1) { markRep("repSeen", nr); openIn("prog", "report", nr[0].id); } else { state.repType = nr.length ? nr[nr.length - 1].type : state.repType; openIn("prog"); }
        break;
      }
      case "rep-type": state.repType = arg; state.repMore = false; render(); break;
      case "rep-focus": { state.repFocus = arg; lsSet(REP_FOCUS_KEY, arg); const rv = state.stack[state.stack.length - 1].v === "report"; render(); if (rv) window.scrollTo(0, 0); break; }   // 2.2
      case "rep-more": state.repMore = !state.repMore; render(); break;
      case "rcal-day": calDay(a, arg); break;   // 2.3 · tap a day in the report calendar
      case "rcal-close": { const cal = a.closest(".cal"); if (cal) calDay(cal.querySelector(".cal-d.sel"), null); break; }
      case "rep-custom-open": state.repCustomOpen = !state.repCustomOpen; render(); break;
      case "rep-cmp": state.repCmp = arg; render(); break;
      case "rep-metric": state.repMetric = arg; render(); break;
      case "rep-open": { const p = periodFromId(arg); if (!p) break; if (p.type !== "c") { markRep("repSeen", [p]); markRep("repNoted", [p]); } go("report", p.id); break; }
      case "rep-go": { const top = state.stack[state.stack.length - 1], p = periodFromId(arg); if (!p || p.from > todayISO()) break; if (p.type !== "c") markRep("repSeen", [p]); top.p = p.id; render(); window.scrollTo(0, 0); break; }
      case "rep-long": state.repLong = arg === "1"; lsSet(REP_LONG_KEY, state.repLong ? "1" : "0"); { const y0 = window.scrollY; render(); window.scrollTo(0, y0); } break;
      case "pdf-theme": state.pdfTheme = arg === "dark" ? "dark" : "light"; lsSet(PDF_THEME_KEY, state.pdfTheme); document.querySelectorAll('[data-action="pdf-theme"]').forEach((b2) => b2.setAttribute("aria-pressed", String(b2.dataset.arg === state.pdfTheme))); break;
      case "rep-pdf": repPdf(arg); break;
      case "st-pdf": { const t = document.querySelector("#view .sc-pdf"); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); break; }
      case "rep-custom": { const f = $("repFrom"), t = $("repTo"); if (!f || !t || !f.value || !t.value) { toast(T("Pick both dates", "Beide Daten wählen")); break; } const p = mkCustom(f.value, minIso(t.value, todayISO())); state.repCustom = { from: p.from, to: p.to }; go("report", p.id); break; }
      case "rep-preset": { const n = +arg, t = todayISO(), from = n ? addDays(t, -(n - 1)) : `${t.slice(0, 4)}-01-01`; state.repCustom = { from, to: t }; go("report", mkCustom(from, t).id); break; }
      case "rep-step": {
        const top = state.stack[state.stack.length - 1], p = periodFromId(top.p); if (!p) break;
        const q = periodShift(p, +arg); if (q.from > todayISO()) break;
        markRep("repSeen", [q]); top.p = q.id; render(); window.scrollTo(0, 0); break;
      }
      /* data */
      case "export-json": exportJson(); break;
      case "kgoal-mode": { db.settings.kGoal = { ...(db.settings.kGoal || {}), mode: arg || null }; persist(); render(); break; }
      case "kgoal-pace": { db.settings.kGoal = { ...(db.settings.kGoal || {}), pace: +arg }; persist(); render(); break; }
      case "kgoal-take": { const v = +arg; if (v >= 1200 && v <= 5000) { db.settings.goals = { ...db.settings.goals, kcal: v }; db.settings.kGoal = { ...(db.settings.kGoal || {}), asked: todayISO() }; persist(); render(); toast(T(`Calorie goal: ${nf0.format(v)} kcal`, `Kalorienziel: ${nf0.format(v)} kcal`)); } break; }
      case "kgoal-later": { db.settings.kGoal = { ...(db.settings.kGoal || {}), asked: todayISO() }; persist(); render(); break; }
      case "day-done": { const dd = { ...(db.settings.dayDone || {}) }; if (dd[arg]) delete dd[arg]; else dd[arg] = true; db.settings.dayDone = dd; persist(); render(); haptic("light"); break; }
      case "yday-copy": {
        const d = foodDay(), L = db.meals.filter((m) => m.date === addDays(d, -1) && (arg === "all" || m.type === arg)); if (!L.length) break;
        const add = L.map((m) => { const c = { ...m, id: newId() + Math.random().toString(36).slice(2, 6), date: d, items: m.items.map((it) => calcItem({ ...it })) }; delete c.example; delete c.tpl; return c; });
        db.meals = db.meals.concat(add); persist(); render();
        toast(T(`${pl(add.length, "meal")} taken over – tap one to change amounts`, `${pl(add.length, "meal")} übernommen – antippen, um Mengen zu ändern`), { label: T("Undo", "Rückgängig"), fn: () => { const ids = new Set(add.map((m) => m.id)); db.meals = db.meals.filter((m) => !ids.has(m.id)); persist(); render(); } });
        break; }
      case "meal-quickkcal": {
        const nm = ($("qkName").value || "").trim().slice(0, 60), kIn = $("qkKcal"), kc = kIn ? parseNum(kIn.value) || 0 : 0, pr = parseNum($("qkP").value) || 0;
        if (kIn ? !(kc > 0) || kc > 10000 || pr < 0 || pr > 500 : !(pr > 0) || pr > 500) { toast(kIn ? T("Enter the calories (and protein if you know it)", "Kalorien eintragen (und Eiweiß, falls bekannt)") : T("Enter the protein", "Eiweiß eintragen")); break; }
        // a portion with fixed values: 1 portion = 100 "g", so amounts and the portion factor still work
        mealDraft.items.push(calcItem({ id: "quick", n: nm || T("Eaten out", "Auswärts gegessen"), qty: 1, unit: "portion", w: 100, g: 100, b: [kc, pr, 0, 0], q0: 1 / (mealDraft.fx || 1), src: "own" }));
        $("qkName").value = ""; if (kIn) kIn.value = ""; $("qkP").value = ""; refreshMeal(); render(); toast(T("Added", "Hinzugefügt")); break; }
      case "xm-step": { const c = state.xm, id = c && xmId(c); if (!id) break; const x = exOf(id), cur = stepOf(x), nx = STEPS[(STEPS.indexOf(cur) + 1) % STEPS.length];
        db.settings.exStep = { ...(db.settings.exStep || {}), [id]: nx }; persist(); render();
        const t1 = a.querySelector(".t1"); if (t1) t1.textContent = T(`Weight step: ${kg(nx)}`, `Gewichtsschritt: ${kg(nx)}`); break; }
      case "undo-import": undoReplace(); break;
      case "export-csv": exportCsv(arg || "train"); break;
      case "more-sub": go("settings", arg); break;
      case "week-goal": { const n = +arg; if (n >= 1 && n <= 7) { setWeekGoal(n); persist(); render(); haptic("light"); } break; }
      case "unit-w": case "unit-d": {
        if (draft && !draft.editOf) { toast(T("Finish the running workout first", "Beende zuerst das laufende Training")); break; }
        const u = { ...(db.settings.units || { w: "kg", d: "km" }) }; if (act === "unit-w" && ["kg", "lb"].includes(arg)) u.w = arg; if (act === "unit-d" && ["km", "mi"].includes(arg)) u.d = arg;
        db.settings.units = u; persist(); ver++; render(); break; }
      case "onb-open": openOnboarding(true); break;
      case "dev-test": devTest(arg); break;
      case "wipe": askWipe(); break;
      case "import-undo": importUndo(); break;
      case "examples": loadExamples(); break;
      case "clear-examples": if (arm("clear-ex")) clearExamples(); break;
      /* full screen chart */
      case "chart-full": openFull(arg); break;
      case "full-close": closeFull(); break;
      case "full-play": if (sim.playing) simPause(); else simPlay(); break;
      case "full-speed": sim.speed = +arg; document.querySelectorAll('[data-action="full-speed"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.arg === arg))); break;
    }
  });
  $("fab").addEventListener("click", () => { const f = fabOf(state.stack[state.stack.length - 1]); if (f) f[1](); });
  document.querySelectorAll("#tabbar [data-tab]").forEach((b) => b.addEventListener("click", () => { haptic("select"); closeSheets(); selectTab(b.dataset.tab); }));
  /* leave a changed workout / meal */
  $("leaveSave").addEventListener("click", () => { const top = state.stack[state.stack.length - 1]; closeSheets(); if (top.v === "meal") saveMeal(); else finishDraft(); });
  $("leaveDiscard").addEventListener("click", () => { closeSheets(); goBack(true); });
  /* body weight */
  document.querySelectorAll("[data-wstep]").forEach((b) => b.addEventListener("click", () => { const el = $("wKg"), v = parseNum(el.value) || (lastWeight() ? dispW(lastWeight().kg) : dispW(75)); el.value = fmtIn(Math.round((v + +b.dataset.wstep) * 10) / 10); }));
  $("noteForm").addEventListener("submit", (ev) => { ev.preventDefault(); saveNote($("noteText").value); });
  $("noteDel").addEventListener("click", () => saveNote(""));
  $("plateKg").addEventListener("input", drawPlates);
  $("plateForm").addEventListener("click", (ev) => {
    const st = ev.target.closest("[data-pstep]"), br = ev.target.closest("[data-bar]");
    if (st) { const v = Math.max(0, (parseNum($("plateKg").value) || 0) + +st.dataset.pstep); $("plateKg").value = fmtIn(v); drawPlates(); }
    if (br) { document.querySelectorAll("#plateBar [data-bar]").forEach((b) => b.setAttribute("aria-pressed", String(b === br))); if (uW() === "lb") db.settings.barLb = +br.dataset.bar; else db.settings.bar = +br.dataset.bar; persist(); drawPlates(); }
  });
  $("wForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const v = fromW(parseNum($("wKg").value) || 0), d = $("wDate").value || todayISO();
    if (!(v > 20 && v < 400)) { $("wErr").textContent = T(`Enter your weight in ${uW()}, e.g. ${uW() === "lb" ? "181.6" : "82.4"}`, `Gewicht in ${uW()} eintragen, z. B. ${uW() === "lb" ? "181,6" : "82,4"}`); return; }
    if (d > todayISO()) { $("wErr").textContent = T("That date is in the future.", "Das Datum liegt in der Zukunft."); return; }
    if (wEditing && wEditing !== d) db.weights = db.weights.filter((w) => w.date !== wEditing);
    const prev = curWeight(); saveWeight(d, v); closeSheets(); render();
    const now = curWeight(), dd = prev != null ? now - prev : 0;
    toast(T(`${nf1.format(v)} kg saved${prev != null ? ` · Ø 7 days ${nf1.format(now)} kg` : ""}`, `${nf1.format(v)} kg gespeichert${prev != null ? ` · Ø 7 Tage ${nf1.format(now)} kg` : ""}`));
  });
  $("wDelete").addEventListener("click", () => {
    const b = $("wDelete"), d = wEditing; if (!d) return;
    if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = T("Really delete?", "Wirklich löschen?"); return; }
    const w = weightOn(d); db.weights = db.weights.filter((x) => x.date !== d); persist(); closeSheets(); render();
    toast(T("Entry deleted", "Eintrag gelöscht"), { label: T("Undo", "Rückgängig"), fn: () => { if (w) saveWeight(w.date, w.kg); render(); } });
  });
  $("backdrop").addEventListener("click", () => closeSheetsAnimated());

  function toggleDone(i, j) {
    const e = draft && draft.ex[i], s = e && e.sets[j]; if (!s) return;
    unlockAudio();
    if (s.done) { s.done = false; saveDraft(); rerenderCard(i); return; }
    const x = exOf(e.id), ph = placeholders(e, x, lastFor(e.id, draft, e.lv))[j];
    if (x.kind === "time") {
      const tv = s.t !== "" ? s.t : ph.t;
      if (!(parseNum(tv) > 0)) { toast(T("Enter the seconds", "Zeit in Sekunden eintragen")); focusSet(i, j, "t"); return; }
      s.t = tv;
    } else {
      const rv = s.r !== "" ? s.r : ph.r, wv = s.w !== "" ? s.w : ph.w;
      if (!(parseNum(rv) > 0)) { toast(T("Enter the reps", "Wiederholungen eintragen")); focusSet(i, j, "r"); return; }
      if (x.kind === "kg" && parseNum(wv) == null) { toast(T("Enter the weight", "Gewicht eintragen")); focusSet(i, j, "w"); return; }
      s.r = rv; s.w = wv;
    }
    s.done = true; draft.last = Date.now();
    if (!s.wu && e.sets.some((q) => q.wu && q.sug && !q.done)) e.sets = e.sets.filter((q) => !(q.wu && q.sug && !q.done));   // 2.1 · you've started for real: untouched warm-up suggestions go
    if (!s.wu && e.t0 == null && !draft.editOf && draft.start) e.t0 = Math.max(0, Math.round((Date.now() - draft.start) / 1000));   // real order of the exercises
    if (!s.wu) {
      const { t, b } = bestBefore(e.id, x.kind, draft, e.lv);
      const v = t === "e1rm" ? e1rmOf(fromW(parseNum(s.w) || 0), parseNum(s.r) || 0) : t === "reps" ? parseNum(s.r) || 0 : parseNum(s.t) || 0;
      if (!s.drop && b > 0 && v > Math.max(b, e.prBest || 0) + 1e-9) { e.prBest = v; haptic("success"); toast(`${T("New record", "Neuer Rekord")}: ${exName(x)} – ${t === "e1rm" ? `e1RM ${kg(Math.round(v * 2) / 2)}` : t === "reps" ? pl(v, "rep") : secTxt(v)}`); }
      const ss = ssInfo(draft.ex, i);
      if (ss && !ss.last) {   // superset: straight on to the next exercise, the rest comes after the last one
        stopRest();
        const nx = draft.ex[ss.next];
        toast(T(`Superset – now ${exName(exOf(nx.id))}`, `Supersatz – jetzt ${exName(exOf(nx.id))}`));
        setTimeout(() => { const c = document.querySelector(`.excard[data-ex="${ss.next}"]`); if (c) c.scrollIntoView({ block: "start", behavior: "smooth" }); }, 120);
      } else startRest(restFor(e));
    }
    try { navigator.vibrate && navigator.vibrate(12); } catch { /* ignore */ }
    saveDraft();
    // 2.0 · focus view: the open exercise (or superset) is done → the next one opens
    if (focusOn() && draft.ex.length > 1) {
      const grp = draft.ex.map((q, k) => k).filter((k) => k === i || (e.ss && draft.ex[k].ss === e.ss));
      if (grp.every((k) => draft.ex[k].sets.every((q) => q.done))) {
        state.liveOpen = null; render();
        const nx = liveOpenIdx(draft); if (nx >= 0) setTimeout(() => { const c = document.querySelector(`.excard[data-ex="${nx}"]`); if (c) c.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, 80);
        return;
      }
    }
    rerenderCard(i);
  }
  function focusSet(i, j, f) { setTimeout(() => { const el = $(`s-${i}-${j}-${f}`); if (el) el.focus(); }, 30); }

  document.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.classList.contains("sin") && draft) {
      const e = draft.ex[+t.dataset.i], s = e && e.sets[+t.dataset.j];
      if (s) { const neg = t.dataset.f === "w" && exOf(e.id).kind === "bw"; s[t.dataset.f] = neg ? t.value.replace(/[^\d.,-]/g, "").replace(/(?!^)-/g, "") : t.value.replace(/[^\d.,]/g, ""); if (s[t.dataset.f] !== t.value) t.value = s[t.dataset.f]; queueDraftSave(); if (s.done) updateLiveMeta(); }
      return;
    }
    if (draft && t.id === "liveName") { t.value = t.value.replace(/\n/g, " "); draft.name = t.value; growTitle(t); queueDraftSave(); return; }
    if (draft && t.id === "liveNote") { draft.note = t.value; queueDraftSave(); return; }
    if (draft && t.id === "liveDur") { draft.dur = t.value.replace(/[^\d]/g, ""); queueDraftSave(); return; }
    if (t.id === "tplName") { const tp = tplById(state.stack[state.stack.length - 1].p); if (tp) { tp.name = t.value; queuePersist(); } return; }
    if (t.classList.contains("repin")) { const tp = tplById(state.stack[state.stack.length - 1].p), it = tp && tp.items[+t.dataset.i]; if (it) { it.reps = t.value.replace(/-/g, "–"); queuePersist(); } return; }
    if (t.id === "pickQ" && state.pick) { state.pick.q = t.value; renderPick(); return; }
    if (t.id === "exQ") { state.exQ = t.value; render(); return; }
    if (t.id === "foodQ") { state.foodQ = t.value; render(); return; }
    if (t.id === "mealText" && mealDraft) { mealDraft.text = t.value; refreshMeal(); return; }
    if (t.id === "mealName" && mealDraft) { mealDraft.name = t.value; return; }
    if (t.id === "mFxIn" && mealDraft) { typeFx(parseNum(t.value)); return; }
    if (t.classList.contains("iqty") && mealDraft) {
      const k = t.dataset.k, i = k && k[0] === "c" ? +k.slice(1) : null, it = i != null ? mealDraft.items[i] : null, v = parseNum(t.value);
      if (it && v != null && v >= 0 && v < 100000) { touchItem(setItemQty(it, v)); refreshItemRow(k, it); }
      return;
    }
    if (t.id === "fpickQ") { renderFoodPick(); return; }
    if (t.closest && t.closest("#actForm")) updateActPreview();
    if (t.id === "foodKj") { const kj = parseNum(t.value), kc = $("foodKcal"); if (kc.value === "" || kcalAuto) { kc.value = kj > 0 ? fmtIn(Math.round(kj / 4.184)) : ""; kcalAuto = kj > 0; } }
    if (t.id === "foodKcal") kcalAuto = false;
    if (t.closest && t.closest("#foodForm")) updateFoodPreview();
  });
  document.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.id === "importFile") { importBackup(t); return; }
    if (t.id === "openModeSel") { try { localStorage.setItem(OPEN_KEY, t.value); } catch { /* ignore */ } toast(T("Saved", "Gespeichert")); return; }
    if (t.id === "restSel") { db.settings.rest = +t.value; persist(); toast(+t.value ? `${T("Rest", "Pause")}: ${clock(+t.value)} min` : T("Rest timer off", "Pausen-Timer aus")); return; }
    if (t.id === "soundChk") { db.settings.sound = t.checked; persist(); if (t.checked) { unlockAudio(); beep(); } return; }
    if (t.id === "hideKcalChk") { db.settings.hideKcal = t.checked; persist(); render(); return; }
    if (t.id === "focusChk") { db.settings.focus = t.checked; state.liveOpen = null; persist(); return; }
    if (t.id === "wakeChk") { db.settings.wake = t.checked; persist(); wakeSync(); return; }
    if (t.id === "importOther") { importOther(t); return; }
    if (t.id === "hapChk") { db.settings.haptics = t.checked; persist(); if (t.checked) haptic("medium"); return; }
    if (t.id === "rirChk") { db.settings.rir = t.checked; persist(); toast(t.checked ? T("RIR on – a small field per set", "RIR an – ein kleines Feld pro Satz") : T("RIR off", "RIR aus")); return; }
    if (t.classList.contains("sportchk")) { db.settings.hide = { ...db.settings.hide, [t.dataset.sp]: !t.checked }; persist(); renderTabs(); toast(t.checked ? T(`${areaName(t.dataset.sp)} shown`, `${areaName(t.dataset.sp)} eingeblendet`) : T(`${areaName(t.dataset.sp)} hidden`, `${sportName(t.dataset.sp)} ausgeblendet`)); return; }
    if (t.id === "goalPkg") { const v = parseNum(t.value); if (v > 0.5 && v < 4) { db.settings.goals.pPerKg = Math.round(v * 10) / 10; persist(); render(); toast(T("Goal saved", "Ziel gespeichert")); } return; }
    if (t.id === "goalKcal" || t.id === "goalP") { const v = Math.max(0, Math.round(parseNum(t.value) || 0)); db.settings.goals[t.id === "goalKcal" ? "kcal" : "p"] = v; persist(); toast(T("Goal saved", "Ziel gespeichert")); return; }
    if (draft && t.id === "liveDate") { draft.date = t.value || todayISO(); saveDraft(); render(); return; }
    if (draft && t.id === "liveTime") { draft.time = t.value; saveDraft(); return; }
    if (draft && t.classList.contains("lvsel")) { const e = draft.ex[+t.dataset.i]; if (e) { e.lv = +t.value; e.prBest = 0; saveDraft(); rerenderCard(+t.dataset.i); } return; }
    if (t.classList.contains("tpllv")) { const tp = tplById(state.stack[state.stack.length - 1].p), it = tp && tp.items[+t.dataset.i]; if (it) { it.lv = +t.value; persist(); render(); } return; }
    if (mealDraft && t.id === "mealDate") { mealDraft.date = t.value || todayISO(); return; }
    if (mealDraft && t.classList.contains("iqty")) { const it = mealDraft.items[+String(t.dataset.k).slice(1)]; if (it) t.value = fmtIn(it.qty); return; }
    if (mealDraft && t.id === "mFxIn") { t.value = fmtIn(mealDraft.fx); return; }
    if (mealDraft && t.classList.contains("iunit")) { const i = itemIdx(t.dataset.k); if (i == null) return; const it = mealDraft.items[i]; setItemUnit(it, t.value); touchItem(it); refreshMeal(); return; }
    if (mealDraft && t.id === "mealTime") { mealDraft.time = t.value; return; }
  });
  document.addEventListener("focusin", (ev) => {
    const t = ev.target;
    if (!mealDraft || !t.classList || !t.classList.contains("iqty") || String(t.dataset.k)[0] !== "p") return;
    const i = itemIdx(t.dataset.k); if (i == null) return;
    refreshMeal();
    const el = $("iq-c" + i); if (el) { el.focus(); try { el.select(); } catch { /* ignore */ } }
  });
  document.addEventListener("toggle", (ev) => { if (ev.target.id === "liveMore" && draft) { draft.moreOpen = ev.target.open; } }, true);

  /* ================= 1.7: press and hold an exercise, then drag it up or down =================
     After a short hold all cards fold to their name, the held one follows the finger, the others make room.
     Letting go saves the new order (supersets that fall apart are dissolved). A plain tap still opens the menu. */
  const reo = { timer: 0, on: false, sup: false };
  const reoY = (ev) => (ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.changedTouches && ev.changedTouches[0] ? ev.changedTouches[0].clientY : ev.clientY);
  function reoArm(ev) {
    const head = ev.target.closest && ev.target.closest(".live-view .excard .exhead");
    if (!head || !draft || ev.target.closest(".exbtns") || reo.on || (ev.touches && ev.touches.length > 1)) return;
    const card = head.closest(".excard"), y = reoY(ev), x = ev.touches ? ev.touches[0].clientX : ev.clientX;
    clearTimeout(reo.timer);
    reo.start = { x, y, card };
    reo.timer = setTimeout(() => reoBegin(card, reo.last != null ? reo.last : y), 380);
    reo.last = null;
  }
  function reoBegin(card, y) {
    if (!card.isConnected || !draft) return;
    const view = $("view");
    reo.on = true; reo.sup = true; reo.i = +card.dataset.ex;
    haptic("medium");
    view.classList.add("reorder");
    reo.cards = [...document.querySelectorAll("#view .excard")];
    // bring the held card under the finger (the folded list is much shorter)
    let r = card.getBoundingClientRect();
    window.scrollBy(0, r.top + r.height / 2 - y);
    r = card.getBoundingClientRect();
    reo.base = y - (r.top + r.height / 2);
    reo.y0 = y; reo.sy0 = window.scrollY; reo.y = y;
    reo.mid = reo.cards.map((c) => { const q = c.getBoundingClientRect(); return q.top + q.height / 2 + window.scrollY; });
    reo.h = r.height; reo.step = reo.cards.length > 1 ? Math.abs(reo.mid[1] - reo.mid[0]) : r.height + 12;
    reo.target = reo.i;
    card.classList.add("lift");
    reoMove(y);
    reoAuto();
  }
  function reoMove(y) {
    reo.y = y;
    const off = reo.base + (y - reo.y0) + (window.scrollY - reo.sy0), cy = reo.mid[reo.i] + off;
    reo.cards[reo.i].style.transform = `translateY(${off.toFixed(1)}px)`;
    let t = 0; reo.mid.forEach((m, j) => { if (j !== reo.i && m < cy) t++; });
    reo.target = t;
    reo.cards.forEach((c, j) => { if (j === reo.i) return; const sh = reo.i < j && j <= t ? -reo.step : t <= j && j < reo.i ? reo.step : 0; c.style.transform = sh ? `translateY(${sh}px)` : ""; });
  }
  function reoAuto() {
    if (!reo.on) return;
    const vh = window.innerHeight, edge = 70, v = reo.y < edge ? -Math.ceil((edge - reo.y) / 6) : reo.y > vh - edge ? Math.ceil((reo.y - (vh - edge)) / 6) : 0;
    if (v) { window.scrollBy(0, v); reoMove(reo.y); }
    reo.raf = requestAnimationFrame(reoAuto);
  }
  function reoEnd(cancel) {
    clearTimeout(reo.timer);
    if (!reo.on) return;
    reo.on = false; cancelAnimationFrame(reo.raf);
    const from = reo.i, to = reo.target, L = draft && draft.ex;
    $("view").classList.remove("reorder");
    if (!cancel && L && to !== from && L[from]) {
      const [x] = L.splice(from, 1); L.splice(to, 0, x); fixSS(L);
      state.armed = null; state.rirOpen = null; saveDraft();
      toast(T(`Moved to place ${to + 1}`, `Verschoben auf Platz ${to + 1}`));
    }
    render();
    if (!cancel && to !== from) requestAnimationFrame(() => { const el = document.querySelector(`.excard[data-ex="${to}"]`); if (el) el.scrollIntoView({ block: "center" }); });
    setTimeout(() => { reo.sup = false; }, 450);
  }
  document.addEventListener("touchstart", reoArm, { passive: true });
  document.addEventListener("touchmove", (ev) => {
    if (reo.on) { ev.preventDefault(); reoMove(reoY(ev)); return; }
    if (reo.start) { const t = ev.touches[0]; if (Math.hypot(t.clientX - reo.start.x, t.clientY - reo.start.y) > 9) { clearTimeout(reo.timer); reo.start = null; } }
  }, { passive: false });
  document.addEventListener("touchend", () => { reo.start = null; reoEnd(false); });
  document.addEventListener("touchcancel", () => { reo.start = null; reoEnd(true); });
  // mouse (desktop): the same with a held button
  document.addEventListener("mousedown", (ev) => { if (ev.button === 0 && !("ontouchstart" in window && ev.sourceCapabilities && ev.sourceCapabilities.firesTouchEvents)) reoArm(ev); });
  document.addEventListener("mousemove", (ev) => { if (reo.on) reoMove(ev.clientY); else if (reo.start && Math.hypot(ev.clientX - reo.start.x, ev.clientY - reo.start.y) > 9) { clearTimeout(reo.timer); reo.start = null; } });
  document.addEventListener("mouseup", () => { reo.start = null; reoEnd(false); });
  // the tap that ends a drag must not open the exercise menu
  document.addEventListener("click", (ev) => { if (reo.sup || reo.on) { ev.preventDefault(); ev.stopPropagation(); } }, true);
  document.addEventListener("contextmenu", (ev) => { if (ev.target.closest && ev.target.closest(".live-view .exhead")) ev.preventDefault(); });

  /* ================= Sheets ================= */
  const SHEETS = ["startSheet", "pickSheet", "exSheet", "xmSheet", "actSheet", "foodSheet", "fpickSheet", "leaveSheet", "wSheet", "restSheet", "noteSheet", "plateSheet", "askSheet", "planSheet"];
  let sheetTok = 0;
  function showSheet(id) { sheetTok++; const b = $("backdrop"), el = $(id); b.style.opacity = ""; b.style.transition = ""; b.hidden = false; SHEETS.forEach((k) => { if (k !== id) $(k).hidden = true; }); el.style.transform = ""; el.style.transition = ""; el.style.animation = ""; el.hidden = false; el.scrollTop = 0; }
  function sheetOpen() { return SHEETS.map((id) => $(id)).find((el) => el && !el.hidden) || null; }
  function dismissSheet(sh, fromY) {
    const b = $("backdrop"), H = sh.offsetHeight || window.innerHeight;
    if (document.activeElement && sh.contains(document.activeElement)) document.activeElement.blur();
    sh.style.animation = "none"; sh.style.transition = "none"; sh.style.transform = `translateY(${fromY || 0}px)`;
    void sh.offsetHeight;
    sh.style.transition = "transform .24s cubic-bezier(.2,.7,.3,1)"; sh.style.transform = `translateY(${H + 24}px)`;
    b.style.transition = "opacity .24s ease-out"; b.style.opacity = "0";
    const tok = ++sheetTok;
    setTimeout(() => { if (tok === sheetTok) closeSheets(); }, 240);
  }
  function closeSheetsAnimated() { const sh = sheetOpen(); if (sh) dismissSheet(sh, 0); else closeSheets(); }
  function closeSheets() {
    SHEETS.forEach((id) => { const el = $(id); el.style.transform = ""; el.style.transition = ""; el.style.animation = ""; el.classList.remove("dragging"); el.hidden = true; });
    $("backdrop").style.opacity = ""; $("backdrop").style.transition = ""; $("backdrop").hidden = true;
    state.pick = null; state.xm = null; actEditing = null; exEditing = null; foodEditing = null; foodOff = null; fpick = null;
  }

  /* 1.9.1 · a small question sheet: title, body, buttons [{ label, cls, fn }] */
  function ask(title, html, buttons) {
    $("askTitle").textContent = title; $("askBody").innerHTML = unitize(html);
    const box = $("askBtns"); box.textContent = "";
    for (const bt of buttons) { const el = document.createElement("button"); el.type = "button"; el.className = "btn" + (bt.cls ? " " + bt.cls : ""); el.textContent = bt.label; el.addEventListener("click", () => { const f = bt.fn; closeSheetsAnimated(); if (f) f(); }); box.appendChild(el); }
    showSheet("askSheet");
  }

  /* ---------- Note per exercise (db.settings.exNotes[id]) ---------- */
  let noteFor = null;
  function openNote(id) {
    noteFor = id; const cur = (db.settings.exNotes || {})[id] || "";
    $("noteTitle").textContent = T("Note", "Notiz");
    $("noteSub").textContent = exName(exOf(id));
    $("noteText").value = cur; $("noteDel").hidden = !cur;
    showSheet("noteSheet");
    setTimeout(() => $("noteText").focus(), 60);
  }
  function saveNote(text) {
    if (!noteFor) return;
    const v = String(text || "").trim().slice(0, 200), notes = { ...(db.settings.exNotes || {}) };
    if (v) notes[noteFor] = v; else delete notes[noteFor];
    db.settings.exNotes = notes; persist();
    noteFor = null; closeSheetsAnimated(); render();
    toast(v ? T("Note saved", "Notiz gespeichert") : T("Note removed", "Notiz gelöscht"));
  }

  /* ---------- Plate calculator: plates per side for a target weight ---------- */
  const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25], PLATES_LB = [45, 35, 25, 10, 5, 2.5];
  let PLATES = PLATES_KG;
  const PLATE_COL = { 45: "#3E7BFA", 35: "#F2D830", 25: "#E5484D", 20: "#3E7BFA", 15: "#F2D830", 10: "#30D97F", 5: "#F4F4F5", 2.5: "#71717A", 1.25: "#A1A1AA" };   /* real plate colours (IWF) */
  function platesFor(target, bar) {
    PLATES = uW() === "lb" ? PLATES_LB : PLATES_KG;
    let side = (target - bar) / 2; const out = [];
    if (!(side > 0)) return { out, rest: side < 0 ? side : 0 };
    for (const p of PLATES) { while (side >= p - 1e-9) { out.push(p); side -= p; } }
    return { out, rest: Math.round(side * 1000) / 1000 };
  }
  /* weight of the set you're on: first open set (typed or suggested), else the last one */
  function plateStart(c) {
    const L = xmList(c), e = L && L[c.i]; if (!e) return 0;
    if (c.w !== "d") return 0;
    const ph = placeholders(e, exOf(e.id), lastFor(e.id, draft, e.lv));
    const k = e.sets.findIndex((q) => !q.done && !q.wu), j = k >= 0 ? k : e.sets.length - 1;
    if (j < 0) return 0;
    return parseNum(e.sets[j].w !== "" ? e.sets[j].w : (ph[j] && ph[j].w) || "") || 0;
  }
  function openPlates(w) {
    const lb = uW() === "lb", bars = lb ? [45, 35, 15, 0] : [20, 15, 10, 0];
    document.querySelectorAll("#plateBar [data-bar]").forEach((b, k) => { b.dataset.bar = bars[k]; b.textContent = bars[k] ? `${bars[k]} ${uW()}` : T("No bar", "Ohne"); });
    const bar = bars.includes(+(lb ? db.settings.barLb : db.settings.bar)) ? +(lb ? db.settings.barLb : db.settings.bar) : bars[0];
    $("plateKg").value = w ? fmtIn(w) : "";
    document.querySelectorAll("#plateBar [data-bar]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.bar === bar)));
    drawPlates(); showSheet("plateSheet");
  }
  function drawPlates() {
    const target = parseNum($("plateKg").value) || 0, btn = document.querySelector("#plateBar [aria-pressed=true]"), bar = btn ? +btn.dataset.bar : 20;
    const out = $("plateOut");
    if (!target) { out.innerHTML = `<p class="hint">${esc(T("Enter the weight you want on the bar.", "Gib das Gewicht ein, das auf die Stange soll."))}</p>`; return; }
    if (target < bar) { out.innerHTML = `<p class="hint">${esc(T(`Less than the bar (${bar} ${uW()}).`, `Weniger als die Stange (${bar} ${uW()}).`))}</p>`; return; }
    const { out: ps, rest } = platesFor(target, bar);
    const cnt = []; for (const p of ps) { const l = cnt[cnt.length - 1]; if (l && l.p === p) l.n++; else cnt.push({ p, n: 1 }); }
    const made = bar + 2 * ps.reduce((a, p) => a + p, 0);
    const vis = ps.map((p) => `<i class="pl" style="--h:${Math.round(34 + (p / (uW() === "lb" ? 45 : 25)) * 58)}px;--c:${PLATE_COL[p]}" title="${nf.format(p)} ${uW()}"></i>`).join("");
    out.innerHTML = `<div class="barviz" aria-hidden="true"><span class="sleeve"></span>${vis}<span class="collar"></span></div>
      <p class="pside"><span class="label">${esc(T("Each side", "Pro Seite"))}</span><b>${cnt.length ? cnt.map((x) => `${x.n} × ${esc(nf.format(x.p))}`).join("  ·  ") : esc(T("no plates", "keine Scheiben"))}</b></p>
      ${rest > 0 ? `<p class="hint">${esc(T(`${nf.format(rest)} ${uW()} per side can't be made with these plates – closest: ${nf.format(made)} ${uW()}.`, `${nf.format(rest)} ${uW()} pro Seite gehen mit diesen Scheiben nicht – am nächsten: ${nf.format(made)} ${uW()}.`))}</p>` : `<p class="hint">${esc(T(`${nf.format(bar)} kg bar + ${nf.format((made - bar) / 2)} ${uW()} per side = ${nf.format(made)} ${uW()}`, `${nf.format(bar)} kg Stange + ${nf.format((made - bar) / 2)} ${uW()} pro Seite = ${nf.format(made)} ${uW()}`))}</p>`}`;
  }

  /* ---------- Start chooser ---------- */
  function openStart() {
    if (draft && !draft.editOf) { openLive(); return; }
    const D = derived();
    const lastUse = (t) => { const s = D.desc.find((q) => q.tpl === t.id); return s ? s.date : ""; };
    const tpls = activeTpls(), next = nextTemplate();   // 2.0: your order, the plan up next marked
    $("startList").innerHTML = tpls.map((t) => {
      const lu = lastUse(t);
      return `<button type="button" class="choice${t === next && tpls.length > 1 ? " pri" : ""}" data-action="start-tpl" data-arg="${esc(t.id)}"><b>${esc(t.name || T("Untitled", "Ohne Namen"))}</b><span>${t === next && tpls.length > 1 ? `${esc(T("Up next", "Als Nächstes dran"))} · ` : ""}${esc(t.items.map((it) => exName(exOf(it.ex))).join(", "))}${lu ? ` · ${esc(T("last", "zuletzt"))} ${esc(rel(lu))}` : ""}</span></button>`;
    }).join("") + `<div class="${areaOn("gym") && areaOn("cali") ? "two" : "one"}">${areaOn("gym") || !liftOn() ? `<button type="button" class="choice${tpls.length ? "" : " pri"}" data-action="start-free" data-arg="gym"><b>${esc(T("Free gym", "Freies Gym"))}</b><span>${esc(T("No template", "Ohne Vorlage"))}</span></button>` : ""}${areaOn("cali") ? `<button type="button" class="choice" data-action="start-free" data-arg="cali" style="border-color:${SPORTS.cali.color}55"><b>Calisthenics</b><span>${esc(T("Skills & levels", "Skills & Stufen"))}</span></button>` : ""}</div>`
      + (tpls.length || !liftOn() ? "" : `<button type="button" class="choice" data-action="nav-workouts"><b>${esc(T("Build a workout", "Workout bauen"))}</b><span>${esc(T("Your own plans, e.g. push, pull, legs", "Eigene Pläne anlegen, z. B. Push, Pull, Beine"))}</span></button>`);
    $("startSports").parentElement.querySelector("#startSportsLab").hidden = !OPT_SPORTS.some(sportOn);
    $("startSports").innerHTML = OPT_SPORTS.filter(sportOn).map((k) => `<button type="button" class="mtile" data-action="act-new" data-arg="${k}"><span class="tile-t"><i style="background:${SPORTS[k].color}"></i>${esc(sportName(k))}</span><span class="tile-s">${esc(k === "run" ? T("Distance & time", "Distanz & Zeit") : k === "hyrox" ? T("Training or race", "Training oder Rennen") : k === "fb" ? T("Training or match", "Training oder Spiel") : T("e.g. bike, tennis", "z. B. Rad, Tennis"))}</span></button>`).join("") + (sportOn("hyrox") ? `<button type="button" class="mtile" data-action="hx-setup"><span class="tile-t"><i style="background:${SPORTS.hyrox.color}"></i>${esc(T("Hyrox simulation", "Hyrox-Simulation"))}</span><span class="tile-s">${esc(T("Stopwatch for every part", "Stoppuhr für jeden Abschnitt"))}</span></button>` : "");
    showSheet("startSheet");
  }

  /* ---------- Exercise picker ---------- */
  function openPick(target) {
    const has = derived().byEx.size > 0, swap = String(target).startsWith("swap:"), cur = swap ? xmId(xmCtx(target)) : null;
    const cali = (target === "draft" || swap) && draft && draft.sport === "cali";
    state.pick = { target, sel: [], group: cur ? (exOf(cur).cali && exOf(cur).cali !== "basic" ? "Cali" : exOf(cur).group) : cali ? "Cali" : has ? "Recent" : "All", q: "", swap, cur };
    $("pickQ").value = "";
    $("pickTitle").textContent = swap ? T("Swap exercise", "Übung tauschen") : T("Add exercises", "Übungen hinzufügen");
    $("pickGo").hidden = swap;
    renderPick(true);
    showSheet("pickSheet");
  }
  function renderPick(chips) {
    const P = state.pick; if (!P) return;
    const D = derived(), lastOf = (id) => { const h = D.byEx.get(id); return h ? h[h.length - 1].s.date : ""; };
    const gname = (g) => (g === "Recent" ? T("Recent", "Zuletzt") : g === "All" ? T("All", "Alle") : g === "Cali" ? "Calisthenics" : groupName(g));
    if (chips) {
      const gs = (D.byEx.size ? ["Recent"] : []).concat(["All", "Cali"], GROUPS);
      $("pickGroups").innerHTML = gs.map((g) => `<button type="button" class="fchip" data-action="pick-group" data-arg="${esc(g)}" aria-pressed="${P.group === g}">${GROUP_COLORS[g] ? `<i style="background:${GROUP_COLORS[g]}"></i>` : g === "Cali" ? `<i style="background:${SPORTS.cali.color}"></i>` : ""}${esc(gname(g))}</button>`).join("");
    }
    let xs = [...EX.values()].filter((x) => !x.hidden);
    const q = fold(P.q.trim());
    if (q) xs = xs.filter((x) => fold(x.de).includes(q) || fold(x.en).includes(q) || fold(groupName(x.group)).includes(q));
    else if (P.group === "Recent") xs = xs.filter((x) => lastOf(x.id)).sort((a, b) => lastOf(b.id).localeCompare(lastOf(a.id))).slice(0, 40);
    else if (P.group === "Cali") xs = xs.filter((x) => x.cali).sort((a, b) => CTYPES.findIndex((c) => c[0] === a.cali) - CTYPES.findIndex((c) => c[0] === b.cali));
    else if (P.group !== "All") xs = xs.filter((x) => x.group === P.group);
    if (q || P.group === "All" || GROUPS.includes(P.group)) xs.sort((a, b) => (GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group)) || exName(a).localeCompare(exName(b), LANG));
    $("pickList").innerHTML = xs.map((x) => {
      const k = P.sel.indexOf(x.id), lu = lastOf(x.id);
      if (P.swap) return `<button type="button" class="pickrow${x.id === P.cur ? " cur" : ""}" data-action="pick-swap" data-arg="${esc(x.id)}"${x.id === P.cur ? " disabled" : ""}><span class="checkc${x.id === P.cur ? " on" : ""}" aria-hidden="true">${x.id === P.cur ? "✓" : "⇄"}</span><span class="main"><span class="t1">${esc(exName(x))}${x.id === P.cur ? ` <span class="tag">${esc(T("current", "aktuell"))}</span>` : ""}</span><span class="t2">${esc(groupName(x.group))} · ${esc(kindText(x.kind))}${lu ? ` · ${esc(T("last", "zuletzt"))} ${esc(rel(lu))}` : ""}</span></span>${badgeEx(x)}</button>`;
      return `<button type="button" class="pickrow" data-action="pick-toggle" data-arg="${esc(x.id)}" aria-pressed="${k >= 0}"><span class="checkc${k >= 0 ? " on" : ""}" aria-hidden="true">${k >= 0 ? k + 1 : ""}</span><span class="main"><span class="t1">${esc(exName(x))}</span><span class="t2">${esc(groupName(x.group))} · ${esc(kindText(x.kind))}${hasLv(x) ? ` · ${pl(x.lv.length, "level")}` : ""}${lu ? ` · ${esc(T("last", "zuletzt"))} ${esc(rel(lu))}` : ""}</span></span>${badgeEx(x)}</button>`;
    }).join("") || `<p class="hint" style="padding:14px 0">${esc(T("Nothing found. Add it with “New exercise”.", "Nichts gefunden. Leg sie mit „Neue Übung\" an."))}</p>`;
    $("pickGo").disabled = !P.sel.length;
    $("pickGo").textContent = P.sel.length ? T(`Add ${P.sel.length}`, `${P.sel.length} hinzufügen`) : T("Add", "Hinzufügen");
    if (chips) document.querySelectorAll("#pickGroups .fchip").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.arg === P.group)));
  }
  $("pickForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const P = state.pick; if (!P || !P.sel.length) return;
    if (P.target === "draft" && draft) {
      for (const id of P.sel) {
        const x = exOf(id), lv = hasLv(x) ? Math.max(0, topLevel(id)) : null, last = lastFor(id, draft, lv), n = last ? Math.max(1, last.e.sets.filter((q) => !q.wu).length) : 3;
        draft.ex.push({ id, tr: "", ...(lv != null ? { lv } : {}), sets: Array.from({ length: n }, () => blankSet()) });
      }
      saveDraft();
    } else if (P.target.startsWith("tpl:")) {
      const t = tplById(P.target.slice(4));
      if (t) { for (const id of P.sel) { const x = exOf(id); t.items.push({ ex: id, sets: 3, reps: x.kind === "kg" ? "8–12" : "", ...(hasLv(x) ? { lv: Math.max(0, topLevel(id)) } : {}) }); } persist(); }
    }
    const n = P.sel.length;
    closeSheetsAnimated(); render();
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }), 80);
    toast(T(`${pl(n, "exercise")} added`, `${pl(n, "exercise")} hinzugefügt`));
  });

  /* ---------- Exercise menu: swap, edit, history, move, remove – right from the workout ---------- */
  const xmCtx = (arg) => { const p = String(arg).replace(/^swap:/, "").split(":"); return p[0] === "d" ? { w: "d", i: +p[1] } : { w: "t", t: p[1], i: +p[2] }; };
  function xmList(c) { if (c.w === "d") return draft ? draft.ex : null; const t = tplById(c.t); return t ? t.items : null; }
  function xmId(c) { const L = c && xmList(c), it = L && L[c.i]; return it ? (c.w === "d" ? it.id : it.ex) : null; }
  function openXm(arg) {
    const top = state.stack[state.stack.length - 1], c = String(arg).startsWith("d:") ? xmCtx(arg) : { w: "t", t: top.p, i: +String(arg).split(":")[1] };
    const L = xmList(c), id = xmId(c); if (!id) return;
    state.xm = c;
    const x = exOf(id), e = L[c.i], has = c.w === "d" && e.sets.some((s) => s.done || s.w !== "" || s.r !== "" || s.t !== "");
    const used = (derived().byEx.get(id) || []).length;
    $("xmHead").innerHTML = `${badgeEx(x)}<div class="xmt"><b id="xmTitle">${esc(exName(x))}</b><span class="exmeta"><i style="background:${GROUP_COLORS[x.group] || "#D4D4D8"}"></i>${esc(groupName(x.group))} · ${esc(kindText(x.kind))}${used ? ` · ${esc(pl(used, "workout"))}` : ""}</span></div>`;
    const item = (act, icon, t1, t2, extra, arg) => `<button type="button" class="menuitem${extra || ""}" data-action="${act}"${arg != null ? ` data-arg="${arg}"` : ""}${extra && extra.includes("disabled") ? " disabled" : ""}><span class="mi" aria-hidden="true">${icon}</span><span class="main"><span class="t1">${esc(t1)}</span>${t2 ? `<span class="t2">${esc(t2)}</span>` : ""}</span></button>`;
    $("xmList").innerHTML = unitize("" +
      item("xm-swap", "⇄", T("Swap exercise", "Übung tauschen"), has ? T("Picked the wrong one? Choose another – your entered sets stay.", "Falsche erwischt? Andere wählen – deine eingetragenen Sätze bleiben.") : T("Picked the wrong one? Choose another.", "Falsche erwischt? Einfach eine andere wählen."))
      + item("xm-edit", "✎", T("Edit exercise", "Übung bearbeiten"), x.base || used ? T("Name and muscle group", "Name und Muskelgruppe") : T("Name, muscle group and how it's measured", "Name, Muskelgruppe und Messart"))
      + item("xm-hist", "↗", T("History & records", "Verlauf & Rekorde"), used ? T("Chart of all your workouts", "Grafik über alle Trainings") : T("No data yet", "Noch keine Daten"))
      + item("xm-note", "✐", T("Note", "Notiz"), (db.settings.exNotes || {})[id] || T("e.g. seat level 4, close grip", "z. B. Sitz Stufe 4, enger Griff"))
      + (x.kind === "kg" ? item("xm-step", "±", T(`Weight step: ${kg(stepOf(x))}`, `Gewichtsschritt: ${kg(stepOf(x))}`), T("For the suggestions – tap to change (0.5 · 1 · 1.25 · 2 · 2.5 · 5 kg)", "Für die Vorschläge – antippen zum Ändern (0,5 · 1 · 1,25 · 2 · 2,5 · 5 kg)")) : "")
      + (x.kind === "kg" && c.w === "d" && L[c.i].sets.some((q) => !q.done && !q.wu) ? item("xm-warm", "△", T("Add warm-up sets", "Aufwärmsätze einfügen"), T("Easy steps up to your working weight", "In leichten Schritten bis zum Arbeitsgewicht")) : "")
      + (x.kind === "kg" ? item("xm-plates", "◎", T("Plate calculator", "Scheiben berechnen"), T("Which plates on each side?", "Welche Scheiben pro Seite?")) : "")
      + (c.i < L.length - 1 || (L[c.i] && L[c.i].ss) ? item("xm-ss", "⇅", L[c.i].ss ? T("Remove from superset", "Aus dem Supersatz lösen") : T("Superset with next exercise", "Supersatz mit nächster Übung"), L[c.i].ss ? T("Rest again after each set", "Wieder Pause nach jedem Satz") : T(`With ${exName(exOf(c.w === "d" ? L[c.i + 1].id : L[c.i + 1].ex))} – rest only after the second`, `Mit ${exName(exOf(c.w === "d" ? L[c.i + 1].id : L[c.i + 1].ex))} – Pause erst nach der zweiten`)) : "")
      + `<div class="two">${item("xm-move", "↑", T("Move up", "Nach oben"), "", c.i === 0 ? " half disabled" : " half", -1)}${item("xm-move", "↓", T("Move down", "Nach unten"), "", c.i === L.length - 1 ? " half disabled" : " half", 1)}</div>`
      + `<button type="button" class="menuitem danger" data-action="xm-del" data-has="${has ? 1 : 0}"><span class="mi" aria-hidden="true">✕</span><span class="main"><span class="t1">${esc(c.w === "d" ? T("Remove from workout", "Aus dem Training entfernen") : T("Remove from plan", "Aus dem Workout entfernen"))}</span>${has ? `<span class="t2">${esc(T("Entered sets are lost", "Eingetragene Sätze gehen verloren"))}</span>` : ""}</span></button>`);
    showSheet("xmSheet");
  }
  function xmMove(dir) {
    const c = state.xm, L = c && xmList(c); if (!L) return;
    const k = c.i + dir; if (k < 0 || k >= L.length) return;
    [L[c.i], L[k]] = [L[k], L[c.i]];
    fixSS(L);
    if (c.w === "d") saveDraft(); else persist();
    closeSheetsAnimated(); render();
    setTimeout(() => { const el = c.w === "d" ? document.querySelector(`.excard[data-ex="${k}"]`) : document.querySelectorAll(".tplrow")[k]; if (el) el.scrollIntoView({ block: "center", behavior: "smooth" }); }, 60);
  }
  function xmDel(btn) {
    const c = state.xm, L = c && xmList(c); if (!L || !L[c.i]) return;
    if (btn.dataset.has === "1" && !btn.classList.contains("armed")) { btn.classList.add("armed"); btn.querySelector(".t1").textContent = T("Really remove?", "Wirklich entfernen?"); return; }
    const [it] = L.splice(c.i, 1), x = exOf(c.w === "d" ? it.id : it.ex);
    fixSS(L);
    if (c.w === "d") saveDraft(); else persist();
    closeSheetsAnimated(); render();
    toast(T(`${exName(x)} removed`, `${exName(x)} entfernt`), { label: T("Undo", "Rückgängig"), fn: () => { const L2 = xmList(c); if (!L2) return; L2.splice(Math.min(c.i, L2.length), 0, it); if (c.w === "d") saveDraft(); else persist(); render(); } });
  }
  /* link with the next exercise (or join its superset) – or leave the superset */
  function xmSuperset() {
    const c = state.xm, L = c && xmList(c); if (!L || !L[c.i]) return;
    const e = L[c.i];
    if (e.ss) { delete e.ss; fixSS(L); toast(T("Superset removed", "Supersatz gelöst")); }
    else { const nx = L[c.i + 1]; if (!nx) return; e.ss = nx.ss || "s" + Math.random().toString(36).slice(2, 7); nx.ss = e.ss; toast(T("Superset – rest only after the last exercise", "Supersatz – Pause erst nach der letzten Übung")); }
    if (c.w === "d") saveDraft(); else persist();
    closeSheetsAnimated(); render();
  }
  /* rest per exercise: kept in the workout plan, and remembered for the exercise */
  let restCtx = null;
  function openRestSheet(arg) {
    const top = state.stack[state.stack.length - 1], c = String(arg).startsWith("d:") ? xmCtx(arg) : { w: "t", t: top.p, i: +String(arg).split(":")[1] };
    const L = xmList(c), it = L && L[c.i]; if (!it) return;
    restCtx = c;
    const id = c.w === "d" ? it.id : it.ex, cur = c.w === "d" ? restFor(it) : it.rest != null ? +it.rest : null, def = +db.settings.rest || 0;
    const ss = ssInfo(L, c.i);
    $("restSub").textContent = `${exName(exOf(id))}${ss && !ss.last ? ` · ${T("in a superset the rest comes after the last exercise", "im Supersatz kommt die Pause nach der letzten Übung")}` : ""}`;
    const opts = [["def", `${T("Default", "Standard")} · ${restTxt(def)}`], [30], [45], [60], [75], [90], [120], [150], [180], [240], [300], [0, T("No rest", "Keine Pause")]];
    $("restGrid").innerHTML = opts.map(([v, lab]) => { const on = v === "def" ? (c.w === "t" ? cur == null : it.rest == null && !(db.settings.restEx && db.settings.restEx[id] != null)) : cur === v && (c.w === "t" || it.rest != null || (db.settings.restEx && db.settings.restEx[id] != null)); return `<button type="button" class="restopt${v === "def" ? " wide" : ""}" data-action="rest-pick" data-arg="${v}" aria-pressed="${on}">${esc(lab || clock(v))}</button>`; }).join("");
    showSheet("restSheet");
  }
  function pickRest(arg) {
    const c = restCtx, L = c && xmList(c), it = L && L[c.i]; if (!it) return;
    const id = c.w === "d" ? it.id : it.ex, v = arg === "def" ? null : +arg;
    db.settings.restEx = { ...(db.settings.restEx || {}) };
    if (v == null) { delete it.rest; delete db.settings.restEx[id]; } else { it.rest = v; db.settings.restEx[id] = v; }
    // a running workout from a plan: the plan remembers it too
    if (c.w === "d") { const t = draft.tpl && tplById(draft.tpl), ti = t && t.items.find((x) => x.ex === id); if (ti) { if (v == null) delete ti.rest; else ti.rest = v; } saveDraft(); }
    persist(); closeSheetsAnimated(); render();
    toast(v == null ? T("Default rest", "Standard-Pause") : T(`Rest ${restTxt(v)} for ${exName(exOf(id))}`, `Pause ${restTxt(v)} für ${exName(exOf(id))}`));
  }
  function applySwap(target, id) {
    const c = xmCtx(target), L = xmList(c); if (!L || !L[c.i]) return;
    const x = exOf(id), it = L[c.i], old = exOf(c.w === "d" ? it.id : it.ex);
    if (old.id === id) return;
    const fits = (old.kind === "time") === (x.kind === "time");
    if (c.w === "d") {
      it.id = id; delete it.prBest;
      if (!fits) it.sets = it.sets.map((q) => blankSet(q.wu));
      if (hasLv(x)) it.lv = Math.max(0, topLevel(id)); else delete it.lv;
      saveDraft();
    } else {
      it.ex = id;
      if (!fits) it.reps = x.kind === "kg" ? "8–12" : "";
      if (hasLv(x)) it.lv = Math.max(0, topLevel(id)); else delete it.lv;
      persist();
    }
    render();
    toast(T(`Swapped: ${exName(old)} → ${exName(x)}`, `Getauscht: ${exName(old)} → ${exName(x)}`));
  }

  /* ---------- Custom exercise ---------- */
  let exEditing = null, exKind = "kg", exReturn = null;
  function setExKind(k) { exKind = k; document.querySelectorAll("#exForm [data-kind]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === k))); $("exKindHint").textContent = kindHint(k); }
  function openEx(id, returnPick) {
    const x = id ? exOf(id) : null;
    exEditing = x; exReturn = returnPick || null;
    $("exTitle").textContent = x ? T("Edit exercise", "Übung bearbeiten") : T("New exercise", "Neue Übung");
    $("exName").value = x ? exName(x) : (returnPick && returnPick.q) || "";
    $("exGroup").innerHTML = GROUPS.map((g) => `<option value="${esc(g)}"${(x ? x.group : "Brust") === g ? " selected" : ""}>${esc(groupName(g))}</option>`).join("");
    setExKind(x ? x.kind : returnPick && returnPick.group === "Cali" ? "bw" : "kg");
    const locked = !!(x && (x.base || (derived().byEx.get(x.id) || []).length));
    document.querySelectorAll("#exForm [data-kind]").forEach((b) => { b.disabled = locked; });
    $("exCali").checked = x ? !!x.cali : !!(returnPick && returnPick.group === "Cali");
    $("exCaliWrap").hidden = !!(x && x.base);
    $("exAllHint").hidden = !x;
    $("exErr").textContent = "";
    const del = $("exDelete"); del.hidden = !x; del.classList.remove("armed"); del.textContent = T("Delete", "Löschen");
    showSheet("exSheet");
    if (!x) setTimeout(() => $("exName").focus(), 60);
  }
  document.querySelectorAll("#exForm [data-kind]").forEach((b) => b.addEventListener("click", () => setExKind(b.dataset.kind)));
  $("exForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const name = $("exName").value.trim().replace(/\s+/g, " "), group = $("exGroup").value, cali = $("exCali").checked;
    if (!name) { $("exErr").textContent = T("Give the exercise a name.", "Gib der Übung einen Namen."); return; }
    const clash = [...EX.values()].find((x) => !x.hidden && (fold(x.de) === fold(name) || fold(x.en) === fold(name)) && (!exEditing || x.id !== exEditing.id));
    if (clash) { $("exErr").textContent = T(`“${exName(clash)}” already exists (${groupName(clash.group)}).`, `„${exName(clash)}" gibt es schon (${groupName(clash.group)}).`); return; }
    let id;
    if (exEditing && exEditing.base) { db.settings.exOver[exEditing.id] = { name, group }; id = exEditing.id; }
    else if (exEditing) { const c = db.exercises.find((e) => e.id === exEditing.id); if (c) { c.name = name; c.group = group; c.kind = exKind; c.cali = cali ? (exKind === "time" ? "static" : "basic") : null; } id = exEditing.id; }
    else { id = "c" + newId(); db.exercises.push({ id, name, group, kind: exKind, cali: cali ? (exKind === "time" ? "static" : "basic") : null }); }
    persist();
    const ret = exReturn, wasEdit = !!exEditing;
    // a custom exercise switched between hold time and reps: entered values in the running workout no longer fit
    if (draft && exEditing && (exEditing.kind === "time") !== (exKind === "time") && !exEditing.base) for (const e of draft.ex) if (e.id === id) e.sets = e.sets.map((q) => blankSet(q.wu));
    if (draft) saveDraft();
    closeSheets(); render();
    if (ret && ret.swap) { applySwap(ret.target, id); }
    else if (ret) { openPick(ret.target); state.pick.sel = ret.sel.concat(id); state.pick.group = "All"; renderPick(true); }
    toast(wasEdit ? T("Exercise saved", "Übung gespeichert") : T("Exercise added", "Übung angelegt"));
  });
  $("exDelete").addEventListener("click", () => {
    const x = exEditing, b = $("exDelete"); if (!x) return;
    if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = T("Really delete?", "Wirklich löschen?"); return; }
    closeSheets();
    const top = state.stack[state.stack.length - 1]; if (top.v === "exercise" && top.p === x.id) state.stack.pop();
    exRemove(x.id);
  });

  /* ===== 1.9: delete exercises – built-in ones too. Used ones are only hidden, so your history, records and plans stay intact. ===== */
  function exRemove(id, rowEl) {
    const x = EX.get(id); if (!x) return;
    const used = (derived().byEx.get(id) || []).length || db.templates.some((t) => t.items.some((it) => it.ex === id));
    let undo;
    if (x.base) { db.settings.exHidden = [...new Set([...(db.settings.exHidden || []), id])]; undo = () => { db.settings.exHidden = (db.settings.exHidden || []).filter((k) => k !== id); }; }
    else if (used) { const c = db.exercises.find((e) => e.id === id); if (!c) return; c.hidden = true; undo = () => { c.hidden = false; }; }
    else { const i = db.exercises.findIndex((e) => e.id === id); if (i < 0) return; const c = db.exercises[i]; db.exercises.splice(i, 1); undo = () => { db.exercises.splice(Math.min(i, db.exercises.length), 0, c); }; }
    haptic("medium");
    const done = () => {
      persist(); render();
      toast(used ? T(`“${exName(x)}” deleted – your history stays`, `„${exName(x)}“ gelöscht – dein Verlauf bleibt`) : T(`“${exName(x)}” deleted`, `„${exName(x)}“ gelöscht`),
        { label: T("Undo", "Rückgängig"), fn: () => { undo(); persist(); render(); } });
    };
    if (rowEl && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const h = rowEl.offsetHeight; rowEl.style.height = h + "px"; rowEl.classList.add("gone");
      requestAnimationFrame(() => { rowEl.style.height = "0px"; });
      setTimeout(done, 240);
    } else done();
    swOpen = null;
  }
  function exRestore(id) {
    const x = EX.get(id); if (!x) return;
    if (x.base) db.settings.exHidden = (db.settings.exHidden || []).filter((k) => k !== id);
    else { const c = db.exercises.find((e) => e.id === id); if (c) c.hidden = false; }
    persist(); render(); haptic("success");
    toast(T(`“${exName(x)}” is back`, `„${exName(x)}“ ist wieder da`));
  }

  /* swipe a row to the left → the red Delete button appears (like Mail/Notes); swipe far → delete right away */
  let sw = null, swOpen = null;
  const SW_OPEN = 92;
  function swSet(el, x, anim) { const r = el.querySelector(".row"); if (!r) return; r.style.transition = anim ? "" : "none"; r.style.transform = x ? `translate3d(${x}px,0,0)` : ""; el.style.setProperty("--sw", `${-x}px`); }
  function swClose(anim) { if (!swOpen) return; const el = swOpen; swOpen = null; swSet(el, 0, anim !== false); el.classList.remove("open"); }
  document.addEventListener("touchstart", (e) => {
    sw = null;
    const el = e.target.closest && e.target.closest(".swipe");
    if (swOpen && el !== swOpen) swClose();
    if (!el || e.touches.length !== 1 || e.target.closest(".swipe-del")) return;
    const t = e.touches[0];
    sw = { el, x: t.clientX, y: t.clientY, base: el === swOpen ? -SW_OPEN : 0, dx: el === swOpen ? -SW_OPEN : 0, on: false, W: el.offsetWidth || 320, full: false };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    const g = sw; if (!g) return;
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
      if (Math.abs(dx) < 10) return;
      if (dx > 0 && g.base === 0) { sw = null; return; }   // to the right on a closed row = going back
      g.on = true; g.x = t.clientX; g.el.classList.add("dragging");
    }
    if (e.cancelable) e.preventDefault();
    let x = g.base + (t.clientX - g.x); if (x > 0) x = x * 0.2;
    g.dx = x; swSet(g.el, x, false);
    const full = x < -g.W * 0.6; if (full !== g.full) { g.full = full; g.el.classList.toggle("full", full); if (full) haptic("medium"); }
  }, { passive: false });
  const swEnd = () => {
    const g = sw; sw = null; if (!g || !g.on) return;
    g.el.classList.remove("dragging", "full"); g.el.dataset.swiped = String(Date.now());
    if (g.dx < -g.W * 0.6) { swSet(g.el, -g.W, true); exRemove(g.el.dataset.ex, g.el); return; }
    if (g.dx < -SW_OPEN * 0.45) { swSet(g.el, -SW_OPEN, true); g.el.classList.add("open"); if (swOpen !== g.el) haptic("light"); swOpen = g.el; }
    else { swSet(g.el, 0, true); g.el.classList.remove("open"); if (swOpen === g.el) swOpen = null; }
  };
  document.addEventListener("touchend", swEnd); document.addEventListener("touchcancel", swEnd);
  // a tap right after a swipe, or on an open row, doesn't open the exercise – it closes the row
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest(".swipe"); if (!el || e.target.closest(".swipe-del")) return;
    if (Date.now() - (+el.dataset.swiped || 0) < 450 || el === swOpen) { e.stopPropagation(); e.preventDefault(); swClose(); }
  }, true);

  /* ---------- Other sports: log sheet ---------- */
  let actEditing = null, actSport = "run", actKind = "", actRpe = 0;
  function setActSport(sp) {
    actSport = sp; const S = SPORTS[sp];
    document.querySelectorAll("#actSportSeg [data-sport]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sport === sp)));
    $("actTitle").textContent = actEditing ? T(`Edit ${sportName(sp)}`, `${sportName(sp)} bearbeiten`) : sp === "run" ? T("Log a run", "Lauf eintragen") : sp === "other" ? T("Log a sport", "Sport eintragen") : T(`Log ${sportName(sp)}`, `${sportName(sp)} eintragen`);
    $("actNameWrap").hidden = sp !== "other";
    $("actDistWrap").hidden = !(sp === "run" || sp === "hyrox" || sp === "other");
    $("actDist").placeholder = sp === "run" ? "0.0" : T("optional", "optional");
    $("actSWrap").hidden = !(sp === "run" || sp === "hyrox");
    $("actGoalsWrap").hidden = sp !== "fb";
    $("actTypeWrap").hidden = !S.types;
    if (S.types && !S.types.includes(actKind)) actKind = sp === "fb" ? "Training" : S.types[0];
    $("actType").innerHTML = (S.types || []).map((t) => `<label class="chip"><input type="radio" name="actType" value="${esc(t)}"${t === actKind ? " checked" : ""}><span>${esc(typeName(t))}</span></label>`).join("");
    $("actM").placeholder = sp === "fb" ? "90" : sp === "run" ? "30" : "60";
    $("actHx").hidden = sp !== "hyrox";
    updateActPreview();
  }
  function openAct(s, sp) {
    actEditing = s || null;
    actKind = s ? s.kind || "" : ""; actRpe = s ? s.rpe || 0 : 0;
    $("actName").value = s ? s.name || "" : "";
    $("actDist").value = s && s.dist ? fmtIn(Math.round(toD(s.dist) * 100) / 100) : "";
    const dur = s ? s.dur : 0;
    $("actH").value = dur >= 3600 ? Math.floor(dur / 3600) : ""; $("actM").value = dur ? Math.floor((dur % 3600) / 60) : ""; $("actS").value = dur && dur % 60 ? dur % 60 : "";
    $("actGoals").value = s && s.goals ? s.goals : ""; $("actAssists").value = s && s.assists ? s.assists : "";
    $("actDate").value = s ? s.date : todayISO(); $("actDate").max = todayISO();
    $("actTime").value = s ? s.time || "" : nowTime();
    $("actNote").value = s ? s.note || "" : "";
    $("actRpe").innerHTML = Array.from({ length: 10 }, (_, k) => `<label class="chip"><input type="radio" name="actRpe" value="${k + 1}"${actRpe === k + 1 ? " checked" : ""}><span>${k + 1}</span></label>`).join("");
    $("actErr").textContent = "";
    document.querySelectorAll("#actSportSeg button").forEach((b) => { b.disabled = !!s; });
    const del = $("actDelete"); del.hidden = !s; del.classList.remove("armed"); del.textContent = T("Delete", "Löschen");
    actHxInit(s && s.sport === "hyrox" ? s : null);
    setActSport(s ? s.sport : sp || "run");
    showSheet("actSheet");
  }
  document.querySelectorAll("#actSportSeg [data-sport]").forEach((b) => b.addEventListener("click", () => setActSport(b.dataset.sport)));
  $("actType").addEventListener("change", (ev) => { actKind = ev.target.value; });
  $("actRpe").addEventListener("click", (ev) => { const lab = ev.target.closest("label"), inp = lab && lab.querySelector("input"); if (inp && +inp.value === actRpe && ev.target.tagName !== "INPUT") { ev.preventDefault(); inp.checked = false; actRpe = 0; } });
  $("actRpe").addEventListener("change", (ev) => { actRpe = +ev.target.value; });
  const actDur = () => (parseNum($("actH").value) || 0) * 3600 + (parseNum($("actM").value) || 0) * 60 + ($("actSWrap").hidden ? 0 : parseNum($("actS").value) || 0);
  function updateActPreview() {
    if (actSport === "hyrox") paintActHxSum();
    const p = $("actPreview"), dist = fromD(parseNum($("actDist").value) || 0) || null, dur = actDur();
    if (actSport === "run" && dist > 0 && dur > 0) { p.hidden = false; p.innerHTML = unitize(`Pace <b>${paceTxt(dur / dist)}</b> · <b>${nf1.format(toD(dist) / (dur / 3600))} ${uD()}/h</b>`); }
    else if (actSport === "hyrox" && dist > 0 && dur > 0) { p.hidden = false; p.innerHTML = unitize(`Ø <b>${paceTxt(dur / dist)}</b> ${esc(T("incl. stations", "inklusive Stationen"))}`); }
    else p.hidden = true;
  }
  $("actForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const err = (m) => { $("actErr").textContent = m; }, sp = actSport, H = sp === "hyrox" ? actHxRead() : {}; if (H.err) return err(H.err);
    const dRaw = parseNum($("actDist").value), dist = dRaw == null ? (H.km > 0 ? H.km : null) : Math.round(fromD(dRaw) * 1e4) / 1e4, dur = Math.round(actDur()) || H.dur || 0;
    if (sp === "other" && !$("actName").value.trim()) return err(T("Which sport? E.g. “Cycling”.", "Welche Sportart? Trag z. B. „Radfahren\" ein."));
    if (sp === "run" && !(dist > 0)) return err(T("How far did you run?", "Wie weit bist du gelaufen?"));
    if (dist != null && (dist < 0 || dist > 500)) return err(T("The distance doesn't look right.", "Die Distanz sieht nicht richtig aus."));
    if (!(dur > 0)) return err(T("How long did it take?", "Wie lange hat es gedauert?"));
    if (dur > 24 * 3600) return err(T("The duration doesn't look right.", "Die Dauer sieht nicht richtig aus."));
    const s = {
      id: actEditing ? actEditing.id : newId(), sport: sp, date: $("actDate").value || todayISO(), time: $("actTime").value || "", dur,
      ...(dist > 0 ? { dist: Math.round(dist * 100) / 100 } : {}), ...(SPORTS[sp].types && actKind ? { kind: actKind } : {}), ...(actRpe ? { rpe: actRpe } : {}), ...(H.hx ? { hx: H.hx } : {}),
      ...(sp === "other" ? { name: $("actName").value.trim() } : {}), ...(sp === "fb" && parseNum($("actGoals").value) > 0 ? { goals: Math.round(parseNum($("actGoals").value)) } : {}),
      ...(sp === "fb" && parseNum($("actAssists").value) > 0 ? { assists: Math.round(parseNum($("actAssists").value)) } : {}),
      note: $("actNote").value.trim(), created: actEditing ? actEditing.created : new Date().toISOString(), ...(actEditing && actEditing.example ? { example: true } : {}), ...(actEditing && actEditing.imp ? { imp: actEditing.imp } : {})
    };
    db.sessions = db.sessions.filter((x) => x.id !== s.id).concat(s);
    const wasEdit = !!actEditing; persist(); closeSheetsAnimated();
    const top = state.stack[state.stack.length - 1];
    if (!wasEdit && hasHx(s)) go("hx", s.id); else if (!wasEdit && top.v === "hub") go("sport", sp); else if (top.v === "hx" && !hasHx(s)) goBack(); else render();
    toast(wasEdit ? T("Saved", "Gespeichert") : sp === "run" ? `${T("Run saved", "Lauf gespeichert")} · ${paceTxt(dur / dist)}` : T("Saved", "Gespeichert"));
  });
  $("actDelete").addEventListener("click", () => {
    const s = actEditing, b = $("actDelete"); if (!s) return;
    if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = T("Really delete?", "Wirklich löschen?"); return; }
    db.sessions = db.sessions.filter((x) => x.id !== s.id); persist(); closeSheetsAnimated(); if (state.stack[state.stack.length - 1].v === "hx") goBack(); else render();
    toast(T("Deleted", "Gelöscht"), { label: T("Undo", "Rückgängig"), fn: () => { db.sessions.push(s); persist(); render(); } });
  });

  /* ---------- Own food (also from the pack or from Open Food Facts) ---------- */
  let foodEditing = null, foodReturn = null, foodOff = null, foodPer = "g", kcalAuto = false;
  const FOOD_NUM = ["Kcal", "F", "Sf", "C", "Su", "Fi", "P", "Sa"], FKEY = { Kcal: "kcal", F: "f", Sf: "sf", C: "c", Su: "su", Fi: "fi", P: "p", Sa: "sa" };
  /* values per 100 g, per 100 ml or per serving – switching converts what's already typed in */
  function setFoodPer(per, convert) {
    const old = foodPer, por = parseNum($("foodPor").value);
    if (convert && por > 0 && old !== per && (old === "por" || per === "por")) {
      const k = per === "por" ? por / 100 : 100 / por;
      for (const id of FOOD_NUM.map((x) => "food" + x).concat("foodKj")) { const el = $(id), v = parseNum(el.value); if (v != null) el.value = fmtIn(id === "foodKcal" || id === "foodKj" ? Math.round(v * k) : Math.round(v * k * 10) / 10); }
    }
    foodPer = per;
    document.querySelectorAll("#foodPerSeg [data-per]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.per === per)));
    const f = $("foodPorField"), dest = per === "por" ? $("foodPorTop") : $("foodPorLow");
    if (f.parentElement !== dest) dest.appendChild(f);
    $("foodPerHint").textContent = per === "por" ? T("Enter the serving size and the values per serving – PFT converts them to 100 g.", "Portionsgröße und die Werte pro Portion eintragen – PFT rechnet auf 100 g um.")
      : per === "ml" ? T("For drinks: values per 100 ml from the label.", "Für Getränke: Werte pro 100 ml von der Nährwerttabelle.") : T("Copy the values from the nutrition label on the pack.", "Übertrage die Werte von der Nährwerttabelle auf der Packung.");
    updateFoodPreview();
  }
  document.querySelectorAll("#foodPerSeg [data-per]").forEach((b) => b.addEventListener("click", () => { setFoodPer(b.dataset.per, true); if (b.dataset.per === "por" && !parseNum($("foodPor").value)) $("foodPor").focus(); }));
  function openFood(id, opts) {
    const x = id ? db.foods.find((f) => f.id === id) : null, base = opts && opts.base, off = opts && opts.off;
    foodEditing = x; foodReturn = (opts && opts.ret) || null; foodOff = off || null; kcalAuto = false;
    $("foodTitle").textContent = x ? T("Edit food", "Lebensmittel bearbeiten") : T("New food", "Neues Lebensmittel");
    const v = x ? { ...x } : off ? { name: off.name.slice(0, 50), brand: off.brand.slice(0, 40), kcal: off.kcal, p: off.p, f: off.f, c: off.c, sf: off.sf, su: off.su, fi: off.fi, sa: off.sa, por: off.pc, pack: off.pack, liq: off.liq }
      : base ? { name: foodName(base), kcal: base.kcal, p: base.p, f: base.f, c: base.c, pc: base.u.pc || base.u.slice || 0, por: base.u.portion || base.u.pot || 0, pack: base.u.pack || 0, liq: isLiq(base) } : { name: (opts && opts.name) || "" };
    const put = (el, val) => { $(el).value = val != null && val !== "" && !(typeof val === "number" && !Number.isFinite(val)) ? fmtIn(val) : ""; };
    $("foodName").value = v.name || ""; $("foodBrand").value = v.brand || "";
    for (const k of FOOD_NUM) put("food" + k, v[FKEY[k]]);
    if (!(+v.kcal > 0)) $("foodKcal").value = "";
    $("foodKj").value = ""; put("foodPc", v.pc || ""); put("foodPor", v.por || ""); put("foodPack", v.pack || "");
    $("foodAlias").value = x ? x.alias || "" : "";
    $("foodCode").value = x ? x.code || x.off || "" : off ? off.code || "" : (opts && opts.code) || "";
    $("foodErr").textContent = "";
    const del = $("foodDelete"); del.hidden = !x; del.classList.remove("armed"); del.textContent = T("Delete", "Löschen");
    $("foodBaseHint").hidden = !base;
    $("foodOffHint").hidden = !off && !(opts && opts.code);
    if (!off && opts && opts.code) $("foodOffHint").textContent = T(`Barcode ${opts.code} – enter the name and the values from the pack. Next time the scanner finds it straight away.`, `Barcode ${opts.code} – Namen und Werte von der Packung eintragen. Beim nächsten Scan wird es direkt gefunden.`);
    if (off) $("foodOffHint").textContent = T(`From Open Food Facts${off.qty ? ` (${off.qty})` : ""} – check the values against your pack, then save.`, `Aus Open Food Facts${off.qty ? ` (${off.qty})` : ""} – Werte mit der Packung vergleichen, dann speichern.`);
    foodPer = "g"; setFoodPer(v.liq ? "ml" : "g", false);
    showSheet("foodSheet");
    if (!x && !base && !off) setTimeout(() => { if (!scanOpen()) $("foodName").focus(); }, 60);
  }
  function updateFoodPreview() {
    const g = (k) => parseNum($("food" + k).value), p = g("P") || 0, f = g("F") || 0, c = g("C") || 0, k = g("Kcal"), calc = Math.round(4 * p + 4 * c + 9 * f);
    const por = parseNum($("foodPor").value), m = foodPer === "por" ? (por > 0 ? 100 / por : null) : 1, unit = foodPer === "ml" ? "ml" : "g";
    let h = `${esc(T("Calculated from protein, fat and carbs", "Aus Eiweiß, Fett und KH berechnet"))}: <b>${nf0.format(calc)} kcal</b>${k ? ` · ${esc(T("entered", "eingetragen"))}: <b>${nf0.format(k)} kcal</b>` : ""}`;
    if (k && calc > 20 && Math.abs(k - calc) / k > 0.25) h += `<br><span class="neg">${esc(T("Quite different – please check the values.", "Weicht stark ab – bitte die Werte prüfen."))}</span>`;
    if (foodPer === "por") h += m ? `<br>${esc(T("Per 100 g", "Pro 100 g"))}: <b>${nf0.format((k || calc) * m)} kcal</b> · ${esc(macroLine1({ p: p * m, f: f * m, c: c * m }))} g` : `<br>${esc(T("Enter the serving size first.", "Zuerst die Portionsgröße eintragen."))}`;
    else if (por > 0 || parseNum($("foodPc").value) > 0) { const w = por > 0 ? por : parseNum($("foodPc").value); h += `<br>${esc(por > 0 ? T("1 serving", "1 Portion") : T("1 piece", "1 Stück"))} (${nf.format(w)} ${unit}): <b>${nf0.format(((k || calc) * w) / 100)} kcal</b> · ${esc(macroLine1({ p: (p * w) / 100, f: (f * w) / 100, c: (c * w) / 100 }))} g`; }
    $("foodPreview").innerHTML = h;
  }
  $("foodForm").addEventListener("input", () => { const e = $("foodErr"); if (e.dataset.warned) { e.dataset.warned = ""; e.className = "err"; e.textContent = ""; } });
  $("foodForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const err = (t) => { $("foodErr").textContent = t; };
    const name = $("foodName").value.trim().replace(/\s+/g, " "), brand = $("foodBrand").value.trim().replace(/\s+/g, " ");
    const num = (id) => parseNum($(id).value), por = num("foodPor"), pc = num("foodPc"), pack = num("foodPack");
    if (!name) { err(T("Give it a name.", "Gib einen Namen ein.")); return; }
    const code = codeDigits($("foodCode").value);
    if (code && !/^\d{8,14}$/.test(code)) { err(T("A barcode has 8 to 14 digits.", "Ein Barcode hat 8 bis 14 Ziffern.")); $("foodCode").focus(); return; }
    const twin = code && foodByCode(code);
    if (twin && (!foodEditing || twin.id !== foodEditing.id)) { err(T(`This barcode is already saved with “${foodName(twin)}”.`, `Dieser Barcode ist schon bei „${foodName(twin)}“ gespeichert.`)); return; }
    if (foodPer === "por" && !(por > 0)) { err(T("Enter how many grams one serving has – or switch to 100 g.", "Trag ein, wie viel Gramm eine Portion hat – oder stell auf 100 g um.")); $("foodPor").focus(); return; }
    const m = foodPer === "por" ? 100 / por : 1, v = {};
    for (const k of FOOD_NUM) { const x = num("food" + k); v[FKEY[k]] = x == null ? null : x * m; }
    const kj = num("foodKj"); if (!(v.kcal > 0) && kj > 0) v.kcal = (kj / 4.184) * m;
    if (v.p == null || v.f == null || v.c == null) { err(T("Enter at least protein, fat and carbs (0 is fine).", "Mindestens Eiweiß, Fett und Kohlenhydrate eintragen (0 ist ok).")); return; }
    if ([v.p, v.f, v.c, v.sf, v.su, v.fi, v.sa].some((x) => x != null && x < 0) || v.p + v.f + v.c > 101) { err(foodPer === "por" ? T("Per 100 g that would be more than 100 g – check the serving size.", "Auf 100 g wären das mehr als 100 g – bitte die Portionsgröße prüfen.") : T("Per 100 g the values can't add up to more than 100 g.", "Pro 100 g können die Werte zusammen nicht mehr als 100 g sein.")); return; }
    if (v.sf != null && v.sf > v.f + 0.05) { err(T("Saturates can't be more than fat.", "Gesättigte Fettsäuren können nicht mehr als Fett sein.")); return; }
    if (v.su != null && v.su > v.c + 0.05) { err(T("Sugars can't be more than carbs.", "Zucker kann nicht mehr als Kohlenhydrate sein.")); return; }
    if (v.kcal > 0) { const est = 4 * v.p + 4 * v.c + 9 * v.f, dev = Math.abs(v.kcal - est) / v.kcal;
      if (dev > 0.2 && $("foodErr").dataset.warned !== "1") { $("foodErr").dataset.warned = "1"; $("foodErr").className = "warnline"; err(T(`The calories (${Math.round(v.kcal)}) don't quite match protein, fat and carbs (≈ ${Math.round(est)} kcal per 100 g). Possible reasons: alcohol, fibre or sweeteners – or a typo. Tap save again to keep it.`, `Die Kalorien (${Math.round(v.kcal)}) passen nicht ganz zu Eiweiß, Fett und Kohlenhydraten (≈ ${Math.round(est)} kcal pro 100 g). Mögliche Gründe: Alkohol, Ballaststoffe oder Süßungsmittel – oder ein Tippfehler. Zum Speichern noch einmal tippen.`)); return; } }
    const off = foodOff, liq = foodPer === "ml" || (foodPer === "por" && !!(foodEditing ? foodEditing.liq : off && off.liq));
    const rec = {
      id: foodEditing ? foodEditing.id : "f" + newId(), name, ...(brand ? { brand } : {}), p: r1(v.p), f: r1(v.f), c: r1(v.c), kcal: v.kcal > 0 ? Math.round(v.kcal) : 0,
      ...Object.fromEntries(["sf", "su", "fi", "sa"].filter((k) => v[k] != null).map((k) => [k, Math.round(v[k] * 100) / 100])),
      pc: pc > 0 ? pc : 0, ...(por > 0 ? { por } : {}), ...(pack > 0 ? { pack } : {}), ...(liq ? { liq: true } : {}), alias: $("foodAlias").value.trim(),
      ...(off && off.code ? { off: off.code } : foodEditing && foodEditing.off ? { off: foodEditing.off } : {}), ...(code ? { code } : {})
    };
    db.foods = db.foods.filter((x) => x.id !== rec.id).concat(rec);
    persist();
    const ret = foodReturn, wasEdit = !!foodEditing; closeSheets();
    if (ret && mealDraft) { applyPickedFood(ret, rec.id); if (state.stack[state.stack.length - 1].v === "meal") { render(); refreshMeal(); } else render(); }
    else render();
    toast(wasEdit ? T("Food saved", "Lebensmittel gespeichert") : ret && mealDraft ? T(`${name} added to the meal`, `${name} in die Mahlzeit übernommen`) : T(`${name} saved – type its name in any meal`, `${name} gespeichert – in jeder Mahlzeit einfach den Namen eintippen`));
  });
  $("foodDelete").addEventListener("click", () => {
    const x = foodEditing, b = $("foodDelete"); if (!x) return;
    if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = T("Really delete?", "Wirklich löschen?"); return; }
    db.foods = db.foods.filter((f) => f.id !== x.id); persist(); closeSheets(); render(); toast(T("Food deleted – saved meals keep their values", "Gelöscht – gespeicherte Mahlzeiten behalten ihre Werte"));
  });

  /* ---------- Pick a food for a meal line: { pend: chunk key } for a line that wasn't recognised, { idx } for a food in the list ---------- */
  let fpick = null;
  function openFoodPick(key) {
    const d = mealDraft; if (!d) return;
    let ctx, title, q;
    if (key[0] === "p" && !(pendParse()[+key.slice(1)] || {}).food) {
      const r = pendParse()[+key.slice(1)]; if (!r) return;
      ctx = { pend: r.key }; title = `„${r.raw}"`; q = r.name || r.raw;
    } else {
      const i = itemIdx(key); if (i == null) return;
      if (key[0] === "p") refreshMeal();
      const it = d.items[i]; ctx = { idx: i }; title = itemName(it); q = itemName(it);
    }
    fpick = ctx;
    $("fpickTitle").textContent = title;
    $("fpickQ").value = q;
    $("fpickDel").hidden = ctx.idx == null;
    renderFoodPick();
    showSheet("fpickSheet");
  }
  function renderFoodPick() {
    const q = $("fpickQ").value.trim(), hits = q ? searchFoods(q, 30) : FOODS.slice(0, 30), list = hits.length || !q ? hits : suggestFoods(q, 5);
    $("fpickList").innerHTML = (list.map((x) => `<button type="button" class="pickrow" data-action="fpick-choose" data-arg="${esc(x.id)}">${badge(foodName(x), x.own ? "#84F230" : "#71EBD0")}<span class="main"><span class="t1">${esc(foodName(x))}${x.own ? ` <span class="tag">${esc(T("Own", "Eigene"))}</span>` : ""}</span><span class="t2">${hideK() ? "" : `${nf0.format(x.kcal)} kcal · `}${esc(macroLine1(x))} g ${esc(T("per 100 g", "pro 100 g"))}</span></span><span></span></button>`).join("") || `<p class="hint" style="padding:14px 0">${esc(T("Nothing found in the app.", "In der App nichts gefunden."))}</p>`)
      + `<div class="offbox" id="fpickOff">${offBlockHTML("pick", q)}</div>`;
  }
  function applyPickedFood(ctx, id) {
    const d = mealDraft, food = FOOD_BY.get(id); if (!d || !food) return;
    if (ctx.add) { commitPending(); const u = food.def, g = u === "g" ? 100 : food.u[u] || 100, it = mkItem(food, u === "g" ? 100 : 1, u, g); it.q0 = it.qty / d.fx; d.items.push(it); return; }
    if (ctx.pend) { d.ov[ctx.pend] = id; return; }
    const old = d.items[ctx.idx]; if (!old) return;
    const it = swapItemFood(old, food); it.q0 = it.qty / d.fx; d.items[ctx.idx] = it;
  }
  function chooseFood(id) {
    if (!mealDraft || !fpick) return;
    applyPickedFood(fpick, id);
    closeSheetsAnimated(); refreshMeal();
  }
  $("fpickNew").addEventListener("click", () => {
    if (!mealDraft || !fpick) return;
    const ctx = fpick, q = $("fpickQ").value.trim(); closeSheets();
    openFood(null, { ret: ctx, name: q });
  });
  $("fpickDel").addEventListener("click", () => {
    if (!mealDraft || !fpick || fpick.idx == null) return;
    const i = fpick.idx; closeSheetsAnimated(); removeItem(i);
  });
  function removeItem(i) {
    const d = mealDraft, it = d && d.items[i]; if (!it) return;
    d.items.splice(i, 1); refreshMeal();
    toast(T(`${itemName(it)} removed`, `${itemName(it)} entfernt`), { label: T("Undo", "Rückgängig"), fn: () => { if (mealDraft !== d) return; d.items.splice(Math.min(i, d.items.length), 0, it); refreshMeal(); } });
  }

  /* ---------- Barcode: scan with the camera or type the number ----------
     Contexts: "foods" (Foods list – open or create the food), "meal" (meal editor – add it),
     "pick" (food picker of a meal line – swap it), "food" (own-food sheet – fill the barcode field).
     Reading uses the browser's BarcodeDetector where it exists (Android, Chrome on Mac) and otherwise
     ZXing (iPhone – Safari has no BarcodeDetector), a file next to index.html that is loaded on first use
     (or a few seconds after start) and then kept offline by the service worker.
     Found codes are looked up in your own foods first, then on Open Food Facts. */
  const ZX_SRC = "zxing.min.js?v=a5740af3";
  const ICON_SCAN = '<svg class="ic" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7 8v8M10 8v8M12.5 8v8M15 8v8M17 8v8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const scanBtnHTML = (ctx, cls) => `<button type="button" class="${cls || "scanbtn"}" data-action="scan" data-arg="${ctx}" aria-label="${esc(T("Scan barcode", "Barcode scannen"))}">${ICON_SCAN}</button>`;

  /* digits only; a 12-digit UPC-A is the same product as the 13-digit EAN with a leading 0 */
  const codeDigits = (s) => String(s == null ? "" : s).replace(/[\s-]/g, "");
  const isCodeLike = (s) => /^\d{8,14}$/.test(codeDigits(s));
  const codeKey = (s) => codeDigits(s).replace(/^0+/, "");
  const offCode = (c) => (c.length === 12 ? "0" + c : c);
  /* GTIN check digit (EAN-8, UPC-A, EAN-13, GTIN-14) – an 8-digit UPC-E can't be checked this way, so it passes */
  function codeOk(c) {
    if (!/^\d+$/.test(c) || ![8, 12, 13, 14].includes(c.length)) return /^\d{8,14}$/.test(c);
    let s = 0;
    for (let i = c.length - 2, w = 3; i >= 0; i--, w = 4 - w) s += +c[i] * w;
    return (10 - (s % 10)) % 10 === +c[c.length - 1];
  }
  const foodByCode = (c) => { const k = codeKey(c); return k ? FOODS.find((x) => x.own && x.code && codeKey(x.code) === k) || null : null; };

  let scanSt = null, zxP = null;
  const scanOpen = () => !!scanSt;
  const hasDetector = () => typeof window.BarcodeDetector === "function";
  function loadZxing() {
    if (window.ZXing) return Promise.resolve();
    if (!zxP) zxP = new Promise((res, rej) => {
      const el = document.createElement("script");
      el.src = ZX_SRC; el.async = true;
      el.onload = () => (window.ZXing ? res() : (zxP = null, rej(new Error("ZXing missing"))));
      el.onerror = () => { zxP = null; el.remove(); rej(new Error("load")); };
      document.head.appendChild(el);
    });
    return zxP;
  }
  /* why ZXing didn't load: offline, or the file is not on the server (e.g. not uploaded to GitHub) */
  async function zxWhy() {
    if (navigator.onLine === false) return "offline";
    try {
      const r = await fetch(ZX_SRC.split("?")[0] + "?probe=" + Date.now(), { method: "HEAD", cache: "no-store" });
      return r.status === 404 ? "missing" : r.ok ? "load" : "offline";
    } catch (e) { return "offline"; }
  }
  /* on iPhones: fetch the reader quietly a few seconds after start, so the first scan is quick and works offline */
  function zxPrefetch() {
    if (hasDetector() || window.ZXing || navigator.onLine === false || location.protocol === "file:") return;
    setTimeout(() => { if (!window.ZXing) fetch(ZX_SRC).catch(() => { /* tried again when scanning */ }); }, 6000);
  }
  /* returns a function video → code | null */
  async function scanDecoder() {
    if (hasDetector()) {
      try {
        const have = await window.BarcodeDetector.getSupportedFormats(), want = ["ean_13", "ean_8", "upc_a", "upc_e"].filter((f) => have.includes(f));
        if (want.length) { const det = new window.BarcodeDetector({ formats: want }); return async (v) => { const r = await det.detect(v); return r && r.length ? r[0].rawValue : null; }; }
      } catch (e) { /* fall back to ZXing */ }
    }
    await loadZxing();
    const Z = window.ZXing, hints = new Map(), reader = new Z.MultiFormatReader();
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
    hints.set(Z.DecodeHintType.TRY_HARDER, true);
    reader.setHints(hints);
    const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
    return (v) => {
      const vw = v.videoWidth, vh = v.videoHeight; if (!vw || !vh) return null;
      // the middle of the picture, where the frame is – smaller is faster and ignores other codes nearby
      const sw = Math.round(vw * 0.9), sh = Math.round(vh * (vw > vh ? 0.7 : 0.45)), k = Math.min(1, 900 / sw);
      cv.width = Math.round(sw * k); cv.height = Math.round(sh * k);
      cx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
      try { return reader.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText(); }
      catch (e) { return null; }
      finally { reader.reset(); }
    };
  }

  function scanUI(msg, opts) {
    const o = opts || {};
    $("scanMsg").textContent = msg || "";
    $("scan").classList.toggle("live", !!o.live);
    $("scan").classList.toggle("nocam", !!o.nocam);
    $("scanErr").textContent = o.err || "";
    $("scanAfter").hidden = !o.after;
    $("scanRetry").hidden = !o.retry;
    $("scanManual").hidden = !!o.noManual;
    $("scanBusy").hidden = !o.busy;
  }
  function scanStop(s) {
    if (!s) return;
    clearTimeout(s.timer); s.timer = 0;
    if (s.stream) { s.stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* already stopped */ } }); s.stream = null; }
    const v = $("scanVideo"); try { v.pause(); } catch (e) { /* not playing */ } v.srcObject = null;
  }
  function openScan(ctx) {
    if (scanSt) closeScan();
    const ret = ctx === "pick" ? fpick : ctx === "meal" ? { add: true } : ctx === "food" ? foodReturn : null;
    if ((ctx === "pick" || ctx === "meal") && !mealDraft) return;
    const s = scanSt = { ctx, ret, done: false, stream: null, timer: 0, decode: null, code: "" };
    $("scanCode").value = "";
    $("scanTitle").textContent = ctx === "food" ? T("Barcode of this food", "Barcode dieses Lebensmittels") : T("Scan barcode", "Barcode scannen");
    $("scanHint").textContent = ctx === "meal" || ctx === "pick" ? T("Hold the barcode inside the frame, about 15–20 cm away – the product goes straight into your meal.", "Halte den Barcode in den Rahmen, etwa 15–20 cm entfernt – das Produkt kommt direkt in deine Mahlzeit.")
      : T("Hold the barcode inside the frame, about 15–20 cm away – it is read by itself.", "Halte den Barcode in den Rahmen, etwa 15–20 cm entfernt – er wird von selbst erkannt.");
    $("scan").hidden = false;
    document.body.classList.add("scanning");
    scanCam(s);
  }
  async function scanCam(s) {
    scanUI(T("Starting the camera …", "Kamera wird gestartet …"), { busy: true });
    const md = navigator.mediaDevices;
    if (!md || typeof md.getUserMedia !== "function") { scanNoCam(s, "nocam"); return; }
    // camera and reader start together: the permission question and the download overlap
    const getCam = () => md.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } })
      .catch((e) => (e && e.name === "OverconstrainedError" ? md.getUserMedia({ audio: false, video: true }) : Promise.reject(e)));
    let [dec, cam] = await Promise.allSettled([scanDecoder(), getCam()]);
    if (scanSt !== s || s.done) { if (cam.status === "fulfilled") cam.value.getTracks().forEach((t) => t.stop()); return; }
    if (cam.status === "rejected") { const n = cam.reason && cam.reason.name; scanNoCam(s, n === "NotAllowedError" || n === "SecurityError" ? "denied" : "nocam"); return; }
    s.stream = cam.value;
    if (dec.status === "rejected") { // one more try (a dropped connection), then say why
      [dec] = await Promise.allSettled([scanDecoder()]);
      if (scanSt !== s || s.done) { scanStop(s); return; }
      if (dec.status === "rejected") { scanStop(s); scanNoCam(s, await zxWhy()); return; }
    }
    s.decode = dec.value;
    const track = s.stream.getVideoTracks()[0];
    if (track) {
      track.addEventListener("ended", () => { if (scanSt === s && !s.done) { scanStop(s); scanUI(T("The camera was stopped (another app?). Tap “Scan again” or type the number.", "Die Kamera wurde beendet (andere App?). „Neu scannen“ antippen oder die Nummer eintippen."), { nocam: true, after: true, noManual: true }); } });
      try { if (track.getCapabilities && (track.getCapabilities().focusMode || []).includes("continuous")) track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {}); } catch (e) { /* no focus control */ }
    }
    const v = $("scanVideo");
    v.muted = true; v.defaultMuted = true; v.autoplay = true; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
    v.srcObject = s.stream;
    // iPhone: play() can hang until the first frame – don't wait for it forever
    await Promise.race([v.play().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    if (scanSt !== s || s.done) { scanStop(s); return; }
    scanUI("", { live: true });
    scanTick(s);
  }
  function scanNoCam(s, why) {
    if (scanSt !== s) return;
    const msg = why === "denied" ? T("No access to the camera. Allow it for PFT (iPhone: Settings › Safari › Camera) – or type the number below.", "Kein Zugriff auf die Kamera. Erlaube ihn für PFT (iPhone: Einstellungen › Safari › Kamera) – oder tippe die Nummer unten ein.")
      : why === "missing" ? T("The barcode reader (file zxing.min.js) is missing on your site – upload it next to index.html. Until then: type the number below.", "Der Barcode-Leser (Datei zxing.min.js) fehlt auf deiner Seite – lade ihn neben index.html hoch. Bis dahin: Nummer unten eintippen.")
      : why === "offline" ? T("The barcode reader is loaded once over the internet – you seem to be offline. Type the number below.", "Der Barcode-Leser wird einmal aus dem Internet geladen – du scheinst offline zu sein. Tippe die Nummer unten ein.")
      : why === "load" ? T("The barcode reader couldn't be started. Close PFT completely, open it again and try once more – or type the number below.", "Der Barcode-Leser ließ sich nicht starten. PFT ganz schließen, neu öffnen und nochmal versuchen – oder die Nummer unten eintippen.")
      : T("No camera available – type the number below.", "Keine Kamera verfügbar – tippe die Nummer unten ein.");
    // "Scan again" after a loading problem (back online, file uploaded …)
    scanUI(msg, { nocam: true, after: why !== "nocam" && why !== "denied", noManual: true });
    setTimeout(() => { if (scanSt === s && !s.done) $("scanCode").focus(); }, 60);
  }
  function scanTick(s) {
    if (scanSt !== s || s.done || !s.decode) return;
    const v = $("scanVideo");
    if (!s.t0) s.t0 = Date.now();
    if (!s.nudged && (v.paused || v.readyState < 2) && Date.now() - s.t0 > 2500) { s.nudged = true; $("scanMsg").textContent = T("Camera picture stays black? Tap it.", "Kamerabild bleibt schwarz? Einmal antippen."); }
    Promise.resolve().then(() => (v.readyState >= 2 ? s.decode(v) : null)).then((raw) => {
      if (scanSt !== s || s.done) return;
      const c = codeDigits(raw || "");
      if (/^\d{8,14}$/.test(c) && codeOk(c)) { scanGot(s, c, true); return; }
      s.timer = setTimeout(() => scanTick(s), 80);
    }, () => { if (scanSt === s && !s.done) s.timer = setTimeout(() => scanTick(s), 300); });
  }
  /* a code from the camera or typed in */
  function scanGot(s, c, fromCam) {
    s.done = true; s.code = c; scanStop(s);
    if (fromCam && navigator.vibrate) { try { navigator.vibrate(40); } catch (e) { /* no vibration */ } }
    $("scanCode").value = c;
    const own = foodByCode(c);
    if (s.ctx === "food") {
      const blank = !foodEditing && !$("foodName").value.trim() && !FOOD_NUM.some((k) => $("food" + k).value.trim());
      if (own && (!foodEditing || own.id !== foodEditing.id)) { closeScan(); $("foodCode").value = c; $("foodErr").textContent = T(`This barcode is already saved with “${foodName(own)}”.`, `Dieser Barcode ist schon bei „${foodName(own)}“ gespeichert.`); return; }
      if (!blank) { closeScan(); $("foodCode").value = c; toast(T("Barcode added", "Barcode übernommen")); return; }
    } else if (own) { scanDone(s, { food: own }); return; }
    scanUI(T(`${c} – searching Open Food Facts …`, `${c} – Suche in Open Food Facts …`), { busy: true });
    offSearch(offCode(c)).then((list) => {
      if (scanSt !== s) return;
      if (list.length) scanDone(s, { off: { ...list[0], code: c } });
      else scanUI(c, { err: T("Open Food Facts doesn't know this product (or has no nutrition values for it). Enter the values from the pack – next time the scanner finds it straight away.", "Open Food Facts kennt dieses Produkt nicht (oder hat keine Nährwerte dazu). Trag die Werte von der Packung ein – beim nächsten Scan wird es direkt gefunden."), after: true, nocam: true });
    }, () => {
      if (scanSt !== s) return;
      scanUI(c, { err: T("Open Food Facts couldn't be reached – are you online? Try again or enter the values from the pack.", "Open Food Facts war nicht erreichbar – bist du online? Nochmal versuchen oder die Werte von der Packung eintragen."), after: true, retry: true, nocam: true });
    });
  }
  function scanDone(s, r) {
    const ctx = s.ctx, ret = s.ret, c = s.code;
    closeScan();
    if (ctx === "food") { if (r.off) openFood(null, { off: r.off, ret }); else $("foodCode").value = c; return; }
    if (ctx === "pick") closeSheets();
    if (r.food) {
      if ((ctx === "meal" || ctx === "pick") && mealDraft) { applyPickedFood(ret || { add: true }, r.food.id); refreshMeal(); toast(T(`${foodName(r.food)} added – check the amount`, `${foodName(r.food)} eingetragen – Menge prüfen`)); }
      else openFood(r.food.id);
      return;
    }
    if (r.off) openFood(null, { off: r.off, ret: ctx === "foods" ? null : ret });
    else openFood(null, { code: c, ret: ctx === "foods" ? null : ret });
  }
  function closeScan() {
    const s = scanSt; if (!s) return;
    scanSt = null; scanStop(s);
    $("scan").hidden = true;
    document.body.classList.remove("scanning");
    const a = document.activeElement; if (a && $("scan").contains(a)) a.blur();
  }
  $("scanClose").addEventListener("click", closeScan);
  // a tap on the picture starts the video if the phone held it back
  document.querySelector(".scan-cam").addEventListener("click", () => {
    const s = scanSt, v = $("scanVideo");
    if (s && s.stream && !s.done) { v.play().catch(() => {}); if (s.nudged && v.readyState >= 2) $("scanMsg").textContent = ""; }
  });
  zxPrefetch();
  $("scanForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const s = scanSt; if (!s) return;
    const c = codeDigits($("scanCode").value);
    if (!/^\d{8,14}$/.test(c)) { $("scanErr").textContent = T("A barcode has 8 to 14 digits.", "Ein Barcode hat 8 bis 14 Ziffern."); return; }
    if (!codeOk(c)) { $("scanErr").textContent = T("The last digit doesn't fit – please compare the number with the pack.", "Die letzte Ziffer passt nicht – bitte die Nummer mit der Packung vergleichen."); return; }
    $("scanCode").blur();
    scanGot(s, c, false);
  });
  $("scanRetry").addEventListener("click", () => { const s = scanSt; if (s && s.code) scanGot(s, s.code, false); });
  $("scanManual").addEventListener("click", () => { const s = scanSt; if (s) scanDone(s, {}); });
  $("scanAgain").addEventListener("click", () => { const s = scanSt; if (!s) return; s.done = false; s.code = ""; $("scanCode").value = ""; scanCam(s); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && scanSt && !scanSt.done) closeScan(); });

  /* ---------- Rest timer ---------- */
  let restTimer = 0, actx = null;
  function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch { actx = null; } }
  function beep() {
    if (!actx || !db.settings.sound) return;
    try { [0, 0.22].forEach((t0) => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(actx.destination); const t = actx.currentTime + t0; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.start(t); o.stop(t + 0.2); }); } catch { /* ignore */ }
  }
  const saveRest = () => { if (!tabActive) return; try { if (rest) localStorage.setItem(REST_KEY, JSON.stringify(rest)); else localStorage.removeItem(REST_KEY); } catch { /* ignore */ } };
  function startRest(sec) { const total = sec != null ? sec : +db.settings.rest || 0; if (!total) return; rest = { end: Date.now() + total * 1000, total }; saveRest(); tickRest(); $("fab").hidden = true; }
  function stopRest() { rest = null; saveRest(); tickRest(); }
  function tickRest() {
    const bar = $("restbar");
    if (!rest) { const rb = $("restBig"); if (rb) rb.hidden = true; bar.hidden = true; bar.classList.remove("over"); document.body.classList.remove("resting"); clearInterval(restTimer); restTimer = 0; const top = state.stack[state.stack.length - 1]; $("fab").hidden = !fabOf(top); return; }
    const left = (rest.end - Date.now()) / 1000;
    bar.hidden = false; document.body.classList.add("resting");
    if (left <= 0) {
      if (!rest.rang) { rest.rang = true; saveRest(); try { navigator.vibrate && navigator.vibrate([180, 90, 180]); } catch { /* ignore */ } beep(); }
      bar.classList.add("over"); $("restLabel").textContent = T(`Rest over for ${clock(-left)}`, `Pause seit ${clock(-left)} vorbei`); $("restTime").textContent = "+" + clock(-left); $("restProg").style.width = "100%";
      if (-left > 90) { stopRest(); return; }
    } else {
      bar.classList.remove("over"); $("restLabel").textContent = T("Rest", "Pause"); $("restTime").textContent = clock(Math.ceil(left));
      $("restProg").style.width = `${clamp((1 - left / rest.total) * 100, 0, 100).toFixed(1)}%`;
    }
    paintRestBig(left);
    if (!restTimer) restTimer = setInterval(tickRest, 250);
  }
  /* 2.0 · the big rest view: time left in large numbers, and what comes next */
  function paintRestBig(left) {
    const el = $("restBig"); if (!el || el.hidden) return;
    $("rbLabel").textContent = left <= 0 ? T(`Rest over for ${clock(-left)}`, `Pause seit ${clock(-left)} vorbei`) : T("Rest", "Pause");
    $("rbTime").textContent = left <= 0 ? "+" + clock(-left) : clock(Math.ceil(left)); el.classList.toggle("over", left <= 0);
    let nx = "";
    if (draft) { for (let k = 0; k < draft.ex.length && !nx; k++) { const e = draft.ex[k], x = exOf(e.id), c = curSet(e, x, draft); if (c && c.open) nx = `${exName(x)} · ${T("set", "Satz")} ${c.no}${curTxt(x, c) ? ` · ${curTxt(x, c)}` : ""}`; } }
    $("rbNext").textContent = nx ? T(`Up next: ${nx}`, `Als Nächstes: ${nx}`) : "";
  }
  setInterval(() => {
    if (!draft || draft.editOf) return;
    const t = clock(Math.floor(draftSec()));
    const c = $("liveClock"); if (c) c.textContent = t;
    document.querySelectorAll("[data-clock]").forEach((el) => { el.textContent = t; });
  }, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { tickRest(); if (state.stack[state.stack.length - 1].v === "hub") render(); } });

  /* ================= 2.0.2 · errors: one place, one card ================= */
  const ERR_KEY = "pft.err";   // only the last one, for "Problem melden" – message and place, never your entries
  const QUIET = /ResizeObserver loop|^Script error|AbortError|NotAllowedError|InvalidStateError|Failed to fetch|Load failed|NetworkError|The network connection was lost/i;   // nothing is broken: cancelled, blocked or offline
  let errShown = "", errShownAt = 0;
  const errText = (e) => String((e && ((e.name && e.name !== "Error" ? e.name + ": " : "") + (e.message || ""))) || e || "?").replace(/"[^"]*"|“[^”]*”/g, "…").slice(0, 160);
  function noteErr(e) {
    const at = String((e && e.stack) || "").match(/([\w.-]+\.js)[^:]*:(\d+):(\d+)/), msg = errText(e);
    try { localStorage.setItem(ERR_KEY, JSON.stringify({ m: msg, at: at ? `${at[1]}:${at[2]}:${at[3]}` : "", v: VERSION, scr: (state.stack[state.stack.length - 1] || {}).v || "", t: new Date().toISOString() })); } catch { /* ignore */ }
    return msg;
  }
  async function showErr(e) {
    if (QUIET.test(errText(e))) return;
    const msg = noteErr(e), now = Date.now();
    if (!$("oops").hidden || (msg === errShown && now - errShownAt < 60000)) return;
    errShown = msg; errShownAt = now;
    try { flushPending(); await Promise.race([flushSave(), new Promise((r) => setTimeout(() => r(), 1500))]); } catch { /* saveOk tells */ }
    const safe = saveOk && draftOk, open = (draft && draft.editOf) || (state.stack[state.stack.length - 1].v === "meal" && mealDraft && mealChanged());
    $("oopsTitle").textContent = T("Something went wrong", "Etwas ist schiefgelaufen");
    $("oopsText").textContent = !safe ? T("Your last change may not be saved. Save a backup first, then reload.", "Deine letzte Änderung ist vielleicht nicht gespeichert. Sichere zuerst ein Backup, dann lade neu.")
      : open ? T("Your data is saved – only what is open right now isn't yet. Finish it if you can, then reload.", "Deine Daten sind gespeichert – nur das gerade Geöffnete noch nicht. Schließ es ab, wenn es geht, und lade dann neu.")
        : T("Your data is saved. Reload and carry on.", "Deine Daten sind gespeichert. Lade neu, dann geht es weiter.");
    $("oopsGo").textContent = T("Reload", "Neu laden"); $("oopsBk").textContent = T("Save a backup", "Backup sichern"); $("oopsX").textContent = T("Close", "Schließen");
    $("oopsX").hidden = false; $("oops").querySelector(".oops-btns").classList.toggle("bk", !safe);
    $("oopsGo").className = safe ? "btn primary" : "btn"; $("oopsBk").className = safe ? "btn" : "btn primary";
    $("oopsGo").onclick = () => { flushPending(); location.reload(); }; $("oopsBk").onclick = () => exportJson(); $("oopsX").onclick = () => { $("oops").hidden = true; };
    $("oops").hidden = false; $(safe ? "oopsGo" : "oopsBk").focus({ preventScroll: true });
  }
  window.addEventListener("error", (ev) => { if (ev.error || ev.message) showErr(ev.error || ev.message); });
  window.addEventListener("unhandledrejection", (ev) => { showErr(ev.reason); });

  /* ================= Backup & export ================= */
  function lastBackupDays() { try { const v = localStorage.getItem(BACKUP_KEY); return v ? Math.floor((Date.now() - Date.parse(v)) / 864e5) : null; } catch { return null; } }
  function lastBackupText() { const d = lastBackupDays(); return d == null ? T("never", "noch nie") : d === 0 ? T("today", "heute") : d === 1 ? T("yesterday", "gestern") : T(`${d} days ago`, `vor ${d} Tagen`); }
  async function offer(filename, data) {
    const file = new File([data], filename, { type: filename.endsWith(".csv") ? "text/csv" : "application/json" });
    let ok = false;
    const nv = await nativeShare(filename, data); if (nv === "aborted") return; if (nv) ok = true;
    if (!ok && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: filename }); ok = true; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    if (!ok) { const url = URL.createObjectURL(file), a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); }
    if (filename.includes("backup")) { try { localStorage.setItem(BACKUP_KEY, new Date().toISOString()); } catch { /* ignore */ } render(); }
  }
  function exportJson() { offer(`pft-backup-${todayISO()}.json`, JSON.stringify({ app: "pft", version: 4, appVersion: VERSION, exportedAt: new Date().toISOString(), prefs: prefsNow(), data: packDb(db) })); }
  /* 2.0 · three files instead of three tables in one: training, food, body weight */
  function exportCsv(kind) {
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`, num = (v) => (v == null || v === "" ? "" : String(v).replace(".", ","));
    const lines = [`Datum;Uhrzeit;Sportart;Training;Übung;Stufe;Muskelgruppe;Satz;Satzart;Supersatz;Gewicht (${uW()});Wdh.;Sekunden;RIR;e1RM (${uW()});Dauer (min);Distanz (${uD()});Art;Anstrengung;Notiz;Übungsnotiz`];
    const notes = db.settings.exNotes || {};
    for (const s of derived().asc) {
      const base = [s.date.split("-").reverse().join("."), s.time || "", SPORTS[s.sport].de];
      if (isLift(s)) {
        for (const e of s.ex) { const x = exOf(e.id); let n = 0; e.sets.forEach((st) => { lines.push(base.concat([q(s.name), q(x.de), q(hasLv(x) ? x.lv[lvKey(x, e.lv)][1] : ""), x.group, st.wu ? "A" : st.drop ? "D" : ++n, st.wu ? "Aufwärmen" : st.drop ? "Dropsatz" : "", e.ss ? "ja" : "", num(dispW(st.w)), st.r || "", st.t || "", st.rir != null ? st.rir : "", x.kind === "kg" && !st.wu && !st.drop ? num(Math.round(dispW(e1rmOf(+st.w, +st.r)) * 10) / 10) : "", Math.round(s.dur / 60), "", "", "", q(s.note), q(notes[e.id] || "")]).join(";")); }); }
      } else if (hasHx(s)) {   // 2.1 · Hyrox: one line per part, changes as their own lines
        const row = (name, no, g, t, d) => lines.push(base.concat([q(s.kind === "Training" ? "Hyrox" : `Hyrox-${s.kind || "Simulation"}`), q(name), q(hxCat(s.hx.cat)), "", no, "", "", num(g && g.w ? dispW(g.w) : ""), g && g.n ? g.n : "", t || "", "", "", Math.round(s.dur / 60), num(d ? Math.round(toD(d / 1000) * 1000) / 1000 : ""), q(s.kind || ""), s.rpe || "", q(s.note), q("")]).join(";"));
        s.hx.seg.forEach((g, i) => { row(HX[g.k].de, i + 1, g, g.t, g.d); if (g.rx != null) row("Roxzone", "", null, g.rx, 0); }); if (s.hx.rox != null) row("Roxzone", "", null, s.hx.rox, 0);
      } else lines.push(base.concat([q(s.name || ""), "", "", "", "", "", "", "", "", "", "", "", Math.round(s.dur / 60), num(s.dist ? Math.round(toD(s.dist) * 100) / 100 : ""), q(s.kind || ""), s.rpe || "", q(s.note), q("")]).join(";"));
    }
    if (kind === "train") { offer(`pft-training-${todayISO()}.csv`, "\ufeff" + lines.join("\r\n")); return; }
    lines.length = 0; lines.push("Datum;Uhrzeit;Mahlzeit;Name;Lebensmittel;Menge;Gramm;kcal;Eiweiß (g);Fett (g);Kohlenhydrate (g)");
    for (const m of db.meals.slice().sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")))) {
      for (const it of m.items) lines.push([m.date.split("-").reverse().join("."), m.time || "", q((MEAL_TYPES.find((t) => t[0] === m.type) || MEAL_TYPES[3])[2]), q(m.name || ""), q(it.n), q(amountTxt(it)), num(it.g), num(it.kcal), num(it.p), num(it.f), num(it.c)].join(";"));
    }
    if (kind === "food") { offer(`pft-ernaehrung-${todayISO()}.csv`, "\ufeff" + lines.join("\r\n")); return; }
    lines.length = 0; lines.push(`Datum;Körpergewicht (${uW()})`); for (const w of db.weights) lines.push([w.date.split("-").reverse().join("."), num(dispW(w.kg))].join(";"));
    offer(`pft-gewicht-${todayISO()}.csv`, "\ufeff" + lines.join("\r\n"));
  }
  /* the weight you entered here wins over the backup's for the same day */
  const mergeWeights = (a, b) => { const m = new Map(b.map((w) => [w.date, w])); for (const w of a) m.set(w.date, w); return [...m.values()].sort((x, y) => x.date.localeCompare(y.date)); };
  /* 1.9.1 · loading a backup: preview first, then "replace everything" (data + settings, with a safety copy you can undo)
     or "merge" (keeps what's here, adds what's missing). A broken or foreign file changes nothing. */
  const UNDO_KEY = "undo", UNDO_LS = "pft.undo", UNDO_DAYS = 7;
  const appEmpty = () => !db.sessions.some((x) => !x.example) && !db.meals.some((x) => !x.example) && !db.weights.length && !db.exercises.length && !db.foods.length && !db.templates.some((x) => !x.example) && !db.mealTpls.some((x) => !x.example);
  async function importBackup(input) {
    const file = input.files && input.files[0]; input.value = "";
    if (!file) return;
    let parsed = null;
    try { parsed = JSON.parse(await file.text()); } catch { parsed = undefined; }
    if (parsed === undefined) { toast(T("The file is damaged or not a PFT backup – nothing was changed.", "Die Datei ist beschädigt oder kein PFT-Backup – nichts wurde geändert.")); return; }
    if (!parsed || typeof parsed !== "object" || parsed.app !== "pft" || !parsed.data || typeof parsed.data !== "object") { toast(T("That isn't a PFT backup – nothing was changed.", "Das ist kein PFT-Backup – nichts wurde geändert.")); return; }
    let inc;
    try { inc = normDb(parsed.data); } catch { toast(T("The backup can't be read – nothing was changed.", "Das Backup lässt sich nicht lesen – nichts wurde geändert.")); return; }
    const when = parsed.exportedAt && !isNaN(Date.parse(parsed.exportedAt)) ? new Date(parsed.exportedAt) : null;
    const rows = [
      [T("Saved", "Gesichert"), when ? `${dateFmt.format(when)}, ${pad(when.getHours())}:${pad(when.getMinutes())}` : T("unknown", "unbekannt")],
      [T("App version", "App-Version"), parsed.appVersion ? String(parsed.appVersion).slice(0, 12) : T("before 1.8", "vor 1.8")],
      [T("Workouts", "Trainings"), nf0.format(inc.sessions.length)], [T("Meals", "Mahlzeiten"), nf0.format(inc.meals.length)],
      [T("Weights", "Gewichte"), nf0.format(inc.weights.length)], [T("Own exercises", "Eigene Übungen"), nf0.format(inc.exercises.length)]
    ];
    const empty = appEmpty(), pre = empty ? "replace" : "merge";
    const opt = (v, t1, t2) => `<label class="impopt"><input type="radio" name="impMode" value="${v}"${v === pre ? " checked" : ""}><span><b>${esc(t1)}</b><small>${esc(t2)}</small></span></label>`;
    ask(T("Load backup?", "Backup laden?"),
      `<dl class="impprev">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
       ${opt("replace", T("Replace everything", "Alles übernehmen"), T("Data and settings come from the backup. What's here now is kept as a safety copy for 7 days.", "Daten und Einstellungen kommen aus dem Backup. Der jetzige Stand bleibt 7 Tage als Sicherheitskopie."))}
       ${opt("merge", T("Merge", "Zusammenführen"), T("Keeps your entries and settings here and adds what's missing.", "Behält deine Einträge und Einstellungen hier und ergänzt, was fehlt."))}`,
      [{ label: T("Load", "Laden"), cls: "primary", fn: () => { const m = document.querySelector('input[name="impMode"]:checked'); if (m && m.value === "replace") replaceFromBackup(parsed, inc); else mergeBackup(inc); } },
       { label: T("Cancel", "Abbrechen") }]);
  }
  function mergeBackup(inc) {
    const merge = (a, b) => { const ids = new Set(a.map((x) => x.id)); return a.concat(b.filter((x) => !ids.has(x.id))); };
    const n0 = db.sessions.length, m0 = db.meals.length;
    db.sessions = merge(db.sessions, inc.sessions); db.templates = merge(db.templates, inc.templates); db.exercises = merge(db.exercises, inc.exercises);
    db.meals = merge(db.meals, inc.meals); db.foods = merge(db.foods, inc.foods); db.mealTpls = merge(db.mealTpls, inc.mealTpls);
    db.weights = mergeWeights(db.weights, inc.weights);
    buildFoodIndex(); unpackDb(db); upgradeMeals();
    // settings: yours stay; the backup only fills gaps per exercise (names, notes, weight steps) and goals if you have none.
    // Hidden sports and deleted exercises stay as they are here – merging must never hide something you use on this phone.
    const cur = db.settings, b = inc.settings;
    db.settings = { ...cur, exOver: { ...b.exOver, ...cur.exOver }, exNotes: { ...b.exNotes, ...cur.exNotes }, exStep: { ...(b.exStep || {}), ...(cur.exStep || {}) }, goals: cur.goals.kcal || cur.goals.p ? cur.goals : b.goals };
    persist(); render();
    toast(T(`Merged: ${pl(db.sessions.length - n0, "session")} and ${pl(db.meals.length - m0, "meal")} added`, `Zusammengeführt: ${pl(db.sessions.length - n0, "session")} und ${pl(db.meals.length - m0, "meal")} ergänzt`));
  }
  /* the safety copy: only the last one, in IndexedDB under its own key (localStorage if IndexedDB isn't there) */
  async function undoPut(v) {
    if (idb) { try { await idbPut(UNDO_KEY, v); try { localStorage.removeItem(UNDO_LS); } catch { /* ignore */ } return true; } catch { /* fall through */ } }
    try { localStorage.setItem(UNDO_LS, JSON.stringify(v)); return true; } catch { return false; }
  }
  async function undoGet() {
    let v = null;
    if (idb) { try { v = await idbGet(UNDO_KEY); } catch { v = null; } }
    if (!v) v = readJSON(UNDO_LS);
    return v && v.data && v.at && Date.now() - Date.parse(v.at) < UNDO_DAYS * 864e5 ? v : null;
  }
  async function undoDrop() { if (idb) { try { await idbDo("readwrite", (st) => st.delete(UNDO_KEY)); } catch { /* ignore */ } } try { localStorage.removeItem(UNDO_LS); } catch { /* ignore */ } undoInfo = null; }
  let undoInfo = null;   // { at } while a safety copy exists – shown under More → Your data
  async function refreshUndoInfo() { const v = await undoGet(); const was = !!undoInfo; undoInfo = v ? { at: v.at } : null; if (was !== !!undoInfo && state.tab === "more") render(); }
  const prefsNow = () => { const o = {}; try { o.lang = LANG; const op = localStorage.getItem(OPEN_KEY); if (op) o.open = op; } catch { /* ignore */ } return o; };
  function applyPrefs(p) {
    if (!p || typeof p !== "object") return;
    try { if (["splash", "menu", "start"].includes(p.open)) localStorage.setItem(OPEN_KEY, p.open); } catch { /* ignore */ }
    if ((p.lang === "de" || p.lang === "en") && p.lang !== LANG) { LANG = p.lang; try { localStorage.setItem(LANG_KEY, LANG); } catch { /* ignore */ } setLocale(); applyStatic(); }
  }
  async function replaceFromBackup(parsed, inc) {
    await flushSave();
    const ok = await undoPut({ at: new Date().toISOString(), data: packDb(db), prefs: prefsNow() });
    if (!ok && !appEmpty()) { toast(T("No room for a safety copy – save a backup of this phone first.", "Kein Platz für eine Sicherheitskopie – sichere zuerst ein Backup von diesem Stand.")); return; }
    db = inc; buildEx(); buildFoodIndex(); unpackDb(db); upgradeMeals();
    applyPrefs(parsed.prefs);
    undoInfo = ok ? { at: new Date().toISOString() } : null;
    applyTheme(); persist(); buildEx(); ver++; render();
    toast(T(`Backup loaded: ${pl(db.sessions.length, "session")}, ${pl(db.meals.length, "meal")}`, `Backup geladen: ${pl(db.sessions.length, "session")}, ${pl(db.meals.length, "meal")}`), ok ? { label: T("Undo", "Rückgängig"), fn: undoReplace } : null);
  }
  async function undoReplace() {
    const v = await undoGet();
    if (!v) { toast(T("The safety copy is gone.", "Die Sicherheitskopie ist nicht mehr da.")); return; }
    const raw = v.data; db = normDb(raw); buildEx(); buildFoodIndex(); unpackDb(db); upgradeMeals();
    applyPrefs(v.prefs); applyTheme(); await persist(); await undoDrop(); ver++; render();
    toast(T("Previous state restored", "Vorheriger Stand wiederhergestellt"));
  }

  /* ================= 2.0 · First start: three short steps, each can be skipped, under a minute =================
     1 what you track (the rest is hidden, can be switched on under More → App) · 2 how often a week · 3 how to start */
  const programs = () => ({
    full: [T("Full body (2–3×)", "Ganzkörper (2–3×)"), [[T("Full body A", "Ganzkörper A"), [["x:squat", 3, "6–8"], ["x:bench", 3, "6–8"], ["x:latpull", 3, "8–10"], ["x:rdl", 3, "8–10"], ["x:plank", 3, "30–45"]]], [T("Full body B", "Ganzkörper B"), [["x:deadlift", 3, "5"], ["x:ohp", 3, "6–8"], ["x:cable-row", 3, "8–10"], ["x:leg-press", 3, "10–12"], ["x:db-curl", 3, "10–12"]]]]],
    ul: [T("Upper / lower (4×)", "Oberkörper / Unterkörper (4×)"), [[T("Upper A", "Oberkörper A"), [["x:bench", 3, "6–8"], ["x:bb-row", 3, "8–10"], ["x:ohp", 3, "6–8"], ["x:latpull", 3, "8–10"], ["x:pushdown", 2, "10–12"]]], [T("Lower A", "Unterkörper A"), [["x:squat", 3, "5–8"], ["x:rdl", 3, "8–10"], ["x:leg-press", 3, "10–12"], ["x:leg-curl", 3, "10–12"], ["x:calf", 3, "12–15"]]], [T("Upper B", "Oberkörper B"), [["x:incline-db", 3, "8–10"], ["x:cable-row", 3, "10–12"], ["x:db-ohp", 3, "8–10"], ["x:pullup", 3, "6–10"], ["x:lat-raise", 3, "12–15"]]], [T("Lower B", "Unterkörper B"), [["x:deadlift", 3, "5"], ["x:bss", 3, "8–10"], ["x:hip-thrust", 3, "8–10"], ["x:leg-ext", 3, "10–12"], ["x:plank", 3, "30–45"]]]]],
    ppl: [T("Push / pull / legs", "Push / Pull / Beine"), SAMPLE_TPL.map(([n, items]) => [n, items])],
    cali: [T("Calisthenics start", "Calisthenics-Einstieg"), [["Calisthenics", [["x:pushup", 3, "8–12"], ["x:pullup", 3, "3–8"], ["x:dips", 3, "5–10"], ["x:hang-leg", 3, "8–10"], ["c:handstand", 3, "20–30", 0]]]]]
  });
  let onb = null;
  function openOnboarding(manual) {
    onb = { step: 1, areas: new Set(manual ? AREAS.filter(areaOn) : []), goal: db.settings.weekGoal || 3, manual: !!manual };
    $("onb").hidden = false; document.body.classList.add("onbopen"); paintOnb();
  }
  function closeOnb() { $("onb").hidden = true; document.body.classList.remove("onbopen"); db.settings.onb = true; persist(); onb = null; render(); }
  const onbFiles = (other) => `${other ? `<label class="choice filechoice"><b>${esc(T("Data from another app", "Daten aus anderer App"))}</b><span>${esc(T("Hevy or Strong (CSV export)", "Hevy oder Strong (CSV-Export)"))}</span><input type="file" id="onbImport" accept=".csv,text/csv,text/plain"></label>` : ""}
        <label class="choice filechoice"><b>${esc(T("Load a PFT backup", "PFT-Backup laden"))}</b><span>${esc(T("From another phone or the browser", "Von einem anderen Handy oder dem Browser"))}</span><input type="file" id="onbBackup" accept=".json,application/json"></label>`;
  function paintOnb() {
    const o = onb; if (!o) return;
    const dots = `<div class="onb-dots" aria-hidden="true">${[1, 2, 3].map((k) => `<i class="${k <= o.step ? "on" : ""}"></i>`).join("")}</div>`;
    const top = `<div class="onb-top">${dots}<button type="button" class="linkbtn" data-onb="skip">${esc(o.step < 3 ? T("Skip", "Überspringen") : T("Later", "Später"))}</button></div>`;
    let body = "";
    if (o.step === 1) body = `<h2>${esc(T("What do you want to track?", "Was willst du tracken?"))}</h2><p>${esc(T("Pick all that fit – you can change it any time under More.", "Wähle alles, was passt – änderbar jederzeit unter Mehr."))}</p>
      <div class="onb-grid">${["gym", "cali", "run", "hyrox", "fb", "food"].map((k) => `<button type="button" class="onb-opt" data-onb="area" data-k="${k}" aria-pressed="${o.areas.has(k)}">${esc(areaName(k))}</button>`).join("")}</div>
      <button type="button" class="btn primary" data-onb="next">${esc(T("Next", "Weiter"))}</button>`;
    else if (o.step === 2) body = `<h2>${esc(T("How often a week?", "Wie oft pro Woche?"))}</h2><p>${esc(T("Your weekly goal – every sport counts. Three is a good start.", "Dein Wochenziel – jede Sportart zählt. Drei ist ein guter Anfang."))}</p>
      <div class="seg seven">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" data-onb="goal" data-k="${n}" aria-pressed="${n === o.goal}">${n}</button>`).join("")}</div>
      <button type="button" class="btn primary" data-onb="next">${esc(T("Next", "Weiter"))}</button>`;
    else if (o.step === 3 && !liftOn()) {   // 2.0.2 · no strength training: start with your sport (or a meal), no strength plans
      const S = sportsOn();
      body = `<h2>${esc(T("How do you want to start?", "Womit anfangen?"))}</h2><div class="onb-list">${S.map((k, i) => `<button type="button" class="choice${i ? "" : " pri"}" data-onb="sport" data-k="${k}"><b>${esc(k === "run" ? T("Log your first run", "Ersten Lauf eintragen") : k === "hyrox" ? T("Log your first Hyrox session", "Erstes Hyrox-Training eintragen") : T("Log your first football session", "Erstes Fußball-Training eintragen"))}</b><span>${esc(k === "run" ? T("Distance and time – PFT works out your pace", "Strecke und Zeit – PFT rechnet deine Pace") : k === "hyrox" ? T("Training, simulation or race", "Training, Simulation oder Rennen") : T("Training or match", "Training oder Spiel"))}</span></button>`).join("")}
        ${areaOn("food") ? `<button type="button" class="choice${S.length ? "" : " pri"}" data-onb="meal"><b>${esc(T("Log your first meal", "Erste Mahlzeit eintragen"))}</b><span>${esc(T("Just type what you ate", "Einfach eintippen, was du gegessen hast"))}</span></button>` : ""}
        ${onbFiles(S.length > 0)}</div>`;
    } else if (o.step === 3) body = o.sub === "plans" ? `<h2>${esc(T("Pick a plan", "Plan wählen"))}</h2><p>${esc(T("Exercises, sets and reps are ready – change anything later.", "Übungen, Sätze und Wiederholungen sind fertig – alles später änderbar."))}</p>
        <div class="onb-list">${Object.entries(programs()).map(([k, [name, tpls]]) => `<button type="button" class="choice" data-onb="prog" data-k="${k}"><b>${esc(name)}</b><span>${esc(tpls.map((t) => t[0]).join(" · "))}</span></button>`).join("")}</div>
        <button type="button" class="linkbtn" data-onb="back">‹ ${esc(T("Back", "Zurück"))}</button>`
      : `<h2>${esc(T("How do you want to start?", "Womit anfangen?"))}</h2>
        <div class="onb-list"><button type="button" class="choice pri" data-onb="plans"><b>${esc(T("A ready plan", "Fertiger Plan"))}</b><span>${esc(T("Full body, upper/lower, push/pull/legs, calisthenics", "Ganzkörper, Ober-/Unterkörper, Push/Pull/Beine, Calisthenics"))}</span></button>
        <button type="button" class="choice" data-onb="own"><b>${esc(T("My own plan", "Eigener Plan"))}</b><span>${esc(T("Build it from 100+ exercises", "Aus über 100 Übungen zusammenstellen"))}</span></button>
        ${onbFiles(true)}</div>`;
    $("onbBody").innerHTML = top + body;
  }
  function onbApply1() { if (onb.areas.size) { const hide = { ...db.settings.hide }; for (const k of ["gym", "cali", "run", "hyrox", "fb", "food"]) hide[k] = !onb.areas.has(k); db.settings.hide = hide; } }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest && ev.target.closest("[data-onb]"); if (!b || !onb) return;
    const a = b.dataset.onb, k = b.dataset.k; haptic("select");
    if (a === "skip") { if (onb.step === 1) { onb.step = 2; paintOnb(); return; } if (onb.step === 2) { onb.step = 3; paintOnb(); return; } closeOnb(); return; }
    if (a === "area") { if (onb.areas.has(k)) onb.areas.delete(k); else onb.areas.add(k); b.setAttribute("aria-pressed", String(onb.areas.has(k))); return; }
    if (a === "goal") { onb.goal = +k; document.querySelectorAll('[data-onb="goal"]').forEach((x) => x.setAttribute("aria-pressed", String(+x.dataset.k === onb.goal))); return; }
    if (a === "next") { if (onb.step === 1) onbApply1(); if (onb.step === 2) setWeekGoal(onb.goal); onb.step++; if (onb.step === 2 && !liftOn() && !sportsOn().length) onb.step = 3; persist(); paintOnb(); return; }   // only food: no training goal to ask for
    if (a === "sport") { closeOnb(); openAct(null, k); return; }
    if (a === "meal") { closeOnb(); selectTab("food"); openMeal(null); return; }
    if (a === "plans") { onb.sub = "plans"; paintOnb(); return; }
    if (a === "back") { onb.sub = null; paintOnb(); return; }
    if (a === "prog") { const P = programs()[k]; if (!P) return; const made = P[1].map(([name, items]) => ({ id: newId() + Math.random().toString(36).slice(2, 5), name, items: items.map(([ex, sets, reps, lv]) => ({ ex, sets, reps, ...(lv != null ? { lv } : {}) })) })); db.templates = db.templates.concat(made); closeOnb(); toast(T(`${P[0]} is ready – start it on Today`, `${P[0]} ist bereit – auf „Heute“ starten`)); return; }
    if (a === "own") { closeOnb(); selectTab("train"); newTemplate(); return; }
  });
  document.addEventListener("change", (ev) => { const t = ev.target; if (t.id === "onbImport") { closeOnb(); importOther(t); } if (t.id === "onbBackup") { closeOnb(); importBackup(t); } });
  /* ================= 2.0 · plans: long-press for order and archive ================= */
  const tplLong = { t: 0, x: 0, y: 0, id: null, fired: false };
  function tplLongStart(ev) {
    const el = ev.target.closest && ev.target.closest("[data-tpl-long]"); if (!el || (ev.touches && ev.touches.length > 1)) return;
    const pt = ev.touches ? ev.touches[0] : ev; tplLong.x = pt.clientX; tplLong.y = pt.clientY; tplLong.id = el.dataset.tplLong; tplLong.fired = false;
    clearTimeout(tplLong.t); tplLong.t = setTimeout(() => { tplLong.fired = true; haptic("medium"); openTplMenu(tplLong.id); }, 480);
  }
  const tplLongMove = (ev) => { if (!tplLong.id) return; const pt = ev.touches ? ev.touches[0] : ev; if (Math.hypot(pt.clientX - tplLong.x, pt.clientY - tplLong.y) > 9) { clearTimeout(tplLong.t); tplLong.id = null; } };
  const tplLongEnd = () => { clearTimeout(tplLong.t); tplLong.id = null; };
  document.addEventListener("touchstart", tplLongStart, { passive: true }); document.addEventListener("touchmove", tplLongMove, { passive: true }); document.addEventListener("touchend", tplLongEnd);
  document.addEventListener("mousedown", (ev) => { if (ev.button === 0 && !("ontouchstart" in window)) tplLongStart(ev); }); document.addEventListener("mousemove", tplLongMove); document.addEventListener("mouseup", tplLongEnd);
  document.addEventListener("click", (ev) => { if (tplLong.fired && ev.target.closest && ev.target.closest("[data-tpl-long]")) { ev.preventDefault(); ev.stopPropagation(); tplLong.fired = false; } }, true);
  document.addEventListener("contextmenu", (ev) => { if (ev.target.closest && ev.target.closest("[data-tpl-long]")) ev.preventDefault(); });
  function openTplMenu(id) {
    const t = tplById(id); if (!t) return;
    const act = db.templates.filter((x) => !x.arch), k = act.indexOf(t);
    const move = (dir) => { const o = act[k + dir]; if (!o) return; const i = db.templates.indexOf(t), j = db.templates.indexOf(o); db.templates[i] = o; db.templates[j] = t; persist(); render(); };
    const btns = t.arch ? [{ label: T("Make active again", "Wieder aktiv"), cls: "primary", fn: () => { delete t.arch; persist(); render(); toast(T(`${t.name || "Plan"} is active again`, `${t.name || "Plan"} ist wieder aktiv`)); } }]
      : [...(k > 0 ? [{ label: T("↑ Move up", "↑ Nach oben"), fn: () => move(-1) }] : []), ...(k < act.length - 1 ? [{ label: T("↓ Move down", "↓ Nach unten"), fn: () => move(1) }] : []),
        { label: T("Archive", "Archivieren"), fn: () => { t.arch = true; if (db.settings.tplNext && db.settings.tplNext.id === t.id) db.settings.tplNext = null; persist(); render(); toast(T(`${t.name || "Plan"} archived – it's no longer suggested`, `${t.name || "Plan"} archiviert – wird nicht mehr vorgeschlagen`), { label: T("Undo", "Rückgängig"), fn: () => { delete t.arch; persist(); render(); } }); } }];
    ask(t.name || T("Plan", "Plan"), `<p>${esc(t.arch ? T("Archived plans aren't suggested on Today. Your workouts stay.", "Archivierte Pläne werden auf „Heute“ nicht vorgeschlagen. Deine Trainings bleiben.") : T(`Place ${k + 1} of ${act.length}. Up next is always the plan after the one you trained last.`, `Platz ${k + 1} von ${act.length}. Vorgeschlagen wird immer der Plan nach dem zuletzt trainierten.`))}</p>`, btns.concat([{ label: T("Close", "Schließen") }]));
  }
  /* ================= 2.0 · Import from Hevy / Strong ================= */
  let impLoading = null, impRes = null, impText = "";
  function loadImportLib() {
    if (window.PFTIMPORT) return Promise.resolve();
    if (!impLoading) impLoading = new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "import.js?v=3b81c7bc"; sc.onload = () => res(); sc.onerror = () => { impLoading = null; rej(new Error("import.js")); }; document.head.appendChild(sc); });
    return impLoading;
  }
  async function importOther(input) {
    const file = input.files && input.files[0]; input.value = ""; if (!file) return;
    try { await loadImportLib(); } catch { toast(T("The importer couldn't be loaded – are you online?", "Der Import konnte nicht geladen werden – bist du online?")); return; }
    try { impText = await file.text(); } catch { toast(T("The file couldn't be read", "Die Datei konnte nicht gelesen werden")); return; }
    importRead();
  }
  function importRead(unit, dunit) {
    const r = window.PFTIMPORT.read(impText, unit, dunit);
    if (r.error) { toast(T("Not a Hevy or Strong export (CSV) – nothing was changed.", "Kein Hevy- oder Strong-Export (CSV) – nichts wurde geändert.")); return; }
    if (r.needUnit) { ask(T("Which unit are the weights in?", "In welcher Einheit sind die Gewichte?"), `<p>${esc(T("The file doesn't say whether the weights are kg or lb.", "Die Datei sagt nicht, ob die Gewichte kg oder lb sind."))}</p>`, [{ label: "kg", cls: "primary", fn: () => importRead("kg", dunit) }, { label: "lb", fn: () => importRead("lb", dunit) }, { label: T("Cancel", "Abbrechen") }]); return; }
    if (r.needDist) { ask(T("Which unit are the distances in?", "In welcher Einheit sind die Strecken?"), `<p>${esc(T("The file contains runs or other cardio, but doesn't say whether the distances are km or miles.", "Die Datei enthält Läufe oder anderes Cardio, sagt aber nicht, ob die Strecken Kilometer oder Meilen sind."))}</p>`, [{ label: "km", cls: "primary", fn: () => importRead(unit, "km") }, { label: T("miles", "Meilen"), fn: () => importRead(unit, "mi") }, { label: T("Cancel", "Abbrechen") }]); return; }
    if (!r.workouts.length) { toast(T("No workouts with sets found in the file.", "In der Datei sind keine Trainings mit Sätzen.")); return; }
    impRes = r;
    const opts = [...EX.values()].filter((x) => !x.hidden && !x.missing).sort((a, b) => exName(a).localeCompare(exName(b), LANG));
    // not quite certain → on top and marked; new exercises get a muscle group from the name
    const L = r.names.map((o, k) => ({ o, k, m: window.PFTIMPORT.match(o.name), g: window.PFTIMPORT.groupFor(o.name) })).sort((a, b) => (a.m.sure === b.m.sure ? b.o.n - a.o.n : a.m.sure ? 1 : -1));
    const rows = L.map(({ o, k, m, g }) => `<div class="maprow${m.sure ? "" : " unsure"}"><span class="mn">${esc(o.name)}<small>${esc(pl(o.n, "workout"))}${m.sure ? "" : ` · <b>${esc(T("please check", "bitte prüfen"))}</b>${m.near ? ` – ${esc(T(`similar to ${exName(exOf(m.near))}`, `ähnlich wie ${exName(exOf(m.near))}`))}` : ""}`}</small></span>
      <span class="mapsel"><select class="psel" data-imp="${k}" aria-label="${esc(o.name)}"><option value="">${esc(T("➕ Create new", "➕ Neu anlegen"))}</option>${opts.map((x) => `<option value="${esc(x.id)}"${x.id === m.id ? " selected" : ""}>${esc(exName(x))}</option>`).join("")}</select>
      <select class="psel" data-impg="${k}" aria-label="${esc(T(`Muscle group for ${o.name}`, `Muskelgruppe für ${o.name}`))}"${m.id ? " hidden" : ""}>${GROUPS.map((x) => `<option value="${esc(x)}"${x === g ? " selected" : ""}>${esc(groupName(x))}</option>`).join("")}</select></span></div>`).join("");
    const df = (iso) => dateFmt.format(isoDate(iso)), un = L.filter((x) => !x.m.sure).length;
    ask(T(`Import from ${r.app === "hevy" ? "Hevy" : "Strong"}`, `Import aus ${r.app === "hevy" ? "Hevy" : "Strong"}`), `<dl class="impprev"><div><dt>${esc(T("Workouts", "Trainings"))}</dt><dd>${nf0.format(r.lifts)}</dd></div>${r.runs ? `<div><dt>${esc(T("Runs", "Läufe"))}</dt><dd>${nf0.format(r.runs)}</dd></div>` : ""}${r.others ? `<div><dt>${esc(T("Other sports", "Andere Sportarten"))}</dt><dd>${nf0.format(r.others)}</dd></div>` : ""}<div><dt>${esc(T("Period", "Zeitraum"))}</dt><dd>${esc(df(r.from))} – ${esc(df(r.to))}</dd></div><div><dt>${esc(T("Exercises", "Übungen"))}</dt><dd>${nf0.format(r.names.length)}</dd></div><div><dt>${esc(T("Not recognised", "Nicht erkannt"))}</dt><dd>${nf0.format(r.bad + r.skipped.length)} ${esc(T("rows", "Zeilen"))}</dd></div></dl>
      ${r.skipped.length ? `<p class="hint">${esc(T(`Rows PFT can't use, not imported: ${[...new Set(r.skipped)].slice(0, 4).join(", ")}${new Set(r.skipped).size > 4 ? " …" : ""}`, `Zeilen, die PFT nicht verwenden kann, werden nicht importiert: ${[...new Set(r.skipped)].slice(0, 4).join(", ")}${new Set(r.skipped).size > 4 ? " …" : ""}`))}</p>` : ""}
      ${r.unknownCols.length ? `<p class="hint">${esc(T(`Unknown columns, ignored: ${r.unknownCols.join(", ")}`, `Unbekannte Spalten, ignoriert: ${r.unknownCols.join(", ")}`))}</p>` : ""}
      ${rows ? `<span class="label">${esc(T("Match the exercises", "Übungen zuordnen"))}</span>${un ? `<p class="hint">${esc(T("Other equipment or another variant gets its own exercise, so your history stays right. Please check the marked ones.", "Anderes Gerät oder eine andere Variante bekommt eine eigene Übung, damit dein Verlauf stimmt. Die markierten bitte prüfen."))}</p>` : ""}<div class="maplist">${rows}</div>` : ""}`,
      [{ label: T("Import", "Importieren"), cls: "primary", fn: importCommit }, { label: T("Cancel", "Abbrechen") }]);
    impRes.map = Object.fromEntries(L.map((x) => [x.o.name, x.m.id])); impRes.groups = Object.fromEntries(L.map((x) => [x.o.name, x.g]));
  }
  document.addEventListener("change", (ev) => {
    const t = ev.target; if (!t.dataset || !impRes) return;
    if (t.dataset.imp != null) { impRes.map[impRes.names[+t.dataset.imp].name] = t.value; const g = document.querySelector(`select[data-impg="${t.dataset.imp}"]`); if (g) g.hidden = !!t.value; }
    if (t.dataset.impg != null) impRes.groups[impRes.names[+t.dataset.impg].name] = t.value;
  });
  function importCommit() {
    if (!impRes) return;
    const out = window.PFTIMPORT.build(impRes, impRes.map || {}, impRes.groups || {});
    if (!out.sessions.length) { toast(out.dup ? T("Already imported – nothing new.", "Schon importiert – nichts Neues.") : T("Nothing to import.", "Nichts zu importieren.")); impRes = null; return; }
    db.exercises = db.exercises.concat(out.newEx); db.sessions = db.sessions.concat(out.sessions);
    db.settings.lastImport = { at: new Date().toISOString(), app: impRes.app, ids: out.sessions.map((x) => x.id), ex: out.newEx.map((e) => e.id) };
    db.settings.onb = true; persist(); ver++; render(); impRes = null;
    toast(T(`${pl(out.sessions.length, "session")} imported${out.dup ? ` · ${out.dup} already there` : ""}`, `${pl(out.sessions.length, "session")} importiert${out.dup ? ` · ${out.dup} schon da` : ""}`), { label: T("Undo", "Rückgängig"), fn: importUndo }, 10000);
  }
  function importUndo() {
    const L = db.settings.lastImport; if (!L) return;
    const ids = new Set(L.ids), ex = new Set(L.ex);
    db.sessions = db.sessions.filter((x) => !ids.has(x.id));
    const used = new Set(db.sessions.flatMap((x) => (x.ex || []).map((e) => e.id)));
    db.exercises = db.exercises.filter((e) => !ex.has(e.id) || used.has(e.id));
    // an earlier import (the other app) can be undone next
    const rest = db.sessions.filter((x) => /^imp-/.test(x.id)).sort((a, b) => (b.created || "").localeCompare(a.created || "")), app2 = rest.length ? rest[0].imp || L.app : "";
    const ids2 = rest.filter((x) => (x.imp || app2) === app2);
    db.settings.lastImport = ids2.length ? { at: ids2[0].created || new Date().toISOString(), app: app2, ids: ids2.map((x) => x.id), ex: db.exercises.filter((e) => /^u:imp-/.test(e.id)).map((e) => e.id) } : null; persist(); ver++; render(); toast(T("Import undone", "Import rückgängig gemacht"));
  }
  /* 2.0 · delete everything – with a backup offer first and typing the word to confirm */
  function askWipe() {
    const word = T("DELETE", "LÖSCHEN");
    ask(T("Delete all data?", "Alle Daten löschen?"), `<p>${esc(T(`All workouts, meals, weights, plans and settings on this ${deviceName} are deleted. This can't be undone.`, `Alle Trainings, Mahlzeiten, Gewichte, Pläne und Einstellungen auf diesem ${deviceName} werden gelöscht. Das lässt sich nicht rückgängig machen.`))}</p>
      <button type="button" class="btn" data-action="export-json">${esc(T("Save a backup first", "Erst ein Backup sichern"))}</button>
      <label class="field"><span class="hint">${esc(T(`Type ${word} to confirm`, `Zum Bestätigen ${word} eintippen`))}</span><input id="wipeWord" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>`,
      [{ label: T("Delete everything", "Alles löschen"), cls: "danger", fn: () => { const v = (($("wipeWord") || {}).value || "").trim().toUpperCase(); if (v !== word) { toast(T(`Not deleted – please type ${word}.`, `Nicht gelöscht – bitte ${word} eintippen.`)); return; } wipeAll(); } }, { label: T("Cancel", "Abbrechen") }]);
  }
  async function wipeAll() {
    draft = null; saveDraft(); stopRest(); await flushSave();
    db = blank(); db.settings.onb = false;
    try { for (const k of [KEY, DRAFT_KEY, REST_KEY, BACKUP_KEY, UNDO_LS, "pft.theme"]) localStorage.removeItem(k); } catch { /* ignore */ }
    if (idb) { try { await idbDo("readwrite", (st) => st.clear()); } catch { /* ignore */ } }
    await persist(); location.reload();
  }

  /* ================= Sample data ================= */
  const SAMPLE_TPL = [
    ["Push", [["x:bench", 3, "6–8"], ["x:db-ohp", 3, "8–10"], ["x:incline-db", 3, "8–12"], ["x:lat-raise", 3, "12–15"], ["x:pushdown", 3, "10–12"]]],
    ["Pull", [["x:deadlift", 3, "5"], ["x:pullup", 3, "6–10"], ["x:bb-row", 3, "8–10"], ["x:face-pull", 3, "12–15"], ["x:db-curl", 3, "10–12"]]],
    [T("Legs", "Beine"), [["x:squat", 3, "5–8"], ["x:rdl", 3, "8–10"], ["x:leg-press", 3, "10–12"], ["x:leg-curl", 3, "10–12"], ["x:calf", 3, "12–15"], ["x:plank", 3, ""]]]
  ];
  function loadSampleTemplates(example) {
    const out = SAMPLE_TPL.map(([name, items]) => ({ id: newId() + name.length, name, items: items.map(([ex, sets, reps]) => ({ ex, sets, reps })), ...(example ? { example: true } : {}) }));
    out.push({ id: newId() + "cs", name: T("Skills", "Skills"), items: [{ ex: "c:handstand", sets: 4, reps: "20–30", lv: 1 }, { ex: "c:front-lever", sets: 4, reps: "8–12", lv: 1 }, { ex: "c:muscle-up", sets: 3, reps: "3–5", lv: 1 }, { ex: "c:lsit", sets: 3, reps: "10–20", lv: 1 }], ...(example ? { example: true } : {}) });
    db.templates = db.templates.concat(out); persist(); return out;
  }
  /* two sample simulations (Men): parts + changes = 1:22:14 and 1:25:48 */
  const exHx = (late) => { const t = late ? [285, 272, 291, 198, 296, 301, 302, 345, 305, 295, 303, 128, 311, 318, 331, 412] : [289, 279, 301, 214, 309, 322, 316, 371, 318, 301, 320, 131, 327, 334, 352, 436], sum = t.reduce((a, b) => a + b, 0), rox = (late ? 4934 : 5148) - sum, seg = hxPlan("full", HX_W.m).map((g, i) => ({ ...g, t: t[i] }));
    for (let i = 0, left = rox; i < 15; i++) { const r = i === 14 ? left : Math.round(rox / 15); seg[i].rx = r; left -= r; } return { f: "full", cat: "m", seg }; };
  function loadExamples() {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const tpls = loadSampleTemplates(true), today = todayISO(), ws = weekStart(today), sessions = [];
    const start = { "x:bench": 70, "x:db-ohp": 18, "x:incline-db": 22, "x:lat-raise": 8, "x:pushdown": 25, "x:deadlift": 110, "x:pullup": 0, "x:bb-row": 60, "x:face-pull": 15, "x:db-curl": 12, "x:squat": 85, "x:rdl": 70, "x:leg-press": 140, "x:leg-curl": 35, "x:calf": 60 };
    const inc = { "x:bench": 1.25, "x:deadlift": 2.5, "x:squat": 2.5, "x:rdl": 1.7, "x:leg-press": 4, "x:bb-row": 1.25 };
    const stamp = new Date().toISOString();
    for (let w = 11; w >= 0; w--) {
      const wk = addDays(ws, -7 * w), prog = 11 - w;
      [[0, 0], [2, 1], [4, 2]].forEach(([day, ti]) => {
        const date = addDays(wk, day); if (date > today || (w === 3 && ti === 2) || (w === 7 && ti === 1)) return;
        const t = tpls[ti];
        const ex = t.items.map((it) => {
          const x = exOf(it.ex), rr = String(it.reps).match(/\d+/g) || ["10"], lo = +rr[0], hi = +(rr[1] || rr[0]);
          const sets = [];
          if (it.ex === "x:bench" || it.ex === "x:squat" || it.ex === "x:deadlift") sets.push({ w: Math.round(start[it.ex] * 0.5 / 2.5) * 2.5, r: 8, wu: 1 });
          for (let k = 0; k < it.sets; k++) {
            if (x.kind === "time") { sets.push({ t: 45 + prog * 3 + Math.round(rnd() * 10) }); continue; }
            if (x.kind === "bw") { sets.push({ w: prog > 8 ? 5 : 0, r: Math.max(4, 6 + Math.floor(prog / 3) - k + (rnd() > 0.6 ? 1 : 0)) }); continue; }
            const base = start[it.ex] || 20, step = inc[it.ex] || 0.6;
            const wt = Math.round((base + step * 2 * Math.floor(prog / 2)) / 1.25) * 1.25;
            sets.push({ w: wt, r: clamp(hi - k - (rnd() > 0.7 ? 1 : 0) + (prog % 3 === 2 ? 1 : 0), lo - 1, hi) });
          }
          return { id: it.ex, sets, tr: it.reps };
        });
        sessions.push({ id: newId() + w + ti, sport: "gym", date, time: "18:" + pad(Math.floor(rnd() * 50)), dur: (55 + Math.floor(rnd() * 25)) * 60, name: t.name, tpl: t.id, ex, note: "", created: stamp, example: true });
      });
      // calisthenics on Saturdays: handstand, front lever, muscle-up, L-sit with slowly rising levels
      { const date = addDays(wk, 5); if (date <= today) {
        const lvH = prog < 5 ? 0 : prog < 9 ? 1 : 2, lvF = prog < 4 ? 0 : prog < 8 ? 1 : 2, lvM = prog < 6 ? 0 : 1, lvL = prog < 3 ? 0 : prog < 8 ? 1 : 2;
        const hold = (lv, base) => Array.from({ length: 3 }, () => ({ t: Math.round(base + (prog % 4) * 4 + rnd() * 6) }));
        const ex = [
          { id: "c:handstand", lv: lvH, sets: hold(lvH, lvH === 2 ? 8 : 25) },
          { id: "c:front-lever", lv: lvF, sets: hold(lvF, lvF === 2 ? 4 : 9) },
          { id: "c:muscle-up", lv: lvM, sets: Array.from({ length: 3 }, (_, k) => ({ w: 0, r: Math.max(1, 3 + (prog % 3) - k) })) },
          { id: "c:lsit", lv: lvL, sets: hold(lvL, 10) },
          { id: "x:dips", sets: Array.from({ length: 3 }, (_, k) => ({ w: 0, r: 10 + Math.floor(prog / 2) - k })) }
        ];
        sessions.push({ id: newId() + "c" + w, sport: "cali", date, time: "10:30", dur: 65 * 60, name: "Skills", tpl: tpls[3].id, ex, note: "", created: stamp, example: true });
      } }
      [[1, 6 + Math.round(rnd() * 3), "Locker"], [6, 9 + Math.round(rnd() * 5), w % 3 === 0 ? "Langer Lauf" : "Tempo"]].forEach(([day, km, kind]) => {
        const date = addDays(wk, day); if (date > today) return;
        const pace = (kind === "Tempo" ? 300 : 340) - prog * 2 + Math.round(rnd() * 12);
        sessions.push({ id: newId() + "r" + w + day, sport: "run", date, time: "07:30", dur: Math.round(pace * km), dist: km, kind, rpe: kind === "Tempo" ? 7 : 4, note: "", created: stamp, example: true });
      });
      if (w % 2 === 0) { const date = addDays(wk, 3); if (date <= today) sessions.push({ id: newId() + "h" + w, sport: "hyrox", date, time: "19:00", dur: w === 4 ? 82 * 60 + 14 : w === 10 ? 85 * 60 + 48 : 60 * 60, kind: w === 4 || w === 10 ? "Simulation" : "Training", ...(w === 4 || w === 10 ? { dist: 8, hx: exHx(w === 4) } : {}), rpe: w === 4 ? 9 : 7, note: w === 4 ? T("Wall balls at the end were hard", "Wall Balls am Ende hart") : "", created: stamp, example: true }); }
      { const date = addDays(wk, 6); if (date <= today && w % 4 !== 1) sessions.push({ id: newId() + "f" + w, sport: "fb", date, time: "15:00", dur: (w % 2 ? 90 : 75) * 60, kind: w % 2 ? "Spiel" : "Training", ...(w % 2 && rnd() > 0.5 ? { goals: 1 } : {}), ...(w % 2 && rnd() > 0.6 ? { assists: 1 } : {}), rpe: 7, note: "", created: stamp, example: true }); }
    }
    // the latest push day in a different order: incline press and shoulder press first, bench press third (and a bit weaker)
    { const pu = sessions.filter((q) => q.tpl === tpls[0].id).pop(), bi = pu ? pu.ex.findIndex((e) => e.id === "x:bench") : -1;
      if (bi === 0) { const b = pu.ex.splice(0, 1)[0]; pu.ex.splice(2, 0, b); b.sets.forEach((q) => { if (!q.wu) q.r = Math.max(4, q.r - 2); }); const inc = pu.ex.find((e) => e.id === "x:incline-db"); if (inc) inc.sets.forEach((q) => { q.r += 1; }); [pu.ex[0], pu.ex[1]] = [pu.ex[1], pu.ex[0]]; } }
    // a week of meals
    const MENU = [
      ["breakfast", "07:45", T("4 eggs, 2 slices wholegrain bread, 1 tbsp butter, 1 banana", "4 Eier, 2 Scheiben Vollkornbrot, 1 EL Butter, 1 Banane")],
      ["breakfast", "07:45", T("80 g oats, 300 ml milk, 1 scoop whey, 1 handful berries", "80 g Haferflocken, 300 ml Milch, 1 Messlöffel Whey, 1 Handvoll Beeren")],
      ["lunch", "12:30", T("200 g chicken breast, 250 g rice, 200 g broccoli, 1 tbsp olive oil", "200 g Hähnchenbrust, 250 g Reis, 200 g Brokkoli, 1 EL Olivenöl")],
      ["lunch", "12:30", T("1 serving pasta, 125 g mince, 1 serving tomato sauce, 1 tbsp parmesan", "1 Portion Nudeln, 125 g Hackfleisch, 1 Portion Tomatensoße, 1 EL Parmesan")],
      ["snack", "16:00", T("1 skyr, 1 handful almonds, 1 apple", "1 Skyr, 1 Handvoll Mandeln, 1 Apfel")],
      ["dinner", "19:30", T("salmon 150 g, 2 potatoes, salad, 1 tbsp olive oil", "Lachs 150 g, 2 Kartoffeln, Salat, 1 EL Olivenöl")],
      ["dinner", "19:30", T("2 wraps, 150 g chicken, 1 avocado, 1 tomato, 30 g cheese", "2 Wraps, 150 g Hähnchen, 1 Avocado, 1 Tomate, 30 g Käse")],
      ["snack", "21:30", T("250 g quark, 1 tsp honey", "250 g Magerquark, 1 TL Honig")]
    ];
    const meals = [];
    for (let d = 20; d >= 0; d--) {   // 2.0: three weeks + daily weight, so the calorie estimate and goal suggestion can be tried
      const date = addDays(today, -d);
      [[0, 1], [2, 3], [4], [5, 6], [7]].forEach((opts, k) => {
        if (d === 0 && k > 2) return;
        const [type, time, text] = MENU[opts[(d + k) % opts.length]];
        const items = parseMeal(text, {}).filter((x) => x.food).map(itemFromParse);
        meals.push({ id: newId() + "m" + d + k, date, time, type, items, example: true });
      });
    }
    { const have = new Set(db.weights.map((w) => w.date)); for (let d = 27; d >= 0; d--) { const date = addDays(today, -d); if (have.has(date) || (d % 7 === 3)) continue; db.weights.push({ date, kg: Math.round((82.6 - (27 - d) * 0.035 + (rnd() - 0.5) * 0.6) * 10) / 10, example: true }); } db.weights.sort((a, b) => a.date.localeCompare(b.date)); }
    if (!db.settings.kGoal || !db.settings.kGoal.mode) db.settings.kGoal = { mode: "lose", pace: 0.5, asked: "" };
    // two "My meals" – the porridge with adjustable amounts
    const myMeals = [[T("Porridge", "Porridge"), "breakfast", T("80 g oats, 30 g almonds, 150 ml milk, 20 g honey, half an apple, 1 banana, 40 g peanut butter", "Haferflocken 80g, Mandeln 30g, Milch 150g, Honig 20g, halber Apfel, 1 Banane, Erdnussbutter 40g")],
      [T("Post-workout shake", "Shake nach dem Training"), "snack", T("1 scoop whey, 300 ml milk, 1 banana", "1 Messlöffel Whey, 300 ml Milch, 1 Banane")]]
      .map(([name, type, text], i) => ({ id: newId() + "t" + i, name, type, items: parseMeal(text, {}).filter((x) => x.food).map(itemFromParse), created: today, used: 0, example: true }));
    db.sessions = db.sessions.concat(sessions); db.meals = db.meals.concat(meals); db.mealTpls = db.mealTpls.concat(myMeals); persist(); render();
    toast(T(`${sessions.length} sample sessions and ${meals.length} meals loaded`, `${sessions.length} Beispiel-Einheiten und ${meals.length} Mahlzeiten geladen`));
  }
  function clearExamples() {
    db.sessions = db.sessions.filter((s) => !s.example); db.templates = db.templates.filter((t) => !t.example); db.meals = db.meals.filter((m) => !m.example); db.mealTpls = db.mealTpls.filter((m) => !m.example); db.weights = db.weights.filter((w) => !w.example);
    persist(); render(); toast(T("Sample data removed", "Beispieldaten entfernt"));
  }

  /* ================= Toast ================= */
  let toastTimer;
  function toast(msg, action, ms) {
    const t = $("toast"); t.textContent = "";
    const span = document.createElement("span"); span.textContent = unitize(msg); t.appendChild(span);
    if (action) { const b = document.createElement("button"); b.className = "toastbtn"; b.type = "button"; b.textContent = action.label; b.addEventListener("click", () => { t.hidden = true; action.fn(); }); t.appendChild(b); }
    t.style.bottom = rest ? "calc(96px + env(safe-area-inset-bottom, 0px))" : "";
    t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms || (action ? 7000 : 3000));
  }

  /* ================= Full-screen chart with replay ================= */
  const sim = { playing: false, t: 0, speed: 1, raf: 0, last: 0 };
  const fullChart = () => charts.find((c) => c.id === state.full);
  function drawFull() {
    const c = fullChart(); if (!c) return;
    const n = c.cfg.points.length, landscape = window.innerWidth > window.innerHeight && window.innerHeight < 500;
    const h = landscape ? Math.max(200, window.innerHeight - 40) : Math.max(240, Math.min(520, window.innerHeight - 330));
    drawChart($("fullChart"), { ...c.cfg, height: h, reveal: sim.t >= n - 1 ? null : sim.t, onScrub: (i) => scrubTo(c, i, $("fullVal"), $("fullSub")) });
    $("fullSlider").value = n > 1 ? String(sim.t / (n - 1)) : "1";
    if (sim.playing || sim.t < n - 1) { const i = clamp(Math.round(sim.t), 0, n - 1); scrubTo(c, i, $("fullVal"), $("fullSub")); } else scrubTo(c, null, $("fullVal"), $("fullSub"));
  }
  function renderFull() { const c = fullChart(); if (!c) { closeFull(); return; } $("fullTitle").textContent = c.hero.label; drawFull(); }
  function openFull(id) { const c = charts.find((x) => x.id === id); if (!c) return; state.full = id; sim.t = c.cfg.points.length - 1; $("full").hidden = false; document.body.classList.add("fullmode"); renderFull(); }
  function closeFull() { simPause(); state.full = null; $("full").hidden = true; document.body.classList.remove("fullmode"); }
  const updatePlayBtn = () => { $("fullPlay").textContent = sim.playing ? T("❚❚ Pause", "❚❚ Pause") : T("▶ Replay", "▶ Abspielen"); };
  function simFrame(ts) {
    const c = fullChart(); if (!c || !sim.playing) return;
    const n = c.cfg.points.length, dt = sim.last ? ts - sim.last : 16; sim.last = ts;
    const dur = clamp(n * 220, 2500, 9000) / sim.speed;
    sim.t = Math.min(n - 1, sim.t + (dt / dur) * (n - 1));
    drawFull();
    if (sim.t >= n - 1) { simPause(); drawFull(); return; }
    sim.raf = requestAnimationFrame(simFrame);
  }
  function simPlay() { const c = fullChart(); if (!c) return; const n = c.cfg.points.length; if (sim.t >= n - 1) sim.t = 0; sim.playing = true; sim.last = 0; updatePlayBtn(); sim.raf = requestAnimationFrame(simFrame); }
  function simPause() { sim.playing = false; cancelAnimationFrame(sim.raf); updatePlayBtn(); }
  $("fullSlider").addEventListener("input", (e) => { const c = fullChart(); if (!c) return; simPause(); sim.t = +e.target.value * (c.cfg.points.length - 1); drawFull(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (scanOpen()) closeScan(); else if (state.full) closeFull(); else if (sheetOpen()) closeSheetsAnimated(); } });

  /* ================= Gestures (from PFM) ================= */
  const easeOut = "cubic-bezier(.2,.7,.3,1)";
  const vel = (g) => { const n = g.samples.length; if (n < 2) return 0; const a = g.samples[Math.max(0, n - 5)], b = g.samples[n - 1]; return (b.p - a.p) / Math.max(1, b.t - a.t); };
  const sample = (g, p) => { g.samples.push({ p, t: performance.now() }); if (g.samples.length > 8) g.samples.shift(); };
  let gest = null, gRaf = 0;
  const frame = (fn) => { if (!gRaf) gRaf = requestAnimationFrame(() => { gRaf = 0; fn(); }); };
  /* 1. Swipe right to go back – from the left edge (like PFM) or anywhere on the page, the page you came from is visible underneath */
  const NO_SWIPE = "input, textarea, select, .chart, .chiprow, .full, [contenteditable]";
  function backStart() {
    const prev = state.stack.length >= 2 ? state.stack[state.stack.length - 2] : (state.stacks[state.stack[0].from] || [])[(state.stacks[state.stack[0].from] || []).length - 1], u = $("under");
    u.innerHTML = prev && prev.snap ? `<div class="app" style="transform:translateY(${-(prev.scroll || 0)}px)"><main class="${esc(prev.snapCls || "view")}">${prev.snap}</main></div><div class="under-dim"></div>` : `<div class="under-dim"></div>`;
    u.hidden = false; document.body.classList.add("swiping"); $("app").classList.add("dragging");
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  function backPaint(dx) {
    const W = window.innerWidth, f = Math.min(1, dx / W), app = $("app"), u = $("under"), inner = u.firstElementChild, dim = u.lastElementChild;
    app.style.transform = `translate3d(${dx}px,0,0)`;
    if (inner && inner !== dim) inner.style.translate = `${-0.28 * W * (1 - f)}px 0`;
    dim.style.opacity = String(0.5 * (1 - f));
  }
  function backFinish(go2) {
    const app = $("app"), u = $("under"), W = window.innerWidth, inner = u.firstElementChild, dim = u.lastElementChild;
    app.style.transition = `transform .26s ${easeOut}`; dim.style.transition = `opacity .26s ${easeOut}`;
    if (inner && inner !== dim) inner.style.transition = `translate .26s ${easeOut}`;
    if (go2) { app.style.transform = `translate3d(${W}px,0,0)`; dim.style.opacity = "0"; if (inner && inner !== dim) inner.style.translate = "0 0"; }
    else { app.style.transform = "translate3d(0,0,0)"; dim.style.opacity = "0.5"; if (inner && inner !== dim) inner.style.translate = `${-0.28 * W}px 0`; }
    setTimeout(() => {
      if (go2) { state.enter = false; state.noBackAnim = true; goBack(); }
      app.style.transition = "none"; app.style.transform = ""; app.classList.remove("dragging");
      u.hidden = true; u.innerHTML = ""; document.body.classList.remove("swiping");
    }, 270);
  }
  /* 2. Pull down on the main menu to get back to the start screen; swipe the start screen up to leave it */
  function splashPaint(y) { $("splash").style.transform = `translate3d(0,${y}px,0)`; }
  function splashShowForPull() { const sp = $("splash"); sp.classList.remove("gone"); sp.classList.add("static", "dragging"); sp.style.transition = "none"; sp.style.opacity = "1"; sp.hidden = false; splashPaint(-window.innerHeight); placeSplash(true); }
  function splashSettle(show) {
    const sp = $("splash"), H = window.innerHeight;
    sp.classList.remove("dragging"); sp.style.transition = `transform .32s ${easeOut}`;
    if (show) { splashPaint(0); splashDone = false; setTimeout(() => { sp.style.transition = ""; sp.style.transform = ""; }, 330); }
    else { splashPaint(-H); splashDone = true; setTimeout(() => { sp.hidden = true; sp.style.transition = ""; sp.style.transform = ""; sp.classList.remove("static"); }, 330); }
  }
  /* 3. Drag a sheet down by its top edge (or anywhere while it is scrolled to the top) to close it */
  function sheetPaint(g) { g.sheet.style.transform = `translate3d(0,${g.d}px,0)`; $("backdrop").style.opacity = String(1 - Math.min(0.85, g.d / (g.sheet.offsetHeight || 1))); }
  document.addEventListener("touchstart", (e) => {
    gest = null;
    if (e.touches.length !== 1 || state.full || scanOpen()) return;
    const t = e.touches[0], base = { x: t.clientX, y: t.clientY, d: 0, active: false, samples: [] };
    const sh = sheetOpen();
    if (sh) {
      if (!sh.contains(e.target)) return;
      const r = sh.getBoundingClientRect(), head = t.clientY - r.top < 64;
      if (!head && (sh.scrollTop > 0 || e.target.closest("input, select, textarea, .chiprow, .chips, .pills"))) return;
      gest = { ...base, kind: "sheet", sheet: sh, head };
      return;
    }
    const sp = $("splash");
    if (!splashDone && !sp.hidden) { gest = { ...base, kind: "splashUp" }; return; }
    if (!splashDone) return;
    if (canBack()) {
      if (e.target.closest(".swipe.open")) return;
      if (t.clientX <= 44) { gest = { ...base, kind: "back", edge: true }; return; }
      // in a workout and in the meal editor only from the left edge – so a swipe between the set rows never leaves by accident
      const topv = state.stack[state.stack.length - 1].v;
      if (topv === "live" || topv === "meal") return;
      if (!e.target.closest(NO_SWIPE)) { gest = { ...base, kind: "back", edge: false }; return; }
    }
    if (state.stack.length === 1 && state.tab === "today" && window.scrollY <= 0 && !e.target.closest("#tabbar")) gest = { ...base, kind: "pull" };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    const g = gest; if (!g) return;
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.active) {
      if (g.kind === "back") {
        if (Math.abs(dy) > 12 && Math.abs(dy) > dx * (g.edge ? 1.2 : 0.85)) { gest = null; return; }
        if (dx < (g.edge ? 6 : 14)) { if (dx < -10) gest = null; return; }
        g.active = true; g.x = t.clientX - 8; backStart();
      } else {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { gest = null; return; }
        const want = g.kind === "splashUp" ? -dy : dy;
        if (want < 6) { if (want < -8) gest = null; return; }
        if (g.kind === "pull" && window.scrollY > 0) { gest = null; return; }
        if (g.kind === "sheet" && !g.head && g.sheet.scrollTop > 0) { gest = null; return; }
        g.active = true; g.y = t.clientY - (want > 0 ? 6 : 0) * Math.sign(dy);
        if (g.kind === "pull") splashShowForPull();
        if (g.kind === "splashUp") $("splash").classList.add("static", "dragging");
        if (g.kind === "sheet") { g.sheet.classList.add("dragging"); g.sheet.style.animation = "none"; g.sheet.style.transition = "none"; $("backdrop").style.transition = "none"; if (document.activeElement && g.sheet.contains(document.activeElement)) document.activeElement.blur(); }
      }
    }
    if (e.cancelable) e.preventDefault();
    if (g.kind === "back") { g.d = Math.max(0, t.clientX - g.x); sample(g, g.d); frame(() => backPaint(g.d)); }
    else if (g.kind === "pull") { g.d = Math.max(0, t.clientY - g.y); sample(g, g.d); frame(() => splashPaint(Math.min(0, g.d - window.innerHeight))); }
    else if (g.kind === "splashUp") { g.d = Math.max(0, g.y - t.clientY); sample(g, g.d); frame(() => splashPaint(-g.d)); }
    else if (g.kind === "sheet") { g.d = Math.max(0, t.clientY - g.y); sample(g, g.d); frame(() => sheetPaint(g)); }
  }, { passive: false });
  function gestEnd(cancel) {
    const g = gest; gest = null;
    if (!g || !g.active) return;
    cancelAnimationFrame(gRaf); gRaf = 0;
    const v = cancel ? 0 : vel(g), W = window.innerWidth, H = window.innerHeight;
    if (g.kind === "back") {
      const go2 = !cancel && (g.d > W * 0.3 || (v > 0.35 && g.d > 26));
      if (go2) haptic("light");
      backPaint(g.d);
      if (go2 && leaveNeedsConfirm()) { backFinish(false); setTimeout(askLeave, 280); } else backFinish(go2);
    }
    else if (g.kind === "pull") { splashPaint(Math.min(0, g.d - H)); splashSettle(!cancel && (g.d > H * 0.25 || (v > 0.5 && g.d > 50))); }
    else if (g.kind === "splashUp") { splashPaint(-g.d); splashSettle(!(!cancel && (g.d > H * 0.2 || (v > 0.5 && g.d > 40)))); }
    else if (g.kind === "sheet") {
      const sh = g.sheet; sh.classList.remove("dragging");
      if (!cancel && (g.d > Math.min(160, sh.offsetHeight * 0.3) || (v > 0.5 && g.d > 40))) dismissSheet(sh, g.d);
      else { sh.style.transition = `transform .24s ${easeOut}`; sh.style.transform = "translate3d(0,0,0)"; $("backdrop").style.transition = "opacity .24s"; $("backdrop").style.opacity = "1"; setTimeout(() => { sh.style.transition = ""; }, 260); }
    }
  }
  document.addEventListener("touchend", () => gestEnd(false));
  document.addEventListener("touchcancel", () => gestEnd(true));

  /* ================= Start screen ================= */
  function openMode() { try { const v = localStorage.getItem(OPEN_KEY); return ["splash", "menu", "start"].includes(v) ? v : "splash"; } catch { return "splash"; } }
  let splashDone = false, pendingStart = false;
  /* The quote sits on the dark floor below the chalk cloud */
  function placeSplash(force) {
    const sp = $("splash"); if (!sp || sp.hidden || (splashDone && !force)) return;
    const img = sp.querySelector("img"), W = sp.clientWidth, H = sp.clientHeight;
    if (!W || !H) return;
    const IW = img.naturalWidth || 1200, IH = img.naturalHeight || 1600, WY = IH * (1300 / 1600);
    const sc = Math.max(W / IW, H / IH), rh = IH * sc;
    let off = (H - rh) / 2;
    if (rh > H + 1) { off = Math.min(0, Math.max(H - rh, 0.78 * H - WY * sc)); img.style.objectPosition = `55% ${((off / (H - rh)) * 100).toFixed(1)}%`; }
    else img.style.objectPosition = "55% 50%";
    const baseY = off + WY * sc, bs = getComputedStyle($("splashBottom"));
    const need = $("splashQuote").offsetHeight + $("splashGo").offsetHeight + parseFloat(bs.paddingTop) + parseFloat(bs.paddingBottom) + (parseFloat(bs.rowGap) || 0) + 24;
    sp.style.setProperty("--water", Math.round(Math.min(baseY, H - need)) + "px");
  }
  function hideSplash() {
    if (splashDone) return;
    splashDone = true;
    const sp = $("splash"); sp.style.transition = ""; sp.style.transform = ""; sp.style.opacity = ""; sp.classList.add("gone");
    setTimeout(() => { if (!splashDone) return; sp.hidden = true; sp.classList.remove("static"); }, 650);
  }

  /* ================= Boot: load the data (IndexedDB is asynchronous), then show the app ================= */
  let deep = "";
  /* ===== 1.9: light / dark ===== */
  const mqLight = (() => { try { return matchMedia("(prefers-color-scheme: light)"); } catch { return null; } })();
  function themeNow() { const m = db.settings.theme || "auto"; return m === "light" || (m === "auto" && mqLight && mqLight.matches) ? "light" : "dark"; }
  function applyTheme() {
    const t = themeNow(), root = document.documentElement, was = root.dataset.theme;
    root.dataset.theme = t;
    try { localStorage.setItem("pft.theme", db.settings.theme || "auto"); } catch { /* ignore */ }
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", t === "light" ? "#F3F4F9" : "#07080A"));
    document.querySelectorAll('meta[name="apple-mobile-web-app-status-bar-style"]').forEach((m) => m.setAttribute("content", t === "light" ? "default" : "black-translucent"));
    const SB = NATIVE && capPlugin("StatusBar"); if (SB && SB.setStyle) { try { SB.setStyle({ style: t === "light" ? "LIGHT" : "DARK" }); } catch { /* ignore */ } }
    return was !== t;
  }
  if (mqLight && mqLight.addEventListener) mqLight.addEventListener("change", () => { if ((db.settings.theme || "auto") === "auto" && applyTheme()) render(); });

  async function boot() {
    await load();
    applyTheme();
    applyStatic();
    /* Deep links (Home Screen shortcuts): #start #live #meal #scan #weight #food #mymeals #progress #body #history #reports #cali #workouts #run #hyrox #fb #more */
    let planHash = "";
    try { deep = (location.hash || "").replace(/^#/, ""); if (/^plan=/.test(deep)) { planHash = location.href; deep = "plan"; } deep = deep.toLowerCase(); } catch { deep = ""; }
    const DEEP = ["plan", "start", "live", "meal", "scan", "weight", "food", "mymeals", "progress", "body", "history", "reports", "cali", "workouts", "run", "hyrox", "fb", "more", "settings"];
    const into = (t, extra) => { state.tab = t; state.stack = state.stacks[t]; if (extra) state.stack.push(...extra); };
    if (deep === "start" || (!deep && openMode() === "start")) { if (draft) into("train", [{ v: "live" }]); else pendingStart = true; }
    else if (deep === "live" && draft) into("train", [{ v: "live" }]);
    else if (["progress", "body", "history", "reports", "weight"].includes(deep)) { state.progSeg = PROG_SEG[deep === "weight" ? "body" : deep]; into("prog"); }
    else if (deep === "food" || deep === "meal" || deep === "scan") into("food");
    else if (deep === "mymeals") into("food", [{ v: "mymeals" }]);
    else if (deep === "cali") into("train", [{ v: "cali" }]);
    else if (deep === "workouts") into("train");
    else if (["run", "hyrox", "fb"].includes(deep)) into("train", [{ v: "sport", p: deep }]);
    else if (deep === "more" || deep === "settings") into("more");
    if (DEEP.includes(deep) || openMode() !== "splash") { $("splash").hidden = true; splashDone = true; }
    try { if (deep) history.replaceState(null, "", location.pathname + location.search); } catch { /* ignore */ }
    placeSplash();
    $("splash").querySelector("img").addEventListener("load", () => placeSplash());
    window.addEventListener("resize", () => placeSplash());
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeSplash());
    $("splash").addEventListener("click", hideSplash);
    $("splash").addEventListener("keydown", (e) => { if (["Enter", " ", "Escape"].includes(e.key)) { e.preventDefault(); hideSplash(); } });
    render();
    if (deep === "meal" || deep === "scan") openMeal(null);
    if (deep === "scan") openScan("meal");
    if (deep === "weight") openWeight();
    if (planHash) openPlanLink(planHash);
    tickRest();
    refreshUndoInfo();
    if (!db.settings.onb && appEmpty() && !draft && !deep) setTimeout(() => { if (!db.settings.onb && appEmpty()) openOnboarding(false); }, splashDone ? 0 : 50);
  }
  /* ================= 2.0 · Keep the screen on during a workout (Screen Wake Lock) =================
     Asked again when you come back to the app, released when the workout ends. Without the interface: nothing happens. */
  let wakeLk = null, wakeAsk = false;
  /* 2.0.1 · device check (Mehr → Hilfe) */
  function devTest(k) {
    const out = (t, ok) => { const el = $("dt-" + k); if (el) { el.textContent = t; el.className = "hint " + (ok === true ? "pos" : ok === false ? "neg" : ""); } };
    if (k === "wake") {
      if (!("wakeLock" in navigator)) return out(T("Not available on this device.", "Auf diesem Gerät nicht verfügbar."), false);
      navigator.wakeLock.request("screen").then((l) => { out(T("✓ Works – the screen stays on (test ends in 10 s).", "✓ Klappt – der Bildschirm bleibt an (Test endet in 10 s)."), true); setTimeout(() => l.release().catch(() => {}), 10000); })
        .catch((e) => out(T(`✗ Refused (${(e && e.name) || "error"}). Low Power Mode can block it.`, `✗ Abgelehnt (${(e && e.name) || "Fehler"}). Stromsparmodus kann das verhindern.`), false));
      return;
    }
    if (k === "hap") { haptic("medium"); setTimeout(() => haptic("success"), 350); return out(T("Felt it? If not: iPhone Settings → Sounds & Haptics → System Haptics.", "Gespürt? Falls nicht: iPhone-Einstellungen → Töne & Haptik → Systemhaptik."), null); }
    if (k === "cam") {
      const md = navigator.mediaDevices;
      if (!md || !md.getUserMedia) return out(T("✗ No camera access in this browser.", "✗ Kein Kamera-Zugriff in diesem Browser."), false);
      out(T("Asking …", "Wird gefragt …"));
      md.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } }).then((s) => { s.getTracks().forEach((t) => t.stop()); out(T("✓ Camera works – barcodes can be scanned.", "✓ Kamera klappt – Barcodes lassen sich scannen."), true); })
        .catch((e) => out(e && e.name === "NotAllowedError" ? T("✗ Not allowed. iPhone Settings → Apps → Safari → Camera → Allow.", "✗ Nicht erlaubt. iPhone-Einstellungen → Apps → Safari → Kamera → Erlauben.") : T(`✗ ${(e && e.name) || "Error"}`, `✗ ${(e && e.name) || "Fehler"}`), false));
      return;
    }
    if (k === "upd") {
      out(T("Checking …", "Wird geprüft …"));
      checkUpdate().then((r) => out(!r ? T(`PFT ${VERSION} · couldn't check – offline?`, `PFT ${VERSION} · Prüfung nicht möglich – offline?`) : r.waiting || r.installing || newVer ? T("A new version is there – the note at the top loads it.", "Eine neue Version ist da – der Hinweis oben lädt sie.") : T(`PFT ${VERSION} · up to date.`, `PFT ${VERSION} · aktuell.`), !!r));
      return;
    }
  }
  /* 2.3 · "Storage: IndexedDB · 7.0 MB used · of about 120 GB available · kept permanently: yes" */
  const mbTxt = (b) => (b >= 1e9 ? `${nf1.format(b / 1e9)} GB` : `${nf1.format(Math.max(0.1, b / 1e6))} MB`);
  function storeInfo() {
    if (storeMode !== "idb") return;
    let used = 0; try { used = new Blob([JSON.stringify(packDb(db))]).size; } catch { used = 0; }
    const put = (q, p) => { const el = $("storeInfo"); if (!el) return;
      el.textContent = `${T("Storage: IndexedDB", "Speicher: IndexedDB")} · ${T(`${mbTxt(used)} used`, `${mbTxt(used)} belegt`)}${q ? ` · ${T(`of about ${mbTxt(q)} available`, `von ca. ${mbTxt(q)} verfügbar`)}` : ""}${p == null ? "" : ` · ${T("kept permanently", "dauerhaft gespeichert")}: ${p ? T("yes", "ja") : T("no", "nein")}`}`; };
    put(0, null);
    try {
      const S = navigator.storage;
      Promise.all([S && S.estimate ? S.estimate().catch(() => null) : null, S && S.persisted ? S.persisted().catch(() => null) : null]).then(([e, p]) => put(e && e.quota ? e.quota : 0, p == null ? null : !!p));
    } catch { /* not supported */ }
  }
  function devStore() {
    const el = $("dt-store"); if (!el) return;
    try {
      if (!navigator.storage || !navigator.storage.persisted) { el.textContent = T("No information from this browser.", "Keine Angabe von diesem Browser."); return; }
      navigator.storage.persisted().then((p) => { const e2 = $("dt-store"); if (e2) { e2.textContent = p ? T("✓ Kept permanently.", "✓ Dauerhaft gespeichert.") : T("Can be cleared by the system when space runs low – keep a backup.", "Kann bei wenig Speicher vom System gelöscht werden – Backup sichern."); e2.className = "hint " + (p ? "pos" : ""); } }).catch(() => {});
    } catch { /* ignore */ }
  }
  function wakeSync() {
    if (!("wakeLock" in navigator)) return;
    const want = !!(draft && !draft.editOf && db.settings.wake !== false && tabActive && document.visibilityState === "visible");
    if (want && !wakeLk && !wakeAsk) {
      wakeAsk = true;
      navigator.wakeLock.request("screen").then((l) => { wakeLk = l; wakeAsk = false; l.addEventListener("release", () => { if (wakeLk === l) wakeLk = null; }); if (!(draft && !draft.editOf && db.settings.wake !== false)) wakeSync(); }).catch(() => { wakeAsk = false; });
    } else if (!want && wakeLk) { const l = wakeLk; wakeLk = null; l.release().catch(() => {}); }
  }
  document.addEventListener("visibilitychange", () => { wakeSync(); if (document.visibilityState === "visible") checkUpdate(); });

  /* ================= 2.0.2 · "New version – reload" =================
     A new version is fetched in the background and waits. It takes over when you tap the note (the page then reloads once)
     or when PFT is started again – never during a workout or an open meal. */
  const BUILD = window.PFT_BUILD || "", SWC = (() => { try { return navigator.serviceWorker || null; } catch { return null; } })();
  const UPD_KEY = "pft.upd";
  let hadSW = !!(SWC && SWC.controller), newVer = false, updating = false, reloaded = false, quiet = false;
  const busyNow = () => !!(draft && !draft.editOf) || !!(typeof mealDraft !== "undefined" && mealDraft);
  function reloadOnce() { if (reloaded) return; reloaded = true; location.reload(); }
  /* which version is waiting? */
  const askBuild = (w) => new Promise((res) => {
    const t = setTimeout(() => res(null), 1500);
    try { const ch = new MessageChannel(); ch.port1.onmessage = (e) => { clearTimeout(t); res(String(e.data)); }; w.postMessage({ t: "build" }, [ch.port2]); } catch { clearTimeout(t); res(null); }
  });
  async function applyUpdate() {
    if (updating) return; updating = true;
    try { await flushPending(); } catch { /* ignore */ }
    let w = null; try { const r = await SWC.getRegistration(); w = r && r.waiting; } catch { /* ignore */ }
    if (!w) return reloadOnce();
    w.postMessage({ t: "activate" }); setTimeout(reloadOnce, 4000);   // normally "controllerchange" reloads right away
  }
  async function swWaiting(w, atStart) {
    if (!w || updating) return;
    const b = await askBuild(w);
    if (b && b === BUILD) { quiet = true; w.postMessage({ t: "activate" }); return; }   // this page already is the new version
    if (atStart && b && !busyNow()) {   // PFT was just opened: a restart is the moment to switch
      let tried = null; try { tried = sessionStorage.getItem(UPD_KEY); sessionStorage.setItem(UPD_KEY, b); } catch { tried = b; }
      if (tried !== b) return applyUpdate();
    }
    newVer = true; updateNotice();
  }
  async function swInit() {
    if (!SWC) return;
    SWC.addEventListener("controllerchange", () => {
      if (!hadSW) { hadSW = true; return; }           // first start
      if (quiet) { quiet = false; newVer = false; updateNotice(); return; }
      if (updating || !busyNow()) reloadOnce();       // the new version is in charge now (tapped here or in another tab)
      else { newVer = true; updateNotice(); }
    });
    const track = (w, reg) => { if (w) w.addEventListener("statechange", () => { if (w.state === "installed" && SWC.controller) swWaiting(reg.waiting || w); }); };
    try {
      const at = performance.now(), reg = (await SWC.getRegistration()) || (await SWC.ready);
      reg.addEventListener("updatefound", () => track(reg.installing, reg));
      if (reg.waiting && SWC.controller) swWaiting(reg.waiting, performance.now() - at < 3000);
      else track(reg.installing, reg);
      if (SWC.controller) SWC.controller.postMessage({ t: "heal" });
    } catch { /* no service worker here */ }
  }
  function checkUpdate() { return SWC ? SWC.getRegistration().then((r) => r && r.update().then(() => r)).catch(() => null) : Promise.resolve(null); }
  function updateNotice() {
    const el = $("updbar"); if (!el) return;
    el.hidden = !newVer || busyNow() || !tabActive;
  }

  /* ================= 1.9.1 · Only one active tab =================
     Two open tabs used to overwrite each other (each saves its whole state). Now one tab holds the lock "pft-active"
     (Web Locks; BroadcastChannel as a fallback). A second tab shows a calm full-screen note and never writes.
     "Continue here": the other tab saves what is pending, steps back, and this tab reloads fresh from storage –
     including a running workout. Without both interfaces everything works as before. */
  const TAB_LOCK = "pft-active", TAB_ID = Math.random().toString(36).slice(2);
  const tabBC = (() => { try { return typeof BroadcastChannel === "function" ? new BroadcastChannel("pft-tabs") : null; } catch { return null; } })();
  const hasLocks = (() => { try { return !!(navigator.locks && typeof navigator.locks.request === "function"); } catch { return false; } })();
  let tabRelease = null, booted = false;
  function showTabLock() {
    let el = $("tabLock");
    if (!el) return;
    $("tabLockTitle").textContent = T("PFT is open in another tab", "PFT ist in einem anderen Tab offen");
    $("tabLockText").textContent = T("So nothing gets overwritten, PFT works in one tab at a time. Your data is safe.", "Damit nichts überschrieben wird, arbeitet PFT immer nur in einem Tab. Deine Daten sind sicher.");
    $("tabLockGo").textContent = T("Continue here", "Hier weitermachen");
    el.hidden = false; document.body.classList.add("tablocked");
  }
  async function stepBack(save) {
    if (!tabActive) return;
    if (save) { try { await flushPending(); } catch { /* ignore */ } }
    tabActive = false; clearInterval(restTimer); restTimer = 0;
    showTabLock();
    if (tabRelease) { const r = tabRelease; tabRelease = null; r(); }
    if (tabBC) try { tabBC.postMessage({ t: "released", from: TAB_ID }); } catch { /* ignore */ }
  }
  /* hold the lock while this tab is active; a stolen lock (other tab took over the hard way) makes this tab step back */
  function lockTab(opts) {
    return new Promise((res) => {
      let got = false;
      navigator.locks.request(TAB_LOCK, opts, (lock) => {
        if (!lock) { res(false); return undefined; }
        got = true; res(true);
        return new Promise((r) => { tabRelease = r; });
      }).catch(() => { if (got) stepBack(false); else res(false); });
    });
  }
  async function claimTab() {
    if (hasLocks) { try { return await lockTab({ ifAvailable: true }); } catch { return true; } }
    if (!tabBC) return true;
    // fallback: ask whether another tab is active
    return new Promise((res) => {
      const on = (ev) => { if (ev.data && ev.data.t === "here") { tabBC.removeEventListener("message", on); res(false); } };
      tabBC.addEventListener("message", on);
      try { tabBC.postMessage({ t: "hello", from: TAB_ID }); } catch { res(true); }
      setTimeout(() => { tabBC.removeEventListener("message", on); res(true); }, 350);
    });
  }
  if (tabBC) tabBC.addEventListener("message", (ev) => {
    const m = ev.data || {}; if (m.from === TAB_ID) return;
    if (m.t === "hello" && tabActive && booted) try { tabBC.postMessage({ t: "here", from: TAB_ID }); } catch { /* ignore */ }
    if (m.t === "takeover" && tabActive) stepBack(true);
  });
  async function takeOver() {
    const btn = $("tabLockGo"); btn.disabled = true; btn.textContent = T("One moment …", "Einen Moment …");
    if (tabBC) try { tabBC.postMessage({ t: "takeover", from: TAB_ID }); } catch { /* ignore */ }
    if (hasLocks) {
      // wait until the other tab has saved and let go – if it doesn't answer (asleep in the background), take the lock
      const ac = typeof AbortController === "function" ? new AbortController() : null;
      const free = new Promise((res) => { navigator.locks.request(TAB_LOCK, ac ? { signal: ac.signal } : {}, () => { res(true); }).catch(() => res(false)); });
      const ok = await Promise.race([free, new Promise((r) => setTimeout(() => r(false), 2500))]);
      if (!ok) { if (ac) ac.abort(); await new Promise((res) => { navigator.locks.request(TAB_LOCK, { steal: true }, () => { res(); }).catch(() => res()); }); }
    } else await new Promise((res) => { const on = (ev) => { if (ev.data && ev.data.t === "released") res(); }; if (tabBC) tabBC.addEventListener("message", on); setTimeout(res, 1500); });
    location.reload();
  }
  async function startApp() {
    const el = $("tabLockGo"); if (el) el.addEventListener("click", takeOver);
    let active = true;
    try { active = await claimTab(); } catch { active = true; }
    if (!active) { tabActive = false; setLocale(); showTabLock(); window.PFT_UP = true; swInit(); return; }
    await boot(); booted = true; window.PFT_UP = true;
    const ub = $("updGo"); if (ub) ub.addEventListener("click", applyUpdate);
    swInit();
  }
  startApp().catch((e) => { console.error(e); try { setLocale(); render(); window.PFT_UP = true; } catch { /* boot.js shows its page */ } showErr(e); });
