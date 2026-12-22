// The game's rules, with no drawing and no clock: every function takes a plain-JSON state. See test/rules.test.mjs.
import { COLS, ROWS, RIVER, TREES, isRiver, inside } from './map.js';

export const TYPES = {
  cottage:    { name: 'Cottage',    cost: { wood: 4 },            days: 1, people: 0,  does: 'Home for 2. Grows into something bigger.', likes: 'Grows faster beside a bakery, tavern or garden house.' },
  farm:       { name: 'Farm',       cost: { wood: 5 },            days: 1, people: 0,  does: 'Makes food.', likes: 'Makes double beside clean river water.' },
  woodcutter: { name: 'Woodcutter', cost: { wood: 4, coin: 2 },   days: 1, people: 0,  does: 'Makes wood from each forest beside it.', likes: 'Must be beside forest.' },
  bakery:     { name: 'Bakery',     cost: { wood: 8, coin: 6 },   days: 1, people: 4,  does: 'Makes extra food from each farm beside it.', likes: 'Homes beside it grow faster.' },
  tavern:     { name: 'Tavern',     cost: { wood: 9, coin: 10 },  days: 1, people: 10, does: 'Earns coin from each home beside it.', likes: 'By the river, boats stop and spend too.' },
  sawmill:    { name: 'Sawmill',    cost: { wood: 10, coin: 8 },  days: 2, people: 14, does: 'Boosts woodcutters beside it, and catches logs floated from upstream.', likes: 'Must be beside the river.' },
  tannery:    { name: 'Tannery',    cost: { wood: 10, coin: 8 },  days: 2, people: 20, does: 'Earns the most coin, but muddies the river downstream.', likes: 'Must be beside the river. Keep farms upstream.' },
  watchtower: { name: 'Watchtower', cost: { wood: 12, coin: 12 }, days: 2, people: 26, does: 'Spots a river find every day, not every other day.', likes: 'Finds are bigger beside homes and a bakery.' },
};
export const HOMES = {
  row:    { name: 'Row house',    cost: { food: 12, wood: 8 },          does: 'Home for 6, and pays 3 coin.' },
  garden: { name: 'Garden house', cost: { food: 8, wood: 6, coin: 4 },  does: 'Home for 4. Everything beside it grows faster.' },
};
export const RANKS = [[0, 'Camp'], [8, 'Hamlet'], [20, 'Village'], [40, 'Market town'], [70, 'River city']];
export const BLOOM = 3, HOME_READY = 6, WORK_READY = 6, ALBUM_EVERY = 10;
const RES = ['food', 'wood', 'coin'];

// Each entry leaves something behind you can use: a gift now, or a perk for good.
export const FINDS = [
  { id: 'soil',    name: 'River soil',       clue: 'Crops are thirsty. Where is the water?',                 text: 'A farm beside clean water makes double.',              gift: { food: 6 } },
  { id: 'edge',    name: "Forest's edge",    clue: 'One forest is good for an axe. Two, though…',            text: 'A woodcutter works every forest it touches.',          gift: { wood: 8 } },
  { id: 'bread',   name: 'Fresh bread',      clue: 'Grain wants an oven next door.',                         text: 'A bakery makes extra food from each farm beside it.',  perk: 'Growing a home costs 3 less food.' },
  { id: 'smell',   name: 'Morning smell',    clue: 'Who would not want to wake up beside warm bread?',       text: 'Homes beside a bakery grow faster.',                   gift: { coin: 8 } },
  { id: 'banks',   name: 'Two banks',        clue: 'The far side of the river looks lonely.',                text: 'A town on both sides builds its own bridge.',          gift: { wood: 6, coin: 6 } },
  { id: 'tables',  name: 'Full tables',      clue: 'A tavern needs neighbors. Plural.',                      text: 'A tavern earns from every home beside it.',            perk: 'Every tavern earns 1 more coin.' },
  { id: 'welcome', name: 'River welcome',    clue: 'Boats would stop, if there were somewhere to stop for.', text: 'Boats tie up at a riverside tavern.',                  perk: 'River finds are worth 2 more.' },
  { id: 'sawdust', name: 'Sawdust and song', clue: 'The saw is quick, but the axe is far away.',             text: 'A sawmill boosts each woodcutter beside it.',          perk: 'New buildings cost 1 less wood.' },
  { id: 'logrun',  name: 'The log run',      clue: 'Wood floats. The river does the carrying.',              text: 'Riverside woodcutters send logs down to a sawmill.',   perk: 'Riverside woodcutters make 1 more wood.' },
  { id: 'garden',  name: 'Garden gossip',    clue: 'Put a garden in the thick of things.',                   text: 'A garden house speeds up everything beside it.',       gift: { food: 12 } },
  { id: 'murky',   name: 'Murky water',      clue: 'What does a tannery pour away, and who drinks it?',      text: 'Tanneries spoil the water for farms downstream.',      perk: 'Muddy water clears 1 tile sooner.' },
  { id: 'watch',   name: 'The early watch',  clue: 'A guard is happier with breakfast.',                     text: 'A watchtower beside a bakery wakes the whole town.',   perk: 'You get 4 jobs a day.' },
];

export function newGame() { return { v: 1, day: 1, food: 8, wood: 22, coin: 10, jobs: 3, next: 1, b: [], trees: [...TREES], found: [], finds: [], log: [], rank: 0 }; }
const has = (s, id) => s.found.includes(id);
export const at = (s, c, r) => s.b.find(b => b.c === c && b.r === r);
const NB = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const around = b => NB.map(([x, y]) => [b.c + x, b.r + y]).filter(([c, r]) => inside(c, r));
const near = (s, b) => around(b).map(([c, r]) => at(s, c, r)).filter(n => n && !n.wait);
export const isHome = b => b.t === 'cottage';
export const treesBy = (s, b) => around(b).filter(([c, r]) => s.trees.includes(c + ',' + r)).length;
const waterRows = b => around(b).filter(([c, r]) => isRiver(c, r)).map(([, r]) => r);
export const jobsPerDay = s => has(s, 'watch') ? 4 : 3;
export const peopleIn = b => b.wait || !isHome(b) ? 0 : b.form === 'row' ? 6 : b.form === 'garden' ? 4 : 2;
export const people = s => s.b.reduce((n, b) => n + peopleIn(b), 0);
export const unlocked = (s, t) => s.best >= TYPES[t].people || people(s) >= TYPES[t].people;

// river rows spoiled by tanneries: from where each one touches the water, 4 rows downstream
export function murkyRows(s) {
  const set = new Set(), len = has(s, 'murky') ? 3 : 4;
  for (const b of s.b) if (b.t === 'tannery' && !b.wait) { const w = Math.max(...waterRows(b)); for (let r = w; r <= Math.min(ROWS - 1, w + len); r++) set.add(r); }
  return set;
}
export const watchPower = (s, b) => 1 + near(s, b).reduce((n, x) => n + (x.t === 'bakery' ? 2 : isHome(x) ? 1 : 0), 0);

// what every building makes in a day, with the reasons (shown when you tap it)
export function rates(s) {
  const out = new Map(), murk = murkyRows(s);
  for (const b of s.b) {
    const o = { food: 0, wood: 0, coin: 0, grow: 0, why: [] }; out.set(b.id, o); if (b.wait) continue;
    const add = (k, n, t) => { if (n) { o[k] += n; o.why.push([k, n, t]); } }, nb = near(s, b), n = t => nb.filter(x => x.t === t).length, big = b.lvl > 1;
    const wet = waterRows(b), clean = wet.some(r => !murk.has(r));
    if (isHome(b)) add('coin', b.form === 'row' ? 3 : b.form === 'garden' ? 2 : 1, 'rent');
    if (b.t === 'farm') { add('food', big ? 4 : 2, 'fields'); if (clean) add('food', big ? 4 : 2, 'clean river'); else if (wet.length) add('food', -1, 'muddy river'); }
    if (b.t === 'woodcutter') { const t = treesBy(s, b); add('wood', t * (big ? 3 : 2), t > 1 ? t + ' forests' : 'forest'); if (wet.length && has(s, 'logrun')) add('wood', 1, 'the log run'); }
    if (b.t === 'sawmill') { add('wood', 1, 'offcuts'); add('wood', n('woodcutter') * (big ? 4 : 3), 'woodcutters beside it');
      const top = Math.min(...wet); add('wood', s.b.filter(x => x.t === 'woodcutter' && !x.wait && waterRows(x).some(r => r < top)).length * (big ? 3 : 2), 'logs from upstream'); }
    if (b.t === 'bakery') { add('food', 1, 'oven'); add('food', n('farm') * (big ? 4 : 2), 'farms beside it'); }
    if (b.t === 'tavern') { add('coin', 1, 'regulars'); add('coin', nb.filter(isHome).reduce((k, x) => k + (x.form === 'row' ? 3 : 2) + (big ? 1 : 0), 0), 'homes beside it'); if (wet.length) add('coin', big ? 4 : 2, 'river boats'); if (has(s, 'tables')) add('coin', 1, 'full tables'); }
    if (b.t === 'tannery') add('coin', big ? 9 : 6, 'leather');
    if (!done(b)) { add('grow', 1, 'time'); if (isHome(b)) { add('grow', Math.min(1, n('bakery')), 'warm bread'); add('grow', Math.min(1, n('tavern')), 'company'); } add('grow', Math.min(1, nb.filter(x => x.form === 'garden').length), 'garden house'); }
  }
  return out;
}
export const total = s => { const t = { food: 0, wood: 2, coin: 1 }; for (const o of rates(s).values()) for (const k of RES) t[k] += o[k]; return t; }; // 2 wood and 1 coin always drift in, so you can never be stuck
export const done = b => isHome(b) ? !!b.form : b.lvl > 1;
export const ready = b => !b.wait && !done(b) && b.grow >= (isHome(b) ? HOME_READY : WORK_READY);

export function cost(s, t) { const n = s.b.filter(b => b.t === t).length, c = {}; for (const [k, v] of Object.entries(TYPES[t].cost)) c[k] = Math.ceil(v * (1 + (t === 'cottage' ? .15 : .35) * n)); if (has(s, 'sawdust')) c.wood = Math.max(1, c.wood - 1); return c; }
export function growCost(s, b, form) { const up = 1 + .25 * s.b.filter(x => isHome(x) === isHome(b) && done(x)).length, c = {}, base = isHome(b) ? HOMES[form].cost : { wood: TYPES[b.t].cost.wood * 1.2, coin: (TYPES[b.t].cost.coin || 4) * 1.5 };
  for (const k in base) c[k] = Math.ceil(base[k] * up); if (isHome(b) && has(s, 'bread')) c.food -= 3; return c; }
export const canPay = (s, c) => Object.entries(c).every(([k, v]) => s[k] >= v);
const pay = (s, c) => { for (const k in c) s[k] -= c[k]; };

// '' when the spot is fine, otherwise why not
export function blocked(s, t, c, r, ignore) {
  if (!inside(c, r)) return 'Outside the valley'; if (isRiver(c, r)) return 'That is the river';
  const o = at(s, c, r); if (o && o.id !== ignore) return 'Already built on'; const b = { c, r };
  if (t === 'woodcutter' && !treesBy(s, b)) return 'Needs forest beside it';
  if ((t === 'sawmill' || t === 'tannery') && !waterRows(b).length) return 'Needs the river beside it';
  return '';
}
const clear = (s, c, r) => { const i = s.trees.indexOf(c + ',' + r); if (i >= 0) { s.trees.splice(i, 1); s.wood += 3; } };
export function build(s, t, c, r) {
  const k = cost(s, t); if (s.jobs < 1 || !unlocked(s, t) || blocked(s, t, c, r) || !canPay(s, k)) return null;
  pay(s, k); s.jobs--; clear(s, c, r); const b = { id: s.next++, t, c, r, wait: TYPES[t].days, lvl: 1, grow: 0, born: s.day, paid: k }; s.b.push(b); return b;
}
export function move(s, id, c, r) { const b = s.b.find(x => x.id === id); if (!b || s.jobs < 1 || (b.c === c && b.r === r) || blocked(s, b.t, c, r, id)) return false; s.jobs--; clear(s, c, r); b.c = c; b.r = r; b.born = s.day; return true; }
export function grow(s, id, form) {
  const b = s.b.find(x => x.id === id); if (!b || !ready(b) || s.jobs < 1 || (isHome(b) && !HOMES[form])) return false; const k = growCost(s, b, form); if (!canPay(s, k)) return false;
  pay(s, k); s.jobs--; for (const q in k) b.paid[q] = (b.paid[q] || 0) + k[q]; if (isHome(b)) b.form = form; else b.lvl = 2; noteBest(s); return true;
}
// taking something down gives everything back; it costs no job
export function remove(s, id) { const b = s.b.find(x => x.id === id); if (!b) return false; s.b.splice(s.b.indexOf(b), 1); for (const k in b.paid) s[k] += b.paid[k]; return true; }
const noteBest = s => { s.best = Math.max(s.best || 0, people(s)); };

const CHECK = {
  soil: (s, x) => s.b.some(b => b.t === 'farm' && !b.wait && waterRows(b).some(r => !x.murk.has(r))),
  edge: s => s.b.some(b => b.t === 'woodcutter' && !b.wait && treesBy(s, b) > 1),
  bread: s => s.b.some(b => b.t === 'bakery' && !b.wait && near(s, b).some(n => n.t === 'farm')),
  smell: s => s.b.some(b => b.t === 'bakery' && !b.wait && near(s, b).some(isHome)),
  banks: s => { const l = b => !b.wait && b.c < RIVER[b.r], q = b => !b.wait && b.c > RIVER[b.r]; return s.b.some(l) && s.b.some(q); },
  tables: s => s.b.some(b => b.t === 'tavern' && !b.wait && near(s, b).filter(isHome).length > 1),
  welcome: s => s.b.some(b => b.t === 'tavern' && !b.wait && waterRows(b).length),
  sawdust: s => s.b.some(b => b.t === 'sawmill' && !b.wait && near(s, b).some(n => n.t === 'woodcutter')),
  logrun: s => s.b.some(m => m.t === 'sawmill' && !m.wait && s.b.some(x => x.t === 'woodcutter' && !x.wait && waterRows(x).some(r => r < Math.min(...waterRows(m))))),
  garden: s => s.b.some(b => b.form === 'garden' && near(s, b).length > 1),
  murky: (s, x) => s.b.some(b => b.t === 'farm' && !b.wait && waterRows(b).some(r => x.murk.has(r))),
  watch: s => s.b.some(b => b.t === 'watchtower' && !b.wait && near(s, b).some(n => n.t === 'bakery')),
};

// ends the day; returns what happened so the screen can show it
export function endDay(s) {
  const ev = { made: [], opened: [], grew: [], found: [], find: null, rank: null, unlocked: [], album: false }, was = Object.keys(TYPES).filter(t => unlocked(s, t));
  for (const b of s.b) if (b.wait && !--b.wait) ev.opened.push(b.id);
  const R = rates(s), t = total(s);
  for (const b of s.b) { const o = R.get(b.id); if (ev.opened.includes(b.id)) b.born = s.day; const bloomed = b.grow >= BLOOM; b.grow += o.grow; if (isHome(b) && !b.form && !bloomed && b.grow >= BLOOM) ev.grew.push(b.id); if (o.food || o.wood || o.coin) ev.made.push({ id: b.id, food: o.food, wood: o.wood, coin: o.coin }); }
  for (const k of RES) s[k] = Math.max(0, s[k] + t[k]);
  const x = { murk: murkyRows(s) };
  for (const f of FINDS) if (!has(s, f.id) && CHECK[f.id](s, x)) { s.found.push(f.id); ev.found.push(f.id); for (const k in f.gift || {}) s[k] += f.gift[k]; }
  s.day++; s.jobs = jobsPerDay(s); noteBest(s);
  const towers = s.b.filter(b => b.t === 'watchtower' && !b.wait);
  if ((towers.length || s.day % 2) && s.finds.length < 3) { const h = (s.day * 7919) % 101, rows = [1, 3, 5, 7, 9, 11, 2, 6, 10].filter(r => !s.finds.some(f => f.r === r));
    ev.find = { id: s.day, r: rows[h % rows.length], k: RES[h % 3], n: 3 + h % 3 + (has(s, 'welcome') ? 2 : 0) + Math.max(0, ...towers.map(b => watchPower(s, b))), look: ['find_barrel', 'find_crate', 'find_chest'][h % 3] }; s.finds.push(ev.find); }
  while (s.rank + 1 < RANKS.length && s.best >= RANKS[s.rank + 1][0]) ev.rank = ++s.rank;
  ev.unlocked = Object.keys(TYPES).filter(t => unlocked(s, t) && !was.includes(t)); ev.album = s.day % ALBUM_EVERY === 1;
  return ev;
}
export function collect(s, id) { const i = s.finds.findIndex(f => f.id === id); if (i < 0) return null; const [f] = s.finds.splice(i, 1); s[f.k] += f.n; return f; }
