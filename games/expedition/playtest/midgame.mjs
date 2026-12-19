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
  s.startView = 'river'; // dev hook: the game opens inside the river visit so frames show it
  return serialize(s);
}

// Extra playtest frames (studio/shot.mjs runs this after 5-tap): fold to the region.
export async function extra(page, shot) {
  // Leave the river visit with the carved HOME arrow (bottom-left), then fold.
  const { width: W, height: H } = page.viewportSize(), HX = W < 600 ? .25 : .15;
  if (page.context()._options?.hasTouch) await page.touchscreen.tap(W * HX, H * 0.88); else await page.mouse.click(W * HX, H * 0.88);
  await page.waitForTimeout(1800);
  if (!await page.evaluate(() => window.__game.startFold())) console.log('fold refused (still in a visit?)');
  await page.waitForTimeout(1200); await shot('6-fold');
  await page.waitForTimeout(2500); await shot('7-region');
  // P3 M2: fill the store, found two settlements, dive into one, and pull back out.
  await page.evaluate(() => { const g = window.__game; g.state.region.store = { goods: 40, timber: 90, stone: 10 }; const t = g.state.region.tiles; const pick = k => t.find(x => x.kind === k && x.sid == null && g.canFound(x.q, x.r));
    g.act({ type: 'found', q: pick('forest').q, r: pick('forest').q === undefined ? 0 : pick('forest').r }); const p = pick('plains'); g.act({ type: 'found', q: p.q, r: p.r }); });
  await page.waitForTimeout(2600); await shot('8-founded');
  await page.evaluate(() => { const g = window.__game, t = g.state.region.tiles.find(x => x.sid === 1); g.enterTile(t); });
  await page.waitForTimeout(2800); await shot('9-settlement');
}
