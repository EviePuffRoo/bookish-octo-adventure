// The bay: the first zoom out. A map far larger than the screen, where you lay out whole quarters and what counts is who can reach whom.
// Across the water lies Skarn, the raiders' own harbor, after the same prizes. Rules only, on plain JSON; see test/bay.test.mjs.
import * as G from './rules.js';

// ---------- the land. '.' meadow, T forest, ^ rock, ~ shallow, * shallow with fish, = deep water, r river, m Rivertown, S Skarn ----------
export const LAND = [
  'TTTTT.rTTTTT^^^TTTT^',
  'TTTmmmrmmTT.^^.TTTT^',
  'TTTmmmrmmT....TTTTTT',
  'TT.mmmrmm....TTTTTTT',
  'T..mmmrmm.....TTTTT^',
  'TT.mmmrmmT....TTTT^^',
  'TTTmmmrmmTT..T.TT.^~',
  '......r..T.......~~~',
  'T.....r..TT...T~~~~=',
  '......r..TTT...~~*~=',
  'T.....r...T...~~~===',
  'TT....r......~~~====',
  'T.....r......=*~====',
  '......r~....~~======',
  'T.....~~~~==~~======',
  'TT....~~~~==========',
  'T.....~*~===========',
  'T.....~~===~~~~~====',
  '......~====~....~===',
  'T....~~===~~....~===',
  'T....~*===~~.T..~===',
  'T.....~====~~^.~~===',
  'TT....~~====~~~~====',
  '.T....~~============',
  '......*~=========~~~',
  'T......~~======~~SSS',
  'TT.....~=====~~SSSSS',
  '^T..T..~====~~SSSSSS',
  '^^T....=====~SSSSSSS',
  '^^^....=====~SSSSSSS',
  '^^T...^======~SSSSSS',
  'T^^...^======~SSSSSS',
  'TT^^.^^=======~SSSSS',
  'TTT^^^~=======~~SSSS',
];
export const COLS = 20, ROWS = LAND.length, HOME = [3, 1, 6, 6]; // where Rivertown itself stands on this map
// the sea wall fills this corner of the bay with new ground
export const FILL = [[6, 14], [7, 14], [8, 14], [9, 14], [6, 15], [7, 15], [8, 15], [9, 15], [6, 16], [7, 16], [8, 16], [9, 16]], FILLED = new Set(FILL.map(q => q.join()));
let walled = false; export const lay = B => { walled = !!B.great?.includes('wall'); }; // every rule below reads the land as this harbor has made it
export const tile = (c, r) => walled && FILLED.has(c + ',' + r) ? '.' : LAND[r]?.[c] ?? '^';
export const isWater = (c, r) => '~*='.includes(tile(c, r)), isLand = (c, r) => '.T'.includes(tile(c, r));
export const BRIDGES = [9, 12]; // the rows where a street may cross the river
export const AREAS = {
  mouth: { name: 'The river mouth', in: (c, r) => (c < 15 && r > 7 && r < 15) || FILLED.has(c + ',' + r) },
  pines: { name: 'The pine shore',  in: (c, r) => c > 8 && r < 8, text: 'Forest on every side, and a hidden cove at the end.', good: 'Best for timber yards.', at: [12.5, 4] },
  beach: { name: 'The long beach',  in: (c, r) => c < 7 && r > 14 && r < 24, text: 'A straight shore with fish close in, and level ground behind it.', good: 'Best for docks and homes.', at: [3, 19] },
  head:  { name: 'The headland',    in: (c, r) => c < 8 && r > 23, text: 'Rocky ground, with deep water right up to the shore.', good: 'Best for shipyards.', at: [3.6, 27.5] },
  gull:  { name: 'Gull Island',     in: (c, r) => c > 10 && c < 16 && r > 16 && r < 23, text: 'A green island in the middle of the bay. Only boats can reach it.', good: 'In boat reach of every shore.', at: [13.9, 19.6] },
};
export const areaAt = (c, r) => Object.keys(AREAS).find(k => AREAS[k].in(c, r)) || null;

// ---------- quarters: six plots each, three by two or two by three ----------
export const PLOTS = 6;
export const KINDS = {
  homes:   { name: 'Homes',        one: 'homes', cost: { wood: 20, coin: 10 },  makes: 'hands', does: 'Twelve pairs of hands for the quarters in reach. Eats 6 fish a day.', best: 'In reach of everything that needs hands.', needs: ['food'] },
  docks:   { name: 'Fish docks',   one: 'fish docks', cost: { wood: 20, coin: 15 }, makes: 'food', does: 'Catches 3 for each plot on the water, and 5 for each shoal in reach of its nets. Gives one ship a berth.', best: 'With its long side on the water, near a shoal.', needs: ['hands'] },
  timber:  { name: 'Timber yard',  one: 'a timber yard', cost: { wood: 10, coin: 20 },  makes: 'wood', does: 'Cuts 2 wood for each forest tile around it.', best: 'Wrapped in forest. The trees grow back, so they stay.', needs: ['hands'] },
  yard:    { name: 'Shipyard',     one: 'a shipyard', cost: { wood: 40, coin: 30 }, makes: 'ship', does: 'Builds ships from 8 wood a day. With 5 sailcloth a day as well it goes twice as fast. Gives one ship a berth.', best: 'Must touch deep water, and there is not much of that.', needs: ['hands', 'wood', 'cloth'] },
  loft:    { name: 'Sail lofts',   one: 'sail lofts', cost: { wood: 25, coin: 25 }, makes: 'cloth', does: 'Weaves 1 sailcloth for each open meadow tile around it.', best: 'With open ground on every side. Leave it some room.', needs: ['hands'] },
  market:  { name: 'Market',       one: 'a market', cost: { wood: 30, coin: 20 }, makes: 'coin', does: 'Earns 1 coin for each kind of quarter in reach, and 3 for each quarter of homes. Homes in reach of a market do better too.', best: 'In the middle of everything.', needs: ['hands'] },
  landing: { name: 'River landing', one: 'the river landing', makes: 'cargo', does: 'Rivertown’s boats unload here. You choose what they bring.', best: 'A bigger Rivertown sends more.', needs: [] },
};
// the purpose a finished quarter can be given. It stays: that is what makes two harbors different
export const PURPOSE = {
  homes:  { a: ['Sailors’ rows', '18 pairs of hands instead of 12'], b: ['Merchants’ houses', 'Pay 6 more coin a day while they have fish and a market'] },
  docks:  { a: ['Smokehouses', 'Half as much fish again'], b: ['Trading quay', 'Berths for 2 more ships'] },
  timber: { a: ['Great saws', 'Half as much wood again'], b: ['Carpenters', 'Everything you build takes a day less. One yard of them is enough'] },
  loft:   { a: ['Broad looms', 'Half as much sailcloth again'], b: ['Fine cloth', 'Earns 1 coin for each sailcloth it weaves'] },
  yard:   { a: ['Big ships', 'Every ship you have carries 2 more'], b: ['Second slipway', 'Builds ships twice as fast'] },
  market: { a: ['Guildhall', 'Twice the coin'], b: ['Depot', 'Joins up everything in its reach, as if it all stood next door'] },
};
export const GOODS = ['food', 'wood', 'cloth', 'coin'], WORD = { food: 'fish', wood: 'wood', cloth: 'sailcloth', coin: 'coin', hands: 'hands' };
export const REACH = 5, SAIL = 12, CARRY = 5, FARE = 3;
export const RANKS = [[0, 'Landing'], [18, 'Fishing harbor'], [48, 'Harbor town'], [90, 'Port'], [150, 'Great port']];

// ---------- the prizes: only one harbor can have each ----------
export const PRIZES = {
  nets:   { name: 'The herring charter', text: 'The right to follow the big shoals.', perk: 'Every fish dock catches 4 more.', k: 'food', art: 'z_nets' },
  light:  { name: 'The lighthouse', text: 'The old keeper will light the lamp for one harbor only.', perk: 'Your boats reach 8 tiles further.', k: 'coin', art: 'z_light' },
  family: { name: 'The shipwright’s family', text: 'Four generations, and they can only live in one place.', perk: 'Every shipyard works half as fast again.', k: 'wood', art: 'z_family' },
  salt:   { name: 'The salt pans', text: 'White gold, drying in the sun.', perk: 'Every fish dock earns 3 coin.', k: 'food', art: 'z_salt' },
  guild:  { name: 'The guild’s seal', text: 'The merchants’ guild keeps one house on this coast.', perk: 'Every market earns 6 more coin.', k: 'coin', art: 'z_guild' },
  mail:   { name: 'The royal mail', text: 'Letters, parcels, and a flag to fly.', perk: 'Every ship out trading earns 3 more coin.', k: 'coin', art: 'z_mail' },
  road:   { name: 'The road builders', text: 'They say they can pave a swamp.', perk: 'Your carts reach 2 tiles further.', k: 'wood', art: 'z_road' },
  flax:   { name: 'Flax from the far isles', text: 'One sack of seed. It never came this way before.', perk: 'Every sail loft weaves 5 more.', k: 'cloth', art: 'z_flax' },
  crew:   { name: 'The master builder', text: 'She has built nine harbors, and wants to retire in the tenth.', perk: 'One more crew, for good.', k: 'wood', art: 'z_crew' },
  bell:   { name: 'The great bell', text: 'Cast for a cathedral that was never finished.', perk: 'Every quarter of homes gives 4 more hands.', k: 'coin', art: 'z_bell' },
  gull:   { name: 'The deed to Gull Island', text: 'The last lord of the island plays cards, badly.', perk: 'Gull Island is yours to build on.', k: 'food', art: 'z_gull' },
  forest: { name: 'The old forest rights', text: 'Signed by a king nobody remembers.', perk: 'Every timber yard cuts 6 more.', k: 'wood', art: 'z_forest' },
  holds:  { name: 'The deep hulls', text: 'Drawings for a ship with a cellar.', perk: 'Every ship carries 2 more.', k: 'cloth', art: 'z_holds' },
};
// what Skarn and you race for once every one of those has found a home: colors to wear, and shiploads that somebody at home can use
Object.assign(PRIZES, {
  sail_leaf:  { type: 'look', of: 'sails', name: 'Green sails', text: 'Dyed with something the dyer will not name.', perk: 'Your ships may wear them.', k: 'cloth', art: 'ship_se' },
  sail_gold:  { type: 'look', of: 'sails', name: 'Golden sails', text: 'You can see them from the next country.', perk: 'Your ships may wear them.', k: 'coin', art: 'ship_se' },
  sail_plum:  { type: 'look', of: 'sails', name: 'Purple sails', text: 'Ten thousand sea snails, and one very patient family.', perk: 'Your ships may wear them.', k: 'food', art: 'ship_se' },
  sail_night: { type: 'look', of: 'sails', name: 'Night sails', text: 'Nobody sees them come home, only the lanterns.', perk: 'Your ships may wear them.', k: 'wood', art: 'ship_se' },
  roof_slate: { type: 'look', of: 'roofs', name: 'Slate roofs', text: 'Blue in the rain, silver in the sun.', perk: 'Every home on the bay may wear them.', k: 'wood', art: 'rowhouse' },
  roof_moss:  { type: 'look', of: 'roofs', name: 'Moss roofs', text: 'The goats approve.', perk: 'Every home on the bay may wear them.', k: 'food', art: 'rowhouse' },
  roof_plum:  { type: 'look', of: 'roofs', name: 'Plum roofs', text: 'A whole harbor the color of evening.', perk: 'Every home on the bay may wear them.', k: 'coin', art: 'rowhouse' },
  roof_straw: { type: 'look', of: 'roofs', name: 'Golden thatch', text: 'Warm, dry, and full of sparrows.', perk: 'Every home on the bay may wear them.', k: 'cloth', art: 'rowhouse' },
  load_stone: { type: 'load', name: 'A barge of cut stone', text: 'Already squared, and looking for a town with plans.', good: 'stone', k: 'food', art: 'z_salt' },
  load_cloth: { type: 'load', name: 'Bolts of fine cloth', text: 'Woven for a wedding that was called off.', good: 'cloth', k: 'wood', art: 'z_flax' },
  load_cargo: { type: 'load', name: 'A merchant’s whole cargo', text: 'She wants to sell all of it, today, to one buyer.', good: 'cargo', k: 'coin', art: 'crates' },
  load_sails: { type: 'load', name: 'A shipwreck’s timbers', text: 'Good oak, floating just off the point.', good: 'cargo', k: 'cloth', art: 'stack' },
});
export const UNIQUE = Object.keys(PRIZES).filter(p => !PRIZES[p].type), lookOf = p => p?.split('_')[1];
export const loadSize = B => 10 + 3 * (B.level || 0); // a stronger Skarn means a better shipload
export const perk = (B, p) => { const P = PRIZES[p], n = loadSize(B); return P.perk || (P.good === 'stone' ? `${n} stone for Rivertown’s masterworks.` : P.good === 'cloth' ? `${n} cloth for Pinewood’s masterworks.` : `${6 * n} wood and ${3 * n} sailcloth for the harbor.`); };
export const DAYS = 8, GAP = 12, FIRST = 14;
// the year on the bay: each season favors one kind of work, so what you can win depends on when the race is run
export const season = B => G.season({ day: B.day });
export const YEAR = [['Spring', 'The herring run', 'Each shoal gives 3 more fish.'], ['Summer', 'Fair winds', 'Every ship carries 1 more.'], ['Autumn', 'The flax harvest', 'Every sail loft weaves 4 more.'], ['Winter', 'Hard ground, cold water', 'Every timber yard cuts 4 more. Docks catch 1 less for each plot on the water.']];

// ---------- a new bay ----------
export const start = (day, seed = 7) => ({ v: 1, day, b: [{ id: 1, k: 'landing', c: 4, r: 10, w: 2, h: 2, n: PLOTS, born: 0 }], next: 2, food: 20, wood: 70, cloth: 0, coin: 80, bring: 'wood', crews: 2, jobs: [], known: ['homes', 'docks'], land: ['mouth'], picks: 0, rank: 0, ships: 0, hull: 0, send: 0, seed, deck: null, round: 0, level: 0, best: 0, slump: 0, war: null, mine: [], theirs: [], looks: [], wear: {}, trade: 'coin', news: ['open', 'reach'] });
// harbors from before Skarn learned to be a fair rival
export function fix(B) { if (!B || B.level != null) return; B.level = B.mine.length; if (B.mine.includes('crew')) B.crews++; B.best = 0; B.slump = 0; B.looks = []; B.wear = {}; B.trade = 'coin'; if (B.war?.wait) B.war.wait = Math.max(B.war.wait, GAP); if (B.ships) B.news.push('fair'); }
export const OPEN_RANK = 3;
const busyBridge = W => !!W.span && !W.span.done;
export const ready = W => !W.bay && W.towns.home.s.rank >= OPEN_RANK && !busyBridge(W);
export const open = (W, seed = 1 + Math.floor(Math.random() * 1e6)) => { if (!ready(W)) return false; W.bay = start(W.towns.home.s.day, seed); return true; };
const has = (B, p) => B.mine.includes(p), rng = B => () => (B.seed = (B.seed * 16807) % 2147483647) / 2147483647;

// ---------- where things may stand ----------
export const cells = b => { const o = []; for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) o.push([b.c + x, b.r + y]); return o; };
export const ring = b => { const o = []; for (let y = -1; y <= b.h; y++) for (let x = -1; x <= b.w; x++) if (x < 0 || y < 0 || x === b.w || y === b.h) o.push([b.c + x, b.r + y]); return o; };
const sides = (c, r) => [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]];
export const at = (B, c, r) => B.b.find(b => c >= b.c && r >= b.r && c < b.c + b.w && r < b.r + b.h) || null;
export const wet = b => cells(b).filter(([c, r]) => sides(c, r).some(q => isWater(...q))).length;
export const deep = b => cells(b).some(([c, r]) => sides(c, r).some(q => tile(...q) === '='));
export const owned = (B, c, r) => { const a = areaAt(c, r); return !!a && B.land.includes(a); };
export const woods = (B, b) => ring(b).filter(([c, r]) => tile(c, r) === 'T' && !at(B, c, r)).length;
export const meadow = (B, b) => ring(b).filter(([c, r]) => tile(c, r) === '.' && !at(B, c, r)).length;
export const shoals = b => { let n = 0; for (let r = b.r - 3; r < b.r + b.h + 3; r++) for (let c = b.c - 3; c < b.c + b.w + 3; c++) if (tile(c, r) === '*') n++; return n; };
export function blocked(B, k, c, r, w, h) { const b = { c, r, w, h };
  for (const [x, y] of cells(b)) { const t = tile(x, y); if (isWater(x, y)) return 'That is the sea'; if (t === 'r') return 'That is the river'; if (t === 'm') return 'Rivertown stands here'; if (t === 'S') return 'That is Skarn’s shore'; if (t === '^') return 'Solid rock'; if (!owned(B, x, y)) return 'Not your land yet'; if (at(B, x, y)) return 'Something stands there'; }
  if (k === 'docks' && !wet(b)) return 'Must be on the water'; if (k === 'yard' && !deep(b)) return 'Must touch deep water'; if (k === 'timber' && !woods(B, b)) return 'Needs forest around it'; return ''; }

// ---------- who can reach whom: carts follow the streets, boats cross the water ----------
const V = (x, y) => y * 64 + x, spots = b => { const o = []; for (let x = b.c; x <= b.c + b.w; x++) for (const y of [b.r, b.r + b.h]) o.push(V(x, y)); for (let y = b.r + 1; y < b.r + b.h; y++) for (const x of [b.c, b.c + b.w]) o.push(V(x, y)); return o; };
const dry = (c, r) => '.Tm'.includes(tile(c, r));
function streets(own) { return k => { const x = k % 64, y = k >> 6, o = []; const go = (nx, ny, p, q, cross) => { if (nx < 0 || ny < 0 || nx > COLS || ny > ROWS) return; const A = own.get(p[1] * 64 + p[0]), Z = own.get(q[1] * 64 + q[0]); if (A && A === Z) return; const a = dry(...p), z = dry(...q); if (!a && !z && !cross) return; o.push([V(nx, ny), a && z ? 1 : 1.001]); };
  go(x + 1, y, [x, y - 1], [x, y], tile(x, y) === 'r' && BRIDGES.includes(y)); go(x - 1, y, [x - 1, y - 1], [x - 1, y], tile(x - 1, y) === 'r' && BRIDGES.includes(y)); go(x, y + 1, [x - 1, y], [x, y]); go(x, y - 1, [x - 1, y - 1], [x, y - 1]); return o; }; }
function spread(from, nexts, max) { const dist = new Map(from.map(k => [k, 0])), prev = new Map(); let edge = from.map(k => [0, k]); while (edge.length) { edge.sort((a, b) => b[0] - a[0]); const [d, k] = edge.pop(); if (d > dist.get(k)) continue; for (const [n, w] of nexts(k)) { const t = d + w; if (t > max + .5 || t >= (dist.get(n) ?? 1e9)) continue; dist.set(n, t); prev.set(n, k); edge.push([t, n]); } } return { dist, prev }; }
const seaNext = k => { const x = k % 64, y = k >> 6, o = []; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const c = x + dx, r = y + dy; if (c < 0 || c >= COLS || !isWater(c, r) || (dx && dy && (!isWater(x + dx, y) || !isWater(x, y + dy)))) continue; o.push([V(c, r), dx && dy ? 1.4 : 1]); } return o; };
export const quayTiles = b => quays(b).map(k => [k % 64, k >> 6]);
const quays = b => [...new Set(cells(b).flatMap(([c, r]) => sides(c, r)).filter(q => isWater(...q)).map(q => V(...q)))];
const back = (S, k) => { const o = []; for (let q = k; q !== undefined; q = S.prev.get(q)) o.unshift([q % 64, q >> 6]); return o; };
export const cartReach = B => REACH + (has(B, 'road') ? 2 : 0), boatReach = B => SAIL + (has(B, 'light') ? 8 : 0);
let memo = {};
export function links(B) { lay(B); // every pair in reach of each other, with the way between them
  const key = JSON.stringify([B.b.map(b => [b.id, b.c, b.r, b.w, b.h, b.k === 'market' && b.as === 'b' && b.n >= PLOTS]), cartReach(B), boatReach(B), walled]); if (memo.key === key) return memo.out;
  const own = new Map(); for (const b of B.b) for (const [c, r] of cells(b)) own.set(r * 64 + c, b.id); const next = streets(own), out = new Map(), put = (a, b, q) => { const k = a.id < b.id ? a.id + ':' + b.id : b.id + ':' + a.id, old = out.get(k); if (!old || q.d < old.d) out.set(k, { a: Math.min(a.id, b.id), b: Math.max(a.id, b.id), ...q }); };
  B.b.forEach((a, i) => { const land = spread(spots(a), next, cartReach(B)), q = quays(a), sea = q.length ? spread(q, seaNext, boatReach(B)) : null;
    for (const b of B.b.slice(i + 1)) { const near = (S, L) => L.map(k => [S.dist.get(k) ?? 1e9, k]).sort((x, y) => x[0] - y[0])[0]; const l = near(land, spots(b)); if (l[0] <= cartReach(B) + .5) put(a, b, { d: l[0], by: 'cart', way: back(land, l[1]) });
      if (sea) { const Q = quays(b); if (Q.length) { const w = near(sea, Q); if (w[0] <= boatReach(B)) put(a, b, { d: Math.max(1, w[0] / 2), by: 'boat', way: back(sea, w[1]).map(([x, y]) => [x + .5, y + .5]) }); } } } });
  for (const m of B.b.filter(b => b.k === 'market' && b.as === 'b' && b.n >= PLOTS)) { const L = [...out.values()].filter(q => !q.via && (q.a === m.id || q.b === m.id)).map(q => q.a === m.id ? q.b : q.a), by = id => B.b.find(b => b.id === id); L.forEach((x, i) => L.slice(i + 1).forEach(y => put(by(x), by(y), { d: 6, by: 'depot', via: m.id, way: [] }))); }
  memo = { key, out }; return out; }
export const seaWay = (from, to) => { const S = spread([V(...from)], seaNext, 60), k = V(...to); return S.dist.has(k) ? back(S, k).map(([x, y]) => [x + .5, y + .5]) : null; };
export const linked = (B, b) => [...links(B).values()].filter(q => q.a === b.id || q.b === b.id).map(q => ({ ...q, to: B.b.find(x => x.id === (q.a === b.id ? q.b : q.a)) })).sort((x, y) => x.d - y.d);

// ---------- a day's work, worked out from the map ----------
// what comes down the river: 6 from the traders every day, and the rest out of the towns' own stores, as long as they can spare it
export const SPARE = 60, TRADERS = 6;
// what the coast sends home (see coast.js); named here so the two files need not know each other's insides
const PERK = { gifts: W => { const h = W.bay?.held || [], o = {}; if (h.includes('seal')) o.food = 12; if (h.includes('drift')) o.wood = 12; if (h.includes('weavers')) o.cloth = 6; return o; } };
export const hauls = W => { const B = W.bay, o = []; if (!B) return o; const h = W.towns.home.s, p = W.towns.pine?.s; if (B.bring && !B.drill?.home) o.push({ id: 'home', k: B.bring, n: Math.max(0, Math.min(4 * h.rank, (h[B.bring] || 0) - SPARE)) }); if (p && B.pine && !B.drill?.pine) o.push({ id: 'pine', k: B.pine, n: Math.max(0, Math.min(4 * p.rank, (p[B.pine] || 0) - SPARE)) }); return o; };
export const draws = (W, id) => { const o = {}; for (const q of hauls(W)) if (q.id === id && q.n) o[q.k] = (o[q.k] || 0) + q.n; return o; };
export const cargo = W => { const o = {}; if (W.bay?.bring) o[W.bay.bring] = TRADERS; for (const q of hauls(W)) o[q.k] = (o[q.k] || 0) + q.n; for (const [k, n] of Object.entries(PERK.gifts(W))) o[k] = (o[k] || 0) + n; return o; };
export function flow(B, carry = 8) { if (typeof carry === 'number') carry = B.bring ? { [B.bring]: carry } : {}; const S = season(B);
  const L = [...links(B).values()].sort((x, y) => x.d - y.d || x.a - y.a || x.b - y.b), by = new Map(B.b.map(b => [b.id, b])), Q = new Map(B.b.map(b => [b.id, { b, f: Math.min(1, b.n / PLOTS), want: {}, got: {}, out: {}, from: [], near: [], tidy: [] }]));
  for (const q of L) { Q.get(q.a).near.push(by.get(q.b)); Q.get(q.b).near.push(by.get(q.a)); }
  const moves = [], share = (k, have, want) => { for (const q of L) for (const [s, t] of [[q.a, q.b], [q.b, q.a]]) { const n = Math.min(have.get(s) || 0, (want.get(t) || 0) - (Q.get(t).got[k] || 0)); if (n < .01) continue; have.set(s, have.get(s) - n); const o = Q.get(t); o.got[k] = (o.got[k] || 0) + n; moves.push({ k, from: s, to: t, n, by: q.by, way: q.a === s ? q.way : [...q.way].reverse(), via: q.via }); } return have; };
  const each = (f, k) => new Map([...Q.values()].map(q => [q.b.id, f(q)]).filter(q => q[1] > 0)), ask = (k, f) => { const m = each(f); for (const [id, n] of m) Q.get(id).want[k] = n; return m; }, met = (q, k) => q.want[k] ? Math.min(1, (q.got[k] || 0) / q.want[k]) : 1;
  share('hands', each(q => q.b.k === 'homes' ? Math.round(q.f * ((q.b.as === 'a' ? 18 : 12) + (has(B, 'bell') ? 4 : 0))) : 0), ask('hands', q => q.b.k !== 'homes' && q.b.k !== 'landing' ? q.b.n : 0));
  const plus = (q, k, n, t) => { if (n) q.tidy.push([k, n, t]); return n; };
  for (const q of Q.values()) { const { b, f } = q, w = met(q, 'hands'), raw = (k, L) => { let n = L.reduce((m, [x, t]) => m + plus(q, k, x, t), 0); q.full = n; q.out[k] = Math.round(n * f * w); };
    if (b.k === 'docks') { const L = [[S === 3 ? -wet(b) : 0, 'cold water'], [S === 0 ? 3 * shoals(b) : 0, 'the herring run'], [3 * wet(b), `${wet(b)} plot${wet(b) > 1 ? "s" : ""} on the water`], [5 * shoals(b), shoals(b) > 1 ? `${shoals(b)} shoals` : 'a shoal'], [has(B, 'nets') ? 4 : 0, 'the herring charter']], n = L.reduce((m, x) => m + x[0], 0); raw('food', [...L, [b.as === 'a' ? Math.round(n / 2) : 0, 'smokehouses']]); if (has(B, 'salt')) q.out.coin = Math.round(3 * f * w); }
    if (b.k === 'timber') { const t = woods(B, b), L = [[2 * t, `${t} forest tiles`], [S === 3 ? 4 : 0, 'hard ground'], [has(B, 'forest') ? 6 : 0, 'the old forest rights']], n = L.reduce((m, x) => m + x[0], 0); raw('wood', [...L, [b.as === 'a' ? Math.round(n / 2) : 0, 'great saws']]); }
    if (b.k === 'loft') { const t = meadow(B, b), L = [[t, `${t} open meadow tiles`], [S === 2 ? 4 : 0, 'the flax harvest'], [has(B, 'flax') ? 5 : 0, 'flax from the far isles']], n = L.reduce((m, x) => m + x[0], 0); raw('cloth', [...L, [b.as === 'a' ? Math.round(n / 2) : 0, 'broad looms']]); if (b.as === 'b') q.out.coin = q.out.cloth; }
    if (b.k === 'market') { const N = q.near.filter(x => x.n > 0), kinds = new Set(N.map(x => x.k)).size, homes = N.filter(x => x.k === 'homes').length, L = [[kinds, `${kinds} kinds of quarter in reach`], [3 * homes, `${homes} quarter${homes > 1 ? 's' : ''} of homes`], [has(B, 'guild') ? 6 : 0, 'the guild’s seal']], n = L.reduce((m, x) => m + x[0], 0); raw('coin', [...L, [b.as === 'a' ? n : 0, 'the guildhall']]); }
    if (b.k === 'landing') Object.assign(q.out, carry); }
  const left = {}, spare = (k, want) => { const h = share(k, each(q => q.out[k] || 0), want); left[k] = [...h.values()].reduce((n, x) => n + x, 0); };
  spare('food', ask('food', q => q.b.k === 'homes' ? q.b.n : 0)); spare('wood', ask('wood', q => q.b.k === 'yard' ? Math.round(8 * q.f) : 0)); spare('cloth', ask('cloth', q => q.b.k === 'yard' ? Math.round(5 * q.f) : 0));
  left.coin = 1; let hull = 0;
  for (const q of Q.values()) { const { b } = q; q.fed = met(q, 'food') > .99; q.thrive = b.k === 'homes' && b.n >= PLOTS && q.fed && q.near.some(x => x.k === 'market' && x.n > 0);
    if (b.k === 'homes') { const L = [[q.fed && b.n ? 1 : 0, 'rent'], [q.thrive ? 2 : 0, 'a market in reach'], [q.thrive && b.as === 'b' ? 6 : 0, 'merchants']]; q.out.coin = Math.round(L.reduce((m, x) => m + plus(q, 'coin', x[0], x[1]), 0) * q.f); }
    if (b.k === 'yard' && b.n >= PLOTS) { const h = met(q, 'hands'), w = met(q, 'wood'), c = met(q, 'cloth'); q.speed = h * (w * .6 + Math.min(w, c) * .4) * (b.as === 'b' ? 2 : 1) * (has(B, 'family') ? 1.5 : 1); hull += q.speed; }
    left.coin += q.out.coin || 0; q.ok = ['hands', 'food', 'wood'].every(k => met(q, k) > .99); q.met = k => met(q, k); }
  return { Q, moves, left, hull }; }
export const berths = B => B.b.reduce((n, b) => n + (b.n < PLOTS ? 0 : b.k === 'landing' || b.k === 'yard' ? 1 : b.k === 'docks' ? b.as === 'b' ? 3 : 1 : 0), 0) + (did(B, 'quay') ? 4 : 0);
export const did = (B, g) => !!B.great?.includes(g);
export const hullOf = B => B.ships ? 5 + Math.floor(B.ships / 3) : 3, hold = B => CARRY + (has(B, 'holds') ? 2 : 0) + (B.b.some(b => b.k === 'yard' && b.as === 'a') ? 2 : 0) + (season(B) === 1 ? 1 : 0), fare = B => FARE + (has(B, 'mail') ? 3 : 0) + (B.held?.includes('toll') ? 2 : 0);
// what the towns do for the harbor is decided once a season, and then runs by itself
const year = d => Math.floor((d - 1) / G.SEASON_DAYS);
export const mayOrder = B => B.ordered == null || year(B.day) !== year(B.ordered) || B.day === B.ordered;
export function order(B, town, k) { if (!mayOrder(B)) return false; B.ordered = B.day; const key = town === 'home' ? 'bring' : 'pine'; if (k === 'drill') (B.drill ||= {})[town] = 1; else { if (B.drill) delete B.drill[town]; B[key] = k; } return true; }
export const cap = B => 150 + 60 * B.rank + (B.held?.includes('beacon') ? 100 : 0), plots = B => B.b.reduce((n, b) => n + (b.k === 'landing' ? 0 : b.n + (b.as ? 3 : 0)), 0);
export const fleet = B => B.ships + (did(B, 'flag') ? 4 : 0); // the flagship counts as four
export const sending = B => B.war && !B.war.wait ? Math.min(B.send, fleet(B)) : 0, racing = B => sending(B) + (B.war && !B.war.wait ? B.war.hired || 0 : 0);
export const home = B => Math.floor((fleet(B) - sending(B)) / 3); // stone or cloth a day: one for every three ships
export const trading = B => fleet(B) - sending(B); // ships that are not racing earn coin, or carry something home
export const hireCost = B => 30 + 25 * (B.war?.hired || 0) + 10 * B.level;
export function hire(B) { const c = hireCost(B); if (!B.war || B.war.wait || B.coin < c) return false; B.coin -= c; B.war.hired = (B.war.hired || 0) + 1; return true; }
export function total(B, carry) { const F = flow(B, carry), t = { ...F.left }; if (B.trade !== 'stone' && B.trade !== 'cloth') t.coin += trading(B) * fare(B); for (const k of GOODS) t[k] = Math.round(t[k] || 0); return t; }

// ---------- where a quarter would have all it needs: worked out from every quarter that has something to spare ----------
export function reachOf(B, b) { lay(B); const own = new Map(); for (const x of B.b) for (const [c, r] of cells(x)) own.set(r * 64 + c, x.id); const S = spread(spots(b), streets(own), cartReach(B)), q = b.quayless ? [] : quays(b), sea = q.length ? spread(q, seaNext, boatReach(B)) : null;
  return b2 => spots(b2).some(k => S.dist.has(k)) || (!!sea && quays(b2).some(k => sea.dist.has(k) && sea.dist.get(k) <= boatReach(B))); }
export const NEED = { hands: PLOTS, food: PLOTS, wood: 8 };
export function goodSpots(B, k, carry, only = null) { const all = { ...B, b: B.b.map(b => ({ ...b, n: PLOTS })) }, F = flow(all, carry), out = new Map(), used = new Map(); for (const m of F.moves) if (!m.undone) used.set(m.from + m.k, (used.get(m.from + m.k) || 0) + m.n);
  const hands = b => (b.as === 'a' ? 18 : 12) + (has(B, 'bell') ? 4 : 0), free = (b, g) => (g === 'hands' ? b.k === 'homes' ? hands(b) : 0 : F.Q.get(b.id).out[g] || 0) - (used.get(b.id + g) || 0), test = new Map(), reach = b => { if (!test.has(b.id)) test.set(b.id, reachOf(all, b)); return test.get(b.id); };
  const wants = KINDS[k].needs.filter(g => g !== 'cloth'), givers = Object.fromEntries(wants.map(g => [g, all.b.filter(b => b.id !== only && free(b, g) > 0)])), short = k === 'homes' ? all.b.filter(b => { const q = F.Q.get(b.id); return b.id !== only && q.want.hands && q.met('hands') < .99; }) : [], list = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [w, h] of [[3, 2], [2, 3]]) { if (blocked(only ? lifted(B, only) : B, k, c, r, w, h)) continue; const b = { c, r, w, h }; list.push([c, r, w, h, wants.every(g => givers[g].filter(x => reach(x)(b)).reduce((n, x) => n + free(x, g), 0) >= NEED[g] - .01) && (!short.length || short.some(x => reach(x)(b)))]); }
  return list; }

// ---------- building ----------
export const cost = (B, k) => { const n = B.b.filter(b => b.k === k).length, c = {}; for (const [g, v] of Object.entries(KINDS[k].cost)) c[g] = Math.round(v * (1 + .45 * n + .04 * B.b.length)); return c; };
export const growCost = B => { const n = B.b.filter(b => b.as).length; return { wood: 50 + 14 * n, cloth: 20 + 8 * n, coin: 60 + 18 * n }; };
export const canPay = (B, c) => Object.entries(c).every(([k, v]) => B[k] >= v); const pay = (B, c, s = 1) => { for (const k in c) B[k] -= s * c[k]; };
export const idle = B => B.crews - B.jobs.length, quick = B => B.b.some(b => b.k === 'timber' && b.as === 'b') ? 1 : 0;
export const daysFor = (B, what) => Math.max(1, ({ found: 3, grow: 6, land: 5 })[what] - quick(B));
export function found(B, k, c, r, w, h) { const q = cost(B, k); if (!B.known.includes(k) || idle(B) < 1 || blocked(B, k, c, r, w, h) || !canPay(B, q)) return null; pay(B, q); const b = { id: B.next++, k, c, r, w, h, n: 0, born: B.day, paid: q }; B.b.push(b); B.jobs.push({ what: 'found', id: b.id, left: daysFor(B, 'found'), of: daysFor(B, 'found') }); return b; }
export const canGrow = (B, b) => b.n >= PLOTS && !b.as && !!PURPOSE[b.k] && !B.jobs.some(j => j.id === b.id) && B.rank > 0;
export function grow(B, id, as) { const b = B.b.find(x => x.id === id), q = growCost(B); if (!b || !canGrow(B, b) || !PURPOSE[b.k][as] || idle(B) < 1 || !canPay(B, q)) return false; pay(B, q); for (const k in q) b.paid[k] = (b.paid[k] || 0) + q[k]; B.jobs.push({ what: 'grow', id, as, left: daysFor(B, 'grow'), of: daysFor(B, 'grow') }); return true; }
export function remove(B, id) { const b = B.b.find(x => x.id === id); if (!b || b.k === 'landing') return false; const all = !b.n; for (const k in b.paid) B[k] += all ? b.paid[k] : Math.floor(b.paid[k] / 2); B.b = B.b.filter(x => x !== b); B.jobs = B.jobs.filter(j => j.id !== id); return true; }
// a quarter can be moved, purpose and all: it costs a crew two days and nothing else
export const MOVE = 2, lifted = (B, id) => ({ ...B, b: B.b.filter(x => x.id !== id) });
export const canMove = (B, b) => b.k !== 'landing' && b.n >= PLOTS && !B.jobs.some(j => j.id === b.id) && idle(B) > 0;
export function move(B, id, c, r, w, h) { const b = B.b.find(x => x.id === id); if (!b || !canMove(B, b) || blocked(lifted(B, id), b.k, c, r, w, h) || (b.c === c && b.r === r && b.w === w)) return false; Object.assign(b, { c, r, w, h, n: 0 }); B.jobs.push({ what: 'move', id, left: MOVE, of: MOVE }); return true; }
export const claimable = B => ['pines', 'beach', 'head'].filter(a => !B.land.includes(a) && !B.jobs.some(j => j.area === a));
export function claim(B, a) { if (!B.picks || idle(B) < 1 || !claimable(B).includes(a)) return false; B.picks--; B.jobs.push({ what: 'land', area: a, left: daysFor(B, 'land'), of: daysFor(B, 'land') }); return true; }

// great works: they cost what a whole season brings in, and keep a crew busy for a long time
export const GREAT = {
  quay: { name: 'The long quay', cost: { wood: 220, coin: 260 }, days: 10, rank: 2, text: 'Stone piers reaching out into the bay.', perk: 'Berths for 4 more ships.', art: 'g_quay' },
  wall: { name: 'The sea wall', cost: { wood: 300, cloth: 60, coin: 380 }, days: 14, rank: 2, text: 'A wall of rock across the shallows, and everything behind it filled in.', perk: 'New ground at the river mouth, room for two more quarters.', art: 'g_wall' },
  flag: { name: 'The flagship', cost: { wood: 380, cloth: 220, coin: 520 }, days: 18, rank: 3, text: 'The biggest ship this coast has ever seen, named after your town.', perk: 'Counts as 4 ships.', art: 'g_flag' },
};
export const canGreat = (B, g) => B.rank >= GREAT[g].rank && !did(B, g) && !B.jobs.some(j => j.what === 'great');
export function startGreat(B, g) { if (!canGreat(B, g) || idle(B) < 1 || !canPay(B, GREAT[g].cost)) return false; pay(B, GREAT[g].cost); const d = GREAT[g].days - quick(B); B.jobs.push({ what: 'great', g, left: d, of: d }); return true; }

// ---------- Skarn, and the prizes ----------
const RATE = { food: 4.5, wood: 4.2, cloth: 3.4, coin: 6 };
// Skarn answers to how you do, and to nothing else: a win makes it send more next time, a loss makes it send less
export const skarnRate = (B, k, l = Math.max(0, (B.level || 0) - (B.held?.includes('gate') ? 2 : 0))) => Math.round(RATE[k] * (1 + .9 * l + .24 * l * l) * 10) / 10;
export const surging = w => w.surge > 0;
export const skarnDay = B => B.war ? Math.round(skarnRate(B, B.war.k) * (surging(B.war) ? 2 : 1)) : 0;
function shuffle(B) { const r = rng(B), first = ['nets', 'crew', 'road', 'forest'][Math.floor(r() * 4)], rest = UNIQUE.filter(p => p !== first).map(p => [r(), p]).sort((a, b) => a[0] - b[0]).map(q => q[1]), out = [[first]]; // two prizes in the same week ask for different goods
  while (rest.length) { const a = rest.shift(), i = Math.max(0, rest.findIndex(p => PRIZES[p].k !== PRIZES[a].k)); out.push(rest.length ? [a, rest.splice(i, 1)[0]] : [a]); } return out; }
export const offer = (B, n = 0) => B.deck?.[B.round + n] || null;
// after the last of those, the races go on: something Skarn holds can be won back, next to a color or a shipload
function deal(B, W) { const r = rng(B), any = L => L[Math.floor(r() * L.length)], due = () => B.deck.slice(B.round).flat();
  while (B.deck && B.deck.length < B.round + 3) { const up = due(), far = (p, q) => !p || PRIZES[p].k !== PRIZES[q].k, home = W.towns.home.s, ok = p => !up.includes(p) && (PRIZES[p].good !== 'stone' || home.linked) && (PRIZES[p].good !== 'cloth' || !!W.towns.pine);
    const a = any(B.theirs.filter(p => !PRIZES[p].type && !up.includes(p))), looks = Object.keys(PRIZES).filter(p => PRIZES[p].type === 'look' && !B.looks.includes(p) && ok(p) && far(a, p)), loads = Object.keys(PRIZES).filter(p => PRIZES[p].type === 'load' && ok(p) && far(a, p));
    const b = looks.length && (!a || r() < .6 || !loads.length) ? any(looks) : any(loads), out = [a, b].filter(Boolean); if (!a) { const c = any(Object.keys(PRIZES).filter(p => PRIZES[p].type === 'load' && ok(p) && far(b, p))); if (c) out.push(c); } B.deck.push(out); if (!out.length) { B.deck.pop(); break; } } }
export const soon = B => { if (!B.war?.wait || (offer(B).length > 1 && !B.war.p)) return false; B.war.wait = 1; return true; }; // ready early? Then it can start tomorrow
export function pick(B, p) { const w = B.war; if (!w?.wait || !offer(B)?.includes(p)) return false; w.p = p; w.k = PRIZES[p].k; return true; }
// the most you could still deliver: what is in the stores and coming in, or what the ships can carry
export function forecast(B, carry) { const w = B.war; if (!w || w.wait) return null; const n = racing(B), at = {}, day = i => { const D = { ...B, day: B.day + i }, S = season(D); return at[S] ||= { can: n * hold(D), make: total(D, carry)[w.k] }; }, { can, make: now } = day(1); let you = w.you, them = w.them, have = B[w.k], make = now, surge = w.surge, warn = w.warn; for (let d = w.left; d > 0; d--) { const q = day(w.left - d + 1); have = Math.min(cap(B) * (w.k === 'coin' ? 2 : 1), have) + q.make; const x = Math.min(q.can, Math.max(0, have)); have -= x; you += x; if (warn) { warn = 0; surge = 3; } them += Math.round(skarnRate(B, w.k) * (surge > 0 ? 2 : 1)); if (surge > 0) surge--; } return { you: Math.round(you), them: Math.round(them), can, make }; }

// ---------- one evening ----------
export function evening(W) {
  const B = W.bay; if (B) lay(B); const ev = { built: [], ships: 0, rank: 0, known: [], land: [], war: null, sold: 0, sent: 0, free: 0 }; if (!B) return ev; fix(B); const S0 = season(B); deal(B, W); B.day = W.towns.home.s.day; const F = flow(B, cargo(W)), t = total(B, cargo(W));
  for (const k of GOODS) B[k] = Math.max(0, B[k] + t[k]); ev.made = t; ev.moves = F.moves.length; for (const q of hauls(W)) W.towns[q.id].s[q.k] -= q.n; if (season(B) !== S0) { ev.season = season(B); B.news.push('season'); }
  { const n = home(B); if (B.trade === 'stone') W.towns.home.s.stone = (W.towns.home.s.stone || 0) + n; else if (B.trade === 'cloth' && W.towns.pine) W.towns.pine.s.cloth = (W.towns.pine.s.cloth || 0) + n; }
  // the race for the prize
  const w = B.war; if (w && !w.wait) { const n = Math.min(racing(B) * hold(B), B[w.k]); B[w.k] -= n; w.you += n; ev.sent = n; if (w.warn) { w.warn = 0; w.surge = 3; ev.war = 'surge'; } w.them += skarnDay(B); if (w.surge > 0) w.surge--; w.left--;
    if (w.left === 4 && w.you > w.them) { w.warn = 1; ev.war = 'warn'; }
    if (w.left <= 0) { const won = w.you >= w.them && w.you > 0, both = offer(B), other = both.find(p => p !== w.p); const perkNow = perk(B, w.p), keep = p => { if (!PRIZES[p].type && !B.theirs.includes(p)) B.theirs.push(p); };
      if (!won) keep(w.p); else if (PRIZES[w.p].type === 'look') { B.looks.push(w.p); B.wear[PRIZES[w.p].of] = w.p; } else if (PRIZES[w.p].type === 'load') { const n = loadSize(B), g = PRIZES[w.p].good; if (g === 'stone') W.towns.home.s.stone = (W.towns.home.s.stone || 0) + n; else if (g === 'cloth') { const p = W.towns.pine?.s; if (p) p.cloth = (p.cloth || 0) + n; } else { B.wood += 6 * n; B.cloth += 3 * n; } } else { B.theirs = B.theirs.filter(p => p !== w.p); B.mine.push(w.p); if (w.p === 'crew') B.crews++; if (w.p === 'gull') B.land.push('gull'); }
      if (other) keep(other); B.last = { p: w.p, won, you: w.you, them: w.them, other, perk: perkNow }; if (won) { B.level += w.you >= 2 * w.them ? 2 : 1; B.best = Math.max(B.best, B.level); B.slump = 0; } else { B.slump = (B.slump || 0) + 1; B.level = Math.max(0, B.level - Math.min(3, B.slump)); } B.round++; B.war = null; deal(B, W); ev.war = won ? 'won' : 'lost'; B.news.push('result'); } }
  else if (w?.wait) { w.wait--; if (!w.wait) { if (!w.p) { w.p = offer(B)[0]; w.k = PRIZES[w.p].k; } w.left = DAYS; ev.war = 'go'; } }
  else if (B.deck && offer(B)) { B.war = { wait: B.round ? GAP : FIRST, p: offer(B).length < 2 ? offer(B)[0] : null, k: offer(B).length < 2 ? PRIZES[offer(B)[0]].k : null, you: 0, them: 0, left: DAYS, surge: 0, warn: 0 }; ev.war = 'offer'; B.news.push('offer'); }
  // ships, as long as there is a berth for the next one
  if (B.ships < berths(B)) { B.hull += F.hull; while (B.hull >= hullOf(B) && B.ships < berths(B)) { B.hull -= hullOf(B); B.ships++; ev.ships++; if (B.ships === 1) { B.send = 1; B.deck = shuffle(B); deal(B, W); B.news.push('ship'); } else if (B.send === fleet(B) - 1) B.send++; } } B.hull = Math.min(B.hull, hullOf(B));
  // the crews
  for (const j of [...B.jobs]) { j.left--; const b = j.id && B.b.find(x => x.id === j.id); if (j.what === 'found' || j.what === 'move') { b.n = Math.round(PLOTS * (1 - j.left / j.of)); if (b.n) ev.built.push(b.id); } if (j.left > 0) continue; B.jobs = B.jobs.filter(x => x !== j); ev.free++; if (j.what === 'grow') { b.as = j.as; ev.grown = b.id; } if (j.what === 'great') { (B.great ||= []).push(j.g); ev.great = j.g; lay(B); B.news.push('great_' + j.g); if (j.g === 'flag') B.send += 4; } if (j.what === 'land') { B.land.push(j.area); ev.land.push(j.area); } }
  while (B.rank < RANKS.length - 1 && plots(B) >= RANKS[B.rank + 1][0]) { B.rank++; ev.rank = B.rank; if (B.rank < 4) B.picks++; if (B.rank === 2 || B.rank === 4) B.crews++; B.news.push('rank' + B.rank); }
  for (const k of learn(B)) { B.known.push(k); ev.known.push(k); B.news.push('kind_' + k); }
  for (const k of ['food', 'wood', 'cloth']) if (B[k] > cap(B)) { const x = B[k] - cap(B); B[k] = cap(B); ev.sold += x / 4; } B.coin = Math.min(cap(B) * 2, B.coin + Math.floor(ev.sold)); for (const k of GOODS) B[k] = Math.round(B[k]);
  return ev; }
const stands = (B, k) => B.b.some(b => b.k === k && b.n >= PLOTS);
// one new kind of quarter at a time, each when the last one has made it useful
const learn = B => [['timber', stands(B, 'homes') && stands(B, 'docks')], ['yard', B.b.some(b => b.k === 'timber')], ['market', B.rank > 0 && B.b.some(b => b.k === 'yard')], ['loft', B.ships > 0]].filter(([k, on]) => on && !B.known.includes(k)).map(q => q[0]).slice(0, 1);
export function news(W) { const B = W.bay; if (!B) return []; if (!W.out) { const now = B.news.filter(k => k === 'open' && !W.at && W.cur === 'home'); B.news = B.news.filter(k => !now.includes(k)); return now; } const now = B.news; B.news = []; return now.filter(k => k !== 'open'); }
// the one thing most worth doing next
export function next(W) { const B = W.bay, k = q => B.b.some(b => b.k === q); if (!k('homes')) return 'homes'; if (!k('docks')) return 'docks'; if (B.known.includes('timber') && !k('timber')) return 'timber'; if (B.known.includes('yard') && !k('yard')) return 'yard'; if (B.war?.wait && !B.war.p) return 'pick'; if (B.war && !B.war.wait && !sending(B) && B.ships) return 'send'; if (B.picks && idle(B)) return 'land'; const F = flow(B, cargo(W)); for (const q of F.Q.values()) if (q.b.n >= PLOTS) for (const g of ['hands', 'food', 'wood']) if (q.want[g] && q.met(g) < .99) return 'short:' + q.b.id + ':' + g; if (idle(B)) return 'idle'; return ''; }
