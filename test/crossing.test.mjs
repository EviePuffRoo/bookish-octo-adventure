import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../game/src/rules.js';
import * as C from '../game/src/county.js';
import * as X from '../game/src/crossing.js';
import { MAPS, ROWS, useMap, isRiver } from '../game/src/map.js';

const valley = (up = 'stone', low = 'food', L = []) => { useMap('span'); const x = X.start(1); x.role = { up, low }; x.jobs = 99; for (const [t, c, r] of L) assert.ok(X.build(x, t, c, r), `${t} at ${c},${r}: ${X.blocked(x, t, c, r)}`); for (const b of x.b) b.wait = 0; return x; };
const lvl = (x, t) => X.size(x, x.b.find(b => b.t === t));
const county = () => { const s = G.newGame(); Object.assign(s, { rank: 2, day: 20, food: 300, wood: 300, coin: 300, nextRaid: 999 }); const W = C.wrap(s); W.six = 1; C.land(W); return W; };

test('the two valleys have about 25 tiles each, and different land', () => {
  const x = valley(), n = (t, a, b) => { let k = 0; for (let r = a; r <= b; r++) for (let c = 0; c < 7; c++) if (!X.blocked(x, t, c, r)) k++; return k; };
  assert.equal(ROWS, 14); for (const [a, b] of [[0, 5], [8, 13]]) assert.ok(Math.abs(n('cottage', a, b) - 26) < 3); assert.ok(n('quarry', 0, 5) > 2 * n('quarry', 8, 13)); assert.equal(X.blocked(x, 'farm', 1, 7), 'The bridge stands here');
  assert.deepEqual([n('quarry', 0, 5), n('fishery', 0, 5), n('quarry', 8, 13), n('fishery', 8, 13)], [11, 10, 5, 12]); // the numbers the screens quote
});
test('nothing can be built before the valley has a purpose, and then the purpose is settled', () => {
  useMap('span'); const x = X.start(1); assert.equal(X.build(x, 'farm', 1, 9), null); assert.ok(X.choose(x, 'low', 'cloth')); assert.ok(X.choose(x, 'low', 'food')); assert.ok(X.build(x, 'farm', 1, 9)); assert.equal(X.build(x, 'farm', 1, 2), null); assert.equal(X.choose(x, 'low', 'stone'), false); assert.equal(X.choose(x, 'low', 'gold'), false);
});
test('a building grows by itself with each thing it wants, and shrinks when it loses it', () => {
  const x = valley('stone', 'food', [['farm', 1, 9]]); assert.equal(lvl(x, 'farm'), 2); X.tick(x); X.tick(x); assert.equal(x.b[0].lvl, 2);
  X.build(x, 'bakery', 0, 9); for (let i = 0; i < 4; i++) X.tick(x); assert.equal(x.b[0].lvl, 3); X.remove(x, x.b[1].id); X.tick(x); assert.equal(x.b[0].lvl, 2);
});
test('moving is free but the building starts small again; taking down gives the job back', () => {
  const x = valley('stone', 'food', [['farm', 1, 9]]); for (let i = 0; i < 4; i++) X.tick(x); const j = x.jobs; assert.ok(X.move(x, 1, 1, 10)); assert.equal(x.jobs, j); assert.equal(x.b[0].lvl, 1); assert.ok(X.remove(x, 1)); assert.equal(x.jobs, j + 1);
});
test('logs from the upper valley float over the falls to the lower one, three loads, first come first served', () => {
  const x = valley('stone', 'food', [['fishery', 1, 9], ['fishery', 5, 9], ['fishery', 1, 10], ['fishery', 5, 10]]); assert.equal(X.logs(x).size, 0); const before = X.total(x, 1).food;
  X.build(x, 'woodcutter', 5, 1); x.b.at(-1).wait = 0; assert.equal(X.logs(x).size, X.LOADS); assert.ok(X.total(x, 1).food > before); assert.ok([...X.logs(x).keys()].includes(1));
  X.build(x, 'fishery', 4, 2); x.b.at(-1).wait = 0; assert.equal(X.logs(x).size, 3); assert.ok(X.logs(x).has(x.b.at(-1).id)); // one upstream takes a load first
});
test('a tannery upstream spoils the water all the way down, in both valleys; one at the very end hurts nobody', () => {
  const L = [['farm', 2, 2], ['fishery', 1, 9], ['farm', 3, 12]], clean = X.total(valley('stone', 'food', L), 1), up = X.total(valley('stone', 'food', [...L, ['tannery', 3, 1]]), 1), end = X.total(valley('stone', 'food', [...L, ['tannery', 5, 13]]), 1);
  assert.ok(up.food < clean.food); assert.equal(end.food, clean.food); assert.ok(up.cloth > 0);
  const a = valley('stone', 'food', L), b = valley('stone', 'food', [...L, ['tannery', 3, 1]]), d = X.effect(a, b); assert.ok(d.low.food < 0 && d.up.cloth > 0);
});
test('a purpose is worth half as much again', () => { const a = X.total(valley('stone', 'food', [['fishery', 1, 9]]), 1).food, b = X.total(valley('stone', 'cloth', [['fishery', 1, 9]]), 1).food; assert.equal(a, Math.round(b * 1.5)); });
test('a smithy without logs is cold and helps nobody', () => { const x = valley('stone', 'food', [['quarry', 6, 2], ['smithy', 5, 2]]); assert.equal(lvl(x, 'quarry'), 1); X.build(x, 'woodcutter', 5, 3); x.b.at(-1).wait = 0; assert.equal(lvl(x, 'quarry'), 2); });
test('the bridge always opens on time, and its grade follows the smallest share of the three needs', () => {
  const W = county(); assert.ok(X.begin(W)); assert.equal(X.begin(W), false); useMap('span'); for (let i = 0; i < X.DAYS; i++) { const ev = C.endDay(W); assert.equal(!!ev.span?.done, i === X.DAYS - 1); }
  assert.equal(W.span.done, 1); assert.equal(W.bridge, 1); assert.equal(X.picks(W), 1); assert.equal(C.endDay(W).span, null);
  const x = valley(); const t0 = X.GOODS.map(k => X.NEED[k]); assert.deepEqual(t0.map(n => n > 0), [true, true, true]); assert.equal(X.grade(x), 1);
});
test('the valleys work while you are in town, and the towns while you are in the valleys', () => {
  const W = county(), h = W.towns.home.s; G.build(h, 'cottage', 1, 4); X.begin(W); const d = h.day; C.endDay(W); assert.equal(W.span.left, X.DAYS - 1); assert.equal(MAPS.home.river.length, ROWS);
  W.at = 'span'; C.land(W); assert.equal(ROWS, 14); C.endDay(W); assert.equal(h.day, d + 2); assert.equal(W.span.left, X.DAYS - 2); assert.equal(ROWS, 14); assert.ok(isRiver(3, 9)); assert.ok(W.span.jobs >= 9);
});
test('carts trade full stores for jobs, cost more each time, and never empty a store', () => {
  const W = county(); X.begin(W); const j = W.span.jobs, a = X.cartCost(W.span); let n = 0; while (X.cart(W)) n++; assert.ok(n > 2 && n < 8); assert.equal(W.span.jobs, j + n * X.CART); assert.ok(X.cartCost(W.span) > a * 2); for (const k of ['food', 'wood', 'coin']) assert.ok(W.towns.home.s[k] >= X.SPARE);
});
test('a better bridge brings more inventions; a worse one later takes nothing away', () => {
  const W = county(); X.begin(W); W.span.done = 3; W.bridge = 3; assert.equal(X.picks(W), 3); for (const k of ['wheel', 'glass', 'crane']) assert.ok(X.invent(W, k)); assert.equal(X.invent(W, 'wheel'), false); assert.equal(X.picks(W), 0);
  W.sends = { stone: 12, food: 20, cloth: 13 }; assert.ok(X.again(W)); useMap('span'); X.finish(W); assert.equal(W.bridge, 3); assert.deepEqual(W.sends, { stone: 12, food: 20, cloth: 13 }); assert.equal(X.picks(W), 0);
});
test('what comes home goes where it is useful', () => {
  const W = county(), h = W.towns.home.s; W.sends = { stone: 10, food: 20, cloth: 12 }; const f = h.food, c = h.coin, st = h.stone; X.evening(W); C.land(W); assert.deepEqual([h.food - f, h.coin - c, h.stone - st], [20, 22, 0]);
});
test('inventions change towns: water wheels, glasshouses and cranes', () => {
  useMap('home'); const s = G.newGame(); Object.assign(s, { day: 8, wood: 500, food: 500, coin: 500, jobs: 9 }); G.build(s, 'farm', 2, 3); s.b[0].wait = 0; const a = G.total(s).food, j = G.jobsPerDay(s); s.inv = ['wheel']; const w = G.total(s).food; assert.ok(w > a);
  s.inv = ['wheel', 'glass', 'crane']; assert.ok(G.total(s).food > w); assert.equal(G.jobsPerDay(s), j + 2); s.day = 20; const winter = G.total(s).food; assert.equal(G.season(s), 3); s.inv = []; assert.ok(winter > 2 * G.total(s).food); s.inv = ['crane']; assert.equal(G.build(s, 'green', 0, 5)?.wait ?? 1, 1);
});
test('a town founded after the bridge knows the inventions too', () => { const W = county(), h = W.towns.home.s; h.inv = ['glass']; h.rank = 3; h.b.push({ id: 99, t: 'hall', c: 1, r: 4, lvl: 2, wait: 0, grow: 0, paid: {} }); Object.assign(h, { food: 900, wood: 900, coin: 900 }); assert.ok(C.settle(W)); assert.deepEqual(W.towns.pine.s.inv, ['glass']); });
test('careful plans beat careless ones: a worked-out layout reaches the magnificent bridge in time', () => {
  useMap('span'); const PLAN = [['quarry',0,5],['fishery',1,9],['fishery',5,9],['woodcutter',3,1],['fishery',2,8],['fishery',3,12],['fishery',5,12],['woodcutter',5,1],['fishery',4,8],['fishery',3,13],['fishery',1,10],['quarry',1,4],['smithy',1,5],['fishery',5,10],['quarry',6,2],['quarry',3,5],['quarry',4,5],['quarry',5,5],['quarry',0,2],['quarry',1,3],['quarry',6,5],['smithy',5,2],['fishery',2,11],['quarry',1,8],['smithy',1,2],['woodcutter',1,1],['tannery',5,13],['weaver',2,1],['farm',2,2],['weaver',2,3],['cottage',2,0],['weaver',4,2],['farm',4,3],['weaver',5,3],['weaver',4,4],['cottage',5,4],['farm',4,11],['weaver',5,11],['cottage',6,11],['weaver',6,10],['farm',6,9],['weaver',6,12],['weaver',0,9],['farm',0,10],['weaver',0,11],['cottage',1,11],['weaver',1,12],['farm',0,12],['quarry',5,8],['bakery',2,12],['farm',2,13],['farm',3,4]], x = X.start(1); x.role = { up: 'stone', low: 'food' }; let i = 0; for (let d = 0; d < X.DAYS; d++) { while (i < PLAN.length && x.jobs) { assert.ok(X.build(x, ...PLAN[i])); i++; } X.tick(x); } assert.equal(i, PLAN.length); assert.equal(X.grade(x), 3);
});
test('a quarry stops at two sizes, except on the one spot with deep rock, and the game says so', () => {
  const x = valley('stone', 'food', [['quarry', 0, 5], ['quarry', 6, 2], ['smithy', 5, 2], ['woodcutter', 5, 3]]); assert.deepEqual(x.b.slice(0, 2).map(X.top), [3, 2]);
  for (let i = 0; i < 6; i++) X.tick(x); assert.equal(x.b[1].lvl, X.top(x.b[1])); const L = X.holding(x, 'stone'); assert.deepEqual(L.find(q => q.why === 'full').ids, [2]); assert.deepEqual(L.find(q => q.why === 'lacks').ids, [1]); assert.ok(L.find(q => q.why === 'hub').ids.includes(3));
  let deep = 0; for (let r = 0; r < 14; r++) for (let c = 0; c < 7; c++) if (!X.blocked(X.start(1), 'quarry', c, r) && X.deep({ t: 'quarry', c, r })) deep++; assert.equal(deep, 1);
});
test('the promised number for opening day is what really happens', () => {
  const x = valley('stone', 'food', [['farm', 1, 9], ['bakery', 0, 9], ['quarry', 6, 2]]); x.left = 5; X.build(x, 'fishery', 5, 9); const f = X.forecast(x); assert.equal(x.left, 5); while (x.left > 0) X.tick(x); assert.deepEqual(X.total(x), f.t); assert.equal(X.grade(x), X.grade(f.x));
  const y = valley('stone', 'food', [['farm', 1, 9], ['bakery', 0, 9]]); y.left = 1; assert.deepEqual(X.holding(y, 'food').find(q => q.why === 'late').ids.includes(1), true);
});
test('the builders stay six more days, once, and only while the bridge could be grander', () => {
  const W = county(); X.begin(W); useMap('span'); assert.equal(X.stay(W), false); W.span.role = { up: 'stone', low: 'food' }; X.build(W.span, 'farm', 1, 9); W.span.left = 1; X.tick(W.span); X.finish(W); assert.equal(X.stay(W), false); X.invent(W, 'glass'); assert.ok(X.stay(W)); assert.equal(W.span.left, X.MORE); assert.equal(W.span.b.length, 1); assert.equal(W.bridge, 1);
  while (W.span.left > 0) X.tick(W.span); X.finish(W); assert.equal(X.stay(W), false); W.stayed = 0; W.bridge = 3; for (const k of ['wheel', 'crane']) X.invent(W, k); assert.equal(X.canStay(W), false);
});
test('with two inventions already chosen, staying on to a magnificent bridge brings home the last one', () => {
  const W = county(); X.begin(W); W.span.done = 2; W.span.left = 0; W.bridge = 2; X.invent(W, 'wheel'); X.invent(W, 'crane'); assert.equal(X.picks(W), 0); assert.ok(X.stay(W)); assert.equal(X.picks(W), 0);
  useMap('span'); const x = W.span, need = { ...X.NEED }; x.role = { up: 'stone', low: 'food' }; try { for (const k of X.GOODS) X.NEED[k] = 1; x.jobs = 9; X.build(x, 'quarry', 6, 2); X.build(x, 'farm', 1, 9); X.build(x, 'weaver', 0, 9); while (x.left > 0) X.tick(x); assert.equal(X.finish(W), 3); } finally { Object.assign(X.NEED, need); }
  assert.ok(W.better); assert.equal(X.picks(W), 1); assert.ok(X.invent(W, 'glass')); assert.equal(X.picks(W), 0);
});
