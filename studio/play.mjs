// Play-through test. Usage: node studio/play.mjs games/<slug> [outDir] [--size=412x757] [--only=step,step]
// Runs games/<slug>/playtest/play.mjs on an emulated Android phone with real touch events (CDP), and measures tap accuracy,
// label overlap/clipping/size/occlusion, repeating or flashing messages, camera jitter, JS and frame cost.
// Writes <out>/summary.txt (read this first), <out>/report.json (details) and frames. Default out: games/<slug>/.shots/play.
//
// What the game must expose (read only): window.__game.lastHit = { n, id } set by its own tap routing, and window.__game.dry
// (when true a tap is routed and named but does nothing). The scenario's `handles` expression returns { scene, camera, renderer }.
// Text is found generically: every canvas fillText is recorded, and any mesh or sprite mapped with such a canvas is a label.
//
// "fast" mode stubs renderer.render (scene matrices still update) so the game runs near 60 fps and game time is real time;
// frames and frame-time numbers come from short spells with real (software) rendering.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { start } from './serve.mjs';
import { probe } from './play-probe.mjs';

const args = process.argv.slice(2), pos = args.filter(a => !a.startsWith('--'));
const only = (args.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
if (!pos[0]) { console.log('usage: node studio/play.mjs games/<slug> [outDir] [--size=WxH] [--only=a,b]'); process.exit(2); }
const game = path.resolve(pos[0]), out = path.resolve(pos[1] || path.join(game, '.shots', 'play'));
const scenario = await import(pathToFileURL(path.join(game, 'playtest', 'play.mjs')));
// --part=file marks a child: it runs some steps and hands its raw results to the parent, which writes the report
const part = (args.find(a => a.startsWith('--part=')) || '').slice(7);
if (!part) fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

// default size: the page area of an Android in-app browser (a phone browser's chrome takes the rest of 915)
const [W, Hh] = (args.find(a => a.startsWith('--size=')) || '--size=412x757').slice(7).split('x').map(Number);
const PHONE = { viewport: { width: W, height: Hh }, deviceScaleFactor: 2.625, hasTouch: true, isMobile: true };
const OFFSETS = [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]], WOBBLES = [0, 6, 12];
const server = await start(game), base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const t0 = Date.now(), errors = [], requests = [];
const R = { taps: [], labels: {}, occlusion: {}, idle: {}, perf: [], frames: [], checks: [], notes: [], steps: {}, covers: [], circles: [], breakdown: [], memory: [], sound: [], framing: [], growth: [] };

let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

let ctx, page, cdp;
async function open({ storage, hash = '', fast = true } = {}) {
  if (ctx) await ctx.close();
  ctx = await browser.newContext(PHONE); page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('request', q => requests.push(q.url()));
  await page.addInitScript(probe, { fast, handles: scenario.handles });
  if (storage) await page.addInitScript(([k, v]) => { if (!sessionStorage.seeded) { sessionStorage.seeded = '1'; localStorage.setItem(k, v); } }, storage);
  await page.goto(base + hash);
  await page.waitForFunction(() => window.__game && window.__probe.ready(), null, { timeout: 90000, polling: 100 });
  cdp = await ctx.newCDPSession(page);
  if (scenario.sound) await page.evaluate(u => window.__probe.hookSound(u), scenario.sound);
  if (scenario.instrument) await page.evaluate(scenario.instrument);
}
const sleep = ms => page.waitForTimeout(ms);
const ev = (fn, arg) => page.evaluate(fn, arg);
const until = (fn, arg, ms = 60000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }).then(() => true, () => { R.notes.push('wait timed out: ' + String(fn).slice(0, 90)); return false; });
const fast = v => ev(v => { window.__probe.fast = v; }, v);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1, radiusX: 6, radiusY: 6, force: .5 })) });

// a real finger tap: down, a few small moves inside a `wobble` px circle, up 60-150 ms later where the finger last was
async function tap(x, y, { wobble = 3, hold } = {}) {
  const ms = hold || 60 + rnd() * 90, n = 4;
  await touch('touchStart', [{ x, y }]);
  let far = 0;
  for (let i = 0; i < n; i++) {
    await sleep(ms / n);
    if (!wobble) continue;
    const a = rnd() * Math.PI * 2, r = wobble * Math.sqrt(rnd()); far = Math.max(far, r);
    await touch('touchMove', [{ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }]);
  }
  if (!wobble) await sleep(1);
  await touch('touchEnd', []);
  return far;
}
async function drag(from, to, { ms = 500, steps = 24, wobble = 0 } = {}) {
  await touch('touchStart', [from]);
  for (let i = 1; i <= steps; i++) { await sleep(ms / steps); await touch('touchMove', [{ x: from.x + (to.x - from.x) * i / steps + (rnd() - .5) * 2 * wobble, y: from.y + (to.y - from.y) * i / steps + (rnd() - .5) * 2 * wobble }]); }
  await touch('touchEnd', []);
}
async function pinch(c, d0, d1, { ms = 500, steps = 16 } = {}) {
  const P = d => [{ x: c.x - d / 2, y: c.y }, { x: c.x + d / 2, y: c.y }];
  await touch('touchStart', P(d0));
  for (let i = 1; i <= steps; i++) { await sleep(ms / steps); await touch('touchMove', P(d0 + (d1 - d0) * i / steps)); }
  await touch('touchEnd', []);
}

async function shot(name) {
  const was = await ev(() => window.__probe.fast);
  if (was) { await fast(false); await ev(() => window.__probe.frames(2)); }
  await page.screenshot({ path: path.join(out, name + '.png'), scale: 'css', timeout: 90000 });
  if (was) await fast(true);
  R.frames.push(name + '.png');
}

// every tappable of a view: centre and ±12 px, finger wobble 0 / 6 / 12 px. targets() -> [{ id, x, y, ok?: [ids] }] in css px
async function tapGrid(view, targets, { perKind = 4, restore } = {}) {
  await ev(() => { window.__game.dry = true; window.__probe.keepCam(); });
  const all = await ev(targets), kinds = {}, list = [];
  const off = [];
  for (const t of all) { if (t.x < 4 || t.x > W - 4 || t.y < 4 || t.y > Hh - 4) { off.push(t.id); continue; } const k = t.id.split(':')[0]; if ((kinds[k] = (kinds[k] || 0) + 1) <= perKind) list.push(t); }
  if (off.length) framing(view, all);
  for (const t of list) {
    for (const w of WOBBLES) for (const [dx, dy] of OFFSETS) {
      // targets move (walkers, swaying signs): take the position just before the finger lands
      const now = (await ev(targets)).find(q => q.id === t.id) || t;
      const x = now.x + dx, y = now.y + dy, n = await ev(() => window.__game.lastHit.n);
      if (x < 1 || x > W - 1 || y < 1 || y > Hh - 1) continue;
      const far = await tap(x, y, { wobble: w });
      const h = await ev(n => window.__probe.hitAfter(n), n);
      R.taps.push({ view, target: t.id, x: Math.round(x), y: Math.round(y), dx, dy, wobble: w, moved: Math.round(far * 10) / 10, hit: h, ok: h === t.id || !!(t.ok && t.ok.includes(h)) });
      if (h === 'pan') await ev(() => window.__probe.restoreCam());
      if (restore) await ev(restore);
    }
  }
  await ev(() => { window.__game.dry = false; window.__probe.restoreCam(); });
}

// tappables that the screen does not show: id and how far past which edge
function framing(view, all) {
  if (R.framing.some(f => f.view === view)) return;
  const off = [];
  for (const t of all) { const d = [['left', -t.x], ['right', t.x - W], ['top', -t.y], ['bottom', t.y - Hh]].filter(x => x[1] > -4).sort((a, b) => b[1] - a[1])[0]; if (d) off.push({ id: t.id, edge: d[0], px: Math.round(d[1]) }); }
  if (off.length) R.framing.push({ view, off });
}

// play for a long while and watch what piles up. counts() is the scenario's own page function; play() acts on the game.
async function growth(view, { samples = 6, secs = 20, play, counts }) {
  await ev(() => { window.__probe.upload = true; });
  const series = [], start = Date.now();
  const sample = async js => {
    const mem = await ev(() => ({ ...window.__probe.memory(), sceneObjects: window.__probe.objects() })), extra = counts ? await ev(counts) : {};
    // real drawing at a quarter-size buffer: the same vertices and draw calls, far fewer pixels
    const pr = await ev(() => { const r = window.__game.world.renderer, p = r.getPixelRatio(); r.setPixelRatio(.25); window.__probe.fast = false; return p; });
    const frame = await ev(() => window.__probe.perf(3));
    await ev(p => { window.__game.world.renderer.setPixelRatio(p); window.__probe.fast = true; }, pr);
    series.push({ t: Math.round((Date.now() - start) / 1000), ...mem, ...extra, drawCalls: frame.calls, frameMs: frame.p50, jsP50: js ? js.p50 : null, jsP95: js ? js.p95 : null });
  };
  await sample();
  for (let i = 0; i < samples; i++) {
    await ev(v => window.__probe.begin(v, {}), view);
    const s = Date.now(); await play(() => (Date.now() - s) / 1000 < secs);
    const res = await ev(() => window.__probe.end());
    await sample(res.js);
  }
  await ev(() => { window.__probe.upload = false; });
  const flags = [], third = Math.max(1, Math.floor(series.length / 3)), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  for (const k of Object.keys(series[0]).concat('jsP50', 'jsP95')) {
    if (k === 't' || flags.some(f => f.key === k)) continue;
    const v = series.map(s => s[k]).filter(x => x !== null && x !== undefined); if (v.length < 4) continue;
    const a = mean(v.slice(0, third)), b = mean(v.slice(-third)), ups = v.slice(1).filter((x, i) => x > v[i]).length;
    if (b > a * 1.1 + 2 && ups >= (v.length - 1) * .6) flags.push({ key: k, from: v[0], to: v[v.length - 1] });
  }
  R.growth.push({ view, series, flags });
}

// sample every label's screen rect for `ms`, then ray-test once which are behind models
async function labels(view, ms = 1500, { occlude = true } = {}) {
  await ev(v => window.__probe.begin(v, { labels: true }), view);
  await sleep(ms);
  const res = await ev(() => window.__probe.end());
  R.labels[view] = res.labels;
  if (occlude) R.occlusion[view] = await ev(() => window.__probe.occlusion());
}

// watch a view for `seconds` of game time: repeats/flashing, camera jitter, JS cost per frame. `play` acts while watching.
async function watch(view, seconds, { play, throttle = 0 } = {}) {
  if (throttle) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await ev(v => window.__probe.begin(v, { labels: true, repeats: true, camera: true }), view);
  const start = Date.now();
  if (play) await play(() => (Date.now() - start) / 1000 < seconds);
  const left = seconds * 1000 - (Date.now() - start); if (left > 0) await sleep(left);
  const res = await ev(() => window.__probe.end());
  if (throttle) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  res.throttle = throttle; res.active = !!play; res.seconds = (Date.now() - start) / 1000;
  R.idle[view] = res;
  R.labels[view + ' (watch)'] = res.labels; delete res.labels;
}

// camera motion only, over a scripted gesture
async function motion(view, gesture) {
  await ev(v => window.__probe.begin(v, { camera: true }), view);
  await gesture();
  const res = await ev(() => window.__probe.end());
  R.idle[view] = { ...res, labels: undefined, gesture: true };
}

// sound only: calls per minute by name and the peak number of voices at once
async function listen(view, seconds, play) {
  await ev(v => window.__probe.begin(v, { repeats: true, labels: true }), view);
  const start = Date.now(); if (play) await play(() => (Date.now() - start) / 1000 < seconds); else await sleep(seconds * 1000);
  const res = await ev(() => window.__probe.end());
  R.sound.push({ view, secs: Math.round((Date.now() - start) / 1000), ...res.sound });
}
// props or markers drawn over things the player needs to see: boxes() -> { over: [{name,rect}], under: [{name,rect}] }
async function covers(view, boxes) {
  const { over, under } = await ev(boxes), area = r => Math.max(0, r[2] - r[0]) * Math.max(0, r[3] - r[1]);
  for (const a of over) for (const b of under) {
    const i = area([Math.max(a.rect[0], b.rect[0]), Math.max(a.rect[1], b.rect[1]), Math.min(a.rect[2], b.rect[2]), Math.min(a.rect[3], b.rect[3])]), f = i / (area(b.rect) || 1);
    if (f >= .15 && a.name !== b.name) R.covers.push({ view, over: a.name, under: b.name, cover: Math.round(f * 100) / 100 });
  }
}

// real software rendering for `n` frames: draw calls, triangles, frame time
async function perf(view, n = 8) {
  await fast(false);
  const res = await ev(n => window.__probe.perf(n), n);
  await fast(true);
  R.perf.push({ view, ...res });
}

const check = (name, pass, detail) => R.checks.push({ name, pass: !!pass, detail });
const step = async (name, fn) => {
  if (only.length && !only.includes(name)) return;
  const s = Date.now();
  try { await fn(); } catch (e) { R.notes.push(`step ${name} failed: ${e.message.split('\n')[0]}`); }
  R.steps[name] = Math.round((Date.now() - s) / 1000);
  console.log(`step ${name}: ${R.steps[name]}s (total ${Math.round((Date.now() - t0) / 1000)}s)`);
};

const T = { W, H: Hh, listen, covers, framing, growth, open, sleep, ev, until, fast, tap, drag, pinch, touch, shot, tapGrid, labels, watch, motion, perf, check, step, rnd, note: s => R.notes.push(s), get page() { return page; }, get cdp() { return cdp; }, requests, R };
// scenario.groups run side by side in child processes; scenario.alone (anything timing-sensitive) runs afterwards with the machine to itself
if (!part && !only.length && scenario.groups) {
  const run = names => new Promise(done => {
    const file = path.join(out, `.part-${names[0]}.json`);
    const c = spawn(process.execPath, [fileURLToPath(import.meta.url), game, out, `--size=${W}x${Hh}`, `--only=${names.join()}`, `--part=${file}`], { stdio: ['ignore', 'inherit', 'inherit'] });
    c.on('exit', () => {
      if (!fs.existsSync(file)) { R.notes.push('a part of the run died: ' + names.join()); return done(); }
      const x = JSON.parse(fs.readFileSync(file)); fs.rmSync(file); errors.push(...x.errors);
      for (const [k, v] of Object.entries(x.R)) if (Array.isArray(v)) R[k].push(...v); else Object.assign(R[k], v);
      done();
    });
  });
  await Promise.all(scenario.groups.map(run));
  for (const names of scenario.alone || []) await run(names);
} else await scenario.default(T);
if (ctx) await ctx.close();
await browser.close(); server.close();
if (part) { fs.writeFileSync(part, JSON.stringify({ R, errors })); process.exit(0); }

// ---------------- report ----------------
const uniq = a => [...new Set(a)];
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const taps = R.taps, missed = taps.filter(t => !t.ok);
const rate = f => { const s = taps.filter(f); return { taps: s.length, miss: s.filter(t => !t.ok).length, missPct: pct(s.filter(t => !t.ok).length, s.length) }; };
const byWobble = Object.fromEntries(WOBBLES.map(w => [w + 'px', { ...rate(t => t.wobble === w), lostToPan: taps.filter(t => t.wobble === w && t.hit === 'pan').length }]));
const byTarget = uniq(taps.map(t => t.view + ' | ' + t.target)).map(k => {
  const [view, target] = k.split(' | '), s = taps.filter(t => t.view === view && t.target === target);
  const aim = s.filter(t => t.moved <= 8 && t.hit !== 'pan'), bad = aim.filter(t => !t.ok), centre = s.filter(t => !t.dx && !t.dy && !t.wobble)[0];
  const got = {}; for (const b of bad) got[b.hit] = (got[b.hit] || 0) + 1;
  return { view, target, centreOk: centre ? centre.ok : null, centreHit: centre && centre.hit, aimMiss: bad.length, aimTaps: aim.length, got, at: centre ? [centre.x, centre.y] : null };
}).filter(t => t.aimMiss).sort((a, b) => (a.centreOk === b.centreOk ? b.aimMiss / b.aimTaps - a.aimMiss / a.aimTaps : a.centreOk ? 1 : -1));

// one line per thing, keeping its worst sighting and how many views it showed up in
const merge = (key, list, pick) => { const m = new Map(); for (const [v0, v] of list) for (const x of v || []) { const view = v0.replace(' (watch)', ''), k = key(x); let p = m.get(k); if (!p) m.set(k, p = { best: null, views: new Set() }); p.views.add(view); if (!p.best || pick(x) > pick(p.best)) p.best = { view, ...x }; }
  return [...m.values()].map(p => ({ ...p.best, views: p.views.size })).sort((a, b) => pick(b) - pick(a)); };
// the same words at several spots in one view are one finding; rates add up
const sumSpots = (list, rate) => { const m = new Map(); for (const x of list) { const k = x.view + '|' + x.text, p = m.get(k); if (!p) m.set(k, { ...x, spots: 1 }); else { p.spots++; for (const f of ['perMin', 'count', 'blinks', 'pops', 'swaps']) if (x[f] !== undefined) p[f] = Math.round((p[f] + x[f]) * 10) / 10; } } return [...m.values()].sort((a, b) => b[rate] - a[rate]); };
const lab = Object.entries(R.labels);
const overlaps = merge(x => x.front + '>' + x.back, lab.map(([v, l]) => [v, l && l.overlaps]), x => x.cover * (.5 + x.share / 2));
const clipped = merge(x => x.text, lab.map(([v, l]) => [v, l && l.clipped]), x => x.cut);
const small = merge(x => x.text, lab.map(([v, l]) => [v, l && l.small]), x => -x.px);
const hidden = merge(x => x.text, Object.entries(R.occlusion).map(([v, o]) => [v, o && o.hidden]), x => x.hidden);
const coplanar = merge(x => x.text, Object.entries(R.occlusion).map(([v, o]) => [v, o && o.coplanar]), x => x.gap === 0 ? 2 : 1);
const watches = Object.entries(R.idle);
const flashing = sumSpots(watches.flatMap(([view, w]) => (w.flashing || []).map(f => ({ view, active: w.active, ...f }))), 'perMin');
const repeats = sumSpots(watches.flatMap(([view, w]) => (w.repeats || []).map(f => ({ view, active: w.active, ...f }))), 'perMin');
const jitter = watches.filter(([, w]) => w.cam).map(([view, w]) => ({ view, throttle: w.throttle, ...w.cam })).sort((a, b) => b.revPerSec - a.revPerSec || b.maxStepPx - a.maxStepPx);
const js = watches.filter(([, w]) => w.js && w.throttle).map(([view, w]) => ({ view, throttle: w.throttle, ...w.js, costs: w.costs, longTasks: w.longTasks }));

const summary = {
  seconds: Math.round((Date.now() - t0) / 1000),
  renderer: 'software (SwiftShader): frame rate and frame times are NOT a phone\'s. Draw calls, triangles, JS cost, rects and hit results are real.',
  errors: errors.slice(0, 10),
  selfChecks: R.checks,
  taps: { total: taps.length, missPct: pct(missed.length, taps.length), byWobble, atRestUnder8px: rate(t => t.moved <= 8 && t.hit !== 'pan'), centreNoWobble: rate(t => !t.dx && !t.dy && !t.wobble), targetsWithMisses: byTarget.length },
  counts: { overlapPairs: overlaps.length, clipped: clipped.length, under16px: small.length, hiddenByModels: hidden.length, coplanar: coplanar.length, flashing: flashing.length, repeating: repeats.length },
  worst: { taps: byTarget.slice(0, 10), overlaps: overlaps.slice(0, 10), clipped: clipped.slice(0, 10), smallText: small.slice(0, 10), hiddenByModels: hidden.slice(0, 10), coplanar: coplanar.slice(0, 10), flashing: flashing.slice(0, 10), repeats: repeats.slice(0, 10), jitter: jitter.slice(0, 10), jsCost: js, render: R.perf },
  notes: R.notes,
};
const snd0 = [...R.sound, ...watches.filter(([, w]) => w.sound).map(([view, w]) => ({ view, secs: Math.round(w.seconds), ...w.sound }))];
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ summary, taps, overlaps, clipped, smallText: small, hidden, coplanar, flashing, repeats, jitter, watches: R.idle, frames: R.frames, steps: R.steps, covers: R.covers, circles: R.circles, breakdown: R.breakdown, framing: R.framing, growth: R.growth, sound: snd0 }, null, 1));

const q = s => '"' + String(s).slice(0, 46) + '"', L = [];
const sec = (title, list, fmt) => { L.push('', `## ${title} (${list.length})`); if (!list.length) L.push('  none'); for (const x of list.slice(0, 10)) L.push('  ' + fmt(x)); };
L.push(`PLAY-THROUGH ${path.basename(game)} - ${W}x${Hh} @2.625, real touch - ${summary.seconds}s`, summary.renderer,
  `console errors: ${errors.length ? errors.slice(0, 3).join(' / ') : 'none'}`,
  `detector self-checks: ${R.checks.filter(c => c.pass).length}/${R.checks.length}${R.checks.some(c => !c.pass) ? ' FAILED: ' + R.checks.filter(c => !c.pass).map(c => c.name + ' (' + c.detail + ')').join('; ') : ''}`,
  '', `TAPS ${taps.length}: ${summary.taps.missPct}% missed. ${WOBBLES.map(w => `wobble ${w}px: ${byWobble[w + 'px'].missPct}% (${byWobble[w + 'px'].lostToPan} became a pan)`).join(', ')}.`,
  `  dead centre, no wobble: ${summary.taps.centreNoWobble.missPct}% missed. Finger moved <=8px: ${summary.taps.atRestUnder8px.missPct}% missed.`,
  `LABELS: ${overlaps.length} overlapping pairs, ${clipped.length} clipped, ${small.length} under 16px, ${hidden.length} hidden by models, ${coplanar.length} coplanar (z-fight risk)`,
  `MESSAGES: ${flashing.length} flashing, ${repeats.length} repeating`);
sec('Worst tap targets (finger moved <=8px)', byTarget, t => `${t.view} ${t.target}: ${t.aimMiss}/${t.aimTaps} missed${t.centreOk === false ? `, CENTRE hits ${t.centreHit}` : ''} -> ${Object.entries(t.got).map(([k, n]) => k + ' x' + n).join(', ')}`);
sec('Overlapping labels (front over back)', overlaps, o => `${o.view}: ${q(o.front)} covers ${Math.round(o.cover * 100)}% of ${q(o.back)}${o.views > 1 ? ` [${o.views} views]` : ''} (${Math.round(o.share * 100)}% of samples${o.transient ? ', transient' : ''})`);
sec('Clipped by the screen edge', clipped, c => `${c.view}: ${q(c.text)} ${Math.round(c.cut * 100)}% off ${c.edge}`);
sec('Text under 16 css px (largest size seen)', small, c => `${c.view}: ${q(c.text)} ${c.px}px`);
sec('Text hidden behind models', hidden, c => `${c.view}: ${q(c.text)} ${Math.round(c.hidden * 100)}% hidden by ${c.by}`);
sec('Coplanar with another surface', coplanar, c => `${c.view}: ${q(c.text)} gap ${c.gap} with ${c.with}`);
sec('Flashing (vanishes and returns within 3s, or pops in again from nothing)', flashing, f => `${f.view}${f.active ? ' (active)' : ' (idle)'}: ${q(f.text)} ${f.perMin}/min${f.spots > 1 ? ` over ${f.spots} spots` : ''} (blinks ${f.blinks}, pop replays ${f.pops}, object re-made ${f.swaps})`);
sec('Repeating messages per minute', repeats, f => `${f.view}${f.active ? ' (active)' : ' (idle)'}: ${q(f.text)} ${f.perMin}/min${f.spots > 1 ? ` over ${f.spots} spots` : ''} (${f.count} in ${f.secs}s)`);
sec('Tappables off screen', R.framing, f => `${f.view}: ${f.off.slice(0, 12).map(o => `${o.id} ${o.px}px past ${o.edge}`).join(', ')}${f.off.length > 12 ? ` and ${f.off.length - 12} more` : ''}`);
L.push('', '## Growth over minutes of play');
if (!R.growth.length) L.push('  not run');
for (const g of R.growth) { L.push(`  ${g.view}: ${g.flags.length ? 'KEEPS CLIMBING: ' + g.flags.map(f => `${f.key} ${f.from} -> ${f.to}`).join(', ') : 'nothing keeps climbing'}`); const keys = Object.keys(g.series[0]); L.push('    ' + keys.join(' | ')); for (const s of g.series) L.push('    ' + keys.map(k => s[k] === null ? '-' : s[k]).join(' | ')); }
sec('Props and markers drawn over things', uniq(R.covers.map(c => JSON.stringify(c))).map(c => JSON.parse(c)).sort((a, b) => b.cover - a.cover), c => `${c.view}: ${c.over} over ${Math.round(c.cover * 100)}% of ${c.under}`);
sec('Distance-test tap circles that overlap (who steals)', R.circles, c => `${c.view}: ${c.winner} takes ${c.stolenPct}% of ${c.loser}'s ${c.r}px circle${c.centre ? ' INCLUDING ITS CENTRE' : ''} (centres ${c.apart}px apart)`);
const snd = [...R.sound, ...watches.filter(([, w]) => w.sound).map(([view, w]) => ({ view, secs: Math.round(w.seconds), ...w.sound }))];
sec('Sound per minute', snd, s => `${s.view}: ${s.callsPerMin} sfx calls/min, ${s.sourcesPerMin} sources/min, peak ${s.peakVoices} voices at once; ${Object.entries(s.byName).slice(0, 6).map(([k, v]) => k + ' ' + v).join(', ')}`);
sec('Frame breakdown, software renderer (relative only), ms p50', R.breakdown, b => `${b.view}: DPR ${b.devicePixelRatio} capped ${b.pixelRatio}, buffer ${b.buffer}, shadow map ${b.shadowMaps.join()}; ${['asShipped', 'noShadowPass', 'pixelRatio1'].map(k => `${k}: frame ${b[k].frame} (render ${b[k].render}, shadow ${b[k].shadow}) ${b[k].calls} calls ${b[k].tris}k tris`).join(' | ')}`);
sec('Camera motion', jitter, j => `${j.view}: ${j.revPerSec} reversals/s, ${j.movingPct}% of frames moving, max step ${j.maxStepPx}px, zoom ${j.zoom}`);
sec('JS per frame (rendering stubbed)', js, j => `${j.view}${j.throttle ? ` (CPU x${j.throttle})` : ''}: p50 ${j.p50} p95 ${j.p95} max ${j.max}ms, frames>33ms ${j.over33}; ${Object.entries(j.costs || {}).filter(([, v]) => v.callsPerMin).sort((a, b) => b[1].perFrame - a[1].perFrame).map(([k, v]) => `${k} ${v.perFrame}ms/frame (max ${v.max}, ${v.callsPerMin}/min)`).join(', ')}; long tasks ${j.longTasks.n} (max ${j.longTasks.max}ms)`);
sec('Real software rendering (relative only)', R.perf, p => `${p.view}: ${p.calls} draw calls, ${p.tris}k tris, frame p50 ${p.p50} p95 ${p.p95} max ${p.max}ms over ${p.frames} frames`);
sec('Notes', uniq(R.notes), n => n);
L.push('', `frames: ${R.frames.join(' ')}`, `details: report.json`);
fs.writeFileSync(path.join(out, 'summary.txt'), L.join('\n') + '\n');
console.log(L.join('\n'));
process.exit(errors.length ? 1 : 0);
