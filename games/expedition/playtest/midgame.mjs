// Playtest fixture: a mid-game save so /playtest frames show the P2 loop
// (granary charter, refinery running, 3 carts on the road, envoy orders, drift stages).
// Built from the pure logic in src/state.js; studio/shot.mjs loads it into localStorage.
import { newState, step, serialize, HALL } from '../src/state.js';

export const key = 'expedition.save';
export function save() {
  let s = newState();
  s.hall.level = 2;
  s.stock = { grain: 80, timber: 70, stone: 60 };
  const play = a => { s = step(s, a); };
  const tick = secs => { for (let t = 0; t < secs; t += 0.25) play({ type: 'tick', dt: 0.25 }); };
  play({ type: 'charter', kind: 'granary' });
  tick(31);                                   // carving finishes, refinery switches on
  play({ type: 'waystation' }); play({ type: 'waystation' });
  // Early trade so drift tracks have risen into their first stages.
  for (let i = 0; i < 3; i++) { s.stock.grain += 30; s.stock.stone += 10; play({ type: 'ship', cid: 'river', cargo: 'grain' }); play({ type: 'ship', cid: 'hills', cargo: 'stone' }); tick(25); }
  for (const cu of s.cultures) { cu.tracks.food += 30; cu.tracks.stone += 30; }
  tick(40);                                   // envoys arrive with orders, carts home
  s.stock = { grain: Math.min(s.stock.grain + 40, HALL[2].storage), timber: 60, stone: 40 };
  // Leave carts mid-road for the screenshots: one out, one coming back, one just leaving.
  play({ type: 'ship', cid: 'river', cargo: 'grain' }); tick(7);
  play({ type: 'ship', cid: 'hills', cargo: 'stone' }); tick(3);
  play({ type: 'ship', cid: 'river', cargo: 'goods' }); tick(1);
  s.startView = 'river'; // dev hook: the game opens inside the river visit so frames show it
  return serialize(s);
}
