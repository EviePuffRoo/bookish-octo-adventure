// P3 region view: a carved region table (19 hexes) with the tile world as the live centre tile, culture tiles and roads.
// Drawing only: reads state, never mutates it. The tile world itself is scaled/sunk by world.setFold.
import * as THREE from 'three';
import { PAL } from './style.js';
import { pbr, mat, M, box, cyl, cone, shadowed, textPlane, carve, engrave, stoneLabel, makeFlag, makeVillager, easeInOut, easeOut, easeOutBack, bevBox } from './world.js';
import { CULTURES, CULT_AT, roadPathTo } from './state.js';

export const RS = 3; // region hex circumradius
const SQ3 = Math.sqrt(3), TOPR = .35, V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rpos = (q, r) => ({ x: RS * SQ3 * (q + r / 2), z: RS * 1.5 * r });
const lin = c => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
const tintFor = (avg, target) => { const A = lin(avg), T = new THREE.Color(target); return new THREE.Color(Math.min(2.2, T.r / A.r), Math.min(2.2, T.g / A.g), Math.min(2.2, T.b / A.b)); };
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
  const { realScene, PH, capMat, strataMats, strataH, sheetMat } = world;
  const reg = new THREE.Group(); reg.visible = false; realScene.add(reg);
  const table = new THREE.Group(); reg.add(table);
  // carved table: a tall limestone slab (fills a portrait phone) over soil strata; the hex tiles sit in its middle
  const RW = 14.9, RD = 22.5, RT = RD;
  { const cap = new THREE.Mesh(new THREE.BoxGeometry(RW * 2 + .3, .4, RD * 2 + .3), capMat); cap.position.y = -.2; cap.receiveShadow = cap.castShadow = true; table.add(cap);
    let y = -.4; strataH.forEach((h, i) => { const w = (i % 2) * .16, l = new THREE.Mesh(new THREE.BoxGeometry(RW * 2 - w, h, RD * 2 - w), strataMats[i]); l.position.y = y - h / 2; l.castShadow = l.receiveShadow = true; table.add(l); y -= h; }); }
  // north margin: a carved wind rose and the survey plate; south margin: the plate is below the tiles
  const rose = textPlane(512, 512, 7.2, 7.2, (g, w, h) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    const c = w / 2; for (const [r, lw] of [[200, 6], [170, 3], [90, 4]]) { g.lineWidth = lw; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, long = i % 4 === 0, r1 = long ? 215 : 120, r0 = 30, wd = long ? 16 : 8;
      g.fillStyle = i % 2 ? 'rgba(255,248,230,.75)' : 'rgba(91,70,50,.7)'; g.beginPath(); g.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); g.lineTo(c + Math.cos(a + wd / 100) * r0, c + Math.sin(a + wd / 100) * r0); g.lineTo(c + Math.cos(a - wd / 100) * r0, c + Math.sin(a - wd / 100) * r0); g.closePath(); g.fill(); g.stroke(); }
    carve(g, 'N', c, 38, 46); });
  rose.userData.redraw(); rose.rotation.x = -Math.PI / 2; rose.position.set(0, .014, -17.3); table.add(rose);
  const northPlate = textPlane(2048, 160, 14, 1.1, (g, w, h) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.45)'; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); carve(g, 'ROADS REMEMBER EVERY CART', w / 2, h / 2 + 4, 96); });
  northPlate.userData.redraw(); northPlate.rotation.x = -Math.PI / 2; northPlate.position.set(0, .014, -13.2); table.add(northPlate);
  // south margin: three sockets kept for the region store (empty until the store drums arrive)
  for (let i = -1; i <= 1; i++) { const soc = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, .22, 24), mat('#a8977a', 1)); soc.position.set(i * 5.2, -.02, 19.4); soc.receiveShadow = true; table.add(soc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, .12, 6, 28), capMat); ring.rotation.x = Math.PI / 2; ring.position.set(i * 5.2, .1, 19.4); ring.receiveShadow = true; table.add(ring); }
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
    else if (!onRoad.has(tl.q + ',' + tl.r)) { sheet = new THREE.Group(); sheet.add(new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.35, 9, 1), sheetMat), new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.65, .5, 9, 1, true), sheetMat), new THREE.Mesh(new THREE.SphereGeometry(.5, 6, 5), sheetMat));
      sheet.children[0].position.y = .68; sheet.children[1].position.y = .22; sheet.children[2].position.set(.5, 1.0, 0); sheet.rotation.y = idx * 1.3; shadowed(sheet); top.add(sheet); }
    hit = new THREE.Mesh(new THREE.CylinderGeometry(RS * .95, RS * .95, 1.6, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .6; hit.userData.tile = tl; g.add(hit); hits.push(hit);
    tiles[tl.q + ',' + tl.r] = { g, top, sheet, tl, hop: -9, idx };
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
    const lab = stoneLabel(4.6, 1.3); lab.rotation.x = -Math.PI / 2; lab.position.set(0, .02, 1.3); lab.scale.setScalar(1 / 1.55); lab.userData.redraw(CULTURES[k].label); g.add(lab); g.userData.lab = lab;
    return g;
  }
  // home hit (tap the live tile to zoom back in)
  const homeHit = new THREE.Mesh(new THREE.CylinderGeometry(RS * .95, RS * .95, 1.8, 6), new THREE.MeshBasicMaterial({ visible: false })); homeHit.position.y = .8; reg.add(homeHit);
  // roads: ribbons over the hex centres from the home tile's edge to the culture tile
  const roadMats = [1, 2, 3].map(l => new THREE.MeshStandardMaterial({ map: roadTexture(l), roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  const WID = [1.0, 1.25, 1.5], roads = {};
  function buildRoad(rd) {
    const c = rd.path.map(h => { const p = rpos(h.q, h.r); return V3(p.x, TOPR + .02, p.z); }); if (c.length < 2) return null;
    c[0] = c[0].clone().lerp(c[1], .52); c[c.length - 1] = c[c.length - 1].clone().lerp(c[c.length - 2], .36);
    const curve = new THREE.CatmullRomCurve3(c, false, 'centripetal'), N = 40, W = WID[rd.level - 1], pos = [], uv = [], idx = []; let L = 0, prev = null;
    for (let i = 0; i <= N; i++) { const p = curve.getPoint(i / N), tn = curve.getTangent(i / N), nx = -tn.z * W / 2, nz = tn.x * W / 2; if (prev) L += p.distanceTo(prev); prev = p;
      pos.push(p.x + nx, p.y, p.z + nz, p.x - nx, p.y, p.z - nz); uv.push(L / (W * 2.67), 0, L / (W * 2.67), 1); if (i < N) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, roadMats[rd.level - 1]); m.receiveShadow = true; m.renderOrder = 1; table.add(m); const ws = []; for (let i = 0; i < 1 + rd.level; i++) { const v = makeVillager(); v.scale.setScalar(1.9); v.visible = false; table.add(v); ws.push({ v, u0: i / (1 + rd.level), spd: .05 + i * .012, dir: i % 2 ? -1 : 1 }); }
    return { m, N, level: rd.level, curve, ws };
  }
  // taps in the region: an ochre ring on the tile and a carved word that rises off it
  const fx = [], sayCache = {};
  const pulse = (q, r, t) => { const p = rpos(q, r), m = new THREE.Mesh(new THREE.RingGeometry(RS * .55, RS * .72, 6), new THREE.MeshBasicMaterial({ color: PAL.ochre, transparent: true, side: THREE.DoubleSide, fog: false, depthTest: false }));
    m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(p.x, TOPR + .1, p.z); m.renderOrder = 9; reg.add(m); fx.push({ m, t0: t, kind: 'ring' }); };
  const say = (txt, tl, t) => { let tx = sayCache[txt]; if (!tx) { const c = document.createElement('canvas'); c.width = 640; c.height = 128; const g = c.getContext('2d');
      g.fillStyle = 'rgba(217,203,176,.95)'; g.beginPath(); g.roundRect(6, 6, 628, 116, 26); g.fill(); g.strokeStyle = PAL.loam; g.lineWidth = 5; g.stroke(); engrave(g, txt, 320, 68, 78); tx = sayCache[txt] = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, fog: false, depthTest: false, transparent: true })), p = rpos(tl.q, tl.r); sp.renderOrder = 11; sp.position.set(p.x, TOPR + 2, p.z); reg.add(sp); fx.push({ m: sp, t0: t, kind: 'say', p }); };
  let roadSig = '', lastF = -1;
  function sync(s, dt, t, f, ui = {}) {
    reg.visible = f > .005; if (!reg.visible) return;
    const rise = easeInOut(clamp((f - .15) / .4, 0, 1)); table.position.y = -(1 - rise) * (PH + 3);
    for (let i = fx.length - 1; i >= 0; i--) { const o = fx[i], a = (t - o.t0) / (o.kind === 'say' ? 1.6 : .9);
      if (a >= 1) { reg.remove(o.m); o.m.material.dispose(); fx.splice(i, 1); continue; }
      if (o.kind === 'ring') { o.m.scale.setScalar(.8 + easeOut(a)); o.m.material.opacity = 1 - a * a; }
      else { const g = easeOutBack(Math.min(1, a / .2)); o.m.scale.set(7.2 * g, 1.44 * g, 1); o.m.position.y = TOPR + 2 + easeOut(a) * 1.4; o.m.material.opacity = a < .7 ? 1 : 1 - (a - .7) / .3; } }
    // roads (rebuilt when a level changes), revealed as the fold lands
    const sg = s.region.roads.map(r => r.cid + r.level).join();
    if (sg !== roadSig) { roadSig = sg; for (const k in roads) { table.remove(roads[k].m); roads[k].m.geometry.dispose(); roads[k].ws.forEach(w => table.remove(w.v)); delete roads[k]; } for (const rd of s.region.roads) { const r = buildRoad(rd); if (r) roads[rd.cid] = r; } }
    const rv = easeInOut(clamp((f - .7) / .3, 0, 1)); for (const k in roads) { roads[k].m.geometry.setDrawRange(0, Math.floor(roads[k].N * rv) * 6); roads[k].m.visible = rv > .01; }
    // idle life: wind in the trees, smoke from the cultures, villagers walking the roads
    const settled = f > .97, wind = Math.sin(t * .7) * .5 + .5;
    for (const tr of trees) { tr.rotation.z = Math.sin(t * 1.6 + tr.userData.ph) * (.04 + .05 * wind); tr.rotation.x = Math.cos(t * 1.3 + tr.userData.ph) * .03; }
    for (const S of smokes) S.sm.forEach((m, i) => { const a = ((t * .28 + i / S.sm.length) % 1); m.visible = true; m.position.set(S.x + a * .5 + Math.sin(a * 6 + i) * .05, S.y + a * 1.1, S.z); m.scale.setScalar(.5 + a * 1.4); m.material.opacity = Math.min(1, a * 5) * (1 - a) * .55; });
    for (const k in roads) for (const w of roads[k].ws) { const ph = (w.u0 + t * w.spd) % 2, u = ph < 1 ? ph : 2 - ph, p = roads[k].curve.getPoint(Math.min(.98, Math.max(.02, u))), q = roads[k].curve.getPoint(Math.min(.99, u + .01));
      w.v.visible = settled; w.v.position.set(p.x, p.y, p.z); w.v.rotation.y = Math.atan2(q.x - p.x, q.z - p.z) + (ph < 1 ? 0 : Math.PI); w.v.position.y += Math.abs(Math.sin(t * 7 + w.u0 * 9)) * .05; w.v.userData.tool.rotation.z = -.2 + Math.sin(t * 7 + w.u0 * 9) * .25; }
    // tiles: culture tiles slide in from their forecourt plinths; sheets settle over empty tiles
    for (const k in tiles) { const T = tiles[k], p = rpos(T.tl.q, T.tl.r);
      if (T.tl.kind === 'river' || T.tl.kind === 'hills') { const C = world.CULT[T.tl.kind], a = clamp((f - .3) / .2, 0, 1), e = easeInOut(clamp((f - .5) / .5, 0, 1));
        T.g.visible = a > .01; T.g.position.set(C.x + (p.x - C.x) * e, -(1 - easeOut(a)) * 5 + Math.sin(e * Math.PI) * 1.4, C.z + (p.z - C.z) * e); T.g.scale.setScalar(.73 + .27 * e);
        const cg = T.top.children[T.top.children.length - 1], u = cg.userData; u.flag.userData.cloth.rotation.y = Math.sin(t * 2.4) * .4; u.v.userData.tool.rotation.z = -.2 + Math.sin(t * 1.6) * .15; u.v.rotation.y = Math.sin(t * .5) * .7 + Math.PI * .6; if (u.water) u.water.material.color.setHSL(.55, .12, .42 + Math.sin(t * 2) * .03); }
      if (T.sheet) { const a = clamp((f - .78 - T.idx * .008) / .2, 0, 1), hp = t - T.hop, hop = hp >= 0 && hp < .5 ? Math.sin(hp / .5 * Math.PI) : 0; T.sheet.visible = a > .01; T.sheet.scale.setScalar(Math.max(.001, easeOutBack(a)) * (1 + hop * .06)); T.sheet.position.y = hop * .45; T.sheet.rotation.z = Math.sin(hp * 28) * .05 * hop + Math.sin(t * 1.5 + T.idx) * .015; T.sheet.rotation.x = Math.sin(t * 1.2 + T.idx * 2) * .012; } }
  }
  const tapTile = (tl, t) => { const T = tiles[tl.q + ',' + tl.r]; if (T) T.hop = t; };
  return { sync, hits, homeHit, tapTile, pulse, say, tileWorld: tl => { const p = rpos(tl.q, tl.r); return V3(p.x, TOPR + .3, p.z); }, tiles };
}
