// Pure logic: step(state, action) -> state. One versioned JSON object.
import { freshGuide, guideMigrate, guideNote } from './guidance.js';
export const VERSION = 29;
export const RADIUS = 3;
const MAP = { // rows r=-3..3; m meadow, f forest, r rock, p plain
  '-3': [0, 'ffrr'], '-2': [-1, 'ffmmr'], '-1': [-2, 'fmmpfr'], '0': [-3, 'rfmpmff'],
  '1': [-3, 'rmmpff'], '2': [-3, 'mmpfr'], '3': [-3, 'mmff'] };
const TERRAIN = { m: 'meadow', f: 'forest', r: 'rock', p: 'plain' };
export const RES_OF = { meadow: 'grain', forest: 'timber', rock: 'stone' };
export const BUILDINGS = {
  farm: { on: 'meadow', cost: { timber: 5 }, label: 'FARM' },
  lumber: { on: 'forest', cost: { timber: 8 }, label: 'LUMBER CAMP' },
  quarry: { on: 'rock', cost: { timber: 10 }, label: 'QUARRY' },
  house: { on: 'plain', cost: { timber: 10, stone: 5 }, label: 'HOUSE' },
  mill: { on: 'plain', cost: { timber: 15, stone: 10 }, label: 'MILL' },
};
export const COSTS = Object.fromEntries(Object.entries(BUILDINGS).map(([k, b]) => [k, b.cost]));
export const HALL = {
  1: { cap: 3, storage: 50, radius: 1, cost: null },
  2: { cap: 5, storage: 100, radius: 2, cost: { timber: 30, stone: 20, grain: 20 } },
  3: { cap: 7, storage: 200, radius: 3, cost: { timber: 60, stone: 50, grain: 40 } } };
export const WALK = 0.8, PRE = 0.25, UPKEEP = 30, CLEAR_T = 6, CLEAR_PAY = 5, RAZE_T = 3, REGROW_T = 75;

// P2 export: charter relief panels in the south rim (open at Hall L2), a refinery on its own hex turns raw stock into goods.
export const SITE = { q: -2, r: -1 }; // the refinery's hex: reserved, never built on
export const CHARTERS = {
  granary: { res: 'grain', good: 'bread', need: 2, label: 'GRANARY' },
  timberwright: { res: 'timber', good: 'joinery', need: 3, label: 'TIMBERWRIGHT' },
  mason: { res: 'stone', good: 'dressed stone', need: 3, label: 'MASON' },
  smith: { res: 'ore', good: 'tools', need: 3, label: 'SMITH' } }; // P6a M2: ore from the mines below feeds a fourth charter
export const CARVE_T = 30, RECARVE_T = 60, CHARTER_BONUS = 0.25, REFINE_T = 4, GOODS_CAP = 20;
const freshExport = () => ({ charter: { kind: null, carving: null }, refinery: { on: false, good: null, prog: 0, goods: 0, made: 0 } });
// P2 M2: two cultures on their own plinths; carts carry stock out and payment back; Waystations add carts (max 3).
export const CULTURES = { river: { label: 'RIVER', pays: ['grain', 'timber'] }, hills: { label: 'HILLS', pays: ['stone'] }, salt: { label: 'SALT', pays: ['grain', 'timber', 'stone'] }, isle: { label: 'ISLE FOLK', pays: ['pearls'] } };
export const BASE_CULTURES = ['river', 'hills'];
export const CART_CAP = 10, CART_T = 12, MAX_CARTS = 3, WAYSTATION = { timber: 12, stone: 6 }, ROUTE_KEEP = 200;
export const CARGOS = ['grain', 'timber', 'stone', 'goods', 'ore'], ORDER_CARGOS = ['grain', 'timber', 'stone', 'goods'];
const TRACK = { grain: 'food', timber: 'wood', stone: 'stone', ore: 'metal' };
// P2 M3: prices (multiplier per cargo, floor 40%, +10%/min), envoy orders (every 60s, lapse after 3 min), drift tracks (stages at 25/50/100, -1/min)
export const PRICE_CUT = 0.1, PRICE_FLOOR = 0.4, PRICE_REC = 0.1 / 60, ORDER_EVERY = 60, ORDER_LIFE = 180, ORDER_BONUS = 0.5, ORDER_DONE_T = 2.5, DRIFT_AT = [25, 50, 100], DRIFT_DECAY = 1 / 60;
export const STAGES = { food: ['orchards', 'bakeries', 'market town'], wood: ['carpenters', 'shipwrights'], stone: ['towers', 'walls'], metal: ['smithies', 'foundries'] };
export const priceOf = (cu, cargo) => (cu && cu.price && cu.price[cargo] != null) ? cu.price[cargo] : 1;
export const unitValue = (cargo, n) => n * (cargo === 'goods' ? 3 : cargo === 'ore' ? 2 : 1);
export const payMult = cu => { const k = stanceOf(cu); return (k === 'teach' || k === 'garrison') ? 0 : (k === 'patron' || k === 'spy') ? PATRON_PAY : 1; }; // Teach pays nothing; Spy and Patron pay half
export const payAmt = (cu, cargo, n, pm) => payMult(cu) === 0 ? 0 : Math.max(1, Math.round(unitValue(cargo, n) * pm * payMult(cu)));
export const payFor = (s, cid, cargo, n) => { const cu = s.cultures.find(c => c.id === cid); return payAmt(cu, cargo, n, priceOf(cu, cargo)); };
// P4a stances: each culture holds one stance after the first fold. Changing it is a Reform (60s, nothing lost). M1 plays Trade and Patron.
export const STANCES = ['trade', 'teach', 'spy', 'patron', 'garrison'], STANCE_LIVE = ['trade', 'teach', 'spy', 'patron', 'garrison'], STANCE_REFORM_T = 60, PATRON_PAY = 0.5, PATRON_DRIFT = 2, PERK_AT = { food: 'market', wood: 'shipwrights', stone: 'walls' };
export const PERKS = { market: { label: 'MARKET TOWN', note: 'orders +25%' }, shipwrights: { label: 'SHIPWRIGHTS', note: 'carts 2s faster' }, walls: { label: 'WALLS', note: 'garrison +2' } };
export const stanceOf = cu => (cu && cu.stance) || 'trade';
export const hasPerk = (cu, p) => !!cu && !!cu.perks && cu.perks.includes(p);
// P4a M3 Garrison: food (grain, bread) delivered in the last 5 minutes sets strength, 1 per 10 units, max 10; the walls perk adds 2.
export const GARRISON_WINDOW = 300, GARRISON_PER = 10, GARRISON_MAX = 10;
export const garrisonOf = (s, cu) => Math.max(0, Math.min(GARRISON_MAX, Math.floor((cu.fed || []).reduce((a, f) => a + (s.time - f.t < GARRISON_WINDOW ? f.n : 0), 0) / GARRISON_PER)) - 2 * (cu.dents || []).filter(t => s.time - t < GARRISON_WINDOW).length) + (hasPerk(cu, 'walls') ? 2 : 0); // a lost fight dents the garrison by 2 for 5 min
// P4a M2 Teach: every 30 value delivered earns a blueprint; blueprints buy upgrades from the home charter's list (+ Surveyor). Spy: foresight, and every 5th cart steals a blueprint.
export const BP_EVERY = 30, SPY_EVERY = 5, FORESIGHT = 2;
export const UPGRADES = {
  seeddrill: { charter: 'granary', label: 'SEED DRILL', note: '+15% GRAIN', cost: 2 }, twinovens: { charter: 'granary', label: 'TWIN OVENS', note: 'REFINE 3s', cost: 2 }, vaults: { charter: 'granary', label: 'VAULTS', note: '+50 STORAGE', cost: 2 },
  wheelwright: { charter: 'timberwright', label: 'WHEELWRIGHT', note: 'CARTS 9s', cost: 2 }, sawmill: { charter: 'timberwright', label: 'SAW-MILL', note: '+15% TIMBER', cost: 2 }, scaffolds: { charter: 'timberwright', label: 'SCAFFOLDS', note: 'BUILDS 2x FASTER', cost: 2 },
  winch: { charter: 'mason', label: 'WINCH', note: '+15% STONE', cost: 2 }, paving: { charter: 'mason', label: 'PAVING', note: 'ROADS START AT 2', cost: 2 }, cuttingyard: { charter: 'mason', label: 'CUTTING YARD', note: 'REFINE 3s', cost: 2 },
  bellows: { charter: 'smith', label: 'BELLOWS', note: 'REFINE 3s', cost: 2 }, lamps: { charter: 'smith', label: 'LAMPS', note: 'TUNNELS 2x FASTER', cost: 2 }, rails: { charter: 'smith', label: 'RAILS', note: '+1 CART', cost: 2 },
  surveyor: { charter: null, label: 'SURVEYOR', note: '+1 SETTLEMENT', cost: 3 } };
export const STEAL = { river: { id: 'watermill', label: 'WATER MILL', note: '+1 CART' }, hills: { id: 'terraces', label: 'TERRACES', note: '+10% ROCK, MEADOW' } };
export const hasUp = (s, id) => !!s.upgrades && s.upgrades.includes(id);
export const hasStolen = (s, id) => !!s.cultures && s.cultures.some(c => c.stolen && c.stolen.includes(id));
export const maxCarts = s => MAX_CARTS + (hasStolen(s, 'watermill') ? 1 : 0) + (hasUp(s, 'rails') ? 1 : 0);
export const refineT = s => hasUp(s, 'twinovens') || hasUp(s, 'cuttingyard') || hasUp(s, 'bellows') ? 3 : REFINE_T;
export const homeCharter = s => { const h = s.active === 0 ? s : (s.settlements || [])[0]; return (h && h.charter && h.charter.kind) || null; };
export const upgradeList = s => { const k = homeCharter(s) || 'granary'; return [...Object.keys(UPGRADES).filter(id => UPGRADES[id].charter === k), 'surveyor']; };
export const canBuyUp = (s, id) => { const u = UPGRADES[id]; return !!u && !hasUp(s, id) && (s.blueprints || 0) >= u.cost && (id === 'surveyor' || u.charter === homeCharter(s)); };
export const cartT = (s, cid) => Math.round(((hasUp(s, 'wheelwright') ? 9 : CART_T) - (hasPerk(s.cultures.find(c => c.id === cid), 'shipwrights') ? 2 : 0)) * (wperk(s, 'span') ? .8 : 1) * 100) / 100;
export const canStance = (s, cid, to) => { const cu = s.cultures.find(c => c.id === cid); return !!s.folded && !!cu && STANCE_LIVE.includes(to) && !((cid === 'salt' || cid === 'isle') && to === 'garrison') && stanceOf(cu) !== to && !cu.reform; };
export const stageOf = (track, v) => Math.min(STAGES[track].length, DRIFT_AT.filter(a => v >= a).length);
const genOrder = s => { const opts = ORDER_CARGOS; return { cargo: opts[Math.floor(nextRng(s) * opts.length)], qty: 5 + Math.floor(nextRng(s) * 11) }; };
const nextRng = s => { s.rng = (s.rng * 16807) % 2147483647; return s.rng / 2147483647; };
const mkCulture = id => ({ id, fed: [], garrison: 0, stance: 'trade', reform: null, perks: [], stolen: [], queue: [], tracks: { food: 0, wood: 0, stone: 0, metal: 0 }, stages: { food: 0, wood: 0, stone: 0, metal: 0 }, stage: 0, price: {}, order: null, ot: 0, bow: null });
const mkCart = id => ({ id, to: null, cargo: null, qty: 0, t: 0, ph: 'idle', pay: null });
const freshTrade = () => ({ blueprints: 0, upgrades: [], teachAcc: 0, spyCount: 0, carts: [mkCart(0)], routes: [], rng: 48271, cultures: BASE_CULTURES.map(mkCulture) });
const isSite = h => h.q === SITE.q && h.r === SITE.r;
const makeSite = h => { h.terrain = 'plain'; h.site = true; h.building = null; h.level = 0; for (const k of ['clear', 'razing', 'regrow', 'builtAt']) delete h[k]; };

// P5 Relics (M1 expeditions): from the yard on the region's north rim a provisioned cart explores a bearing; each 10 food is a leg (2 min, play time only) that charts a hex and brings one sealed crate (a shard).
export const LEG_T = 120, MAX_LEGS = 4, LEG_FOOD = 10, EXP_GOODS = 10, TIER_NAMES = ['COMMON', 'UNCOMMON', 'RARE', 'STORIED'], DUST_OF = [1, 2, 4, 8], BEARINGS = ['N', 'NE', 'SE', 'S', 'SW', 'NW'];
export const RELICS = [['basalt', 'BASALT PLINTH', 0], ['linen', 'LINEN GARB', 0], ['oakcart', 'OAK CART', 0], ['marble', 'MARBLE PLINTH', 1], ['dyer', "DYER'S GARB", 1], ['paintcart', 'PAINTED CART', 1], ['moss', 'MOSS HEXES', 1],
  ['jade', 'JADE DRUM INLAY', 2], ['lantern', 'LANTERN DUSK', 2], ['gilded', 'GILDED TITLE', 3], ['nightsky', 'STAR GALLERY', 3], ['ancient', 'ANCIENT CART', 3]].map(([id, label, tier]) => ({ id, label, tier }));
export const freshRelics = () => ({ expedition: { bearing: 0, legs: 1, prov: { food: 0, goods: 0 }, t: 0, phase: 'idle', finds: [] }, charts: [], relics: { shards: {}, dust: 0, done: [], worn: {} }, digs: [] });
// what a set-out of `legs` legs would spend: grain first, then bread (counts 2, granary charter only); goods from the region store, then the refinery
export function provPlan(s, legs) {
  const need = legs * LEG_FOOD, rf = s.refinery, rfGoods = rf && rf.on ? rf.goods : 0, sg = Math.min((s.region.store.goods || 0), EXP_GOODS), rg = EXP_GOODS - sg;
  const goodsOk = rg <= rfGoods, breadAvail = s.charter.kind === 'granary' ? Math.max(0, rfGoods - rg) : 0, grain = Math.min(s.stock.grain, need), rem = need - grain, bread = Math.ceil(rem / 2);
  return { need, grain, bread, sg, rg, foodOk: bread <= breadAvail, goodsOk, ok: goodsOk && bread <= breadAvail };
}
export const canSetOut = (s, legs = s.expedition.legs) => !!s.folded && s.scale === 'region' && s.active === 0 && s.expedition.phase === 'idle' && provPlan(s, legs).ok;
export const expLeg = ex => ex.phase === 'away' ? Math.min(ex.legs, Math.floor(ex.t / LEG_T) + 1) : 0;
function expTick(s, dt) {
  const ex = s.expedition; if (!ex || ex.phase !== 'away') return;
  ex.t += dt; const done = Math.min(ex.legs, Math.floor(ex.t / LEG_T));
  for (let i = 1; i <= done; i++) if (!s.charts.some(c => c.b === ex.bearing && c.l === i)) s.charts.push({ b: ex.bearing, l: i });
  if (ex.t >= ex.legs * LEG_T) { ex.phase = 'idle'; ex.t = 0; ex.finds = ex.finds.concat([...Array(ex.legs).keys()]); ex.back = s.time; }
}
// one shard of relic r lands: a finished relic turns it to dust, otherwise it counts toward the 3
function addShard(s, r, src) {
  const R = s.relics, was = R.done.includes(r.id);
  if (was) R.dust += DUST_OF[r.tier]; else { R.shards[r.id] = (R.shards[r.id] || 0) + 1; if (R.shards[r.id] >= 3) R.done.push(r.id); }
  R.seq = (R.seq || 0) + 1; R.last = { id: r.id, tier: r.tier, n: R.shards[r.id] || 0, dust: was ? DUST_OF[r.tier] : 0, src, seq: R.seq };
  return R.last;
}
function openCrate(s, i) {
  const ex = s.expedition, tier = ex.finds[i]; if (tier == null) return;
  const pool = RELICS.filter(r => r.tier === tier), r = pool[Math.floor(nextRng(s) * pool.length)]; ex.finds.splice(i, 1);
  const o = addShard(s, r, 'crate'); ex.opened = { id: o.id, tier, n: o.n, dust: o.dust, at: s.time };
}
// P5 M2 dig sites: every 8 min of play a settlement may grow one mound on a free rock or forest hex; a villager digs it (30s, 5 stone) for a common or uncommon shard, weighted by the charter.
export const DIG_EVERY = 480, DIG_T = 30, DIG_STONE = 5, BUY_COST = [3, 6, 12, 24];
export const DIG_THEME = { granary: ['linen', 'dyer', 'moss'], timberwright: ['oakcart', 'paintcart'], mason: ['basalt', 'marble'] };
export const moundOf = s => s.hexes.find(h => h.mound) || null;
export const canDig = (s, q, r) => { const h = hexAt(s, q, r); return !!h && !!h.mound && s.scale === 'tile' && (h.mound.paid || s.stock.stone >= DIG_STONE); };
function digTick(s, dt) {
  if (!(s.inner || s.folded) || moundOf(s)) return;
  s.digT = (s.digT || 0) + dt; if (s.digT < DIG_EVERY) return;
  const c = s.hexes.filter(h => (h.terrain === 'rock' || h.terrain === 'forest') && !h.building && !h.site && h.clear == null && h.razing == null && !(h.q === 0 && h.r === 0));
  if (!c.length) return;
  const rocks = c.filter(h => h.terrain === 'rock'), pool = rocks.length ? rocks : c, h = pool[Math.floor(nextRng(s) * pool.length)]; h.mound = { prog: 0, paid: false, worker: null, t0: s.time }; s.digT = 0;
}
function digPick(s) {
  const th = DIG_THEME[s.charter && s.charter.kind] || [], pool = RELICS.filter(r => r.tier <= 1), w = pool.map(r => th.includes(r.id) ? 3 : 1), tot = w.reduce((a, b) => a + b, 0);
  let x = nextRng(s) * tot; for (let i = 0; i < pool.length; i++) { x -= w[i]; if (x < 0) return pool[i]; } return pool[pool.length - 1];
}
function finishDig(s, h, v) {
  const o = addShard(s, digPick(s), 'dig'); delete h.mound; s.digT = 0;
  for (const u of s.villagers) if (u.dig && u.target && u.target.q === h.q && u.target.r === h.r) { u.dig = false; if (u !== v) { u.task = 'idle'; u.target = null; } }
  v.dig = false; v.task = 'idle'; v.target = null; v.carry = 'shard'; v.carryT = 1.8; v.carryTier = o.tier; return o;
}
// P5 M3 looks: each finished relic is a look for one slot; wearing one replaces the slot's current look, wearing the worn one takes it off (looks only, no stats)
export const LOOK_SLOT = { basalt: 'plinth', marble: 'plinth', linen: 'garb', dyer: 'garb', oakcart: 'cart', paintcart: 'cart', ancient: 'cart', moss: 'hexes', jade: 'drum', lantern: 'lamps', gilded: 'title', nightsky: 'gallery' };
export const wornId = (s, id) => !!s.relics.worn && s.relics.worn[LOOK_SLOT[id]] === id;
export const canWear = (s, id) => !!LOOK_SLOT[id] && s.relics.done.includes(id);
export const buyOk = (s, id) => { const r = RELICS.find(x => x.id === id); return !!r && !s.relics.done.includes(id) && s.relics.dust >= BUY_COST[r.tier]; };

// P4b Rival: Salt Caravans arrive 10 min after the first fold, camp on an empty outer tile and claim a tile every 4 min (max 4). Claimed tiles can't be founded or roaded.
export const SALT_ARRIVE = 600, SALT_CLAIM_T = 240, SALT_MAX_CLAIMS = 4;
export const freshSalt = () => ({ camp: null, claims: [], next: 0, caravans: [], cT: 0, cid: 0 });
export const isClaimed = (s, q, r) => !!s.salt && ((!!s.salt.camp && s.salt.camp.q === q && s.salt.camp.r === r) || s.salt.claims.some(h => h.q === q && h.r === r));

export const dist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
export const key = (q, r) => q + ',' + r;
export const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

// P6a Underground: at Hall L2 a settlement gets a strata drawer holding a 37-hex under-map. The shaft under the Hall is the only lit hex;
// a villager tunnels a dark hex beside a lit one (8s) and reveals it. Seeded per settlement; nothing collapses or is lost.
export const BELOW_T = 8, BELOW_KINDS = ['soil', 'rock', 'vein', 'cavern', 'seep'];
export const BELOW_LABEL = { shaft: 'SHAFT', soil: 'SOIL', rock: 'ROCK', vein: 'VEIN · ORE', cavern: 'CAVERN', seep: 'SEEP · WET' };
export function mkBelow(seed0) {
  let sd = ((seed0 || 7013) * 9301 + 49297) % 233280 || 1; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const hexes = [];
  for (let r = -3; r <= 3; r++) for (let q = -3; q <= 3; q++) { const h = { q, r }; if (dist(h, { q: 0, r: 0 }) > 3) continue;
    const d = dist(h, { q: 0, r: 0 }), x = rnd();
    h.k = d === 0 ? 'shaft' : x < .38 ? 'soil' : x < .62 ? 'rock' : x < .74 ? 'vein' : x < .86 ? 'cavern' : 'seep';
    if (d === 1 && h.k === 'seep') h.k = 'soil'; // the first ring never floods: the way out is always open
    hexes.push(h); }
  const ring = d => hexes.filter(h => dist(h, { q: 0, r: 0 }) === d);
  for (const [k, d] of [['vein', 2], ['cavern', 2]]) if (!hexes.some(h => h.k === k && dist(h, { q: 0, r: 0 }) <= 2)) { const c = ring(d).filter(h => h.k !== 'seep'); c[Math.floor(rnd() * c.length)].k = k; }
  return { seed: seed0 || 7013, hexes, lit: [key(0, 0)], dig: null };
}
// P6a M2: building below. A mine on a vein makes ore, a mushroom farm in a cavern makes grain, a cavern store adds 50 storage. They work on their own (no villager).
export const BELOW_BUILD = { mine: { on: 'vein', cost: { timber: 10 }, label: 'MINE', note: 'ORE' }, mushroom: { on: 'cavern', cost: { timber: 8 }, label: 'FARM', note: 'GRAIN' }, cavstore: { on: 'cavern', cost: { stone: 15 }, label: 'STORE', note: '+50 STORAGE' } };
export const ORE_T = 5, MUSH_T = 6, CAVSTORE = 50;
export const belowBuildings = (s, kind) => s.below ? s.below.hexes.filter(h => h.b === kind) : [];
export const oreRate = s => (s.charter && s.charter.kind === 'smith' ? 1 + CHARTER_BONUS : 1) / ORE_T;
export function canBuildBelow(s, q, r, kind) { const h = s.below && s.below.hexes.find(x => x.q === q && x.r === r), b = BELOW_BUILD[kind];
  return !!h && !!b && drawerOpen(s) && isLit(s, q, r) && h.k === b.on && !h.b && costOk(s, b.cost); }
export const belowOpts = (s, h) => h && s.below && isLit(s, h.q, h.r) && !h.b ? Object.keys(BELOW_BUILD).filter(k => BELOW_BUILD[k].on === h.k) : [];
export const belowHex = (s, q, r) => s.below && s.below.hexes.find(h => h.q === q && h.r === r);
export const isLit = (s, q, r) => !!s.below && s.below.lit.includes(key(q, r));
export const exploredCount = s => s.below ? s.below.lit.length - 1 : 0;
export const drawerOpen = s => !!s.below && s.hall.level >= 2;
export function canTunnel(s, q, r) {
  const b = s.below, h = b && belowHex(s, q, r);
  if (!b || s.hall.level < 2 || !h || b.dig || isLit(s, q, r)) return false;
  return DIRS.some(([dq, dr]) => { const n = belowHex(s, q + dq, r + dr); return n && n.k !== 'seep' && isLit(s, n.q, n.r); });
}

// P6b Sea: once any settlement has explored SEA_NEED hexes below, the gallery floods (once). A ring of 24 sea hexes surrounds the region table;
// outer tiles with an open east or west edge become coastal and get quays. A harbour on a founded coastal tile adds a ship.
export const SEA_NEED = 10, SEA_HEXES = 24, HARBOUR = { timber: 30, stone: 20 }, MAX_HARBOURS = 2, SHIP_CAP = 25, SHIP_T = 30;
export const freshSea = () => ({ on: false, t0: null, harbours: [], ships: [], isles: null, pearls: 0, fisheries: [] });
// P6b M2: two islands in the ring (sea hexes 6 and 18, the centre of the south and north runs) hold the Isle folk. Ships carry 25 units from the region store, 30s each way, and bring back pearls (5 = 1 blueprint).
// A fishery stands on a free sea hex beside a harbour's mooring and adds 1 grain to the store every 6s.
export const SEA_A = 20.0, SEA_B = 25.8, SEA_TW = 14.95, ISLE_IDX = [6, 18], FISHERY = { timber: 20 }, MAX_FISHERIES = 4, FISH_T = 6, FISH_CAP = 60, PEARL_DIV = 10, PEARLS_PER_BP = 5, STORE_SHIP = ['grain', 'timber', 'stone', 'goods', 'ore'];
export const ISLE_STAGES = ['rope walks', 'pearl beds', 'lantern pier'];
let ringCache = null;
export function seaRing() { if (ringCache) return ringCache;
  const raw = [], N = 480; for (let i = 0; i <= N; i++) { const th = i / N * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th); raw.push([SEA_A * Math.sign(c) * Math.pow(Math.abs(c), .5), SEA_B * Math.sign(sn) * Math.pow(Math.abs(sn), .5)]); }
  const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const out = []; let j = 0; for (let k = 0; k < SEA_HEXES; k++) { const d = cum[cum.length - 1] * k / SEA_HEXES; while (j < raw.length - 2 && cum[j + 1] < d) j++; const u = (d - cum[j]) / ((cum[j + 1] - cum[j]) || 1); out.push({ x: raw[j][0] + (raw[j + 1][0] - raw[j][0]) * u, z: raw[j][1] + (raw[j + 1][1] - raw[j][1]) * u }); }
  return (ringCache = out); }
export const nearRing = (x, z) => { const R = seaRing(); let bi = 0, bd = 1e9; R.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; bi = i; } }); return bi; };
export const harbourRing = (q, r) => nearRing(coastDir(q, r) * SEA_TW, 4.5 * r); // the sea hex a harbour's ship moors at
export const isleCulture = s => s.cultures.find(c => c.id === 'isle');
export const fisheryAt = (s, i) => !!s.sea && (s.sea.fisheries || []).find(f => f.i === i);
export function fisherySites(s) { if (!s.sea || !s.sea.on) return []; const moor = s.sea.harbours.map(h => harbourRing(h.q, h.r)), out = [];
  for (const m of moor) for (const k of [-1, 1]) { const i = (m + k + SEA_HEXES) % SEA_HEXES; if (!moor.includes(i) && !ISLE_IDX.includes(i) && !out.includes(i)) out.push(i); }
  return out; }
export const fisheryOk = s => Object.entries(FISHERY).every(([k, v]) => (s.region.store[k] || 0) >= v);
export const canFish = (s, i) => s.scale === 'region' && fisherySites(s).includes(i) && !fisheryAt(s, i) && (s.sea.fisheries || []).length < MAX_FISHERIES && fisheryOk(s);
export const shipIdle = s => s.sea && s.sea.ships.find(x => x.ph === 'idle');
// why a sailing cannot start (null = it can)
export const sailBlock = (s, cargo) => !s.sea || !s.sea.on || !s.sea.isles ? 'NO ISLE FOLK YET' : !s.sea.ships.length ? 'BUILD A HARBOUR FIRST' : !shipIdle(s) ? 'SHIPS ARE AT SEA' : !(s.region.store[cargo] > 0) ? 'THE STORE HAS NO ' + cargo.toUpperCase() : null;
export const canSail = (s, cargo) => s.scale === 'region' && STORE_SHIP.includes(cargo) && !sailBlock(s, cargo);
export const pearlAmt = (cu, cargo, n, pm) => payMult(cu) === 0 ? 0 : Math.max(1, Math.round(unitValue(cargo, n) * pm * payMult(cu) / PEARL_DIV));
const seaReady = s => [s, ...(s.settlements || [])].some(o => o && o.below && o.below.lit && o.below.lit.length - 1 >= SEA_NEED);

// P3 First Fold: a matured settlement folds into the centre of a 19-hex region; culture routes become roads.
export const REGION_R = 2, ROAD_AT = [1, 10, 30], CULT_AT = { river: { q: 0, r: -2 }, hills: { q: 2, r: -2 } };
export const isMature = s => s.hall.level >= 3 && !!s.charter.kind && s.cultures.some(c => Object.values(c.stages).some(v => v >= 2));
export const canFold = s => s.active !== 0 || isMature(s);
export const matureNeeds = s => [s.hall.level < 3 && 'HALL III', !s.charter.kind && 'A CHARTER', !s.cultures.some(c => Object.values(c.stages).some(v => v >= 2)) && 'A CULTURE AT STAGE 2'].filter(Boolean);
export const roadLevel = (trips, floor = 1) => Math.max(floor, trips >= ROAD_AT[2] ? 3 : trips >= ROAD_AT[1] ? 2 : 1);
function regionTiles() {
  const out = [];
  for (let q = -REGION_R; q <= REGION_R; q++) for (let r = -REGION_R; r <= REGION_R; r++) {
    const h = { q, r }; if (dist(h, { q: 0, r: 0 }) > REGION_R) continue;
    let kind = 'plains', sid = null;
    if (!q && !r) { kind = 'home'; sid = 0; }
    else if (dist(h, CULT_AT.river) === 0) kind = 'river';
    else if (dist(h, CULT_AT.hills) === 0) kind = 'hills';
    else if (dist(h, CULT_AT.river) === 1) kind = 'riverland';
    else if (dist(h, CULT_AT.hills) === 1) kind = 'uplands';
    else if ((q * 3 + r * 5 + 40) % 3 === 0) kind = 'forest';
    out.push({ q, r, kind, sid });
  }
  return out;
}
// the quay faces east (+1) or west (-1) when the outer tile has an open edge that way; the two centre tiles of the north and south rows stay inland
export const coastDir = (q, r) => dist({ q, r }, { q: 0, r: 0 }) !== REGION_R ? 0 : dist({ q: q + 1, r }, { q: 0, r: 0 }) > REGION_R ? 1 : dist({ q: q - 1, r }, { q: 0, r: 0 }) > REGION_R ? -1 : 0;
export const isCoastal = (s, q, r) => !!s.sea && s.sea.on && !!coastDir(q, r) && s.region.tiles.some(t => t.q === q && t.r === r && t.kind !== 'river' && t.kind !== 'hills');
export const harbourAt = (s, q, r) => !!s.sea && s.sea.harbours.find(h => h.q === q && h.r === r);
export const harbourOk = s => Object.entries(HARBOUR).every(([k, v]) => (s.region.store[k] || 0) >= v);
export function canHarbour(s, q, r) { const t = s.region.tiles.find(x => x.q === q && x.r === r);
  return !!t && s.scale === 'region' && isCoastal(s, q, r) && t.sid != null && t.sid > 0 && t.reseed == null && !harbourAt(s, q, r) && s.sea.harbours.length < MAX_HARBOURS && harbourOk(s); }
const freshRegion = () => ({ tiles: regionTiles(), roads: [], built: [], store: { goods: 0, timber: 0, stone: 0, ore: 0, grain: 0 }, xfer: 0 });
export const roadPathTo = cid => { const to = CULT_AT[cid], path = [{ q: 0, r: 0 }]; while (dist(path[path.length - 1], to) > 0) path.push(stepToward(path[path.length - 1], to)); return path; };
function syncRoads(s) { if (s.active !== 0) return; s.region.roads = BASE_CULTURES.map(cid => ({ cid, path: roadPathTo(cid), level: roadLevel(s.routes.filter(r => r.to === cid).length, hasUp(s, 'paving') ? 2 : 1) })); }
const mkVillager = id => ({ id, at: { q: 0, r: 0 }, next: null, target: null, task: 'idle',
  t: 0, pre: 0, work: 0, carry: null, carryT: 0 });
function baseHexes() {
  const hexes = [];
  for (const r of Object.keys(MAP).map(Number)) {
    const [q0, row] = MAP[r];
    [...row].forEach((c, i) => hexes.push({ q: q0 + i, r, terrain: TERRAIN[c], building: null, level: 0 }));
  }
  hexes.filter(isSite).forEach(makeSite);
  return hexes;
}
// P7a Syndicates: a member is a simulated player. Its whole settlement is a plain state run by the same step(); `hand` is its utility-AI clock (src/member.js).
export const MEMBER_NAMES = ['WREN', 'ASH', 'BRAM', 'IVY', 'OTTO', 'LARK'];
export function mkMember(id, seed, name, charter) {
  let r = (seed * 48271) % 2147483647 || 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, tr = () => Math.round(rnd() * 100) / 100;
  const traits = { thrift: tr(), boldness: tr(), generosity: tr(), focus: tr() }, st = newCore();
  st.rng = 1 + (seed * 7919) % 2147483000; st.seedB = seed;
  // P7a M2: favour.player = their regard for you (-10..10); owe = your regard for them; youGave/gaveYou count units; gt = their gift timer; out = gifts they sent you (seq numbered), taken = last seq you received
  return { id, name, charter, traits, favour: { player: 0 }, owe: 0, youGave: 0, gaveYou: 0, taken: 0, seq: 0, gt: null, out: [], seed, wt: null, wseq: 0, wout: [], wtaken: 0, state: st, log: [], hand: { t: 4 + Math.round(rnd() * 800) / 100, brk: 0, acc: 0, rng: 1 + (seed * 104729) % 2147483000, acts: 0, cat: null } };
}
// P7b M1: four members and the Great Works. A work has 4 stages; `stage` counts finished ones, `given` is what the current one has received, `by` is the running tally per giver.
export const ROSTER = [[1, 7101, 'WREN', 'timberwright'], [2, 7102, 'ASH', 'granary'], [3, 7103, 'BRAM', 'mason'], [4, 7104, 'IVY', 'timberwright']];
export const WORKS = { span: { label: 'SPAN', base: { timber: 60, stone: 40, goods: 20 } }, lighthouse: { label: 'LIGHTHOUSE', base: { timber: 40, stone: 70, goods: 20 } }, observatory: { label: 'OBSERVATORY', base: { timber: 40, stone: 50, goods: 30 } } };
export const WORK_KINDS = Object.keys(WORKS), WORK_STAGES = 4, WORK_X = 1.5, WORK_CARGOS = ['timber', 'stone', 'goods'];
export const workReq = (kind, stage) => Object.fromEntries(Object.entries(WORKS[kind].base).map(([c, n]) => [c, Math.round(n * Math.pow(WORK_X, stage))]));
export const freshWorks = () => WORK_KINDS.map(kind => ({ kind, stage: 0, given: {}, by: {} }));
export const freshSyndicate = () => ({ members: ROSTER.map(r => mkMember(...r)), works: freshWorks(), needs: [], parcels: [], pend: [], pseq: 0, wlog: [], wseq: 0 });
export const workOf = (s, kind) => s.syndicate && s.syndicate.works.find(w => w.kind === kind);
// what the current stage still lacks, cargo by cargo (empty once the work is finished)
export const workLack = w => { if (!w || w.stage >= WORK_STAGES) return {}; const q = workReq(w.kind, w.stage), o = {}; for (const c of WORK_CARGOS) { const r = q[c] - (w.given[c] || 0); if (r > 0) o[c] = r; } return o; };
export const worksNeedsOf = y => { const o = []; for (const w of y.works) for (const [cargo, n] of Object.entries(workLack(w))) o.push({ kind: w.kind, cargo, n }); return o; };
export const worksNeeds = s => worksNeedsOf(s.syndicate);
export function addToWork(y, kind, cargo, n, who) {
  const w = y.works.find(x => x.kind === kind); if (!w || w.stage >= WORK_STAGES) return 0; const put = Math.min(n, workLack(w)[cargo] || 0); if (put <= 0) return 0;
  w.given[cargo] = (w.given[cargo] || 0) + put; w.by[who] = (w.by[who] || 0) + put; y.wseq++; y.wlog.push({ seq: y.wseq, who, kind, cargo, n: put });
  if (!Object.keys(workLack(w)).length) { w.stage++; w.given = {}; y.wseq++; y.wlog.push({ seq: y.wseq, who: '', kind, stage: w.stage, done: true }); }
  if (y.wlog.length > 12) y.wlog.shift(); return put; }
export const canContribute = (s, kind, cargo) => { const w = workOf(s, kind); return !!w && WORK_CARGOS.includes(cargo) && cargoAvail(s, cargo) > 0 && (workLack(w)[cargo] || 0) > 0; };
// P7a M2: needs board. A settlement's need is its scarcest of grain / timber / stone against a comfortable level; gifts are one cart (10 units) over GIFT_T seconds.
export const GIFT_CARGOS = ['grain', 'timber', 'stone'], NEED_AT = { grain: 30, timber: 30, stone: 20 }, NEED_N = 20, GIFT_T = 12, FAV_MAX = 10;
export function needOf(st) { const hs = st.settlements && st.active ? settlementOf(st, 0) : st; let best = 'timber', bs = 1e9;
  for (const c of GIFT_CARGOS) { const r = ((hs && hs.stock && hs.stock[c]) || 0) / NEED_AT[c]; if (r < bs) { bs = r; best = c; } } return { cargo: best, n: NEED_N, low: bs < 1 }; }
export const memberNeed = m => needOf(m.state), playerNeed = s => needOf(s);
export const parcelOf = (s, mid) => s.syndicate && s.syndicate.parcels.find(p => p.mid === mid);
export const canGift = (s, mid, cargo) => !!s.syndicate && s.syndicate.members.some(m => m.id === mid) && GIFT_CARGOS.includes(cargo) && (s.stock[cargo] || 0) > 0 && !parcelOf(s, mid);
// P7b M2 finished works: each gives a perk to everyone (the settlements read `s.perks`; members get it with their tick context) and its relic look to you.
// favour: m.favour.player is their regard for you, m.favour[id] their regard for another member (-10..10)
export const WORK_RELIC = { span: 'ancient', lighthouse: 'lantern', observatory: 'nightsky' };
export const WORK_PERK = { span: 'CARTS 20% FASTER', lighthouse: 'SHIPS +10 · EXPEDITIONS +1 LEG', observatory: 'SPY SEES 1 MORE ORDER' };
export const wperk = (s, kind) => !!s.perks && !!s.perks[kind];
export const perksOf = y => Object.fromEntries(y.works.map(w => [w.kind, w.stage >= WORK_STAGES]));
export const shipCap = s => SHIP_CAP + (wperk(s, 'lighthouse') ? 10 : 0), maxLegs = s => MAX_LEGS + (wperk(s, 'lighthouse') ? 1 : 0), foresight = s => FORESIGHT + (wperk(s, 'observatory') ? 1 : 0);
export const favOf = (m, who) => (m.favour && m.favour[who]) || 0;
function bumpFav(m, who, d) { m.favour = m.favour || { player: 0 }; m.favour[who] = Math.max(-FAV_MAX, Math.min(FAV_MAX, Math.round(((m.favour[who] || 0) + d) * 100) / 100)); }
function finishWorks(s) { const y = s.syndicate; if (!y) return;
  for (const w of y.works) if (w.stage >= WORK_STAGES && !w.relic) { w.relic = true; const r = RELICS.find(x => x.id === WORK_RELIC[w.kind]);
    if (r) { let n = 0; do addShard(s, r, 'work'); while (!s.relics.done.includes(r.id) && ++n < 4); } } // a new look, or dust when you already own it
  s.perks = perksOf(y); }
// P7c M1: two rival syndicates of three members each. They are full member settlements ticking at 1 Hz in their own worker, each syndicate with its own three works
// (`works`, `wlog`, `wseq` as in `syndicate`). Their shipments cut your culture prices (RIVAL_CUT per cart); Spy on a rival (a culture on the Spy stance) shows its next stage and needs for SPY_T seconds.
export const RIVAL_DEFS = [{ id: 1, name: 'KILN', members: [[11, 7201, 'OTTO', 'mason'], [12, 7202, 'LARK', 'granary'], [13, 7203, 'FERN', 'timberwright']] },
  { id: 2, name: 'TIDE', members: [[21, 7301, 'SABLE', 'timberwright'], [22, 7302, 'MOSS', 'granary'], [23, 7303, 'PIKE', 'mason']] }];
export const RIVAL_CUT = 0.015, SPY_T = 90;
export const mkRival = d => ({ id: d.id, name: d.name, members: d.members.map(r => ({ ...mkMember(...r), rt: 0 })), works: freshWorks(), wlog: [], wseq: 0, perks: {}, spied: 0, cuts: 0, last: null, gave: {}, scut: 0 });
export const freshExhibition = () => ({ season: 1, t: 0, rivals: RIVAL_DEFS.map(mkRival), ranks: [], base: { you: 0, 1: 0, 2: 0 }, gave: {} });
// P7c M2: a season is SEASON_T seconds of play. Score = stages built this season x10 + distinct cargo types given x2 + culture favour (every drift stage) x1.
// Rivals score the same way from their own works; their favour is one point per 30 carts they sent this season. Place 1-3 pays dust 12/6/3 and the first two a shard of a look. Nothing is lost.
export const SEASON_T = 3600, SEASON_DUST = [12, 6, 3], SEASON_LOOK = ['jade', 'marble', null], SEASON_KEEP = 24;
export const youStages = s => s.syndicate ? s.syndicate.works.reduce((n, w) => n + w.stage, 0) : 0;
export const cultureFavour = s => s.cultures.reduce((n, c) => n + Object.values(c.stages || {}).reduce((a, b) => a + b, 0), 0);
export function seasonScores(s) { const X = s.exhibition; if (!X) return [];
  const mk = (id, name, stages, gave, fav) => ({ id, name, stages, cargos: Object.keys(gave || {}).length, fav, score: stages * 10 + Object.keys(gave || {}).length * 2 + fav });
  const list = [mk('you', 'YOU', Math.max(0, youStages(s) - (X.base ? X.base.you : 0)), X.gave, cultureFavour(s)),
    ...X.rivals.map(r => mk(r.id, r.name, Math.max(0, rivalStages(r) - (X.base ? X.base[r.id] || 0 : 0)), r.gave, Math.floor((r.scut || 0) / 30)))];
  return list; }
export const standings = s => seasonScores(s).map((e, i) => ({ ...e, i })).sort((a, b) => b.score - a.score || a.i - b.i); // a tie favours you (you are first in the list)
export const seasonLeft = s => s.exhibition ? Math.max(0, SEASON_T - s.exhibition.t) : 0;
function endSeason(s) { const X = s.exhibition, st = standings(s), place = st.findIndex(e => e.id === 'you') + 1, rel = RELICS.find(r => r.id === SEASON_LOOK[place - 1]);
  const dust = SEASON_DUST[place - 1]; s.relics.dust += dust; let look = null; if (rel) { const was = s.relics.done.includes(rel.id); addShard(s, rel, 'season'); look = { id: rel.id, label: rel.label, dust: was ? DUST_OF[rel.tier] : 0 }; }
  X.ranks.push({ season: X.season, place, dust, look, seen: false, rows: st.map(e => ({ id: e.id, name: e.name, score: e.score, stages: e.stages, cargos: e.cargos, fav: e.fav })) }); if (X.ranks.length > SEASON_KEEP) X.ranks.shift();
  X.season++; X.t -= SEASON_T; X.gave = {}; X.base = { you: youStages(s) }; for (const r of X.rivals) { X.base[r.id] = rivalStages(r); r.gave = {}; r.scut = 0; } }

// P7d M2: a friend's ledger code (the save string COPY SAVE gives) becomes a fifth member: their home settlement as a snapshot, an AI hand, traits read from their stats.
// The code is untrusted: it is length-bounded, charset-checked and parsed as JSON only (never evaluated); the snapshot is rebuilt from a fresh settlement by copying only
// fields that pass a whitelist and a clamp, so nothing in it can add keys, shapes or sizes the rules do not allow.
export const FRIEND_ID = 5, FRIEND_CODE_MAX = 1500000, FRIEND_CODE_MIN = 40, FRIEND_NAMES = ['TOBY', 'MARA', 'JUNO', 'FINN', 'NELL', 'CAL', 'PIP', 'SKYE', 'DOVE', 'REED'];
const finite = (v, lo, hi, d = 0) => typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d, isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const hash32 = str => { let h = 2166136261; for (let i = 0; i < str.length; i += Math.max(1, str.length >> 12)) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return (h >>> 0); };
export function friendFromCode(code) {
  if (typeof code !== 'string') return { ok: false, why: 'NOT A LEDGER CODE' };
  const str = code.trim(); if (str.length < FRIEND_CODE_MIN) return { ok: false, why: 'THAT CODE IS TOO SHORT' }; if (str.length > FRIEND_CODE_MAX) return { ok: false, why: 'THAT CODE IS TOO LONG' };
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(str)) return { ok: false, why: 'NOT A LEDGER CODE' };
  let f; try { f = JSON.parse(decodeURIComponent(escape(atob(str)))); } catch (e) { return { ok: false, why: 'NOT A LEDGER CODE' }; }
  if (!isObj(f) || typeof f.version !== 'number' || f.version > VERSION || f.version < 1 || !Array.isArray(f.hexes)) return { ok: false, why: 'NOT A LEDGER CODE' };
  const home = f.active === 0 || f.active == null ? f : Array.isArray(f.settlements) ? f.settlements[0] : null;
  if (!isObj(home) || !Array.isArray(home.hexes) || home.hexes.length !== 37 || !isObj(home.hall) || !isObj(home.stock)) return { ok: false, why: 'THAT LEDGER HAS NO HOME' };
  const core = newCore(), cap = Math.round(finite(home.hall.level, 1, 3, 1)), st = core;
  // the map: terrain, buildings and their levels, matched hex by hex (the refinery site stays reserved)
  const terr = Object.values(TERRAIN), by = {}; for (const h of home.hexes) if (isObj(h) && Number.isInteger(h.q) && Number.isInteger(h.r)) by[h.q + ',' + h.r] = h;
  const kinds = {}; let built = 0;
  for (const h of st.hexes) { const o = by[h.q + ',' + h.r]; if (!o || h.site) continue; if (terr.includes(o.terrain)) h.terrain = o.terrain;
    if (typeof o.building === 'string' && Object.prototype.hasOwnProperty.call(BUILDINGS, o.building) && BUILDINGS[o.building].on === h.terrain) { h.building = o.building; h.level = Math.round(finite(o.level, 1, 3, 1)); h.builtAt = 0; kinds[o.building] = (kinds[o.building] || 0) + 1; built++; } }
  st.hall.level = cap;
  const sc = caps(st).storage; for (const k of ['grain', 'timber', 'stone', 'ore']) { st.stock[k] = Math.round(finite(home.stock[k], 0, sc, st.stock[k]) * 10) / 10; }
  const ck = isObj(home.charter) && typeof home.charter.kind === 'string' && Object.prototype.hasOwnProperty.call(CHARTERS, home.charter.kind) ? home.charter.kind : null;
  if (ck && cap >= 2) { st.charter = { kind: ck, carving: null }; st.refinery = { on: true, good: ck, prog: 0, goods: Math.round(finite(isObj(home.refinery) ? home.refinery.goods : 0, 0, GOODS_CAP, 0)), made: 0 }; }
  const nv = Array.isArray(home.villagers) ? Math.max(3, Math.min(HALL[cap].cap, home.villagers.length)) : 3; st.villagers = Array.from({ length: nv }, (_, i) => mkVillager(i));
  st.rng = 1 + hash32(str) % 2147483000; st.seedB = hash32(str) % 100000;
  // traits from their stats: thrift = how full their stores sit, boldness = reach (settlements, charts, folding), generosity = what they gave their own syndicate, focus = how lopsided their building is
  const stockSum = ['grain', 'timber', 'stone'].reduce((n, k) => n + finite(home.stock[k], 0, 1e6, 0), 0), tiles = isObj(f.region) && Array.isArray(f.region.tiles) ? f.region.tiles : [];
  const founded = Math.min(3, tiles.filter(t => isObj(t) && Number.isInteger(t.sid) && t.sid > 0).length), charts = Array.isArray(f.charts) ? Math.min(10, f.charts.length) : 0;
  let given = 0; if (isObj(f.syndicate) && Array.isArray(f.syndicate.members)) for (const m of f.syndicate.members.slice(0, 8)) if (isObj(m)) given += finite(m.youGave, 0, 1e5, 0);
  if (isObj(f.exhibition) && isObj(f.exhibition.gave)) given += 20 * Math.min(4, Object.keys(f.exhibition.gave).length);
  const top = Math.max(0, ...Object.values(kinds)), tr = v => Math.round(Math.max(.05, Math.min(.95, v)) * 100) / 100;
  const traits = { thrift: tr(stockSum / (3 * sc)), boldness: tr(.1 + founded * .22 + charts * .03 + (f.scale === 'region' || f.folded ? .15 : 0)), generosity: tr(.1 + given / 150), focus: tr(built ? (top / built - .2) / .6 : .3) };
  const name = FRIEND_NAMES[hash32(str) % FRIEND_NAMES.length], m = mkMember(FRIEND_ID, 1 + hash32(str) % 1000000, name, ck || 'granary');
  m.traits = traits; m.state = st; m.friend = true; return { ok: true, member: m };
}

export const rivalMembers = s => s.exhibition ? s.exhibition.rivals.flatMap(r => r.members) : [];
export const canSpyRival = s => s.cultures.some(c => stanceOf(c) === 'spy');
export const rivalStages = r => r.works.reduce((n, w) => n + w.stage, 0);
export const newState = () => ({ ...newCore(), syndicate: freshSyndicate(), exhibition: freshExhibition(), guide: freshGuide() });
function newCore() {
  return { version: VERSION, time: 0, upk: 0, paused: false, muted: false, hall: { q: 0, r: 0, level: 1 }, hexes: baseHexes(),
    ...freshExport(), ...freshTrade(), scale: 'tile', active: 0, salt: freshSalt(), saltT: 0, blocks: [], ...freshRelics(), sea: freshSea(), settlements: [null], region: freshRegion(), villagers: [0, 1, 2].map(mkVillager),
    stock: { grain: 10, timber: 12, stone: 0, ore: 0 }, surplus: { grain: 0, timber: 0, stone: 0, ore: 0 } };
}
// P3 M2: region store, founding, and swapping which settlement is the live tile. The active settlement's fields sit at the top level; the others are stashed in `settlements[sid]`.
export const FOUND = { goods: 20, timber: 40 }, MAX_FOUNDED = 3, XFER_T = 10, KEEP_GOODS = 5, FOUNDABLE = ['plains', 'forest', 'uplands', 'riverland'];
const SHARED = ['cultures', 'upgrades', 'blueprints', 'teachAcc', 'spyCount', 'blocks', 'relics', 'perks']; // global state that settlement ticks read and write
const GLOBAL = ['blueprints', 'upgrades', 'teachAcc', 'spyCount', 'folded', 'version', 'scale', 'active', 'region', 'settlements', 'muted', 'paused', 'cultures', 'salt', 'saltT', 'blocks', 'command', 'expedition', 'charts', 'relics', 'digs', 'sea', 'syndicate', 'exhibition', 'perks'];
const snap = s => { const o = {}; for (const k of Object.keys(s)) if (!GLOBAL.includes(k)) o[k] = s[k]; return o; };
export const settlementOf = (s, sid) => sid === s.active ? s : s.settlements[sid];
export const foundedCount = s => s.region.tiles.filter(t => t.sid != null && t.sid > 0).length;
export const maxFounded = s => MAX_FOUNDED + (hasUp(s, 'surveyor') ? 1 : 0);
export const onAnyRoad = (q, r) => Object.keys(CULT_AT).some(c => roadPathTo(c).some(h => (h.q || h.r) && h.q === q && h.r === r));
// P3 M3: roads. Culture roads come from routes; built roads cost stone from the store and can be lifted for a full refund. Founding and store links need a road.
export const ROAD_COST = { stone: 10 };
export const isBuilt = (s, q, r) => s.region.built.some(h => h.q === q && h.r === r);
export const isRoadHex = (s, q, r) => onAnyRoad(q, r) || isBuilt(s, q, r);
const nbrsOf = (q, r) => DIRS.map(([a, b]) => ({ q: q + a, r: r + b }));
export function linkedRoads(s) { // road hexes reachable from the home tile over roads
  const out = new Set(), todo = nbrsOf(0, 0).filter(h => isRoadHex(s, h.q, h.r));
  while (todo.length) { const h = todo.pop(), k = key(h.q, h.r); if (out.has(k)) continue; out.add(k); for (const n of nbrsOf(h.q, h.r)) if (isRoadHex(s, n.q, n.r)) todo.push(n); }
  return out;
}
export const linkOf = (s, q, r, L = linkedRoads(s)) => nbrsOf(q, r).find(h => L.has(key(h.q, h.r))) || null;
export const isLinked = (s, sid) => { if (sid === 0) return true; const t = s.region.tiles.find(x => x.sid === sid); return !!t && !!linkOf(s, t.q, t.r); };
export const roadOk = s => (s.region.store.stone || 0) >= ROAD_COST.stone;
export const canRoad = (s, q, r) => { const t = s.region.tiles.find(x => x.q === q && x.r === r);
  return !!t && s.scale === 'region' && FOUNDABLE.includes(t.kind) && t.sid == null && !isRoadHex(s, q, r) && !isClaimed(s, q, r) && (dist({ q, r }, { q: 0, r: 0 }) === 1 || !!linkOf(s, q, r)); };
export const canFound = (s, q, r) => { const t = s.region.tiles.find(x => x.q === q && x.r === r); return !!t && s.scale === 'region' && FOUNDABLE.includes(t.kind) && t.sid == null && !isRoadHex(s, q, r) && !isClaimed(s, q, r) && !!linkOf(s, q, r) && foundedCount(s) < maxFounded(s); };
export const RESEED_T = 60;
export const adjOf = (s, sid) => { const o = settlementOf(s, sid); return (o && o.adj) || { ref: 0, yld: 0 }; };
function setAdj(s) {
  const T = s.region.tiles.filter(t => t.sid != null && !(settlementOf(s, t.sid) || {}).dormant);
  for (const t of T) { const o = settlementOf(s, t.sid), k = o && o.charter && o.charter.kind; let ref = 0, yld = 0;
    if (k) for (const n of T) if (n !== t && dist(n, t) === 1) { const nk = settlementOf(s, n.sid).charter.kind; if (nk) { if (nk === k) yld = ADJ_PCT; else ref = ADJ_PCT; } }
    o.adj = { ref, yld }; }
}
export const ADJ_PCT = 0.1;
export const foundOk = s => Object.entries(FOUND).every(([k, v]) => (s.region.store[k] || 0) >= v);
function swapTo(s, sid) {
  if (sid === s.active || !s.settlements[sid]) return;
  const old = snap(s), n = s.settlements[sid]; // cultures are one shared state at the top level
  s.settlements[s.active] = old; s.settlements[sid] = null; for (const k of Object.keys(old)) delete s[k]; Object.assign(s, n); s.active = sid;
}
function seedSettlement(s, tl) {
  const hexes = baseHexes(), H0 = { q: 0, r: 0 }, home = settlementOf(s, 0), kind = (home && home.charter.kind) || 'granary', terr = tl.kind;
  for (const h of hexes) if (!h.site && dist(h, H0) >= 2 && (h.q * 3 + h.r * 5) % 2 === 0) {
    if (terr === 'forest' && (h.terrain === 'meadow' || h.terrain === 'rock')) h.terrain = 'forest';
    else if (terr === 'uplands' && h.terrain === 'forest') h.terrain = 'rock';
    else if (terr === 'riverland' && h.terrain === 'forest') h.terrain = 'meadow'; }
  const near = t => hexes.filter(h => h.terrain === t && !h.site && dist(h, H0) > 0).sort((a, b) => dist(a, H0) - dist(b, H0) || a.q - b.q || a.r - b.r), put = (h, b) => { if (h) { h.building = b; h.level = 1; h.builtAt = 0; } return h; };
  if (kind === 'granary') { const mill = put(near('plain')[0], 'mill'); near('meadow').sort((a, b) => (mill && dist(a, mill) === 1 ? 0 : 1) - (mill && dist(b, mill) === 1 ? 0 : 1)).slice(0, 2).forEach(h => put(h, 'farm')); }
  else if (kind === 'timberwright') put(near('forest')[0], 'lumber');
  else put(near('rock')[0], 'quarry');
  const works = hexes.filter(h => h.building && isWorkable(h)), vs = [0, 1, 2].map(mkVillager);
  vs.forEach((v, i) => { const w = works[i % Math.max(1, works.length)]; if (w) { v.target = { q: w.q, r: w.r }; v.task = 'walk'; } });
  return { time: 0, upk: 0, hall: { q: 0, r: 0, level: 1 }, hexes, charter: { kind, carving: null }, refinery: { on: true, good: kind, prog: 0, goods: 0, made: 0 }, carts: [mkCart(0)], routes: [], rng: 48271,
    villagers: vs, stock: { grain: 10, timber: 12, stone: 0, ore: 0 }, surplus: { grain: 0, timber: 0, stone: 0, ore: 0 }, terr, seedB: 1000 + tl.q * 31 + tl.r * 17 };
}
// M4 stone trickle: every road-linked settlement sends 1 stone from its own stock to the store each TRICKLE_T seconds
const TRICKLE_T = 10;
function trickle(s) {
  for (const t of [{ sid: 0 }, ...s.region.tiles.filter(t => t.sid != null && t.sid > 0)]) { if (!isLinked(s, t.sid)) continue; const o = settlementOf(s, t.sid);
    if (!o || o.dormant || !o.stock || o.stock.stone < 1) continue; o.stock.stone -= 1; s.region.store.stone = (s.region.store.stone || 0) + 1; s.region.trkN = (s.region.trkN || 0) + 1; }
}
function sweepStore(s) {
  const st = s.region.store, all = s.region.tiles.filter(t => t.sid != null && isLinked(s, t.sid)).map(t => settlementOf(s, t.sid));
  for (const o of all) { if (!o || o.dormant) continue; const rf = o.refinery; if (rf && rf.on && rf.goods > KEEP_GOODS) { st.goods = (st.goods || 0) + rf.goods - KEEP_GOODS; rf.goods = KEEP_GOODS; }
    for (const k of ['timber', 'stone', 'ore']) if (o.surplus && o.surplus[k] > 0) { st[k] = (st[k] || 0) + o.surplus[k]; o.surplus[k] = 0; } }
}
// Save strings: JSON, base64 wrapped. Returns null when unreadable or from a newer version.
export const serialize = s => btoa(unescape(encodeURIComponent(JSON.stringify(s))));
export function deserialize(str) { try { return migrate(JSON.parse(decodeURIComponent(escape(atob(String(str).trim()))))); } catch (e) { return null; } }
function migrate(s, core) {
  try {
    if (!s || typeof s.version !== 'number' || s.version > VERSION || !Array.isArray(s.hexes) || s.hexes.length !== 37) return null;
    if (s.version < 2) s.paused = false;
    if (s.version < 3) { // cleared forests are the plain hexes that were not plain on the original map
      const orig = newState().hexes;
      for (const h of s.hexes) { const o = orig.find(x => x.q === h.q && x.r === h.r); if (o && o.terrain === 'forest' && h.terrain === 'plain') h.regrow = 0; }
    }
    if (s.version < 4) Object.assign(s, freshExport());
    if (s.version < 5) { // pallet becomes a goods count; the refinery gets its own hex
      const old = s.refinery || {}, res = old.good && CHARTERS[old.good] && CHARTERS[old.good].res, n = res && old.pallet ? old.pallet[res] || 0 : 0;
      s.refinery = { on: !!old.on, good: old.good || null, prog: old.prog || 0, goods: n, made: n };
      const site = s.hexes.find(isSite); if (site) makeSite(site);
      for (const v of s.villagers) if (isSite(v.at) || (v.next && isSite(v.next)) || (v.target && isSite(v.target))) Object.assign(v, { at: { q: 0, r: 0 }, next: null, target: null, task: 'idle', t: 0 });
    }
    if (s.version < 6) Object.assign(s, freshTrade());
    if (s.version < 7) { s.rng = 48271; for (const c of s.cultures) Object.assign(c, { stages: { food: stageOf('food', c.tracks.food), wood: stageOf('wood', c.tracks.wood), stone: stageOf('stone', c.tracks.stone) }, price: {}, order: null, ot: 0, bow: null }); }
    if (s.version < 8) { s.scale = 'tile'; s.active = 0; s.region = freshRegion(); }
    if (s.version < 9) { s.settlements = [null]; s.region.store = { goods: 0, timber: 0, stone: 0 }; s.region.xfer = 0; }
    if (s.version < 11) { s.folded = s.scale === 'region' || !!(s.region && s.region.roads && s.region.roads.length) || s.settlements.length > 1; for (const c of s.cultures) Object.assign(c, { stance: 'trade', reform: null, perks: [] }); }
    if (s.version < 12) { Object.assign(s, { blueprints: 0, upgrades: [], teachAcc: 0, spyCount: 0 }); for (const c of s.cultures) Object.assign(c, { stolen: [], queue: [] }); }
    if (s.version < 13) for (const c of s.cultures) Object.assign(c, { fed: [], garrison: 0 });
    if (s.version < 14) Object.assign(s, { salt: freshSalt(), saltT: 0, blocks: [] });
    if (s.version < 15) { if (s.salt) Object.assign(s.salt, { cT: 0, cid: 0 }); if (!s.blocks) s.blocks = []; }
    if (s.version < 17) Object.assign(s, freshRelics());
    if (s.version < 20) { // ore, the metal drift track and the cavern store
      const fix = o => { if (!o) return; if (o.stock) o.stock.ore = o.stock.ore || 0; if (o.surplus) o.surplus.ore = o.surplus.ore || 0; };
      fix(s); for (const o of s.settlements || []) fix(o); if (s.region && s.region.store) s.region.store.ore = s.region.store.ore || 0;
      for (const c of s.cultures || []) { c.tracks.metal = c.tracks.metal || 0; c.stages.metal = c.stages.metal || 0; } }
    if (s.version < 21) s.sea = freshSea();
    if (s.version < 22) { Object.assign(s.sea, { pearls: 0, fisheries: [] }); if (s.region && s.region.store) s.region.store.grain = s.region.store.grain || 0; }
    if (s.version < 23 && !s.syndicate && !core) s.syndicate = freshSyndicate();
    if (!s.exhibition && !core) s.exhibition = freshExhibition();
    if (s.exhibition) { const X = s.exhibition; X.gave = X.gave || {}; if (!X.base) { X.base = { you: s.syndicate ? youStages(s) : 0 }; for (const r of X.rivals) X.base[r.id] = rivalStages(r); } for (const r of X.rivals) { r.gave = r.gave || {}; r.scut = r.scut || 0; } }
    if (s.exhibition) for (const r of s.exhibition.rivals) { r.wlog = r.wlog || []; r.wseq = r.wseq || 0; r.perks = r.perks || {}; r.spied = r.spied || 0; r.cuts = r.cuts || 0; r.last = r.last || null; for (const m of r.members) { m.rt = m.rt || 0; m.wtaken = m.wtaken || 0; m.wout = m.wout || []; m.out = m.out || []; if (m.state && m.state.version < VERSION) m.state = migrate(m.state, true) || newCore(); } }
    if (s.syndicate) { const y = s.syndicate; y.parcels = y.parcels || []; y.pend = y.pend || []; y.pseq = y.pseq || 0;
      y.wlog = y.wlog || []; y.wseq = y.wseq || 0; if (!y.works || !y.works.length) y.works = freshWorks();
      for (const r of ROSTER) if (!y.members.some(m => m.id === r[0])) y.members.push(mkMember(...r));
      for (const m of y.members) { m.wt = m.wt === undefined ? null : m.wt; m.wseq = m.wseq || 0; m.wout = m.wout || []; m.wtaken = m.wtaken || 0; m.owe = m.owe || 0; m.youGave = m.youGave || 0; m.gaveYou = m.gaveYou || 0; m.taken = m.taken || 0; m.seq = m.seq || 0; if (m.gt === undefined) m.gt = null; m.out = m.out || []; } }
    if (s.syndicate && s.version < VERSION) for (const m of s.syndicate.members) if (m.state && m.state.version < VERSION) m.state = migrate(m.state, true) || newCore();
    s.command = null; if (s.salt) delete s.salt.offer; // a save mid-fight auto-resolves on load
    if (s.version < 10) { s.region.built = []; for (const o of s.settlements) if (o) delete o.cultures; }
    if (s.scale !== 'region') s.scale = 'tile'; if (s.scale === 'region' && !canFold(s)) s.scale = 'tile';
    if (!core && !s.guide) guideMigrate(s); // P9 M4: the Founding Book starts at the first unbroken seal; goals already met break silently
    s.muted = !!s.muted; s.version = VERSION;
    return s;
  } catch (e) { return null; }
}

export const hexAt = (s, q, r) => s.hexes.find(h => h.q === q && h.r === r);
export const caps = s => { const x = (hasUp(s, 'vaults') ? 50 : 0) + CAVSTORE * belowBuildings(s, 'cavstore').length; return x ? { ...HALL[s.hall.level], storage: HALL[s.hall.level].storage + x } : HALL[s.hall.level]; };
export const villagerCap = s => caps(s).cap + s.hexes.filter(h => h.building === 'house').length;
export const costOk = (s, cost) => Object.entries(cost).every(([k, v]) => s.stock[k] >= v);
export const canAfford = (s, kind) => costOk(s, COSTS[kind]);
const pay = (s, cost, sign = -1) => { for (const [k, c] of Object.entries(cost)) s.stock[k] = Math.max(0, s.stock[k] + sign * c); };
export const inReach = (s, h) => dist(h, s.hall) <= caps(s).radius && dist(h, s.hall) > 0;
export function canBuild(s, q, r, kind) {
  const h = hexAt(s, q, r), b = BUILDINGS[kind];
  return !!h && !!b && !h.site && h.terrain === b.on && !h.building && !h.clear && !h.mound && inReach(s, h);
}
export function canClear(s, q, r) { const h = hexAt(s, q, r); return !!h && h.terrain === 'forest' && !h.building && !h.mound && h.clear == null && inReach(s, h); }
export function canRaze(s, q, r) { const h = hexAt(s, q, r); return !!h && !!h.building && h.razing == null; }
export const canCarve = (s, kind) => s.hall.level >= 2 && (kind !== 'smith' || !!s.oreSeen) && !!CHARTERS[kind] && !s.charter.carving && s.charter.kind !== kind;
export const cargoAvail = (s, c) => c === 'goods' ? (s.refinery.on ? s.refinery.goods : 0) : s.stock[c] || 0;
export const cargoRes = (s, c) => c === 'goods' ? (s.charter.kind ? CHARTERS[s.charter.kind].res : s.refinery.good && CHARTERS[s.refinery.good].res) : c;
export const idleCart = s => s.carts.find(c => c.ph === 'idle');
export const canShip = (s, cid, c) => !!CULTURES[cid] && cid !== 'isle' && s.cultures.some(x => x.id === cid) && CARGOS.includes(c) && !!idleCart(s) && cargoAvail(s, c) > 0;
export const canWaystation = s => s.carts.length < maxCarts(s) && costOk(s, WAYSTATION);
export const payRes = (s, cid) => { if (cid === 'salt') return ['grain', 'timber', 'stone'].reduce((a, b) => (s.stock[b] < s.stock[a] ? b : a)); // salt pays the raw stock you hold least
  const p = CULTURES[cid].pays; return p.length === 1 ? p[0] : (s.stock.timber < s.stock.grain ? 'timber' : 'grain'); }; // river pays whichever you hold less of
export const canUpgrade = s => s.hall.level < 3;
export const isWorkable = h => !!h && !h.site && !!RES_OF[h.terrain];
export function neighboursSame(s, h) {
  if (!h.building) return 0;
  return DIRS.filter(([dq, dr]) => { const n = hexAt(s, h.q + dq, h.r + dr); return n && n.building === h.building; }).length;
}
export const adjPct = (s, kind, h) => {
  const same = DIRS.filter(([dq, dr]) => { const n = hexAt(s, h.q + dq, h.r + dr); return n && n.building === kind; }).length;
  const mill = kind === 'farm' && DIRS.some(([dq, dr]) => { const n = hexAt(s, h.q + dq, h.r + dr); return n && n.building === 'mill'; });
  return Math.min(50, 25 * same) + (mill ? 50 : 0);
};
export function yieldTime(s, h) {
  const base = h.building && BUILDINGS[h.building]?.on === h.terrain ? 3 : 5;
  const bonus = s.charter && s.charter.kind && CHARTERS[s.charter.kind].res === RES_OF[h.terrain] ? 1 + CHARTER_BONUS : 1;
  const res = RES_OF[h.terrain], up = (res === 'grain' && hasUp(s, 'seeddrill')) || (res === 'timber' && hasUp(s, 'sawmill')) || (res === 'stone' && hasUp(s, 'winch')) ? 1.15 : 1, ter = (h.terrain === 'rock' || h.terrain === 'meadow') && hasStolen(s, 'terraces') ? 1.1 : 1;
  return base / (1 + adjPct(s, h.building, h) / 100) / bonus / up / ter / (1 + (s.adj ? s.adj.yld : 0));
}
const stepToward = (a, b) => {
  let best = null, bd = 1e9;
  for (const [dq, dr] of DIRS) { const n = { q: a.q + dq, r: a.r + dr }; const d = dist(n, b); if (d < bd) { bd = d; best = n; } }
  return best;
};
const add = (s, res, n) => { if (s.stock[res] == null) s.stock[res] = 0; if (s.surplus[res] == null) s.surplus[res] = 0; const room = Math.max(0, caps(s).storage - s.stock[res]), a = Math.min(room, n); s.stock[res] += a; s.surplus[res] += n - a; };
const grow = s => { while (s.villagers.length < villagerCap(s)) s.villagers.push(mkVillager(s.villagers.length)); };

// P4b M2 caravans: every 90s a mule train walks from the camp over your roads toward home. Garrison culture beside the road: fight (each side +-2).
export const CARAVAN_T = 90, CARAVAN_STEP = 3, FIGHT_T = 4.5, FIGHT_HOLD = 1.5, BLOCK_T = 120, CARAVAN_MAX = 7, SERAI_STAGE = 3, TRADE_PAY = 10;
export const caravanStr = s => Math.min(CARAVAN_MAX, 3 + (s.salt ? s.salt.claims.length : 0));
export const isSerai = s => { const c = s.cultures.find(x => x.id === 'salt'); return !!c && c.stages.food >= SERAI_STAGE; };
export const isBlocked = (s, cid) => !!CULT_AT[cid] && (s.blocks || []).some(b => b.t > 0 && roadPathTo(cid).some(h => h.q === b.q && h.r === b.r));
export const blockAt = (s, q, r) => (s.blocks || []).find(b => b.q === q && b.r === r);
// camp -> nearest road hex cross-country (round the home tile), then along the linked roads to home
export function saltPath(s) {
  const sl = s.salt; if (!sl || !sl.camp) return null;
  const L = linkedRoads(s), tiles = new Set(s.region.tiles.map(t => key(t.q, t.r))), cult = h => Object.values(CULT_AT).some(c => c.q === h.q && c.r === h.r);
  const bfs = (from, goal, ok) => { const prev = { [key(from.q, from.r)]: null }, todo = [{ q: from.q, r: from.r }];
    while (todo.length) { const h = todo.shift(); if (goal(h)) { const out = []; for (let x = h; x; x = prev[key(x.q, x.r)]) out.push({ q: x.q, r: x.r }); return out.reverse(); }
      for (const n of nbrsOf(h.q, h.r)) { const k = key(n.q, n.r); if (!(k in prev) && ok(n)) { prev[k] = h; todo.push(n); } } } return null; };
  const leg1 = bfs(sl.camp, h => L.has(key(h.q, h.r)) && !cult(h), n => tiles.has(key(n.q, n.r)) && (n.q || n.r) && !cult(n)); if (!leg1) return null;
  const leg2 = bfs(leg1[leg1.length - 1], h => !h.q && !h.r, n => L.has(key(n.q, n.r)) || (!n.q && !n.r)); if (!leg2) return null;
  return [...leg1, ...leg2.slice(1)];
}
export const nextCaravan = s => { const cu = s.cultures.find(x => x.id === 'salt'), sl = s.salt; if (!cu || stanceOf(cu) !== 'spy' || !sl || !sl.camp) return null; const p = saltPath(s); return p ? { str: caravanStr(s), path: p, in: Math.max(0, CARAVAN_T - (sl.cT || 0)), trade: isSerai(s) } : null; };
const garrisonNear = (s, h) => s.cultures.find(c => CULT_AT[c.id] && stanceOf(c) === 'garrison' && dist(h, CULT_AT[c.id]) <= 1);
const setBlock = (s, h) => { const b = blockAt(s, h.q, h.r); if (b) b.t = BLOCK_T; else (s.blocks = s.blocks || []).push({ q: h.q, r: h.r, t: BLOCK_T }); };
function arrive(s, sl, c) {
  if (c.dir < 0) { if (c.i <= 0) c.done = true; return; }
  const h = c.path[c.i];
  if (!c.trade && !c.fought && c.i >= 1 && c.i < c.path.length - 1 && isRoadHex(s, h.q, h.r)) { const cu = garrisonNear(s, h);
    if (cu) { const g = cu.garrison || 0, roll = () => Math.floor(nextRng(s) * 5) - 2, gr = g + roll(), cr = c.str + roll();
      c.fought = true; c.ph = 'fight'; c.t = 0; c.f = 0; c.fight = { cid: cu.id, q: h.q, r: h.r, g, c: c.str, gr, cr, win: gr > cr, res: null }; sl.offer = { id: c.id, t: OFFER_T }; return; } }
  if (c.i >= c.path.length - 1) { if (c.trade) { const st = s.region.store, k = (st.timber || 0) <= (st.stone || 0) ? 'timber' : 'stone'; st[k] = (st[k] || 0) + TRADE_PAY; c.traded = k; }
    else setBlock(s, c.path[Math.max(0, c.path.length - 2)]); c.done = true; }
}
function caravanTick(s, sl, dt) {
  sl.cT = (sl.cT || 0) + dt;
  if (sl.cT >= CARAVAN_T) { sl.cT -= CARAVAN_T; const path = saltPath(s); if (path && path.length > 1) sl.caravans.push({ id: sl.cid = (sl.cid || 0) + 1, path, i: 0, f: 0, dir: 1, ph: 'walk', str: caravanStr(s), trade: isSerai(s), fought: false, fight: null, t: 0, done: false }); }
  for (const c of sl.caravans) {
    if (c.ph === 'fight') { const F = c.fight;
      if (s.command && !s.command.over && s.command.fight === c.id) continue; // commanded on the board: the caravan holds
      if (sl.offer && sl.offer.id === c.id && !F.res) { sl.offer.t -= dt; if (sl.offer.t > 0) continue; delete sl.offer; } // TAKE COMMAND is offered for 8s; the fight waits
      c.t += dt;
      if (!F.res && c.t >= FIGHT_T) { F.res = F.win ? 'win' : 'lose'; const cu = s.cultures.find(x => x.id === F.cid);
        if (F.win) { s.blueprints = (s.blueprints || 0) + (F.cmd ? 2 : 1); sl.claims.pop(); } else { setBlock(s, F); if (cu) { (cu.dents = cu.dents || []).push(s.time); cu.garrison = garrisonOf(s, cu); } } }
      if (c.t >= FIGHT_T + FIGHT_HOLD) { c.ph = 'walk'; c.dir = F.win ? -1 : 1; c.f = 0; }
      continue; }
    c.f += dt / CARAVAN_STEP;
    while (c.f >= 1 && c.ph === 'walk' && !c.done) { c.f -= 1; c.i += c.dir; arrive(s, sl, c); }
  }
  sl.caravans = sl.caravans.filter(c => !c.done);
}
const OUTER_OK = ['plains', 'forest', 'uplands', 'riverland'];
const saltFree = (s, t) => OUTER_OK.includes(t.kind) && t.sid == null && !isRoadHex(s, t.q, t.r) && !isClaimed(s, t.q, t.r);
function saltTick(s, dt) {
  const sl = s.salt; if (!sl) return;
  s.saltT = (s.saltT || 0) + dt;
  s.blocks = (s.blocks || []).map(b => ({ ...b, t: b.t - dt })).filter(b => b.t > 0);
  if (s.command && s.command.over) { s.command.hold -= dt; if (s.command.hold <= 0) s.command = null; }
  if (!sl.camp) {
    if (s.saltT < SALT_ARRIVE) return;
    const c = s.region.tiles.filter(t => dist(t, { q: 0, r: 0 }) === REGION_R && saltFree(s, t)); if (!c.length) return;
    const t = c[Math.floor(nextRng(s) * c.length)]; sl.camp = { q: t.q, r: t.r }; sl.next = SALT_CLAIM_T; sl.cT = 0;
    if (!s.cultures.some(x => x.id === 'salt')) s.cultures.push(mkCulture('salt'));
    return;
  }
  if (sl.claims.length < SALT_MAX_CLAIMS) {
    sl.next = Math.max(0, sl.next - dt);
    if (sl.next <= 0) { const seeds = [sl.camp, ...sl.claims], c = s.region.tiles.filter(t => saltFree(s, t) && seeds.some(h => dist(h, t) === 1));
      if (c.length) { const t = c[Math.floor(nextRng(s) * c.length)]; sl.claims.push({ q: t.q, r: t.r }); sl.next = SALT_CLAIM_T; } } }
  caravanTick(s, sl, dt);
}

// P4c Command: take command of a caravan fight on a 7-hex board (the road hex and its 6 neighbours). Squads move or brace, then MARCH moves the mule trains along the road.
export const OFFER_T = 8, CMD_TURNS = 6, CMD_HOLD = 2.6, UNIT_MAX = 3;
const KIND_TERR = { forest: 'forest', uplands: 'rock', hills: 'rock', riverland: 'meadow', river: 'meadow' };
const splitStr = n => { const o = []; for (let k = Math.max(1, n); k > 0; k -= UNIT_MAX) o.push(Math.min(UNIT_MAX, k)); return o; };
const dirIdx = (a, b) => DIRS.findIndex(([dq, dr]) => a.q + dq === b.q && a.r + dr === b.r);
export const boardHexes = c => [{ q: c.q, r: c.r }, ...DIRS.map(([dq, dr]) => ({ q: c.q + dq, r: c.r + dr }))];
export const roadLine = cmd => [cmd.entry, { q: cmd.q, r: cmd.r }, cmd.exit];
const onBoard = (cmd, q, r) => cmd.hexes.some(h => h.q === q && h.r === r);
export const unitsAt = (cmd, q, r) => [...cmd.squads, ...cmd.trains].filter(u => u.q === q && u.r === r);
export function squadMoves(s, id) {
  const cmd = s.command, sq = cmd && !cmd.over && cmd.squads.find(u => u.id === id); if (!sq || sq.acted || sq.ally) return [];
  return cmd.hexes.filter(h => dist(h, sq) === 1 && !cmd.squads.some(u => u.q === h.q && u.r === h.r) && !cmd.trains.some(u => u.q === h.q && u.r === h.r)).map(h => ({ q: h.q, r: h.r }));
}
// P7d Co-op: an ally who holds you in regard (favour 1+) lends one squad to a board fight, at most 2 allies (highest regard first), strength 1 + 1 per 4 regard (max 3).
// They stand on a free hex that is not the entry, centre or exit (rock first), and command themselves at MARCH (allyPlan). Reads the member, never touches its shared settlement.
export const LEND_MIN = 1, LEND_MAX = 2, ALLY_ID = 20;
export const lendStr = f => Math.min(UNIT_MAX, 1 + Math.floor(f / 4));
function lendSquads(s, B, squads) {
  const ms = ((s.syndicate && s.syndicate.members) || []).filter(m => (m.favour && m.favour.player || 0) >= LEND_MIN).sort((a, b) => b.favour.player - a.favour.player || a.id - b.id).slice(0, LEND_MAX), out = [];
  const free = B.hexes.filter(h => !(h.q === B.entry.q && h.r === B.entry.r) && !(h.q === B.q && h.r === B.r) && !(h.q === B.exit.q && h.r === B.exit.r) && !squads.some(u => u.q === h.q && u.r === h.r))
    .sort((a, b) => (b.t === 'rock') - (a.t === 'rock') || dist(a, B.exit) - dist(b, B.exit));
  for (const m of ms) { const h = free.shift(); if (!h) break; const n = lendStr(m.favour.player);
    out.push({ sq: { id: ALLY_ID + m.id, q: h.q, r: h.r, str: n, max: n, brace: false, acted: true, ally: m.id, name: m.name, bold: m.traits ? m.traits.boldness : .5 } }); }
  return out;
}
// an ally squad's turn: close on the nearest mule train (bold: straight at it; careful: onto rock beside the road), then brace
function allyPlan(cmd) {
  for (const u of cmd.squads) { if (!u.ally || !cmd.trains.length) continue;
    const tr = cmd.trains.slice().sort((a, b) => dist(a, u) - dist(b, u))[0], free = h => !cmd.squads.some(x => x.q === h.q && x.r === h.r) && !cmd.trains.some(x => x.q === h.q && x.r === h.r);
    if (dist(tr, u) > 1) { const sc = h => dist(h, tr) * 2 - (h.t === 'rock' ? (u.bold < .5 ? 3 : 1) : 0), here = cmd.hexes.find(x => x.q === u.q && x.r === u.r);
      const mv = cmd.hexes.filter(h => dist(h, u) === 1 && free(h)).sort((a, b) => sc(a) - sc(b))[0]; if (mv && sc(mv) < sc(here)) { u.q = mv.q; u.r = mv.r; } }
    u.brace = true; u.acted = true; }
}
function buildCommand(s, c) {
  const F = c.fight, ctr = { q: F.q, r: F.r }, entry = c.path[c.i - 1], exit = c.path[c.i + 1], ei = dirIdx(ctr, entry), xi = dirIdx(ctr, exit), ring = (i, k) => { const [dq, dr] = DIRS[((i + k) % 6 + 6) % 6]; return { q: ctr.q + dq, r: ctr.r + dr }; };
  const hexes = boardHexes(ctr).map(h => { const t = s.region.tiles.find(x => x.q === h.q && x.r === h.r), road = (h.q === ctr.q && h.r === ctr.r) || (h.q === entry.q && h.r === entry.r) || (h.q === exit.q && h.r === exit.r); return { q: h.q, r: h.r, t: road ? 'plain' : (t && KIND_TERR[t.kind]) || 'plain', road }; });
  const squads = splitStr(F.g).map((n, i) => ({ id: i, ...ring(xi, [0, 1, -1, 2][i % 4]), str: n, max: n, brace: false, acted: false }));
  const trains = splitStr(F.c).map((n, i) => ({ id: i, q: entry.q, r: entry.r, str: n, max: n }));
  const lent = lendSquads(s, { hexes, entry, exit, q: ctr.q, r: ctr.r }, squads); squads.push(...lent.map(l => l.sq));
  return { lent: lent.map(l => ({ mid: l.sq.ally, name: l.sq.name, str: l.sq.str })), fight: c.id, cid: F.cid, q: ctr.q, r: ctr.r, entry: { q: entry.q, r: entry.r }, exit: { q: exit.q, r: exit.r }, hexes, turn: 1, turns: CMD_TURNS, squads, trains, log: [], clashes: [], cseq: 0, over: null, hold: 0 };
}
function endCommand(s, win) {
  const cmd = s.command, c = s.salt.caravans.find(x => x.id === cmd.fight); cmd.over = win ? 'win' : 'lose'; cmd.hold = CMD_HOLD;
  for (const l of cmd.lent || []) { const m = s.syndicate && s.syndicate.members.find(x => x.id === l.mid); if (m) bumpFav(m, 'player', win ? 1 : .25); } // allies who stood with you think better of you
  if (c && c.fight) { Object.assign(c.fight, { win, cmd: true }); c.t = FIGHT_T; } // the fight resolves as usual next tick: win = 2 blueprints and a claim lifts; lose = block and garrison dent
}
const strOf = (cmd, u, isSq) => { const h = cmd.hexes.find(x => x.q === u.q && x.r === u.r); return u.str + (isSq && u.brace ? 1 : 0) + (h && h.t === 'rock' ? 1 : 0); }; // +1 bracing, +1 on rock
// units that end a turn next to each other compare strength: the lower side loses 1 (ties: both); at 0 a unit is routed and leaves the board
function clash(cmd) {
  const out = [], loss = new Map();
  for (const q of cmd.squads) for (const t of cmd.trains) if (dist(q, t) === 1) {
    const a = strOf(cmd, q, true), b = strOf(cmd, t, false), la = a <= b, lb = b <= a;
    out.push({ a: { id: q.id, q: q.q, r: q.r, v: a, loss: la }, b: { id: t.id, q: t.q, r: t.r, v: b, loss: lb } });
    if (la) loss.set(q, (loss.get(q) || 0) + 1); if (lb) loss.set(t, (loss.get(t) || 0) + 1); }
  for (const [u, n] of loss) u.str = Math.max(0, u.str - n);
  cmd.squads = cmd.squads.filter(u => u.str > 0); cmd.trains = cmd.trains.filter(u => u.str > 0);
  cmd.clashes = out; if (out.length) cmd.cseq = (cmd.cseq || 0) + 1; cmd.log.push({ turn: cmd.turn, n: out.length });
}
function march(s) {
  const cmd = s.command, line = roadLine(cmd), k = h => line.findIndex(l => l.q === h.q && l.r === h.r);
  allyPlan(cmd);
  for (const t of cmd.trains) { const i = k(t); if (i < 0 || i >= 2) continue; const n = line[i + 1], hx = cmd.hexes.find(x => x.q === n.q && x.r === n.r); if ((hx && hx.t === 'forest') || cmd.squads.some(u => u.q === n.q && u.r === n.r)) continue; t.q = n.q; t.r = n.r; }
  clash(cmd);
  for (const u of cmd.squads) { u.acted = !!u.ally; u.brace = false; }
  cmd.turn++;
  if (!cmd.trains.length) endCommand(s, true); else if (cmd.trains.some(t => t.q === cmd.exit.q && t.r === cmd.exit.r)) endCommand(s, false); else if (cmd.turn > cmd.turns) endCommand(s, true);
}
// AUTO: play out the rest from the current strengths; each free squad closes on the nearest train and braces
function autoCommand(s) {
  const cmd = s.command;
  while (!cmd.over) {
    for (const u of cmd.squads) { if (u.acted) continue; const tr = cmd.trains.slice().sort((a, b) => dist(a, u) - dist(b, u))[0];
      if (tr && dist(tr, u) > 1) { const mv = cmd.hexes.filter(h => dist(h, u) === 1 && !cmd.squads.some(x => x.q === h.q && x.r === h.r) && !cmd.trains.some(x => x.q === h.q && x.r === h.r)).sort((a, b) => dist(a, tr) - dist(b, tr))[0]; if (mv && dist(mv, tr) < dist(u, tr)) { u.q = mv.q; u.r = mv.r; } }
      u.brace = true; u.acted = true; }
    march(s); }
}

// a delivery reaches its culture (cart or ship): drift, then what the stance earns, then any order it fills. Ships pay pearls, a tenth of a cart's coin.
function deliver(s, c, cu, div = 1) {
  const tr = TRACK[c.res]; if (cu && tr) cu.tracks[tr] += c.qty * (stanceOf(cu) === 'patron' ? PATRON_DRIFT : 1);
  if (cu && stanceOf(cu) === 'teach') { s.teachAcc = (s.teachAcc || 0) + unitValue(c.cargo, c.qty); while (s.teachAcc >= BP_EVERY) { s.teachAcc -= BP_EVERY; s.blueprints = (s.blueprints || 0) + 1; } }
  if (cu && stanceOf(cu) === 'garrison' && c.res === 'grain') { (cu.fed = cu.fed || []).push({ t: s.time, n: c.qty }); cu.garrison = garrisonOf(s, cu); }
  if (cu && stanceOf(cu) === 'spy') { s.spyCount = (s.spyCount || 0) + 1; const st = STEAL[cu.id]; if (st && s.spyCount % SPY_EVERY === 0 && !cu.stolen.includes(st.id)) cu.stolen.push(st.id); }
  if (cu && cu.order && !cu.order.done && cu.order.cargo === c.cargo) { cu.order.got += c.qty; if (cu.order.got >= cu.order.qty) { let b = Math.ceil(unitValue(c.cargo, cu.order.qty) * ORDER_BONUS * (hasPerk(cu, 'market') ? 1.25 : 1) * payMult(cu)); if (div > 1 && b > 0) b = Math.max(1, Math.round(b / div)); c.pay.n += b; c.pay.bonus = b; cu.order.done = ORDER_DONE_T; cu.bow = { kind: 'filled', t: s.time }; } }
}
// P6b M2 ships: 30s out to the Isle folk, 30s back with pearls. Fisheries add grain to the store.
function seaTick(s, dt) {
  const S = s.sea; if (!S.isles) S.isles = ISLE_IDX.map((idx, id) => ({ id, idx })); if (!s.cultures.some(x => x.id === 'isle')) s.cultures.push(mkCulture('isle'));
  if (S.pearls == null) S.pearls = 0; if (!S.fisheries) S.fisheries = []; if (s.region.store.grain == null) s.region.store.grain = 0;
  for (const sh of S.ships) if (sh.ph !== 'idle') { sh.t += dt;
    if (sh.ph === 'out' && sh.t >= SHIP_T) { sh.ph = 'back'; sh.t = 0; deliver(s, sh, s.cultures.find(x => x.id === 'isle'), PEARL_DIV); }
    else if (sh.ph === 'back' && sh.t >= SHIP_T) { S.pearls += sh.pay.n; S.last = { n: sh.pay.n, bonus: sh.pay.bonus, t: s.time, id: sh.id }; Object.assign(sh, { ph: 'idle', t: 0, cargo: null, qty: 0, pay: null, res: null, isle: null }); } }
  for (const f of S.fisheries) { f.acc = (f.acc || 0) + dt; while (f.acc >= FISH_T) { f.acc -= FISH_T; s.region.store.grain = Math.min(FISH_CAP, (s.region.store.grain || 0) + 1); f.made = (f.made || 0) + 1; } }
}

// the member settlements are large and only ever replaced whole (never edited here), so a step shares them by reference instead of cloning them every frame
function cloneState(st) { if (!st.syndicate && !st.exhibition) return JSON.parse(JSON.stringify(st)); const held = [], txt = JSON.stringify(st, function (k, v) { if (k === 'state' && v && this.hand && this.traits && v.hexes) { held.push(v); return { held: held.length - 1 }; } return v; }), s = JSON.parse(txt);
  const back = m => { if (m.state && typeof m.state.held === 'number' && !m.state.hexes) m.state = held[m.state.held]; };
  if (s.syndicate) s.syndicate.members.forEach(back); if (s.exhibition) for (const r of s.exhibition.rivals) r.members.forEach(back); return s; }
// P9 M4: the Founding Book watches every action (src/guidance.js); a clasp pays a shard
export function step(state, action) {
  const s = stepCore(state, action);
  if (s.guide) guideNote(state, s, action, { shard: () => addShard(s, digPick(s), 'guide') });
  return s;
}
function stepCore(state, action) {
  const s = cloneState(state);
  if (action.type === 'assign') {
    const h = hexAt(s, action.q, action.r), v = s.villagers.find(v => v.id === action.id);
    if (!v || v.tun || !isWorkable(h)) return s;
    if (v.dig) { const m = hexAt(s, v.target.q, v.target.r); if (m && m.mound && m.mound.worker === v.id) m.mound.worker = null; v.dig = false; }
    v.target = { q: h.q, r: h.r }; v.carry = null;
    if (v.next) { v.task = 'walk'; return s; } // finish the current hex step, then re-route
    v.task = 'crouch'; v.pre = PRE; v.work = 0;
  } else if (action.type === 'build') {
    if (!canBuild(s, action.q, action.r, action.kind) || !canAfford(s, action.kind)) return s;
    pay(s, COSTS[action.kind]);
    const h = hexAt(s, action.q, action.r); h.building = action.kind; h.level = 1; h.builtAt = s.time; grow(s);
  } else if (action.type === 'clear') {
    if (canClear(s, action.q, action.r)) hexAt(s, action.q, action.r).clear = 0;
  } else if (action.type === 'raze') {
    if (canRaze(s, action.q, action.r)) hexAt(s, action.q, action.r).razing = hasUp(s, 'scaffolds') ? RAZE_T / 2 : RAZE_T;
  } else if (action.type === 'upgrade') {
    const nl = s.hall.level + 1;
    if (!canUpgrade(s) || !costOk(s, HALL[nl].cost)) return s;
    pay(s, HALL[nl].cost); s.hall.level = nl; grow(s);
  } else if (action.type === 'charter') {
    if (!canCarve(s, action.kind)) return s;
    const re = !!s.charter.kind, dur = re ? RECARVE_T : CARVE_T; // a Reform planes the old word smooth first; stock is kept
    s.charter.carving = { to: action.kind, from: s.charter.kind, t: 0, dur }; s.charter.kind = null;
  } else if (action.type === 'ship') {
    if (!canShip(s, action.cid, action.cargo)) return s;
    const c = idleCart(s), n = Math.min(CART_CAP, cargoAvail(s, action.cargo));
    if (action.cargo === 'goods') s.refinery.goods -= n; else s.stock[action.cargo] -= n;
    const cu = s.cultures.find(x => x.id === action.cid), pm = priceOf(cu, action.cargo); cu.price[action.cargo] = Math.max(PRICE_FLOOR, Math.round((pm - PRICE_CUT) * 100) / 100);
    Object.assign(c, { to: action.cid, cargo: action.cargo, qty: n, t: 0, ph: 'out', pay: { res: payRes(s, action.cid), n: payAmt(cu, action.cargo, n, pm), bonus: 0 }, res: cargoRes(s, action.cargo), t0: s.time });
  } else if (action.type === 'waystation') {
    if (!canWaystation(s)) return s;
    pay(s, WAYSTATION); s.carts.push(mkCart(s.carts.length));
  } else if (action.type === 'fold') {
    if (s.scale !== 'tile' || !canFold(s)) return s;
    swapTo(s, 0); s.scale = 'region'; s.folded = true; syncRoads(s);
  } else if (action.type === 'unfold') {
    if (s.scale !== 'region' || s.command) return s;
    s.scale = 'tile';
  } else if (action.type === 'enter') { // dive into a settlement tile (sid 0 = home)
    if (s.scale !== 'region' || s.command || !(action.sid === s.active || (s.settlements[action.sid] && !s.settlements[action.sid].dormant))) return s;
    swapTo(s, action.sid); s.scale = 'tile';
  } else if (action.type === 'found') {
    if (!canFound(s, action.q, action.r) || !foundOk(s)) return s;
    const tl = s.region.tiles.find(x => x.q === action.q && x.r === action.r), sid = s.settlements.length;
    for (const [k, c] of Object.entries(FOUND)) s.region.store[k] -= c;
    s.settlements.push(seedSettlement(s, tl)); tl.sid = sid;
  } else if (action.type === 'road') {
    if (!canRoad(s, action.q, action.r) || !roadOk(s)) return s;
    s.region.store.stone -= ROAD_COST.stone; s.region.built.push({ q: action.q, r: action.r });
  } else if (action.type === 'lift') {
    if (s.scale !== 'region' || !isBuilt(s, action.q, action.r)) return s;
    s.region.built = s.region.built.filter(h => !(h.q === action.q && h.r === action.r)); s.region.store.stone += ROAD_COST.stone;
  } else if (action.type === 'reseed') { // Reform: the settlement is emptied into the store and re-seeded from your charter (60s)
    const sid = action.sid, tl = s.region.tiles.find(t => t.sid === sid);
    if (!(sid > 0) || !tl || tl.reseed != null) return s;
    if (sid === s.active) { if (s.scale !== 'tile') return s; swapTo(s, 0); s.scale = 'region'; syncRoads(s); }
    if (s.scale !== 'region') return s;
    const o = s.settlements[sid], st = s.region.store; if (!o) return s;
    st.timber += o.stock.timber + o.surplus.timber; st.stone += o.stock.stone + o.surplus.stone; st.goods += o.refinery.goods; st.ore = (st.ore || 0) + (o.stock.ore || 0) + (o.surplus.ore || 0);
    Object.assign(o, { dormant: true, stock: { grain: 0, timber: 0, stone: 0, ore: 0 }, surplus: { grain: 0, timber: 0, stone: 0, ore: 0 }, adj: { ref: 0, yld: 0 } }); o.refinery.goods = 0; tl.reseed = RESEED_T;
  } else if (action.type === 'harbour') { // a quay becomes a harbour: 30 timber and 20 stone from the store; each harbour adds a ship
    if (!canHarbour(s, action.q, action.r)) return s;
    for (const [k, c] of Object.entries(HARBOUR)) s.region.store[k] -= c;
    const id = (s.sea.ships.reduce((a, x) => Math.max(a, x.id), 0)) + 1; s.sea.harbours.push({ q: action.q, r: action.r, t: s.time }); s.sea.ships.push({ id, q: action.q, r: action.r, ph: 'idle', cap: shipCap(s) });
  } else if (action.type === 'sail') { // a ship takes up to 25 units from the store to an isle
    if (!canSail(s, action.cargo)) return s;
    const sh = shipIdle(s), cu = isleCulture(s), n = Math.min(shipCap(s), s.region.store[action.cargo]), pm = priceOf(cu, action.cargo), res = action.cargo === 'goods' ? (cargoRes(s, 'goods') || 'grain') : action.cargo;
    s.region.store[action.cargo] -= n; cu.price[action.cargo] = Math.max(PRICE_FLOOR, Math.round((pm - PRICE_CUT) * 100) / 100);
    Object.assign(sh, { ph: 'out', t: 0, cargo: action.cargo, qty: n, res, isle: action.isle || 0, pay: { res: 'pearls', n: pearlAmt(cu, action.cargo, n, pm), bonus: 0 }, t0: s.time });
  } else if (action.type === 'pearls') { // 5 pearls buy a blueprint
    if (!s.sea || (s.sea.pearls || 0) < PEARLS_PER_BP) return s;
    s.sea.pearls -= PEARLS_PER_BP; s.blueprints = (s.blueprints || 0) + 1;
  } else if (action.type === 'fishery') {
    if (!canFish(s, action.i)) return s;
    for (const [k, c] of Object.entries(FISHERY)) s.region.store[k] -= c; s.sea.fisheries.push({ i: action.i, acc: 0, made: 0, t: s.time });
  } else if (action.type === 'unfish') { // lift it again: full refund
    const f = fisheryAt(s, action.i); if (!f || s.scale !== 'region') return s;
    s.sea.fisheries = s.sea.fisheries.filter(x => x.i !== action.i); for (const [k, c] of Object.entries(FISHERY)) s.region.store[k] += c;
  } else if (action.type === 'stance') { // Reform: the culture grinds to a new stance over 60s; the old one holds until then
    if (!canStance(s, action.cid, action.to)) return s;
    s.cultures.find(c => c.id === action.cid).reform = { to: action.to, t: 0 };
  } else if (action.type === 'blueprint') { // spend blueprints on an upgrade from the home charter's list
    if (!canBuyUp(s, action.id)) return s;
    s.blueprints -= UPGRADES[action.id].cost; s.upgrades.push(action.id); if (action.id === 'paving' && s.active === 0 && s.region.roads.length) syncRoads(s);
  } else if (action.type === 'command') { // tap TAKE COMMAND while its stone stands
    const o = s.salt && s.salt.offer, c = o && s.salt.caravans.find(x => x.id === o.id);
    if (!c || s.command || s.scale !== 'region' || c.ph !== 'fight' || c.fight.res) return s;
    s.command = buildCommand(s, c); delete s.salt.offer;
  } else if (action.type === 'cmdmove') {
    if (!squadMoves(s, action.id).some(h => h.q === action.q && h.r === action.r)) return s;
    const u = s.command.squads.find(x => x.id === action.id); if (!u || u.ally) return s; u.q = action.q; u.r = action.r; u.acted = true;
  } else if (action.type === 'cmdbrace') {
    const u = s.command && !s.command.over && s.command.squads.find(x => x.id === action.id); if (!u || u.acted || u.ally) return s;
    u.brace = true; u.acted = true;
  } else if (action.type === 'cmdmarch') {
    if (!s.command || s.command.over) return s; march(s);
  } else if (action.type === 'cmdauto') {
    if (!s.command || s.command.over) return s; autoCommand(s);
  } else if (action.type === 'expdial') {
    if (s.expedition.phase === 'idle' && s.folded && action.b >= 0 && action.b < 6) s.expedition.bearing = action.b | 0;
  } else if (action.type === 'explegs') {
    if (s.expedition.phase === 'idle' && s.folded && action.n >= 1 && action.n <= maxLegs(s)) s.expedition.legs = action.n | 0;
  } else if (action.type === 'expgo') {
    if (!canSetOut(s)) return s;
    const ex = s.expedition, p = provPlan(s, ex.legs); s.stock.grain -= p.grain; s.region.store.goods -= p.sg; if (p.rg) s.refinery.goods -= p.rg; if (p.bread) s.refinery.goods -= p.bread;
    Object.assign(ex, { phase: 'away', t: 0, prov: { food: p.need, goods: EXP_GOODS }, start: s.time });
  } else if (action.type === 'expopen') {
    if (s.expedition.finds.length > (action.i || 0)) openCrate(s, action.i || 0);
  } else if (action.type === 'dig') { // a villager walks to the mound and digs it (5 stone, 30s)
    const h = hexAt(s, action.q, action.r); if (!canDig(s, action.q, action.r) || h.mound.worker != null) return s;
    const free = s.villagers.filter(v => !v.dig && !v.tun).sort((a, b) => (a.task === 'idle' ? 0 : 1) - (b.task === 'idle' ? 0 : 1) || dist(a.at, h) - dist(b.at, h)), v = free[0]; if (!v) return s;
    if (!h.mound.paid) { s.stock.stone -= DIG_STONE; h.mound.paid = true; }
    h.mound.worker = v.id; v.dig = true; v.target = { q: h.q, r: h.r }; v.carry = null;
    if (v.next) v.task = 'walk'; else { v.task = 'crouch'; v.pre = PRE; v.work = 0; }
  } else if (action.type === 'tunnel') { // a villager walks to the Hall, rides the rope lift down and cuts the hex open (8s)
    if (!canTunnel(s, action.q, action.r)) return s;
    const H = { q: 0, r: 0 }, free = s.villagers.filter(v => !v.dig && !v.tun).sort((a, b) => (a.task === 'idle' ? 0 : 1) - (b.task === 'idle' ? 0 : 1) || dist(a.at, H) - dist(b.at, H)), v = free[0]; if (!v) return s;
    s.below.dig = { q: action.q, r: action.r, prog: 0, worker: v.id }; v.tun = true; v.target = { q: 0, r: 0 }; v.carry = null;
    if (v.next) v.task = 'walk'; else if (v.at.q === 0 && v.at.r === 0) { v.task = 'tun'; v.work = 0; } else { v.task = 'crouch'; v.pre = PRE; v.work = 0; }
  } else if (action.type === 'bbuild') { // build a mine, mushroom farm or cavern store below
    if (!canBuildBelow(s, action.q, action.r, action.kind)) return s;
    pay(s, BELOW_BUILD[action.kind].cost); const h = belowHex(s, action.q, action.r); h.b = action.kind; h.acc = 0; h.at = s.time; if (action.kind === 'mine') s.oreSeen = true;
  } else if (action.type === 'blift') { // lift it again: full refund (nothing locks)
    const h = belowHex(s, action.q, action.r); if (!h || !h.b || !drawerOpen(s)) return s;
    pay(s, BELOW_BUILD[h.b].cost, +1); delete h.b; delete h.acc; delete h.made;
  } else if (action.type === 'buyshard') { // dust buys any missing shard (3/6/12/24 by tier)
    if (!buyOk(s, action.id)) return s;
    const r = RELICS.find(x => x.id === action.id); s.relics.dust -= BUY_COST[r.tier]; addShard(s, r, 'buy');
  } else if (action.type === 'wear') {
    if (!canWear(s, action.id)) return s;
    const R = s.relics, k = LOOK_SLOT[action.id]; R.worn = R.worn || {}; if (R.worn[k] === action.id) delete R.worn[k]; else R.worn[k] = action.id;
  } else if (action.type === 'vitseen') {
    s.relics.seen = s.relics.seq || 0;
  } else if (action.type === 'members') { // the member worker hands back its settlements (it owns them between ticks)
    if (s.syndicate && Array.isArray(action.members)) { const ms = s.syndicate.members, hs = settlementOf(s, 0), cp = hs && caps(hs).storage;
      for (const nm of action.members) { const om = ms.find(x => x.id === nm.id); if (!om) { ms.push(nm); continue; }
        // the worker owns the member's settlement, hand and gifts; the favour, tallies and the stock gifts land in are ours
        om.state = nm.state; om.hand = nm.hand; om.log = nm.log; om.gt = nm.gt; om.seq = nm.seq; om.out = nm.out; om.wt = nm.wt; om.wseq = nm.wseq; om.wout = nm.wout || [];
        for (const e of om.wout) if (e.seq > (om.wtaken || 0)) { om.wtaken = e.seq; if (addToWork(s.syndicate, e.kind, e.cargo, e.n, om.name)) for (const o of ms) if (o !== om) bumpFav(o, om.id, e.n / 20); }
        for (const e of nm.out || []) if (e.seq > om.taken) { om.taken = e.seq; const to = ms.find(x => x.id === e.to);
          if (to) { s.syndicate.pend.push({ mid: to.id, cargo: e.cargo, qty: e.n }); bumpFav(to, om.id, e.n / 10); bumpFav(om, to.id, e.n / 40); } // a member helps another: it is thanked, and the giver warms to who it helps
          else if (hs) { hs.stock[e.cargo] = Math.min(cp, (hs.stock[e.cargo] || 0) + e.n); om.gaveYou += e.n; om.owe = Math.max(-FAV_MAX, Math.min(FAV_MAX, om.owe + e.n / 10)); } } }
      finishWorks(s) }
  } else if (action.type === 'rivals') { // the rival worker hands back its members; their gifts feed their own works and their shipments cut your prices
    if (s.exhibition && Array.isArray(action.members)) for (const rv of s.exhibition.rivals) for (const om of rv.members) { const nm = action.members.find(x => x.id === om.id); if (!nm) continue;
      om.state = nm.state; om.hand = nm.hand; om.log = nm.log; om.gt = nm.gt; om.seq = nm.seq; om.out = nm.out; om.wt = nm.wt; om.wseq = nm.wseq; om.wout = nm.wout || [];
      for (const e of om.wout) if (e.seq > (om.wtaken || 0)) { om.wtaken = e.seq; if (addToWork(rv, e.kind, e.cargo, e.n, om.name) > 0) rv.gave[e.cargo] = 1; }
      for (const e of om.log) if (e.type === 'ship' && e.cid && e.t > (om.rt || 0)) { om.rt = e.t; const cu = s.cultures.find(x => x.id === e.cid);
        if (cu && cu.id !== 'isle') { cu.price[e.cargo] = Math.max(PRICE_FLOOR, Math.round((priceOf(cu, e.cargo) - RIVAL_CUT) * 1000) / 1000); rv.cuts++; rv.scut = (rv.scut || 0) + 1; rv.last = { who: om.name, cid: e.cid, cargo: e.cargo, n: rv.cuts }; } }
      rv.perks = perksOf(rv); }
  } else if (action.type === 'friend') { // P7d M2: import a ledger code as the fifth member (a second import replaces the first friend). Member settlements are shared by reference, so this only swaps the list, never edits one.
    const r = s.syndicate && friendFromCode(action.code); if (!r || !r.ok) return s;
    s.syndicate.members = s.syndicate.members.filter(m => m.id !== FRIEND_ID); s.syndicate.members.push(r.member); s.syndicate.pend = s.syndicate.pend.filter(p => p.mid !== FRIEND_ID); s.syndicate.parcels = s.syndicate.parcels.filter(p => p.mid !== FRIEND_ID);
    for (const m of s.syndicate.members) if (m.favour && m.id !== FRIEND_ID) delete m.favour[FRIEND_ID];
  } else if (action.type === 'rankseen') { if (s.exhibition) for (const r of s.exhibition.ranks) r.seen = true;
  } else if (action.type === 'spyrival') { // Spy on a rival syndicate: needs a culture on the Spy stance
    const rv = s.exhibition && s.exhibition.rivals.find(r => r.id === action.rid); if (!rv || !canSpyRival(s)) return s; rv.spied = SPY_T;
  } else if (action.type === 'contribute') { // a hand of stock to a Great Work, from you
    if (!canContribute(s, action.kind, action.cargo)) return s;
    const n = Math.min(CART_CAP, cargoAvail(s, action.cargo), workLack(workOf(s, action.kind))[action.cargo]), put = addToWork(s.syndicate, action.kind, action.cargo, n, 'YOU');
    if (action.cargo === 'goods') s.refinery.goods -= put; else s.stock[action.cargo] -= put;
    if (put > 0 && s.exhibition) s.exhibition.gave[action.cargo] = 1;
    for (const m of s.syndicate.members) bumpFav(m, 'player', put / 20); // members warm to whoever builds the works
    finishWorks(s);
  } else if (action.type === 'pendclear') {
    if (s.syndicate) s.syndicate.pend = [];
  } else if (action.type === 'gift') { // a cart of food or building stock to a member's hall
    if (!canGift(s, action.mid, action.cargo)) return s;
    const n = Math.min(CART_CAP, s.stock[action.cargo]); s.stock[action.cargo] -= n; s.syndicate.pseq++; if (s.exhibition) s.exhibition.gave[action.cargo] = 1;
    s.syndicate.parcels.push({ id: s.syndicate.pseq, mid: action.mid, cargo: action.cargo, qty: n, t: 0 });
  } else if (action.type === 'pause') {
    s.paused = action.value === undefined ? !s.paused : !!action.value;
  } else if (action.type === 'mute') {
    s.muted = action.value === undefined ? !s.muted : !!action.value;
  } else if (action.type === 'tick') {
    if (s.paused) return s;
    const dt = Math.min(action.dt, 0.25);
    if (s.syndicate) finishWorks(s);
    if (s.exhibition) { s.exhibition.t += dt; for (const r of s.exhibition.rivals) if (r.spied > 0) r.spied = Math.max(0, r.spied - dt); if (s.exhibition.t >= SEASON_T) endSeason(s); }
    if (s.settlements) {
      if (s.region) { setAdj(s);
        for (const t of s.region.tiles) if (t.reseed != null) { t.reseed -= dt; if (t.reseed <= 0) { delete t.reseed; s.settlements[t.sid] = seedSettlement(s, t); } } }
      s.settlements = s.settlements.map(o => { if (!o || o.dormant) return o; const inp = { ...o, inner: true, paused: s.paused }; for (const k of SHARED) inp[k] = s[k]; const r = step(inp, { type: 'tick', dt }); for (const k of SHARED) { s[k] = r[k]; delete r[k]; } delete r.paused; delete r.inner; return r; });
      if (s.region) { s.region.xfer += dt; if (s.region.xfer >= XFER_T) { s.region.xfer -= XFER_T; sweepStore(s); }
        s.region.trk = (s.region.trk || 0) + dt; if (s.region.trk >= TRICKLE_T) { s.region.trk -= TRICKLE_T; trickle(s); } } }
    if (s.syndicate && s.syndicate.parcels.length) { const y = s.syndicate;
      y.parcels = y.parcels.filter(p => { p.t += dt * (wperk(s, 'span') ? 1.25 : 1); if (p.t < GIFT_T) return true;
        y.pend.push({ mid: p.mid, cargo: p.cargo, qty: p.qty }); const m = y.members.find(x => x.id === p.mid);
        if (m) { m.youGave += p.qty; m.favour.player = Math.max(-FAV_MAX, Math.min(FAV_MAX, Math.round((m.favour.player + p.qty / 10) * 100) / 100)); } return false; }); }
    s.time += dt;
    const slow = s.stock.grain <= 0 ? 0.5 : 1;
    s.upk += dt;
    if (s.upk >= UPKEEP) { s.upk -= UPKEEP; s.stock.grain = Math.max(0, s.stock.grain - s.villagers.length); }
    const c = s.charter.carving;
    if (c) { c.t += dt; if (c.t >= c.dur) { s.charter.kind = c.to; s.charter.carving = null; s.refinery.on = true; s.refinery.good = c.to; s.refinery.prog = 0; } }
    const rf = s.refinery, ch = rf.good && !s.charter.carving && CHARTERS[rf.good];
    if (rf.on && ch) {
      if (s.stock[ch.res] >= ch.need && rf.goods < GOODS_CAP) {
        rf.prog += dt * (1 + (s.adj ? s.adj.ref : 0));
        if (rf.prog >= refineT(s)) { rf.prog -= refineT(s); s.stock[ch.res] -= ch.need; rf.goods++; rf.made++; }
      } else rf.prog = Math.min(rf.prog, refineT(s));
    }
    if (!s.below && s.hall.level >= 2) s.below = mkBelow(s.seedB);
    if (s.below && drawerOpen(s)) for (const h of s.below.hexes) if (h.b === 'mine' || h.b === 'mushroom') { // mines and mushroom farms work on their own
      h.acc = (h.acc || 0) + dt * slow * (h.b === 'mine' ? oreRate(s) : 1 / MUSH_T);
      while (h.acc >= 1) { h.acc -= 1; add(s, h.b === 'mine' ? 'ore' : 'grain', 1); h.made = (h.made || 0) + 1; h.pop = s.time; } }
    digTick(s, dt);
    if (!s.inner && s.folded) saltTick(s, dt);
    if (!s.inner) expTick(s, dt);
    if (!s.inner && s.sea && !s.sea.on && seaReady(s)) { s.sea.on = true; s.sea.t0 = s.time; } // the flood, once
    if (!s.inner && s.sea && s.sea.on) seaTick(s, dt);
    if (!s.inner) for (const cu of s.cultures) {
      for (const k of Object.keys(cu.price)) { cu.price[k] = Math.min(1, Math.round((cu.price[k] + PRICE_REC * dt) * 10000) / 10000); if (cu.price[k] >= 1) delete cu.price[k]; }
      if (cu.tracks.metal == null) { cu.tracks.metal = 0; cu.stages.metal = 0; }
      for (const t of ['food', 'wood', 'stone', 'metal']) { cu.tracks[t] = Math.max(0, cu.tracks[t] - DRIFT_DECAY * dt); cu.stages[t] = stageOf(t, cu.tracks[t]); }
      if (cu.id === 'salt' || cu.id === 'isle') { const ss = stageOf('food', cu.tracks.food + cu.tracks.wood + cu.tracks.stone + cu.tracks.metal); cu.stages = { food: ss, wood: 0, stone: 0, metal: 0 }; } // salt pans, smokehouses, caravanserai: one drift over all tracks
      cu.stage = cu.stages.food + cu.stages.wood + cu.stages.stone + (cu.stages.metal || 0);
      if (!cu.perks) Object.assign(cu, { stance: 'trade', reform: null, perks: [] }); if (!cu.stolen) cu.stolen = []; if (!cu.queue) cu.queue = []; while (cu.queue.length < foresight(s)) cu.queue.push(genOrder(s));
      cu.fed = (cu.fed || []).filter(f => s.time - f.t < GARRISON_WINDOW); if (cu.dents) cu.dents = cu.dents.filter(t => s.time - t < GARRISON_WINDOW); cu.garrison = garrisonOf(s, cu);
      if (cu.reform) { cu.reform.t += dt; if (cu.reform.t >= STANCE_REFORM_T) { cu.stance = cu.reform.to; cu.reform = null; } }
      if (cu.stance === 'patron') for (const t of ['food', 'wood', 'stone']) if (cu.stages[t] >= STAGES[t].length && !cu.perks.includes(PERK_AT[t])) cu.perks.push(PERK_AT[t]);
      const o = cu.order;
      if (o) { if (o.done) { o.done -= dt; if (o.done <= 0) cu.order = null; } else { o.t += dt; if (o.t >= ORDER_LIFE) { cu.order = null; cu.bow = { kind: 'lapsed', t: s.time }; } } }
      cu.ot += dt;
      if (cu.ot >= ORDER_EVERY) { cu.ot -= ORDER_EVERY; if (!cu.order) { const n = cu.queue.shift(); cu.order = { cargo: n.cargo === 'goods' && !s.refinery.on ? 'grain' : n.cargo, qty: n.qty, got: 0, t: 0, done: 0 }; cu.queue.push(genOrder(s)); } }
    }
    for (const c of s.carts) if (c.ph !== 'idle') {
      if (isBlocked(s, c.to)) continue; // a felled log: the cart waits
      c.t += dt;
      const ct = cartT(s, c.to);
      if (c.t >= ct && c.ph === 'out') { c.ph = 'back'; c.t = 0; deliver(s, c, s.cultures.find(x => x.id === c.to)); }
      else if (c.t >= ct) {
        add(s, c.pay.res, c.pay.n); s.routes.push({ id: c.id, to: c.to, cargo: c.cargo, qty: c.qty, pay: c.pay, t0: c.t0, t1: s.time }); if (s.routes.length > ROUTE_KEEP) s.routes.shift(); if (s.region && s.region.roads.length) syncRoads(s);
        Object.assign(c, mkCart(c.id));
      }
    }
    for (const h of s.hexes) if (h.razing != null) {
      h.razing -= dt;
      if (h.razing <= 0) { pay(s, COSTS[h.building], +1); h.building = null; h.level = 0; delete h.razing; delete h.builtAt; }
    }
    for (const h of s.hexes) if (h.regrow != null && h.terrain === 'plain') { // forest regrows if left empty and unworked
      if (h.building || s.villagers.some(v => v.at.q === h.q && v.at.r === h.r)) h.regrow = 0;
      else if ((h.regrow += dt) >= REGROW_T) { h.terrain = 'forest'; h.regrow = 0; }
    }
    for (const v of s.villagers) {
      if (v.carry) { v.carryT -= dt; if (v.carryT <= 0) v.carry = null; }
      if (v.task === 'crouch') { v.pre -= dt * slow; if (v.pre <= 0) { v.task = 'walk'; } }
      if (v.task === 'walk') {
        if (!v.next) {
          if (v.at.q === v.target.q && v.at.r === v.target.r) { v.task = v.tun ? 'tun' : 'work'; v.work = 0; continue; }
          v.next = stepToward(v.at, v.target); v.t = 0;
        }
        v.t += dt * slow / WALK;
        if (v.t >= 1) { v.at = v.next; v.next = null; v.t = 0;
          if (v.at.q === v.target.q && v.at.r === v.target.r) { v.task = v.tun ? 'tun' : 'work'; v.work = 0; } }
      } else if (v.task === 'tun') { // below: the villager is on the rope lift or cutting the hex
        const b = s.below, d = b && b.dig;
        if (!d || d.worker !== v.id) { v.tun = false; v.task = 'idle'; v.target = null; continue; }
        d.prog += dt * slow * (hasUp(s, 'lamps') ? 2 : 1);
        if (d.prog >= BELOW_T) { b.lit.push(key(d.q, d.r)); b.dig = null; v.tun = false; v.task = 'idle'; v.target = null; }
      } else if (v.task === 'work') {
        const h = hexAt(s, v.at.q, v.at.r);
        if (!isWorkable(h)) { v.task = 'idle'; v.target = null; continue; }
        if (v.dig) { const m = h.mound; if (!m) { v.dig = false; v.task = 'idle'; v.target = null; continue; }
          m.worker = v.id; m.prog += dt * slow; if (m.prog >= DIG_T) finishDig(s, h, v); continue; }
        if (h.clear != null) {
          h.clear += dt * slow * (hasUp(s, 'scaffolds') ? 2 : 1);
          if (h.clear >= CLEAR_T) {
            h.terrain = 'plain'; h.regrow = 0; delete h.clear; add(s, 'timber', CLEAR_PAY);
            for (const o of s.villagers) if (o.at.q === h.q && o.at.r === h.r && !o.next) { o.task = 'idle'; o.target = null; }
          }
          continue;
        }
        v.work += dt * slow;
        const need = yieldTime(s, h);
        if (v.work >= need) {
          v.work -= need;
          add(s, RES_OF[h.terrain], 1);
          v.carry = RES_OF[h.terrain]; v.carryT = 1.8;
        }
      }
    }
  }
  return s;
}
