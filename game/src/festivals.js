// Festivals and traditions. Each season a town may host one festival. Three things are judged on the season's last evening, a star each.
// Stars earn a tradition: a lasting change to the rules, with a cost. A town keeps four, so what it celebrates decides what kind of town it is.
import { isRiver, isCliff, level, inside, isCanal, isLake } from './map.js';
import { linkOf, TYPES, CRAFTS, SEASON_DAYS, near, isHome, treesBy, unlocked, season, murkyRows, waterRows, logSources, total, daysLeft, cap } from './rules.js';
import { living, guestCount } from './guests.js';

export const SLOTS = 4, GAIN = [0, .2, .4, .6], LOSS = .15;
const work = b => !!CRAFTS[b.t], AROUND = [[0, -1], [1, 0], [0, 1], [-1, 0]], sides = b => AROUND.map(([x, y]) => [b.c + x, b.r + y]).filter(q => inside(...q));
const wet = b => sides(b).some(q => isRiver(...q)), pc = l => Math.round(GAIN[l] * 100) + '%', FAR = [0, '2 tiles away in a straight line', 'up to 2 steps away', 'up to 3 steps away'];
const grows = b => ['farm', 'orchard'].includes(b.t);

// reach: [who reaches, whom]. fits: true makes more, false makes less, null is not touched by it
export const TRADITIONS = [
  { id: 'night',  name: 'Night market',   art: 'tavern_2',    reach: ['tavern', b => isHome(b)],                    up: l => `Taverns count homes ${FAR[l]}`,               down: 'Farms and orchards make 15% less', fits: (s, b) => grows(b) ? false : null },
  { id: 'ovens',  name: 'Shared ovens',   art: 'bakery_2',    reach: ['bakery', b => b.t === 'farm'],       up: l => `Bakeries count farms ${FAR[l]}`,              down: 'Taverns and markets make 15% less', fits: (s, b) => ['tavern', 'market'].includes(b.t) ? false : null },
  { id: 'logs',   name: 'Timber road',    art: 'sawmill_2',   reach: ['sawmill', b => b.t === 'woodcutter'], up: l => `Sawmills count woodcutters ${FAR[l]}`,       down: 'Homes pay 15% less', fits: (s, b) => isHome(b) ? false : null },
  { id: 'lanes',  name: 'Busy lanes',     art: 'rowhouse',    up: l => `Anything touching 3 or more buildings makes ${pc(l)} more`,     down: 'Everything else makes 15% less', fits: (s, b, nb) => nb.length > 2 },
  { id: 'room',   name: 'Elbow room',     art: 'gardenhouse', up: l => `Anything touching 2 buildings or fewer makes ${pc(l)} more`,    down: 'Everything else makes 15% less', fits: (s, b, nb) => nb.length < 3 },
  { id: 'water',  name: 'River folk',     art: 'fishery',     up: l => `Anything beside water makes ${pc(l)} more`,                     down: 'Everything else makes 15% less', fits: (s, b) => wet(b) },
  { id: 'woods',  name: 'Forest folk',    art: 'forest_0',    up: l => `Anything beside a forest makes ${pc(l)} more`,                  down: 'Everything else makes 15% less', fits: (s, b) => treesBy(s, b) > 0 },
  { id: 'guild',  name: 'Guild streets',  art: 'smithy_2',    up: l => `Workplaces beside one of their own kind make ${pc(l)} more`,    down: 'Other workplaces make 15% less', fits: (s, b, nb) => work(b) ? nb.some(x => x.t === b.t) : null },
  { id: 'motley', name: 'Every trade',    art: 'market',      up: l => `Workplaces beside a home and another trade make ${pc(l)} more`, down: 'Other workplaces make 15% less', fits: (s, b, nb) => work(b) ? nb.some(isHome) && nb.some(x => work(x) && x.t !== b.t) : null },
  { id: 'clans',  name: 'Red banners',    art: 'longhouse',   up: l => `Anything in raider colors makes ${pc(l)} more`,                 down: 'Homes in the usual colors pay 15% less', fits: (s, b) => b.style || b.form === 'long' ? true : isHome(b) ? false : null, when: s => s.gifts.includes('style') },
  { id: 'hill',   name: 'Hill folk',      art: 'windmill',    up: l => `Anything above the valley floor makes ${pc(l)} more`,           down: 'The valley floor makes 15% less', fits: (s, b) => level(b.c, b.r) > 0, when: s => s.map === 'pine' },
  { id: 'hosts',  name: 'Guest right',    art: 'lamp',        up: l => `Guests’ homes, and everything beside them, make ${pc(l)} more`, down: 'Everything else makes 15% less', fits: (s, b, nb) => !!b.guest || nb.some(x => x.guest), when: s => s.map === 'pine' },
];
export const tradition = id => TRADITIONS.find(t => t.id === id);
export const levelOf = (s, id) => s.trad.find(t => t.id === id)?.lv || 0;
const steps = (a, b) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
const onCanal = b => sides(b).some(q => isCanal(...q)), onLake = b => sides(b).some(q => isLake(...q));
// everything that counts as standing beside b: what touches it, what a tradition lets it reach, and what the water of a great work joins it to
export function beside(s, b) {
  const L = near(s, b), add = f => { for (const x of s.b) if (x !== b && !x.wait && !L.includes(x) && f(x)) L.push(x); };
  for (const q of s.trad) { const T = tradition(q.id); if (T?.reach?.[0] === b.t) add(x => T.reach[1](x) && (q.lv === 1 ? steps(b, x) === 2 && (b.c === x.c || b.r === x.r) : steps(b, x) <= q.lv)); }
  if (s.form === 'canal' && work(b) && onCanal(b)) add(x => work(x) && onCanal(x));
  if (s.form === 'lake' && !isHome(b) && work(b) && onLake(b)) add(x => isHome(x) && onLake(x));
  if (s.deep) { for (const e of s.b) if (linkOf(s, b) === e || linkOf(s, e) === b) { const q = near(s, e); add(x => x === e || q.includes(x)); } /* a cellar joins two streets: each end has the other's neighbors too */ for (const v of near(s, b)) if (v.t === 'vault') { const q = near(s, v); add(x => q.includes(x)); } }
  return L;
}
// is b beside one of these kinds, seen from either side?
const by = (s, b, ...T) => s.b.some(x => T.includes(x.t) && !x.wait && x !== b && (steps(x, b) === 1 || beside(s, x).includes(b)));

// ---------- what is judged. n: how many a town of rank r is asked for the first time; every time it is held again asks 1 more ----------
const count = f => s => s.b.filter(b => !b.wait && b.t !== 'grove' && f(s, b)).length;
const J = {
  homesGreen:  [n => `${n} homes beside a garden house, orchard or green`, count((s, b) => isHome(b) && near(s, b).some(x => x.form === 'garden' || x.t === 'orchard' || x.t === 'green')), 1, 2],
  woodland:    [n => `${n} buildings beside a forest`, count((s, b) => treesBy(s, b) > 0), 2, 3, 24],
  drive:       [n => `${n} woodcutters floating logs to a sawmill`, s => s.b.filter(m => m.t === 'sawmill' && !m.wait).reduce((k, m) => k + logSources(s, m).length, 0), 1, 1, 7],
  lumber:      [n => `${n} woodcutters and sawmills`, count((s, b) => b.t === 'woodcutter' || b.t === 'sawmill'), 2, 2, 16],
  wetFields:   [n => `${n} farms or fisheries on clean water`, s => { const m = murkyRows(s); return count((s, b) => (b.t === 'farm' || b.t === 'fishery') && waterRows(b).some(r => !m.has(r)))(s); }, 2, 2, 16],
  farms:       [n => `${n} farms and orchards`, count((s, b) => grows(b)), 3, 1.5],
  baked:       [n => `${n} farms or orchards beside a bakery or tavern`, count((s, b) => grows(b) && by(s, b, 'bakery', 'tavern')), 1, 1.5, 12],
  boats:       [n => `${n} homes beside riverside taverns`, count((s, b) => isHome(b) && s.b.some(x => x.t === 'tavern' && !x.wait && wet(x) && beside(s, x).includes(b))), 1, 2],
  bank:        [n => `${n} workplaces beside the water`, count((s, b) => work(b) && wet(b)), 4, 2],
  kinds:       [n => `${n} different kinds of workplace`, s => new Set(s.b.filter(b => work(b) && !b.wait).map(b => b.t)).size, 4, 1.2, 11],
  mixed:       [n => `${n} workplaces beside both a home and another trade`, count((s, b) => work(b) && near(s, b).some(isHome) && near(s, b).some(x => work(x) && x.t !== b.t)), 2, 2],
  grand:       [n => `${n} workplaces grown at least once`, count((s, b) => work(b) && b.lvl > 1), 0, 2.5],
  twins:       [n => `${n} workplaces beside one of their own kind`, count((s, b) => work(b) && near(s, b).some(x => x.t === b.t)), 1, 2],
  hearths:     [n => `${n} homes beside a bakery or tavern`, count((s, b) => isHome(b) && by(s, b, 'bakery', 'tavern')), 2, 2.5],
  crowded:     [n => `${n} buildings touching 3 others`, count((s, b) => near(s, b).length > 2), 2, 3, 24],
  airy:        [n => `${n} buildings touching at most 2 others`, count((s, b) => near(s, b).length < 3), 8, 4, 32],
  snug:        [n => `${n} farms beside a home or bakery`, count((s, b) => b.t === 'farm' && (near(s, b).some(isHome) || by(s, b, 'bakery'))), 2, 1.3, 11],
  homes:       [n => `${n} homes grown at least once`, count((s, b) => isHome(b) && b.form), 0, 3],
  red:         [n => `${n} buildings in raider colors`, count((s, b) => b.style || b.form === 'long'), 1, 2],
  guests:      [n => `${n} guests living here`, s => guestCount(s), 1, 3, 22],
  wishes:      [n => `${n} guests with every wish granted`, s => [...living(s).values()].filter(q => q.ok).length, 1, 2.6, 20],
  pals:        [n => `${n} guests living beside an old friend`, s => [...living(s).values()].filter(q => q.pal).length, 0, 1.4, 12],
  high:        [n => `${n} buildings above the valley floor`, count((s, b) => level(b.c, b.r) > 0), 4, 3],
  cliffs:      [n => `${n} buildings beside a cliff`, count((s, b) => sides(b).some(q => isCliff(...q))), 3, 2],
};
// season: 0 spring to 3 winter. The same festivals come round every year, so a town can plan for them
export const FESTIVALS = [
  { id: 'blossom', S: 0, name: 'Blossom walk',        art: 'gardenhouse',  judge: ['homesGreen', 'woodland'], k: 'food', wins: ['room', 'woods', 'lanes'] },
  { id: 'sowing',  S: 0, name: 'Sowing day',          art: 'farm',         judge: ['wetFields', 'farms'],     k: 'food', wins: ['ovens', 'water', 'guild'] },
  { id: 'drive',   S: 0, name: 'The log drive',       art: 'floatlog',     judge: ['drive', 'lumber'],        k: 'wood', wins: ['logs', 'woods', 'water'], map: 'home', when: s => unlocked(s, 'sawmill') },
  { id: 'arrival', S: 0, name: 'Arrival day',         art: 'raft',         judge: ['guests', 'wishes'],       k: 'food', wins: ['hosts', 'hill', 'lanes'], map: 'pine' },
  { id: 'regatta', S: 1, name: 'The regatta',         art: 'tavern',       judge: ['boats', 'bank'],          k: 'coin', wins: ['night', 'water', 'lanes'], map: 'home', when: s => unlocked(s, 'tavern') },
  { id: 'beacons', S: 1, name: 'Hill fires',          art: 'windmill',     judge: ['high', 'airy'],           k: 'wood', wins: ['hill', 'room', 'woods'], map: 'pine' },
  { id: 'fair',    S: 1, name: 'Midsummer fair',      art: 'market',       judge: ['kinds', 'mixed'],         k: 'coin', wins: ['motley', 'lanes', 'night'] },
  { id: 'feast',   S: 1, name: 'River feast',         art: 'fishery',      judge: ['wetFields', 'airy'],      k: 'food', wins: ['water', 'ovens', 'room'] },
  { id: 'table',   S: 2, name: 'The long table',      art: 'bakery_2',     judge: ['baked', 'hearths'],       k: 'food', wins: ['ovens', 'night', 'motley'] },
  { id: 'pile',    S: 2, name: 'The great woodpile',  art: 'woodcutter_2', judge: ['lumber', 'woodland'],     k: 'wood', wins: ['logs', 'woods', 'room'], map: 'home' },
  { id: 'stone',   S: 2, name: 'The stone fair',      art: 'quarry',       judge: ['cliffs', 'high'],         k: 'coin', wins: ['hill', 'guild', 'woods'], map: 'pine' },
  { id: 'craft',   S: 2, name: 'Craftsmen’s day',     art: 'smithy_2',     judge: ['grand', 'twins'],         k: 'coin', wins: ['guild', 'motley', 'clans', 'water'] },
  { id: 'hearth',  S: 3, name: 'Warm hearths',        art: 'tavern_2',     judge: ['hearths', 'crowded'],     k: 'food', wins: ['night', 'lanes', 'ovens'] },
  { id: 'snug',    S: 3, name: 'Night of the lanterns', art: 'lamp',       judge: ['homes', 'snug'],          k: 'wood', wins: ['motley', 'room', 'ovens'] },
  { id: 'yule',    S: 3, name: 'Raider yule',         art: 'longhouse',    judge: ['red', 'crowded'],         k: 'food', wins: ['clans', 'guild', 'logs'], map: 'home', when: s => s.gifts.includes('style') },
  { id: 'pals',    S: 3, name: 'Old friends’ night',  art: 'lamp',         judge: ['pals', 'wishes'],         k: 'coin', wins: ['hosts', 'lanes', 'hill'], map: 'pine' },
];
export const festival = id => FESTIVALS.find(f => f.id === id);
const about = (s, f) => (!f.map || f.map === s.map);
export const pool = (s, S = season(s)) => FESTIVALS.filter(f => f.S === S && about(s, f)); // all of them, also the ones the town cannot hold yet
export const can = (s, f) => !f.when || f.when(s);
export const offers = s => pool(s).filter(f => can(s, f));
export const wins = (s, f) => f.wins.map(tradition).filter(t => !t.when || t.when(s)).slice(0, 3);
// what a festival would ask of this town
export function asks(s, f) {
  const r = Math.max(1, s.rank), held = s.held[f.id] || 0, less = s.works > 1 ? .75 : 1, t = total({ ...s, food: 1e6 }), all = Math.max(0, t.food) + t.wood + t.coin;
  return { n: f.judge.map(j => { const [, , a, b, max = 18] = J[j]; return Math.max(2, Math.ceil(Math.min(max, a + b * r + held) * less)); }), k: f.k, gift: Math.max(20, Math.round(Math.min(cap(s) * 1.2, 15 * r + all * .5 + Math.max(0, t[f.k]) * 2) * less / 5) * 5) };
}
export const mayHost = s => s.rank > 0 && !s.fest && !s.prizes.length && daysLeft(s) > 1 && offers(s).length > 0;
export function host(s, id) { const f = festival(id); if (!mayHost(s) || !f || !offers(s).includes(f)) return false; s.fest = { id, ...asks(s, f), gave: 0 }; return true; }
export function giveTo(s) { const q = s.fest, n = q ? Math.min(s[q.k], q.gift - q.gave) : 0; if (n > 0) { s[q.k] -= n; q.gave += n; } return n; }
// the three stars as they stand: [text, have, need]
export const judge = (s, q = s.fest) => { const f = festival(q.id); return [...f.judge.map((j, i) => [J[j][0](q.n[i]), J[j][1](s), q.n[i]]), [`${q.gift} ${q.k} given to the feast`, q.gave || 0, q.gift]]; };
export const stars = s => s.fest ? judge(s).filter(([, a, b]) => a >= b).length : 0;
export function celebrate(s) { // the season's last evening. No star is no loss: what was given comes back
  const q = s.fest; s.fest = null; if (!q) return null; const f = festival(q.id), L = judge(s, q), n = L.filter(([, a, b]) => a >= b).length, out = { id: f.id, stars: n, judged: L, prize: {} };
  if (!n) { s[q.k] += q.gave; return out; } s.held[f.id] = (s.held[f.id] || 0) + 1; s.ribbons += n; s.stars += n; out.ribbons = s.ribbons; out.prize = { wood: (10 + 8 * s.rank) * n, coin: (10 + 8 * s.rank) * n }; for (const k in out.prize) s[k] += out.prize[k];
  s.prizes.push({ id: f.id, stars: n }); return out;
}
export const levelFor = (s, id, n) => Math.min(3, levelOf(s, id) ? Math.max(levelOf(s, id) + 1, n) : n);
export function keep(s, id, drop) { // take one tradition from the festival that was won. A fifth needs one of the four to go. No id: keep things as they are
  const p = s.prizes[0]; if (!p) return false; if (id) { const f = festival(p.id); if (!wins(s, f).some(t => t.id === id)) return false; const lv = levelFor(s, id, p.stars), own = s.trad.find(t => t.id === id);
    if (own) own.lv = lv; else { if (s.trad.length >= SLOTS) { const i = s.trad.findIndex(t => t.id === drop); if (i < 0) return false; s.trad.splice(i, 1); } s.trad.push({ id, lv }); } }
  s.prizes.shift(); return true;
}
// what a tradition would change in a day, in the town exactly as it stands
export function tradGain(s, id, lv, drop) { const q = { ...s, food: 1e6, trad: [...s.trad.filter(t => t.id !== id && t.id !== drop), ...(id ? [{ id, lv }] : [])] }, A = total({ ...s, food: 1e6 }), B = total(q); return Object.fromEntries(['food', 'wood', 'coin'].map(k => [k, B[k] - A[k]]).filter(x => x[1])); }
