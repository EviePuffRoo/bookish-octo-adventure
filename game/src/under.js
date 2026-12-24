// Under the hill: a mountain cut open like a cake. You dig rooms; light, warmth and water decide what each one becomes.
// Light falls from the sky, warmth rises from the hot rock, water runs down from the springs. Pure rules on plain JSON, no drawing.
export const COLS = 7, ROWS = 9, DAYS = 18, SETTLE = 3, HOT = 7, CART = 4, CHEST = 3;
export const TOOLS = {
  room:   { name: 'Room', does: 'Becomes what the hill makes of it: lit, warm, damp, or none of these.' },
  well:   { name: 'Light well', does: 'Carries daylight down. It must start at the top or under another light well. It lights the rooms beside and below it, and lets warm air out.' },
  stove:  { name: 'Stove', does: 'Only down in the hot rock. Warm air rises through every room above it, until rock or a light well stops it. Water puts it out.' },
  gutter: { name: 'Gutter', does: 'Catches water from above and pours it out to both sides. Below it stays dry.' },
};
// the land: granite nobody can dig, springs that drip, crystals that love light, and old chests
export const LAND = { rock: ['0,2', '6,1', '3,4', '6,5', '1,7'], spring: ['1,1', '5,2'], crystal: ['2,5', '6,3', '4,7'], chest: ['0,5', '5,6', '2,8'] };
const K = (c, r) => c + ',' + r, HARD = new Map([...LAND.rock.map(k => [k, 'rock']), ...LAND.spring.map(k => [k, 'spring']), ...LAND.crystal.map(k => [k, 'crystal'])]);
export const landAt = (c, r) => HARD.get(K(c, r)) || '';
// what a room becomes, by [lit, warm, damp]
export const KINDS = {
  '000': { id: 'cellar',   name: 'Cellar',          about: 'Cool, dark and dry. Everything keeps.' },
  '001': { id: 'mushroom', name: 'Mushroom cave',   about: 'Damp and dark. They come up overnight.' },
  '010': { id: 'drying',   name: 'Drying room',     about: 'Warm, dark and dry. Herbs, hams and apples hang from the beams.' },
  '011': { id: 'bath',     name: 'Bathhouse',       about: 'Warm and wet. Nobody wants to go home.' },
  '100': { id: 'workshop', name: 'Workshop',        about: 'Good light, dry benches. The cutters moved in at once.' },
  '101': { id: 'grotto',   name: 'Fern grotto',     about: 'Light and water, deep inside a mountain. Things grow.' },
  '110': { id: 'sunroom',  name: 'Sunroom',         about: 'Warm and bright, even in January.' },
  '111': { id: 'garden',   name: 'Hot spring garden', about: 'Light, warmth and water in one place. An orchard under a mountain.' },
};
export const GOALS = ['lamp', 'heat', 'cellar'];
export const at = (x, c, r) => x.b.find(b => b.c === c && b.r === r);
const NB = [[0, -1], [1, 0], [0, 1], [-1, 0]], inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
const near = (g, c, r) => NB.map(([x, y]) => g.get(K(c + x, r + y))).filter(Boolean);
// ---------- light, warmth and water ----------
export function flows(x) { // Map(key -> { b, lit, warm, damp, kind })
  const g = new Map(); for (const b of x.b) if (!b.wait) g.set(K(b.c, b.r), { b, lit: false, warm: false, damp: false });
  for (const s of LAND.spring) { const [c, r] = s.split(',').map(Number), Q = [[c, r + 1]], seen = new Set(); // straight down, unless a gutter turns it
    while (Q.length) { const [a, b] = Q.pop(), k = K(a, b), q = g.get(k); if (!q || seen.has(k)) continue; seen.add(k); q.damp = true; if (q.b.t === 'gutter') Q.push([a - 1, b], [a + 1, b]); else Q.push([a, b + 1]); } }
  for (const q of g.values()) if (q.b.t === 'stove' && !q.damp) { q.on = true; for (let r = q.b.r - 1; r >= 0; r--) { const u = g.get(K(q.b.c, r)); if (!u || u.b.t === 'well') break; u.warm = true; } }
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { const q = g.get(K(c, r)); if (q?.b.t !== 'well') break; q.lit = q.on = true; for (const [a, b] of [[c - 1, r], [c + 1, r], [c, r + 1]]) { const n = g.get(K(a, b)); if (n) n.lit = true; } }
  for (const q of g.values()) if (q.b.t === 'room') q.kind = KINDS['' + +q.lit + +q.warm + +q.damp].id;
  return g; }
const beside = (c, r, what) => NB.some(([x, y]) => HARD.get(K(c + x, r + y)) === what);
// what one room brings to each question: a list of [goal, points, why]
export function worth(g, q) { const { c, r } = q.b, L = []; if (!q.kind) return L; const n = near(g, c, r), full = q.kind === 'garden';
  if (q.lit) { L.push(['lamp', r + 1, `daylight ${r + 1} deep`]); if (beside(c, r, 'crystal')) L.push(['lamp', 4, 'crystals beside it']); }
  if (q.warm && q.damp) L.push(['heat', ROWS - r + 1, r < 4 ? 'hot water this high up' : 'hot water']); else if (q.warm) L.push(['heat', 1, 'warm']);
  if (q.kind === 'cellar') { L.push(['cellar', 1, 'cool and dry']); const m = n.some(q => q.kind === 'mushroom'), d = n.some(q => q.kind === 'drying'); if (m) L.push(['cellar', 1, 'mushrooms from next door']); if (d) L.push(['cellar', 1, 'dried food from next door']); if (m && d) L.push(['cellar', 7, 'a full larder']); }
  if (full) for (const k of GOALS) L.push([k, 5, 'the wonder of the hill']);
  return L; }
export const old = b => (b.same || 0) >= SETTLE; // left in peace long enough to count double
export const points = (g, q, grown) => { const o = { lamp: 0, heat: 0, cellar: 0 }, m = grown || old(q.b) ? 2 : 1; for (const [k, n] of worth(g, q)) o[k] += n * m; return o; };
export function total(x, grown) { const g = flows(x), t = { lamp: 0, heat: 0, cellar: 0 }; for (const q of g.values()) { const o = points(g, q, grown); for (const k of GOALS) t[k] += o[k]; } return t; }
export const kinds = x => new Set([...flows(x).values()].map(q => q.kind).filter(Boolean)).size;
// ---------- the three questions. Each has three marks, and each mark makes the answer better ----------
export const MARKS = { lamp: [20, 65, 115], heat: [20, 55, 85], cellar: [30, 100, 145] };
export const mark = (k, n) => MARKS[k].filter(m => n >= m).length;
export const GRADES = ['', 'modest', 'fine', 'magnificent'];
export const grade = marks => { const n = GOALS.reduce((a, k) => a + marks[k], 0); return n >= 7 ? 3 : n >= 4 ? 2 : 1; }; // the tunnel itself: all nine marks together
export const marks = x => { const t = total(x); return Object.fromEntries(GOALS.map(k => [k, mark(k, t[k])])); };
// ---------- digging ----------
export const start = day => ({ v: 1, from: day, day: 1, left: DAYS, jobs: 4, next: 1, b: [], carts: 0, met: [], got: [], done: 0 });
export const jobsADay = x => 3 + Math.floor(kinds(x) / 3); // a hill with more kinds of rooms is a better place to work
export function blocked(x, t, c, r, ignore) { if (!inside(c, r)) return 'Outside the hill'; const L = landAt(c, r); if (L) return { rock: 'Granite. Nobody can dig here', spring: 'A spring. Dig below it to catch the water', crystal: 'Crystals. Leave them, and light a room beside them' }[L];
  const o = at(x, c, r); if (o && o.id !== ignore) return 'Already dug'; if (r > 0 && !NB.some(([a, b]) => { const n = at(x, c + a, r + b); return n && n.id !== ignore; })) return 'Dig beside something you have dug, or from the top';
  if (t === 'stove' && r < HOT) return 'Stoves only draw in the hot rock at the bottom'; if (t === 'well' && r > 0 && at(x, c, r - 1)?.t !== 'well') return 'A light well starts at the top, or under another light well'; return ''; }
export function dig(x, t, c, r) { if (x.done || x.jobs < 1 || !TOOLS[t] || blocked(x, t, c, r)) return null; x.jobs--; const b = { id: x.next++, t, c, r, wait: 1, same: 0 }; x.b.push(b); if (LAND.chest.includes(K(c, r)) && !x.got.includes(K(c, r))) { x.got.push(K(c, r)); x.jobs += CHEST; b.chest = 1; } return b; }
export const reached = x => { const g = new Map(x.b.map(b => [K(b.c, b.r), b])), Q = x.b.filter(b => !b.r), seen = new Set(Q); for (const b of Q) for (const n of near(g, b.c, b.r)) if (!seen.has(n)) { seen.add(n); Q.push(n); } return seen.size; };
export function fill(x, id) { const i = x.b.findIndex(b => b.id === id); if (i < 0 || x.done) return false; const y = { ...x, b: x.b.filter(b => b.id !== id) }; if (reached(y) < y.b.length || wellBelow(x, x.b[i])) return false; x.b.splice(i, 1); x.jobs++; return true; }
const wellBelow = (x, b) => b.t === 'well' && at(x, b.c, b.r + 1)?.t === 'well';
export const canTurn = (x, b, t) => b.t !== t && !x.done && !wellBelow(x, b) && !blocked(x, t, b.c, b.r, b.id) ;
export function turn(x, id, t) { const b = x.b.find(q => q.id === id); if (!b || !canTurn(x, b, t)) return false; b.t = t; b.same = 0; delete b.k; return true; } // free, but it has to settle again
export function tick(x) { const ev = { opened: [], changed: [], settled: [], met: [], last: false }; if (x.done) return ev; x.day++; x.left--; for (const b of x.b) if (b.wait && !--b.wait) ev.opened.push(b.id);
  const g = flows(x); for (const q of g.values()) { const { b, kind } = q; if (!kind) continue; if (b.k === kind) { if (++b.same === SETTLE) ev.settled.push(b.id); } else { if (b.k) ev.changed.push([b.id, b.k]); b.k = kind; b.same = 0; } if (!x.met.includes(kind)) { x.met.push(kind); ev.met.push(kind); } }
  x.jobs += jobsADay(x); ev.last = x.left <= 0; return ev; }
export function forecast(x) { if (x.done) return total(x); const q = structuredClone(x); while (q.left > 0) tick(q); return total(q); }
// what digging t at (c, r) would do: the hill after it, and every room it changes. The new room counts as open and settled
export function outcome(x, t, c, r, id) { const y = structuredClone(x); for (const b of y.b) b.wait = 0; const a = flows(y); let n = id && y.b.find(b => b.id === id);
  if (n) n.t = t; else y.b.push(n = { id: 1e9, t, c, r, wait: 0, same: 0 }); const g = flows(y), L = [];
  for (const [k, q] of g) { const p = a.get(k), A = p ? points(a, p, 1) : { lamp: 0, heat: 0, cellar: 0 }, B = points(g, q, 1), d = GOALS.map(m => [m, B[m] - A[m]]).filter(m => m[1]); if (q.b === n || d.length || p?.kind !== q.kind || p?.on !== q.on) L.push({ b: q.b, c: q.b.c, r: q.b.r, was: p?.kind, kind: q.kind, on: q.on, d, me: q.b === n }); }
  return { me: g.get(K(c, r)), list: L }; }
// what the opening day would gain from it, everything counted, the days left included
export function gain(x, t, c, r, id) { const y = structuredClone(x), A = forecast(x); if (id) { if (!turn(y, id, t)) return null; } else { y.jobs = Math.max(1, y.jobs); if (!dig(y, t, c, r)) return null; } const B = forecast(y); return GOALS.map(k => [k, B[k] - A[k]]).filter(q => q[1]); }
export const inTime = (x, more = 1) => x.left >= SETTLE + more; // does a room dug today still settle before the tunnel opens?
// why an answer has stopped growing: [{ why, ids }], the most useful first
export function holding(x, k) { const g = flows(x), Q = [...g.values()], L = [], add = (why, q) => q.length && L.push({ why, ids: q.map(z => z.b.id) }), n = q => near(g, q.b.c, q.b.r);
  if (k === 'lamp') { const wells = Q.filter(q => q.on && q.b.t === 'well'); if (!wells.length) L.push({ why: 'nowell', ids: [] }); else { const low = wells.filter(q => g.get(K(q.b.c, q.b.r + 1))?.b.t !== 'well' && q.b.r < 7 && !landAt(q.b.c, q.b.r + 1)); add('shallow', low); }
    const dim = LAND.crystal.filter(s => { const [c, r] = s.split(',').map(Number); return !NB.some(([a, b]) => { const q = g.get(K(c + a, r + b)); return q?.lit && q.kind; }); }); if (dim.length) L.push({ why: 'crystal', ids: [], cells: dim }); }
  if (k === 'heat') { const st = Q.filter(q => q.b.t === 'stove'); if (!st.length) L.push({ why: 'nostove', ids: [] }); add('drowned', st.filter(q => !q.on)); add('dry', Q.filter(q => q.kind && q.warm && !q.damp)); add('cold', Q.filter(q => q.kind && q.damp && !q.warm)); }
  if (k === 'cellar') { const C = Q.filter(q => q.kind === 'cellar'), m = q => n(q).some(z => z.kind === 'mushroom'), d = q => n(q).some(z => z.kind === 'drying'); if (!C.length) L.push({ why: 'nocellar', ids: [] }); add('nodry', C.filter(q => m(q) && !d(q))); add('nomush', C.filter(q => d(q) && !m(q))); add('lonely', C.filter(q => !d(q) && !m(q))); }
  const fresh = Q.filter(q => q.kind && !old(q.b) && points(g, q)[k] > 0); add('young', fresh.filter(q => SETTLE - q.b.same <= x.left)); add('late', fresh.filter(q => SETTLE - q.b.same > x.left)); return L; }
// ---------- the hill in the county: W.hill is the dig, W.answers the best answer so far to each question, W.tunnel the best tunnel ----------
export const open = W => !!W.hill || !!W.bridge;
export function begin(W) { if (W.hill || !open(W)) return false; W.hill = start(W.towns.home.s.day); return true; }
export function again(W) { if (!W.hill?.done) return false; const met = W.hill.met; W.hill = start(W.towns.home.s.day); W.hill.met = met; return true; } // a fresh hill. Every answer you have stays, and only better ones count
export function finish(W) { const x = W.hill; if (!x || x.done) return null; const m = marks(x), t = total(x); // nobody digs for 18 days and learns nothing
  if (!GOALS.some(k => m[k])) m[GOALS.reduce((a, k) => t[k] / MARKS[k][0] > t[a] / MARKS[a][0] ? k : a)] = 1;
  W.answers ||= { lamp: 0, heat: 0, cellar: 0 }; const better = GOALS.filter(k => m[k] > W.answers[k]).map(k => [k, m[k], W.answers[k]]); for (const [k, n] of better) W.answers[k] = n;
  x.done = grade(m); x.left = 0; x.marks = m; W.tunnel = Math.max(W.tunnel || 0, x.done); spread(W); return { done: x.done, better, marks: m }; }
export function spread(W) { if (W.answers) for (const t of Object.values(W.towns)) t.s.deep = { ...W.answers }; }
export function evening(W) { spread(W); if (!W.hill || W.hill.done) return null; const ev = tick(W.hill); if (ev.last) Object.assign(ev, finish(W)); return ev; }
// helpers from home, as at the bridge: each cart costs more than the last
export const cartCost = x => Math.round(60 * 1.5 ** x.carts / 10) * 10, SPARE = 20;
const piles = W => Object.values(W.towns).flatMap(({ s }) => ['food', 'wood', 'coin'].map(k => [s, k]));
export const spare = W => piles(W).reduce((n, [s, k]) => n + Math.max(0, s[k] - SPARE), 0);
export function cart(W) { const x = W.hill; let n = cartCost(x); if (x.done || spare(W) < n) return false; while (n > 0) { const [s, k] = piles(W).sort((a, b) => b[0][b[1]] - a[0][a[1]])[0], q = Math.min(n, Math.max(1, Math.ceil((s[k] - SPARE) / 4))); s[k] -= q; n -= q; } x.carts++; x.jobs += CART; return true; }
// ---------- the questions, and what each answer is worth at one, two and three marks ----------
export const ASK = {
  lamp:   { name: 'Lamps', gist: 'A workplace works through the night and makes double.', ask: 'How do you see where the sun never reaches?', answer: 'You learn to carry the light with you.', how: 'Bring daylight down into rooms. The deeper the room, the more it counts, and crystals help.', gives: ['Lamps for 3 workplaces in every town. A lit workplace makes double, but homes next door cannot sleep.', 'Lamps for 6 workplaces in every town.', 'A new building, the lantern tower: everything beside it works at night, and homes still sleep.'], art: 'o_lamp', build: 'lantern' },
  heat:   { name: 'Warm floors', gist: 'A home holds 3 more people, and the snow melts next door.', ask: 'How do you keep warm all winter with only one fire?', answer: 'You let hot water do the walking.', how: 'Make rooms that are warm and damp at once. The nearer the top, the more they count.', gives: ['Warm floors for 3 homes in every town: 3 more people each, and no snow next door.', 'Warm floors for 6 homes in every town.', 'A new building, the hot baths: every home beside it gets warm floors.'], art: 'o_steam', build: 'baths' },
  cellar: { name: 'Cellars', gist: 'Joins two buildings across a gap. Each gets the other’s neighbors too.', ask: 'How do two houses become neighbors with a street in between?', answer: 'You go under the street.', how: 'Keep rooms cool, dark and dry, with a mushroom cave on one side and a drying room on the other.', gives: ['3 cellars in every town. Each joins two buildings two tiles apart, and both count all the neighbors of the other.', '6 cellars in every town.', 'A new building, the great cellar: everything beside it counts as next door to everything else beside it.'], art: 'o_hatch', build: 'vault' },
};
