// Several valleys, one calendar. The town you are in is played; the others carry on by themselves and send goods.
import * as G from './rules.js';
import { useMap } from './map.js';
export const PLACES = { home: { name: 'Rivertown', about: 'Open meadows and a slow river.' }, pine: { name: 'Pinewood', about: 'Steep pine country upriver.', rules: ['Woodcutters make 1 more wood per forest', 'Quarries earn coin from the crags', 'Herbalists live off open ground', 'Farms away from the river make only 1 food'] } };
export const SETTLE = { food: 120, wood: 60, coin: 150 };
export const wrap = (s, album = [], seen = 0) => ({ v: 2, cur: 'home', towns: { home: { s, album, seen } } });
export const town = W => W.towns[W.cur];
export const open = W => W.towns.pine || (W.towns.home.s.rank > 2 && G.hall(W.towns.home.s) > 1); // the county opens once the hall has its Great Room
export const canSettle = W => open(W) && !W.towns.pine && G.canPay(W.towns.home.s, SETTLE);
export function go(W, id) { if (!W.towns[id]) return false; W.cur = id; useMap(id); return true; }
// run something for a town that is not on screen: its own river has to be in place while its rules are worked out
export function there(W, id, f) { useMap(id); try { return f(W.towns[id].s); } finally { useMap(W.cur); } }
export function settle(W) {
  if (!canSettle(W)) return false; const h = W.towns.home.s; for (const k in SETTLE) h[k] -= SETTLE[k];
  const s = Object.assign(G.newGame('pine'), { day: h.day, food: 25, wood: 35, coin: 30, found: [...h.found], gifts: [...h.gifts], known: [...h.known], works: h.works, nextRaid: h.day + 14 }); s.jobs = G.jobsPerDay(s);
  W.towns.pine = { s, album: [], seen: s.found.length }; return true;
}
// ---------- county works: big shared projects, paid for bit by bit by every town, that show on the map ----------
export const WORKS = [
  { name: 'The post road',    cost: { food: 300, wood: 300, coin: 400 },    perk: 'Caravans carry twice as much.', at: [57, 46], art: 'stall' },
  { name: 'The fairground',   cost: { food: 1000, wood: 700, coin: 1000 },  perk: 'Season goals bring 2 ribbons.', at: [20, 53], art: 'market_3' },
  { name: 'The stone quays',  cost: { food: 1500, wood: 1500, coin: 2500 }, perk: '1 more job a day in every town.', at: [80, 61], art: 'fishery_3' },
  { name: 'The county bell',  cost: { food: 3000, wood: 2500, coin: 5000 }, perk: 'Every specialty in every town makes 2 more.', at: [40, 33], art: 'watchtower_3' },
];
export const KEEP = 60; // a gift never empties a town's stores
export const work = W => W.towns.pine ? WORKS[W.towns.home.s.works] : null;
export const spare = W => { const w = work(W), o = {}; if (w) for (const k in w.cost) o[k] = Math.min(w.cost[k] - (W.given?.[k] || 0), Object.values(W.towns).reduce((n, t) => n + Math.max(0, t.s[k] - KEEP), 0)); return o; };
export function give(W) { // takes from the fuller town first; returns the finished work, if this gift finished it
  const w = work(W), o = spare(W); if (!w || !Object.values(o).some(n => n > 0)) return null; W.given ||= {};
  for (const k in o) { let n = o[k]; W.given[k] = (W.given[k] || 0) + n; for (const t of Object.values(W.towns).sort((a, b) => b.s[k] - a.s[k])) { const x = Math.min(n, Math.max(0, t.s[k] - KEEP)); t.s[k] -= x; n -= x; } }
  if (Object.entries(w.cost).some(([k, v]) => W.given[k] < v)) return true; W.given = {}; for (const t of Object.values(W.towns)) t.s.works++; return w;
}
const otherOf = (W, id) => Object.keys(W.towns).find(k => k !== id);
export function endDay(W) {
  const ids = Object.keys(W.towns), ev = there(W, W.cur, G.endDay);
  for (const id of ids) if (id !== W.cur) there(W, id, s => { if (s.raid) s.raid.plan = 'pass'; const e = G.endDay(s); if (e.rank) s.news.push(['rank', e.rank]); if (e.goal) s.news.push(['goal', e.goal]); for (const f of e.found) s.news.push(['found', f]); }); // raiders row past a town whose mayor is away
  ev.cargo = [];
  const loads = ids.map(id => { const { s } = W.towns[id], to = otherOf(W, id); if (!to || !s.send) return null; const n = Math.min(s[s.send], there(W, id, G.cargo)); return n > 0 && { id, to, k: s.send, n }; }).filter(Boolean);
  for (const l of loads) { W.towns[l.id].s[l.k] -= l.n; W.towns[l.to].s[l.k] += l.n; ev.cargo.push(l); }
  if (loads.length && !town(W).s.found.includes('caravan')) { G.discover(town(W).s, 'caravan'); ev.found.push('caravan'); }
  share(W); return ev;
}
// what one town learns, all of them know
export function share(W) { for (const key of ['found', 'gifts', 'known']) { const all = [...new Set(Object.values(W.towns).flatMap(t => t.s[key]))]; for (const t of Object.values(W.towns)) for (const x of all) if (!t.s[key].includes(x)) t.s[key].push(x); } }
