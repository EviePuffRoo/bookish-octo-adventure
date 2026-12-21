// P9 M2: building prefabs assembled from Quaternius kit pieces (units: kit metres, a wall segment is 2 wide x 3 tall),
// each baked into one merged mesh per material and scaled to hex size (KS). Every prefab has 3+ storybook touches:
// crooked chimney, ivy, flower box, lantern, shutters, banner, wagon, barrels.
import * as THREE from 'three';
import { bake, piece } from './models.js';

export const KS = .185; // kit metre -> hex units (a 4m cottage is .74 wide on a 1.73 hex)
const PI = Math.PI;
const scaled = (g, k = KS) => { g.children.forEach(m => m.geometry.scale(k, k, k)); return g; };
export const millSails = () => { const P = [['Barrel', 0, -.45, 0, 0, .8, PI / 2]]; for (let i = 0; i < 4; i++) { const th = i * PI / 2; P.push(['Prop_WoodenFence_Single', -Math.sin(th) * 1.45, Math.cos(th) * 1.45, 0, 0, [1.1, 2.6, 1], 0, th + PI / 2]); } const g = bakeS(P), o = new THREE.Group(); o.add(g); o.position.set(0, 4.3 * KS, 2.75 * KS); return o; };
export const bakeS = (parts, k = KS) => scaled(bake(parts), k);

// walls of a w x d (segments) building with `floors` storeys. front(i, floor) / side(i, floor) pick the piece for each segment.
// The kit's outer face is -z, so walls are turned to face outward. Door and window openings get their door / glass here.
export function shell(w, d, floors, front, side, back = side, o = {}) {
  const P = [], put = (name, x, y, z, ry) => {
    P.push([name, x, y, z, ry]);
    const lx = Math.cos(ry), lz = -Math.sin(ry);
    if (/Door_Round/.test(name)) P.push([o.door || 'Door_1_Round', x - lx * .55, y, z - lz * .55, ry]);
    else if (/Window_Wide_Round/.test(name)) P.push(['Window_Wide_Round1', x, y, z, ry]);
    else if (/Window_Thin_Round/.test(name)) P.push(['Window_Thin_Round1', x, y, z, ry]);
  };
  for (let f = 0; f < floors; f++) {
    const y = f * 3;
    for (let i = 0; i < w; i++) { const x = -w + 1 + 2 * i; put(front(i, f, w), x, y, d, PI); put(back(i, f, w), -x, y, -d, 0); }
    for (let j = 0; j < d; j++) { const z = -d + 1 + 2 * j; put(side(j, f, d), w, y, z, -PI / 2); put(side(j, f, d), -w, y, -z, PI / 2); }
    for (const [cx, cz] of [[w, d], [-w, d], [w, -d], [-w, -d]]) P.push(['Corner_Exterior_Wood', cx, y, cz, 0]);
  }
  return P;
}
const W = {
  door: 'Wall_Plaster_Door_Round', win: 'Wall_Plaster_Window_Wide_Round', flat: 'Wall_Plaster_Straight', grid: 'Wall_Plaster_WoodGrid',
  sdoor: 'Wall_UnevenBrick_Door_Round', swin: 'Wall_UnevenBrick_Window_Wide_Round', stone: 'Wall_UnevenBrick_Straight',
};
function cottage(o = {}) {
  const w = o.w || 2, d = o.d || 2, fl = o.floors || 1, di = o.doorAt ?? 0, st = !!o.stone, ry = fl * 3;
  const fr = (i, f) => f === 0 && i === di ? (st ? W.sdoor : W.door) : (i + f) % 2 || w === 1 ? (st ? W.swin : W.win) : (st ? W.stone : W.flat);
  const sd = (j, f) => (j + f) % 2 ? (st ? W.stone : W.grid) : (st ? W.swin : W.win), bk = i => i % 2 ? (st ? W.stone : W.grid) : (st ? W.stone : W.flat);
  const P = shell(w, d, fl, fr, sd, bk, {});
  const rw = 2 * w, rd = 2 * d;
  P.push([`Roof_RoundTiles_${rw}x${rd}`, 0, ry, 0, 0], [`Roof_Front_Brick${rw}`, 0, ry, d, PI], [`Roof_Front_Brick${rw}`, 0, ry, -d, 0]);
  return { P, w, d, ry, dx: -w + 1 + 2 * di };
}
// a log lying along x (or z with ry = 0); the kit's ridge log sits 4.55m up, so lift it back down
const log = (x, y, z, ry = PI / 2, len = .14) => ['Roof_Log', x, y - 1.82, z, ry, [.4, .4, len]];

// ---- the storybook set ----
export const PREFABS = {
  house() { // cottage: crooked chimney, ivy, flower garden, lit windows, shutters, lantern, rain barrel
    const { P, w, d, ry, dx } = cottage({ w: 2, d: 2, floors: 1 });
    P.push(['Prop_Chimney', w - 1.1, ry - .5, -.5, .3, 1, .04, .08], ['Prop_Vine1', -w + .1, 3, d + .1, PI, 1.2], ['Prop_Vine4', w - .7, 2.8, d + .1, PI, 1.1],
      ['WindowShutters_Wide_Round_Open', 1.0, 0, d, PI], ['Lantern_Wall', dx + 1.45, 1.9, d + .15, PI, 1.4], ['Flower_3_Group', dx + .8, 0, d + .8, 0, 1], ['Flower_4_Single', -w - .7, 0, d - .5, 1, 1.2], ['Flower_3_Single', w + .6, 0, d - .3, 1, 1.2]);
    return bakeS(P);
  },
  farm() { // farmhouse with a barn-red lean, crates and apples, a scarecrow, a hay-gold crop field
    const { P, w, d, ry } = cottage({ w: 2, d: 2, floors: 1, doorAt: 1 });
    for (const q of P) { q[1] -= 2.4; q[3] -= 1.6; } // house sits back-left
    P.push(['Prop_Chimney2', -2.4 + 1.2, ry - .6, -1.6 - .4, -.4, 1, 0, -.06], ['Barrel', -.2, 0, 1.0, .3, .9], ['Prop_Crate', .9, 0, .6, .4, .7], ['Prop_Crate', 1.0, 0, 1.4, -.2, .6], ['Bag', -.9, 0, 1.4, 0, 1],
      ['Prop_WoodenFence_Single', 4.2, 0, 0, PI / 2], ['Prop_WoodenFence_Single', 4.2, 0, -2, PI / 2], ['Prop_WoodenFence_Single', 4.2, 0, 2, PI / 2], ['Dummy', 3.1, 0, -1.2, .5, 1.0], ['Flower_3_Group', -4.2, 0, 0.3, 0, 1], ['Prop_Vine2', -2.4 - w + .2, 2.8, -1.6 + d + .1, PI, 1]);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) P.push(['@crop', 1.0 + r * .72, 0, -2.0 + c * 1.1, (r * 7 + c * 3) % 6, 1.0]);
    return bakeS(P);
  },
  lumber() { // open timber shed, log piles, a chopping stump, hanging lantern
    const P = [], w = 2, d = 2;
    for (const [x, z] of [[w, d], [-w, d], [w, -d], [-w, -d]]) P.push(['Corner_Exterior_Wood', x, 0, z, 0, [1.4, 1, 1.4]]);
    P.push(['Roof_RoundTiles_4x4', 0, 3, 0, 0], ['Roof_Front_Brick4', 0, 3, d, PI], ['Roof_Front_Brick4', 0, 3, -d, 0], ['Wall_Plaster_Straight', 0, 0, -d + .1, 0], ['Workbench', .3, 0, -.4, 0, 1], ['Bench', -.8, 0, .5, .4, 1],
      ['Axe_Bronze', -.4, 1.0, .9, .6, 1.2, 0, 1.2]);
    for (let i = 0; i < 4; i++) P.push(log(-3.6 + (i % 2) * .5, .45 + Math.floor(i / 2) * .8, 3.0 - i * .25, PI / 2, .13));
    for (let i = 0; i < 3; i++) P.push(log(3.6, .45 + (i > 1 ? .75 : 0), -2.0 + (i % 2) * .9 + (i > 1 ? .45 : 0), 0, .1));
    P.push(['Bucket_Wooden_1', 3.3, 0, 2.7, 0, 1], ['Mushroom_Common', -4.2, 0, -2.5, 0, 1.2]);
    return bakeS(P);
  },
  quarry() { // stone hut, cut blocks, a loaded wagon, pickaxe, crate, quarry rocks
    const { P, w, d, ry } = cottage({ w: 2, d: 2, floors: 1, stone: true, doorAt: 0 });
    for (const q of P) { q[1] += .5; q[3] -= 1.4; q[5] = q[5] ?? 1; }
    P.push(['Rock_Medium_1', -3.9, 0, 3.2, .4, .75], ['Rock_Medium_3', 3.8, 0, -3.4, 2, .9], ['Rock_Medium_2', 3.7, 0, 3.2, 1, .7], ['Pebble_Square_2', -1.5, 0, 3.8, 0, 1.6], ['Pebble_Square_4', 1.0, 0, 4.0, 1, 1.4], ['Pebble_Square_2', 0.2, 0, 3.3, 2, 1.2],
      ['Prop_Wagon', -3.1, 0, 1.8, 2.6, .85], ['Pickaxe_Bronze', 2.6, 0, 1.6, .5, 1.3, 0, -.5], ['Prop_Crate', 2.9, 0, 2.7, 0, .8], ['Prop_Chimney2', 1.2, ry - .6, -2.0, 0, 1, 0, .07]);
    return bakeS(P);
  },
  mill() { return bakeS(millParts()); },
  hall(level = 1) { return bakeS(hallParts(level)); },
  granary() { return bakeS([['Barrel', -.7, 0, 0, 0, 1.4], ['Barrel', .5, 0, .2, 1, 1.4], ['Prop_Crate', 0, 0, -.9, .3, 1.2], ['Prop_Crate', 1.0, 0, -.8, 0, 1.0], ['Bag', -.2, 0, .9, 0, 1.6], ['Barrel', -.1, 1.15, -.1, 0, 1.2]], KS * 1.1); },
  timberwright() { const P = [['Workbench', 0, 0, 0, 0, 1.5], ['Axe_Bronze', .2, 1.15, .1, .4, 1.6, 0, 1.4]]; for (let i = 0; i < 5; i++) P.push(log(-1.3, .4 + Math.floor(i / 3) * .7, -.9 + (i % 3) * .7, 0, .1)); return bakeS(P, KS * 1.1); },
  mason() { return bakeS([['Rock_Medium_2', -.4, 0, 0, 1, .6], ['Pebble_Square_2', 1.0, 0, .2, 0, 1.6], ['Pebble_Square_4', 1.0, .4, .1, 1, 1.4], ['Pickaxe_Bronze', -1.3, 0, .9, .3, 1.5, 0, -.4], ['Whetstone', .3, 0, 1.0, 0, 1.6]], KS * 1.1); },
  smith() { return bakeS([['Anvil_Log', 0, 0, 0, .3, 1.8], ['Barrel', 1.4, 0, -.2, 0, 1.3], ['Torch_Metal', -1.3, 0, .2, 0, 1.4], ['Pickaxe_Bronze', 1.0, 0, 1.0, .6, 1.4, 0, -.5]], KS * 1.1); },
  clear() { return bakeS([['Anvil_Log', 0, 0, 0, 0, 1.4], ['Axe_Bronze', .3, 1.0, 0, .3, 1.8, 0, .5], ['Bucket_Wooden_1', 1.2, 0, .5, 0, 1.2]], KS * 1.1); },
  raze() { return bakeS([['Pickaxe_Bronze', 0, 0, 0, .3, 2, 0, -.5], ['Prop_Crate', 1.0, 0, .3, .3, 1.2], ['Pebble_Square_2', -1.1, 0, .5, 1, 2.2]], KS * 1.1); },
  upgrade() { return bakeS([['Stairs_Exterior_Straight', 0, 0, 0, 0, 1], ['Banner_1', .1, 1.0, -.8, 0, 1.2], ['Lantern_Wall', 1.6, .6, .4, 0, 1.4]], KS * 1.1); },
  scaffold() { const P = []; for (const [x, z] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) P.push(['Corner_Exterior_Wood', x, 0, z, 0, [1.1, 1.1, 1.1]]);
    for (const h of [1.2, 2.3]) P.push(['Wall_BottomCover', 0, h, 2.2, PI, [1.1, 5, 4]], ['Wall_BottomCover', 0, h, -2.2, 0, [1.1, 5, 4]], ['Wall_BottomCover', 2.2, h, 0, PI / 2, [1.1, 5, 4]], ['Wall_BottomCover', -2.2, h, 0, PI / 2, [1.1, 5, 4]]); return bakeS(P); },
};
function millParts() {
  const P = shell(2, 2, 2, (i, f) => f === 0 && i === 0 ? W.sdoor : f === 1 ? W.swin : W.stone, (j, f) => f === 1 ? W.swin : W.stone, i => W.stone, { corner: 'Corner_Exterior_Brick' });
  P.push(['Roof_Tower_RoundTiles', 0, 6, 0, 0, .85], ['Prop_Vine1', -1.8, 5.8, 2.1, PI, 1.4], ['Flower_3_Group', 1.2, 0, 2.9, 0, 1], ['Barrel', -2.8, 0, 2.5, 0, .9], ['Bag', 2.9, 0, 2.4, 0, 1.2], ['Lantern_Wall', 1.55, 1.9, 2.1, PI, 1.4]);
  return P;
}
function hallParts(level) {
  const P = shell(3, 2, 1, (i, f) => i === 1 ? W.door : W.win, (j, f) => (j % 2 ? W.win : W.grid), i => (i % 2 ? W.grid : W.flat), {});
  P.push(['Roof_RoundTiles_6x4', 0, 3, 0, 0], ['Roof_Front_Brick6', 0, 3, 2, PI], ['Roof_Front_Brick6', 0, 3, -2, 0]);
  P.push(['Prop_Chimney', 2.0, 3.2, -.4, .2, 1, 0, .06], ['Prop_Chimney2', -2.4, 3.0, .6, 0, 1, 0, -.05], ['Stairs_Exterior_Straight', 0, 0, 2.9, PI, [.8, .6, .8]], ['Banner_2', -3.35, 2.9, 2.2, PI / 2, .9], ['Banner_2_Cloth', -3.35, 2.9, 2.2, PI / 2, .9], ['Banner_1', 3.35, 2.9, 2.2, -PI / 2, .9], ['Banner_1_Cloth', 3.35, 2.9, 2.2, -PI / 2, .9],
    ['Lantern_Wall', .9, 2.1, 2.2, PI, 1.4], ['Prop_Vine1', -2.9, 3, 2.1, PI, 1.4], ['Barrel', 3.8, 0, 1.5, 0, 1], ['Flower_3_Group', -3.6, 0, 2.2, 0, 1.1], ['Flower_4_Single', 3.8, 0, -1.8, 1, 1.5]);
  return P;
}
export function hallWing() { // level 2: a second cottage tacked onto the east side, with a balcony
  const { P } = cottage({ w: 2, d: 2, floors: 1, doorAt: 1 }); for (const q of P) { q[1] += 5.4; q[3] -= .6; }
  P.push(['Balcony_Simple_Straight', 5.4, 0, 2.6, PI], ['Flower_3_Group', 5.0, 0, 3.9, 0, 1], ['Prop_Wagon', 8.0, 0, .8, 2.2, .9]);
  return bakeS(P);
}
export function hallTower(off = -5.6) { // level 3: a stone watch-tower on the west, with a banner
  const P = shell(2, 2, 3, (i, f) => f === 0 && i === 0 ? W.sdoor : f > 0 ? W.swin : W.stone, (j, f) => f > 0 ? W.swin : W.stone, () => W.stone, { corner: 'Corner_Exterior_Brick' });
  P.push(['Roof_Tower_RoundTiles', 0, 9, 0, 0, .85], ['Banner_1', 0, 3, 2.4, PI, 1.6]); for (const q of P) { q[1] += off; q[3] -= off ? .4 : 0; }
  return bakeS(P);
}
PREFABS.hallWing = hallWing; PREFABS.hallTower = hallTower; PREFABS.millSails = millSails;
PREFABS.hallFull = () => { const g = new THREE.Group(); g.add(PREFABS.hall(), hallWing(), hallTower()); return g; };
PREFABS.millFull = () => { const g = new THREE.Group(); g.add(PREFABS.mill(), millSails()); return g; };

// ---- culture villages on the forecourt plinths (local units, plinth radius ~1.25 before CULT_S) ----
const place = (P, ox, oz, rot, sc = 1, k = KS) => P.map(([n, x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0]) => {
  const c = Math.cos(rot), si = Math.sin(rot), X = x * c + z * si, Z = -x * si + z * c, ss = typeof s === 'number' ? s * sc : s.map(v => v * sc);
  return [n, ox / k + X * sc, y * sc, oz / k + Z * sc, ry + rot, ss, rx, rz];
});
const smallHouse = (stone = false, doorAt = 0) => { const { P, ry } = cottage({ w: 2, d: 2, floors: 1, stone, doorAt }); P.push(['Prop_Chimney', .9, ry - .5, -.5, .3, 1, 0, .08], ['Prop_Vine1', -1.9, 3, 2.1, PI, 1.2]); return P; };
PREFABS.river = () => bakeS([...place(smallHouse(false, 0), -.62, -.3, .35, .62), ...place(smallHouse(false, 1), .32, -.5, -.25, .5), ...place(smallHouse(false, 0), .82, -.18, -.7, .55),
  ...place([['Barrel', 0, 0, 0, 0, 1], ['Barrel', .8, 0, .3, 1, .9], ['Prop_Crate', 0, 0, 1.2, .4, .8]], -.15, .2, 0, 1.6), ...place([['Prop_Wagon', 0, 0, 0, 0, 1]], -.1, .62, .2, .6), ...place([['Flower_3_Group'], ['Flower_4_Single', 1.5, 0, .4]], .5, .55, 0, 1.2), ...place([['Plant_1', 0, 0, 0, 0, 1], ['Plant_7', .6, 0, .2, 1, 1.4], ['Plant_1', 1.0, 0, -.1, 2, 1]], -1.0, .35, 0, .8)]);
PREFABS.hills = () => bakeS([...place(smallHouse(true, 0), .12, -.5, .1, .7), ...place(smallHouse(true, 1), -.78, .0, .6, .5),
  ...place([['Rock_Medium_1', 0, 0, 0, 0, 1], ['Rock_Medium_3', 1.5, 0, .6, 2, .7]], -.55, -.3, 0, .55), ...place([['Rock_Medium_2', 0, 0, 0, 1, 1], ['Rock_Medium_3', .8, 0, 1.5, 0, .55]], .85, -.4, 0, .5),
  ...place([['Pebble_Square_2', 0, 0, 0, 0, 1.6], ['Pebble_Square_4', 1.1, 0, .2, 1, 1.4], ['Pebble_Square_2', .4, 0, 1.0, 2, 1.2]], -.9, .5, 0, 1.0), ...place([['Prop_Wagon', 0, 0, 0, 0, 1]], .75, .5, -.4, .55),
  ...place([['Pickaxe_Bronze', 0, 0, 0, .3, 1.3, 0, -.5], ['Prop_Crate', .9, 0, .1, 0, .8]], .15, .6, 0, 1.0)]);
PREFABS.salt = () => bakeS([...place([['Stall_Empty', 0, 0, 0, 0, 1.3]], .9, .25, -.5, 1), ...place([['Stall_Empty', 0, 0, 0, 0, 1.2]], -.55, -.7, .6, 1),
  ...place([['Barrel', 0, 0, 0, 0, 1.1], ['Barrel', .8, 0, .2, 1, 1.0], ['Prop_Crate', .3, 0, 1.0, .4, .8], ['Bag', -.7, 0, .6, 0, 1]], -.1, .35, 0, 1.0), ...place([['Banner_1', 0, 2.2, 0, 0, 1], ['Banner_1_Cloth', 0, 2.2, 0, 0, 1]], -1.0, .0, 1.2, 1.0)]);

PREFABS.orchard = () => bakeS([['CommonTree_5', -.2, 0, 0, .3, .05], ['CommonTree_3', .2, 0, .1, 1.4, .042], ['CommonTree_5', 0, 0, -.25, 2.6, .046], ['Flower_3_Single', .05, 0, .3, 0, .1], ['Barrel', -.35, 0, .3, 0, .12]], 1);
PREFABS.stalls = () => bakeS([...place([['Stall_Empty', 0, 0, 0, 0, 1.3]], .35, 0, -.4, 1), ...place([['Stall_Empty', 0, 0, 0, 0, 1.1]], -.4, .1, .5, 1), ['Barrel', 0, 0, 1.6, 0, 1], ['Prop_Crate', 1.2, 0, 1.4, .3, .8]]);
PREFABS.wallrow = () => bakeS([...[-2, 0, 2].map(x => ['Wall_UnevenBrick_Straight', x, 0, 0, PI, 1]), ['Corner_Exterior_Wood', -3, 0, 0, 0], ['Corner_Exterior_Wood', 3, 0, 0, 0], ...[-2, 0, 2].map(x => ['Prop_ExteriorBorder_Straight1', x, 3, -.3, 0, 1])]);
PREFABS.tower = () => hallTower(0);
// region-scale hamlet on a founded tile: four cottages + the charter's work (ripe field, log stack, anvils, ashlar)
export const hamlet = kind => {
  const P = []; [[-1.5, -.9, 1.1, .4], [.2, -1.4, .95, -.2], [1.5, -.5, 1.0, -.6], [-.5, .1, .85, .9]].forEach(([x, z, s, r], i) => P.push(...place(smallHouse(i === 2, i % 2), x, z, r, s * 1.15)));
  const w = [];
  if (kind === 'granary') for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) w.push(['@crop', c * .9, 0, r * 1.0, (r * 5 + c) % 6, 1.2]);
  else if (kind === 'timberwright') for (let i = 0; i < 6; i++) w.push(log((i % 3) * .55, .45 + Math.floor(i / 3) * .75, 0, PI / 2, .15));
  else if (kind === 'smith') w.push(['Anvil_Log', 0, 0, 0, .3, 1.6], ['Barrel', 1.5, 0, .2, 0, 1.2], ['Barrel', 2.1, 0, -.2, 1, 1.1], ['Pickaxe_Bronze', 2.8, 0, .4, .5, 1.5, 0, -.5]);
  else w.push(['Rock_Medium_1', 0, 0, 0, 0, .8], ['Pebble_Square_2', 1.6, 0, .4, 1, 2.2], ['Pebble_Square_4', 1.6, .6, .3, 0, 2], ['Pickaxe_Bronze', 2.8, 0, .5, .5, 1.5, 0, -.5]);
  P.push(...place(w, kind === 'granary' ? .3 : -1.6, kind === 'granary' ? .5 : 1.0, 0, 1.9));
  return bakeS(P);
};
for (const k of ['granary', 'timberwright', 'mason', 'smith']) PREFABS['hamlet_' + k] = () => hamlet(k);

// ================= P9 M2b: the remaining props, all kit pieces =================
// cargo piles (grain bags, timber logs, stone, goods crates, ore) for carts, visit stacks and the refinery
export const pileParts = (kind, n = 6) => {
  const c = Math.max(1, Math.min(6, Math.ceil(n / 1.6))), P = [];
  for (let i = 0; i < c; i++) {
    const l = i < 3 ? 0 : i < 5 ? 1 : 2, x = (i < 3 ? i - 1 : i < 5 ? i - 3.5 : 0) * .85, y = l * (kind === 'goods' ? 1.0 : kind === 'timber' ? .68 : kind === 'grain' ? .62 : .5);
    if (kind === 'grain') P.push(['Bag', x, y, (i % 2) * .1, i * .8, 1.15]);
    else if (kind === 'timber') P.push(log(x * .8, .5 + y, 0, 0, .1));
    else if (kind === 'stone') P.push(['Rock_Medium_1', x * 1.1, y * .9, 0, i * 1.7, .3]);
    else if (kind === 'goods') P.push(['Prop_Crate', x * 1.1, y, 0, (i % 3 - 1) * .12, .72]);
    else P.push(['@ore', x * 1.1, y * .9, 0, i * 1.9, .28]);
  }
  return P;
};
export const pileKit = (kind, n = 6, k = KS * 1.6) => bakeS(pileParts(kind, n), k);
PREFABS.cart = () => bakeS([['Prop_Wagon', 0, 0, -1.14, PI, 1], ['Barrel', .6, .0, .7, 0, .5]], KS * .86);
PREFABS.cartBanner = () => bakeS([['Banner_1', 0, 0, 0, 0, 1.1], ['Banner_1_Cloth', 0, 0, 0, 0, 1.1]], KS * .6);
for (const k of ['grain', 'timber', 'stone', 'goods', 'ore']) PREFABS['load_' + k] = () => pileKit(k, 9, KS * 1.45);
PREFABS.shed = () => { const P = [], w = 2, d = 1.5; // waystation: an open timber shed, a wagon waiting beside a barrel and crates
  for (const [x, z] of [[w, d], [-w, d], [w, -d], [-w, -d]]) P.push(['Corner_Exterior_Wood', x, 0, z, 0, [1.1, .85, 1.1]]);
  P.push(['Roof_RoundTiles_4x4', 0, 2.55, 0, 0, [1, 1, .8]], ['Roof_Front_Brick4', 0, 2.55, d * .85, PI], ['Roof_Front_Brick4', 0, 2.55, -d * .85, 0], ['Wall_Plaster_Straight', 0, 0, -d + .1, 0, [1, .85, 1]], ['Bench', -.8, 0, .3, 0, 1], ['Barrel', 1.2, 0, .5, .3, 1], ['Prop_Crate', 1.5, 0, -.2, .4, .8], ['Bag', .4, 0, .8, 0, 1.2], ['Lantern_Wall', -1.5, 1.6, d + .1, PI, 1.2], ['Flower_3_Group', -2.8, 0, 1.2, 0, 1]);
  return bakeS(P, KS * .72); };
// refineries (static bodies; the animated parts, smoke, saw, boom and bellows, stay separate)
PREFABS.rf_bake = () => { const { P, ry } = cottage({ w: 2, d: 2, floors: 1, stone: true, doorAt: 0 });
  P.push(['Prop_Chimney', 1.0, ry - .4, -.8, .1, [1.1, 1.9, 1.1]], ['Prop_Vine1', -1.8, 3, 2.1, PI, 1.1], ['Barrel', -3.2, 0, 2.2, 0, 1.1], ['Bag', 2.9, 0, 2.5, .4, 1.4], ['Bag', 3.5, 0, 1.9, 1.2, 1.3], ['Prop_Crate', -3.3, 0, -.6, .3, .8], ['Barrel_Apples', 2.9, 0, -2.8, 0, 1], ['Lantern_Wall', .1, 1.9, 2.1, PI, 1.3], ['Flower_3_Group', -2.5, 0, 3.2, 0, 1]);
  return bakeS(P, KS * .98); };
PREFABS.rf_saw = () => { const P = [], w = 2.2, d = 1.1;
  for (const [x, z] of [[w, d], [-w, d], [w, -d], [-w, -d]]) P.push(['Corner_Exterior_Wood', x, 0, z, 0, [.9, 1, .9]], ['Corner_Exterior_Wood', x, 3, z, 0, [.9, 1, .9]]);
  P.push(['Roof_RoundTiles_6x4', 0, 6, 0, 0, [.95, 1, .6]], ['Roof_Front_Brick6', 0, 6, d * .78, PI, [.95, 1, 1]], ['Roof_Front_Brick6', 0, 6, -d * .78, 0, [.95, 1, 1]], ['Workbench', 1.6, 0, -.1, 0, 1.2], ['Axe_Bronze', 1.4, 1.0, -.1, .4, 1.4, 0, 1.3], ['Bucket_Wooden_1', 3.1, 0, .6, 0, 1.2]);
  for (let i = 0; i < 6; i++) P.push(log(-2.2 + (i % 3) * .55, .45 + Math.floor(i / 3) * .7, 1.6 - (i % 2) * .2, 0, .1));
  P.push(log(0, .75, 0, PI / 2, .17), ['Stool', -1.4, 0, 0, 0, 1.2], ['Stool', 1.4, 0, 0, 0, 1.2]); return bakeS(P, KS * 1.28); };
PREFABS.rf_mason = () => bakeS([['Rock_Medium_3', .9, -.1, .5, .3, .5], ['Rock_Medium_1', 1.7, -.1, -.4, 1.2, .35], ['Pebble_Square_2', -1.5, 0, 1.4, .3, 3.2], ['Pebble_Square_4', -.8, 0, 1.9, 1.2, 2.6], ['Pebble_Square_2', -1.4, .5, 1.5, .8, 2.8], ['Pickaxe_Bronze', -2.2, 0, 0, .4, 1.4, 0, -.5], ['Whetstone', 1.6, 0, 1.6, 0, 1.6], ['Prop_Crate', -2.1, 0, -1.2, .2, .8], ['Prop_Wagon', .2, 0, -2.4, 2.6, .55], ['Mushroom_Common', 2.4, 0, .9, 0, 1.4]], KS * 1.3);
PREFABS.rf_smith = () => { const P = []; // a brick forge hearth: three walls, a cap, a tall flue, the anvil on its log, barrels of ore
  P.push(['Wall_UnevenBrick_Straight', 0, 0, -1.1, 0, [.85, .55, 1]], ['Wall_UnevenBrick_Straight', -.86, 0, -.25, PI / 2, [.85, .55, 1]], ['Wall_UnevenBrick_Straight', .86, 0, -.25, -PI / 2, [.85, .55, 1]], ['Prop_Chimney2', 0, 1.2, -1.0, 0, [1.3, 1.9, 1.3]],
    ['Anvil_Log', 2.2, 0, .6, .3, 1.5], ['Barrel', -2.0, 0, .8, 0, 1.1], ['@ore', -2.3, 0, -.5, 0, .35], ['@ore', -1.7, 0, -1.2, 1, .28], ['Torch_Metal', 1.2, .9, .6, 0, 1.2], ['Pickaxe_Bronze', 1.9, 0, 1.5, .5, 1.3, 0, -.5], ['Prop_Crate', 2.5, 0, -.5, .2, .8]);
  return bakeS(P, KS * 1.35); };
// balance stand and candle holder
PREFABS.balanceStand = () => bakeS([['Stool', 0, 0, 0, 0, 1.1], ['Coin_Pile', .0, .6, 0, 0, 1.5]], KS * .9);
PREFABS.candleHolder = () => bakeS([['CandleStick_Stand', 0, 0, 0, 0, 1]], KS * .85);
// board and region scenery: a grove of trees per hex, a rocky outcrop, a meadow of tufts. Heights are in region units (a region hex is 3 across)
const rnd0 = seed => { let n = seed * 9301 + 49297; return () => (n = (n * 16807) % 2147483647) / 2147483647; };
export const grove = (n, spread, sc, seed = 1) => { const r = rnd0(seed + 3), P = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread; P.push([i % 3 === 2 ? 'Pine_4' : i % 2 ? 'CommonTree_5' : 'Pine_5', Math.cos(a) * d, 0, Math.sin(a) * d * .9, r() * 6.28, sc * (.85 + r() * .4)]); } return bakeS(P, 1); };
export const outcrop = (n, spread, sc, seed = 1) => { const r = rnd0(seed + 9), P = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread; P.push([['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'][i % 3], Math.cos(a) * d, 0, Math.sin(a) * d * .9, r() * 6.28, sc * (.8 + r() * .5)]); } return bakeS(P, 1); };
export const meadow = (n, spread, sc, seed = 1) => { const r = rnd0(seed + 5), P = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread; P.push([i % 4 === 3 ? 'Flower_3_Single' : 'Grass_Common_Tall', Math.cos(a) * d, 0, Math.sin(a) * d * .9, r() * 6.28, sc * (.8 + r() * .5)]); } return bakeS(P, 1); };
export const pebbles = (n, spread, sc, seed = 1) => { const r = rnd0(seed + 7), P = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread; P.push([['Pebble_Square_2', 'Pebble_Round_1', 'Pebble_Square_4'][i % 3], Math.cos(a) * d, 0, Math.sin(a) * d * .9, r() * 6.28, sc * (.8 + r() * .6)]); } return bakeS(P, 1); };

for (const k of ['grain', 'timber', 'stone', 'goods', 'ore']) PREFABS['one_' + k] = () => pileKit(k, 1, KS * (k === 'timber' ? 1.5 : k === 'goods' ? 1.3 : k === 'ore' ? 1.4 : 1.7));
PREFABS.chimneyTall = () => bakeS([['Prop_Chimney', 0, 0, 0, 0, [1.2, 2.1, 1.2]]], KS * 1.2);
PREFABS.block1 = () => bakeS([['Pebble_Square_4', 0, -.1, 0, .4, 4.5]], KS);
PREFABS.bellows = () => bakeS([['Chest_Wood', 0, 0, 0, 0, .5], ['Torch_Metal', -.5, .15, 0, PI / 2, .8]], KS * 1.5);
// sea: warehouse, stacked cargo, lamp post, isle huts and lighthouse, fishery weir, ship cargo
PREFABS.seaWarehouse = () => { const { P, ry } = cottage({ w: 3, d: 2, floors: 1, doorAt: 1 }); P.push(['Prop_Chimney', 3.2, ry - .5, -1, .2, 1, .04, .06], ['Prop_Vine1', -4.2, 3, 2.1, PI, 1.2], ['Barrel', -5.2, 0, 2.2, 0, 1.1], ['Barrel_Apples', -5.3, 0, 1.0, .5, 1], ['Lantern_Wall', -1.2, 1.9, 2.1, PI, 1.3]); return bakeS(P, KS * 1.5); };
PREFABS.seaStack = () => bakeS([['Prop_Crate', 0, 0, 0, .2, .9], ['Prop_Crate', 1.1, 0, .3, -.3, .8], ['Prop_Crate', .4, 1.0, .1, .5, .7], ['Barrel', -1.2, 0, .4, 0, 1], ['Bag', 1.9, 0, -.4, .6, 1.3], ['Rope_1', -.4, 0, 1.4, 0, 2]], KS * 1.35);
PREFABS.seaLamp = () => bakeS([['CandleStick_Stand', 0, 0, 0, 0, 1.25], ['Lantern_Wall', 0, 1.2, .3, PI, 1.1]], KS * 1.9);
PREFABS.isleHut = () => { const { P, ry } = cottage({ w: 2, d: 2, floors: 1, doorAt: 0 }); P.push(['Prop_Chimney', 1.0, ry - .5, -.5, .3, 1, .04, .08], ['Prop_Vine1', -1.9, 3, 2.1, PI, 1.1], ['Flower_3_Group', 2.3, 0, 2.2, 0, 1], ['Rope_1', -2.6, 0, 2.6, 0, 2]); return bakeS(P, KS * 1.3); };
PREFABS.weir = () => { const P = []; for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { const x = sd * (k * 1.0 + .5), z = (k * 1.4 + .7), a = Math.atan2(1.4, 1.0 * sd); P.push(['Prop_WoodenFence_Single', x * .98, 0, z, -a * sd + (sd > 0 ? 0 : PI) , 1, 0, 0]); } P.push(['Barrel', 0, 0, 5.6, 0, .6]); return bakeS(P, .4); };
PREFABS.weirBasket = () => bakeS([['Bucket_Wooden_1', 0, 0, 0, 0, 1.6], ['FarmCrate_Apple', .9, 0, .2, .5, 1.5]], KS * 1.2);
PREFABS.shipCargo = () => bakeS([['Prop_Crate', 0, 0, 0, .2, .9], ['Barrel', 1.0, 0, .2, 0, .9], ['Bag', -.7, 0, .9, .5, 1.1], ['Prop_Crate', .3, 1.0, 0, .4, .7]], KS * 1.35);
PREFABS.pearlBed = () => bakeS([['Floor_WoodDark', 0, 0, 0, 0, [.35, 1, .22]], ['Bucket_Wooden_1', -.3, .02, 0, 0, .9], ['Pot_1', .35, .02, .1, 0, 1.2]], KS * 2.3);
PREFABS.seaHook = () => bakeS([['Chain_Coil', 0, .0, 0, 0, 1.2], ['Barrel', 0, -.1, 0, 0, .5]], KS * 1.2);
// under-map: the shaft frame and lift, the mine headframe, ore cart, mushroom beds and the cavern store (scale: under-map hex units)
PREFABS.ugRig = () => bakeS([['Corner_Exterior_Wood', -2.1, 0, 0, 0, [.5, .9, .5]], ['Corner_Exterior_Wood', 2.1, 0, 0, 0, [.5, .9, .5]], ['Roof_Log', 0, 2.0, 0, PI / 2, [.3, .3, .06]], ['Barrel', 2.9, 0, 1.3, 0, .8], ['Prop_Crate', -2.9, 0, 1.2, .3, .6], ['Torch_Metal', -2.1, 1.9, .5, 0, .9], ['Rope_1', 2.3, 0, -1.2, 0, 1.4]], KS * .55);
PREFABS.ugPlat = () => bakeS([['Floor_WoodDark', 0, 0, 0, 0, [.5, 1, .38]], ['Prop_Crate', .5, .02, 0, .3, .28]], KS * 1.4);
PREFABS.ugMine = () => { const P = [['Corner_Exterior_Wood', -1.9, 0, -.5, 0, [.5, .75, .5], 0, .5], ['Corner_Exterior_Wood', 1.9, 0, -.5, 0, [.5, .75, .5], 0, -.5], ['Roof_Log', 0, -1.2, -.5, PI / 2, [.3, .3, .05]], ['Floor_WoodDark', 0, 0, 2.2, 0, [.5, 1, 1.1]], ['Prop_Support', 1.9, 0, 1.5, 0, .7], ['Lantern_Wall', 0, 1.8, 0, 0, 1.2], ['Pickaxe_Bronze', -2.4, 0, 1.4, .4, 1.3, 0, -.5], ['Barrel', 2.5, 0, 0, 0, .9]];
  for (const x of [-.7, .7]) for (let i = 0; i < 6; i++) P.push(['Roof_Log', x * 2.2, -1.78, 1.0 + i * .75, PI / 2 - .1, [.12, .12, .018]]); return bakeS(P, KS * .7); };
PREFABS.ugCart = () => bakeS([['Prop_Wagon', 0, 0, -1.14, PI, 1], ['@ore', 0, .8, -.9, 0, .38], ['@ore', .35, .75, -.4, 1, .3], ['@ore', -.4, .7, -1.3, 2, .3]], KS * .5);
PREFABS.ugBed = () => bakeS([['Floor_WoodDark', 0, 0, 0, 0, [.5, 1, .17]], ['Prop_WoodenFence_Single', 0, 0, -.35, 0, [.5, .3, 1]], ['Prop_WoodenFence_Single', 0, 0, .35, 0, [.5, .3, 1]]], KS * 1.3);
PREFABS.ugShroom = () => bakeS([['Mushroom_Common', 0, 0, 0, 0, 1.0]], KS * 1.1);
PREFABS.ugStore = () => bakeS([['Floor_WoodDark', 0, 0, 0, 0, [.7, 1, .4]], ['Prop_Crate', -.8, 0, -.2, .2, .55], ['Prop_Crate', .1, 0, -.1, -.1, .5], ['Prop_Crate', -.35, .55, -.15, .3, .45], ['Barrel', .9, 0, .3, 0, .7], ['Barrel_Apples', 1.3, 0, -.2, 0, .6], ['Bag', -1.2, 0, .5, .6, .9], ['Table_Large', 0, 0, -.95, 0, .55], ['Pot_1', -.2, .45, -.95, 0, 1.4], ['Torch_Metal', 1.4, .6, -.9, 0, .8]], KS * 1.6);
// Great Works in the hall: four stages each (one baked mesh per stage; the code keeps the lamp glass). Units: hall works units (1 kit metre = .3).
const WK = .3;
PREFABS.wk_span1 = () => bakeS([-1, 1].flatMap(sx => [['Wall_UnevenBrick_Straight', sx * 5.5, 0, 2.6, PI, [1.15, 1, 1]], ['Wall_UnevenBrick_Straight', sx * 5.5, 0, -2.6, 0, [1.15, 1, 1]], ['Wall_UnevenBrick_Straight', sx * 5.5 + 1.15 * sx, 0, 0, sx * PI / 2, [1.3, 1, 1]], ['Floor_Brick', sx * 5.5, 3, 0, 0, [1.2, 1, 2.6]], ['Rock_Medium_1', sx * 7.4, -.2, 2.9, 1, .3]]), WK);
PREFABS.wk_span2 = () => bakeS([-1, 1].flatMap(sx => [['Wall_Arch', sx * 1.7, 0, 0, PI / 2, [2.0, 1.0, 1]], ['Wall_UnevenBrick_Straight', sx * 1.7, 0, 1.9, PI, [.5, 1, 1]], ['Rock_Medium_2', sx * 1.7, -.3, 2.6, .7, .3]]), WK);
PREFABS.wk_span3 = () => { const P = []; for (let i = 0; i < 7; i++) P.push(['Floor_Brick', -12 + i * 4, 0, 0, 0, [2, 1, 2]]); return bakeS(P, WK * .55); };
PREFABS.wk_span4 = () => { const P = []; for (let i = -3; i <= 3; i++) for (const sz of [-1, 1]) P.push(['Prop_MetalFence_Simple', i * 2.0, 0, sz * 1.9, 0, 1]); for (const [x, z] of [[-7.3, 1.9], [7.3, 1.9], [-7.3, -1.9], [7.3, -1.9]]) P.push(['CandleStick_Stand', x, 0, z, 0, 1.2]); P.push(['Banner_2', 0, 3, -2.0, 0, 1], ['Banner_2_Cloth', 0, 3, -2.0, 0, 1]); return bakeS(P, WK * .72); };
const towerStage = (floors, y0, w = 1) => { const P = shell(w, w, floors, (i, f) => f === 0 && i === 0 && y0 === 0 ? W.sdoor : f > 0 ? W.swin : W.stone, (j, f) => f > 0 ? W.swin : W.stone, () => W.stone, {}); P.forEach(q => { q[1] += 0; }); return P; };
PREFABS.wk_light1 = () => bakeS([...towerStage(1, 0, 2), ['Prop_Vine1', -1.8, 3, 2.2, PI, 1.2], ['Rock_Medium_1', 3.4, -.2, 2.6, 1, .4], ['Barrel', -3.4, 0, 2.8, 0, 1.1]], WK * .98);
PREFABS.wk_light2 = () => bakeS([...towerStage(1, 1, 2), ['Prop_Vine4', 1.2, 2.2, 2.2, PI, 1.0]], WK * .8);
PREFABS.wk_light3 = () => bakeS([...towerStage(1, 2, 2), ['Balcony_Simple_Straight', 0, 3, 2.3, PI, [.9, 1, 1]]], WK * .66);
PREFABS.wk_light4 = () => bakeS([['Roof_Tower_RoundTiles', 0, 0, 0, 0, [.95, .9, .95]], ['Lantern_Wall', 0, -.3, 1.7, PI, 1.6], ['Lantern_Wall', 0, -.3, -1.7, 0, 1.6], ['Banner_1', 1.7, 0, 0, -PI / 2, .9], ['Banner_1_Cloth', 1.7, 0, 0, -PI / 2, .9]], WK * .9);
PREFABS.wk_obs1 = () => bakeS([...towerStage(1, 0, 2), ['Rock_Medium_3', 3.8, -.2, -2.6, 2, .35], ['Flower_3_Group', -3.6, 0, 3.0, 0, 1]], WK * .95);
PREFABS.wk_obs2 = () => bakeS([...towerStage(1, 1, 2), ['Window_Roof_Wide', 0, 3, 2.2, PI, 1]], WK * .85);
PREFABS.wk_obs3 = () => bakeS([['Roof_Tower_RoundTiles', 0, 0, 0, 0, [1.1, .9, 1.1]], ['Prop_Chimney', 1.4, 2, .6, .2, .7]], WK * .78);
// a sparrow: a pebble body, a head, wing discs and a carrot beak (kit pieces), baked once and cloned per bird
PREFABS.bird = () => bakeS([['Pebble_Round_1', 0, .28, 0, 0, [.95, 3.0, 1.35]], ['Pebble_Round_3', 0, .46, .3, 0, [.55, 1.7, .6]], ['Carrot', 0, .5, .56, 0, 0, PI / 2, 0], ['Pebble_Round_3', -.3, .36, -.02, 0, [.5, 1.3, 1.5]], ['Pebble_Round_3', .3, .36, -.02, 0, [.5, 1.3, 1.5]], ['Pebble_Round_1', 0, .28, -.32, 0, [.5, 1.6, .9]]], KS * 1.8);
PREFABS.yardWagon = () => bakeS([['Prop_Wagon', 0, 0, -1.14, PI, 1], ['Bag', -.5, .9, -.8, .2, 1.3], ['Bag', .45, .9, -.2, 1, 1.3], ['Bag', -.3, 1.6, -.5, 0, 1.2], ['Barrel', .6, .9, -1.2, 0, .9], ['Rope_1', 0, 1.5, .4, 0, 2], ['Banner_1', .95, 1.2, .3, -PI / 2, .6], ['Banner_1_Cloth', .95, 1.2, .3, -PI / 2, .6]], KS * 2.7);
PREFABS.saltCart = () => bakeS([['Prop_Wagon', 0, 0, -1.14, PI, 1], ['Bag', -.4, .9, -.8, .2, 1.4], ['Bag', .4, .9, -.1, 1, 1.4], ['Bag', 0, .9, .7, 0, 1.3], ['Bag', -.1, 1.55, -.3, .5, 1.2]], KS * 1.3);
