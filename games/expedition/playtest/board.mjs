import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path'; import fs from 'node:fs';
import { start } from '../../../studio/serve.mjs';
import { key, save } from './midgame.mjs';
const out = path.resolve(import.meta.dirname, '../.shots/q'); fs.mkdirSync(out, { recursive: true });
const server = await start(path.resolve(import.meta.dirname, '..'));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, save()]);
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(4000);
const shot = async n => { await page.screenshot({ path: path.join(out, n + '.png') }); };
await page.touchscreen.tap(412 * .25, 915 * .88); await page.waitForTimeout(2500);
  { let ok = false; for (let i = 0; i < 12 && !ok; i++) { ok = await page.evaluate(() => window.__game.startFold()); if (!ok) await page.waitForTimeout(1000); } if (!ok) console.log('fold refused (still in a visit?)'); }
  await page.waitForTimeout(1200); await shot('6-fold');
  await page.waitForTimeout(2500); await shot('7-region');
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
console.log(await page.evaluate(() => { const g = window.__game, r = []; g.world.realScene.traverse(o => { if (o.isSkinnedMesh && o.material.color.getHexString() !== 'ffffff') { const m = o.material; let sc = 1, p = o; while (p) { sc *= p.scale.x; p = p.parent; } r.push({ col: m.color.getHexString(), map: !!m.map, side: m.side, vc: m.vertexColors, sc, vis: o.visible, nrm: !!m.normalMap, metal: m.metalness, rough: m.roughness }); } }); return JSON.stringify(r); }));
await browser.close(); server.close();
