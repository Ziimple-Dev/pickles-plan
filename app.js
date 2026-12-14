/* Pickle's Plan — UI. Depends on logic.js (window.PP). */
(function () {
  'use strict';
  const P = window.PP;
  const $app = document.getElementById('app');

  /* =========================================================
     Storage — every change is saved immediately.
     ========================================================= */
  let S = null;
  let storageBroken = false;

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(P.STORE_KEY); } catch (e) { storageBroken = true; }
    if (raw) {
      try { S = P.sanitizeState(JSON.parse(raw)); } catch (e) { S = null; }
      if (!S) { try { localStorage.setItem(P.STORE_KEY + '_unreadable_' + Date.now(), raw); } catch (e) { /* ignore */ } }
    }
    if (!S) S = P.freshState();
  }

  function save() {
    try {
      localStorage.setItem(P.STORE_KEY, JSON.stringify(S));
      storageBroken = false;
    } catch (e) {
      storageBroken = true;
      toast('Couldn’t save. Your phone’s storage may be full.', null, 'err');
    }
  }

  /* =========================================================
     UI state (not persisted, except what lives in S.active)
     ========================================================= */
  const ui = {
    view: 'home',        // home | workout | done | progress | exercise | history | plan
    exId: null,          // for exercise view
    doneId: null,        // for done view
    sheet: null,         // open bottom sheet
    drafts: {},          // entry index -> weight/reps being typed in the workout
    extra: {},           // finished superset exercises reopened for an extra set
    histN: 30,           // sessions shown in History
    tips: {},            // exercise id -> tips expanded?
    chimedFor: null
  };

  /* =========================================================
     Small helpers
     ========================================================= */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, w, pl) => `${n} ${n === 1 ? w : (pl || w + 's')}`;
  const kg = w => P.fmtKg(w);
  const U = id => P.unitFor(S, id);   // 'kg' or 'lb' for an exercise
  const listJoin = xs => xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
  const exName = id => (P.EX[id] ? P.EX[id].name : id);
  const videoUrl = id => 'https://www.youtube.com/watch?v=' + encodeURIComponent(P.EX[id].video.id);

  function fmtDate(iso, long) {
    const today = P.isoDay();
    const diff = P.daysBetween(iso, today);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    const d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('en-GB', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function shortDate(iso) {
    const d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }
  function mmss(sec) {
    sec = Math.max(0, Math.ceil(sec));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  /* One set: "12 kg × 10", or just "15 reps" when there's no weight. */
  function setText(s) { return s.w === 0 ? `${s.r} reps` : `${kg(s.w)} ${P.setUnit(s)} × ${s.r}`; }
  function setsText(sets) {
    if (!sets || !sets.length) return '–';
    const w = sets[0].w, u = P.setUnit(sets[0]);
    if (sets.every(s => s.w === 0)) return `${sets.map(s => s.r).join(', ')} reps`;
    if (sets.every(s => s.w === w && P.setUnit(s) === u)) return `${kg(w)} ${u} × ${sets.map(s => s.r).join(', ')}`;
    return sets.map(setText).join(', ');
  }
  /* The +/− step for the weight box. */
  function weightStep(exId, unit) {
    const k = P.EX[exId].kind;
    if ((unit || U(exId)) === 'lb') return k === 'db' ? 2.5 : 5;
    return k === 'db' ? 1 : k === 'kb' ? 4 : 2.5;
  }
  /* kg / lb switch for one exercise. */
  function unitSwitch(exId, i) {
    const u = U(exId), other = u === 'kg' ? 'lb' : 'kg';
    return `<button class="unitsw" data-a="unitTog" data-ex="${exId}"${i != null ? ` data-i="${i}"` : ''} aria-label="Weights in ${u} for ${esc(exName(exId))}. Switch to ${other}"><span class="${u === 'kg' ? 'on' : ''}">kg</span><span class="${u === 'lb' ? 'on' : ''}">lb</span></button>`;
  }
  /* "Seat 4, pin 6": a note shown every time an exercise comes up. */
  function setupLine(exId) {
    const n = S.setup[exId];
    return `<button class="setupnote ${n ? 'has' : ''}" data-a="setupOpen" data-ex="${exId}">${n ? `${ic.pin}<span>${esc(n)}</span>` : `${ic.plus}<span>Add a setup note</span>`}</button>`;
  }
  /* Finisher weights are kept with their unit; show them in today's unit. */
  function finW(f, id) {
    if (!f || f.weights[id] == null) return null;
    return P.convertW(f.weights[id], (f.units && f.units[id]) || 'kg', U(id));
  }
  function finSet(f, id, w) {
    f.units = f.units || {};
    if (w == null) { delete f.weights[id]; delete f.units[id]; return; }
    f.weights[id] = w;
    if (U(id) === 'lb') f.units[id] = 'lb'; else delete f.units[id];
  }
  function mondayOf(iso) {
    const d = new Date(iso + 'T12:00:00');
    const dow = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - dow);
    return P.isoDay(d);
  }
  function addDays(iso, n) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return P.isoDay(d); }
  function dayMarks() {
    const m = {};
    for (const s of S.sessions) {
      const k = m[s.date] || (m[s.date] = { gym: false, home: false });
      if (s.type === 'gym') k.gym = true; else k.home = true;
    }
    return m;
  }
  function markClass(mk) { return !mk ? '' : mk.gym && mk.home ? 'both' : mk.gym ? 'gym' : 'home'; }

  function haptic(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 15); } catch (e) { /* ignore */ } }

  /* =========================================================
     Icons
     ========================================================= */
  const I = (d, cls) => `<svg class="${cls || 'ic'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ic = {
    home: I('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>'),
    chart: I('<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>'),
    plan: I('<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M8 2v4M16 2v4M4 10h16"/><path d="m9 15 2 2 4-4"/>'),
    play: I('<circle cx="12" cy="12" r="9.5"/><path d="m10 8.5 5.5 3.5-5.5 3.5z" fill="currentColor"/>'),
    swap: I('<path d="M7 4 3 8l4 4"/><path d="M3 8h13a4 4 0 0 1 4 4"/><path d="m17 20 4-4-4-4"/><path d="M21 16H8a4 4 0 0 1-4-4"/>'),
    close: I('<path d="M6 6l12 12M18 6 6 18"/>'),
    right: I('<path d="m9 5 7 7-7 7"/>', 'ic chev'),
    next: I('<path d="m9 5 7 7-7 7"/>'),
    left: I('<path d="m15 5-7 7 7 7"/>'),
    check: I('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
    plus: I('<path d="M12 5v14M5 12h14"/>'),
    info: I('<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.5v.01"/>'),
    down: I('<path d="m6 9 6 6 6-6"/>'),
    up: I('<path d="m6 15 6-6 6 6"/>'),
    pin: I('<path d="M12 17v5"/><path d="M9 10.8a2 2 0 0 1-1.1 1.8l-1.8.9A2 2 0 0 0 5 15.2V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.8a2 2 0 0 0-1.1-1.8l-1.8-.9a2 2 0 0 1-1.1-1.8V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>'),
    flag: I('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'),
    history: I('<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7.5V12l3 2"/>')
  };

  /* =========================================================
     Navigation & the back button
     The app keeps one "trap" history entry so the phone's back
     button/gesture never leaves the app or loses a workout.
     ========================================================= */
  /* Browsers may skip history entries added without a tap, so the
     trap is pushed at start-up and pushed again on the next tap after
     each back press. */
  let gestureArmed = false;
  function pushTrap() { try { history.pushState({ pp: 'trap' }, ''); } catch (e) { /* ignore */ } }
  window.addEventListener('popstate', () => {
    handleBack();
    pushTrap();
    gestureArmed = false;
  });

  function handleBack() {
    if (ui.sheet) { closeSheet(); return; }
    if (ui.view === 'exercise') { go('progress'); return; }
    if (ui.view === 'workout') { leaveWorkout(); return; }
    if (ui.view !== 'home') { go('home'); return; }
  }

  function go(view, opts) {
    hideToast();
    ui.view = view;
    ui.sheet = null;
    if (opts && opts.exId) ui.exId = opts.exId;
    render();
    window.scrollTo(0, 0);
    syncWakeLock();
  }

  function leaveWorkout() {
    go('home');
    if (S.active) toast('Workout saved. Tap Resume to carry on.');
  }

  /* =========================================================
     Toasts & sheets
     ========================================================= */
  let toastTimer = null;
  function toast(msg, action, kind) {
    clearTimeout(toastTimer);
    let el = document.getElementById('toast');
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast' + (kind === 'err' ? ' err' : '');
    el.setAttribute('role', 'status');
    el.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button type="button">${esc(action.label)}</button>` : '');
    if (action) el.querySelector('button').addEventListener('click', () => { el.remove(); action.fn(); });
    document.body.appendChild(el);
    toastTimer = setTimeout(() => el.remove(), action ? 6000 : 3200);
  }
  function hideToast() { clearTimeout(toastTimer); const el = document.getElementById('toast'); if (el) el.remove(); }

  function openSheet(sheet) { ui.sheet = sheet; render(); }
  function closeSheet() { ui.sheet = null; render(); }

  function confirmSheet(o) {
    openSheet({ type: 'confirm', title: o.title, body: o.body, yes: o.yes, yesClass: o.yesClass || 'primary', no: o.no || 'Cancel', onYes: o.onYes, alt: o.alt, onAlt: o.onAlt, altClass: o.altClass });
  }

  /* =========================================================
     Audio chime (needs one tap first — browser rule)
     ========================================================= */
  let actx = null;
  function unlockAudio() {
    try {
      if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (C) actx = new C(); }
      if (actx && actx.state === 'suspended') actx.resume();
    } catch (e) { /* ignore */ }
  }
  function chime() {
    if (!actx) return;
    try {
      const t = actx.currentTime;
      [[0, 784], [0.2, 1046.5]].forEach(([d, f]) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + d);
        g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.6);
        o.connect(g); g.connect(actx.destination);
        o.start(t + d); o.stop(t + d + 0.65);
      });
    } catch (e) { /* ignore */ }
  }

  /* Keep the screen awake during a workout, where supported. */
  let wakeLock = null;
  async function syncWakeLock() {
    const want = ui.view === 'workout' && document.visibilityState === 'visible';
    try {
      if (want && !wakeLock && navigator.wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } else if (!want && wakeLock) {
        await wakeLock.release(); wakeLock = null;
      }
    } catch (e) { wakeLock = null; }
  }

  /* =========================================================
     Workout model helpers
     A workout is a list of groups: the main lift on its own, two supersets,
     then the optional extra. a.step is the group on screen; the step after
     the last group is the finisher.
     ========================================================= */
  function groupsOf(a) { return P.groupsFor(a.workout); }
  function wInfo(a, i) {
    const slot = P.WORKOUTS[a.workout].slots[i];
    const priority = i === 0;
    const ex = a.entries[i] ? a.entries[i].ex : slot.ex;
    return { slot, priority, optional: !!slot.optional, range: P.rangeFor(a.block, priority, ex), rest: P.restFor(priority, ex) };
  }
  function entryDone(e) { return e.sets.length >= P.SETS; }
  function isSplit(a, g) { return (a.split || []).includes(g); }
  function isSkipped(e) { return e.skipped && !e.sets.length; }

  /* The exercise to do next in a group: in a superset, whichever has fewer sets
     (so they alternate); one at a time, in order. Null when the group is done. */
  function upNext(a, g) {
    const idx = groupsOf(a)[g]; if (!idx) return null;
    const open = idx.filter(i => !entryDone(a.entries[i]) && !isSkipped(a.entries[i]));
    if (!open.length) return null;
    if (idx.length === 1 || isSplit(a, g)) return open[0];
    return open.reduce((b, i) => a.entries[i].sets.length < a.entries[b].sets.length ? i : b, open[0]);
  }
  function ssNumber(a, g) { return groupsOf(a).slice(0, g + 1).filter(x => x.length > 1).length; }
  function partLabel(a, g) {
    const idx = groupsOf(a)[g];
    if (!idx) return 'Finisher';
    if (idx.length > 1) return `Superset ${ssNumber(a, g)} of ${groupsOf(a).filter(x => x.length > 1).length}`;
    if (idx[0] === 0) return 'Main lift';
    return wInfo(a, idx[0]).optional ? 'Optional extra' : exName(a.entries[idx[0]].ex);
  }
  function groupTitle(a, g) {
    const idx = groupsOf(a)[g];
    return idx.length > 1 ? `Superset ${ssNumber(a, g)}` : exName(a.entries[idx[0]].ex);
  }

  function prefill(e, range) {
    if (e.sets.length) { const l = e.sets[e.sets.length - 1]; return { w: kg(P.wIn(l, U(e.ex))), r: String(l.r) }; }
    const last = P.lastResult(S, e.ex);
    if (last) return { w: kg(last.sets[0].w), r: String(last.sets[0].r) };
    const k = P.EX[e.ex].kind;
    return { w: k === 'band' || k === 'body' ? '0' : '', r: String(range[0]) };
  }
  /* What's typed into an exercise's weight/reps boxes, kept per exercise. */
  function draftFor(a, i) {
    const e = a.entries[i];
    const key = a.id + ':' + i + ':' + e.ex + ':' + e.sets.length;
    let d = ui.drafts[i];
    if (!d || d.key !== key) {
      const p = prefill(e, wInfo(a, i).range);
      d = ui.drafts[i] = { key, w: p.w, r: p.r, err: null };
    }
    return d;
  }

  function startRest(sec) {
    const a = S.active;
    a.restTotal = sec;
    a.restEnd = Date.now() + sec * 1000;
    ui.chimedFor = null;
  }

  /* =========================================================
     Actions
     ========================================================= */
  let lastLogAt = 0;
  const A = {
    tab(d) { go(d.v); },
    back() { handleBack(); },

    start() {
      if (S.active) { go('workout'); return; }
      P.startSession(S);
      ui.drafts = {};
      save();
      go('workout');
    },
    pickOpen() { if (S.active) { go('workout'); return; } openSheet({ type: 'pickstart', pick: S.next }); },
    pickSet(d) { ui.sheet.pick = Number(d.i); render(); },
    pickStart() {
      if (S.active) { go('workout'); return; }
      P.startSession(S, undefined, ui.sheet.pick);
      ui.drafts = {};
      save();
      go('workout');
    },
    resume() { go('workout'); },
    closeWorkout() { leaveWorkout(); },

    staleFinish() { askFinish(); },
    staleDiscard() {
      confirmSheet({
        title: 'Discard this workout?',
        body: 'The sets you logged in it will be deleted. Your next workout stays the same.',
        yes: 'Discard workout', yesClass: 'danger',
        onYes() { S.active = null; save(); closeSheet(); toast('Workout discarded.'); }
      });
    },

    stepTo(d) {
      const a = S.active; if (!a) return;
      a.step = Math.max(0, Math.min(groupsOf(a).length, Number(d.i)));
      ui.drafts = {}; ui.extra = {}; save(); render(); window.scrollTo(0, 0);
    },
    next() { A.stepTo({ i: S.active.step + 1 }); },
    prev() { A.stepTo({ i: S.active.step - 1 }); },
    skip() {
      const a = S.active; const idx = groupsOf(a)[a.step] || [];
      idx.forEach(i => { if (!a.entries[i].sets.length) a.entries[i].skipped = true; });
      A.next();
    },
    unitTog(d) {
      const id = d.ex, from = U(id), to = from === 'kg' ? 'lb' : 'kg';
      if (to === P.kindUnit(S, id)) delete S.units.ex[id]; else S.units.ex[id] = to;
      const a = S.active;
      if (a && d.i != null && a.entries[Number(d.i)]) {
        const dr = draftFor(a, Number(d.i)), v = P.parseNum(dr.w);
        if (!isNaN(v) && v > 0) dr.w = kg(P.convertW(v, from, to));
      }
      save(); render();
      toast(`${exName(id)} now in ${to}. Sets you’ve already logged keep their unit.`);
    },
    unitKind(d) {
      S.units.kinds[d.k] = d.v;
      save(); render();
      toast(`${(P.UNIT_KINDS.find(x => x[0] === d.k) || ['', 'Those'])[1]} now in ${d.v}.`);
    },
    unitClear(d) { delete S.units.ex[d.ex]; save(); render(); },
    setupOpen(d) { openSheet({ type: 'setup', ex: d.ex, text: S.setup[d.ex] || '' }); },
    setupSave() {
      const sh = ui.sheet, t = sh.text.trim().slice(0, 80);
      if (t) S.setup[sh.ex] = t; else delete S.setup[sh.ex];
      save(); closeSheet(); toast(t ? 'Setup note saved.' : 'Setup note removed.');
    },
    setupClear() { delete S.setup[ui.sheet.ex]; save(); closeSheet(); toast('Setup note removed.'); },
    skipEx(d) {
      const e = S.active.entries[Number(d.i)]; if (!e || e.sets.length) return;
      e.skipped = true; save(); render();
    },
    extraSet(d) { ui.extra[d.i] = true; render(); },
    unskip(d) { const e = S.active.entries[Number(d.i)]; if (!e) return; e.skipped = false; save(); render(); },
    splitTog() {
      const a = S.active; if (!a) return;
      a.split = a.split || [];
      const k = a.split.indexOf(a.step);
      if (k >= 0) a.split.splice(k, 1); else a.split.push(a.step);
      save(); render();
      toast(k >= 0 ? 'Back to a superset: alternate them.' : 'One at a time: all sets of the first, then the second.');
    },

    bump(d) {
      const a = S.active; if (!a) return;
      const i = Number(d.i), e = a.entries[i]; if (!e) return;
      const dr = draftFor(a, i);
      if (d.f === 'w') {
        const step = weightStep(e.ex) * Number(d.d);
        const cur = P.parseNum(dr.w);
        const base = isNaN(cur) ? 0 : cur;
        let nv = Math.round((base + step) * 100) / 100;
        if (isNaN(cur) && step > 0) nv = step;
        dr.w = kg(Math.max(0, Math.min(1000, nv)));
      } else {
        const cur = P.parseNum(dr.r);
        const nv = (isNaN(cur) ? 0 : Math.round(cur)) + Number(d.d);
        dr.r = String(Math.max(1, Math.min(100, nv)));
      }
      dr.err = null;
      render();
    },
    useWeight(d) {
      const dr = draftFor(S.active, Number(d.i));
      dr.w = d.w; dr.err = null; render();
      toast(`Weight set to ${d.w} ${U(S.active.entries[Number(d.i)].ex)}.`);
    },

    log(d) {
      const a = S.active; if (!a) return;
      const i = Number(d.i), e = a.entries[i]; if (!e) return;
      const now = Date.now();
      if (now - lastLogAt < 700) return;          // ignore accidental double taps
      const dr = draftFor(a, i);
      const w = P.parseNum(dr.w), r = P.parseNum(dr.r);
      if (!P.validWeight(w)) { dr.err = dr.w.trim() === '' ? 'Enter the weight you used first.' : 'That weight doesn’t look right. Use numbers only, e.g. 12.5'; render(); return; }
      if (!P.validReps(r)) { dr.err = 'Enter how many reps you did (a whole number).'; render(); return; }
      lastLogAt = now;
      const set = { w, r, t: now };
      if (U(e.ex) === 'lb') set.u = 'lb';
      e.sets.push(set);
      e.skipped = false;
      startRest(P.restAfter(a, i));
      save();
      haptic(20);
      render();
      // In a superset, bring the other exercise into view.
      const nx = upNext(a, a.step);
      if (nx != null && nx !== i) setTimeout(() => { const el = document.getElementById('ex-' + nx); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
      toast(`${exName(e.ex)} · set ${e.sets.length}: ${setText(set)}`, {
        label: 'Undo', fn() {
          const idx = e.sets.indexOf(set);
          if (idx >= 0) { e.sets.splice(idx, 1); a.restEnd = null; if (!e.sets.length) e.effort = null; save(); ui.drafts = {}; render(); }
        }
      });
    },

    effort(d) { const e = S.active.entries[Number(d.i)]; e.effort = d.v; save(); render(); },
    changeEffort(d) { const e = S.active.entries[Number(d.i)]; e.effort = null; save(); render(); },
    tips(d) { ui.tips[d.ex] = d.open !== '1'; render(); },

    editSet(d) {
      const ei = Number(d.i), k = Number(d.k);
      const e = S.active.entries[ei]; const st = e && e.sets[k]; if (!st) return;
      openSheet({ type: 'editset', ei, i: k, w: kg(st.w), r: String(st.r), err: null, ex: e.ex, unit: P.setUnit(st) });
    },
    sheetBump(d) {
      const sh = ui.sheet;
      if (d.f === 'w') {
        const cur = P.parseNum(sh.w);
        sh.w = kg(Math.max(0, Math.round(((isNaN(cur) ? 0 : cur) + weightStep(sh.ex, sh.unit) * Number(d.d)) * 100) / 100));
      } else {
        const cur = P.parseNum(sh.r);
        sh.r = String(Math.max(1, Math.min(100, (isNaN(cur) ? 0 : Math.round(cur)) + Number(d.d))));
      }
      sh.err = null; render();
    },
    saveSet() {
      const sh = ui.sheet; const e = S.active.entries[sh.ei];
      const w = P.parseNum(sh.w), r = P.parseNum(sh.r);
      if (!P.validWeight(w) || !P.validReps(r)) { sh.err = 'Check the weight and reps. Use numbers only.'; render(); return; }
      e.sets[sh.i].w = w; e.sets[sh.i].r = r;
      save(); ui.drafts = {}; closeSheet(); toast('Set updated.');
    },
    deleteSet() {
      const sh = ui.sheet; const e = S.active.entries[sh.ei];
      e.sets.splice(sh.i, 1);
      if (!e.sets.length) e.effort = null;
      save(); ui.drafts = {}; closeSheet(); toast('Set deleted.');
    },

    swapOpen(d) {
      const a = S.active; const i = Number(d.i); const e = a.entries[i]; if (!e) return;
      const slot = P.WORKOUTS[a.workout].slots[i];
      openSheet({ type: 'swap', i, base: slot.ex, key: slot.key, pick: e.ex, keep: S.overrides[slot.key] === e.ex && e.ex !== slot.ex });
    },
    swapPick(d) { ui.sheet.pick = d.ex; render(); },
    swapKeep() { ui.sheet.keep = !ui.sheet.keep; render(); },
    swapApply() {
      const a = S.active; const sh = ui.sheet; const e = a.entries[sh.i];
      if (e.sets.length && e.ex !== sh.pick) { closeSheet(); return; }
      e.ex = sh.pick;
      if (sh.keep && sh.pick !== sh.base) S.overrides[sh.key] = sh.pick;
      else if (!sh.keep || sh.pick === sh.base) delete S.overrides[sh.key];
      ui.drafts = {};
      save(); closeSheet();
      toast(sh.keep && sh.pick !== sh.base ? `Swapped to ${exName(sh.pick)} for good.` : `Swapped to ${exName(sh.pick)} for today.`);
    },

    finOn() {
      const a = S.active;
      a.finisher = a.finisher || { rounds: 0, weights: {}, on: false };
      a.finisher.on = true;
      const prev = [...S.sessions].reverse().find(s => s.type === 'gym' && s.finisher && s.finisher.rounds);
      for (const id of P.FINISHER.ex) {
        if (a.finisher.weights[id] == null && finW(prev && prev.finisher, id) != null) finSet(a.finisher, id, finW(prev.finisher, id));
      }
      save(); render();
    },
    finOff() {
      const a = S.active;
      if (a.finisher.rounds > 0) {
        confirmSheet({ title: 'Remove the finisher?', body: 'The rounds you ticked off won’t be saved.', yes: 'Remove it', yesClass: 'danger',
          onYes() { a.finisher = { rounds: 0, weights: a.finisher.weights, on: false }; save(); closeSheet(); } });
        return;
      }
      a.finisher.on = false; save(); render();
    },
    finBump(d) {
      const f = S.active.finisher;
      const cur = finW(f, d.ex);
      const nv = Math.max(0, Math.round(((cur || 0) + weightStep(d.ex) * Number(d.d)) * 100) / 100);
      finSet(f, d.ex, nv); save(); render();
    },
    finRound() {
      const a = S.active;
      if (a.finisher.rounds >= 10) return;
      a.finisher.rounds += 1;
      startRest(P.REST.finisher);
      save(); haptic(20); render();
      toast(`Round ${a.finisher.rounds} done.`, { label: 'Undo', fn() { if (a.finisher.rounds > 0) { a.finisher.rounds -= 1; a.restEnd = null; save(); render(); } } });
    },

    restAdd() { const a = S.active; if (!a || !a.restEnd) return; a.restEnd = Math.max(a.restEnd, Date.now()) + 30000; a.restTotal = (a.restTotal || 0) + 30; ui.chimedFor = null; save(); renderDock(); },
    quick(d) { const a = S.active; if (!a) return; startRest(Number(d.s)); save(); renderDock(); haptic(15); },
    restSkip() { const a = S.active; if (!a) return; a.restEnd = null; save(); renderDock(); },

    finish() { askFinish(); },

    homeOpen() { openSheet({ type: 'log', title: 'Log a home workout', what: 'h:HIIT video', when: 0, minutes: null }); },
    pastOpen() { openSheet({ type: 'log', title: 'Log a workout I did without the app', what: 'w' + S.next, when: 0, minutes: null }); },
    logSet(d) {
      const sh = ui.sheet;
      if (d.k === 'what') sh.what = d.v;
      if (d.k === 'when') sh.when = Number(d.v);
      if (d.k === 'minutes') sh.minutes = d.v === '' ? null : Number(d.v);
      render();
    },
    logSave() {
      const sh = ui.sheet;
      const date = addDays(P.isoDay(), -sh.when);
      if (sh.what.charAt(0) === 'w') {
        const wi = Number(sh.what.slice(1));
        const wasNext = S.next === wi;
        P.logPast(S, wi, { date, minutes: sh.minutes });
        save(); closeSheet(); haptic(20);
        toast(`Workout ${wi + 1} logged.${wasNext ? ` Next up: Workout ${S.next + 1}.` : ''}`);
      } else {
        P.addHome(S, { label: sh.what.slice(2), minutes: sh.minutes, date });
        save(); closeSheet(); haptic(20);
        toast('Home workout logged. Nice one!');
      }
    },

    session(d) { openSheet({ type: 'session', id: d.id }); },
    deleteSession(d) {
      const s = S.sessions.find(x => x.id === d.id); if (!s) return;
      confirmSheet({
        title: 'Delete this entry?',
        body: s.type === 'gym' ? 'Its sets will be removed from your history. Your next workout stays the same.' : 'It will be removed from your history.',
        yes: 'Delete', yesClass: 'danger',
        onYes() { P.deleteSession(S, d.id); save(); closeSheet(); toast('Deleted.'); }
      });
    },

    exercise(d) { go('exercise', { exId: d.ex }); },

    advance() {
      const nb = S.block + 1;
      if (nb > 3) return;
      confirmSheet({
        title: `Move on to Block ${nb}?`,
        body: `${P.BLOCKS[nb - 1].name}: ${P.BLOCKS[nb - 1].summary} Your history and next workout stay as they are.`,
        yes: `Start Block ${nb}`,
        onYes() { P.advanceBlock(S); save(); closeSheet(); toast(`Block ${nb} started. Week 1!`); }
      });
    },
    snooze() { P.snoozeReview(S, 7); save(); render(); toast('Staying on this block. We’ll check in again next week.'); },

    makeNext(d) {
      if (S.active) { toast('Finish or discard the workout in progress first.'); return; }
      S.next = Number(d.i); save(); render(); toast(`Next up: Workout ${S.next + 1}.`);
    },
    more() { ui.histN += 30; render(); },

    unswap(d) { delete S.overrides[d.k]; save(); render(); toast('Switched back to the original exercise.'); },

    exportData() { exportData(); },
    importData() { const f = document.getElementById('importFile'); if (f) { f.value = ''; f.click(); } },
    reset() {
      confirmSheet({
        title: 'Delete everything?',
        body: 'All workouts, history and settings on this phone will be deleted. Back up first if you might want them.',
        yes: 'Delete everything', yesClass: 'danger',
        onYes() {
          confirmSheet({
            title: 'Are you sure?', body: 'This can’t be undone.', yes: 'Yes, delete it all', yesClass: 'danger', no: 'No, keep my data',
            onYes() { S = P.freshState(); ui.drafts = {}; save(); go('home'); toast('Everything has been reset.'); }
          });
        }
      });
    },

    sheetYes() { const sh = ui.sheet; if (sh && sh.onYes) sh.onYes(); },
    sheetAlt() { const sh = ui.sheet; if (sh && sh.onAlt) sh.onAlt(); },
    sheetClose() { closeSheet(); },
    noop() {}
  };

  function tipsOpen(exId) {
    if (exId in ui.tips) return ui.tips[exId];
    return !P.lastResult(S, exId); // open by default for exercises she hasn't done yet
  }

  function askFinish() {
    const a = S.active; if (!a) return;
    const total = a.entries.reduce((n, e) => n + e.sets.length, 0) + (a.finisher ? a.finisher.rounds : 0);
    if (!total) {
      confirmSheet({
        title: 'Nothing logged yet',
        body: 'There are no sets in this workout, so there’s nothing to save. Your next workout will stay the same.',
        yes: 'Keep going', no: 'Not now',
        alt: 'Leave without saving', altClass: 'danger',
        onYes() { closeSheet(); if (ui.view !== 'workout') go('workout'); },
        onAlt() { S.active = null; save(); go('home'); }
      });
      return;
    }
    const missing = a.entries.filter((e, i) => !e.sets.length && !wInfo(a, i).optional);
    if (missing.length) {
      confirmSheet({
        title: 'Finish workout?',
        body: `${listJoin(missing.map(e => exName(e.ex)))} ${missing.length === 1 ? 'has' : 'have'} no sets, so ${missing.length === 1 ? 'it will be' : 'they will be'} marked as skipped. That’s fine; everything you logged is saved.`,
        yes: 'Finish workout', no: 'Go back',
        onYes() { doFinish(); }
      });
      return;
    }
    doFinish();
  }

  function doFinish() {
    const done = P.finishSession(S);
    save();
    ui.drafts = {};
    if (!done) { go('home'); return; }
    ui.doneId = done.id;
    haptic([30, 60, 30]);
    go('done');
  }

  /* =========================================================
     Backup
     ========================================================= */
  function markExported() { S.lastExport = P.isoDay(); save(); render(); }
  function exportData() {
    const json = JSON.stringify(S);
    const name = `pickles-plan-backup-${P.isoDay()}.json`;
    const download = () => {
      try {
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        markExported();
        toast('Backup saved to your downloads.');
      } catch (e) { toast('Couldn’t create the backup file.', null, 'err'); }
    };
    let file = null;
    try { file = new File([json], name, { type: 'application/json' }); } catch (e) { file = null; }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Pickle’s Plan backup' })
        .then(() => { markExported(); toast('Backup shared.'); })
        .catch(err => { if (!err || err.name !== 'AbortError') download(); });
    } else download();
  }
  function onImportFile(file) {
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      let data = null;
      try { data = P.sanitizeState(JSON.parse(String(rd.result))); } catch (e) { data = null; }
      if (!data) { toast('That file isn’t a Pickle’s Plan backup.', null, 'err'); return; }
      const n = data.sessions.length;
      confirmSheet({
        title: 'Restore this backup?',
        body: `It has ${plural(n, 'logged session')}. It will replace what’s on this phone now.`,
        yes: 'Restore backup',
        onYes() { S = data; ui.drafts = {}; save(); go('home'); toast('Backup restored.'); }
      });
    };
    rd.onerror = () => toast('Couldn’t read that file.', null, 'err');
    rd.readAsText(file);
  }

  /* =========================================================
     Views
     ========================================================= */
  function tabbar() {
    const t = (v, label, icon) => `<button class="tab ${ui.view === v || (v === 'progress' && ui.view === 'exercise') ? 'on' : ''}" data-a="tab" data-v="${v}">${icon}<span>${label}</span></button>`;
    return `<nav class="tabbar" aria-label="Main"><div class="tabbar-in">${t('home', 'Today', ic.home)}${t('progress', 'Progress', ic.chart)}${t('history', 'History', ic.history)}${t('plan', 'Plan', ic.plan)}</div></nav>`;
  }

  function banners() {
    let out = '';
    if (storageBroken) out += `<div class="banner err">This phone isn’t letting the app save. If you’re in private browsing, switch to a normal tab or install the app.</div>`;
    return out;
  }

  /* ---------- Home ---------- */
  function vHome() {
    const today = P.isoDay();
    const a = S.active;
    const gyms = P.gymVisits(S);
    let html = `<div class="view">${banners()}
      <div class="top">
        <div class="brand"><img src="./icon-192.png" alt=""><div><b>Pickle’s Plan</b><small>${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}</small></div></div>
      </div>`;

    if (!a && !gyms.length) {
      html += `<div class="card soft flat" style="margin-bottom:14px">
        <h2>Hey Pickle 👋</h2>
        <p class="mut small" style="margin-top:6px">Tap <b>Start workout</b> when you get to the gym. You’ll go step by step, with a video and tips for every exercise. Some are paired up as supersets to save waiting around. Type in your weight and reps, then tap <b>Log set</b>. Everything saves as you go.</p>
        <p class="mut small" style="margin-top:8px">There are no set days. Go whenever you can and the next workout will be waiting. Missed one? Just pick up where you left off.</p>
      </div>`;
    }

    if (P.reviewDue(S)) html += reviewCard();

    if (a) {
      const w = P.WORKOUTS[a.workout];
      const n = a.entries.reduce((x, e) => x + e.sets.length, 0);
      const stale = Date.now() - a.startedAt > 8 * 3600e3;
      html += `<div class="hero">
        <div class="eyebrow">${stale ? 'Unfinished workout · ' + esc(fmtDate(a.date)) : 'Workout in progress'}</div>
        <h1>${esc(w.name)}</h1>
        <p>Workout ${w.n} · ${plural(n, 'set')} logged so far</p>
        <button class="btn white big" data-a="resume">Resume workout</button>
        ${stale ? `<div class="btns" style="margin-top:10px">
          <button class="btn small" style="background:rgba(255,255,255,.14);color:#fff" data-a="staleFinish">Finish &amp; save it</button>
          <button class="btn small" style="background:rgba(255,255,255,.14);color:#fff" data-a="staleDiscard">Discard it</button></div>` : ''}
      </div>`;
    } else {
      const w = P.WORKOUTS[S.next];
      const slots = P.plannedSlots(S, S.next);
      html += `<div class="hero">
        <div class="eyebrow">Next up · Workout ${w.n} of 3</div>
        <h1>${esc(w.name)}</h1>
        <p>${esc(w.emphasis)}</p>
        <div class="pills">${P.groupsFor(S.next).map(idx => `<span class="pill">${esc(idx.map(i => exName(slots[i].ex)).join(' + '))}${idx.every(i => slots[i].optional) ? ' · optional' : ''}</span>`).join('')}</div>
        <button class="btn white big" data-a="start">Start workout</button>
        <button class="link" style="display:block;margin:10px auto 0;color:#fff" data-a="pickOpen">Do a different workout</button>
      </div>`;
    }

    // Block progress
    const b = P.BLOCKS[S.block - 1];
    const wk = P.blockWeek(S);
    const pct = Math.min(100, Math.round(Math.min(wk, P.BLOCK_WEEKS) / P.BLOCK_WEEKS * 100));
    html += `<div class="section"><button class="card" style="display:block;width:100%;text-align:left" data-a="tab" data-v="plan">
      <div class="row between"><span class="eyebrow">Block ${S.block} of 3</span><span class="small mut num">${wk <= P.BLOCK_WEEKS ? `Week ${wk} of ${P.BLOCK_WEEKS}` : `Week ${wk}`}</span></div>
      <h2 style="margin:4px 0 10px">${esc(b.name)}</h2>
      <div class="bar"><span style="width:${pct}%"></span></div>
      <p class="small mut" style="margin-top:10px">${esc(b.summary)}</p>
    </button></div>`;

    // This week
    const mon = mondayOf(today);
    const marks = dayMarks();
    const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    html += `<div class="section"><span class="eyebrow">This week</span><div class="card">
      <div class="week">${days.map((d, i) => {
        const iso = addDays(mon, i);
        const c = markClass(marks[iso]);
        return `<div class="day ${c} ${iso === today ? 'today' : ''}"><i>${d}</i><b>${c === 'gym' || c === 'both' ? ic.check : c === 'home' ? '🏠' : esc(new Date(iso + 'T12:00:00').getDate())}</b></div>`;
      }).join('')}</div>
      <button class="btn mustard" style="margin-top:14px" data-a="homeOpen">${ic.plus} Log a home workout</button>
      <button class="btn ghost" style="margin-top:10px" data-a="pastOpen">${ic.plus} Log a workout I did without the app</button>
    </div></div>`;

    // Backup nudge
    const since = S.lastExport ? P.daysBetween(S.lastExport, today) : Infinity;
    if (gyms.length >= 6 && since > 30) {
      html += `<div class="section"><div class="banner" style="margin:0">Your progress only lives on this phone. <button class="link" style="padding:0" data-a="tab" data-v="plan">Make a backup</button> now and then.</div></div>`;
    }

    // Recent
    const recent = S.sessions.slice(-3).reverse();
    if (recent.length) {
      html += `<div class="section"><div class="row between" style="margin:0 4px 10px"><span class="eyebrow">Recent</span><button class="link small" style="padding:0" data-a="tab" data-v="history">All history</button></div><div class="list">${recent.map(sessionRow).join('')}</div></div>`;
    }
    html += `</div>${tabbar()}`;
    return html;
  }

  function reviewCard() {
    if (S.block >= 3) {
      return `<div class="card" style="margin-bottom:14px;border-color:var(--green-line)">
        <span class="eyebrow">12 weeks done 🎉</span>
        <h2 style="margin-top:4px">Time for a review</h2>
        <p class="small mut" style="margin-top:6px">Look back at your progress, pick the lifts you enjoy most and decide what comes next. Until then, carry on as you are.</p>
        <div class="btns" style="margin-top:14px"><button class="btn soft" data-a="tab" data-v="progress">See progress</button><button class="btn ghost" data-a="snooze">Keep going</button></div>
      </div>`;
    }
    const nb = P.BLOCKS[S.block];
    return `<div class="card" style="margin-bottom:14px;border-color:var(--green-line)">
      <span class="eyebrow">Block review</span>
      <h2 style="margin-top:4px">Ready for Block ${S.block + 1}?</h2>
      <p class="small mut" style="margin-top:6px">You’ve had ${P.BLOCK_WEEKS} weeks on “${esc(P.BLOCKS[S.block - 1].name)}”. If the lifts feel familiar and you’re recovering well, move on to <b>${esc(nb.name)}</b>. If you’ve missed sessions or want more practice, stay a bit longer. Both are fine.</p>
      <div class="acts" style="display:grid;gap:10px;margin-top:14px">
        <button class="btn primary" data-a="advance">Move on to Block ${S.block + 1}</button>
        <button class="btn ghost" data-a="snooze">Stay another week</button>
      </div>
    </div>`;
  }

  function sessionRow(s) {
    if (s.type === 'home') {
      return `<button class="li" data-a="session" data-id="${esc(s.id)}"><span class="dot m">🏠</span><span class="grow"><span class="t">${esc(s.label)}</span><br><span class="s">${esc(fmtDate(s.date))}${s.minutes ? ' · ' + s.minutes + ' min' : ''}</span></span>${ic.right}</button>`;
    }
    const w = P.WORKOUTS[s.workout];
    const n = s.entries.reduce((x, e) => x + e.sets.length, 0);
    const mins = P.sessionMinutes(s);
    const what = s.offApp ? `logged without the app${mins ? ' · ' + mins + ' min' : ''}` : `${plural(n, 'set')}${s.finisher ? ' + finisher' : ''}${mins ? ' · ' + mins + ' min' : ''}`;
    return `<button class="li" data-a="session" data-id="${esc(s.id)}"><span class="dot g">${w.n}</span><span class="grow"><span class="t">${esc(w.name)}</span><br><span class="s">${esc(fmtDate(s.date))} · ${what}</span></span>${ic.right}</button>`;
  }

  /* ---------- Workout ---------- */
  function vWorkout() {
    const a = S.active;
    if (!a) { ui.view = 'home'; return vHome(); }
    const gs = groupsOf(a);
    if (a.step > gs.length) a.step = gs.length;
    const w = P.WORKOUTS[a.workout];
    const onFin = a.step === gs.length;
    const stepCls = idx => idx.every(i => isSkipped(a.entries[i])) ? 'skip' : idx.some(i => a.entries[i].sets.length) ? 'done' : '';

    let html = `<div class="view no-tabs">${banners()}
      <div class="wtop">
        <button class="iconbtn" data-a="closeWorkout" aria-label="Back to home (your workout is saved)">${ic.close}</button>
        <div class="ttl"><b>Workout ${w.n} · ${esc(w.name)}</b><span><span id="elapsed" class="num">${mmss((Date.now() - a.startedAt) / 1000)}</span> · ${onFin ? 'Finisher (optional)' : esc(partLabel(a, a.step))}</span></div>
        <button class="btn small ghost" data-a="finish">Finish</button>
      </div>
      <div class="steps">${gs.map((idx, g) => `<button aria-label="${esc(partLabel(a, g))}" class="${g === a.step ? 'cur' : stepCls(idx)} ${idx.length > 1 ? 'pair' : ''}" data-a="stepTo" data-i="${g}"></button>`).join('')}<button aria-label="Finisher" class="${onFin ? 'cur' : a.finisher && a.finisher.rounds ? 'done' : ''}" data-a="stepTo" data-i="${gs.length}"></button></div>`;

    html += onFin ? finisherStep(a) : groupStep(a);
    html += quickTimers();
    html += `</div><div class="dock" id="dock">${dockInner()}</div>`;
    return html;
  }

  /* One step: a single exercise, or a superset of two shown together. */
  function groupStep(a) {
    const gs = groupsOf(a), g = a.step, idx = gs[g];
    let html = '';
    if (idx.length === 1) {
      html += exCard(a, idx[0], true);
    } else {
      const split = isSplit(a, g);
      html += `<div class="exhead">
        <div class="pills"><span class="pill">${esc(partLabel(a, g))}</span>${split ? '<span class="pill gray">One at a time</span>' : ''}</div>
        <h1>${esc(groupTitle(a, g))}</h1>
        <p class="target">${split
          ? `<b>All ${P.SETS} sets of A</b>, then <b>all ${P.SETS} of B</b>, with the usual rest.`
          : `<b>Alternate:</b> a set of A, ${P.REST.ssMid}s rest, a set of B, ${P.REST.ssEnd}s rest. <span class="mut">${P.SETS} rounds.</span>`}</p>
        <button class="link small" style="padding-left:0" data-a="splitTog">${split ? 'Superset them again' : 'Gym busy? Do them one at a time'}</button>
      </div>
      ${idx.map((i, k) => exCard(a, i, false, 'AB'.charAt(k))).join('')}`;
    }

    // Nav
    const isLastG = g === gs.length - 1;
    const anySets = idx.some(i => a.entries[i].sets.length);
    const allDone = idx.every(i => isSkipped(a.entries[i]) || (entryDone(a.entries[i]) && a.entries[i].effort));
    const nextLabel = isLastG ? 'Next: finisher' : `Next: ${groupTitle(a, g + 1)}`;
    html += `<div class="wnav">
      ${g > 0 ? `<button class="btn ghost" style="flex:0 0 auto;width:auto;padding:0 16px" data-a="prev" aria-label="Previous">${ic.left}</button>` : ''}
      ${!anySets
        ? `<button class="btn ghost" data-a="skip">${idx.every(i => wInfo(a, i).optional) ? 'Skip (it’s optional)' : 'Skip for today'}</button>`
        : `<button class="btn ${allDone ? 'primary' : 'ghost'}" data-a="next">${esc(nextLabel)} ${ic.next}</button>`}
    </div>`;
    return html;
  }

  /* One exercise: name, video/swap/tips, last time, sets, entry and the effort check.
     big = it has the step to itself; otherwise it's half of a superset (letter A or B). */
  function exCard(a, i, big, letter) {
    const e = a.entries[i], inf = wInfo(a, i), ex = P.EX[e.ex];
    const [lo, hi] = inf.range;
    const g = a.step;

    if (!big && isSkipped(e)) {
      return `<div class="excard ss skipped" id="ex-${i}"><div class="row between"><span><span class="pill ssl">${letter}</span> <b>${esc(ex.name)}</b><br><span class="small mut">Skipped for today</span></span>
        <button class="btn small ghost" data-a="unskip" data-i="${i}">Do it after all</button></div></div>`;
    }

    const last = P.lastResult(S, e.ex);
    const sg = P.suggest(e.ex, last, inf.range);
    const dr = draftFor(a, i);
    const done = entryDone(e);
    // Tips start open for a new exercise on its own; in a superset they stay tucked away to keep the cards short.
    const open = e.ex in ui.tips ? ui.tips[e.ex] : big && tipsOpen(e.ex);
    const isUp = !big && upNext(a, g) === i;
    const isBand = ex.kind === 'band';
    // A finished exercise in a superset folds down to its sets so the other one is easy to find.
    const compact = !big && done && e.effort && !ui.extra[i];

    let h = `<div class="excard ${big ? 'big' : 'ss'} ${isUp ? 'up' : ''}" id="ex-${i}">
      <div class="exhead">
        <div class="pills">${letter ? `<span class="pill ssl">${letter}</span>` : ''}${inf.priority ? '<span class="pill">Main lift</span>' : ''}${inf.optional ? '<span class="pill gray">Optional</span>' : ''}${isUp && !done ? '<span class="pill">Up next</span>' : ''}${e.ex !== inf.slot.ex ? `<span class="pill mustard">Swapped in for ${esc(exName(inf.slot.ex))}</span>` : ''}</div>
        ${big ? `<h1>${esc(ex.name)}</h1>` : `<h2 class="exname">${esc(ex.name)}</h2>`}
        <p class="target"><b>${P.SETS} sets</b> of <b>${lo}–${hi} reps</b>${big ? ' · <span class="mut">stop with 2–3 good reps left</span>' : ''}</p>
        ${ex.note ? `<p class="small mut" style="margin-top:4px">${esc(ex.note)}</p>` : ''}
        ${setupLine(e.ex)}
      </div>
      <div class="tools">
        <a class="btn ghost" href="${videoUrl(e.ex)}" target="_blank" rel="noopener noreferrer">${ic.play} Watch</a>
        <button class="btn ghost" data-a="swapOpen" data-i="${i}" ${e.sets.length ? 'disabled style="opacity:.45"' : ''}>${ic.swap} Swap</button>
        <button class="btn ghost ${open ? 'on' : ''}" data-a="tips" data-ex="${e.ex}" data-open="${open ? 1 : 0}" aria-expanded="${open}">${ic.info} Tips</button>
      </div>
      ${open ? `<div class="cues"><ol>${ex.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ol><p class="note">Video by ${esc(ex.video.by)} · opens YouTube</p></div>` : ''}`;

    // Last time + suggestion
    if (compact) { /* nothing: keep it short */ }
    else if (last) {
      const showUse = sg.kind === 'up' && sg.weight != null && kg(sg.weight) !== dr.w;
      h += `<div class="last">
        <div class="k">Last time · ${esc(fmtDate(last.date))}</div>
        <div class="v num">${esc(setsText(last.sets))}</div>
        <div class="sg">${esc(sg.title)}</div>
        <div class="sd">${esc(sg.detail)}</div>
        ${showUse ? `<button class="btn small soft usew" data-a="useWeight" data-i="${i}" data-w="${kg(sg.weight)}">Use ${kg(sg.weight)} ${U(e.ex)}</button>` : ''}
      </div>`;
    } else {
      h += `<div class="last start"><div class="sg" style="margin-top:0">${esc(sg.title)}</div><div class="sd">${esc(sg.detail)}</div></div>`;
    }

    // Sets
    h += `<div class="sets">`;
    e.sets.forEach((s, k) => {
      h += `<button class="set" data-a="editSet" data-i="${i}" data-k="${k}"><span class="n">${ic.check}</span><span class="v num">${esc(setText(s))}</span><span class="e">Edit</span></button>`;
    });
    if (!done) for (let k = e.sets.length; k < P.SETS; k++) h += `<div class="set pending"><span class="n">${k + 1}</span><span class="v">Set ${k + 1}</span></div>`;
    h += `</div>`;

    // Entry
    if (!compact) h += `<div class="entry">
      <div class="field ${dr.err && /weight/i.test(dr.err) ? 'bad' : ''}"><div class="flab"><label for="in-${i}-w">${isBand ? 'Band' : 'Weight'}</label>${unitSwitch(e.ex, i)}</div>
        <div class="ctl"><button class="step" data-a="bump" data-i="${i}" data-f="w" data-d="-1" aria-label="Less weight">−</button>
        <input id="in-${i}-w" class="${dr.w.length > 4 ? 'long' : ''}" data-in="w" data-i="${i}" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0" value="${esc(dr.w)}">
        <button class="step" data-a="bump" data-i="${i}" data-f="w" data-d="1" aria-label="More weight">+</button></div></div>
      <div class="field ${dr.err && /reps/i.test(dr.err) ? 'bad' : ''}"><label for="in-${i}-r">Reps</label>
        <div class="ctl"><button class="step" data-a="bump" data-i="${i}" data-f="r" data-d="-1" aria-label="Fewer reps">−</button>
        <input id="in-${i}-r" data-in="r" data-i="${i}" inputmode="numeric" enterkeyhint="done" autocomplete="off" placeholder="0" value="${esc(dr.r)}">
        <button class="step" data-a="bump" data-i="${i}" data-f="r" data-d="1" aria-label="More reps">+</button></div></div>
    </div>
    ${dr.err ? `<p class="hint" role="alert">${esc(dr.err)}</p>` : ''}
    <button class="btn ${done ? 'ghost' : big || isUp ? 'primary big' : 'soft'}" style="margin-top:12px" data-a="log" data-i="${i}">${done ? `${ic.plus} Log an extra set` : `Log set ${e.sets.length + 1}${letter ? ' of ' + letter : ''}`}</button>`;

    // Effort check
    if (done) {
      const opts = [
        ['easy', '😌', 'Easy', '4 or more good reps left'],
        ['good', '💪', 'Just right', 'About 2–3 good reps left'],
        ['hard', '😮‍💨', 'Hard', '0–1 reps left, or my form slipped']
      ];
      if (!e.effort) {
        h += big
          ? `<div class="effort card"><div class="q">How did the last set feel?</div><p class="small mut">This helps decide when to go heavier.</p>
            <div class="opts">${opts.map(o => `<button class="eopt" data-a="effort" data-i="${i}" data-v="${o[0]}"><span class="em">${o[1]}</span><span><b>${o[2]}</b><span>${o[3]}</span></span></button>`).join('')}</div></div>`
          : `<div class="effort"><div class="q">How did the last set feel?</div>
            <div class="eopts-row">${opts.map(o => `<button class="eopt" data-a="effort" data-i="${i}" data-v="${o[0]}" title="${esc(o[3])}"><span class="em">${o[1]}</span><b>${o[2]}</b></button>`).join('')}</div></div>`;
      } else {
        const o = opts.find(x => x[0] === e.effort);
        h += `<div class="row between" style="margin-top:14px"><span class="small mut">Felt: <b style="color:var(--ink)">${o[1]} ${o[2]}</b></span><button class="link small" data-a="changeEffort" data-i="${i}">Change</button></div>`;
      }
    }
    if (compact) h += `<button class="link small" style="display:block;margin:6px auto 0" data-a="extraSet" data-i="${i}">Log an extra set</button>`;
    if (!big && !e.sets.length) h += `<button class="link small" style="display:block;margin:6px auto 0" data-a="skipEx" data-i="${i}">Skip this one today</button>`;
    h += `</div>`;
    return h;
  }

  function quickTimers() {
    return `<div class="quick"><span class="small mut">Rest timer</span><div class="chips">${[30, 60, 90, 120].map(s => `<button class="chip sm" data-a="quick" data-s="${s}">${s < 120 ? s + 's' : '2 min'}</button>`).join('')}</div></div>`;
  }

  function finisherStep(a) {
    const f = a.finisher || { rounds: 0, weights: {}, on: false };
    const missing = a.entries.filter((e, i) => !e.sets.length && !wInfo(a, i).optional);
    let html = `<div class="exhead"><div class="pills"><span class="pill gray">Optional</span></div><h1>Finisher circuit</h1>
      <p class="target">${esc(P.FINISHER.ex.map(exName).join(' → '))}, back to back. <span class="mut">${P.FINISHER.reps} reps each, rest after each round. Up to ${P.FINISHER.rounds} rounds.</span></p></div>`;
    if (!f.on) {
      html += `<div class="card soft flat" style="margin-top:16px"><p>Fancy the upper-body burn? Add a short circuit now. Or skip it; your main lifts are what count.</p>
        <button class="btn soft" style="margin-top:14px" data-a="finOn">${ic.plus} Add finisher circuit</button></div>`;
    } else {
      html += `<div class="card" style="margin-top:16px">${P.FINISHER.ex.map(id => `<div class="fin-ex"><div class="nm">${esc(exName(id))}<br><a href="${videoUrl(id)}" target="_blank" rel="noopener noreferrer">Watch how</a></div>
          <div class="mini"><button class="step" data-a="finBump" data-ex="${id}" data-d="-1" aria-label="Less weight">−</button>
          <input data-in="fin" data-ex="${id}" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="${U(id)}" value="${finW(f, id) != null ? kg(finW(f, id)) : ''}" aria-label="${esc(exName(id))} weight in ${U(id)}">
          <button class="step" data-a="finBump" data-ex="${id}" data-d="1" aria-label="More weight">+</button></div></div>`).join('')}
        <div class="rounds">${Array.from({ length: Math.max(P.FINISHER.rounds, f.rounds) }, (_, k) => `<span class="${k < f.rounds ? 'on' : ''}"></span>`).join('')}</div>
        <p class="small mut" style="margin-top:8px">${f.rounds ? `${plural(f.rounds, 'round')} done` : 'Weights are per dumbbell.'}</p>
        <button class="btn ${f.rounds >= P.FINISHER.rounds ? 'ghost' : 'primary big'}" style="margin-top:12px" data-a="finRound">${f.rounds >= P.FINISHER.rounds ? 'Log an extra round' : `Round ${f.rounds + 1} done`}</button>
        <button class="link small" style="display:block;margin:8px auto 0" data-a="finOff">Remove finisher</button>
      </div>`;
    }
    if (missing.length) html += `<p class="small mut" style="margin-top:16px">Not logged yet: ${esc(missing.map(e => exName(e.ex)).join(', '))}. Tap the bars at the top to go back.</p>`;
    html += `<div class="wnav"><button class="btn ghost" style="flex:0 0 auto;width:auto;padding:0 16px" data-a="prev" aria-label="Previous exercise">${ic.left}</button>
      <button class="btn primary big" data-a="finish">${ic.flag} Finish workout</button></div>`;
    return html;
  }

  function dockInner() {
    const a = S.active;
    if (!a || !a.restEnd) return '';
    const left = (a.restEnd - Date.now()) / 1000;
    if (left <= 0) {
      return `<div class="dock-in"><div class="rest over"><span class="tm">Go!</span><span class="lb"><b>Rest over</b>${esc(nextUp(a))}</span><button class="go" data-a="restSkip">OK</button></div></div>`;
    }
    const pct = a.restTotal ? Math.max(0, Math.min(100, (1 - left / a.restTotal) * 100)) : 0;
    return `<div class="dock-in"><div class="rest"><span class="tm" id="restTm">${mmss(left)}</span>
      <span class="lb"><b>Rest</b>${esc(nextUp(a))}<span class="restbar" style="display:block"><span id="restBar" style="width:${pct}%"></span></span></span>
      <button data-a="restAdd">+30s</button><button class="go" data-a="restSkip">Skip</button></div></div>`;
  }
  function nextUp(a) {
    const gs = groupsOf(a);
    if (a.step >= gs.length) return 'Next: another round';
    const i = upNext(a, a.step);
    if (i != null) {
      const e = a.entries[i];
      return gs[a.step].length > 1 ? `Next: ${exName(e.ex)}` : `Next: set ${e.sets.length + 1}`;
    }
    return a.step + 1 < gs.length ? `Next: ${groupTitle(a, a.step + 1)}` : 'Next: finisher or finish';
  }
  function renderDock() {
    const d = document.getElementById('dock');
    if (d) d.innerHTML = dockInner();
  }

  /* ---------- Done ---------- */
  function vDone() {
    const s = S.sessions.find(x => x.id === ui.doneId);
    if (!s) { ui.view = 'home'; return vHome(); }
    const w = P.WORKOUTS[s.workout];
    const total = s.entries.reduce((n, e) => n + e.sets.length, 0);
    const nw = P.WORKOUTS[S.next];
    const visits = P.gymVisits(S).length;
    const mins = P.sessionMinutes(s);
    const bests = P.bestsIn(S, s);
    return `<div class="view no-tabs">
      <div class="celebrate"><div class="big">🥒💪</div><h1>Workout ${w.n} done!</h1>
      <p class="mut" style="margin-top:6px">${plural(total, 'set')} logged${mins ? ` · ${mins} min` : ''} · gym visit number ${visits}</p></div>
      ${bests.length ? `<div class="section"><span class="eyebrow">New bests</span><div class="list bests">${bests.map(b => `<div class="li"><span class="dot g">🏆</span><span class="grow"><span class="t">${esc(exName(b.ex))}</span><br><span class="s num">${esc(b.text)}</span></span></div>`).join('')}</div></div>` : ''}
      <div class="section"><span class="eyebrow">What you did</span><div class="list sum">
        ${s.entries.map(e => `<div class="li"><span class="grow"><span class="t">${esc(exName(e.ex))}</span><br><span class="s">${e.sets.length ? esc(setsText(e.sets)) : 'Skipped'}</span></span>${e.sets.length ? `<span class="dot g">${ic.check}</span>` : ''}</div>`).join('')}
        ${s.finisher ? `<div class="li"><span class="grow"><span class="t">Finisher circuit</span><br><span class="s">${plural(s.finisher.rounds, 'round')}</span></span><span class="dot g">${ic.check}</span></div>` : ''}
      </div></div>
      <div class="section"><label class="eyebrow" for="snote" style="display:block;margin:0 4px 10px">Notes (optional)</label>
        <textarea id="snote" class="note" data-in="note" data-id="${esc(s.id)}" rows="3" maxlength="500" placeholder="How did it go? Anything to remember next time?">${esc(s.note || '')}</textarea></div>
      <div class="section"><div class="card soft flat"><span class="eyebrow">Next time</span><h2 style="margin-top:4px">Workout ${nw.n} · ${esc(nw.name)}</h2><p class="small mut">${esc(nw.emphasis)}</p></div></div>
      <div class="section"><button class="btn primary big" data-a="tab" data-v="home">Done</button></div>
    </div>`;
  }

  /* ---------- Progress ---------- */
  function vProgress() {
    const today = P.isoDay();
    const gyms = P.gymVisits(S);
    const homes = S.sessions.filter(s => s.type === 'home');
    const mon = mondayOf(today);
    const thisWeek = S.sessions.filter(s => s.date >= mon && s.date <= today).length;

    let html = `<div class="view">${banners()}<div class="top"><h1>Progress</h1></div>
      <div class="tiles">
        <div class="tile"><b>${gyms.length}</b><span>Gym visits</span></div>
        <div class="tile"><b>${homes.length}</b><span>Home workouts</span></div>
        <div class="tile"><b>${thisWeek}</b><span>This week</span></div>
      </div>`;

    // Exercises with history, in programme order first
    const order = [];
    P.WORKOUTS.forEach(w => w.slots.forEach(s => (P.SWAPS[s.ex] || [s.ex]).forEach(id => { if (!order.includes(id)) order.push(id); })));
    Object.keys(P.EX).forEach(id => { if (!order.includes(id)) order.push(id); });
    const rows = order.map(id => ({ id, h: P.history(S, id) })).filter(x => x.h.length);
    html += `<div class="section"><span class="eyebrow">Your lifts</span>`;
    if (!rows.length) html += `<div class="card empty">Your lifts will appear here after your first workout.</div>`;
    else html += `<div class="list">${rows.map(x => `<button class="li" data-a="exercise" data-ex="${x.id}"><span class="grow"><span class="t">${esc(exName(x.id))}</span><br><span class="s num">${esc(setsText(x.h[0].sets))} · ${esc(fmtDate(x.h[0].date))}</span></span>${sparkline(x.id, x.h)}${ic.right}</button>`).join('')}</div>`;
    html += `</div>`;

    html += `</div>${tabbar()}`;
    return html;
  }

  function topWeight(sets) { return Math.max.apply(null, sets.map(s => s.w)); }

  function sparkline(id, h) {
    const pts = h.slice(0, 8).reverse().map(x => topWeight(x.sets));
    if (pts.length < 2) return '';
    const min = Math.min.apply(null, pts), max = Math.max.apply(null, pts);
    const W = 56, H = 24, span = max - min || 1;
    const d = pts.map((v, k) => `${k ? 'L' : 'M'}${(k / (pts.length - 1) * W).toFixed(1)},${(H - 3 - (v - min) / span * (H - 6)).toFixed(1)}`).join(' ');
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="flex:none"><path d="${d}" fill="none" stroke="var(--green)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  /* ---------- Exercise detail ---------- */
  function vExercise() {
    const id = ui.exId;
    const ex = P.EX[id];
    if (!ex) { ui.view = 'progress'; return vProgress(); }
    const h = P.history(S, id);
    const effortTxt = { easy: '😌 Easy', good: '💪 Just right', hard: '😮‍💨 Hard' };
    let best = null;
    for (const x of h) for (const s of x.sets) {
      if (!best) best = s;
      else if (ex.kind === 'assist' ? s.w < best.w || (s.w === best.w && s.r > best.r) : s.w > best.w || (s.w === best.w && s.r > best.r)) best = s;
    }
    let html = `<div class="view"><div class="top" style="justify-content:flex-start"><button class="iconbtn" data-a="back" aria-label="Back">${ic.left}</button><span class="eyebrow">Your lifts</span></div>
      <h1>${esc(ex.name)}</h1>
      <div class="tools"><a class="btn ghost" href="${videoUrl(id)}" target="_blank" rel="noopener noreferrer">${ic.play} Watch how</a></div>
      ${setupLine(id)}
      <div class="row between" style="margin-top:12px"><span class="small mut">Weights for this exercise</span>${unitSwitch(id)}</div>
      <div class="tiles" style="grid-template-columns:1fr 1fr;margin-top:14px">
        <div class="tile"><b>${h.length}</b><span>Sessions</span></div>
        <div class="tile"><b class="num">${best ? kg(best.w) + `<small style="font-size:15px"> ${U(id)}</small>` : '–'}</b><span>${ex.kind === 'assist' ? 'Least assistance' : 'Heaviest'}${best ? ` (×${best.r})` : ''}</span></div>
      </div>`;
    html += `<div class="section"><span class="eyebrow">${ex.kind === 'assist' ? 'Assistance used (lower is stronger)' : `Heaviest set each time (${U(id)})`}</span><div class="card chart">${chart(h)}</div></div>`;
    html += `<div class="section"><span class="eyebrow">History</span><div class="list hist">${h.map(x => `<div class="li"><span class="when">${esc(shortDate(x.date))}</span><span class="grow"><span class="t num">${esc(setsText(x.sets))}</span>${x.effort ? `<br><span class="s">${effortTxt[x.effort]}</span>` : ''}</span><span class="pill gray" style="font-size:12px">B${x.block}</span></div>`).join('') || '<div class="empty">No sets yet.</div>'}</div></div>`;
    html += `</div>${tabbar()}`;
    return html;
  }

  function chart(h) {
    const data = h.slice().reverse().map(x => ({ d: x.date, v: topWeight(x.sets) }));
    if (data.length < 2) return `<p class="small mut">Your chart appears after two sessions of this lift.</p>`;
    const W = 320, H = 150, pl = 34, pr = 10, pt = 12, pb = 24;
    let min = Math.min.apply(null, data.map(p => p.v)), max = Math.max.apply(null, data.map(p => p.v));
    if (max === min) { max += 2.5; min = Math.max(0, min - 2.5); }
    const x = k => pl + k / (data.length - 1) * (W - pl - pr);
    const y = v => pt + (1 - (v - min) / (max - min)) * (H - pt - pb);
    const line = data.map((p, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    const area = `${line} L${x(data.length - 1).toFixed(1)},${H - pb} L${x(0).toFixed(1)},${H - pb} Z`;
    const ticks = [min, (min + max) / 2, max];
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight over time">
      ${ticks.map(t => `<line x1="${pl}" x2="${W - pr}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" stroke="var(--line-soft)"/><text x="${pl - 6}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="var(--faint)">${kg(Math.round(t * 10) / 10)}</text>`).join('')}
      <path d="${area}" fill="var(--green-soft)"/>
      <path d="${line}" fill="none" stroke="var(--green)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      ${data.map((p, k) => `<circle cx="${x(k).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3.6" fill="#fff" stroke="var(--green)" stroke-width="2.2"/>`).join('')}
      <text x="${pl}" y="${H - 6}" font-size="11" fill="var(--faint)">${esc(shortDate(data[0].d))}</text>
      <text x="${W - pr}" y="${H - 6}" font-size="11" fill="var(--faint)" text-anchor="end">${esc(shortDate(data[data.length - 1].d))}</text>
    </svg>`;
  }

  /* ---------- History ---------- */
  function vHistory() {
    const today = P.isoDay();
    const mon = mondayOf(today);
    const marks = dayMarks();
    const start = addDays(mon, -35);
    const all = S.sessions.slice().reverse();
    let html = `<div class="view">${banners()}<div class="top"><h1>History</h1></div>
      <span class="eyebrow" style="display:block;margin:0 4px 10px">Last 6 weeks</span><div class="card">
        <div class="cal">${Array.from({ length: 42 }, (_, k) => {
          const iso = addDays(start, k);
          const cls = iso > today ? 'future' : markClass(marks[iso]);
          return `<i class="${cls} ${iso === today ? 'today' : ''}" title="${esc(iso)}"></i>`;
        }).join('')}</div>
        <div class="legend"><span><i style="background:var(--green)"></i>Gym</span><span><i style="background:var(--mustard-line)"></i>Home</span></div>
      </div>
      <button class="btn ghost" style="margin-top:12px" data-a="pastOpen">${ic.plus} Log a workout I did without the app</button>`;
    if (!all.length) html += `<div class="section"><div class="card empty">Nothing yet. Finished workouts land here.</div></div>`;
    else {
      html += `<div class="section"><span class="eyebrow">All sessions</span><div class="list">${all.slice(0, ui.histN).map(sessionRow).join('')}</div>`;
      if (all.length > ui.histN) html += `<button class="btn ghost" style="margin-top:10px" data-a="more">Show more</button>`;
      html += `</div>`;
    }
    html += `</div>${tabbar()}`;
    return html;
  }

  /* ---------- Plan ---------- */
  function vPlan() {
    const b = P.BLOCKS[S.block - 1];
    const wk = P.blockWeek(S);
    const labels = ['Next', 'Then', 'After that'];
    let html = `<div class="view">${banners()}<div class="top"><h1>Your plan</h1></div>
      <div class="card">
        <div class="row between"><span class="eyebrow">Block ${S.block} of 3 · now</span><span class="small mut num">${wk <= P.BLOCK_WEEKS ? `Week ${wk} of ${P.BLOCK_WEEKS}` : `Week ${wk}`}</span></div>
        <h2 style="margin-top:4px">${esc(b.name)}</h2>
        <p class="small" style="margin-top:8px">${esc(b.detail)}</p>
        ${S.block < 3 ? `<p class="small mut" style="margin-top:10px">Move on whenever you feel ready. Around week ${P.BLOCK_WEEKS} is typical, and taking longer is fine.</p>
        <button class="btn ghost" style="margin-top:12px" data-a="advance">Move on to Block ${S.block + 1}</button>` : ''}
      </div>`;

    html += `<div class="section"><span class="eyebrow">Coming up</span><div class="list">${P.upcoming(S, 3).map((wi, k) => {
      const w = P.WORKOUTS[wi];
      const sl = P.plannedSlots(S, wi);
      const parts = P.groupsFor(wi).map(idx => idx.map(i => exName(sl[i].ex) + ` (${P.rangeFor(S.block, sl[i].priority, sl[i].ex).join('–')})` + (sl[i].optional ? ', optional' : '')).join(' + '));
      return `<button class="li" data-a="makeNext" data-i="${wi}" ${k === 0 ? 'disabled' : ''}><span class="dot g">${w.n}</span><span class="grow"><span class="s">${labels[k]}</span><br><span class="t">${esc(w.name)}</span><br><span class="s">${esc(parts.join(' · '))}</span></span>${k ? `<span class="small" style="color:var(--green-ink);font-weight:650">Make next</span>` : ''}</button>`;
    }).join('')}</div><p class="small mut" style="margin:8px 4px 0">${P.SETS} sets of each, rep ranges in brackets. A “+” means a superset: alternate a set of each with a short rest between, then rest after the pair. There are no set days. The workouts go 1 → 2 → 3 and only move on when you finish one. Tap one to make it next, or use “Do a different workout” on the home screen.</p></div>`;

    html += `<div class="section"><span class="eyebrow">The 12 weeks</span><div class="list blocks">${P.BLOCKS.map(bk => `<div class="blk ${bk.n === S.block ? 'cur' : bk.n < S.block ? 'past' : ''}"><span class="dot g">${bk.n}</span><div class="grow"><div class="t" style="font-weight:700">${esc(bk.name)} <span class="small mut" style="font-weight:500">· weeks ${bk.n * 4 - 3}–${bk.n * 4}</span></div><div class="small mut">${esc(bk.summary)}</div></div></div>`).join('')}</div></div>`;

    html += `<div class="section"><span class="eyebrow">How you get stronger</span><div class="card howto"><ol>
      <li>Pick a weight you can lift for the bottom of the rep range with about <b>two or three good reps left</b>.</li>
      <li>Keep that weight and <b>add a rep</b> when you can. If you did 10, 9 and 9, try for 10, 10 and 9 next time.</li>
      <li>When <b>every set reaches the top of the range</b> and it felt OK, try the next weight up. Your reps will drop back down; that’s normal.</li>
      <li>If you can’t reach the bottom of the range or your form slips, repeat the weight or go a little lighter.</li>
    </ol><p class="small mut" style="margin-top:10px">The app suggests what to try next, but you always choose the weight.</p></div></div>`;

    const ov = Object.keys(S.overrides);
    html += `<div class="section"><span class="eyebrow">Your swaps</span>`;
    if (!ov.length) html += `<div class="card soft flat small mut">None yet. During a workout, tap <b>Swap</b> and tick “Use this from now on” to change an exercise for good.</div>`;
    else html += `<div class="list">${ov.map(k => { const sl = P.findSlot(k); const wn = k.charAt(1); return `<div class="li"><span class="grow"><span class="t">${esc(exName(S.overrides[k]))}</span><br><span class="s">Instead of ${esc(exName(sl.ex))} · Workout ${wn}</span></span><button class="btn small ghost" data-a="unswap" data-k="${k}">Switch back</button></div>`; }).join('')}</div>`;
    html += `</div>`;

    const since = S.lastExport ? fmtDate(S.lastExport) : 'never';
    const unitEx = Object.keys(S.units.ex);
    html += `<div class="section"><span class="eyebrow">Units</span><div class="card">
      ${P.UNIT_KINDS.map(([k, label]) => { const u = P.unitOfKind(S, k); return `<div class="unitrow"><span>${esc(label)}</span><div class="seg"><button class="${u === 'kg' ? 'on' : ''}" data-a="unitKind" data-k="${k}" data-v="kg">kg</button><button class="${u === 'lb' ? 'on' : ''}" data-a="unitKind" data-k="${k}" data-v="lb">lb</button></div></div>`; }).join('')}
      ${unitEx.length ? `<p class="small" style="margin-top:12px"><b>Set for one exercise:</b></p>${unitEx.map(id => `<div class="unitrow"><span class="small">${esc(exName(id))} · ${S.units.ex[id]}</span><button class="link small" data-a="unitClear" data-ex="${id}">Use the default</button></div>`).join('')}` : ''}
      <p class="small mut" style="margin-top:12px">Tap kg / lb on any exercise to change just that one. Sets you’ve logged keep the unit you logged them in.</p>
    </div></div>`;
    html += `<div class="section"><span class="eyebrow">Backup &amp; settings</span><div class="list">
      <button class="li" data-a="exportData"><span class="grow"><span class="t">Back up my data</span><br><span class="s">Last backup: ${esc(since)}</span></span>${ic.right}</button>
      <button class="li" data-a="importData"><span class="grow"><span class="t">Restore from a backup</span><br><span class="s">Use a file you backed up earlier</span></span>${ic.right}</button>
      <button class="li" data-a="reset"><span class="grow"><span class="t" style="color:var(--red)">Start over</span><br><span class="s">Delete everything on this phone</span></span>${ic.right}</button>
    </div><input type="file" id="importFile" accept="application/json,.json" class="hide"></div>`;
    html += `<p class="small faint" style="text-align:center;margin-top:24px">Pickle’s Plan · works offline once installed</p>`;
    html += `</div>${tabbar()}`;
    return html;
  }

  /* ---------- Sheets ---------- */
  function sheetHtml() {
    const sh = ui.sheet; if (!sh) return '';
    let body = '';
    if (sh.type === 'confirm') {
      body = `<h2>${esc(sh.title)}</h2><p class="mut">${esc(sh.body)}</p><div class="acts">
        <button class="btn ${sh.yesClass}" data-a="sheetYes">${esc(sh.yes)}</button>
        ${sh.alt ? `<button class="btn ${sh.altClass || 'ghost'}" data-a="sheetAlt">${esc(sh.alt)}</button>` : ''}
        <button class="btn ghost" data-a="sheetClose">${esc(sh.no)}</button></div>`;
    } else if (sh.type === 'editset') {
      body = `<h2>Edit set ${sh.i + 1} · ${esc(exName(sh.ex))}</h2>
        <div class="entry">
          <div class="field"><label for="shW">Weight (${sh.unit})</label><div class="ctl"><button class="step" data-a="sheetBump" data-f="w" data-d="-1" aria-label="Less weight">−</button><input id="shW" data-in="sw" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${esc(sh.w)}"><button class="step" data-a="sheetBump" data-f="w" data-d="1" aria-label="More weight">+</button></div></div>
          <div class="field"><label for="shR">Reps</label><div class="ctl"><button class="step" data-a="sheetBump" data-f="r" data-d="-1" aria-label="Fewer reps">−</button><input id="shR" data-in="sr" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${esc(sh.r)}"><button class="step" data-a="sheetBump" data-f="r" data-d="1" aria-label="More reps">+</button></div></div>
        </div>${sh.err ? `<p class="hint">${esc(sh.err)}</p>` : ''}
        <div class="acts"><button class="btn primary" data-a="saveSet">Save</button><button class="btn danger" data-a="deleteSet">Delete this set</button><button class="btn ghost" data-a="sheetClose">Cancel</button></div>`;
    } else if (sh.type === 'swap') {
      const a = S.active;
      const e = a.entries[sh.i];
      const locked = e.sets.length > 0;
      body = `<h2>Swap exercise</h2><p class="mut small">Equipment busy, missing or doesn’t feel right? Pick another exercise for the same muscles. Each one keeps its own history.</p><div style="margin-top:14px">
        ${P.SWAPS[sh.base].map(id => { const l = P.lastResult(S, id); return `<button class="opt ${sh.pick === id ? 'on' : ''}" data-a="swapPick" data-ex="${id}"><span class="radio"></span><span class="grow"><span class="t">${esc(exName(id))}${id === sh.base ? ' <span class="small mut">(planned)</span>' : ''}</span><br><span class="s">${l ? 'Last: ' + esc(setsText(l.sets)) : 'Not done yet'}</span></span></button>`; }).join('')}
        </div>
        ${sh.pick !== sh.base ? `<label class="check"><input type="checkbox" data-a="swapKeep" ${sh.keep ? 'checked' : ''}> Use this from now on</label>` : ''}
        ${locked ? `<p class="hint">You’ve already logged sets here. Delete them first to swap.</p>` : ''}
        <div class="acts"><button class="btn primary" data-a="swapApply" ${locked ? 'disabled' : ''}>Use ${esc(exName(sh.pick))}</button><button class="btn ghost" data-a="sheetClose">Cancel</button></div>`;
    } else if (sh.type === 'log') {
      const chip = (k, v, label, on) => `<button class="chip ${on ? 'on' : ''}" data-a="logSet" data-k="${k}" data-v="${esc(v)}">${esc(label)}</button>`;
      const isW = sh.what.charAt(0) === 'w';
      body = `<h2>${esc(sh.title)}</h2><p class="mut small">${isW
          ? 'For a workout you did but didn’t track here. It goes in your history without sets. If it was the next workout, the order moves on.'
          : 'Keep doing your own videos. This just keeps a record, and your next gym workout stays the same.'}</p>
        <p class="eyebrow" style="margin:16px 0 8px">What</p><div class="chips">${P.WORKOUTS.map((w, i) => chip('what', 'w' + i, `Workout ${w.n} · ${w.name}`, sh.what === 'w' + i)).join('')}${['HIIT video', 'Dumbbells at home', 'Other workout'].map(l => chip('what', 'h:' + l, l, sh.what === 'h:' + l)).join('')}</div>
        <p class="eyebrow" style="margin:16px 0 8px">When</p><div class="chips">${[[0, 'Today'], [1, 'Yesterday'], [2, '2 days ago'], [3, '3 days ago']].map(([v, l]) => chip('when', String(v), l, sh.when === v)).join('')}</div>
        <p class="eyebrow" style="margin:16px 0 8px">How long (optional)</p><div class="chips">${chip('minutes', '', 'Skip', sh.minutes == null)}${[15, 20, 30, 45, 60, 75].map(m => chip('minutes', String(m), m + ' min', sh.minutes === m)).join('')}</div>
        <div class="acts"><button class="btn primary big" data-a="logSave">Save</button><button class="btn ghost" data-a="sheetClose">Cancel</button></div>`;
    } else if (sh.type === 'session') {
      const s = S.sessions.find(x => x.id === sh.id);
      if (!s) { ui.sheet = null; return ''; }
      if (s.type === 'home') {
        body = `<h2>${esc(s.label)}</h2><p class="mut">${esc(fmtDate(s.date, true))}${s.minutes ? ' · ' + s.minutes + ' min' : ''}</p>`;
      } else {
        const w = P.WORKOUTS[s.workout];
        const mins = P.sessionMinutes(s);
        body = `<h2>Workout ${w.n} · ${esc(w.name)}</h2><p class="mut">${esc(fmtDate(s.date, true))} · Block ${s.block}${mins && !s.offApp ? ` · ${mins} min` : ''}</p>
          ${s.offApp ? `<p class="small mut" style="margin-top:10px">Logged without the app${s.minutes ? `, ${s.minutes} min` : ''}, so there are no sets to show.</p>` : ''}
          <div class="list" style="margin-top:14px">${s.entries.map(e => `<div class="li"><span class="grow"><span class="t">${esc(exName(e.ex))}</span><br><span class="s num">${e.sets.length ? esc(setsText(e.sets)) : 'Skipped'}</span></span></div>`).join('')}
          ${s.finisher ? `<div class="li"><span class="grow"><span class="t">Finisher circuit</span><br><span class="s">${plural(s.finisher.rounds, 'round')}</span></span></div>` : ''}</div>`;
      }
      body += `<label class="eyebrow" for="snote" style="display:block;margin:16px 0 8px">Notes</label><textarea id="snote" class="note" data-in="note" data-id="${esc(s.id)}" rows="2" maxlength="500" placeholder="Add a note">${esc(s.note || '')}</textarea>`;
      body += `<div class="acts"><button class="btn ghost" data-a="sheetClose">Close</button><button class="btn danger" data-a="deleteSession" data-id="${esc(s.id)}">Delete this entry</button></div>`;
    } else if (sh.type === 'setup') {
      body = `<h2>Setup note</h2><p class="mut small">For ${esc(exName(sh.ex))}. Seat height, pin number, band colour, which bench… It shows every time this exercise comes up.</p>
        <input id="setupIn" class="textin" data-in="setup" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="e.g. Seat 4, back pad 2" value="${esc(sh.text)}">
        <div class="acts"><button class="btn primary big" data-a="setupSave">Save</button>${S.setup[sh.ex] ? '<button class="btn ghost" data-a="setupClear">Remove note</button>' : '<button class="btn ghost" data-a="sheetClose">Cancel</button>'}</div>`;
    } else if (sh.type === 'pickstart') {
      body = `<h2>Which workout today?</h2><p class="mut small">Pick any of them. When you finish it, the order carries on from the one after it.</p><div style="margin-top:14px">
        ${P.WORKOUTS.map((w, i) => `<button class="opt ${sh.pick === i ? 'on' : ''}" data-a="pickSet" data-i="${i}"><span class="radio"></span><span class="grow"><span class="t">Workout ${w.n} · ${esc(w.name)}${i === S.next ? ' <span class="small mut">(next in order)</span>' : ''}</span><br><span class="s">${esc(w.emphasis)}</span></span></button>`).join('')}</div>
        <div class="acts"><button class="btn primary big" data-a="pickStart">Start Workout ${sh.pick + 1}</button><button class="btn ghost" data-a="sheetClose">Cancel</button></div>`;
    }
    return `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${body}</div></div>`;
  }

  /* =========================================================
     Render
     ========================================================= */
  function render() {
    let html;
    switch (ui.view) {
      case 'workout': html = vWorkout(); break;
      case 'done': html = vDone(); break;
      case 'progress': html = vProgress(); break;
      case 'exercise': html = vExercise(); break;
      case 'history': html = vHistory(); break;
      case 'plan': html = vPlan(); break;
      default: ui.view = 'home'; html = vHome();
    }
    html += sheetHtml();
    $app.innerHTML = html;
    document.body.style.overflow = ui.sheet ? 'hidden' : '';
    const f = document.getElementById('importFile');
    if (f) f.addEventListener('change', () => onImportFile(f.files && f.files[0]));
  }

  /* =========================================================
     Events
     ========================================================= */
  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-a]');
    if (!el) return;
    if (el.dataset.a === 'scrim') { if (ev.target === el) closeSheet(); return; }
    const fn = A[el.dataset.a];
    if (!fn) return;
    if (el.tagName === 'INPUT' && el.type === 'checkbox') { fn(el.dataset, el, ev); return; }
    if (el.tagName === 'A') return;
    if (el.disabled) return;
    ev.preventDefault();
    fn(el.dataset, el, ev);
  });

  document.addEventListener('input', ev => {
    const el = ev.target;
    const k = el.dataset && el.dataset.in;
    if (k === 'setup' && ui.sheet && ui.sheet.type === 'setup') { ui.sheet.text = el.value; return; }
    if (k === 'note') {
      const sess = S.sessions.find(x => x.id === el.dataset.id);
      if (sess) { if (el.value.trim()) sess.note = el.value.slice(0, 500); else delete sess.note; save(); }
      return;
    }
    if (!k) return;
    if ((k === 'w' || k === 'r') && S.active && S.active.entries[Number(el.dataset.i)]) {
      const dr = draftFor(S.active, Number(el.dataset.i));
      if (k === 'w') el.classList.toggle('long', el.value.length > 4);
      dr[k] = el.value; dr.err = null;
      const f = el.closest('.field'); if (f) f.classList.remove('bad');
    } else if ((k === 'sw' || k === 'sr') && ui.sheet) {
      ui.sheet[k === 'sw' ? 'w' : 'r'] = el.value; ui.sheet.err = null;
    } else if (k === 'fin' && S.active && S.active.finisher) {
      const v = P.parseNum(el.value);
      if (el.value.trim() === '') { finSet(S.active.finisher, el.dataset.ex, null); save(); }
      else if (P.validWeight(v)) { finSet(S.active.finisher, el.dataset.ex, v); save(); }
    }
  });

  document.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); ev.target.blur(); }
  });

  document.addEventListener('focusin', ev => {
    const el = ev.target;
    if (el.tagName === 'INPUT' && el.dataset.in) setTimeout(() => { try { el.select(); } catch (e) { /* ignore */ } }, 30);
  });

  let persisted = false;
  document.addEventListener('pointerdown', () => {
    if (!gestureArmed) { gestureArmed = true; pushTrap(); }
    unlockAudio();
    if (!persisted) {
      persisted = true;
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
    }
  }, { passive: true });

  // Another tab or window changed the data: pick it up.
  window.addEventListener('storage', ev => {
    if (ev.key !== P.STORE_KEY) return;
    load();
    ui.drafts = {};
    if (ui.view === 'workout' && !S.active) ui.view = 'home';
    if (ui.view === 'done' && !S.sessions.some(s => s.id === ui.doneId)) ui.view = 'home';
    ui.sheet = null;
    render();
  });

  // Every change is saved the moment it happens, so nothing needs saving on exit.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { renderDock(); syncWakeLock(); }
  });

  // Rest timer tick: only touches the dock, never the inputs.
  setInterval(() => {
    const a = S && S.active;
    if (!a || ui.view !== 'workout') return;
    const el = document.getElementById('elapsed');
    if (el) el.textContent = mmss((Date.now() - a.startedAt) / 1000);
    if (!a.restEnd) return;
    const left = (a.restEnd - Date.now()) / 1000;
    if (left <= 0) {
      if (ui.chimedFor !== a.restEnd) {
        ui.chimedFor = a.restEnd;
        renderDock();
        if (left > -5) { chime(); haptic([200, 100, 200]); }
      }
      return;
    }
    const tm = document.getElementById('restTm');
    if (!tm) { renderDock(); return; }
    tm.textContent = mmss(left);
    const bar = document.getElementById('restBar');
    if (bar && a.restTotal) bar.style.width = Math.max(0, Math.min(100, (1 - left / a.restTotal) * 100)) + '%';
  }, 250);

  /* =========================================================
     Boot
     ========================================================= */
  load();
  try { history.replaceState({ pp: 'base' }, ''); } catch (e) { /* ignore */ }
  pushTrap();
  // Reopening mid-workout goes straight back into it (unless it's an old, forgotten one).
  if (S.active && Date.now() - S.active.startedAt < 8 * 3600e3) ui.view = 'workout';
  render();
  syncWakeLock();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    const hadController = !!navigator.serviceWorker.controller;
    window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support unavailable */ }); });
    // A new version took over: reload when it's safe (never mid-workout or with a sheet open).
    let pendingReload = false;
    const tryReload = () => { if (pendingReload && ui.view !== 'workout' && !ui.sheet) location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) { pendingReload = true; tryReload(); } });
    document.addEventListener('click', () => setTimeout(tryReload, 0));
  }
})();
