// Drawing only: builds the lit relief diorama and syncs it from state. Never mutates state.
import * as THREE from 'three';
import { PAL, FONT_CARVED, FONT_NUM, SUN_ELEV, TEX } from './style.js';
import { RES_OF, hexAt, key, DIRS, HALL, BUILDINGS, costOk, CHARTERS, PALLET_CAP } from './state.js';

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
export const PLINTH = { w: 11.6, z0: -6.9, z1: 12.8, cap: 0.4 };
export const SLAB = { x: 0, y: 0.86, z: 10.5, w: 8.8, h: 2.4, tilt: 50 * Math.PI / 180 };
export const LEDGER_POS = new THREE.Vector3(-4.2, 0.2, 7.0), SUNDIAL_POS = new THREE.Vector3(4.2, 0.2, 7.0), BELL_POS = new THREE.Vector3(4.6, 0.2, -5.3);
export const CENTER_Z = (PLINTH.z0 + PLINTH.z1) / 2;
// ledger page buttons (canvas px), shared with main for hit-testing
export const PAGE = { w: 512, h: 698, buttons: { export: [40, 175, 432, 150], import: [40, 345, 432, 150], close: [40, 515, 432, 150] } };

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const col = c => new THREE.Color(c);
const loader = new THREE.TextureLoader();
function tex(name, repeat, srgb) {
  const t = loader.load(TEX + name); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(repeat, repeat); return t;
}
const pbr = (id, tint, repeat = 1, rough = 1, diffuse = true) => new THREE.MeshStandardMaterial({
  map: diffuse ? tex(id + '_Diffuse.jpg', repeat, true) : null, normalMap: tex(id + '_nor_gl.jpg', repeat), roughnessMap: tex(id + '_Rough.jpg', repeat),
  color: tint, roughness: rough });

function bevBox(w, h, d, b, material) {
  const sh = new THREE.Shape(); const x = (w - 2 * b) / 2, y = (d - 2 * b) / 2;
  sh.moveTo(-x, -y); sh.lineTo(x, -y); sh.lineTo(x, y); sh.lineTo(-x, y); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z);
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
}
function textPlane(w, h, pw, ph, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: t, roughness: .95 }));
  m.userData.redraw = (...a) => { draw(g, w, h, ...a); t.needsUpdate = true; };
  m.receiveShadow = true; return m;
}
const carve = (g, txt, x, y, size, align = 'center', fam = FONT_CARVED) => {
  g.font = `${size}px ${fam}`; g.textAlign = align; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,250,235,.75)'; g.fillText(txt, x + size * .035, y + size * .035);
  g.fillStyle = PAL.loam; g.fillText(txt, x, y);
};
// incised lettering straight into the stone: no plate, just a dark cut with a lit lower lip
const engrave = (g, txt, x, y, size, fam = FONT_CARVED) => {
  g.font = `${size}px ${fam}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,248,230,.7)'; g.fillText(txt, x + size * .03, y + size * .045);
  g.fillStyle = 'rgba(70,50,34,.92)'; g.fillText(txt, x, y);
  g.fillStyle = 'rgba(40,28,18,.55)'; g.fillText(txt, x - size * .012, y - size * .018);
};
function stoneLabel(pw, ph) {
  const m = textPlane(512, Math.round(512 * ph / pw), pw, ph, (g, w, h, txt) => { g.clearRect(0, 0, w, h); let f = h * .8; g.font = `${f}px ${FONT_CARVED}`;
    while (g.measureText(txt).width > w * .94 && f > 20) { f -= 4; g.font = `${f}px ${FONT_CARVED}`; } engrave(g, txt, w / 2, h / 2 + h * .03, f); });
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
  sp.scale.set(3.1, 1.55, 1); sp.renderOrder = 10; return sp;
}

const mat = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, flatShading: true });
const M = { stone: mat('#a9a392'), wood: mat('#7b5a3a'), thatch: mat('#b8923f'), leaf: mat('#4b6238'), wall: mat('#c8bba0'),
  body: mat(PAL.loam), scarf: mat(PAL.ochre), skin: mat('#c79a76'), plot: mat('#6e5a36'), crop: mat('#c9a845'),
  limeBox: mat(PAL.limestone, .95), pale: mat('#e6dcc6', .95), ochre: mat(PAL.ochre), dark: mat('#4a3a2a'), lichen: mat(PAL.lichen), blade: mat('#8da05a') };
const shadowed = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
const cyl = (r0, r1, h, m, x = 0, y = 0, z = 0, seg = 6) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); b.position.set(x, y, z); return b; };
const cone = (r, h, m, x, y, z, seg = 4, ry = Math.PI / 4) => { const b = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m); b.position.set(x, y, z); b.rotation.y = ry; return b; };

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
function makeVillager() {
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
function makeFlag() {
  const g = new THREE.Group(); g.add(cyl(.02, .02, .8, M.wood, 0, .4, 0, 5));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(.34, .2), new THREE.MeshStandardMaterial({ color: PAL.ochre, side: THREE.DoubleSide, roughness: .9 }));
  p.geometry.translate(.17, 0, 0); p.position.set(.02, .68, 0); g.add(p); g.userData.cloth = p; return g;
}

export function createWorld(canvas, state) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), BG = '#cbbf9e';
  scene.background = col(BG); scene.fog = new THREE.Fog(BG, 70, 170);
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 300);
  const hemi = new THREE.HemisphereLight('#efe2c6', PAL.slate, 0.75); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffd9a0', 2.6); scene.add(sun, sun.target); sun.target.position.set(0, 0, CENTER_Z);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 90 }); sun.shadow.bias = -0.0006;
  const SUNCOL = col('#ffd9a0'), DUSKCOL = col('#ff9a5a'), tmpC = new THREE.Color();
  let sunElev = SUN_ELEV, dusk = 0;
  const applySun = () => {
    const e = (sunElev + (4 - sunElev) * dusk) * Math.PI / 180, a = 235 * Math.PI / 180;
    sun.position.set(Math.cos(e) * Math.sin(a) * 35, Math.sin(e) * 35, CENTER_Z + Math.cos(e) * Math.cos(a) * 35);
    sun.color.copy(SUNCOL).lerp(DUSKCOL, dusk); sun.intensity = 2.6 - dusk * 1.5; hemi.intensity = .75 - dusk * .35;
    scene.background.set(BG).lerp(tmpC.set('#8d7f68'), dusk); scene.fog.color.copy(scene.background);
  };
  const setSun = e => { sunElev = e; applySun(); };
  const setDusk = d => { dusk = d; applySun(); }; applySun();

  // gallery floor, then plinth: bevelled limestone cap over bevelled soil strata
  const PW = PLINTH.w, PD = PLINTH.z1 - PLINTH.z0, zFront = PLINTH.z1, strataH = [.55, .42, .5, .46, .5];
  const PH = PLINTH.cap + strataH.reduce((a, b) => a + b, 0);
  const floorMat = pbr('sandy_gravel_02', '#b3a37f', 40, 1, false);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -PH - .02; floor.receiveShadow = true; scene.add(floor);
  const plinth = new THREE.Group(); plinth.position.z = CENTER_Z; scene.add(plinth);
  const capMat = pbr('rock_wall_08', PAL.limestone, .25, .95, false);
  const cap = bevBox(PW + .3, PLINTH.cap, PD + .3, .09, capMat); cap.position.y = -PLINTH.cap / 2; plinth.add(cap);
  const strataCols = ['#d2c09a', '#b8996a', '#9a7a52', '#7a5c3e', '#8b6f4d'];
  let yy = -PLINTH.cap;
  strataH.forEach((h, i) => {
    const m = pbr('rock_wall_08', strataCols[i], .25, 1, false);
    const l = bevBox(PW - (i % 2) * .06, h, PD - (i % 2) * .06, .05, m); l.position.y = yy - h / 2; plinth.add(l); yy -= h;
  });
  const title = textPlane(1024, 150, 6.6, .97, (g, w, h) => {
    g.fillStyle = '#d5c4a0'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12);
    carve(g, 'EXPEDITION', w / 2, h / 2 + 4, 104);
  });
  Object.assign(title.material, { emissive: new THREE.Color('#ffffff'), emissiveMap: title.material.map, emissiveIntensity: .5 });
  title.userData.redraw(); title.position.set(0, -1.05, zFront + 0.015); scene.add(title);
  const northPlate = textPlane(1024, 128, 7.4, .92, (g, w, h) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(91,70,50,.4)'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10); carve(g, 'SURVEY OF THE FIRST TILE', w / 2, h / 2 + 3, 62); });
  northPlate.userData.redraw(); northPlate.rotation.x = -Math.PI / 2; northPlate.position.set(0, .012, PLINTH.z0 + 1.0); scene.add(northPlate);

  // stock counters: a sloped carved slab on the south rim, three odometer drums
  const slab = new THREE.Group(); slab.position.set(SLAB.x, SLAB.y, SLAB.z); slab.rotation.x = -SLAB.tilt; scene.add(slab);
  const slabBase = bevBox(SLAB.w + .3, .34, SLAB.h + .3, .07, mat('#b9aa8c', .95)); // thickness along the slab's normal
  slabBase.geometry.rotateX(Math.PI / 2); slabBase.position.set(0, 0, -.2); slab.add(slabBase);
  const disp = { grain: 0, timber: 0, stone: 0 }, shown = { grain: -1, timber: -1, stone: -1 }; let capShown = 0, lastS = null;
  const counters = textPlane(1024, 280, SLAB.w, SLAB.h, (g, w, h) => {
    g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(91,70,50,.4)'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10);
    ['grain', 'timber', 'stone'].forEach((k, i) => {
      const cx = w / 6 + i * w / 3;
      carve(g, k.toUpperCase(), cx, 44, 74);
      g.fillStyle = '#b9aa8c'; g.beginPath(); g.roundRect(cx - 148, 90, 296, 176, 22); g.fill();
      g.strokeStyle = PAL.loam; g.lineWidth = 5; g.stroke();
      const v = disp[k], base = Math.floor(v), f = v - base;
      g.save(); g.beginPath(); g.roundRect(cx - 144, 94, 288, 168, 18); g.clip();
      g.fillStyle = PAL.loam; g.font = `700 138px ${FONT_NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(base), cx, 174 - f * 160); g.fillText(String(base + 1), cx, 174 + 160 - f * 160);
      g.restore();
      g.font = `700 68px ${FONT_NUM}`; g.fillStyle = 'rgba(91,70,50,.9)'; g.textAlign = 'right'; g.fillText('/' + capShown, cx + 136, 238);
    });
  });
  counters.position.z = .02; slab.add(counters);
  const drumWorld = i => { const v = new THREE.Vector3((i - 1) * SLAB.w / 3, 0, .1); return slab.localToWorld(v); };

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
  let onEvent = () => {}, synced = false, lastLevel = -1, ripT = -99, hint = null;
  state.hexes.forEach(h => {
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
  const hallFlag = makeFlag(); hallFlag.position.set(0, 1.5, 0); hallFlag.scale.setScalar(1.3);
  const hallM = makeHall(); hallM.add(hallFlag); const hp = hexPos(0, 0); hallM.position.set(hp.x, TOP, hp.z); scene.add(hallM);
  // foundation stone shows the next level's cost
  const found = textPlane(640, 240, 3.0, 1.12, (g, w, h, s) => {
    g.fillStyle = '#c9bb9c'; g.fillRect(0, 0, w, h); g.strokeStyle = PAL.loam; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    const nl = s.hall.level + 1;
    if (nl > 3) { carve(g, 'HALL III', w / 2, h / 2, 110); return; }
    carve(g, 'HALL ' + ['', 'I', 'II', 'III'][nl], w / 2, 62, 96);
    const c = HALL[nl].cost, ok = costOk(s, c);
    g.font = `700 100px ${FONT_NUM}`; g.fillStyle = ok ? '#4d5a33' : PAL.loam; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`${c.timber}t ${c.stone}s ${c.grain}g`, w / 2, 178);
  });
  found.rotation.x = -1.25; found.scale.setScalar(1.15); found.position.set(0, .66, 6.2); scene.add(found); let foundSig = '';

  // charter lintel: the chosen word is chiselled into the Hall's front over 30s (a Reform planes the old word smooth first)
  const lintel = textPlane(512, 112, .98, .214, (g, w, h, word, reveal) => {
    g.fillStyle = '#cdbf9f'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 5; g.strokeRect(4, 4, w - 8, h - 8);
    if (!word || reveal <= 0) return;
    g.save(); g.beginPath(); g.rect(0, 0, w * reveal, h); g.clip();
    let f = 76; g.font = `${f}px ${FONT_CARVED}`; while (g.measureText(word).width > w - 50 && f > 30) { f -= 4; g.font = `${f}px ${FONT_CARVED}`; }
    carve(g, word, w / 2, h / 2 + 4, f); g.restore();
  });
  lintel.position.set(hp.x, TOP + 1.2, hp.z + .37); lintel.rotation.x = -.87; lintel.scale.setScalar(1.35); lintel.visible = false; lintel.userData.redraw('', 0); scene.add(lintel); let lintelSig = '';
  const chisel = new THREE.Group(); chisel.add(cyl(.012, .012, .16, M.stone, 0, .08, 0, 5), cyl(.025, .025, .1, M.wood, 0, .2, 0, 5)); chisel.visible = false; scene.add(shadowed(chisel));
  // charter stele: a standing carved tablet east of the Hall; it always says CHARTER and shows the word (and carving progress)
  const stele = new THREE.Group(), stelePos = { x: hp.x + 2.4, z: hp.z + .5 }; stele.position.set(stelePos.x, TOP, stelePos.z); scene.add(stele);
  stele.add(bevBox(.95, .14, .55, .04, M.stone).translateY(.07)); const tab = bevBox(.8, 1.05, .16, .04, M.limeBox); tab.position.set(0, .67, 0); tab.rotation.x = -.22; stele.add(tab);
  const steleFace = textPlane(384, 470, .7, .86, (g, w, h, word, reveal, pct) => {
    g.fillStyle = '#d3c4a3'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.6)'; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16);
    engrave(g, 'CHARTER', w / 2, 80, 78); g.fillStyle = 'rgba(91,70,50,.5)'; g.fillRect(40, 134, w - 80, 4);
    if (!word || reveal <= 0) { engrave(g, 'UNCARVED', w / 2, 250, 56); engrave(g, 'tap me', w / 2, 330, 46, FONT_NUM); }
    else { g.save(); g.beginPath(); g.rect(0, 0, w * reveal, h); g.clip(); let f = 92; g.font = `${f}px ${FONT_CARVED}`; while (g.measureText(word).width > w - 56 && f > 30) { f -= 4; g.font = `${f}px ${FONT_CARVED}`; }
      engrave(g, word, w / 2, 250, f); g.restore(); }
    if (pct != null) { g.fillStyle = 'rgba(91,70,50,.35)'; g.fillRect(40, 392, w - 80, 22); g.fillStyle = PAL.lichen; g.fillRect(40, 392, (w - 80) * pct, 22); }
  });
  steleFace.position.set(0, .67, .088); steleFace.rotation.x = -.22; stele.add(steleFace); shadowed(stele); stele.visible = false; stele.scale.setScalar(.001);
  let steleSig = '', steleT = -9, steleShown = false, steleTapT = -9;
  // refinery workshop beside the storehouse, goods on an ochre-corded pallet
  const shop = new THREE.Group(), shopPos = { x: hp.x - 2.3, z: hp.z + 1.0 }; shop.position.set(shopPos.x, TOP, shopPos.z); shop.scale.setScalar(.001); shop.visible = false; scene.add(shop);
  shop.add(box(.7, .42, .55, M.wall, 0, .21, 0));
  const sroof = box(.86, .06, .7, M.wood, 0, .5, 0); sroof.rotation.z = .12; shop.add(sroof, box(.14, .5, .14, M.stone, .22, .55, -.15), box(.2, .2, .04, M.dark, -.1, .22, .29));
  const wheel = new THREE.Group(); wheel.position.set(.37, .26, .1); wheel.add(cyl(.17, .17, .05, M.wood, 0, 0, 0, 10));
  for (let i = 0; i < 3; i++) { const sp = box(.36, .04, .06, M.dark, 0, 0, 0); sp.rotation.z = i * Math.PI / 3; wheel.add(sp); } wheel.rotation.y = Math.PI / 2; wheel.children.forEach(c => { if (c.geometry.type === 'CylinderGeometry') c.rotation.z = Math.PI / 2; });
  shop.add(wheel);
  const signs = {}; for (const k of Object.keys(CHARTERS)) { const m = makeIcon(k); m.scale.setScalar(.38); m.position.set(-.1, .62, .0); m.visible = false; signs[k] = m; shop.add(m); }
  const sign = textPlane(512, 128, .95, .24, (g, w, h) => { g.fillStyle = '#cdbf9f'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.6)'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8); engrave(g, 'REFINERY', w / 2, h / 2 + 4, 84); });
  sign.userData.redraw(); sign.position.set(0, 1.3, .1); sign.rotation.x = -.8; shop.add(sign, cyl(.025, .025, .8, M.wood, -.42, .9, .08, 5), cyl(.025, .025, .8, M.wood, .42, .9, .08, 5));
  shadowed(shop);
  const pallet = new THREE.Group(), palPos = { x: hp.x - 2.1, z: hp.z + 2.3 }; pallet.position.set(palPos.x, TOP, palPos.z); pallet.scale.setScalar(1.5); pallet.visible = false; scene.add(pallet);
  const palBase = box(.9, .03, .75, M.limeBox, 0, .0, 0), palFrame = box(.96, .02, .81, M.dark, 0, -.01, 0); pallet.add(palBase, palFrame);
  pallet.add(box(.62, .06, .5, M.wood, 0, .03, 0)); for (const x of [-.27, .27]) pallet.add(box(.04, .075, .52, M.ochre, x, .035, 0)), pallet.add(box(.5, .075, .04, M.ochre, 0, .035, x * .8));
  shadowed(pallet); const goods = new THREE.Group(); pallet.add(goods); let palShown = '';
  const palLabel = textPlane(384, 128, 1.2, .4, (g, w, h, txt) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.5)'; g.lineWidth = 5; g.strokeRect(4, 4, w - 8, h - 8);
    g.font = `700 74px ${FONT_NUM}`; g.fillStyle = PAL.loam; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 4); });
  palLabel.rotation.x = -1.15; palLabel.scale.setScalar(1.15); palLabel.position.set(palPos.x, TOP + .05, palPos.z + .72); palLabel.visible = false; scene.add(palLabel); let lintelT = -9; let palTxt = '', shopT = -9, spin = 0, shopOn = false;
  const goodsMesh = { grain: () => { const b = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), M.thatch); b.scale.y = .6; return b; },
    timber: () => box(.4, .04, .1, M.pale), stone: () => box(.17, .1, .13, M.wall) };
  // dry-stone wall: built at unit apothem, scaled out one ring per Hall level
  const wall = new THREE.Group(), WR = 2 / SQ3;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, b = box(WR * 0.96, .16, .13, M.wall, Math.cos(a), TOP + .08, Math.sin(a)); b.rotation.y = -a + Math.PI / 2; wall.add(shadowed(b)); }
  wall.position.set(hp.x, 0, hp.z); scene.add(wall); let wallR = SQ3 + .87, wallFrom = wallR, wallTo = wallR, wallT = 1;
  wall.scale.set(wallR, 1, wallR);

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
  const fliers = [];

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
  const sdLabel = stoneLabel(2.0, .7);
  sdLabel.rotation.x = -Math.PI / 2; sdLabel.position.set(SUNDIAL_POS.x, .03, SUNDIAL_POS.z + 1.45); scene.add(sdLabel); let sdTxt = '';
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
  const bellLabel = stoneLabel(2.0, .7);
  bellLabel.rotation.x = -Math.PI / 2; bellLabel.position.set(BELL_POS.x + .1, .03, BELL_POS.z + 1.45); scene.add(bellLabel); let bellTxt = '';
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
  const ledgerLabel = stoneLabel(2.2, .7); ledgerLabel.rotation.x = -Math.PI / 2; ledgerLabel.position.set(LEDGER_POS.x + .55, .03, LEDGER_POS.z + 1.45); ledgerLabel.userData.redraw('LEDGER'); scene.add(ledgerLabel);
  const ledgerOpenPos = new THREE.Vector3(0, 3.2, 7.2); let ledgerOpen = 0, pageSig = '';
  function drawPage(status, open) {
    const g = pageCanvas.getContext('2d'), w = PAGE.w, h = PAGE.h;
    g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.5)'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    if (!open) { g.strokeStyle = 'rgba(91,70,50,.35)'; g.lineWidth = 3; g.strokeRect(40, 40, w - 80, h - 80); pageTex.needsUpdate = true; return; }
    carve(g, 'LEDGER', w / 2, 80, 96);
    g.font = `400 36px ${FONT_NUM}`; g.fillStyle = PAL.loam; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(status, w / 2, 150);
    for (const [name, [x, y, bw, bh]] of Object.entries(PAGE.buttons)) {
      g.fillStyle = name === 'close' ? '#c9bb9c' : PAL.ochre; g.beginPath(); g.roundRect(x, y, bw, bh, 18); g.fill();
      g.strokeStyle = PAL.loam; g.lineWidth = 5; g.stroke(); carve(g, name === 'export' ? 'COPY SAVE' : name === 'import' ? 'LOAD SAVE' : 'CLOSE', x + bw / 2, y + bh / 2 + 3, 62);
    }
    pageTex.needsUpdate = true;
  }
  drawPage('Saved on this device', false);

  // lanterns, lit at dusk
  const lampMat = new THREE.MeshStandardMaterial({ color: '#e9c98a', emissive: PAL.ochre, emissiveIntensity: 0, roughness: .6 });
  [[-5.3, PLINTH.z0 + .9], [5.3, PLINTH.z0 + .9], [-5.2, 8.9], [5.2, 8.9], [-5.3, 2.4], [5.3, 2.4]].forEach(([x, z]) => {
    const l = new THREE.Group(); l.position.set(x, 0, z); l.add(cyl(.04, .05, .7, M.wood, 0, .35, 0, 5), box(.2, .26, .2, lampMat, 0, .8, 0), cone(.18, .14, M.dark, 0, 1.0, 0)); scene.add(shadowed(l));
  });
  const lampLight = new THREE.PointLight('#ffb866', 0, 22, 1.6); lampLight.position.set(0, 3, 2); scene.add(lampLight);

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

  function sync(s, dt, t, sel, ui = {}) {
    ensureVillagers(s.villagers.length);
    setDusk(ui.dusk || 0); lampMat.emissiveIntensity = dusk * 2.2; lampLight.intensity = dusk * 90;
    // odometer counters
    let dirty = s.hall.level !== lastS;
    for (const k of ['grain', 'timber', 'stone']) {
      disp[k] += (s.stock[k] - disp[k]) * Math.min(1, dt * 8); if (Math.abs(s.stock[k] - disp[k]) < .01) disp[k] = s.stock[k];
      const r = Math.round(disp[k] * 20); if (r !== shown[k]) { shown[k] = r; dirty = true; }
    }
    if (dirty) { capShown = HALL[s.hall.level].storage; lastS = s.hall.level; counters.userData.redraw(); }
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
      if (h.terrain === 'meadow') props[k].children.forEach(c => { if (c.userData.sway !== undefined) { c.rotation.z = Math.sin(t * 1.9 - c.userData.hd * .7) * .34 + .12 + Math.sin(t * 2.7 + c.userData.sway) * .1 + wv(c.userData.hd) * .75; c.rotation.x = Math.sin(t * .9 - c.userData.hd * .5 + c.userData.sway) * .12; } });
      else if (h.terrain === 'forest' && treeGrow[k] === undefined && props[k].children[0].visible && h.clear == null) props[k].children[0].children.forEach((c, j) => { c.rotation.z = Math.sin(t * 1.4 + j * 1.9 + h.q) * .05 + wv(props[k].userData.hd) * .14; });
    }

    // charter carving and refinery
    { const ch = s.charter, car = ch.carving; lintel.visible = s.hall.level >= 2;
      let word = ch.kind ? CHARTERS[ch.kind].label : '', reveal = ch.kind ? 1 : 0, phase = 0;
      if (car) { const p = car.t / car.dur; phase = 1;
        if (car.from && p < .3) { word = CHARTERS[car.from].label; reveal = 1 - p / .3; phase = 2; }
        else { word = CHARTERS[car.to].label; reveal = car.from ? (p - .3) / .7 : p; } }
      const sg = word + Math.round(reveal * 90); if (sg !== lintelSig) { lintelSig = sg; lintel.userData.redraw(word, reveal); }
      chisel.visible = !!car && lintel.visible; lintel.scale.setScalar(1.35 * (1 + Math.max(0, 1 - (t - lintelT) / .4) * .15));
      if (car) { const x = hp.x + (reveal - .5) * .62 , tap = Math.max(0, Math.sin(t * 13)); chisel.position.set(x, TOP + 1.2 + tap * .02, hp.z + .4); chisel.rotation.set(-.4 + tap * .25, 0, phase === 2 ? -.5 : .15); }
      { const vis = s.hall.level >= 2; if (vis && !steleShown && synced) steleT = t; if (vis && !steleShown && !synced) steleT = t - 9; steleShown = vis; stele.visible = vis;
        const k = t - steleTapT; stele.scale.setScalar(Math.max(.001, easeOutBack(Math.min(1, (t - steleT) / .8))) * 2.3 * (k < .4 ? 1 + Math.sin(k / .4 * Math.PI) * .1 : 1));
        const pct = car ? car.t / car.dur : null, ss = word + Math.round(reveal * 90) + (pct != null ? Math.round(pct * 100) : '-'); if (ss !== steleSig) { steleSig = ss; steleFace.userData.redraw(word, reveal, pct); } }
      const on = s.refinery.on; if (on && !shopOn && synced) { shopT = t; onEvent('build'); } if (on && !shopOn && !synced) shopT = t - 9; shopOn = on;
      shop.visible = pallet.visible = on; if (on) {
        { const k = t - palTap; pallet.position.y = TOP + (k < .4 ? Math.sin(k / .4 * Math.PI) * .25 : 0); pallet.scale.setScalar(1.5 * (k < .4 ? 1 + Math.sin(k / .4 * Math.PI) * .12 : 1)); }
        { const k = t - palTap; shop.scale.setScalar(Math.max(.001, easeOutBack(Math.min(1, (t - shopT) / .9))) * 1.8 * (k < .4 ? 1 + Math.sin(k / .4 * Math.PI) * .1 : 1)); }
        const g = s.refinery.good, res = g && CHARTERS[g].res, working = !!g && !ch.carving && s.stock[res] >= CHARTERS[g].need && s.refinery.pallet[res] < PALLET_CAP && !s.paused;
        for (const k in signs) signs[k].visible = k === g;
        spin += ((working ? 3.2 : 0) - spin) * Math.min(1, dt * 3); wheel.rotation.x += spin * dt;
        shop.rotation.z = working ? Math.sin(t * 9) * .006 : 0;
        const n = res ? s.refinery.pallet[res] : 0, gs = g + n;
        if (gs !== palShown) { palShown = gs; goods.clear();
          for (let i = 0; i < Math.min(n, 12); i++) { const m = res && goodsMesh[res](); if (!m) break; const lay = Math.floor(i / 4), j = i % 4;
            m.position.set((j % 2 - .5) * (res === 'timber' ? .0 : .2), .1 + lay * (res === 'timber' ? .05 : .11), (Math.floor(j / 2) - .5) * (res === 'timber' ? .0 : .17) + (res === 'timber' ? (j - 1.5) * .1 : 0)); goods.add(shadowed(m)); } }
        const pt = g ? CHARTERS[g].good.toUpperCase() + ' ' + n : ''; palLabel.visible = !!g; if (pt !== palTxt) { palTxt = pt; palLabel.userData.redraw(pt); }
      }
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
          if (idle) { const da = Math.cos(t * .33 + i * 1.7); if (Math.abs(da) > .25) { wander = Math.atan2(-Math.sin(a2) * Math.sign(da), Math.cos(a2) * Math.sign(da)); bob = Math.abs(Math.sin(t * 4.2 + i)) * .035; } }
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
      m.position.set(x, TOP + (lift[key(v.at.q, v.at.r)] || 0) + bob + hopY, z);
      const wh = v.task === 'work' && !v.next ? hexAt(s, v.at.q, v.at.r) : null, cr = v.carry || (wh && RES_OF[wh.terrain]);
      d.carry.visible = !!cr; d.carry.scale.setScalar(v.carry ? 1.5 : .8);
      if (cr) { d.carry.material = cr === 'timber' ? M.wood : cr === 'stone' ? M.stone : M.thatch; d.carry.position.y = (v.carry ? .78 : .66) + Math.sin(t * 6) * .01; }
      if (v.carry && vs.carry !== v.carry) { // a unit lands: the carried item arcs to its counter drum
        const k = ['grain', 'timber', 'stone'].indexOf(v.carry), f = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .3), v.carry === 'timber' ? M.wood : v.carry === 'stone' ? M.stone : M.thatch);
        scene.add(shadowed(f)); fliers.push({ m: f, from: new THREE.Vector3(x, TOP + .8, z), to: drumWorld(k), t0: t });
        onEvent('gather', v.carry); floater('+1', new THREE.Vector3(x, TOP + .95, z), t, v.carry === 'grain' ? '#6f5a1c' : v.carry === 'stone' ? '#4F5F6B' : PAL.loam);
      }
      vs.carry = v.carry;
      const fl = flags[i], on = !!v.target && v.task !== 'idle';
      fl.visible = on; if (on) { const tp = hexPos(v.target.q, v.target.r); fl.position.set(tp.x + .55, TOP + (lift[key(v.target.q, v.target.r)] || 0), tp.z - .45 + (i % 3) * .1);
        fl.userData.cloth.rotation.y = Math.sin(t * 5 + i) * .35; const grow = Math.min(1, (t - (vs.flagT || (vs.flagT = t))) / .3); fl.scale.setScalar(easeOutBack(grow)); } else vs.flagT = 0;
    });
    for (let i = fliers.length - 1; i >= 0; i--) {
      const f = fliers[i], a = (t - f.t0) / .8;
      if (a >= 1) { scene.remove(f.m); fliers.splice(i, 1); onEvent('land'); continue; }
      const e = easeInOut(a); f.m.position.lerpVectors(f.from, f.to, e); f.m.position.y += Math.sin(a * Math.PI) * 2.2; f.m.rotation.y = a * 6; f.m.scale.setScalar(1 - a * .5);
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
  const charterTap = (txt, t) => { floater(txt, new THREE.Vector3(hp.x, TOP + 2.2, hp.z + .4), t); pulseAt(hp.x, hp.z + .4, t, '#C8963E', 1.8, TOP + .1); lintelT = t; };
  const steleTap = (txt, t) => { steleTapT = t; pulseAt(stelePos.x, stelePos.z, t, '#7E8B5E', 2.0, TOP + .08); floater(txt, new THREE.Vector3(stelePos.x, TOP + 2.6, stelePos.z), t, PAL.loam, true); pulseAt(stelePos.x, stelePos.z, t, '#C8963E', 1.1, TOP + .1); };
  const refineryTap = (txt, t) => { palTap = t; pulseAt(shopPos.x, shopPos.z, t, '#7E8B5E', 2.2, TOP + .08); floater(txt, new THREE.Vector3(shopPos.x, TOP + 2.6, shopPos.z), t, PAL.loam, true); pulseAt(shopPos.x, shopPos.z, t, '#C8963E', 1.3, TOP + .1); };
  const palletTap = t => { palTap = t; pulseAt(palPos.x, palPos.z, t, '#C8963E', 1.2, TOP + .1); floater(palTxt || 'EMPTY', new THREE.Vector3(palPos.x, TOP + 1.2, palPos.z), t); };
  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ripple = t => { ripT = t; }; const ringBell = t => { bellT = t; };
  const hopVillager = (i, t) => { if (vstate[i]) vstate[i].hop = t; };
  return { renderer, scene, camera, hopVillager, charterTap, palletTap, steleTap, refineryTap, steleOn: () => stele.visible, stelePos: () => new THREE.Vector3(stelePos.x, TOP + .6, stelePos.z), shopOn: () => shop.visible, shopPosV: () => new THREE.Vector3(shopPos.x, TOP + .4, shopPos.z), palletOn: () => pallet.visible, palletPos: () => new THREE.Vector3(palPos.x, TOP + .3, palPos.z), lintelOn: () => lintel.visible, lintelPos: () => lintel.position, ripple, ringBell, pulseAt, floater, setHint: h => { hint = h; }, setOnEvent: f => { onEvent = f; }, setSun, sync, showPegs, shakePegs, pulse, pegs, get vill() { return vill; }, page, book, resize, zFront, hexPos };
}
