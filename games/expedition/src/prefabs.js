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
