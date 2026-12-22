/* PFT 2.0.1 */
/* PFT 2.0 · Import from Hevy and Strong (CSV export) – loaded on demand.
   Columns are read by their names, not their position; anything unknown is shown, never guessed.
   Weights are stored in kg, sessions get a stable id (app + start + title), so importing the same file twice doubles nothing. */
(function () {
  "use strict";
  /* ---------- CSV: quotes, line breaks inside fields, BOM, comma, semicolon or tab (Hevy also mails TSV) ---------- */
  function readCSV(text) {
    text = String(text || "").replace(/^\uFEFF/, "");
    const first = text.split(/\r?\n/, 1)[0] || "";
    const cnt = (ch) => first.split(ch).length - 1;
    const sep = [",", ";", "\t"].reduce((a, b) => (cnt(b) > cnt(a) ? b : a), ",");
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
      if (c === '"') { q = true; continue; }
      if (c === sep) { row.push(f); f = ""; continue; }
      if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); f = ""; if (row.some((x) => x !== "")) rows.push(row); row = []; continue; }
      f += c;
    }
    row.push(f); if (row.some((x) => x !== "")) rows.push(row);
    return { sep, head: (rows.shift() || []).map((h) => h.trim()), rows };
  }
  /* numbers: "82.5", "82,5", "1.234,5" */
  function num(v) {
    let s = String(v == null ? "" : v).trim(); if (!s) return null;
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(",", ".");
    const n = Number(s); return Number.isFinite(n) ? n : null;
  }
  /* dates: ISO, "26 Jan 2024, 18:03" (month in English, German, French, Spanish, Italian or Portuguese – Hevy writes it in the phone's language),
     "Jan 26, 2024, 6:03 PM", "26.01.2024, 18:03", "26/01/2024 18:03" or "1/26/2024 6:03 PM" */
  const MON = { jan: 1, ene: 1, gen: 1, feb: 2, fev: 2, mar: 3, mrz: 3, apr: 4, avr: 4, abr: 4, may: 5, mai: 5, mag: 5, jun: 6, juin: 6, giu: 6, jul: 7, juil: 7, lug: 7,
    aug: 8, aou: 8, ago: 8, sep: 9, sept: 9, set: 9, oct: 10, okt: 10, ott: 10, out: 10, nov: 11, dec: 12, dez: 12, dic: 12 };
  const month = (w) => { const k = fold(w).replace(/[^a-z]/g, ""); return MON[k.slice(0, 4)] || MON[k.slice(0, 3)]; };
  const p2 = (n) => String(n).padStart(2, "0");
  function when(v) {
    const s = String(v || "").trim(); if (!s) return null;
    let y, mo, d, h = 0, mi = 0, m;
    const tm = (str) => { const t = str.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/); if (!t) return; h = +t[1]; mi = +t[2]; if (t[3]) { const pm = /p/i.test(t[3]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; } };
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) { y = +m[1]; mo = +m[2]; d = +m[3]; tm(s.slice(10)); }
    else if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/))) { d = +m[1]; mo = +m[2]; y = +m[3]; tm(s.slice(m[0].length)); }
    else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) { const a = +m[1], b = +m[2]; y = +m[3]; const us = a <= 12 && (b > 12 || /[AaPp][Mm]/.test(s)); mo = us ? a : b; d = us ? b : a; tm(s.slice(m[0].length)); }
    else if ((m = s.match(/^(\d{1,2})\.?\s+(?:de\s+)?([A-Za-zÀ-ÿ]{3,})\.?,?\s+(?:de\s+)?(\d{4})/))) { d = +m[1]; mo = month(m[2]); y = +m[3]; tm(s.slice(m[0].length)); }
    else if ((m = s.match(/^([A-Za-zÀ-ÿ]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/))) { mo = month(m[1]); d = +m[2]; y = +m[3]; tm(s.slice(m[0].length)); }
    if (!y || !mo || !d || mo > 12 || d > 31) return null;
    return { date: `${y}-${p2(mo)}-${p2(d)}`, time: `${p2(h)}:${p2(mi)}`, ts: new Date(y, mo - 1, d, h, mi).getTime() };
  }
  /* Strong's duration: "1h 5m", "45m", "65 min", "1:05:00", seconds */
  function dur(v) {
    const s = String(v || "").trim(); if (!s) return 0; let m;
    if ((m = s.match(/^(\d+):(\d{2}):(\d{2})$/))) return +m[1] * 3600 + +m[2] * 60 + +m[3];
    if (/[hm]/i.test(s)) { const h = s.match(/(\d+)\s*h/i), mi = s.match(/(\d+)\s*m/i), se = s.match(/(\d+)\s*s\b/i); return (h ? +h[1] * 3600 : 0) + (mi ? +mi[1] * 60 : 0) + (se ? +se[1] : 0); }
    const n = num(s); return n ? Math.round(n) : 0;
  }
  const LB = 0.45359237;
  /* ---------- which app, which columns ---------- */
  function detect(head) {
    const H = head.map((h) => h.toLowerCase());
    const col = (...names) => { for (const n of names) { const k = H.indexOf(n.toLowerCase()); if (k >= 0) return k; } return -1; };
    if (col("exercise_title") >= 0 && col("start_time") >= 0) {
      return { app: "hevy", c: { title: col("title"), start: col("start_time"), end: col("end_time"), desc: col("description"), ex: col("exercise_title"), ss: col("superset_id"), note: col("exercise_notes"), idx: col("set_index"), type: col("set_type"), kg: col("weight_kg"), lb: col("weight_lbs"), reps: col("reps"), km: col("distance_km"), mi: col("distance_miles"), sec: col("duration_seconds"), rpe: col("rpe") } };
    }
    if (col("exercise name") >= 0 && col("date") >= 0) {
      const kg = col("weight (kg)", "weight(kg)"), lb = col("weight (lbs)", "weight (lb)", "weight(lbs)"), w = col("weight");
      return { app: "strong", c: { title: col("workout name"), start: col("date"), dur: col("duration", "workout duration"), ex: col("exercise name"), idx: col("set order"), kg, lb, w, wunit: col("weight unit"), dunit: col("distance unit"), reps: col("reps"), sec: col("seconds"), dist: col("distance"), rpe: col("rpe"), note: col("notes"), desc: col("workout notes") } };
    }
    return null;
  }
  const KNOWN = ["title", "start_time", "end_time", "description", "exercise_title", "superset_id", "exercise_notes", "set_index", "set_type", "weight_kg", "weight_lbs", "reps", "distance_km", "distance_miles", "duration_seconds", "rpe",
    "date", "workout name", "duration", "workout duration", "exercise name", "set order", "weight", "weight unit", "weight (kg)", "weight (lbs)", "weight (lb)", "seconds", "distance", "distance unit", "notes", "workout notes"];
  /* ---------- names → PFT exercises ---------- */
  const DICT = [[/^bench press.*dumbbell/, "x:db-bench"], [/^incline bench press.*dumbbell|^incline dumbbell press/, "x:incline-db"], [/^incline bench press/, "x:incline-bench"], [/^bench press|^flat bench/, "x:bench"], [/^close grip bench/, "x:cgbp"],
    [/^front squat/, "x:front-squat"], [/^goblet squat/, "x:goblet"], [/^bulgarian split squat/, "x:bss"], [/^squat/, "x:squat"], [/^romanian deadlift|^rdl|^stiff leg/, "x:rdl"], [/^deadlift/, "x:deadlift"],
    [/^lat pulldown|^pulldown/, "x:latpull"], [/^chin up/, "x:chinup"], [/^pull up/, "x:pullup"], [/^bent over row.*dumbbell|^dumbbell row|^one arm/, "x:db-row"], [/^bent over row|^barbell row|^pendlay/, "x:bb-row"], [/^seated cable row|^seated row|^cable row/, "x:cable-row"], [/^t bar row/, "x:tbar-row"],
    [/^overhead press.*dumbbell|^shoulder press.*dumbbell|^seated dumbbell press/, "x:db-ohp"], [/^overhead press|^shoulder press|^military press/, "x:ohp"], [/^lateral raise/, "x:lat-raise"], [/^face pull/, "x:face-pull"], [/^reverse fly|^rear delt/, "x:rear-fly"],
    [/^bicep curl.*barbell|^barbell curl|^ez bar curl/, "x:bb-curl"], [/^hammer curl/, "x:hammer"], [/^preacher curl/, "x:preacher"], [/^bicep curl|^dumbbell curl|^curl/, "x:db-curl"],
    [/^triceps? pushdown|^triceps? push down|^cable pushdown/, "x:pushdown"], [/^skull ?crusher|^lying triceps/, "x:skull"], [/^overhead triceps|^triceps extension/, "x:oh-tri"],
    [/^leg press/, "x:leg-press"], [/^leg extension/, "x:leg-ext"], [/leg curl/, "x:leg-curl"], [/^calf raise|^standing calf|^seated calf/, "x:calf"], [/^hip thrust|^glute bridge/, "x:hip-thrust"], [/^lunge|^walking lunge/, "x:lunge"], [/^hip abduction/, "x:abductor"],
    [/^chest press/, "x:chest-press"], [/^chest fly|^pec deck|^butterfly/, "x:fly"], [/^cable (fly|crossover)/, "x:cable-fly"], [/^chest dip|^dips?$|^triceps dip/, "x:dips"], [/^push ?up/, "x:pushup"],
    [/^back extension|^hyperextension/, "x:hyperext"], [/^plank/, "x:plank"], [/^crunch/, "x:crunch"], [/^hanging leg raise|^hanging knee/, "x:hang-leg"], [/^cable crunch/, "x:cable-crunch"], [/^kettlebell swing/, "x:kb-swing"], [/^farmer/, "x:farmer"], [/^wall ball/, "x:wallball"], [/^burpee/, "x:burpee"]];
  const norm = (s) => fold(String(s || "")).replace(/[^a-z0-9() ]+/g, " ").replace(/\s+/g, " ").trim();
  const toks = (s) => norm(s).replace(/\([^)]*\)/g, " ").split(" ").filter((w) => w.length > 1);
  function suggest(name) {
    const n = norm(name);
    for (const ex of db.exercises) if (norm(ex.name) === n && !ex.hidden) return ex.id;     // your own exercise with that name
    for (const [re, id] of DICT) if (re.test(n) && EX.get(id)) return id;
    const A = new Set(toks(name)); let best = null, bs = 0;
    for (const x of EX.values()) { if (x.missing) continue; for (const nm of [x.en, x.de]) { const B = new Set(toks(nm)); const inter = [...A].filter((w) => B.has(w)).length, sc = inter / (A.size + B.size - inter || 1); if (sc > bs) { bs = sc; best = x.id; } } }
    return bs >= 0.6 ? best : "";
  }
  /* ---------- read the file into workouts ---------- */
  function read(text, unit) {
    const { head, rows } = readCSV(text), d = detect(head);
    if (!d) return { error: "format", head };
    const c = d.c, get = (r, k) => (c[k] >= 0 && c[k] != null ? (r[c[k]] || "").trim() : "");
    const needUnit = d.app === "strong" && c.kg < 0 && c.lb < 0 && c.w >= 0 && !(c.wunit >= 0) && !unit;
    const unknownCols = head.filter((h) => h && !KNOWN.includes(h.toLowerCase()));
    const W = new Map(), skipped = []; let bad = 0;
    rows.forEach((r, k) => {
      const st = when(get(r, "start")), exn = get(r, "ex");
      if (!st || !exn) { bad++; return; }
      const title = get(r, "title") || (d.app === "hevy" ? "Hevy" : "Strong"), key = `${d.app}|${st.date}T${st.time}|${title}`;
      let w = W.get(key);
      if (!w) { const en = d.app === "hevy" ? when(get(r, "end")) : null; w = { key, app: d.app, title, date: st.date, time: st.time, dur: en && en.ts > st.ts ? Math.round((en.ts - st.ts) / 1000) : dur(get(r, "dur")), note: get(r, "desc"), ex: new Map() }; W.set(key, w); }
      let kg = null;
      if (c.kg >= 0 && get(r, "kg") !== "") kg = num(get(r, "kg"));
      else if (c.lb >= 0 && get(r, "lb") !== "") kg = num(get(r, "lb")) * LB;
      else if (c.w >= 0 && get(r, "w") !== "") kg = num(get(r, "w")) * ((c.wunit >= 0 ? /^lb/i.test(get(r, "wunit")) : unit === "lb") ? LB : 1);
      const reps = num(get(r, "reps")), sec = num(get(r, "sec")), dist = num(get(r, d.app === "hevy" ? (c.km >= 0 ? "km" : "mi") : "dist"));
      if ((!(reps > 0) && !(sec > 0)) || (!(reps > 0) && dist > 0)) { skipped.push(exn); return; }   // cardio rows (distance/time only) – shown, not guessed
      const typ = (d.app === "hevy" ? get(r, "type") : get(r, "idx")).toLowerCase().replace(/[\s_-]/g, "");
      const set = { w: kg != null ? Math.round(kg * 1e4) / 1e4 : null, r: reps > 0 ? Math.round(reps) : null, t: !(reps > 0) && sec > 0 ? Math.round(sec) : null, wu: typ === "warmup" || typ === "w", drop: typ === "dropset" || typ === "drop" || typ === "d" };
      const rpe = num(get(r, "rpe")); if (typ === "failure" || typ === "f") set.rir = 0; else if (rpe >= 6 && rpe <= 10) { const rir = Math.floor(10 - rpe); if (rir >= 0 && rir <= 4) set.rir = rir; }
      let e = w.ex.get(exn); if (!e) { e = { name: exn, sets: [], note: get(r, "note"), ss: get(r, "ss") }; w.ex.set(exn, e); }
      e.sets.push(set);
    });
    const list = [...W.values()].filter((w) => w.ex.size).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const names = new Map(); for (const w of list) for (const e of w.ex.values()) { const o = names.get(e.name) || { name: e.name, n: 0, kg: false, reps: false, sec: false }; o.n++; for (const s of e.sets) { if (s.w > 0) o.kg = true; if (s.r) o.reps = true; if (s.t) o.sec = true; } names.set(e.name, o); }
    return { app: d.app, needUnit, workouts: list, names: [...names.values()].sort((a, b) => b.n - a.n), bad, skipped, unknownCols, from: list.length ? list[0].date : null, to: list.length ? list[list.length - 1].date : null };
  }
  /* stable id from app + start + title: the same workout imported again is recognised */
  function sid(key) { let h = 2166136261; for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); } return "imp-" + (h >>> 0).toString(36) + key.length.toString(36); }
  /* turn it into PFT sessions; map: name → exercise id or "" (create new) */
  function build(res, map) {
    const exIds = new Map(), newEx = [];
    for (const o of res.names) {
      let id = map[o.name];
      if (!id) { id = "u:imp-" + sid(o.name).slice(4); if (!EX.get(id) && !newEx.some((e) => e.id === id)) newEx.push({ id, name: o.name.slice(0, 60), group: "Ganzkörper", kind: o.kg ? "kg" : o.reps ? "bw" : "time" }); }
      exIds.set(o.name, id);
    }
    const kindOf = (id) => { const ne = newEx.find((e) => e.id === id); return ne ? ne.kind : (EX.get(id) || {}).kind || "kg"; };
    const have = new Set(db.sessions.map((s) => s.id)), sessions = []; let dup = 0;
    for (const w of res.workouts) {
      const id = sid(w.key); if (have.has(id)) { dup++; continue; }
      const ex = [];
      for (const e of w.ex.values()) {
        const xid = exIds.get(e.name), kind = kindOf(xid), sets = [];
        for (const s of e.sets) {
          const fl = { ...(s.wu ? { wu: 1 } : {}), ...(s.drop ? { drop: 1 } : {}), ...(s.rir != null ? { rir: s.rir } : {}) };
          if (kind === "time") { const t = s.t || (s.r && !s.w ? null : null); if (s.t) sets.push({ t: s.t, ...fl }); continue; }
          if (!s.r) continue;
          sets.push({ w: kind === "bw" ? Math.round((s.w || 0) * 100) / 100 : Math.max(0, Math.round((s.w || 0) * 1e4) / 1e4), r: s.r, ...fl });
        }
        if (sets.length) ex.push({ id: xid, sets });
      }
      if (!ex.length) continue;
      sessions.push({ id, sport: "gym", date: w.date, time: w.time, dur: w.dur > 0 ? Math.min(w.dur, 6 * 3600) : 3600, name: String(w.title).slice(0, 60), tpl: null, ex, note: String(w.note || "").slice(0, 500), created: new Date().toISOString(), imp: w.app });
    }
    return { sessions, newEx: newEx.filter((e) => sessions.some((s) => s.ex.some((x) => x.id === e.id))), dup };
  }
  window.PFTIMPORT = { readCSV, num, when, dur, read, build, suggest };
})();
