/* PFT 2.2.0 */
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
  /* ---------- names → PFT exercises ----------
     2.0.2 · an exercise is only matched when movement AND equipment fit: "Bench Press (Smith Machine)" or "Shoulder Press (Machine)"
     become exercises of their own – otherwise history and suggestions would be wrong. */
  const norm = (s) => fold(String(s || "")).replace(/[^a-z0-9() ]+/g, " ").replace(/\s+/g, " ").trim();
  const EQ = [["smith", /\bsmith( machine| maschine)?\b/g], ["assisted", /\b(assisted|assistiert\w*|unterstutzt\w*)\b/g], ["weighted", /\b(weighted|zusatzgewicht|mit gewicht)\b/g], ["bodyweight", /\b(bodyweight|korpergewicht|eigengewicht)\b/g],
    ["trap", /\b(trap|hex) bar\b/g], ["ez", /\b(ez|sz)( bar| stange)?\b/g], ["barbell", /\b(barbell|langhantel|lh)\b/g], ["dumbbell", /\b(dumbbells?|kurzhanteln?|kh|db)\b/g], ["kettlebell", /\b(kettlebell|kb)\b/g], ["cable", /\b(cable|kabelzug|kabel|am kabel)\b/g],
    ["machine", /\b(machine|maschine|lever|iso lateral|plate loaded)\b/g], ["band", /\b(resistance band|bands?|band)\b/g], ["suspension", /\b(suspension|trx)\b/g], ["landmine", /\blandmine\b/g], ["plate", /\b(plate|scheibe)\b/g]];
  /* "Incline Bench Press (Dumbbell)" → { base: "incline bench press", eq: "dumbbell" } */
  function split(name) {
    let n = norm(name).replace(/[()]/g, " "), eq = "";
    for (const [k, re] of EQ) if (re.test(n)) { re.lastIndex = 0; if (!eq) eq = k; n = n.replace(re, " "); } else re.lastIndex = 0;
    return { base: n.replace(/\s+/g, " ").trim(), eq };
  }
  const BW = (id) => ({ "": id, bodyweight: id, weighted: id, assisted: id });
  const M = [
    [/^(flat |flach)?(bench press|bankdrucken)$/, { "": "bench", barbell: "bench", dumbbell: "db-bench" }], [/^(incline (bench |chest )?press|schragbankdrucken)$/, { "": "incline-bench", barbell: "incline-bench", dumbbell: "incline-db" }],
    [/^(close grip bench press|bench press close grip|enges bankdrucken)$/, { "": "cgbp", barbell: "cgbp" }], [/^(chest press|brustpresse)$/, { "": "chest-press", machine: "chest-press", dumbbell: "db-bench" }],
    [/^((chest |butterfly )?(fly|flys|flyes|flies)|pec deck|butterfly|chest fly)$/, { "": "fly", machine: "fly", cable: "cable-fly" }], [/^((fly |chest )?crossovers?|flys? crossovers?)$/, { cable: "cable-fly", "": "cable-fly" }],
    [/^((chest |triceps? )?dips?)$/, BW("dips")], [/^(push ?ups?|liegestutze?n?)$/, BW("pushup")],
    [/^((back |high bar |low bar |full )?squats?|kniebeugen?)$/, { "": "squat", barbell: "squat" }], [/^(front squats?|frontkniebeugen?)$/, { "": "front-squat", barbell: "front-squat" }], [/^goblet squats?$/, { "": "goblet", dumbbell: "goblet", kettlebell: "goblet" }],
    [/^bulgarian split squats?$/, { "": "bss", dumbbell: "bss" }], [/^(conventional )?(deadlifts?|kreuzheben)$/, { "": "deadlift", barbell: "deadlift" }], [/^((romanian|stiff leg(ged)?|straight leg(ged)?) deadlifts?|rdl|rumanisches kreuzheben)$/, { "": "rdl", barbell: "rdl" }],
    [/^(lat )?(pull ?downs?|latzug)$/, { "": "latpull", cable: "latpull", machine: "latpull" }], [/^chin ?ups?$/, BW("chinup")], [/^(pull ?ups?|klimmzuge?n?)$/, BW("pullup")],
    [/^((bent over |pendlay )rows?)$/, { "": "bb-row", barbell: "bb-row", dumbbell: "db-row" }], [/^(rows?|rudern)$/, { barbell: "bb-row", dumbbell: "db-row", cable: "cable-row" }], [/^(langhantelrudern)$/, { "": "bb-row" }], [/^((one|single) arm (bent over )?rows?|rudern einarmig|kurzhantelrudern( einarmig)?)$/, { "": "db-row", dumbbell: "db-row" }],
    [/^(seated rows?( v grip| bar grip)?|kabelrudern)$/, { "": "cable-row", cable: "cable-row" }], [/^(t bar (rows?|rudern))$/, { "": "tbar-row", barbell: "tbar-row", machine: "tbar-row", plate: "tbar-row", landmine: "tbar-row" }],
    [/^((overhead|military|shoulder|(seated|standing)( (military|overhead|shoulder))?) press|schulterdrucken)$/, { "": "ohp", barbell: "ohp", dumbbell: "db-ohp" }], [/^((side )?lateral raises?|side raises?|seitheben)$/, { "": "lat-raise", dumbbell: "lat-raise" }],
    [/^face pulls?$/, { "": "face-pull", cable: "face-pull" }], [/^((rear delt )?reverse (fly|flys|flyes|butterfly)|rear delt (fly|flys)|reverse butterfly)$/, { "": "rear-fly", machine: "rear-fly" }],
    [/^((biceps? )?curls?|bizeps ?curls?)$/, { "": "db-curl", dumbbell: "db-curl", barbell: "bb-curl", ez: "bb-curl" }], [/^hammer ?curls?$/, { "": "hammer", dumbbell: "hammer" }], [/^(preacher curls?|scott ?curls?)$/, { "": "preacher", barbell: "preacher", ez: "preacher" }],
    [/^((triceps? )?(rope )?push ?downs?|triceps? push ?downs? rope|trizepsdrucken)$/, { "": "pushdown", cable: "pushdown" }], [/^(skull ?crushers?|lying triceps? extensions?|french press)$/, { "": "skull", barbell: "skull", ez: "skull" }], [/^(overhead triceps? extensions?|triceps? extensions?|trizeps uber kopf)$/, { "": "oh-tri", cable: "oh-tri" }],
    [/^(leg press( horizontal)?|(seated|horizontal) leg press|beinpresse)$/, { "": "leg-press", machine: "leg-press" }], [/^(leg extensions?|beinstrecker)$/, { "": "leg-ext", machine: "leg-ext" }], [/^((seated |lying )?leg curls?|beinbeuger( sitzend| liegend)?)$/, { "": "leg-curl", machine: "leg-curl" }], [/^((standing )?calf raises?|wadenheben( stehend)?)$/, { "": "calf", machine: "calf" }],
    [/^hip thrusts?$/, { "": "hip-thrust", barbell: "hip-thrust" }], [/^((walking )?lunges?|ausfallschritte?)$/, { "": "lunge", dumbbell: "lunge" }], [/^(hip abductions?|abduktoren?)$/, { "": "abductor", machine: "abductor" }],
    [/^(back extensions?|hyperextensions?)$/, BW("hyperext")], [/^planks?$/, BW("plank")], [/^crunch(es)?$/, { ...BW("crunch"), cable: "cable-crunch" }], [/^(hanging leg raises?|beinheben hangend)$/, BW("hang-leg")], [/^ab wheel( rollouts?)?$/, BW("ab-wheel")],
    [/^swings?$/, { kettlebell: "kb-swing" }], [/^farmers? ?s? ?(walks?|carry|carries)$/, { "": "farmer", dumbbell: "farmer", kettlebell: "farmer", trap: "farmer" }], [/^wall balls?$/, { "": "wallball" }], [/^burpees?$/, BW("burpee")]
  ];
  const usable = (id) => { const x = EX.get(id); return x && !x.missing && !x.hidden ? id : ""; };
  const toks = (s) => split(s).base.split(" ").filter((w) => w.length > 1);
  /* → { id, sure, near }: id "" = create new; near = a similar exercise that does not quite fit (other equipment or variant) */
  function match(name) {
    const n = norm(name), { base, eq } = split(name);
    for (const ex of db.exercises) if (norm(ex.name) === n && !ex.hidden) return { id: ex.id, sure: true, near: "" };     // your own exercise with that name
    for (const x of EX.values()) if (!x.missing && !x.hidden && (norm(x.en) === n || norm(x.de) === n)) return { id: x.id, sure: true, near: "" };
    for (const [re, by] of M) if (re.test(base)) {
      if (by[eq] && usable("x:" + by[eq])) return { id: "x:" + by[eq], sure: true, near: "" };
      const v = Object.values(by)[0]; return { id: "", sure: false, near: usable("x:" + v) };
    }
    const A = new Set(toks(name)); let best = "", bs = 0;
    for (const x of EX.values()) { if (x.missing || x.hidden) continue; for (const nm of [x.en, x.de]) { const B = new Set(toks(nm)), inter = [...A].filter((w) => B.has(w)).length, sc = inter / (A.size + B.size - inter || 1); if (sc > bs) { bs = sc; best = x.id; } } }
    if (bs === 1 && (!eq || eq === "bodyweight" || eq === split(EX.get(best).en).eq)) return { id: best, sure: true, near: "" };
    return { id: "", sure: bs < 0.6, near: bs >= 0.6 ? best : "" };
  }
  const suggest = (name) => match(name).id;
  /* muscle group for a new exercise, from its name (you can change it in the preview) */
  const GROUP_RE = [[/upright row|face pull|rear delt|reverse (fly|butterfly)|lateral raise|front raise|side raise|seitheb|frontheb|shoulder|schulter|overhead press|military|arnold|handstand|shrug|pike push/, "Schultern"],
    [/leg raise|knee raise|beinheb|crunch|sit ?up|plank|\babs?\b|bauch|oblique|russian twist|wood ?chop|hollow|dead bug|v ?ups?\b|toes to bar|pallof|torso rotation|rollout/, "Bauch"],
    [/hip thrust|glute|abduct|abduktor|\bpo\b|kickback machine|clamshell/, "Po"], [/romanian|stiff leg|straight leg|rdl|squat|kniebeug|lunge|ausfall|\bleg\b|\bbein|calf|waden|step ?up|adduct|adduktor|hamstring|nordic|quad|good ?morning|hack/, "Beine"],
    [/tricep|trizep|skull|push ?down|kickback|\bdips?\b|french press|close grip bench/, "Trizeps"], [/curl|bizep|bicep|wrist|forearm|unterarm/, "Bizeps"],
    [/\brows?\b|ruder|pull ?down|latzug|pull ?up|klimmz|chin ?up|\blats?\b|pull ?over|deadlift|kreuzheb|back ext|hyperext|muscle ?up|rack pull/, "Rücken"], [/bench|bank|chest|brust|\bfl(y|ys|yes|ies)\b|pec|push ?up|liegest|crossover|butterfly/, "Brust"]];
  const groupFor = (name) => { const n = norm(name).replace(/[()]/g, " "); for (const [re, g] of GROUP_RE) if (re.test(n)) return g; return "Ganzkörper"; };
  /* ---------- cardio: runs and other sports ---------- */
  const NO_CARDIO = /farmer|carry|carries|lunge|sled|yoke|plank|hold|hang\b/, RUN_RE = /\b(run|runs|running|treadmill|jog|jogging|joggen|laufen|lauf|laufband|dauerlauf|sprints?)\b/;
  const OTHER_RE = /\b(rowing|rower|rudergerat|ruderergometer|row erg|cycling|cycle|bike|biking|bicycle|radfahren|fahrrad|rennrad|ergometer|spinning|elliptical|cross ?trainer|stair\w*|treppe\w*|climbmill|swim\w*|schwimm\w*|walk|walking|spazier\w*|gehen|hike|hiking|wander\w*|ski ?erg|skiing|skating|jump rope|jumping rope|skipping|seilspringen|hiit|aerobics|boxing|yoga|climbing|klettern)\b/;
  const cardioOf = (name) => { const n = norm(name).replace(/[()]/g, " ").replace(/\s+/g, " "); return NO_CARDIO.test(n) ? "" : RUN_RE.test(n) ? "run" : OTHER_RE.test(n) || /^(rudern|rad|rowing machine)( maschine| machine)?$/.test(n.trim()) ? "other" : ""; };
  /* ---------- read the file into workouts ---------- */
  function read(text, unit, dunit) {
    const { head, rows } = readCSV(text), d = detect(head);
    if (!d) return { error: "format", head };
    const c = d.c, get = (r, k) => (c[k] >= 0 && c[k] != null ? (r[c[k]] || "").trim() : "");
    const needUnit = d.app === "strong" && c.kg < 0 && c.lb < 0 && c.w >= 0 && !(c.wunit >= 0) && !unit;
    const unknownCols = head.filter((h) => h && !KNOWN.includes(h.toLowerCase()));
    const W = new Map(), skipped = []; let bad = 0, plainDist = false;
    rows.forEach((r, k) => {
      const st = when(get(r, "start")), exn = get(r, "ex");
      if (!st || !exn) { bad++; return; }
      const title = get(r, "title") || (d.app === "hevy" ? "Hevy" : "Strong"), key = `${d.app}|${st.date}T${st.time}|${title}`;
      let w = W.get(key);
      if (!w) { const en = d.app === "hevy" ? when(get(r, "end")) : null; w = { key, app: d.app, title, date: st.date, time: st.time, dur: en && en.ts > st.ts ? Math.round((en.ts - st.ts) / 1000) : dur(get(r, "dur")), note: get(r, "desc"), ex: new Map(), cardio: new Map() }; W.set(key, w); }
      let kg = null;
      if (c.kg >= 0 && get(r, "kg") !== "") kg = num(get(r, "kg"));
      else if (c.lb >= 0 && get(r, "lb") !== "") kg = num(get(r, "lb")) * LB;
      else if (c.w >= 0 && get(r, "w") !== "") kg = num(get(r, "w")) * ((c.wunit >= 0 ? /^lb/i.test(get(r, "wunit")) : unit === "lb") ? LB : 1);
      const reps = num(get(r, "reps")), sec = num(get(r, "sec")), dist = num(get(r, d.app === "hevy" ? (c.km >= 0 ? "km" : "mi") : "dist"));
      if (!(reps > 0) && (dist > 0 || sec > 0)) {   // 2.0.2 · distance or time only: a run, another sport – or a hold (plank)
        const sp = cardioOf(exn);
        if (sp) {
          const miles = d.app === "hevy" ? c.km < 0 : c.dunit >= 0 && get(r, "dunit") ? /^mi/i.test(get(r, "dunit")) : dunit === "mi", mtr = d.app === "strong" && /^m$|^met/i.test(get(r, "dunit"));
          if (dist > 0 && d.app === "strong" && !(c.dunit >= 0 && get(r, "dunit"))) plainDist = true;
          let a = w.cardio.get(exn); if (!a) { a = { name: exn, sport: sp, km: 0, sec: 0, n: 0, rpe: 0 }; w.cardio.set(exn, a); }
          a.km += dist > 0 ? (mtr ? dist / 1000 : miles ? dist * 1.609344 : dist) : 0; a.sec += sec > 0 ? sec : 0; a.n++; a.rpe = Math.max(a.rpe, num(get(r, "rpe")) || 0); return;
        }
      }
      if ((!(reps > 0) && !(sec > 0)) || (!(reps > 0) && dist > 0)) { skipped.push(exn); return; }   // nothing PFT could use – shown, not guessed
      const typ = (d.app === "hevy" ? get(r, "type") : get(r, "idx")).toLowerCase().replace(/[\s_-]/g, "");
      const set = { w: kg != null ? Math.round(kg * 1e4) / 1e4 : null, r: reps > 0 ? Math.round(reps) : null, t: !(reps > 0) && sec > 0 ? Math.round(sec) : null, wu: typ === "warmup" || typ === "w", drop: typ === "dropset" || typ === "drop" || typ === "d" };
      const rpe = num(get(r, "rpe")); if (typ === "failure" || typ === "f") set.rir = 0; else if (rpe >= 6 && rpe <= 10) { const rir = Math.floor(10 - rpe); if (rir >= 0 && rir <= 4) set.rir = rir; }
      let e = w.ex.get(exn); if (!e) { e = { name: exn, sets: [], note: get(r, "note"), ss: get(r, "ss") }; w.ex.set(exn, e); }
      e.sets.push(set);
    });
    const list = [...W.values()].filter((w) => w.ex.size || w.cardio.size).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const names = new Map(); for (const w of list) for (const e of w.ex.values()) { const o = names.get(e.name) || { name: e.name, n: 0, kg: false, reps: false, sec: false }; o.n++; for (const s of e.sets) { if (s.w > 0) o.kg = true; if (s.r) o.reps = true; if (s.t) o.sec = true; } names.set(e.name, o); }
    const car = list.flatMap((w) => [...w.cardio.values()]);
    return { app: d.app, needUnit, needDist: plainDist && !dunit, runs: car.filter((a) => a.sport === "run").length, others: car.filter((a) => a.sport === "other").length, lifts: list.filter((w) => w.ex.size).length, workouts: list, names: [...names.values()].sort((a, b) => b.n - a.n), bad, skipped, unknownCols, from: list.length ? list[0].date : null, to: list.length ? list[list.length - 1].date : null };
  }
  /* stable id from app + start + title: the same workout imported again is recognised */
  function sid(key) { let h = 2166136261; for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); } return "imp-" + (h >>> 0).toString(36) + key.length.toString(36); }
  /* turn it into PFT sessions; map: name → exercise id or "" (create new), groups: name → muscle group for new ones */
  function build(res, map, groups) {
    const exIds = new Map(), newEx = [];
    for (const o of res.names) {
      let id = map[o.name];
      if (!id) {
        const eq = split(o.name).eq, bw = ["assisted", "weighted", "bodyweight"].includes(eq);
        id = "u:imp-" + sid(o.name).slice(4);
        if (!EX.get(id) && !newEx.some((e) => e.id === id)) newEx.push({ id, name: o.name.slice(0, 60), group: GROUPS.includes((groups || {})[o.name]) ? groups[o.name] : groupFor(o.name), kind: o.reps ? (bw || !o.kg ? "bw" : "kg") : o.kg ? "kg" : "time" });
      }
      exIds.set(o.name, id);
    }
    const kindOf = (id) => { const ne = newEx.find((e) => e.id === id); return ne ? ne.kind : (EX.get(id) || {}).kind || "kg"; };
    const have = new Set(db.sessions.map((s) => s.id)), sessions = [], at = new Date().toISOString(); let dup = 0;
    for (const w of res.workouts) {
      const id = sid(w.key), ex = [], cardio = [...w.cardio.values()], cSec = cardio.reduce((a, x) => a + x.sec, 0);
      for (const a of cardio) {   // one entry per run/sport and workout; several intervals are added up
        const cid = sid(`${w.key}|${a.name}`); if (have.has(cid)) { dup++; continue; }
        const only = !w.ex.size && cardio.length === 1;
        sessions.push({ id: cid, sport: a.sport, date: w.date, time: w.time, dur: Math.round(a.sec || (only ? w.dur : 0)), ...(a.km > 0 ? { dist: Math.round(a.km * 100) / 100 } : {}), ...(a.sport === "other" ? { name: a.name.slice(0, 40) } : {}),
          ...(a.rpe >= 1 && a.rpe <= 10 ? { rpe: Math.round(a.rpe) } : {}), note: only ? String(w.note || "").slice(0, 500) : "", created: at, imp: w.app });
      }
      if (!w.ex.size) continue;
      if (have.has(id)) { dup++; continue; }
      const ssn = new Map();
      for (const e of w.ex.values()) {
        const xid = exIds.get(e.name), kind = kindOf(xid), sets = [], assist = split(e.name).eq === "assisted";
        for (const s of e.sets) {
          const fl = { ...(s.wu ? { wu: 1 } : {}), ...(s.drop ? { drop: 1 } : {}), ...(s.rir != null ? { rir: s.rir } : {}) };
          if (kind === "time") { if (s.t) sets.push({ t: s.t, ...fl }); continue; }
          if (!s.r) continue;
          const kg = assist ? -Math.abs(s.w || 0) : s.w || 0;   // "(Assisted)" 30 kg is help, not extra weight
          sets.push({ w: kind === "bw" ? Math.round(kg * 100) / 100 || 0 : Math.max(0, Math.round((s.w || 0) * 1e4) / 1e4), r: s.r, ...fl });
        }
        if (!sets.length) continue;
        if (e.ss !== "" && e.ss != null && !ssn.has(e.ss)) ssn.set(e.ss, id + "-" + ssn.size);
        ex.push({ id: xid, sets, ...(ssn.has(e.ss) ? { ss: ssn.get(e.ss) } : {}) });
      }
      if (!ex.length) continue;
      fixSS(ex);
      const total = w.dur > 0 ? Math.min(w.dur, 6 * 3600) : 3600;
      sessions.push({ id, sport: "gym", date: w.date, time: w.time, dur: cSec && w.dur > cSec ? Math.max(60, total - cSec) : total, name: String(w.title).slice(0, 60), tpl: null, ex, note: String(w.note || "").slice(0, 500), created: at, imp: w.app });
    }
    return { sessions, newEx: newEx.filter((e) => sessions.some((s) => (s.ex || []).some((x) => x.id === e.id))), dup };
  }
  window.PFTIMPORT = { readCSV, num, when, dur, read, build, suggest, match, groupFor, cardioOf };
})();
