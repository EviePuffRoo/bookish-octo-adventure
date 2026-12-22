// Draws the valley. Everything on screen is a picture from the sheet; this file only decides where it goes.
import { COLS, ROWS, MARGIN, MAP, FORM, CRAGS, CANAL, isRiver, isCliff, isCanal, level, riverX, wide } from './map.js';
import { channels, openings } from './channels.js';
import * as G from './rules.js';
import { living } from './guests.js';
import { paths, route } from './paths.js';
const BAKED = 156, GROUND = 128; // pixels per tile in the sheet and in the map picture
const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
let sheet, meta, snow; const murky = {}; const extra = {}; // the raiders' colours load once you have won them
const pair = n => extra[n] ||= Promise.all([img(`assets/${n}.webp`), fetch(`assets/${n}.json`).then(r => r.json())]); const grounds = {}; let hill = {}; // which pictures the highland draws in its own stone style
// where a picture lives: [file, box]. A town in the highland shows its own version first
let cast = null; // Pinewood's guests, fetched the first time somebody needs them
export const people = () => skin('guests').then(q => { cast = q; });
export const pic = (k, map = MAP) => /^[pg]_/.test(k) ? cast?.[1][k] && ['guests', cast[1][k]] : (map === 'pine' && hill[k]) ? ['pine', hill[k]] : meta[k] ? ['sheet', meta[k]] : hill[k] ? ['pine', hill[k]] : null;
const skins = {}, skin = n => skins[n] ||= Promise.all([img(`assets/${n}.webp`), fetch(`assets/${n}.json`).then(r => r.json())]).then(([i, m]) => [i, m, alpha(i)]);
const alpha = i => { const c = document.createElement('canvas'); c.width = Math.ceil(i.width / 4); c.height = Math.ceil(i.height / 4); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, c.width, c.height); return { w: c.width, d: x.getImageData(0, 0, c.width, c.height).data }; };
// only the current season's pictures are fetched; the next season's follow quietly in the background
const GROUNDS = { home: 'ground_', pine: 'pine_', home_lake: 'lake_' }, MURKY = { home: 'murky', pine: 'pine_murky', home_lake: 'lake_murky' }, mud = {}, land = (m, f) => f === 'lake' ? m + '_lake' : m;
const season = (i, m = land(MAP, FORM)) => Promise.all([grounds[m + i] ||= img(`assets/${GROUNDS[m]}${i}.webp`), mud[m] ||= img(`assets/${MURKY[m]}.webp`).then(q => murky[m] = q), m === 'pine' && skin(i === 3 ? 'pine_winter' : 'pine'), m === 'pine' && people(), i === 3 && (snow ||= Promise.all([img('assets/winter.webp'), fetch('assets/winter.json').then(r => r.json())]))]);
let solid = null; // a small copy of the sheet, only to know which pixels are building and which are air
export async function loadArt(i) { [sheet, meta, hill] = await Promise.all([img('assets/sheet.webp'), fetch('assets/sheet.json').then(r => r.json()), fetch('assets/pine.json').then(r => r.json()), season(i)]);
  solid = alpha(sheet); }
export { season as loadSeason };
export const look = (b, s) => { if (b.t === 'grove') return 'sapling'; if (b.wait) return 'scaffold'; if (b.t === 'green') return ['green', 'green', 'green', 'green_2', 'green_3'][s ? G.greenPower(s) : 2]; if (b.t === 'hall') return 'hall_' + b.lvl; const k = b.form ? { row: b.lvl > 1 ? 'terrace' : 'rowhouse', garden: b.lvl > 1 ? 'manor' : 'gardenhouse', long: 'longhouse' }[b.form] : b.t === 'cottage' ? (b.grow >= G.BLOOM ? 'cottage_b' : 'cottage') : b.t + (b.lvl > 1 ? '_' + b.lvl : ''); return (b.style ? 'r_' : '') + k; };
const SAIL = [[.12, .24], [.13, .33], [.13, .33]]; // where the windmill's sails hang, in tiles from its middle
const SMOKE = { herbalist_2: [.35, .1], quarry_2: [.42, .13], smithy: [.32, .1], smithy_2: [.27, .06], terrace: [.17, .12], manor: [.56, .1], orchard_2: [.29, .12], fishery_2: [.5, .1], cottage_b: [.6, .1], rowhouse: [.2, .2], gardenhouse: [.47, .18], bakery: [.36, .14], bakery_2: [.24, .13], tannery: [.47, .1], tannery_2: [.25, .1], tavern: [.5, .1], tavern_2: [.52, .08], woodcutter_2: [.45, .12], sawmill_2: [.47, .14] };

// growth has to show from across the room: young buildings are small, grown ones tower
const size = b => b.t === 'green' ? 1.02 : b.t === 'grove' ? .9 : b.wait ? .78 : G.isHome(b) ? (b.form ? (b.form === 'long' ? .92 : b.lvl > 1 ? .98 : b.form === 'row' ? .9 : .86) : b.grow >= G.BLOOM ? .74 : .64) : b.t === 'hall' ? 1.24 : b.t === 'runestone' ? .9 : b.lvl > 2 ? .93 : b.lvl > 1 ? .84 : b.grow >= G.BLOOM ? .74 : .66;
export function makeView(cv) {
  const g = cv.getContext('2d'), V = { tw: 50, th: 37, ox: 0, oy: 0, w: 0, h: 0, ghost: null, focus: null, night: 0, lift: 0, liftTo: 0, calm: true, floats: [], pops: new Map() }, dirt = document.createElement('canvas');
  V.z = 1; V.tx = V.ty = 0;
  let s = null, ground = null, deco = [], S = 0, cold = null, red = null, P = null, murk = new Set(), folk = [], busy = [], own = null, flags = [], dpr = 1, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  V.size = (w, h, top, bottom) => { dpr = Math.min(2, devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr; V.w = w; V.h = h;
    V.tw = Math.min(w / COLS, (h - top - bottom - 14) / (ROWS + .35) / .75); V.th = V.tw * .75; V.ox = (w - V.tw * COLS) / 2; V.oy = top + 14 + Math.max(0, (h - top - bottom - 14 - V.th * (ROWS + .35)) / 2) + V.th * .1; if (s) V.sync(s); };
  const X = x => V.ox + x * V.tw, Y = y => V.oy + y * V.th; V.X = X; V.Y = Y;
  // the camera: pinch to look closer. All drawing happens in map space; only these two turn screen points into map points
  V.zoom = (z, cx = V.w / 2, cy = V.h / 2) => { z = Math.max(1, Math.min(2.4, z)); const [wx, wy] = V.toMap(cx, cy); V.z = z; V.pan(cx - wx * z - V.tx, cy - wy * z + V.lift - V.ty); };
  V.pan = (dx, dy) => { V.tx = Math.min(0, Math.max(V.w - V.w * V.z, V.tx + dx)); V.ty = Math.min(0, Math.max(V.h - V.h * V.z, V.ty + dy)); };
  V.toMap = (px, py) => [(px - V.tx) / V.z, (py - V.ty + V.lift) / V.z];
  V.toScreen = (x, y) => [X(x) * V.z + V.tx, Y(y) * V.z + V.ty];
  V.tileAt = (px, py) => { const [x, y] = V.toMap(px, py); return [Math.floor((x - V.ox) / V.tw), Math.floor((y - V.oy) / V.th)]; };
  // which building is really under the finger: front ones first, and only where they have pixels
  V.hit = (px, py) => { const [x, y] = V.toMap(px, py); for (const b of [...s.b].sort((a, q) => q.r - a.r || q.c - a.c)) { const lk = look(b, s).replace(/^r_/, ''), k = own?.[1][lk], m = k || meta[lk], sd = k ? own[2] : solid, f = V.tw / BAKED * size(b), u = (x - X(b.c + .5)) / f + m[4], v = (y - Y(b.r + .5)) / f + m[5]; if (u < 0 || v < 0 || u >= m[2] || v >= m[3]) continue; if (sd.d[(((m[1] + v) / 4 | 0) * sd.w + ((m[0] + u) / 4 | 0)) * 4 + 3] > 170) return b; } return null; };
  V.reset = () => { folk = []; V.raid = V.caravan = null; V.jam = 0; V.pops.clear(); V.floats = []; V.z = 1; V.tx = V.ty = 0; ground = null; };
  // a sprite with its ground centre at map point (x, y)
  function put(k, x, y, o = {}) { if (S !== 1 && k.startsWith('forest')) k += ['_spring', '', '_autumn', ''][S]; let set = null; if (k.startsWith('r_')) { if (red?.[1][k]) set = red; else k = k.slice(2); } if (k.startsWith('g_')) { if (!cast) return; set = cast; } set ||= own?.[1][k] ? own : cold?.[1][k] ? cold : null; const from = set ? set[0] : sheet, m = set ? set[1][k] : meta[k]; if (!m) return; const f = V.tw / BAKED * (o.s || 1), sx = (o.flip ? -1 : 1) * f * (o.sx || 1), sy = f * (o.sy || 1); g.save(); g.globalAlpha = o.a ?? 1; g.translate(X(x), Y(y) + (o.dy || 0)); if (o.rot) g.rotate(o.rot); g.scale(sx, sy); g.drawImage(from, m[0], m[1], m[2], m[3], -m[4], -m[5], m[2], m[3]); g.restore(); }
  V.size1 = size;
  V.sync = async st => { s = st; const want1 = G.season(s), m1 = land(s.map, s.form); await season(want1, m1); if (s !== st || G.season(s) !== want1) return; S = want1; ground = await grounds[m1 + S]; cold = S === 3 ? await snow : null; V.ripe = new Set(s.b.filter(G.ready).map(b => b.id)); V.live = living(s); own = m1 === 'pine' ? await skin(S === 3 ? 'pine_winter' : 'pine') : null; red = m1 !== 'pine' && s.gifts.includes('style') ? await pair(S === 3 ? 'raider_winter' : 'raider').catch(() => null) : null; V.hurt = G.movingDay(s) ? G.hurtBySeason(s) : []; season((S + 1) % 4, m1).catch(() => {}); P = paths(s); decorate(); murk = G.murkyRows(s); drawDirt();
    crew(); const want = Math.min(44, Math.floor(G.people(s) / 2)), ids = [...P.doors.keys()]; while (folk.length > want) folk.pop(); while (folk.length < want && ids.length > 1) folk.push({ v: folk.length % 6, wait: Math.random() * 3, at: null }); for (const f of folk) if (f.at && !P.link.has(f.at)) f.at = f.way = null; else if (f.way && !f.way.every(([x, y]) => P.link.has(y * 100 + x * 2))) f.at = f.way = null; };
  // people at work: reapers in the fields, axes in the woods, menders by the water, company on the greens and outside taverns
  const JOBS = { farm: [['do_reap', .74, .62]], woodcutter: [['do_chop', .5, .98]], fishery: [['do_mend', .62, .95]], quarry: [['do_chop', .62, .98]], smithy: [['do_mend', .72, .98]], orchard: [['do_reap', .62, .92]], herbalist: [['do_reap', .3, .95]], sawmill: [['do_mend', .7, .98]], market: [['do_chat', .7, 1], ['do_talk', .36, 1]], tavern: [['do_talk', .42, 1.02], ['do_chat', .68, 1.02]], green: [['do_dance', .52, .74], ['do_talk', .24, .86], ['do_chat', .8, .84]], weaver: [['do_mend', .5, 1]], springhouse: [['do_reap', .72, .98]], windmill: [['do_mend', .25, .98]] };
  function crew() { const Q = G.quarter(s); busy = []; for (const b of s.b) if (!b.wait && JOBS[b.t] && (b.t === 'green' || (b.id * 7) % 3 !== 1)) for (const [k, x, y] of JOBS[b.t]) busy.push({ k, x: b.c + x, y: b.r + y, b: b.id, o: b.id * 1.7 % 8 }); busy = busy.slice(0, 48);
    flags = s.b.filter(b => Q.has(b.id) && (b.c + b.r) % 2 === 0); }
  V.show = id => { const b = s.b.find(q => q.id === id); if (!b) return; V.zoom(1.9); const [x, y] = V.toScreen(b.c + .5, b.r + .3); V.pan(V.w / 2 - x, V.h * .45 - y); V.focus = id; V.pop(id); };
  // each rank dresses the streets: lanterns, then flowers, then pennants
  // the canal, and the ground already dug for a great work
  function ditch() { V.flow = []; const base = { ground, X, Y, tw: V.tw, th: V.th, q: dpr * 1.4, W: V.w, H: V.h, stamp }, d = dirt.getContext('2d');
    if (CANAL.length) { const M = new Map(CANAL.map(([c, r]) => [c + ',' + r, { c, r, wet: true }])), J = new Map([[3, 3], [4, 10]].map(q => [q.join(), {}])); const L = openings(M, J); for (const z of L) if (z.c < 6) z.links = z.links.filter(([a, b]) => !(z.c === 4 && b)).map(([a, b]) => J.has(z.c + a + ',' + (z.r + b)) ? [a, b, 1] : [a, b]); channels(d, L, { ...base, w: .66 }); CANAL.forEach(([c, r], i) => { const p = CANAL[i - 1] || [3, 3]; V.flow.push([p[0] + .5, p[1] + .5, c + .5, r + .5, i]); }); }
    if (V.pegs) V.pegs.forEach(([c, r], i) => { if (i < V.pegsDone * V.pegs.length) for (const x of [.25, .5, .75]) for (const y of [.3, .7]) stamp('dirt', c + x, r + y, .5, .8); }); }
  let stamp = () => {};
  function decorate() { deco = []; if (s.rank < 3) return; for (const [k, l] of P.link) { const i = k % 100, j = k / 100 | 0, h = (i * 7 + j * 13) % 9; if (l.length < 2 || Math.abs(i / 2 - riverX(j)) - wide(j) < .8 || isCanal(i / 2 | 0, j - 1) || isCanal(i / 2 | 0, j)) continue; const o = i % 2 ? .3 : 0; const what = h < (s.rank > 3 ? 6 : 3) ? 'planter' : s.rank > 4 && h === 6 ? 'pennant' : null; if (what) deco.push({ what, x: i / 2 + (h % 2 ? .16 : -.16) + o, y: j + .06 }); } }
  function drawDirt() { // tracks are stamped into their own layer only when the town changes
    const q = dpr * 1.4; dirt.width = V.w * q; dirt.height = V.h * q; const d = dirt.getContext('2d'); d.scale(q, q);
    if (murk.size) { const a = Math.min(...murk), z = Math.max(...murk) + 1, gs = V.tw / GROUND, k = document.createElement('canvas'); k.width = dirt.width; k.height = dirt.height; const m = k.getContext('2d'); m.scale(q, q); m.drawImage(murky[land(s.map, s.form)], X(-MARGIN.L), Y(-MARGIN.T), ground.width * gs, ground.height * gs);
      const f = m.createLinearGradient(0, Y(a + .2), 0, Y(z + .4)), e = .7 / (z - a + .2); f.addColorStop(0, 'transparent'); f.addColorStop(e, '#000'); f.addColorStop(1 - e, '#000'); f.addColorStop(1, 'transparent'); m.globalCompositeOperation = 'destination-in'; m.fillStyle = f; m.fillRect(0, 0, V.w, V.h); d.globalAlpha = .92; d.drawImage(k, 0, 0, V.w, V.h); }
    const st = (k, x, y, r, a) => { const m = meta[k], w = r * V.tw; d.globalAlpha = a; d.drawImage(sheet, m[0], m[1], m[2], m[3], X(x) - w / 2, Y(y) - w * .375, w, w * .75); }; stamp = st; ditch();
    for (const b of s.b) if (b.t === 'green' && !b.wait) { d.save(); d.translate(X(b.c + .5), Y(b.r + .55)); d.scale(1, .75); const f = d.createRadialGradient(0, 0, V.tw * .2, 0, 0, V.tw * .78), c = S === 3 ? '244,248,255' : '176,226,92'; f.addColorStop(0, `rgba(${c},.95)`); f.addColorStop(.7, `rgba(${c},.8)`); f.addColorStop(1, `rgba(${c},0)`); d.globalAlpha = 1; d.fillStyle = f; d.beginPath(); d.arc(0, 0, V.tw * .78, 0, 7); d.fill(); d.restore(); }
    for (const pass of [0, 1]) for (const e of P.E) { const L = Math.hypot(e.x2 - e.x1, e.y2 - e.y1), old = s.day - e.born; if (pass && old < 8 && s.rank < 2) continue; const n = Math.round(L / (pass ? .25 : .125));
      for (let i = 0; i <= n; i++) { const t = i / n, x = e.x1 + (e.x2 - e.x1) * t, y = e.y1 + (e.y2 - e.y1) * t + .02, w = Math.sin(x * 9.1 + y * 5.3) * .02; if (Math.abs(x - riverX(y)) - wide(y) < .5 || isCliff(Math.floor(x), Math.floor(y))) continue; pass ? st('cobble', x + w, y, .27, .8) : st('dirt', x + w, y + w, .3 + Math.min(.12, old * .02), Math.min(.6, .3 + old * .05)); } }
    const m = meta.boards, f = V.tw / BAKED; for (const id of G.quarter(s)) { const b = s.b.find(q => q.id === id); d.globalAlpha = 1; d.drawImage(sheet, m[0], m[1], m[2], m[3], X(b.c + .5) - m[4] * f, Y(b.r + .5) - m[5] * f, m[2] * f, m[3] * f); } } // a raider quarter stands on its own dark boards

  function walk(f, dt) { if (!f.way) { if ((f.wait -= dt) > 0) return; const ds = [...P.doors.values()]; if (ds.length < 2) return; const from = f.at ?? ds[Math.random() * ds.length | 0], to = ds[Math.random() * ds.length | 0], w = from !== to && route(P, from, to); if (!w) { f.wait = 1; f.at = null; return; } f.way = w; f.i = 0; f.t = 0; f.to = to; }
    const a = f.way[f.i], b = f.way[f.i + 1]; if (!b) { f.way = null; f.at = f.to; f.wait = 1.5 + Math.random() * 5; return; }
    const dx = b[0] - a[0], dy = b[1] - a[1]; f.t += dt * .42 / Math.hypot(dx, dy * .8); f.x = a[0] + dx * f.t; f.y = a[1] + dy * f.t; f.d = dx ? 's' : dy > 0 ? 'd' : 'u'; f.flip = dx < 0; if (f.t >= 1) { f.i++; f.t = 0; } }
  V.float = (id, k, n) => { const b = s.b.find(q => q.id === id); if (b) V.floats.push({ x: b.c + .5, y: b.r + .1, k, n, t: -Math.random() * .3 }); };
  V.pop = id => V.pops.set(id, 0);
  const label = (t, x, y, size, col = '#fff', edge = '#3a2413') => { g.font = `700 ${size}px Alegreya, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = size * .28; g.lineJoin = 'round'; g.strokeStyle = edge; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
  const tile = (c, r, fill, line) => { const p = V.tw * .06; g.beginPath(); g.roundRect(X(c) + p, Y(r) + p, V.tw - 2 * p, V.th - 2 * p, V.tw * .16); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 2; g.stroke(); } };
  const heart = (x, y, r, fill, line) => { g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.7, y - r * .2, x - r * .8, y - r * 1.3, x, y - r * .45); g.bezierCurveTo(x + r * .8, y - r * 1.3, x + r * 1.7, y - r * .2, x, y + r); g.lineJoin = 'round'; g.lineWidth = r * .55; g.strokeStyle = line; g.stroke(); g.fillStyle = fill; g.fill(); };
  const iconAt = (k, x, y, h) => { const m = meta[k]; if (!m) return; const f = h / Math.max(m[2], m[3]); g.drawImage(sheet, m[0], m[1], m[2], m[3], x - m[2] * f / 2, y - m[3] * f / 2, m[2] * f, m[3] * f); };

  const match = b => V.only === 'ready' ? V.ripe.has(b.id) : V.only === 'home' ? G.isHome(b) : V.only === 'guest' ? !!b.guest : V.only === 'master' ? G.canMaster(s, b) : b.t === V.only;
  V.matches = () => s.b.filter(match);
  let clock = 0;
  V.draw = (dt, clean) => {
    if (!s || !ground) return; const cam = [V.z, V.tx, V.ty]; if (clean) { V.z = 1; V.tx = V.ty = 0; } const T = still ? 0 : (clock += dt); if (clean) V.lift = 0; else V.lift += (V.liftTo - V.lift) * (still ? 1 : Math.min(1, dt * 9)); const flat = () => g.setTransform(dpr, 0, 0, dpr, 0, 0), map = () => g.setTransform(dpr * V.z, 0, 0, dpr * V.z, V.tx * dpr, (V.ty - V.lift) * dpr); flat(); g.imageSmoothingQuality = 'high';
    const gs = V.tw / GROUND, gx = X(-MARGIN.L), gy = Y(-MARGIN.T); g.fillStyle = (s.map === 'pine' ? ['#93b765', '#a3b56a', '#b49a5c', '#dfe6ee'] : ['#9cc45a', '#b9c46a', '#d9bd5c', '#dfe6ee'])[S]; g.fillRect(0, 0, V.w, V.h); map(); g.drawImage(ground, gx, gy, ground.width * gs, ground.height * gs);
    g.drawImage(dirt, 0, 0, V.w, V.h); // muddy water and tracks
    if (S !== 3) for (let i = 0; i < 16; i++) { const y = (i * 1.47 + T * .5) % (ROWS + 9) - 4.5, o = Math.sin(i * 12.9) * .22, sl = riverX(y + .1) - riverX(y - .1); put('puff', riverX(y) + o, y, { s: .5, sx: .28, sy: 1.1, a: .3, rot: -Math.atan(sl * 5 * 1.33) * .8 }); }
    if (S !== 3 && s.map !== 'pine' && !V.raid && s.b.some(b => b.t === 'tavern' && !b.wait && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => isRiver(b.c + x, b.r + y)))) { const y = T * .3 % (ROWS + 14) - 5; put('raft', riverX(y), y, { s: .8 }); }
    if (S !== 3) for (const m of s.b) if (m.t === 'sawmill' && !m.wait) for (const w of G.logSources(s, m)) { const len = m.r - w.r + .6; for (let i = 0; i < 2; i++) { const y = w.r + .4 + (T * (S ? .4 : .7) + i * len / 2 + w.id * .7) % len; put('floatlog', riverX(y) + Math.sin(i * 4 + w.id) * .14, y); } }
    if (S !== 3 && s.map === 'pine' && !still) for (const y of [4.02, 10.02]) for (let i = 0; i < 5; i++) { const t = (T * .55 + i / 5) % 1; put('puff', riverX(y) + Math.sin(i * 5) * .32, y - t * .3, { s: .5 + t * .7, a: .55 * (1 - t) }); } // mist under the falls
    if (S !== 3 && !still) for (const [x1, y1, x2, y2, i] of V.flow) { const t = (T * .85) % 1; put('puff', x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, { s: .3, a: .42 + .12 * Math.sin(i * 2) }); }
    for (const j of P.bridges) put('bridge', riverX(j), j, { s: .92 }); for (const [c, j] of P.planks) put('bridge', c + .5, j, { s: .8 });
    const gh = V.ghost; if (gh && !clean) for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (!G.blocked(s, gh.t, c, r, gh.id)) tile(c, r, 'rgba(255,250,225,.30)', 'rgba(255,250,225,.55)');
    if (V.focus && !clean) { const b = s.b.find(q => q.id === V.focus); if (b) tile(b.c, b.r, 'rgba(255,236,170,.55)', '#fff3c4'); }

    if (V.caravan) { const q = V.caravan, d = q.to - q.y; q.y += Math.sign(d) * Math.min(Math.abs(d), dt * 4.5); q.t = (q.t || 0) + (Math.abs(d) < .05 ? dt : 0); put('raft', riverX(q.y), q.y, { s: 1.15, a: Math.max(0, 1 - q.t) }); if (q.t > 1) V.caravan = null; }
    const L = []; for (const k of CRAGS) { const [c, r] = k.split(',').map(Number); L.push([r + .5, () => put('crag_' + (c + r * 2) % 3, c + .5, r + .5, { s: .95 })]); }
    if (V.pegs) for (const [c, r] of V.pegs) L.push([r + .9, () => put('pennant', c + .72, r + .95, { s: .95 })]);
    for (const d of deco) L.push([d.y, () => put(d.what, d.x, d.y, { s: d.what === 'pennant' ? .62 : .5 })]);
    const pick = !clean && V.focus && s.b.find(q => q.id === V.focus), slim = gh && !clean ? .8 : 1, veil = b => pick && b.id !== pick.id && b.r > pick.r && b.r <= pick.r + 2 && Math.abs(b.c - pick.c) < 2 ? .38 : V.only && !clean && !match(b) ? .14 : 1; // whatever stands in front of the chosen building turns to glass
    for (const k of s.trees) { const [c, r] = k.split(',').map(Number); if (gh && gh.c === c && gh.r === r) continue; L.push([r + .5, () => put('forest_' + (c * 2 + r) % 3, c + .5, r + .5, { s: .98, a: V.only && !clean ? .3 : 1 })]); }
    for (const b of s.b) { if (gh && gh.id === b.id) continue; L.push([b.r + .5 + b.c * .001, () => { let q = 1, w = 1; const p = V.pops.get(b.id); if (p != null) { q = 1 + Math.sin(p * 9) * Math.exp(-p * 4) * .28; w = 2 - q; } const lk = look(b, s), z = size(b) * slim, va = veil(b); put(lk, b.c + .5, b.r + .5, { s: z, sx: w, sy: q, a: va });
      if (b.t === 'windmill' && !b.wait) { const [hx, hy] = SAIL[Math.min(b.lvl, 3) - 1]; put('sails', b.c + .5 + hx * z, b.r + .5, { dy: -hy * z * V.tw, s: z * .95, rot: T * (.5 + .22 * level(b.c, b.r)) + b.id, sx: .86, a: va }); }
      if (b.master && !b.wait) put('gilt', b.c + .93, b.r + .99, { s: .62, a: va }); const k = SMOKE[lk]; if (k && !still && va === 1) { const m = own?.[1][lk] || cold?.[1][lk] || meta[lk], f = V.tw / BAKED * z; for (let i = 0; i < 3; i++) { const t = (T * .3 + i / 3 + b.id * .17) % 1; put('puff', b.c + .5 + ((m[2] * k[0] - m[4]) * f + t * 9) / V.tw, b.r + .5, { dy: (m[3] * k[1] - m[5]) * f - t * V.tw * .5, s: .2 + t * .5, a: .75 * (1 - t) * Math.min(1, t * 5) }); } } }]); }
    if (!V.only) for (const w of busy) if (!(gh && gh.id === w.b)) L.push([w.y + .02, () => put(w.k + ((T * 7 + w.o | 0) % 8), w.x, w.y, { s: 1, a: pick && pick.id !== w.b ? .6 : 1 })]);
    for (const b of flags) L.push([b.r + .99, () => put('warflag', b.c + .04, b.r + .98, { s: .66, a: veil(b) })]);
    for (const f of folk) { walk(f, still ? 0 : dt); if (f.way) L.push([f.y + .05, () => put(`folk${f.v}_${f.d}${(T * 9 | 0) % 8}`, f.x, f.y + .03, { flip: f.flip, s: 1 })]); }
    if (s.map === 'pine') { const [x, y] = V.raftAt = [4.35 + Math.sin(T * .2) * .12, 6.05 + Math.sin(T * .33) * .06], n = s.guests.length; L.push([y, () => { put('raft', x, y, { s: 1.3 }); s.guests.forEach((q, i) => put('g_' + q.id, x + (i - (n - 1) / 2) * .36, y + .16 + (i % 2) * .1, { s: 1.12 })); }]); }
    if (!V.only && !gh) for (const q of V.live?.values() || []) if (q.b.id !== pick?.id) L.push([q.b.r + .97, () => put('g_' + q.g.id, q.b.c + .24, q.b.r + .97, { s: .95, a: veil(q.b) })]);
    for (const f of s.finds) L.push([f.r + .5, () => put(f.look, riverX(f.r + .5) + .1, f.r + .5, { s: 1.05, dy: Math.sin(T * 2 + f.id) * 2, rot: Math.sin(T * 1.6 + f.id) * .06 })]);
    if (V.raid) { const q = V.raid, d = q.to - q.y; q.y += Math.sign(d) * Math.min(Math.abs(d), dt * (Math.abs(d) > 4 ? 3.2 : 1.7)); if (Math.abs(d) < .02 && (q.to < -3 || q.to > ROWS + 2)) V.raid = null; else for (const o of [0, -1.25]) L.push([q.y + o + .2, () => put('raiders', riverX(q.y + o), q.y + o, { s: 1.12, dy: Math.sin(T * 2 + o) * 1.5 })]); }
    if (V.jam > 0) { V.jam -= dt; for (let i = 0; i < 5; i++) L.push([V.jamY + .1 + i * .01, () => put('floatlog', riverX(V.jamY) + (i - 2) * .16, V.jamY + Math.sin(i * 3) * .1, { s: 1.5, rot: i * .9, a: Math.min(1, V.jam) })]); }
    L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());

    if (V.suits && !clean) for (const b of s.b) if (V.suits.includes(b.id)) tile(b.c, b.r, `rgba(255,214,80,${.38 + .14 * Math.sin(T * 4)})`, '#fff');
    if (V.pegs && !clean && !gh) for (const [c, r] of V.pegs) tile(c, r, 'rgba(90,190,225,.26)', 'rgba(225,248,255,.8)');
    for (const [id, v] of V.pops) if (v < .8) { const b = s.b.find(q => q.id === id); if (b) for (let i = 0; i < 9; i++) { const a = i * .7, r = .25 + v * .65; put('puff', b.c + .5 + Math.cos(a) * r, b.r + .55 + Math.sin(a) * r, { s: .55 + v * .5, a: 1 - v / .8 }); } }
    if (S === 3 && !still) { flat(); for (let i = 0; i < 40; i++) { const x = (i * 97.3 + Math.sin(T * .6 + i) * 14) % V.w, y = (i * 53.7 + T * (22 + i % 5 * 6)) % V.h; g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(x, y, 1.2 + i % 3 * .6, 0, 7); g.fill(); } map(); }
    if (V.night > 0) { flat(); g.fillStyle = `rgba(28,24,72,${V.night * .58})`; g.fillRect(0, 0, V.w, V.h); map(); g.globalCompositeOperation = 'lighter'; for (const b of s.b) if (!b.wait && b.t !== 'grove') put('glow', b.c + .42, b.r + .45, { s: 1.05, a: V.night * .8 }); g.globalCompositeOperation = 'source-over'; }
    if (!clean) {
      for (const f of s.finds) iconAt('i_' + f.k, X(riverX(f.r + .5) + .1), Y(f.r) - 6 + Math.sin(T * 3 + f.id) * 2, V.tw * .36);
      if (V.hurt?.length && V.calm && !gh) for (const b of s.b) if (V.hurt.includes(b.id)) { const x = X(b.c + .2), y = Y(b.r + .1) + Math.sin(T * 3 + b.id) * 2, r = Math.max(10, V.tw * .18); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#a5351f'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff6dc'; g.stroke(); g.beginPath(); g.moveTo(x, y - r * .5); g.lineTo(x, y + r * .45); g.moveTo(x - r * .4, y + r * .08); g.lineTo(x, y + r * .5); g.lineTo(x + r * .4, y + r * .08); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.stroke(); }
      if (V.calm && !gh && !V.floats.length) for (const q of V.live?.values() || []) heart(X(q.b.c + .2), Y(q.b.r + .06), Math.max(7, V.tw * .14), q.ok ? '#d2452f' : '#8b8177', q.pal ? '#ffd45e' : '#fff6dc');
      if (s.guests.length && V.raftAt && !gh && !V.only && cast) s.guests.forEach((q, i) => { const m = cast[1]['p_' + q.id], n = s.guests.length, r = Math.max(15, V.tw * .33), x = X(V.raftAt[0]) + (i - (n - 1) / 2) * r * 1.75, y = Y(V.raftAt[1]) - r * 1.45 + Math.sin(T * 2 + i) * 1.5; if (!m) return; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#f8ecd0'; g.fill(); g.save(); g.clip(); const k = Math.min(m[2], m[3] * 1.05); g.drawImage(cast[0], m[0] + (m[2] - k * .8) / 2, m[1], k * .8, k * .8, x - r, y - r * .9, r * 2, r * 2); g.restore(); g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = 2.5; g.strokeStyle = '#f2b632'; g.stroke(); g.restore(); }); // who is waiting, big enough to notice
      const ripe = !gh && !V.suits && V.calm && !V.floats.length ? s.b.filter(b => V.ripe.has(b.id) && (!V.only || match(b))) : []; // a big old town gets small dots, not a wall of arrows
      if (ripe.length > 8) for (const b of ripe) { g.beginPath(); g.arc(X(b.c + .82), Y(b.r - .05), 4.5, 0, 7); g.fillStyle = '#f2b632'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff6dc'; g.stroke(); }
      else for (const b of ripe) { const x = X(b.c + .82), y = Y(b.r - .12) + Math.sin(T * 4 + b.id) * 2.5, r = Math.max(11, V.tw * .2); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#f2b632'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff6dc'; g.stroke(); g.beginPath(); g.moveTo(x, y + r * .5); g.lineTo(x, y - r * .45); g.moveTo(x - r * .4, y - r * .08); g.lineTo(x, y - r * .5); g.lineTo(x + r * .4, y - r * .08); g.strokeStyle = '#4a2c0c'; g.lineCap = 'round'; g.stroke(); }
      if (gh && gh.c != null) { tile(gh.c, gh.r, gh.bad ? 'rgba(200,70,50,.45)' : 'rgba(255,226,120,.6)', gh.bad ? '#ffd9cf' : '#fff'); put(gh.look, gh.c + .5, gh.r + .5, { s: gh.size, a: .9, dy: still ? 0 : -3 - Math.sin(T * 4) * 2 });
        for (const d of gh.deltas || []) { if (d.id) tile(d.c, d.r, d.n > 0 ? 'rgba(255,240,150,.35)' : 'rgba(210,60,40,.35)', d.n > 0 ? '#fff0a0' : '#ffb3a2'); const y = Y(d.r + .28) + (d.i || 0) * 22; if (d.k === 'grow') label(d.n > 0 ? 'faster' : 'slower', X(d.c + .5), y, 16, d.n > 0 ? '#fff3b0' : '#ffb9a8'); else { label((d.n > 0 ? '+' : '−') + Math.abs(d.n), X(d.c + .36), y, 20, d.n > 0 ? '#fff' : '#ffb9a8'); iconAt('i_' + d.k, X(d.c + .74), y, 22); } } }
      V.floats = V.floats.filter(f => (f.t += dt) < 1.7); for (const f of V.floats) if (f.t > 0) { g.globalAlpha = Math.min(1, (1.7 - f.t) * 2); const y = Y(f.y) - f.t * 22 + (f.i || 0) * 20; label('+' + f.n, X(f.x) - 9, y, 19); iconAt('i_' + f.k, X(f.x) + 13, y, 20); g.globalAlpha = 1; }
    }
    if (clean) [V.z, V.tx, V.ty] = cam;
    for (const [k, v] of V.pops) v > 1.2 ? V.pops.delete(k) : V.pops.set(k, v + dt);
  };
  // a small keepsake picture of the town for the ledger's album
  V.photo = () => { V.draw(0, true); const c = document.createElement('canvas'); c.width = 210; c.height = Math.round(210 * V.th * ROWS / (V.tw * COLS)); c.getContext('2d').drawImage(cv, X(0) * dpr, Y(0) * dpr, V.tw * COLS * dpr, V.th * ROWS * dpr, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .72); };
  return V;
}
