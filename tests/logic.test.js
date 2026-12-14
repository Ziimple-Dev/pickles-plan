/* Run: node --test tests/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const PP = require('../logic.js');

function logAll(state, sets, effort) {
  for (const e of state.active.entries) { e.sets = sets.map(([w, r]) => ({ w, r, t: 1 })); e.effort = effort || null; }
}

test('every exercise referenced by workouts, swaps and finisher exists, with a video', () => {
  const ids = new Set();
  PP.WORKOUTS.forEach(w => w.slots.forEach(s => ids.add(s.ex)));
  Object.entries(PP.SWAPS).forEach(([k, v]) => { ids.add(k); v.forEach(x => ids.add(x)); assert.ok(v.includes(k)); });
  PP.FINISHER.ex.forEach(x => ids.add(x));
  for (const id of ids) {
    assert.ok(PP.EX[id], id);
    assert.match(PP.EX[id].video.id, /^[\w-]{11}$/);
    assert.ok(PP.EX[id].cues.length >= 2);
  }
});

test('every workout slot has a swap list that starts with itself', () => {
  for (const w of PP.WORKOUTS) for (const s of w.slots) {
    assert.ok(PP.SWAPS[s.ex], s.ex);
    assert.equal(PP.SWAPS[s.ex][0], s.ex);
    assert.ok(PP.SWAPS[s.ex].length >= 3, s.ex + ' needs at least 2 fallbacks');
  }
  assert.equal(PP.SETS, 3);
});

test('rep ranges: isolation 10–15 always, main lift follows the block', () => {
  assert.deepEqual(PP.rangeFor(1, true, 'bb_squat'), [8, 12]);
  assert.deepEqual(PP.rangeFor(2, true, 'bb_squat'), [6, 8]);
  assert.deepEqual(PP.rangeFor(2, false, 'db_bench'), [8, 12]);
  assert.deepEqual(PP.rangeFor(2, false, 'cable_lateral'), [10, 15]);
  assert.ok(PP.restFor(true, 'bb_squat') > PP.restFor(false, 'cable_lateral'));
});

test('choosing a different workout starts it and the order carries on after it', () => {
  const st = PP.freshState();
  assert.equal(st.next, 0);
  PP.startSession(st, undefined, 2);
  assert.equal(st.active.workout, 2);
  logAll(st, [[20, 10]]);
  PP.finishSession(st);
  assert.equal(st.next, 0);
  PP.startSession(st, undefined, 1); logAll(st, [[20, 10]]); PP.finishSession(st);
  assert.equal(st.next, 2);
});

test('an in-progress workout from an older programme layout is dropped, not crashed on', () => {
  const st = PP.freshState();
  PP.startSession(st);
  st.active.entries.pop();
  const back = PP.sanitizeState(JSON.parse(JSON.stringify(st)));
  assert.equal(back.active, null);
});

test('10, 9 and 9 at 8–12 suggests keeping the weight', () => {
  const s = PP.suggest('leg_press', { sets: [{ w: 40, r: 10 }, { w: 40, r: 9 }, { w: 40, r: 9 }], effort: 'good' }, [8, 12]);
  assert.equal(s.kind, 'same');
  assert.equal(s.weight, 40);
});

test('three sets of 12 prompts increase only once effort is confirmed OK', () => {
  const t = [{ w: 40, r: 12 }, { w: 40, r: 12 }, { w: 40, r: 12 }];
  const unconfirmed = PP.suggest('leg_press', { sets: t, effort: null }, [8, 12]);
  assert.equal(unconfirmed.kind, 'up');
  assert.ok(unconfirmed.needsCheck);
  const good = PP.suggest('leg_press', { sets: t, effort: 'good' }, [8, 12]);
  assert.equal(good.kind, 'up');
  assert.equal(good.weight, 42.5);
  const hard = PP.suggest('leg_press', { sets: t, effort: 'hard' }, [8, 12]);
  assert.equal(hard.kind, 'hold');
});

test('fewer than three sets at the top does not count as ready', () => {
  const s = PP.suggest('leg_press', { sets: [{ w: 40, r: 12 }, { w: 40, r: 12 }], effort: 'easy' }, [8, 12]);
  assert.equal(s.kind, 'same');
});

test('below range suggests repeat or lighter; heavier range applies in block 2', () => {
  assert.equal(PP.suggest('arnold', { sets: [{ w: 8, r: 7 }, { w: 8, r: 6 }, { w: 8, r: 6 }], effort: 'hard' }, [8, 12]).kind, 'down');
  assert.equal(PP.suggest('arnold', { sets: [{ w: 8, r: 7 }, { w: 8, r: 6 }, { w: 8, r: 6 }], effort: 'good' }, PP.rangeFor(2, true, 'arnold')).kind, 'same');
  assert.deepEqual(PP.rangeFor(2, false), [8, 12]);
});

test('weight steps by equipment, assisted goes down', () => {
  assert.equal(PP.nextWeight('db', 6), 7);
  assert.equal(PP.nextWeight('db', 12), 14);
  assert.equal(PP.nextWeight('machine', 30), 32.5);
  assert.equal(PP.nextWeight('assist', 30), 27.5);
  assert.equal(PP.nextWeight('assist', 1), 0);
});

test('rotation: finishing advances, missing a day does not, empty sessions do not', () => {
  const st = PP.freshState('2026-01-05');
  assert.equal(st.next, 0);
  PP.startSession(st); PP.finishSession(st);           // nothing logged
  assert.equal(st.next, 0);
  assert.equal(st.sessions.length, 0);
  PP.startSession(st); logAll(st, [[20, 10]]); PP.finishSession(st);
  assert.equal(st.next, 1);
  PP.addHome(st, { label: 'HIIT video' });
  assert.equal(st.next, 1);
  PP.startSession(st); logAll(st, [[20, 10]]); PP.finishSession(st);
  PP.startSession(st); logAll(st, [[20, 10]]); PP.finishSession(st);
  assert.equal(st.next, 0);
});

test('substitute keeps its own history and leaves the original intact', () => {
  const st = PP.freshState();
  PP.startSession(st);
  st.active.entries[0].sets = [{ w: 60, r: 10, t: 1 }];
  PP.finishSession(st);
  st.next = 0;
  PP.startSession(st);
  st.active.entries[0].ex = 'goblet_squat';
  st.active.entries[0].sets = [{ w: 12, r: 10, t: 1 }];
  PP.finishSession(st);
  assert.equal(PP.lastResult(st, 'bb_squat').sets[0].w, 60);
  assert.equal(PP.lastResult(st, 'goblet_squat').sets[0].w, 12);
  assert.equal(PP.history(st, 'bb_squat').length, 1);
});

test('permanent swap changes the plan and survives sanitize', () => {
  const st = PP.freshState();
  st.overrides.w2s1 = 'db_shoulder_press';
  st.overrides.w1s1 = 'hip_thrust'; // not an allowed swap for the squat slot
  const clean = PP.sanitizeState(JSON.parse(JSON.stringify(st)));
  assert.equal(clean.overrides.w2s1, 'db_shoulder_press');
  assert.equal(clean.overrides.w1s1, undefined);
  assert.equal(PP.plannedSlots(clean, 1)[0].ex, 'db_shoulder_press');
});

test('state with an in-progress workout round-trips through JSON (reload)', () => {
  const st = PP.freshState();
  PP.startSession(st);
  st.active.entries[0].sets.push({ w: 40, r: 10, t: 5 });
  st.active.step = 1;
  st.active.restEnd = 123456;
  const back = PP.sanitizeState(JSON.parse(JSON.stringify(st)));
  assert.equal(back.active.step, 1);
  assert.equal(back.active.entries[0].sets[0].r, 10);
  assert.equal(back.active.restEnd, 123456);
});

test('sanitize rejects junk and bad values', () => {
  assert.equal(PP.sanitizeState(null), null);
  assert.equal(PP.sanitizeState({ v: 99 }), null);
  const s = PP.sanitizeState({ v: 1, block: 7, next: 9, sessions: [{ type: 'gym', workout: 0, entries: [{ slot: 'w1s1', ex: 'bb_squat', sets: [{ w: -5, r: 3 }, { w: 10, r: 2.5 }, { w: 10, r: 8 }] }] }, { type: 'nope' }] });
  assert.equal(s.block, 1);
  assert.equal(s.next, 0);
  assert.equal(s.sessions.length, 1);
  assert.equal(s.sessions[0].entries[0].sets.length, 1);
});

test('block review stays on current plan until she chooses', () => {
  const st = PP.freshState('2026-01-05');
  assert.equal(PP.reviewDue(st, '2026-01-30'), false);
  assert.equal(PP.blockWeek(st, '2026-02-02'), 5);
  assert.equal(PP.reviewDue(st, '2026-02-02'), true);
  assert.equal(st.block, 1);
  PP.snoozeReview(st, 7, '2026-02-02');
  assert.equal(PP.reviewDue(st, '2026-02-05'), false);
  assert.equal(PP.reviewDue(st, '2026-02-09'), true);
  PP.advanceBlock(st, '2026-02-09');
  assert.equal(st.block, 2);
  assert.equal(PP.blockWeek(st, '2026-02-09'), 1);
  PP.advanceBlock(st); PP.advanceBlock(st);
  assert.equal(st.block, 3);
});

test('number parsing accepts commas and rejects junk', () => {
  assert.equal(PP.parseNum('12,5'), 12.5);
  assert.equal(PP.parseNum(' 7 '), 7);
  assert.ok(Number.isNaN(PP.parseNum('abc')));
  assert.ok(Number.isNaN(PP.parseNum('')));
  assert.ok(Number.isNaN(PP.parseNum('1e3')));
});

test('supersets: every slot is in exactly one group, main lift alone, groups follow slot order', () => {
  for (const w of PP.WORKOUTS) {
    const flat = w.groups.flat();
    assert.deepEqual(flat, w.slots.map((_, i) => i), `workout ${w.n}`);
    assert.deepEqual(w.groups[0], [0], 'main lift is on its own');
    for (const g of w.groups) assert.ok(g.length >= 1 && g.length <= 2);
    assert.equal(PP.groupOf(w.n - 1, 1), PP.groupOf(w.n - 1, 2));
  }
});

test('superset rest: short before the partner, full after the pair; normal when one at a time or partner skipped', () => {
  const st = PP.freshState('2026-01-05');
  const a = PP.startSession(st, Date.parse('2026-01-05T10:00:00'));
  const set = { w: 10, r: 10, t: 1 };
  a.entries[1].sets.push(set);
  assert.equal(PP.restAfter(a, 1), PP.REST.ssMid);      // A1 done, B1 waiting
  a.entries[2].sets.push(set);
  assert.equal(PP.restAfter(a, 2), PP.REST.ssEnd);      // B1 done: end of round
  a.entries[1].sets.push(set);
  assert.equal(PP.restAfter(a, 1), PP.REST.ssMid);      // A2, B2 waiting
  a.split = [1];
  assert.equal(PP.restAfter(a, 1), PP.restFor(false, a.entries[1].ex));
  a.split = [];
  a.entries[2].skipped = true; a.entries[2].sets = [];
  assert.equal(PP.restAfter(a, 1), PP.restFor(false, a.entries[1].ex));
  a.entries[0].sets.push(set);
  assert.equal(PP.restAfter(a, 0), PP.REST.priority);   // main lift keeps its long rest
  assert.ok(PP.REST.ssMid < PP.REST.ssEnd);
});

test('logging a workout done without the app moves the rotation on only if it was next', () => {
  const st = PP.freshState('2026-01-05');
  const s = PP.logPast(st, 0, { date: '2026-01-04', minutes: 45 }, Date.parse('2026-01-05T09:00:00'));
  assert.equal(s.offApp, true);
  assert.equal(st.next, 1);
  PP.logPast(st, 2, { date: '2026-01-05' });
  assert.equal(st.next, 1);                              // not the next one: order unchanged
  assert.equal(PP.gymVisits(st).length, 2);
  assert.equal(PP.history(st, PP.WORKOUTS[0].slots[0].ex).length, 0);  // no sets, so no fake history
  const clean = PP.sanitizeState(JSON.parse(JSON.stringify(st)));
  assert.equal(clean.sessions[0].offApp, true);
  assert.equal(clean.sessions[0].minutes, 45);
  assert.equal(PP.logPast(st, 9, {}), null);
});

test('an in-progress workout keeps its one-at-a-time choice through save/load', () => {
  const st = PP.freshState('2026-01-05');
  PP.startSession(st, Date.parse('2026-01-05T10:00:00'));
  st.active.split = [1, 7, 'x'];
  const clean = PP.sanitizeState(JSON.parse(JSON.stringify(st)));
  assert.deepEqual(clean.active.split, [1]);
});

test('a workout saved before supersets reopens on the step holding the same exercise', () => {
  const st = PP.freshState('2026-01-05');
  PP.startSession(st, Date.parse('2026-01-05T10:00:00'));
  const old = JSON.parse(JSON.stringify(st));
  delete old.active.split;
  old.active.step = 4;
  assert.equal(PP.sanitizeState(JSON.parse(JSON.stringify(old))).active.step, 2);
  old.active.step = 6;
  assert.equal(PP.sanitizeState(JSON.parse(JSON.stringify(old))).active.step, 4);
  st.active.step = 3; st.active.split = [];
  assert.equal(PP.sanitizeState(JSON.parse(JSON.stringify(st))).active.step, 3);
});

test('units: kg by default, per kind of kit and per exercise; sets keep the unit they were lifted in', () => {
  const st = PP.freshState('2026-01-05');
  const db = Object.keys(PP.EX).find(id => PP.EX[id].kind === 'db');
  assert.equal(PP.unitFor(st, db), 'kg');
  st.units.kinds.db = 'lb';
  assert.equal(PP.unitFor(st, db), 'lb');
  st.units.ex[db] = 'kg';
  assert.equal(PP.unitFor(st, db), 'kg');
  assert.equal(PP.kindUnit(st, db), 'lb');
  assert.equal(PP.convertW(25, 'lb', 'kg'), 11.3);
  assert.equal(PP.convertW(20, 'kg', 'lb'), 44.1);
  assert.equal(PP.convertW(0, 'kg', 'lb'), 0);
  assert.equal(PP.nextWeight('db', 25, 'lb'), 30);
  assert.equal(PP.nextWeight('db', 15, 'lb'), 17.5);
  // a lb set survives save/load and shows converted in a kg exercise's history
  const a = PP.startSession(st, Date.parse('2026-01-05T10:00:00'));
  const i = a.entries.findIndex(e => PP.EX[e.ex].kind === 'db');
  st.units.ex = {}; st.units.kinds = {};
  a.entries[i].sets = [{ w: 25, r: 10, t: 1, u: 'lb' }, { w: 25, r: 10, t: 2, u: 'lb' }];
  PP.finishSession(st, Date.parse('2026-01-05T10:50:00'));
  const clean = PP.sanitizeState(JSON.parse(JSON.stringify(Object.assign(st, { units: { kinds: { db: 'lb', nope: 'lb' }, ex: { fake: 'lb' } } }))));
  assert.deepEqual(clean.units, { kinds: { db: 'lb' }, ex: {} });
  const ex = clean.sessions[0].entries[i].ex;
  assert.equal(clean.sessions[0].entries[i].sets[0].u, 'lb');
  assert.equal(PP.lastResult(clean, ex).sets[0].w, 25);         // shown in lb: exact
  clean.units.kinds = {};
  assert.equal(PP.lastResult(clean, ex).sets[0].w, 11.3);       // shown in kg: converted
  const sg = PP.suggest(ex, PP.lastResult(clean, ex), [8, 12]);
  assert.match(sg.detail + sg.title, /kg|weight/);
});

test('new bests: heavier, more reps at the same weight, kg and lb compared fairly; none the first time', () => {
  const st = PP.freshState('2026-01-05');
  const run = (day, sets) => {
    const a = PP.startSession(st, Date.parse(`2026-01-${day}T10:00:00`));
    a.entries[0].sets = sets.map(([w, r, u], k) => Object.assign({ w, r, t: k }, u ? { u } : {}));
    PP.finishSession(st, Date.parse(`2026-01-${day}T10:45:00`));
    st.next = 0;
    return st.sessions[st.sessions.length - 1];
  };
  const first = run('05', [[20, 10], [20, 9]]);
  assert.deepEqual(PP.bestsIn(st, first), []);
  const more = run('07', [[20, 11], [20, 9]]);
  assert.equal(PP.bestsIn(st, more)[0].kind, 'reps');
  const heavier = run('09', [[45, 8, 'lb']]);               // 45 lb ≈ 20.4 kg
  assert.equal(PP.bestsIn(st, heavier)[0].kind, 'weight');
  const same = run('12', [[20, 8]]);
  assert.deepEqual(PP.bestsIn(st, same), []);
  assert.equal(PP.sessionMinutes(same), 45);
  assert.equal(PP.sessionMinutes({ type: 'gym', offApp: true, minutes: 30 }), 30);
  assert.equal(PP.sessionMinutes({ type: 'gym', startedAt: 0, finishedAt: 5 }), null);
});

test('setup notes and workout notes are kept; junk is dropped', () => {
  const st = PP.freshState('2026-01-05');
  const id = Object.keys(PP.EX)[0];
  st.setup = { [id]: '  Seat 4, pin 6  ', fake: 'x', [Object.keys(PP.EX)[1]]: '   ' };
  PP.startSession(st, Date.parse('2026-01-05T10:00:00'));
  st.active.entries[0].sets = [{ w: 10, r: 10, t: 1 }];
  PP.finishSession(st, Date.parse('2026-01-05T10:40:00'));
  st.sessions[0].note = 'Knee felt fine';
  const clean = PP.sanitizeState(JSON.parse(JSON.stringify(st)));
  assert.deepEqual(clean.setup, { [id]: 'Seat 4, pin 6' });
  assert.equal(clean.sessions[0].note, 'Knee felt fine');
});
