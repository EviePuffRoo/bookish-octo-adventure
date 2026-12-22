// Pinewood's guests: who comes up the river, what each one wishes for, and what they can do for the town once they stay.
// A wish is checked where the guest's home stands. While it holds, the talent works. If it stops holding, only the talent rests: nobody ever leaves.
import { isRiver, isCliff, isLake, level, inside } from './map.js';
import { TYPES, near, isHome, treesBy, unlocked } from './rules.js';

const R = [.72, .16, .10], B = [.12, .32, .60], Y = [.90, .62, .12], W = [.90, .86, .76], P = [.45, .20, .52], G = [.18, .46, .22], T = [.10, .46, .48], O = [.85, .38, .10], K = [.22, .22, .26], M = [.78, .36, .48];
const d = [.16, .12, .10], n = [.12, .15, .24], e = [.30, .19, .11], w = [.34, .12, .10];
const BK = [.10, .08, .09], BR = [.34, .19, .10], BL = [.95, .72, .34], RD = [.78, .27, .08], GR = [.52, .50, .48], WH = [.95, .92, .86]; // hair
// look: which of four people (0, 2 men; 1, 3 women), shirt, trousers, hair. tier: the rank Pinewood needs before they come. pal: their old friend
// talent: at = buildings beside their home, each making n more k; self = their own home does; town = something for the whole of Pinewood
export const CAST = [
  { id: 'marta',  name: 'Marta',  job: 'berry picker',   tier: 0, wish: ['trees'],               pal: 'bo',    look: [1, R, e, BR], say: 'I just want to smell the pines in the morning.', at: ['farm', 'orchard', 'herbalist'], k: 'food', n: 5 },
  { id: 'finn',   name: 'Finn',   job: 'ferryman',       tier: 0, wish: ['water'],               pal: 'ines',  look: [0, B, n, BL], say: 'Put me where I can hear the river.', town: 'cargo', n: 8 },
  { id: 'odo',    name: 'Odo',    job: 'hermit',         tier: 0, wish: ['quiet'],               pal: 'pip',   look: [2, K, d, GR], say: 'One neighbor at most. Preferably none.', self: 1, k: 'coin', n: 8 },
  { id: 'bo',     name: 'Bo',     job: 'miller',         tier: 0, wish: ['high'],                pal: 'marta', look: [2, W, e, WH], say: 'I like to feel the wind before I trust it.', at: ['windmill', 'bakery'], k: 'food', n: 6 },
  { id: 'pip',    name: 'Pip',    job: 'storyteller',    tier: 1, wish: ['homes'],               pal: 'odo',   look: [0, Y, d, BK], say: 'A story needs neighbors. Two at the very least.', at: 'any', k: 'grow', n: 2 },
  { id: 'greta',  name: 'Greta',  job: 'stonecutter',    tier: 1, wish: ['cliff'],               pal: 'ansel', look: [3, K, w, BK], say: 'Let me sleep beside good rock.', at: ['quarry'], k: 'stone', n: 3 },
  { id: 'ines',   name: 'Ines',   job: 'baker',          tier: 1, wish: ['bakery'],              pal: 'finn',  look: [3, W, w, WH], say: 'I wake at four. The oven had better be close.', at: ['bakery'], k: 'food', n: 8 },
  { id: 'hobb',   name: 'Hobb',   job: 'forester',       tier: 1, wish: ['woodcutter', 'trees'], pal: 'runa',  look: [2, G, e, RD], say: 'Trees on one side, a woodcutter on the other.', at: ['woodcutter', 'sawmill'], k: 'wood', n: 6 },
  { id: 'lotte',  name: 'Lotte',  job: 'gardener',       tier: 1, wish: ['garden'],              pal: 'wim',   look: [1, G, d, RD], say: 'A garden house, please. I brought my own roses.', at: ['cottage'], k: 'coin', n: 4 },
  { id: 'ansel',  name: 'Ansel',  job: 'mason',          tier: 2, wish: ['quarry'],              pal: 'greta', look: [0, K, e, BR], say: 'Show me the quarry and I will show you a town.', town: 'job', n: 1 },
  { id: 'runa',   name: 'Runa',   job: 'raider’s daughter', tier: 2, wish: ['tavern', 'water'],  pal: 'hobb',  look: [3, R, d, BL], say: 'Somewhere loud, where I can keep an eye on my boat.', at: ['tavern'], k: 'coin', n: 10 },
  { id: 'wim',    name: 'Wim',    job: 'beekeeper',      tier: 2, wish: ['trees', 'quiet'],      pal: 'lotte', look: [0, O, n, BR], say: 'The bees like trees. They do not like crowds.', at: ['farm', 'orchard', 'herbalist'], k: 'food', n: 8 },
  { id: 'sef',    name: 'Sef',    job: 'bell ringer',    tier: 2, wish: ['top'],                 pal: 'mira',  look: [2, P, d, GR], say: 'The top of the hill. A bell should be heard.', town: 'store', n: 100 },
  { id: 'mira',   name: 'Mira',   job: 'painter',        tier: 2, wish: ['lake'],                pal: 'sef',   look: [1, T, n, BK], say: 'The light on that lake! I will not live anywhere else.', self: 1, k: 'coin', n: 14 },
  { id: 'clara',  name: 'Clara',  job: 'healer',         tier: 3, wish: ['herbalist', 'trees'],  pal: 'joss',  look: [3, T, d, BR], say: 'I need herbs next door and moss underfoot.', at: ['cottage', 'herbalist'], k: 'coin', n: 6 },
  { id: 'joss',   name: 'Joss',   job: 'fiddler',        tier: 3, wish: ['tavern', 'busy'],      pal: 'clara', look: [0, R, n, RD], say: 'If the street is not dancing, I have failed.', at: ['tavern'], k: 'coin', n: 12 },
  { id: 'ulla',   name: 'Ulla',   job: 'cider maker',    tier: 3, wish: ['orchard'],             pal: 'karl',  look: [1, O, e, BL], say: 'Apples within arm’s reach. That is all.', at: ['orchard', 'tavern'], k: 'food', n: 10 },
  { id: 'karl',   name: 'Karl',   job: 'smith',          tier: 3, wish: ['smithy', 'apart'],     pal: 'ulla',  look: [2, K, w, BK], say: 'I hammer at night. Better no homes next door.', at: ['smithy', 'quarry'], k: 'coin', n: 12 },
  { id: 'nils',   name: 'Nils',   job: 'lookout',        tier: 3, wish: ['top', 'cliff'],        pal: 'tilda', look: [0, G, d, BL], say: 'High up, right on the edge. I will see everything first.', town: 'find', n: 10 },
  { id: 'tilda',  name: 'Tilda',  job: 'boat trader',    tier: 3, wish: ['water', 'homes'],      pal: 'nils',  look: [3, Y, e, BR], say: 'Water for the boats, neighbors for the gossip.', town: 'boats', n: 20 },
  { id: 'edda',   name: 'Edda',   job: 'old captain',    tier: 4, wish: ['lake', 'tavern'],      pal: 'bram',  look: [1, B, d, WH], say: 'A lake in front, a tavern behind. I have earned it.', town: 'cargo', n: 15 },
  { id: 'bram',   name: 'Bram',   job: 'clockmaker',     tier: 4, wish: ['green', 'busy'],       pal: 'edda',  look: [2, M, n, GR], say: 'By the green, in the thick of it, where a clock is needed.', town: 'job', n: 1 },
  { id: 'sol',    name: 'Sol',    job: 'stargazer',      tier: 4, wish: ['top', 'quiet'],        pal: 'vera',  look: [0, P, n, BK], say: 'Dark, high and still. The stars will do the talking.', town: 'move', n: 2 },
  { id: 'vera',   name: 'Vera',   job: 'cook',           tier: 4, wish: ['farm', 'bakery'],      pal: 'sol',   look: [1, W, w, GR], say: 'A farm and a bakery beside me, and nobody goes home hungry.', at: ['cottage'], k: 'food', n: 6 },
];
export const who = id => CAST.find(g => g.id === id);
const AROUND = [[0, -1], [1, 0], [0, 1], [-1, 0]], sides = b => AROUND.map(([x, y]) => [b.c + x, b.r + y]).filter(([c, r]) => inside(c, r));
// old friends are no trouble: one next door never spoils anybody's peace
const others = (s, b, g) => near(s, b).filter(x => x.guest !== g.pal);
const WISH = {
  trees: ['Trees beside it', (s, b) => treesBy(s, b) > 0],
  water: ['Water beside it', (s, b) => sides(b).some(q => isRiver(...q))],
  lake:  ['On the lake shore', (s, b) => sides(b).some(q => isLake(...q))],
  cliff: ['A cliff beside it', (s, b) => sides(b).some(q => isCliff(...q))],
  high:  ['Above the valley floor', (s, b) => level(b.c, b.r) > 0],
  top:   ['On the top terrace', (s, b) => level(b.c, b.r) > 1],
  quiet: ['At most 1 building beside it', (s, b, g) => others(s, b, g).length < 2],
  busy:  ['3 buildings beside it', (s, b) => near(s, b).length > 2],
  homes: ['2 homes beside it', (s, b) => near(s, b).filter(isHome).length > 1],
  apart: ['No homes beside it', (s, b, g) => !others(s, b, g).some(isHome)],
  garden: ['A garden house', (s, b) => b.form === 'garden'],
};
const cond = k => WISH[k] || [`${/^[aeiou]/i.test(TYPES[k].name) ? 'An' : 'A'} ${TYPES[k].name.toLowerCase()} beside it`, (s, b) => near(s, b).some(x => x.t === k)];
export const wishes = (s, g, b) => g.wish.map(k => { const [text, ok] = cond(k); return { k, text, ok: !!b && ok(s, b, g) }; });
const suits = (s, g, b) => isHome(b) && !b.wait && g.wish.every(k => cond(k)[1](s, b, g));
// homes this guest would move into as the town stands
export const fits = (s, id) => s.b.filter(b => !b.guest && suits(s, who(id), b));
// everyone who lives here: is their wish still true, and is their old friend right beside them?
export function living(s) { const out = new Map(); if (s.map === 'pine') for (const b of s.b) if (b.guest) { const g = who(b.guest); out.set(b.id, { g, b, ok: suits(s, g, b), pal: near(s, b).some(x => x.guest === g.pal) }); } return out; }
export const guestCount = s => s.b.filter(b => b.guest).length;
export const town = (s, kind) => { let t = 0; if (s.map === 'pine' && s.b.some(b => b.guest)) for (const q of living(s).values()) if (q.ok && q.g.town === kind) t += q.g.n * (q.pal ? 2 : 1); return t; };
const plural = { cottage: 'home' }, list = L => L.map(t => plural[t] || TYPES[t].name.toLowerCase()).join(L.length > 2 ? ', ' : ' or ').replace(/, ([^,]*)$/, ' or $1');
const TOWN = { cargo: k => `Caravans from Pinewood carry ${k} more`, job: k => `${k} more job${k > 1 ? 's' : ''} every day in Pinewood`, store: k => `Pinewood’s stores hold ${k} more of each`, find: k => `River finds in Pinewood are worth ${k} more`, boats: k => `Trading boats take ${k} more a day`, move: k => `${k} more free moves a day in Pinewood` };
export const talent = (g, x = 1) => g.town ? TOWN[g.town](g.n * x) : g.self ? `Pays ${g.n * x} more ${g.k}` : g.k === 'grow' ? `Everything beside the home grows ${g.n * x} faster` : `Each ${list(g.at)} beside the home makes ${g.n * x} more ${g.k}`;

// ---------- coming and going ----------
export const ROOM = 3; // how many can wait on the raft at once
const stay = s => s.found.includes('porch') ? 12 : 8;
const here = (s, id) => s.guests.some(q => q.id === id) || s.b.some(b => b.guest === id);
const can = (s, g) => g.tier <= s.rank && !here(s, g.id) && g.wish.every(k => WISH[k] || unlocked(s, k));
const due = (s, g) => s.call === g.id ? -1e9 : (s.away[g.id] || 0) - (s.b.some(b => b.guest === g.pal) ? 8 : 0); // old friends of those who stayed hear about it sooner
export const invitable = s => s.found.includes('known') ? CAST.filter(g => can(s, g)) : [];
export const invite = (s, id) => invitable(s).some(g => g.id === id) && (s.call = id, true);
export function arrive(s) { // whoever has been away longest comes next, so nobody is ever missed for good
  if (s.map !== 'pine' || s.guests.length >= ROOM || s.day < s.nextGuest) return null; const L = CAST.filter(g => can(s, g)).sort((a, b) => due(s, a) - due(s, b)); if (!L.length) return null;
  s.guests.push({ id: L[0].id, stay: stay(s) }); s.nextGuest = s.day + 2; if (s.call === L[0].id) delete s.call; return L[0].id; }
export function pass(s) { const gone = []; s.guests = s.guests.filter(q => --q.stay > 0 || (gone.push(q.id), s.away[q.id] = s.day, false)); return gone; }
export const gift = (s, g) => ({ [['wood', 'food', 'coin'][CAST.indexOf(g) % 3]]: 15 + 10 * g.tier });
export function welcome(s, id, bid) { // costs nothing. Each brings a present the first time
  const i = s.guests.findIndex(q => q.id === id), b = s.b.find(x => x.id === bid), g = who(id); if (i < 0 || !b || b.guest || !suits(s, g, b)) return null; s.guests.splice(i, 1); b.guest = id; let got = null;
  if (!s.met.includes(id)) { s.met.push(id); got = gift(s, g); for (const k in got) s[k] += got[k]; } return { g, got }; }
export const evict = (s, b) => { if (b.guest) { s.guests.unshift({ id: b.guest, stay: 12 }); delete b.guest; } }; // their home is gone: back to the raft, for longer than usual
// what a change to the town would do for the people in it: who would move in, whose wish would come true, whose would not
export function mood(s, q) { const A = living(s), B = living(q), out = []; for (const w of s.guests) { const a = fits(s, w.id).length, b = fits(q, w.id).length; if (b && !a) out.push([1, `${who(w.id).name} would move in`]); else if (a && !b) out.push([0, `${who(w.id).name} would no longer want to move in`]); }
  for (const [id, b] of B) { const a = A.get(id); if (!a) continue; if (b.ok !== a.ok) out.push([b.ok ? 1 : 0, b.ok ? `${b.g.name} gets their wish back` : `${b.g.name} would miss: ${wishes(q, b.g, b.b).filter(w => !w.ok).map(w => w.text.toLowerCase()).join(', ')}`]); if (b.pal !== a.pal && b.ok) out.push([b.pal ? 1 : 0, b.pal ? `${b.g.name} would live beside ${who(b.g.pal).name}` : `${b.g.name} would be parted from ${who(b.g.pal).name}`]); } return out.sort((x, y) => x[0] - y[0]); }

