// End-to-end check of the app in headless Firefox (WebDriver BiDi). Needs `firefox` on PATH.
//   node tests/ui.mjs                 run it
//   SHOTS=/some/dir node tests/ui.mjs also save screenshots there
// Works for both Pickle's Plan and Powder Keg: it reads the storage key from the page.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// --- tiny static server for the app folder ---
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(ROOT, p));
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

// --- headless Firefox ---
const port = 9300 + Math.floor(Math.random() * 600);
const prof = mkdtempSync(join(tmpdir(), 'ui-test-'));
const ff = spawn('firefox', ['--headless', '--no-remote', '--profile', prof, `--remote-debugging-port=${port}`], { stdio: 'ignore' });
const cleanup = code => { try { ff.kill(); } catch { } server.close(); setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch { } process.exit(code); }, 500); };
process.on('uncaughtException', e => { console.error(e); cleanup(1); });
process.on('unhandledRejection', e => { console.error(e); cleanup(1); });

let ws;
for (let i = 0; i < 60 && !ws; i++) {
  await sleep(500);
  try { const s = new WebSocket(`ws://127.0.0.1:${port}/session`); await new Promise((res, rej) => { s.onopen = res; s.onerror = rej; }); ws = s; } catch { }
}
if (!ws) { console.error('Could not connect to Firefox'); cleanup(1); }
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } else if (m.method === 'log.entryAdded') logs.push(`[${m.params.level}] ${m.params.text}`); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('session.new', { capabilities: {} });
await send('session.subscribe', { events: ['log.entryAdded'] });
let ctx; for (let i = 0; i < 20 && !ctx; i++) { const t = await send('browsingContext.getTree'); ctx = t.result?.contexts?.[0]?.context; if (!ctx) await sleep(500); }
await send('browsingContext.navigate', { context: ctx, url, wait: 'complete' });
await send('browsingContext.setViewport', { context: ctx, viewport: { width: 390, height: 844 }, devicePixelRatio: 2 });

const ev = async expr => {
  const r = await send('script.evaluate', { expression: `(async()=>JSON.stringify(await (${expr})))()`, target: { context: ctx }, awaitPromise: true });
  if (r.result?.result?.type === 'undefined') return undefined;
  const v = r.result?.result?.value;
  if (typeof v !== 'string') return 'ERR ' + JSON.stringify(r.result?.exceptionDetails?.text || r.error || r.result);
  return JSON.parse(v);
};
const shot = async (name, full) => {
  if (!SHOTS) return;
  const r = await send('browsingContext.captureScreenshot', { context: ctx, ...(full ? { origin: 'document' } : {}) });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(r.result.data, 'base64'));
};
const click = async sel => { const v = await ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return 'MISSING'; el.click(); return 'ok'})()`); await sleep(250); return v; };
const setVal = (sel, v) => ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return 'MISSING'; el.value=${JSON.stringify(v)}; el.dispatchEvent(new Event('input',{bubbles:true})); return 'ok'})()`);
const text = sel => ev(`document.querySelector(${JSON.stringify(sel)})?.innerText || ''`);
let KEY;
const state = () => ev(`JSON.parse(localStorage.getItem('${KEY}'))`);
const writeState = async st => { await ev(`(()=>{localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(st))}); setTimeout(()=>location.reload(),10); return 'ok'})()`); await sleep(1500); };
const restLeft = () => ev(`(()=>{const a=JSON.parse(localStorage.getItem('${KEY}')).active; return a&&a.restEnd?Math.round((a.restEnd-Date.now())/1000):null})()`);
const out = []; let fails = 0;
const check = (label, cond, extra) => { if (!cond) fails++; out.push(`${cond ? 'PASS' : 'FAIL'} ${label}${!cond && extra !== undefined ? ' — ' + JSON.stringify(extra) : ''}`); };

await sleep(800);
KEY = await ev(`(window.PP || window.PK).STORE_KEY`);
const IS_PK = KEY === 'pk1';
await ev(`(()=>{localStorage.clear(); setTimeout(()=>location.reload(),10); return 'ok'})()`); await sleep(1500);

// ---------- Home ----------
const pills = await ev(`[...document.querySelectorAll('.hero .pill')].map(p=>p.innerText)`);
check('home hero shows supersets as "A + B"', Array.isArray(pills) && pills.filter(p => p.includes(' + ')).length === 2, pills);
check('home has "Do a different workout"', await ev(`!!document.querySelector('[data-a="pickOpen"]')`));
check('home has "Log a workout I did without the app"', await ev(`!!document.querySelector('.view [data-a="pastOpen"]')`));
check('four tabs', (await ev(`document.querySelectorAll('.tab').length`)) === 4);
await shot('01-home', true);

// ---------- Workout 1: main lift, setup note ----------
await click('[data-a="start"]'); await sleep(300);
check('step 1 is the main lift on its own', (await ev(`document.querySelectorAll('.excard').length`)) === 1 && (await text('.wtop .ttl span')).includes('Main lift'));
check('quick rest timers present', (await ev(`document.querySelectorAll('[data-a="quick"]').length`)) === 4);
await click('#ex-0 [data-a="setupOpen"]'); await sleep(200);
await setVal('#setupIn', 'Seat 4, pin 6'); await click('[data-a="setupSave"]');
const ex0 = (await state()).active.entries[0].ex;
check('setup note saved and shown on the card', (await state()).setup[ex0] === 'Seat 4, pin 6' && (await text('#ex-0 .setupnote.has')).includes('Seat 4'));
await setVal('#in-0-w', '20'); await click('[data-a="log"][data-i="0"]'); await sleep(800);
const rl0 = await restLeft();
check('main lift rest is the long one', rl0 > 140 && rl0 <= 150, rl0);

// ---------- Superset 1: lb switch, alternating rests ----------
await click('[data-a="stepTo"][data-i="1"]'); await sleep(300);
check('superset step shows two cards A and B', (await ev(`[...document.querySelectorAll('.excard.ss .pill.ssl')].map(x=>x.innerText).join('')`)) === 'AB');
check('A is up next', (await ev(`document.querySelector('.excard.up')?.id`)) === 'ex-1');
await click('[data-a="unitTog"][data-i="1"]'); await sleep(200);
check('A switched to lb', (await text('#ex-1 .unitsw .on')) === 'lb');
await shot('02-superset-start');
await setVal('#in-1-w', '22.5'); await click('[data-a="log"][data-i="1"]'); await sleep(900);
const setA = (await state()).active.entries[1].sets[0];
check('lb set saved exactly, with its unit', setA.w === 22.5 && setA.u === 'lb', setA);
const rlA = await restLeft();
check('after A1: short rest', rlA > 20 && rlA <= 30, rlA);
check('after A1: B is up next', (await ev(`document.querySelector('.excard.up')?.id`)) === 'ex-2');
const bName = await text('#ex-2 .exname');
check('dock names B as next', (await text('#dock')).includes(bName), await text('#dock'));
await setVal('#in-2-w', '12'); await click('[data-a="log"][data-i="2"]'); await sleep(900);
const rlB = await restLeft();
check('after B1: full rest after the pair', rlB > 80 && rlB <= 90, rlB);
check('after B1: back to A', (await ev(`document.querySelector('.excard.up')?.id`)) === 'ex-1');
check('A prefilled from its lb set', (await ev(`document.getElementById('in-1-w').value`)) === '22.5');
check('"22.5" fits in the superset weight box', await ev(`(()=>{const el=document.getElementById('in-1-w'); return el.scrollWidth <= el.clientWidth + 1})()`), await ev(`(()=>{const el=document.getElementById('in-1-w'); return [el.scrollWidth, el.clientWidth]})()`));
await shot('03-superset-round1');
await click('[data-a="splitTog"]'); await sleep(300);
await click('[data-a="log"][data-i="1"]'); await sleep(900);
const rlS = await restLeft();
check('one at a time: normal rest', rlS > 60 && rlS <= 120, rlS);
check('one at a time saved in state', JSON.stringify((await state()).active.split) === '[1]');
await click('[data-a="splitTog"]'); await sleep(300);
await click('[data-a="quick"][data-s="60"]'); await sleep(300);
const rlQ = await restLeft();
check('quick 60s timer', rlQ > 55 && rlQ <= 60, rlQ);
await click('[data-a="log"][data-i="1"]'); await sleep(800);
await click('[data-a="log"][data-i="2"]'); await sleep(800);
await click('[data-a="log"][data-i="2"]'); await sleep(800);
await click('[data-a="effort"][data-i="1"][data-v="good"]');
await click('[data-a="effort"][data-i="2"][data-v="easy"]');
check('finished superset cards fold down', await ev(`!document.getElementById('in-1-w') && !document.getElementById('in-2-w') && document.querySelectorAll('[data-a="extraSet"]').length === 2`));
await click('[data-a="extraSet"][data-i="1"]');
check('extra set reopens the entry', await ev(`!!document.getElementById('in-1-w')`));
check('next button is primary when superset done', (await ev(`document.querySelector('[data-a="next"]').className`)).includes('primary'));
await shot('04-superset-done', true);

// ---------- Superset 2: skip B ----------
await click('[data-a="next"]'); await sleep(300);
await click('[data-a="skipEx"][data-i="4"]'); await sleep(300);
check('skipped card collapses', await ev(`!!document.querySelector('#ex-4.skipped')`));
await setVal('#in-3-w', '0'); await click('[data-a="log"][data-i="3"]'); await sleep(800);
const rlK = await restLeft();
check('partner skipped: normal rest', rlK > 60, rlK);
await click('[data-a="editSet"][data-i="3"][data-k="0"]'); await sleep(300);
check('edit sheet names the exercise', (await text('.sheet h2')).includes('·'));
await click('[data-a="sheetClose"]');

// ---------- Finish: duration, notes ----------
const st1 = await state(); st1.active.startedAt -= 40 * 60000; await writeState(st1);
check('in-progress workout reopens after a reload', await ev(`!!document.querySelector('.wtop')`));
await click('.wtop [data-a="finish"]'); await sleep(400);
await click('[data-a="sheetYes"]'); await sleep(600);
check('done screen', (await text('.celebrate h1')).includes('done'));
check('done screen shows how long it took', /\b4[01] min\b/.test(await text('.celebrate')), await text('.celebrate'));
check('no bests the first time', !(await ev(`!!document.querySelector('.list.bests')`)));
await setVal('#snote', 'Felt strong'); await sleep(100);
check('workout note saved', (await state()).sessions.at(-1).note === 'Felt strong');
await shot('05-done', true);
await click('[data-a="tab"][data-v="home"]'); await sleep(300);

// ---------- Workout 1 again: new best ----------
await click('[data-a="pickOpen"]'); await sleep(300);
check('pick sheet lists 3 workouts', (await ev(`document.querySelectorAll('[data-a="pickSet"]').length`)) === 3);
await click('[data-a="pickSet"][data-i="0"]'); await click('[data-a="pickStart"]'); await sleep(400);
check('setup note shows next time', (await text('#ex-0 .setupnote')).includes('Seat 4'));
await setVal('#in-0-w', '25'); await click('[data-a="log"][data-i="0"]'); await sleep(800);
await click('.wtop [data-a="finish"]'); await sleep(400);
await click('[data-a="sheetYes"]'); await sleep(600);
check('new best on the done screen', (await text('.list.bests')).includes('Heaviest yet'), await text('.view'));
await shot('06-best', true);
await click('[data-a="tab"][data-v="home"]'); await sleep(300);

// ---------- Log without the app, HIIT/home ----------
await click('.view [data-a="pastOpen"]'); await sleep(300);
check('past sheet preselects the next workout', (await text('.sheet .chip.on')).startsWith('Workout 2'));
await click('[data-a="logSet"][data-k="when"][data-v="1"]');
await click('[data-a="logSet"][data-k="minutes"][data-v="45"]');
await click('[data-a="logSave"]'); await sleep(500);
const st = await state();
const off = st.sessions.find(s => s.offApp);
check('off-app workout saved with 45 min', off && off.workout === 1 && off.minutes === 45, off);
check('rotation moved on to workout 3', st.next === 2, st.next);
await click('[data-a="homeOpen"]'); await sleep(300);
await click('[data-a="logSave"]'); await sleep(400);
check('home/HIIT session saved', (await state()).sessions.some(s => s.type === 'home'));

// ---------- History, Progress, exercise detail ----------
await click('[data-a="tab"][data-v="history"]'); await sleep(400);
check('history lists 4 sessions', (await ev(`document.querySelectorAll('.list .li').length`)) === 4);
const hist = await text('.view');
check('history shows logged without the app and workout length', hist.includes('logged without the app') && /4[01] min/.test(hist));
await shot('07-history', true);
await click('[data-a="tab"][data-v="progress"]'); await sleep(300);
check('progress has lifts, not the calendar', await ev(`!document.querySelector('.cal') && !!document.querySelector('[data-a="exercise"]')`));
const aEx = st.sessions.find(s => !s.offApp && s.type === 'gym').entries[1].ex;
await click(`[data-a="exercise"][data-ex="${aEx}"]`); await sleep(300);
check('exercise page shows lb and has the unit switch', (await text('.view')).toLowerCase().includes('(lb)') && (await text('.view .unitsw .on')) === 'lb');
await shot('08-exercise', true);

// ---------- Plan: units, make next ----------
await click('[data-a="tab"][data-v="plan"]'); await sleep(300);
check('plan lists the one-exercise unit choice', (await text('.view')).includes('Set for one exercise'));
await click('[data-a="unitKind"][data-k="db"][data-v="lb"]'); await sleep(200);
check('dumbbells default switched to lb', (await state()).units.kinds.db === 'lb');
await click('[data-a="unitKind"][data-k="db"][data-v="kg"]'); await sleep(200);
check('plan has no "Change next workout" row', await ev(`!document.querySelector('[data-a="nextPick"]')`));
await click('[data-a="makeNext"]:not([disabled])'); await sleep(300);
check('make next changed the rotation', (await state()).next !== 2, (await state()).next);
await shot('09-plan', true);

// ---------- Powder Keg: bands log their rating, in lb ----------
if (IS_PK) {
  check('bands default to lb', await ev(`document.querySelector('[data-a="unitKind"][data-k="band"].on')?.dataset.v === 'lb'`));
  await click('[data-a="tab"][data-v="home"]'); await sleep(300);
  await click('[data-a="pickOpen"]'); await sleep(300);
  await click('[data-a="pickSet"][data-i="1"]'); await click('[data-a="pickStart"]'); await sleep(400);
  await click('[data-a="stepTo"][data-i="1"]'); await sleep(300);
  check('band card has a Band box in lb', (await text('#ex-2 .flab label')) === 'Band' && (await text('#ex-2 .unitsw .on')) === 'lb');
  await setVal('#in-2-w', '15'); await click('[data-a="log"][data-i="2"]'); await sleep(500);
  const bs = (await state()).active.entries[2].sets[0];
  check('band set saved as 15 lb', bs.w === 15 && bs.u === 'lb', bs);
  await shot('10-band');
}

const errs = logs.filter(l => l.startsWith('[error]'));
check('no console errors', errs.length === 0, errs);
console.log(out.join('\n'));
console.log(`\n${out.length - fails}/${out.length} passed`);
ws.close();
cleanup(fails ? 1 : 0);
