'use strict';
/* Echo Colonies - M1: the export verb on a screen-printed hex map. */

// ---------- palette, fonts, tuning (named constants) ----------
const OAT = '#EDE4CC', SPRUCE = '#2E5E5A', MUSTARD = '#D99A2B', BRICK = '#B5452F', MOSS = '#7D8F4E';
const FONT_SLAB = '"Alfa Slab One", serif';
const FONT_BODY = '"Atkinson Hyperlegible", serif';
const HEX = 36, SQ3 = Math.sqrt(3), MARGIN = 28;
const DOT_PITCH = 5;                         // halftone grid, px
const MISREG = [1.5, 1];                     // layer offset, px
const BAND_SCALE = { far: 0.7, mid: 1.4, near: 2.6 };   // offscreen cache resolution per zoom band
const BAND_AT = [1.0, 1.9];                  // zoom thresholds far|mid|near
const BAND_FADE = 250;                       // ms cross-fade
const LEGEND_H = 60, TAB_H = 64;
const SHIP_MS = 3600, SWEEP_MS = 900;
const GOODS = ['grain', 'timber', 'ore', 'books'];
const GOOD_COL = { coin: MUSTARD, grain: MUSTARD, timber: MOSS, ore: SPRUCE, books: BRICK };
const GOOD_NAME = { coin: 'Coin', grain: 'Grain', timber: 'Timber', ore: 'Ore', books: 'Books' };
const CHANGE_AT = 3, TIER2_AT = 15;          // units shipped before a neighbour reprints / grows

// ---------- map (odd-r offset, pointy top). ~ sea  . plain  f forest  h hills  M mountain ----------
const MAP = [
  '~~~~~~~~~~',
  '~~~~.h.~~~',
  '~~..hMh.~~',
  '~~.ff.h..~',
  '~~..f...~~',
  '~~...f.h.~',
  '~.....hh.~',
  '~~.ff..f.~',
  '~~..f....~',
  '~~...h.h~~',
  '~~~..fhf~~',
  '~~~~...~~~',
  '~~~~~~~~~~'];
const COLS = 10, ROWS = 13;
const MAP_W = MARGIN * 2 + HEX * SQ3 * (COLS + 0.5);
const MAP_H = MARGIN * 2 + HEX * 2 + HEX * 1.5 * (ROWS - 1);
const CAMP = [3, 10];
const RIVER = [[5, 2], [4, 3], [3, 4], [2, 5], [1, 6]];

const BUILD = {
  lumber: { name: 'Lumber camp', on: 'f', cost: 6, makes: 'timber', every: 3, hint: 'Forest' },
  farm:   { name: 'Farm',        on: '.', cost: 6, makes: 'grain',  every: 3, hint: 'Plain' },
  mine:   { name: 'Mine',        on: 'h', cost: 10, makes: 'ore',   every: 4, hint: 'Hills' },
  press:  { name: 'Press',       on: '.f', cost: 14, makes: 'books', every: 5, hint: 'Plain or forest' }
};
const ARCH = {
  village:  { label: 'Hamlet',      kind: 'nhouse', pat: [[BRICK, 1.0, 0, 0]] },
  scholars: { label: 'Scholars',    kind: 'tower',  good: 'books',  pat: [[BRICK, 0.8, 0, 0], [MOSS, 1.5, 2, 1]] },
  armed:    { label: 'Armed power', kind: 'wall',   good: 'ore',    pat: [[BRICK, 2.0, 0, 0], [SPRUCE, 0.7, 1, 2]] },
  harvest:  { label: 'Granary',     kind: 'silo',   good: 'grain',  pat: [[MUSTARD, 1.8, 0, 0], [BRICK, 0.7, 2, 2]] },
  yards:    { label: 'Shipwrights', kind: 'crane',  good: 'timber', pat: [[MOSS, 1.4, 0, 0], [BRICK, 1.1, 2, 1]] }
};
const GOOD_ARCH = { books: 'scholars', ore: 'armed', grain: 'harvest', timber: 'yards' };

// ---------- helpers ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOutCubic = t => { t = clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeOutBack = t => { t = clamp(t, 0, 1); const c1 = 2.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function hash2(x, y, s) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const tileAt = (c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS) ? '~' : MAP[r][c];
const isLand = (c, r) => tileAt(c, r) !== '~';
const hexCenter = (c, r) => [MARGIN + HEX * SQ3 * (c + 0.5 * (r & 1) + 0.5), MARGIN + HEX + HEX * 1.5 * r];
const NB_EVEN = [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]];
const NB_ODD = [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]];
const nbr = (c, r, i) => { const d = (r & 1 ? NB_ODD : NB_EVEN)[i]; return [c + d[0], r + d[1]]; };
function hexDist(a, b) {
  const ax = a[0] - (a[1] - (a[1] & 1)) / 2, bx = b[0] - (b[1] - (b[1] & 1)) / 2;
  const ay = -ax - a[1], by = -bx - b[1];
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(a[1] - b[1]));
}
function cornerW(c, r, i) {
  const [cx, cy] = hexCenter(c, r), a = (60 * i - 30) * Math.PI / 180;
  const x = cx + HEX * Math.cos(a), y = cy + HEX * Math.sin(a);
  const kx = Math.round(x * 2), ky = Math.round(y * 2);
  return [x + (hash2(kx, ky, 1) - .5) * HEX * 0.2, y + (hash2(kx, ky, 2) - .5) * HEX * 0.2];
}
function edgeCtl(a, b, coastal) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  if (!coastal) return [mx, my];
  const fwd = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const p = fwd ? a : b, q = fwd ? b : a;
  const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
  const k = (hash2(Math.round(mx), Math.round(my), 3) - .5) * HEX * 0.8;
  return [mx - dy / L * k, my + dx / L * k];
}
// Hexes are the logic grid; coasts are smooth noise-offset curves through the edges.
function hexPath(p, c, r, tf) {
  const cs = []; for (let i = 0; i < 6; i++) cs.push(cornerW(c, r, i));
  p.moveTo(...tf(cs[0]));
  for (let i = 0; i < 6; i++) {
    const a = cs[i], b = cs[(i + 1) % 6], n = nbr(c, r, i), coastal = !isLand(n[0], n[1]);
    if (coastal) p.quadraticCurveTo(...tf(edgeCtl(a, b, true)), ...tf(b)); else p.lineTo(...tf(b));
  }
  p.closePath();
}
const LAND = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (isLand(c, r)) LAND.push([c, r]);
const ALL = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) ALL.push([c, r]);
const COAST_D = (() => {   // hex distance of every cell to nearest land (sea tone)
  const d = {}; for (const [c, r] of ALL) { let m = 9; for (const l of LAND) m = Math.min(m, hexDist([c, r], l)); d[c + ',' + r] = m; } return d;
})();

// ---------- game state ----------
const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1, now = 0;
const G = { stock: { coin: 30, grain: 6, timber: 6, ore: 3, books: 0 }, buildings: [], neighbours: [], ships: [], floats: [],
  mode: null, placing: null, sel: null, expGood: 'grain', expNb: 0, panelT: 0, panelDir: 0, pos: 0, shipped: 0 };
const anim = {}; for (const k of ['coin', ...GOODS]) anim[k] = { from: G.stock[k], to: G.stock[k], t0: -1e5 };
const cam = { x: 0, y: 0, z: 1.2, zt: 1.2, vx: 0, vy: 0, focus: null, glide: null };
const bandW = { far: 0, mid: 1, near: 0 }, caches = {};
let hits = [];

function newBuilding(type, c, r, animate) {
  const b = { type, c, r, tier: 1, acc: Math.random() * 2, anim: animate ? { t0: now, kind: 'new' } : null, work: Math.random() };
  G.buildings.push(b); return b;
}
function initWorld() {
  newBuilding('camp', CAMP[0], CAMP[1], false);
  const centres = [[3, 2, 'Vessa'], [8, 6, 'Karn']], taken = new Set();
  for (const [c, r, name] of centres) {
    const hexes = [[c, r]];
    for (let i = 0; i < 6; i++) { const n = nbr(c, r, i); if (isLand(n[0], n[1]) && !taken.has(n + '')) hexes.push(n); }
    hexes.forEach(h => taken.add(h + ''));
    const [cx, cy] = hexCenter(c, r);
    G.neighbours.push({ name, c, r, cx, cy, hexes, arch: 'village', prev: 'village', aff: { grain: 0, timber: 0, ore: 0, books: 0 },
      tier: 1, tierT: -1e5, sweep: null, tribute: 6 + Math.random() * 4, key: 'n' + name });
  }
}
const ownedHex = (c, r) => isLand(c, r) && hexDist([c, r], CAMP) <= 3 && !nbAt(c, r);
function nbAt(c, r) { return G.neighbours.find(n => n.hexes.some(h => h[0] === c && h[1] === r)); }
const bldAt = (c, r) => G.buildings.find(b => b.c === c && b.r === r);
function canPlace(type, c, r) { return ownedHex(c, r) && !bldAt(c, r) && BUILD[type].on.includes(tileAt(c, r)); }
function addStock(k, n) { const a = anim[k]; a.from = dispVal(k); a.to = G.stock[k] + n; a.t0 = now; a.flash = now; G.stock[k] += n; }
function dispVal(k) { const a = anim[k]; return a.from + (a.to - a.from) * easeOutCubic((now - a.t0) / 400); }
const upCost = b => (b.type === 'camp' ? 12 : BUILD[b.type].cost) * (b.tier + 1);
function prosperity() { return G.buildings.reduce((s, b) => s + b.tier, 0); }

function place(type, c, r) {
  const d = BUILD[type];
  if (G.stock.coin < d.cost || !canPlace(type, c, r)) return false;
  addStock('coin', -d.cost); newBuilding(type, c, r, true); return true;
}
function upgrade(b) {
  const cost = upCost(b); if (b.tier >= 3 || G.stock.coin < cost) return false;
  addStock('coin', -cost); b.tier++; b.anim = { t0: now, kind: 'up' }; return true;
}
function ship(nb, good) {
  const n = Math.min(5, G.stock[good]); if (n <= 0) return false;
  addStock(good, -n);
  G.ships.push({ nb, good, n, t0: now }); glideTo(nb.cx, nb.cy, 700); return true;
}
function priceOf(nb, good) { return ARCH[nb.arch].good === good ? 4 : 1; }
function arrive(s) {
  const nb = s.nb, pay = priceOf(nb, s.good) * s.n;
  nb.aff[s.good] += s.n; G.shipped += s.n;
  addStock('coin', pay);
  G.floats.push({ x: nb.cx, y: nb.cy - 30, text: '+' + pay + ' coin', t0: now, col: BRICK });
  evaluate(nb);
}
function evaluate(nb) {
  let best = null, bv = 0; for (const g of GOODS) if (nb.aff[g] > bv) { bv = nb.aff[g]; best = g; }
  if (bv >= CHANGE_AT && GOOD_ARCH[best] !== nb.arch) reprint(nb, GOOD_ARCH[best]);
  const tier = bv >= TIER2_AT ? 2 : 1;
  if (tier !== nb.tier) { nb.tier = tier; nb.tierT = now; }
}
function reprint(nb, arch) {
  nb.prev = nb.arch; nb.arch = arch; nb.sweep = { t0: now };
  G.floats.push({ x: nb.cx, y: nb.cy + 78, text: nb.name + ' becomes ' + ARCH[arch].label, t0: now, col: SPRUCE, long: true });
  const [sx, sy] = S2(nb.cx, nb.cy);
  if (sx < 60 || sx > W - 60 || sy < LEGEND_H + 60 || sy > H - TAB_H - 60 || (G.mode && sy > panelGeom(G.mode).py - 40 && !panelGeom(G.mode).wide)) glideTo(nb.cx, nb.cy, 700);
}

// ---------- offscreen: patterns, grain, terrain caches ----------
function dotTile(col, r, ox = 0, oy = 0) {   // 5px halftone cell (staggered), as a repeatable pattern
  const cv = document.createElement('canvas'); cv.width = DOT_PITCH; cv.height = DOT_PITCH * 2;
  const g = cv.getContext('2d'); g.fillStyle = col; g.beginPath();
  for (const [x, y] of [[2.5, 2.5], [0, 7.5], [5, 7.5]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832); }
  g.fill(); return cv;
}
const patCache = {};
function dotPattern(col, r) { const k = col + r; return patCache[k] || (patCache[k] = ctx.createPattern(dotTile(col, r), 'repeat')); }
function fillPattern(path, col, r, ox, oy) {
  const p = dotPattern(col, r); p.setTransform(new DOMMatrix([1, 0, 0, 1, ox, oy])); ctx.fillStyle = p; ctx.fill(path);
}
let grainCv = null;
function makeGrain() {
  const n = 1024, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d');
  g.fillStyle = 'rgba(46,94,90,0.06)';
  for (let i = 0; i < 38000; i++) g.fillRect(Math.random() * n | 0, Math.random() * n | 0, 1, 1);
  g.fillStyle = OAT;
  for (let i = 0; i < 30; i++) {   // ink voids where the layer missed the stock
    const x = Math.random() * n, y = Math.random() * n, r = 1.5 + Math.random() * 1.5;
    g.beginPath(); g.ellipse(x, y, r, r * (0.7 + Math.random() * 0.5), Math.random() * 3, 0, 6.2832); g.fill();
  }
  grainCv = cv;
}
function dots(g, cs, b, rf, col, offx = 0, offy = 0) {
  const pitch = DOT_PITCH / cs; g.fillStyle = col; g.beginPath();
  for (let y = Math.floor(b.y0 / pitch) * pitch; y < b.y1; y += pitch) {
    const sh = (Math.round(y / pitch) & 1) ? pitch / 2 : 0;
    for (let x = Math.floor(b.x0 / pitch) * pitch + sh; x < b.x1; x += pitch) {
      const r = rf(x, y) / cs; if (r < 0.2 / cs) continue;
      g.moveTo(x + offx + r, y + offy); g.arc(x + offx, y + offy, r, 0, 6.2832);
    }
  }
  g.fill();
}
function blob(g, cx, cy, rad, seed) {
  const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, rr = rad * (0.82 + 0.3 * hash2(seed, i, 9)); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  g.beginPath(); const m0 = [(pts[7][0] + pts[0][0]) / 2, (pts[7][1] + pts[0][1]) / 2]; g.moveTo(...m0);
  for (let i = 0; i < 8; i++) { const p = pts[i], q = pts[(i + 1) % 8]; g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  g.closePath(); g.stroke();
}
function treeShape(g, x, y, s, layer) {
  if (layer === 0) { g.beginPath(); g.moveTo(x - s * .7, y); g.lineTo(x, y - s * 1.1); g.lineTo(x + s * .7, y); g.moveTo(x - s * .55, y - s * .55); g.lineTo(x, y - s * 1.7); g.lineTo(x + s * .55, y - s * .55); g.fill(); }
  else { g.beginPath(); g.moveTo(x - s * .7, y); g.lineTo(x, y - s * 1.1); g.lineTo(x + s * .7, y); g.lineTo(x - s * .7, y); g.moveTo(x - s * .5, y - s * .6); g.lineTo(x, y - s * 1.7); g.lineTo(x + s * .5, y - s * .6); g.moveTo(x, y); g.lineTo(x, y + s * .35); g.stroke(); }
}
function buildCache(band) {
  const cs = BAND_SCALE[band], cv = document.createElement('canvas');
  cv.width = Math.ceil(MAP_W * cs); cv.height = Math.ceil(MAP_H * cs);
  const g = cv.getContext('2d'); g.scale(cs, cs);
  g.fillStyle = OAT; g.fillRect(0, 0, MAP_W, MAP_H);
  const mo = [MISREG[0] / cs, MISREG[1] / cs], lw = px => px / cs;
  // sea: spruce halftone, denser away from the coast
  g.globalCompositeOperation = 'source-over';
  for (const [c, r] of ALL) {
    if (isLand(c, r)) continue;
    const d = COAST_D[c + ',' + r], rad = 0.4 + clamp((d - 1) / 4, 0, 1) * 1.8;
    const [cx, cy] = hexCenter(c, r), p = new Path2D(); p.moveTo(cx + HEX * 1.2, cy);
    for (let i = 1; i < 6; i++) p.lineTo(cx + HEX * 1.2 * Math.cos(i * 1.0472), cy + HEX * 1.2 * Math.sin(i * 1.0472));
    p.closePath(); g.save(); g.clip(p);
    dots(g, cs, { x0: cx - HEX * 1.2, x1: cx + HEX * 1.2, y0: cy - HEX * 1.2, y1: cy + HEX * 1.2 }, () => rad, SPRUCE); g.restore();
  }
  for (const [c, r] of LAND) {
    const t = tileAt(c, r), [cx, cy] = hexCenter(c, r), path = new Path2D(); hexPath(path, c, r, p => p);
    const bb = { x0: cx - HEX, x1: cx + HEX, y0: cy - HEX, y1: cy + HEX };
    g.globalCompositeOperation = 'source-over'; g.fillStyle = OAT; g.strokeStyle = OAT; g.lineWidth = lw(2); g.fill(path); g.stroke(path);
    // layer 1: colour
    g.save(); g.clip(path); g.globalCompositeOperation = 'multiply';
    if (t === '.') {
      dots(g, cs, bb, () => 0.5, MOSS);
      if (band !== 'far' && (c * 3 + r * 5) % 4 === 0) {   // farmland: striped plots
        g.strokeStyle = MOSS; g.lineWidth = lw(2.2); g.beginPath();
        for (let k = -8; k < 12; k++) { const x = cx + k * 6 / cs * 1.0; g.moveTo(x - HEX * .5, cy + HEX); g.lineTo(x + HEX * .5, cy - HEX); }
        g.stroke();
      }
    } else if (t === 'f') {
      if (band === 'far') { g.fillStyle = MOSS; g.fillRect(bb.x0, bb.y0, HEX * 2, HEX * 2); } else dots(g, cs, bb, () => 1.2, MOSS);
    } else if (t === 'h') dots(g, cs, bb, (x, y) => 0.5 + 1.5 * clamp(1 - Math.hypot(x - cx, y - cy) / HEX, 0, 1), SPRUCE);
    else dots(g, cs, bb, () => 1.9, SPRUCE);
    if (ownedHex(c, r)) dots(g, cs, bb, () => 1.7, MUSTARD, -mo[0], mo[1]);   // your land, a layer off-register
    if (band !== 'far' && t === 'f') {
      g.fillStyle = MOSS; const n = (band === 'mid' ? 4 : 7) + Math.floor(hash2(c, r, 5) * 3);
      for (let i = 0; i < n; i++) treeShape(g, cx + (hash2(c, r, 10 + i) - .5) * HEX * 1.2, cy + (hash2(c, r, 30 + i) - .5) * HEX * 1.1 + HEX * .25, HEX * (band === 'mid' ? .17 : .2), 0);
    }
    if (band !== 'far' && t === 'h') {   // ore seam counter body
      g.fillStyle = BRICK; const ox = cx + HEX * .3, oy = cy + HEX * .35, s = HEX * .17;
      g.beginPath(); g.moveTo(ox - s, oy); g.lineTo(ox - s * .4, oy - s); g.lineTo(ox + s * .3, oy - s * .6); g.lineTo(ox + s, oy); g.closePath(); g.fill();
    }
    g.restore();
    // layer 2: key lines, offset
    g.save(); g.translate(mo[0], mo[1]); g.globalCompositeOperation = 'multiply'; g.strokeStyle = SPRUCE; g.fillStyle = SPRUCE; g.lineWidth = lw(1.3); g.lineJoin = 'round';
    if (band !== 'far' && (t === 'h' || t === 'M')) { const lv = t === 'M' ? 3 : 2; for (let k = 1; k <= lv; k++) blob(g, cx, cy, HEX * (0.95 - k * 0.2), c * 7 + r * 13 + k); }
    if (t === 'M') {
      g.beginPath(); g.moveTo(cx - HEX * .6, cy + HEX * .4); g.lineTo(cx - HEX * .25, cy - HEX * .15); g.lineTo(cx - HEX * .1, cy + HEX * .0); g.lineTo(cx + HEX * .1, cy - HEX * .55); g.lineTo(cx + HEX * .35, cy - HEX * .05); g.lineTo(cx + HEX * .6, cy + HEX * .4); g.stroke();
      g.beginPath(); g.moveTo(cx + HEX * .1, cy - HEX * .55); g.lineTo(cx + HEX * .35, cy - HEX * .05); g.lineTo(cx + HEX * .6, cy + HEX * .4); g.lineTo(cx + HEX * .08, cy + HEX * .4); g.closePath(); g.fill();
    }
    if (band !== 'far' && t === 'f') {
      g.strokeStyle = SPRUCE; const n = (band === 'mid' ? 4 : 7) + Math.floor(hash2(c, r, 5) * 3);
      for (let i = 0; i < n; i++) treeShape(g, cx + (hash2(c, r, 10 + i) - .5) * HEX * 1.2, cy + (hash2(c, r, 30 + i) - .5) * HEX * 1.1 + HEX * .25, HEX * (band === 'mid' ? .17 : .2), 1);
    }
    if (band !== 'far' && t === 'h') {
      const ox = cx + HEX * .3, oy = cy + HEX * .35, s = HEX * .17; g.beginPath();
      g.moveTo(ox - s, oy); g.lineTo(ox - s * .4, oy - s); g.lineTo(ox + s * .3, oy - s * .6); g.lineTo(ox + s, oy); g.closePath(); g.stroke();
    }
    if (band === 'near' && t === '.') {   // grass tufts
      g.beginPath(); for (let i = 0; i < 6; i++) { const x = cx + (hash2(c, r, 60 + i) - .5) * HEX * 1.3, y = cy + (hash2(c, r, 70 + i) - .5) * HEX * 1.2; g.moveTo(x - 2, y); g.lineTo(x, y - 3.5); g.lineTo(x + 2, y); } g.stroke();
    }
    // coastline
    const cs6 = []; for (let i = 0; i < 6; i++) cs6.push(cornerW(c, r, i));
    g.lineWidth = lw(1.8); g.beginPath();
    for (let i = 0; i < 6; i++) { const n = nbr(c, r, i); if (isLand(n[0], n[1])) continue; const a = cs6[i], b = cs6[(i + 1) % 6], k = edgeCtl(a, b, true); g.moveTo(a[0], a[1]); g.quadraticCurveTo(k[0], k[1], b[0], b[1]); }
    g.stroke(); g.restore();
  }
  // river: downhill from the mountain to the sea, widening one px per hex joined
  g.save(); g.translate(mo[0], mo[1]); g.lineCap = 'round';
  for (let i = 0; i < RIVER.length; i++) {
    const a = hexCenter(...RIVER[i]), b = i + 1 < RIVER.length ? hexCenter(...RIVER[i + 1]) : [a[0] - HEX * 1.6, a[1]], w = 1 + i;
    g.globalCompositeOperation = 'multiply'; g.strokeStyle = SPRUCE; g.lineWidth = lw(w + 2); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = OAT; g.lineWidth = lw(w); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
  }
  g.restore();
  // printed frame
  g.globalCompositeOperation = 'multiply'; g.strokeStyle = SPRUCE; g.lineWidth = lw(2.5); g.strokeRect(8, 8, MAP_W - 16, MAP_H - 16);
  g.lineWidth = lw(1); g.strokeRect(14, 14, MAP_W - 28, MAP_H - 28);
  return cv;
}
const getCache = b => caches[b] || (caches[b] = buildCache(b));

// ---------- counters: chunky two-layer silhouettes ----------
let L = 0;   // current layer: 0 body fill, 1 spruce key line
function P(pts, close = true) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); if (close) ctx.closePath(); L ? ctx.stroke() : ctx.fill(); }
function R(x0, y0, x1, y1) { P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); }
function Ci(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); L ? ctx.stroke() : ctx.fill(); }
function K(pts, close = false) { if (L) P(pts, close); }   // key-line-only strokes
function flag(x, y, t) { K([[x, y], [x, y - .8]]); P([[x, y - .8], [x + .5 + t * .03, y - .62], [x, y - .44]]); }
function smoke(x, y) { if (!L) return; for (let i = 0; i < 3; i++) { const f = ((now / 1600) + i / 3) % 1; ctx.beginPath(); ctx.arc(x + Math.sin(f * 6 + i) * .1, y - f * .9, .06 + f * .12, 0, 6.2832); ctx.stroke(); } }
const SH = {
  house(t, d, o) {
    const st = t >= 2 ? 2 : 1, y0 = -(st - 1) * .45;
    R(-.65, y0, .65, .7); P([[-.85, y0], [0, y0 - .7], [.85, y0]]);
    K([[-.45, y0 - .12], [-.1, y0 - .47]]); K([[-.2, y0 - .05], [.1, y0 - .3]]);
    if (d >= 2) { R(.35, y0 - .55, .5, y0 - .15); K([[-.45, y0 + .15], [-.25, y0 + .15], [-.25, y0 + .35], [-.45, y0 + .35]], true); K([[.2, y0 + .15], [.4, y0 + .15], [.4, y0 + .35], [.2, y0 + .35]], true); if (st === 2) K([[-.1, y0 + .45], [.1, y0 + .45], [.1, .7]], false); if (o && o.smoke) smoke(.42, y0 - .55); }
    if (t >= 3) flag(0, y0 - .7, t);
  },
  camp(t, d, o) { ctx.save(); ctx.scale(1.2, 1.2); ctx.translate(0, -.08); SH.house(Math.max(t, 1), d, o); ctx.restore(); if (t < 3) flag(.75, -.1, t); },
  nhouse(t, d, o) { ctx.save(); ctx.scale(.75, .75); ctx.translate(0, .15); SH.house(1, d, o); ctx.restore(); },
  lumber(t, d, o) {
    ctx.save(); ctx.translate(-.2, 0); ctx.scale(.85, .85); SH.house(t, d, o); ctx.restore();
    for (let i = 0; i < 3; i++) Ci(.55 + (i % 2) * .25, .6 - (i >> 1) * .28 - (i === 1 ? .0 : 0), .16);
    if (t >= 2) R(.4, .1, .95, .22);
  },
  farm(t, d, o) {
    R(-.8, -.05, .45, .7); P([[-.9, -.05], [-.6, -.55], [.15, -.55], [.55, -.05]]); K([[-.55, .7], [-.55, .2], [.2, .2], [.2, .7]]);
    R(.55, -.35, .9, .7); P([[.55, -.35], [.725, -.75], [.9, -.35]]);
    if (t >= 2) { R(.55, -.7, .9, -.35); }
    if (t >= 3) { K([[0, -.9], [0, -.55]]); K([[-.4, -.9], [.4, -.55]]); K([[.4, -.9], [-.4, -.55]]); }
    if (d >= 2) { K([[-.75, .05], [-.25, .05]]); K([[-.75, .3], [-.65, .3]]); if (o && o.smoke) smoke(.72, -.75); }
  },
  mine(t, d, o) {
    P([[-.95, .7], [-.55, -.3], [.55, -.3], [.95, .7]]);
    ctx.beginPath(); ctx.moveTo(-.3, .7); ctx.lineTo(-.3, .2); ctx.quadraticCurveTo(0, -.3, .3, .2); ctx.lineTo(.3, .7); if (L) ctx.stroke();
    K([[-.3, .45], [.3, .45]]);
    if (t >= 2) { P([[.5, -.3], [.7, -.9], [.9, -.3]]); K([[.5, -.5], [.9, -.5]]); Ci(.7, -.62, .1); }
    if (t >= 3) flag(-.4, -.3, t);
    if (d >= 2) { K([[-.7, .5], [-.55, .2]]); K([[.7, .5], [.55, .2]]); }
  },
  press(t, d, o) {
    const st = t >= 2 ? 2 : 1, y0 = -(st - 1) * .45;
    R(-.9, y0, .9, .7); P([[-.9, y0], [-.9, y0 - .45], [-.3, y0], [-.3, y0 - .45], [.3, y0], [.3, y0 - .45], [.9, y0]]);
    R(.55, y0 - .85, .75, y0 - .3);
    K([[-.7, y0 + .2], [-.45, y0 + .2], [-.45, y0 + .4], [-.7, y0 + .4]], true); K([[0, y0 + .25], [.2, y0 + .25]]);
    if (t >= 3) flag(-.6, y0 - .45, t);
    if (o && o.smoke) smoke(.65, y0 - .85);
  },
  tower(t, d, o) {
    R(-.4, -.7, .4, .7); P([[-.5, -.7], [0, -1.35], [.5, -.7]]);
    K([[-.2, -.1], [0, -.35], [.2, -.1], [0, .1]], true); K([[0, -.35], [0, .1]]); K([[-.2, .3], [.2, .3]]);
    if (t >= 2 || o && o.big) { R(.4, -.1, .85, .7); P([[.35, -.1], [.62, -.55], [.9, -.1]]); }
    if (t >= 2 || o && o.big) { R(-.85, .1, -.4, .7); P([[-.9, .1], [-.62, -.3], [-.35, .1]]); }
    if (d >= 2) K([[-.15, -.55], [.15, -.55]]);
  },
  wall(t, d, o) {
    R(-.95, -.15, .95, .7); for (let i = 0; i < 4; i++) R(-.95 + i * .52, -.45, -.65 + i * .52, -.15);
    ctx.beginPath(); ctx.moveTo(-.25, .7); ctx.lineTo(-.25, .25); ctx.quadraticCurveTo(0, -.15, .25, .25); ctx.lineTo(.25, .7); if (L) ctx.stroke();
    K([[-.7, .1], [-.7, .35]]); K([[.7, .1], [.7, .35]]);
    if (t >= 2 || o && o.big) { R(-1.1, -.7, -.6, .7); P([[-1.15, -.7], [-.85, -1.1], [-.55, -.7]]); R(.6, -.7, 1.1, .7); P([[.55, -.7], [.85, -1.1], [1.15, -.7]]); }
  },
  silo(t, d, o) {
    for (const [x, h] of [[-.4, 1.3], [.4, 1.0]]) { R(x - .32, .7 - h, x + .32, .7); ctx.beginPath(); ctx.arc(x, .7 - h, .32, Math.PI, 0); L ? ctx.stroke() : ctx.fill(); K([[x - .32, .7 - h * .6], [x + .32, .7 - h * .6]]); K([[x - .32, .7 - h * .3], [x + .32, .7 - h * .3]]); }
    if (t >= 2 || o && o.big) { R(-.95, .1, -.7, .7); R(.7, .1, .95, .7); }
  },
  crane(t, d, o) {
    P([[-.95, .15], [.65, .15], [.4, .7], [-.7, .7]]); K([[-.7, .35], [.5, .35]]);
    K([[.6, .15], [.6, -.9], [-.2, -.9], [-.2, -.4]]); K([[.6, -.2], [.9, .15]]); P([[-.3, -.4], [-.1, -.4], [-.1, -.15], [-.3, -.15]]);
    R(.75, -.05, .95, .15);
    if (t >= 2 || o && o.big) { K([[-.6, .15], [-.6, -.5], [-.9, -.5]]); R(-.95, -.55, -.7, -.45); }
  },
  ship(t, d, o) {
    P([[-.9, .1], [.9, .1], [.6, .6], [-.6, .6]]); K([[0, .1], [0, -1]]); P([[.1, -.9], [.8, -.1], [.1, -.1]]); P([[-.1, -.7], [-.6, -.1], [-.1, -.1]]);
    if (o && o.cargo) { R(-.4, -.1, -.1, .1); }
  },
  pawn(t, d, o) { P([[-.5, .8], [-.3, -.2], [.3, -.2], [.5, .8]]); Ci(0, -.65, .38); if (o && o.carry) { ctx.save(); ctx.fillStyle = BRICK; R(.2, 0, .75, .45); ctx.restore(); } }
};
const popUp = t => t < .2 ? 1 - .08 * easeOutCubic(t / .2) : t < .6 ? lerp(.92, 1.1, easeOutCubic((t - .2) / .4)) : lerp(1.1, 1, easeInOutCubic((t - .6) / .4));
function animScale(a) {
  if (!a) return 1; const t = (now - a.t0) / 700; if (t >= 1) return 1;
  return a.kind === 'up' ? popUp(t) : easeOutBack(t);
}
function counter(kind, tier, sx, sy, px, col, det, sc = 1, alpha = 1, o) {
  if (sc <= 0.01 || alpha <= 0.01) return;
  const s = px * sc; ctx.save(); ctx.translate(sx, sy); ctx.scale(s, s); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'multiply';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 1.7 / s;
  ctx.fillStyle = col; ctx.strokeStyle = SPRUCE;
  L = 0; SH[kind](tier, det, o);
  ctx.translate(MISREG[0] / s, MISREG[1] / s); L = 1; SH[kind](tier, det, o);
  ctx.restore();
}

// ---------- text ----------
function text(s, x, y, size, font, col, align = 'left', inked = false) {
  ctx.font = `${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  if (inked) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = MUSTARD; ctx.fillText(s, x + MISREG[0], y + MISREG[1]); }
  ctx.fillStyle = col; ctx.fillText(s, x, y); ctx.globalCompositeOperation = 'source-over';
}
const slab = (s, x, y, size, col = SPRUCE, align = 'left') => text(s, x, y, size, FONT_SLAB, col, align, true);
const body = (s, x, y, size, col = SPRUCE, align = 'left', bold = false) => text(s, x, y, size, bold ? 'bold ' + FONT_BODY.replace(/^/, '') : FONT_BODY, col, align);
function bodyB(s, x, y, size, col = SPRUCE, align = 'left') { ctx.font = `bold ${size}px ${FONT_BODY}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = col; ctx.fillText(s, x, y); }

// ---------- camera, input ----------
const panelGeom = mode => {   // wide screens dock the fold-out at the right; phones slide it up from the tabs
  const wide = W >= 820 && W > H * 1.15, PW = wide ? 420 : Math.min(W - 16, 520), PX = wide ? W - PW - 14 : (W - PW) / 2;
  const PH = mode === 'build' ? 262 : mode === 'export' ? 330 : 196, bottom = H - TAB_H - 8;
  return { wide, PW, PX, PH, bottom, py: bottom - PH };
};
let VC = [0, 0];   // screen point the camera looks at: the middle of the map area the panel leaves free
function viewC() {
  let cx = W / 2, cy = (LEGEND_H + H - TAB_H) / 2; const m = G.mode || G.lastMode;
  if (m && G.panelT > 0.001) { const g = panelGeom(m), e = easeInOutCubic(G.panelT); if (g.wide) cx = lerp(cx, (g.PX - 8) / 2, e); else cy = lerp(cy, (LEGEND_H + g.py - 8) / 2, e); }
  return [cx, cy];
}
const S2 = (x, y) => [(x - cam.x) * cam.z + VC[0], (y - cam.y) * cam.z + VC[1]];
const toWorld = (sx, sy) => [(sx - VC[0]) / cam.z + cam.x, (sy - VC[1]) / cam.z + cam.y];
const glideTo = (x, y, dur = 700) => { cam.glide = { fx: cam.x, fy: cam.y, tx: x, ty: y, t0: now, dur }; cam.vx = cam.vy = 0; };
const zMin = () => Math.max(0.4, Math.min(W / MAP_W, (H - LEGEND_H - TAB_H) / MAP_H) * 0.98);
function hexAtScreen(sx, sy) {
  const [wx, wy] = toWorld(sx, sy); let best = null, bd = HEX * 0.98;
  for (const [c, r] of LAND) { const [cx, cy] = hexCenter(c, r), d = Math.hypot(cx - wx, cy - wy); if (d < bd) { bd = d; best = [c, r]; } }
  return best;
}
const ptrs = new Map(); let drag = null, pinch = null;
function setFocus(sx, sy) { const [wx, wy] = toWorld(sx, sy); cam.focus = { sx, sy, wx, wy }; }
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) { drag = { sx: e.clientX, sy: e.clientY, moved: false, lx: e.clientX, ly: e.clientY, lt: performance.now() }; cam.vx = cam.vy = 0; cam.glide = null; }
  else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.zt }; if (drag) drag.moved = true; }
});
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 2 && pinch) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    setFocus((a.x + b.x) / 2, (a.y + b.y) / 2); cam.zt = clamp(pinch.z * d / pinch.d, zMin(), 3.2); return;
  }
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) drag.moved = true;
  if (drag.moved) {
    cam.x -= dx / cam.z; cam.y -= dy / cam.z; cam.focus = null; cam.glide = null;
    const t = performance.now(), dt = Math.max(8, t - drag.lt); cam.vx = lerp(cam.vx, -dx / cam.z / dt * 1000, 0.5); cam.vy = lerp(cam.vy, -dy / cam.z / dt * 1000, 0.5); drag.lt = t;
  }
});
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  if (drag && ptrs.size === 0) { if (!drag.moved) tap(e.clientX, e.clientY); else if (performance.now() - drag.lt > 90) cam.vx = cam.vy = 0; drag = null; }
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { e.preventDefault(); setFocus(e.clientX, e.clientY); cam.zt = clamp(cam.zt * Math.exp(-e.deltaY * 0.0015), zMin(), 3.2); }, { passive: false });

function tap(x, y) {
  for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { h.fn(); return; } }
  const hx = hexAtScreen(x, y);
  if (G.placing) { if (hx && place(G.placing, hx[0], hx[1])) { G.placing = null; } else if (!hx || !canPlace(G.placing, hx[0], hx[1])) G.placing = null; return; }
  if (!hx) return setMode(null);
  const b = bldAt(hx[0], hx[1]), nb = nbAt(hx[0], hx[1]);
  if (b) { G.sel = b; setMode('info'); glideTo(...hexCenter(b.c, b.r)); } else if (nb) { G.expNb = G.neighbours.indexOf(nb); setMode('export'); glideTo(nb.cx, nb.cy); } else setMode(null);
}
function setMode(m) { if (m === G.mode) m = null; G.mode = m; G.panelDir = m ? 1 : -1; if (!m) G.sel = null; }

// ---------- update ----------
function update(dt) {
  G.pos = G.ships.length;
  G.panelT = clamp(G.panelT + G.panelDir * dt * 1000 / (G.panelDir > 0 ? 540 : 260), 0, 1);
  VC = viewC();
  // camera
  cam.z += (cam.zt - cam.z) * (1 - Math.exp(-dt * 12));
  if (cam.focus) { cam.x = cam.focus.wx - (cam.focus.sx - VC[0]) / cam.z; cam.y = cam.focus.wy - (cam.focus.sy - VC[1]) / cam.z; if (Math.abs(cam.zt - cam.z) < 0.001) cam.focus = null; }
  if (cam.glide) { const g = cam.glide, t = easeInOutCubic((now - g.t0) / g.dur); cam.x = lerp(g.fx, g.tx, t); cam.y = lerp(g.fy, g.ty, t); if (t >= 1) cam.glide = null; }
  if (!drag || !drag.moved) { cam.x += cam.vx * dt; cam.y += cam.vy * dt; const f = Math.exp(-dt * 4.5); cam.vx *= f; cam.vy *= f; }
  {   // keep the printed sheet covering the view: no blank strips beside the map
    const lo = (mn, mx, a, b) => mn > mx ? (a + b) / 2 : clamp(0, mn, mx);
    const l = VC[0] / cam.z, r = (W - VC[0]) / cam.z, t = (VC[1] - LEGEND_H) / cam.z, bt = (H - TAB_H - VC[1]) / cam.z;
    cam.x = l + r >= MAP_W ? MAP_W / 2 + (l - r) / 2 : clamp(cam.x, l, MAP_W - r);
    cam.y = t + bt >= MAP_H ? MAP_H / 2 + (t - bt) / 2 : clamp(cam.y, t, MAP_H - bt);
  }
  // bands cross-fade
  const tb = cam.z < BAND_AT[0] ? 'far' : cam.z < BAND_AT[1] ? 'mid' : 'near';
  for (const b of ['far', 'mid', 'near']) bandW[b] = clamp(bandW[b] + (b === tb ? 1 : -1) * dt * 1000 / BAND_FADE, 0, 1);
  // production
  for (const b of G.buildings) {
    if (b.type === 'camp') { b.acc += dt; if (b.acc >= 8 / b.tier) { b.acc = 0; addStock('grain', 1); } continue; }
    const d = BUILD[b.type], per = d.every / b.tier; b.acc += dt;
    if (b.acc >= per) {
      if (b.type === 'press') { if (G.stock.timber >= 2) { b.acc = 0; addStock('timber', -2); addStock('books', 1); } else b.acc = per; }
      else { b.acc = 0; addStock(d.makes, 1); }
    }
  }
  // ships
  for (let i = G.ships.length - 1; i >= 0; i--) if (now - G.ships[i].t0 >= SHIP_MS) { arrive(G.ships[i]); G.ships.splice(i, 1); }
  for (const nb of G.neighbours) {
    if (nb.sweep && now - nb.sweep.t0 > SWEEP_MS + 600) nb.sweep = null;
    nb.tribute -= dt;
    if (nb.tribute <= 0 && nb.arch !== 'village') { nb.tribute = 12; const n = 2 * nb.tier; addStock('coin', n); G.floats.push({ x: nb.cx, y: nb.cy - 66, text: '+' + n + ' tribute', t0: now, col: SPRUCE }); }
    else if (nb.tribute <= 0) nb.tribute = 12;
  }
  G.floats = G.floats.filter(f => now - f.t0 < (f.long ? 3200 : 1600));
}

// printed tag: oat label with brick border and halftone drop, so brick-on-brick never happens
function plaque(s, x, y) {
  ctx.font = `bold 16px ${FONT_BODY}`; const w = ctx.measureText(s).width + 18, h = 26, x0 = x - w / 2, y0 = y - h / 2;
  halftoneRect(x0 + 3, y0 + 3, w, h, SPRUCE, 1);
  ctx.fillStyle = OAT; ctx.fillRect(x0, y0, w, h); ctx.strokeStyle = BRICK; ctx.lineWidth = 2; ctx.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);
  bodyB(s, x, y + 6, 16, SPRUCE, 'center');
}

// ---------- draw: world ----------
function activeBands() {
  const out = []; let cum = 0;
  for (const b of ['far', 'mid', 'near']) { const w = bandW[b]; if (w <= 0.001) continue; cum += w; out.push({ b, a: w / cum }); }
  return out;
}
function routeCtl(nb) {
  const a = hexCenter(...CAMP), b = [nb.cx, nb.cy], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L2 = Math.hypot(dx, dy);
  return { a, b, k: [mx - dy / L2 * L2 * 0.16, my + dx / L2 * L2 * 0.16] };
}
const bez = (a, k, b, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * k[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * k[1] + t * t * b[1]];

function drawTint(nb) {
  const sw = nb.sweep, tf = p => S2(p[0], p[1]);
  const path = new Path2D(); for (const h of nb.hexes) hexPath(path, h[0], h[1], tf);
  const sc = cam.z, ox = (-cam.x * cam.z + VC[0]), oy = (-cam.y * cam.z + VC[1]);
  const paint = (arch, off) => { for (const [col, r, px, py] of ARCH[arch].pat) { ctx.globalCompositeOperation = 'multiply'; fillPattern(path, col, r, ox % 5 + px + off[0], oy % 10 + py + off[1]); } ctx.globalCompositeOperation = 'source-over'; };
  if (!sw) { paint(nb.arch, [-MISREG[0], MISREG[1]]); return; }
  const s = clamp((now - sw.t0) / SWEEP_MS, 0, 1), e = easeInOutCubic(s), mis = lerp(6, MISREG[0], easeOutCubic(clamp((now - sw.t0 - 200) / (SWEEP_MS + 400), 0, 1)));
  const xs = nb.hexes.map(h => S2(...hexCenter(...h))[0]), x0 = Math.min(...xs) - HEX * cam.z, x1 = Math.max(...xs) + HEX * cam.z, sx = lerp(x0 - 10, x1 + 10, e);
  ctx.save(); ctx.beginPath(); ctx.rect(sx, 0, W, H); ctx.clip(); paint(nb.prev, [-MISREG[0], MISREG[1]]); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, sx, H); ctx.clip(); paint(nb.arch, [-mis, mis * 0.6]); ctx.restore();
  if (s < 1) {   // the squeegee line
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.lineCap = 'round';
    const y0 = S2(0, nb.cy - HEX * 2.6)[1], y1 = S2(0, nb.cy + HEX * 2.6)[1];
    ctx.strokeStyle = BRICK; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(sx + 3, y0); ctx.lineTo(sx - 3, y1); ctx.stroke();
    ctx.strokeStyle = SPRUCE; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx, y0); ctx.lineTo(sx - 6, y1); ctx.stroke(); ctx.restore();
  }
}
function nbSlots(nb) {
  const out = [], xs = nb.hexes.map(h => hexCenter(...h)[0]), mn = Math.min(...xs), mx = Math.max(...xs);
  nb.hexes.forEach((h, i) => {
    const [cx, cy] = hexCenter(...h); out.push({ i, cx, cy, u: (cx - mn) / (mx - mn || 1) });
  });
  return out;
}
function nbKindFor(arch, i, tier, ix) { return i === 0 ? ARCH[arch].kind : (arch !== 'village' && i <= (tier >= 2 ? 2 : 1) ? ARCH[arch].kind : 'nhouse'); }
function drawNeighbour(nb, band, alpha) {
  const det = band === 'near' ? 2 : 1, sw = nb.sweep, sT = sw ? clamp((now - sw.t0) / SWEEP_MS, 0, 1) : 1;
  const norm = sw ? lerp(-0.15, 1.15, easeInOutCubic(sT)) : 2, slots = nbSlots(nb);
  for (const s of slots) {
    if (band === 'far' && s.i > 0) continue;
    const [sx, sy] = S2(s.cx, s.cy), big = s.i === 0;
    const passed = norm > s.u, popAge = sw ? clamp((norm - s.u) / 0.4, 0, 1) : 1;
    const arch = passed ? nb.arch : (sw ? nb.prev : nb.arch), tier = nb.tier;
    const kind = nbKindFor(arch, s.i, tier, 0), kindOld = nbKindFor(nb.prev, s.i, 1, 0);
    const extra = (kind !== 'nhouse' && s.i > 0) ? Math.min(easeOutBack((now - nb.tierT) / 700), 1.2) : 1;
    let sc = passed && sw ? easeOutBack(popAge) : 1;
    if (!sw && s.i > 0 && kind !== 'nhouse') sc = extra;
    const px = HEX * (big ? 0.82 : 0.5) * cam.z * (band === 'far' ? 1.5 : 1);
    if (band !== 'far' && s.i > 0 && kind === 'nhouse') {
      counter('nhouse', 1, sx - HEX * .22 * cam.z, sy + HEX * .1 * cam.z, px * .8, BRICK, det, sc, alpha);
      if (det >= 2) counter('nhouse', 1, sx + HEX * .28 * cam.z, sy + HEX * .24 * cam.z, px * .7, BRICK, det, sc, alpha);
      if (det >= 2) counter('nhouse', 1, sx + HEX * .05 * cam.z, sy - HEX * .3 * cam.z, px * .6, BRICK, det, sc, alpha);
    } else counter(kind, tier, sx, sy - HEX * .05 * cam.z, px, BRICK, det, sc, alpha, { big: tier >= 2, smoke: true });
  }
}
function drawWorld() {
  const act = activeBands(), [mx0, my0] = S2(0, 0);
  ctx.imageSmoothingQuality = 'high';
  for (const { b, a } of act) { const cv = getCache(b); ctx.globalAlpha = a; ctx.drawImage(cv, mx0, my0, MAP_W * cam.z, MAP_H * cam.z); }
  ctx.globalAlpha = 1;
  for (const nb of G.neighbours) drawTint(nb);
  // routes: dashed spruce, crawl while goods are moving
  ctx.save(); ctx.strokeStyle = SPRUCE; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.lineDashOffset = G.ships.length ? -now / 80 : 0; ctx.globalCompositeOperation = 'multiply';
  for (const nb of G.neighbours) { const r = routeCtl(nb), a = S2(...r.a), k = S2(...r.k), b = S2(...r.b); ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(...k, ...b); ctx.stroke(); }
  ctx.restore();
  // placement hints
  if (G.placing) {
    ctx.save(); ctx.setLineDash([6, 4]); ctx.lineDashOffset = -now / 60; ctx.lineWidth = 2.5; ctx.strokeStyle = MUSTARD;
    for (const [c, r] of LAND) if (canPlace(G.placing, c, r)) { const p = new Path2D(); hexPath(p, c, r, q => S2(q[0], q[1])); ctx.stroke(p); }
    ctx.restore();
  }
  if (G.sel) { const p = new Path2D(); hexPath(p, G.sel.c, G.sel.r, q => S2(q[0], q[1])); ctx.save(); ctx.strokeStyle = MUSTARD; ctx.lineWidth = 3.5; ctx.stroke(p); ctx.restore(); }
  // counters per band
  for (const { b, a } of act) {
    const det = b === 'near' ? 2 : 1;
    if (b === 'near') {   // paths and walking workers
      const cp = S2(...hexCenter(...CAMP)); ctx.save(); ctx.strokeStyle = SPRUCE; ctx.globalAlpha = a; ctx.lineWidth = 1.5; ctx.setLineDash([3, 5]);
      for (const bd of G.buildings) if (bd.type !== 'camp') { const p = S2(...hexCenter(bd.c, bd.r)); ctx.beginPath(); ctx.moveTo(...cp); ctx.lineTo(...p); ctx.stroke(); }
      ctx.restore();
      G.buildings.forEach((bd, i) => {
        if (bd.type === 'camp') return; const p = S2(...hexCenter(bd.c, bd.r)), ph = ((now / 5200 + i * .31) % 1), back = ph > .5, t = easeInOutCubic(back ? 2 - ph * 2 : ph * 2);
        counter('pawn', 1, lerp(cp[0], p[0], t) + 10, lerp(cp[1], p[1], t) + 12, HEX * .2 * cam.z, MUSTARD, det, 1, a, { carry: !back && t > .05 });
      });
    }
    for (const bd of G.buildings) {
      const [sx, sy] = S2(...hexCenter(bd.c, bd.r)), isCamp = bd.type === 'camp';
      const px = HEX * (isCamp ? .78 : .6) * cam.z * (b === 'far' ? (isCamp ? 1.3 : 0) : 1);
      if (px <= 0) continue;
      counter(bd.type, bd.tier, sx, sy - HEX * .08 * cam.z, px, MUSTARD, det, animScale(bd.anim), a, { smoke: true });
    }
    for (const nb of G.neighbours) drawNeighbour(nb, b, a);
  }
  // ships
  for (const s of G.ships) {
    const r = routeCtl(s.nb), t = easeInOutCubic((now - s.t0) / SHIP_MS), p = bez(r.a, r.k, r.b, t), [sx, sy] = S2(...p);
    counter('ship', 1, sx, sy + Math.sin(now / 2000 * 6.2832) * 1.5, HEX * .5 * Math.max(cam.z, .8), MUSTARD, 1, 1, 1, { cargo: true });
  }
  // names
  const pr = prosperity(), nameCol = SPRUCE;
  const nameSz = z => clamp(12 + z * 4, 14, 26);
  const [cx, cy] = S2(...hexCenter(...CAMP)), psz = nameSz(cam.z) + Math.min(10, pr * 0.9);
  slab('Landfall', cx, cy - HEX * 1.05 * cam.z - 4, psz, nameCol, 'center');
  for (const nb of G.neighbours) { const [x, y] = S2(nb.cx, nb.cy); slab(nb.name, x, y - HEX * 1.15 * cam.z - 4, nameSz(cam.z) + (nb.tier - 1) * 3, nameCol, 'center'); plaque(ARCH[nb.arch].label, x, y + HEX * 1.75 * cam.z + 14); }
  // floats
  for (const f of G.floats) {
    const age = (now - f.t0) / (f.long ? 3200 : 1600), [x, y] = S2(f.x, f.y);
    ctx.save(); ctx.globalAlpha = age < .75 ? 1 : 1 - (age - .75) / .25; bodyB(f.text, x + 1.5, y - easeOutCubic(age) * 26 + 1, 18, MUSTARD, 'center'); bodyB(f.text, x, y - easeOutCubic(age) * 26, 18, f.col, 'center'); ctx.restore();
  }
}

// ---------- draw: UI (printed margins and fold-out inserts) ----------
function halftoneRect(x, y, w, h, col, r) { const p = new Path2D(); p.rect(x, y, w, h); ctx.save(); fillPattern(p, col, r, 0, 0); ctx.restore(); }
function glyph(kind, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = SPRUCE; ctx.fillStyle = SPRUCE; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath();
  if (kind === 'grain') { ctx.moveTo(0, s * .8); ctx.lineTo(0, -s * .8); for (let i = 0; i < 3; i++) { ctx.moveTo(0, -s * .6 + i * s * .4); ctx.lineTo(-s * .4, -s * .9 + i * s * .4); ctx.moveTo(0, -s * .6 + i * s * .4); ctx.lineTo(s * .4, -s * .9 + i * s * .4); } }
  else if (kind === 'timber') { ctx.arc(0, 0, s * .6, 0, 6.2832); ctx.moveTo(s * .3, 0); ctx.arc(0, 0, s * .3, 0, 6.2832); }
  else if (kind === 'ore') { ctx.moveTo(-s * .7, s * .4); ctx.lineTo(-s * .3, -s * .6); ctx.lineTo(s * .4, -s * .4); ctx.lineTo(s * .7, s * .4); ctx.closePath(); }
  else if (kind === 'books') { ctx.moveTo(0, -s * .5); ctx.lineTo(0, s * .6); ctx.moveTo(0, -s * .5); ctx.lineTo(-s * .7, -s * .3); ctx.lineTo(-s * .7, s * .5); ctx.lineTo(0, s * .6); ctx.lineTo(s * .7, s * .5); ctx.lineTo(s * .7, -s * .3); ctx.lineTo(0, -s * .5); }
  else { ctx.arc(0, 0, s * .55, 0, 6.2832); ctx.moveTo(-s * .2, 0); ctx.lineTo(s * .2, 0); }
  ctx.stroke(); ctx.restore();
}
function swatch(k, x, y, r) {   // printed chip: halftone body, key-line hex, glyph; re-inks on change
  const p = new Path2D(); for (let i = 0; i < 6; i++) { const a = (60 * i - 30) * Math.PI / 180; i ? p.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) : p.moveTo(x + r * Math.cos(a), y + r * Math.sin(a)); } p.closePath();
  const fl = anim[k].flash ? clamp((now - anim[k].flash) / 400, 0, 1) : 1;
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  if (fl < 1) { ctx.fillStyle = GOOD_COL[k]; ctx.globalAlpha = 1; ctx.fill(p); }
  ctx.save(); ctx.translate(-1.5, .5); fillPattern(p, GOOD_COL[k], 2 + (1 - fl) * 0.5, 0, 0); ctx.restore();
  ctx.strokeStyle = SPRUCE; ctx.lineWidth = 2; ctx.save(); ctx.translate(1.5, 1); ctx.stroke(p); ctx.restore(); ctx.restore();
  glyph(k, x, y, r * .55);
}
function button(x, y, w, h, label, fn, o = {}) {
  const { on, off, sub } = o;
  ctx.save(); halftoneRect(x + 3, y + 3, w, h, SPRUCE, 0.9);
  ctx.fillStyle = on ? MUSTARD : OAT; ctx.fillRect(x, y, w, h); ctx.strokeStyle = SPRUCE; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.globalCompositeOperation = 'multiply'; ctx.strokeStyle = SPRUCE; ctx.lineWidth = 1; ctx.strokeRect(x + 3.5, y + 3.5, w - 5, h - 5); ctx.restore();
  if (label) bodyB(label, x + w / 2, y + h / 2 + (sub ? -2 : 6), 17, off ? BRICK : SPRUCE, 'center');
  if (sub) body(sub, x + w / 2, y + h / 2 + 18, 16, off ? BRICK : SPRUCE, 'center');
  if (fn && !off) hits.push({ x, y, w, h, fn });
}
function drawLegend() {
  ctx.fillStyle = OAT; ctx.fillRect(0, 0, W, LEGEND_H);
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.strokeStyle = SPRUCE; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, LEGEND_H - 3); ctx.lineTo(W, LEGEND_H - 3); ctx.stroke(); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, LEGEND_H - 8); ctx.lineTo(W, LEGEND_H - 8); ctx.stroke(); ctx.restore();
  halftoneRect(0, LEGEND_H, W, 4, SPRUCE, 0.9);
  const keys = ['coin', ...GOODS], w = (W - 16) / keys.length;
  keys.forEach((k, i) => { const x = 8 + i * w; swatch(k, x + 18, 27, 15); const v = Math.round(dispVal(k)); bodyB(String(v), x + 40, 33, 20, SPRUCE, 'left'); });
}
function drawTabs() {
  const y = H - TAB_H; ctx.fillStyle = OAT; ctx.fillRect(0, y, W, TAB_H);
  halftoneRect(0, y - 4, W, 4, SPRUCE, 0.9);
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.strokeStyle = SPRUCE; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, y + 3); ctx.lineTo(W, y + 3); ctx.stroke(); ctx.restore();
  const tabs = [['Build', 'build'], ['Export', 'export']], tw = Math.min(150, (W - 24) / 2 - 8); let x = 12;
  for (const [label, m] of tabs) {
    const active = G.mode === m, th = active ? 52 : 48, ty = y + 8 + (active ? -2 : 0);
    ctx.save(); ctx.beginPath(); ctx.moveTo(x, ty + th); ctx.lineTo(x + 10, ty + 4); ctx.lineTo(x + tw - 10, ty + 4); ctx.lineTo(x + tw, ty + th); ctx.closePath();
    ctx.fillStyle = active ? MUSTARD : OAT; ctx.fill(); ctx.strokeStyle = SPRUCE; ctx.lineWidth = 2; ctx.stroke();
    ctx.globalCompositeOperation = 'multiply'; ctx.translate(1.5, 1); ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    slab(label, x + tw / 2, ty + 33, 18, SPRUCE, 'center');
    hits.push({ x, y: y + 4, w: tw, h: TAB_H - 4, fn: () => { G.placing = null; setMode(m); if (G.mode === 'export') glideTo(G.neighbours[G.expNb].cx, G.neighbours[G.expNb].cy); else if (G.mode === 'build') glideTo(...hexCenter(...CAMP)); } });
    x += tw + 8;
  }
  if (!G.shipped && !G.mode && !G.placing) { const m = 'Export a good. Watch a neighbour change.'; ctx.font = `16px ${FONT_BODY}`; const tw = ctx.measureText(m).width + 24; halftoneRect(16, y - 50 + 3, tw, 34, SPRUCE, 1.2); ctx.fillStyle = OAT; ctx.fillRect(12, y - 50, tw, 34); ctx.strokeStyle = SPRUCE; ctx.lineWidth = 2; ctx.strokeRect(12, y - 50, tw, 34); body(m, 24, y - 27, 16, SPRUCE, 'left'); }
}
function drawPanel() {
  if (G.panelT <= 0.001) return;
  const mode = G.mode || G.lastMode; if (G.mode) G.lastMode = G.mode;
  const { PW, PX, PH, bottom, py } = panelGeom(mode);
  const t = G.panelT * (G.panelDir >= 0 ? 540 : 260), sh = PH / 3;
  ctx.save(); ctx.beginPath();
  for (let k = 0; k < 3; k++) { const f = G.panelDir >= 0 ? easeOutCubic((t - 180 * k) / 180) : G.panelT; const hh = sh * f; ctx.rect(PX - 2, bottom - sh * k - hh, PW + 12, hh + (k ? 0 : 8)); }
  ctx.clip();
  halftoneRect(PX + 6, py + 6, PW, PH, SPRUCE, 1.5);
  ctx.fillStyle = OAT; ctx.fillRect(PX, py, PW, PH); ctx.strokeStyle = SPRUCE; ctx.lineWidth = 2.5; ctx.strokeRect(PX + 1, py + 1, PW - 2, PH - 2);
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.lineWidth = 1; ctx.strokeRect(PX + 5.5, py + 5.5, PW - 9, PH - 9);
  ctx.setLineDash([6, 4]); ctx.strokeStyle = MOSS; ctx.beginPath(); ctx.moveTo(PX, py + sh); ctx.lineTo(PX + PW, py + sh); ctx.moveTo(PX, py + 2 * sh); ctx.lineTo(PX + PW, py + 2 * sh); ctx.stroke(); ctx.restore();
  const live = G.panelT > 0.97 && G.panelDir > 0;
  if (!live) hits = hits.filter(h => h.keep);
  if (G.panelDir > 0) hits.push({ x: PX, y: py, w: PW, h: PH, fn: () => {} });
  const h0 = hits.length;
  if (mode === 'build') panelBuild(PX, py, PW); else if (mode === 'export') panelExport(PX, py, PW); else if (mode === 'info' && G.sel) panelInfo(PX, py, PW);
  if (!live) hits.length = h0;
  ctx.restore();
}
function panelBuild(x, y, w) {
  slab('Build', x + 16, y + 36, 22);
  const cw = (w - 32 - 10) / 2, ch = 88; Object.keys(BUILD).forEach((k, i) => {
    const d = BUILD[k], cx = x + 16 + (i % 2) * (cw + 10), cy = y + 54 + Math.floor(i / 2) * (ch + 10), can = G.stock.coin >= d.cost;
    button(cx, cy, cw, ch, '', () => { G.placing = k; setMode(null); G.mode = null; }, { off: !can });
    counter(k, 1, cx + 34, cy + 48, 24, MUSTARD, 1, 1, 1);
    bodyB(d.name, cx + 66, cy + 30, 17, SPRUCE); body(d.hint, cx + 66, cy + 52, 16, SPRUCE); body(can ? d.cost + ' coin' : 'Need ' + d.cost + ' coin', cx + 66, cy + 74, 16, can ? SPRUCE : BRICK);
  });
}
function panelInfo(x, y, w) {
  const b = G.sel, nm = b.type === 'camp' ? 'Landfall camp' : BUILD[b.type].name;
  slab(nm, x + 16, y + 38, 22); body('Tier ' + b.tier + ' of 3', x + 16, y + 68, 17);
  const mk = b.type === 'camp' ? 'Trickles grain while the colony is young.' : b.type === 'press' ? 'Turns 2 timber into 1 book.' : 'Makes ' + GOOD_NAME[BUILD[b.type].makes].toLowerCase() + ' every ' + (BUILD[b.type].every / b.tier).toFixed(1) + 's.';
  body(mk, x + 16, y + 96, 16);
  if (b.tier < 3) { const c = upCost(b); button(x + 16, y + 118, w - 32, 56, 'Upgrade', () => { upgrade(b); }, { off: G.stock.coin < c, sub: G.stock.coin < c ? 'Need ' + c + ' coin' : c + ' coin' }); }
  else body('Fully built.', x + 16, y + 146, 17);
}
function panelExport(x, y, w) {
  slab('Export', x + 16, y + 36, 22);
  const gw = (w - 32 - 24) / 4;
  GOODS.forEach((g, i) => {
    const gx = x + 16 + i * (gw + 8), on = G.expGood === g;
    button(gx, y + 48, gw, 58, '', () => { G.expGood = g; }, { on });
    swatch(g, gx + 20, y + 77, 12); bodyB(String(G.stock[g]), gx + 40, y + 83, 18, SPRUCE);
  });
  const nw = (w - 32 - 8) / 2;
  G.neighbours.forEach((nb, i) => {
    const nx = x + 16 + i * (nw + 8), ny = y + 118, on = G.expNb === i;
    button(nx, ny, nw, 96, '', () => { G.expNb = i; cam.glide = { fx: cam.x, fy: cam.y, tx: nb.cx, ty: nb.cy, t0: now, dur: 700 }; }, { on });
    bodyB(nb.name, nx + 10, ny + 26, 18); body(ARCH[nb.arch].label, nx + 10, ny + 48, 16, on ? SPRUCE : BRICK);
    GOODS.forEach((g, j) => {   // affinity bars toward the next reprint
      const bx = nx + 10 + j * ((nw - 20) / 4), bw = (nw - 20) / 4 - 4, f = clamp(nb.aff[g] / CHANGE_AT, 0, 1);
      ctx.save(); ctx.strokeStyle = SPRUCE; ctx.lineWidth = 1.5; ctx.strokeRect(bx, ny + 62, bw, 8);
      const p = new Path2D(); p.rect(bx, ny + 62, bw * f, 8); ctx.globalCompositeOperation = 'multiply'; fillPattern(p, GOOD_COL[g], 2, 0, 0); ctx.restore();
      glyph(g, bx + bw / 2, ny + 84, 5);
    });
  });
  const nb = G.neighbours[G.expNb], n = Math.min(5, G.stock[G.expGood]), pr = priceOf(nb, G.expGood);
  body('Pays ' + pr + ' coin each' + (pr > 1 ? ' (they crave it)' : '') + '.', x + 16, y + 238, 16);
  button(x + 16, y + 250, w - 32, 56, n > 0 ? 'Ship ' + n + ' ' + GOOD_NAME[G.expGood].toLowerCase() + ' to ' + nb.name : '', () => { ship(nb, G.expGood); }, { off: n <= 0, sub: n <= 0 ? 'None in stock' : '' });
  if (n <= 0) { /* label handled by sub */ }
}

// ---------- frame ----------
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR; cam.zt = clamp(cam.zt, zMin(), 3.2); cam.z = clamp(cam.z, zMin(), 3.2);
}
window.addEventListener('resize', resize);
let last = 0;
function frame(t) {
  now = t; const dt = Math.min(0.05, (t - last) / 1000); last = t;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  update(dt);
  hits = [];
  ctx.fillStyle = OAT; ctx.fillRect(0, 0, W, H);
  drawWorld();
  if (grainCv) { ctx.save(); ctx.fillStyle = ctx.createPattern(grainCv, 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore(); }
  if (G.placing) { const msg = 'Tap a marked hex to place the ' + BUILD[G.placing].name.toLowerCase(); ctx.font = `16px ${FONT_BODY}`; const tw = ctx.measureText(msg).width + 24; halftoneRect((W - tw) / 2 + 4, H - TAB_H - 50 + 4, tw, 36, SPRUCE, 1.2); ctx.fillStyle = OAT; ctx.fillRect((W - tw) / 2, H - TAB_H - 50, tw, 36); ctx.strokeStyle = SPRUCE; ctx.lineWidth = 2; ctx.strokeRect((W - tw) / 2, H - TAB_H - 50, tw, 36); body(msg, W / 2, H - TAB_H - 27, 16, SPRUCE, 'center'); }
  drawLegend(); drawTabs(); drawPanel();
  requestAnimationFrame(frame);
}
for (const f of ['16px "Alfa Slab One"', '16px "Atkinson Hyperlegible"', 'bold 16px "Atkinson Hyperlegible"']) if (document.fonts) document.fonts.load(f).catch(() => {});
resize(); VC = viewC(); initWorld(); makeGrain();
{ const [cx, cy] = hexCenter(...CAMP); cam.x = cx; cam.y = cy - 30; }
G.getCache = getCache;
requestAnimationFrame(t => { last = t; frame(t); });
