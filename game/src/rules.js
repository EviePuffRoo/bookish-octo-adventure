// The game's rules, with no drawing and no clock: every function takes a plain-JSON state. See test/rules.test.mjs.
import { arrive, pass, evict, living, guestCount, town as talents, CAST } from './guests.js';
import { COLS, ROWS, RIVER, MAPS, isRiver, isCrag, isCliff, isCanal, isLake, level, inside } from './map.js';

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
  green:      { name: 'Village green', cost: { food: 4, wood: 2, coin: 8 }, days: 1, people: 12, does: 'Open space. Every home and workplace beside it makes 2 more.', likes: 'Best in the middle of a crowded street.' },
  grove:      { name: 'Grove',      cost: { food: 5, coin: 12 }, days: 2, people: 14, does: 'Plants a forest here, for woodcutters and orchards to use.', likes: 'Put it where a woodcutter can reach.' },
  herbalist:  { name: 'Herbalist',  cost: { wood: 5, coin: 3 }, days: 1, people: 2, place: 'pine', does: 'Makes food from each open tile and each forest beside it.', likes: 'Leave some room around it.' },
  quarry:     { name: 'Quarry',     cost: { food: 6, wood: 6, coin: 3 }, days: 1, people: 4, place: 'pine', does: 'Cuts stone from each cliff beside it, and earns a little coin. The stone goes to Rivertown.', likes: 'Must be beside a cliff. The corners touch two.' },
  windmill:   { name: 'Windmill',   cost: { food: 4, wood: 7, coin: 5 }, days: 2, people: 8, place: 'pine', does: 'Makes 3 food, and 3 more for each terrace it stands above the valley floor. Loses 1 for each building touching it.', likes: 'High, open and alone.' },
  springhouse:{ name: 'Spring house', cost: { food: 6, wood: 6, coin: 10 }, days: 2, people: 14, place: 'pine', does: 'Sends water downhill: farms, orchards and herbalists on lower terraces make 3 more for each terrace the water drops. It reaches its own column and the ones beside it.', likes: 'Must be beside water. The higher the better.' },
  weaver:     { name: 'Weaver',     cost: { food: 10, wood: 8, coin: 12 }, days: 1, people: 0, place: 'home', linked: true, does: 'Weaves 1 cloth a day, and 1 more for each farm or garden house beside it. The cloth goes to Pinewood.', likes: 'Farms grow the flax.' },
  hall:       { name: 'River Hall', cost: { food: 30, wood: 60, coin: 60 }, days: 2, people: 40, one: true, does: 'The great work of your town, raised in four stages.', likes: 'Each stage gives the whole town something for good.' },
  runestone:  { name: 'Runestone',  cost: { wood: 30, coin: 45 }, days: 1, people: 0, gift: 'runestone', does: 'Buildings beside it ignore everything bad about the season.', likes: 'The raiders carve them for places they respect.' },
  market:     { name: 'Market',     cost: { food: 20, wood: 14, coin: 16 }, days: 2, people: 0, one: true, gift: 'market', does: 'Earns 2 coin for each different kind of building beside it.', likes: 'You can only have one.' },
};
export const HOMES = {
  row:    { name: 'Row house',    cost: { food: 14, wood: 5 },          does: 'Home for 6 now, 10 as a terrace, 14 with stone.' },
  garden: { name: 'Garden house', cost: { food: 10, wood: 3, coin: 3 },  does: 'Home for 4 now, 7 as a manor, 11 with stone. Everything beside it grows faster.' },
  long:   { name: 'Longhouse',    cost: { food: 8, wood: 16, coin: 14 }, gift: 'long', does: 'Home for 8 and never more. The clan eats 2 food a day. Counts double against raiders.' },
};
export const GRAND = { row: { name: 'Terrace', people: 10, rent: 6 }, garden: { name: 'Manor', people: 7, rent: 5 } }; // the last stage of a home
// the third level of a workplace: two ways to go
export const CRAFTS = {
  farm:       { a: ['Granary', 'Makes 8 more food', 'food'],                          b: ['Winter greens', 'Makes 3 more food, and ignores snow and dry soil', 'food'] },
  woodcutter: { a: ['Foresters', 'Makes 8 more wood', 'wood'],                        b: ['Carvers', 'Earns 4 coin for each forest beside it', 'coin'] },
  bakery:     { a: ['Great ovens', 'Makes 4 more food for each farm beside it', 'food'], b: ['Pie shop', 'Earns 4 coin for each home beside it', 'coin'] },
  tavern:     { a: ['Inn', 'Earns 8 more coin, and welcomes raiders 3 better', 'coin'], b: ['Kitchen', 'Makes 4 food for each home beside it', 'food'] },
  sawmill:    { a: ['Log boom', 'Makes 8 more wood, and jams the river 3 better', 'wood'], b: ['Joinery', 'Earns 5 coin for each floating log supply', 'coin'] },
  tannery:    { a: ['Settling ponds', 'Earns 4 more coin, and stops muddying the river', 'coin'], b: ['Fine leather', 'Earns 12 more coin', 'coin'] },
  watchtower: { a: ['Beacon', 'Guards 4 stronger', ''],                               b: ['Lookout', 'River finds are worth 6 more', ''] },
  market:     { a: ['Fair', 'Earns 1 coin for every 4 people in town', 'coin'],        b: ['Food hall', 'Makes 3 food for each kind of building beside it', 'food'] },
  fishery:    { a: ['Smokehouse', 'Makes 8 more food', 'food'],                       b: ['Pearl divers', 'Earns 10 coin while the water is clean', 'coin'] },
  orchard:    { a: ['Cider press', 'Taverns beside it bring 6 more coin each', 'coin'], b: ['Beekeepers', 'Farms and garden houses beside it make 4 food each', 'food'] },
  smithy:     { a: ['Toolmakers', 'Tools add 3 more', 'wood'],                        b: ['Armory', 'Each watchtower beside it guards 5 stronger', ''] },
  herbalist:  { a: ['Healers', 'Earns 4 coin for each home beside it', 'coin'],       b: ['Mushroom cellar', 'Makes 3 more food for each forest beside it', 'food'] },
  quarry:     { a: ['Masons', 'Cuts 3 more stone', 'stone'], b: ['Gem cutters', 'Earns 12 more coin', 'coin'] },
  windmill:   { a: ['Great sails', 'Makes 3 more food for each terrace it stands above the floor', 'food'], b: ['Saw rig', 'The wind saws 10 wood', 'wood'] },
  springhouse:{ a: ['Long channels', 'Its water reaches two columns further each way', 'food'], b: ['Bathhouse', 'Earns 5 coin for each home beside it', 'coin'] },
  weaver:     { a: ['Great looms', 'Weaves 3 more cloth', 'cloth'], b: ['Dyers', 'Earns 5 coin for each home or market beside it', 'coin'] },
};
// four specialties that make the same thing give a town its name. Only one name at a time: the biggest wins
export const KNOWN = { food: 'its food', wood: 'its timber', coin: 'its crafts', stone: 'its stone', cloth: 'its cloth' }, NAME_AT = 4;
export const kindOf = b => b.craft ? CRAFTS[b.t][b.craft][2] : '';
export function renown(s) { const n = { food: 0, wood: 0, coin: 0, stone: 0, cloth: 0 }; for (const b of s.b) if (kindOf(b) && !b.wait) n[kindOf(b)]++; const k = Object.keys(n).sort((x, y) => n[y] - n[x])[0]; return { k: n[k] >= NAME_AT ? k : null, n }; }
export const HALL = [
  { name: 'Foundations', perk: 'One free river find every day' },
  { name: 'Great Room',  perk: 'You get 1 more job a day',                 cost: { food: 60, wood: 100, coin: 170 } },
  { name: 'Bell tower',  perk: 'Every home pays 1 more coin',              cost: { food: 110, wood: 160, coin: 300 } },
  { name: 'Golden roof', perk: 'Every workplace beside another kind of workplace makes 1 more', cost: { food: 170, wood: 230, coin: 480 } },
];
export const RANKS = [[0, 'Camp'], [8, 'Hamlet'], [20, 'Village'], [40, 'Market town'], [70, 'River city'], [120, 'River capital']];
const PINE_RANKS = ['Camp', 'Clearing', 'Hill village', 'Timber town', 'Mountain town', 'High city'];
// Pinewood counts the guests who made it their home, not everyone who lives there
const PINE_AT = [0, 2, 5, 9, 14, 20];
export const rankAt = (s, i) => i >= RANKS.length ? null : s.map === 'pine' ? PINE_AT[i] : RANKS[i][0];
export const score = s => s.map === 'pine' ? guestCount(s) : people(s);
export const rankName = (s, i = s.rank) => s.map === 'pine' ? PINE_RANKS[i] : RANKS[i][1];
// each rank leaves the town with something for good, a gift, and a new look for its streets
export const RANK_GIFTS = [null, { gift: { wood: 15 }, perk: 'Trading boats stop here now.' }, { gift: { wood: 30 }, perk: 'Cobbled streets, and 2 free moves a day.' }, { gift: { wood: 50 }, perk: 'Lanterns in the streets, and boats carry more.' }, { gift: { wood: 80 }, perk: 'Flowers on every corner, and 1 more job a day.' }, { gift: { wood: 120, coin: 150 }, perk: 'Pennants over the streets, and caravans carry 10 more.' }];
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
const RES = ['food', 'wood', 'coin'], GOODS = ['stone', 'cloth'], MAKES = [...RES, ...GOODS];
// Two goods that only one valley can make and only the other can use
export const NEEDS = { home: 'stone', pine: 'cloth' }, MADE = { home: 'cloth', pine: 'stone' };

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
  { id: 'green',   name: 'Room to breathe',  clue: 'The best thing to build in a crowded street might be nothing.', text: 'A green lifts everything around it.',                gift: { wood: 30 } },
  { id: 'grove',   name: 'Planted by hand',  clue: 'Forests are not only for cutting.',                      text: 'Groves can go wherever a woodcutter needs them.',      perk: 'Groves cost half as much.' },
  { id: 'renown',  name: 'A name for itself', clue: 'Four workshops with the same idea make a town famous.', text: 'Four specialties that make the same thing give a town its name.', gift: { wood: 40, coin: 40 } },
  { id: 'quarter', name: 'The raider quarter', clue: 'One red roof is a visitor. Four together are neighbors.', text: 'Four touching buildings in raider colors become a quarter of their own.', gift: { wood: 50 } },
  { id: 'caravan', name: 'First caravan',    clue: 'Two valleys could share what they have.',                text: 'Goods now travel between your valleys.',               perk: 'Caravans carry 5 more.' },
  { id: 'forage',  name: 'What the forest hides', place: 'pine', clue: 'Upriver, someone knows which mushrooms are good.', text: 'Herbalists need open ground and a little forest.', perk: 'Herbalists make 1 more food for each forest.' },
  { id: 'crag',    name: 'The corner stone', place: 'pine', clue: 'Upriver, the cliff turns a corner.',        text: 'A quarry can work two cliffs at once.',                perk: 'Quarries earn 1 more coin from each cliff.' },
  { id: 'mason',   name: 'Stone footings',   place: 'pine', clue: 'Upriver, a grand quarry could spare some stone.', text: 'Stone from Pinewood saves timber everywhere.',  perk: 'Third levels need a quarter less wood, in every valley.' },
  { id: 'wind',    name: 'High wind',        place: 'pine', clue: 'Upriver, the top terrace is cold, bare and noisy. Perfect.', text: 'A windmill on the top terrace, with nothing touching it, never stops.', perk: 'Every windmill makes 2 more food.' },
  { id: 'runoff',  name: 'Downhill all the way', place: 'pine', clue: 'Upriver, water does not need to be carried. Only pointed.', text: 'A spring house waters everything growing below it.', perk: 'Spring houses reach one more column each way.' },
  { id: 'porch',   name: 'A light on the porch', place: 'pine', clue: 'Upriver, someone on the raft is looking for a home.', text: 'The first guest unpacked, and word got around.', perk: 'Guests wait 4 days longer before they move on.' },
  { id: 'pals',    name: 'Old friends',      place: 'pine', clue: 'Upriver, every guest has somebody they miss.', text: 'Two old friends, one garden fence, and a great deal of talking.', gift: { food: 60, wood: 60, coin: 60 } },
  { id: 'known',   name: 'A town people talk about', place: 'pine', clue: 'Upriver, ten good stories travel faster than one.', text: 'Ten guests have made Pinewood their home.', perk: 'A new guest can come every day.' },
  { id: 'bolt',    name: 'First bolt of cloth', clue: 'Upriver, winter coats are thin. Who grows the flax?', text: 'Weavers turn flax from the farms into cloth for Pinewood.', perk: 'Every weaver weaves 1 more.' },
  { id: 'master2', name: 'Masterwork',       clue: 'The very best work needs something from the other valley.', text: 'Stone and cloth raise finished buildings to masterworks.', gift: { food: 80, coin: 120 } },
  { id: 'guards',  name: 'Well-fed guards',  clue: 'Raiders respect a tower that smells of breakfast.',      text: 'Your guards sent the raiders home.',                   perk: 'Every watchtower guards 1 stronger.' },
  { id: 'jam',     name: 'The great jam',    clue: 'Boats need an open river. Logs do not.',                 text: 'Your floating logs closed the river to raiders.',      perk: 'Every sawmill makes 2 more wood.' },
  { id: 'friends', name: 'Raiders’ round',   clue: 'Even a raider gets thirsty.',                            text: 'The raiders came to rob you and stayed for supper.',   perk: 'Riverside taverns earn 2 more coin.' },
];

export function newGame(map = 'home') { return { v: 1, map, day: 1, food: 8, wood: 22, coin: 10, jobs: 3, next: 1, b: [], trees: [...MAPS[map].trees], planted: 0, ribbons: 0, friends: 0, known: [], works: 0, stone: 0, cloth: 0, linked: false, plan: null, offer: null, bank: 0, yard: [], form: '', guests: [], away: {}, met: [], nextGuest: 0, land: 4, goal: null, send: null, news: [], found: [], finds: [], rank: 0, best: 0, raid: null, raids: 0, wins: 0, nextRaid: 8, gifts: [], moved: 0 }; }
// towns saved by the first test version still open
export function upgrade(s) { const old = s; s = { ...newGame(s.map), ...s, b: s.b.map(b => ({ ...b })) }; if (old.market && !s.gifts.length) s.gifts.push('market'); delete s.market; s.found = s.found.map(i => i === 'murky' ? 'bark' : i).filter(i => FINDS.some(f => f.id === i)); if (s.nextRaid < s.day) s.nextRaid = s.day + 1; delete s.log; if (s.map === 'pine' && old.land !== 2 && old.land !== 4) reland(s); else if (old.land === 2) delete s.rebuilt; delete s.ch; s.land = 4; if (s.goal && !goalOf(s)) s.goal = null; if (!s.goal && s.rank && daysLeft(s) > 2) newGoal(s); if (s.plan && !planOf(s)) s.plan = null; if (s.offer?.some(id => !PLANS.some(p => p.id === id))) s.offer = null; if (s.rank > 1 && !s.plan && !s.offer) offerPlans(s); if (!old.away) { s.nextGuest = s.day; arrive(s); } return s; }
// A Pinewood from version 5 (land 2) still fits. Any other (the first one, or the one with sluices, land 3) is paid back in full, channels too, and the first jobs are done at once
function reland(s) { const old = s.b; for (const b of old) for (const k in b.paid || {}) s[k] += b.paid[k]; for (const q of s.ch || []) { const n = isCliffIn(q) ? 5 : 1; s.wood += n; s.coin += n; } Object.assign(s, { b: [], finds: [], trees: [...MAPS.pine.trees], planted: 0, send: null, raid: null, goal: null, plan: null, offer: null, rebuilt: s.land === 3 ? 'sluices' : 'land' }); s.bank = Math.max(14, old.reduce((n, b) => n + b.lvl + (b.form ? 1 : 0), 0)); s.jobs = jobsPerDay(s) + s.bank; }
const isCliffIn = q => { const [c, r] = q.split(',').map(Number); return MAPS.pine.ledge.some(l => l[c] === r); };
const has = (s, id) => s.found.includes(id);
export const at = (s, c, r) => s.b.find(b => b.c === c && b.r === r);
const NB = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const around = b => NB.map(([x, y]) => [b.c + x, b.r + y]).filter(([c, r]) => inside(c, r));
export const near = (s, b) => around(b).map(([c, r]) => at(s, c, r)).filter(n => n && !n.wait);
export const isHome = b => b.t === 'cottage';
export const treesBy = (s, b) => around(b).filter(([c, r]) => s.trees.includes(c + ',' + r)).length;
const waterRows = b => around(b).filter(([c, r]) => isRiver(c, r)).map(([c, r]) => isCanal(c, r) ? 99 : r); // 99 is the canal: always clean, and below everything
const byCanal = b => around(b).some(([c, r]) => isCanal(c, r)), byLake = b => around(b).some(([c, r]) => isLake(c, r));
export const hall = s => s.b.find(b => b.t === 'hall' && !b.wait)?.lvl || 0;
export const jobsPerDay = s => 3 + (has(s, 'watch') ? 1 : 0) + (hall(s) > 1 ? 1 : 0) + (s.rank > 3 ? 1 : 0) + (s.works > 2 ? 1 : 0) + (s.plan === 'build' ? 2 : 0) + talents(s, 'job');
// Stores have a limit. What does not fit is never lost: the county puts it into its next great work (see county.js)
export const cap = s => 150 + 150 * s.rank + 50 * hall(s) + talents(s, 'store');
export const peopleIn = b => b.wait || !isHome(b) ? 0 : b.master ? GRAND[b.form].people + 4 : b.form === 'long' ? 8 : b.form ? (b.lvl > 1 ? GRAND[b.form].people : b.form === 'row' ? 6 : 4) : 2;
export const people = s => s.b.reduce((n, b) => n + peopleIn(b), 0);
// buildings from another valley can be used here once somebody has learned them
export const offered = (s, t) => TYPES[t].linked ? s.linked && s.map === TYPES[t].place : !TYPES[t].place || TYPES[t].place === s.map || s.known.includes(t);
export const unlocked = (s, t) => !offered(s, t) ? false : s.known.includes(t) ? true : TYPES[t].gift ? s.gifts.includes(TYPES[t].gift) : s.best >= TYPES[t].people || people(s) >= TYPES[t].people;

// river rows spoiled by tanneries: from where each one touches the water, 4 rows downstream
// a woodcutter's logs float to the first sawmill below it, and only that one
const riverRows = b => waterRows(b).filter(r => r < 99), topRow = m => Math.min(...riverRows(m)); // logs float on the river, not on the canal
const catcher = (s, x) => { const w = riverRows(x); if (x.t !== 'woodcutter' || x.wait || !w.length) return null; return s.b.filter(m => m.t === 'sawmill' && !m.wait && riverRows(m).length && topRow(m) > Math.min(...w)).sort((a, b) => topRow(a) - topRow(b) || a.id - b.id)[0] || null; };
export const logSources = (s, m) => s.b.filter(x => catcher(s, x) === m);
export function murkyRows(s) {
  const set = new Set(), S = season(s), len = (has(s, 'bark') ? 3 : 4) + (S === SUMMER ? 2 : S === SPRING ? -2 : 0); if (S === WINTER) return set;
  for (const b of s.b) if (b.t === 'tannery' && !b.wait && b.craft !== 'a') { const w = Math.max(...riverRows(b)); for (let r = Math.max(w, 0); w >= 0 && r <= Math.min(ROWS - 1, w + len); r++) set.add(r); }
  return set;
}
export const openBy = (s, b) => around(b).filter(([c, r]) => !isRiver(c, r) && !isCrag(c, r) && !s.trees.includes(c + ',' + r) && !at(s, c, r)).length;
const reach = (s, m) => 1 + (has(s, 'runoff') ? 1 : 0) + (m.craft === 'a' ? 2 : 0);
export const watered = (s, m) => s.b.filter(b => !b.wait && ['farm', 'orchard', 'herbalist'].includes(b.t) && Math.abs(b.c - m.c) <= reach(s, m) && level(b.c, b.r) < level(m.c, m.r)); // everything a spring house can reach downhill
const cragsBy = b => around(b).filter(([c, r]) => isCrag(c, r)).length;
export const greenPower = s => s.ribbons >= 7 ? 4 : s.ribbons >= 3 ? 3 : 2;
// buildings in raider colours that touch each other, four or more, longhouses included
export function quarter(s) { const red = s.b.filter(b => !b.wait && (b.style || b.form === 'long')), out = new Set(), seen = new Set();
  if (red.some(b => b.style)) for (const b of red) if (!seen.has(b.id)) { const g = [b]; seen.add(b.id); for (const x of g) for (const n of near(s, x)) if (red.includes(n) && !seen.has(n.id)) { seen.add(n.id); g.push(n); } if (g.length > 3) for (const x of g) out.add(x.id); }
  return out; }
const kin = b => b.form === 'long' ? 2 : 1;
export const watchPower = (s, b) => (b.lvl > 1 ? 3 : 1) + (has(s, 'guards') ? 1 : 0) + (b.craft === 'a' ? 4 : 0) + near(s, b).reduce((n, x) => n + (x.t === 'bakery' ? 2 : isHome(x) ? kin(x) : x.craft === 'b' && x.t === 'smithy' ? 5 : 0), 0);

// what every building makes in a day, with the reasons (shown when you tap it)
export function rates(s) {
  const plan = PLANS.find(p => p.id === s.plan), springs = s.b.filter(b => b.t === 'springhouse' && !b.wait), out = new Map(), murk = murkyRows(s), S = season(s), pine = s.map === 'pine', Q = quarter(s), fame = renown(s).k, gp = greenPower(s), live = living(s);
  for (const b of s.b) {
    const o = { food: 0, wood: 0, coin: 0, stone: 0, cloth: 0, grow: 0, why: [] }; out.set(b.id, o); if (b.wait) continue; const A = b.craft === 'a', C = b.craft === 'b';
    const add = (k, n, t) => { if (n) { o[k] += n; o.why.push([k, n, t]); } }, nb = near(s, b), n = t => nb.filter(x => x.t === t).length, big = b.lvl > 1;
    const calm = nb.some(x => x.t === 'runestone'), wet = waterRows(b), clean = wet.some(r => !murk.has(r));
    if (isHome(b)) { add('coin', b.form && b.lvl > 1 ? GRAND[b.form].rent : b.form === 'row' ? 3 : b.form ? 2 : 1, 'rent'); if (b.form === 'long' && has(s, 'kin')) add('coin', 3, 'shared hearths'); if (b.form === 'long') add('food', -2, 'the clan eats'); if (hall(s) > 2) add('coin', 1, 'the hall bell'); } if (isHome(b) && S === WINTER && (n('bakery') || n('tavern'))) add('coin', 1, 'warm neighbors');
    if (b.t === 'farm') { add('food', pine && !wet.length ? 1 : big ? 4 : 2, pine && !wet.length ? 'thin hill soil' : 'fields'); if (clean) add('food', big ? 4 : 2, 'clean river'); else if (wet.length) add('food', -1, 'muddy river');
      if (A) add('food', 8, 'granary'); if (C) add('food', 3, 'winter greens'); if (S === SUMMER && clean) add('food', 1, 'summer sun'); if (S === AUTUMN) add('food', 2, 'harvest');
      if (S === SPRING && clean && !calm) add('food', -1, 'soggy banks'); if (S === SUMMER && !clean && !calm && !C) add('food', -1, 'dry soil');
      if (S === WINTER && !calm && !C) { if (o.food > 1) add('food', 1 - o.food, 'snow'); add('food', nb.filter(x => isHome(x) || x.t === 'bakery').length * (has(s, 'shelter') ? 3 : 2), 'sheltered from the snow'); } }
    if (b.t === 'woodcutter') { const t = treesBy(s, b); add('wood', t * (big ? 3 : 2), t > 1 ? t + ' forests' : 'forest'); if (pine) add('wood', t, 'old pines'); if (wet.length && has(s, 'logrun')) add('wood', 1, 'the log run'); if (S === WINTER) add('wood', 1, 'hard ground'); if (A) add('wood', 8, 'foresters'); if (C) add('coin', 4 * t, 'carvings'); }
    if (b.t === 'sawmill') { add('wood', 1, 'offcuts'); add('wood', n('woodcutter') * (big ? 4 : 3), 'woodcutters beside it');
      if (S !== WINTER) { const k = logSources(s, b).length; add('wood', k * ((big ? 3 : 2) + (has(s, 'thaw') ? 1 : 0)), 'logs from upstream'); if (S === SPRING) add('wood', k, 'high water'); } if (has(s, 'jam')) add('wood', 2, 'the great jam'); if (A) add('wood', 8, 'log boom'); if (C) add('coin', 5 * logSources(s, b).length, 'joinery'); }
    if (b.t === 'bakery') { add('food', 1, 'oven'); add('food', n('farm') * (big ? 4 : 2), 'farms beside it'); if (S === AUTUMN) add('food', n('farm'), 'harvest'); if (has(s, 'harvest')) add('food', 2, 'harvest loaf'); if (A) add('food', 4 * n('farm'), 'great ovens'); if (C) add('coin', 4 * nb.filter(isHome).length, 'pies'); }
    if (b.t === 'tavern') { add('coin', 1, 'regulars'); add('coin', nb.filter(isHome).reduce((k, x) => k + (x.form === 'row' ? 3 : 2) + (big ? 1 : 0), 0), 'homes beside it'); if (wet.length && S !== WINTER) { add('coin', big ? 4 : 2, 'river boats'); if (S === SUMMER) add('coin', 2, 'summer boats'); if (has(s, 'friends')) add('coin', 2, 'raider friends'); } if (has(s, 'tables')) add('coin', 1, 'full tables'); if (A) add('coin', 8, 'the inn'); if (C) add('food', 4 * nb.filter(isHome).length, 'the kitchen'); add('coin', nb.reduce((k, x) => k + (x.t === 'orchard' ? x.craft === 'a' ? 9 : 3 : 0), 0), 'cider'); }
    if (b.t === 'tannery') { add('coin', big ? 8 : 4, 'leather'); add('coin', n('woodcutter') * 3, 'bark from woodcutters'); add('coin', n('farm') * 3, 'hides from farms'); if (A) add('coin', 4, 'settling ponds'); if (C) add('coin', 12, 'fine leather'); }
    if (b.t === 'market') add('coin', new Set(nb.map(x => x.t)).size * (big ? 4 : 2), 'different neighbors');
    if (b.t === 'market' && A) add('coin', Math.floor(people(s) / 4), 'the fair'); if (b.t === 'market' && C) add('food', 3 * new Set(nb.map(x => x.t)).size, 'food hall');
    if (b.t === 'fishery') { const dirty = !clean; add('food', big ? 6 : 4, 'nets'); if (dirty) add('food', big ? -4 : -3, 'muddy river'); if (S === WINTER) add('food', 2, 'ice fishing'); if (A) add('food', 8, 'smokehouse'); if (C && !dirty) add('coin', 10, 'pearls'); }
    if (b.t === 'orchard') { add('food', big ? 4 : 2, 'fruit'); add('food', (treesBy(s, b) + nb.filter(x => x.form === 'garden').length) * (big ? 2 : 1), 'bees from next door'); if (S === AUTUMN) add('food', 3, 'harvest'); if (S === WINTER && !calm) add('food', -2, 'snow'); if (has(s, 'cider')) add('coin', 2, 'cider barrels'); }
    if (b.t === 'smithy') { add('wood', has(s, 'tools') ? -2 : -4, 'the forge burns wood'); add('coin', big ? 6 : 3, 'nails and hinges'); }
    if (b.t === 'herbalist') { const o2 = openBy(s, b), t = treesBy(s, b); add('food', 1, 'herb beds'); add('food', o2 * (big ? 2 : 1), 'open ground'); add('food', t * ((big ? 2 : 1) + (has(s, 'forage') ? 1 : 0)), 'forest floor'); if (S === WINTER && !calm && !C) add('food', -Math.min(2, o2), 'snow'); if (A) add('coin', 4 * nb.filter(isHome).length, 'healing'); if (C) add('food', 3 * t, 'mushroom cellar'); }
    if (b.t === 'quarry') { const k = cragsBy(b); add('stone', k * (big ? 2 : 1), k > 1 ? k + ' cliffs' : 'the cliff'); add('coin', k * ((big ? 4 : 2) + (has(s, 'crag') ? 1 : 0)), 'gravel'); if (A) add('stone', 3, 'masons'); if (C) add('coin', 12, 'gems'); }
    if (b.t === 'windmill') { const h = level(b.c, b.r); add('food', (big ? 5 : 3) + (has(s, 'wind') ? 2 : 0), 'millstones'); add('food', h * (big ? 4 : 3), h > 1 ? 'top of the hill' : 'hill wind'); add('food', -nb.length, 'buildings in the wind'); if (A) add('food', 3 * h, 'great sails'); if (C) add('wood', 10, 'the saw rig'); }
    if (b.t === 'springhouse') { add('coin', big ? 4 : 2, 'clean water'); if (C) add('coin', 5 * nb.filter(isHome).length, 'the bathhouse'); }
    if (b.t === 'weaver') { add('cloth', 1 + (has(s, 'bolt') ? 1 : 0), 'the loom'); add('cloth', nb.filter(x => x.t === 'farm' || x.form === 'garden').length, 'flax from next door'); if (big) add('cloth', 1, 'a second loom'); if (A) add('cloth', 3, 'great looms'); if (C) add('coin', 5 * nb.filter(x => isHome(x) || x.t === 'market').length, 'the dyers'); }
    if (pine && ['farm', 'orchard', 'herbalist'].includes(b.t)) { const drop = Math.max(0, ...springs.filter(m => Math.abs(b.c - m.c) <= reach(s, m)).map(m => (level(m.c, m.r) - level(b.c, b.r)) * (m.lvl > 1 ? 4 : 3))); add('food', drop, 'water from above'); }
    if (pine && isHome(b)) add('coin', level(b.c, b.r), 'the view');
    for (const x of [b, ...nb]) { const q = live.get(x.id); if (!q?.ok || q.g.town) continue; const { g } = q; if (x === b ? g.self : g.at === 'any' ? !done(b) && b.t !== 'hall' : g.at?.includes(b.t)) add(g.k, g.n * (q.pal ? 2 : 1), x === b ? g.name + ' the ' + g.job : g.name + ' next door'); }
    if (byLake(b)) { if (isHome(b)) add('coin', 4, 'lake view'); if (b.t === 'fishery') add('food', 8, 'lake fish'); if (b.t === 'tavern') add('coin', 6, 'lake terrace'); }
    { const k = { farm: 'food', orchard: 'food', fishery: 'food', woodcutter: 'wood', sawmill: 'wood' }[b.t], m = nb.filter(x => x.t === 'smithy'); if (k) for (const x of m) add(k, (x.lvl > 1 ? 4 : 3) + (x.craft === 'a' ? 3 : 0), 'good tools'); }
    if (b.t === 'farm' || b.form === 'garden') add('food', 4 * nb.filter(x => x.t === 'orchard' && x.craft === 'b').length, 'honey');
    if (hall(s) > 3 && CRAFTS[b.t] && nb.some(x => CRAFTS[x.t] && x.t !== b.t)) { const k = ['food', 'wood', 'coin'].sort((x, y) => o[y] - o[x])[0]; add(k, 1, 'the golden roof'); }
    { const k = ['food', 'wood', 'coin'].sort((x, y) => o[y] - o[x])[0]; if (o[k] > 0) { if (CRAFTS[b.t] && byCanal(b)) add(k, 4, 'canal boats'); if (n('green')) add(k, gp, 'village green'); if (Q.has(b.id)) add(k, 2, 'raider quarter'); } if (b.master && !isHome(b)) add(kindOf(b) || 'coin', kindOf(b) === 'stone' || kindOf(b) === 'cloth' ? 3 : 8, 'masterwork'); if (b.master && isHome(b)) add('coin', 4, 'masterwork'); if (fame && kindOf(b) === fame) add(fame, 3, 'known for ' + KNOWN[fame]); if (s.works > 3 && kindOf(b)) add(kindOf(b), 2, 'the county bell'); }
    if (!done(b)) { add('grow', 1, 'time'); if (S === SPRING) add('grow', 1, 'spring'); if (isHome(b)) { add('grow', Math.min(1, n('bakery')), 'warm bread'); add('grow', Math.min(1, n('tavern')), 'company'); } add('grow', Math.min(1, nb.filter(x => x.form === 'garden').length), 'garden house'); }
    if (plan?.each) plan.each(s, b, { o, add: (k, n) => { if (n > 0) add(k, n, plan.tag); else { const m = Math.min(-n, Math.max(0, o[k])); if (m) add(k, -m, plan.tag); } }, nb, wet, big });
  }
  return out;
}
// in winter the town shares a meal each day if the stores allow it. Nobody goes hungry if not: you just miss the bonus.
export const mealCost = s => season(s) === WINTER ? Math.ceil(people(s) / (has(s, 'hearth') ? 4 : 2)) : 0;
export const total = s => { // 2 wood and 1 coin always drift in, so you can never be stuck
  const t = { food: 0, wood: 2, coin: 1, stone: 0, cloth: 0, meal: 0 }; for (const o of rates(s).values()) for (const k of MAKES) t[k] += o[k];
  const m = mealCost(s); if (m && s.food + t.food >= m) { t.food -= m; t.meal = m; t.coin += s.b.filter(b => isHome(b) && !b.wait).length; } return t; };
export const done = b => TYPES[b.t].cost && (b.t === 'hall' ? b.lvl > 3 : ['runestone', 'green', 'grove'].includes(b.t) || b.form === 'long' ? true : isHome(b) ? !!b.form && b.lvl > 1 : b.lvl > 2);
// a finished building can go one step further, with goods that only the other valley makes
export const canMaster = (s, b) => s.linked && !b.wait && !b.master && (isHome(b) ? (b.form === 'row' || b.form === 'garden') && b.lvl > 1 : !!b.craft);
export const masterCost = s => { const n = s.b.filter(b => b.master).length; return { [NEEDS[s.map]]: 8 + 2 * n, food: 80 + 8 * n, wood: 50 + 5 * n, coin: 110 + 12 * n }; };
export const masterGain = b => isHome(b) ? `Home for ${GRAND[b.form].people + 4}, and pays 4 more coin.` : ({ stone: 'Cuts 3 more stone.', cloth: 'Weaves 3 more cloth.' })[kindOf(b)] || `Makes 8 more ${kindOf(b) || 'coin'}.`;
export function master(s, id) { const b = s.b.find(x => x.id === id), k = masterCost(s); if (!b || !canMaster(s, b) || s.jobs < 1 || !canPay(s, k)) return false; pay(s, k); s.jobs--; for (const q in k) b.paid[q] = (b.paid[q] || 0) + k[q]; b.master = true; if (!has(s, 'master2')) { discover(s, 'master2'); s.fresh = 'master2'; } noteBest(s); return true; }
export const need = b => isHome(b) ? (b.form ? GRAND_READY : HOME_READY) : b.lvl > 1 ? GRAND_READY : WORK_READY;
export const ready = b => !b.wait && !done(b) && b.t !== 'hall' && b.grow >= need(b);

export function cost(s, t) { const n = t === 'grove' ? s.planted * .6 : s.b.filter(b => b.t === t).length, c = {}; for (const [k, v] of Object.entries(TYPES[t].cost)) c[k] = Math.ceil(v * (1 + (t === 'cottage' ? .12 : .3) * (k === 'wood' ? .7 : 1) * n) * (t === 'grove' && has(s, 'grove') ? .5 : 1)); // wood climbs more slowly: it is what a big town runs short of
  if (c.wood && has(s, 'sawdust')) c.wood = Math.max(1, c.wood - 1); return c; }
const stage = b => isHome(b) ? (b.form ? b.lvl : 0) : b.lvl - 1;
export function growCost(s, b, form) { // first growth leans on food; the last one spends the wood and coin a big town piles up
  if (b.t === 'hall') return { ...HALL[b.lvl].cost };
  const st = stage(b), many = s.b.filter(x => x.t !== 'hall' && isHome(x) === isHome(b) && stage(x) > st).length, up = 1 + .22 * Math.min(20, many), upWood = (1 + .09 * Math.min(20, many)) * (st > 0 && has(s, 'mason') ? .75 : 1), w = TYPES[b.t].cost, c = {};
  const base = st > 0 ? (isHome(b) ? { food: 36, wood: 20, coin: 30 } : { food: 32, wood: 26, coin: 38 }) : isHome(b) ? HOMES[form].cost : { food: 5 + w.wood * .7, wood: w.wood * .9, coin: Math.max(4, w.coin || 0) * 1.2 };
  for (const k in base) c[k] = Math.ceil(base[k] * (k === 'wood' ? upWood : up)); if (isHome(b) && has(s, 'bread')) c.food = Math.max(1, c.food - 3); return c; }
export const canPay = (s, c) => Object.entries(c).every(([k, v]) => s[k] >= v);
const pay = (s, c) => { for (const k in c) s[k] -= c[k]; };

// '' when the spot is fine, otherwise why not
export function blocked(s, t, c, r, ignore) {
  if (!inside(c, r)) return 'Outside the valley'; if (TYPES[t].one && s.b.some(b => b.t === t && b.id !== ignore)) return `You already have a ${TYPES[t].name.toLowerCase()}`; if (isRiver(c, r)) return 'That is the river'; if (isCrag(c, r)) return isCliff(c, r) ? 'That is the cliff' : 'Solid rock';
  const o = at(s, c, r); if (o && o.id !== ignore) return 'Already built on'; const b = { c, r };
  if (t === 'grove' && s.trees.includes(c + ',' + r)) return 'Already a forest'; if (t === 'quarry' && !cragsBy(b)) return 'Needs a cliff beside it';
  if (t === 'woodcutter' && !treesBy(s, b)) return 'Needs forest beside it';
  if ((t === 'sawmill' || t === 'tannery' || t === 'fishery' || t === 'springhouse') && !waterRows(b).length) return 'Needs the river beside it';
  return '';
}
const clear = (s, c, r) => { const i = s.trees.indexOf(c + ',' + r); if (i >= 0) { s.trees.splice(i, 1); s.wood += 3; } };
export function build(s, t, c, r) {
  const k = cost(s, t); if (s.jobs < 1 || !unlocked(s, t) || blocked(s, t, c, r) || !canPay(s, k)) return null;
  pay(s, k); s.jobs--; clear(s, c, r); const b = { id: s.next++, t, c, r, wait: TYPES[t].days, lvl: 1, grow: 0, born: s.day, paid: k }; if (s.bank > 0 && t !== 'grove') { b.wait = 0; b.grow = 99; } if (t === 'grove') s.planted++; s.b.push(b); return b;
}
// one free move a day (two from Village on), and as many as you like on the first day of a season
export const movingDay = s => daysLeft(s) === SEASON_DAYS && s.day > 1, moves = s => (s.rank > 1 ? 2 : 1) + talents(s, 'move'), moveFree = s => s.day <= (s.freeTo || 0) || movingDay(s) || (s.moved || 0) < moves(s);
export function move(s, id, c, r) { const b = s.b.find(x => x.id === id), free = moveFree(s); if (!b || (!free && s.jobs < 1) || (b.c === c && b.r === r) || blocked(s, b.t, c, r, id)) return false; if (!free) s.jobs--; s.moved = (s.moved || 0) + 1; clear(s, c, r); b.c = c; b.r = r; b.born = s.day; return true; }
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
  pay(s, k); s.jobs--; for (const q in k) b.paid[q] = (b.paid[q] || 0) + k[q]; b.grow = s.bank > 0 ? 99 : 0;
  if (isHome(b) && !b.form) b.form = form; else { b.lvl++; if (b.lvl > 2 && CRAFTS[b.t]) b.craft = form; } noteBest(s); return true;
}
// river trade: swap what piles up for what runs short. 3 for 1, or 2 for 1 with a market; the boats only carry so much a day
export const tradeOpen = s => s.rank > 0, tradeRate = s => s.b.some(b => b.t === 'market' && !b.wait) ? 2 : 3, tradeCap = s => 10 + 10 * s.rank + talents(s, 'boats'), tradeLeft = s => tradeCap(s) - (s.traded || 0);
export function trade(s, from, to, n) { const c = n * tradeRate(s); if (!tradeOpen(s) || from === to || !(n > 0) || !['food', 'wood', 'coin'].includes(from) || !['food', 'wood', 'coin'].includes(to) || n > tradeLeft(s) || s[from] < c) return false; s[from] -= c; s[to] += n; s.traded = (s.traded || 0) + n; return true; }
// what one choice would really add in this exact spot, so a specialty is never picked blind
export function preview(s, id, form) { const q = structuredClone(s), b = q.b.find(x => x.id === id), A = total(s); if (isHome(b) && !b.form) b.form = form; else { b.lvl++; if (b.lvl > 2 && CRAFTS[b.t]) b.craft = form; } const B = total(q); return Object.fromEntries(MAKES.map(k => [k, B[k] - A[k]]).filter(x => x[1])); }
export const other = b => b.craft === 'a' ? 'b' : 'a';
export function retrain(s, id) { const b = s.b.find(x => x.id === id); if (!b?.craft || s.jobs < 1) return false; s.jobs--; b.craft = other(b); return true; }
export const canStyle = b => !b.wait && (b.form === 'row' || b.form === 'garden' || (b.lvl > 1 && ['tavern', 'watchtower', 'market', 'bakery'].includes(b.t)));
// painting is free. spread paints every touching building that can take the colours, or back again
export function restyle(s, id, spread) { const b = s.b.find(x => x.id === id); if (!b || !s.gifts.includes('style') || !canStyle(b)) return 0; const to = b.style ? 0 : 1, g = [b], seen = new Set([id]);
  if (spread) for (const x of g) for (const n of near(s, x)) if (!seen.has(n.id) && canStyle(n) && !!n.style !== !!to) { seen.add(n.id); g.push(n); } for (const x of g) x.style = to; return g.length; }
// buildings lifted out of the way of a great work wait here, unchanged, until you put them somewhere: free, and no job
export function unpack(s, id, c, r) { const i = s.yard.findIndex(b => b.id === id), b = s.yard[i]; if (!b || blocked(s, b.t, c, r)) return false; s.yard.splice(i, 1); clear(s, c, r); Object.assign(b, { c, r, born: s.day }); s.b.push(b); return true; }
export function lift(s, spots) { for (const b of s.b.filter(b => spots(b.c, b.r))) { s.b.splice(s.b.indexOf(b), 1); s.yard.push(b); } s.trees = s.trees.filter(k => !spots(...k.split(',').map(Number))); }
// taking something down gives everything back; it costs no job
export function remove(s, id) { const b = s.b.find(x => x.id === id); if (!b) return false; s.b.splice(s.b.indexOf(b), 1); if (b.t === 'grove') s.planted--; evict(s, b); for (const k in b.paid) s[k] += b.paid[k]; return true; }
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
  green: s => s.b.some(b => b.t === 'green' && !b.wait && near(s, b).length > 2),
  grove: s => s.planted > 0 && s.b.every(b => b.t !== 'grove' || !b.wait),
  renown: s => !!renown(s).k,
  quarter: s => quarter(s).size > 0,
  forage: s => s.b.some(b => b.t === 'herbalist' && !b.wait && openBy(s, b) > 1 && treesBy(s, b)),
  crag: s => s.b.some(b => b.t === 'quarry' && !b.wait && cragsBy(b) > 1),
  wind: s => s.b.some(b => b.t === 'windmill' && !b.wait && level(b.c, b.r) > 1 && !near(s, b).length),
  runoff: s => s.b.some(b => b.t === 'springhouse' && !b.wait && watered(s, b).length),
  porch: s => guestCount(s) > 0,
  pals: s => [...living(s).values()].some(q => q.pal),
  known: s => guestCount(s) > 9,
  bolt: s => s.b.some(b => b.t === 'weaver' && !b.wait && near(s, b).some(n => n.t === 'farm')),
  mason: s => s.b.some(b => b.t === 'quarry' && b.lvl > 1),
  garden: s => s.b.some(b => b.form === 'garden' && near(s, b).length > 1),
  bark: s => s.b.some(b => b.t === 'tannery' && !b.wait && near(s, b).some(n => n.t === 'woodcutter' || n.t === 'farm')),
  thaw: s => season(s) === SPRING && CHECK.logrun(s),
  drought: (s, x) => season(s) === SUMMER && s.b.filter(b => b.t === 'farm' && !b.wait && waterRows(b).some(r => !x.murk.has(r))).length > 1,
  harvest: s => season(s) === AUTUMN && s.b.some(b => b.t === 'bakery' && !b.wait && near(s, b).filter(n => n.t === 'farm').length > 1),
  hearth: s => season(s) === WINTER && s.b.some(b => isHome(b) && !b.wait && near(s, b).some(n => n.t === 'bakery' || n.t === 'tavern')),
  watch: s => s.b.some(b => b.t === 'watchtower' && !b.wait && near(s, b).some(n => n.t === 'bakery')),
};

// ---------- one optional goal per season: always a little better than what the town does now, and nothing is lost by ignoring it ----------
const homesBy = (s, f) => s.b.filter(b => isHome(b) && !b.wait && near(s, b).some(f)).length;
export const GOALS = [
  [{ id: 'blossom', name: 'Blossom walk', text: n => `Have ${n} homes beside a garden house, orchard or green.`, count: s => homesBy(s, x => x.form === 'garden' || x.t === 'orchard' || x.t === 'green'), min: 3 },
   { id: 'drive', name: 'The log drive', text: n => `Have ${n} woodcutters floating logs to a sawmill.`, count: s => s.b.filter(m => m.t === 'sawmill' && !m.wait).reduce((k, m) => k + logSources(s, m).length, 0), min: 2, max: 7, when: s => unlocked(s, 'sawmill') }],
  [{ id: 'feast', name: 'River feast', text: n => `Have ${n} farms or fisheries on clean water.`, count: s => { const m = murkyRows(s); return s.b.filter(b => (b.t === 'farm' || b.t === 'fishery') && !b.wait && waterRows(b).some(r => !m.has(r))).length; }, min: 3 },
   { id: 'regatta', name: 'The regatta', text: n => `Have ${n} homes beside riverside taverns.`, count: s => homesBy(s, x => x.t === 'tavern' && waterRows(x).length), min: 3, when: s => unlocked(s, 'tavern') }],
  [{ id: 'table', name: 'The long table', text: n => `Have ${n} farms or orchards beside a bakery or tavern.`, count: s => s.b.filter(b => (b.t === 'farm' || b.t === 'orchard') && !b.wait && near(s, b).some(x => x.t === 'bakery' || x.t === 'tavern')).length, min: 3 },
   { id: 'woodpile', name: 'The great woodpile', text: n => `Make ${n} wood in one day.`, count: s => total(s).wood, step: c => Math.ceil(c * .2) + 3, min: 12 }],
  [{ id: 'hearths', name: 'Warm hearths', text: n => `Have ${n} homes beside a bakery or tavern.`, count: s => homesBy(s, x => x.t === 'bakery' || x.t === 'tavern'), min: 3 },
   { id: 'snug', name: 'Snug fields', text: n => `Have ${n} farms beside a home or bakery, out of the snow.`, count: s => s.b.filter(b => b.t === 'farm' && !b.wait && near(s, b).some(x => isHome(x) || x.t === 'bakery')).length, min: 3 }],
];
// Pinewood has two goals of its own, which take turns with the seasons'
const PGOALS = [
  { id: 'hosts', name: 'Open doors for guests', text: n => `Have ${n} guests living in Pinewood.`, count: s => guestCount(s), min: 2, max: 24, when: s => guestCount(s) < CAST.length - 1 },
  { id: 'wishes', name: 'Wishes granted', text: n => `Have ${n} guests who have everything they wished for.`, count: s => [...living(s).values()].filter(q => q.ok).length, min: 2, max: 24, step: () => 1, when: s => guestCount(s) > 1 },
];
export const goalOf = s => s.goal && [...GOALS.flat(), ...PGOALS].find(g => g.id === s.goal.id), goalCount = s => goalOf(s).count(s), goalPrize = s => ({ wood: 25 + 20 * s.rank });
export function newGoal(s) { const n = Math.floor((s.day - 1) / SEASON_DAYS), own = s.map === 'pine' && n % 3 ? PGOALS.filter(g => g.when(s)) : [], L = own.length ? own : GOALS[season(s)].filter(g => !g.when || g.when(s)), g = L[(own.length ? n : Math.floor(n / 4)) % L.length], c = g.count(s); s.goal = { id: g.id, n: Math.max(g.min, Math.min(Math.max(g.max || 14, c + 1), c + (g.step ? g.step(c) : 2))), done: false }; }

// ---------- season plans: one choice of three each season. Every one gives something and costs something, and none can fail ----------
const work = b => !!CRAFTS[b.t], main = o => MAKES.slice(0, 3).sort((x, y) => o[y] - o[x])[0], bump = (q, n) => { const k = main(q.o); if (q.o[k] > 0) q.add(k, n); };
export const PLANS = [
  { id: 'timber', kind: 'make', name: 'Timber season', tag: 'timber season', up: 'Each woodcutter, sawmill and windmill also makes 4 wood', down: 'Homes stop growing', each: (s, b, q) => { if (['woodcutter', 'sawmill', 'windmill'].includes(b.t)) q.add('wood', 4); if (isHome(b)) q.add('grow', -9); } },
  { id: 'larder', kind: 'make', name: 'Full larders', tag: 'full larders', up: 'Everything that makes food makes 3 more', down: 'Taverns, bakeries and markets earn 4 less coin', each: (s, b, q) => { if (['farm', 'orchard', 'fishery', 'herbalist', 'windmill'].includes(b.t)) q.add('food', 3); if (['tavern', 'bakery', 'market'].includes(b.t)) q.add('coin', -4); } },
  { id: 'fair', kind: 'make', name: 'Fair season', tag: 'fair season', up: 'Homes pay 2 more coin, taverns 4 more', down: 'Farms and orchards make 2 less food', each: (s, b, q) => { if (isHome(b)) q.add('coin', 2); if (b.t === 'tavern') q.add('coin', 4); if (b.t === 'farm' || b.t === 'orchard') q.add('food', -2); } },
  { id: 'build', kind: 'pace', name: 'Building season', tag: 'building season', up: '2 more jobs every day', down: 'Every workplace makes 1 less', each: (s, b, q) => { if (work(b)) bump(q, -1); } },
  { id: 'doors', kind: 'pace', name: 'Open doors', tag: 'open doors', up: 'Every building grows 2 faster', down: 'Every home eats 1 food', each: (s, b, q) => { if (!done(b)) q.add('grow', 2); if (isHome(b)) q.o.food--, q.o.why.push(['food', -1, 'open doors']); } },
  { id: 'loom', kind: 'pace', name: 'Goods for the valley', tag: 'goods season', up: 'Each quarry and weaver makes 3 more stone or cloth', down: 'Specialties make 2 less', when: s => s.linked, each: (s, b, q) => { if (b.t === 'quarry') q.add('stone', 3); if (b.t === 'weaver') q.add('cloth', 3); if (['food', 'wood', 'coin'].includes(kindOf(b))) q.add(kindOf(b), -2); } },
  { id: 'river', kind: 'place', name: 'River season', tag: 'river season', up: 'Every workplace beside the water makes 4 more', down: 'Every other workplace makes 1 less', each: (s, b, q) => { if (work(b)) bump(q, q.wet.length ? 4 : -1); } },
  { id: 'close', kind: 'place', name: 'Close neighbors', tag: 'close neighbors', up: 'Workplaces touching 3 or more buildings make 4 more', down: 'Every other workplace makes 1 less', each: (s, b, q) => { if (work(b)) bump(q, q.nb.length > 2 ? 4 : -1); } },
  { id: 'air', kind: 'place', name: 'Fresh air', tag: 'fresh air', up: 'Workplaces beside a forest or open ground make 4 more', down: 'Every other workplace makes 1 less', each: (s, b, q) => { if (work(b)) bump(q, treesBy(s, b) || openBy(s, b) ? 4 : -1); } },
  { id: 'mixed', kind: 'place', name: 'Mixed streets', tag: 'mixed streets', up: 'Workplaces touching both a home and another kind of workplace make 4 more', down: 'Every other workplace makes 1 less', each: (s, b, q) => { if (work(b)) bump(q, q.nb.some(isHome) && q.nb.some(x => work(x) && x.t !== b.t) ? 4 : -1); } },
];
export const planOf = s => PLANS.find(p => p.id === s.plan);
export function offerPlans(s) { const n = Math.floor((s.day - 1) / SEASON_DAYS); s.plan = null; s.offer = ['make', 'pace', 'place'].map((k, i) => { const L = PLANS.filter(p => p.kind === k && (!p.when || p.when(s))); return L[(n + i + (s.map === 'pine' ? 1 : 0)) % L.length].id; }); }
export function pickPlan(s, id) { if (!s.offer?.includes(id) || s.plan) return false; s.plan = id; if (id === 'build') s.jobs += 2; return true; }
export const planGain = (s, id) => { const A = total({ ...s, plan: null, food: 1e6 }), B = total({ ...s, plan: id, food: 1e6 }); return Object.fromEntries(MAKES.map(k => [k, B[k] - A[k]]).filter(x => x[1])); };

// ends the day; returns what happened so the screen can show it
export function endDay(s, idle) {
  const ev = { made: [], opened: [], grew: [], found: [], find: null, rank: null, unlocked: [], album: false, season: null, meal: 0, raid: '', goal: null }, was = Object.keys(TYPES).filter(t => unlocked(s, t));
  for (const b of s.b) if (b.wait && !--b.wait) ev.opened.push(b.id);
  const R = rates(s), t = total(s), S = season(s); ev.meal = t.meal;
  for (const b of s.b) { const o = R.get(b.id); if (ev.opened.includes(b.id)) b.born = s.day; const bloomed = b.grow >= BLOOM; b.grow += o.grow; if (isHome(b) && !b.form && !bloomed && b.grow >= BLOOM) ev.grew.push(b.id); if (MAKES.some(k => o[k])) ev.made.push({ id: b.id, food: o.food, wood: o.wood, coin: o.coin, stone: o.stone, cloth: o.cloth }); }
  ev.goods = s.linked ? t[MADE[s.map]] : 0;
  for (const k of RES) s[k] = Math.max(0, s[k] + t[k]);
  const x = { murk: murkyRows(s) };
  for (const f of FINDS) if (!has(s, f.id) && CHECK[f.id]?.(s, x)) { discover(s, f.id); ev.found.push(f.id); }
  if (s.goal && !s.goal.done && goalCount(s) >= s.goal.n) { const prize = goalPrize(s); s.goal.done = true; s.ribbons += s.works > 1 ? 2 : 1; for (const k in prize) s[k] += prize[k]; ev.goal = { name: goalOf(s).name, prize, ribbons: s.ribbons }; }
  for (const id of ev.opened) { const b = s.b.find(x => x.id === id); if (b?.t === 'grove') { s.b.splice(s.b.indexOf(b), 1); s.trees.push(b.c + ',' + b.r); } } // a planted grove is simply a forest from now on
  if (s.map === 'pine' && !s.known.includes('herbalist') && s.b.some(b => b.t === 'herbalist' && b.lvl > 1)) { s.known.push('herbalist'); ev.learned = 'herbalist'; }
  if (s.bank) s.bank = Math.min(s.bank, s.jobs); s.day++; s.moved = 0; s.traded = 0; s.jobs = jobsPerDay(s) + (s.bank || 0); noteBest(s);
  const towers = s.b.filter(b => b.t === 'watchtower' && !b.wait);
  if ((towers.length || hall(s) || s.day % 2) && s.finds.length < 3) { const h = (s.day * 7919) % 101, rows = [1, 3, 5, 7, 9, 11, 2, 6, 10].filter(r => !isCliff(RIVER[r], r) && !s.finds.some(f => f.r === r));
    ev.find = { id: s.day, r: rows[h % rows.length], k: RES[h % 3], n: 3 + h % 3 + (has(s, 'welcome') ? 2 : 0) + talents(s, 'find') + Math.max(0, ...towers.map(b => watchPower(s, b) + (b.craft === 'b' ? 6 : 0))), look: ['find_barrel', 'find_crate', 'find_chest'][h % 3] }; s.finds.push(ev.find); }
  while (s.rank + 1 < RANKS.length && (s.map === 'pine' ? guestCount(s) : s.best) >= rankAt(s, s.rank + 1)) { ev.rank = ++s.rank; const g = RANK_GIFTS[s.rank].gift; for (const k in g) s[k] += g[k]; s.jobs = jobsPerDay(s) + (s.bank || 0); }
  ev.unlocked = Object.keys(TYPES).filter(t => unlocked(s, t) && !was.includes(t)); if (season(s) !== S) { ev.season = season(s); ev.album = true; if (s.rank) { newGoal(s); if (s.rank > 1) offerPlans(s); } s.jobs = jobsPerDay(s) + (s.bank || 0); }
  if (s.map === 'pine' && !idle) { ev.left = pass(s); ev.guest = arrive(s); } // nobody comes or goes while the mayor is away
  if (s.raid && s.day >= s.raid.day) { if (s.raid.plan === 'pass') { endRaid(s); ev.raid = 'passed'; } else { s.raid.here = true; ev.raid = 'here'; } }
  else if (!s.raid && s.rank && s.map !== 'pine' && s.day >= s.nextRaid && season({ day: s.day + NOTICE }) !== WINTER) { s.raid = { day: s.day + NOTICE, plan: 'ready', crew: s.raids > 2 ? CREWS[s.raids % CREWS.length].id : null }; ev.raid = 'spotted'; }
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
// after the first few visits every crew has a temper of its own, so the best answer keeps changing
export const CREWS = [
  { id: 'hungry', name: 'A hungry crew', text: 'Supper counts half again as much. Guards count half.', up: 'friend', down: 'fight' },
  { id: 'proud',  name: 'A proud crew',  text: 'Guards count half again as much. Logs count half.',    up: 'fight',  down: 'block' },
  { id: 'heavy',  name: 'Heavy boats',   text: 'Logs count half again as much. Supper counts half.',   up: 'block',  down: 'friend' },
];
export const crewOf = s => CREWS.find(c => c.id === s.raid?.crew);
export function raidPower(s) {
  const p = { fight: 0, block: 0, friend: 0 };
  for (const b of s.b) if (!b.wait) {
    if (b.t === 'watchtower') p.fight += watchPower(s, b);
    if (b.t === 'sawmill') p.block += (b.lvl > 1 ? 2 : 1) + (b.craft === 'a' ? 3 : 0) + 2 * logSources(s, b).length;
    if (b.t === 'tavern' && waterRows(b).length) p.friend += (b.lvl > 1 ? 3 : 2) + (b.craft === 'a' ? 3 : 0) + near(s, b).reduce((k, n) => k + (isHome(n) ? kin(n) : n.t === 'bakery' ? 1 : 0), 0);
  }
  const q = Math.floor(quarter(s).size / 2), c = crewOf(s); for (const k in p) p[k] += q; if (c) { p[c.up] = Math.floor(p[c.up] * 1.5); p[c.down] = Math.ceil(p[c.down] / 2); }
  return p;
}
export const raidNeed = (s, plan = s.raid?.plan) => 4 + s.wins + (plan === 'dare' ? 4 : 0);
export const raidPrize = (s, way, ok, plan = s.raid?.plan) => { const n = Math.ceil((12 + 4 * s.wins) * (plan === 'dare' ? 2 : 1) * (ok ? 1 : .35)), k = WAYS[way].pays; return Object.fromEntries(k.map(q => [q, Math.ceil(n / k.length)])); };
// what a won dare brings, in order: things from the raiders' own culture
export const DARES = [['market', 'Market', 'A new building. The raiders know every trader on the river.'], ['long', 'Longhouse', 'A third choice when a cottage grows: home for 8 at once, but the clan eats 2 food a day.'], ['style', 'Raider craft', 'Homes, bakeries, taverns, towers and markets can wear raider colors, for free. Four that touch become a raider quarter: each makes 2 more, and the quarter helps with every raid.'], ['runestone', 'Runestone', 'A new building. Everything beside it ignores the bad side of the season.']];
export const nextDare = s => DARES.find(d => !s.gifts.includes(d[0]));
export const planRaid = (s, plan) => { if (s.raid && !s.raid.here) s.raid.plan = plan; };
const endRaid = s => { s.raid = null; s.raids++; s.nextRaid = s.day + (nextDare(s) ? 3 : 10); };
export function meetRaid(s, way) { // nothing is ever taken: falling short pays less and says what would have helped
  if (!s.raid?.here || !WAYS[way]) return null; const have = raidPower(s)[way], need = raidNeed(s), ok = have >= need, dare = s.raid.plan === 'dare', prize = raidPrize(s, way, ok), out = { way, ok, have, need, prize, found: null, gift: null };
  for (const k in prize) s[k] += prize[k]; if (ok) { s.wins++; if (!has(s, WAYS[way].find)) discover(s, out.found = WAYS[way].find); if (dare && (out.gift = nextDare(s) || null)) s.gifts.push(out.gift[0]); else if (dare) { s.friends++; out.friend = true; } } endRaid(s); return out;
}

// ---------- caravans: what a town can send to another valley each day ----------
export const cargo = s => { const n = 10 + 5 * s.rank + (s.rank > 4 ? 10 : 0) + 3 * s.friends + (has(s, 'caravan') ? 5 : 0) + talents(s, 'cargo'); return Math.round(n * (s.works > 0 ? 2 : 1) * (s.send && renown(s).k === s.send ? 1.5 : 1)); };
export { discover };
