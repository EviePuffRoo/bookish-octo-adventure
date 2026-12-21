// Drawing only: builds the lit relief diorama and syncs it from state. Never mutates state.
import * as THREE from 'three';
import { PAL, FONT_CARVED, FONT_NUM, SUN_ELEV, TEX } from './style.js';
import { REGION_R, RES_OF, hexAt, key, DIRS, HALL, BUILDINGS, costOk, CHARTERS, GOODS_CAP, SITE, CULTURES, CARGOS, cartT, STANCES, STANCE_LIVE, STANCE_REFORM_T, stanceOf, MAX_CARTS, WAYSTATION, cargoAvail, idleCart, canWaystation, STAGES, ORDER_LIFE, priceOf, hasUp, maxCarts, UPGRADES, upgradeList, canBuyUp, homeCharter, STEAL, SPY_EVERY, BP_EVERY, caps, ORDER_CARGOS } from './state.js';

export const S = 1, SQ3 = Math.sqrt(3), TOP = 0.3;
export const hexPos = (q, r) => ({ x: S * SQ3 * (q + r / 2), z: S * 1.5 * r });
export function pixelToHex(x, z) {
  const qf = (SQ3 / 3 * x - z / 3) / S, rf = (2 / 3 * z) / S;
  let cx = qf, cz = rf, cy = -cx - cz, rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz);
  const dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
  return { q: rx, r: rz };
}
export const easeOutBack = t => { const c = 1.70158; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// plinth layout (world units). Map sits at z in [-5.5, 5.5]; the south rim carries the UI.
export const PLINTH = { w: 11.6, z0: -6.9, z1: 13.6, cap: 0.4 };
export const SLAB = { x: 0, y: 0.86, z: 10.5, w: 8.8, h: 2.4, tilt: 50 * Math.PI / 180 };
export const LEDGER_POS = new THREE.Vector3(-4.2, 0.2, 7.0), SUNDIAL_POS = new THREE.Vector3(4.2, 0.2, 7.0), BELL_POS = new THREE.Vector3(4.55, 0.2, -4.35);
export const CENTER_Z = (PLINTH.z0 + PLINTH.z1) / 2;
// ledger page buttons (canvas px), shared with main for hit-testing
export const BP = { w: 1024, h: 700, rect: i => [40 + (i % 2) * 492, 150 + Math.floor(i / 2) * 260, 452, 240] }; // blueprint panel (canvas px), shared with main for hit-testing
export const RACK_POS = new THREE.Vector3(-4.6, .2, 4.1);
export const PAGE = { w: 512, h: 698, buttons: { export: [40, 168, 432, 118], import: [40, 296, 432, 118], friend: [40, 424, 432, 118], close: [40, 552, 432, 118] } };

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const col = c => new THREE.Color(c);
const loader = new THREE.TextureLoader();
export function tex(name, repeat, srgb) {
  const t = loader.load(TEX + name); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(repeat, repeat); return t;
}
export const pbr = (id, tint, repeat = 1, rough = 1, diffuse = true) => new THREE.MeshStandardMaterial({
  map: diffuse ? tex(id + '_Diffuse.jpg', repeat, true) : null, normalMap: tex(id + '_nor_gl.jpg', repeat), roughnessMap: tex(id + '_Rough.jpg', repeat),
  color: tint, roughness: rough });

export function bevBox(w, h, d, b, material) {
  const sh = new THREE.Shape(); const x = (w - 2 * b) / 2, y = (d - 2 * b) / 2;
  sh.moveTo(-x, -y); sh.lineTo(x, -y); sh.lineTo(x, y); sh.lineTo(-x, y); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z);
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
}
export function textPlane(w, h, pw, ph, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: t, roughness: .95 }));
  m.userData.redraw = (...a) => { draw(g, w, h, ...a); t.needsUpdate = true; };
  m.receiveShadow = true; return m;
}
export const carve = (g, txt, x, y, size, align = 'center', fam = FONT_CARVED) => {
  g.font = `${size}px ${fam}`; g.textAlign = align; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,250,235,.75)'; g.fillText(txt, x + size * .035, y + size * .035);
  g.fillStyle = PAL.loam; g.fillText(txt, x, y);
};
// incised lettering straight into the stone: no plate, just a dark cut with a lit lower lip
export const engrave = (g, txt, x, y, size, fam = FONT_CARVED, wt = '') => {
  g.font = `${wt}${size}px ${fam}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,248,230,.7)'; g.fillText(txt, x + size * .03, y + size * .045);
  g.fillStyle = 'rgba(70,50,34,.92)'; g.fillText(txt, x, y);
  g.fillStyle = 'rgba(40,28,18,.55)'; g.fillText(txt, x - size * .012, y - size * .018);
};
export function stoneLabel(pw, ph) { // a sunk tablet cut into the stone with the word chiselled inside it
  const m = textPlane(512, Math.round(512 * ph / pw), pw, ph, (g, w, h, txt) => { g.clearRect(0, 0, w, h);
    const r = h * .22; g.fillStyle = 'rgba(80,60,40,.3)'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, r); g.fill();
    g.strokeStyle = 'rgba(60,44,30,.85)'; g.lineWidth = 6; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, r); g.stroke();
    g.strokeStyle = 'rgba(255,248,230,.85)'; g.lineWidth = 4; g.beginPath(); g.roundRect(10, 12, w - 12, h - 12, r); g.stroke();
    if (txt.includes('\n')) { const [a, b] = txt.split('\n'); let f = h * .42; g.font = `${f}px ${FONT_CARVED}`; while (g.measureText(a).width > w * .92 && f > 20) { f -= 3; g.font = `${f}px ${FONT_CARVED}`; }
      engrave(g, a, w / 2, h * .28, f); let f2 = h * .44; g.font = `700 ${f2}px ${FONT_NUM}`; while (g.measureText(b).width > w * .8 && f2 > 20) { f2 -= 3; g.font = `700 ${f2}px ${FONT_NUM}`; } engrave(g, b, w / 2, h * .72, f2, FONT_NUM, '700 '); return; }
    let f = h * .66; g.font = `${f}px ${FONT_CARVED}`;
    while (g.measureText(txt).width > w * .84 && f > 20) { f -= 4; g.font = `${f}px ${FONT_CARVED}`; } engrave(g, txt, w / 2, h / 2 + h * .03, f); });
  Object.assign(m.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.receiveShadow = false; m.renderOrder = 2; return m;
}
// a leaning stone tablet (limestone slab, engraved face): carved cargo tags, order tablets and the tap toast
function tabletFace(pw, ph) {
  const m = textPlane(512, Math.round(512 * ph / pw), pw, ph, (g, w, h, o) => { g.clearRect(0, 0, w, h); if (!o) return;
    const wash = { ok: 'rgba(200,150,62,.42)', dim: 'rgba(79,95,107,.2)', done: 'rgba(126,139,94,.55)' }[o.tone || 'dim'], r = h * .16;
    g.fillStyle = wash; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, r); g.fill();
    g.strokeStyle = 'rgba(60,44,30,.85)'; g.lineWidth = 6; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, r); g.stroke();
    g.strokeStyle = 'rgba(255,248,230,.85)'; g.lineWidth = 4; g.beginPath(); g.roundRect(12, 14, w - 16, h - 16, r); g.stroke();
    const fit = (txt, f0, fam, wt) => { let f = f0; g.font = `${wt}${f}px ${fam}`; while (g.measureText(txt).width > w * .84 && f > 20) { f -= 3; g.font = `${wt}${f}px ${fam}`; } return f; };
    if (o.lines.length === 1) { const f = fit(o.lines[0], h * .5, FONT_CARVED, ''); engrave(g, o.lines[0], w / 2, h / 2 + h * .03, f); return; }
    const f1 = fit(o.lines[0], h * .36, FONT_CARVED, ''), f2 = fit(o.lines[1], h * .42, FONT_NUM, '700 ');
    engrave(g, o.lines[0], w / 2, h * .3, f1); engrave(g, o.lines[1], w / 2, h * .70, f2, FONT_NUM, '700 '); });
  Object.assign(m.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.receiveShadow = false; m.renderOrder = 2; return m;
}
const COSTSHORT = { grain: 'grain', timber: 'timber', stone: 'stone' };
export const costText = c => Object.entries(c).map(([k, v]) => v + ' ' + COSTSHORT[k]).join('  ');

export function makeTag(lines, afford) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 192; const g = c.getContext('2d');
  g.fillStyle = afford ? '#b78a55' : '#e4dac4'; g.beginPath(); g.roundRect(8, 8, 368, 176, 14); g.fill();
  g.strokeStyle = PAL.loam; g.lineWidth = 4; g.stroke();
  g.fillStyle = afford ? '#2c2014' : PAL.slate; g.textAlign = 'center'; g.textBaseline = 'middle';
  let f = 58; g.font = `${f}px ${FONT_CARVED}`; while (g.measureText(lines[0]).width > 340 && f > 30) { f -= 4; g.font = `${f}px ${FONT_CARVED}`; }
  g.fillText(lines[0], 192, 52);
  f = 70; g.font = `700 ${f}px ${FONT_NUM}`; while (g.measureText(lines[1]).width > 340 && f > 26) { f -= 3; g.font = `700 ${f}px ${FONT_NUM}`; }
  g.fillText(lines[1], 192, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthTest: false }));
  sp.scale.set(3.5, 1.75, 1); sp.renderOrder = 10; return sp;
}


// A dust sheet thrown over a blocky shape: square-ish drape, vertical folds, a stitched hem band, slack corners that pool on the ground and a wavy hem line.
export function makeSheet(r, h, mt, seed = 0) {
  const SEG = 60, RING = [[0, 1.0], [.05, .98], [.2, .93], [.45, .86], [.7, .74], [.88, .55], [.97, .32], [1, 0]], pos = [], col = [], idx = [];
  const sq = th => 1 / Math.pow(Math.pow(Math.abs(Math.cos(th)), 3.2) + Math.pow(Math.abs(Math.sin(th)), 3.2), 1 / 3.2);
  RING.forEach(([v, f], ri) => { for (let i = 0; i <= SEG; i++) { const th = i / SEG * Math.PI * 2, sl = Math.pow(Math.max(0, Math.cos(4 * th - Math.PI)), 2); // slack corners at four diagonals
      const fold = (1 - v * .6) * .075 * (Math.sin(th * 11 + v * 3 + seed) + .55 * Math.sin(th * 17 - v * 2)), pool = (1 - v) * (1 - v) * sl * .3;
      const rad = r * f * sq(th) * .84 * (1 + fold + pool * (ri < 4 ? 1 : 0));
      const wv = .5 + .5 * Math.sin(th * 7 + seed), hemY = ri === 0 ? .03 * h * wv * (1 - sl) : ri === 1 ? (.07 * h + .05 * h * wv) * (1 - sl * .5) : v * h - sl * (1 - v) * .05 * h;
      pos.push(Math.cos(th) * rad, hemY, Math.sin(th) * rad);
      const valley = .5 + .5 * Math.sin(th * 11 + v * 3 + seed), tone = ri <= 1 ? .7 : .84 + .16 * v - .12 * valley * (1 - v);
      col.push(tone, tone * (ri <= 1 ? .93 : 1), tone * (ri <= 1 ? .82 : 1)); } });
  for (let ri = 0; ri < RING.length - 1; ri++) for (let i = 0; i < SEG; i++) { const a = ri * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mt); m.castShadow = m.receiveShadow = true; return m;
}
export const mat = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, flatShading: true });
export const M = { stone: mat('#a9a392'), wood: mat('#7b5a3a'), thatch: mat('#b8923f'), leaf: mat('#4b6238'), wall: mat('#c8bba0'),
  body: mat(PAL.loam), scarf: mat(PAL.ochre), skin: mat('#c79a76'), plot: mat('#6e5a36'), crop: mat('#c9a845'),
  limeBox: mat(PAL.limestone, .95), pale: mat('#e6dcc6', .95), ochre: mat(PAL.ochre), dark: mat('#4a3a2a'), lichen: mat(PAL.lichen), blade: mat('#8da05a') };
export const shadowed = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
export const cyl = (r0, r1, h, m, x = 0, y = 0, z = 0, seg = 6) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); b.position.set(x, y, z); return b; };
export const cone = (r, h, m, x, y, z, seg = 4, ry = Math.PI / 4) => { const b = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m); b.position.set(x, y, z); b.rotation.y = ry; return b; };

export function makeFarmMini() {
  const g = new THREE.Group(); g.add(box(1.25, .08, 1.25, M.plot, 0, .04, 0));
  for (let i = -2; i <= 2; i++) g.add(box(1.1, .12, .1, M.crop, 0, .12, i * .22));
  g.add(box(.5, .35, .4, M.wood, .4, .25, -.4), cone(.45, .3, M.thatch, .4, .56, -.4));
  return shadowed(g);
}
function makeLumberMini() {
  const g = new THREE.Group(); g.add(box(.7, .4, .55, M.wood, -.2, .2, -.2), cone(.62, .32, M.thatch, -.2, .56, -.2));
  for (let i = 0; i < 3; i++) { const l = cyl(.09, .09, .6, M.wood, .35, .1 + (i > 1 ? .16 : 0), .35 - (i % 2) * .2 - (i > 1 ? -.1 : 0)); l.rotation.z = Math.PI / 2; g.add(l); }
  g.add(cyl(.14, .16, .16, M.wood, .45, .08, -.45)); return shadowed(g);
}
function makeQuarryMini() {
  const g = new THREE.Group(); g.add(box(.5, .3, .4, M.stone, -.3, .15, .2), box(.35, .22, .3, M.stone, .1, .11, .35), box(.4, .12, .4, M.wall, .35, .06, -.1));
  for (const x of [-.4, .1]) { const p = cyl(.03, .03, .8, M.wood, x, .4, -.4, 5); p.rotation.z = x < 0 ? .25 : -.25; g.add(p); }
  g.add(box(.7, .05, .05, M.wood, -.15, .74, -.4)); return shadowed(g);
}
function makeHouseMini() {
  const g = new THREE.Group(); g.add(box(.85, .5, .7, M.wall, 0, .25, 0), cone(.75, .42, M.thatch, 0, .71, 0), box(.2, .32, .04, M.wood, 0, .17, .36), box(.16, .16, .04, M.dark, .27, .3, .36));
  return shadowed(g);
}
function makeMillMini() {
  const g = new THREE.Group(); g.add(cyl(.32, .46, 1.0, M.wall, 0, .5, 0, 8), cone(.4, .36, M.thatch, 0, 1.18, 0, 8, 0));
  const sails = new THREE.Group(); sails.position.set(0, .95, .4);
  for (let i = 0; i < 4; i++) { const s = box(.1, .8, .02, M.wood, 0, 0, 0); s.geometry.translate(0, .4, 0); s.rotation.z = i * Math.PI / 2; sails.add(s); }
  g.add(sails); g.userData.sails = sails; return shadowed(g);
}
function makeIcon(kind) { // peg miniatures that are actions, not buildings
  const g = new THREE.Group();
  if (kind === 'clear') { g.add(cyl(.2, .24, .22, M.wood, .3, .11, -.2), cyl(.035, .035, .9, M.wood, -.1, .45, 0, 5), box(.32, .22, .04, M.stone, .02, .8, 0)); g.children[1].rotation.z = .15; }
  else if (kind === 'raze') { const h = cyl(.04, .04, .9, M.wood, 0, .45, 0, 5); h.rotation.z = .5; g.add(h, box(.4, .22, .24, M.stone, -.2, .88, 0)); g.children[1].rotation.z = .5; g.add(box(.9, .1, .6, M.limeBox, 0, .05, 0)); }
  else if (kind === 'granary') { for (let i = -1; i <= 1; i++) { const c = cone(.14, .8, M.thatch, i * .13, .5, 0, 5, 0); c.rotation.z = -i * .18; g.add(c); } g.add(cyl(.17, .17, .06, M.ochre, 0, .38, 0, 8)); }
  else if (kind === 'timberwright') { for (const [x, y] of [[-.2, .1], [.2, .1], [0, .3]]) { const l = cyl(.11, .11, .7, M.wood, x, y, 0, 7); l.rotation.z = Math.PI / 2; g.add(l); } }
  else if (kind === 'mason') { g.add(box(.7, .45, .5, M.wall, 0, .23, 0), box(.5, .12, .35, M.stone, .05, .5, 0)); }
  else if (kind === 'smith') { g.add(box(.5, .3, .4, M.stone, 0, .15, 0), box(.7, .12, .3, M.dark, 0, .36, 0), box(.2, .16, .26, M.dark, 0, .5, 0)); }
  else if (kind === 'upgrade') { g.add(box(1.0, .2, .8, M.stone, 0, .1, 0), box(.7, .2, .6, M.wall, 0, .3, 0), cone(.3, .5, M.ochre, 0, .8, 0, 4, 0)); }
  return shadowed(g);
}
export function makeMini(kind) {
  return ({ farm: makeFarmMini, lumber: makeLumberMini, quarry: makeQuarryMini, house: makeHouseMini, mill: makeMillMini })[kind]?.() || makeIcon(kind);
}
function makeHall() {
  const g = new THREE.Group();
  g.add(box(1.5, .2, 1.3, M.stone, 0, .1, 0), box(1.2, .7, 1.0, M.wall, 0, .55, 0), cone(1.0, .6, M.thatch, 0, 1.2, 0), box(.3, .45, .05, M.wood, 0, .42, .52));
  const wing = new THREE.Group(); wing.add(box(.9, .5, .8, M.wall, 1.0, .35, -.1), cone(.75, .42, M.thatch, 1.0, .81, -.1)); g.add(wing);
  const tower = new THREE.Group(); tower.add(cyl(.28, .34, 1.1, M.wall, -.95, .75, -.2, 8), cone(.36, .4, M.ochre, -.95, 1.5, -.2, 8, 0)); g.add(tower);
  g.userData = { wing, tower }; return shadowed(g);
}
export function makeVillager() {
  const g = new THREE.Group(); g.scale.setScalar(1.35); const body = new THREE.Group(); g.add(body);
  const b = new THREE.Mesh(new THREE.ConeGeometry(.17, .4, 8), M.body); b.position.y = .22; body.add(b);
  const sc = new THREE.Mesh(new THREE.TorusGeometry(.1, .035, 6, 10), M.scarf); sc.rotation.x = Math.PI / 2; sc.position.y = .4; body.add(sc);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), M.skin); head.position.y = .5; body.add(head);
  const tool = new THREE.Group(); tool.position.set(.14, .36, 0);
  tool.add(cyl(.02, .02, .5, M.wood, 0, .1, 0, 5), box(.14, .08, .03, M.stone, .05, .33, 0)); body.add(tool);
  const carry = new THREE.Mesh(new THREE.BoxGeometry(.16, .12, .16), M.thatch); carry.position.set(0, .62, 0); carry.visible = false; g.add(carry);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(.9, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .3; g.add(hit);
  g.userData = { body, head, tool, carry, hit }; return shadowed(g);
}
export function makeFlag() {
  const g = new THREE.Group(); g.add(cyl(.02, .02, .8, M.wood, 0, .4, 0, 5));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(.34, .2), new THREE.MeshStandardMaterial({ color: PAL.ochre, side: THREE.DoubleSide, roughness: .9 }));
  p.geometry.translate(.17, 0, 0); p.position.set(.02, .68, 0); g.add(p); g.userData.cloth = p; return g;
}

// P4b Salt Caravans: striped slate-and-ochre canvas (tents, pennants) and white salt crust
let stripeTex = null;
export const stripeMat = () => { if (!stripeTex) { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? PAL.ochre : PAL.slate; g.fillRect(i * 16, 0, 16, 32); }
    g.fillStyle = 'rgba(255,248,230,.08)'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 128, Math.random() * 32, 6, 1); stripeTex = new THREE.CanvasTexture(c); stripeTex.colorSpace = THREE.SRGBColorSpace; stripeTex.wrapS = THREE.RepeatWrapping; }
  return new THREE.MeshStandardMaterial({ map: stripeTex, roughness: .95, side: THREE.DoubleSide }); };
export const SALT_WHITE = mat('#eee9dc', .95);
export function makeTent(sc = 1) { const g = new THREE.Group(), m = stripeMat();
  g.add(cone(.62, .8, m, 0, .4, 0, 8, 0), box(.2, .34, .04, M.dark, 0, .17, .56)); g.children[1].rotation.x = -.1; g.scale.setScalar(sc); return g; }
export function makeSaltBlocks(n = 4) { const g = new THREE.Group(); for (let i = 0; i < n; i++) g.add(box(.3, .2, .24, SALT_WHITE, (i % 2) * .3 - .15 + (i > 1 ? .08 : 0), .1 + Math.floor(i / 2) * .2, 0)); return g; }
export function makePennant(sc = 1) { const g = new THREE.Group(); g.add(cyl(.025, .03, 1.1, M.wood, 0, .55, 0, 5));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(.6, .34), stripeMat()); p.geometry.translate(.3, 0, 0); p.position.set(.02, .95, 0); g.add(p); g.userData.cloth = p; g.scale.setScalar(sc); return g; }
export function createWorld(canvas, state) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const realScene = new THREE.Scene(), scene = new THREE.Group(), BG = '#cbbf9e'; realScene.add(scene); // scene = the tile world (scaled down at the Fold)
  realScene.background = col(BG); realScene.fog = new THREE.Fog(BG, 70, 170);
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 300);
  const hemi = new THREE.HemisphereLight('#efe2c6', PAL.slate, 0.75); realScene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffd9a0', 2.6); realScene.add(sun, sun.target); sun.target.position.set(0, 0, CENTER_Z); let focusZ = CENTER_Z, focusX = 0;
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 }); sun.shadow.bias = -0.0006;
  const SUNCOL = col('#ffd9a0'), DUSKCOL = col('#ff9a5a'), tmpC = new THREE.Color();
  let sunElev = SUN_ELEV, dusk = 0, night = 0, sunDrift = 0, sunBob = 0; const NIGHTCOL = col('#38434d');
  const applySun = () => {
    const e = (sunElev + sunBob + (4 - sunElev) * dusk) * Math.PI / 180, a = (235 + sunDrift) * Math.PI / 180;
    sun.position.set(focusX + Math.cos(e) * Math.sin(a) * 35, Math.sin(e) * 35, focusZ + Math.cos(e) * Math.cos(a) * 35);
    sun.color.copy(SUNCOL).lerp(DUSKCOL, dusk); sun.intensity = 2.6 - dusk * 1.5; hemi.intensity = .75 - dusk * .35;
    realScene.background.set(BG).lerp(tmpC.set('#8d7f68'), dusk).lerp(NIGHTCOL, night); realScene.fog.color.copy(realScene.background);
    sun.intensity *= 1 - night * .18;
  };
  const setSun = e => { sunElev = e; applySun(); };
  const setDusk = d => { dusk = d; applySun(); }; applySun();

  // gallery floor, then plinth: bevelled limestone cap over bevelled soil strata
  const PW = PLINTH.w, PD = PLINTH.z1 - PLINTH.z0, zFront = PLINTH.z1, strataH = [.55, .42, .5, .46, .5];
  const PH = PLINTH.cap + strataH.reduce((a, b) => a + b, 0);
  const floorMat = pbr('sandy_gravel_02', '#b3a37f', 40, 1, false), FLOORDAY = floorMat.color.clone();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -PH - .02; floor.receiveShadow = true; realScene.add(floor);
  const plinth = new THREE.Group(); plinth.position.z = CENTER_Z; scene.add(plinth);
  const capMat = pbr('rock_wall_08', PAL.limestone, .25, .95, false);
  const cap = bevBox(PW + .3, PLINTH.cap, PD + .3, .09, capMat); cap.position.y = -PLINTH.cap / 2; plinth.add(cap); const capLook = capMat.clone(); cap.material = capLook;
  const strataCols = ['#d2c09a', '#b8996a', '#9a7a52', '#7a5c3e', '#8b6f4d'];
  let yy = -PLINTH.cap; const strataMats = [];
  strataH.forEach((h, i) => {
    const m = pbr('rock_wall_08', strataCols[i], .25, 1, false); strataMats.push(m);
    const l = bevBox(PW - (i % 2) * .06, h, PD - (i % 2) * .06, .05, m); l.position.y = yy - h / 2; plinth.add(l); yy -= h;
  });
  // carved furniture: slabs of the plinth's own limestone with the engraving on top
  const slabMesh = (pw, ph, th = .12, mt = capMat) => bevBox(pw, th, ph, Math.min(.035, th * .3), mt);
  function makeTablet(pw, ph, over) { // a leaning stone tablet: top face is +y, engraved face lies on it; tilt with group.rotation.x
    const g = new THREE.Group(), sl = slabMesh(pw, ph, .12, over ? capMat.clone() : capMat); sl.position.y = -.06; g.add(sl);
    const face = tabletFace(pw - .08, ph - .08); face.rotation.x = -Math.PI / 2; face.position.y = .004; g.add(face);
    if (over) { sl.material.depthTest = false; sl.renderOrder = 12; sl.castShadow = false; face.material.depthTest = false; face.renderOrder = 13; }
    g.userData = { face, redraw: o => face.userData.redraw(o) }; return g;
  }
  function inlay(pw, ph, th = .1) { // a raised limestone block laid into the floor, word chiselled in
    const g = new THREE.Group(), b = slabMesh(pw, ph, th); b.position.y = th / 2 - .01; g.add(b);
    const f = stoneLabel(pw - .1, ph - .1); f.rotation.x = -Math.PI / 2; f.position.y = th - .01 + .004; g.add(f);
    g.userData.redraw = txt => f.userData.redraw(txt); return g;
  }
  let gilded = 0, titleFace = null;
  const title = new THREE.Group(); // inlaid into the plinth's front face
  { const sl = bevBox(7.2, 1.06, .16, .04, capMat); title.add(sl);
    const f = textPlane(1024, 150, 6.9, .86, (g, w, h) => { g.clearRect(0, 0, w, h); const r = 22;
      g.strokeStyle = 'rgba(60,44,30,.7)'; g.lineWidth = 6; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, r); g.stroke();
      g.strokeStyle = 'rgba(255,248,230,.8)'; g.lineWidth = 3; g.beginPath(); g.roundRect(12, 13, w - 16, h - 16, r); g.stroke();
      if (gilded) { g.font = `110px ${FONT_CARVED}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const gr = g.createLinearGradient(0, 30, 0, 120); gr.addColorStop(0, '#f2d27a'); gr.addColorStop(.5, '#c8963e'); gr.addColorStop(1, '#8a5f1c');
        g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(60,40,12,.85)'; g.strokeText('EXPEDITION', w / 2, h / 2 + 6 + 38); g.fillStyle = gr; g.fillText('EXPEDITION', w / 2, h / 2 + 6 + 38);
        g.strokeStyle = 'rgba(242,210,122,.9)'; g.lineWidth = 3; g.beginPath(); g.roundRect(14, 15, w - 28, h - 28, 20); g.stroke(); }
      else engrave(g, 'EXPEDITION', w / 2, h / 2 + 6, 110); });
    Object.assign(f.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); f.receiveShadow = false; f.renderOrder = 2;
    f.userData.redraw(); f.position.z = .085; title.add(f); titleFace = f; title.position.set(0, -1.05, zFront + .01); scene.add(title); }
  // fold seal: an ochre wax seal pressed into the plinth's front face under the title. Whole until the settlement matures, then it cracks and glows.
  const SEAL_POS = new THREE.Vector3(0, -2.2, zFront + .06);
  const sealG = new THREE.Group(); sealG.position.copy(SEAL_POS); scene.add(sealG);
  const sealMat = new THREE.MeshStandardMaterial({ color: '#b9852f', roughness: .55, emissive: new THREE.Color(PAL.ochre), emissiveIntensity: 0 });
  { const body = new THREE.Mesh(new THREE.CylinderGeometry(.5, .56, .12, 20), sealMat); body.rotation.x = Math.PI / 2; body.castShadow = body.receiveShadow = true; sealG.add(body); }
  const drawSeal = (g, w, h, ripe) => { g.clearRect(0, 0, w, h);
    const ring = (r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.stroke(); };
    ring(112, 'rgba(255,238,200,.55)', 6); ring(108, 'rgba(70,45,16,.8)', 5); ring(70, 'rgba(70,45,16,.75)', 5); ring(66, 'rgba(255,238,200,.5)', 3);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.strokeStyle = 'rgba(70,45,16,.7)'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 74, h / 2 + Math.sin(a) * 74); g.lineTo(w / 2 + Math.cos(a) * 104, h / 2 + Math.sin(a) * 104); g.stroke(); }
    g.fillStyle = 'rgba(70,45,16,.8)'; g.beginPath(); g.arc(w / 2, h / 2, 22, 0, 7); g.fill();
    if (ripe) { g.strokeStyle = 'rgba(40,24,8,.95)'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2 - 6, 20); g.lineTo(w / 2 + 14, 80); g.lineTo(w / 2 - 12, 130); g.lineTo(w / 2 + 16, 190); g.lineTo(w / 2 + 2, 238); g.stroke();
      g.strokeStyle = 'rgba(255,214,120,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2 - 2, 22); g.lineTo(w / 2 + 18, 80); g.lineTo(w / 2 - 8, 130); g.lineTo(w / 2 + 20, 190); g.lineTo(w / 2 + 6, 238); g.stroke(); } };
  const sealFace = textPlane(256, 256, .86, .86, drawSeal);
  Object.assign(sealFace.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); sealFace.receiveShadow = false; sealFace.renderOrder = 2;
  sealFace.position.z = .066; sealG.add(sealFace); sealFace.userData.redraw(false); let sealRipe = false, sealTapT = -9;
  // second seal: lying on the plinth's top rim beside the sundial, so it shows at the default camera
  const SEAL2_POS = new THREE.Vector3(2.35, .2, 7.15), seal2 = new THREE.Group(); seal2.position.copy(SEAL2_POS); seal2.scale.setScalar(1.45); scene.add(seal2);
  { const body = new THREE.Mesh(new THREE.CylinderGeometry(.5, .56, .12, 20), sealMat); body.position.y = .06; body.castShadow = body.receiveShadow = true; seal2.add(body); }
  const seal2Face = textPlane(256, 256, .86, .86, drawSeal); Object.assign(seal2Face.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  seal2Face.receiveShadow = false; seal2Face.renderOrder = 2; seal2Face.rotation.x = -Math.PI / 2; seal2Face.position.y = .125; seal2.add(seal2Face); seal2Face.userData.redraw(false);
  // third seal (inside a founded settlement only): a lichen seal with a turning arrow beside the fold seal: tap twice to re-seed
  const SEAL3_POS = new THREE.Vector3(-2.35, .2, 7.15), seal3 = new THREE.Group(); seal3.position.copy(SEAL3_POS); seal3.scale.setScalar(1.45); seal3.visible = false; scene.add(seal3);
  const seal3Mat = new THREE.MeshStandardMaterial({ color: '#7E8B5E', roughness: .6, emissive: new THREE.Color(PAL.lichen), emissiveIntensity: .15 });
  { const body = new THREE.Mesh(new THREE.CylinderGeometry(.5, .56, .12, 20), seal3Mat); body.position.y = .06; body.castShadow = body.receiveShadow = true; seal3.add(body); }
  const seal3Face = textPlane(256, 256, .86, .86, (g, w, h) => { g.clearRect(0, 0, w, h); const arc = (dx, c, lw) => { g.strokeStyle = g.fillStyle = c; g.lineWidth = lw; g.lineCap = 'round';
      for (const a0 of [.3, Math.PI + .3]) { g.beginPath(); g.arc(w / 2 + dx, h / 2 + dx, 70, a0, a0 + 2.3); g.stroke(); const a1 = a0 + 2.3, x = w / 2 + dx + Math.cos(a1) * 70, y = h / 2 + dx + Math.sin(a1) * 70;
        g.beginPath(); g.moveTo(x + Math.cos(a1 + 1.57) * 26, y + Math.sin(a1 + 1.57) * 26); g.lineTo(x + Math.cos(a1) * 24, y + Math.sin(a1) * 24); g.lineTo(x - Math.cos(a1 + 1.57) * 4, y - Math.sin(a1 + 1.57) * 4); g.closePath(); g.fill(); } };
    g.strokeStyle = 'rgba(30,45,20,.75)'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, 108, 0, 7); g.stroke(); arc(5, 'rgba(235,245,215,.7)', 16); arc(0, 'rgba(30,45,20,.85)', 16); });
  Object.assign(seal3Face.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); seal3Face.receiveShadow = false; seal3Face.renderOrder = 2; seal3Face.rotation.x = -Math.PI / 2; seal3Face.position.y = .125; seal3.add(seal3Face); seal3Face.userData.redraw();
  const seal3Lab = stoneLabel(2.6, .9); seal3Lab.rotation.x = -Math.PI / 2; seal3Lab.position.set(SEAL3_POS.x + .5, .014, 6.0); seal3Lab.userData.redraw('RE-SEED'); seal3Lab.visible = false; scene.add(seal3Lab); let seal3Tap = -9;
  const northPlate = textPlane(1024, 128, 6.8, .845, (g, w, h) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(91,70,50,.4)'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10); carve(g, 'THE FIRST TILE', w / 2, h / 2 + 3, 86); });
  northPlate.userData.redraw(); northPlate.rotation.x = -Math.PI / 2; northPlate.position.set(0, .012, PLINTH.z0 + 1.0); scene.add(northPlate);

  // stock counters: a sloped carved slab on the south rim, three odometer drums plus a fourth, sealed until a refinery stands
  const slab = new THREE.Group(); slab.position.set(SLAB.x, SLAB.y, SLAB.z); slab.rotation.x = -SLAB.tilt; scene.add(slab);
  const slabBase = bevBox(SLAB.w + .3, .34, SLAB.h + .3, .07, mat('#b9aa8c', .95)); // thickness along the slab's normal
  slabBase.geometry.rotateX(Math.PI / 2); slabBase.position.set(0, 0, -.2); slab.add(slabBase);
  const disp = { grain: 0, timber: 0, stone: 0, goods: 0, ore: 0 }, shown = { grain: -1, timber: -1, stone: -1, goods: -1, ore: -1 }, oreOn = { v: false }; let capShown = 0, lastS = null, goodsLabel = '', jade = 0;
  // sealed drums are narrow (no label), live drums share the rest, so the words can be large
  const colLayout = w => { const wt = ['grain', 'timber', 'stone', 'goods', 'ore'].map(k => (k === 'goods' && !goodsLabel) || (k === 'ore' && !oreOn.v) ? .3 : 1), tot = wt.reduce((a, b) => a + b, 0); let x = 0; return wt.map(q => { const cw = w * q / tot, c = { w: cw, cx: x + cw / 2 }; x += cw; return c; }); };
  const counters = textPlane(1024, 280, SLAB.w, SLAB.h, (g, w, h) => {
    g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(91,70,50,.4)'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10);
    const cols = colLayout(w); let fL = 72; // one label size for every live drum, so the words sit level and never touch
    ['grain', 'timber', 'stone', 'goods', 'ore'].forEach((k, i) => { const sl = (k === 'goods' && !goodsLabel) || (k === 'ore' && !oreOn.v); if (sl) return; const t2 = k === 'goods' ? goodsLabel : k.toUpperCase(); g.font = `${fL}px ${FONT_CARVED}`; while (g.measureText(t2).width > cols[i].w - 10 && fL > 26) { fL -= 2; g.font = `${fL}px ${FONT_CARVED}`; } });
    ['grain', 'timber', 'stone', 'goods', 'ore'].forEach((k, i) => {
      const cw = cols[i].w, cx = cols[i].cx, dw = cw - 20, sealed = (k === 'goods' && !goodsLabel) || (k === 'ore' && !oreOn.v);
      if (!sealed) { const txt = k === 'goods' ? goodsLabel : k.toUpperCase();
        carve(g, txt, cx, 44, fL); }
      g.fillStyle = sealed ? '#c4b595' : jade ? '#8fb7a0' : '#b9aa8c'; g.beginPath(); g.roundRect(cx - dw / 2, 90, dw, 176, 22); g.fill();
      g.strokeStyle = jade && !sealed ? '#2f5a48' : PAL.loam; g.lineWidth = 5; g.stroke();
      if (jade && !sealed) { g.strokeStyle = 'rgba(235,250,240,.7)'; g.lineWidth = 3; g.beginPath(); g.roundRect(cx - dw / 2 + 8, 98, dw - 16, 160, 16); g.stroke(); g.strokeStyle = 'rgba(47,90,72,.55)'; g.lineWidth = 3; g.beginPath(); g.roundRect(cx - dw / 2 + 3, 93, dw - 6, 170, 20); g.stroke(); }
      if (sealed) { g.strokeStyle = 'rgba(91,70,50,.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - dw / 2 + 14, 178); g.lineTo(cx + dw / 2 - 14, 178); g.stroke(); return; }
      const v = disp[k], base = Math.floor(v), fr = v - base;
      g.save(); g.beginPath(); g.roundRect(cx - dw / 2 + 4, 94, dw - 8, 168, 18); g.clip();
      g.fillStyle = PAL.loam; g.font = `700 ${base > 99 ? 74 : 92}px ${FONT_NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(base), cx, 150 - fr * 160); g.fillText(String(base + 1), cx, 150 + 160 - fr * 160);
      g.restore();
      g.font = `700 54px ${FONT_NUM}`; g.fillStyle = 'rgba(91,70,50,.9)'; g.textAlign = 'right'; g.fillText('/' + (k === 'goods' ? GOODS_CAP : capShown), cx + dw / 2 - 8, 244);
    });
  });
  counters.position.z = .02; slab.add(counters);
  const drumWorld = i => { const v = new THREE.Vector3((colLayout(1024)[i].cx / 1024 - .5) * SLAB.w, 0, .1); return slab.localToWorld(v); };

  // hexes: instanced bevelled prisms with CC0 PBR tops; slots reassigned whenever terrain changes
  const hexGeo = new THREE.CylinderGeometry(S * 0.93, S * 0.98, TOP + 0.05, 6); hexGeo.translate(0, (TOP + 0.05) / 2 - 0.05, 0);
  const kinds = ['meadow', 'forest', 'rock', 'plain'];
  // tint = target sRGB / texture average sRGB, in linear space, so each top lands near the palette but keeps its PBR detail
  const lin = c => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
  const tintFor = (avg, target) => { const A = lin(avg), T = new THREE.Color(target); return new THREE.Color(Math.min(2.2, T.r / A.r), Math.min(2.2, T.g / A.g), Math.min(2.2, T.b / A.b)); };
  const tints = { meadow: ['aerial_grass_rock', tintFor([114, 97, 35], '#8f9f5e')], forest: ['forrest_ground_01', tintFor([145, 135, 93], '#66784a')],
    rock: ['rocky_terrain_02', tintFor([80, 79, 28], '#a39b8a')], plain: ['sandy_gravel_02', tintFor([153, 115, 82], '#c9b98f')] };
  const inst = {}, slot = {}, lift = {}, liftT = {}; let terrSig = '';
  kinds.forEach(k => {
    const im = new THREE.InstancedMesh(hexGeo, pbr(tints[k][0], tints[k][1], 1, 1), state.hexes.length);
    im.receiveShadow = im.castShadow = true; im.count = 0; inst[k] = im; scene.add(im);
  });
  const dummy = new THREE.Object3D();
  function setHexMatrix(h) {
    const [k, i] = slot[key(h.q, h.r)], p = hexPos(h.q, h.r);
    dummy.position.set(p.x, lift[key(h.q, h.r)] || 0, p.z); dummy.updateMatrix(); inst[k].setMatrixAt(i, dummy.matrix); inst[k].instanceMatrix.needsUpdate = true;
  }
  function assignSlots(s) {
    const n = {}; kinds.forEach(k => n[k] = 0);
    s.hexes.forEach(h => { slot[key(h.q, h.r)] = [h.terrain, n[h.terrain]++]; });
    kinds.forEach(k => inst[k].count = n[k]); s.hexes.forEach(setHexMatrix);
  }
  assignSlots(state);

  // props per hex
  const props = {}, buildingAnim = {}, nod = {}, treeFall = {}, treeGrow = {};
  let foldF = 0, onEvent = () => {}, synced = false, lastLevel = -1, ripT = -99, hint = null;
  const buildProps = hexes => hexes.forEach(h => {
    const p = hexPos(h.q, h.r), g = new THREE.Group(); g.position.set(p.x, TOP, p.z); scene.add(g);
    seed = 31 + h.q * 13 + h.r * 7;
    const trees = new THREE.Group(); trees.userData.trees = true; g.add(trees);
    if (h.terrain === 'forest' || h.regrow != null) for (let i = 0; i < 4; i++) {
      const t = new THREE.Group(), s = .7 + rnd() * .5;
      t.add(cyl(.05, .07, .3, M.wood, 0, .15, 0, 5));
      for (let j = 0; j < 2; j++) t.add(cone(.28 - j * .07, .5, M.leaf, 0, .45 + j * .28, 0, 6, 0));
      t.scale.setScalar(s); t.position.set((rnd() - .5) * 1.1, 0, (rnd() - .5) * 1.0); trees.add(shadowed(t));
    }
    if (h.terrain === 'rock') for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(.18 + rnd() * .2), M.stone);
      r.position.set((rnd() - .5) * 1.0, .12, (rnd() - .5) * .9); r.rotation.set(rnd() * 3, rnd() * 3, 0); r.scale.y = .7; g.add(shadowed(r));
    }
    if (h.terrain === 'meadow') for (let i = 0; i < 22; i++) {
      const b = new THREE.Mesh(new THREE.ConeGeometry(.045, .3, 3), M.blade); b.geometry = b.geometry.clone().translate(0, .15, 0);
      b.position.set((rnd() - .5) * 1.4, 0, (rnd() - .5) * 1.3); g.add(b); b.userData.sway = rnd() * 6; b.userData.hd = Math.hypot(p.x + b.position.x, p.z + b.position.z);
    }
    if (h.terrain !== 'forest') trees.visible = false;
    g.userData.hd = Math.hypot(p.x, p.z);
    props[key(h.q, h.r)] = g;
  });
  buildProps(state.hexes);
  const hallFlag = makeFlag(); hallFlag.position.set(0, 1.5, 0); hallFlag.scale.setScalar(1.3);
  const hallM = makeHall(); hallM.add(hallFlag); const hp = hexPos(0, 0); hallM.position.set(hp.x, TOP, hp.z); scene.add(hallM);
  // foundation stone shows the next level's cost
  const found = textPlane(640, 240, 4.3, 1.6125, (g, w, h, s) => {
    g.clearRect(0, 0, w, h); // cut into the plinth: a sunk panel with a lit lower lip, no plate
    g.fillStyle = 'rgba(91,70,50,.16)'; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 14); g.fill();
    g.strokeStyle = 'rgba(70,50,34,.7)'; g.lineWidth = 5; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 14); g.stroke();
    g.strokeStyle = 'rgba(255,248,230,.75)'; g.lineWidth = 3; g.beginPath(); g.roundRect(14, 15, w - 20, h - 20, 14); g.stroke();
    const nl = s.hall.level + 1;
    if (nl > 3) { engrave(g, 'HALL III', w / 2, h / 2, 110); return; }
    engrave(g, 'HALL ' + ['', 'I', 'II', 'III'][nl], w / 2, 66, 96);
    const c = HALL[nl].cost, ok = costOk(s, c);
    engrave(g, `${c.timber}t ${c.stone}s ${c.grain}g`, w / 2, 168, 92, FONT_NUM);
    if (ok) { g.fillStyle = 'rgba(126,139,94,.55)'; g.fillRect(40, 214, w - 80, 6); }
  });
  Object.assign(found.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  found.receiveShadow = false; found.renderOrder = 2;
  found.rotation.x = -Math.PI / 2; found.position.set(0, .014, 8.2); scene.add(found); let foundSig = '';

  // charter: three relief panels sealed in the south rim below the drums (carved "Hall II"); at Hall L2 they grind out.
  // Tapping one glows it ochre and a chisel cuts its word along the rim band; the others sink. A Reform planes the old word first.
  const KINDS = ['granary', 'timberwright', 'mason', 'smith'], PANEL = { x: [-3.54, -1.18, 1.18, 3.54], z: 12.0, w: 2.2, d: 1.1 }, BAND = { z: 13.22, w: 9.4, d: .8 };
  const PNAME = { granary: 'SHEAF', timberwright: 'LOG', mason: 'BLOCK', smith: 'ANVIL' };
  const relief = (g, kind, cx, cy, s, tone) => { // low relief: shadow cut below-right, lit edge above-left
    const shape = (dx, dy, fill) => { g.save(); g.translate(cx + dx, cy + dy); g.fillStyle = fill; g.strokeStyle = fill; g.lineJoin = 'round'; g.lineCap = 'round';
      if (kind === 'granary') { g.lineWidth = s * .07; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * s * .02, s * .36); g.quadraticCurveTo(i * s * .1, 0, i * s * .17, -s * .42); g.stroke(); g.beginPath(); g.ellipse(i * s * .17, -s * .46, s * .035, s * .08, i * .15, 0, 7); g.fill(); }
        g.fillRect(-s * .22, s * .06, s * .44, s * .09); }
      else if (kind === 'timberwright') { for (const [x, y] of [[-.22, .16], [.22, .16], [0, -.16]]) { g.beginPath(); g.ellipse(x * s, y * s, s * .22, s * .22, 0, 0, 7); g.fill(); } }
      else if (kind === 'smith') { g.beginPath(); g.moveTo(-s * .42, -s * .14); g.lineTo(s * .3, -s * .14); g.quadraticCurveTo(s * .46, -s * .12, s * .5, -s * .02); g.lineTo(s * .26, 0); g.lineTo(s * .16, s * .1); g.lineTo(s * .2, s * .3); g.lineTo(s * .3, s * .38); g.lineTo(-s * .3, s * .38); g.lineTo(-s * .2, s * .3); g.lineTo(-s * .16, s * .1); g.lineTo(-s * .3, 0); g.lineTo(-s * .42, -s * .14); g.closePath(); g.fill(); }
      else { g.beginPath(); g.moveTo(-s * .4, s * .05); g.lineTo(0, -s * .17); g.lineTo(s * .4, s * .05); g.lineTo(s * .4, s * .3); g.lineTo(0, s * .5); g.lineTo(-s * .4, s * .3); g.closePath(); g.fill(); }
      g.restore(); };
    shape(s * .035, s * .035, `rgba(60,44,30,${tone * .55})`); shape(-s * .02, -s * .02, 'rgba(255,248,230,.65)'); shape(0, 0, tone > .8 ? '#d8c595' : '#c9b98f');
    g.save(); g.translate(cx, cy); g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 3;
    if (kind === 'timberwright') for (const [x, y] of [[-.22, .16], [.22, .16], [0, -.16]]) { g.beginPath(); g.ellipse(x * s, y * s, s * .13, s * .13, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x * s, y * s, s * .06, s * .06, 0, 0, 7); g.stroke(); }
    if (kind === 'mason') { g.beginPath(); g.moveTo(-s * .4, s * .05); g.lineTo(0, s * .27); g.lineTo(s * .4, s * .05); g.moveTo(0, s * .27); g.lineTo(0, s * .5); g.stroke(); }
    g.restore(); };
  let smithOpen = false; const sealedWhy = () => smithOpen ? 'HALL II' : 'MINE';
  const panels = {}, recessMat = new THREE.MeshStandardMaterial({ color: '#5a4630', roughness: 1 });
  KINDS.forEach((k, i) => {
    const grp = new THREE.Group(); grp.position.set(PANEL.x[i], 0, PANEL.z); scene.add(grp);
    const rec = box(PANEL.w + .16, .02, PANEL.d + .14, recessMat, 0, .004, 0); rec.receiveShadow = true; grp.add(rec);
    const slabG = new THREE.Group(); grp.add(slabG);
    const sl = bevBox(PANEL.w, .34, PANEL.d, .05, M.limeBox); sl.position.y = -.17; slabG.add(sl);
    const face = textPlane(576, 230, PANEL.w - .1, PANEL.d - .1, (g, w, h, phase) => {
      const glow = phase === 'glow', dim = phase === 'sunk';
      g.fillStyle = glow ? '#e1bb70' : dim ? '#b6a98c' : '#d6c8a6'; g.fillRect(0, 0, w, h);
      g.strokeStyle = glow ? 'rgba(120,80,20,.7)' : 'rgba(91,70,50,.55)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
      const sealed = phase === 'sealed';
      
      const word = PNAME[k]; let f = 150; if (sealed) g.globalAlpha = .5; const cx0 = w / 2; g.font = `${f}px ${FONT_CARVED}`; while (g.measureText(word).width > 520 && f > 30) { f -= 4; g.font = `${f}px ${FONT_CARVED}`; }
      engrave(g, word, cx0, h / 2 + 6, f); g.globalAlpha = 1;
    });
    face.rotation.x = -Math.PI / 2; face.position.y = .004; face.material.emissive = new THREE.Color(PAL.ochre); face.material.emissiveIntensity = 0; slabG.add(face);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(PANEL.w + .3, 1.1, PANEL.d + .5), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .35; hit.userData.kind = k; grp.add(hit);
    shadowed(grp); face.castShadow = false;
    panels[k] = { grp, slabG, face, hit, phase: '', y: 0, tilt: 0, t0: -9, glowK: 0 }; face.userData.redraw('sealed'); panels[k].phase = 'sealed';
  });
  const band = textPlane(2048, Math.round(2048 * BAND.d / BAND.w), BAND.w, BAND.d, (g, w, h, word, reveal) => {
    g.fillStyle = '#d3c4a3'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    { const r = h * .2; g.fillStyle = 'rgba(80,60,40,.26)'; g.beginPath(); g.roundRect(26, 20, w - 52, h - 40, r); g.fill(); // a sunk groove with a lit lower lip
      g.strokeStyle = 'rgba(60,44,30,.85)'; g.lineWidth = 7; g.beginPath(); g.roundRect(26, 20, w - 52, h - 40, r); g.stroke();
      g.strokeStyle = 'rgba(255,248,230,.85)'; g.lineWidth = 4; g.beginPath(); g.roundRect(30, 27, w - 52, h - 40, r); g.stroke(); }
    if (!word || reveal <= 0) return;
    let f = h * .62; const sp = f * .22, ch = [...word], wd = ch.map(c => { g.font = `${f}px ${FONT_CARVED}`; return g.measureText(c).width + sp; }), tot = wd.reduce((a, b) => a + b, 0) - sp;
    g.save(); g.beginPath(); g.rect(0, 0, w / 2 - tot / 2 + tot * reveal, h); g.clip();
    let x = w / 2 - tot / 2; ch.forEach((c, i) => { g.textAlign = 'left'; g.font = `${f}px ${FONT_CARVED}`; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,248,230,.8)'; g.fillText(c, x + f * .04, h / 2 + f * .07); g.fillStyle = 'rgba(70,50,34,.95)'; g.fillText(c, x, h / 2 + f * .03); g.fillStyle = 'rgba(30,20,12,.55)'; g.fillText(c, x - f * .012, h / 2 + f * .012); x += wd[i]; });
    g.restore();
  });
  band.rotation.x = -Math.PI / 2; band.position.set(0, .012, BAND.z); scene.add(band); band.userData.redraw('', 0);
  const bandExtent = word => { const c = document.createElement('canvas').getContext('2d'), f = Math.round(2048 * BAND.d / BAND.w) * .62; c.font = `${f}px ${FONT_CARVED}`;
    return [...word].reduce((a, ch) => a + c.measureText(ch).width + f * .22, -f * .22) / 2048 * BAND.w; };
  const chisel = new THREE.Group(); chisel.add(cyl(.03, .03, .42, M.stone, 0, .21, 0, 5), cyl(.06, .06, .24, M.wood, 0, .5, 0, 5), box(.16, .12, .12, M.wood, 0, .68, 0)); chisel.visible = false; scene.add(shadowed(chisel));
  let bandSig = '', lastTick = -1, panelsOpen = false, panelsT = -9, panelTapT = -9, panelTapK = '';

  // refinery: its own hex (reserved), 1.5x the Hall's height. Three builds, one per charter. Units are carried out by villagers to a fourth rim drum.
  const sitePos = hexPos(SITE.q, SITE.r), HALL_H = 1.5, RF_H = HALL_H * 1.5;
  const pad = new THREE.Group(); pad.position.set(sitePos.x, TOP, sitePos.z); scene.add(pad);
  pad.add(cyl(.84, .9, .12, M.limeBox, 0, .06, 0, 6), cyl(.7, .7, .03, M.stone, 0, .13, 0, 6)); pad.children.forEach(c => { c.rotation.y = Math.PI / 6; }); shadowed(pad);
  const padLabel = stoneLabel(3.4, 1.0); padLabel.rotation.x = -Math.PI / 2; padLabel.position.set(sitePos.x, TOP + .16, sitePos.z + .66); padLabel.userData.redraw('REFINERY'); let padTxt = 'REFINERY'; scene.add(padLabel);
  const beam = (a, b, r, m) => { const d = new THREE.Vector3().subVectors(b, a), c = cyl(r, r, d.length(), m, 0, 0, 0, 5); c.position.copy(a).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return c; };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clay = mat('#a9683d');
  const rfs = {}; // refinery per charter, each a group at height RF_H
  { const g = new THREE.Group(); // bake-oven: domed oven, tall chimney with smoke
    g.add(box(1.15, .5, 1.0, M.wall, 0, .37, 0)); const dome = new THREE.Mesh(new THREE.SphereGeometry(.62, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), clay); dome.position.set(0, .62, 0); dome.scale.y = .85; g.add(dome);
    g.add(box(.38, .34, .06, M.dark, 0, .42, .52), cyl(.19, .15, 1.45, M.stone, .0, 1.5, -.1, 8), cyl(.23, .23, .1, M.ochre, 0, 2.2, -.1, 8), box(.9, .06, .5, M.wood, .2, .95, .75));
    const smoke = []; for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(.17, 8, 6), new THREE.MeshStandardMaterial({ color: '#e9e2d2', transparent: true, roughness: 1, depthWrite: false })); p.userData.ph = i / 6; g.add(p); smoke.push(p); }
    const ch2 = new THREE.Group(); ch2.add(cyl(.15, .12, 1.1, M.stone, .42, 1.35, .3, 8), cyl(.19, .19, .08, M.ochre, .42, 1.93, .3, 8)); ch2.visible = false; g.add(ch2);
    g.userData = { smoke, ch2, top: V3(0, 2.25, -.1) }; rfs.granary = shadowed(g); smoke.forEach(p => { p.castShadow = false; }); }
  { const g = new THREE.Group(); // saw-pit: two A-frames over a pit, a log on trestles, a pit saw that rises and falls
    for (const z of [-.42, .42]) { g.add(beam(V3(-.7, .1, z), V3(0, RF_H - .03, z), .06, M.wood), beam(V3(.7, .1, z), V3(0, RF_H - .03, z), .06, M.wood), beam(V3(-.38, .98, z), V3(.38, .98, z), .05, M.wood)); }
    g.add(beam(V3(0, RF_H, -.5), V3(0, RF_H, .5), .06, M.wood), box(1.5, .1, .5, M.dark, 0, .06, 0));
    const lg = cyl(.17, .17, 1.35, M.wood, 0, .42, 0, 8); lg.rotation.z = Math.PI / 2; g.add(lg, box(.14, .34, .5, M.wood, -.5, .22, 0), box(.14, .34, .5, M.wood, .5, .22, 0));
    const saw = new THREE.Group(); saw.add(box(.04, .9, .03, M.pale, 0, -.05, 0), box(.1, .08, .1, M.dark, 0, .44, 0), cyl(.015, .015, .75, M.dark, 0, .85, 0, 4)); saw.position.set(.0, 1.1, 0); g.add(saw);
    for (let i = 0; i < 4; i++) { const p = cyl(.08, .08, .5, M.wood, .95, .08 + (i > 1 ? .15 : 0), -.45 + (i % 2) * .22 + (i > 1 ? .11 : 0), 6); p.rotation.x = Math.PI / 2; g.add(p); }
    g.userData = { saw }; rfs.timberwright = shadowed(g); }
  { const g = new THREE.Group(); // mason's derrick: mast, swinging boom and a hanging block
    g.add(box(1.2, .22, 1.0, M.stone, 0, .11, 0), cyl(.09, .13, RF_H - .1, M.wood, -.25, (RF_H - .1) / 2 + .2, 0, 6), box(.5, .3, .4, M.wall, .4, .37, .2), box(.34, .22, .3, M.wall, .45, .63, .2), box(.4, .2, .3, M.stone, .35, .3, -.3));
    const boom = new THREE.Group(); boom.position.set(-.25, RF_H - .15, 0); boom.add(beam(V3(0, 0, 0), V3(1.1, .2, 0), .05, M.wood), beam(V3(0, -.55, 0), V3(1.0, .2, 0), .02, M.dark)); 
    const rope = new THREE.Group(); rope.position.set(1.05, .2, 0); rope.add(cyl(.012, .012, 1, M.dark, 0, -.5, 0, 4)); const blk = box(.3, .2, .26, M.wall, 0, -1, 0); rope.add(blk); boom.add(rope); g.add(boom);
    g.userData = { boom, rope, blk }; rfs.mason = shadowed(g); }
  { const g = new THREE.Group(); // smith's forge: a stone hearth with glowing coals, a tall flue, an anvil on a stump and a working bellows
    const coal = new THREE.MeshStandardMaterial({ color: '#d9622b', emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: 1.1, roughness: .6 });
    g.add(box(1.15, .5, 1.0, M.stone, 0, .25, 0), box(.9, .06, .7, coal, 0, .53, .02), box(1.0, .07, .8, M.dark, 0, .5, 0), cyl(.19, .15, 1.45, M.stone, 0, 1.5, -.3, 8), cyl(.23, .23, .1, M.ochre, 0, 2.2, -.3, 8), box(.8, .8, .1, M.stone, 0, .9, -.38));
    const stump = cyl(.17, .2, .36, M.wood, .9, .18, .25, 7), an = new THREE.Group(); an.add(box(.46, .1, .2, M.dark, 0, 0, 0), box(.2, .12, .16, M.dark, 0, -.1, 0), box(.1, .06, .1, M.dark, .27, .02, 0)); an.position.set(.9, .46, .25); g.add(stump, an);
    const bel = new THREE.Group(); bel.position.set(-.78, .45, .15); bel.add(box(.4, .22, .3, M.wood, 0, 0, 0)); const nz = box(.5, .05, .05, M.dark, -.42, 0, 0); bel.add(nz); const hd = box(.05, .05, .3, M.wood, .3, .18, 0); bel.add(hd); g.add(bel);
    const smoke = []; for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(.17, 8, 6), new THREE.MeshStandardMaterial({ color: '#8d8a83', transparent: true, roughness: 1, depthWrite: false })); p.userData.ph = i / 6; g.add(p); smoke.push(p); }
    g.userData = { smoke, coal, bel, top: V3(0, 2.25, -.3) }; rfs.smith = shadowed(g); smoke.forEach(p => { p.castShadow = false; }); }
  const rfRoot = new THREE.Group(); rfRoot.position.set(sitePos.x, TOP + .12, sitePos.z); scene.add(rfRoot);
  for (const k in rfs) { rfs[k].visible = false; rfs[k].scale.set(1.5, 1.4, 1.5); rfRoot.add(rfs[k]); } rfRoot.visible = false; rfRoot.scale.setScalar(.001);
  let rfOn = false, rfT = -9, rfKick = -9, rfWork = 0, rfShownKind = null, rfCur = null, lastMade = -1, delivered = 0;
  const carriers = [], carrierPath = [V3(sitePos.x, 0, sitePos.z + .5), V3(-2.9, 0, 5.9), V3(-2.9, 0, 8.8), V3(3.3, 0, 8.8)];
  const pathLen = carrierPath.slice(1).map((p, i) => p.distanceTo(carrierPath[i])), pathTot = pathLen.reduce((a, b) => a + b, 0);
  const groundY = z => TOP * (1 - Math.min(1, Math.max(0, (z - 5.4) / .8)));
  // dry-stone wall: built at unit apothem, scaled out one ring per Hall level
  const wall = new THREE.Group(), WR = 2 / SQ3;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, b = box(WR * 0.96, .16, .13, M.wall, Math.cos(a), TOP + .08, Math.sin(a)); b.rotation.y = -a + Math.PI / 2; wall.add(shadowed(b)); }
  wall.position.set(hp.x, 0, hp.z); scene.add(wall); let wallR = SQ3 + .87, wallFrom = wallR, wallTo = wallR, wallT = 1;
  wall.scale.set(wallR, 1, wallR);

  // ---- P2 M2: forecourt, two culture plinths, waystation, carts and chalk routes ----
  const saltParts = [];
  const FC = { z0: -7.05, z1: -8.0 }, CULT_S = 1.75, CULT = { river: { x: -3.45, z: -10.75, r: 1.25 * CULT_S }, hills: { x: 3.45, z: -10.75, r: 1.25 * CULT_S }, salt: { x: 0, z: -14.6, r: 1.25 * CULT_S } }, ORIGIN = V3(0, 0, -.85), DEPOT = { x: 0, z: -7.4 };
  { const w = PW - .5, d = FC.z0 - FC.z1, cz = (FC.z0 + FC.z1) / 2;
    const c = bevBox(w, PLINTH.cap, d, .09, capMat); c.position.set(0, -PLINTH.cap / 2, cz); scene.add(c);
    let y0 = -PLINTH.cap; strataH.forEach((h, i) => { const l = bevBox(w - .06 * (i % 2), h, d + .15 - (i % 2) * .06, .05, strataMats[i]); l.position.set(0, y0 - h / 2, cz - .07); scene.add(l); y0 -= h; });
    for (const k in CULT) { const C = CULT[k], cp = new THREE.Group(); cp.position.set(C.x, 0, C.z); scene.add(cp); if (k === 'salt') saltParts.push(cp);
      const cc = new THREE.Mesh(new THREE.CylinderGeometry(C.r + .08, C.r + .08, PLINTH.cap, 28), capMat); cc.position.y = -PLINTH.cap / 2; cc.castShadow = cc.receiveShadow = true; cp.add(cc);
      let yy2 = -PLINTH.cap; strataH.forEach((h, i) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(C.r - (i % 2) * .05, C.r - (i % 2) * .05, h, 28), strataMats[i]); l.position.y = yy2 - h / 2; l.castShadow = l.receiveShadow = true; cp.add(l); yy2 -= h; }); }
    // plank bridges across the sand gap
    for (const k in CULT) { const pl = box(1.6, .14, Math.abs(FC.z1 - (CULT[k].z + CULT[k].r)) + .3, M.wood, CULT[k].x, -.07, (FC.z1 + CULT[k].z + CULT[k].r) / 2); scene.add(shadowed(pl)); if (k === 'salt') saltParts.push(pl); } }
  const cultureViews = {};
  const mkReed = (g, x, z) => { for (let i = 0; i < 3; i++) g.add(cyl(.015, .02, .5 + i * .1, M.blade, x + i * .05, .25, z + i * .04, 4)); };
  function makeCulture(k) {
    const g = new THREE.Group(), C = CULT[k]; g.position.set(C.x, 0, C.z); g.scale.setScalar(CULT_S);
    if (k === 'river') { const water = new THREE.Mesh(new THREE.BoxGeometry(2.0, .06, .4), new THREE.MeshStandardMaterial({ color: '#5f7480', roughness: .25, metalness: .1 })); water.position.set(0, .03, -.02); g.add(water);
      for (const [x, z, s2] of [[-.7, -.35, 1], [.25, -.5, .85], [.8, -.25, .95]]) { const h = new THREE.Group(); h.position.set(x, 0, z); h.scale.setScalar(s2); h.add(cyl(.28, .3, .3, M.wall, 0, .15, 0, 8), cone(.4, .36, M.thatch, 0, .47, 0, 8, 0), box(.1, .18, .03, M.wood, 0, .1, .29)); g.add(h); }
      mkReed(g, -1.0, .2); mkReed(g, .95, .22); g.userData.water = water; }
    else if (k === 'salt') { g.add(cyl(1.25, 1.3, .05, SALT_WHITE, 0, .025, 0, 8));
      for (const [x, z, sc] of [[.92, .12, .62], [-.05, -.78, .7]]) { const t = makeTent(sc); t.position.set(x, .05, z); t.rotation.y = x * 2; g.add(t); }
      const bl = makeSaltBlocks(4); bl.position.set(-.75, .05, .5); g.add(bl); const bl2 = makeSaltBlocks(3); bl2.position.set(.55, .05, .55); bl2.scale.setScalar(.8); bl2.rotation.y = .5; g.add(bl2); }
    else { for (const [x, z, s2] of [[-.55, -.15, 1.1], [.35, .1, .8], [.75, -.4, .95]]) { const m2 = new THREE.Mesh(new THREE.ConeGeometry(.55 * s2, .9 * s2, 5), M.stone); m2.position.set(x, .45 * s2, z); m2.rotation.y = x; g.add(m2); }
      g.add(cyl(.2, .26, .9, M.wall, .1, .5, -.5, 8), cone(.27, .3, M.ochre, .1, 1.1, -.5, 8, 0), box(.5, .12, .4, M.wall, -.9, .06, .45), box(.3, .1, .3, M.stone, -.55, .05, .55)); }
    const fl = makeFlag(); fl.position.set(k === 'river' ? 1.05 : -1.0, 0, -.5); fl.scale.setScalar(1.4); g.add(fl); g.userData.flag = fl;
    const v = makeVillager(); v.position.set(k === 'river' ? -.25 : .25, 0, -.35); g.add(v); g.userData.v = v;
    const lab = stoneLabel(2.8, .8); lab.rotation.x = -Math.PI / 2; lab.position.set(0, .016, .8); lab.userData.redraw(CULTURES[k].label); g.userData.lab = lab; g.add(lab);
    const plab = inlay(1.0, .5, .08); plab.position.set((k === 'river' ? -1 : 1) * 1.18, .02, .3); plab.traverse(o => { o.receiveShadow = false; }); plab.userData.redraw('PRICE 100%'); plab.visible = false; g.userData.plab = plab; g.add(plab);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(C.r + .3, C.r + .3, 2.6, 10), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1.2; hit.userData.culture = k; g.add(hit);
    scene.add(shadowed(g)); cultureViews[k] = { g, hit }; return g;
  }
  Object.keys(CULT).forEach(makeCulture);
  // waystation pad on the forecourt: tap to add a cart (max 3), sheds appear as carts are added
  const wsLabel = textPlane(768, 256, 3.6, 1.2, (g, w, h, st) => { g.fillStyle = '#d3c4a3'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    engrave(g, 'WAYSTATION', w / 2, 76, 112); const txt = st.full ? 'CARTS ' + st.n + ' OF ' + st.max : WAYSTATION.timber + ' timber  ' + WAYSTATION.stone + ' stone';
    g.font = `700 100px ${FONT_NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = st.ok ? '#4d5a33' : PAL.loam; g.fillText(txt, w / 2, 184, w - 40); });
  wsLabel.rotation.x = -1.2; wsLabel.scale.setScalar(1.12); wsLabel.position.set(DEPOT.x, .42, DEPOT.z - .1); scene.add(wsLabel); let wsSig = '', wsDx = 0;
  const wsHit = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 2.0), new THREE.MeshBasicMaterial({ visible: false })); wsHit.position.set(DEPOT.x, .5, DEPOT.z - .1); wsHit.userData.waystation = true; scene.add(wsHit);
  const sheds = [-1, 1].map(sx => { const g = new THREE.Group(); g.position.set(sx * 3.5, 0, -7.45);
    g.add(box(.9, .1, .7, M.stone, 0, .05, 0), box(.1, .6, .1, M.wood, -.38, .4, -.28), box(.1, .6, .1, M.wood, .38, .4, -.28), box(.1, .6, .1, M.wood, -.38, .4, .28), box(.1, .6, .1, M.wood, .38, .4, .28), cone(.75, .32, M.thatch, 0, .86, 0, 4, Math.PI / 4));
    g.visible = false; scene.add(shadowed(g)); return { g, t0: -9 }; });
  // chalk routes: a dashed ribbon per culture, revealed along its length when a cart is sent
  const dashCv = document.createElement('canvas'); dashCv.width = 64; dashCv.height = 8; { const g = dashCv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 8); g.fillStyle = '#fff'; g.fillRect(4, 0, 38, 8); }
  const dashTex = new THREE.CanvasTexture(dashCv); dashTex.wrapS = THREE.RepeatWrapping;
  const routeY = z => z > -5.5 ? TOP : Math.max(0, TOP * (1 - (-5.5 - z) / .9));
  const routes = {};
  for (const k in CULT) { const C = CULT[k], pts = [[0, -.85], [C.x * .5, -3.6], [C.x, -7.2], [C.x, FC.z1 + .1]].map(([x, z]) => V3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), N = 64, pos = [], uv = [], idx = []; let len = 0, prev = null; const smp = [];
    for (let i = 0; i <= N; i++) { const p = curve.getPoint(i / N); p.y = routeY(p.z); if (prev) len += p.distanceTo(prev); prev = p; smp.push({ p, len }); }
    smp.forEach(({ p, len: L }, i) => { const a = smp[Math.max(0, i - 1)].p, b = smp[Math.min(N, i + 1)].p, dx = b.x - a.x, dz = b.z - a.z, m = Math.hypot(dx, dz) || 1, nx = -dz / m * .09, nz = dx / m * .09;
      pos.push(p.x + nx, p.y + .03, p.z + nz, p.x - nx, p.y + .03, p.z - nz); uv.push(L / .45, 0, L / .45, 1); if (i < N) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#f5efdc', alphaMap: dashTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: false }));
    m.renderOrder = 3; m.geometry.setDrawRange(0, 0); scene.add(m);
    const lens = smp.map(x => x.len); routes[k] = { m, curve, lens, total: len, N, k0: 0, used: false, seen: false, t0: -9 }; }
  const routePoint = (k, f) => { const R = routes[k], d = f * R.total; let i = 0; while (i < R.N - 1 && R.lens[i + 1] < d) i++;
    const a = R.lens[i], b = R.lens[i + 1], u = (d - a) / ((b - a) || 1), p = R.curve.getPoint((i + u) / R.N); p.y = routeY(p.z); return p; };

  // ---- P2 M6: cart ruts in the far sand (deepen with trips) and dust-sheeted plinths (tiles to come) ----
  const rutMat = new THREE.MeshBasicMaterial({ color: '#3a2b1c', transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
  const rutMeshes = {};
  for (const k in CULT) { const C = CULT[k], R = routes[k], line = [];  // the cart road: the chalk line itself, then straight on over the plank bridge to the plinth
    for (let i = 0; i <= 56; i++) { const p = R.curve.getPoint(i / 56); line.push(V3(p.x, routeY(p.z), p.z)); }
    const zEnd = C.z + C.r * .86; for (let z = line[line.length - 1].z - .3; z > zEnd; z -= .3) line.push(V3(C.x, 0, z)); line.push(V3(C.x, 0, zEnd));
    const mk = () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), rutMat.clone()); m.renderOrder = 1; m.visible = false; scene.add(m); return m; };
    rutMeshes[k] = { line, a: mk(), b: mk(), w: -1 }; }
  const buildRut = (R, trips) => { const k = Math.min(1, trips / 12), w = .05 + k * .08, off = .57, n = R.line.length;
    for (const m of [R.a, R.b]) { const sgn = m === R.a ? -1 : 1, pos = [], idx = [];
      for (let i = 0; i < n; i++) { const p = R.line[i], a = R.line[Math.max(0, i - 1)], b = R.line[Math.min(n - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, cx = p.x + nx * off * sgn, cz = p.z + nz * off * sgn, y = p.y + .016;
        pos.push(cx + nx * w, y, cz + nz * w, cx - nx * w, y, cz - nz * w); if (i < n - 1) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } }
      m.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); m.geometry = g; m.material.opacity = .38 + k * .45; m.visible = trips > 0; } };
  const sheetMat = new THREE.MeshStandardMaterial({ color: '#d8cfb8', roughness: 1, flatShading: true, vertexColors: true, side: THREE.DoubleSide });
  [[-8, -17, 1.9], [7.5, -20, 1.7], [-3, -25, 1.8], [12, -27, 1.9], [-12, -29, 1.7]].forEach(([x, z, r], i) => { const g = new THREE.Group(); g.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r, PH, 18), capMat); base.position.y = -PH / 2; g.add(base);
    const sh = makeSheet(r * 1.05, 1.7 + (i % 2) * .4, sheetMat, i * 1.7); sh.position.y = .02; g.add(sh);
    g.rotation.y = i * 1.3 + .4; scene.add(shadowed(g)); });
  // carts: pushed by a villager, loaded cargo shown on the bed
  const CART_S = 1.9, cartViews = [], park = i => V3(-.95 + .95 * i, TOP, -.85);
  const CM = { bed: M.wood.clone(), trim: M.wood.clone(), wheel: M.dark.clone(), orn: M.ochre.clone() };
  function makeCart() {
    const g = new THREE.Group(), bed = new THREE.Group(); g.add(bed);
    bed.add(box(.5, .06, .7, CM.bed, 0, .2, 0), box(.5, .12, .04, CM.trim, 0, .28, .33), box(.5, .12, .04, CM.trim, 0, .28, -.33), box(.04, .12, .7, CM.trim, .23, .28, 0), box(.04, .12, .7, CM.trim, -.23, .28, 0));
    const orn = new THREE.Group(); orn.visible = false; orn.add(cyl(.02, .02, .55, CM.trim, 0, .6, -.33, 5)); { const d = cyl(.12, .12, .03, CM.orn, 0, .9, -.33, 14); d.rotation.x = Math.PI / 2; orn.add(d); } bed.add(orn);
    for (const sx of [-1, 1]) { const w = cyl(.17, .17, .05, CM.wheel, sx * .3, .17, 0, 10); w.rotation.z = Math.PI / 2; bed.add(w); w.userData.wheel = true; }
    const load = new THREE.Mesh(new THREE.BoxGeometry(.4, .22, .56), M.thatch); load.position.y = .38; bed.add(load);
    bed.add(cyl(.02, .02, .8, M.wood, 0, .22, .7, 5)); bed.children[bed.children.length - 1].rotation.x = Math.PI / 2;
    const v = makeVillager(); v.scale.setScalar(1.7); scene.add(v); v.visible = false; g.scale.setScalar(CART_S); shadowed(g); scene.add(g);
    return { g, bed, load, orn, v, ph: 'idle', cargo: null, t0: -9, face: 0, prev: null, wheel: 0 };
  }
  const oreMat = mat('#6f604c', .8), cargoMat = c => c === 'ore' ? oreMat : c === 'timber' ? M.wood : c === 'stone' ? M.stone : c === 'goods' ? M.limeBox : M.thatch;
  const cargoG = new THREE.Group(); scene.add(cargoG);
  // visit view: four cargo stacks on the forecourt, each a little pile under a carved tag
  const STACK_AT = [[-.85, -6.7], [.85, -6.7], [-.85, -5.1], [.85, -5.1], [.6, -3.7]];
  function makePile(cargo, n) { const g = new THREE.Group(), m = cargoMat(cargo), c = Math.max(1, Math.min(6, Math.ceil(n / 1.6))); let i = 0;
    for (let l = 0; i < c; l++) for (let x = 0; x < 3 - l && i < c; x++, i++) { const b = box(.3, .22, .3, m, (x - (2 - l) / 2) * .32, .12 + l * .22, 0); b.rotation.y = (i % 3 - 1) * .08; g.add(b); }
    return shadowed(g); }
  let cargoCid = null, stackFx = null;
  function showCargo(cid, list, t) {
    const same = cid === cargoCid; cargoCid = cid; cargoG.clear(); if (!cid) return; const C = CULT[cid];
    list.forEach((o, i) => { const [dx, z0] = STACK_AT[i], z = z0 + (C.z + 10.75), g = new THREE.Group(); g.position.set(C.x + dx, routeY(z), z);
      const pile = makePile(o.cargo, o.n); g.add(pile);
      const tag = makeTablet(1.75, .86); tag.position.set(0, .2, .78); tag.rotation.x = .5; tag.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.depthTest = false; o.renderOrder = o.renderOrder >= 2 ? 7 : 6; } }); tag.userData.redraw({ tone: o.afford ? 'ok' : 'dim', lines: o.lines }); g.add(shadowed(tag)); tag.userData.face.castShadow = false;
      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1, 1.9), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(0, .4, .35); g.add(hit);
      g.userData = { t0: same ? t - 9 : t + i * .07, opt: o, hit, pile }; cargoG.add(g); });
  }
  // a tap on a stack: it lifts (blocks hop, a few fly off toward the cart yard) or, if it can't ship, shakes
  function stackTap(cargo, ok, t) { stackFx = { cargo, ok, t0: t };
    const g = cargoG.children.find(c => c.userData.opt.cargo === cargo); if (!g || !ok) return;
    for (let n = 0; n < 3; n++) { const fm = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .3), cargoMat(cargo)); scene.add(shadowed(fm));
      fliers.push({ m: fm, from: g.position.clone().setY(g.position.y + .5), to: V3(g.position.x + (n - 1) * .25, TOP, g.position.z + 3.4), t0: t + .28 + n * .1, goods: false }); } }
  // tap toast: a limestone tablet that rises out of the floor, holds, then sinks back
  const toast = makeTablet(3.0, .9, true); toast.visible = false; scene.add(toast);
  let toastT = -99, toastScreen = false, toastW = V3(0, 0, 0), toastA = V3(0, 0, 0), toastS = 1, toastTilt = .55;
  const setToastAnchor = (x, y, z, sc, tilt) => { toastA.set(x, y, z); toastS = sc; toastTilt = tilt; };
  // carved rim arrow: a slab at the screen's lower edge in visit view, glides home when tapped
  const arrow = new THREE.Group(), arrowSlab = bevBox(1.3, .16, 1, .04, M.limeBox), arrowFace = textPlane(512, 394, 1.2, .92, (g, w, h) => { g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(80,60,40,.35)'; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 40); g.fill(); g.strokeStyle = 'rgba(60,44,30,.9)'; g.lineWidth = 6; g.stroke();
    const sh = (dx, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(w / 2 - 60 + dx, 70); g.lineTo(w / 2 + 60 + dx, 70); g.lineTo(w / 2 + 60 + dx, 170); g.lineTo(w / 2 + 130 + dx, 170); g.lineTo(w / 2 + dx, 290); g.lineTo(w / 2 - 130 + dx, 170); g.lineTo(w / 2 - 60 + dx, 170); g.closePath(); g.fill(); };
    sh(5, 'rgba(255,248,230,.8)'); sh(0, 'rgba(70,50,34,.92)'); engrave(g, 'HOME', w / 2, 345, 84); });
  arrowFace.userData.redraw(); arrowFace.rotation.x = -Math.PI / 2; arrowFace.position.y = .1; arrowFace.material.transparent = true; arrowFace.renderOrder = 4;
  arrow.add(arrowSlab, arrowFace); shadowed(arrow); arrow.traverse(o => { if (o.isMesh && o.material.map === null) o.material = o.material.clone(); if (o.isMesh) { o.material.depthTest = false; o.renderOrder = 12; o.castShadow = false; } }); arrow.visible = false; scene.add(arrow);
  const arrowHit = new THREE.Mesh(new THREE.BoxGeometry(1.5, .6, 1.3), new THREE.MeshBasicMaterial({ visible: false })); arrowHit.position.y = .1; arrow.add(arrowHit);
  function setArrow(x, z, size, a, t) { arrow.visible = a > .01; if (!arrow.visible) return; const e = Math.max(.001, easeOutBack(Math.min(1, a)));
    arrow.position.set(x, .5, z + (1 - Math.min(1, a)) * 1.6 * size + Math.sin(t * 2.6) * .06 * size); arrow.scale.setScalar(size * e); }
  let cultureSelV = null, visitE = 0, visitK = null;
  const nowToast = t => { const age = t - toastT; toast.visible = age >= 0 && age < 2.3; if (!toast.visible) return;
    const rise = easeOutBack(Math.min(1, age / .3)), sink = age > 1.8 ? easeInOut((age - 1.8) / .5) : 0, f = Math.max(.001, rise * (1 - sink)), sc = toastScreen ? toastS : 1.15;
    toast.scale.setScalar(sc * f); toast.position.copy(toastScreen ? toastA : toastW); toast.position.y += (1 - Math.min(1, rise)) * -.3 * sc; toast.rotation.x = toastScreen ? toastTilt : .35; }
  function syncTrade(s, dt, t) {
    // culture life: flags wave, villagers shuffle, river glints
    for (const k in cultureViews) { const u = cultureViews[k].g.userData, ph = k === 'river' ? 0 : 1.7;
      u.flag.userData.cloth.rotation.y = Math.sin(t * 2.4 + ph) * .4; u.v.userData.tool.rotation.z = -.2 + Math.sin(t * 1.6 + ph) * .15; u.v.userData.body.rotation.x = Math.sin(t * 1.1 + ph) * .05; u.v.rotation.y = Math.sin(t * .5 + ph) * .7 + Math.PI * .6;
      u.v.position.y = Math.abs(Math.sin(t * 2.2 + ph)) * .02; if (u.water) u.water.material.color.setHSL(.55, .12, .42 + Math.sin(t * 2) * .03); }
    // waystation label and sheds
    const st = { n: s.carts.length, max: maxCarts(s), full: s.carts.length >= maxCarts(s), ok: canWaystation(s) }, sg = JSON.stringify(st); if (sg !== wsSig) { wsSig = sg; wsLabel.userData.redraw(st); }
    { const sc = 1.14 * (1 - .5 * visitE); wsLabel.scale.setScalar(sc * (1 - .12 * visitE)); wsLabel.position.x = DEPOT.x; wsLabel.position.z = DEPOT.z + .13 + .1 * visitE; camera.updateMatrixWorld(); wsLabel.updateMatrixWorld();
      const hw = 1.8 * sc, lim = .78, P = x => V3(x, .9, DEPOT.z).project(camera).x; let dx = 0; const edgeR = P(DEPOT.x + hw), edgeL = P(DEPOT.x - hw);
      if (edgeR > lim) dx = -(edgeR - lim) / Math.max(.01, edgeR - P(DEPOT.x + hw - 1));
      else if (edgeL < -lim) dx = (-lim - edgeL) / Math.max(.01, P(DEPOT.x - hw + 1) - edgeL);
      wsDx += (dx - wsDx) * Math.min(1, dt * 8); if (Math.abs(dx - wsDx) < .002) wsDx = dx;
      // in a visit it parks on the inner side of the forecourt, off the visited culture's road
      const tgt = visitK === 'river' ? CULT.river.x + 1.7 : visitK === 'hills' ? CULT.hills.x - 1.7 : DEPOT.x + wsDx; wsLabel.position.x = (DEPOT.x + wsDx) + (tgt - (DEPOT.x + wsDx)) * visitE; wsLabel.visible = !(visitK === 'salt' && visitE > .15); }
    { const on = s.cultures.some(c => c.id === 'salt'); for (const o of saltParts) o.visible = on; cultureViews.salt.g.visible = on; }
    sheds.forEach((sh, i) => { const on = s.carts.length > i + 1; if (on && !sh.g.visible) { sh.g.visible = true; sh.t0 = synced ? t : t - 9; if (synced) onEvent('build'); } sh.g.visible = on && visitE < .5;
      const a = Math.min(1, (t - sh.t0) / .9); sh.g.scale.set(1, Math.max(.001, easeOutBack(a)), 1); });
    // carts
    while (cartViews.length < s.carts.length) cartViews.push(makeCart());
    s.carts.forEach((c, i) => { const v = cartViews[i], pk = park(i); let f = 0, pos = pk.clone(), dir = V3(0, 0, -1), moving = false;
      if (c.ph !== v.ph) { // transitions: cargo lands at the culture, payment lands at the drums
        if (synced) { if (c.ph === 'out') { v.t0 = t; onEvent('cartgo'); const R = routes[c.to]; if (!R.used || R.k0 < .05) R.t0 = t; R.used = true; onEvent('crouch'); }
          if (v.ph === 'out' && c.ph === 'back') { const C = CULT[v.to]; floater('+' + v.qty + ' ' + (v.cargo === 'goods' ? 'GOODS' : v.cargo.toUpperCase()), V3(C.x, 2.2, C.z + .6), t); const fm = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .3), cargoMat(v.cargo)); scene.add(shadowed(fm)); fliers.push({ m: fm, from: v.v.position.clone().setY(1), to: V3(C.x, .6, C.z), t0: t, goods: false }); onEvent('land'); }
          if (v.ph === 'out' && c.ph === 'back') onEvent('coin');
          if (v.ph === 'back' && c.ph === 'idle') { const rs = v.pay.res, k = ['grain', 'timber', 'stone'].indexOf(rs); if (v.pay.n > 0) floater('+' + v.pay.n + ' ' + rs.toUpperCase(), V3(pk.x, 1.4, pk.z - .2), t, PAL.loam, true);
            for (let n = 0; n < Math.min(4, v.pay.n); n++) { const fm = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .3), cargoMat(rs)); scene.add(shadowed(fm)); fliers.push({ m: fm, from: pk.clone().setY(.9), to: drumWorld(k), t0: t + n * .12 }); } if (v.pay.n > 0) onEvent('gather', rs); } }
        v.ph = c.ph; }
      if (c.ph !== 'idle') { v.to = c.to; v.cargo = c.cargo; v.qty = c.qty; v.pay = c.pay; }
      if (c.ph === 'out' || c.ph === 'back') { const u = Math.min(1, c.t / cartT(s, c.to)), e = u * u * (3 - 2 * u), fr = c.ph === 'out' ? e : 1 - e, load = Math.min(1, (t - v.t0) / .5);
        pos = routePoint(c.to, fr); pos.y += 0; const a = routePoint(c.to, Math.max(0, fr - .01)), b = routePoint(c.to, Math.min(1, fr + .01)); dir = new THREE.Vector3().subVectors(c.ph === 'out' ? b : a, c.ph === 'out' ? a : b); moving = true;
        const wait = c.ph === 'out' ? Math.max(0, 1 - Math.min(1, (c.t) / .45)) : 0; // anticipation: rocks back before rolling
        if (wait > 0) pos.addScaledVector(dir.clone().setY(0).normalize(), -.12 * Math.sin(Math.min(1, c.t / .45) * Math.PI));
        v.load.visible = c.ph === 'out' || c.pay.n > 0; v.load.material = cargoMat(c.ph === 'out' ? c.cargo : c.pay.res); const ls = c.ph === 'out' ? easeOutBack(load) : 1; v.load.scale.set(ls, Math.max(.001, ls) * (c.ph === 'out' ? Math.max(.4, c.qty / 10) : Math.max(.4, Math.min(1, c.pay.n / 10))), ls); v.load.position.y = .3 + .08 * (c.ph === 'out' ? Math.max(.4, c.qty / 10) : 1); }
      else v.load.visible = false;
      v.g.visible = (moving || visitE < .02) && !foldF; v.g.position.copy(pos); if (moving) { const fa = Math.atan2(dir.x, dir.z); const df = ((fa - v.face + Math.PI * 3) % (Math.PI * 2)) - Math.PI; v.face += df * Math.min(1, dt * 6); v.wheel += dt * 4; }
      v.g.scale.setScalar(CART_S * (1 - .55 * visitE)); v.g.rotation.y = v.face; v.bed.children.forEach(ch => { if (ch.userData.wheel) ch.rotation.x = v.wheel; }); v.bed.position.y = moving ? Math.abs(Math.sin(v.wheel * 2)) * .012 : 0;
      v.v.visible = moving && !foldF; if (moving) { const fx = Math.sin(v.face), fz = Math.cos(v.face); v.v.scale.setScalar(1.7 * (1 - .55 * visitE)); v.v.position.set(pos.x + fx * .82 * CART_S * (1 - .55 * visitE), pos.y, pos.z + fz * .82 * CART_S * (1 - .55 * visitE)); v.v.rotation.y = v.face; v.v.position.y += Math.abs(Math.sin(v.wheel * 2)) * .05; v.v.userData.body.rotation.x = .15; v.v.userData.tool.rotation.z = -.2 - .2 * Math.sin(v.wheel * 2); } });
    // chalk lines: grow when first sent, then stay as a worn route
    for (const k in routes) { const R = routes[k], busy = s.carts.some(c => c.to === k && c.ph !== 'idle'), used = R.used || s.routes.some(r => r.to === k);
      if (used && !R.used) { R.used = true; R.k0 = 1; }
      const want = used ? 1 : 0; R.k0 += (want - R.k0) * Math.min(1, dt * (want > R.k0 ? 1.8 : 4)); if (Math.abs(want - R.k0) < .003) R.k0 = want;
      R.m.geometry.setDrawRange(0, Math.floor(R.N * R.k0) * 6); R.m.material.opacity = busy ? .95 : .4; R.m.visible = R.k0 > .01; }
    for (const k in rutMeshes) { const n = s.routes.filter(r => r.to === k).length, R = rutMeshes[k]; if (R.w !== n) { R.w = n; buildRut(R, n); } }
    syncDrift(s, dt, t);
    // cargo tag pop-in
    cargoG.children.forEach(g => { const a = Math.min(1, (t - g.userData.t0) / .3); g.scale.setScalar(Math.max(.001, easeOutBack(a)));
      const p = g.userData.pile; p.position.set(0, 0, 0); p.scale.setScalar(1); p.rotation.z = 0;
      if (stackFx && stackFx.cargo === g.userData.opt.cargo) { const u = t - stackFx.t0;
        if (stackFx.ok && u >= 0 && u < 1.1) { const up = u < .12 ? -.06 * u / .12 : Math.sin(Math.min(1, (u - .12) / .5) * Math.PI) * .6 * (1 - Math.max(0, u - .62) * .5); p.position.y = up; p.scale.set(1 + (u < .12 ? .06 : 0), 1 - (u < .12 ? .08 : 0), 1); }
        else if (!stackFx.ok && u >= 0 && u < .5) { p.position.x = Math.sin(u * 50) * .07 * (1 - u / .5); p.rotation.z = Math.sin(u * 50) * .05 * (1 - u / .5); } } });
    nowToast(t);
  }


  // ---- P2 M3: brass balances, envoys with a 3-min candle, drift stages that scaffold up and sink back ----
  const brass = mat('#b8893a', .35); brass.metalness = .7;
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffcf6a', fog: false });
  const tree = (x, z, sc = 1) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(sc); g.add(cyl(.02, .03, .2, M.wood, 0, .1, 0, 5), cone(.12, .26, M.lichen, 0, .3, 0, 7, 0)); return g; };
  const ITEMS = {
    orchards: () => { const g = new THREE.Group(); g.add(tree(-.1, 0), tree(.1, .06, .85), tree(0, -.12, .95)); return g; },
    bakeries: () => { const g = new THREE.Group(); g.add(box(.3, .2, .24, M.wall, 0, .1, 0), cone(.26, .16, M.thatch, 0, .28, 0, 4, Math.PI / 4), cyl(.03, .035, .2, M.stone, .09, .34, -.04, 6)); return g; },
    'market town': () => { const g = new THREE.Group(); g.add(box(.46, .1, .3, M.pale, 0, .05, 0)); for (const x of [-.14, 0, .14]) g.add(box(.1, .14, .1, M.wall, x, .17, 0), cone(.09, .07, x ? M.ochre : M.lichen, x, .27, 0, 4, Math.PI / 4)); return g; },
    carpenters: () => { const g = new THREE.Group(); g.add(box(.3, .2, .22, M.wood, 0, .1, 0), box(.34, .05, .26, M.dark, 0, .22, 0)); for (let i = 0; i < 3; i++) g.add(box(.2, .03, .06, M.thatch, .26, .03 + i * .035, 0)); return g; },
    shipwrights: () => { const g = new THREE.Group(); g.add(box(.5, .05, .16, M.dark, 0, .04, 0)); for (let i = -2; i <= 2; i++) g.add(box(.02, .16 - Math.abs(i) * .02, .14, M.wood, i * .09, .13, 0)); g.add(cyl(.012, .012, .42, M.wood, 0, .34, 0, 4), box(.2, .22, .01, M.pale, .04, .4, 0)); return g; },
    towers: () => { const g = new THREE.Group(); g.add(cyl(.1, .13, .5, M.stone, 0, .25, 0, 8), cyl(.13, .13, .06, M.stone, 0, .53, 0, 8), cone(.13, .16, M.ochre, 0, .64, 0, 8, 0)); return g; },
    'salt pans': () => { const g = new THREE.Group(); for (const x of [-.12, .12]) g.add(box(.2, .04, .26, SALT_WHITE, x, .03, 0), box(.22, .03, .02, M.wood, x, .05, .14)); return g; },
    smokehouses: () => { const g = new THREE.Group(); g.add(box(.3, .2, .24, M.wood, 0, .1, 0), cone(.24, .14, M.dark, 0, .27, 0, 4, Math.PI / 4), cyl(.03, .035, .22, M.stone, .08, .36, -.04, 6)); return g; },
    caravanserai: () => { const g = new THREE.Group(); g.add(box(.5, .16, .08, M.wall, 0, .08, -.16), box(.08, .16, .3, M.wall, -.21, .08, 0), box(.08, .16, .3, M.wall, .21, .08, 0), box(.2, .22, .06, M.wall, 0, .11, .16), box(.1, .12, .07, M.dark, 0, .06, .17), cone(.08, .1, stripeMat(), 0, .26, 0, 6, 0)); return g; },
    smithies: () => { const g = new THREE.Group(); g.add(box(.3, .18, .24, M.stone, 0, .09, 0), cone(.26, .12, M.dark, 0, .24, 0, 4, Math.PI / 4), cyl(.03, .035, .26, M.stone, .09, .3, -.04, 6), box(.12, .05, .08, M.dark, -.26, .06, .06)); return g; },
    foundries: () => { const g = new THREE.Group(); g.add(box(.46, .2, .3, M.stone, 0, .1, 0), box(.3, .12, .22, M.dark, 0, .26, 0)); for (const x of [-.13, .13]) g.add(cyl(.035, .04, .32, M.stone, x, .36, -.04, 6)); g.add(box(.2, .04, .1, new THREE.MeshStandardMaterial({ color: '#e0762c', emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: .8 }), 0, .33, .12)); return g; },
    walls: () => { const g = new THREE.Group(); g.add(box(.6, .22, .09, M.stone, 0, .11, 0)); for (let i = -2; i <= 2; i++) g.add(box(.07, .06, .1, M.stone, i * .13, .25, 0)); return g; } };
  const scaffoldMat = mat('#8a6a43', .9);
  const mkScaffold = () => { const g = new THREE.Group(); for (const [x, z] of [[-.2, -.12], [.2, -.12], [-.2, .12], [.2, .12]]) g.add(cyl(.012, .012, .5, scaffoldMat, x, .25, z, 4)); g.add(box(.42, .015, .015, scaffoldMat, 0, .2, .12), box(.42, .015, .015, scaffoldMat, 0, .4, .12)); return g; };
  const SLOT_DEG = { food: [200, 222, 244], wood: [268, 292], stone: [316, 338], metal: [166, 14] };
  const extras = {};
  for (const k in CULT) {
    const g = cultureViews[k].g, side = k === 'river' ? -1 : 1, E = { items: [], ord: null };
    // brass balance on the plinth rim
    const bal = new THREE.Group(); bal.position.set(side * .8, 0, -.6); bal.scale.setScalar(1.15);
    bal.add(cyl(.05, .07, .06, brass, 0, .03, 0, 8), cyl(.018, .018, .62, brass, 0, .33, 0, 6), cone(.04, .06, brass, 0, .66, 0, 6, 0));
    const beam = new THREE.Group(); beam.position.y = .6; beam.add(box(.74, .028, .028, brass, 0, 0, 0));
    const pans = [-1, 1].map(sx => { const pg = new THREE.Group(); pg.position.set(sx * .36, -.02, 0); for (const a of [-1, 1]) { const ch = cyl(.004, .004, .26, brass, a * .08, -.13, 0, 3); ch.rotation.z = -a * .3; pg.add(ch); }
      pg.add(cyl(.12, .09, .025, brass, 0, -.27, 0, 14)); beam.add(pg); return pg; });
    const heap = box(.12, .08, .12, M.thatch, 0, -.22, 0); pans[0].add(heap); pans[1].add(cyl(.05, .05, .07, M.stone, 0, -.23, 0, 8));
    bal.add(beam); g.add(shadowed(bal)); E.bal = bal; E.beam = beam; E.pans = pans; E.heap = heap; E.tilt = 0;
    // envoy with a cargo miniature and a candle that burns down over 3 minutes
    const env = new THREE.Group(), ev = makeVillager(); ev.userData.tool.visible = false; env.add(ev); const sd = -side;
    const candle = new THREE.Group(); candle.position.set(sd * 1.0, 0, -.55); candle.scale.setScalar(1.15); const wax = cyl(.09, .1, .6, M.pale, 0, .3, 0, 10); candle.add(wax, cyl(.2, .2, .04, brass, 0, .02, 0, 12));
    const flame = cone(.07, .22, flameMat, 0, .7, 0, 6, 0); candle.add(flame); g.add(shadowed(candle));
    const mini = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .3), M.thatch); mini.position.set(0, 1.2, 0); env.add(mini);
    // the order, cut in a leaning stone tablet in front of the envoy
    const tab = makeTablet(1.2, .6); tab.position.set(sd * 1.0, .34, .55); tab.rotation.x = .5; tab.visible = false; g.add(shadowed(tab)); tab.userData.face.castShadow = false;
    env.position.set(sd * .55, 0, -.65); env.visible = false; g.add(shadowed(env));
    Object.assign(E, { env, ev, wax, flame, mini, tab, candle, vis: 0, osig: '', home: env.position.clone(), side });
    // drift stage slots
    for (const tr of (k === 'salt' ? ['food'] : ['food', 'wood', 'stone', 'metal'])) (k === 'salt' ? ['salt pans', 'smokehouses', 'caravanserai'] : STAGES[tr]).forEach((name, i) => { const a = SLOT_DEG[tr][i] * Math.PI / 180, grp = new THREE.Group(), body = ITEMS[name](), sc = mkScaffold();
      grp.position.set(Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02); grp.rotation.y = -a + Math.PI / 2; body.scale.setScalar(1.9); sc.scale.setScalar(1.9); grp.add(shadowed(body), sc); grp.visible = false;
      g.add(grp); E.items.push({ tr, i, name, grp, body, sc, v: 0, lastTarget: false }); });
    extras[k] = E;
  }
  function syncDrift(s, dt, t) {
    for (const cu of s.cultures) { const E = extras[cu.id]; if (!E) continue;
      // balance: the pan dips as the lowest price falls
      const lo = Math.min(1, ...Object.values(cu.price)), pct = Math.round(lo * 100); if (pct !== E.pct) { E.pct = pct; cultureViews[cu.id].g.userData.lab.userData.redraw(CULTURES[cu.id].label + (pct < 100 ? '  ' + pct + '%' : '')); cultureViews[cu.id].g.userData.plab.userData.redraw('PRICE ' + pct + '%'); }
      const want = (1 - lo) * .75; E.tilt += (want - E.tilt) * Math.min(1, dt * 3);
      E.beam.rotation.z = -E.side * 0 + E.tilt; E.pans.forEach(pg => { pg.rotation.z = -E.tilt; });
      E.heap.visible = true;
      // envoy
      const o = cu.order, osig = o ? o.cargo + o.qty + ':' + o.got + (o.done ? 'd' : '') : '';
      if (osig !== E.osig) { const fresh = !E.osig && o; E.osig = osig;
        if (o) { E.mini.material = cargoMat(o.cargo); E.tab.userData.redraw({ tone: o.done ? 'done' : 'ok', lines: [o.done ? 'FILLED' : (o.cargo === 'goods' ? 'GOODS' : o.cargo.toUpperCase()), o.done ? 'THANKS' : Math.min(o.got, o.qty) + '/' + o.qty] }); }
        if (fresh && synced) onEvent('order');
        if (o && o.done && !E.wasDone && synced) onEvent('filled'); if (!o && E.hadOrder && !E.wasDone && synced) onEvent('lapse'); E.wasDone = !!(o && o.done); E.hadOrder = !!o; }
      const ev = E.ev.userData; E.vis += ((o ? 1 : 0) - E.vis) * Math.min(1, dt * 2.2); if (!o && E.vis < .02) E.vis = 0;
      E.env.visible = E.tab.visible = E.candle.visible = E.vis > .02; const arrive = easeInOut(E.vis); const pop = Math.max(.001, o ? easeOutBack(Math.min(1, E.vis)) : arrive); E.tab.scale.setScalar(pop * (1.4 - .65 * (cultureViews[cu.id].g.userData.ve || 0))); E.candle.scale.setScalar(1.15 * pop);
      E.env.position.set(E.home.x, -(1 - arrive) * .3, E.home.z); E.env.scale.setScalar(1.1 * Math.max(.001, o ? easeOutBack(Math.min(1, E.vis)) : arrive));
      const bowing = cu.bow && cu.bow.kind === 'filled' && s.time - cu.bow.t < 1.4 ? Math.sin(Math.min(1, (s.time - cu.bow.t) / 1.4) * Math.PI) : 0;
      ev.body.rotation.x = .05 * Math.sin(t * 1.3) + bowing * .9; E.ev.rotation.y = Math.PI * .1 * -E.side + (E.side < 0 ? 0 : 0) + (1 - arrive) * .8; E.ev.position.y = Math.abs(Math.sin(t * 6)) * .03 * (1 - arrive);
      const life = o && !o.done ? Math.max(.08, 1 - o.t / ORDER_LIFE) : o ? .08 : 0; E.wax.scale.y = life; E.wax.position.y = .3 * life; E.flame.position.y = .6 * life + .12; E.flame.visible = !!o && !o.done;
      E.flame.scale.set(1 + Math.sin(t * 17) * .12, 1 + Math.sin(t * 13 + 1) * .2, 1); E.mini.rotation.y = t * .8; E.mini.position.y = 1.2 + Math.sin(t * 2) * .04;
      // drift stages
      for (const it of E.items) { const target = cu.stages[it.tr] > it.i;
        if (target !== it.lastTarget) { if (synced) onEvent(target ? 'stage' : 'sink'); if (synced) pulseAt(E.bal.parent.position.x + it.grp.position.x * CULT_S, E.bal.parent.position.z + it.grp.position.z * CULT_S, t, target ? '#7E8B5E' : '#4F5F6B', .6, .1); it.lastTarget = target; }
        const rate = target ? .55 : .8; it.v = Math.max(0, Math.min(1, it.v + (target ? 1 : -1) * dt * rate)); if (!synced && target) it.v = 1;
        it.grp.visible = it.v > .01; const e = target ? easeOutBack(it.v) : easeInOut(it.v);
        it.body.scale.setScalar(1.9 * Math.max(.001, e)); it.grp.position.y = -(1 - Math.min(1, it.v)) * .22;
        it.sc.visible = it.v < .98 && it.v > .01; it.sc.scale.set(1.9, 1.9 * Math.min(1, it.v * 1.6), 1.9); } }
  }


  // ---- P4a M1: stance stones (five-faced drum on each culture's near rim), laurel band and medallions for Patron ----
  const GLYPH_INK = 'rgba(70,50,34,.92)', GLYPH_LIT = 'rgba(255,248,230,.75)';
  function drawGlyph(g, kind, cx, cy, sz, dim) { // chiselled glyph: lit lower lip, then the dark cut
    const pass = (ox, oy, c) => { g.save(); g.translate(cx + ox, cy + oy); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = sz * .09; g.lineCap = g.lineJoin = 'round'; const u = sz / 2;
      if (kind === 'trade') { g.beginPath(); g.moveTo(0, -u); g.lineTo(0, u * .8); g.moveTo(-u * .5, u * .8); g.lineTo(u * .5, u * .8); g.moveTo(-u, -u * .45); g.lineTo(u, -u * .45); g.stroke();
        for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * u, -u * .45); g.lineTo(sx * u * .62, u * .2); g.moveTo(sx * u, -u * .45); g.lineTo(sx * u * 1.38, u * .2); g.stroke(); g.beginPath(); g.arc(sx * u, u * .2, u * .38, 0, Math.PI); g.fill(); } }
      else if (kind === 'teach') { g.beginPath(); g.moveTo(-u * .7, u); g.lineTo(u * .1, u * .1); g.stroke(); g.beginPath(); g.ellipse(u * .28, -u * .28, u * .36, u * .9, Math.PI / 4, 0, Math.PI * 2); g.fill(); }
      else if (kind === 'spy') { g.beginPath(); g.arc(0, -u * .3, u * .5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(-u * .2, u * .1); g.lineTo(u * .2, u * .1); g.lineTo(u * .42, u); g.lineTo(-u * .42, u); g.closePath(); g.fill(); }
      else if (kind === 'patron') { for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) { const th = .2 + i * .27; g.beginPath(); g.ellipse(sx * u * .85 * Math.sin(th), u * .85 * Math.cos(th) - u * .1, u * .13, u * .3, sx * (th + .1), 0, Math.PI * 2); g.fill(); } g.beginPath(); g.arc(0, -u * .05, u * .85, Math.PI * .22, Math.PI * .78); g.stroke(); }
      else { g.beginPath(); g.moveTo(0, u * 1.05); g.lineTo(0, -u * .35); g.stroke(); g.beginPath(); g.moveTo(0, -u * 1.05); g.lineTo(u * .3, -u * .3); g.lineTo(-u * .3, -u * .3); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-u * .35, u * .15); g.lineTo(u * .35, u * .15); g.stroke(); }
      g.restore(); };
    g.globalAlpha = dim ? .38 : 1; pass(sz * .03, sz * .045, GLYPH_LIT); pass(0, 0, GLYPH_INK); g.globalAlpha = 1; }
  const stoneCv = document.createElement('canvas'); stoneCv.width = stoneCv.height = 512; const stoneTex = new THREE.CanvasTexture(stoneCv); stoneTex.colorSpace = THREE.SRGBColorSpace; stoneTex.anisotropy = 4;
  { const g = stoneCv.getContext('2d'); g.fillStyle = '#d6c8a9'; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(60,44,30,.7)'; g.lineWidth = 6; g.beginPath(); g.arc(256, 256, 244, 0, Math.PI * 2); g.stroke(); g.strokeStyle = 'rgba(255,248,230,.85)'; g.lineWidth = 3; g.beginPath(); g.arc(256, 259, 238, 0, Math.PI * 2); g.stroke();
    STANCES.forEach((k, i) => { const phi = (i + .5) * Math.PI * 2 / 5; g.save(); g.translate(256 + Math.sin(phi) * 138, 256 + Math.cos(phi) * 138); g.rotate(-phi); drawGlyph(g, k, 0, 0, 150, !STANCE_LIVE.includes(k)); g.restore(); }); stoneTex.needsUpdate = true; }
  const sideTex = STANCES.map(k => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#cdbf9f'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(60,44,30,.6)'; g.lineWidth = 4; g.strokeRect(5, 5, 118, 118); drawGlyph(g, k, 64, 64, 92, !STANCE_LIVE.includes(k)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; });
  const STONE_R = .26, STONE_H = .34, STONE_AT = { x: 0, z: -.15 }, STONE_SC = 1.5, PLAQUE_Z = .72;
  const EFFECT = { trade: 'FULL PAY', teach: 'NO PAY · BLUEPRINTS', spy: 'HALF PAY · FORESIGHT', patron: 'HALF PAY · DRIFT ×2', garrison: 'NO PAY · FOOD = MEN' };
  const laurelMat = mat('#6f8250', .8), medalMat = mat(PAL.ochre, .5); medalMat.metalness = .3;
  const stones = {}, side2 = id => id === 'river' ? -1 : 1;
  for (const k in CULT) { const cv = cultureViews[k].g, root = new THREE.Group(); root.position.set(STONE_AT.x, 0, STONE_AT.z); cv.add(root);
    const drum = new THREE.Group(); root.add(drum);
    const emis = [], glowM = m => { m.emissive = new THREE.Color(PAL.ochre); m.emissiveIntensity = 0; emis.push(m); return m; };
    drum.add(shadowed(new THREE.Mesh(new THREE.CylinderGeometry(STONE_R, STONE_R, STONE_H, 5), glowM(M.limeBox.clone()))));
    const cap = new THREE.Mesh(new THREE.CircleGeometry(STONE_R * .98, 32), glowM(new THREE.MeshStandardMaterial({ map: stoneTex, roughness: .95 }))); cap.rotation.x = -Math.PI / 2; cap.position.y = STONE_H / 2 + .004; drum.add(cap);
    const ap = STONE_R * Math.cos(Math.PI / 5); STANCES.forEach((_, i) => { const phi = (i + .5) * Math.PI * 2 / 5, f = new THREE.Mesh(new THREE.PlaneGeometry(.26, .26), glowM(new THREE.MeshStandardMaterial({ map: sideTex[i], roughness: .95 }))); f.position.set(Math.sin(phi) * (ap + .004), -.02, Math.cos(phi) * (ap + .004)); f.rotation.y = phi; drum.add(f); });
    const base = cyl(STONE_R * 1.12, STONE_R * 1.2, .05, M.stone, 0, .025, 0, 14); root.add(shadowed(base)); drum.position.y = .05 + STONE_H / 2;
    const glow = new THREE.Mesh(new THREE.CircleGeometry(STONE_R * 1.9, 32), new THREE.MeshBasicMaterial({ color: PAL.ochre, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); glow.rotation.x = -Math.PI / 2; glow.position.y = .058; glow.renderOrder = 2; root.add(glow);
    const mark = box(.16, .03, .1, M.ochre, 0, .065, STONE_R * 1.3); root.add(mark); // the notch the chosen face turns to
    const prog = new THREE.Mesh(new THREE.RingGeometry(STONE_R * 1.75, STONE_R * 2.05, 32, 1, 0, .01), new THREE.MeshBasicMaterial({ color: PAL.ochre, side: THREE.DoubleSide, transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); prog.rotation.x = -Math.PI / 2; prog.position.y = .03; prog.visible = false; prog.renderOrder = 3; root.add(prog);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .8, 10), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .3; hit.scale.setScalar(1.25); hit.userData.stone = k; root.add(hit);
    // Patron: a laurel band on the plinth rim and one medallion per perk
    const band = new THREE.Group(), BA0 = Math.PI - .5, BAL = Math.PI + 1, tg = new THREE.TorusGeometry(1.2, .06, 5, 40, BAL); tg.rotateZ(BA0); tg.rotateX(Math.PI / 2); const tor = new THREE.Mesh(tg, laurelMat); band.add(tor); // back arc only: the front rim carries the label
    const leaves = new THREE.InstancedMesh(new THREE.ConeGeometry(.08, .28, 4), laurelMat, 36), dm = new THREE.Object3D();
    for (let i = 0; i < 36; i++) { const a = BA0 + i / 35 * BAL; dm.position.set(Math.cos(a) * 1.2, .035, Math.sin(a) * 1.2); dm.rotation.set(Math.PI / 2, 0, 0); dm.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), -a + (i % 2 ? .5 : -.5)); dm.updateMatrix(); leaves.setMatrixAt(i, dm.matrix); }
    band.add(leaves); band.position.y = .03; band.visible = false; cv.add(band);
    const medals = [190, 350, 270].map(d => { const m = shadowed(cyl(.11, .11, .04, medalMat, Math.cos(d * Math.PI / 180) * 1.17, .05, Math.sin(d * Math.PI / 180) * 1.17, 14)); m.visible = false; cv.add(m); return m; });
    const wreath = new THREE.Group(), wg = new THREE.TorusGeometry(STONE_R * 1.4, .03, 5, 36); wg.rotateX(Math.PI / 2); wreath.add(new THREE.Mesh(wg, laurelMat));
    const wl = new THREE.InstancedMesh(new THREE.ConeGeometry(.05, .16, 4), laurelMat, 24); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; dm.position.set(Math.cos(a) * STONE_R * 1.4, .02, Math.sin(a) * STONE_R * 1.4); dm.rotation.set(Math.PI / 2, 0, 0); dm.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), -a + (i % 2 ? .6 : -.6)); dm.updateMatrix(); wl.setMatrixAt(i, dm.matrix); }
    wreath.add(wl); wreath.position.y = .06; wreath.visible = false; root.add(wreath);
    const plq = makeTablet(1.75, .62); plq.position.set(0, .1, PLAQUE_Z); plq.rotation.x = .5; plq.visible = false; cv.add(shadowed(plq)); plq.userData.face.castShadow = false;
    const phit = new THREE.Mesh(new THREE.BoxGeometry(1.7, .8, .8), new THREE.MeshBasicMaterial({ visible: false })); phit.position.set(0, .2, PLAQUE_Z); phit.userData.stone = k; cv.add(phit);
    const BW = 1.5, BH = 1.12, brd = new THREE.Group(), brdFace = textPlane(512, 384, BW - .1, BH - .1, (g, w, h, o) => { g.fillStyle = '#d9ccb0'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(60,44,30,.7)'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); g.strokeStyle = 'rgba(255,248,230,.8)'; g.lineWidth = 3; g.strokeRect(16, 17, w - 24, h - 24);
      const cut = (txt, x, y, f, al = 'left', c = 'rgba(70,50,34,.95)') => { g.font = `700 ${f}px ${FONT_NUM}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,248,230,.75)'; g.fillText(txt, x + 2, y + 3, w - 90); g.fillStyle = c; g.fillText(txt, x, y, w - 90); };
      engrave(g, 'FORESIGHT', w / 2, 58, 58);
      const nm = q => q ? q.qty + ' ' + (q.cargo === 'goods' ? 'GOODS' : q.cargo.toUpperCase()) : '...';
      const ob = o.q.length > 2, dy = ob ? -20 : 0, rows = ob ? [112, 166, 220] : [132, 204]; // the Observatory adds a third order (LATER)
      ['NEXT', 'THEN', 'LATER'].slice(0, rows.length).forEach((w, i) => { cut(w, 40, rows[i], ob ? 50 : 58, 'left', '#7a5420'); cut(nm(o.q[i]), ob ? 224 : 214, rows[i], ob ? 50 : 56); });
      g.save(); g.translate(0, ob ? -10 : 0); cut('PRICE', 40, 276, 58, 'left', '#7a5420'); g.strokeStyle = 'rgba(70,50,34,.95)'; g.lineWidth = 10; g.lineCap = 'round'; g.lineJoin = 'round';
      if (o.up) { g.beginPath(); g.moveTo(236, 294); g.lineTo(236, 256); g.stroke(); g.beginPath(); g.moveTo(216, 270); g.lineTo(236, 248); g.lineTo(256, 270); g.stroke(); cut('RISING', 290, 276, 60); } else { g.beginPath(); g.moveTo(218, 276); g.lineTo(258, 276); g.stroke(); cut('STEADY', 290, 276, 60); } g.restore();
      cut(o.stolen ? 'STOLEN: ' + o.stolen : 'STEALS IN ' + o.left, w / 2, 340, 58, 'center', o.stolen ? '#7a5420' : 'rgba(70,50,34,.95)'); });
    { const sl = slabMesh(BW, BH, .14); sl.position.y = -.07; brd.add(sl); brdFace.rotation.x = -Math.PI / 2; brdFace.position.y = .004; brdFace.receiveShadow = false; brd.add(brdFace); shadowed(sl); brd.userData.redraw = o => brdFace.userData.redraw(o); }
    for (const lx of [-.5, .5]) { const lg = cyl(.03, .035, .7, M.wood, lx, -.42, -.12, 6); brd.add(lg); }
    brd.rotation.x = .75; brd.scale.setScalar(.95); brd.position.set(side2(k) * .2, 1.0, -.7); brd.visible = false; cv.add(brd);
    const spyG = new THREE.Group(), cloakM = mat('#3b3a3d', .9); spyG.add(cone(.2, .78, cloakM, 0, .39, 0, 7, 0), new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), cloakM), cone(.13, .2, cloakM, 0, .98, 0, 7, 0)); spyG.children[1].position.y = .88; spyG.children[2].position.y = .98; spyG.visible = false; spyG.scale.setScalar(1.5); cv.add(shadowed(spyG));
    // Garrison: one spearman per strength point along the back rim, and a carved shield on a post with the number
    const GN = 12, spearM = mat('#8a6a42', .8), tunicM = mat(k === 'river' ? '#6f8e9a' : '#a8794a', .85), helmM = mat('#9a9486', .6), men = [];
    for (let i = 0; i < GN; i++) { const a = Math.PI - .35 + i / (GN - 1) * (Math.PI + .7), m = new THREE.Group(), R = 1.12; m.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); m.rotation.y = -a + Math.PI / 2;
      const sp = cyl(.022, .022, .8, spearM, .1, .45, 0, 5), tip = cone(.055, .16, helmM, .1, .93, 0, 4, 0), sh = cyl(.095, .095, .03, mat(PAL.ochre, .7), -.1, .22, .06, 10); sh.rotation.x = Math.PI / 2;
      m.add(cone(.085, .3, tunicM, 0, .17, 0, 7, 0), new THREE.Mesh(new THREE.SphereGeometry(.052, 8, 6), mat('#d7b48f', .8)), cyl(.054, .06, .05, helmM, 0, .385, 0, 8), sp, tip, sh); m.children[1].position.y = .34; m.scale.setScalar(.001); m.visible = false; m.userData.s = 2.3; shadowed(m); cv.add(m); men.push({ m, v: 0, i }); }
    const shield = new THREE.Group(), shFace = textPlane(256, 320, .62, .78, (g, w, h, o) => { g.clearRect(0, 0, w, h); const path = () => { g.beginPath(); g.moveTo(14, 14); g.lineTo(w - 14, 14); g.lineTo(w - 14, h * .52); g.quadraticCurveTo(w - 26, h * .86, w / 2, h - 10); g.quadraticCurveTo(26, h * .86, 14, h * .52); g.closePath(); };
      path(); g.fillStyle = '#d9ccb0'; g.fill(); g.strokeStyle = 'rgba(60,44,30,.85)'; g.lineWidth = 9; g.stroke(); g.save(); g.translate(5, 6); path(); g.strokeStyle = 'rgba(255,248,230,.8)'; g.lineWidth = 4; g.stroke(); g.restore();
      g.fillStyle = 'rgba(200,150,62,.5)'; g.fillRect(24, h * .70, w - 48, 6); drawGlyph(g, 'garrison', w / 2, 64, 70);
      g.font = `700 ${o.n >= 10 ? 112 : 128}px ${FONT_NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,248,230,.75)'; g.fillText(o.n, w / 2 + 3, h * .46 + 4); g.fillStyle = 'rgba(70,50,34,.95)'; g.fillText(o.n, w / 2, h * .46);
       });
    shFace.material.transparent = true; shFace.material.alphaTest = .05; shFace.receiveShadow = false; shield.add(shFace, cyl(.025, .03, .5, M.wood, 0, -.45, -.03, 6)); shield.position.set(side2(k) * .15, .98, -.78); shield.scale.setScalar(1.15); shield.rotation.x = -.18; shield.visible = false; shield.userData.redraw = o => shFace.userData.redraw(o); cv.add(shadowed(shield)); shFace.castShadow = false;
    stones[k] = { men, shield, gSig: '', gN: 0, emis, glow, gl: 0, phit, plq, brd, spyG, plSig: '', bdSig: '', wreath, root, drum, prog, hit, band, medals, face: 0, turns: 0, from: 0, to: 0, t0: -9, vis: 0, pct: -1, bandV: 0, medalT: [-9, -9, -9], medalN: 0, seen: false, lastStance: null }; }
  const stoneFace = st => (st.turns % 5 + 5) % 5;
  function syncStances(s, dt, t, ui = {}) {
    const e = ui.visit ? ui.visit.e : 0;
    for (const cu of s.cultures) { const S2 = stones[cu.id]; if (!S2) continue; const on = !!s.folded && ui.visit && ui.visit.id === cu.id && e > .6;
      S2.vis += ((on ? 1 : 0) - S2.vis) * Math.min(1, dt * 7); S2.root.visible = S2.vis > .02; S2.root.scale.setScalar(STONE_SC * Math.max(.001, S2.vis > .98 ? 1 : easeOutBack(Math.min(1, S2.vis))));
      const pv = ui.preview && ui.preview.cid === cu.id ? ui.preview.face : null, want = pv != null ? pv : STANCES.indexOf(cu.reform ? cu.reform.to : stanceOf(cu));
      if (!S2.seen) { S2.seen = true; S2.turns = want; S2.from = S2.to = -(S2.turns + .5) * Math.PI * 2 / 5; S2.t0 = -9; }
      if (want !== stoneFace(S2)) { S2.from = S2.cur != null ? S2.cur : S2.to; S2.turns += (want - stoneFace(S2) + 5) % 5; S2.to = -(S2.turns + .5) * Math.PI * 2 / 5; S2.t0 = t; if (synced && S2.vis > .5) { onEvent('stone'); const cvp = cultureViews[cu.id].g.position; pulseAt(cvp.x + STONE_AT.x * CULT_S, cvp.z + STONE_AT.z * CULT_S, t, '#C8963E', 1.6, .5); } }
      const tt = t - S2.t0, u = Math.min(1, Math.max(0, tt - .12) / .8), wind = Math.sin(Math.PI * Math.min(1, Math.max(0, tt) / .12)); // anticipation: a small counter-turn and dip, then the turn with overshoot
      S2.cur = S2.from + (S2.to - S2.from) * (u < 1 ? easeOutBack(u) : 1) + (S2.to < S2.from ? .1 : -.1) * wind;
      { const sg = stanceOf(cu) + '|' + (cu.reform ? 1 : 0); if (S2.sg != null && sg !== S2.sg && synced && S2.vis > .5) { const cvp = cultureViews[cu.id].g.position, px = cvp.x + STONE_AT.x * CULT_S, pz = cvp.z + STONE_AT.z * CULT_S;
          if (cu.reform) { onEvent('grind'); pulseAt(px, pz, t, '#C8963E', 1.2, .3); } else { S2.settleT = t; onEvent('settle', stanceOf(cu)); pulseAt(px, pz, t, '#C8963E', 2.2, .6); } } S2.sg = sg; }
      const grind = cu.reform ? 1 : 0; S2.gl += (grind - S2.gl) * Math.min(1, dt * 4); const pl = .6 + .4 * Math.sin(t * 5);
      S2.drum.rotation.y = S2.cur + (grind ? Math.sin(t * 9) * .012 : 0); S2.drum.position.y = .05 + STONE_H / 2 - easeInOut(Math.min(1, S2.gl)) * .13 + (1 - Math.min(1, u)) * Math.sin(u * Math.PI) * .12 - wind * .04 * (u < 1 ? 1 : 0) - (S2.settleT != null ? Math.max(0, 1 - (t - S2.settleT) / .6) * Math.sin((t - S2.settleT) * 14) * .03 : 0); // settle: a decaying thump when the Reform lands
      for (const m of S2.emis) m.emissiveIntensity = S2.gl * (.5 + .35 * pl); S2.glow.material.opacity = S2.gl * (.45 + .25 * pl); S2.glow.scale.setScalar(1 + .06 * pl);
      const pct = cu.reform ? Math.round(cu.reform.t / STANCE_REFORM_T * 50) : -1; if (pct !== S2.pct) { S2.pct = pct; S2.prog.visible = pct >= 0; if (pct >= 0) { S2.prog.geometry.dispose(); S2.prog.geometry = new THREE.RingGeometry(STONE_R * 1.75, STONE_R * 2.05, 40, 1, 0, Math.max(.02, pct / 50 * Math.PI * 2)); } }
      // laurel band + medallions
      const patron = stanceOf(cu) === 'patron'; S2.bandV += ((patron ? 1 : 0) - S2.bandV) * Math.min(1, dt * 3); S2.wreath.visible = S2.bandV > .03; S2.wreath.scale.setScalar(Math.max(.001, S2.bandV)); S2.band.visible = S2.bandV > .03; S2.band.scale.setScalar(Math.max(.001, .9 + .1 * S2.bandV)); S2.band.scale.y = Math.max(.001, S2.bandV);
      { const showN = ui.preview && ui.preview.cid === cu.id ? STANCES[ui.preview.face] : stanceOf(cu), sig = showN + (cu.reform ? '>' + cu.reform.to + Math.ceil(STANCE_REFORM_T - cu.reform.t) : '');
        if (sig !== S2.plSig) { S2.plSig = sig; const eff = cu.reform && showN === stanceOf(cu) ? 'REFORM TO ' + cu.reform.to.toUpperCase() + ' ' + Math.ceil(STANCE_REFORM_T - cu.reform.t) + 's' : EFFECT[showN]; S2.plq.userData.redraw({ tone: showN === stanceOf(cu) ? 'ok' : 'dim', lines: [showN.toUpperCase(), eff] }); }
        S2.plq.visible = S2.vis > .02; S2.plq.scale.setScalar(Math.max(.001, S2.vis > .98 ? 1 : easeOutBack(Math.min(1, S2.vis))));
        const spy = stanceOf(cu) === 'spy'; S2.spyV = (S2.spyV || 0) + ((spy && on ? 1 : 0) - (S2.spyV || 0)) * Math.min(1, dt * 4); S2.brd.visible = S2.spyG.visible = S2.spyV > .03;
        S2.brd.scale.setScalar(.95 * Math.max(.001, easeOutBack(Math.min(1, S2.spyV)))); S2.spyG.scale.setScalar(1.5 * Math.max(.001, easeOutBack(Math.min(1, S2.spyV)))); S2.spyG.position.set(-side2(cu.id) * 1.3, 0, -.5); S2.spyG.rotation.y = Math.sin(t * .8) * .25; S2.spyG.children[1].position.y = .88 + Math.sin(t * 1.7) * .015;
        if (S2.spyV > .03) { const q = cu.queue || [], lo = Math.min(1, ...Object.values(cu.price)), stl = (cu.stolen || []).map(id => (Object.values(STEAL).find(x => x.id === id) || {}).label).filter(Boolean)[0] || '', bs = JSON.stringify([q, lo < 1, stl, (s.spyCount || 0) % SPY_EVERY]);
          if (bs !== S2.bdSig) { S2.bdSig = bs; S2.brd.userData.redraw({ q, up: lo < 1, stolen: stl, left: SPY_EVERY - (s.spyCount || 0) % SPY_EVERY }); } } }
      { const gar = stanceOf(cu) === 'garrison', n = Math.min(S2.men.length, gar ? (cu.garrison || 0) : 0), gs = (gar ? 1 : 0) + ':' + n; S2.gV = (S2.gV || 0) + ((gar && on ? 1 : 0) - (S2.gV || 0)) * Math.min(1, dt * 4);
        S2.shield.visible = S2.gV > .03; S2.shield.scale.setScalar(1.15 * Math.max(.001, easeOutBack(Math.min(1, S2.gV)))); S2.shield.rotation.y = Math.sin(t * .9 + cu.id.length) * .04;
        if (gs !== S2.gSig) { if (synced && S2.gSig && n > S2.gN && S2.vis > .5) { onEvent('stage'); const cvp = cultureViews[cu.id].g.position; pulseAt(cvp.x + S2.men[n - 1].m.position.x * CULT_S, cvp.z + S2.men[n - 1].m.position.z * CULT_S, t, '#C8963E', .7, .3); } S2.gSig = gs; S2.gN = n; S2.shield.userData.redraw({ n }); }
        S2.men.forEach((M2, i) => { const want = i < n ? 1 : 0; M2.v += (want - M2.v) * Math.min(1, dt * (want ? 5 : 8)) * (want ? 1 : 1); if (!synced && want) M2.v = 1; const vv = M2.v; M2.m.visible = vv > .03 && S2.vis > .5; M2.m.scale.setScalar(2.3 * Math.max(.001, vv > .98 ? 1 : easeOutBack(Math.min(1, vv)))); M2.m.position.y = (1 - Math.min(1, vv)) * .25 + Math.abs(Math.sin(t * 1.3 + i * 1.7)) * .004; M2.m.children[3].rotation.z = Math.sin(t * 1.1 + i) * .025; }); }
      const pk = cu.perks || []; S2.medals.forEach((m, i) => { const has = patron && i < pk.length; if (has && !m.visible) { m.visible = true; S2.medalT[i] = synced ? t : t - 9; if (synced) { pulseAt(cultureViews[cu.id].g.position.x + m.position.x * CULT_S, cultureViews[cu.id].g.position.z + m.position.z * CULT_S, t, '#C8963E', .8, .2); onEvent('stage'); } } if (!has) m.visible = false; m.scale.setScalar(Math.max(.001, easeOutBack(Math.min(1, (t - S2.medalT[i]) / .5)))); }); } }
  const stoneHits = () => Object.values(stones).filter(x => x.root.visible && x.vis > .5).flatMap(x => [x.hit, x.phit]);

  // ---- P4a M2: blueprint rack beside the ledger (rolled scrolls) and the charter upgrade tiles it tilts up to show ----
  const rack = new THREE.Group(); rack.position.copy(RACK_POS); rack.scale.setScalar(1.55); scene.add(rack);
  const scrollMat = mat('#e6dcc6', .9), cordMat = mat(PAL.ochre, .6);
  rack.add(bevBox(1.3, .16, .8, .04, M.limeBox), box(.1, .55, .66, M.wood, -.6, .4, 0), box(.1, .55, .66, M.wood, .6, .4, 0), box(1.3, .08, .08, M.wood, 0, .52, -.28));
  const scrolls = []; for (let i = 0; i < 6; i++) { const r = Math.floor(i / 3), c = i % 3, g = new THREE.Group(); g.position.set(0, .26 + r * .2, -.22 + c * .22 - r * .0); const body = cyl(.085, .085, 1.0, scrollMat, 0, 0, 0, 10); body.rotation.z = Math.PI / 2; g.add(body, cyl(.095, .095, .06, cordMat, -.2, 0, 0, 10), cyl(.095, .095, .06, cordMat, .25, 0, 0, 10)); g.children[1].rotation.z = g.children[2].rotation.z = Math.PI / 2; g.visible = false; g.userData.t0 = -9; shadowed(g); rack.add(g); scrolls.push(g); }
  const rackLab = makeTablet(2.7, 1.0); rackLab.position.set(0, 1.05, -.38); rackLab.rotation.x = 1.25; rack.add(shadowed(rackLab)); rackLab.userData.face.castShadow = false; rackLab.userData.redraw({ tone: 'ok', lines: ['SCROLLS', '0'] }); let rackTxt = '', rackKick = -9, rackOpen = 0, bpSig = '', bpChisel = null;
  rack.visible = false;
  const bpGroup = new THREE.Group(), bpSlab = bevBox(8.8, .3, 6.2, .08, capMat); bpSlab.position.set(0, 0, 0); bpGroup.add(bpSlab);
  const bpFace = textPlane(BP.w, BP.h, 8.4, 8.4 * BP.h / BP.w, (g, w, h, o) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.5)'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
    engrave(g, 'BLUEPRINTS', w / 2, 70, 92); g.font = `700 50px ${FONT_NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAL.loam; g.fillText(o.charter ? 'CHARTER: ' + CHARTERS[o.charter].label + '   ·   SCROLLS: ' + o.bp : 'CARVE A CHARTER FOR ITS LIST   ·   SCROLLS: ' + o.bp, w / 2, 124, w - 60);
    o.ids.forEach((id, i) => { const [x, y, tw, th] = BP.rect(i), u = UPGRADES[id], owned = o.owned.includes(id), can = o.can[i], lock = !owned && !can, ch = o.chisel && o.chisel.id === id ? o.chisel.u : owned ? 1 : 0;
      g.fillStyle = lock ? '#cfc2a6' : '#dccfb2'; g.beginPath(); g.roundRect(x, y, tw, th, 26); g.fill();
      if (ch > 0) { g.save(); g.beginPath(); g.roundRect(x, y, tw, th, 26); g.clip(); g.fillStyle = 'rgba(200,150,62,.62)'; g.fillRect(x, y, tw * ch, th); g.restore(); }
      g.strokeStyle = 'rgba(60,44,30,.85)'; g.lineWidth = 6; g.beginPath(); g.roundRect(x, y, tw, th, 26); g.stroke(); g.strokeStyle = 'rgba(255,248,230,.85)'; g.lineWidth = 4; g.beginPath(); g.roundRect(x + 4, y + 8, tw - 4, th - 4, 26); g.stroke();
      g.globalAlpha = lock ? .5 : 1; engrave(g, u.label, x + tw / 2, y + 62, 58); g.font = `700 54px ${FONT_NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAL.loam; g.fillText(u.note, x + tw / 2, y + 128, tw - 24);
      const st = owned ? 'CARVED' : (u.cost + ' SCROLLS' + (id === 'surveyor' ? '' : '')); g.fillStyle = owned ? '#4d5a33' : can ? '#4d5a33' : PAL.slate; g.font = `700 58px ${FONT_NUM}`; g.fillText(o.charter || id === 'surveyor' ? st : 'NEEDS A CHARTER', x + tw / 2, y + 192, tw - 30); g.globalAlpha = 1; });
    });
  bpFace.rotation.x = -Math.PI / 2; bpFace.position.y = .16; bpFace.receiveShadow = false; bpGroup.add(bpFace); shadowed(bpGroup); bpFace.castShadow = false; bpGroup.visible = false; scene.add(bpGroup);
  const bpOpenPos = V3(0, 3.0, 5.8);
  function syncBlueprints(s, dt, t, ui = {}) {
    const show = !!s.folded, n = s.blueprints || 0; rack.visible = show;
    scrolls.forEach((g, i) => { const on = i < Math.min(6, n); if (on && !g.visible) { g.visible = true; g.userData.t0 = synced ? t : t - 9; if (synced) rackKick = t; } if (!on) g.visible = false; const a = Math.min(1, (t - g.userData.t0) / .5); g.scale.setScalar(Math.max(.001, easeOutBack(a))); g.position.y = .26 + Math.floor(i / 3) * .2 + (1 - Math.min(1, a)) * .5; });
    const tx = '' + n; if (tx !== rackTxt) { rackTxt = tx; rackLab.userData.redraw({ tone: 'ok', lines: ['SCROLLS', tx] }); }
    const kick = t - rackKick, hop = kick >= 0 && kick < .5 ? Math.sin(kick / .5 * Math.PI) : 0; rack.scale.setScalar(1.55 * (1 + hop * .12)); rack.rotation.z = hop * .06;
    rackOpen += ((ui.bp ? 1 : 0) - rackOpen) * Math.min(1, dt * 7); const o = easeInOut(Math.min(1, Math.max(0, rackOpen)));
    bpGroup.visible = o > .02; bpGroup.position.lerpVectors(RACK_POS, bpOpenPos, o); bpGroup.scale.setScalar(.12 + .88 * o); bpGroup.rotation.x = o * .4;
    const ids = upgradeList(s), owned = s.upgrades || [], ck = bpChisel && t - bpChisel.t0 < .8 ? bpChisel : null; if (!ck) bpChisel = null;
    const sg = JSON.stringify([n, owned, homeCharter(s), ck ? Math.round((t - ck.t0) * 30) : 0]);
    if (bpGroup.visible && sg !== bpSig) { bpSig = sg; bpFace.userData.redraw({ ids, owned, bp: n, charter: homeCharter(s), can: ids.map(id => canBuyUp(s, id)), chisel: ck ? { id: ck.id, u: easeOut(Math.min(1, (t - ck.t0) / .7)) } : null }); }
  }
  const chiselTile = (id, t) => { bpChisel = { id, t0: t }; bpSig = ''; };
  const rackKickFn = t => { rackKick = t; };

  // selection ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(S * 0.84, S * 0.94, 6), new THREE.MeshBasicMaterial({ color: PAL.ochre, side: THREE.DoubleSide, fog: false }));
  ring.rotation.set(-Math.PI / 2, 0, Math.PI / 2); ring.visible = false; scene.add(ring);
  // response pulses: ochre ring expanding on the hex that was acted on
  const pulses = [];
  function pulseAt(x, z, t, color = PAL.ochre, size = 1, y = TOP + .05) {
    const m = new THREE.Mesh(new THREE.RingGeometry(S * .5, S * .68, 6), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, fog: false, depthTest: false }));
    m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(x, y, z); m.renderOrder = 9; scene.add(m); pulses.push({ m, t0: t, size });
  }
  function pulse(q, r, t, color = PAL.ochre) { const p = hexPos(q, r); pulseAt(p.x, p.z, t, color); }
  const surplusG = new THREE.Group(); scene.add(surplusG);
  const surplusCount = { grain: 0, timber: 0, stone: 0 };
  const fliers = [], shardMats = ['#a9a392', '#7E8B5E', '#4F5F6B', '#C8963E'].map(c => mat(c, .7)), shardDest = new THREE.Vector3(-9.3, 1.6, CENTER_Z - .4);

  // villagers (grow with the state) and their target flags
  const vill = [], vstate = [], flags = [];
  function ensureVillagers(n) {
    while (vill.length < n) { const m = makeVillager(); scene.add(m); vill.push(m); vstate.push({ face: 0, crouch: 0, carry: null, hop: -9 });
      const f = makeFlag(); f.visible = false; scene.add(f); flags.push(f); }
  }
  ensureVillagers(state.villagers.length);
  const pegs = new THREE.Group(); scene.add(pegs); let shake = -9, palTap = -9;

  // sundial (pause) on the SE corner and ledger (save) on the SW corner
  const sundial = new THREE.Group(); sundial.position.copy(SUNDIAL_POS); sundial.scale.setScalar(1.3); scene.add(sundial);
  sundial.add(cyl(.75, .85, .22, M.wall, 0, .11, 0, 24), cyl(.62, .62, .04, M.limeBox, 0, .24, 0, 24));
  const gn = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(-.5, .75)]), { depth: .06, bevelEnabled: false }), M.ochre);
  gn.rotation.y = Math.PI / 2; gn.position.set(-.03, .26, 0); sundial.add(gn);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, t = box(.04, .02, .14, M.dark, Math.cos(a) * .5, .27, Math.sin(a) * .5); t.rotation.y = -a; sundial.add(t); }
  shadowed(sundial);
  const sdLabel = inlay(2.9, 1.1); sdLabel.position.set(SUNDIAL_POS.x - .35, 0, SUNDIAL_POS.z + 1.5); scene.add(sdLabel); let sdTxt = '';
  // hand bell on the NE corner: tap muffles (cloth wraps it) or rings it
  const bell = new THREE.Group(); bell.position.copy(BELL_POS); bell.scale.setScalar(1.45); scene.add(bell);
  bell.add(cyl(.55, .62, .16, M.wall, 0, .08, 0, 16));
  for (const x of [-.4, .4]) bell.add(cyl(.05, .06, 1.2, M.wood, x, .75, 0, 6));
  bell.add(box(1.0, .08, .1, M.wood, 0, 1.38, 0));
  const bellPivot = new THREE.Group(); bellPivot.position.set(0, 1.34, 0); bell.add(bellPivot);
  const bellBody = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.1, -.02], [.14, -.2], [.2, -.4], [.3, -.62], [.36, -.7], [.3, -.72], [0, -.7]].map(([x, y]) => new THREE.Vector2(x, y)), 14),
    new THREE.MeshStandardMaterial({ color: '#b98b3c', roughness: .45, metalness: .5, side: THREE.DoubleSide, flatShading: true }));
  bellPivot.add(bellBody, cyl(.03, .03, .1, M.dark, 0, .02, 0, 5));
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), M.dark); clapper.position.y = -.72; bellPivot.add(clapper);
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(.36, .4, .3, 12, 1, true), new THREE.MeshStandardMaterial({ color: PAL.ochre, roughness: 1, side: THREE.DoubleSide }));
  cloth.position.y = -.58; cloth.material.color.set('#8a7a5a'); bellPivot.add(cloth);
  shadowed(bell);
  const bellLabel = inlay(2.5, 1.15); bellLabel.position.set(BELL_POS.x - .15, 0, PLINTH.z0 + .75); scene.add(bellLabel); let bellTxt = '';
  let bellT = -9, clothK = 0;
  // ledger: the book lifts toward the camera and its page becomes the save menu
  const book = new THREE.Group(); book.position.copy(LEDGER_POS); book.scale.setScalar(1.3); scene.add(book);
  book.add(bevBox(1.2, .24, 1.6, .04, M.ochre));
  const pageMat = new THREE.MeshStandardMaterial({ roughness: .95 });
  const pageCanvas = document.createElement('canvas'); pageCanvas.width = PAGE.w; pageCanvas.height = PAGE.h;
  const pageTex = new THREE.CanvasTexture(pageCanvas); pageTex.colorSpace = THREE.SRGBColorSpace; pageMat.map = pageTex;
  const page = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1 * PAGE.h / PAGE.w * 1.0), pageMat);
  page.scale.y = 1.5 / (1.1 * PAGE.h / PAGE.w); page.rotation.x = -Math.PI / 2; page.position.y = .122; book.add(page);
  const spine = box(.1, .26, 1.6, M.dark, -.6, 0, 0); book.add(spine); shadowed(book);
  const ledgerLabel = inlay(2.9, 1.1); ledgerLabel.position.set(LEDGER_POS.x + .55, 0, LEDGER_POS.z + 1.5); ledgerLabel.userData.redraw('LEDGER'); scene.add(ledgerLabel);
  const ledgerOpenPos = new THREE.Vector3(0, 3.2, 7.2); let ledgerOpen = 0, pageSig = '';
  function drawPage(status, open) {
    const g = pageCanvas.getContext('2d'), w = PAGE.w, h = PAGE.h;
    g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.5)'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    if (!open) { g.strokeStyle = 'rgba(91,70,50,.5)'; g.lineWidth = 6; g.strokeRect(34, 34, w - 68, h - 68);
      g.strokeStyle = 'rgba(91,70,50,.45)'; g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(80, 330 + i * 52); g.lineTo(w - 80, 330 + i * 52); g.stroke(); }
      g.beginPath(); g.moveTo(w / 2, 90); g.lineTo(w / 2, 300); g.stroke();
      g.fillStyle = PAL.ochre; g.strokeStyle = PAL.loam; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, 175, 96, 0, 7); g.fill(); g.stroke();
      g.fillStyle = PAL.loam; g.beginPath(); g.rect(w / 2 - 20, 105, 40, 62); g.fill(); g.beginPath(); g.moveTo(w / 2 - 56, 165); g.lineTo(w / 2 + 56, 165); g.lineTo(w / 2, 232); g.closePath(); g.fill();
      pageTex.needsUpdate = true; return; }
    carve(g, 'LEDGER', w / 2, 80, 96);
    g.font = `400 36px ${FONT_NUM}`; g.fillStyle = PAL.loam; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(status, w / 2, 140);
    for (const [name, [x, y, bw, bh]] of Object.entries(PAGE.buttons)) {
      g.fillStyle = name === 'close' ? '#c9bb9c' : PAL.ochre; g.beginPath(); g.roundRect(x, y, bw, bh, 18); g.fill();
      g.strokeStyle = PAL.loam; g.lineWidth = 5; g.stroke(); carve(g, name === 'export' ? 'COPY SAVE' : name === 'import' ? 'LOAD SAVE' : name === 'friend' ? 'ADD FRIEND' : 'CLOSE', x + bw / 2, y + bh / 2 + 3, 62);
    }
    pageTex.needsUpdate = true;
  }
  drawPage('Saved on this device', false);

  // lanterns, lit at dusk
  const lampMat = new THREE.MeshStandardMaterial({ color: '#e9c98a', emissive: PAL.ochre, emissiveIntensity: 0, roughness: .6 });
  const LAMPS = [[-5.3, PLINTH.z0 + .9], [5.3, PLINTH.z0 + .9], [-5.2, 8.9], [5.2, 8.9], [-5.3, 2.4], [5.3, 2.4]];
  LAMPS.forEach(([x, z]) => {
    const l = new THREE.Group(); l.position.set(x, 0, z); l.add(cyl(.04, .05, .7, M.wood, 0, .35, 0, 5), box(.2, .26, .2, lampMat, 0, .8, 0), cone(.18, .14, M.dark, 0, 1.0, 0)); scene.add(shadowed(l));
  });
  const lampLight = new THREE.PointLight('#ffb866', 0, 22, 1.6); lampLight.position.set(0, 3, 2); scene.add(lampLight);

  // ---- P5 M3: relic looks (worn from the vitrine). Colours ease between looks; a wear gives that slot a warm flash.
  const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 62); r.addColorStop(0, 'rgba(255,226,160,.95)'); r.addColorStop(.35, 'rgba(255,190,100,.35)'); r.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const halos = LAMPS.map(([x, z]) => { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); h.scale.set(1.9, 1.9, 1); h.position.set(x, .84, z); h.renderOrder = 6; scene.add(h); return h; });
  const rockMat = inst.rock.material, plainMat = inst.plain.material, rockBase = rockMat.color.clone(), plainBase = plainMat.color.clone();
  const rockMoss = tintFor([80, 79, 28], '#7d9162'), plainMoss = tintFor([153, 115, 82], '#b6b988');
  const PL = { none: ['#D9CBB0', .95], basalt: ['#6a6b6c', 1], marble: ['#f0ebe2', .38] }, GARB = { none: [PAL.loam, PAL.ochre], linen: ['#e9e0ca', '#8a7050'], dyer: ['#9a4034', '#3f6a7a'] };
  const CARTS = { none: ['#7b5a3a', '#7b5a3a', '#4a3a2a', PAL.ochre], oakcart: ['#b8863f', '#8a5f2c', '#6b4a26', PAL.ochre], paintcart: ['#7E8B5E', '#C8963E', '#4F5F6B', '#d9cbb0'], ancient: ['#a9a392', '#C8963E', '#6a6252', '#e0b559'] };
  const tc = { cap: new THREE.Color(), body: new THREE.Color(), scarf: new THREE.Color(), cb: new THREE.Color(), ct: new THREE.Color(), cw: new THREE.Color(), co: new THREE.Color(), rock: new THREE.Color(), plain: new THREE.Color(), floor: new THREE.Color() };
  let lookSig = '', capRough = .95, nightT = 0, lanternA = 0, gildA = 0, wornNow = {}; const kick = {}; let ancientOn = false, lookReady = false;
  const NIGHTFLOOR = col('#4a525a'), FLASH = col('#ffe6a8'), FLOODFLOOR = col('#5c5a4e'); let floodK = 0; // P6b: the flood darkens the gallery sand
  // night-sky gallery: a star field laid on the gallery sand, plus a star dome for when the camera looks up
  const starTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const pts = []; for (let i = 0; i < 380; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 500, x = 512 + Math.cos(a) * r, y = 512 + Math.sin(a) * r, k = rnd(), f = 1 - r / 520; pts.push([x, y, k]);
      g.fillStyle = `rgba(250,240,210,${.35 + .6 * f * (k > .85 ? 1 : .6)})`; g.beginPath(); g.arc(x, y, k > .9 ? 4.5 : k > .6 ? 2.8 : 1.8, 0, 7); g.fill();
      if (k > .9) { g.strokeStyle = `rgba(250,240,210,${.6 * f})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x + 12, y); g.moveTo(x, y - 12); g.lineTo(x, y + 12); g.stroke(); } }
    g.strokeStyle = 'rgba(240,225,180,.28)'; g.lineWidth = 1.5; for (const o of [[60, 90], [200, 40]]) { g.beginPath(); let n = 0; for (const p of pts.slice(o[0], o[0] + 6)) { n ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); n++; } g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const stars = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ map: starTex, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  stars.rotation.x = -Math.PI / 2; stars.position.set(0, -PH - .012, CENTER_Z); stars.renderOrder = 1; realScene.add(stars);
  const dome = (() => { const n = 260, a = new Float32Array(n * 3); let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const th = rnd() * 6.283, ph = rnd() * 1.3 + .05; a.set([Math.cos(th) * Math.cos(ph) * 200, Math.sin(ph) * 200, CENTER_Z + Math.sin(th) * Math.cos(ph) * 200], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color: '#f6ecd0', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); realScene.add(p); return p; })();
  const slotMats = () => ({ plinth: [capLook], garb: [M.body, M.scarf], cart: [CM.bed, CM.trim], hexes: [rockMat, plainMat], title: titleFace ? [titleFace.material] : [], gallery: [floorMat] });
  function applyLooks(s, dt, t) {
    const w = (s.relics && s.relics.worn) || {}, sg = JSON.stringify(w);
    if (sg !== lookSig) { const old = wornNow; lookSig = sg; wornNow = w;
      const nj = w.drum === 'jade' ? 1 : 0, ng = w.title === 'gilded' ? 1 : 0; if (nj !== jade) { jade = nj; lastS = null; }
      if (ng !== gilded) { gilded = ng; titleFace.userData.redraw(); }
      ancientOn = w.cart === 'ancient'; for (const k in { ...old, ...w }) if (old[k] !== w[k] && lookReady) kick[k] = t; lookReady = true; }
    const P = PL[w.plinth] || PL.none, G = GARB[w.garb] || GARB.none, C = CARTS[w.cart] || CARTS.none, k = 1 - Math.exp(-dt * 6);
    capLook.color.lerp(tc.cap.set(P[0]), k); capRough += (P[1] - capRough) * k; capLook.roughness = capRough;
    M.body.color.lerp(tc.body.set(G[0]), k); M.scarf.color.lerp(tc.scarf.set(G[1]), k);
    CM.bed.color.lerp(tc.cb.set(C[0]), k); CM.trim.color.lerp(tc.ct.set(C[1]), k); CM.wheel.color.lerp(tc.cw.set(C[2]), k); CM.orn.color.lerp(tc.co.set(C[3]), k);
    const mo = w.hexes === 'moss'; rockMat.color.lerp(mo ? rockMoss : rockBase, k); plainMat.color.lerp(mo ? plainMoss : plainBase, k);
    nightT = w.gallery === 'nightsky' ? 1 : 0; night += (nightT - night) * (1 - Math.exp(-dt * 2.2)); if (Math.abs(night - nightT) < .002) night = nightT;
    floorMat.color.copy(FLOORDAY).lerp(NIGHTFLOOR, night).lerp(FLOODFLOOR, floodK * .6); stars.material.opacity = night * (.8 + .2 * Math.sin(t * 1.3)); dome.material.opacity = night * (.85 + .15 * Math.sin(t * 2.1)); dome.visible = stars.visible = night > .004;
    lanternA += ((w.lamps === 'lantern' ? 1 : 0) - lanternA) * (1 - Math.exp(-dt * 3)); gildA += (gilded - gildA) * k;
    for (const c of cartViews) c.orn.visible = ancientOn;
    const sm = slotMats(); for (const sl in sm) { const f = kick[sl] != null ? Math.max(0, 1 - (t - kick[sl]) / .9) : 0, e = f * f * .6, shim = sl === 'title' ? gildA * (.1 + .08 * Math.sin(t * 2.4)) : 0;
      for (const m of sm[sl]) { m.emissive.copy(FLASH); m.emissiveIntensity = e + shim; } }
    halos.forEach((h, i) => { h.material.opacity = Math.min(1, lanternA * (.55 + .12 * Math.sin(t * 2.2 + i * 1.7)) + dusk * .7); h.scale.setScalar(1.7 + .15 * Math.sin(t * 2.2 + i) + (kick.lamps != null ? Math.max(0, 1 - (t - kick.lamps) / .8) * 1.2 : 0)); });
  }
  // the vitrine cue: a carved arrow tablet on the plinth's west rim, glowing while a new shard waits there
  const VTAB_POS = new THREE.Vector3(-4.35, 0, 5.7);
  const vtab = (() => { const g = new THREE.Group(); g.position.copy(VTAB_POS);
    const sh = new THREE.Shape(); sh.moveTo(-1.15, 0); sh.lineTo(-.55, .5); sh.lineTo(1.0, .5); sh.lineTo(1.0, -.5); sh.lineTo(-.55, -.5); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelThickness: .03, bevelSize: .035, bevelSegments: 2 }); geo.rotateX(-Math.PI / 2);
    const m = capMat.clone(); m.emissive = col(PAL.ochre); m.emissiveIntensity = 0; const slab = new THREE.Mesh(geo, m); slab.castShadow = slab.receiveShadow = true; g.add(slab);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.2), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); glow.rotation.x = -Math.PI / 2; glow.position.set(-.1, .02, 0); glow.renderOrder = 5; g.add(glow);
    const face = textPlane(512, 256, 1.5, .75, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(60,44,30,.6)'; c.lineWidth = 5; c.beginPath(); c.moveTo(120, 20); c.lineTo(w - 24, 20); c.lineTo(w - 24, h - 20); c.lineTo(120, h - 20); c.lineTo(24, h / 2); c.closePath(); c.stroke();
      let f = 96; c.font = `${f}px ${FONT_CARVED}`; engrave(c, 'VITRINE', w / 2 + 40, h / 2 + 4, f); });
    Object.assign(face.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); face.receiveShadow = false; face.renderOrder = 2; face.rotation.x = -Math.PI / 2; face.position.set(.05, .148, 0); face.userData.redraw(); g.add(face);
    g.userData = { m, glow }; scene.add(g); return g; })();
  let vtabKick = -9;
  function syncVtab(on, dt, t) { const u = vtab.userData, k = on ? .5 + .5 * Math.sin(t * 3.2) : 0, kk = Math.max(0, 1 - (t - vtabKick) / .6);
    u.m.emissiveIntensity += ((on ? .25 + .3 * k : 0) - u.m.emissiveIntensity) * Math.min(1, dt * 8); u.glow.material.opacity += ((on ? .45 + .4 * k : 0) - u.glow.material.opacity) * Math.min(1, dt * 8);
    vtab.position.x = VTAB_POS.x - (on ? .08 * k : 0) - Math.sin(kk * Math.PI) * .18; vtab.scale.setScalar(1.5 * (1 + Math.sin(kk * Math.PI) * .12)); }

  // floating labels: carved plate that rises and fades ("+1", building names)
  const floaters = [], fcache = {};
  function floater(txt, pos, t, color = PAL.loam, wide = false) {
    const CW = wide ? 640 : 320; let tx = fcache[txt + color + CW];
    if (!tx) {
      const c = document.createElement('canvas'); c.width = CW; c.height = 128; const g = c.getContext('2d');
      g.fillStyle = 'rgba(217,203,176,.94)'; g.beginPath(); g.roundRect(6, 6, CW - 12, 116, 26); g.fill(); g.strokeStyle = PAL.loam; g.lineWidth = 5; g.stroke();
      g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 84; g.font = `700 ${f}px ${FONT_NUM}`;
      while (g.measureText(txt).width > CW - 50 && f > 30) { f -= 4; g.font = `700 ${f}px ${FONT_NUM}`; }
      g.fillText(txt, CW / 2, 68); tx = fcache[txt + color + CW] = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, fog: false, depthTest: false, transparent: true }));
    sp.scale.set(.01, .01, 1); sp.renderOrder = 11; sp.position.copy(pos); scene.add(sp); floaters.push({ sp, from: pos.clone(), t0: t, wide });
  }
  // onboarding hints: a slow ochre breathing ring on a hex, or beneath a villager
  const hintRing = new THREE.Mesh(new THREE.RingGeometry(S * .7, S * .88, 6), new THREE.MeshBasicMaterial({ color: PAL.ochre, transparent: true, side: THREE.DoubleSide, fog: false, depthTest: false }));
  hintRing.rotation.set(-Math.PI / 2, 0, Math.PI / 2); hintRing.renderOrder = 8; hintRing.visible = false; scene.add(hintRing);
  const hintVill = new THREE.Mesh(new THREE.RingGeometry(.32, .42, 20), new THREE.MeshBasicMaterial({ color: PAL.ochre, transparent: true, side: THREE.DoubleSide, fog: false, depthTest: false }));
  hintVill.rotation.x = -Math.PI / 2; hintVill.renderOrder = 8; hintVill.visible = false; scene.add(hintVill);

  // idle life: hearth smoke curling off the Hall roof, and a sun that drifts slowly through the day
  const hearth = []; { const hp = hexPos(0, 0); for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(.15, 8, 6), new THREE.MeshStandardMaterial({ color: '#e4dccb', transparent: true, roughness: 1, depthWrite: false })); p.castShadow = false; p.userData.ph = i / 7; scene.add(p); hearth.push(p); } hearth.base = V3(hp.x + .5, TOP + 1.9, hp.z - .35); }
  function idleLife(s, t) {
    const on = !s.paused && foldF < .2 && visitE < .5;
    hearth.forEach(p => { const ph = (p.userData.ph + t * .11) % 1, o = on ? (1 - ph) * .5 * Math.min(1, ph * 6) : 0, sw = Math.sin(t * .7 + ph * 5) * .05 + ph * .5;
      p.visible = o > .02; p.position.set(hearth.base.x + sw + ph * .35, hearth.base.y + ph * 1.7, hearth.base.z + Math.cos(ph * 6 + p.userData.ph * 9) * .06); p.scale.setScalar(.5 + ph * 1.7); p.material.opacity = o; });
    const d = Math.sin(t * .055) * 10, b = Math.sin(t * .035 + 1) * 1.6; if (Math.abs(d - sunDrift) > .01 || Math.abs(b - sunBob) > .01) { sunDrift = d; sunBob = b; applySun(); }
  }
  function sync(s, dt, t, sel, ui = {}) {
    ensureVillagers(s.villagers.length); vill.forEach((m, i) => { const on = i < s.villagers.length; if (!on) { m.visible = false; m.userData.gone = true; flags[i].visible = false; } else if (m.userData.gone) { m.userData.gone = false; m.visible = true; } });
    for (const k in cultureViews) { const u = cultureViews[k].g.userData, e = ui.visit && ui.visit.id === k ? ui.visit.e : 0; { const sd = k === 'river' ? -1 : 1; u.lab.position.set(sd * .45 * (1 - e), .016, .8 + .4 * e); u.lab.scale.setScalar(.78 + .04 * e); u.ve = e; } u.plab.visible = e > .5; }
    applyLooks(s, dt, t); syncVtab(!!ui.vtabGlow, dt, t);
    setDusk(ui.dusk || 0); lampMat.emissiveIntensity = dusk * 2.2 + lanternA * (1.4 + .3 * Math.sin(t * 2.2)); lampLight.intensity = dusk * 90 + lanternA * 16;
    // odometer counters
    let dirty = s.hall.level + ('' + caps(s).storage) !== lastS;
    { const on = !!s.oreSeen; if (on !== oreOn.v) { oreOn.v = on; dirty = true; } }
    for (const k of ['grain', 'timber', 'stone', 'goods', 'ore']) {
      const tg = k === 'goods' ? (disp.goodsTarget || 0) : (s.stock[k] || 0); if (!(disp[k] >= 0)) disp[k] = 0;
      disp[k] += (tg - disp[k]) * Math.min(1, dt * 8); if (Math.abs(tg - disp[k]) < .01) disp[k] = tg;
      const r = Math.round(disp[k] * 20); if (r !== shown[k]) { shown[k] = r; dirty = true; }
    }
    if (dirty) { capShown = caps(s).storage; lastS = s.hall.level + '' + caps(s).storage; counters.userData.redraw(); }
    const fs = JSON.stringify([s.hall.level, s.stock]); if (fs !== foundSig) { foundSig = fs; found.userData.redraw(s); }
    found.visible = !pegs.children.some(g => g.userData.peg.hall);
    if (synced && lastLevel >= 0 && s.hall.level > lastLevel) onEvent('upgrade');
    lastLevel = s.hall.level;
    // terrain changes (forest cleared, forest regrown)
    const ts = s.hexes.map(h => h.terrain[0]).join('');
    if (ts !== terrSig) {
      const first = terrSig === ''; terrSig = ts; assignSlots(s);
      if (!first) s.hexes.forEach(h => { const k = key(h.q, h.r), tr = props[k].children[0];
        if (h.terrain === 'plain' && treeFall[k] === undefined && tr?.visible && tr.children.length) { treeFall[k] = t; delete treeGrow[k]; }
        if (h.terrain === 'forest' && tr && !tr.visible && tr.children.length) { delete treeFall[k]; treeGrow[k] = t; tr.visible = true; tr.rotation.z = 0; tr.scale.setScalar(.001); onEvent('regrow'); }
      });
    }
    for (const k in treeGrow) { const a = Math.min(1, (t - treeGrow[k]) / 1.6), tr = props[k].children[0]; tr.scale.setScalar(Math.max(.001, easeOutBack(a))); if (a >= 1) { tr.scale.setScalar(1); delete treeGrow[k]; } }
    for (const k in treeFall) { const a = Math.min(1, (t - treeFall[k]) / .7); const tr = props[k].children[0]; tr.scale.setScalar(Math.max(.001, 1 - easeInOut(a))); tr.rotation.z = a * .6; if (a >= 1) tr.visible = false; }
    // hex lift
    for (const h of s.hexes) {
      const k = key(h.q, h.r), want = sel && sel.q === h.q && sel.r === h.r ? 0.12 : 0, cur = lift[k] || 0;
      if (cur !== want) {
        const a = liftT[k] = Math.min(1, (liftT[k] ?? 0) + dt / 0.22);
        const from = want > 0 ? 0 : 0.12; lift[k] = from + (want - from) * (want > 0 ? easeOutBack(a) : easeOut(a));
        if (a >= 1) { lift[k] = want; liftT[k] = 0; }
        setHexMatrix(h); props[k].position.y = TOP + lift[k];
        if (buildingAnim[k]?.mesh) buildingAnim[k].mesh.position.y = TOP + lift[k];
      }
    }
    if (sel) { const p = hexPos(sel.q, sel.r); ring.position.set(p.x, TOP + 0.012 + (lift[key(sel.q, sel.r)] || 0), p.z); ring.visible = true; } else ring.visible = false;
    ring.material.color.set(PAL.ochre).multiplyScalar(0.85 + 0.15 * Math.sin(t * 4));
    hallFlag.userData.cloth.rotation.y = Math.sin(t * 2.6) * .4 + Math.sin(t * 5.1) * .12; hallFlag.userData.cloth.rotation.z = Math.sin(t * 3.1) * .08;
    // Hall growth and the wall rolling outward
    hallM.userData.wing.visible = s.hall.level >= 2; hallM.userData.tower.visible = s.hall.level >= 3;
    const wantR = s.hall.level * SQ3 + .87;
    if (wantR !== wallTo) { wallFrom = wallR; wallTo = wantR; wallT = 0; }
    if (wallT < 1) { wallT = Math.min(1, wallT + dt / 1.1); wallR = wallFrom + (wallTo - wallFrom) * easeOutBack(wallT); wall.scale.set(wallR, 1, wallR); }
    // buildings
    for (const h of s.hexes) {
      const k = key(h.q, h.r); let a = buildingAnim[k];
      if (a && (!h.building || a.kind !== h.building)) { scene.remove(a.mesh); delete buildingAnim[k]; a = null; if (synced && !h.building) onEvent('raze'); }
      if (h.building && !a) {
        const m = makeMini(h.building), p = hexPos(h.q, h.r);
        m.position.set(p.x, TOP + (lift[k] || 0), p.z); scene.add(m);
        const sc = new THREE.Group();
        for (const [x, z] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) sc.add(cyl(.03, .03, .8, M.wood, x, .4, z, 5));
        m.add(shadowed(sc));
        a = buildingAnim[k] = { mesh: m, scaffold: sc, t0: t, kind: h.building };
        if (synced) { onEvent('build'); pulse(h.q, h.r, t, '#7E8B5E'); floater(BUILDINGS[h.building].label, new THREE.Vector3(p.x, TOP + 1.5, p.z), t); }
        for (const [dq, dr] of DIRS) { const n = hexAt(s, h.q + dq, h.r + dr); if (n && n.building === h.building) nod[key(n.q, n.r)] = t + 0.5; }
      }
      if (a) {
        const u = (t - a.t0) / 1.0;
        a.mesh.children.forEach(c => { if (c !== a.scaffold) c.scale.y = u < .45 ? Math.max(.001, u / .45 * .85) : easeOutBack(Math.min(1, (u - .45) / .55)) * .15 + .85; });
        a.scaffold.visible = u < .6 || h.razing != null;
        const n = nod[k]; a.mesh.rotation.z = n && t > n && t < n + .4 ? Math.sin((t - n) / .4 * Math.PI * 2) * .06 : 0;
        if (h.razing != null) { a.scaffold.visible = true; a.mesh.rotation.z = Math.sin(t * 30) * .02; a.mesh.scale.setScalar(Math.max(.05, h.razing / 3)); } else a.mesh.scale.setScalar(1);
        if (a.mesh.userData.sails) a.mesh.userData.sails.rotation.z = t * (s.paused ? 0 : .8);
      }
      if (h.clear != null) { const g = props[k]; g.children[0].rotation.z = Math.sin(t * 20) * .04 * (h.clear / 6); }
      const wv = d => { const x = d - (t - ripT) * 3.2; return t - ripT < 3.4 ? Math.exp(-x * x / 2.4) : 0; };
      if (h.terrain === 'meadow') props[k].children.forEach(c => { if (c.userData.sway !== undefined) { c.rotation.z = Math.sin(t * 1.9 - c.userData.hd * .7) * .5 + .12 + Math.sin(t * 2.7 + c.userData.sway) * .1 + wv(c.userData.hd) * .75; c.rotation.x = Math.sin(t * .9 - c.userData.hd * .5 + c.userData.sway) * .12; } });
      else if (h.terrain === 'forest' && treeGrow[k] === undefined && props[k].children[0].visible && h.clear == null) props[k].children[0].children.forEach((c, j) => { c.rotation.z = Math.sin(t * 1.4 + j * 1.9 + h.q) * .05 + wv(props[k].userData.hd) * .14; });
    }

    // charter panels, rim word, refinery and its carriers
    { const ch = s.charter, car = ch.carving, L2 = s.hall.level >= 2;
      if (L2 && !panelsOpen) { panelsT = synced ? t : t - 9; if (synced) onEvent('grind'); } panelsOpen = L2;
      const chosen = car ? car.to : ch.kind;
      smithOpen = L2; KINDS.forEach((k, i) => {
        const p = panels[k], lock = !L2 || (k === 'smith' && !s.oreSeen && chosen !== 'smith'), phase = lock ? 'sealed' : chosen === k ? 'glow' : chosen ? 'sunk' : 'out';
        if (phase !== p.phase || (k === 'smith' && p.so !== L2)) { p.phase = phase; p.so = L2; p.face.userData.redraw(phase); }
        const wantY = phase === 'out' ? .5 : phase === 'glow' ? .56 : 0, wantT = phase === 'out' ? .87 : phase === 'glow' ? .92 : 0;
        const a = (t - panelsT - i * .35) / 1.2; let sx = 0;
        if (L2 && a < 1.05 && wantY > 0) { const e = Math.max(0, Math.min(1, a)); p.y = wantY * easeOutBack(e) - (a < .25 && a > 0 ? .05 * Math.sin(a / .25 * Math.PI) : 0); p.tilt = wantT * easeOut(e); sx = a > 0 ? Math.sin(t * 60) * .025 * (1 - Math.min(1, a)) : 0; }
        else { const kk = Math.min(1, dt * 6); p.y += (wantY - p.y) * kk; p.tilt += (wantT - p.tilt) * kk; }
        const tp = t - panelTapT, hop = panelTapK === k && tp < .35 ? Math.sin(tp / .35 * Math.PI) * .1 : 0;
        p.slabG.position.set(sx, .016 + p.y + hop, 0); p.slabG.rotation.x = p.tilt;
        p.face.material.emissiveMap = p.face.material.map;
        p.face.material.emissiveIntensity = phase === 'glow' ? (car ? .3 + .18 * Math.sin(t * 3.4) : .22 + .06 * Math.sin(t * 2)) : 0;
      });
      let word = ch.kind ? CHARTERS[ch.kind].label : '', reveal = ch.kind ? 1 : 0, phase = 0;
      if (car) { const p = car.t / car.dur; phase = 1;
        if (car.from && p < .3) { word = CHARTERS[car.from].label; reveal = 1 - p / .3; phase = 2; }
        else { word = CHARTERS[car.to].label; reveal = car.from ? (p - .3) / .7 : p; } }
      const sg = word + Math.round(reveal * 120); if (sg !== bandSig) { bandSig = sg; band.userData.redraw(word, reveal); }
      chisel.visible = !!car && !s.paused;
      if (chisel.visible) { const w = bandExtent(word), tap = Math.max(0, Math.sin(t * 13));
        chisel.scale.setScalar(1.5); chisel.position.set(-w / 2 + w * reveal, .012 + tap * .04, BAND.z + .02); chisel.rotation.set(.5 + tap * .12, 0, phase === 2 ? -.4 : .12);
        const tk = Math.floor(t * 4); if (tk !== lastTick) { lastTick = tk; if (synced) onEvent('chisel'); } }
      const rf = s.refinery, on = rf.on && !!rf.good;
      if (on && !rfOn) { rfT = synced ? t : t - 9; if (synced) onEvent('build'); } rfOn = on; rfRoot.visible = on && visitE < .5; padLabel.visible = visitE < .5;
      if (rf.made < lastMade || lastMade < 0) { lastMade = rf.made; carriers.forEach(c => scene.remove(c.m)); carriers.length = 0; }
      { const pt = on ? ({ granary: 'OVEN', timberwright: 'SAWPIT', mason: 'DERRICK', smith: 'FORGE' })[rf.good] : 'REFINERY'; if (pt !== padTxt) { padTxt = pt; padLabel.userData.redraw(pt); } }
      if (on) {
        if (rf.good !== rfCur) { if (rfCur && synced) rfT = t; rfCur = rf.good; for (const k in rfs) rfs[k].visible = k === rfCur; }
        const cf = CHARTERS[rf.good], kk = t - rfKick; rfRoot.scale.setScalar(Math.max(.001, easeOutBack(Math.min(1, (t - rfT) / .9))) * (kk < .5 && kk > 0 ? 1 + (kk < .12 ? -kk / .12 * .06 : Math.sin((kk - .12) / .38 * Math.PI) * .14) : 1));
        const working = !ch.carving && s.stock[cf.res] >= cf.need && rf.goods < GOODS_CAP && !s.paused;
        rfWork += ((working ? 1 : 0) - rfWork) * Math.min(1, dt * 3);
        const ud = rfs[rfCur].userData; if (ud.ch2) ud.ch2.visible = hasUp(s, 'twinovens');
        if (ud.smoke) ud.smoke.forEach(p => { const ph = (p.userData.ph + t * .2) % 1, o = rfWork * (1 - ph) * .75 * Math.min(1, ph * 5);
          p.visible = o > .02; p.position.set(ud.top.x + ph * .45 + Math.sin(ph * 7 + p.userData.ph * 6) * .07, ud.top.y + .1 + ph * 1.5, ud.top.z); p.scale.setScalar(.5 + ph * 1.5); p.material.opacity = o; });
        if (ud.bel) { ud.bel.scale.x = 1 - rfWork * (.5 + .5 * Math.sin(t * 6)) * .22; ud.coal.emissiveIntensity = .5 + rfWork * (.7 + .3 * Math.sin(t * 9)); }
        if (ud.saw) ud.saw.position.y = .95 + (Math.sin(t * 5) * .5 + .5) * .3 * rfWork;
        if (ud.boom) { ud.boom.rotation.y = Math.sin(t * .8) * .5 * rfWork; const L = 1 + Math.sin(t * 1.6) * .3 * rfWork; ud.rope.children[0].scale.y = L; ud.rope.children[0].position.y = -.5 * L; ud.blk.position.y = -L; }
        if (rf.made > lastMade) { for (let n = lastMade; n < rf.made; n++) { const m = makeVillager(); m.visible = false; scene.add(m); m.userData.carry.visible = true; m.userData.carry.scale.setScalar(1.4); m.userData.carry.position.y = .76;
            m.userData.carry.material = rf.good === 'granary' ? M.thatch : rf.good === 'timberwright' ? M.wood : rf.good === 'smith' ? M.dark : M.wall; carriers.push({ m, u: -(n - lastMade) * 2.6 - 1.0 }); }
          lastMade = rf.made; rfKick = t; if (synced) onEvent('made'); }
      }
      // carriers walk the unit out along the rim to the fourth drum, then it arcs in
      for (let i = carriers.length - 1; i >= 0; i--) { const c = carriers[i]; if (!s.paused) c.u += dt * 3.2;
        if (c.u >= pathTot) { const f = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .3), c.m.userData.carry.material); scene.add(shadowed(f));
          fliers.push({ m: f, from: c.m.position.clone().setY(c.m.position.y + .8), to: drumWorld(3), t0: t, goods: true }); scene.remove(c.m); carriers.splice(i, 1); continue; }
        c.m.visible = c.u > 0 && visitE < .5 && !foldF; if (c.u <= 0) { c.m.position.copy(carrierPath[0]); c.m.position.y = TOP; continue; }
        let d = c.u, j = 0; while (j < pathLen.length - 1 && d > pathLen[j]) { d -= pathLen[j]; j++; }
        const A = carrierPath[j], B = carrierPath[j + 1], e = d / pathLen[j], x = A.x + (B.x - A.x) * e, z = A.z + (B.z - A.z) * e;
        c.m.position.set(x, groundY(z) + Math.abs(Math.sin(c.u * 4.5)) * .05, z); const fa = Math.atan2(B.x - A.x, B.z - A.z), df = ((fa - c.m.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.m.rotation.y += df * Math.min(1, dt * 8);
        c.m.userData.body.rotation.x = .1; c.m.userData.tool.rotation.z = -.2 - .2 * Math.sin(c.u * 4.5); }
      const transit = carriers.length + fliers.filter(f => f.goods).length;
      disp.goodsTarget = Math.max(0, rf.goods - transit); const gl = on ? CHARTERS[rf.good].good.toUpperCase() : ''; if (gl !== goodsLabel) { goodsLabel = gl; shown.goods = -2; }
    }
    // surplus stacks beside the storehouse
    const sp = hexPos(0, 1), spx = { grain: -.55, timber: 0, stone: .55 };
    for (const k of ['grain', 'timber', 'stone']) {
      const n = Math.min(12, Math.floor(s.surplus[k] / 3) + (s.surplus[k] > 0 ? 1 : 0));
      if (n !== surplusCount[k]) {
        surplusCount[k] = n;
        surplusG.children.filter(c => c.userData.k === k).forEach(c => surplusG.remove(c));
        for (let i = 0; i < n; i++) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(.26, .12, k === 'timber' ? .36 : .26), k === 'grain' ? M.thatch : k === 'timber' ? M.wood : M.stone);
          b.position.set(sp.x + spx[k] + ((i % 2) - .5) * .08, TOP + .06 + Math.floor(i / 2) * .12, sp.z - .2);
          b.userData.k = k; surplusG.add(shadowed(b));
        }
      }
    }
    // villagers
    s.villagers.forEach((v, i) => {
      const m = vill[i], d = m.userData, vs = vstate[i], hp0 = hexPos(v.at.q, v.at.r);
      let x = hp0.x, z = hp0.z, bob = 0, tx = null, wander = null;
      const atHall = v.at.q === 0 && v.at.r === 0 && !v.next && v.task === 'idle';
      const ang = i * 2.1 + 0.5;
      if (v.next) { const np = hexPos(v.next.q, v.next.r), e = easeInOut(v.t); x += (np.x - x) * e; z += (np.z - z) * e; tx = [np.x - hp0.x, np.z - hp0.z]; bob = Math.abs(Math.sin(v.t * Math.PI * 2)) * .06; }
      else {
        const idle = v.task === 'idle' && !s.paused, ph = t * .8 + i * 2.1, a2 = ang, r0 = atHall ? .95 : .3;
        if (idle && atHall) { // pace along the Hall's south front, turning at each end
          x += Math.sin(ph) * (1.2 + .25 * (i % 3)); z += .9 + (i % 3) * .22 + Math.cos(ph * .5) * .08;
          wander = Math.cos(ph) > 0 ? Math.PI / 2 : -Math.PI / 2; bob = Math.abs(Math.sin(t * 8 + i)) * .06;
        } else {
          x += Math.cos(a2) * r0; z += Math.sin(a2) * r0 + (atHall ? .2 : 0);
          if (idle) { const sw = Math.sin(t * .42 + i * 1.9), da = Math.cos(t * .42 + i * 1.9); x += -Math.sin(a2) * sw * .36; z += Math.cos(a2) * sw * .36; if (Math.abs(da) > .2) { wander = Math.atan2(-Math.sin(a2) * Math.sign(da), Math.cos(a2) * Math.sign(da)); bob = Math.abs(Math.sin(t * 5.2 + i)) * .045; } }
        }
      }
      const tgt = v.target ? hexPos(v.target.q, v.target.r) : null;
      if (tx) vs.face = Math.atan2(tx[0], tx[1]); else if (tgt && !atHall) vs.face = Math.atan2(tgt.x - x, tgt.z - z);
      else if (wander !== null) vs.face = wander;
      else if (sel) { const sp2 = hexPos(sel.q, sel.r); vs.face = Math.atan2(sp2.x - x, sp2.z - z); }
      if (vs.px === undefined) { vs.px = x; vs.pz = z; } const kk = Math.min(1, dt * 12); vs.px += (x - vs.px) * kk; vs.pz += (z - vs.pz) * kk; x = vs.px; z = vs.pz;
      const df = ((vs.face - m.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; m.rotation.y += df * Math.min(1, dt * 8);
      const hung = s.stock.grain <= 0;
      const crouchWant = s.paused ? 1.6 : v.task === 'crouch' ? 1 : 0; vs.crouch += (crouchWant - vs.crouch) * Math.min(1, dt * 14);
      const sy = 1 - vs.crouch * .22; let lean = 0, swing = 0;
      if (v.task === 'work' && !s.paused) { swing = Math.sin(t * 7.5 + i) * .6; lean = .15; }
      d.body.scale.y = sy; d.body.rotation.x = lean + (hung ? .25 : 0);
      d.tool.rotation.z = v.task === 'work' ? -.4 + swing : -.2 - (v.next ? .2 : 0);
      const hop = Math.max(0, 1 - (t - vs.hop) / .35), hopY = hop > 0 ? Math.sin((1 - hop) * Math.PI) * .22 : 0;
      m.position.set(x, TOP + (lift[key(v.at.q, v.at.r)] || 0) + bob + hopY, z); m.scale.setScalar(1.35 * Math.max(.001, (1 - visitE * 1.05) * (v.task === 'tun' ? 0 : 1)));
      const wh = v.task === 'work' && !v.next ? hexAt(s, v.at.q, v.at.r) : null, cr = v.carry || (wh && !v.dig && RES_OF[wh.terrain]);
      d.carry.visible = !!cr; d.carry.scale.setScalar(v.carry ? 1.9 : 1.15);
      if (cr) { d.carry.material = cr === 'shard' ? shardMats[v.carryTier || 0] : cr === 'timber' ? M.wood : cr === 'stone' ? M.stone : M.thatch; d.carry.position.y = (v.carry ? .78 : .66) + Math.sin(t * 6) * .01; }
      if (v.carry === 'shard' && vs.carry !== v.carry) { // a shard is carried away west, to the vitrine
        const f = new THREE.Mesh(new THREE.BoxGeometry(.32, .12, .32), shardMats[v.carryTier || 0]); scene.add(shadowed(f)); fliers.push({ m: f, from: new THREE.Vector3(x, TOP + .8, z), to: shardDest.clone(), t0: t, shard: true });
        onEvent('shard', v.carryTier || 0); floater('+1 SHARD', new THREE.Vector3(x, TOP + .95, z), t, '#5B4632', true);
      } else if (v.carry && v.carry !== 'shard' && vs.carry !== v.carry) { // a unit lands: the carried item arcs to its counter drum
        const k = ['grain', 'timber', 'stone'].indexOf(v.carry), f = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .3), v.carry === 'timber' ? M.wood : v.carry === 'stone' ? M.stone : M.thatch);
        scene.add(shadowed(f)); fliers.push({ m: f, from: new THREE.Vector3(x, TOP + .8, z), to: drumWorld(k), t0: t });
        onEvent('gather', v.carry); floater('+1', new THREE.Vector3(x, TOP + .95, z), t, v.carry === 'grain' ? '#6f5a1c' : v.carry === 'stone' ? '#4F5F6B' : PAL.loam);
      }
      vs.carry = v.carry;
      const fl = flags[i], on = !!v.target && v.task !== 'idle' && v.task !== 'tun' && !v.tun;
      fl.visible = on; if (on) { const tp = hexPos(v.target.q, v.target.r); fl.position.set(tp.x + .55, TOP + (lift[key(v.target.q, v.target.r)] || 0), tp.z - .45 + (i % 3) * .1);
        fl.userData.cloth.rotation.y = Math.sin(t * 5 + i) * .35; const grow = Math.min(1, (t - (vs.flagT || (vs.flagT = t))) / .3); fl.scale.setScalar(easeOutBack(grow)); } else vs.flagT = 0;
    });
    for (let i = fliers.length - 1; i >= 0; i--) {
      const f = fliers[i], a = (t - f.t0) / .8;
      if (a < 0) { f.m.visible = false; continue; } f.m.visible = !foldF;
      if (a >= 1) { scene.remove(f.m); fliers.splice(i, 1); if (!f.shard) onEvent('land'); continue; }
      const e = easeInOut(a); f.m.position.lerpVectors(f.from, f.to, e); f.m.position.y += Math.sin(a * Math.PI) * (f.shard ? 3.2 : 2.2); f.m.rotation.y = a * 6; f.m.scale.setScalar(1 - a * .5);
    }
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i], a = (t - p.t0) / .9;
      if (a >= 1) { scene.remove(p.m); p.m.geometry.dispose(); p.m.material.dispose(); pulses.splice(i, 1); continue; }
      p.m.scale.setScalar((.8 + easeOut(a) * 1.0) * p.size); p.m.material.opacity = 1 - a * a;
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i], a = (t - f.t0) / 1.1;
      if (a >= 1) { scene.remove(f.sp); f.sp.material.dispose(); floaters.splice(i, 1); continue; }
      const grow = easeOutBack(Math.min(1, a / .2)); f.sp.scale.set((f.wide ? 3.8 : 1.9) * grow, .76 * grow, 1);
      f.sp.position.set(f.from.x, f.from.y + easeOut(a) * .9, f.from.z); f.sp.material.opacity = a < .65 ? 1 : 1 - (a - .65) / .35;
    }
    // onboarding hint rings
    const hx = hint && hint.hex, pulseA = .5 + .5 * Math.sin(t * 3.2);
    hintRing.visible = !!hx && !s.paused;
    if (hx) { const p = hexPos(hx.q, hx.r); hintRing.position.set(p.x, TOP + .03, p.z); hintRing.scale.setScalar(.92 + pulseA * .12); hintRing.material.opacity = .45 + pulseA * .5; }
    const hv = hint && hint.villager != null ? vill[hint.villager] : null;
    hintVill.visible = !!hv && !s.paused;
    if (hv) { hintVill.position.set(hv.position.x, hv.position.y + .03, hv.position.z); hintVill.scale.setScalar(1 + pulseA * .35); hintVill.material.opacity = .5 + pulseA * .5; }
    // pegs pop-in, and a shake when unaffordable
    pegs.children.forEach(p => { const a = Math.min(1, (t - p.userData.t0) / .3); p.scale.setScalar(Math.max(.001, easeOutBack(a))); p.scale.multiplyScalar(hint && hint.pegs && p.userData.peg.afford ? 1 + .08 * Math.sin(t * 6) : 1); p.rotation.z = t - shake < .4 && !p.userData.peg.afford ? Math.sin((t - shake) * 40) * .12 * (1 - (t - shake) / .4) : 0; });
    // bell: eased swing after a tap (small pull-back first), muted = cloth wrapped and still
    clothK += ((ui.muted ? 1 : 0) - clothK) * Math.min(1, dt * 8); cloth.visible = clothK > .03; cloth.scale.setScalar(.6 + .4 * easeInOut(clothK)); cloth.scale.y = easeInOut(clothK);
    { const tau = t - bellT, amp = ui.muted ? .22 : .7, ant = Math.min(1, tau / .14);
      bellPivot.rotation.z = tau < 3 ? -Math.sin(ant * Math.PI) * .12 * (tau < .14 ? 1 : 0) + Math.sin(Math.max(0, tau - .14) * 10) * amp * Math.exp(-Math.max(0, tau - .14) * 2.4) * easeOut(Math.min(1, tau / .3)) : (ui.muted ? 0 : Math.sin(t * 1.2) * .035);
      clapper.position.x = Math.sin(Math.max(0, tau) * 10 + 1.2) * .1 * Math.exp(-Math.max(0, tau) * 2.4) * (ui.muted ? .2 : 1); }
    const bt = ui.muted ? 'HUSHED' : 'BELL'; if (bt !== bellTxt) { bellTxt = bt; bellLabel.userData.redraw(bt); }
    // sundial and ledger
    const txt = s.paused ? 'DAWN' : 'REST'; if (txt !== sdTxt) { sdTxt = txt; sdLabel.userData.redraw(txt); }
    ledgerOpen += ((ui.ledger ? 1 : 0) - ledgerOpen) * Math.min(1, dt * 7); const lo = easeInOut(Math.min(1, Math.max(0, ledgerOpen)));
    book.position.lerpVectors(LEDGER_POS, ledgerOpenPos, lo); book.scale.setScalar(1.3 + lo * 6.15); book.rotation.x = lo * 0.49; // tilts toward the camera
    page.visible = lo > .02 || true; const ps = (ui.status || '') + (ui.ledger ? '1' : '0'); if (ps !== pageSig) { pageSig = ps; drawPage(ui.status || 'Saved on this device', !!ui.ledger); }
    foldF = ui.fold || 0; const ripe = !!ui.mature; if (ripe !== sealRipe) { sealRipe = ripe; sealFace.userData.redraw(ripe); seal2Face.userData.redraw(ripe); if (ripe && synced) onEvent('seal'); }
    { const tp = t - sealTapT, hop = tp >= 0 && tp < .4 ? Math.sin(tp / .4 * Math.PI) : 0; sealMat.emissiveIntensity = ripe ? .5 + .35 * Math.sin(t * 2.4) + hop * .6 : hop * .3; const sk = 1 + hop * .14 + (ripe ? .03 * Math.sin(t * 2.4) : 0); sealG.scale.setScalar(sk); seal2.scale.setScalar(1.45 * sk); }
    { const on = !!ui.reseedable, tp = t - seal3Tap, hop = tp >= 0 && tp < .4 ? Math.sin(tp / .4 * Math.PI) : 0; seal3.visible = seal3Lab.visible = on; seal3.scale.setScalar(1.45 * (1 + hop * .16)); seal3Face.rotation.z = (ui.reseedArmed ? t * 1.6 : 0) + hop * 1.2; seal3Mat.emissiveIntensity = ui.reseedArmed ? .5 + .3 * Math.sin(t * 6) : .15 + hop * .5; }
    idleLife(s, t); visitE = ui.visit ? ui.visit.e : 0; visitK = ui.visit ? ui.visit.id : null; syncTrade(s, dt, t); syncStances(s, dt, t, ui); syncBlueprints(s, dt, t, ui);
    ledgerLabel.visible = lo < .05; book.userData.open = lo; synced = true;
  }

  function showPegs(list, t) {
    pegs.clear();
    for (const o of list) {
      const g = new THREE.Group(), p = hexPos(o.q, o.r); g.position.set(p.x, TOP, p.z);
      const mini = makeMini(o.kind); mini.scale.setScalar(o.hall ? .95 : .5); g.add(mini);
      if (o.hall) { const base = cyl(.62, .7, .1, o.afford ? M.ochre : M.pale, 0, .04, 0, 16), rim = cyl(.72, .72, .05, M.dark, 0, .0, 0, 16); g.add(shadowed(rim), shadowed(base)); mini.position.y = .08; }
      if (!o.afford) mini.traverse(c => { if (c.isMesh) c.material = M.pale; });
      g.add(cyl(.03, .03, o.hall ? 1.0 : .9, M.wood, 0, o.hall ? .5 : .45, .25, 5));
      const tag = makeTag(o.lines, o.afford); if (o.hall) { tag.scale.multiplyScalar(.9); tag.position.set(0, 1.25, .25); } else tag.position.set(0, 1.35, .25); g.add(tag);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .7; g.add(hit);
      g.userData = { t0: t, peg: o, hit }; pegs.add(g);
    }
  }
  const shakePegs = t => { shake = t; };
  const panelTap = (kind, txt, t) => { panelTapT = t; panelTapK = kind; const p = panels[kind].grp.position; pulseAt(p.x, p.z, t, '#C8963E', 1.5, .1); floater(txt, new THREE.Vector3(p.x, 1.2, p.z - .6), t, PAL.loam, true); };
  const tradeTap = (txt, x, z, t, screen = false) => { pulseAt(x, z, t, '#C8963E', 1.6, .1); toast.userData.redraw({ tone: 'ok', lines: [txt] }); toastT = t; toastScreen = screen; toastW.set(x, .02, z + 1.4); };
  const refineryTap = (txt, t) => { rfKick = t; pulseAt(sitePos.x, sitePos.z, t, "#C8963E", 2.2, TOP + .14); pulseAt(sitePos.x, sitePos.z, t + .15, "#C8963E", 1.4, TOP + .14); floater(txt, new THREE.Vector3(sitePos.x, TOP + 2.8, sitePos.z), t, PAL.loam, true); };
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ripple = t => { ripT = t; }; const ringBell = t => { bellT = t; };
  // P3 M2: a different settlement became the live tile: rebuild per-hex props and drop animation memory
  function reseed(s) {
    for (const k in props) { scene.remove(props[k]); delete props[k]; } for (const k in buildingAnim) { scene.remove(buildingAnim[k].mesh); delete buildingAnim[k]; }
    for (const o of [lift, liftT, nod, treeFall, treeGrow]) for (const k in o) delete o[k];
    buildProps(s.hexes); terrSig = ''; synced = false; lastMade = -1; rfOn = false; rfCur = null; carriers.forEach(c => scene.remove(c.m)); carriers.length = 0; foundSig = ''; lastS = -1; lastLevel = -1;
    for (const k of ['grain', 'timber', 'stone', 'ore']) disp[k] = s.stock[k] || 0; disp.goods = disp.goodsTarget || 0; surplusG.clear(); for (const k in surplusCount) surplusCount[k] = -1; }
  const hopVillager = (i, t) => { if (vstate[i]) vstate[i].hop = t; };
  // ---- P3: the Fold. Static rim furniture (plinth, drums, panels, cultures, roads, sundial...) is reparented so it can sink away; the tile world then scales into the region's centre socket.
  const KT = .42, rimG = new THREE.Group(); scene.add(rimG);
  { const keep = new Set([...Object.values(inst), ...Object.values(props), hallM, wall, pad, padLabel, rfRoot, ring, surplusG, hintRing, hintVill, lampLight, rimG, ...flags, ...vill, pegs, cargoG]);
    for (const c of [...scene.children]) if (!keep.has(c)) rimG.add(c); }
  let foldShown = -1;
  function setFold(f) { // 0 tile .. 1 region
    if (f === foldShown) return; foldShown = f;
    const a = easeInOut(Math.min(1, f / .35)), k = 1 + (KT - 1) * easeInOut(Math.max(0, Math.min(1, (f - .2) / .8)));
    rimG.position.y = -a * 5; rimG.visible = a < 1; scene.scale.setScalar(k); scene.position.y = 0;
  }
  function setFocus(z, ext, e, x = 0) { focusZ = z; focusX = x; sun.target.position.z = z; sun.target.position.x = x; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); sun.shadow.camera.updateProjectionMatrix(); realScene.fog.near = 70 + e * 60; realScene.fog.far = 170 + e * 60; applySun(); }
  const sealTap = t => { sealTapT = t; }, reseedTap = t => { seal3Tap = t; };
  const flyOre = (from, t0) => { const f = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .3), oreMat); scene.add(shadowed(f)); fliers.push({ m: f, from: from.clone(), to: drumWorld(4), t0 }); };
  return { flyOre, setFlood: k => { floodK = k; }, rimG, realScene, VTAB_POS, vtabKick: t => { vtabKick = t; }, wearKick: (sl, t) => { kick[sl] = t; }, SEAL_POS, SEAL2_POS, SEAL3_POS, reseedTap, root: scene, KT, setFold, setFocus, sealTap, PH, capMat, strataMats, strataH, sheetMat, makeSheet, showCargo, stackTap, setToastAnchor, setArrow, arrowHit, tradeTap, get cultureMeshes() { return Object.values(cultureViews).filter(c => c.g.visible).map(c => c.hit); }, stoneHits, rack, RACK_POS, bpFace, bpGroup, chiselTile, rackKick: rackKickFn, wsHit, cargoG, CULT, DEPOT, renderer, scene: realScene, camera, hopVillager, reseed, routePoint, panelTap, refineryTap, panelMeshes: KINDS.map(k => panels[k].hit), sitePosV: () => new THREE.Vector3(sitePos.x, TOP + 1.0, sitePos.z), ripple, ringBell, pulseAt, floater, setHint: h => { hint = h; }, setOnEvent: f => { onEvent = f; }, setSun, sync, showPegs, shakePegs, pulse, pegs, get vill() { return vill; }, page, book, resize, zFront, hexPos };
}
