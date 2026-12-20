// P7a member engine: a member runs a full settlement on the same pure step(), through the same actions as the player.
// A utility AI scores every legal action, weighted by personality; it acts every 4-12s and takes a 20-60s break now and then.
// Pure and deterministic: a member's hand is part of the member (seeded rng, saved), and it advances in fixed 0.25s steps whatever dt arrives.
import { settlementOf, caps, FAV_MAX, step, BUILDINGS, COSTS, HALL, CHARTERS, RES_OF, isWorkable, canBuild, canAfford, canUpgrade, costOk, canCarve, canFold, canShip, cargoAvail, canWaystation, canStance,
  canFound, foundOk, canRoad, roadOk, foundedCount, maxFounded, canSetOut, canBuyUp, upgradeList, stanceOf, priceOf, dist, hexAt, maxLegs } from './state.js';

export const HAND_STEP = 0.25, ACT_MIN = 4, ACT_MAX = 12, BREAK_MIN = 20, BREAK_MAX = 60, LOG_KEEP = 8;
const nextR = h => { h.rng = (h.rng * 16807) % 2147483647; return h.rng / 2147483647; };
const STANCE_PICK = ['trade', 'teach', 'spy', 'patron'];

// every legal move with a base utility; traits tilt it. `action` may be a list played in order (set the dial, then go).
export function candidates(m, rnd) {
  const s = m.state, T = m.traits, out = [], push = (cat, action, score) => out.push({ cat, action, score });
  const home = { q: 0, r: 0 }, nv = s.villagers.length;
  // assign: an idle villager to the hex that serves the scarcest stock, a built hex first, near the Hall, not already crowded
  const idle = s.villagers.find(v => v.task === 'idle' && !v.target && !v.dig && !v.tun);
  if (idle) {
    const want = res => 1 / (1 + (s.stock[res] || 0) / 20) + (res === 'grain' && s.stock.grain < nv * 3 ? .6 : 0) + (m.charter && CHARTERS[m.charter] && CHARTERS[m.charter].res === res ? .5 * T.focus : 0);
    let best = null, bs = -1e9;
    for (const h of s.hexes) { if (!isWorkable(h) || h.clear != null || h.razing != null || h.mound) continue;
      const crowd = s.villagers.filter(v => v.target && v.target.q === h.q && v.target.r === h.r).length;
      const sc = (h.building ? 2 : 0) + want(RES_OF[h.terrain]) - .15 * dist(h, home) - 1.5 * crowd + rnd() * .05;
      if (sc > bs) { bs = sc; best = h; } }
    if (best) push('assign', { type: 'assign', id: idle.id, q: best.q, r: best.r }, 1.0);
  }
  // build: the nearest legal hex of each affordable kind; need and thrift decide
  const farms = s.hexes.filter(h => h.building === 'farm').length;
  for (const k of Object.keys(BUILDINGS)) { if (!canAfford(s, k)) continue;
    const hs = s.hexes.filter(h => canBuild(s, h.q, h.r, k)).sort((a, b) => dist(a, home) - dist(b, home) || a.q - b.q || a.r - b.r); if (!hs.length) continue;
    const c = COSTS[k], cost = Object.values(c).reduce((a, b) => a + b, 0), need = k === 'farm' ? (s.stock.grain < 25 ? .3 : 0) : k === 'lumber' ? (s.stock.timber < 25 ? .3 : 0) : k === 'quarry' ? (s.stock.stone < 15 ? .3 : 0) : k === 'mill' ? (farms >= 2 ? .15 : -.2) : (nv >= HALL[s.hall.level].cap ? .2 : -.1);
    push('build', { type: 'build', q: hs[0].q, r: hs[0].r, kind: k }, .55 + need - T.thrift * cost / 80); }
  // upgrade: the Hall, the charter, the fold, blueprints
  if (canUpgrade(s)) { const nl = s.hall.level + 1, c = HALL[nl].cost; if (costOk(s, c) && s.stock.grain - c.grain >= nv) push('upgrade', { type: 'upgrade' }, .85 - .25 * T.thrift); }
  if (m.charter && s.hall.level >= 2 && !s.charter.kind && canCarve(s, m.charter)) push('upgrade', { type: 'charter', kind: m.charter }, .9);
  if (s.scale === 'tile' && canFold(s)) push('upgrade', { type: 'fold' }, .6 + .3 * T.boldness);
  { const id = upgradeList(s).filter(i => canBuyUp(s, i))[0]; if (id) push('upgrade', { type: 'blueprint', id }, .5); }
  // ship: stock beyond a thrift-sized reserve goes to the culture whose order it fills, else the best price
  const keep = { grain: 10 + nv * 2 + 20 * T.thrift, timber: 5 + 15 * T.thrift, stone: 5 + 10 * T.thrift, goods: 0, ore: 1e9 };
  { let best = null;
    for (const cu of s.cultures) for (const c of ['goods', 'grain', 'timber', 'stone']) { if (cu.id === 'isle' || !canShip(s, cu.id, c) || cargoAvail(s, c) - keep[c] < 5) continue;
      const o = cu.order, sc = .35 + .45 * T.generosity + (o && !o.done && o.cargo === c ? .3 : 0) + (c === 'goods' ? .2 : 0) + (priceOf(cu, c) - 1) * .2 + rnd() * .03;
      if (!best || sc > best.score) best = { cat: 'ship', action: { type: 'ship', cid: cu.id, cargo: c }, score: sc }; }
    if (best) out.push(best); }
  if (canWaystation(s) && s.stock.timber - 12 >= keep.timber) push('ship', { type: 'waystation' }, .3 + .2 * T.generosity);
  // stance: each culture has a stance this member settles on from its traits (patron if generous, spy if bold, teach if thrifty, else trade)
  if (s.folded) for (const cu of s.cultures) { if (cu.id === 'isle') continue;
    const tilt = { trade: .3 + .2 * T.focus, teach: T.thrift, spy: T.boldness, patron: T.generosity }, h = (cu.id.charCodeAt(0) % 5) / 40;
    const to = STANCE_PICK.slice().sort((a, b) => tilt[b] + (b === 'patron' ? h : 0) - tilt[a] - (a === 'patron' ? h : 0))[0];
    if (to !== stanceOf(cu) && canStance(s, cu.id, to)) push('stance', { type: 'stance', cid: cu.id, to }, .15 + .35 * T.boldness); }
  // found + road: bold members spread out; a road goes where a settlement could stand
  if (s.scale === 'region' && s.active === 0 && foundedCount(s) < maxFounded(s)) {
    const ts = s.region.tiles.slice().sort((a, b) => dist(a, home) - dist(b, home) || a.q - b.q || a.r - b.r), f = foundOk(s) ? ts.find(t => canFound(s, t.q, t.r)) : null;
    if (f) push('found', { type: 'found', q: f.q, r: f.r }, .45 + .4 * T.boldness);
    else if (roadOk(s)) { const r = ts.find(t => canRoad(s, t.q, t.r)); if (r) push('found', { type: 'road', q: r.q, r: r.r }, .35 + .3 * T.boldness); } }
  // expedition: open sealed crates, or set out (bold members send longer trips)
  if (s.expedition && s.expedition.finds.length) push('expedition', { type: 'expopen', i: 0 }, .6);
  { const legs = Math.max(1, Math.min(maxLegs(s), 1 + Math.round(T.boldness * 2)));
    if (s.folded && canSetOut(s, legs)) push('expedition', [{ type: 'explegs', n: legs }, { type: 'expdial', b: Math.floor(rnd() * 6) }, { type: 'expgo' }], .3 + .5 * T.boldness); }
  return out;
}

// one decision: argmax of utility + focus stickiness (a focused member keeps at one kind of work) + a little seeded noise
export function decide(m) {
  const h = m.hand, rnd = () => nextR(h), T = m.traits, cs = candidates(m, rnd);
  let best = null, bs = .1;
  for (const c of cs) { const sc = c.score + (c.cat === h.cat ? .25 * T.focus : 0) + rnd() * .3 * (1 - T.focus * .6); if (sc > bs) { bs = sc; best = c; } }
  return best;
}

function act(m) {
  const h = m.hand, c = decide(m), r = nextR(h);
  h.t = ACT_MIN + (ACT_MAX - ACT_MIN) * r * (1 - .35 * m.traits.boldness); // 4-12s, bold members lean quick
  if (!c) return;
  for (const a of [].concat(c.action)) m.state = step(m.state, a);
  h.cat = c.cat; h.acts++; const A = [].concat(c.action).pop();
  m.log.push({ t: Math.round(m.state.time * 10) / 10, cat: c.cat, type: A.type, ...(A.kind ? { kind: A.kind } : {}), ...(A.cid ? { cid: A.cid, cargo: A.cargo } : {}) }); if (m.log.length > LOG_KEEP) m.log.shift();
  if (nextR(h) < .08 + (1 - m.traits.focus) * .12) h.brk = BREAK_MIN + (BREAK_MAX - BREAK_MIN) * nextR(h); // a break: the settlement keeps ticking, the hand rests
}

// what the main thread tells a member each tick: the player's need (null when comfortable), the member's regard for you, and parcels that reached its hall
// P7b M2: `favs[id]` is the member's whole favour table (player and each other member), `needs` lists every settlement that is running low (the player is id 0), `perks` the finished works
// P7c: a rival member hears only about its own syndicate's works (`c.rv[id]`): it gives nothing to you and takes nothing from you
export const ctxFor = (m, c) => { if (c && c.rv && c.rv[m.id]) { const r = c.rv[m.id]; return { need: null, fav: 0, favM: {}, others: [], give: [], works: r.works, perks: r.perks || null }; }
  const fm = c && c.favs && c.favs[m.id] || {};
  return { need: c && c.need || null, fav: fm.player || 0, favM: fm, others: c && c.needs ? c.needs.filter(n => n.id !== m.id) : [], give: c && c.give ? c.give.filter(g => g.mid === m.id) : [], works: c && c.works || [], perks: c && c.perks || null }; };
// a member fills a need in turn: sooner the higher its regard for you and its generosity, out of stock beyond a thrift-sized reserve.
// P7b M2: it helps whoever it holds in the highest regard among those running low (you, or another member), so favour decides who is helped.
function gift(m, ctx) {
  const T = m.traits, fav = Math.max(0, Math.min(FAV_MAX, ctx.fav || 0)); m.gt = (150 - 80 * fav / FAV_MAX) / (.4 + T.generosity);
  const cs = []; if (ctx.need) cs.push({ to: 0, cargo: ctx.need, w: (ctx.fav || 0) + 1 }); // a small edge to the player, who is the one playing
  for (const o of ctx.others || []) cs.push({ to: o.id, cargo: o.cargo, w: (ctx.favM && ctx.favM[o.id]) || 0 });
  const hs = settlementOf(m.state, 0), keep = 15 + 15 * T.thrift, n = T.generosity > .6 ? 20 : 10;
  const ok = hs && cs.filter(c => c.w > -3 && (hs.stock[c.cargo] || 0) - keep >= n).sort((a, b) => b.w - a.w || a.to - b.to)[0];
  if (!ok) { m.gt = 30; return; }
  hs.stock[ok.cargo] -= n; m.seq = (m.seq || 0) + 1; m.out.push({ seq: m.seq, cargo: ok.cargo, n, to: ok.to, t: Math.round(m.state.time * 10) / 10 }); if (m.out.length > 6) m.out.shift();
}
// P7b: a member hands stock to a Great Work in turn: sooner the more generous, out of stock beyond a thrift-sized reserve, to the work it can fill best
function workGive(m, ctx) {
  const T = m.traits, hs = settlementOf(m.state, 0); m.wt = 90 - 40 * T.generosity; if (!hs || !ctx.works || !ctx.works.length) { m.wt = 25; return; }
  const keep = { timber: 10 + 15 * T.thrift, stone: 8 + 10 * T.thrift, goods: 1 }, cap = T.generosity > .6 ? 20 : 10; let best = null, bs = 0;
  for (const e of ctx.works) { const have = cargoAvail(m.state, e.cargo) - keep[e.cargo], n = Math.min(cap, Math.floor(have), e.n); if (n < Math.min(5, e.n)) continue; const sc = n + (e.cargo === 'goods' ? 3 : 0) + (m.charter && CHARTERS[m.charter] && CHARTERS[m.charter].res === e.cargo ? 2 : 0); if (sc > bs) { bs = sc; best = { ...e, n }; } }
  if (!best) { m.wt = 25; return; }
  if (best.cargo === 'goods') m.state.refinery.goods -= best.n; else hs.stock[best.cargo] -= best.n;
  m.wseq = (m.wseq || 0) + 1; m.wout.push({ seq: m.wseq, kind: best.kind, cargo: best.cargo, n: best.n }); if (m.wout.length > 6) m.wout.shift();
}
// advance a member by dt play-seconds (any dt: it runs in fixed steps and keeps the remainder)
export function tickMember(m0, dt, ctx = {}) {
  const m = { ...m0, hand: { ...m0.hand }, log: m0.log.slice(), out: (m0.out || []).slice(), wout: (m0.wout || []).slice() }, h = m.hand; h.acc += dt;
  if (ctx.give && ctx.give.length) { m.state = JSON.parse(JSON.stringify(m.state)); const hs = settlementOf(m.state, 0), cp = caps(hs).storage; for (const g of ctx.give) hs.stock[g.cargo] = Math.min(cp, (hs.stock[g.cargo] || 0) + g.qty); }
  if (ctx.perks) m.state.perks = ctx.perks;
  if (m.gt == null) m.gt = 60 + (m.id * 17) % 40;
  if (m.wt == null) m.wt = 50 + (m.id * 23) % 40;
  while (h.acc >= HAND_STEP - 1e-9) {
    h.acc -= HAND_STEP; m.state = step(m.state, { type: 'tick', dt: HAND_STEP });
    m.gt -= HAND_STEP; if (m.gt <= 0) gift(m, ctx);
    m.wt -= HAND_STEP; if (m.wt <= 0) workGive(m, ctx);
    if (h.brk > 0) { h.brk = Math.max(0, h.brk - HAND_STEP); continue; }
    h.t -= HAND_STEP; if (h.t <= 0) act(m); }
  return m;
}
