// P3 region view: a carved region table (19 hexes) with the tile world as the live centre tile, culture tiles and roads.
// Drawing only: reads state, never mutates it. The tile world itself is scaled/sunk by world.setFold.
import * as THREE from 'three';
import { PAL, FONT_NUM } from './style.js';
const FONT_NUM_R = FONT_NUM;
import { pbr, mat, M, box, cyl, cone, shadowed, textPlane, carve, engrave, stoneLabel, makeFlag, makeVillager, easeInOut, easeOut, easeOutBack, bevBox, makeTent, makeSaltBlocks, makePennant, SALT_WHITE } from './world.js';
import { CULTURES, CULT_AT, roadPathTo, FOUND, MAX_FOUNDED, foundedCount, maxFounded, settlementOf, ROAD_COST, canRoad, canFound, isBuilt, isRoadHex, onAnyRoad, linkedRoads, linkOf, roadOk, dist, key, DIRS, ADJ_PCT } from './state.js';

export const RS = 3; // region hex circumradius
const SQ3 = Math.sqrt(3), TOPR = .35, V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rpos = (q, r) => ({ x: RS * SQ3 * (q + r / 2), z: RS * 1.5 * r });
const lin = c => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
const tintFor = (avg, target) => { const A = lin(avg), T = new THREE.Color(target); return new THREE.Color(Math.min(2.2, T.r / A.r), Math.min(2.2, T.g / A.g), Math.min(2.2, T.b / A.b)); };
// a raised limestone slab with a sunk field and lit/shaded lips: the carved look for region tablets and tap words
function slabCard(g, x, y, w, h, r, glow) {
  g.save(); g.fillStyle = '#cfc2a2'; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.clip();
  let n = 3; const rn = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) { g.fillStyle = i % 2 ? `rgba(255,248,230,${.05 + rn() * .08})` : `rgba(91,70,50,${.04 + rn() * .08})`; g.fillRect(x + rn() * w, y + rn() * h, 2 + rn() * 5, 1.5 + rn() * 2); } g.restore();
  g.lineWidth = 7; g.strokeStyle = 'rgba(60,44,30,.9)'; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,250,235,.9)'; g.beginPath(); g.roundRect(x + 5, y + 5, w - 12, h - 12, r - 4); g.stroke();
  const m = Math.min(w, h) * .12; g.fillStyle = 'rgba(80,60,40,.2)'; g.beginPath(); g.roundRect(x + m, y + m, w - m * 2, h - m * 2, r * .6); g.fill();
  g.lineWidth = 5; g.strokeStyle = 'rgba(60,44,30,.75)'; g.beginPath(); g.roundRect(x + m, y + m, w - m * 2, h - m * 2, r * .6); g.stroke();
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,248,230,.8)'; g.beginPath(); g.roundRect(x + m + 3, y + m + 4, w - m * 2, h - m * 2, r * .6); g.stroke();
  if (glow) { g.lineWidth = 9; g.strokeStyle = PAL.ochre; g.beginPath(); g.roundRect(x - 2, y - 2, w + 4, h + 4, r + 2); g.stroke(); } }
const TERR = { plains: ['sandy_gravel_02', [153, 115, 82], '#c9b98f'], forest: ['forrest_ground_01', [145, 135, 93], '#66784a'], uplands: ['rocky_terrain_02', [80, 79, 28], '#a39b8a'],
  riverland: ['aerial_grass_rock', [114, 97, 35], '#8f9f5e'], river: ['aerial_grass_rock', [114, 97, 35], '#8f9f5e'], hills: ['rocky_terrain_02', [80, 79, 28], '#a39b8a'] };

function roadTexture(level) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); let rnd = 5; const r = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  if (level === 1) { // chalk track: scuffed sand with a dashed chalk line
    g.fillStyle = '#b09a74'; g.fillRect(0, 0, 256, 96); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(90,70,45,${.1 + r() * .15})`; g.fillRect(r() * 256, r() * 96, 3 + r() * 6, 2); }
    g.fillStyle = 'rgba(70,52,34,.35)'; g.fillRect(0, 18, 256, 8); g.fillRect(0, 70, 256, 8);
    g.fillStyle = '#f5efdc'; for (let x = 8; x < 256; x += 64) g.fillRect(x, 42, 40, 12);
  } else if (level === 2) { // gravel
    g.fillStyle = '#8a7f6c'; g.fillRect(0, 0, 256, 96); for (let i = 0; i < 700; i++) { const v = 100 + r() * 90; g.fillStyle = `rgb(${v},${v - 8},${v - 24})`; g.beginPath(); g.arc(r() * 256, r() * 96, 1.5 + r() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(60,46,30,.5)'; g.fillRect(0, 0, 256, 7); g.fillRect(0, 89, 256, 7);
  } else { // flagstones
    g.fillStyle = '#cfc3a6'; g.fillRect(0, 0, 256, 96); g.strokeStyle = 'rgba(91,70,50,.7)'; g.lineWidth = 4;
    for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) { const x = i * 64 + (row ? 32 : 0), y = row * 48; g.strokeRect(x + 2, y + 2, 64, 48); g.fillStyle = `rgba(255,248,230,${.1 + r() * .2})`; g.fillRect(x + 6, y + 6, 54, 14); }
    g.fillStyle = 'rgba(60,46,30,.6)'; g.fillRect(0, 0, 256, 6); g.fillRect(0, 90, 256, 6);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function createRegion(world, state) {
  const { realScene, PH, capMat, strataMats, strataH, sheetMat, makeSheet } = world;
  const reg = new THREE.Group(); reg.visible = false; realScene.add(reg);
  const table = new THREE.Group(); reg.add(table);
  // carved table: a tall limestone slab (fills a portrait phone) over soil strata; the hex tiles sit in its middle
  const RW = 14.9, RD = 20.6, RT = RD;
  { const cap = new THREE.Mesh(new THREE.BoxGeometry(RW * 2 + .3, .4, RD * 2 + .3), capMat); cap.position.y = -.2; cap.receiveShadow = cap.castShadow = true; table.add(cap);
    let y = -.4; strataH.forEach((h, i) => { const w = (i % 2) * .16, l = new THREE.Mesh(new THREE.BoxGeometry(RW * 2 - w, h, RD * 2 - w), strataMats[i]); l.position.y = y - h / 2; l.castShadow = l.receiveShadow = true; table.add(l); y -= h; }); }
  // north margin: a carved wind rose and the survey plate; south margin: the plate is below the tiles
  const rose = textPlane(512, 512, 5.6, 5.6, (g, w, h) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    const c = w / 2; for (const [r, lw] of [[200, 6], [170, 3], [90, 4]]) { g.lineWidth = lw; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, long = i % 4 === 0, r1 = long ? 215 : 120, r0 = 30, wd = long ? 16 : 8;
      g.fillStyle = i % 2 ? 'rgba(255,248,230,.75)' : 'rgba(91,70,50,.7)'; g.beginPath(); g.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); g.lineTo(c + Math.cos(a + wd / 100) * r0, c + Math.sin(a + wd / 100) * r0); g.lineTo(c + Math.cos(a - wd / 100) * r0, c + Math.sin(a - wd / 100) * r0); g.closePath(); g.fill(); g.stroke(); }
    carve(g, 'N', c, 38, 46); });
  rose.userData.redraw(); rose.rotation.x = -Math.PI / 2; rose.position.set(0, .014, -16.9); table.add(rose);
  const northPlate = textPlane(2048, 160, 14, 1.1, (g, w, h) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.45)'; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); carve(g, 'ROADS REMEMBER EVERY CART', w / 2, h / 2 + 4, 96); });
  northPlate.userData.redraw(); northPlate.rotation.x = -Math.PI / 2; northPlate.position.set(0, .014, -13.2); table.add(northPlate);
  // south margin: three sockets hold the region store drums (goods, timber, stone)
  const DRUMS = [['goods', 'GOODS', M.ochre, FOUND.goods], ['timber', 'TIMBER', M.wood, FOUND.timber], ['stone', 'STONE', M.stone, 40]], drumG = {};
  DRUMS.forEach(([k, name, fm, need], i) => { const x = (i - 1) * 5.2, g = new THREE.Group(); g.position.set(x, 0, 17.8); table.add(g);
    const soc = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, .22, 24), mat('#a8977a', 1)); soc.position.y = -.02; soc.receiveShadow = true; g.add(soc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, .12, 6, 28), capMat); ring.rotation.x = Math.PI / 2; ring.position.y = .1; ring.receiveShadow = true; g.add(ring);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.2, 1.7, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#7b5a3a', roughness: .9, side: THREE.DoubleSide })); body.position.y = .95; body.castShadow = body.receiveShadow = true; g.add(body);
    for (const y of [.35, 1.5]) { const band = new THREE.Mesh(new THREE.TorusGeometry(1.3 - (y < 1 ? .1 : 0) + .02, .07, 6, 24), M.dark); band.rotation.x = Math.PI / 2; band.position.y = y; g.add(band); }
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1, 18), fm); fill.castShadow = true; g.add(fill);
    const lab = stoneLabel(5.0, 1.9); lab.rotation.x = -Math.PI / 2; lab.position.set(0, .13, -3.15); g.add(lab);
    drumG[k] = { g, fill, lab, need, name, sig: '', n: 0 }; });
  // rim plate carved into the south margin
  const plate = textPlane(2048, 160, 14, 1.1, (g, w, h) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.45)'; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); carve(g, 'SURVEY OF THE FIRST REGION', w / 2, h / 2 + 4, 104); });
  plate.userData.redraw(); plate.rotation.x = -Math.PI / 2; plate.position.set(0, .014, 13.4); table.add(plate);
  // home socket: a limestone frame round the centre cell; the tile world sits inside it
  { const outer = new THREE.Shape(), inner = new THREE.Path(), pts = (rad) => [...Array(6)].map((_, i) => { const a = i * Math.PI / 3; return [Math.sin(a) * rad, Math.cos(a) * rad]; });
    pts(RS * .99).forEach(([x, z], i) => i ? outer.lineTo(x, z) : outer.moveTo(x, z)); outer.closePath(); pts(RS * .89).forEach(([x, z], i) => i ? inner.lineTo(x, z) : inner.moveTo(x, z)); inner.closePath(); outer.holes.push(inner);
    const g = new THREE.ExtrudeGeometry(outer, { depth: TOPR, bevelEnabled: false }); g.rotateX(-Math.PI / 2); // extrude upward from y=0
    const fr = new THREE.Mesh(g, capMat); fr.castShadow = fr.receiveShadow = true; fr.position.y = 0; table.add(fr);
    const bed = new THREE.Mesh(new THREE.CylinderGeometry(RS * .9, RS * .9, .06, 6), mat('#a8977a', 1)); bed.position.y = -.02; bed.receiveShadow = true; table.add(bed); }
  const hexGeo = new THREE.CylinderGeometry(RS * .97, RS * .99, TOPR + .1, 6); hexGeo.translate(0, (TOPR + .1) / 2 - .1, 0);
  const tmats = {}; const tmat = k => tmats[k] || (tmats[k] = pbr(TERR[k][0], tintFor(TERR[k][1], TERR[k][2]), 2, 1));
  const tiles = {}, hits = [], onRoad = new Set(), trees = [], smokes = [], walkers = [];
  for (const cid of Object.keys(CULT_AT)) roadPathTo(cid).forEach(h => onRoad.add(h.q + ',' + h.r));
  const mkTree = (x, z, s) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.add(cyl(.06, .09, .4, M.wood, 0, .2, 0, 5)); for (let j = 0; j < 2; j++) g.add(cone(.4 - j * .1, .7, M.leaf, 0, .6 + j * .38, 0, 6, 0)); g.userData.ph = x * 1.7 + z; trees.push(g); return g; };
  const mkRock = (x, z, s) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.4 * s), M.stone); m.position.set(x, .2 * s, z); m.scale.y = .7; return m; };
  state.region.tiles.forEach((tl, idx) => {
    if (tl.kind === 'home') return;
    const p = rpos(tl.q, tl.r), g = new THREE.Group(); g.position.set(p.x, 0, p.z); table.add(g);
    const base = new THREE.Mesh(hexGeo, tmat(tl.kind)); base.castShadow = base.receiveShadow = true; g.add(base);
    const top = new THREE.Group(); top.position.y = TOPR; g.add(top);
    let sheet = null, hit = null;
    const isCult = tl.kind === 'river' || tl.kind === 'hills';
    if (tl.kind === 'forest') for (let i = 0; i < 7; i++) top.add(mkTree(Math.cos(i * 2.4) * (1.1 + (i % 3) * .5), Math.sin(i * 2.4) * (1.0 + (i % 2) * .5), .9 + (i % 3) * .2));
    if (tl.kind === 'uplands') for (let i = 0; i < 5; i++) top.add(mkRock(Math.cos(i * 2.7) * 1.7, Math.sin(i * 2.7) * 1.5, 1 + (i % 3) * .4));
    if (tl.kind === 'riverland') { const w = new THREE.Mesh(new THREE.BoxGeometry(5.2, .05, .6), new THREE.MeshStandardMaterial({ color: '#6f8590', roughness: .3 })); w.position.set(0, .03, 1.3); w.rotation.y = .3; top.add(w); for (let i = 0; i < 4; i++) top.add(mkTree(-1.4 + i * .9, -1.3 + (i % 2) * .3, .6)); }
    if (isCult) top.add(shadowed(buildCulture(tl.kind)));
    else if (!onRoad.has(tl.q + ',' + tl.r)) { sheet = new THREE.Group(); const cl = makeSheet(2.1, 1.4, sheetMat, idx * 1.3); sheet.add(cl); sheet.rotation.y = idx * 1.3; shadowed(sheet); top.add(sheet); }
    hit = new THREE.Mesh(new THREE.CylinderGeometry(RS * .95, RS * .95, 1.6, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .6; hit.userData.tile = tl; g.add(hit); hits.push(hit);
    tiles[tl.q + ',' + tl.r] = { g, top, sheet, tl, hop: -9, idx, open: 0, foundT: null, ham: null };
  });
  function buildCulture(k) {
    const g = new THREE.Group(); g.scale.setScalar(1.55);
    if (k === 'river') { const water = new THREE.Mesh(new THREE.BoxGeometry(2.0, .06, .4), new THREE.MeshStandardMaterial({ color: '#5f7480', roughness: .25, metalness: .1 })); water.position.set(0, .03, -.02); g.add(water);
      for (const [x, z, s2] of [[-.7, -.35, 1], [.25, -.5, .85], [.8, -.25, .95]]) { const h = new THREE.Group(); h.position.set(x, 0, z); h.scale.setScalar(s2); h.add(cyl(.28, .3, .3, M.wall, 0, .15, 0, 8), cone(.4, .36, M.thatch, 0, .47, 0, 8, 0), box(.1, .18, .03, M.wood, 0, .1, .29)); g.add(h); } g.userData.water = water; }
    else { for (const [x, z, s2] of [[-.55, -.15, 1.1], [.35, .1, .8], [.75, -.4, .95]]) { const m2 = new THREE.Mesh(new THREE.ConeGeometry(.55 * s2, .9 * s2, 5), M.stone); m2.position.set(x, .45 * s2, z); m2.rotation.y = x; g.add(m2); }
      g.add(cyl(.2, .26, .9, M.wall, .1, .5, -.5, 8), cone(.27, .3, M.ochre, .1, 1.1, -.5, 8, 0), box(.5, .12, .4, M.wall, -.9, .06, .45)); }
    const sm = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.16, 7, 6), new THREE.MeshBasicMaterial({ color: '#efe6d2', transparent: true, depthWrite: false, fog: false })); m.renderOrder = 5; g.add(m); sm.push(m); }
    g.userData.smoke = { sm, x: k === 'river' ? -.7 : .1, y: k === 'river' ? .85 : 1.3, z: k === 'river' ? -.35 : -.5 }; smokes.push(g.userData.smoke);
    const fl = makeFlag(); fl.position.set(k === 'river' ? 1.05 : -1.0, 0, -.5); fl.scale.setScalar(1.4); g.add(fl); g.userData.flag = fl;
    const v = makeVillager(); v.position.set(k === 'river' ? -.25 : .25, 0, -.35); g.add(v); g.userData.v = v;
    const lab = stoneLabel(5.0, 1.9); lab.rotation.x = -Math.PI / 2; lab.position.set(0, .02, -1.5); lab.scale.setScalar(1 / 1.55); lab.userData.redraw(CULTURES[k].label); g.add(lab); g.userData.lab = lab;
    return g;
  }
  // carved charter mark: a limestone stele with a sheaf (granary), log pile (timberwright) or ashlar block (mason) cut into its face
  const MARKS = { granary: 'SHEAF', timberwright: 'LOG', mason: 'BLOCK' };
  function drawMark(g, w, h, kind) { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    const cx = w / 2, cy = h * .46, cut = (fn) => { g.save(); g.translate(5, 6); g.strokeStyle = g.fillStyle = 'rgba(255,248,230,.85)'; fn(); g.restore(); g.save(); g.strokeStyle = g.fillStyle = 'rgba(70,50,34,.95)'; fn(); g.restore(); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (kind === 'granary') cut(() => { g.lineWidth = 9; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(cx, cy + 80); g.quadraticCurveTo(cx + i * 14, cy - 10, cx + i * 36, cy - 90 + Math.abs(i) * 14); g.stroke();
        g.beginPath(); g.ellipse(cx + i * 36, cy - 100 + Math.abs(i) * 14, 11, 24, i * .18, 0, 7); g.fill(); } g.lineWidth = 14; g.beginPath(); g.moveTo(cx - 36, cy + 52); g.lineTo(cx + 36, cy + 52); g.stroke(); });
    else if (kind === 'timberwright') cut(() => { g.lineWidth = 9; [[-52, 50], [52, 50], [0, -22]].forEach(([x, y]) => { g.beginPath(); g.arc(cx + x, cy + y, 48, 0, 7); g.stroke(); g.beginPath(); g.arc(cx + x, cy + y, 28, 0, 7); g.stroke(); g.beginPath(); g.arc(cx + x, cy + y, 8, 0, 7); g.fill(); }); });
    else cut(() => { g.lineWidth = 10; const a = 84; g.beginPath(); g.moveTo(cx, cy - a); g.lineTo(cx + a, cy - a / 2); g.lineTo(cx + a, cy + a / 2); g.lineTo(cx, cy + a); g.lineTo(cx - a, cy + a / 2); g.lineTo(cx - a, cy - a / 2); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(cx - a, cy - a / 2); g.lineTo(cx, cy); g.lineTo(cx + a, cy - a / 2); g.moveTo(cx, cy); g.lineTo(cx, cy + a); g.stroke(); });
    carve(g, MARKS[kind], cx, h - 52, 46); }
  const marks = {};
  function mkStele(kind) { const g = new THREE.Group(), sl = bevBox(1.7, 2.5, .5, .06, M.limeBox); sl.position.y = 1.25; g.add(sl);
    const face = textPlane(256, 380, 1.5, 2.25, drawMark); face.userData.redraw(kind); face.position.set(0, 1.25, .27); g.add(face); g.userData.face = face; g.scale.setScalar(1.15); return g; }
  function mkHamlet(kind, tk) { const g = new THREE.Group();
    for (const [x, z, s2] of [[-1.5, -.9, 1.1], [.2, -1.4, .95], [1.5, -.5, 1.0], [-.5, .1, .85]]) { const h = new THREE.Group(); h.position.set(x, 0, z); h.scale.setScalar(s2 * 1.25); h.add(cyl(.28, .3, .3, M.wall, 0, .15, 0, 8), cone(.4, .36, M.thatch, 0, .47, 0, 8, 0), box(.1, .18, .03, M.wood, 0, .1, .29)); g.add(h); }
    if (kind === 'granary') for (let i = 0; i < 3; i++) g.add(box(1.5, .06, .32, M.ochre, 1.0, .03, .5 + i * .45)); // furrowed field
    else if (kind === 'timberwright') for (let i = 0; i < 5; i++) g.add(cyl(.17, .17, 1.3, M.wood, -1.6 + (i % 3) * .36, .17 + Math.floor(i / 3) * .3, 1.0, 7)).rotation.z = Math.PI / 2;
    else for (let i = 0; i < 4; i++) g.add(box(.6, .4, .45, M.stone, -1.6 + (i % 2) * .7, .2 + Math.floor(i / 2) * .4, 1.0));
    const sm = []; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.16, 7, 6), new THREE.MeshBasicMaterial({ color: '#efe6d2', transparent: true, depthWrite: false, fog: false })); m.renderOrder = 5; g.add(m); sm.push(m); }
    g.userData.smoke = { sm, x: -1.5, y: 1.4, z: -.9 }; smokes.push(g.userData.smoke);
    const fl = makeFlag(); fl.position.set(1.9, 0, -1.4); fl.scale.setScalar(1.4); g.add(fl); g.userData.flag = fl;
    const st = mkStele(kind); st.position.set(0, 0, 2.05); g.add(st); g.userData.stele = st;
    return shadowed(g); }
  // founding tablet: rises beside a tapped empty tile
  const tabC = document.createElement('canvas'); tabC.width = 768; tabC.height = 440; const tabTx = new THREE.CanvasTexture(tabC); tabTx.colorSpace = THREE.SRGBColorSpace;
  const tablet = new THREE.Sprite(new THREE.SpriteMaterial({ map: tabTx, fog: false, depthTest: false, transparent: true })); tablet.renderOrder = 12; tablet.visible = false; tablet.center.set(.5, 0); reg.add(tablet);
  let tabSig = '', selTl = null, tabT = -9, tabMode = 'found';
  function drawTablet(s, mode) { const g = tabC.getContext('2d'), st = s.region.store; g.clearRect(0, 0, 768, 440);
    if (mode === 'lift') { slabCard(g, 8, 150, 752, 280, 34, true); engrave(g, 'LIFT ROAD', 384, 258, 112); engrave(g, 'REFUND ' + ROAD_COST.stone + ' STONE', 384, 360, 62); tabTx.needsUpdate = true; return; }
    const full = foundedCount(s) >= maxFounded(s), ok = !full && (st.goods || 0) >= FOUND.goods && (st.timber || 0) >= FOUND.timber, rok = roadOk(s);
    slabCard(g, 8, 8, 752, 284, 34, ok); g.globalAlpha = ok ? 1 : .8; engrave(g, full ? 'REGION FULL' : 'FOUND', 384, 80, 100);
    if (!full) { engrave(g, `GOODS ${st.goods || 0}/${FOUND.goods}`, 384, 166, 60); engrave(g, `TIMBER ${st.timber || 0}/${FOUND.timber}`, 384, 228, 60); } g.globalAlpha = 1;
    slabCard(g, 8, 304, 752, 128, 30, rok); g.globalAlpha = rok ? 1 : .8; engrave(g, `ROAD  STONE ${st.stone || 0}/${ROAD_COST.stone}`, 384, 370, 62); g.globalAlpha = 1; tabTx.needsUpdate = true; }
  // dust: a limestone dust-sheet haze over the centre tile; it thickens, the tile swaps behind it, and it clears (a dissolve)
  const dustMat = new THREE.MeshStandardMaterial({ color: sheetMat.color, roughness: 1, transparent: true, opacity: 0, depthTest: false, depthWrite: false }), dust = new THREE.Mesh(new THREE.CylinderGeometry(RS * .9, RS * .9, .1, 6), dustMat);
  dust.position.y = TOPR + .8; dust.renderOrder = 6; dust.visible = false; reg.add(dust);
  const setDust = a => { dustMat.opacity = a * .96; dust.visible = a > .01; dust.scale.setScalar(.9 + a * .12); };
  // home hit (tap the live tile to zoom back in)
  const homeHit = new THREE.Mesh(new THREE.CylinderGeometry(RS * .95, RS * .95, 1.8, 6), new THREE.MeshBasicMaterial({ visible: false })); homeHit.position.y = .8; reg.add(homeHit);
  // roads: ribbons over the hex centres from the home tile's edge to the culture tile
  const roadMats = [1, 2, 3].map(l => new THREE.MeshStandardMaterial({ map: roadTexture(l), roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  const WID = [2.3, 2.7, 3.1], roads = {};
  const lerpV = (a, b, t) => a.clone().lerp(b, t), PT = (q, r) => { const p = rpos(q, r); return V3(p.x, TOPR + .02, p.z); };
  function ribbon(c, level, nw) {
    const curve = c.length > 2 ? new THREE.CatmullRomCurve3(c, false, 'centripetal') : new THREE.LineCurve3(c[0], c[1]), N = 40, W = WID[level - 1], pos = [], uv = [], idx = []; let L = 0, prev = null;
    for (let i = 0; i <= N; i++) { const p = curve.getPoint(i / N), tn = curve.getTangent(i / N), nx = -tn.z * W / 2, nz = tn.x * W / 2; if (prev) L += p.distanceTo(prev); prev = p;
      pos.push(p.x + nx, p.y, p.z + nz, p.x - nx, p.y, p.z - nz); uv.push(L / (W * 2.67), 0, L / (W * 2.67), 1); if (i < N) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, roadMats[level - 1]); m.receiveShadow = true; m.renderOrder = 1; table.add(m); const ws = []; for (let i = 0; i < nw; i++) { const v = makeVillager(); v.scale.setScalar(2.3); v.visible = false; table.add(v); ws.push({ v, u0: i / nw, spd: .11 + i * .03, dir: i % 2 ? -1 : 1 }); }
    return { m, N, level, curve, ws };
  }
  function buildRoad(rd) {
    const c = rd.path.map(h => PT(h.q, h.r)); if (c.length < 2) return null;
    c[0] = c[0].clone().lerp(c[1], .52); c[c.length - 1] = c[c.length - 1].clone().lerp(c[c.length - 2], .36);
    return ribbon(c, rd.level, 1 + rd.level);
  }
  // built roads: a segment from each built hex to its road neighbours; a spur from the road to every founded tile
  function buildLinks(s) {
    const out = [], L = linkedRoads(s);
    for (const b of s.region.built) for (const [dq, dr] of DIRS) { const n = { q: b.q + dq, r: b.r + dr };
      if (isBuilt(s, n.q, n.r)) { if (key(b.q, b.r) < key(n.q, n.r)) out.push(ribbon([PT(b.q, b.r), PT(n.q, n.r)], 1, 1)); }
      else if (onAnyRoad(n.q, n.r)) out.push(ribbon([PT(n.q, n.r), PT(b.q, b.r)], 1, 1));
      else if (!n.q && !n.r) out.push(ribbon([lerpV(PT(0, 0), PT(b.q, b.r), .55), PT(b.q, b.r)], 1, 1)); }
    for (const t of s.region.tiles) if (t.sid > 0) { const l = linkOf(s, t.q, t.r, L); if (l) out.push(ribbon([PT(l.q, l.r), lerpV(PT(t.q, t.r), PT(l.q, l.r), .2)], 1, 1)); }
    return out;
  }
  // ochre inlay strips between neighbouring settlements: "+10%"
  const strips = new THREE.Group(); table.add(strips); let stripSig = '';
  function drawStrip(g, w, h, word) { g.clearRect(0, 0, w, h); g.fillStyle = PAL.ochre; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 22); g.fill();
    g.strokeStyle = 'rgba(60,44,30,.85)'; g.lineWidth = 6; g.stroke(); g.strokeStyle = 'rgba(255,240,200,.8)'; g.lineWidth = 3; g.beginPath(); g.roundRect(11, 12, w - 12, h - 12, 22); g.stroke();
    engrave(g, '+' + Math.round(ADJ_PCT * 100) + '%', w / 2, h * .42, 74); engrave(g, word, w / 2, h * .8, 34, FONT_NUM_R); }
  function buildStrips(s) { while (strips.children.length) { const c = strips.children.pop(); c.traverse(o => { if (o.material && o.material.map) o.material.map.dispose(); }); }
    const T = s.region.tiles.filter(t => t.sid != null && !(settlementOf(s, t.sid) || {}).dormant);
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) if (dist(T[i], T[j]) === 1) {
      const ka = settlementOf(s, T[i].sid).charter.kind, kb = settlementOf(s, T[j].sid).charter.kind; if (!ka || !kb) continue;
      const a = rpos(T[i].q, T[i].r), b = rpos(T[j].q, T[j].r); let ang = Math.atan2(b.z - a.z, b.x - a.x); if (Math.abs(ang) > Math.PI / 2) ang += Math.PI;
      const grp = new THREE.Group(), pl = textPlane(256, 128, 2.5, 1.25, drawStrip); pl.userData.redraw(ka === kb ? 'YIELD' : 'REFINE'); pl.rotation.x = -Math.PI / 2; pl.material.transparent = true; pl.material.polygonOffset = true; pl.material.polygonOffsetFactor = -4; pl.material.polygonOffsetUnits = -4; pl.renderOrder = 3;
      grp.add(pl); grp.position.set((a.x + b.x) / 2, TOPR + .08, (a.z + b.z) / 2); grp.rotation.y = -ang; strips.add(grp); } }
  // taps in the region: an ochre ring on the tile and a carved word that rises off it
  const fx = [], sayCache = {};
  const pulse = (q, r, t) => { const p = rpos(q, r), m = new THREE.Mesh(new THREE.RingGeometry(RS * .55, RS * .72, 6), new THREE.MeshBasicMaterial({ color: PAL.ochre, transparent: true, side: THREE.DoubleSide, fog: false, depthTest: false }));
    m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(p.x, TOPR + .1, p.z); m.renderOrder = 9; reg.add(m); fx.push({ m, t0: t, kind: 'ring' }); };
  const say = (txt, tl, t) => { let tx = sayCache[txt]; if (!tx) { const c = document.createElement('canvas'); c.width = 640; c.height = 128; const g = c.getContext('2d');
      slabCard(g, 6, 6, 628, 116, 26, false); engrave(g, txt, 320, 66, 70); tx = sayCache[txt] = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, fog: false, depthTest: false, transparent: true })), p = rpos(tl.q, tl.r); sp.renderOrder = 11; sp.position.set(p.x, TOPR + 2, p.z); reg.add(sp); fx.push({ m: sp, t0: t, kind: 'say', p }); };
  // stone trickle: each time the store gains trickle stone, a short train of stone chips rides a road to home then across to the stone drum
  const chips = [], chipGeo = new THREE.BoxGeometry(.9, .6, .9), glowMat = new THREE.MeshBasicMaterial({ color: PAL.ochre, transparent: true, opacity: .5, depthWrite: false, fog: false }); let trkSeen = null;
  const TRK_T = 3.6;
  function launchTrickle(t) { const keys = Object.keys(roads), pick = keys.length ? roads[keys[Math.floor(Math.random() * keys.length)]] : null, dr = drumG.stone.g.position;
    for (let i = 0; i < 4; i++) { const m = new THREE.Group(); m.add(new THREE.Mesh(chipGeo, M.stone), new THREE.Mesh(new THREE.SphereGeometry(.85, 10, 8), glowMat)); m.children[0].castShadow = true; m.renderOrder = 8; m.visible = false; table.add(m); chips.push({ m, t0: t + i * .35, curve: pick && pick.curve, k: i }); } }
  function moveChips(t) { for (let i = chips.length - 1; i >= 0; i--) { const c = chips[i], a = (t - c.t0) / TRK_T; if (a < 0) continue; if (a >= 1) { table.remove(c.m); chips.splice(i, 1); drumG.stone.bump = t; continue; }
      const dr = drumG.stone.g.position, e = easeInOut(a), seg = c.curve ? .5 : 0; let x, y, z;
      if (e < seg) { const p = c.curve.getPoint(1 - e / seg); x = p.x; z = p.z; y = p.y + .5; }
      else { const u = (e - seg) / (1 - seg), h = c.curve ? c.curve.getPoint(0) : V3(0, TOPR, 0), uu = u * u * (3 - 2 * u); x = h.x + (dr.x - h.x) * uu; z = h.z + (dr.z - h.z) * uu; y = TOPR + .5 + Math.sin(u * Math.PI) * 1.4; }
      c.m.visible = true; c.m.position.set(x, y, z); c.m.scale.setScalar(.9 + .25 * Math.sin(a * Math.PI) + Math.sin(t * 14 + c.k) * .06); glowMat.opacity = .45; } }
  let roadSig = '', lastF = -1, homeMark = null, homeKind = null;
  function sync(s, dt, t, f, ui = {}) {
    reg.visible = f > .005; if (!reg.visible) return;
    const rise = easeInOut(clamp((f - .15) / .4, 0, 1)); table.position.y = -(1 - rise) * (PH + 3);
    for (let i = fx.length - 1; i >= 0; i--) { const o = fx[i], a = (t - o.t0) / (o.kind === 'say' ? 1.6 : .9); o.m.visible = a >= 0; if (a < 0) continue;
      if (a >= 1) { reg.remove(o.m); o.m.material.dispose(); fx.splice(i, 1); continue; }
      if (o.kind === 'ring') { o.m.scale.setScalar(.8 + easeOut(a)); o.m.material.opacity = 1 - a * a; }
      else { const g = easeOutBack(Math.min(1, a / .2)); o.m.scale.set(7.2 * g, 1.44 * g, 1); o.m.position.y = TOPR + 2 + easeOut(a) * 1.4; o.m.material.opacity = a < .7 ? 1 : 1 - (a - .7) / .3; } }
    // roads (rebuilt when a level changes), revealed as the fold lands
    const sg = s.region.roads.map(r => r.cid + r.level).join() + '|' + s.region.built.map(h => key(h.q, h.r)).join() + '|' + s.region.tiles.filter(t => t.sid > 0).map(t => t.sid).join();
    if (sg !== roadSig) { roadSig = sg; for (const k in roads) { table.remove(roads[k].m); roads[k].m.geometry.dispose(); roads[k].ws.forEach(w => table.remove(w.v)); delete roads[k]; } for (const rd of s.region.roads) { const r = buildRoad(rd); if (r) roads[rd.cid] = r; } buildLinks(s).forEach((r, i) => { roads['x' + i] = r; }); }
    { const ss = s.region.tiles.filter(t => t.sid != null).map(t => { const o = settlementOf(s, t.sid); return t.sid + (o && o.dormant ? 'd' : '') + (o && o.charter.kind || '-'); }).join(); if (ss !== stripSig) { stripSig = ss; buildStrips(s); } strips.visible = f > .97; }
    const rv = easeInOut(clamp((f - .7) / .3, 0, 1)); for (const k in roads) { roads[k].m.geometry.setDrawRange(0, Math.floor(roads[k].N * rv) * 6); roads[k].m.visible = rv > .01; }
    // idle life: wind in the trees, smoke from the cultures, villagers walking the roads
    const settled = f > .97, wind = Math.sin(t * .7) * .5 + .5;
    for (const tr of trees) { const gust = Math.sin(t * 1.1 - tr.userData.ph * .6) * .5 + .5; tr.rotation.z = Math.sin(t * 2.2 + tr.userData.ph) * (.07 + .1 * wind + .12 * gust); tr.rotation.x = Math.cos(t * 1.7 + tr.userData.ph) * .06; }
    for (const S of smokes) S.sm.forEach((m, i) => { const a = ((t * .28 + i / S.sm.length) % 1); m.visible = true; m.position.set(S.x + a * .5 + Math.sin(a * 6 + i) * .05, S.y + a * 1.1, S.z); m.scale.setScalar(.5 + a * 1.4); m.material.opacity = Math.min(1, a * 5) * (1 - a) * .55; });
    for (const k in roads) for (const w of roads[k].ws) { const ph = (w.u0 + t * w.spd) % 2, u = ph < 1 ? ph : 2 - ph, p = roads[k].curve.getPoint(Math.min(.98, Math.max(.02, u))), q = roads[k].curve.getPoint(Math.min(.99, u + .01));
      w.v.visible = settled; w.v.position.set(p.x, p.y, p.z); w.v.rotation.y = Math.atan2(q.x - p.x, q.z - p.z) + (ph < 1 ? 0 : Math.PI); w.v.position.y += Math.abs(Math.sin(t * 7 + w.u0 * 9)) * .05; w.v.userData.tool.rotation.z = -.2 + Math.sin(t * 7 + w.u0 * 9) * .25; }
    { const n = s.region.trkN || 0; if (trkSeen === null) trkSeen = n; if (n > trkSeen && f > .9) launchTrickle(t); trkSeen = n; moveChips(t); }
    // store drums
    for (const k in drumG) { const D = drumG[k], n = s.region.store[k] || 0, sg = D.name + n; if (sg !== D.sig) { D.sig = sg; D.lab.userData.redraw(D.name + ' ' + n + ''); }
      D.n += (n - D.n) * Math.min(1, dt * 4); const h = .08 + 1.3 * Math.min(1, D.n / D.need); D.fill.scale.y = h; D.fill.position.y = .2 + h / 2; D.fill.visible = D.n > .05; const bp = D.bump != null ? t - D.bump : 9; D.g.scale.setScalar(1 + (bp >= 0 && bp < .4 ? Math.sin(bp / .4 * Math.PI) * .08 : 0)); }
    const cur = {}; for (const tl of s.region.tiles) cur[tl.q + ',' + tl.r] = tl;
    // home charter mark on the live tile's frame
    { const hs = settlementOf(s, 0), hk = hs && hs.charter.kind; if (hk !== homeKind) { homeKind = hk; if (homeMark) { table.remove(homeMark); homeMark = null; } if (hk) { homeMark = mkStele(hk); homeMark.position.set(0, TOPR, RS * .93); table.add(homeMark); } }
      if (homeMark) homeMark.scale.setScalar(.55 * Math.max(.001, easeOutBack(clamp((f - .85) / .15, 0, 1)))); }
    // tiles: culture tiles slide in from their forecourt plinths; sheets settle over empty tiles
    for (const k in tiles) { const T = tiles[k]; T.tl = cur[k] || T.tl; const p = rpos(T.tl.q, T.tl.r);
      const dorm = T.tl.reseed != null; if (T.dormPrev && !dorm && T.ham) { T.top.remove(T.ham); T.ham = null; } T.dormPrev = dorm;
      T.rk = (T.rk || 0) + ((isBuilt(s, T.tl.q, T.tl.r) ? 1 : 0) - (T.rk || 0)) * Math.min(1, dt * 6);
      if (T.tl.sid != null && T.tl.sid > 0 && !T.ham && !dorm) { const st = settlementOf(s, T.tl.sid); T.ham = mkHamlet(st ? st.charter.kind : 'granary', T.tl.kind); T.top.add(T.ham); T.foundT = f > .97 && T.sheet ? t : -99; }
      { const bu = t - T.foundT - .05, bump = T.foundT > 0 && bu >= 0 && bu < .6 ? Math.sin(bu / .6 * Math.PI) * .5 * (1 - bu / .6 * .4) : 0; if (T.tl.kind !== 'river' && T.tl.kind !== 'hills') T.g.position.y = bump; }
      if (T.ham) { const a = clamp((t - T.foundT - .12) / .7, 0, 1); T.ham.scale.setScalar(Math.max(.001, easeOutBack(a)) * clamp((f - .78) / .2, 0, 1)); T.ham.visible = T.ham.scale.x > .002 && !dorm;
        const u = T.ham.userData; u.flag.userData.cloth.rotation.y = Math.sin(t * 2.4 + T.idx) * .4; u.stele.position.y = 0; }
      if (T.tl.kind === 'river' || T.tl.kind === 'hills') { const C = world.CULT[T.tl.kind], a = clamp((f - .3) / .2, 0, 1), e = easeInOut(clamp((f - .5) / .5, 0, 1));
        T.g.visible = a > .01; T.g.position.set(C.x + (p.x - C.x) * e, -(1 - easeOut(a)) * 5 + Math.sin(e * Math.PI) * 1.4, C.z + (p.z - C.z) * e); T.g.scale.setScalar(.73 + .27 * e);
        const cg = T.top.children[T.top.children.length - 1], u = cg.userData; u.flag.userData.cloth.rotation.y = Math.sin(t * 2.4) * .4; u.v.userData.tool.rotation.z = -.2 + Math.sin(t * 1.6) * .15; u.v.rotation.y = Math.sin(t * .5) * .7 + Math.PI * .6; if (u.water) u.water.material.color.setHSL(.55, .12, .42 + Math.sin(t * 2) * .03); }
      if (T.sheet) { const gone = T.tl.sid != null && !dorm, ea = gone ? clamp((t - T.foundT) / .55, 0, 1) : 0; T.open += ((selTl && selTl.q === T.tl.q && selTl.r === T.tl.r && !gone ? 1 : 0) - T.open) * Math.min(1, dt * 7);
        const a = clamp((f - .78 - T.idx * .008) / .2, 0, 1), hp = t - T.hop, hop = hp >= 0 && hp < .5 ? Math.sin(hp / .5 * Math.PI) : 0; T.sheet.visible = a > .01 && ea < 1 && T.rk < .98 && !T.salted; T.sheet.scale.setScalar(Math.max(.001, easeOutBack(a)) * (1 + hop * .06) * (1 - easeInOut(ea)) * (1 - T.rk));
        T.sheet.position.y = hop * .45 + T.open * .55 + easeIn(ea) * 4; T.sheet.rotation.z = Math.sin(hp * 28) * .05 * hop + Math.sin(t * 1.9 + T.idx) * .045 + T.open * .22 + ea * 1.2; T.sheet.rotation.x = Math.sin(t * 1.5 + T.idx * 2) * .04 - T.open * .1; } }
    syncSalt(s, t, f);
    // tablet beside the selected empty tile
    { const tl = selTl && cur[selTl.q + ',' + selTl.r]; if (tl && tl.sid != null) selTl = null; const show = !!selTl && f > .97;
      if (show) { const mode = isBuilt(s, selTl.q, selTl.r) ? 'lift' : 'found', sg = JSON.stringify(s.region.store) + foundedCount(s) + mode; if (sg !== tabSig) { tabSig = sg; tabMode = mode; drawTablet(s, mode); } const p = rpos(selTl.q, selTl.r), e = easeOutBack(clamp((t - tabT) / .35, 0, 1));
        tablet.scale.set(9.2 * e, 5.27 * e, 1); tablet.position.set(p.x, TOPR + 1.6, p.z + 1.4); }
      tablet.visible = show; }
  }
  // P4b Salt Caravans: a camp (white salt crust, striped tents) on one outer tile; claims are striped pennants on tile corners
  let saltSig = '', saltObjs = [], saltSeen = null;
  const crustGeo = new THREE.CylinderGeometry(RS * .9, RS * .92, .1, 6);
  function syncSalt(s, t, f) {
    const sl = s.salt, ks = sl && sl.camp ? [sl.camp, ...sl.claims].map(h => key(h.q, h.r)) : [], sig = ks.join('|');
    if (sig !== saltSig) { saltSig = sig; for (const o of saltObjs) o.g.parent && o.g.parent.remove(o.g); saltObjs = []; for (const k in tiles) tiles[k].salted = false;
      ks.forEach((k, i) => { const T = tiles[k]; if (!T) return; const isCamp = i === 0, o = { g: new THREE.Group(), cloth: [], camp: isCamp, t0: saltSeen && !saltSeen.has(k) ? t : -99, tents: [] }; T.top.add(o.g);
        if (isCamp) { T.salted = true; const crust = new THREE.Mesh(crustGeo, SALT_WHITE); crust.position.y = .02; crust.receiveShadow = true; o.g.add(crust);
          [[-1.0, -.5, 1.5], [.8, -.9, 1.25], [.9, .7, 1.4]].forEach(([x, z, sc], j) => { const tn = makeTent(sc); tn.position.set(x, .06, z); tn.rotation.y = j * 2.1; o.g.add(tn); o.tents.push(tn); });
          const b1 = makeSaltBlocks(4); b1.scale.setScalar(1.5); b1.position.set(-.5, .06, 1.1); o.g.add(b1); const b2 = makeSaltBlocks(3); b2.scale.setScalar(1.4); b2.position.set(1.7, .06, -.1); b2.rotation.y = .6; o.g.add(b2);
          const pn = makePennant(1.9); pn.position.set(-.1, .06, -.1); o.g.add(pn); o.cloth.push(pn.userData.cloth); }
        else { T.salted = true; const bl = makeSaltBlocks(3); bl.scale.setScalar(1.5); bl.position.set(-.4, .06, .3); o.g.add(bl); for (let c = 0; c < 6; c += 2) { const pn = makePennant(2.2), a = c * Math.PI / 3; pn.position.set(Math.sin(a) * RS * .78, .02, Math.cos(a) * RS * .78); pn.rotation.y = a; o.g.add(pn); o.cloth.push(pn.userData.cloth); } }
        shadowed(o.g); saltObjs.push(o); }); }
    saltSeen = new Set(ks);
    for (const o of saltObjs) { const a = clamp((t - o.t0) / .9, 0, 1), e = Math.max(.001, easeOutBack(a)) * clamp((f - .8) / .2, 0, 1); o.g.scale.setScalar(e); o.g.visible = e > .002;
      o.cloth.forEach((c, i) => { c.rotation.y = Math.sin(t * 2.6 + i * 1.7) * .45; }); o.tents.forEach((tn, i) => { tn.rotation.z = Math.sin(t * 1.3 + i) * .015; }); }
  }
  const easeIn = u => u * u;
  const foundFx = (tl, t) => { for (let i = 0; i < 3; i++) pulse(tl.q, tl.r, t + i * .28); };
  const select = (tl, t) => { selTl = tl; tabSig = ''; tabT = t; };
  const tapTile = (tl, t) => { const T = tiles[tl.q + ',' + tl.r]; if (T) T.hop = t; };
  return { sync, hits, homeHit, tablet, select, get selected() { return selTl; }, tapTile, foundFx, setDust, pulse, say, get tabMode() { return tabMode; }, tileWorld: tl => { const p = rpos(tl.q, tl.r); return V3(p.x, TOPR + .3, p.z); }, tiles };
}
