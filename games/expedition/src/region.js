// P3 region view: a carved region table (19 hexes) with the tile world as the live centre tile, culture tiles and roads.
// Drawing only: reads state, never mutates it. The tile world itself is scaled/sunk by world.setFold.
import * as THREE from 'three';
import { PAL, FONT_NUM, FONT_CARVED } from './style.js';
const FONT_CARVED_R = FONT_CARVED;
const FONT_NUM_R = FONT_NUM;
import { pbr, mat, M, box, cyl, cone, shadowed, textPlane, carve, engrave, stoneLabel, makeFlag, makeVillager, easeInOut, easeOut, easeOutBack, bevBox, makeTent, makeSaltBlocks, makePennant, SALT_WHITE, stripeMat } from './world.js';
import { createBoard } from './board.js';
import { createYard } from './yard.js';
import { createSea } from './sea.js';
import { CULTURES, CULT_AT, roadPathTo, FOUND, MAX_FOUNDED, foundedCount, maxFounded, settlementOf, ROAD_COST, nextCaravan, BLOCK_T, FIGHT_T, FIGHT_HOLD, canRoad, canFound, isBuilt, isRoadHex, onAnyRoad, linkedRoads, linkOf, roadOk, dist, key, DIRS, ADJ_PCT } from './state.js';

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
  // south margin: four sockets hold the region store drums (goods, timber, stone, ore)
  const DRUMS = [['goods', 'GOODS', M.ochre, FOUND.goods], ['timber', 'TIMBER', M.wood, FOUND.timber], ['stone', 'STONE', M.stone, 40], ['ore', 'ORE', mat('#6f604c', .8), 40]], drumG = {};
  DRUMS.forEach(([k, name, fm, need], i) => { const x = (i - 1.5) * 3.9, g = new THREE.Group(); g.position.set(x, 0, 17.8); table.add(g);
    const soc = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, .22, 24), mat('#a8977a', 1)); soc.position.y = -.02; soc.receiveShadow = true; g.add(soc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, .12, 6, 28), capMat); ring.rotation.x = Math.PI / 2; ring.position.y = .1; ring.receiveShadow = true; g.add(ring);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.2, 1.7, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#7b5a3a', roughness: .9, side: THREE.DoubleSide })); body.position.y = .95; body.castShadow = body.receiveShadow = true; g.add(body);
    for (const y of [.35, 1.5]) { const band = new THREE.Mesh(new THREE.TorusGeometry(1.3 - (y < 1 ? .1 : 0) + .02, .07, 6, 24), M.dark); band.rotation.x = Math.PI / 2; band.position.y = y; g.add(band); }
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1, 18), fm); fill.castShadow = true; g.add(fill);
    const lab = stoneLabel(5.0, 1.9); lab.rotation.x = -Math.PI / 2; lab.position.set(0, .13, -3.15); lab.scale.setScalar(.8); g.add(lab);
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
  const MARKS = { granary: 'SHEAF', timberwright: 'LOG', mason: 'BLOCK', smith: 'ANVIL' };
  function drawMark(g, w, h, kind) { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    const cx = w / 2, cy = h * .46, cut = (fn) => { g.save(); g.translate(5, 6); g.strokeStyle = g.fillStyle = 'rgba(255,248,230,.85)'; fn(); g.restore(); g.save(); g.strokeStyle = g.fillStyle = 'rgba(70,50,34,.95)'; fn(); g.restore(); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (kind === 'granary') cut(() => { g.lineWidth = 9; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(cx, cy + 80); g.quadraticCurveTo(cx + i * 14, cy - 10, cx + i * 36, cy - 90 + Math.abs(i) * 14); g.stroke();
        g.beginPath(); g.ellipse(cx + i * 36, cy - 100 + Math.abs(i) * 14, 11, 24, i * .18, 0, 7); g.fill(); } g.lineWidth = 14; g.beginPath(); g.moveTo(cx - 36, cy + 52); g.lineTo(cx + 36, cy + 52); g.stroke(); });
    else if (kind === 'timberwright') cut(() => { g.lineWidth = 9; [[-52, 50], [52, 50], [0, -22]].forEach(([x, y]) => { g.beginPath(); g.arc(cx + x, cy + y, 48, 0, 7); g.stroke(); g.beginPath(); g.arc(cx + x, cy + y, 28, 0, 7); g.stroke(); g.beginPath(); g.arc(cx + x, cy + y, 8, 0, 7); g.fill(); }); });
    else if (kind === 'smith') cut(() => { g.lineWidth = 8; g.beginPath(); g.moveTo(cx - 92, cy - 40); g.lineTo(cx + 56, cy - 40); g.quadraticCurveTo(cx + 96, cy - 36, cx + 106, cy - 8); g.lineTo(cx + 54, cy + 4); g.lineTo(cx + 34, cy + 28); g.lineTo(cx + 44, cy + 66); g.lineTo(cx + 62, cy + 84); g.lineTo(cx - 62, cy + 84); g.lineTo(cx - 44, cy + 66); g.lineTo(cx - 34, cy + 28); g.lineTo(cx - 62, cy + 2); g.closePath(); g.stroke(); });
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
    else if (kind === 'smith') { for (let i = 0; i < 3; i++) g.add(box(.5, .3, .4, M.dark, -1.6 + i * .55, .15, 1.0)); g.add(box(.7, .12, .4, M.dark, -.8, .36, 1.0)); }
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
  const sayXZ = (txt, x, z, t, y = TOPR + 2) => { let tx = sayCache[txt]; if (!tx) { const c = document.createElement('canvas'); c.width = 640; c.height = 128; const g = c.getContext('2d');
      slabCard(g, 6, 6, 628, 116, 26, false); let f = 70; g.font = f + 'px ' + FONT_CARVED_R; while (g.measureText(txt).width > 560 && f > 30) { f -= 4; g.font = f + 'px ' + FONT_CARVED_R; } engrave(g, txt, 320, 66, f); tx = sayCache[txt] = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, fog: false, depthTest: false, transparent: true })); sp.renderOrder = 11; sp.position.set(x, y, z); reg.add(sp); fx.push({ m: sp, t0: t, kind: 'say', p: { x, z }, y }); };
  const say = (txt, tl, t) => { const p = rpos(tl.q, tl.r); sayXZ(txt, p.x, p.z, t); };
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
  const yard = createYard({ world, table, reg, slabCard }), sea = createSea({ world, table, reg, slabCard, rpos, RS, TOPR });
  let roadSig = '', lastF = -1, homeMark = null, homeKind = null;
  function sync(s, dt, t, f, ui = {}) {
    sea.sync(s, dt, t, f); reg.visible = f > .005; if (!reg.visible) return; board.sync(s, dt, t, ui.cmdU || 0); const cf = 1 - easeInOut(clamp((ui.cmdU || 0) * 2.2, 0, 1)); plate.scale.setScalar(Math.max(.001, cf)); yard.sync(s, dt, t, f, cf);
    const rise = easeInOut(clamp((f - .15) / .4, 0, 1)); table.position.y = -(1 - rise) * (PH + 3);
    for (let i = fx.length - 1; i >= 0; i--) { const o = fx[i], a = (t - o.t0) / (o.kind === 'say' ? 1.6 : .9); o.m.visible = a >= 0; if (a < 0) continue;
      if (a >= 1) { reg.remove(o.m); o.m.material.dispose(); fx.splice(i, 1); continue; }
      if (o.kind === 'ring') { o.m.scale.setScalar(.8 + easeOut(a)); o.m.material.opacity = 1 - a * a; }
      else { const g = easeOutBack(Math.min(1, a / .2)); o.m.scale.set(7.2 * g, 1.44 * g, 1); o.m.position.y = (o.y != null ? o.y : TOPR + 2) + easeOut(a) * 1.4; o.m.material.opacity = a < .7 ? 1 : 1 - (a - .7) / .3; } }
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
    for (const k in drumG) { const D = drumG[k], n = s.region.store[k] || 0, sg = D.name + n; if (D.prev == null) D.prev = n; if (n > D.prev && f > .9) D.bump = t; D.prev = n; if (sg !== D.sig) { D.sig = sg; D.lab.userData.redraw(D.name + ' ' + n + ''); } D.lab.scale.setScalar(.8 * Math.max(.001, cf));
      D.n += (n - D.n) * Math.min(1, dt * 4); const h = .08 + 1.3 * Math.min(1, D.n / D.need); D.fill.scale.y = h; D.fill.position.y = .2 + h / 2; D.fill.visible = D.n > .05; const bp = D.bump != null ? t - D.bump : 9; D.g.scale.setScalar(.88 * (1 + (bp >= 0 && bp < .4 ? Math.sin(bp / .4 * Math.PI) * .08 : 0))); }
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
    syncSalt(s, t, f); syncRival(s, dt, t, f);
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
      o.cloth.forEach((c, i) => { c.rotation.y = Math.sin(t * 2.6 + i * 1.7) * .45; }); o.tents.forEach((tn, i) => { tn.rotation.z = Math.sin(t * 1.3 + i) * .015; const k = o.t0 > -50 ? Math.max(.001, easeOutBack(clamp((t - o.t0 - .25 - i * .2) / .55, 0, 1))) : 1; tn.scale.setScalar(tn.userData.s0 || (tn.userData.s0 = tn.scale.x)); tn.scale.multiplyScalar(k); }); }
  }

  // P4b M2 caravans: mule trains walk the roads; the garrison's spearmen march out to a tally stone; a loss fells a log (with a sand-glass) across the road
  const rival = new THREE.Group(); table.add(rival);
  const muleMat = mat('#8d7b66', .9), muleDark = mat('#5a4b3c', .9), glassMat = new THREE.MeshStandardMaterial({ color: '#d6e6e4', roughness: .15, transparent: true, opacity: .38, depthWrite: false }), sandMat = mat('#d8b46a', .9), logEnd = mat('#c9a56a', .9);
  function mkMule() { const g = new THREE.Group(), legs = [];
    g.add(box(.52, .38, 1.02, muleMat, 0, .64, 0), box(.2, .34, .36, muleMat, 0, .9, .62), box(.15, .15, .22, muleDark, 0, .83, .86), cone(.045, .2, muleDark, -.07, 1.14, .6, 4, 0), cone(.045, .2, muleDark, .07, 1.14, .6, 4, 0), box(.05, .05, .3, muleDark, 0, .66, -.62));
    const bl = box(.58, .1, .66, stripeMat(), 0, .86, -.02); g.add(bl); const sb = makeSaltBlocks(3); sb.position.set(0, .9, -.02); sb.scale.setScalar(1.15); g.add(sb);
    for (const [x, z] of [[-.17, .36], [.17, .36], [-.17, -.36], [.17, -.36]]) { const l = new THREE.Group(); l.position.set(x, .46, z); l.add(box(.11, .48, .11, muleDark, 0, -.24, 0)); g.add(l); legs.push(l); }
    g.userData.legs = legs; g.scale.setScalar(2); return shadowed(g); }
  function mkSpear(col) { const g = new THREE.Group(), tun = mat(col, .85), hel = mat('#9a9486', .6), wd = mat('#8a6a42', .8);
    const sp = cyl(.02, .02, 1.2, wd, .16, .68, 0, 5), tip = cone(.055, .2, hel, .16, 1.38, 0, 4, 0), sh = cyl(.12, .12, .03, mat(PAL.ochre, .7), -.15, .34, .08, 10); sh.rotation.x = Math.PI / 2;
    const pn = new THREE.Mesh(new THREE.PlaneGeometry(.3, .16), new THREE.MeshStandardMaterial({ color: PAL.ochre, side: THREE.DoubleSide })); pn.geometry.translate(.15, 0, 0); pn.position.set(.17, 1.22, 0);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(.085, 8, 6), mat('#d7b48f', .8)); hd.position.y = .56;
    g.add(cone(.15, .5, tun, 0, .28, 0, 7, 0), hd, cyl(.09, .1, .08, hel, 0, .63, 0, 8), sp, tip, sh, pn); g.userData.pn = pn; g.scale.setScalar(2.3); return shadowed(g); }
  const robj = {}, bobj = {}, pdots = [], pdotG = new THREE.Group(); rival.add(pdotG);
  const pdotGeo = new THREE.CylinderGeometry(.3, .3, .06, 10), pdotMat = new THREE.MeshBasicMaterial({ color: PAL.ochre, fog: false });
  const plC = document.createElement('canvas'); plC.width = 512; plC.height = 192; const plTx = new THREE.CanvasTexture(plC); plTx.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Sprite(new THREE.SpriteMaterial({ map: plTx, fog: false, depthTest: false, transparent: true })); plaque.renderOrder = 10; plaque.scale.set(6.2, 2.33, 1); plaque.center.set(.5, 0); plaque.visible = false; rival.add(plaque);
  plaque.userData.redraw = o => { const g = plC.getContext('2d'), w = 512, h = 192; g.clearRect(0, 0, w, h); slabCard(g, 6, 6, w - 12, h - 12, 28, false); engrave(g, o.trade ? 'TRADERS ' + o.str : 'NEXT ' + o.str, w / 2, h * .38, 82); engrave(g, o.in + 's', w / 2, h * .72, 58, FONT_NUM_R, '700 '); plTx.needsUpdate = true; };
  let pSig = '', plSig = '';
  const faceFor = (F, stage) => (g, w, h) => { g.clearRect(0, 0, w, h); slabCard(g, 6, 6, w - 12, h - 12, 36, false);
    const lw = stage && F.win, rw = stage && !F.win, gv = stage ? F.gr : F.g, cv = stage ? F.cr : F.c;
    if (stage) { g.fillStyle = 'rgba(200,150,62,.5)'; g.beginPath(); g.roundRect(lw ? 30 : w / 2 + 6, 30, w / 2 - 36, h - 130, 22); g.fill(); }
    engrave(g, 'GARRISON', w * .25, 70, 50); engrave(g, 'SALT', w * .75, 70, 50); engrave(g, 'VS', w / 2, h * .4, 54);
    engrave(g, String(gv), w * .25, h * .42, 170, FONT_NUM_R, '700 '); engrave(g, String(cv), w * .75, h * .42, 170, FONT_NUM_R, '700 ');
    engrave(g, stage ? (F.win ? 'GARRISON HELD' : 'CARAVAN BROKE THROUGH') : 'ROLLING 2 EACH SIDE', w / 2, h - 52, stage ? 56 : 46); };
  function mkFight(c, F) { const o = { g: new THREE.Group(), flip: 0, shown: 0 }, hp = PT(F.q, F.r), cp = rpos(CULT_AT[F.cid].q, CULT_AT[F.cid].r);
    o.g.position.set(hp.x, hp.y, hp.z - 1.6); const slab = new THREE.Group(), body = bevBox(4.8, .36, 3.3, .08, capMat); body.position.set(0, .18, -1.65); const fc = textPlane(768, 528, 4.5, 3.1, (g, w, h, fn) => fn(g, w, h));
    fc.rotation.x = -Math.PI / 2; fc.position.set(0, .375, -1.65); fc.receiveShadow = false; fc.material.polygonOffset = true; fc.material.polygonOffsetFactor = -2; slab.add(body, fc); slab.rotation.x = 1.0; o.slab = slab; o.fc = fc; o.g.add(slab);
    const mk = (col, x) => { const pg = new THREE.Group(), pn = col ? makePennant(2.4) : makeFlag(); if (!col) pn.scale.setScalar(2.6); pg.position.set(x, 0, -.2); pg.add(pn); o.g.add(pg); return { pg, pn }; };
    o.bl = mk(0, -3.0); o.br = mk(1, 3.0); o.fc.userData.redraw(faceFor(F, false)); o.fdraw = 'a'; o.cp = cp; o.hp = hp; shadowed(o.g); rival.add(o.g); return o; }
  function mkBlock(b, t, fresh) { const o = { g: new THREE.Group(), t0: fresh ? t : -99, gone: null, key: key(b.q, b.r) }, p = PT(b.q, b.r); o.g.position.copy(p);
    let ang = 0; { const nb = DIRS.map(([a, c]) => ({ q: b.q + a, r: b.r + c })).filter(h => (!h.q && !h.r) || isRoadHex(lastS, h.q, h.r)); if (nb.length >= 2) { const a = rpos(nb[0].q, nb[0].r), c = rpos(nb[1].q, nb[1].r); ang = Math.atan2(c.x - a.x, c.z - a.z); } }
    const lg = new THREE.Group(); lg.rotation.y = ang + Math.PI / 2;
    for (const [y, z, r] of [[.42, 0, .4], [.4, .55, .36], [.82, .27, .34]]) { const L = cyl(r, r, 3.8, M.wood, 0, y, z, 9); L.rotation.z = Math.PI / 2; lg.add(L); for (const sx of [-1, 1]) { const e = cyl(r * .97, r * .97, .04, logEnd, sx * 1.91, y, z, 9); e.rotation.z = Math.PI / 2; lg.add(e); } }
    for (const sx of [-1.3, 1.3]) lg.add(cone(.16, .9, M.wood, sx, .45, -.55, 4, 0)); o.log = lg; o.g.add(lg);
    const gl = new THREE.Group(); gl.position.set(1.6, 0, 1.9); gl.rotation.y = -.4; gl.scale.setScalar(1.6);
    for (const y of [.04, 1.02]) gl.add(cyl(.34, .36, .08, M.wood, 0, y, 0, 10)); for (let i = 0; i < 3; i++) { const a = i * 2.094; gl.add(cyl(.025, .025, 1.0, M.wood, Math.cos(a) * .29, .53, Math.sin(a) * .29, 5)); }
    const up = new THREE.Mesh(new THREE.ConeGeometry(.28, .42, 10), glassMat), dn = new THREE.Mesh(new THREE.ConeGeometry(.28, .42, 10), glassMat); up.position.y = .76; up.rotation.x = Math.PI; dn.position.y = .3; gl.add(up, dn);
    const su = new THREE.Mesh(new THREE.ConeGeometry(.24, .38, 10), sandMat), sd = new THREE.Mesh(new THREE.ConeGeometry(.24, .38, 10), sandMat), th = cyl(.012, .012, .4, sandMat, 0, .53, 0, 4); su.position.y = .76; su.rotation.x = Math.PI; sd.position.y = .27; gl.add(su, sd, th); o.su = su; o.sd = sd; o.th = th; o.gl = gl; o.g.add(gl);
    shadowed(o.g); rival.add(o.g); return o; }
  const board = createBoard({ table, capMat, rpos, RS, TOPR, mkMule, mkSpear, slabCard, tmat, roadMat: roadMats[0] });
  // TAKE COMMAND stone: rises beside a halted caravan for 8s; a chiselled bar drains
  const ofC = document.createElement('canvas'); ofC.width = 768; ofC.height = 300; const ofTx = new THREE.CanvasTexture(ofC); ofTx.colorSpace = THREE.SRGBColorSpace;
  const offer = new THREE.Sprite(new THREE.SpriteMaterial({ map: ofTx, fog: false, depthTest: false, transparent: true })); offer.renderOrder = 12; offer.visible = false; offer.center.set(.5, 0); rival.add(offer);
  let ofSig = '', ofT0 = -9, ofId = null;
  function drawOffer(fr) { const g = ofC.getContext('2d'), w = 768, h = 300; g.clearRect(0, 0, w, h); slabCard(g, 8, 8, w - 16, h - 16, 38, true); engrave(g, 'TAKE COMMAND', w / 2, 112, 84);
    g.fillStyle = 'rgba(80,60,40,.3)'; g.beginPath(); g.roundRect(70, 200, w - 140, 44, 20); g.fill(); g.fillStyle = PAL.ochre; g.beginPath(); g.roundRect(74, 204, Math.max(2, (w - 148) * fr), 36, 16); g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(60,44,30,.85)'; g.beginPath(); g.roundRect(70, 200, w - 140, 44, 20); g.stroke(); ofTx.needsUpdate = true; }
  function syncOffer(s, t, f) { const o = s.salt && s.salt.offer, c = o && s.salt.caravans.find(x => x.id === o.id), on = !!c && !!c.fight && !s.command && f > .97 && !c.fight.res;
    if (!on) { offer.visible = false; ofId = null; return; } if (ofId !== o.id) { ofId = o.id; ofT0 = t; ofSig = ''; }
    const sg = String(Math.round(o.t / 8 * 40)); if (sg !== ofSig) { ofSig = sg; drawOffer(clamp(o.t / 8, 0, 1)); } const p = PT(c.fight.q, c.fight.r), a = easeOutBack(clamp((t - ofT0) / .45, 0, 1));
    offer.visible = true; const ur = o.t < 2.5 ? 1 + .04 * Math.sin(t * 16) : 1; offer.scale.set(9.4 * a * ur, 3.67 * a * ur, 1); offer.position.set(p.x, TOPR + 1.2 + Math.sin(t * (o.t < 2.5 ? 9 : 3)) * .12, p.z + 2.8); }
  let lastS = null;
  function syncRival(s, dt, t, f) {
    lastS = s; const sl = s.salt, on = f > .97 && !!sl; rival.visible = f > .5; syncOffer(s, t, f); const cmdId = s.command ? s.command.fight : -1;
    // blocks
    const bl = on ? s.blocks || [] : [], bk = new Set(bl.map(b => key(b.q, b.r)));
    for (const b of bl) { const k = key(b.q, b.r); if (!bobj[k]) bobj[k] = mkBlock(b, t, true); const o = bobj[k]; o.gone = null; const fr = clamp(b.t / BLOCK_T, 0, 1), a = clamp((t - o.t0) / .5, 0, 1), drop = (1 - a * a) * 4.5, sq = a >= 1 && t - o.t0 < .8 ? 1 - Math.sin((t - o.t0 - .5) / .3 * Math.PI) * .05 : 1;
      o.log.position.y = drop + (a >= 1 ? Math.max(0, Math.sin((t - o.t0 - .5) / .35 * Math.PI)) * .25 * Math.exp(-(t - o.t0 - .5) * 3) : 0); o.log.scale.y = sq; o.gl.scale.setScalar(1.6 * Math.max(.001, easeOutBack(clamp((t - o.t0 - .3) / .5, 0, 1)))); o.su.scale.set(1, Math.max(.001, fr), 1); o.su.position.y = .55 + .21 * fr; o.sd.scale.set(1, Math.max(.001, 1 - fr), 1); o.sd.position.y = .1 + .19 * (1 - fr); o.th.visible = fr > .01 && fr < .995 && a >= 1; o.g.visible = true; }
    for (const k in bobj) if (!bk.has(k)) { const o = bobj[k]; if (o.gone == null) o.gone = t; const a = clamp((t - o.gone) / .5, 0, 1); o.g.scale.setScalar(Math.max(.001, 1 - easeInOut(a))); o.g.position.y = TOPR + .02 - easeInOut(a) * .3; if (a >= 1) { rival.remove(o.g); delete bobj[k]; } }
    // spy: the route of the next caravan as ochre chalk dots, and its strength on a plaque
    const nc = on ? nextCaravan(s) : null, ps = nc ? nc.path.map(h => key(h.q, h.r)).join('|') : '';
    if (ps !== pSig) { pSig = ps; while (pdotG.children.length) pdotG.remove(pdotG.children[0]); pdots.length = 0;
      if (nc) { let n = 0; for (let i = 0; i < nc.path.length - 1; i++) { const a = PT(nc.path[i].q, nc.path[i].r), b = PT(nc.path[i + 1].q, nc.path[i + 1].r); for (let j = 0; j < 4; j++) { const m = new THREE.Mesh(pdotGeo, pdotMat); m.position.lerpVectors(a, b, (j + .5) / 4); m.position.y = TOPR + .12; m.renderOrder = 4; pdotG.add(m); pdots.push(m); n++; } } } }
    pdotG.visible = !!nc; pdots.forEach((m, i) => { m.scale.setScalar(.7 + .5 * Math.max(0, Math.sin(t * 3.2 - i * .7))); });
    if (nc) { const a = PT(nc.path[0].q, nc.path[0].r), b = PT(nc.path[1].q, nc.path[1].r), sg = nc.str + '|' + nc.trade + '|' + Math.ceil(nc.in); if (sg !== plSig) { plSig = sg; plaque.userData.redraw({ str: nc.str, in: Math.ceil(nc.in), trade: nc.trade }); } plaque.position.set(a.x, TOPR + 2.4, a.z); }
    plaque.visible = !!nc && !s.command;
    // caravans
    const cs = on ? sl.caravans : [], ids = new Set(cs.map(c => c.id));
    for (const c of cs) { let o = robj[c.id]; if (!o) { const n = 2 + (c.str >= 5 ? 1 : 0) + (c.str >= 7 ? 1 : 0), g = new THREE.Group(); o = robj[c.id] = { g, mules: [], t0: t, fx: null, ret: null, h: [] }; rival.add(g);
        for (let i = 0; i < n; i++) { const m = mkMule(); m.userData.ph = i * 1.3; g.add(m); o.mules.push(m); o.h.push(null); }
        const pn = c.trade ? makePennant(1.6) : makePennant(1.8); pn.position.set(0, .8, -.3); pn.scale.setScalar(.55); o.mules[0].add(pn); o.pn = pn.userData.cloth; const dv = makeVillager(); dv.scale.setScalar(.95); dv.position.set(.6, 0, .1); o.mules[0].add(dv); o.dv = dv; }
      const len = c.path.length, e = c.ph === 'walk' ? easeInOut(clamp(c.f, 0, 1)) : 0, u0 = c.i + c.dir * e, grow = Math.max(.001, easeOutBack(clamp((t - o.t0) / .6, 0, 1))), moving = c.ph === 'walk' && !c.done;
      o.mules.forEach((m, k) => { const u = u0 - c.dir * k * .46, a = clamp(Math.floor(u), 0, len - 2), fr = u - a, A = PT(c.path[a].q, c.path[a].r), B = PT(c.path[a + 1].q, c.path[a + 1].r), hd = Math.atan2(B.x - A.x, B.z - A.z) + (c.dir < 0 ? Math.PI : 0);
        m.position.lerpVectors(A, B, fr); const ph = t * 7 + m.userData.ph; m.position.y += moving ? Math.abs(Math.sin(ph)) * .05 : 0; if (o.h[k] == null) m.rotation.y = hd; else m.rotation.y += Math.atan2(Math.sin(hd - m.rotation.y), Math.cos(hd - m.rotation.y)) * Math.min(1, dt * 7); o.h[k] = hd;
        m.userData.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? 1.6 : 0)) * .55 : 0; }); m.scale.setScalar(2 * grow); m.rotation.z = moving ? Math.sin(ph * .5) * .02 : 0;
        if (k === 0) { if (o.wasMoving !== moving) { o.wasMoving = moving; o.chT = t; } } const sc = t - (o.chT == null ? -99 : o.chT) - k * .12, lean = sc < 0 ? 0 : moving ? -.07 * Math.exp(-sc * 3.5) * Math.cos(sc * 5) : .1 * Math.exp(-sc * 3) * Math.cos(sc * 8); m.rotation.x = lean; });
      o.pn.rotation.y = Math.sin(t * 2.6) * .45; o.dv.userData.tool.rotation.z = -.2 + Math.sin(t * 7) * .25; o.dv.visible = c.dir > 0 || true;
      if (c.fight && !o.fx && !o.fdone) { const F = c.fight, cu = s.cultures.find(x => x.id === F.cid); o.fx = mkFight(c, F); o.sp = []; const n = Math.max(1, Math.min(5, F.g)), col = F.cid === 'river' ? '#6f8e9a' : '#a8794a'; for (let i = 0; i < n; i++) { const sm = mkSpear(col); sm.userData.i = i; sm.userData.n = n; rival.add(sm); o.sp.push(sm); } o.fT = t; o.ret = null; }
      if (o.fx) { const F = c.fight, fighting = c.ph === 'fight'; if (!fighting && o.ret == null) o.ret = t;
        const rise = o.ret == null ? easeOutBack(clamp((t - o.fT - .2) / .6, 0, 1)) : 1 - easeInOut(clamp((t - o.ret) / .7, 0, 1)), X = o.fx; X.g.visible = rise > .003; X.g.scale.setScalar(Math.max(.001, rise) * 1.4); X.g.position.y = X.hp.y - (1 - Math.min(1, rise)) * 1.4 + (X.shown ? Math.max(0, Math.sin(clamp((t - X.flipT - .5) / .5, 0, 1) * Math.PI)) * .35 * Math.exp(-(t - X.flipT - .5) * 2) : 0); X.slab.rotation.x = 1.0 + (1 - clamp((t - o.fT - .2) / .9, 0, 1)) * .5 + (X.shown ? Math.sin((t - X.flipT) * 14) * .06 * Math.exp(-(t - X.flipT) * 4) : 0);
        if (F.res && X.shown === 0) { X.shown = 1; X.flipT = t; } const fa = X.shown ? clamp((t - X.flipT) / .6, 0, 1) : 1; if (X.shown) { if (fa >= .5 && X.fdraw === 'a') { X.fdraw = 'b'; X.fc.userData.redraw(faceFor(F, true)); } X.slab.scale.x = Math.max(.02, Math.abs(Math.cos(fa * Math.PI))); } else X.slab.scale.x = 1;
        const dip = X.shown ? easeOutBack(clamp((t - X.flipT - .5) / .6, 0, 1)) : 0; X.bl.pg.rotation.z = F.win ? 0 : dip * 1.1; X.br.pg.rotation.z = F.win ? -dip * 1.1 : 0; X.bl.pg.position.y = F.win ? 0 : -dip * .5; X.br.pg.position.y = F.win ? -dip * .5 : 0; X.bl.pn.userData.cloth.rotation.y = Math.sin(t * 2.4) * .45; X.br.pn.userData.cloth.rotation.y = Math.sin(t * 2.9) * .45;
        const a = o.ret == null ? easeInOut(clamp((t - o.fT) / 1.5, 0, 1)) : 1 - easeInOut(clamp((t - o.ret) / 1.5, 0, 1)), hx = X.hp.x, hz = X.hp.z, dx = X.cp.x - hx, dz = X.cp.z - hz, dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl;
        o.sp.forEach((m, i) => { const off = (i - (m.userData.n - 1) / 2) * 1.05, tx = hx + ux * 2.4 - uz * off, tz = hz + uz * 2.4 + ux * off, sx = X.cp.x - uz * off * .6, sz = X.cp.z + ux * off * .6;
          m.visible = a > .01 || o.ret == null; const lg = X.shown && F.win ? Math.max(0, Math.sin(clamp((t - X.flipT - .3) / .5, 0, 1) * Math.PI)) * .7 : 0; m.position.set(sx + (tx - sx) * a + ux * lg, TOPR + .02 + (a > .01 && a < .99 ? Math.abs(Math.sin(t * 9 + i)) * .12 : 0), sz + (tz - sz) * a + uz * lg); m.rotation.y = Math.atan2(-ux, -uz) + (o.ret != null && a > .01 ? Math.PI : 0);
          m.rotation.x = X.shown && !F.win ? dip * .25 : 0; m.scale.setScalar(2.3 * Math.max(.001, a > .02 ? 1 : a * 50)); m.userData.pn.rotation.y = Math.sin(t * 3 + i) * .4; });
        if (o.ret != null && t - o.ret > 1.6) { rival.remove(X.g); o.sp.forEach(m => rival.remove(m)); o.fx = null; o.fdone = true; } } // a caravan fights at most once
      o.g.visible = c.id !== cmdId; if (c.id === cmdId && o.fx) { o.fx.g.visible = false; o.sp.forEach(m => { m.visible = false; }); } // commanded: the units are on the board
    }
    for (const id in robj) if (!ids.has(+id)) { const o = robj[id]; if (o.gone == null) o.gone = t; const a = clamp((t - o.gone) / .5, 0, 1); o.g.scale.setScalar(Math.max(.001, 1 - easeInOut(a))); if (o.fx) { o.fx.g.visible = false; o.sp.forEach(m => { m.visible = false; }); } if (a >= 1) { rival.remove(o.g); if (o.fx) { rival.remove(o.fx.g); o.sp.forEach(m => rival.remove(m)); } delete robj[id]; } }
  }
  const easeIn = u => u * u;
  const foundFx = (tl, t) => { for (let i = 0; i < 3; i++) pulse(tl.q, tl.r, t + i * .28); };
  const select = (tl, t) => { selTl = tl; tabSig = ''; tabT = t; };
  const tapTile = (tl, t) => { const T = tiles[tl.q + ',' + tl.r]; if (T) T.hop = t; };
  return { sync, board, yard, sea, sayXZ, offer, hits, homeHit, tablet, select, get selected() { return selTl; }, tapTile, foundFx, setDust, pulse, say, get tabMode() { return tabMode; }, tileWorld: tl => { const p = rpos(tl.q, tl.r); return V3(p.x, TOPR + .3, p.z); }, tiles };
}
