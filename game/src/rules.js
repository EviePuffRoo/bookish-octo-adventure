// The game's rules, with no drawing and no clock: every function takes a plain-JSON state. See test/rules.test.mjs.
import { COLS, ROWS, RIVER, TREES, isRiver, inside } from './map.js';

export const TYPES = {
  cottage:    { name: 'Cottage',    cost: { wood: 4 },            days: 1, people: 0,  does: 'Home for 2. Grows into something bigger.', likes: 'Grows faster beside a bakery, tavern or garden house.' },
  farm:       { name: 'Farm',       cost: { wood: 4, coin: 1 },   days: 1, people: 0,  does: 'Makes food.', likes: 'Makes double beside clean river water.' },
  woodcutter: { name: 'Woodcutter', cost: { wood: 4, coin: 2 },   days: 1, people: 0,  does: 'Makes wood from each forest beside it.', likes: 'Must be beside forest.' },
  bakery:     { name: 'Bakery',     cost: { food: 6, wood: 5, coin: 5 }, days: 1, people: 4,  does: 'Makes extra food from each farm beside it.', likes: 'Homes beside it grow faster.' },
  tavern:     { name: 'Tavern',     cost: { food: 10, wood: 6, coin: 8 }, days: 1, people: 10, does: 'Earns coin from each home beside it.', likes: 'By the river, boats stop and spend too.' },
  sawmill:    { name: 'Sawmill',    cost: { food: 6, wood: 8, coin: 8 }, days: 2, people: 14, does: 'Boosts woodcutters beside it, and catches logs floated from upstream.', likes: 'Must be beside the river.' },
  tannery:    { name: 'Tannery',    cost: { food: 10, wood: 8, coin: 6 }, days: 2, people: 20, does: 'Earns coin, and far more beside woodcutters (bark) and farms (hides).', likes: 'Must be beside the river, and muddies it downstream.' },
  watchtower: { name: 'Watchtower', cost: { food: 8, wood: 7, coin: 8 }, days: 2, people: 8,  does: 'Guards the town, and spots a river find every day.', likes: 'Stronger beside homes, and twice so beside a bakery.' },
  fishery:    { name: 'Fishery',    cost: { food: 4, wood: 8, coin: 6 }, days: 1, people: 12, does: 'Makes food all year, even through the ice.', likes: 'Must be beside the river. Fish hate mud.' },
  orchard:    { name: 'Orchard',    cost: { food: 6, wood: 9, coin: 8 }, days: 1, people: 16, does: 'Makes food, and more for each forest or garden house beside it.', likes: 'A tavern beside it sells the cider.' },
  smithy:     { name: 'Smithy',     cost: { food: 8, wood: 14, coin: 14 }, days: 2, people: 24, does: 'Burns 4 wood a day. Its tools add 3 to each farm, woodcutter, sawmill, orchard and fishery beside it.', likes: 'Surround it with workplaces.' },
  hall:       { name: 'River Hall', cost: { food: 30, wood: 60, coin: 60 }, days: 2, people: 40, one: true, does: 'The great work of your town, raised in four stages.', likes: 'Each stage gives the whole town something for good.' },
  runestone:  { name: 'Runestone',  cost: { wood: 30, coin: 45 }, days: 1, people: 0, gift: 'runestone', does: 'Buildings beside it ignore everything bad about the season.', likes: 'The raiders carve them for places they respect.' },
  market:     { name: 'Market',     cost: { food: 20, wood: 14, coin: 16 }, days: 2, people: 0, one: true, gift: 'market', does: 'Earns 2 coin for each different kind of building beside it.', likes: 'You can only have one.' },
};
export const HOMES = {
  row:    { name: 'Row house',    cost: { food: 14, wood: 5 },          does: 'Home for 6, and pays 3 coin.' },
  garden: { name: 'Garden house', cost: { food: 10, wood: 3, coin: 3 },  does: 'Home for 4. Everything beside it grows faster.' },
  long:   { name: 'Longhouse',    cost: { food: 8, wood: 16, coin: 14 }, gift: 'long', does: 'Home for 8. Raiders respect it: it counts double in every plan it helps.' },
};
export const GRAND = { row: { name: 'Terrace', people: 10, rent: 6 }, garden: { name: 'Manor', people: 7, rent: 5 } }; // the last stage of a home
// the third level of a workplace: two ways to go
export const CRAFTS = {
  farm:       { a: ['Granary', 'Makes 5 more food'],                          b: ['Winter greens', 'Snow and dry soil no longer matter here'] },
  woodcutter: { a: ['Foresters', 'Makes 5 more wood'],                        b: ['Carvers', 'Earns 3 coin for each forest beside it'] },
  bakery:     { a: ['Great ovens', 'Makes 3 more food for each farm beside it'], b: ['Pie shop', 'Earns 3 coin for each home beside it'] },
  tavern:     { a: ['Inn', 'Earns 5 more coin, and welcomes raiders 3 better'], b: ['Kitchen', 'Makes 3 food for each home beside it'] },
  sawmill:    { a: ['Log boom', 'Makes 5 more wood, and jams the river 3 better'], b: ['Joinery', 'Earns 3 coin for each floating log supply'] },
  tannery:    { a: ['Settling ponds', 'No longer muddies the river'],           b: ['Fine leather', 'Earns 9 more coin'] },
  watchtower: { a: ['Beacon', 'Guards 4 stronger'],                           b: ['Lookout', 'River finds are worth 6 more'] },
  market:     { a: ['Fair', 'Earns 1 coin for every 5 people in town'],         b: ['Food hall', 'Makes 2 food for each kind of building beside it'] },
  fishery:    { a: ['Smokehouse', 'Makes 5 more food'],                       b: ['Pearl divers', 'Earns 7 coin while the water is clean'] },
  orchard:    { a: ['Cider press', 'Taverns beside it bring 5 more coin each'], b: ['Beekeepers', 'Farms and garden houses beside it make 3 food each'] },
  smithy:     { a: ['Toolmakers', 'Tools add 2 more'],                        b: ['Armory', 'Each watchtower beside it guards 5 stronger'] },
};
export const HALL = [
  { name: 'Foundations', perk: 'One free river find every day' },
  { name: 'Great Room',  perk: 'You get 1 more job a day',                 cost: { food: 50, wood: 140, coin: 160 } },
  { name: 'Bell tower',  perk: 'Every home pays 1 more coin',              cost: { food: 90, wood: 240, coin: 280 } },
  { name: 'Golden roof', perk: 'Every workplace beside another kind of workplace makes 1 more', cost: { food: 140, wood: 380, coin: 450 } },
];
export const RANKS = [[0, 'Camp'], [8, 'Hamlet'], [20, 'Village'], [40, 'Market town'], [70, 'River city'], [120, 'River capital']];
export const BLOOM = 3, HOME_READY = 6, WORK_READY = 6, GRAND_READY = 8, SEASON_DAYS = 6;
// Seasons never destroy anything: they change which layout is the good one.
export const SEASONS = [
  { name: 'Spring', up: ['Everything grows 1 faster', 'High water: floating logs bring 1 more wood', 'Muddy water washes away sooner'], down: ['Soggy banks: riverside farms make 1 less food'] },
  { name: 'Summer', up: ['Riverside farms make 1 more food', 'Riverside taverns earn 2 more coin'], down: ['Dry soil: farms away from the river make 1 less food', 'Low water: mud spreads further'] },
  { name: 'Autumn', up: ['Harvest: every farm makes 2 more food', 'Bakeries make 1 more food for each farm beside them', 'Orchards make 3 more food'], down: [] },
  { name: 'Winter', up: ['Woodcutters make 1 more wood', 'Fisheries make 2 more food through the ice', 'Homes beside a bakery or tavern pay 1 more coin', 'With enough food for a shared meal, every home pays 1 more coin', 'The river freezes, so no mud and no raiders'], down: ['Snow: farms make only 1 food, plus 2 for each home or bakery sheltering them', 'No logs or boats on the ice'] },
];
export const season = s => Math.floor((s.day - 1) / SEASON_DAYS) % 4, daysLeft = s => SEASON_DAYS - (s.day - 1) % SEASON_DAYS;
const SPRING = 0, SUMMER = 1, AUTUMN = 2, WINTER = 3;
const RES = ['food', 'wood', 'coin'];

// Each entry leaves something behind you can use: a gift now, or a perk for good.
export const FINDS = [
  { id: 'soil',    name: 'River soil',       clue: 'Crops are thirsty. Where is the water?',                 text: 'A farm beside clean water makes double.',              gift: { food: 6 } },
  { id: 'edge',    name: "Forest's edge",    clue: 'One forest is good for an axe. Two, though…',            text: 'A woodcutter works every forest it touches.',          gift: { wood: 8 } },
  { id: 'bread',   name: 'Fresh bread',      clue: 'Grain wants an oven next door.',                         text: 'A bakery makes extra food from each farm beside it.',  perk: 'Growing a home costs 3 less food.' },
  { id: 'smell',   name: 'Morning smell',    clue: 'Who would not want to wake up beside warm bread?',       text: 'Homes beside a bakery grow faster.',                   gift: { coin: 8 } },
  { id: 'banks',   name: 'Two banks',        clue: 'The far side of the river looks lonely.',                text: 'A town on both sides builds its own bridge.',          gift: { wood: 6, coin: 6 } },
  { id: 'tables',  name: 'Full tables',      clue: 'A tavern needs neighbors. Plural.',                      text: 'A tavern earns from every home beside it.',            perk: 'Every tavern earns 1 more coin.' },
  { id: 'welcome', name: 'River welcome',    clue: 'Boats would stop, if there were somewhere to stop for.', text: 'Boats tie up at a riverside tavern.',                  perk: 'River finds are worth 2 more.' },
  { id: 'sawdust', name: 'Sawdust and song', clue: 'The saw is quick, but the axe is far away.',             text: 'A sawmill boosts each woodcutter beside it.',          perk: 'New buildings cost 1 less wood.' },
  { id: 'logrun',  name: 'The log run',      clue: 'Wood floats. The river does the carrying.',              text: 'Riverside woodcutters send logs down to a sawmill.',   perk: 'Riverside woodcutters make 1 more wood.' },
  { id: 'garden',  name: 'Garden gossip',    clue: 'Put a garden in the thick of things.',                   text: 'A garden house speeds up everything beside it.',       gift: { food: 12 } },
  { id: 'bark',    name: 'Bark and hides',   clue: 'Tanners need bark and hides. Who has plenty of those?',  text: 'A tannery earns more beside woodcutters and farms.',    perk: 'Muddy water clears 1 tile sooner.' },
  { id: 'watch',   name: 'The early watch',  clue: 'A guard is happier with breakfast.',                     text: 'A watchtower beside a bakery wakes the whole town.',   perk: 'You get 4 jobs a day.' },
  { id: 'thaw',    name: 'High water',       clue: 'When the snow melts, the river is in a hurry.',          text: 'Spring floods rush logs down to the sawmill.',         perk: 'Floating logs always bring 1 more wood.' },
  { id: 'drought', name: 'Wet feet, dry sky', clue: 'In the hottest weeks, two farms could share a drink.',  text: 'Riverside farms love the summer.',                     gift: { food: 12 } },
  { id: 'harvest', name: 'Harvest loaf',     clue: 'When the fields turn gold, one oven can serve two.',     text: 'A bakery between two farms shines in autumn.',         perk: 'Every bakery makes 2 more food.' },
  { id: 'hearth',  name: 'The warm wall',    clue: 'On the coldest nights, everyone wants the same neighbor.', text: 'Homes beside a bakery or tavern stay warm in winter.', perk: 'Winter meals use half the food.' },
  { id: 'shelter', name: 'The lee side',     clue: 'Snow falls everywhere, but less behind a wall.',         text: 'Homes and bakeries shelter the fields beside them.',   perk: 'Shelter is worth 1 more food each.' },
  { id: 'ice',     name: 'Through the ice',  clue: 'The river sleeps in winter. The fish do not.',           text: 'A fishery is at its best when all else is frozen.',    gift: { food: 30 } },
  { id: 'cider',   name: 'First pressing',   clue: 'Apples are good. What a tavern does to apples is better.', text: 'Orchards supply the tavern next door.',              perk: 'Every orchard earns 2 coin.' },
  { id: 'tools',   name: 'Good tools',       clue: 'One smith could keep three trades busy.',                text: 'A smithy lifts every workplace around it.',            perk: 'Smithies burn 2 less wood.' },
  { id: 'master',  name: 'Master craft',     clue: 'A grand workshop can still learn a specialty.',          text: 'Workplaces at their third level choose a craft.',      gift: { wood: 30, coin: 30 } },
  { id: 'kin',     name: 'Shared hearths',   clue: 'Raiders build homes too. Put one near your own.',        text: 'A longhouse beside other homes makes one town of two peoples.', perk: 'Longhouses pay 3 more coin.' },
  { id: 'guards',  name: 'Well-fed guards',  clue: 'Raiders respect a tower that smells of breakfast.',      text: 'Your guards sent the raiders home.',                   perk: 'Every watchtower guards 1 stronger.' },
  { id: 'jam',     name: 'The great jam',    clue: 'Boats need an open river. Logs do not.',                 text: 'Your floating logs closed the river to raiders.',      perk: 'Every sawmill makes 2 more wood.' },
  { id: 'friends', name: 'Raiders’ round',   clue: 'Even a raider gets thirsty.',                            text: 'The raiders came to rob you and stayed for supper.',   perk: 'Riverside taverns earn 2 more coin.' },
];

export function newGame() { return { v: 1, day: 1, food: 8, wood: 22, coin: 10, jobs: 3, next: 1, b: [], trees: [...TREES], found: [], finds: [], rank: 0, best: 0, raid: null, raids: 0, wins: 0, nextRaid: 8, gifts: [], moved: 0 }; }
// towns saved by the first test version still open
export function upgrade(s) { const old = s; s = { ...newGame(), ...s, b: s.b.map(b => ({ ...b })) }; if (old.market && !s.gifts.length) s.gifts.push('market'); delete s.market; s.found = s.found.map(i => i === 'murky' ? 'bark' : i); if (s.nextRaid < s.day) s.nextRaid = s.day + 1; delete s.log; return s; }
const has = (s, id) => s.found.includes(id);
export const at = (s, c, r) => s.b.find(b => b.c === c && b.r === r);
const NB = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const around = b => NB.map(([x, y]) => [b.c + x, b.r + y]).filter(([c, r]) => inside(c, r));
const near = (s, b) => around(b).map(([c, r]) => at(s, c, r)).filter(n => n && !n.wait);
export const isHome = b => b.t === 'cottage';
export const treesBy = (s, b) => around(b).filter(([c, r]) => s.trees.includes(c + ',' + r)).length;
const waterRows = b => around(b).filter(([c, r]) => isRiver(c, r)).map(([, r]) => r);
export const hall = s => s.b.find(b => b.t === 'hall' && !b.wait)?.lvl || 0;
export const jobsPerDay = s => 3 + (has(s, 'watch') ? 1 : 0) + (hall(s) > 1 ? 1 : 0);
export const peopleIn = b => b.wait || !isHome(b) ? 0 : b.form === 'long' ? 8 : b.form ? (b.lvl > 1 ? GRAND[b.form].people : b.form === 'row' ? 6 : 4) : 2;
export const people = s => s.b.reduce((n, b) => n + peopleIn(b), 0);
export const unlocked = (s, t) => TYPES[t].gift ? s.gifts.includes(TYPES[t].gift) : s.best >= TYPES[t].people || people(s) >= TYPES[t].people;

// river rows spoiled by tanneries: from where each one touches the water, 4 rows downstream
// a woodcutter's logs float to the first sawmill below it, and only that one
const topRow = m => Math.min(...waterRows(m));
const catcher = (s, x) => { const w = waterRows(x); if (x.t !== 'woodcutter' || x.wait || !w.length) return null; return s.b.filter(m => m.t === 'sawmill' && !m.wait && topRow(m) > Math.min(...w)).sort((a, b) => topRow(a) - topRow(b) || a.id - b.id)[0] || null; };
export const logSources = (s, m) => s.b.filter(x => catcher(s, x) === m);
export function murkyRows(s) {
  const set = new Set(), S = season(s), len = (has(s, 'bark') ? 3 : 4) + (S === SUMMER ? 2 : S === SPRING ? -2 : 0); if (S === WINTER) return set;
  for (const b of s.b) if (b.t === 'tannery' && !b.wait && b.craft !== 'a') { const w = Math.max(...waterRows(b)); for (let r = w; r <= Math.min(ROWS - 1, w + len); r++) set.add(r); }
  return set;
}
const kin = b => b.form === 'long' ? 2 : 1;
export const watchPower = (s, b) => (b.lvl > 1 ? 3 : 1) + (has(s, 'guards') ? 1 : 0) + (b.craft === 'a' ? 4 : 0) + near(s, b).reduce((n, x) => n + (x.t === 'bakery' ? 2 : isHome(x) ? kin(x) : x.craft === 'b' && x.t === 'smithy' ? 5 : 0), 0);

// what every building makes in a day, with the reasons (shown when you tap it)
export function rates(s) {
  const out = new Map(), murk = murkyRows(s), S = season(s);
  for (const b of s.b) {
    const o = { food: 0, wood: 0, coin: 0, grow: 0, why: [] }; out.set(b.id, o); if (b.wait) continue; const A = b.craft === 'a', C = b.craft === 'b';
    const add = (k, n, t) => { if (n) { o[k] += n; o.why.push([k, n, t]); } }, nb = near(s, b), n = t => nb.filter(x => x.t === t).length, big = b.lvl > 1;
    const calm = nb.some(x => x.t === 'runestone'), wet = waterRows(b), clean = wet.some(r => !murk.has(r));
    if (isHome(b)) { add('coin', b.form && b.lvl > 1 ? GRAND[b.form].rent : b.form === 'row' ? 3 : b.form ? 2 : 1, 'rent'); if (b.form === 'long' && has(s, 'kin')) add('coin', 3, 'shared hearths'); if (hall(s) > 2) add('coin', 1, 'the hall bell'); } if (isHome(b) && S === WINTER && (n('bakery') || n('tavern'))) add('coin', 1, 'warm neighbors');
    if (b.t === 'farm') { add('food', big ? 4 : 2, 'fields'); if (clean) add('food', big ? 4 : 2, 'clean river'); else if (wet.length) add('food', -1, 'muddy river');
      if (A) add('food', 5, 'granary'); if (S === SUMMER && clean) add('food', 1, 'summer sun'); if (S === AUTUMN) add('food', 2, 'harvest');
      if (S === SPRING && clean && !calm) add('food', -1, 'soggy banks'); if (S === SUMMER && !clean && !calm && !C) add('food', -1, 'dry soil');
      if (S === WINTER && !calm && !C) { if (o.food > 1) add('food', 1 - o.food, 'snow'); add('food', nb.filter(x => isHome(x) || x.t === 'bakery').length * (has(s, 'shelter') ? 3 : 2), 'sheltered from the snow'); } }
    if (b.t === 'woodcutter') { const t = treesBy(s, b); add('wood', t * (big ? 3 : 2), t > 1 ? t + ' forests' : 'forest'); if (wet.length && has(s, 'logrun')) add('wood', 1, 'the log run'); if (S === WINTER) add('wood', 1, 'hard ground'); if (A) add('wood', 5, 'foresters'); if (C) add('coin', 3 * t, 'carvings'); }
    if (b.t === 'sawmill') { add('wood', 1, 'offcuts'); add('wood', n('woodcutter') * (big ? 4 : 3), 'woodcutters beside it');
      if (S !== WINTER) { const k = logSources(s, b).length; add('wood', k * ((big ? 3 : 2) + (has(s, 'thaw') ? 1 : 0)), 'logs from upstream'); if (S === SPRING) add('wood', k, 'high water'); } if (has(s, 'jam')) add('wood', 2, 'the great jam'); if (A) add('wood', 5, 'log boom'); if (C) add('coin', 3 * logSources(s, b).length, 'joinery'); }
    if (b.t === 'bakery') { add('food', 1, 'oven'); add('food', n('farm') * (big ? 4 : 2), 'farms beside it'); if (S === AUTUMN) add('food', n('farm'), 'harvest'); if (has(s, 'harvest')) add('food', 2, 'harvest loaf'); if (A) add('food', 3 * n('farm'), 'great ovens'); if (C) add('coin', 3 * nb.filter(isHome).length, 'pies'); }
    if (b.t === 'tavern') { add('coin', 1, 'regulars'); add('coin', nb.filter(isHome).reduce((k, x) => k + (x.form === 'row' ? 3 : 2) + (big ? 1 : 0), 0), 'homes beside it'); if (wet.length && S !== WINTER) { add('coin', big ? 4 : 2, 'river boats'); if (S === SUMMER) add('coin', 2, 'summer boats'); if (has(s, 'friends')) add('coin', 2, 'raider friends'); } if (has(s, 'tables')) add('coin', 1, 'full tables'); if (A) add('coin', 5, 'the inn'); if (C) add('food', 3 * nb.filter(isHome).length, 'the kitchen'); add('coin', nb.reduce((k, x) => k + (x.t === 'orchard' ? x.craft === 'a' ? 8 : 3 : 0), 0), 'cider'); }
    if (b.t === 'tannery') { add('coin', big ? 8 : 4, 'leather'); add('coin', n('woodcutter') * 3, 'bark from woodcutters'); add('coin', n('farm') * 3, 'hides from farms'); if (C) add('coin', 9, 'fine leather'); }
    if (b.t === 'market') add('coin', new Set(nb.map(x => x.t)).size * (big ? 4 : 2), 'different neighbors');
    if (b.t === 'market' && A) add('coin', Math.floor(people(s) / 5), 'the fair'); if (b.t === 'market' && C) add('food', 2 * new Set(nb.map(x => x.t)).size, 'food hall');
    if (b.t === 'fishery') { const dirty = wet.some(r => murk.has(r)); add('food', big ? 6 : 4, 'nets'); if (dirty) add('food', big ? -4 : -3, 'muddy river'); if (S === WINTER) add('food', 2, 'ice fishing'); if (A) add('food', 5, 'smokehouse'); if (C && !dirty) add('coin', 7, 'pearls'); }
    if (b.t === 'orchard') { add('food', big ? 4 : 2, 'fruit'); add('food', (treesBy(s, b) + nb.filter(x => x.form === 'garden').length) * (big ? 2 : 1), 'bees from next door'); if (S === AUTUMN) add('food', 3, 'harvest'); if (S === WINTER && !calm) add('food', -2, 'snow'); if (has(s, 'cider')) add('coin', 2, 'cider barrels'); }
    if (b.t === 'smithy') { add('wood', has(s, 'tools') ? -2 : -4, 'the forge burns wood'); add('coin', big ? 6 : 3, 'nails and hinges'); }
    { const k = { farm: 'food', orchard: 'food', fishery: 'food', woodcutter: 'wood', sawmill: 'wood' }[b.t], m = nb.filter(x => x.t === 'smithy'); if (k) for (const x of m) add(k, (x.lvl > 1 ? 4 : 3) + (x.craft === 'a' ? 2 : 0), 'good tools'); }
    if (b.t === 'farm' || b.form === 'garden') add('food', 3 * nb.filter(x => x.t === 'orchard' && x.craft === 'b').length, 'honey');
    if (hall(s) > 3 && CRAFTS[b.t] && nb.some(x => CRAFTS[x.t] && x.t !== b.t)) { const k = ['food', 'wood', 'coin'].sort((x, y) => o[y] - o[x])[0]; add(k, 1, 'the golden roof'); }
    if (b.style) add('coin', 1, 'raider craft');
    if (!done(b)) { add('grow', 1, 'time'); if (S === SPRING) add('grow', 1, 'spring'); if (isHome(b)) { add('grow', Math.min(1, n('bakery')), 'warm bread'); add('grow', Math.min(1, n('tavern')), 'company'); } add('grow', Math.min(1, nb.filter(x => x.form === 'garden').length), 'garden house'); }
  }
  return out;
}
// in winter the town shares a meal each day if the stores allow it. Nobody goes hungry if not: you just miss the bonus.
export const mealCost = s => season(s) === WINTER ? Math.ceil(people(s) / (has(s, 'hearth') ? 4 : 2)) : 0;
export const total = s => { // 2 wood and 1 coin always drift in, so you can never be stuck
  const t = { food: 0, wood: 2, coin: 1, meal: 0 }; for (const o of rates(s).values()) for (const k of RES) t[k] += o[k];
  const m = mealCost(s); if (m && s.food + t.food >= m) { t.food -= m; t.meal = m; t.coin += s.b.filter(b => isHome(b) && !b.wait).length; } return t; };
export const done = b => TYPES[b.t].cost && (b.t === 'hall' ? b.lvl > 3 : b.t === 'runestone' || b.form === 'long' ? true : isHome(b) ? !!b.form && b.lvl > 1 : b.lvl > 2);
export const need = b => isHome(b) ? (b.form ? GRAND_READY : HOME_READY) : b.lvl > 1 ? GRAND_READY : WORK_READY;
export const ready = b => !b.wait && !done(b) && b.t !== 'hall' && b.grow >= need(b);

export function cost(s, t) { const n = s.b.filter(b => b.t === t).length, c = {}; for (const [k, v] of Object.entries(TYPES[t].cost)) c[k] = Math.ceil(v * (1 + (t === 'cottage' ? .12 : .3) * n)); if (has(s, 'sawdust')) c.wood = Math.max(1, c.wood - 1); return c; }
const stage = b => isHome(b) ? (b.form ? b.lvl : 0) : b.lvl - 1;
export function growCost(s, b, form) { // first growth leans on food; the last one spends the wood and coin a big town piles up
  if (b.t === 'hall') return { ...HALL[b.lvl].cost };
  const st = stage(b), up = 1 + .22 * s.b.filter(x => x.t !== 'hall' && isHome(x) === isHome(b) && stage(x) > st).length, w = TYPES[b.t].cost, c = {};
  const base = st > 0 ? (isHome(b) ? { food: 36, wood: 26, coin: 30 } : { food: 32, wood: 34, coin: 38 }) : isHome(b) ? HOMES[form].cost : { food: 5 + w.wood * .7, wood: w.wood * .9, coin: Math.max(4, w.coin || 0) * 1.2 };
  for (const k in base) c[k] = Math.ceil(base[k] * up); if (isHome(b) && has(s, 'bread')) c.food = Math.max(1, c.food - 3); return c; }
export const canPay = (s, c) => Object.entries(c).every(([k, v]) => s[k] >= v);
const pay = (s, c) => { for (const k in c) s[k] -= c[k]; };

// '' when the spot is fine, otherwise why not
export function blocked(s, t, c, r, ignore) {
  if (!inside(c, r)) return 'Outside the valley'; if (TYPES[t].one && s.b.some(b => b.t === t && b.id !== ignore)) return `You already have a ${TYPES[t].name.toLowerCase()}`; if (isRiver(c, r)) return 'That is the river';
  const o = at(s, c, r); if (o && o.id !== ignore) return 'Already built on'; const b = { c, r };
  if (t === 'woodcutter' && !treesBy(s, b)) return 'Needs forest beside it';
  if ((t === 'sawmill' || t === 'tannery' || t === 'fishery') && !waterRows(b).length) return 'Needs the river beside it';
  return '';
}
const clear = (s, c, r) => { const i = s.trees.indexOf(c + ',' + r); if (i >= 0) { s.trees.splice(i, 1); s.wood += 3; } };
export function build(s, t, c, r) {
  const k = cost(s, t); if (s.jobs < 1 || !unlocked(s, t) || blocked(s, t, c, r) || !canPay(s, k)) return null;
  pay(s, k); s.jobs--; clear(s, c, r); const b = { id: s.next++, t, c, r, wait: TYPES[t].days, lvl: 1, grow: 0, born: s.day, paid: k }; s.b.push(b); return b;
}
// one free move a day, and as many as you like on the first day of a season
export const movingDay = s => daysLeft(s) === SEASON_DAYS && s.day > 1, moveFree = s => movingDay(s) || !s.moved;
export function move(s, id, c, r) { const b = s.b.find(x => x.id === id), free = moveFree(s); if (!b || (!free && s.jobs < 1) || (b.c === c && b.r === r) || blocked(s, b.t, c, r, id)) return false; if (!free) s.jobs--; s.moved = 1; clear(s, c, r); b.c = c; b.r = r; b.born = s.day; return true; }
const HARM = ['soggy banks', 'dry soil', 'snow', 'muddy river'];
export const hurtBySeason = s => { const R = rates(s); return s.b.filter(b => R.get(b.id).why.some(q => q[1] < 0 && HARM.includes(q[2])) && betterBy(s, b.id) > 1).map(b => b.id); };
const worth = s => { const t = total({ ...s, food: 1e6 }); return t.food + t.wood + t.coin + [...rates(s).values()].reduce((n, o) => n + o.grow, 0) * .3; };
// how much more the town would make a day if this one building stood somewhere better right now
export function betterBy(s, id) { const now = worth(s); let best = 0; const q = structuredClone(s), b = q.b.find(x => x.id === id); if (!b || b.wait) return 0;
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (!s.trees.includes(c + ',' + r) && !blocked(s, b.t, c, r, id)) { b.c = c; b.r = r; best = Math.max(best, worth(q) - now); } return Math.floor(best); }
export function choices(s, b) { // what a building can become next: [key, name, what it does]
  if (b.t === 'hall') return b.lvl < 4 && !b.wait ? [['up', HALL[b.lvl].name, HALL[b.lvl].perk]] : [];
  if (isHome(b)) return b.form ? [['up', GRAND[b.form].name, `Home for ${GRAND[b.form].people}, and pays ${GRAND[b.form].rent} coin.`]] : Object.entries(HOMES).filter(([, h]) => !h.gift || s.gifts.includes(h.gift)).map(([k, h]) => [k, h.name, h.does]);
  return b.lvl < 2 ? [['up', 'Grand ' + TYPES[b.t].name.toLowerCase(), 'Bigger, and makes more.']] : Object.entries(CRAFTS[b.t]).map(([k, c]) => [k, c[0], c[1] + '.']);
}
export function grow(s, id, form) {
  const b = s.b.find(x => x.id === id); if (!b || b.wait || !(b.t === 'hall' ? b.lvl < 4 : ready(b)) || s.jobs < 1 || !choices(s, b).some(q => q[0] === form)) return false; const k = growCost(s, b, form); if (!canPay(s, k)) return false;
  pay(s, k); s.jobs--; for (const q in k) b.paid[q] = (b.paid[q] || 0) + k[q]; b.grow = 0;
  if (isHome(b) && !b.form) b.form = form; else { b.lvl++; if (b.lvl > 2 && CRAFTS[b.t]) b.craft = form; } noteBest(s); return true;
}
// river trade: swap what piles up for what runs short. 3 for 1, or 2 for 1 with a market; the boats only carry so much a day
export const tradeOpen = s => s.rank > 0, tradeRate = s => s.b.some(b => b.t === 'market' && !b.wait) ? 2 : 3, tradeCap = s => 10 + 10 * s.rank, tradeLeft = s => tradeCap(s) - (s.traded || 0);
export function trade(s, from, to, n) { const c = n * tradeRate(s); if (!tradeOpen(s) || from === to || !(n > 0) || !['food', 'wood', 'coin'].includes(from) || !['food', 'wood', 'coin'].includes(to) || n > tradeLeft(s) || s[from] < c) return false; s[from] -= c; s[to] += n; s.traded = (s.traded || 0) + n; return true; }
export const STYLE_COST = { wood: 15, coin: 20 };
export const canStyle = b => !b.wait && (b.form === 'row' || b.form === 'garden' || (b.lvl > 1 && ['tavern', 'watchtower', 'market', 'bakery'].includes(b.t)));
export function restyle(s, id) { const b = s.b.find(x => x.id === id); if (!b || !s.gifts.includes('style') || !canStyle(b)) return false; if (b.style) { b.style = 0; return true; } if (!b.owned) { if (!canPay(s, STYLE_COST)) return false; pay(s, STYLE_COST); b.owned = 1; } b.style = 1; return true; }
// taking something down gives everything back; it costs no job
export function remove(s, id) { const b = s.b.find(x => x.id === id); if (!b) return false; s.b.splice(s.b.indexOf(b), 1); for (const k in b.paid) s[k] += b.paid[k]; return true; }
const noteBest = s => { s.best = Math.max(s.best || 0, people(s)); };

const CHECK = {
  soil: (s, x) => s.b.some(b => b.t === 'farm' && !b.wait && waterRows(b).some(r => !x.murk.has(r))),
  edge: s => s.b.some(b => b.t === 'woodcutter' && !b.wait && treesBy(s, b) > 1),
  bread: s => s.b.some(b => b.t === 'bakery' && !b.wait && near(s, b).some(n => n.t === 'farm')),
  smell: s => s.b.some(b => b.t === 'bakery' && !b.wait && near(s, b).some(isHome)),
  banks: s => { const l = b => !b.wait && b.c < RIVER[b.r], q = b => !b.wait && b.c > RIVER[b.r]; return s.b.some(l) && s.b.some(q); },
  tables: s => s.b.some(b => b.t === 'tavern' && !b.wait && near(s, b).filter(isHome).length > 1),
  welcome: s => s.b.some(b => b.t === 'tavern' && !b.wait && waterRows(b).length),
  sawdust: s => s.b.some(b => b.t === 'sawmill' && !b.wait && near(s, b).some(n => n.t === 'woodcutter')),
  logrun: s => s.b.some(m => m.t === 'sawmill' && !m.wait && logSources(s, m).length),
  shelter: s => season(s) === WINTER && s.b.some(b => b.t === 'farm' && !b.wait && near(s, b).some(n => isHome(n) || n.t === 'bakery')),
  ice: s => season(s) === WINTER && s.b.some(b => b.t === 'fishery' && !b.wait),
  cider: s => s.b.some(b => b.t === 'orchard' && !b.wait && near(s, b).some(n => n.t === 'tavern')),
  tools: s => s.b.some(b => b.t === 'smithy' && !b.wait && near(s, b).filter(n => ['farm', 'orchard', 'fishery', 'woodcutter', 'sawmill'].includes(n.t)).length > 2),
  master: s => s.b.some(b => b.craft),
  kin: s => s.b.some(b => b.form === 'long' && near(s, b).some(isHome)),
  garden: s => s.b.some(b => b.form === 'garden' && near(s, b).length > 1),
  bark: s => s.b.some(b => b.t === 'tannery' && !b.wait && near(s, b).some(n => n.t === 'woodcutter' || n.t === 'farm')),
  thaw: s => season(s) === SPRING && CHECK.logrun(s),
  drought: (s, x) => season(s) === SUMMER && s.b.filter(b => b.t === 'farm' && !b.wait && waterRows(b).some(r => !x.murk.has(r))).length > 1,
  harvest: s => season(s) === AUTUMN && s.b.some(b => b.t === 'bakery' && !b.wait && near(s, b).filter(n => n.t === 'farm').length > 1),
  hearth: s => season(s) === WINTER && s.b.some(b => isHome(b) && !b.wait && near(s, b).some(n => n.t === 'bakery' || n.t === 'tavern')),
  watch: s => s.b.some(b => b.t === 'watchtower' && !b.wait && near(s, b).some(n => n.t === 'bakery')),
};

// ends the day; returns what happened so the screen can show it
export function endDay(s) {
  const ev = { made: [], opened: [], grew: [], found: [], find: null, rank: null, unlocked: [], album: false, season: null, meal: 0, raid: '' }, was = Object.keys(TYPES).filter(t => unlocked(s, t));
  for (const b of s.b) if (b.wait && !--b.wait) ev.opened.push(b.id);
  const R = rates(s), t = total(s), S = season(s); ev.meal = t.meal;
  for (const b of s.b) { const o = R.get(b.id); if (ev.opened.includes(b.id)) b.born = s.day; const bloomed = b.grow >= BLOOM; b.grow += o.grow; if (isHome(b) && !b.form && !bloomed && b.grow >= BLOOM) ev.grew.push(b.id); if (o.food || o.wood || o.coin) ev.made.push({ id: b.id, food: o.food, wood: o.wood, coin: o.coin }); }
  for (const k of RES) s[k] = Math.max(0, s[k] + t[k]);
  const x = { murk: murkyRows(s) };
  for (const f of FINDS) if (!has(s, f.id) && CHECK[f.id]?.(s, x)) { discover(s, f.id); ev.found.push(f.id); }
  s.day++; s.moved = 0; s.traded = 0; s.jobs = jobsPerDay(s); noteBest(s);
  const towers = s.b.filter(b => b.t === 'watchtower' && !b.wait);
  if ((towers.length || hall(s) || s.day % 2) && s.finds.length < 3) { const h = (s.day * 7919) % 101, rows = [1, 3, 5, 7, 9, 11, 2, 6, 10].filter(r => !s.finds.some(f => f.r === r));
    ev.find = { id: s.day, r: rows[h % rows.length], k: RES[h % 3], n: 3 + h % 3 + (has(s, 'welcome') ? 2 : 0) + Math.max(0, ...towers.map(b => watchPower(s, b) + (b.craft === 'b' ? 6 : 0))), look: ['find_barrel', 'find_crate', 'find_chest'][h % 3] }; s.finds.push(ev.find); }
  while (s.rank + 1 < RANKS.length && s.best >= RANKS[s.rank + 1][0]) ev.rank = ++s.rank;
  ev.unlocked = Object.keys(TYPES).filter(t => unlocked(s, t) && !was.includes(t)); if (season(s) !== S) { ev.season = season(s); ev.album = true; }
  if (s.raid && s.day >= s.raid.day) { if (s.raid.plan === 'pass') { endRaid(s); ev.raid = 'passed'; } else { s.raid.here = true; ev.raid = 'here'; } }
  else if (!s.raid && s.rank && s.day >= s.nextRaid && season({ day: s.day + NOTICE }) !== WINTER) { s.raid = { day: s.day + NOTICE, plan: 'ready' }; ev.raid = 'spotted'; }
  return ev;
}
export function collect(s, id) { const i = s.finds.findIndex(f => f.id === id); if (i < 0) return null; const [f] = s.finds.splice(i, 1); s[f.k] += f.n; return f; }

const discover = (s, id) => { s.found.push(id); const g = FINDS.find(f => f.id === id).gift || {}; for (const k in g) s[k] += g[k]; };

// ---------- raiders: they come by river, and the layout of the town is the defence ----------
export const NOTICE = 5;
export const WAYS = {
  fight:  { name: 'Stand guard', find: 'guards',  how: 'Each watchtower, plus 1 per home and 2 per bakery beside it', pays: ['coin'] },
  block:  { name: 'Jam the river', find: 'jam',   how: 'Each sawmill, plus 2 per riverside woodcutter upstream of it', pays: ['wood'] },
  friend: { name: 'Welcome them', find: 'friends', how: 'Each riverside tavern counts 2, plus 1 per home or bakery beside it', pays: ['food', 'coin'] },
};
export function raidPower(s) {
  const p = { fight: 0, block: 0, friend: 0 };
  for (const b of s.b) if (!b.wait) {
    if (b.t === 'watchtower') p.fight += watchPower(s, b);
    if (b.t === 'sawmill') p.block += (b.lvl > 1 ? 2 : 1) + (b.craft === 'a' ? 3 : 0) + 2 * logSources(s, b).length;
    if (b.t === 'tavern' && waterRows(b).length) p.friend += (b.lvl > 1 ? 3 : 2) + (b.craft === 'a' ? 3 : 0) + near(s, b).reduce((k, n) => k + (isHome(n) ? kin(n) : n.t === 'bakery' ? 1 : 0), 0);
  }
  return p;
}
export const raidNeed = (s, plan = s.raid?.plan) => Math.min(16, 4 + s.wins) + (plan === 'dare' ? 4 : 0);
export const raidPrize = (s, way, ok, plan = s.raid?.plan) => { const n = Math.ceil((12 + 4 * s.wins) * (plan === 'dare' ? 2 : 1) * (ok ? 1 : .35)), k = WAYS[way].pays; return Object.fromEntries(k.map(q => [q, Math.ceil(n / k.length)])); };
// what a won dare brings, in order: things from the raiders' own culture
export const DARES = [['market', 'Market', 'A new building. The raiders know every trader on the river.'], ['long', 'Longhouse', 'A third choice when a cottage grows: home for 8, built the raider way.'], ['style', 'Raider craft', 'Homes, bakeries, taverns, towers and markets can wear raider colors, and earn 1 more coin for it.'], ['runestone', 'Runestone', 'A new building. Everything beside it ignores the bad side of the season.']];
export const nextDare = s => DARES.find(d => !s.gifts.includes(d[0]));
export const planRaid = (s, plan) => { if (s.raid && !s.raid.here) s.raid.plan = plan; };
const endRaid = s => { s.raid = null; s.raids++; s.nextRaid = s.day + 3; };
export function meetRaid(s, way) { // nothing is ever taken: falling short pays less and says what would have helped
  if (!s.raid?.here || !WAYS[way]) return null; const have = raidPower(s)[way], need = raidNeed(s), ok = have >= need, dare = s.raid.plan === 'dare', prize = raidPrize(s, way, ok), out = { way, ok, have, need, prize, found: null, gift: null };
  for (const k in prize) s[k] += prize[k]; if (ok) { s.wins++; if (!has(s, WAYS[way].find)) discover(s, out.found = WAYS[way].find); if (dare && (out.gift = nextDare(s) || null)) s.gifts.push(out.gift[0]); } endRaid(s); return out;
}
