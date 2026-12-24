// The coast beyond the bay: seven places that belong either to you or to Skarn. Those who fight come from the harbor's quarters and from the towns.
// The fights themselves are in fight.js. Skarn's strength answers only to how you do: up when you win, down when you lose.
import { start, stars, CREW, FOES, W as FW, H as FH, us } from './fight.js';
import { guestCount } from './guests.js';
export const COLS = 22, ROWS = 44, CREWS = 3, REST = 3, NOTICE = 5, EVERY = [9, 13], FILL = [], lay = () => {};
// fields: . land  ~ water  T trees  ^ rock  a where your people land  x where raiders stand  w where their boats come in  b your boats  B what the fight is about
export const PLACES = {
  seal: { name: 'Seal Rock', at: [8, 6], goal: 'clear', next: ['drift', 'toll'], art: 'fishery', mark: 'The hut', gain: '12 fish a day for the harbor', give: { food: 12 }, text: 'A bare rock with a hut and a great many seals.', field: ['~b~~~~', '~aa.~~', '..a..~', '.T..^x', '....T.', '~xB..w', '~..x.~', '~~w.~~'] },
  drift: { name: 'Driftwood Beach', at: [1, 14], goal: 'fetch', next: ['weavers', 'beacon'], art: 'stack', mark: 'The tool chest', gain: '12 wood a day for the harbor', give: { wood: 12 }, text: 'The sea leaves half a forest here every spring.', field: ['.aab~~', '..a.~~', 'T..T.~', '..^..w', '.x..T~', '..Tx.~', '.xB..~', '...w~~'] },
  toll: { name: 'The Narrows', at: [15, 14], goal: 'clear', next: ['quarry', 'beacon'], art: 'watchtower', mark: 'The toll house', gain: 'Every ship out trading earns 2 more coin', text: 'Every merchant has to pass here, and Skarn charges for it.', field: ['~~baa~', '.T.a..', '...x..', '~~..~~', '~..~~~', '.x...T', '..B^.x', '~w..~~'] },
  beacon: { name: 'Beacon Head', at: [8, 22], goal: 'guard', next: ['gate'], art: 'watchtower_2', mark: 'The beacon', gain: 'Harbor stores hold 100 more of everything', text: 'Whoever keeps this light burning can be found in the dark.', field: ['~~b~~~', '~aaa.~', '....T.', 'w.^B..', '..T..w', '~x..x~', '~.x..~', '~~.w~~'] },
  weavers: { name: 'Weavers’ Cove', at: [1, 25], goal: 'guard', next: ['gate'], art: 'weaver_2', mark: 'The weavers’ house', gain: '6 cloth a day for the harbor', give: { cloth: 6 }, text: 'Its weavers would much rather work for you, and said so.', field: ['~.aa.~', 'b.a.T~', '~T..w~', '..B...', '.^..T.', '~x..x~', 'w..T.~', '~~x.~~'] },
  quarry: { name: 'Greystone', at: [15, 25], goal: 'fetch', next: ['gate'], art: 'quarry', mark: 'The mason’s chest', gain: '1 stone a day for Rivertown', text: 'The best stone on the coast, and somebody has hidden the tools.', field: ['~~aab~', '.^.a^.', '..T...', '^....w', '..x^..', 'x..T.^', '.^.B.x', '~..w~~'] },
  gate: { name: 'Skarn Gate', at: [8, 34], goal: 'chief', next: [], art: 'r_watchtower_3', mark: 'The gate', gain: 'Skarn’s fleet is 2 weaker in every race', text: 'The way into Skarn. The chief stands here in person.', field: ['b.aa.b', '.T..a.', '..^...', 'w...T.', '.x^..w', '..x.x.', 'T.B..T', '^.xw.^'] },
};
export const NAMES = Object.keys(PLACES), ROUNDS = { clear: 6, guard: 4, fetch: 8, chief: 8 };
export const GOAL = {
  clear: p => ['Drive them off', 'Send every raider home before dusk.'], guard: p => [`Hold ${low(p)}`, `${PLACES[p].mark} has to stand until dusk.`],
  fetch: p => [`Fetch ${low(p)}`, `Carry it to the tiles with a rope, where your boat waits.`], chief: () => ['Beat the chief', 'When the chief has had enough, everybody goes home.'] };
const low = p => PLACES[p].mark[0].toLowerCase() + PLACES[p].mark.slice(1);

// ---------- the map: fields, and the land around them that is only there to look at ----------
const MORE = [[2, 0, 5.5, 3.2], [11, -.6, 9, 3.0], [20, 0, 4.5, 3.4], [-.4, 18, 1.9, 3.6], [22, 16, 1.4, 2.6], [22.1, 21, 1.3, 1.2], [-.5, 28.6, 1.8, 3.4], [22.3, 29, 1.6, 3.6], [8, 30.6, .9, .7], [18.6, 9.6, 1.1, 1.0], [3.4, 8.6, 1.4, 1.1], [13.7, 32.4, .7, .6], [11, 45, 13, 3.6], [3, 43, 4.2, 3.2], [19.6, 42.6, 4.4, 4.0], [10.8, 42.6, 4.6, 1.6]];
const grid = (() => { const g = Array.from({ length: ROWS }, () => Array(COLS).fill('~')), own = {};
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [x, y, a, b] of MORE) if (((c + .5 - x) / a) ** 2 + ((r + .5 - y) / b) ** 2 < 1) g[r][c] = (c * 7 + r * 5) % 11 === 0 ? '^' : (c * 5 + r * 3) % 4 < 2 ? 'T' : '.';
  for (const [k, p] of Object.entries(PLACES)) p.field.forEach((q, r) => [...q].forEach((t, c) => { g[p.at[1] + r][p.at[0] + c] = '~bT^'.includes(t) ? t === 'b' ? '~' : t : '.'; own[(p.at[0] + c) + ',' + (p.at[1] + r)] = k; }));
  const dry = (c, r) => (g[r]?.[c] ?? '~') !== '~' && g[r]?.[c] !== '='; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (g[r][c] === '~') { let near = false; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.hypot(x, y) < 1.9 && dry(c + x, r + y)) near = true; if (!near) g[r][c] = '='; }
  return { g, own }; })();
export const tile = (c, r) => grid.g[r][c], areaAt = (c, r) => grid.own[c + ',' + r] || null;

// ---------- the fighters: how good they are is decided at home ----------
export const FROM = {
  shields: { of: 'home', need: [0, 3, 6], word: 'watchtower levels in Rivertown', where: 'Rivertown', tip: 'Build watchtowers in Rivertown, and raise them.' },
  axes: { of: 'bay', need: [0, 1, 3], word: 'improved timber yards', where: 'the bay', tip: 'Improve timber yards on the bay.' },
  nets: { of: 'bay', need: [0, 1, 3], word: 'improved fish docks', where: 'the bay', tip: 'Improve fish docks on the bay.' },
  bows: { of: 'pine', need: [0, 5, 12], word: 'guests living in Pinewood', where: 'Pinewood', tip: 'Find homes for guests in Pinewood.' },
};
export const have = (W, k) => { const s = W.towns, B = W.bay; return k === 'shields' ? s.home.s.b.filter(b => b.t === 'watchtower' && !b.wait).reduce((n, b) => n + (b.lvl || 1), 0) : k === 'bows' ? s.pine ? guestCount(s.pine.s) : -1 : B.b.filter(q => q.k === (k === 'axes' ? 'timber' : 'docks') && q.as && q.n >= 6).length; };
export const rank = (W, k) => FROM[k].need.filter(n => have(W, k) >= n).length; // 0: nobody comes from there yet
export const drilled = (W, k) => !!W.bay.drill?.[{ shields: 'home', bows: 'pine' }[k]];
export const crew = (W, k) => { const n = rank(W, k), d = drilled(W, k) ? 1 : 0; return { k, rank: n, hp: CREW[k].hp + (n > 1) + d, move: CREW[k].move + d }; };
export const resting = (W, k) => Math.max(0, (W.coast.rest[k] || 0) - W.bay.day);
export const ready = W => Object.keys(CREW).filter(k => rank(W, k) && !resting(W, k));

// ---------- the war for the coast ----------
export const opens = W => !!W.bay && W.bay.rank > 1 && W.bay.ships > 2;
export const begin = W => W.coast ||= { v: 1, mine: [], might: 0, slump: 0, best: {}, rest: {}, sailed: -1, raid: null, next: 0, fight: null, wins: 0, losses: 0, last: null, seed: 3 + W.bay.day * 31, news: ['coast'] };
export const holds = (W, p) => !!W.coast?.mine.includes(p), tell = W => { W.bay.held = [...W.coast.mine]; }; // the harbor feels it at once
export const open = (W, p) => !holds(W, p) && (p === 'seal' || NAMES.some(q => holds(W, q) && (PLACES[q].next.includes(p) || PLACES[p].next.includes(q))));
export const price = W => ({ food: Math.min(220, 40 + 15 * W.coast.might), cloth: Math.min(110, 15 + 8 * W.coast.might) });
export const gifts = W => { const o = {}; for (const p of W.coast?.mine || []) for (const [k, n] of Object.entries(PLACES[p].give || {})) o[k] = (o[k] || 0) + n; return o; };
export const total = W => Object.values(W.coast.best).reduce((a, b) => a + b, 0);
export function why(W, p, picks, mode = 'take') { const K = W.coast, B = W.bay, c = price(W); if (K.fight) return 'A fight is on'; if (K.sailed === B.day) return 'Everybody is back tomorrow'; if (!picks.length) return ready(W).length ? 'Choose who goes' : 'Everybody is resting'; if (mode === 'take') { const m = Object.keys(c).filter(k => B[k] < c[k]).map(k => `${c[k] - B[k]} more ${k === 'food' ? 'fish' : k}`); if (m.length) return 'Needs ' + m.join(' and '); } return ''; }

// who stands there. Known before you sail, so choosing who goes means something
const COST = 'raider slinger spear breaker'.split(' '), rng = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export function foes(W, p, mode = 'take') { const K = W.coast, m = mode === 'spar' ? Math.max(1, NAMES.indexOf(p)) : K.might, goal = mode === 'raid' ? 'guard' : PLACES[p].goal, R = rng(NAMES.indexOf(p) * 977 + m * 131 + (mode === 'raid' ? 4099 : 17) + K.wins * 7 + 11); for (let i = 0; i < 5; i++) R();
  const pool = COST.slice(0, m < 1 ? 1 : m < 2 ? 2 : m < 4 ? 3 : 4), draw = (n, min = 0) => { const L = []; while (n >= 2) { const can = pool.filter(k => FOES[k].cost <= n); const k = can[Math.floor(R() * can.length)]; L.push(k); n -= FOES[k].cost; } while (L.length < min) L.push('raider'); return L; };
  const first = draw(BUDGET.first(m, goal), 2).slice(0, goal === 'chief' ? 4 : 6), rounds = ROUNDS[goal], waves = Array.from({ length: rounds - 1 }, (_, i) => { const n = BUDGET.wave(m, goal, i); return n >= 2 ? draw(n).slice(0, 2) : []; }); while (goal === 'clear' && waves.length && !waves.at(-1).length) waves.pop();
  return { goal, rounds, m, first: goal === 'chief' ? ['chief', ...first] : first, waves }; }
export const BUDGET = {
  first: (m, g) => ({ clear: 5, guard: 4, fetch: 4, chief: 4 })[g] + Math.min(9, m * ({ clear: 1.1, chief: 1 }[g] || .7)),
  wave: (m, g, i) => g === 'clear' ? (m > 1 && i === 0) || (m > 4 && i === 1) || (m > 8 && i === 2) ? 2 + (m > 6) * 2 : 0 : g === 'guard' ? i < 2 && (i || m > 2) ? 2 + (m > 5) + (m > 9) : 0 : g === 'fetch' ? i % 2 === 0 && i < 5 ? 2 + (m > 4) + (m > 8) * 2 : 0 : i % 2 === 0 ? 2 + (m > 8) * 2 : 0,
};
export function sail(W, p, picks, mode = 'take') { const K = W.coast; picks = picks.filter(k => ready(W).includes(k)).slice(0, CREWS); if (why(W, p, picks, mode)) return null; if (mode === 'take') for (const [k, n] of Object.entries(price(W))) W.bay[k] -= n; if (mode !== 'spar') K.sailed = W.bay.day;
  const P = PLACES[p], F = P.field, at = ch => F.flatMap((q, r) => [...q].flatMap((t, c) => t === ch ? [[c, r]] : [])), q = foes(W, p, mode), a = at('a'), x = at('x'), mark = at('B')[0], R = rng(K.seed++ * 7919 + 5); R(); R();
  const more = F.flatMap((q, r) => [...q].flatMap((t, c) => t === '.' && r > 3 ? [[c, r]] : [])); while (x.length < q.first.length) x.push(more.splice(Math.floor(R() * more.length), 1)[0]); x.sort(() => R() - .5); if (q.goal === 'chief') { const n = x.reduce((b, s, i) => Math.hypot(s[0] - mark[0], s[1] - mark[1]) < Math.hypot(x[b][0] - mark[0], x[b][1] - mark[1]) ? i : b, 0); x.unshift(...x.splice(n, 1)); }
  const f = start({ t: F.map(q => q.replace(/[axwB]/g, '.').replace(/b/g, '~')), goal: q.goal, rounds: q.rounds, crews: picks.map((k, i) => ({ ...crew(W, k), c: a[i][0], r: a[i][1] })), foes: q.first.map((k, i) => ({ k, c: x[i][0], r: x[i][1] })),
    things: [...at('b').map(([c, r], i, L) => ({ k: 'boat', c, r, hp: L.length > 1 ? 2 : 3 })), { k: q.goal === 'fetch' ? 'prize' : 'mark', c: mark[0], r: mark[1], hp: q.goal === 'guard' ? 5 : q.goal === 'fetch' ? 1 : 9 }], waves: q.waves, doors: at('w').filter(([c, r]) => F[r][c] === 'w'), home: a, seed: 1 + Math.floor(R() * 2e9) });
  f.prizeAt = mark; Object.assign(f, { p, mode, m: q.m }); K.fight = f; return f; }
// what is left of it afterwards. Losing costs supplies already eaten, a place you may win back, and a few days in bed
export function settle(W) { const K = W.coast, f = K.fight; if (!f?.done) return null; const { p, mode } = f, won = f.done === 'won', n = stars(f), was = K.best[p] || 0, o = { p, mode, won, stars: n, was, why: f.why, out: [...f.out] }; K.fight = null; if (n > was) K.best[p] = n; if (mode === 'spar') { K.last = o; return o; }
  for (const k of f.out) K.rest[k] = W.bay.day + REST + 1; if (won) { K.wins++; K.might++; K.slump = 0; if (mode === 'take') { K.mine.push(p); o.all = K.mine.length === NAMES.length && !K.whole; if (o.all) K.whole = W.bay.day; } } else { K.losses++; K.slump = Math.min(3, K.slump + 1); K.might = Math.max(0, K.might - K.slump); if (mode === 'raid') K.mine = K.mine.filter(q => q !== p); }
  if (mode === 'raid') K.raid = null; tell(W); if (!K.next || mode === 'raid') K.next = W.bay.day + EVERY[0] + (K.seed * 5) % (EVERY[1] - EVERY[0] + 1); K.last = o; return o; }
export const giveUp = W => { const f = W.coast.fight; if (f && !f.done) { f.done = 'lost'; f.why = 'left'; } };
// once a day, after the bay's own evening
export function evening(W) { const ev = {}; if (!W.coast) { if (opens(W)) { begin(W); ev.open = 1; } return ev; } const K = W.coast, d = W.bay.day; if (K.mine.includes('quarry')) W.towns.home.s.stone = (W.towns.home.s.stone || 0) + 1;
  if (K.raid) { if (--K.raid.left <= 0) { const p = K.raid.p; K.mine = K.mine.filter(q => q !== p); K.raid = null; K.next = d + 10; ev.lost = p; K.news.push('gone:' + p); } }
  else if (K.next && d >= K.next && K.mine.length > 1 && !K.fight) { const edge = K.mine.filter(p => NAMES.some(q => !holds(W, q) && (PLACES[p].next.includes(q) || PLACES[q].next.includes(p)))), L = edge.length ? edge : K.mine; K.raid = { p: L[(K.seed * 13 + d) % L.length], left: NOTICE }; ev.raid = K.raid.p; K.news.push('raid:' + K.raid.p); }
  return ev; }
