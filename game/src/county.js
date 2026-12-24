// Several valleys, one calendar. The town you are in is played; the others carry on by themselves and send goods.
import * as G from './rules.js';
import { arrive } from './guests.js';
import { stars } from './festivals.js';
import { MAPS, useMap } from './map.js';
import { evening } from './crossing.js';
import * as Cave from './cave.js';
import * as Bay from './bay.js';
import * as Coast from './coast.js';
export const PLACES = { home: { name: 'Rivertown', about: 'Open meadows and a slow river.' }, pine: { name: 'Pinewood', about: 'Three high terraces, a lake and two waterfalls.', rules: ['Travelers arrive by raft, each with a wish for a home', 'Give them what they want and they stay, with a talent that helps the town', 'Quarries cut stone from the cliffs, for Rivertown', 'Farms away from the water make only 1 food'] } };
export const SETTLE = { food: 120, wood: 60, coin: 150 };
export const wrap = (s, album = [], seen = 0) => ({ v: 2, cur: 'home', towns: { home: { s, album, seen } } });
export const town = W => W.towns[W.cur];
export const open = W => W.towns.pine || (W.towns.home.s.rank > 2 && G.hall(W.towns.home.s) > 1); // the county opens once the hall has its Great Room
export const canSettle = W => open(W) && !W.towns.pine && G.canPay(W.towns.home.s, SETTLE);
export function go(W, id) { if (!W.towns[id]) return false; W.cur = id; land(W); return true; }
export const land = (W, id) => !id && W.at === 'span' ? useMap(W.at) : useMap(id || W.cur, W.towns[id || W.cur].s.form); // the valley as it is now, great works and all
// run something for a town that is not on screen: its own river has to be in place while its rules are worked out
export function there(W, id, f) { land(W, id); try { return f(W.towns[id].s); } finally { land(W); } }
export function settle(W) {
  if (!canSettle(W)) return false; const h = W.towns.home.s; for (const k in SETTLE) h[k] -= SETTLE[k];
  const s = Object.assign(G.newGame('pine'), { day: h.day, food: 25, wood: 35, coin: 30, bank: 10, found: [...h.found], gifts: [...h.gifts], known: [...h.known], inv: [...h.inv], deep: h.deep && { ...h.deep }, learn: [...(h.learn || [])], works: h.works, nextRaid: h.day + 14, linked: true }); s.jobs = G.jobsPerDay(s) + s.bank; h.linked = true; arrive(s);
  W.towns.pine = { s, album: [], seen: s.found.length }; newAsks(W); return true;
}
// ---------- county works: big shared projects, paid for bit by bit by every town, that show on the map ----------
export const WORKS = [
  { name: 'The post road',    cost: { food: 300, wood: 300, coin: 400 },    perk: 'Caravans carry twice as much.', at: [57, 46], art: 'stall' },
  { name: 'The fairground',   cost: { food: 1000, wood: 700, coin: 1000 },  perk: 'Festivals ask for a quarter less.', at: [20, 53], art: 'market_3' },
  { name: 'The stone quays',  cost: { food: 1500, wood: 1500, coin: 2500 }, perk: '1 more job a day in every town.', at: [80, 61], art: 'fishery_3' },
  { name: 'The county bell',  cost: { food: 3000, wood: 2500, coin: 5000 }, perk: 'Every specialty in every town makes 2 more.', at: [40, 33], art: 'watchtower_3' },
];
export const KEEP = 60; // a gift never empties a town's stores
export const work = W => W.towns.pine ? WORKS[W.towns.home.s.works] : null;
export const spare = W => { const w = work(W), o = {}; if (w) for (const k in w.cost) o[k] = Math.min(w.cost[k] - (W.given?.[k] || 0), Object.values(W.towns).reduce((n, t) => n + Math.max(0, t.s[k] - KEEP), 0)); return o; };
export function give(W) { // takes from the fuller town first; returns the finished work, if this gift finished it
  const w = work(W), o = spare(W); if (!w || !Object.values(o).some(n => n > 0)) return null; W.given ||= {};
  for (const k in o) { let n = o[k]; W.given[k] = (W.given[k] || 0) + n; for (const t of Object.values(W.towns).sort((a, b) => b.s[k] - a.s[k])) { const x = Math.min(n, Math.max(0, t.s[k] - KEEP)); t.s[k] -= x; n -= x; } }
  return finish(W) || true;
}
const finish = W => { const w = work(W); if (!w || Object.entries(w.cost).some(([k, v]) => (W.given?.[k] || 0) < v)) return null; W.given = {}; for (const t of Object.values(W.towns)) t.s.works++; return w; };
// ---------- great works: they change the map for good. You pick one of two, and neither is the wrong one ----------
export const GREAT = {
  canal: { name: 'The canal', art: 'bridge', text: 'A second waterway through the eastern meadow, with an island in between.', perk: 'Boats join up the banks: every workplace beside the canal counts as standing beside all the others there. A bakery at one end can use the farms at the other. The water is always clean.', suits: 'Suits a town of workshops.' },
  lake:  { name: 'The lake',  art: 'raft',     text: 'A dam below the bend, and the river spreads out into a lake in the middle of town.', perk: 'Every workplace on the shore counts all the homes on the shore as next door. Those homes pay 4 more coin, taverns earn 6 more, and fisheries bring in 8 more food.', suits: 'Suits a town of homes, taverns and fish.' },
};
export const GREAT_AT = 3; // the rank Rivertown needs first
export const canGreat = W => !W.great && !W.towns.home.s.form && W.towns.home.s.rank >= GREAT_AT;
const income = W => Object.keys(W.towns).reduce((n, id) => { const t = there(W, id, G.total); return n + t.food + t.wood + t.coin; }, 0);
export const greatNeed = W => ({ loads: Math.max(600, Math.round(income(W) * .12) * 100) }); // about two seasons of what the towns make now
export function startGreat(W, id) { if (!canGreat(W) || !GREAT[id]) return false; const n = greatNeed(W), head = Math.min(Math.floor(n.loads / 2), W.chest || 0); W.chest = (W.chest || 0) - head; W.great = { id, loads: n.loads, have: head }; return true; }
// a gift takes every town's stores down to KEEP, the fullest pile first
export const spareGreat = W => W.great ? Math.min(W.great.loads - W.great.have, Object.values(W.towns).reduce((n, { s }) => n + ['food', 'wood', 'coin'].reduce((m, k) => m + Math.max(0, s[k] - KEEP), 0), 0)) : 0;
export function giveGreat(W) { const N = spareGreat(W); let n = N; while (n > 0) { const [s, k] = Object.values(W.towns).flatMap(({ s }) => ['food', 'wood', 'coin'].map(k => [s, k])).sort((a, b) => b[0][b[1]] - a[0][a[1]])[0], x = Math.min(n, Math.max(1, Math.ceil((s[k] - KEEP) / 4))); s[k] -= x; n -= x; W.great.have += x; } return N; }
export const spots = id => (id === 'canal' ? MAPS.home_canal.canal.map(q => q.join()) : Object.entries(MAPS.home_lake.lake).flatMap(([r, w]) => Array.from({ length: 2 * w + 1 }, (_, i) => MAPS.home.river[r] - w + i + ',' + r)).filter(k => { const [c, r] = k.split(',').map(Number); return MAPS.home.river[r] !== c; }));
export const inTheWay = (W, id = W.great?.id) => id ? W.towns.home.s.b.filter(b => spots(id).includes(b.c + ',' + b.r)) : [];
function openGreat(W) { const g = W.great, h = W.towns.home.s; if (!g || g.have < g.loads) return null; const S = new Set(spots(g.id)); G.lift(h, (c, r) => S.has(c + ',' + r)); h.form = g.id; h.freeTo = h.day + G.SEASON_DAYS; h.finds = []; W.great = null; (W.done ||= []).push(g.id); land(W); return g.id; }
// each evening, whatever the stores cannot hold goes to the work in hand; with none, to the county chest, which pays for the next one
export function spill(W) { const o = { n: 0, work: null };
  for (const [id, { s }] of Object.entries(W.towns)) for (const k of ['food', 'wood', 'coin']) { let x = s[k] - there(W, id, G.cap); if (x <= 0) continue; s[k] -= x; o.n += x;
    const w = work(W); if (w) { W.given ||= {}; const y = Math.min(x, Math.max(0, w.cost[k] - (W.given[k] || 0))); W.given[k] = (W.given[k] || 0) + y; x -= y; o.work = finish(W) || o.work; }
    if (W.great) { const y = Math.min(x, W.great.loads - W.great.have); W.great.have += y; x -= y; } W.chest = (W.chest || 0) + x; } return o; }
// ---------- what the towns ask of each other: one order a season each, filled by the daily caravans ----------
export function newAsks(W) { W.asks = {}; for (const id of Object.keys(W.towns)) { const from = otherOf(W, id); if (!from) continue; const k = G.NEEDS[id], rate = there(W, from, G.total)[k]; W.asks[id] = { k, n: Math.max(8, Math.ceil((rate * G.SEASON_DAYS) * 1.2 / 2) * 2 + 4), got: 0, done: false }; } }
export const askPrize = (W, id) => { const r = W.towns[otherOf(W, id)].s.rank; return { food: 30 + 15 * r, wood: 20 + 15 * r, coin: 40 + 20 * r }; };
// link up towns from older saves, or freshly settled ones
export function tie(W) { if (!W.towns.pine) return W; for (const t of Object.values(W.towns)) t.s.linked = true; if (!W.asks) newAsks(W); return W; }
// saves from before the stores had a limit: the old piles become the county chest
export function limits(W) { if (W.six) return 0; W.six = 1; const { n } = spill(W); return n; }
// what the caravans change each day: + arrives, - leaves
export function flow(W, id) { const o = { food: 0, wood: 0, coin: 0 }, to = otherOf(W, id); for (const [k, n] of Object.entries(Bay.draws(W, id))) o[k] -= n; if (!to) return o; for (const [a, sign] of [[id, -1], [to, 1]]) { const s = W.towns[a].s; if (s.send) o[s.send] += sign * Math.min(Math.max(0, s[s.send] + there(W, a, G.total)[s.send]), there(W, a, G.cargo)); } return o; }
// a town that gives away what it is short of itself
export function drain(W, id) { const s = W.towns[id].s; if (!otherOf(W, id) || !s.send) return null; const k = s.send, make = there(W, id, G.total)[k], net = make + flow(W, id)[k]; return s[k] + net < Math.max(30, make) && s[k] < 100 && there(W, id, G.cargo) >= make ? k : null; }
export const other = (W, id) => otherOf(W, id);
const otherOf = (W, id) => Object.keys(W.towns).find(k => k !== id);
export function endDay(W) {
  const ids = Object.keys(W.towns), away = !!W.at || !!W.out, me = town(W).s, left = me.jobs, ev = away ? { made: [], opened: [], grew: [], found: [], unlocked: [], season: null } : there(W, W.cur, G.endDay); if (!away) me.jobs = Math.max(me.jobs, Math.min(4 * G.jobsPerDay(me) + (me.bank || 0), left + G.jobsPerDay(me))); // jobs you did not use are saved, up to four days of them
  for (const id of ids) if (away || id !== W.cur) there(W, id, s => { const left = s.jobs; if (s.raid) s.raid.plan = 'pass'; const e = G.endDay(s, true); ev.idle ||= {}; ev.idle[id] = e; s.jobs = Math.min(G.jobsPerDay(s) * 4 + (s.bank || 0), left + G.jobsPerDay(s)); if (away) ev.season ??= e.season; if (e.rank) s.news.push(['rank', e.rank]); if (e.fest) s.news.push(['fest', e.fest]); for (const f of e.found) s.news.push(['found', f]); }); // raiders row past a town whose mayor is away
  // goods go straight to the town that can use them
  ev.asks = [];
  if (W.towns.pine) { for (const id of ids) { const n = id === W.cur && !away ? ev.goods : ev.idle[id].goods, to = otherOf(W, id), k = G.MADE[id]; if (!n) continue; W.towns[to].s[k] += n; const q = W.asks?.[to]; if (q && !q.done) { q.got += n; if (q.got >= q.n) { q.done = true; const p = askPrize(W, to); for (const x in p) W.towns[id].s[x] += p[x]; for (const t of Object.values(W.towns)) t.s.ribbons++; ev.asks.push({ from: to, maker: id, k, n: q.n, prize: p }); } } } if (ev.season != null) newAsks(W); }
  ev.cargo = [];
  const loads = ids.map(id => { const { s } = W.towns[id], to = otherOf(W, id); if (!to || !s.send) return null; const n = Math.min(s[s.send], there(W, id, G.cargo)); return n > 0 && { id, to, k: s.send, n }; }).filter(Boolean);
  for (const l of loads) { l.n = Math.min(l.n, W.towns[l.id].s[l.k]); W.towns[l.id].s[l.k] -= l.n; W.towns[l.to].s[l.k] += l.n; ev.cargo.push(l); }
  if (loads.length && !away && !town(W).s.found.includes('caravan')) { G.discover(town(W).s, 'caravan'); ev.found.push('caravan'); }
  ev.span = evening(W); land(W); const sp = spill(W); ev.spill = sp.n; ev.work = sp.work; ev.great = openGreat(W);
  ev.cave = Cave.evening(W); ev.bay = Bay.evening(W); if (W.bay) { ev.coast = Coast.evening(W); W.bay.held = W.coast ? [...W.coast.mine] : []; } share(W); return ev;
}
// quiet days in one go. It stops the moment anything asks for you, or at the end of the season; unused jobs are saved up meanwhile
export function rest(W, max = 6) {
  const { s } = town(W), was = { food: s.food, wood: s.wood, coin: s.coin }, old = new Set(s.b.filter(G.ready).map(b => b.id)); let ev, days = 0, spillt = 0, got = 0, why = '', album = false; const opened = [];
  while (days < max && !why) { ev = endDay(W); days++; spillt += ev.spill; opened.push(...ev.opened); album ||= ev.album;
    for (const f of [...s.finds]) { G.collect(s, f.id); got++; } ev.find = null;
    why = ev.span?.done ? 'The long bridge is open' : ev.cave.learned ? 'The school has worked it out' : ev.cave.opened ? 'Something has opened' : ev.bay.war === 'offer' ? 'News from the bay' : ev.bay.war === 'won' || ev.bay.war === 'lost' ? 'The race is over' : ev.season != null ? 'A new season' : ev.raid === 'here' ? 'The raiders are here' : ev.raid === 'spotted' ? 'Raiders on the river' : ev.great ? 'The great work is finished' : ev.work ? 'A county work is finished' : ev.rank ? 'The town has grown' : ev.fest ? 'The festival' : ev.found.length ? 'A discovery' : ev.unlocked.length ? 'A new building' : ev.guest ? 'A guest has come' : s.fest && G.daysLeft(s) === 1 && stars(s) < 3 ? 'The festival is tonight' : ev.asks.length ? 'An order is filled' : s.map !== 'pine' && s.b.some(b => G.ready(b) && !old.has(b.id)) ? 'Something is ready to grow' : opened.length ? 'A building is finished' : ''; }
  return Object.assign(ev, { opened, album, rested: days, why, got, spill: spillt, net: Object.fromEntries(Object.entries(was).map(([k, v]) => [k, s[k] - v])) });
}
// what one town learns, all of them know
export function share(W) { for (const key of ['found', 'gifts', 'known', 'inv']) { const all = [...new Set(Object.values(W.towns).flatMap(t => t.s[key]))]; for (const t of Object.values(W.towns)) for (const x of all) if (!t.s[key].includes(x)) t.s[key].push(x); } }
