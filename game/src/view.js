// Draws the valley. Everything on screen is a picture from the sheet; this file only decides where it goes.
import { COLS, ROWS, MARGIN, isRiver, riverX } from './map.js';
import * as G from './rules.js';
import { paths, route } from './paths.js';
const BAKED = 156, GROUND = 128, BIG = .92; // pixels per tile in the sheet and in the map picture
const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
let sheet, meta, ground, murky; export const pic = k => meta[k];
export async function loadArt() { [sheet, ground, murky, meta] = await Promise.all([img('assets/sheet.webp'), img('assets/ground.webp'), img('assets/murky.webp'), fetch('assets/sheet.json').then(r => r.json())]); }
export const look = b => b.wait ? 'scaffold' : b.t !== 'cottage' ? b.t + (b.lvl > 1 ? '_2' : '') : b.form ? { row: 'rowhouse', garden: 'gardenhouse' }[b.form] : b.grow >= G.BLOOM ? 'cottage_b' : 'cottage';
const SMOKE = { cottage_b: [.6, .1], rowhouse: [.22, .16], gardenhouse: [.47, .18], bakery: [.36, .14], bakery_2: [.24, .13], tannery: [.47, .1], tannery_2: [.25, .1], tavern: [.5, .1], tavern_2: [.58, .06], woodcutter_2: [.45, .12], sawmill_2: [.47, .14] };

export function makeView(cv) {
  const g = cv.getContext('2d'), V = { tw: 50, th: 37, ox: 0, oy: 0, w: 0, h: 0, ghost: null, focus: null, night: 0, lift: 0, liftTo: 0, calm: true, floats: [], pops: new Map() }, dirt = document.createElement('canvas');
  let s = null, P = null, murk = new Set(), folk = [], dpr = 1, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  V.size = (w, h, top, bottom) => { dpr = Math.min(2, devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr; V.w = w; V.h = h;
    V.tw = Math.min(w / COLS, (h - top - bottom - 14) / (ROWS + .35) / .75); V.th = V.tw * .75; V.ox = (w - V.tw * COLS) / 2; V.oy = top + 14 + Math.max(0, (h - top - bottom - 14 - V.th * (ROWS + .35)) / 2) + V.th * .1; if (s) V.sync(s); };
  const X = x => V.ox + x * V.tw, Y = y => V.oy + y * V.th; V.X = X; V.Y = Y;
  V.tileAt = (px, py) => [Math.floor((px - V.ox) / V.tw), Math.floor((py + V.lift - V.oy) / V.th)];
  // a sprite with its ground centre at map point (x, y)
  function put(k, x, y, o = {}) { const m = meta[k]; if (!m) return; const f = V.tw / BAKED * (o.s || 1), sx = (o.flip ? -1 : 1) * f * (o.sx || 1), sy = f * (o.sy || 1); g.save(); g.globalAlpha = o.a ?? 1; g.translate(X(x), Y(y) + (o.dy || 0)); if (o.rot) g.rotate(o.rot); g.scale(sx, sy); g.drawImage(sheet, m[0], m[1], m[2], m[3], -m[4], -m[5], m[2], m[3]); g.restore(); }
  V.sync = st => { s = st; P = paths(s); murk = G.murkyRows(s); drawDirt();
    const want = Math.min(16, Math.floor(G.people(s) / 2)), ids = [...P.doors.keys()]; while (folk.length > want) folk.pop(); while (folk.length < want && ids.length > 1) folk.push({ v: folk.length % 2, wait: Math.random() * 3, at: null }); for (const f of folk) if (f.at && !P.link.has(f.at)) f.at = f.way = null; else if (f.way && !f.way.every(([x, y]) => P.link.has(y * 100 + x * 2))) f.at = f.way = null; };
  function drawDirt() { // tracks are stamped into their own layer only when the town changes
    dirt.width = cv.width; dirt.height = cv.height; const d = dirt.getContext('2d'); d.scale(dpr, dpr);
    if (murk.size) { const a = Math.min(...murk), z = Math.max(...murk) + 1, gs = V.tw / GROUND, k = document.createElement('canvas'); k.width = dirt.width; k.height = dirt.height; const m = k.getContext('2d'); m.scale(dpr, dpr); m.drawImage(murky, X(-MARGIN.L), Y(-MARGIN.T), ground.width * gs, ground.height * gs);
      const f = m.createLinearGradient(0, Y(a + .2), 0, Y(z + .4)), e = .7 / (z - a + .2); f.addColorStop(0, 'transparent'); f.addColorStop(e, '#000'); f.addColorStop(1 - e, '#000'); f.addColorStop(1, 'transparent'); m.globalCompositeOperation = 'destination-in'; m.fillStyle = f; m.fillRect(0, 0, V.w, V.h); d.globalAlpha = .92; d.drawImage(k, 0, 0, V.w, V.h); }
    const st = (k, x, y, r, a) => { const m = meta[k], w = r * V.tw; d.globalAlpha = a; d.drawImage(sheet, m[0], m[1], m[2], m[3], X(x) - w / 2, Y(y) - w * .375, w, w * .75); };
    for (const pass of [0, 1]) for (const e of P.E) { const L = Math.hypot(e.x2 - e.x1, e.y2 - e.y1), old = s.day - e.born; if (pass && old < 8) continue; const n = Math.round(L / (pass ? .25 : .125));
      for (let i = 0; i <= n; i++) { const t = i / n, x = e.x1 + (e.x2 - e.x1) * t, y = e.y1 + (e.y2 - e.y1) * t + .02, w = Math.sin(x * 9.1 + y * 5.3) * .02; if (Math.abs(x - riverX(y)) < .5) continue; pass ? st('cobble', x + w, y, .27, .8) : st('dirt', x + w, y + w, .3 + Math.min(.12, old * .02), Math.min(.6, .3 + old * .05)); } } }

  function walk(f, dt) { if (!f.way) { if ((f.wait -= dt) > 0) return; const ds = [...P.doors.values()]; if (ds.length < 2) return; const from = f.at ?? ds[Math.random() * ds.length | 0], to = ds[Math.random() * ds.length | 0], w = from !== to && route(P, from, to); if (!w) { f.wait = 1; f.at = null; return; } f.way = w; f.i = 0; f.t = 0; f.to = to; }
    const a = f.way[f.i], b = f.way[f.i + 1]; if (!b) { f.way = null; f.at = f.to; f.wait = 1.5 + Math.random() * 5; return; }
    const dx = b[0] - a[0], dy = b[1] - a[1]; f.t += dt * .42 / Math.hypot(dx, dy * .8); f.x = a[0] + dx * f.t; f.y = a[1] + dy * f.t; f.d = dx ? 's' : dy > 0 ? 'd' : 'u'; f.flip = dx < 0; if (f.t >= 1) { f.i++; f.t = 0; } }
  V.float = (id, k, n) => { const b = s.b.find(q => q.id === id); if (b) V.floats.push({ x: b.c + .5, y: b.r + .1, k, n, t: -Math.random() * .3 }); };
  V.pop = id => V.pops.set(id, 0);
  const label = (t, x, y, size, col = '#fff', edge = '#3a2413') => { g.font = `700 ${size}px Alegreya, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = size * .28; g.lineJoin = 'round'; g.strokeStyle = edge; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
  const tile = (c, r, fill, line) => { const p = V.tw * .06; g.beginPath(); g.roundRect(X(c) + p, Y(r) + p, V.tw - 2 * p, V.th - 2 * p, V.tw * .16); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 2; g.stroke(); } };
  const iconAt = (k, x, y, h) => { const m = meta[k], f = h / Math.max(m[2], m[3]); g.drawImage(sheet, m[0], m[1], m[2], m[3], x - m[2] * f / 2, y - m[3] * f / 2, m[2] * f, m[3] * f); };

  let clock = 0;
  V.draw = (dt, clean) => {
    if (!s) return; const T = still ? 0 : (clock += dt); if (clean) V.lift = 0; else V.lift += (V.liftTo - V.lift) * (still ? 1 : Math.min(1, dt * 9)); g.setTransform(dpr, 0, 0, dpr, 0, -V.lift * dpr); g.imageSmoothingQuality = 'high';
    const gs = V.tw / GROUND, gx = X(-MARGIN.L), gy = Y(-MARGIN.T); g.fillStyle = '#9db356'; g.fillRect(0, 0, V.w, V.h + V.lift); g.drawImage(ground, gx, gy, ground.width * gs, ground.height * gs);
    g.drawImage(dirt, 0, 0, V.w, V.h); // muddy water and tracks
    for (let i = 0; i < 16; i++) { const y = (i * 1.47 + T * .5) % (ROWS + 9) - 4.5, o = Math.sin(i * 12.9) * .22, sl = riverX(y + .1) - riverX(y - .1); put('puff', riverX(y) + o, y, { s: .5, sx: .28, sy: 1.1, a: .3, rot: -Math.atan(sl * 5 * 1.33) * .8 }); }
    if (s.b.some(b => b.t === 'tavern' && !b.wait && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => isRiver(b.c + x, b.r + y)))) { const y = T * .3 % (ROWS + 14) - 5; put('raft', riverX(y), y, { s: .8 }); }
    if (s.b.some(b => b.t === 'sawmill' && !b.wait) && s.b.some(b => b.t === 'woodcutter' && !b.wait && [-1, 1].some(d => isRiver(b.c + d, b.r)))) { const w = s.b.find(b => b.t === 'woodcutter' && !b.wait && [-1, 1].some(d => isRiver(b.c + d, b.r))), m = s.b.find(b => b.t === 'sawmill' && !b.wait); if (m.r > w.r) for (let i = 0; i < 3; i++) { const y = w.r + .5 + (T * .4 + i * 1.3) % (m.r - w.r + .01); put('floatlog', riverX(y) + Math.sin(i * 4) * .12, y); } }
    for (const j of P.bridges) put('bridge', riverX(j), j, { s: .92 });
    const gh = V.ghost; if (gh && !clean) for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (!G.blocked(s, gh.t, c, r, gh.id)) tile(c, r, 'rgba(255,250,225,.30)', 'rgba(255,250,225,.55)');
    if (V.focus && !clean) { const b = s.b.find(q => q.id === V.focus); if (b) tile(b.c, b.r, 'rgba(255,236,170,.55)', '#fff3c4'); }

    const L = []; for (const k of s.trees) { const [c, r] = k.split(',').map(Number); if (gh && gh.c === c && gh.r === r) continue; L.push([r + .5, () => put('forest_' + (c * 2 + r) % 3, c + .5, r + .5, { s: .98, flip: false })]); }
    for (const b of s.b) { if (gh && gh.id === b.id) continue; L.push([b.r + .5 + b.c * .001, () => { let q = 1, w = 1; const p = V.pops.get(b.id); if (p != null) { q = 1 + Math.sin(p * 9) * Math.exp(-p * 4) * .28; w = 2 - q; } put(look(b), b.c + .5, b.r + .5, { s: BIG, sx: w, sy: q }); const k = SMOKE[look(b)]; if (k && !still) { const m = meta[look(b)], f = V.tw / BAKED * BIG; for (let i = 0; i < 3; i++) { const t = (T * .3 + i / 3 + b.id * .17) % 1; put('puff', b.c + .5 + ((m[2] * k[0] - m[4]) * f + t * 9) / V.tw, b.r + .5, { dy: (m[3] * k[1] - m[5]) * f - t * V.tw * .5, s: .2 + t * .5, a: .75 * (1 - t) * Math.min(1, t * 5) }); } } }]); }
    for (const f of folk) { walk(f, still ? 0 : dt); if (f.way) L.push([f.y + .05, () => put(`folk${f.v}_${f.d}${(T * 9 | 0) % 8}`, f.x, f.y + .03, { flip: f.flip, s: .82 })]); }
    for (const f of s.finds) L.push([f.r + .5, () => put(f.look, riverX(f.r + .5) + .1, f.r + .5, { s: 1.05, dy: Math.sin(T * 2 + f.id) * 2, rot: Math.sin(T * 1.6 + f.id) * .06 })]);
    L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());

    if (V.night > 0) { g.fillStyle = `rgba(28,24,72,${V.night * .58})`; g.fillRect(0, 0, V.w, V.h + V.lift); g.globalCompositeOperation = 'lighter'; for (const b of s.b) if (!b.wait) put('glow', b.c + .42, b.r + .45, { s: 1.15, a: V.night * .8 }); g.globalCompositeOperation = 'source-over'; }
    if (!clean) {
      for (const f of s.finds) iconAt('i_' + f.k, X(riverX(f.r + .5) + .1), Y(f.r) - 6 + Math.sin(T * 3 + f.id) * 2, V.tw * .36);
      for (const b of s.b) if (G.ready(b) && !gh && V.calm && !V.floats.length) { const x = X(b.c + .82), y = Y(b.r - .12) + Math.sin(T * 4 + b.id) * 2.5, r = Math.max(11, V.tw * .2); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#f2b632'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff6dc'; g.stroke(); g.beginPath(); g.moveTo(x, y + r * .5); g.lineTo(x, y - r * .45); g.moveTo(x - r * .4, y - r * .08); g.lineTo(x, y - r * .5); g.lineTo(x + r * .4, y - r * .08); g.strokeStyle = '#4a2c0c'; g.lineCap = 'round'; g.stroke(); }
      if (gh && gh.c != null) { tile(gh.c, gh.r, gh.bad ? 'rgba(200,70,50,.45)' : 'rgba(255,226,120,.6)', gh.bad ? '#ffd9cf' : '#fff'); put(gh.look, gh.c + .5, gh.r + .5, { s: BIG, a: .9, dy: still ? 0 : -3 - Math.sin(T * 4) * 2 });
        for (const d of gh.deltas || []) { if (d.id) tile(d.c, d.r, d.n > 0 ? 'rgba(255,240,150,.35)' : 'rgba(210,60,40,.35)', d.n > 0 ? '#fff0a0' : '#ffb3a2'); const y = Y(d.r + .28) + (d.i || 0) * 22; if (d.k === 'grow') label(d.n > 0 ? 'faster' : 'slower', X(d.c + .5), y, 16, d.n > 0 ? '#fff3b0' : '#ffb9a8'); else { label((d.n > 0 ? '+' : '−') + Math.abs(d.n), X(d.c + .36), y, 20, d.n > 0 ? '#fff' : '#ffb9a8'); iconAt('i_' + d.k, X(d.c + .74), y, 22); } } }
      V.floats = V.floats.filter(f => (f.t += dt) < 1.7); for (const f of V.floats) if (f.t > 0) { g.globalAlpha = Math.min(1, (1.7 - f.t) * 2); const y = Y(f.y) - f.t * 22 + (f.i || 0) * 20; label('+' + f.n, X(f.x) - 9, y, 19); iconAt('i_' + f.k, X(f.x) + 13, y, 20); g.globalAlpha = 1; }
    }
    for (const [k, v] of V.pops) v > 1.2 ? V.pops.delete(k) : V.pops.set(k, v + dt);
  };
  // a small keepsake picture of the town for the ledger's album
  V.photo = () => { V.draw(0, true); const c = document.createElement('canvas'); c.width = 210; c.height = Math.round(210 * V.th * ROWS / (V.tw * COLS)); c.getContext('2d').drawImage(cv, X(0) * dpr, Y(0) * dpr, V.tw * COLS * dpr, V.th * ROWS * dpr, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .72); };
  return V;
}
