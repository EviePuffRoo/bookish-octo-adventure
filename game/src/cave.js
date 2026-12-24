// The cave under Rivertown: a crack to look into, a new metal nobody understands, and a school that works out what it is good for.
// Every find leads on: exploring brings copper, studying copper teaches a use for it, and each use opens one more way down.
import * as G from './rules.js';
import * as X from './crossing.js';

export const TORCHES = 2, OPEN_RANK = 2, STUDY = 3; // places to look at in a day; the rank Rivertown needs; copper for one study
// Places, in tiles from the top left: middle, radius, and the place before it. need: what the town must know to get past.
// hint is what you notice from the place before, glow the colour of it in the dark.
export const SPOTS = {
  mouth:   { x: 3.75, y: 0.95, r: 0.8, name: 'The way in', text: 'Daylight falls through the crack, and the air smells of rain and stone.' },
  camp:    { x: 3.35, y: 3.05, r: 0.88,  from: 'mouth', hint: 'Old ashes', glow: [255, 150, 90], name: 'A cold campfire', text: 'Somebody sat here once, on three flat stones. They left a wooden spoon.', clue: 'Somebody lived down here, long before there was a town.' },
  shrooms: { x: 1.2, y: 3.45, r: 0.8, from: 'camp', hint: 'An earthy smell', glow: [220, 170, 255], name: 'Mushrooms like hats', text: 'A whole garden of them, growing in the dark.', gift: { food: .2 } },
  green:   { x: 5.6, y: 3.95, r: 0.88, from: 'camp', hint: 'A green glint', glow: [70, 235, 170], name: 'Copper', text: 'Green streaks run all through the rock, and under the green it shines. Nobody in town knows what it is good for.', copper: 6, daily: 2 },
  pool:    { x: 3.05, y: 5.45, r: 0.92, from: 'camp', hint: 'Still water', glow: [110, 200, 255], name: 'The wishing pool', text: 'Old coins lie on the bottom. The stamp on them is a ship.', gift: { coin: .2 }, clue: 'Their coins carried a picture of a ship.' },
  cart:    { x: 0.98, y: 6.15, r: 0.7, from: 'shrooms', need: 'tools', hint: 'Fallen rocks', name: 'A cart on its rails', text: 'It is still full, and the wheels still turn.', copper: 8 },
  mine:    { x: 1.3, y: 8.75, r: 0.98, from: 'cart', hint: 'Hammers on a wall', glow: [255, 190, 110], name: 'The old mine', text: 'A thick green seam, and a row of copper hammers hung up neatly by size. The smallest would fit a child.', daily: 2, clue: 'They knew copper, and they taught their children to use it.' },
  frost:   { x: 5.5, y: 6.55, r: 0.7, from: 'green', need: 'heat', hint: 'A wall of ice', name: 'Meltwater steps', text: 'The ice runs off down the stairs, and hundreds of copper nails roll along with it.', copper: 8 },
  ship:    { x: 5.7, y: 9.15, r: 1.12, from: 'frost', hint: 'Something long and dark', glow: [150, 215, 255], name: 'The ship in the ice', text: 'A whole longship, with red shields along its side. You have seen those shields before, coming down your own river.', gift: { coin: .25 }, clue: 'The raiders’ ships were first built here. They are the same people.' },
  drip:    { x: 3.4, y: 7.75, r: 0.68, from: 'pool', need: 'lamp', hint: 'The deep dark', name: 'The singing stones', text: 'Every drop rings a different note. By lamplight the whole ceiling sparkles.', gift: { coin: .15 } },
  hall:    { x: 3.5, y: 10.0, r: 0.92, from: 'drip', hint: 'Colors in the dark', glow: [255, 170, 120], name: 'The painted stone', text: 'Hundreds of small red figures climb into ships and wave. The last ship is heading for a wide blue line.', clue: 'One day they all sailed away, and they looked happy about it.' },
  landing: { x: 3.0, y: 12.15, r: 1.08, from: 'hall', need: 'all', hint: 'A stone door', name: 'The way to the sea', text: 'A quay, a wide dark river, and far off a spot of daylight. The wind smells of salt.', daily: 3, clue: 'The river under the hill runs all the way to the sea.' },
};
export const KEYS = ['tools', 'heat', 'lamp'];
// what stops you, and what gets you through
export const DOORS = {
  tools: { name: 'Fallen rocks', text: 'Too heavy for your tools. When you knock on them, it sounds hollow behind.', want: 'Better tools would shift them.' },
  heat:  { name: 'A wall of ice', text: 'It never melts down here. Something long and dark is frozen far inside it.', want: 'If only you could bring warmth down here.' },
  lamp:  { name: 'The deep dark', text: 'The wind blows out every torch. It smells of salt.', want: 'You need a light that wind cannot blow out.' },
  all:   { name: 'A stone door', text: 'Three pictures are carved into it: a hammer, a flame and a lamp.', want: 'It seems to wait for people who know all three.' },
};
export const doorAt = id => { const b = SPOTS[id], a = SPOTS[b.from], d = Math.hypot(b.x - a.x, b.y - a.y), k = (a.r + (d - b.r - a.r) / 2) / d; return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k]; };
export const names = Object.keys(SPOTS), after = id => names.filter(k => SPOTS[k].from === id);
export function way(a, b) { const up = k => { const L = [k]; while (SPOTS[L.at(-1)].from) L.push(SPOTS[L.at(-1)].from); return L; }, A = up(a), B = up(b), m = A.find(k => B.includes(k)); return [...A.slice(0, A.indexOf(m) + 1), ...B.slice(0, B.indexOf(m)).reverse()]; }

// one new thing at a time: the crack keeps away from the news of the bridge, and from a bridge being built
const crowded = W => W.bridge ? false : W.span ? !W.span.done : X.open(W) && (!W.toldSpan || W.towns.home.s.day - W.toldSpan < 6);
export const ready = W => !W.cave && W.towns.home.s.rank >= OPEN_RANK && !crowded(W);
export function open(W) { if (!ready(W)) return false; W.cave = { at: 'mouth', seen: ['mouth'], torches: TORCHES, mined: 0, spent: 0, study: null, news: ['opened'] }; return true; }
export const knows = (W, k) => k === 'all' ? KEYS.every(q => knows(W, q)) : G.learned(W.towns.home.s, k);
export const shut = (W, id) => SPOTS[id].need && !knows(W, SPOTS[id].need) ? SPOTS[id].need : '';
export const visible = W => names.filter(k => !W.cave.seen.includes(k) && W.cave.seen.includes(SPOTS[k].from)); // what you can see glimmering from where you have been
export const canGo = (W, id) => !!W.cave && W.cave.torches > 0 && visible(W).includes(id) && !shut(W, id);
export function go(W, id) { // look at a new place; returns what it held
  if (!canGo(W, id)) return null; const c = W.cave, q = SPOTS[id], s = W.towns.home.s, got = {}; c.torches--; c.at = id; c.seen.push(id);
  for (const [k, f] of Object.entries(q.gift || {})) { got[k] = Math.max(12, Math.round(G.cap(s) * f / 5) * 5); s[k] += got[k]; }
  if (q.copper) { got.copper = q.copper; c.mined += q.copper; } if (id === 'green') for (const t of Object.values(W.towns)) if (!t.s.known.includes('school')) t.s.known.push('school');
  return got; }
export const daily = W => W.cave ? W.cave.seen.reduce((n, k) => n + (SPOTS[k].daily || 0), 0) : 0;
export const clues = W => names.filter(k => SPOTS[k].clue && W.cave.seen.includes(k)), CLUES = names.filter(k => SPOTS[k].clue).length;

// ---------- copper: nothing is ever used up by a building. Take a piece out, or the building down, and its copper is free again ----------
const inUse = W => Object.values(W.towns).reduce((n, { s }) => n + Object.keys(G.COPPER).reduce((m, k) => m + G.COPPER[k] * Math.max(0, s.b.filter(b => G.fitted(s, b) === k).length - G.PIECES[s.deep?.[k] || 0]), 0), 0);
export const copper = W => W.cave ? W.cave.mined - W.cave.spent - inUse(W) : 0;
export const price = (s, k) => G.COPPER[k] && G.spareFits(s, k) < 1 ? G.COPPER[k] : 0; // pieces won earlier are free
export function fit(W, s, id, k, to) { if (price(s, k) > copper(W)) return false; return G.fit(s, id, k, to); }

// ---------- the schoolhouse: what it stands beside gives the children their ideas ----------
export const school = W => W.towns.home.s.b.find(b => b.t === 'school' && !b.wait);
const FROM = { tools: b => b.t === 'smithy', heat: b => G.isHome(b), lamp: b => !!G.CRAFTS[b.t] && b.t !== 'smithy' };
export const IDEA = {
  tools: { ask: 'Could it be hammered into something?', from: 'the smithy', needs: 'a smithy', name: 'Copper tools', art: 'o_tools', text: 'Harder than wood, easier than iron. The smith let the children strike the first one.' },
  heat:  { ask: 'Does it get warm if you pour soup in it?', from: 'the homes', needs: 'a home', name: 'Warm floors', art: 'o_steam', text: 'It does, and it stays warm. Hot water in copper pipes heats a whole house from below.' },
  lamp:  { ask: 'Why does it shine back when you hold a candle to it?', from: 'the workshops', needs: 'a workshop', name: 'Lamps', art: 'o_lamp', text: 'A copper bowl throws the light forward and keeps the wind out.' },
};
export function ideas(W, b = school(W), s = W.towns.home.s) { const nb = b ? G.near(s, b) : []; return KEYS.map(k => { const n = nb.filter(FROM[k]).length; return { k, n, days: Math.max(1, 4 - n), known: knows(W, k) }; }); }
export const canStudy = (W, k) => !!W.cave && !W.cave.study && copper(W) >= STUDY && ideas(W).some(q => q.k === k && q.n && !q.known);
export function study(W, k) { if (!canStudy(W, k)) return false; W.cave.study = { k, left: ideas(W).find(q => q.k === k).days }; W.cave.spent += STUDY; return true; }

export function evening(W) { const c = W.cave, ev = {}; if (!c) { if (open(W)) ev.opened = true; return ev; }
  c.mined += daily(W); c.torches = TORCHES;
  if (c.study && --c.study.left <= 0) { ev.learned = c.study.k; c.study = null; c.news.push(ev.learned); for (const { s } of Object.values(W.towns)) if (!(s.learn ||= []).includes(ev.learned)) s.learn.push(ev.learned); }
  return ev; }
// news waits until somebody is there to hear it: the crack only for whoever stands in Rivertown
export function news(W) { const c = W.cave; if (!c) return []; const now = c.news.filter(k => k !== 'opened' || (!W.at && W.cur === 'home')); c.news = c.news.filter(k => !now.includes(k)); return now; }
// the next thing worth doing, in one line
export function next(W) { const c = W.cave; if (!c) return ''; const s = W.towns.home.s, left = KEYS.filter(k => !knows(W, k)), look = visible(W).some(k => canGo(W, k));
  if (look && c.seen.length < 2) return 'look';
  if (daily(W) && left.length && !c.study) { if (!s.b.some(b => b.t === 'school') && !s.yard?.some(b => b.t === 'school')) return 'build'; if (school(W) && copper(W) >= STUDY) return ideas(W).some(q => q.n && !q.known) ? 'study' : 'move'; }
  return look ? 'look' : ''; }
