// Pinewood, the highland: a town that runs on water. You dig channels from sluices, and every rule here follows from four ideas:
// 1. a sluice gives only so much water  2. whoever is nearest to the sluice drinks first
// 3. water that falls down a cliff pushes harder  4. dirty trades spoil the water for everyone further along
import { RIVER, isRiver, isCrag, isCliff, level, inside } from './map.js';

const SPRING = 0, SUMMER = 1, AUTUMN = 2, WINTER = 3, NB = [[0, -1], [1, 0], [0, 1], [-1, 0]], K = (c, r) => c + ',' + r;
const has = (s, id) => s.found.includes(id), seasonOf = s => Math.floor((s.day - 1) / 6) % 4, L = (b, a) => a[Math.min(b.lvl, 3) - 1];
export const HIGH = {
  sluice:   { name: 'Sluice',      cost: { wood: 8, coin: 6 },            days: 0, people: 0,  art: ['sluice', 'sluice', 'sluice'], does: 'Lifts 6 water a day out of the river and into your channels.', likes: 'Must be beside the river or the lake. Then dig from it.', next: ['Gives 8 water a day.', 'Gives 10 water a day.'], drinks: [0, 0, 0] },
  house:    { name: 'Stone house', cost: { food: 6, wood: 8 },            days: 1, people: 0,  art: ['cottage_b', 'rowhouse', 'terrace'], does: 'Home for 6. Pays more the higher it stands. Without water only half stay, and muddy water means no rent.', likes: 'Wants clean water.', next: ['Home for 10.', 'Home for 16.'], drinks: [1, 2, 3] },
  garden:   { name: 'Water garden', cost: { wood: 8, coin: 4 },           days: 1, people: 0,  art: ['farm', 'farm_2', 'farm_3'], does: 'Makes 8 food.', likes: 'Muddy water halves the crop.', next: ['Makes 14 food.', 'Makes 22 food.'], drinks: [2, 3, 4] },
  wheel:    { name: 'Water wheel', cost: { wood: 10, coin: 8 },           days: 1, people: 0,  art: ['sawmill', 'sawmill_2', 'sawmill_3'], does: 'Saws wood with the water still flowing past, and once more for every fall it has come down. Drinks nothing.', likes: 'Low down, after a waterfall, before the thirsty ones. A second wheel on the same water gets half.', next: ['Half again as strong.', 'Twice as strong as a small wheel.'], drinks: [0, 0, 0] },
  quarry:   { name: 'Quarry',      cost: { food: 10, wood: 10, coin: 4 }, days: 1, people: 6,  art: ['quarry', 'quarry_2', 'quarry_3'], does: 'Cuts stone for Rivertown from each cliff beside it. Muddies the water further along.', likes: 'Must be beside a cliff. Best at the far end of a channel.', next: ['2 stone from each cliff.', '3 stone from each cliff.'], drinks: [1, 2, 3], dirty: true },
  windmill: { name: 'Wind pump',   cost: { food: 6, wood: 14, coin: 12 }, days: 2, people: 12, art: ['windmill', 'windmill_2', 'windmill_3'], does: 'Lifts 1 more water into the channel beside it, and 1 more for each terrace it stands above the valley floor.', likes: 'High up. Pumps within 2 tiles steal each other’s wind.', next: ['Lifts 1 more.', 'Lifts 2 more.'], drinks: [0, 0, 0] },
  inn:      { name: 'Traders’ inn', cost: { food: 14, wood: 12, coin: 12 }, days: 1, people: 12, art: ['tavern', 'tavern_2', 'tavern_3'], does: 'Earns 2 coin for each different kind of building on the same water.', likes: 'A mixed channel.', next: ['3 coin for each kind.', '4 coin for each kind.'], drinks: [1, 2, 3] },
  bath:     { name: 'Bathhouse',   cost: { food: 12, wood: 14, coin: 20 }, days: 2, people: 18, art: ['springhouse', 'springhouse_2', 'springhouse_3'], does: 'Earns 3 coin for each home on the same water.', likes: 'Nobody bathes in mud: it needs clean water.', next: ['4 coin for each home.', '6 coin for each home.'], drinks: [2, 3, 4] },
  reeds:    { name: 'Reed bed',    cost: { food: 6, coin: 14 },           days: 1, people: 18, art: ['reeds', 'reeds', 'reeds'], does: 'Cleans all the water that passes through it.', likes: 'Plant it on top of a channel, below the dirty trades.', next: [], drinks: [0, 0, 0], last: 1 },
  dyer:     { name: 'Dye house',   cost: { food: 14, wood: 12, coin: 16 }, days: 2, people: 24, art: ['tannery', 'tannery_2', 'tannery_3'], does: 'Earns 5 coin, and 9 more by dyeing 1 cloth from Rivertown a day. Muddies the water further along.', likes: 'The far end of a channel.', next: ['Earns 9 coin, and dyes 2 cloth for 18 more.', 'Earns 14 coin, and dyes 3 cloth for 27 more.'], drinks: [2, 3, 4], dirty: true },
};
for (const k in HIGH) Object.assign(HIGH[k], { place: 'pine', hi: true });
export const HIGH_SEASONS = [
  { name: 'Spring', up: ['Snowmelt: every sluice gives 2 more water'], down: [] },
  { name: 'Summer', up: ['Water gardens make 4 more food'], down: ['The river is low: every sluice gives 2 less water'] },
  { name: 'Autumn', up: ['Harvest: water gardens make 3 more food', 'Strong wind: pumps lift 1 more'], down: [] },
  { name: 'Winter', up: ['Bathhouses earn 2 more coin for each home', 'Quarries cut 1 more stone from each cliff'], down: ['Frost: water stops 10 tiles from its sluice'] },
];
export const FROST = 10;
export const sluices = s => [1, 1, 2, 3, 3, 4][s.rank]; // how many the town may have
export const isDug = (s, c, r) => s.ch.includes(K(c, r));
export const digCost = (c, r) => isCliff(c, r) ? { wood: 5, coin: 5 } : { wood: 1, coin: 1 };
const at = (s, c, r) => s.b.find(b => b.c === c && b.r === r), around = b => NB.map(([x, y]) => [b.c + x, b.r + y]).filter(([c, r]) => inside(c, r));
const cliffs = b => around(b).filter(([c, r]) => isCrag(c, r)).length;

export function canDig(s, c, r) {
  if (!inside(c, r)) return 'Outside the valley'; if (isRiver(c, r)) return 'That is the river'; if (isDug(s, c, r)) return 'Already dug'; if (at(s, c, r)) return 'Something stands there';
  const k = digCost(c, r); return s.wood < k.wood || s.coin < k.coin ? `Needs ${k.wood} wood and ${k.coin} coin` : '';
}
export function dig(s, c, r) { if (canDig(s, c, r)) return false; const k = digCost(c, r), t = s.trees.indexOf(K(c, r)); for (const q in k) s[q] -= k[q]; if (t >= 0) { s.trees.splice(t, 1); s.wood += 3; } s.ch.push(K(c, r)); return true; }
export function fill(s, c, r) { const i = s.ch.indexOf(K(c, r)); if (i < 0 || at(s, c, r)) return false; s.ch.splice(i, 1); const k = digCost(c, r); for (const q in k) s[q] += k[q]; return true; } // filling in gives everything back

export function hblocked(s, t, c, r, ignore) {
  const b = { c, r }; if (t === 'reeds') return !isDug(s, c, r) ? 'Plant it on a channel' : isCliff(c, r) ? 'Not on a waterfall' : ''; if (isDug(s, c, r)) return 'A channel runs here';
  if (t === 'sluice') { if (!around(b).some(([x, y]) => isRiver(x, y))) return 'Needs the river beside it'; if (ignore == null && s.b.filter(x => x.t === 'sluice').length >= sluices(s)) return 'No more sluices until the next rank'; }
  if (t === 'quarry' && !cliffs(b)) return 'Needs a cliff beside it'; return '';
}

// Where all the water goes. Returns every wet channel tile, and what each building gets
export function water(s) {
  const S = seasonOf(s), dug = new Set(s.ch), gates = s.b.filter(b => b.t === 'sluice' && !b.wait).sort((a, b) => a.id - b.id), gate = new Map(gates.map(b => [K(b.c, b.r), b])), live = (c, r) => dug.has(K(c, r)) || gate.has(K(c, r));
  const reed = new Set(s.b.filter(b => b.t === 'reeds' && !b.wait).map(b => K(b.c, b.r))), cells = new Map(), order = [], pool = {}, gives = {}, get = new Map(), users = {}, count = {};
  for (const b of gates) { gives[b.id] = Math.max(1, L(b, [6, 8, 10]) + [2, -2, 0, 0][S] + (has(s, 'runoff') ? 1 : 0) + (s.plan === 'gates' ? 2 : 0)); users[b.id] = []; count[b.id] = 0; const q = { c: b.c, r: b.r, d: 0, src: b.id, up: null, falls: 0, mud: false }; cells.set(K(b.c, b.r), q); order.push(q); }
  for (const q of order) { if (S === WINTER && q.d >= FROST) continue;
    for (const [x, y] of NB) { const c = q.c + x, r = q.r + y, k = K(c, r); if (!live(c, r) || cells.has(k)) continue; const f = isCliff(c, r), g = isCliff(q.c, q.r); if ((f || g) && y !== 1) continue; // over a cliff water only goes down
      const n = { c, r, d: q.d + 1, src: q.src, up: q, falls: q.falls + (f ? 1 : 0), mud: false, reed: q.reed || reed.has(k) }; cells.set(k, n); order.push(n); } }
  const beside = b => around(b).map(([c, r]) => cells.get(K(c, r))).filter(q => q && !isCliff(q.c, q.r)).sort((a, z) => a.d - z.d || a.src - z.src);
  const pumps = s.b.filter(b => b.t === 'windmill' && !b.wait), lift = b => s.plan === 'careful' ? 0 : Math.max(0, b.lvl + level(b.c, b.r) + (has(s, 'wind') ? 1 : 0) + (S === AUTUMN ? 1 : 0) - pumps.filter(x => x !== b && Math.abs(x.c - b.c) + Math.abs(x.r - b.r) <= 2).length);
  for (const b of pumps) { const q = beside(b)[0], n = lift(b); get.set(b.id, { need: 0, got: 0, lift: n, cell: q, src: q?.src }); if (q) gives[q.src] += n; }
  for (const k in gives) pool[k] = gives[k];
  const wants = s.b.filter(b => !b.wait && !['sluice', 'windmill', 'reeds'].includes(b.t)).sort((a, b) => a.id - b.id), touch = new Map(); for (const b of wants) for (const q of beside(b)) (touch.get(q) || touch.set(q, []).get(q)).push(b);
  const need = b => { const n = L(b, HIGH[b.t].drinks); return n && s.plan === 'careful' ? Math.max(1, n - 1) : n; };
  for (const q of order) { q.mud = !!q.up?.out; if (reed.has(K(q.c, q.r))) { q.cleaned = q.mud; q.mud = false; } q.out = q.mud;
    for (const b of touch.get(q) || []) { const n = need(b); if (!n || get.get(b.id)?.got) continue; if (pool[q.src] < n) { if (!get.has(b.id)) get.set(b.id, { need: n, got: 0, cell: q, src: q.src, mud: q.mud, left: pool[q.src] }); continue; }
      pool[q.src] -= n; get.set(b.id, { need: n, got: n, cell: q, src: q.src, mud: q.mud, falls: q.falls }); users[q.src].push(b); if (HIGH[b.t].dirty && s.plan !== 'clear') q.out = true; }
    q.left = pool[q.src];
    for (const b of touch.get(q) || []) if (b.t === 'wheel') { const w = q.left * (1 + q.falls), old = get.get(b.id); if (!old || w > old.push) get.set(b.id, { need: 0, got: 0, cell: q, src: q.src, push: w, left: q.left, falls: q.falls }); } }
  const wheels = {}; for (const b of wants.filter(b => b.t === 'wheel').sort((a, z) => (get.get(z.id)?.push || 0) - (get.get(a.id)?.push || 0) || a.id - z.id)) { const g = get.get(b.id); if (!g) continue; g.share = wheels[g.src] = (wheels[g.src] || 0) + 1; users[g.src].push(b); }
  for (const b of wants) if (!get.has(b.id)) get.set(b.id, { need: need(b), got: 0 });
  return { cells, order, gives, pool, get, users };
}

export const seats = b => L(b, [6, 10, 16]);
export const hpeople = (s, w = water(s)) => s.b.reduce((n, b) => n + (b.t !== 'house' || b.wait ? 0 : w.get.get(b.id).got ? seats(b) : seats(b) / 2), 0);

export function hrates(s) {
  const w = water(s), S = seasonOf(s), out = new Map(); let cloth = s.cloth;
  for (const b of s.b) { const o = { food: 0, wood: 0, coin: 0, stone: 0, cloth: 0, grow: 0, why: [], water: w.get.get(b.id) || { need: 0, got: 0 } }; out.set(b.id, o); if (b.wait) continue;
    const g = o.water, add = (k, n, t) => { if (n) { o[k] += n; o.why.push([k, n, t]); } }, wet = g.got > 0, h = level(b.c, b.r), kinds = () => new Set(w.users[g.src].map(x => x.t)).size, homes = () => w.users[g.src].filter(x => x.t === 'house').length;
    if (b.t === 'house' && wet) { if (!g.mud) { add('coin', 2 * b.lvl, 'rent'); add('coin', h * b.lvl, h > 1 ? 'the finest view' : 'the view'); } }
    if (b.t === 'garden' && wet) { add('food', L(b, [8, 14, 22]), 'beds'); if (has(s, 'reed') && g.cell.reed) add('food', 4, 'water from the reeds'); if (S === SUMMER) add('food', 4, 'summer sun'); if (S === AUTUMN) add('food', 3, 'harvest'); if (g.mud) add('food', -Math.floor(o.food / 2), 'muddy water'); }
    if (b.t === 'wheel' && g.push) { add('wood', Math.ceil(g.push * L(b, [.7, 1.1, 1.5]) / 2 ** (g.share - 1)), `${g.left} water${g.falls ? `, ${g.falls} fall${g.falls > 1 ? 's' : ''}` : ''}${g.share > 1 ? ', shared' : ''}`); if (has(s, 'twice')) add('wood', 3, 'used twice'); }
    if (b.t === 'quarry' && wet) { const k = cliffs(b); add('stone', k * (b.lvl + (S === WINTER ? 1 : 0)), k > 1 ? k + ' cliffs' : 'the cliff'); if (has(s, 'crag')) add('stone', 1, 'the corner stone'); add('coin', 3 * b.lvl, 'gravel'); }
    if (b.t === 'dyer' && wet) { add('coin', L(b, [5, 9, 14]), 'dyes'); const n = Math.min(b.lvl, cloth); if (n > 0) { cloth -= n; add('cloth', -n, 'to the dye vats'); add('coin', 9 * n, 'dyed cloth'); } }
    if (b.t === 'bath' && wet && !g.mud) add('coin', homes() * (L(b, [3, 4, 6]) + (S === WINTER ? 2 : 0)), 'homes on this water');
    if (b.t === 'inn' && wet) add('coin', kinds() * L(b, [2, 3, 4]), 'kinds on this water');
    const p = HPLANS.find(p => p.id === s.plan); if (p?.each) p.each(b, o, (k, n) => { n = n < 0 ? -Math.min(-n, Math.max(0, o[k])) : n; add(k, n, p.name.toLowerCase()); }, h);
  }
  return out;
}
const best = o => ['food', 'wood', 'coin'].sort((a, b) => o[b] - o[a])[0], lifted = (o, add, n) => { const k = best(o); if (o[k] > 0) add(k, n); };
export const HPLANS = [
  { id: 'gates', kind: 'make', name: 'Open the gates', up: 'Every sluice gives 2 more water', down: 'Water gardens make 3 less food', each: (b, o, add) => { if (b.t === 'garden') add('food', -3); } },
  { id: 'millers', kind: 'make', name: 'Millers’ season', up: 'Water wheels make half again as much', down: 'Homes pay nothing', each: (b, o, add) => { if (b.t === 'wheel') add('wood', Math.ceil(o.wood / 2)); if (b.t === 'house') add('coin', -99); } },
  { id: 'crews', kind: 'pace', name: 'Building season', up: '2 more jobs every day', down: 'Everything makes 2 less', each: (b, o, add) => lifted(o, add, -2) },
  { id: 'careful', kind: 'pace', name: 'Every drop counts', up: 'Everything drinks 1 less water, but at least 1', down: 'Wind pumps lift nothing' },
  { id: 'clear', kind: 'place', name: 'Clear water', up: 'Quarries and dye houses muddy nothing', down: 'They earn 4 less coin', each: (b, o, add) => { if (HIGH[b.t].dirty) add('coin', -4); } },
  { id: 'heights', kind: 'place', name: 'The high season', up: 'Everything on the top terrace makes 5 more', down: 'Everything on the valley floor makes 2 less', each: (b, o, add, h) => { if (h !== 1) lifted(o, add, h ? 5 : -2); } },
  { id: 'lowland', kind: 'place', name: 'The low season', up: 'Everything on the valley floor makes 5 more', down: 'Everything on the top terrace makes 2 less', each: (b, o, add, h) => { if (h !== 1) lifted(o, add, h ? -2 : 5); } },
];
for (const p of HPLANS) p.pine = true;

export const hdone = b => b.lvl >= (HIGH[b.t].last || 3);
export function hgrowCost(s, b) { const n = s.b.filter(x => x.lvl > b.lvl).length, up = 1 + .1 * n, base = b.lvl < 2 ? { food: 30, wood: 35, coin: 40 } : { food: 90, wood: 90, coin: 120, cloth: 8 }; return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, Math.ceil(v * (k === 'cloth' ? 1 + .05 * n : up))])); }
// would the town still have water for everyone if this one grew?
export function enough(s, b) { const w = water(s), q = structuredClone(s); q.b.find(x => x.id === b.id).lvl++; const v = water(q); return s.b.every(x => { const a = w.get.get(x.id), z = v.get.get(x.id); return !z?.need || z.got || (x.id !== b.id && !a.got); }); }

export const HCHECK = {
  crag: s => s.b.some(b => b.t === 'quarry' && !b.wait && cliffs(b) > 1), mason: s => s.b.some(b => b.t === 'quarry' && b.lvl > 1),
  wind: (s, w) => s.b.some(b => b.t === 'windmill' && !b.wait && level(b.c, b.r) > 1 && w.get.get(b.id)?.cell),
  runoff: (s, w) => s.b.some(b => b.t === 'garden' && w.get.get(b.id)?.got && w.get.get(b.id).falls),
  twice: (s, w) => s.b.some(b => { const g = b.t === 'wheel' && w.get.get(b.id); return g && g.push && w.users[g.src].some(x => { const q = w.get.get(x.id); return q.got && q.cell.d > g.cell.d; }); }),
  reed: (s, w) => w.order.some(q => q.cleaned) && s.b.some(b => ['garden', 'house', 'bath'].includes(b.t) && w.get.get(b.id)?.got && !w.get.get(b.id).mud && (() => { for (let q = w.get.get(b.id).cell; q; q = q.up) if (q.cleaned) return true; })()),
  lastdrop: (s, w) => Object.keys(w.pool).some(k => w.pool[k] === 0 && w.users[k].filter(b => w.get.get(b.id).got).length > 3),
  bigfall: (s, w) => s.b.some(b => b.t === 'wheel' && w.get.get(b.id)?.push && w.get.get(b.id).falls > 1),
};
const fed = (s, f) => { const w = water(s); return s.b.filter(b => w.get.get(b.id)?.got && f(b, w.get.get(b.id))).length; };
export const HGOALS = [
  { id: 'hclean', name: 'Clear as glass', text: n => `Have ${n} homes and gardens on clean water.`, count: s => fed(s, (b, g) => !g.mud && (b.t === 'house' || b.t === 'garden')), min: 3, max: 12 },
  { id: 'hfalls', name: 'Over the edge', text: n => `Have ${n} waterfalls of your own running.`, count: s => water(s).order.filter(q => isCliff(q.c, q.r)).length, min: 1, max: 5 },
  { id: 'hwheel', name: 'The big wheel', text: n => `Have one water wheel make ${n} wood in a day.`, count: s => { const R = hrates(s); return Math.max(0, ...s.b.filter(b => b.t === 'wheel').map(b => R.get(b.id).wood)); }, step: c => Math.ceil(c * .25) + 2, min: 10, max: 60 },
  { id: 'hdrink', name: 'Water for all', text: n => `Have ${n} buildings drinking.`, count: s => fed(s, () => true), min: 5, max: 18 },
  { id: 'hstone', name: 'Stone by the cartload', text: n => `Cut ${n} stone in one day.`, count: s => [...hrates(s).values()].reduce((n, o) => n + o.stone, 0), min: 4, max: 24, when: s => s.best >= 6 },
];
