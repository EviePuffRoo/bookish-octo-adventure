// Playtest fixture: a mid-game save so /playtest frames show the P2 loop
// (granary charter, refinery running, 3 carts on the road, envoy orders, drift stages).
// Built from the pure logic in src/state.js; studio/shot.mjs loads it into localStorage.
import { newState, step, serialize, HALL } from '../src/state.js';

export const key = 'expedition.save';
export function save() {
  let s = newState();
  s.hall.level = 2; // raised to III below: the save is mature so the fold seal is cracked and the fold can be played
  s.stock = { grain: 80, timber: 70, stone: 60 };
  const play = a => { s = step(s, a); };
  const tick = secs => { for (let t = 0; t < secs; t += 0.25) play({ type: 'tick', dt: 0.25 }); };
  play({ type: 'charter', kind: 'granary' });
  tick(31);                                   // carving finishes, refinery switches on
  play({ type: 'waystation' }); play({ type: 'waystation' });
  // Early trade so drift tracks have risen into their first stages.
  for (let i = 0; i < 3; i++) { s.stock.grain += 30; s.stock.stone += 10; play({ type: 'ship', cid: 'river', cargo: 'grain' }); play({ type: 'ship', cid: 'hills', cargo: 'stone' }); tick(25); }
  for (const cu of s.cultures) { cu.tracks.food = 70; cu.tracks.stone = 70; } // stage 2+ on food and stone
  tick(40);                                   // envoys arrive with orders, carts home
  s.stock = { grain: Math.min(s.stock.grain + 40, HALL[2].storage), timber: 60, stone: 40 };
  s.hall.level = 3; // maturity: Hall III + charter + a culture at stage 2
  // One cart mid-road, two free: shot.mjs's start tap lands on a stack and ships one,
  // so the 5-tap frame still has a cart to send.
  play({ type: 'ship', cid: 'hills', cargo: 'stone' }); tick(7);
  s.folded = true; // has folded once, so the stance stones stand on the culture plinths
  s.cultures[0].stance = 'patron'; s.cultures[0].perks = ['shipwrights']; // river: Patron with a perk medallion; hills stays Trade
  s.cultures[1].stance = 'teach'; s.blueprints = 3; s.teachAcc = 12; s.upgrades = ['vaults']; // hills: Teach, with scrolls in the rack and one upgrade carved
  s.startView = 'river'; // dev hook: the game opens inside the river visit so frames show it
  return serialize(s);
}

// Extra playtest frames (studio/shot.mjs runs this after 5-tap): fold to the region.
export async function extra(page, shot0, motion = async () => {}) {
  // P9 M2b: every frame also prints the renderer's draw calls and triangles for that view (PERF lines; shadow pass included)
  const shot = async n => { await shot0(n); const i = await page.evaluate(() => { const r = window.__game.world.renderer.info.render; return [r.calls, r.triangles]; }); console.log(`PERF ${n} calls=${i[0]} tris=${Math.round(i[1] / 1000)}k`); };
  // P4a: start a stance Reform on the river (Patron -> Trade) so a frame shows the Reform ring.
  await page.evaluate(() => window.__game.act({ type: 'stance', cid: 'river', to: 'trade' }));
  await page.waitForTimeout(1500); await shot('5b-stance');
  // P4a M2: the river turns Spy (foresight board, cloaked figure, a stolen scroll)
  await page.evaluate(() => { const c = window.__game.state.cultures[0]; c.reform = null; c.stance = 'spy'; c.stolen = ['watermill']; c.price = { grain: .8 }; });
  await page.waitForTimeout(1500); await shot('5c-spy');
  // P4a M3: the river holds Garrison with 5 fed grain carts of 10 (strength 5) in the last 5 minutes
  await page.evaluate(() => { const g = window.__game, c = g.state.cultures[0]; c.reform = null; c.stance = 'garrison'; c.fed = [{ t: g.state.time, n: 50 }]; });
  await page.waitForTimeout(2200); await shot('5c2-garrison');
  await page.evaluate(() => { const c = window.__game.state.cultures[0]; c.stance = 'spy'; });
  await page.waitForTimeout(1200);
  // Leave the river visit with the carved HOME arrow (bottom-left), then fold.
  const { width: W, height: H } = page.viewportSize(), HX = W < 600 ? .25 : .15;
  if (page.context()._options?.hasTouch) await page.touchscreen.tap(W * HX, H * 0.88); else await page.mouse.click(W * HX, H * 0.88);
  await page.waitForTimeout(1800); await shot('5d-rack');
  await page.evaluate(() => window.__game.setBp(true)); await page.waitForTimeout(1200); await shot('5e-blueprints');
  await page.evaluate(() => window.__game.setBp(false)); await page.waitForTimeout(800);
  // P6a M1: the strata drawer: the STRATA pull on the rim, the slide, a few hexes explored, a villager tunnelling (3s into the 8s job).
  await page.evaluate(() => window.__game.openDrawer()); await page.waitForTimeout(650); await shot('5f-drawer-sliding');
  await page.waitForTimeout(1800);
  await page.evaluate(() => { const g = window.__game, b = g.state.below; b.lit.push('1,0', '0,1', '-1,1', '1,-1', '0,-1', '-1,0'); b.hexes.find(h => h.q === 1 && h.r === 0).k = 'vein'; b.hexes.find(h => h.q === 0 && h.r === -1).k = 'cavern'; b.hexes.find(h => h.q === -1 && h.r === 0).k = 'soil';
    const t = b.hexes.find(h => h.k !== 'shaft' && !b.lit.includes(h.q + ',' + h.r) && g.state.below.hexes.some(n => n.k !== 'seep' && b.lit.includes(n.q + ',' + n.r) && Math.max(Math.abs(n.q - h.q), Math.abs(n.r - h.r), Math.abs(n.q + n.r - h.q - h.r)) === 1));
    g.act({ type: 'tunnel', q: t.q, r: t.r }); const v = g.state.villagers.find(x => x.tun); v.at = { q: 0, r: 0 }; v.next = null; v.task = 'tun'; g.state.below.dig.prog = 3.4; });
  await page.waitForTimeout(900); await shot('5g-drawer-open');
  // P6a M2: a mine, mushroom farm and cavern store below; a cavern hex tapped to show its option plaques; ore, the Smith panel and the ore stack in a visit.
  await page.evaluate(() => { const g = window.__game, s = g.state, b = s.below; s.stock.timber = 90; s.stock.stone = 60; s.stock.ore = 14; for (const k of ['0,1', '-1,1']) { if (!b.lit.includes(k)) b.lit.push(k); } for (const [q, r] of [[0, 1], [-1, 1]]) b.hexes.find(h => h.q === q && h.r === r).k = 'cavern';
    g.act({ type: 'bbuild', q: 1, r: 0, kind: 'mine' }); g.act({ type: 'bbuild', q: 0, r: 1, kind: 'mushroom' }); g.act({ type: 'bbuild', q: -1, r: -0, kind: 'cavstore' }); b.hexes.find(h => h.q === 1 && h.r === 0).made = 1; });
  await page.waitForTimeout(1200); await shot('5g2-below-built');
  { const p = await page.evaluate(() => { const g = window.__game, w = g.under.hexW(-1, 1, 0).clone().project(g.world.camera); return { x: (w.x + 1) / 2 * innerWidth, y: (1 - w.y) / 2 * innerHeight }; });
    if (page.context()._options?.hasTouch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); await page.waitForTimeout(1000); await shot('5g3-below-options'); }
  await page.evaluate(() => window.__game.closeDrawer()); await page.waitForFunction(() => window.__game.drU === 0, null, { timeout: 30000 }); await page.waitForTimeout(300);
  await page.waitForTimeout(600); await shot('5h-smith-panel');
  await page.evaluate(() => window.__game.visit('river')); await page.waitForTimeout(2200); await shot('5i-ore-visit');
  await page.evaluate(() => window.__game.visit(null)); await page.waitForTimeout(2200);
  { let ok = false; for (let i = 0; i < 12 && !ok; i++) { ok = await page.evaluate(() => window.__game.startFold()); if (!ok) await page.waitForTimeout(1000); } if (!ok) console.log('fold refused (still in a visit?)'); }
  await page.waitForTimeout(1200); await shot('6-fold');
  await page.waitForTimeout(2500); await shot('7-region');
  await motion('7-region');
  // P5 M1: the expedition yard: provision three legs, bearing N, set out; mid-trip (leg 1 charted), then back with sealed crates, then one opened by a tap.
  await page.evaluate(() => { const g = window.__game, s = g.state; s.stock.grain = 60; s.region.store.goods = 40; g.act({ type: 'explegs', n: 3 }); g.act({ type: 'expdial', b: 0 }); });
  await page.waitForTimeout(1200); await shot('7a0-yard');
  await page.evaluate(() => { const g = window.__game; g.act({ type: 'expgo' }); }); await page.waitForTimeout(1800); await shot('7a1-yard-rolling');
  await page.evaluate(() => { window.__game.state.expedition.t = 150; }); await page.waitForTimeout(1800); await shot('7a2-yard-out');
  await page.evaluate(() => { window.__game.state.expedition.t = 359.5; }); await page.waitForTimeout(3600); await shot('7a3-yard-crates');
  { const p = await page.evaluate(() => { const g = window.__game, v = g.region.yard.crateWorld()[0].clone().project(g.world.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; });
    if (page.context()._options?.hasTouch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); await page.waitForTimeout(1300); await shot('7a4-yard-open'); }
  await page.evaluate(() => { window.__game.state.region.trkN = (window.__game.state.region.trkN || 0) + 1; }); await page.waitForTimeout(1500); await shot('7b-trickle');
  // P4b M1: the Salt Caravans arrive (10 min after the fold), camp on an outer tile and claim three tiles.
  await page.evaluate(() => { window.__game.state.saltT = 599.8; }); await page.waitForTimeout(1800); await shot('7c-salt-camp');
  for (let i = 0; i < 3; i++) { await page.evaluate(() => { window.__game.state.salt.next = 0; }); await page.waitForTimeout(500); }
  await page.waitForTimeout(1500); await shot('7d-salt-claims');
  // P4b M2: the river holds Garrison (5), the next Salt caravan is spied, a caravan walks in and fights, then a lost fight blocks the road.
  await page.evaluate(() => { const g = window.__game, st = g.state, r = st.cultures.find(c => c.id === 'river'), sa = st.cultures.find(c => c.id === 'salt'); for (const c of st.cultures) if (c.id !== 'salt') { c.reform = null; c.stance = 'garrison'; c.fed = [{ t: st.time, n: 50 }]; } sa.reform = null; sa.stance = 'spy'; st.salt.cT = 40; st.salt.next = 999; st.syndicate.members[0].favour.player = 5; st.syndicate.members[1].favour.player = 9; }); // P7d: two regarded allies will lend squads
  await page.waitForTimeout(1500); await shot('7e-salt-spy');
  await page.evaluate(() => { window.__game.state.salt.cT = 88.5; });
  await page.waitForFunction(() => window.__game.state.salt.caravans.length > 0, null, { timeout: 8000 }).catch(() => console.log('no caravan'));
  await page.waitForTimeout(2500); await shot('7f-caravan-walk');
  await page.waitForFunction(() => window.__game.state.salt.caravans.some(c => c.ph === 'fight'), null, { timeout: 40000 }).catch(() => console.log('no fight reached'));
  await page.waitForTimeout(2500); await shot('7g-fight');
  // P4c M1: TAKE COMMAND stone, the board dive, a squad selected with chalk rings, a move, a brace, MARCH turns, the result.
  await page.waitForTimeout(500); await shot('7g2-offer');
  await page.evaluate(() => window.__game.act({ type: 'command' })); await page.waitForTimeout(1800); await shot('7g3-board');
  await page.evaluate(() => { const g = window.__game; g.region.board.select(g.state.command.squads[0].id); }); await page.waitForTimeout(700); await shot('7g4-rings');
  await page.evaluate(() => { const g = window.__game, c = g.state.command, m = g.squadMoves(c.squads[0].id)[0]; if (m) g.act({ type: 'cmdmove', id: c.squads[0].id, q: m.q, r: m.r }); if (c.squads[1]) g.act({ type: 'cmdbrace', id: c.squads[1].id }); g.region.board.select(null); });
  await page.waitForTimeout(1300); await shot('7g5-moved');
  await page.evaluate(() => { const g = window.__game; g.act({ type: 'cmdmarch' }); g.region.board.pressMarch(g.clock); }); await page.waitForTimeout(1500); await shot('7g6-march');
  await page.evaluate(() => { const g = window.__game; if (g.state.command && !g.state.command.over) g.act({ type: 'cmdmarch' }); }); await page.waitForTimeout(1300); await shot('7g6b-clash');
  await page.evaluate(() => { const g = window.__game; if (g.state.command && !g.state.command.over) { g.act({ type: 'cmdauto' }); g.region.board.pressAuto(g.clock); } });
  await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 8 && g.state.command && !g.state.command.over; i++) g.act({ type: 'cmdmarch' }); });
  await page.waitForTimeout(1200); await shot('7g7-over');
  await page.waitForTimeout(4500); await shot('7h-result');
  await page.evaluate(() => { const st = window.__game.state; st.blocks = [{ q: 0, r: -1, t: 70 }]; });
  await page.waitForTimeout(2500); await shot('7i-block');
  // P3 M3: fill the store, found settlements by the roads, lay a road to a third, frame the region, then dive in and pull out.
  await page.evaluate(() => { const g = window.__game; g.state.region.store = { goods: 80, timber: 140, stone: 40 }; const t = g.state.region.tiles; const ok = () => t.filter(x => x.sid == null && g.canFound(x.q, x.r));
    const f = ok()[0]; g.act({ type: 'found', q: f.q, r: f.r }); const p = ok().find(x => Math.max(Math.abs(x.q - f.q), Math.abs(x.r - f.r), Math.abs(x.q + x.r - f.q - f.r)) === 1) || ok()[0]; g.act({ type: 'found', q: p.q, r: p.r });
    const r = g.state.region.tiles.find(x => x.sid == null && g.canRoad(x.q, x.r) && !g.canFound(x.q, x.r)) || g.state.region.tiles.find(x => x.sid == null && g.canRoad(x.q, x.r)); if (r) g.act({ type: 'road', q: r.q, r: r.r }); });
  await page.waitForTimeout(400); await shot('8a-founding');
  await page.waitForTimeout(2200); await shot('8-founded');
  await page.evaluate(() => { const g = window.__game, t = g.state.region.tiles.find(x => x.sid === 1); g.enterTile(t); });
  await page.waitForTimeout(700); await shot('9-dissolve');
  await page.waitForTimeout(2400); await shot('9-settlement');
  // P5 M2: a dig mound in the settlement, tapped (a villager digs it, 30s), the shard carried west; then the vitrine opened, a shard bought with dust.
  await page.evaluate(() => { const g = window.__game, s = g.state, free = x => !x.building && !x.site && (x.q || x.r), h = s.hexes.filter(x => x.terrain === 'rock' && free(x)).sort((a, b) => Math.hypot(a.q, a.r) - Math.hypot(b.q, b.r))[0] || s.hexes.find(x => x.terrain === 'forest' && free(x)); h.mound = { prog: 0, paid: false, worker: null, t0: s.time }; s.stock.stone = 20; window.__moundHex = { q: h.q, r: h.r };
    s.relics.shards = { basalt: 2, linen: 1, marble: 2, jade: 1 }; s.relics.done = ['oakcart', 'moss', 'gilded']; s.relics.shards.oakcart = 3; s.relics.shards.moss = 3; s.relics.shards.gilded = 3; s.relics.dust = 15; });
  await page.waitForTimeout(1500); await shot('9a-mound');
  { const p = await page.evaluate(() => { const g = window.__game, h = window.__moundHex, v = g.digs.posOf(h.q, h.r).project(g.world.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight + 18 }; });
    if (page.context()._options?.hasTouch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); }
  await page.waitForTimeout(3500); await shot('9b-digging');
  await page.evaluate(() => { const h = window.__game.state.hexes.find(x => x.mound); if (h) h.mound.prog = 29.5; });
  await page.waitForTimeout(1800); await shot('9c-shard-carried');
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__game.openVit()); await page.waitForTimeout(2200); await shot('9d-vitrine');
  { const p = await page.evaluate(() => { const g = window.__game, w = g.vit.slotWorld('jade').project(g.world.camera); return { x: (w.x + 1) / 2 * innerWidth, y: (1 - w.y) / 2 * innerHeight }; });
    if (page.context()._options?.hasTouch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); }
  await page.waitForTimeout(700); await shot('9e-buy-flying'); await page.waitForTimeout(1200); await shot('9f-bought');
  await page.evaluate(() => window.__game.closeVit()); await page.waitForTimeout(1800);
  // P4b M1: visit the SALT camp plinth (stance stone, cargo stacks, drift).
  await page.evaluate(() => window.__game.visit('salt')); await page.waitForTimeout(2200); await shot('10-salt-visit');
  // P6b M1: the flood (10 hexes explored below), then a harbour on a coastal tile with its ship.
  await page.evaluate(() => window.__game.visit(null)); await page.waitForTimeout(2200);
  { let ok = false; for (let i = 0; i < 12 && !ok; i++) { ok = await page.evaluate(() => { const g = window.__game; return g.foldP >= 1 || g.startFold(); }); if (!ok) await page.waitForTimeout(1000); } }
  await page.waitForTimeout(3200);
  await page.evaluate(() => { const g = window.__game, s = g.state, b = [s, ...s.settlements].find(x => x && x.below).below; for (let i = 0; i < 12; i++) { const k = '6,' + i; if (!b.lit.includes(k)) b.lit.push(k); } });
  await page.waitForTimeout(900); await shot('11a-flood');
  await page.waitForTimeout(3000); await shot('11b-sea');
  await motion('11b-sea');
  await page.evaluate(() => { const g = window.__game, st = g.state, T = st.region.tiles; st.region.store = { goods: 80, timber: 140, stone: 90, ore: 0 };
    for (const [q, r] of [[2, 0], [-2, 1], [1, 1], [-2, 0], [2, -1], [0, 2]]) { if (st.region.tiles.find(t => t.q === q && t.r === r && t.sid > 0)) break;
      if (!g.canFound(q, r)) for (const [dq, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]) if (g.canRoad(q - dq, r - dr)) { g.act({ type: 'road', q: q - dq, r: r - dr }); if (g.canFound(q, r)) break; }
      if (g.canFound(q, r)) { g.act({ type: 'found', q, r }); break; } }
    const c = g.state.region.tiles.find(t => t.sid > 0 && [[2, 0], [-2, 1], [1, 1], [-2, 0], [2, -1], [0, 2]].some(([q, r]) => q === t.q && r === t.r)); window.__coast = c ? { q: c.q, r: c.r } : null; });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__game, c = window.__coast; if (c) g.region.sea.select(c, g.clock); }); await page.waitForTimeout(900); await shot('11c-harbour-tablet');
  await page.evaluate(() => { const g = window.__game, c = window.__coast; if (c) { g.act({ type: 'harbour', q: c.q, r: c.r }); g.region.sea.select(null, g.clock); } }); await page.waitForTimeout(2200); await shot('11d-harbour');
  await page.evaluate(() => { const g = window.__game, c = window.__coast, p = c && g.region.sea.quayPos(c.q, c.r); if (p) { g.rcam.x = p.x * .6; g.rcam.z = p.z * .5; g.rcam.dist *= .6; } }); await page.waitForTimeout(1500); await shot('11e-harbour-close');
  // P6b M2: the Isle folk (tablet, a ship at sea), a fishery on a sea hex beside the harbour.
  await page.evaluate(() => { const g = window.__game; g.fitRegion && g.fitRegion(); g.rcam.x = 0; g.rcam.z = 1.2; g.rcam.dist = g.rcam.max * .8; g.state.region.store = { goods: 40, timber: 60, stone: 40, ore: 0, grain: 12 }; g.region.sea.selectIsle(0, g.clock); }); await page.waitForTimeout(1500); await shot('12a-isle-tablet');
  await page.evaluate(() => { const g = window.__game; g.act({ type: 'sail', isle: 0, cargo: 'timber' }); g.act({ type: 'sail', isle: 0, cargo: 'grain' }); g.state.sea.ships.forEach(s => { if (s.ph === 'out') s.t = 14; }); g.region.sea.selectIsle(null, g.clock); g.region.sea.select(null, g.clock); }); await page.waitForTimeout(1200); await shot('12b-ship-at-sea');
  await page.evaluate(() => { const g = window.__game, c = g.state.cultures.find(x => x.id === 'isle'); c.tracks.wood = 60; g.state.sea.pearls = 6; g.state.sea.ships.forEach(s => { s.t = 5; }); g.act({ type: 'fishery', i: window.__fishI = (g.sites ? g.sites()[0] : 1) }); g.region.sea.selectFish(window.__fishI, g.clock); }); await page.waitForTimeout(1500); await shot('12c-fishery');
  await page.evaluate(() => { const g = window.__game; g.region.sea.select(null, g.clock); g.region.sea.selectIsle(1, g.clock); }); await page.waitForTimeout(1200); await shot('12d-isle-stages');
}
