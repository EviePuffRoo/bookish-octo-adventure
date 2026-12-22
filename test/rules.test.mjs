import test from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../game/src/rules.js'; import { COLS, ROWS } from '../game/src/map.js';
const rich = () => Object.assign(G.newGame(), { food: 999, wood: 999, coin: 999, best: 99, jobs: 99 });
const put = (s, t, c, r) => { const b = G.build(s, t, c, r); assert.ok(b, `${t} at ${c},${r}: ${G.blocked(s, t, c, r)}`); b.wait = 0; return b; };
const R = (s, b) => G.rates(s).get(b.id);

test('farms double beside clean water and suffer below a tannery', () => { const s = rich(), dry = put(s, 'farm', 0, 5), wet = put(s, 'farm', 1, 6);
  assert.equal(R(s, dry).food, 2); assert.equal(R(s, wet).food, 4); put(s, 'tannery', 3, 5); assert.equal(R(s, wet).food, 1); assert.equal(R(s, dry).food, 2); });
test('a farm upstream of the tannery is safe', () => { const s = rich(), f = put(s, 'farm', 2, 2); put(s, 'tannery', 3, 6); assert.equal(R(s, f).food, 4); });
test('placement rules', () => { const s = rich(); assert.ok(G.blocked(s, 'cottage', 4, 0)); assert.ok(G.blocked(s, 'woodcutter', 3, 7)); assert.ok(G.blocked(s, 'sawmill', 0, 5)); assert.equal(G.blocked(s, 'sawmill', 1, 5), ''); put(s, 'cottage', 0, 4); assert.ok(G.blocked(s, 'farm', 0, 4)); });
test('bakery feeds from farms and speeds up homes', () => { const s = rich(), f = put(s, 'farm', 0, 4), k = put(s, 'bakery', 0, 5), h = put(s, 'cottage', 0, 6); assert.equal(R(s, k).food, 3); assert.equal(R(s, h).grow, 2); });
test('logs float down to a sawmill, never up', () => { const s = rich(), w = put(s, 'woodcutter', 5, 1), m = put(s, 'sawmill', 4, 3); assert.ok(R(s, m).why.some(x => /upstream/.test(x[2]))); G.move(s, m.id, 3, 0); assert.ok(!R(s, m).why.some(x => /upstream/.test(x[2]))); });
test('a home grows in stages and the player chooses what it becomes', () => { const s = rich(), h = put(s, 'cottage', 0, 4); for (let i = 0; i < 6; i++) G.endDay(s); assert.ok(G.ready(h)); assert.ok(!G.grow(s, h.id, 'nope')); assert.ok(G.grow(s, h.id, 'row')); assert.equal(G.people(s), 6); });
test('removing refunds in full; building needs a job', () => { const s = G.newGame(), w = s.wood, b = G.build(s, 'cottage', 1, 4); G.remove(s, b.id); assert.equal(s.wood, w); s.jobs = 0; assert.equal(G.build(s, 'cottage', 1, 4), null); });
test('building and removing cannot mint resources, forest aside', () => { const s = rich(); for (let i = 0; i < 5; i++) { const w = s.wood, b = G.build(s, 'farm', 3, 10); G.remove(s, b.id); assert.equal(s.wood, w); } });
test('every discovery can be made, and each one gives something', () => { for (const f of G.FINDS) assert.ok(f.gift || f.perk, f.id);
  const s = rich(); put(s, 'farm', 2, 3); put(s, 'bakery', 2, 4); put(s, 'watchtower', 1, 4); put(s, 'cottage', 1, 3); G.endDay(s); s.jobs = 99;
  put(s, 'cottage', 0, 6); put(s, 'bakery', 0, 7); put(s, 'tavern', 1, 6); put(s, 'cottage', 1, 7); put(s, 'cottage', 0, 5).form = 'garden'; put(s, 'cottage', 1, 5); put(s, 'woodcutter', 6, 2); put(s, 'sawmill', 5, 1); put(s, 'woodcutter', 5, 0); put(s, 'woodcutter', 1, 0); put(s, 'tannery', 2, 9); put(s, 'farm', 3, 10); G.endDay(s);
  assert.deepEqual(G.FINDS.map(f => f.id).filter(i => !s.found.includes(i)), []); });
test('never stuck: with nothing at all you can still afford a cottage soon', () => { const s = Object.assign(G.newGame(), { food: 0, wood: 0, coin: 0 }); for (let i = 0; i < 4; i++) G.endDay(s); assert.ok(G.canPay(s, G.cost(s, 'cottage'))); });

// a simple greedy player: checks pace, and that nothing goes negative
export function greedy(days) { const s = G.newGame(), log = [];
  for (let d = 0; d < days; d++) { let guard = 9; while (s.jobs > 0 && guard--) { let best = null; const base = G.total(s), val = t => t.food * .8 + t.wood + t.coin;
      for (const b of s.b) if (G.ready(b)) for (const f of G.isHome(b) ? ['row', 'garden'] : ['']) if (G.canPay(s, G.growCost(s, b, f))) best = { v: 50, go: () => G.grow(s, b.id, f) };
      if (!best) for (const t in G.TYPES) if (G.unlocked(s, t) && G.canPay(s, G.cost(s, t))) for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { if (G.blocked(s, t, c, r) || s.trees.includes(c + ',' + r)) continue; const q = structuredClone(s), b = G.build(q, t, c, r); b.wait = 0; let v = val(G.total(q)) - val(base) + (t === 'cottage' ? 2.5 : 0) - s.b.filter(b => b.t === t).length * .7; if (!best || v > best.v) best = { v, go: () => G.build(s, t, c, r) }; }
      if (!best || best.v < .8) break; best.go(); }
    for (const f of [...s.finds]) G.collect(s, f.id); const ev = G.endDay(s); for (const k of ['food', 'wood', 'coin']) assert.ok(s[k] >= 0); if (ev.rank || ev.found.length || ev.unlocked.length) log.push(`d${s.day} ${ev.rank ? 'RANK ' + G.RANKS[ev.rank][1] : ''} ${ev.found} ${ev.unlocked.length ? '+' + ev.unlocked : ''}`); }
  return { s, log }; }
test('a plain player reaches Village within 20 days and keeps finding things', () => { const { s, log } = greedy(40); if (process.env.SHOW) console.log(log.join('\n'), G.people(s), G.total(s), s.food, s.wood, s.coin, s.b.length); const v = greedy(20).s; assert.ok(v.rank >= 2, 'rank ' + v.rank); assert.ok(s.found.length >= 6); });
