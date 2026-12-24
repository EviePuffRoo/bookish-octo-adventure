// The long bridge: two small valleys on one river, one crew, one year. Everything here is a pure function of plain JSON.
// Nothing is bought. You spend jobs, and buildings grow by themselves when what they want is beside them.
import { ROWS, MAPS, useMap, isRiver, isCrag, inside } from './map.js';
export const VALLEYS = { up: { name: 'Highmoor', rows: [0, 5], about: 'Cliffs, woods and a quick stream.' }, low: { name: 'Reedmouth', rows: [8, 13], about: 'Flat fields around a lake.' } };
export const valleyAt = r => r < 6 ? 'up' : r > 7 ? 'low' : null;
export const GOODS = ['stone', 'food', 'cloth'], NEED = { stone: 45, food: 80, cloth: 50 }, DAYS = 18, GROW = 2, HANDS = 4, CART = 4;
// what each kind makes at its first, second and third size. A building gains a size for each of its two wants
export const KINDS = {
  quarry:     { name: 'Quarry',     k: 'stone', make: [2, 4, 7], must: 'cliff', wants: ['forge'] }, // a second size with a smithy. The third is only for deep rock, a gift of the land,
  farm:       { name: 'Farm',       k: 'food',  make: [1, 3, 6], wants: ['clean', 'bakery'] },
  fishery:    { name: 'Fishery',    k: 'food',  make: [2, 4, 8], must: 'water', wants: ['clean', 'logs'] },
  weaver:     { name: 'Weaver',     k: 'cloth', make: [1, 3, 6], wants: ['farm', 'cottage'] },
  tannery:    { name: 'Tannery',    k: 'cloth', make: [3, 6, 10], must: 'water', wants: ['woodcutter', 'farm'] },
  // these make nothing for the bridge: they lift what stands beside them. Serve three and they become grand, and lift by half as much again
  bakery:     { name: 'Bakery',     k: 'food', make: [2, 4, 7], serves: ['farm'] },
  smithy:     { name: 'Smithy',     serves: ['quarry'], fuel: true },
  woodcutter: { name: 'Woodcutter', must: 'forest', serves: ['smithy', 'tannery', 'fishery'] },
  cottage:    { name: 'Cottage',    wants: ['bakery', 'weaver'] },
};
const NB = [[0, -1], [1, 0], [0, 1], [-1, 0]], around = b => NB.map(([x, y]) => [b.c + x, b.r + y]).filter(([c, r]) => inside(c, r));
export const at = (x, c, r) => x.b.find(b => b.c === c && b.r === r);
export const near = (x, b) => around(b).map(([c, r]) => at(x, c, r)).filter(n => n && !n.wait);
const cliffs = b => around(b).filter(([c, r]) => isCrag(c, r)).length, water = b => around(b).filter(([c, r]) => isRiver(c, r)).map(q => q[1]), woods = (x, b) => around(b).filter(([c, r]) => x.trees.includes(c + ',' + r)).length;
export function murky(x) { const T = x.b.filter(b => b.t === 'tannery' && !b.wait).map(b => Math.min(...water(b))), set = new Set(); if (T.length) for (let r = Math.min(...T); r < ROWS; r++) set.add(r); return set; }
// a riverside woodcutter floats LOADS loads of logs downstream, over the falls if need be. Smithies and fisheries take one each, first come first served
export const LOADS = 3, TAKES = ['smithy', 'fishery'];
export function logs(x) { // which building gets its logs from which woodcutter: Map(taker id -> woodcutter)
  const top = b => Math.min(...water(b)), got = new Map(), L = x.b.filter(b => !b.wait && water(b).length), takers = L.filter(b => TAKES.includes(b.t)).sort((a, b) => top(a) - top(b) || a.id - b.id);
  for (const w of L.filter(b => b.t === 'woodcutter').sort((a, b) => top(b) - top(a) || a.id - b.id)) { let n = LOADS; for (const m of takers) if (n && !got.has(m.id) && m.r > w.r && !(m.t === 'smithy' && near(x, m).some(q => q.t === 'woodcutter'))) { got.set(m.id, w); n--; } }
  return got; }
export const lit = (x, m) => near(x, m).some(n => n.t === 'woodcutter') || logs(x).has(m.id);
const want = { logs: (x, b, n) => n.some(q => q.t === 'woodcutter') || logs(x).has(b.id), forge: (x, b, n) => n.some(q => q.t === 'smithy' && lit(x, q)), clean: (x, b, n, m) => water(b).some(r => !m.has(r)) };
export const wants = (x, b, m = murky(x)) => { const n = near(x, b); return (KINDS[b.t].wants || []).map(w => [w, want[w] ? want[w](x, b, n, m) : n.some(q => q.t === w)]); };
export const served = (x, b) => { const K = KINDS[b.t], n = near(x, b).filter(q => K.serves.includes(q.t)).length; return K.fuel && !lit(x, b) ? 0 : n + (b.t === 'woodcutter' ? [...logs(x).values()].filter(q => q.id === b.id).length : 0); };
// what the land itself allows: a quarry between two cliffs has deep rock to cut, and only a building on the bank can have clean water
export const deep = b => b.t === 'quarry' && cliffs(b) > 1, dry = b => !water(b).length;
export const top = b => KINDS[b.t].serves ? 3 : 1 + KINDS[b.t].wants.filter(w => w !== 'clean' || !dry(b)).length + deep(b);
// the size a building is growing toward, given its neighbors
export const size = (x, b, m) => KINDS[b.t].serves ? Math.max(1, Math.min(3, served(x, b))) : 1 + wants(x, b, m).filter(q => q[1]).length + deep(b);
const HUB = { quarry: 'smithy', farm: 'bakery', tannery: 'woodcutter' }; // whose grand neighbor counts for whom
export const out = (x, b, lvl, grown) => { const K = KINDS[b.t]; if (!K.k || b.wait) return 0; const h = HUB[b.t], grand = h && near(x, b).some(q => q.t === h && (grown ? size(x, q) : q.lvl) > 2); return Math.round(K.make[lvl - 1] * (x.role[valleyAt(b.r)] === K.k ? 1.5 : 1) * (grand ? 1.25 : 1)); };
// what the bridge gets a day: now, or once everything has finished growing
export function total(x, grown) { const m = murky(x), t = { stone: 0, food: 0, cloth: 0 }; for (const b of x.b) if (KINDS[b.t].k) t[KINDS[b.t].k] += out(x, b, grown ? size(x, b, m) : b.lvl, grown); return t; }
export function blocked(x, t, c, r, ignore) { if (!inside(c, r)) return 'Outside the valley'; if (isRiver(c, r)) return 'That is the river'; if (!valleyAt(r)) return 'The bridge stands here'; if (isCrag(c, r)) return 'Solid rock'; if (x.trees.includes(c + ',' + r)) return 'Forest'; const o = at(x, c, r); if (o && o.id !== ignore) return 'Already built on';
  const m = KINDS[t].must, b = { c, r }; return m === 'cliff' && !cliffs(b) ? 'Needs a cliff beside it' : m === 'water' && !water(b).length ? 'Needs the river beside it' : m === 'forest' && !woods(x, b) ? 'Needs forest beside it' : ''; }
// how the bridge will turn out: 3 magnificent (every need met), 2 fine (every need at least three quarters met), 1 modest. It always gets built
export const GRADES = ['', 'modest', 'fine', 'magnificent'], FINE = .75;
export const grade = (x, grown) => { const t = total(x, grown), q = Math.min(...GOODS.map(k => t[k] / NEED[k])); return q >= 1 ? 3 : q >= FINE ? 2 : 1; };
// ---------- playing it ----------
export const jobsADay = x => 3 + Math.floor(x.b.reduce((n, b) => n + (b.t === 'cottage' && !b.wait ? b.lvl : 0), 0) / HANDS);
export const start = day => ({ v: 1, map: 'span', form: '', rank: 0, ribbons: 0, gifts: [], finds: [], guests: [], yard: [], trad: [], prizes: [], raid: null, day: 1, from: day, left: DAYS, jobs: 3, next: 1, b: [], trees: [...MAPS.span.trees], role: { up: null, low: null }, carts: 0, done: 0 });
export function choose(x, v, k) { if (x.done || !GOODS.includes(k) || x.b.some(b => valleyAt(b.r) === v)) return false; x.role[v] = k; return true; } // settled once the first building stands
export function build(x, t, c, r) { if (x.done || x.jobs < 1 || !x.role[valleyAt(r)] || blocked(x, t, c, r)) return null; x.jobs--; const b = { id: x.next++, t, c, r, wait: 1, lvl: 1, grow: 0, born: x.day }; x.b.push(b); return b; }
// moving and taking down cost nothing but time: a moved building has to settle in and grow again
export function move(x, id, c, r) { const b = x.b.find(q => q.id === id); if (!b || x.done || !x.role[valleyAt(r)] || (b.c === c && b.r === r) || blocked(x, b.t, c, r, id)) return false; Object.assign(b, { c, r, lvl: 1, grow: 0, born: x.day }); return true; }
export function remove(x, id) { const i = x.b.findIndex(q => q.id === id); if (i < 0 || x.done) return false; x.b.splice(i, 1); x.jobs++; return true; }
export function tick(x) { const ev = { opened: [], grew: [], shrank: [], made: [] }; if (x.done) return ev; x.day++; x.left--;
  for (const b of x.b) if (b.wait && !--b.wait) { ev.opened.push(b.id); b.born = x.day; }
  const m = murky(x), aim = new Map(x.b.map(b => [b.id, size(x, b, m)]));
  for (const b of x.b) { const n = aim.get(b.id); if (b.wait || ev.opened.includes(b.id)) continue; if (b.lvl > n) { b.lvl--; b.grow = 0; ev.shrank.push(b.id); } else if (b.lvl === n) b.grow = 0; else if (++b.grow >= GROW) { b.lvl++; b.grow = 0; ev.grew.push(b.id); } }
  for (const b of x.b) { const n = out(x, b, b.lvl); if (n) ev.made.push({ id: b.id, [KINDS[b.t].k]: n }); }
  x.jobs += jobsADay(x); ev.last = x.left <= 0; return ev; }
// opening day as things stand, if nothing more is built: small new buildings may not have time to grow
export function forecast(x) { if (x.done) return { t: total(x), x }; const q = structuredClone(x); while (q.left > 0) tick(q); return { t: total(q), x: q }; }
// why a good is not growing any further: [{ why, t, w, ids, gain }], the most useful first
export function holding(x, k) { const m = murky(x), end = forecast(x).x, L = [], up = b => b.wait, mine = x.b.filter(b => KINDS[b.t].k === k && !up(b)), add = (why, t, L2, more = {}) => L2.length && L.push({ why, t, ids: L2.map(b => b.id), ...more });
  const gain = L2 => L2.reduce((n, b) => { const s = size(x, b, m); return n + (s < 3 ? out(x, b, s + 1, true) - out(x, b, s, true) : 0); }, 0);
  for (const t in KINDS) if (KINDS[t].k === k) { const all = mine.filter(b => b.t === t); for (const w of KINDS[t].wants || []) { const miss = all.filter(b => !wants(x, b, m).find(q => q[0] === w)[1]), far = w === 'clean' ? miss.filter(dry) : [], rest = miss.filter(b => !far.includes(b)); add('lacks', t, rest, { w, gain: gain(rest) }); add('dry', t, far, { gain: gain(far) }); } }
  if (k === 'stone') add('cold', 'smithy', x.b.filter(b => b.t === 'smithy' && !up(b) && !lit(x, b)));
  for (const [t, h] of Object.entries(HUB)) if (KINDS[t].k === k) add('hub', t, x.b.filter(b => b.t === h && !up(b) && (h !== 'smithy' || lit(x, b)) && near(x, b).some(n => n.t === t) && served(x, b) < 3), { h });
  L.sort((a, b) => (b.gain || 0) - (a.gain || 0)); const all = x.b.filter(b => KINDS[b.t].k === k); add('late', null, all.filter(b => { const e = end.b.find(q => q.id === b.id); return e.wait || e.lvl < size(end, e); })); add('growing', null, all.filter(b => { const e = end.b.find(q => q.id === b.id); return !e.wait && (b.wait || e.lvl > b.lvl) && e.lvl === size(end, e); })); add('full', null, mine.filter(b => b.lvl >= top(b)));
  return L; }
export const spots = (x, t) => { const n = { up: 0, low: 0 }; for (let r = 0; r < ROWS; r++) for (let c = 0; c < 7; c++) if (!blocked(x, t, c, r)) n[valleyAt(r)]++; return n; };
export const lasts = lvl => 1 + GROW * (lvl - 1); // evenings until a building put up now has reached this size
// how far along the bridge looks: 0 is stone feet and a crane
export const stage = x => { if (x.done) return x.done; const t = total(x), q = Math.min(...GOODS.map(k => t[k] / NEED[k])); return q >= 1 ? 3 : q >= FINE ? 2 : q >= .4 ? 1 : 0; };
// what one change does to each valley, once everything has grown: { up: { stone: 6 }, low: { food: -8 } }
export function effect(a, b) { const by = x => { const m = murky(x), o = { up: {}, low: {} }; for (const q of x.b) { const k = KINDS[q.t].k, v = o[valleyAt(q.r)]; if (k) v[k] = (v[k] || 0) + out(x, q, size(x, q, m), true); } return o; }, A = by(a), B = by(b), d = {}; for (const v of ['up', 'low']) for (const k of GOODS) { const n = (B[v][k] || 0) - (A[v][k] || 0); if (n) (d[v] ||= {})[k] = n; } return d; }
// ---------- the bridge in the county: W.span is the work, W.bridge the best bridge so far, W.sends what comes home each day ----------
export const OPEN_RANK = 1, OPEN_DAY = 9;
export const open = W => !!W.span || (W.towns.home.s.rank >= OPEN_RANK && W.towns.home.s.day >= OPEN_DAY);
export function begin(W) { if (W.span || !open(W)) return false; W.span = start(W.towns.home.s.day); return true; }
export function again(W) { if (!W.span?.done || picks(W)) return false; W.span = start(W.towns.home.s.day); return true; } // new plans for the same valleys. The bridge you have stays until a better one replaces it
// once, if the bridge could be grander: the builders stay for a few more days, and the valleys go on from where they are
export const MORE = 6, canStay = W => !!W.span?.done && !W.stayed && !picks(W) && W.bridge < 3;
export function stay(W) { if (!canStay(W)) return false; W.stayed = 1; W.span.done = 0; W.span.left = MORE; return true; }
// full stores at home send helpers. Each cart costs more than the last, so anybody can afford a few and nobody can buy the bridge
export const cartCost = x => Math.round(60 * 1.5 ** x.carts / 10) * 10, SPARE = 20;
const RES = ['food', 'wood', 'coin'], piles = W => Object.values(W.towns).flatMap(({ s }) => RES.map(k => [s, k]));
export const spare = W => piles(W).reduce((n, [s, k]) => n + Math.max(0, s[k] - SPARE), 0);
export function cart(W) { const x = W.span; let n = cartCost(x); if (x.done || spare(W) < n) return false; while (n > 0) { const [s, k] = piles(W).sort((a, b) => b[0][b[1]] - a[0][a[1]])[0], q = Math.min(n, Math.max(1, Math.ceil((s[k] - SPARE) / 4))); s[k] -= q; n -= q; } x.carts++; x.jobs += CART; return true; }
export function finish(W) { const x = W.span; if (!x || x.done) return 0; x.done = grade(x); x.left = 0; const t = total(x); W.sends ||= {}; for (const k of GOODS) W.sends[k] = Math.max(W.sends[k] || 0, Math.floor(t[k] / 4)); W.better = x.done > (W.bridge || 0); W.bridge = Math.max(W.bridge || 0, x.done); return x.done; }
// every evening: a day of work in the valleys, and once the bridge is open a quarter of what they make comes home
export function evening(W) { let ev = null; if (W.span && !W.span.done) { useMap('span'); ev = tick(W.span); if (ev.last) ev.done = finish(W); } // the caller puts its own map back
  if (W.sends) { const h = W.towns.home.s, p = W.towns.pine?.s; h.food += W.sends.food; if (p) { h.stone += W.sends.stone; p.cloth += W.sends.cloth; } else h.coin += W.sends.stone + W.sends.cloth; } return ev; }
// ---------- inventions: each one is the answer to something the bridge needed. They work in every town, and show on its buildings ----------
export const INVENT = {
  wheel: { name: 'The water wheel', ask: 'How do you lift a stone that ten people cannot?', answer: 'You let the river pull the rope.', perk: 'Every workplace beside water makes half as much again, in every town.', look: 'Look for the wheels turning on the banks.', art: 'o_wheel' },
  glass: { name: 'Glass', ask: 'How do you keep working when the rain comes sideways?', answer: 'You melt sand from the river into windows.', perk: 'Farms, orchards and herbalists make half as much again, and snow, soggy banks and dry soil stop hurting them.', look: 'Look for the glasshouses beside the fields.', art: 'o_glass' },
  crane: { name: 'The crane', ask: 'How do you set the last stone in the very top of an arch?', answer: 'You build an arm longer than your own.', perk: '2 more jobs a day in every town, and nothing takes longer than a day to build.', look: 'Look for the crane wherever something is being built.', art: 'o_crane' },
};
export const picks = W => W.span?.done || W.bridge ? Math.max(0, Math.min(3, W.bridge || 0) - (W.towns.home.s.inv || []).length) : 0;
export function invent(W, id) { if (!picks(W) || !INVENT[id] || W.towns.home.s.inv.includes(id)) return false; for (const { s } of Object.values(W.towns)) (s.inv ||= []).push(id); return true; }
