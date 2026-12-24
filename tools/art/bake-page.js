// Runs in the browser (see bake.mjs). Assembles buildings from CC0 Quaternius kit pieces and renders them to flat sprites.
import * as THREE from 'three';
import { loadModels, bake as bakeKit } from '/src/models.js';
import { loadCharacters, makeFolk } from '/src/characters.js';
import { shell } from '/src/prefabs.js';
import { CAST } from '/game/guests.js';
import { SPOTS, doorAt } from '/game/cave.js';
import * as MAPJS from '/game/map.js';
const PLACE = new URLSearchParams(location.search).get('map') || 'home', COUNTY = PLACE === 'county'; if (!COUNTY) MAPJS.useMap(...PLACE.split('_'));
// the county map is a long strip of land with both valleys on it, seen from far above
const COLS = COUNTY ? 10 : MAPJS.COLS, ROWS = COUNTY ? 26 : MAPJS.ROWS, MARGIN = COUNTY ? { L: 0, R: 0, T: 0, B: 0 } : MAPJS.MARGIN;
const riverX = COUNTY ? y => 5 + 1.7 * Math.sin(y * .42) + .7 * Math.sin(y * .21 + 1) : MAPJS.riverX, wide = COUNTY ? () => 0 : MAPJS.wide;
// Terraces. The map picture is flat: one screen row per tile. A cliff rises exactly one tile's worth of screen, so raising the ground by
// one step and pulling it one tile toward the viewer lands every upper tile back on its own place in the grid.
const LEDGE = COUNTY ? [] : MAPJS.LEDGE, STEP = .75 / Math.cos(Math.asin(.75));
const edge = (l, x) => { const i = Math.max(0, Math.min(l.length - 1, Math.floor(x))), k = Math.max(0, Math.min(l.length - 1, i + (x - i > .5 ? 1 : -1))), d = Math.abs(x - i - .5) - .36, t = d > 0 ? d / .28 : 0; return l[i] + (l[k] - l[i]) * t; };
const lev = (x, y) => LEDGE.reduce((n, l) => n + Math.max(0, Math.min(1, (edge(l, x) + .95 - y) / .9)), 0);
const onCliff = (x, y) => LEDGE.some(l => { const e = edge(l, x); return y > e - .12 && y < e + 1.1; });

const PI = Math.PI, ELEV = Math.asin(.75);          // a ground tile is drawn 1 wide by .75 tall
const TILE_M = 6.6;                                  // kit metres per map tile
const cv = document.createElement('canvas');
const R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: false });
cv.addEventListener('webglcontextlost', () => { window.lost = true; }); // a crashed renderer must never pass for a finished picture
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.28;

function world(span) {
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight('#fff4e0', '#8c9a70', 2.0));
  const sun = new THREE.DirectionalLight('#ffe2b0', 3.4); sun.position.set(-8, 21, 9).multiplyScalar(span / 14);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const c = sun.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.near = .1; c.far = span * 6; sun.shadow.normalBias = .04; sun.shadow.bias = -.0004; sun.shadow.radius = 3;
  s.add(sun); return s;
}
function camera(w, h, cx = 0, cz = 0, elev = ELEV) { // ortho view of w x h metres, aimed at ground point (cx, cz)
  const c = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, .1, 900);
  c.position.set(cx, Math.sin(elev) * 300, cz + Math.cos(elev) * 300); c.lookAt(cx, 0, cz); return c;
}
const shadowPlane = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: .3, color: '#2a3014' })); m.rotation.x = -PI / 2; m.receiveShadow = true; return m; };

// repaint some pieces while keeping their texture detail: [r, g, b] is the new colour, or a gain when keep is set
const paints = new Map();
const SEASON = new URLSearchParams(location.search).get('season') || 'summer', SNOW = SEASON === 'winter', SET = new URLSearchParams(location.search).get('set') || '';
const LEAF = { spring: 'vec3(2.3, .62, .95)', autumn: 'vec3(2.0, .62, .08)' }[SEASON]; // blossom, then turning leaves
function paint(base, rgb, keep, leaf) { const k = [rgb, !!keep, !!leaf] + ''; if (paints.has(k)) return paints.get(k);
  const m = base.clone(); m.onBeforeCompile = sh => { base.onBeforeCompile(sh); sh.fragmentShader = sh.fragmentShader.replace('diffuseColor *= texture(uArr, vec3(vMapUv, floor(vLayer + .5)));', `diffuseColor *= texture(uArr, vec3(vMapUv, floor(vLayer + .5)));
    ${leaf && leaf !== 2 && LEAF ? `float green = step(diffuseColor.r, diffuseColor.g); vec3 turned = (.06 + 3.0 * dot(diffuseColor.rgb, vec3(.3, .6, .1))) * ${LEAF};` : ''}
    ${leaf === 2 ? `float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), sat = (hi - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) / max(hi, .001); diffuseColor.rgb = mix(vec3(.05 + 1.25 * dot(diffuseColor.rgb, vec3(.35, .45, .2))) * vec3(${rgb.map(v => (v * 1.45).toFixed(3)).join(',')}), diffuseColor.rgb, smoothstep(.70, .86, sat)); if (true) {} else` : ''}
    diffuseColor.rgb = ${keep ? 'diffuseColor.rgb' : 'vec3(.12 + 1.9 * dot(diffuseColor.rgb, vec3(.4, .4, .2)))'} * vec3(${rgb.map(v => v.toFixed(3)).join(',')});
    ${leaf === 2 ? '' : leaf && LEAF ? 'diffuseColor.rgb = mix(diffuseColor.rgb, turned, green);' : ''}
    ${SNOW && leaf !== 3 ? 'float lying = dot(normalize(vNormal), normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .53, .70), smoothstep(.40, .78, lying) * .74);' : ''}`); };
  m.customProgramCacheKey = () => k; paints.set(k, m); return m; }
const ROOF = { farm: [.86, .62, .22], woodcutter: [.25, .42, .16], sawmill: [.16, .42, .40], bakery: [.82, .34, .36], tavern: [.40, .27, .58], tannery: [.36, .24, .16], watchtower: [.24, .34, .56], market: [.80, .60, .16], fishery: [.20, .46, .62], orchard: [.62, .66, .20], smithy: [.22, .20, .22], longhouse: [.40, .16, .10], hall: [.86, .30, .12], weaver: [.88, .76, .62], windmill: [.52, .50, .62], springhouse: [.18, .50, .62], quarry: [.42, .43, .48], herbalist: [.60, .22, .44] };
const RAIDER = [.115, .075, .085]; // the raiders' tarred black roofs, under bright red cloth
function bake(parts, roof) {
  parts = parts.map(q => { const t = /^@(red|gilt|cloth|blossom|water|tar|pane|verd|cop|stone|cap|dark):?(.*)/.exec(q[0]); return t ? [/^\d$/.test(t[2]) ? 'Banner_' + t[2] : t[2], ...q.slice(1), 0, 0, 0].slice(0, 8).concat(t[1] === 'water' ? 'cloth' : t[1]) : q; });
  const g = new Map(), key = (n, q) => ['red', 'blossom', 'gilt', 'cloth', 'tar', 'pane', 'verd', 'cop', 'stone', 'cap', 'dark'].includes(q?.at(-1)) ? q.at(-1) : roof && /^Roof_(RoundT|Tower)/.test(n) ? 'roof' : /^(CommonTree|Bush_Common$)/.test(n) ? 'leaf' : /^Coin/.test(n) ? 'gold' : /^Book/.test(n) ? 'book' : SET === 'pine' && /^(Wall_Uneven|Corner_Exterior_Brick|Roof_Front)/.test(n) ? 'cold' : '';
  for (const q of parts) { const k = key(q[0], q); if (!g.has(k)) g.set(k, []); g.get(k).push(q); }
  const o = new THREE.Group();
  for (const [k, P] of g) { const b = bakeKit(P); if (k || SNOW) for (const m of b.children) m.material = !k ? paint(m.material, m.material.color.toArray().map(v => v && 1), 1) : k === 'roof' ? paint(m.material, roof) : k === 'leaf' ? paint(m.material, [2.1, 2.3, 1.5], 1, 1) : k === 'red' ? paint(m.material, [.75, .10, .07]) : k === 'cold' ? paint(m.material, [.56, .61, .70], 1, 2) : k === 'blossom' ? paint(m.material, [5.2, 1.9, 2.8]) : k === 'gilt' ? paint(m.material, [1.25, .74, .10]) : k === 'tar' ? paint(m.material, [.34, .17, .12]) : k === 'verd' ? paint(m.material, [.10, .92, .62]) : k === 'cop' ? paint(m.material, [1.5, .52, .20]) : k === 'dark' ? paint(m.material, [.018, .012, .03]) : k === 'stone' ? paint(m.material, [.50, .50, .60]) : k === 'cap' ? paint(m.material, [1.25, .62, .95]) : k === 'pane' ? paint(m.material, [.50, .92, 1.0]) : k === 'cloth' ? paint(m.material, [.12, .50, .55], 0, SET === 'fits' ? 3 : 0) : k === 'gold' ? paint(m.material, [1.1, .62, .1]) : paint(m.material, [.55, .22, .12]); o.add(b); }
  return o;
}

// ---------- buildings: parts are [piece, x, y, z, ry, scale, rx, rz] in kit metres; the front faces +z ----------
const W = { door: 'Wall_Plaster_Door_Round', win: 'Wall_Plaster_Window_Wide_Round', flat: 'Wall_Plaster_Straight', grid: 'Wall_Plaster_WoodGrid', sdoor: 'Wall_UnevenBrick_Door_Round', swin: 'Wall_UnevenBrick_Window_Wide_Round', stone: 'Wall_UnevenBrick_Straight' };
function house(o = {}) {
  const w = o.w || 2, d = o.d || 2, fl = o.floors || 1, di = o.doorAt ?? 0, top = o.top ?? fl, ry = fl * 3;
  const st = f => f < (o.stone || 0);
  const P = shell(w, d, fl, (i, f) => f === 0 && i === di ? (st(f) ? W.sdoor : W.door) : f === 0 && (i + di) % 2 === 0 ? (st(f) ? W.stone : W.grid) : (st(f) ? W.swin : W.win), (j, f) => j % 2 ? (st(f) ? W.stone : W.grid) : (st(f) ? W.swin : W.win), (i, f) => st(f) ? W.stone : W.flat);
  if (o.roof !== false) P.push([`Roof_RoundTiles_${2 * w}x${2 * d}`, 0, ry, 0, 0], [`Roof_Front_Brick${2 * w}`, 0, ry, d, PI], [`Roof_Front_Brick${2 * w}`, 0, ry, -d, 0]);
  return P;
}
const at = (P, x, z, s = 1) => P.map(q => { const c = [...q]; c[1] = q[1] * s + x; c[2] = q[2] * s; c[3] = q[3] * s + z; const k = q[5] ?? 1; c[4] = q[4] ?? 0; c[5] = typeof k === 'number' ? k * s : k.map(v => v * s); return c; });
const log = (x, y, z, ry = PI / 2, len = .14) => ['Roof_Log', x, y - 1.82, z, ry, [.4, .4, len]];
const logs = (x, z, n = 6, ry = PI / 2, len = .11) => { const P = []; let row = 3, y = .4, i = 0; while (i < n && row > 0) { for (let k = 0; k < row && i < n; k++, i++) { const o = (k - (row - 1) / 2) * .85; P.push(log(x + (ry ? 0 : o), y, z + (ry ? o : 0), ry, len)); } row--; y += .7; } return P; };
const crops = (x, z, nx, nz, s = 1) => { const P = []; for (let r = 0; r < nx; r++) for (let c = 0; c < nz; c++) P.push(['@crop', x + r * .85, 0, z + c * .95, (r * 7 + c * 3) % 6, s]); return P; };
const fenceX = (x, z, n) => Array.from({ length: n }, (_, i) => ['Prop_WoodenFence_Single', x + i * 2, 0, z, 0]);
const fenceZ = (x, z, n) => Array.from({ length: n }, (_, i) => ['Prop_WoodenFence_Single', x, 0, z + i * 2, PI / 2]);
const wheel = (x, y, z, r = 1.5) => { const P = [['Barrel', x - .45, y, z, 0, .8, 0, PI / 2]]; for (let i = 0; i < 8; i++) { const t = i * PI / 4; P.push(['Prop_WoodenFence_Single', x, y + Math.cos(t) * r * .55, z + Math.sin(t) * r * .55, PI / 2, [r * .55, 1.5, 2], 0, 0]); } return P; };
const trims = (w, d) => [['Prop_Chimney', w - 1.1, 2.7, -.4, .3, 1.1, .04, .08], ['Prop_Vine1', -w + .1, 3, d + .1, PI, 1.2], ['Prop_Vine4', w - .6, 2.9, d + .1, PI, 1.2], ['Lantern_Wall', -w + 2.2, 1.9, d + .15, PI, 1.4]];

const B = {
  cottage: [house(), .92],
  cottage_b: [[...house(), ...trims(2, 2), ['Flower_3_Group', 1.0, 0, 3.0, 0, 1.2], ['Flower_4_Group', 2.2, 0, 2.9, 1, 1], ['Bush_Common_Flowers', -2.9, 0, 1.8, 0, .7], ['Barrel', 2.9, 0, 1.2, 0, 1]], .92],
  rowhouse: [[...house({ w: 3, d: 2, floors: 3, doorAt: 1, stone: 1, roof: false }), ['Roof_RoundTiles_6x6', 0, 9, 0, 0, [1, 1, .7]], ['Roof_Front_Brick6', 0, 9, 2, PI], ['Prop_Chimney2', 2.1, 9.4, -.4, .2, 1.2], ['Prop_Chimney', -2.2, 9.6, -.3, 0, 1.2], ['Banner_2', 2.1, 6.2, 2.4, PI, 1.2], ['Prop_Vine1', -2.9, 5.6, 2.1, PI, 1.6], ['Lantern_Wall', 1.1, 2.1, 2.2, PI, 1.5], ['Flower_3_Group', -2, 0, 3, 0, 1.3], ['Barrel', 3.7, 0, 1.6, 0, 1.1], ['Balcony_Simple_Straight', 0, 3.1, 2.7, PI]], .7],
  gardenhouse: [[...at([...house({ floors: 1 }), ...trims(2, 2)], -.5, -1.5, .92), ...fenceX(-2.4, 3.3, 1), ...fenceX(1.9, 3.3, 1), ...fenceZ(3.2, .2, 2), ...fenceZ(-3.4, .2, 2), ['Bush_Common_Flowers', 2.2, 0, .4, 0, .9], ['Bush_Common_Flowers', 2.3, 0, -1.9, 2, .9], ['Flower_3_Group', -2.4, 0, 1.6, 0, 1.4], ['Flower_4_Group', -1.6, 0, 2.4, 1, 1.2], ['Flower_3_Group', 1.4, 0, 2.3, 2, 1.4], ['Flower_4_Group', 2.4, 0, 1.9, 1, 1.2], ['RockPath_Round_Small_1', -.2, .02, 2.0, 0, 1.2], ['RockPath_Round_Small_1', -.1, .02, 3.1, 1, 1.2], ['Bench', 1.6, 0, 1.2, .1, .7]], .95],
  farm: [[...at([...house({ doorAt: 1 }), ['Prop_Chimney2', .9, 2.6, -.4, 0, 1]], -1.3, -1.5, .66), ...crops(1.0, -2.6, 3, 7), ...crops(-2.6, 1.4, 4, 2), ['Barrel', -2.8, 0, .4, 0, .9], ['Dummy', 1.8, 0, .5, .3, 1.3], ...fenceX(-2.1, 3.3, 3)], 1],
  farm_2: [[...at([...house({ doorAt: 1, floors: 2, stone: 1 }), ['Prop_Chimney2', .9, 5.6, -.4, 0, 1.2], ['Prop_Vine2', -1.8, 5.4, 2.1, PI, 1.2]], -1.4, -1.6, .66), ...crops(.8, -3.0, 4, 7), ...crops(-2.9, 1.5, 3, 2), ['Stall_Cart_Empty', -.1, 0, 1.6, .5, 1.1], ['FarmCrate_Apple', .7, 0, 2.6, .2, 1.5], ['FarmCrate_Carrot', -.6, 0, 2.9, .2, 1.5], ['Dummy', 2.2, 0, .8, .3, 1.4], ...fenceX(-2.1, 3.5, 3), ...fenceZ(3.7, -2, 3)], 1],
  woodcutter: [[...[[1.8, 1.8], [-1.8, 1.8], [1.8, -1.8], [-1.8, -1.8]].map(([x, z]) => ['Corner_Exterior_Wood', x, 0, z, 0, [1.5, .85, 1.5]]), ['Roof_RoundTiles_4x4', 0, 2.5, 0, 0, [.92, .85, .92]], ['Roof_Front_Brick4', 0, 2.5, 1.8, PI, [.92, .85, 1]], ['Workbench', .2, 0, .4, 0, 1.1], ['Wall_Plaster_Straight', -.9, 0, -1.8, 0, [.9, .85, 1]], ['Wall_Plaster_Straight', .9, 0, -1.8, 0, [.9, .85, 1]], ...logs(-1.5, 3.1, 3, PI / 2, .16), ...logs(3.0, .2, 6, 0, .16), ['Anvil_Log', 1.3, 0, 3.0, 0, 1.2], ['Axe_Bronze', 1.4, 1.1, 3.0, .5, 1.6, 0, 1.0]], .95],
  woodcutter_2: [[...at([...house({ stone: 1 }), ['Prop_Chimney', .9, 2.7, -.4, .3, 1.1], ['Prop_Vine1', -1.8, 2.9, 2.1, PI, 1.2]], -.7, -1.0, .9), ...logs(-1.7, 2.6, 6, PI / 2, .2), ...logs(2.7, .2, 6, 0, .3), ['Prop_Wagon', 1.6, 0, 2.7, 1.3, .7], ['Axe_Bronze', .4, .9, 3.4, .5, 1.6, 0, 1]], .95],
  sawmill: [[...at(house({ stone: 1, doorAt: 0 }), .4, -.6, .95), ...wheel(-2.2, 1.3, .2, 1.7), ...logs(1.0, 2.7, 3, PI / 2, .22), ['Prop_Crate', 2.9, 0, 1.6, .3, .9]], .92],
  sawmill_2: [[...at([...house({ floors: 2, stone: 1, doorAt: 0 }), ['Prop_Chimney', 1, 5.7, -.4, .2, 1.1], ['Banner_1', 1.2, 3.6, 2.4, PI, 1.1]], .4, -.7, .9), ...wheel(-2.2, 1.6, .2, 2.1), ...logs(1.1, 2.7, 6, PI / 2, .24), ['Prop_Crate', 3.0, 0, 1.2, .3, .9], ['Workbench', 3.0, 0, -.8, PI / 2, .9]], .88],
  bakery: [[...at([...house({ doorAt: 1 }), ['Prop_Chimney2', -1.0, 2.8, 0, .1, 1.5], ['Prop_Vine4', 1.8, 2.9, 2.1, PI, 1.2]], 0, -.7, .95), ['Stall_Cart_Empty', -1.5, 0, 2.4, .15, 1.2], ['Bag', .8, 0, 2.6, .2, 1.2], ['Bag', 2.5, 0, 1.8, 1, 1.1], ['FarmCrate_Apple', -.3, 0, 3.2, .1, 1.4]], .95],
  bakery_2: [[...at([...house({ doorAt: 1, floors: 2, stone: 1 }), ['Prop_Chimney2', -1.0, 5.8, 0, .1, 1.5], ['Prop_Chimney2', 1.1, 5.6, -.5, .1, 1.2], ['Banner_2', -.9, 3.6, 2.4, PI, 1.1], ['Prop_Vine1', 1.8, 5.6, 2.1, PI, 1.3]], 0, -.8, .9), ['Stall_Cart_Empty', -2.0, 0, 2.2, .15, 1.2], ['Stall_Cart_Empty', 2.4, 0, 2.2, -.25, 1.2], ['FarmCrate_Apple', -.9, 0, 3.1, .1, 1.5], ['Bag', 1.1, 0, 3.0, .2, 1.2], ['Barrel_Apples', .3, 0, 3.2, 0, 1]], .9],
  tavern: [[...at([...house({ floors: 2, doorAt: 0 }), ['Prop_Chimney', 1, 5.7, -.4, .2, 1.2], ['Banner_1', 1.1, 3.4, 2.4, PI, 1.4], ['Lantern_Wall', .1, 2.0, 2.15, PI, 1.6]], -.3, -.9, .88), ['Table_Large', 1.3, 0, 2.3, .15, .9], ['Stool', .5, 0, 3.2, 0, 1], ['Stool', 1.9, 0, 3.2, 0, 1], ['Barrel', 2.6, 0, .6, 0, 1.1], ['Barrel', 2.7, 0, -.4, 0, 1.1], ['Barrel', -2.6, 0, 1.5, 0, 1.1]], .9],
  tavern_2: [[...at([...house({ w: 3, d: 2, floors: 2, doorAt: 1, roof: false }), ['Roof_RoundTiles_6x6', 0, 6, 0, 0, [1, 1, .7]], ['Roof_Front_Brick6', 0, 6, 2, PI], ['Prop_Chimney', 2.0, 6.6, -.4, .2, 1.3], ['Balcony_Simple_Straight', 0, 3.1, 2.7, PI], ['Banner_1', 2.1, 3.4, 2.4, PI, 1.5], ['Banner_2', -2.1, 3.4, 2.4, PI, 1.5], ['Lantern_Wall', 1.1, 2.0, 2.15, PI, 1.7], ['Lantern_Wall', -1.1, 2.0, 2.15, PI, 1.7]], 0, -1, .74), ['Table_Large', 1.8, 0, 2.2, .15, .9], ['Table_Large', -1.7, 0, 2.4, -.1, .9], ['Stool', 1.4, 0, 3.1, 0, 1], ['Stool', -1.5, 0, 3.3, 0, 1], ['Barrel', 3.0, 0, .4, 0, 1.2], ['Barrel', -3.0, 0, .6, 0, 1.2]], .92],
  tannery: [[...at([...house({ stone: 1 }), ['Prop_Chimney2', .9, 2.8, -.2, 0, 1.4]], -.8, -1.3, .8), ['Cauldron', 1.9, 0, 1.9, 0, 1.4], ['Cauldron', .2, 0, 2.5, .4, 1.4], ['Barrel', 2.7, 0, .3, 0, 1.2], ['Banner_1', 2.3, .2, -1.2, PI / 2, 1.3], ['Banner_2', -2.2, .1, 1.6, 0, 1.3], ['Vase_2', -1.0, 0, 3.0, 0, 1.4]], .97],
  tannery_2: [[...at([...house({ stone: 2, floors: 2 }), ['Prop_Chimney2', .9, 5.6, -.2, 0, 1.6], ['Prop_Chimney2', -.9, 5.6, -.6, 0, 1.4]], -.9, -1.3, .76), ['Cauldron', 2.1, 0, 2.2, 0, 1.6], ['Cauldron', .2, 0, 2.6, .4, 1.6], ['Cauldron', 2.4, 0, .4, .4, 1.5], ['Barrel', 1.4, 0, -.6, 0, 1.2], ['Banner_1', 2.5, .2, -1.6, PI / 2, 1.4], ['Banner_2', -2.2, .1, 1.7, 0, 1.4], ['Prop_Wagon', -1.6, 0, 2.6, 1.7, .55]], .95],
  watchtower: [[...shell(2, 2, 2, (i, f) => f === 0 ? (i ? W.stone : W.sdoor) : W.swin, (j, f) => f && !j ? W.swin : W.stone, () => W.stone), ['Roof_Tower_RoundTiles', 0, 6, 0, 0, .9], ['Lantern_Wall', .2, 2.0, 2.15, PI, 1.6], ['Flower_3_Group', 1.6, 0, 3, 0, 1.2], ['Shield_Wooden', 1.0, 1.4, 2.3, PI, 1.4], ['WeaponStand', -2.9, 0, 2.2, .3, 1]], .74],
  watchtower_2: [[...shell(2, 2, 3, (i, f) => f === 0 ? (i ? W.stone : W.sdoor) : f === 2 ? W.swin : W.stone, (j, f) => f === 2 ? W.swin : W.stone, () => W.stone), ['Roof_Tower_RoundTiles', 0, 9, 0, 0, .95], ['Banner_1', 0, 4, 2.4, PI, 2], ['Lantern_Wall', .2, 2.0, 2.15, PI, 1.6], ['Prop_Vine1', -1.7, 5, 2.1, PI, 1.6], ['Dummy', 3.0, 0, 1.6, .3, 1.2], ['WeaponStand', -3.0, 0, 2.2, .3, 1.1], ['Barrel', 3.0, 0, .2, 0, 1.1]], .72],
  market: [[['Stall_Cart_Empty', -1.7, 0, -.9, .1, 1.5], ['Stall_Cart_Empty', 1.7, 0, -1.1, -.15, 1.5], ['Stall_Cart_Empty', .1, 0, 1.6, .1, 1.5], ['FarmCrate_Carrot', -2.4, 0, 1.3, .3, 1.6], ['FarmCrate_Apple', 2.3, 0, 1.0, -.2, 1.6], ['Bag', 1.9, 0, 2.2, 0, 1.2], ['Barrel', -2.8, 0, .3, 0, 1.1], ['Prop_Crate', -1.9, 0, 2.6, .3, .8], ['RockPath_Square_Wide', 0, 0, .3, 0, 1.5], ['Lantern_Wall', 0, 1.6, .2, PI, 1.4]], 1],
  market_2: [[...[[-1.9, 1.4], [1.9, 1.4], [-1.9, -1.8], [1.9, -1.8]].map(([x, z]) => ['Corner_Exterior_Wood', x, 0, z, 0, [1.5, 1.1, 1.5]]), ['Roof_RoundTiles_4x4', 0, 3.3, -.2, 0, [.98, .9, .9]], ['Roof_Front_Brick4', 0, 3.3, 1.5, PI, [.98, .9, 1]], ['Table_Large', 0, 0, .3, 0, 1], ['Stall_Cart_Empty', -2.3, 0, 2.6, .2, 1.4], ['Stall_Cart_Empty', 2.2, 0, 2.5, -.2, 1.4], ['Banner_1', 0, 2.3, 2.0, PI, 1.4], ['Barrel', 3.0, 0, .3, 0, 1.2], ['FarmCrate_Carrot', -.1, 0, 3.0, .1, 1.7], ['Bag', 1.0, 0, 3.2, 0, 1.2], ['RockPath_Square_Wide', 0, 0, .3, 0, 1.6]], 1],
  scaffold: [[...[-2.2, 2.2].flatMap(x => [-1.8, 1.8].map(z => ['Corner_Exterior_Wood', x, 0, z, 0, [1.3, 1.1, 1.3]])), ...[1.3, 2.7].flatMap(h => [['Wall_BottomCover', 0, h, 1.8, PI, [2.2, 1.6, .8]], ['Wall_BottomCover', 0, h, -1.8, 0, [2.2, 1.6, .8]], ['Wall_BottomCover', 2.2, h, 0, PI / 2, [1.8, 1.6, .8]], ['Wall_BottomCover', -2.2, h, 0, PI / 2, [1.8, 1.6, .8]]]), ['Floor_WoodLight', -1.1, 1.4, 0, 0, [1, 1, 1.6]], ['Floor_WoodDark', 0, .05, 0, 0, [2, 1, 1.7]], ...logs(.6, 3.0, 3, PI / 2, .16), ['Prop_Crate', -2.0, 0, 2.9, .3, .9], ['Prop_Crate', 1.0, .1, -.2, .5, .9]], .95],
};
// ---- new buildings, third levels, the great work and the raiders' style ----
const tree = (n, x, z, k) => [n, x, 0, z, x + z, k], apples = (x, z) => ['Barrel_Apples', x, 0, z, 0, 1];
Object.assign(B, {
  fishery: [[...at([...house({ doorAt: 0 }), ['Prop_Chimney', .9, 2.7, -.4, .3, 1]], .3, -1.2, .8), ['Floor_WoodDark', -1.6, .15, 1.9, 0, [1.1, 4, 1.3]], ['Floor_WoodDark', .7, .15, 1.9, 0, [1.1, 4, 1.3]], ['Prop_WoodenFence_Single', -1.6, .15, 3.1, 0], ['Barrel', 1.5, .2, 2.3, 0, 1], ['Rope_1', .4, .3, 2.4, 0, 1.4], ['Bucket_Wooden_1', -.6, .2, 2.6, 0, 1.4], ['Banner_1', 2.6, .3, .6, PI / 2, 1.2], ['Prop_Crate', -2.7, 0, .9, .3, .8]], .95],
  fishery_2: [[...at([...house({ floors: 2, stone: 1, doorAt: 0 }), ['Prop_Chimney', .9, 5.7, -.4, .3, 1.1], ['Lantern_Wall', .2, 2, 2.15, PI, 1.6]], .3, -1.3, .8), ['Floor_WoodDark', -1.8, .15, 1.9, 0, [1.2, 4, 1.4]], ['Floor_WoodDark', .8, .15, 1.9, 0, [1.4, 4, 1.4]], ...fenceX(-2, 3.2, 2), ['Barrel', 1.6, .2, 2.2, 0, 1.1], ['Barrel', 2.4, .2, 1.6, 0, 1.1], ['Rope_1', .4, .3, 2.4, 0, 1.6], ['Banner_1', 2.7, .3, .2, PI / 2, 1.4], ['Banner_2', -2.6, .3, .6, PI / 2, 1.4], ['Prop_Crate', -2.4, .2, 1.7, .3, .9]], .95],
  orchard: [[...at([...house({ doorAt: 0 })], -1.5, -1.6, .58), tree('CommonTree_3', 1.7, -1.7, .42), tree('CommonTree_4', 2.2, .3, .42), tree('CommonTree_5', .3, .6, .48), tree('CommonTree_3', -1.7, 1.7, .4), tree('CommonTree_4', 1.2, 2.2, .4), apples(-.5, 1.9), ['FarmCrate_Carrot', .3, 0, 2.9, .2, 1.5], ...fenceX(-2.1, 3.5, 3)], 1],
  orchard_2: [[...at([...house({ doorAt: 0, floors: 2 }), ['Prop_Chimney', .9, 5.7, -.4, .3, 1.1]], -1.5, -1.6, .62), tree('CommonTree_3', 1.5, -2.1, .5), tree('CommonTree_4', 2.6, -.8, .48), tree('CommonTree_5', .9, .3, .58), tree('CommonTree_3', 2.5, 1.2, .46), tree('CommonTree_3', -1.9, 1.6, .46), tree('CommonTree_4', 1.0, 2.3, .44), apples(-.7, 1.6), apples(-.2, 2.4), ['Prop_Wagon', -1.4, 0, 2.8, 1.5, .55], ...fenceX(-2.1, 3.6, 3), ...fenceZ(3.6, -2, 3)], 1],
  smithy: [[...at([...house({ stone: 1, doorAt: 1 }), ['Prop_Chimney2', -.9, 2.6, 0, 0, 1.9]], -.2, -1.0, .88), ['Anvil_Log', 1.2, 0, 2.5, .3, 1.5], ['Anvil', 1.2, .85, 2.5, .3, 1.3], ['WeaponStand', -1.6, 0, 2.4, .2, 1.3], ['Barrel', 2.6, 0, .9, 0, 1.1], ['Whetstone', 2.5, 0, 2.3, -.4, 1.2], ...logs(-2.9, .3, 3, 0, .13)], .95],
  smithy_2: [[...at([...house({ stone: 2, floors: 2, doorAt: 1 }), ['Prop_Chimney2', -.9, 5.6, 0, 0, 2.1], ['Prop_Chimney2', .9, 5.5, -.6, 0, 1.5], ['Banner_1', -.9, 3.6, 2.4, PI, 1.1]], -.3, -1.1, .82), ['Anvil_Log', 1.0, 0, 2.5, .3, 1.6], ['Anvil', 1.0, .9, 2.5, .3, 1.4], ['WeaponStand', -1.7, 0, 2.4, .2, 1.4], ['Barrel', 2.7, 0, .7, 0, 1.1], ['Barrel', 2.8, 0, -.3, 0, 1.1], ['Whetstone', 2.4, 0, 2.2, -.4, 1.3], ...logs(-2.9, .3, 6, 0, .15)], .95],
  longhouse: [[...shell(2, 4, 1, (i) => i ? W.win : W.door, j => j % 2 ? W.grid : W.win, () => W.grid), ['Roof_RoundTiles_4x8', 0, 3, 0, 0, [1, 1.1, 1]], ['Roof_Front_Brick4', 0, 3, 4, PI, [1, 1.1, 1]], ['Shield_Wooden', .15, 1.9, 4.3, PI, 1.7], ['Shield_Wooden', 1.95, 2.6, 4.3, PI, 1.4], ['Shield_Wooden', 2.3, 1.8, 2.0, PI / 2, 1.5], ['Shield_Wooden', 2.3, 1.8, -.4, PI / 2, 1.5], ['Prop_Chimney', .2, 5.0, -1.4, 0, 1.1], ['@red1', -2.6, 0, 4.4, PI, 1.6], ['Barrel', 2.9, 0, 3.4, 0, 1.2]], .68],
  runestone: [[['Rock_Medium_1', 0, -.2, 0, .3, [.75, 2.3, .55]], ['Rock_Medium_2', -1.7, -.1, .9, 1, .42], ['Rock_Medium_3', 1.6, -.1, .8, 2, .4], ['Rock_Medium_2', 1.2, -.1, -1.4, 3, .38], ['Rock_Medium_3', -1.3, -.1, -1.3, 4, .38], ['Shield_Wooden', .1, 2.0, 1.0, PI, 1.8], ['Flower_3_Group', -.7, 0, 1.9, 0, 1.1], ['Flower_4_Group', .9, 0, 1.9, 1, 1], ['RockPath_Round_Wide', 0, .02, .8, 0, 1.6], ['Torch_Metal', -1.5, .9, 1.1, 0, 1.6], ['@red1', 2.1, 0, -.2, PI, 1.4]], 1],
});
const basin = (x, z, k = 1) => [['@water:Floor_Brick', x, .16, z, 0, [1.2 * k, 1, 1.1 * k]], ...Array.from({ length: 12 }, (_, i) => ['Pebble_Square_' + (i % 2 ? 4 : 2), x + Math.cos(i * PI / 6) * 1.55 * k, 0, z + Math.sin(i * PI / 6) * 1.4 * k, i, 3.0 * k])];
const bloomRing = (r, n, k) => Array.from({ length: n }, (_, i) => [i % 2 ? 'Flower_3_Group' : 'Flower_4_Group', Math.cos(i * 6.283 / n) * r, 0, Math.sin(i * 6.283 / n) * r * .95, i, k]);
// ---- the hill country, village greens and street furniture ----
const crag = (a, b, c) => [['Rock_Medium_1', -.9, -.3, -.8, a, [1.0, 1.7, .9]], ['Rock_Medium_2', 1.2, -.3, -.6, b, [.9, 1.35, .8]], ['Rock_Medium_3', .2, -.2, 1.1, c, [.95, .9, .7]], ['Pebble_Square_2', -1.9, 0, 1.6, 1, 2.4], ['Pebble_Square_4', 2.1, 0, 1.5, 2, 2.4], ['Grass_Common_Tall', -2.2, 0, .6, 0, .8], ['Fern_1', 1.9, 0, 2.0, 0, .12]];
const beds = (x, z) => [['Mushroom_Common', x, 0, z, 0, 2.6], ['Mushroom_Common', x + .9, 0, z + .3, 2, 2.0], ['Plant_1', x - .8, 0, z + .4, 1, .9], ['Flower_4_Group', x + 1.7, 0, z, 1, 1.1], ['Mushroom_Laetiporus', x + .3, .1, z + .9, 0, 1.6]];
Object.assign(B, {
  crag_0: [crag(.3, 1.4, 4), 1], crag_1: [crag(2.2, 3.1, 1), 1], crag_2: [crag(4.1, .4, 2.5), 1],
  quarry: [[['Rock_Medium_1', -.6, -.3, -1.6, .4, [1.1, 1.8, .7]], ['Rock_Medium_2', 1.6, -.3, -1.5, 2, [.8, 1.2, .7]], ...[[-1.9, .8], [.2, .8], [-1.9, -.6], [.2, -.6]].map(([x, z]) => ['Corner_Exterior_Wood', x, 0, z, 0, [1.3, 1.0, 1.3]]), ['Roof_RoundTiles_4x4', -.85, 2.9, .1, 0, [.62, .6, .52]], ['Prop_Wagon', 1.6, 0, 1.5, .9, .7], ['Rock_Medium_3', 1.6, .5, 1.5, 1, .22], ['Pickaxe_Bronze', -.8, .9, 1.7, .4, 1.8, 0, .9], ['Pebble_Square_2', -1.2, 0, 2.3, 1, 2.6], ['Pebble_Square_4', .1, 0, 2.6, 2, 2.6]], .95],
  quarry_2: [[['Rock_Medium_1', 1.4, -.3, -1.9, .4, [1.1, 2.1, .7]], ['Rock_Medium_2', 2.6, -.3, -.4, 2, [.7, 1.3, .7]], ...at([...house({ stone: 2, floors: 2, doorAt: 1 }), ['Prop_Chimney', .9, 5.7, -.4, .3, 1.1], ['Banner_1', -.9, 3.6, 2.4, PI, 1.1]], -1.1, -1.0, .72), ['Prop_Wagon', 1.7, 0, 1.7, .9, .8], ['Rock_Medium_3', 1.7, .5, 1.7, 1, .26], ['Pickaxe_Bronze', -.4, .9, 1.9, .4, 1.9, 0, .9], ['Prop_Crate', -2.7, 0, 1.4, .3, .8], ['Pebble_Square_2', -1.4, 0, 2.6, 1, 2.6], ['Pebble_Square_4', .1, 0, 2.9, 2, 2.6]], .95],
  herbalist: [[...at([...house({ doorAt: 1 }), ['Prop_Vine1', -1.8, 2.9, 2.1, PI, 1.4], ['Prop_Vine2', 1.7, 2.9, 2.1, PI, 1.2], ['Prop_Chimney2', .9, 2.7, -.4, 0, 1]], -.9, -1.3, .68), ...beds(1.4, -1.0), ...beds(-1.6, 1.7), ['Cauldron', 1.7, 0, 1.4, 0, 1.4], ['Bench', .6, 0, 2.8, 0, 1], ...fenceX(-2.1, 3.4, 3)], 1],
  herbalist_2: [[...at([...house({ doorAt: 1, floors: 2 }), ['Prop_Vine1', -1.8, 5.7, 2.1, PI, 1.5], ['Prop_Vine2', 1.7, 5.4, 2.1, PI, 1.4], ['Prop_Vine4', -.3, 2.9, 2.1, PI, 1.2], ['Prop_Chimney2', .9, 5.7, -.4, 0, 1.2], ['Lantern_Wall', .2, 2, 2.15, PI, 1.6]], -.9, -1.4, .68), ...beds(1.5, -1.4), ...beds(1.4, .1), ...beds(-1.7, 1.7), ['Cauldron', 1.5, 0, 1.9, 0, 1.5], ['Vase_2', 2.6, 0, 1.6, 0, 1.4], ['Bench', .5, 0, 2.8, 0, 1], ...fenceX(-2.1, 3.4, 3), ...fenceZ(3.4, -2.2, 3)], 1],
  green: [[['@blossom:CommonTree_5', -.5, 0, -.9, 1, .92], ...[[-.2, .9], [1.3, .4], [.8, 2.0], [-1.2, 1.9]].map(([x, z], i) => ['RockPath_Round_Wide', x, .02, z, i, 1.2]), ['Bench', 2.0, 0, -.6, -.4, 1.4], ['Bench', -2.2, 0, 1.1, PI / 2, 1.4], ...bloomRing(2.9, 10, 1.6)], 1.06],
  green_2: [[['@blossom:CommonTree_5', -1.4, 0, -1.4, 1, 1.0], ['@blossom:CommonTree_4', 1.8, 0, -1.6, 2, .8], ...basin(.3, 1.0, 1.05), ['Vase_2', .3, .1, .9, 0, 3.0], ['Bench', 2.7, 0, 1.0, -PI / 2, 1.4], ['Bench', -2.4, 0, 1.2, PI / 2, 1.4], ...bloomRing(3.1, 14, 1.8)], 1.08],
  green_3: [[['@blossom:CommonTree_5', 0, 0, -1.1, 1, 1.35], ['@blossom:CommonTree_4', -2.4, 0, -.9, 2, .8], ['@blossom:CommonTree_4', 2.4, 0, -.9, 4, .8], ...basin(0, 1.5, 1.1), ['Vase_2', 0, .1, 1.4, 0, 3.4], ['@gilt:1', -2.4, 0, 2.2, PI, 2.0], ['@gilt:2', 2.4, 0, 2.2, PI, 2.0], ...bloomRing(3.2, 18, 1.9)], 1.1],
  sapling: [[['Pine_4', -1.4, 0, -.9, 0, .2], ['CommonTree_4', 1.3, 0, -1.1, 1, .2], ['Pine_5', .1, 0, .4, 2, .22], ['CommonTree_3', 1.8, 0, 1.2, 1, .18], ['Pine_2', -1.7, 0, 1.4, 2, .18], ['Bucket_Wooden_1', .6, 0, 1.9, 0, 1.4], ...fenceX(-2.1, 2.9, 3)], 1],
});
// ---- cloth from the river valley, wind and water from the highland ----
const line = (x, z, n) => Array.from({ length: n }, (_, i) => [['@cloth:1', '@gilt:2', '@red:1', '@cloth:2'][i % 4], x + i * 1.25, 0, z, PI, 1.25]);
const mill = fl => [...shell(2, 2, fl, (i, f) => f === 0 ? (i ? W.stone : W.sdoor) : f === fl - 1 ? W.stone : W.swin, (j, f) => f ? W.swin : W.stone, () => W.stone), ['Roof_Tower_RoundTiles', 0, fl * 3, 0, 0, .92]];
Object.assign(B, {
  weaver: [[...at([...house({ doorAt: 1 }), ['Prop_Chimney', .9, 2.7, -.4, .2, 1]], -.4, -1.4, .84), ...line(-2.6, 2.3, 4), ['Bag', 2.7, 0, 1.0, 0, 1.3], ['FarmCrate_Empty', 2.6, 0, 2.4, .3, 1.6]], .97],
  weaver_2: [[...at([...house({ doorAt: 1, floors: 2, stone: 1 }), ['Prop_Chimney', .9, 5.7, -.4, .2, 1.1], ['@cloth:1', -1.0, 3.5, 2.4, PI, 1.4]], -.4, -1.4, .84), ...line(-2.7, 2.2, 5), ['Bag', 2.9, 0, .8, 0, 1.3], ['Prop_Wagon', 2.2, 0, 3.0, 1.4, .5]], .95],
  windmill: [[...mill(2), ['Bag', 2.9, 0, 1.4, 0, 1.4], ['Bag', 2.7, 0, 2.4, 1, 1.2], ['Barrel', -2.8, 0, 1.6, 0, 1.1]], .78],
  windmill_2: [[...mill(3), ['Bag', 2.9, 0, 1.4, 0, 1.5], ['Bag', 2.7, 0, 2.4, 1, 1.4], ['Prop_Wagon', -2.6, 0, 2.8, 1.6, .6], ['Prop_Vine1', -1.7, 5, 2.1, PI, 1.6]], .74],
  springhouse: [[...at([...house({ stone: 1 })], -1.0, -1.7, .66), ...basin(1.0, .9), ['@water:Floor_Brick', 1.0, .1, 2.9, 0, [.35, 1, .8]], ['Bucket_Wooden_1', -1.4, 0, 1.6, 0, 1.6], ['Plant_1', 2.9, 0, 1.4, 0, .8]], .98],
  springhouse_2: [[...at([...house({ stone: 2, floors: 2 })], -1.1, -1.7, .66), ...basin(.9, .9, 1.25), ['Vase_2', .9, .1, .7, 0, 2.6], ['@water:Floor_Brick', .9, .1, 3.0, 0, [.45, 1, .8]], ['Bucket_Wooden_1', -2.2, 0, 1.6, 0, 1.6], ['Plant_1', 3.0, 0, -.6, 0, .9]], .98],
});
const hallBase = fl => [...shell(3, 2, fl, (i, f) => f === 0 && i === 1 ? W.sdoor : f === 0 ? W.stone : W.win, (j, f) => f ? W.win : W.stone, () => W.stone), ['Stairs_Exterior_Straight', 0, 0, 3.0, PI, [.8, .6, .8]]], hallRoof = y => [['Roof_RoundTiles_6x6', 0, y, 0, 0, [1, 1, .7]], ['Roof_Front_Brick6', 0, y, 2, PI]];
const hallTower = fl => [...at([...shell(1, 1, fl, () => W.swin, () => W.stone, () => W.stone), ['Roof_Tower_RoundTiles', 0, fl * 3, 0, 0, .62]], 3.6, -.6, 1), ['Banner_1', 3.6, fl * 3 - 2, .7, PI, 1.4]];
B.hall_1 = [[...hallBase(1), ['Floor_WoodLight', -1.6, 3, 0, 0, [1.4, 1, 1.8]], ...B.scaffold[0].map(q => { const c = [...q]; c[2] = (q[2] || 0) + 3; return c; }).slice(0, 12), ...logs(2.6, 3.4, 3, PI / 2, .16)], .72];
B.hall_2 = [[...hallBase(2), ...hallRoof(6), ['Prop_Chimney', 2, 6.6, -.4, .2, 1.3], ['Banner_1', -2, 3.6, 2.4, PI, 1.4], ['Banner_2', 2, 3.6, 2.4, PI, 1.4], ['Lantern_Wall', 1.1, 2, 2.2, PI, 1.7]], .76];
B.hall_3 = [[...at([...B.hall_2[0]], -.9, 0), ...at(hallTower(4), -.6, 0)], .76];
B.hall_4 = [[...at([...B.hall_2[0]], -.9, 0), ...at(hallTower(5), -.6, 0), ...at([...shell(1, 1, 3, () => W.swin, () => W.stone, () => W.stone), ['Roof_Tower_RoundTiles', 0, 9, 0, 0, .62]], -4.9, -.8), ['Balcony_Simple_Straight', -.9, 3.1, 2.7, PI], ['Flower_3_Group', -3.2, 0, 3.0, 0, 1.4], ['Flower_4_Group', 1.4, 0, 3.0, 1, 1.4], ['Bush_Common_Flowers', 2.7, 0, 2.6, 0, .8]], .74];
// the third level: the grand building, with a tower of its own and pennants
const annex = (fl, tall = 1) => at([...shell(1, 1, fl, (i, f) => f ? W.swin : W.stone, (j, f) => f ? W.win : W.stone, () => W.stone), ['Roof_Tower_RoundTiles', 0, fl * 3, 0, 0, .6], ['Prop_Vine1', -.6, fl * 3 - .4, 1.1, PI, 1]], 2.5, -1.9, .72 * tall);
for (const k of ['farm', 'woodcutter', 'bakery', 'tavern', 'sawmill', 'tannery', 'market', 'fishery', 'orchard', 'smithy', 'quarry', 'herbalist', 'weaver', 'springhouse']) { const [P, sc] = B[k + '_2']; B[k + '_3'] = [[...at(P, -.55, .2, .97), ...annex(/farm|orchard|market/.test(k) ? 3 : 4)], sc]; }
B.windmill_3 = [[...mill(3), ...at([...mill(2)], 4.0, -.2, .62), ['Bag', 1.9, 0, 3.0, 0, 1.5], ['Barrel', -2.8, 0, 1.6, 0, 1.2], ['@gilt:1', -2.7, 0, 2.6, PI, 1.6]], .74];
B.watchtower_3 = [[...B.watchtower_2[0].filter(q => !/^Roof_Tower/.test(q[0])), ...shell(2, 2, 1, () => W.swin, () => W.swin, () => W.swin).map(q => { const c = [...q]; c[2] += 9; return c; }), ['Roof_Tower_RoundTiles', 0, 12, 0, 0, 1.05], ['Banner_2', 0, 7, 2.4, PI, 2], ...at([...shell(1, 1, 1, () => W.stone, () => W.stone, () => W.stone), ['Roof_Tower_RoundTiles', 0, 3, 0, 0, .6]], 3.2, .6)], .7];
B.terrace = [[...at(B.rowhouse[0], -1.6, 0, 1), ...at([...house({ w: 2, d: 2, floors: 2, stone: 1, doorAt: 1 }), ['Prop_Chimney', -.9, 5.7, -.4, .2, 1.2], ['Flower_4_Group', .9, 0, 3, 0, 1.3]], 3.4, .3, .98)], .66];
B.manor = [[...B.gardenhouse[0].slice(0, 0), ...at([...house({ w: 3, d: 2, floors: 2, stone: 1, doorAt: 1, roof: false }), ...hallRoof(6), ['Prop_Chimney', 2.1, 6.5, -.4, .2, 1.3], ['Prop_Vine1', -2.9, 5.6, 2.1, PI, 1.7], ['Prop_Vine2', 2.8, 5.4, 2.1, PI, 1.5], ['Balcony_Simple_Straight', 0, 3.1, 2.7, PI]], 0, -1.5, .74), ...B.gardenhouse[0].filter(q => /^(Prop_WoodenFence|Bush|Flower|RockPath|Bench)/.test(q[0]) && q[3] > .1)], 1];
// raider colours: dark red timber, shields on the walls, red banners
const STYLED = ['rowhouse', 'terrace', 'gardenhouse', 'manor', 'tavern_2', 'tavern_3', 'bakery_2', 'bakery_3', 'market_2', 'market_3', 'watchtower_2', 'watchtower_3'];
// the highland style: stone walls, steep slate roofs, stone corners. Each trade keeps a hint of its colour
const slate = c => c.map((v, i) => v * .42 + [.10, .125, .17][i]);
const highland = P => P.map(q => { const c = [...q]; c[0] = c[0].replace('Wall_Plaster_WoodGrid', 'Wall_UnevenBrick_Straight').replace('Wall_Plaster', 'Wall_UnevenBrick').replace('Corner_Exterior_Wood', c[5] && c[5].length ? 'Corner_Exterior_Wood' : 'Corner_Exterior_Brick');
  if (/^Roof_(Round|Front|Tower)/.test(c[0])) { const k = c[5] ?? 1, v = typeof k === 'number' ? [k, k, k] : [...k]; v[1] *= /Tower/.test(c[0]) ? 1.35 : 1.5; c[4] = c[4] ?? 0; c[5] = v; } return c; });
const front = { rowhouse: [2.3, .7], terrace: [2.3, .7], gardenhouse: [.5, .8], manor: [.3, .74], tavern_2: [.6, .74], tavern_3: [.6, .72], bakery_2: [1.0, .9], bakery_3: [1.0, .87], market_2: [1.5, 1], market_3: [1.5, .97], watchtower_2: [2.3, 1], watchtower_3: [2.3, 1] };
const S_ = {}; for (const k of STYLED) { const [P, sc] = B[k], [z, f] = front[k], hi = /tavern|bakery_|rowhouse|terrace|manor|watch/.test(k) ? 3.2 * f : 2.4 * f; S_['r_' + k] = [[...P.map(q => /^Banner_[12]$/.test(q[0]) ? ['@red' + q[0].slice(-1), ...q.slice(1)] : q), ...(/market/.test(k) ? [] : [[-.9, 0], [0, .25], [.9, 0]].map(([x, y]) => ['Shield_Wooden', x * f - (/_3|terrace/.test(k) ? .6 : 0), hi + y, z + .15, PI, 1.35])), ['@red1', -2.9, 0, 2.3, PI, 2.1], ['@red2', 2.9, 0, 2.2, PI, 2.1]], sc]; }
// ---- the long bridge, in four states, and the inventions that come from building it ----
const row = (n, w, f) => Array.from({ length: n }, (_, i) => f((i - (n - 1) / 2) * w, i));
const lampOn = (x, y, z) => ['CandleStick_Stand', x, y, z, 0, 1.7];
const arches = (n, h) => row(n, 4, x => [['Wall_UnevenBrick_Door_Round', x, 0, 1.7, PI, [2, h, 1.2]], ['Wall_UnevenBrick_Door_Round', x, 0, -1.7, 0, [2, h, 1.2]], ['Floor_UnevenBrick', x, 3 * h, 0, 0, [2, 1, 1.8]], ['Wall_UnevenBrick_Straight', x, 3 * h, 1.75, PI, [2, .27, 1]], ['Wall_UnevenBrick_Straight', x, 3 * h, -1.75, 0, [2, .27, 1]]]).flat();
const feet = (n, w, h) => row(n, w, x => [['Rock_Medium_2', x, -.4, 1.2, x, [.7, .8, .6]], ['Rock_Medium_3', x, -.4, -1.2, x + 1, [.7, .8, .6]], ...[-1.2, 1.2].map(z => ['Corner_ExteriorWide_Brick', x, 0, z, 0, [2.2, h, 2.2]])]).flat();
const ramps = (x, y) => [-1, 1].flatMap(d => [['Stairs_Exterior_Straight', d * x, 0, 0, d * PI / 2, [1.7, y, 1.5]]]);
const keep = (x, fl, k) => at([...shell(1, 1, fl, (i, f) => f ? W.swin : W.sdoor, (j, f) => f ? W.swin : W.stone, () => W.stone), ['Roof_Tower_RoundTiles', 0, fl * 3, 0, 0, .66], ['@gilt:1', 0, fl * 3 - 2.6, 1.25, PI, 1.3]], x, 0, k);
const flatParts = (o, y) => o.map(q => { const c = [...q]; c[2] = (q[2] || 0) + y; return c; });
const crane = (x, z) => [['Corner_Exterior_Wood', x, 0, z, 0, [2, 2.1, 2]], ['Corner_Exterior_Wood', x - .3, 6.0, z, 0, [1.4, 1.5, 1.4], 0, -1.15], ['Corner_Exterior_Wood', x + 1.4, 0, z, 0, [1.3, 1.6, 1.3], 0, .3], ['Rope_1', x + .3, 2.4, z + .2, 0, 1.6], ['Barrel', x - .1, 1.2, z + .5, 0, .8, 0, PI / 2], ['Prop_Crate', x + 3.6, 3.4, z, .3, .7], ['Rope_1', x + 3.6, 4.6, z, 0, 1]];
const SPAN = {
  bridge_0: [[...feet(4, 8, 1.0), ...at(B.scaffold[0], -12, 0, .9), ...at(B.scaffold[0], 12, 0, .9), ...crane(3.4, .6), ...logs(-5, 3.0, 6, PI / 2, .2), ['Prop_Crate', 0, 0, 2.6, .4, 1], ['Rock_Medium_1', 7.4, -.1, 2.6, 1, .4]], .92],
  bridge_1: [[...feet(4, 8, .95), ...row(8, 4, x => [['Floor_WoodLight', x, 3, 0, PI / 2, [1.8, 4, 2]]]).flat(), ...fenceX(-15, 1.7, 16).concat(fenceX(-15, -1.7, 16)).map(q => (q[2] = 3.1, q)), ...row(4, 8, x => [['Corner_Exterior_Wood', x, 2.6, 1.8, 0, [1.4, .75, 1.4]], ['Corner_Exterior_Wood', x, 2.6, -1.8, 0, [1.4, .75, 1.4]]]).flat(), ...ramps(17.4, 1.0)], .92],
  bridge_2: [[...arches(8, 1.35), ...row(5, 8, x => [['Corner_ExteriorWide_Brick', x, 0, 1.9, 0, [2, 1.75, 2]], lampOn(x, 5.2, 1.7)]).flat(), ...ramps(17.4, 1.3), ['Prop_Vine1', -6, 4.2, 2.0, PI, 1.6], ['Prop_Vine2', 6, 4.2, 2.0, PI, 1.5]], .92],
  bridge_3: [[...arches(8, 1.7), ...row(5, 8, x => [['Corner_ExteriorWide_Brick', x, 0, 1.9, 0, [2.2, 2.1, 2.2]], lampOn(x, 6.3, 1.7)]).flat(), ...ramps(17.4, 1.65), ...keep(-10, 5, 1.15), ...keep(10, 5, 1.15), ...row(4, 4, x => [['@gilt:2', x, 5.4, 1.9, PI, 1.7]]).flat(), ['Prop_Vine1', -6, 5.2, 2.0, PI, 1.8], ['Prop_Vine2', 6, 5.2, 2.0, PI, 1.7], ['Prop_Vine4', 14, 5.2, 2.0, PI, 1.7]], .92],
};
const pane = (x, y, z, ry, s, rx = 0) => ['@pane:Floor_Brick', x, y, z, ry, s, PI / 2 + rx];
const beam = (x, y, z, len, rx = 0, rz = 0) => ['Corner_Exterior_Wood', x, y, z, 0, [.62, len / 3, .62], rx, rz];
Object.assign(SPAN, {
  // a wheel seen from the front; the game turns it
  o_wheel: [[...[0, 1, 2, 3, 4, 5, 6, 7].map(i => i * PI / 4).flatMap(t => [['Corner_Exterior_Wood', 0, 0, 0, 0, [.42, .62, .42], 0, t], ['Corner_Exterior_Wood', -Math.sin(t) * 1.72, Math.cos(t) * 1.72, .1, 0, [.5, .46, .5], 0, t + PI / 2 + .39], ['Floor_WoodLight', -Math.sin(t) * 1.98, Math.cos(t) * 1.98, .3, 0, [.34, 5, .40], PI / 2, t]]), ['Barrel', 0, -.35, .2, 0, .7]], 1],
  // a little glasshouse
  o_glass: [[...crops(-1.1, -.5, 3, 2, 1.3), ...[-1.5, 0, 1.5].flatMap(x => [beam(x, 0, .95, 1.7), beam(x, 0, -.95, 1.7), beam(x, 1.65, .95, 1.35, -.80), beam(x, 1.65, -.95, 1.35, .80)]), beam(-1.5, 1.7, .95, 3, 0, -PI / 2), beam(-1.5, 2.6, 0, 3, 0, -PI / 2), beam(-1.5, .08, .95, 3, 0, -PI / 2), ...[-.75, .75].flatMap(x => [pane(x, .85, .95, 0, [.72, 1, .8]), pane(x, 2.12, .48, 0, [.72, 1, .64], -.80)]), ['@pane:Floor_Brick', 1.5, .85, 0, 0, [.8, 1, .9], 0, PI / 2]], 1],
  o_crane: [crane(-1.2, 0), .8],
});
if (SNOW) for (const k of ['farm', 'farm_2', 'farm_3']) B[k][0] = B[k][0].filter((q, i) => q[0] !== '@crop' || i % 3 === 0).map(q => q[0] === '@crop' ? [q[0], q[1], 0, q[3], q[4], q[5] * .55] : q);
const TREE = {
  forest_0: [['Pine_2', -1.6, 0, -1.2, 0, .62], ['Pine_4', 1.5, 0, -1.5, 1, .55], ['Pine_5', .1, 0, 1.0, 2, .58], ['CommonTree_3', 2.0, 0, 1.1, 1, .5], ['Fern_1', -1.8, 0, 1.6, 0, .16], ['Mushroom_Common', -.9, 0, 2.2, 0, 1.6]],
  forest_1: [['CommonTree_3', -1.5, 0, -1.0, 0, .62], ['CommonTree_4', 1.5, 0, -1.2, 2, .6], ['CommonTree_5', .2, 0, 1.2, 1, .7], ['Bush_Common', -1.9, 0, 1.6, 0, .7], ['Pine_5', 2.2, 0, 1.0, 1, .42]],
  forest_2: [['CommonTree_4', -1.4, 0, -1.2, 4, .6], ['Pine_4', 1.6, 0, -1.0, 2, .6], ['CommonTree_3', .9, 0, 1.4, 5, .5], ['Pine_2', -1.7, 0, 1.0, 1, .48], ['Bush_Common_Flowers', 2.4, 0, 1.8, 0, .7]],
};
const MISC = {
  bridge: { P: [...[-3, -1, 1, 3].map(x => ['Floor_WoodLight', x, .45, 0, PI / 2, [1, 6, 1]]), ...fenceX(-3, -.95, 4).map(q => (q[2] = .5, q)), ...fenceX(-3, .95, 4).map(q => (q[2] = .5, q)), ['Lantern_Wall', -4, .4, .9, 0, 1.2]], s: .98, yaw: 0 },
  raft: { P: [['Floor_WoodDark', 0, .3, 0, 0, [1.1, 5, 1.6]], ['Barrel', -.5, .3, -.8, 0, .9], ['Prop_Crate', .4, .3, -.6, .3, .8], ['Banner_1', -.2, 1.0, .5, PI / 2, .9], ['Bag', .3, .3, .8, 0, 1]], s: 1, yaw: .2 },
  floatlog: { P: [log(0, .1, 0, 0, .2)], s: 1, yaw: .25 },
  lamp: { P: [['CandleStick_Stand', 0, 0, 0, 0, 2.1], ['Pebble_Square_2', 0, 0, .1, 0, 1.4]], s: 1, yaw: .3 },
  planter: { P: [['FarmCrate_Empty', 0, 0, 0, 0, 1.6], ['Flower_3_Group', -.2, .2, 0, 0, .8], ['Flower_4_Group', .3, .2, .1, 1, .8]], s: 1, yaw: .3 },
  pennant: { P: [['Banner_2', 0, 0, 0, PI, 1.7], ['Pebble_Square_4', 0, 0, .2, 0, 1.6]], s: 1, yaw: .3 },
  warflag: { P: [['@red:1', 0, 0, 0, PI, 2.6], ['Shield_Wooden', 0, .9, .3, PI, 1.5], ['Pebble_Square_4', 0, 0, .2, 0, 2.2]], s: 1, yaw: .3 },
  gilt: { P: [['@gilt:2', 0, 0, 0, PI, 2.3], ['Pebble_Square_4', 0, 0, .2, 0, 1.8]], s: 1, yaw: .3 },
  boards: { P: [['@tar:Floor_WoodDark', -1.6, .02, 0, 0, [1.65, .2, 3.1]], ['@tar:Floor_WoodDark', 1.6, .02, 0, 0, [1.65, .2, 3.1]]], s: 1, yaw: 0 },
  sails: { P: [0, 1, 2, 3].map(i => i * PI / 2).flatMap(t => [['Corner_Exterior_Wood', 0, 0, .1, 0, [.7, 1.12, .7], 0, t], ['Prop_WoodenFence_Single', -Math.sin(t) * 2.1, Math.cos(t) * 2.1, 0, 0, [1.25, 3.0, 1], 0, t + PI / 2]]).concat([['Barrel', 0, -.3, 0, 0, .7]]), s: .78, yaw: 0, flat: 1 },
  find_crate: { P: [['Prop_Crate', 0, -.1, 0, 0, 1.3], ['Rope_1', 0, 1.25, 0, 0, 1]], s: 1.1, yaw: .5 },
  find_barrel: { P: [['Barrel', 0, 0, 0, 0, 1.8]], s: 1.1, yaw: .2 },
  find_chest: { P: [['Chest_Wood', 0, 0, 0, 0, 1.6]], s: 1.1, yaw: .4 },
  cobble: { P: [['RockPath_Round_Wide', 0, 0, 0, 0, .95]], s: 1, yaw: 0 },
  stall: { P: [['Stall_Cart_Empty', 0, 0, 0, 0, 1.4], ['FarmCrate_Apple', 1.5, 0, .4, .2, 1.4], ['Barrel', -1.6, 0, .1, 0, 1]], s: .8, yaw: -.3 },
};
const ICON = {
  i_food: [[...[0,1,2,3,4,5,6,7,8].map(i => ['@crop', (i % 3 - 1) * .22, 0, ((i / 3 | 0) - 1) * .2, i, .8]), ['Bag', .75, 0, .4, 0, 1.1]], 2.6], i_wood: [[log(-.45, .4, 0, .9, .2), log(.45, .4, .3, .9, .2), log(0, 1.05, .15, .9, .2)], 3.4], i_coin: [[0, 1, 2, 3, 4, 5, 6].map(i => ['Coin_Pile', Math.cos(i) * .13 * (i > 0), i > 3 ? .07 : 0, Math.sin(i) * .11 * (i > 0), i, 1.2]), .62],
  i_stone: [[['Rock_Medium_1', -.3, 0, 0, .4, .5], ['Rock_Medium_2', .7, 0, .4, 2, .38], ['Rock_Medium_3', -.2, 0, .9, 1, .36]], 3.0], i_cloth: [[['@cloth:Bag', -.35, 0, 0, 0, 1.3], ['@red:Bag', .45, 0, .2, 1, 1.15], ['@gilt:Bag', .05, .55, .1, 2, .95]], 2.2],
  i_ledger: [[['Book_7', 0, 0, 0, .3, 1]], .55], i_build: [[['Workbench', 0, 0, 0, 0, 1], ['Axe_Bronze', .3, 1.0, .3, .4, 1.3, 0, .4]], 2.5], i_move: [[['Prop_Wagon', 0, 0, 0, .9, 1]], 4.6],
};

function shot(root, ppm, w, h, cz = 0, cy = 0, shadow = true, elev = ELEV) { // returns a full-frame canvas; caller trims
  const s = world(9); s.add(root); if (shadow) s.add(shadowPlane());
  const pw = Math.ceil(w * ppm), ph = Math.ceil(h * ppm); R.setPixelRatio(1); R.setSize(pw, ph, false); R.setClearColor(0, 0);
  const c = camera(w, h, 0, cz, elev); c.position.y += cy; R.render(s, c); s.remove(root);
  const o = document.createElement('canvas'); o.width = pw; o.height = ph; o.getContext('2d').drawImage(cv, 0, 0); return o;
}
function trim(c, ax, ay) { // crop to content, keep the anchor (ground centre) in pixels
  const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0); return { url: o.toDataURL('image/png'), w: o.width, h: o.height, ax: ax - x0, ay: ay - y0 };
}
const SS = 2; // supersample, then Pillow downsizes
function sprite(parts, scale, yaw, tilePx, roof, W_ = 16, H_ = 18) {
  const g = bake(parts, roof), r = new THREE.Group(); r.add(g); r.scale.setScalar(scale); r.rotation.y = yaw;
  const ppm = tilePx * SS / TILE_M, up = 4; // aim above the ground so tall things fit
  const c = shot(r, ppm, W_, H_, -up, 0); return trim(c, W_ * ppm / 2, (H_ / 2 + up * .75) * ppm);
}

// each villager gets a shirt and trousers of their own; skin and hair stay as painted
const dress = (f, shirt, legs, hair) => { const m = f.body.material = f.body.material.clone(); m.emissive?.setScalar(0); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { ${hair ? `if (vMapUv.x > .625 && vMapUv.x < .875 && vMapUv.y > .25 && vMapUv.y < .5) diffuseColor.rgb = vec3(${hair.join(',')}) * (.25 + 2.6 * dot(diffuseColor.rgb, vec3(.4, .5, .1))); else` : ''} { vec3 q = diffuseColor.rgb; float hi = max(q.r, max(q.g, q.b)), sat = (hi - min(q.r, min(q.g, q.b))) / max(hi, .001), cl = (1. - smoothstep(.42, .58, sat)) * smoothstep(.10, .22, hi), dk = 1. - smoothstep(.05, .14, hi); diffuseColor.rgb = mix(mix(q, vec3(${shirt.join(',')}) * (.35 + hi * 1.1), cl), vec3(${legs.join(',')}) * (.6 + hi * 4.), dk); } }`); }; m.customProgramCacheKey = () => shirt + '|' + legs + '|' + hair; return f; };
// Pinewood's guests, twice each: a portrait for the panels (p_) and a small figure for the map (g_)
function bakeGuests(tilePx) { const out = {}, FR = tilePx * SS / TILE_M, POSE = ['Idle_Talking_Loop', 'Idle_Loop', 'Interact'];
  CAST.forEach((q, i) => { const f = dress(makeFolk('peasant', q.look[0]), q.look[1], q.look[2], q.look[3]); f.play(POSE[i % 2], 1, 0); f.mixer.setTime(.35 + i * .37 % 1.6); f.root.scale.setScalar(1.5); f.root.rotation.y = [.35, -.4, .15][i % 3]; f.root.updateMatrixWorld(true);
    out['g_' + q.id] = trim(shot(f.root, FR, 6, 7, -1.4, 0), 3 * FR, (3.5 + 1.4 * .75) * FR);
    const P = 260, c = shot(f.root, P, 1.14, 1.04, 0, 2.17, false, .1), o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); out['p_' + q.id] = { url: o.toDataURL('image/png'), w: o.width, h: o.height, ax: o.width / 2, ay: o.height }; });
  return out; }

// the work is split into batches, each run in a fresh page, so memory never piles up
let PART = 0, PARTS = 1; const mine = k => [...k.replace(/^folk(\d)_.*/, 'folk$1')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % PARTS === PART;
// ---------- lamps, warm floors and cellars: three buildings, and the pieces that show on old ones ----------
const bar = (x0, x1, y, z, w = .8) => ['Corner_Exterior_Wood', x0, y, z, 0, [w, (x1 - x0) / 3, w], 0, -PI / 2];
const lanternOn = (x, y, z, s) => ['Lantern_Wall', x, y, z, PI, s];
const DEEP = { // the three new buildings, and the pieces that show on old ones
  vault: [[...shell(3, 2, 1, i => i === 1 ? W.sdoor : W.stone, () => W.stone, () => W.stone), ['Roof_RoundTiles_6x6', 0, 3, 0, 0, [1, .7, .72]], ['Roof_Front_Brick6', 0, 3, 2, PI, [1, .7, 1]], ['Barrel', -2.4, 0, 2.9, 0, 1.4], ['Barrel', -1.3, 0, 3.2, 0, 1.4], ['Crate_Wooden', 2.3, 0, 2.9, .2, 1.4], ['FarmCrate_Apple', 1.3, 0, 3.4, .2, 1.6], ['Door_4_Flat', 0, .12, 3.6, 0, [1.3, 1, 1], -PI / 2 + .3], lanternOn(-1.0, 2.2, 2.2, 1.6), lanternOn(1.0, 2.2, 2.2, 1.6), ['Prop_Vine1', 2.4, 3, 2.1, PI, 1.4]], .88],
  lantern: [[...shell(2, 2, 3, (i, f) => f === 0 ? (i ? W.stone : W.sdoor) : W.stone, (j, f) => W.stone, () => W.stone), ...[-1.7, 1.7].flatMap(x => [-1.7, 1.7].map(z => ['Corner_Exterior_Wood', x, 9, z, 0, [1.4, .9, 1.4]])), ['@gilt:Barrel', 0, 9.1, 0, 0, 2.1], ['Roof_Tower_RoundTiles', 0, 11.6, 0, 0, .9], lanternOn(-1.6, 5, 2.2, 2), lanternOn(1.6, 5, 2.2, 2), ['@gilt:1', 0, 3.8, 2.4, PI, 1.9]], .62],
  baths: [[...at([...house({ stone: 1, w: 3, roof: false }), ['Roof_RoundTiles_6x6', 0, 3, 0, 0, [1, .85, .72]], ['Roof_Front_Brick6', 0, 3, 2, PI, [1, .85, 1]]], 0, -1.6, .72), ...basin(.1, 1.5, 1.5), ['Bench', -2.5, 0, 1.6, PI / 2, 1.2], ['Vase_2', 2.5, 0, 1.2, 0, 2.4], ['Vase_2', -2.4, 0, 3.0, 0, 2.0], ['@cloth:2', 1.7, 1.6, -.05, PI, 1.2], ['Bush_Common_Flowers', 2.7, 0, 2.6, 0, .7]], .98],
};
DEEP.school = [[...house({ stone: 1, w: 3, roof: false }), ['Roof_RoundTiles_6x6', 0, 3, 0, 0, [1, 1, .72]], ['Roof_Front_Brick6', 0, 3, 2, PI, [1, 1, 1]], ...[-.62, .62].flatMap(x => [-.5, .5].map(z => ['Corner_Exterior_Wood', x, 5.7, z, 0, [.9, .72, .9]])), ['@gilt:Pot_1', 0, 6.5, 0, 0, 2.3], ['Roof_Tower_RoundTiles', 0, 7.7, 0, 0, .42], ['Bench', -2.2, 0, 3.4, 0, 1.2], ['Bench', -2.2, 0, 4.5, 0, 1.2], ['Table_Large', 1.6, 0, 3.7, 0, .8], ['@verd:Rock_Medium_2', 1.4, .75, 3.7, 1, .22], ['Book_7', 2.2, .8, 3.7, .4, 1.4], ['@gilt:1', 0, 3.7, 2.4, PI, 1.4], ...fenceX(-3.4, 5.3, 1), ...fenceX(1.6, 5.3, 1)], .80];
const PIECE = {
  o_tools: [[['Workbench', 0, 0, 0, 0, [1.5, 1.35, 1.3]], ['@cop:Axe_Bronze', -.6, 1.5, .2, .4, 2.0, 0, .5], ['@cop:Pickaxe_Bronze', .6, 1.5, .1, -.4, 1.9, 0, -.4], ['@cop:Shield_Wooden', 0, 1.0, .95, 0, 1.5]], 1],
  o_crack: [[['Rock_Medium_1', -2.5, -.2, 0, .5, [.9, 1.9, 1.0]], ['Rock_Medium_2', 2.5, -.2, 0, 2, [.9, 1.7, 1.0]], ['Rock_Medium_3', 0, 3.0, -.6, 1, [1.5, .9, .9]], ['Rock_Medium_1', 0, 0, -2.6, 1, [1.6, 2.1, .5]], ['@dark:Floor_Brick', 0, 1.7, .25, 0, [1.55, 1, 1.75], PI / 2], ['@dark:Floor_Brick', 0, .06, 1.0, 0, [1.4, 1, .8]], ['Rock_Medium_2', -1.7, -.1, 1.7, 3, .36], ['Rock_Medium_3', 1.9, -.1, 1.6, 4, .32], ['Fern_1', -2.9, 0, 1.6, 0, .9], ['Grass_Common_Tall', 2.9, 0, 1.5, 0, .9]], .8],
  d_tools: [[['@stone:Rock_Medium_1', -1.5, 0, 0, .5, [.8, 1.1, .7]], ['@stone:Rock_Medium_2', 1.4, 0, .1, 2, [.8, 1.0, .7]], ['@stone:Rock_Medium_3', 0, 0, .3, 1, [.9, 1.2, .8]], ['@stone:Rock_Medium_1', .5, 1.6, -.2, 3, .55], ['@stone:Rock_Medium_2', -.8, 1.4, 0, 4, .55], ['@stone:Rock_Medium_3', -2.3, 0, .8, 4, .35], ['@stone:Rock_Medium_2', 2.3, 0, .9, 5, .3], ['Corner_Exterior_Wood', -1.7, .3, 1.3, 0, [.9, 1.3, .9], 0, -1.1]], 1],
  d_heat: [[['@pane:Rock_Medium_1', -1.7, 0, 0, .5, [.6, 1.7, .5]], ['@pane:Rock_Medium_2', 1.6, 0, 0, 2, [.6, 1.9, .5]], ['@pane:Rock_Medium_3', 0, 0, .2, 1, [.8, 2.1, .6]], ['@pane:Rock_Medium_1', .9, 0, .7, 3, [.4, .9, .4]], ['@pane:Rock_Medium_2', -.9, 0, .9, 4, [.4, .8, .4]]], 1],
  d_all: [[['Wall_UnevenBrick_Door_Round', 0, 0, 0, PI, [1.9, 1.15, 1.6]], ['@stone:Floor_Brick', 0, 1.35, .12, 0, [1.6, 1, 1.45], PI / 2], ['@cop:Shield_Wooden', -1.0, 1.5, .4, 0, 1.25], ['@red:Shield_Wooden', 0, 1.5, .4, 0, 1.25], ['@gilt:Shield_Wooden', 1.0, 1.5, .4, 0, 1.25], ['@stone:Rock_Medium_1', -2.7, 0, 0, 1, [.6, 1.3, .6]], ['@stone:Rock_Medium_2', 2.7, 0, 0, 2, [.6, 1.3, .6]]], 1],
  o_hatch: [[['Floor_UnevenBrick', 0, .05, 0, 0, [.95, 2, .8]], ['Door_4_Flat', -.42, .28, .55, 0, [.62, .6, 1], -PI / 2 + .42], ['Barrel', 1.3, 0, .1, 0, .9]], 1],
  o_lamp: [[['Corner_Exterior_Wood', -1.3, 0, 0, 0, [.8, 1.25, .8]], ['Corner_Exterior_Wood', 1.3, 0, 0, 0, [.8, 1.25, .8]], bar(-1.3, 1.3, 3.5, 0, .5), ['@gilt:Barrel', -.7, 2.2, 0, 0, .75], ['@gilt:Barrel', .7, 2.2, 0, 0, .75], ['Corner_Exterior_Wood', -.7, 2.9, 0, 0, [.3, .22, .3]], ['Corner_Exterior_Wood', .7, 2.9, 0, 0, [.3, .22, .3]]], 1],
  o_steam: [[['Corner_ExteriorWide_Brick', 0, 0, 0, 0, [1.4, .3, 1.4]], ['Corner_ExteriorWide_Brick', 0, .8, 0, 0, [1, .5, 1]], ['Pot_1', 0, 2.2, 0, 0, 1.5]], 1],
};
window.bakeAll = async (tilePx, part = 0, parts = 1) => { PART = part; PARTS = parts;
  await loadModels(); await loadCharacters(); const out = {};
  if (SET === 'guests') return bakeGuests(tilePx);
  if (SET === 'pine') { // only what differs from the river valley; everything else falls back to the main sheet
    for (const [k, [P, s]] of Object.entries(B)) if (mine(k) && !/^(crag|sapling|green|longhouse|runestone|weaver|scaffold)/.test(k)) out[k] = sprite(highland(P), s, /farm|garden/.test(k) ? .22 : .38, tilePx, slate(ROOF[k.replace(/_\d$/, '')] || (/row|terr|manor|cott/.test(k) ? [.55, .22, .16] : [.4, .4, .4])));
    return out; }
  if (SET === 'fits') { const w = SNOW ? 'w_' : ''; for (const [k, [P, s]] of Object.entries(DEEP)) if (mine(k)) out[w + k] = sprite(P, s, .38, tilePx, { school: [.70, .20, .14], vault: [.42, .30, .20], lantern: [.85, .62, .18], baths: [.20, .50, .56] }[k], 16, 20);
    if (!SNOW) { for (const [k, [P, s]] of Object.entries(PIECE)) if (mine(k)) out[k] = sprite(P, s, k[0] === 'd' ? 0 : .3, tilePx); const c = shot(bake([['@cop:Rock_Medium_1', -.35, 0, 0, .4, .5], ['@verd:Rock_Medium_2', .65, 0, .3, 2, .4], ['@cop:Rock_Medium_3', -.1, 0, .9, 1, .4], ['@cop:Rock_Medium_2', .1, .55, .2, 1, .32]]), 256 / 3, 3, 3, 0, .4, false, .6); out.i_copper = { ...trim(c, 0, 0), icon: 1 }; } return out; }
  if (SET === 'span') { for (const [k, [P, s]] of Object.entries(SPAN)) if (mine(k)) out[k] = k === 'o_wheel' ? (() => { const r = bake(P); r.scale.setScalar(s); r.updateMatrixWorld(true); const f = tilePx * SS / TILE_M; return trim(shot(r, f, 12, 12, 0, 0, false, 0), 6 * f, 6 * f); })() : sprite(P, s, k.startsWith('o_') ? .3 : 0, k.startsWith('bridge') ? 120 : tilePx, null, 44, 26); return out; }
  if (SET !== 'raider') for (const [k, [P, s]] of Object.entries(B)) if ((SEASON === 'summer' || SNOW) && mine(k) && !/^(windmill|springhouse)/.test(k)) out[k] = sprite(P, s, k === 'scaffold' ? .25 : /farm|garden|green|crag|sapling/.test(k) ? .22 : .38, tilePx, ROOF[k.replace(/_\d$/, '')]);
  if (SET === 'raider') { for (const k in out) delete out[k]; for (const [k, [P, s]] of Object.entries(S_)) if (mine(k)) out[k] = sprite(P, s, /garden|manor/.test(k) ? .22 : .38, tilePx, RAIDER); return out; }
  for (const [k, P] of Object.entries(TREE)) if (mine(k)) out[k + (SEASON === 'spring' || SEASON === 'autumn' ? '_' + SEASON : '')] = sprite(P, 1, 0, tilePx);
  if (SEASON !== 'summer') { if (SNOW) { if (mine('bridge')) out.bridge = sprite(MISC.bridge.P, MISC.bridge.s, 0, tilePx); } else for (const k in out) if (!k.startsWith('forest')) delete out[k]; return out; }
  for (const [k, m] of Object.entries(MISC)) if (mine(k)) out[k] = m.flat ? (() => { const r = bake(m.P); r.scale.setScalar(m.s); r.updateMatrixWorld(true); const f = tilePx * SS / TILE_M; return trim(shot(r, f, 12, 12, 0, 0, false, 0), 6 * f, 6 * f); })() : sprite(m.P, m.s, m.yaw, tilePx);
  for (const [k, [P, w]] of Object.entries(ICON)) if (mine(k)) { const c = shot(bake(P), 256 / w, w, w, 0, k === 'i_coin' || k === 'i_ledger' ? 0 : .4, false, .6); out[k] = { ...trim(c, 0, 0), icon: 1 }; }
  if (mine('raiders')) { // the raiders' boat: a plank hull, a red sail banner and two rangers in cream
    const ppm = tilePx * SS / TILE_M, g = new THREE.Group(), hull = bake([['Floor_WoodDark', 0, .35, 0, 0, [1.1, 5, 2]], ...fenceZ(-1.05, -1, 2), ...fenceZ(1.05, -1, 2), ['Shield_Wooden', 1.2, .8, -.8, PI / 2, 1.3], ['Shield_Wooden', 1.2, .8, .6, PI / 2, 1.3], ['Corner_Exterior_Wood', 0, .3, -.3, 0, [1.2, 1.5, 1.2]]]), sail = bakeKit([['Banner_1', -.1, 2.6, -.2, 0, [1.7, 1.7, 1]]]);
    sail.children.forEach(m => { m.material = paint(m.material, [.75, .10, .07]); }); g.add(hull, sail);
    for (const [i, z] of [[0, 1.2], [1, -1.3]]) { const f = makeFolk('ranger', i, 'foe'); f.play('Sword_Idle', 1, 0); f.mixer.setTime(.3 + i); f.root.position.set(0, .5, z); f.root.scale.setScalar(1.35); g.add(f.root); }
    g.rotation.y = .35; g.updateMatrixWorld(true); const c = shot(g, ppm, 12, 14, -3, 0); out.raiders = trim(c, 6 * ppm, (7 + 3 * .75) * ppm); }
  // villagers: six people in three facings, and a few of them busy with something
  const DRESS = [[[.78, .16, .10], [.16, .11, .08]], [[.10, .33, .62], [.30, .20, .12]], [[.90, .62, .12], [.12, .15, .22]], [[.92, .88, .78], [.34, .12, .10]], [[.45, .20, .52], [.16, .14, .12]], [[.16, .46, .20], [.24, .17, .10]]];
  const FR = tilePx * SS / TILE_M, person = (f, clip, k, yaw, key) => { const len = f.cur.getClip().duration; for (let i = 0; i < k; i++) { f.mixer.setTime(len * i / k); f.root.rotation.y = yaw; f.root.scale.setScalar(1.5); f.root.updateMatrixWorld(true); out[key + i] = trim(shot(f.root, FR, 6, 7, -1.4, 0), 3 * FR, (3.5 + 1.4 * .75) * FR); } };
  for (const v of [0, 1, 2, 3, 4, 5]) if (mine(`folk${v}_`)) { const f = dress(v === 5 ? makeFolk('ranger', 0, 'ally') : makeFolk('peasant', v), ...DRESS[v]); f.play('Walk_Loop', 1, 0); for (const [d, yaw] of [['s', PI / 2 - .25], ['d', 0], ['u', PI]]) person(f, 0, 8, yaw, `folk${v}_${d}`); }
  for (const [key, v, clip, yaw] of [['do_reap', 1, 'PickUp_Table', .5], ['do_chop', 0, 'Sword_Attack', .9], ['do_mend', 2, 'Interact', -.5], ['do_talk', 5, 'Idle_Talking_Loop', .8], ['do_chat', 4, 'Idle_Talking_Loop', -.8], ['do_dance', 3, 'Dance_Loop', .2]]) if (mine(key)) { const f = dress(makeFolk('peasant', v), ...DRESS[(v + 2) % 5]); f.play(clip, 1, 0); person(f, 0, 8, yaw, key); }
  return out;
};

// ---------- the river map, as one picture. murky = the same water, polluted, on a transparent background ----------
const M = MARGIN;
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711);
const GRASS = { spring: ['vec3(.10,.30,.045)', 'vec3(.22,.45,.07)', 'vec3(.36,.52,.12)'], autumn: ['vec3(.34,.27,.05)', 'vec3(.50,.36,.07)', 'vec3(.58,.36,.09)'] }[PLACE === 'pine' ? '' : SEASON] || (PLACE === 'span' ? ['vec3(.13,.29,.05)', 'vec3(.28,.42,.075)', 'vec3(.42,.47,.11)'] : null) || (PLACE === 'pine' ? { spring: ['vec3(.08,.25,.08)', 'vec3(.17,.37,.11)', 'vec3(.30,.44,.17)'], autumn: ['vec3(.30,.20,.08)', 'vec3(.44,.29,.10)', 'vec3(.46,.25,.17)'], summer: ['vec3(.10,.25,.09)', 'vec3(.21,.35,.11)', 'vec3(.34,.38,.17)'] }[SEASON] : null) || ['vec3(.165,.30,.055)', 'vec3(.33,.43,.085)', 'vec3(.45,.47,.13)'];
window.bakeGround = async (tilePx, murky) => {
  const tl = new THREE.TextureLoader(), load = async n => { const t = await tl.loadAsync(`/assets/tex/${n}_Diffuse.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const [grass, sand, bed] = await Promise.all(['aerial_grass_rock', 'sandy_gravel_02', 'rocky_terrain_02'].map(load));
  const BR = PLACE === 'span', PINE = PLACE === 'pine' || BR, up = (x, y) => { const l = PINE ? lev(x, y) : 0; return [x * T, l * STEP * T, (y + l) * T]; };
  const w = COLS + M.L + M.R, h = ROWS + M.T + M.B, T = TILE_M, N = 256, rx = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { rx[i * 4] = riverX(i / (N - 1) * h - M.T); rx[i * 4 + 1] = wide(i / (N - 1) * h - M.T); if (PINE) rx[i * 4 + 3] = 99; if (PINE) LEDGE.forEach((l, k) => { rx[i * 4 + 2 + k] = edge(l, i / (N - 1) * w - M.L); }); }
  const rt = new THREE.DataTexture(rx, N, 1, THREE.RGBAFormat, THREE.FloatType); rt.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: grass, roughness: 1, transparent: !!murky });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSand: { value: sand }, uBed: { value: bed }, uR: { value: rt }, uDim: { value: new THREE.Vector4(w, h, M.L, M.T) }, uMurk: { value: murky ? 1 : 0 } });
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
      uniform sampler2D uSand, uBed, uR; uniform vec4 uDim; uniform float uMurk;
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return ns(p)*.5+ns(p*2.1)*.3+ns(p*4.3)*.2;}
      float rv(float y){float t=clamp((y+uDim.w)/uDim.y,0.,1.)*255.;float i=floor(t);return mix(texelFetch(uR,ivec2(int(i),0),0).r,texelFetch(uR,ivec2(int(min(i+1.,255.)),0),0).r,t-i);} float wd(float y){float t=clamp((y+uDim.w)/uDim.y,0.,1.)*255.;float i=floor(t);return mix(texelFetch(uR,ivec2(int(i),0),0).g,texelFetch(uR,ivec2(int(min(i+1.,255.)),0),0).g,t-i);}`)
      .replace('#include <map_fragment>', `
      vec2 p = vec2(vMapUv.x*uDim.x-uDim.z, (1.-vMapUv.y)*uDim.y-uDim.w); float n=fb(p*1.6), n2=fb(p*.55+9.);
      float slope=(rv(p.y+.1)-rv(p.y-.1))/.2; float d=max(0.,abs(p.x-rv(p.y))/sqrt(1.+slope*slope)-wd(p.y))+(n-.5)*.13;
      vec3 tg=textureLod(map,p*.55,2.6).rgb; float lum=dot(tg,vec3(.3,.6,.1));
      vec3 g=mix(${GRASS[0]},${GRASS[1]},smoothstep(.25,.75,n2)); g=mix(g,${GRASS[2]},smoothstep(.6,.85,n)*.5); g*=.72+lum*2.2;
      ${PINE && !SNOW ? 'vec2 le=texelFetch(uR,ivec2(int(clamp((p.x+uDim.z)/uDim.x,0.,1.)*255.),0),0).ba; float top=1.-smoothstep(le.x-.1,le.x+.3,p.y), low=smoothstep(le.y+.6,le.y+1.,p.y); g=mix(g,vec3(dot(g,vec3(.33)))*vec3(1.12,1.10,.92)+.03,top*.72); g=mix(g,g*vec3(.62,.86,.62),low*.85);' : ''}
      vec3 s=textureLod(uSand,p*.7,1.5).rgb*vec3(1.35,1.12,.82);
      vec3 b=textureLod(uBed,p*.8,1.8).rgb; float dp=smoothstep(.40,.05,d);
      vec3 clean=mix(vec3(.20,.50,.50),vec3(.035,.22,.32),dp), murk=mix(vec3(.38,.33,.13),vec3(.20,.17,.06),dp);
      vec3 wa=mix(clean,murk,uMurk)*(.75+dot(b,vec3(.333))*1.3);
      float rip=smoothstep(.62,.7,fb(vec2((p.x-rv(p.y))*9.,p.y*2.3)+3.)); wa+=rip*mix(vec3(.10,.15,.15),vec3(.09,.08,.02),uMurk);
      float foam=smoothstep(.355,.385,d)*(1.-smoothstep(.40,.425,d)); wa=mix(wa,mix(vec3(.75,.85,.8),vec3(.6,.55,.35),uMurk),foam*.6);
      vec3 col=mix(wa,s,smoothstep(.40,.43,d)); col=mix(col,s*.62,smoothstep(.43,.41,d)*step(.41,d)); col=mix(col,g,smoothstep(.47,.58,d+(n-.5)*.1));
      ${PINE ? `float steep=1.-smoothstep(.45,.80,inverseTransformDirection(normalize(vNormal),viewMatrix).y);
      ${SNOW ? '' : 'float hea=smoothstep(.52,.70,fb(p*1.1+31.))*smoothstep(.55,.7,d); col=mix(col,vec3(.34,.15,.33)*(.7+lum*2.),hea*(.35+top*.45-low*.2));'}` : ''}
      ${SNOW ? 'vec3 white=mix(vec3(.30,.41,.58),vec3(.46,.55,.68),smoothstep(.2,.75,n2))*(.88+lum*.9); vec3 ice=mix(vec3(.20,.42,.56),vec3(.07,.24,.40),dp); ice=mix(ice,vec3(.38,.54,.68),smoothstep(.60,.66,fb(p*2.6+4.))*.65); ice=mix(ice,vec3(.55,.70,.80),(1.-smoothstep(.0,.012,abs(fb(p*3.1)-.5)))*.7); col=mix(ice,white,smoothstep(.38,.45,d+(n-.5)*.06));' : ''}
      ${PINE ? `{ vec3 rk=textureLod(uBed,vec2(p.x*.9,p.y*1.5),1.2).rgb; float str=fb(vec2(p.x*1.3,p.y*8.)+5.); vec3 rock=mix(vec3(.20,.21,.25),vec3(.52,.52,.55),str)*(.55+dot(rk,vec3(.333))*1.6);
        float st=0.; ${MAPJS.STAIRS.map(([x, r]) => `if(abs(p.x-${x.toFixed(1)})<.27&&p.y>${(r - .02).toFixed(2)}&&p.y<${(r + 1.06).toFixed(2)}){st=1.;float q=fract((p.y-${r.toFixed(1)})*6.);rock=mix(vec3(.24,.21,.18),vec3(.80,.72,.58),smoothstep(.30,.42,q))*(.8+n*.4);if(abs(p.x-${x.toFixed(1)})>.225)rock=vec3(.40,.36,.32);}`).join('')}
        ${BR ? 'float way=(1.-smoothstep(.20,.34,abs(p.y-7.62)+(n-.5)*.16))*smoothstep(.46,.56,d); col=mix(col,s*(.92+n*.2),way*.9);' : ''} float fall=smoothstep(.40,.30,d)*(1.-st), wh=fb(vec2(p.x*15.,p.y*1.6)); rock=mix(rock,mix(vec3(.22,.50,.58),vec3(.95,1.,1.),smoothstep(.36,.60,wh)),fall);
        ${SNOW ? 'rock=mix(rock,vec3(.46,.55,.68),smoothstep(.58,.72,str)*(1.-st)*.7);' : ''}
        col=mix(col,rock,max(steep,st)); float foot=0.; ${MAPJS.LEDGE.length ? 'foot=smoothstep(.40,.25,d)*smoothstep(.55,.0,abs(p.y-' + (BR ? '7.05' : '(p.y<6.?4.05:10.05)') + '));' : ''} col=mix(col,vec3(.90,.97,.97),foot*smoothstep(.35,.6,fb(p*7.))*.9); }` : ''}
      diffuseColor.rgb=col; if(uMurk>.5) diffuseColor.a=1.-smoothstep(.36,.41,d);`);
  };
  const s = world(120); s.children[1].shadow.mapSize.set(8192, 8192);
  const geo = new THREE.PlaneGeometry(w * T, h * T, PINE ? w * 14 : 1, PINE ? h * 18 : 1);
  if (PINE) { const q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) / T + w / 2 - M.L, y = h / 2 - q.getY(i) / T - M.T, l = lev(x, y), jag = onCliff(x, y) && !MAPJS.STAIRS.some(([a, r]) => Math.abs(a - x) < .34 && y > r - .2 && y < r + 1.2) ? Math.sin(x * 9 + y * 5) * .05 + Math.sin(x * 23) * .035 : 0; q.setZ(i, l * STEP * T); q.setY(i, q.getY(i) - (l + jag) * T); } geo.computeVertexNormals(); }
  const pl = new THREE.Mesh(geo, mat); pl.rotation.x = -PI / 2; pl.position.set((w / 2 - M.L) * T, 0, (h / 2 - M.T) * T); pl.receiveShadow = !murky; s.add(pl);
  if (!murky) {
    const P = [], pick = a => a[rnd() * a.length | 0], dist = (x, y) => Math.abs(x - riverX(y)) - wide(y), steep = (x, y) => PINE && onCliff(x, y);
    for (let i = 0; i < 1500; i++) { const x = rnd() * w - M.L, y = rnd() * h - M.T; if (dist(x, y) < .62 || steep(x, y)) continue; P.push([pick(['Grass_Common_Short', 'Grass_Wispy_Short', 'Clover_1', 'Clover_2', 'Grass_Common_Short', 'Plant_7']), ...up(x, y), rnd() * 6, .35 + rnd() * .3]); }
    for (let i = 0; i < 260; i++) { const x = rnd() * w - M.L, y = rnd() * h - M.T; if (dist(x, y) < .62 || steep(x, y)) continue; P.push([pick(['Flower_3_Single', 'Flower_4_Single', 'Flower_3_Group', 'Pebble_Round_1']), ...up(x, y), rnd() * 6, .4 + rnd() * .25]); }
    for (let y = -M.T; y < ROWS + M.B; y += .085) for (const sd of [-1, 1]) { const o = .43 + rnd() * .14, x = riverX(y) + sd * (o + wide(y)); if (steep(x, y)) continue; P.push(rnd() < .5 ? [pick(['Pebble_Round_1', 'Pebble_Round_3', 'Pebble_Square_2', 'Pebble_Square_4']), ...up(x, y), rnd() * 6, 1 + rnd() * 1.6] : rnd() < .6 ? [pick(['Grass_Wispy_Tall', 'Grass_Common_Tall', 'Plant_1']), ...up(x + sd * .07, y), rnd() * 6, .45 + rnd() * .3] : rnd() < .25 ? ['Rock_Medium_' + (1 + (rnd() * 3 | 0)), ...up(x, y), rnd() * 6, .2 + rnd() * .2] : ['Pebble_Round_1', ...up(x, y), 0, 1]); }
    if (PINE) for (const l of LEDGE) for (let x = -M.L; x < COLS + M.R; x += .16) { const e = edge(l, x), d = dist(x, e + .5); if (MAPJS.STAIRS.some(([a, r]) => Math.abs(a - x) < .42 && Math.abs(r - e) < 1)) continue; if (d < .5) { if (d > .3) P.push(['Rock_Medium_2', x * T, lev(x, e + 1.1) * STEP * T, (e + 1.05 + lev(x, e + 1.1)) * T, rnd() * 6, .5]); continue; }
      const lo = lev(x, e + 1.1); if (rnd() < .5) P.push(['Rock_Medium_' + (1 + (rnd() * 3 | 0)), x * T, lo * STEP * T - .4, (e + 1.04 + lo) * T, rnd() * 6, [.5 + rnd() * .5, .5 + rnd() * 1.3, .4 + rnd() * .3]]); if (rnd() < .3) P.push([pick(['Fern_1', 'Bush_Common', 'Grass_Common_Tall']), x * T, lo * STEP * T, (e + 1.16 + lo) * T, rnd() * 6, .2 + rnd() * .2]); if (rnd() < .5) P.push(['Pebble_Square_' + (rnd() < .5 ? 2 : 4), ...up(x, e - .16), rnd() * 6, 2 + rnd() * 2]); }
    if (COUNTY) { // pine hills upriver, open farmland below, and a clearing for each town
      const clear = (x, y) => Math.hypot((x - riverX(6.4) - 1.6) / 2.3, (y - 6.4) / 2.0) < 1 || Math.hypot((x - riverX(18) + 1.6) / 2.5, (y - 18) / 2.3) < 1;
      for (let i = 0; i < 1500; i++) { const x = rnd() * w, y = rnd() * h, hill = Math.max(0, 1 - y / 13), n = Math.sin(x * 1.3 + 2) * Math.cos(y * .9) + rnd() * .8; if (dist(x, y) < .8 || clear(x, y) || n < .75 - hill * 1.1) continue; P.push(hill > .1 && rnd() < .12 ? ['Rock_Medium_' + (1 + (rnd() * 3 | 0)), x * T, -.3, y * T, rnd() * 6, [.9 + rnd() * .5, 1.2 + rnd() * hill * 2, .8 + rnd() * .4]] : [pick(hill > .2 ? ['Pine_2', 'Pine_4', 'Pine_5', 'Pine_4'] : ['CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Bush_Common', 'Pine_5']), x * T, 0, y * T, rnd() * 6, .55 + rnd() * .25]); }
    }
    // woods around the playable valley
    else for (let i = 0; i < (PLACE === 'pine' ? 900 : PLACE === 'span' ? 700 : 520); i++) { const x = rnd() * w - M.L, y = rnd() * h - M.T; const out = Math.max(-x, x - COLS, -y * .8, (y - ROWS) * .8 - .3); if (out < .3 || dist(x, y) < .95 || steep(x, y) || rnd() > .35 + out * .5) continue; P.push((PLACE === 'pine' || (PLACE === 'span' && y < 7)) && rnd() < .14 ? ['Rock_Medium_' + (1 + (rnd() * 3 | 0)), ...up(x, y), rnd() * 6, [.7 + rnd() * .5, .9 + rnd() * 1.1, .6 + rnd() * .4]] : [pick(PLACE === 'pine' || (PLACE === 'span' && y < 6) ? ['Pine_2', 'Pine_4', 'Pine_5', 'Pine_2', 'Pine_4', 'CommonTree_4'] : ['Pine_2', 'Pine_4', 'Pine_5', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Bush_Common']), ...up(x, y), rnd() * 6, .5 + rnd() * .22]); }
    const g = bake(SNOW ? P.filter(q => !/^(Grass|Clover|Flower|Plant)/.test(q[0])) : SEASON === 'spring' ? P.concat(P.filter(q => /^Flower/.test(q[0])).map(q => [q[0], q[1] + 1.1, 0, q[3] + .9, q[4] + 2, q[5] * 1.1])) : P); s.add(g);
  }
  const pw = w * tilePx, ph = Math.round(h * tilePx * .75); R.setPixelRatio(1); R.setSize(pw, ph, false); R.setClearColor(0, 0);
  R.render(s, camera(w * T, h * T * .75, (w / 2 - M.L) * T, (h / 2 - M.T) * T)); return cv.toDataURL('image/png');
};
// ---------- the cave, fully lit: the game keeps it dark and lets the light in where somebody has been ----------
window.bakeCave = async tilePx => {
  await loadModels(); const tl = new THREE.TextureLoader(), load = async n => { const t = await tl.loadAsync(`/assets/tex/${n}_Diffuse.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [sand, rock] = await Promise.all(['sandy_gravel_02', 'rock_wall_08'].map(load)), T = TILE_M, w = 9, h = 15, ox = 1, oy = 1, H = .62;
  const S = Object.values(SPOTS), seg = (x, y, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a.x - dx * t, y - a.y - dy * t); };
  const ns = (x, y) => Math.sin(x * 3.1 + 1.3 * Math.sin(y * 2.3)) * .5 + Math.sin(y * 4.3 + 1.7 * Math.sin(x * 2.9 + 1)) * .3 + Math.sin(x * 9 + y * 7) * .14;
  const wall = (x, y) => { let d = 9; for (const q of S) { d = Math.min(d, Math.hypot((x - q.x) / (1 + .12 * Math.sin(q.y * 5)), y - q.y) - q.r * .98); if (q.from) d = Math.min(d, seg(x, y, SPOTS[q.from], q) - .25); } return d + ns(x, y) * .13; }; // 0 at the foot of the rock, less on the floor
  const high = (x, y) => { const d = wall(x, y), t = Math.max(0, Math.min(1, (d + .02) / .2)); return t * t * (3 - 2 * t) * H * (1 + .22 * ns(x * .7 + 3, y * .7)) + Math.max(0, d) * .1; };
  const wet = [[SPOTS.pool.x, SPOTS.pool.y + .08, .62, .5], [SPOTS.landing.x, SPOTS.landing.y + .62, 1.5, .62]];
  const mat = new THREE.MeshStandardMaterial({ map: sand, roughness: 1 }); mat.onBeforeCompile = sh => { sh.uniforms.uRock = { value: rock }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float up; attribute float dep; varying float vUp, vDep;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp=up; vDep=dep;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
      uniform sampler2D uRock; varying float vUp, vDep; float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return ns(p)*.5+ns(p*2.1)*.3+ns(p*4.3)*.2;}`)
     .replace('#include <map_fragment>', `vec2 p=vec2(vMapUv.x*${w}.-${ox}.,(1.-vMapUv.y)*${h}.-${oy}.); float n=fb(p*1.7), n2=fb(p*.6+4.);
      vec3 fl=textureLod(map,p*.7,1.5).rgb*mix(vec3(.56,.60,.78),vec3(.88,.84,.90),n2)*(.72+n*.5); fl=mix(vec3(dot(fl,vec3(.36,.4,.24)))*vec3(1.02,.97,1.0),fl,.42); vec3 rk=textureLod(uRock,vec2(p.x*.5,p.y*.5+vUp*.5),1.).rgb; float str=fb(vec2(p.x*1.2,vUp*9.+p.y*1.5));
      vec3 side=mix(vec3(.30,.25,.33),vec3(.80,.64,.55),str)*(.35+dot(rk,vec3(.333))*1.5); vec3 topc=vec3(.030,.021,.042)*(.6+n*.9);
      vec3 col=mix(fl,side,smoothstep(.02,.10,vUp)); col=mix(col,topc,smoothstep(.40,.54,vUp)); float wa=smoothstep(.10,-.02,vDep+(n-.5)*.22)*(1.-smoothstep(.02,.08,vUp));
      vec3 water=mix(vec3(.10,.42,.50),vec3(.02,.13,.22),smoothstep(-.02,-.5,vDep)); water+=smoothstep(.60,.68,fb(p*vec2(3.,8.)))*.10; float rim=smoothstep(.20,.10,vDep+(n-.5)*.22)*(1.-wa)*(1.-smoothstep(.02,.08,vUp)); col*=1.-rim*.45; col=mix(col,water,wa); diffuseColor.rgb=col;`); };
  const nx = w * 26, ny = h * 32, geo = new THREE.PlaneGeometry(w * T, h * T, nx, ny), q = geo.attributes.position, up = new Float32Array(q.count), dep = new Float32Array(q.count);
  for (let i = 0; i < q.count; i++) { const x = q.getX(i) / T + w / 2 - ox, y = h / 2 - q.getY(i) / T - oy, z = high(x, y); up[i] = z; dep[i] = Math.min(...wet.map(([a, b, c, d]) => Math.hypot((x - a) / c, (y - b) / d) - 1)); q.setZ(i, z * T); }
  geo.setAttribute('up', new THREE.BufferAttribute(up, 1)); geo.setAttribute('dep', new THREE.BufferAttribute(dep, 1)); geo.computeVertexNormals();
  const s = new THREE.Scene(); s.add(new THREE.HemisphereLight('#fff0dc', '#6a5a80', 2.1)); const sun = new THREE.DirectionalLight('#ffe0b4', 3.0); sun.position.set(-50, 150, 110); sun.castShadow = true; sun.shadow.mapSize.set(8192, 8192); const c = sun.shadow.camera; c.left = c.bottom = -70; c.right = c.top = 70; c.far = 600; sun.shadow.normalBias = .05; sun.shadow.bias = -.0004; sun.shadow.radius = 3; sun.target.position.set(3.5 * T, 0, 6.5 * T); sun.position.add(sun.target.position); s.add(sun, sun.target);
  const pl = new THREE.Mesh(geo, mat); pl.rotation.x = -PI / 2; pl.position.set((w / 2 - ox) * T, 0, (h / 2 - oy) * T); pl.receiveShadow = pl.castShadow = true; s.add(pl);
  const P = [], put = (id, x, y, L) => { const o = SPOTS[id]; for (const a of L) { const b = [...a]; b[1] = (o.x + x) * T + a[1]; b[3] = (o.y + y) * T + a[3]; P.push(b); } }, dry = (x, y) => wet.every(([a, b, c, d]) => Math.hypot((x - a) / c, (y - b) / d) > 1.05);
  for (let i = 0; i < 900; i++) { const x = rnd() * 7, y = rnd() * 13, d = wall(x, y); if (d > -.03 || !dry(x, y)) continue; if (d > -.17 && rnd() < .7) P.push(rnd() < .4 ? ['@stone:Rock_Medium_' + (1 + (rnd() * 3 | 0)), x * T, -.1, y * T, rnd() * 6, .14 + rnd() * .2] : ['Pebble_Square_' + (rnd() < .5 ? 2 : 4), x * T, 0, y * T, rnd() * 6, 1.8]); else if (rnd() < .2) P.push(['Pebble_Round_1', x * T, 0, y * T, rnd() * 6, 1.4]); }
  for (let i = 0; i < 70; i++) { const x = rnd() * 7, y = rnd() * 13, d = wall(x, y); if (d > -.04 || d < -.2 || !dry(x, y)) continue; P.push(['@stone:Rock_Medium_' + (1 + (rnd() * 3 | 0)), x * T, 0, y * T, rnd() * 6, [.16, .5 + rnd() * .6, .16]]); } // little stone teeth
  const shrink = (k, L) => L.map(q => { const c = [...q]; c[1] *= k; c[2] *= k; c[3] *= k; const z = c[5] ?? 1; c[5] = Array.isArray(z) ? z.map(v => v * k) : z * k; return c; });
  put('mouth', 0, 0, [['Stairs_Exterior_Straight', 0, 0, -2.6, 0, [1.4, .9, 1.4]], ['Fern_1', -2.6, 0, -.8, 0, .8], ['Fern_1', 2.8, 0, -1, 2, .7], ['Grass_Common_Tall', 2.2, 0, .6, 0, .8], ['Clover_1', -1.8, 0, 1.2, 0, 1.2], ['Lantern_Wall', 3.4, 2.2, -1.5, 0, 1.6]]);
  put('camp', 0, 0, [['@tar:Pebble_Square_2', 0, 0, 0, 0, 3], ['Cauldron', 0, .1, 0, 0, 1.1], log(-.6, .25, .7, .5, .1), log(.6, .25, .6, 2.4, .1), ...[0, 2.1, 4.2].map(a => ['@stone:Rock_Medium_3', Math.cos(a) * 2.4, -.1, Math.sin(a) * 2, a, [.36, .22, .36]]), ['Bucket_Wooden_1', -3.3, 0, .8, 0, 1.3], ['Bag', 3.2, 0, -1.2, 1, 1.4]]);
  put('shrooms', 0, 0, [[-2.2, -1.8, 9], [.2, -2.6, 11], [2.2, -1.2, 7], [-2.8, .9, 6], [2.8, 1.4, 6], [-.9, .2, 5], [1.0, 2.6, 6]].flatMap(([x, z, k], i) => [[i % 3 ? '@cap:Mushroom_Common' : '@gilt:Mushroom_Common', x, 0, z, i, k * .62], ['Mushroom_Common', x + .9, 0, z + .5, i + 1, k * .4]]));
  const vein = (L, k = 1) => L.flatMap(([x, z, r], i) => [['@verd:Rock_Medium_' + (1 + i % 3), x, -.1, z, r, [.55 * k, .95 * k, .5 * k]], ['@cop:Rock_Medium_' + (1 + (i + 1) % 3), x + .8, -.1, z + .7, r + 1, .30 * k]]);
  put('green', 0, 0, vein([[-3, -2.2, 0], [-.6, -3.2, 1], [1.9, -3, 2], [3.6, -.9, 3], [3.2, 1.9, 4]]));
  put('pool', 0, 0, [...Array.from({ length: 12 }, (_, i) => ['@gilt:Coin_Pile', Math.cos(i * 2.4) * (.6 + i * .19), .06, Math.sin(i * 2.4) * (.4 + i * .1) + .5, i, 2.4]), ['Fern_1', -5, 0, -.4, 0, .6], ['@stone:Rock_Medium_1', 4.8, 0, 1.8, 0, .4]]);
  const rails = (y0, y1) => [-.7, .7].map(x => ['@cop:Corner_Exterior_Wood', x, .2, y1, 0, [.35, (y1 - y0) / 3, .35], -PI / 2]).concat(Array.from({ length: Math.round((y1 - y0) / 1.1) }, (_, i) => ['Corner_Exterior_Wood', -1.2, .1, y0 + .5 + i * 1.1, 0, [.6, .8, .6], 0, -PI / 2]));
  put('cart', 0, 0, [...rails(-1, 14), ['@tar:Crate_Wooden', 0, .55, .4, 0, [2.6, 1.9, 3.0]], ...[-1.25, 1.25].flatMap(x => [-.6, 1.4].map(z => ['@cop:Shield_Wooden', x, .6, z, PI / 2, 1.3])), ['@verd:Rock_Medium_1', -.3, 1.7, .3, 1, .36], ['@cop:Rock_Medium_3', .5, 1.8, .9, 3, .28], ['@cop:Rock_Medium_2', .3, 1.7, -.2, 4, .24]]);
  put('mine', 0, 0, [...vein([[-4, -1.6, 0], [-4.3, 1, 2], [-3, 3.2, 1], [0, 4.3, 3], [3, 3.2, 4], [4.4, .9, 5], [3.9, -1.9, 1]], 1.15), ['Peg_Rack', 1.2, 1.4, -3.6, 0, 2], ['@cop:Pickaxe_Bronze', -1.8, .9, -3.4, .2, 2.4, 0, .2], ['@cop:Pickaxe_Bronze', 1.0, .7, -3.3, 0, 1.8, 0, .2], ['@cop:Axe_Bronze', 2.4, .6, -3.2, 0, 1.4, 0, .2], ['Anvil_Log', 1.6, 0, 1.3, .4, 1.3], ['Crate_Wooden', -1.7, 0, 1.8, .3, 1.3]]);
  put('frost', 0, 0, [...Array.from({ length: 7 }, (_, i) => ['@pane:Rock_Medium_' + (1 + i % 3), Math.cos(i * .9 + 2.4) * 3.7, -.1, Math.sin(i * .9 + 2.4) * 3.4, i, [.3, .7, .3]]), ['@cop:Coin_Pile', -.8, 0, .9, 0, 2.6], ['@cop:Coin_Pile', 1, 0, 0, 1, 3], ['@cop:Coin_Pile', .2, 0, 1.8, 2, 2.4]]);
  put('ship', 0, 0, [[-4.6, -2.4], [-5.0, .8], [4.8, -2.2], [5.0, 1.2], [-3.4, 3.6], [3.5, 3.7], [-2.6, -4.2], [2.9, -4]].map(([x, z], i) => ['@pane:Rock_Medium_' + (1 + i % 3), x, -.1, z, i, [.42, .9, .42]]));
  { const boat = new THREE.Group(), hull = new THREE.PlaneGeometry(2, 2, 16, 40), q = hull.attributes.position, wd = u => 1.75 * Math.pow(1 - Math.pow(Math.abs(u), 2.3), .8), sheer = u => 1.25 + 2.1 * Math.pow(Math.abs(u), 4); // a longship: broad in the middle, swept up at both ends
    for (let i = 0; i < q.count; i++) { const v = q.getX(i), u = q.getY(i), lap = .06 * Math.floor(Math.abs(v) * 5); q.setXYZ(i, v * wd(u) + Math.sign(v) * lap, .25 + (sheer(u) - .25) * v * v + Math.pow(Math.abs(u), 6) * 1.2, u * 4.3); } hull.computeVertexNormals();
    const pc = document.createElement('canvas'); pc.width = 256; pc.height = 64; const x = pc.getContext('2d'); for (let i = 0; i < 11; i++) { x.fillStyle = ['#7a4a26', '#8a5730', '#6c4020'][i % 3]; x.fillRect(i * 23.4, 0, 23.4, 64); x.fillStyle = '#3a2110'; x.fillRect(i * 23.4, 0, 2.5, 64); }
    const wood = new THREE.CanvasTexture(pc); wood.colorSpace = THREE.SRGBColorSpace; const hm = new THREE.Mesh(hull, new THREE.MeshStandardMaterial({ map: wood, roughness: .9, side: THREE.DoubleSide })); hm.castShadow = hm.receiveShadow = true; boat.add(hm);
    const sc = document.createElement('canvas'); sc.width = 160; sc.height = 32; const y = sc.getContext('2d'); for (let i = 0; i < 8; i++) { y.fillStyle = i % 2 ? '#efe2c6' : '#b7281a'; y.fillRect(i * 20, 0, 20, 32); } const cloth = new THREE.CanvasTexture(sc); cloth.colorSpace = THREE.SRGBColorSpace;
    const sail = new THREE.PlaneGeometry(4.6, 3.0, 12, 6), z = sail.attributes.position; for (let i = 0; i < z.count; i++) z.setZ(i, Math.cos(z.getX(i) / 2.3 * 1.3) * .5 + Math.sin(z.getY(i) * 1.2 + 1) * .3); sail.computeVertexNormals(); const sm = new THREE.Mesh(sail, new THREE.MeshStandardMaterial({ map: cloth, roughness: 1, side: THREE.DoubleSide })); sm.position.set(0, 4.2, -1.1); sm.rotation.x = -.35; sm.castShadow = true; boat.add(sm);
    boat.add(bake([['Corner_Exterior_Wood', 0, .4, -1.3, 0, [1.2, 1.85, 1.2]], ['Corner_Exterior_Wood', -2.45, 5.6, -1.5, 0, [.7, 1.65, .7], 0, -PI / 2], ...[-1, 1].flatMap(d => [['@gilt:Pot_1', 0, 4.4, d * 4.45, 0, 1.3], ['Floor_WoodDark', 0, .75, d * 2.0, 0, [1.0, 1, .22]]]), ['Floor_WoodDark', 0, .75, .5, 0, [1.3, 1, .22]], ...[-2.4, -1.2, 0, 1.2, 2.4].flatMap(k => [-1, 1].map(d => ['@red:Shield_Wooden', d * (wd(k / 4.3) + .28), 1.35, k, d * PI / 2, 1.9]))]));
    boat.scale.setScalar(.98); boat.rotation.y = .42; boat.position.set(SPOTS.ship.x * T + .3, 0, SPOTS.ship.y * T + .2); s.add(boat); }
  put('drip', 0, 0, Array.from({ length: 14 }, (_, i) => ['@' + ['blossom', 'pane', 'cap'][i % 3] + ':Rock_Medium_' + (1 + i % 3), Math.cos(i * .45 + .2) * (3.2 + i % 2 * .7), -.1, Math.sin(i * .45 + .2) * 3.3 - .4, i, [.16, .7 + i % 4 * .22, .16]]));
  put('hall', 0, 0, [['CandleStick_Stand', -3, 0, .8, 0, 1.6], ['CandleStick_Stand', 3, 0, .8, 0, 1.6], ['Bench', 0, 0, 2.6, 0, 1.4], ['Vase_2', -3.6, 0, -1.4, 0, 2.6], ['Vase_2', 3.6, 0, -1.4, 0, 2.2]]);
  put('landing', 0, 0, [['Floor_WoodLight', -1, .35, -.2, 0, [1.4, 3, 1.2]], ['Floor_WoodLight', 1.8, .35, -.2, 0, [1.4, 3, 1.2]], ['Floor_WoodLight', .4, .35, 2.4, 0, [1, 3, 1.6]], ...[[-2.2, 1], [3, 1], [-.6, 4], [1.4, 4]].map(([x, z]) => ['Corner_Exterior_Wood', x, -.4, z, 0, [1, .65, 1]]), ['Barrel', -2.6, .4, -.6, 0, 1.2], ['Crate_Wooden', 3.0, .4, -.6, .2, 1.2], ['Rope_1', .4, .4, 0, 0, 1.6], ['Lantern_Wall', 3.0, 2, 1, 0, 1.6]]);
  s.add(bake(P));
  { const g = document.createElement('canvas'); g.width = 512; g.height = 230; const x = g.getContext('2d'); x.scale(1, 1.4); x.lineCap = 'round'; const red = a => `rgba(196,58,26,${a})`; // the painted wall itself
    const ship = (X, Y, k) => { x.strokeStyle = red(.95); x.lineWidth = 7 * k; x.beginPath(); x.moveTo(X - 40 * k, Y - 12 * k); x.quadraticCurveTo(X, Y + 22 * k, X + 40 * k, Y - 12 * k); x.stroke(); x.lineWidth = 5 * k; x.beginPath(); x.moveTo(X, Y + 4 * k); x.lineTo(X, Y - 44 * k); x.stroke(); x.fillStyle = red(.8); x.fillRect(X - 20 * k, Y - 42 * k, 40 * k, 24 * k); }, man = (X, Y) => { x.strokeStyle = red(.95); x.lineWidth = 4; x.beginPath(); x.arc(X, Y - 15, 3, 0, 7); x.moveTo(X, Y - 11); x.lineTo(X, Y); x.lineTo(X - 4, Y + 9); x.moveTo(X, Y); x.lineTo(X + 4, Y + 9); x.moveTo(X - 7, Y - 14); x.lineTo(X, Y - 7); x.lineTo(X + 7, Y - 14); x.stroke(); };
    ship(110, 92, 1); ship(230, 82, .85); ship(340, 74, .7); ship(425, 66, .5); for (let i = 0; i < 9; i++) man(26 + i * 17 + (i > 4 ? 6 : 0), 128 - (i % 2) * 6); x.strokeStyle = 'rgba(40,110,190,.95)'; x.lineWidth = 7; x.beginPath(); for (let X = 190; X < 505; X += 6) x.lineTo(X, 122 + Math.sin(X * .11) * 6); x.stroke(); x.fillStyle = 'rgba(240,170,40,.95)'; x.beginPath(); x.arc(474, 36, 17, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(g); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.42 * T, .68 * T), new THREE.MeshBasicMaterial({ map: t, transparent: true })); const slab = new THREE.Mesh(new THREE.BoxGeometry(1.52 * T, .8 * T, .16 * T, 12, 6, 1), new THREE.MeshStandardMaterial({ map: sand, roughness: 1, color: '#ffffff', emissive: '#6a5f58' })), v = slab.geometry.attributes.position; for (let i = 0; i < v.count; i++) { v.setX(i, v.getX(i) * (1 + .05 * Math.sin(v.getY(i) * 2.1))); v.setY(i, v.getY(i) + (v.getY(i) > 0 ? Math.sin(v.getX(i) * 1.1) * .22 : 0)); } slab.geometry.computeVertexNormals(); slab.position.set(SPOTS.hall.x * T, .3 * T, (SPOTS.hall.y - .2) * T); slab.rotation.x = -.62; slab.castShadow = slab.receiveShadow = true; m.position.set(0, 0, .085 * T); slab.add(m); s.add(slab); }
  const pw = w * tilePx, ph = Math.round(h * tilePx * .75); R.setPixelRatio(1); R.setSize(pw, ph, false); R.setClearColor('#0c0912', 1); R.render(s, camera(w * T, h * T * .75, (w / 2 - ox) * T, (h / 2 - oy) * T)); return cv.toDataURL('image/png');
};
// a soft dirt patch cut from the gravel photo texture, and a warm glow
window.bakeStamps = async () => {
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = '/assets/tex/sandy_gravel_02_Diffuse.jpg'; }), mk = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); return { url: c.toDataURL(), w: n, h: n, ax: n / 2, ay: n / 2 }; };
  const rad = (g, n, st) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); st.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, n, n); };
  return { dirt: mk(128, (g, n) => { g.filter = 'brightness(1.25) sepia(.35)'; g.drawImage(img, 0, 0, 400, 400, 0, 0, n, n); g.filter = 'none'; g.globalCompositeOperation = 'destination-in'; rad(g, n, [[0, 'rgba(0,0,0,.9)'], [.55, 'rgba(0,0,0,.75)'], [1, 'rgba(0,0,0,0)']]); }),
    glow: mk(128, (g, n) => rad(g, n, [[0, 'rgba(255,205,120,.85)'], [.35, 'rgba(255,170,70,.35)'], [1, 'rgba(255,140,40,0)']])), puff: mk(64, (g, n) => rad(g, n, [[0, 'rgba(250,244,232,.75)'], [.5, 'rgba(240,232,220,.4)'], [1, 'rgba(240,232,220,0)']])) };
};
window.ready = true;
