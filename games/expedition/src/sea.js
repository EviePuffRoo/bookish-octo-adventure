// P6b Sea, M1: the flood (once), 24 sea hexes round the region table, stone quays on coastal tiles, harbours and ships.
// Drawing only: reads state, never mutates it. The water lives in the gallery (visible at every scale); quays and harbours stand on the table.
import * as THREE from 'three';
import { PAL, FONT_NUM } from './style.js';
import { sfx } from './sound.js';
import { M, mat, box, cyl, cone, shadowed, textPlane, engrave, stoneLabel, bevBox, easeInOut, easeOut, easeOutBack, makeVillager } from './world.js';
import { HARBOUR, SEA_HEXES, MAX_HARBOURS, shipCap, SHIP_T, coastDir, harbourAt, harbourOk, canHarbour, seaRing, nearRing, harbourRing, isleCulture, fisheryAt, fisherySites, FISHERY, MAX_FISHERIES, FISH_T, ISLE_STAGES, STORE_SHIP, PEARLS_PER_BP, STANCES, stanceOf, STANCE_REFORM_T, canStance, payMult, shipIdle, DRIFT_AT, fisheryOk, cargoRes } from './state.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const SEA = { a: 20.0, b: 25.8, flood: 2.4, TW: 14.95, R: 4.3 }; // ring half-extents round the table (half 14.95 x 20.75); hex radius; flood seconds
const STEPS = 5, STEP_W = .55;

export function createSea({ world, table, reg, slabCard, rpos, RS, TOPR }) {
  const { realScene, PH, capMat } = world, SEA_Y = -PH + .02;
  const seaG = new THREE.Group(); realScene.add(seaG);

  // ---- water: a shallow slate-blue film over the whole gallery floor, drifting wave crests ----
  const wc = document.createElement('canvas'); wc.width = wc.height = 256; { const g = wc.getContext('2d'); g.fillStyle = '#4c6b80'; g.fillRect(0, 0, 256, 256); let n = 11; const rn = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { const y0 = rn() * 256, k = 1 + Math.floor(rn() * 3), ph = rn() * 6.28, A = 3 + rn() * 5, dark = i % 3 === 0; g.strokeStyle = dark ? 'rgba(30,52,70,.32)' : 'rgba(170,200,214,.34)'; g.lineWidth = 1.5 + rn() * 2.5;
      for (const oy of [-256, 0, 256]) { g.beginPath(); for (let x = 0; x <= 256; x += 8) { const y = y0 + oy + Math.sin(x / 256 * Math.PI * 2 * k + ph) * A; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } } }
  const wtex = new THREE.CanvasTexture(wc); wtex.wrapS = wtex.wrapT = THREE.RepeatWrapping; wtex.repeat.set(60, 60); wtex.colorSpace = THREE.SRGBColorSpace; wtex.anisotropy = 4;
  const waterMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: wtex, roughness: .26, metalness: .04, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = SEA_Y; water.renderOrder = 0; water.receiveShadow = true; water.visible = false; seaG.add(water);

  // ---- the 24 sea hexes: pale swell patches in a ring round the table (instanced, bobbing) ----
  const pts = seaRing(), ringG = new THREE.Group(); seaG.add(ringG);
  const hexGeo = new THREE.CircleGeometry(SEA.R, 6); hexGeo.rotateX(-Math.PI / 2); hexGeo.rotateY(Math.PI / 6);
  const rimGeo = new THREE.RingGeometry(SEA.R * .9, SEA.R * .99, 6); rimGeo.rotateX(-Math.PI / 2); rimGeo.rotateY(Math.PI / 6);
  const patchMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .2, metalness: .05, transparent: true, opacity: .5, depthWrite: false }), rimMat = new THREE.MeshBasicMaterial({ color: '#e6efec', transparent: true, opacity: .4, depthWrite: false, fog: true });
  const patches = new THREE.InstancedMesh(hexGeo, patchMat, SEA_HEXES), rims = new THREE.InstancedMesh(rimGeo, rimMat, SEA_HEXES); patches.renderOrder = 1; rims.renderOrder = 1; ringG.add(patches, rims);
  const dum = new THREE.Object3D(), tcol = new THREE.Color(), CA = new THREE.Color('#7e98a4'), CB = new THREE.Color('#a9c1c6');
  for (let i = 0; i < SEA_HEXES; i++) patches.setColorAt(i, CA);

  // ---- stone quays: a causeway over the table margin and steps down to the water, for each coastal tile (all in two instanced meshes) ----
  const quayStone = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), capMat, 160), quayIron = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.dark, 40);
  quayStone.castShadow = quayStone.receiveShadow = true; quayIron.castShadow = true; quayStone.count = quayIron.count = 0; table.add(quayStone, quayIron);
  const hits = [], quays = []; let built = false, nS = 0, nI = 0;
  const put = (im, i, x, y, z, w, h, d) => { dum.position.set(x, y, z); dum.scale.set(w, h, d); dum.rotation.set(0, 0, 0); dum.updateMatrix(); im.setMatrixAt(i, dum.matrix); };
  function buildQuays(s) {
    for (const tl of s.region.tiles) { const dir = coastDir(tl.q, tl.r); if (!dir || tl.kind === 'river' || tl.kind === 'hills') continue;
      const p = rpos(tl.q, tl.r), d = dir, x0 = p.x + d * (RS * Math.sqrt(3) / 2 - .05), x1 = d * SEA.TW, cx = (x0 + x1) / 2, L = Math.abs(x1 - x0), S = (x, y, z, w, h, dd) => put(quayStone, nS++, x, y, z, w, h, dd), I = (x, y, z, w, h, dd) => put(quayIron, nI++, x, y, z, w, h, dd);
      S(cx, .07, p.z, L, .16, 2.0); S(cx, .3, p.z - 1.1, L, .5, .2); S(cx, .3, p.z + 1.1, L, .5, .2);
      for (let k = 0; k < STEPS; k++) { const top = -(k + 1) * PH / 6; S(d * (SEA.TW + STEP_W * (k + .5)), (top - PH) / 2, p.z, STEP_W, top + PH, 2.0); }
      for (const sz of [-.7, .7]) I(d * (SEA.TW - .35), .33, p.z + sz, .24, .36, .24);
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.8, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(p.x + d * (RS * Math.sqrt(3) / 2 + 1.4), .7, p.z); hit.userData.quay = tl; table.add(hit); hits.push(hit);
      quays.push({ tl, d, x: x1, z: p.z, hit }); }
    quayStone.count = nS; quayIron.count = nI; quayStone.instanceMatrix.needsUpdate = quayIron.instanceMatrix.needsUpdate = true; built = true;
  }

  // ---- ships: a small sail model (wooden hull, deck cargo, a lateen sail with an ochre stripe) ----
  const hullMat = mat('#7b5a3a', .85), deckMat = mat('#a88459', .9), sailMat = new THREE.MeshStandardMaterial({ color: '#e4d9bd', roughness: .95, side: THREE.DoubleSide }), stripeM = new THREE.MeshStandardMaterial({ color: PAL.ochre, roughness: .9, side: THREE.DoubleSide });
  function hullGeo(grow, depth) { const sh = new THREE.Shape(); const w = .9 - grow, b = 2.1 - grow; sh.moveTo(-w * .85, -1.7); sh.lineTo(w * .85, -1.7); sh.lineTo(w, .5); sh.lineTo(0, b); sh.lineTo(-w, .5); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); return g; }
  const hullG = hullGeo(0, .55), deckG = hullGeo(.13, .04);
  const sailG = (() => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(2.1, 0); sh.lineTo(0, 3.1); sh.closePath(); return new THREE.ShapeGeometry(sh); })(), stripeG = (() => { const sh = new THREE.Shape(); sh.moveTo(.7, 0); sh.lineTo(1.05, 0); sh.lineTo(0, 1.55); sh.lineTo(0, 1.05); sh.closePath(); return new THREE.ShapeGeometry(sh); })();
  const pearlG = new THREE.SphereGeometry(.22, 10, 8), pearlMat = new THREE.MeshStandardMaterial({ color: '#f1ebdd', roughness: .22, metalness: .1 });
  function mkShip() { const g = new THREE.Group(), h = new THREE.Mesh(hullG, hullMat); g.add(h); const dk = new THREE.Mesh(deckG, deckMat); dk.position.y = .55; g.add(dk);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.9, .12, .1), M.ochre); band.position.set(0, .45, -1.72); g.add(band);
    g.add(cyl(.06, .08, 3.4, M.wood, 0, 2.25, .1, 6)); const rig = new THREE.Group(); rig.position.set(0, .75, .1); const sail = new THREE.Mesh(sailG, sailMat), st = new THREE.Mesh(stripeG, stripeM); sail.position.z = st.position.z = .02; st.position.z = .03; sail.rotation.y = Math.PI / 2; st.rotation.y = Math.PI / 2; rig.add(sail, st); g.add(rig);
    const boom = cyl(.04, .04, 2.2, M.wood, 0, .78, -.95, 5); boom.rotation.x = Math.PI / 2; g.add(boom);
    const pn = new THREE.Mesh(new THREE.PlaneGeometry(.7, .26), new THREE.MeshStandardMaterial({ color: PAL.ochre, side: THREE.DoubleSide })); pn.geometry.translate(.35, 0, 0); pn.position.set(0, 3.85, .1); pn.rotation.y = Math.PI / 2; g.add(pn); g.userData.pn = pn; g.userData.rig = rig;
    const cr = new THREE.Group(); for (const [x, z] of [[-.3, -.9], [.35, -.7], [0, -1.2]]) cr.add(box(.5, .38, .5, M.wood, x, .76, z)); cr.add(box(.46, .3, .46, M.stone, .1, 1.05, -.8)); g.add(cr); g.userData.cr = cr;
    const pl = new THREE.Group(); for (const [x, y, z] of [[-.25, .88, -.95], [.2, .88, -.8], [0, .88, -1.2], [-.02, 1.08, -.95], [.3, .88, -1.15]]) { const m = new THREE.Mesh(pearlG, pearlMat); m.position.set(x, y, z); pl.add(m); } pl.visible = false; g.add(pl); g.userData.pl = pl;
    g.scale.setScalar(1.15); return shadowed(g); }
  const ships = {}; // by id: { g, t0, hk }
  // wakes: pale rings that spread and fade behind a sailing ship (pooled)
  const wakeMat = new THREE.MeshBasicMaterial({ color: '#eaf3f0', transparent: true, opacity: .5, depthWrite: false, fog: true }), wakeGeo = new THREE.RingGeometry(.55, .85, 18); wakeGeo.rotateX(-Math.PI / 2);
  const wakes = []; for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(wakeGeo, wakeMat.clone()); m.visible = false; m.renderOrder = 2; seaG.add(m); wakes.push({ m, t0: -9 }); } let wi = 0, wakeT = 0;
  const splash = (x, z, t, big) => { const w = wakes[wi++ % wakes.length]; w.t0 = t; w.big = big ? 2.6 : 1; w.m.position.set(x, SEA_Y + .14, z); w.m.visible = true; };

  // ---- harbour dressing on the quay: warehouse, crane, crates, lamp, sign, dockhand ----
  const harbours = {}; let hSig = '';
  function mkHarbour(q, t0) { const d = q.d, g = new THREE.Group(); g.position.set(d * SEA.TW, 0, q.z); table.add(g); // local +x points out to sea (west harbours are mirrored in x)
    const wh = new THREE.Group(); wh.position.set(-1.0, 0, 2.3); wh.add(bevBox(1.8, 1.0, 1.3, .05, M.wall)); wh.children[0].position.y = .5; const roof = cone(1.35, .75, M.thatch, 0, 1.38, 0, 4, Math.PI / 4); roof.scale.set(1, 1, .75); wh.add(roof, box(.5, .62, .06, M.wood, 0, .31, .66)); g.add(wh);
    const crane = new THREE.Group(); crane.position.set(-.5, 0, -.5); crane.add(cyl(.2, .26, 2.3, M.wood, 0, 1.15, 0, 6)); const jib = new THREE.Group(); jib.position.y = 2.25; jib.add(box(2.7, .16, .16, M.wood, 1.0, 0, 0), box(.16, .16, .8, M.dark, -.9, 0, 0), cyl(.015, .015, 1.3, M.dark, 2.2, -.65, 0, 4)); const hook = box(.2, .14, .2, M.dark, 2.2, -1.35, 0); jib.add(hook); crane.add(jib, cone(.34, .3, M.ochre, 0, 2.4, 0, 6, 0)); g.add(crane);
    for (const [x, z, s] of [[-1.5, .2, 1], [-1.5, -.4, .9], [-1.75, -.05, .8]]) { const c = box(.5 * s, .4 * s, .5 * s, M.wood, x, .08 + .2 * s + (x < -1.6 ? .4 : 0), z); g.add(c); }
    const lamp = new THREE.Group(); lamp.position.set(-.1, 0, 1.15); lamp.add(cyl(.05, .06, 1.5, M.dark, 0, .75, 0, 5), cone(.2, .26, M.ochre, 0, 1.6, 0, 6, 0)); g.add(lamp);
    const lab = stoneLabel(3.6, 1.2); lab.userData.redraw('HARBOUR'); lab.rotation.x = -Math.PI / 2 + .9; lab.scale.x = d; lab.position.set(-1.0, 2.3, 2.45); g.add(lab); for (const sx of [-1.7, 1.7]) g.add(cyl(.05, .05, 1.2, M.dark, -1.0 + sx * .5, 1.7, 2.45, 5));
    const v = makeVillager(); v.scale.setScalar(1.4); v.position.set(-1.2, .08, .1); g.add(v); shadowed(g);
    return { g, jib, hook, v, t0, d, q }; }

  // ---- P6b M2: the Isle folk's two islands (mini plinths in the water; drift adds rope walks, pearl beds, a lantern pier) ----
  const grassM = mat('#7E8B5E', .95), wicker = mat('#b08a52', .95), ropeM = mat('#c9b48a', .95), lampM = new THREE.MeshStandardMaterial({ color: PAL.ochre, emissive: '#d9a24a', emissiveIntensity: .8, roughness: .6 });
  const isleHits = [], isles = {};
  function mkIsle(I, t0) { const p = pts[I.idx], out = Math.sign(p.z) || 1, g = new THREE.Group(); g.position.set(p.x, SEA_Y, p.z);
    g.add(cyl(3.9, 4.4, 1.5, capMat, 0, .25, 0, 14), cyl(3.5, 3.7, .24, grassM, 0, 1.0, 0, 14));
    [[-1.5, -.6, .3], [1.3, -1.2, -.4], [.3, 1.5, .6]].forEach(([x, z, r]) => { const h = new THREE.Group(); h.position.set(x, 1.12, z); h.rotation.y = r; const b = bevBox(1.2, .85, 1.05, .05, M.wall); b.position.y = .42; h.add(b, cone(1.0, .72, M.thatch, 0, 1.2, 0, 4, Math.PI / 4), box(.34, .55, .06, M.wood, 0, .28, .54)); g.add(h); });
    g.add(cyl(.05, .06, 2.9, M.wood, 2.1, 2.45, .7, 5)); const pn = new THREE.Mesh(new THREE.PlaneGeometry(.9, .36), new THREE.MeshStandardMaterial({ color: PAL.ochre, side: THREE.DoubleSide })); pn.geometry.translate(.45, 0, 0); pn.position.set(2.1, 3.55, .7); g.add(pn);
    for (const sx of [-1, 1]) g.add(box(3.2, .14, 1.1, M.wood, sx * 5.2, .22, 0), cyl(.07, .07, .9, M.dark, sx * 6.5, .05, .45, 5), cyl(.07, .07, .9, M.dark, sx * 6.5, .05, -.45, 5));
    for (const [x, z] of [[-.6, 2.4], [1.8, 2.2]]) { g.add(cyl(.34, .28, .3, wicker, x, 1.28, z, 8)); for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(pearlG, pearlMat); m.position.set(x + (k - 1) * .13, 1.5, z + (k % 2) * .08); g.add(m); } }
    const lab = stoneLabel(11, 3.1); lab.userData.redraw('ISLE FOLK'); lab.rotation.x = -Math.PI / 2 + 1.0; lab.position.set(0, 4.3, 4.4); g.add(lab); for (const sx of [-4.6, 4.6]) g.add(cyl(.07, .07, 3.4, M.dark, sx, 2.5, 4.4, 5));
    const P = [new THREE.Group(), new THREE.Group(), new THREE.Group()]; // rope walks, pearl beds, lantern pier
    for (const sx of [-1, 1]) P[0].add(cyl(.09, .1, 1.5, M.wood, sx * 2.7, 1.75, -2.4, 5)); P[0].add(box(5.4, .06, .06, ropeM, 0, 2.3, -2.4), box(5.4, .06, .06, ropeM, 0, 2.0, -2.4), cyl(.32, .32, .16, ropeM, -1.2, 1.2, -2.0, 10), cyl(.26, .26, .16, ropeM, -.7, 1.2, -2.3, 10));
    [-2.4, 0, 2.4].forEach((x, i) => { const r = new THREE.Group(); r.position.set(x, .22, out * 6.0); r.add(box(1.7, .12, 1.2, M.wood, 0, 0, 0), box(.1, .2, .1, M.dark, -.7, .08, -.5), box(.1, .2, .1, M.dark, .7, .08, .5)); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(pearlG, pearlMat); m.position.set(-.5 + k * .33, .2, (k % 2) * .3 - .15); r.add(m); } r.userData.ph = i * 1.7; P[1].add(r); });
    P[2].add(cyl(.5, .72, 3.6, M.wall, -2.5, 2.8, -1.4, 8), cyl(.62, .56, .22, M.dark, -2.5, 4.7, -1.4, 8), cyl(.34, .34, .6, lampM, -2.5, 5.1, -1.4, 8), cone(.52, .5, M.ochre, -2.5, 5.65, -1.4, 8, 0));
    for (const q of P) { q.scale.setScalar(.001); q.visible = false; g.add(q); }
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 3, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1; hit.userData.isle = I.id; g.add(hit); isleHits.push(hit);
    shadowed(g); return { g, P, sc: [0, 0, 0], t0, I, hit, pn, kick: -9, stg: 0 }; }
  // ---- fisheries: a wicker weir on a sea hex beside a harbour, a basket that hops with each grain; ochre rings mark the free hexes ----
  const fish = {}, hints = {}; const hintMat = new THREE.MeshBasicMaterial({ color: PAL.ochre, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false, fog: false }), hintGeo = new THREE.RingGeometry(1.7, 2.25, 6); hintGeo.rotateX(-Math.PI / 2);
  function mkFishery(f, t0) { const p = pts[f.i], g = new THREE.Group(); g.position.set(p.x, SEA_Y, p.z); const w = new THREE.Group(); w.rotation.y = Math.atan2(-p.x, -p.z); g.add(w);
    for (const sd of [-1, 1]) for (let k = 0; k <= 5; k++) { const x = sd * k * .4, z = k * .55; w.add(cyl(.06, .07, 1.2, M.wood, x, .12, z, 5)); if (k < 5) { const nx = sd * (k + 1) * .4, nz = (k + 1) * .55, L = Math.hypot(nx - x, nz - z), pn = box(L, .55, .05, wicker, (x + nx) / 2, .28, (z + nz) / 2); pn.rotation.y = -Math.atan2(nz - z, nx - x); w.add(pn); } }
    const bk = new THREE.Group(); bk.position.set(0, .1, .35); bk.add(cyl(.34, .28, .34, wicker, 0, 0, 0, 8), cyl(.36, .36, .05, M.dark, 0, .2, 0, 8), cyl(.03, .03, .8, M.wood, .2, .5, 0, 4)); w.add(bk);
    const rip = new THREE.Mesh(new THREE.RingGeometry(.9, 1.05, 24), new THREE.MeshBasicMaterial({ color: '#e6efec', transparent: true, opacity: .5, depthWrite: false, fog: true })); rip.rotation.x = -Math.PI / 2; rip.position.y = .08; g.add(rip);
    shadowed(g); return { g, bk, rip, t0, made: f.made || 0, kick: -9 }; }
  const tabC = document.createElement('canvas'); tabC.width = 768; tabC.height = 300; const tabTx = new THREE.CanvasTexture(tabC); tabTx.colorSpace = THREE.SRGBColorSpace;
  const tablet = new THREE.Sprite(new THREE.SpriteMaterial({ map: tabTx, fog: false, depthTest: false, transparent: true })); tablet.renderOrder = 12; tablet.visible = false; tablet.center.set(.5, 0); reg.add(tablet);
  let sel = null, selT = -9, tabSig = '', shakeT = -9, floodT0 = null, seen = null, first = true;
  function drawTablet(s) { const g = tabC.getContext('2d'), st = s.region.store, ok = harbourOk(s); g.clearRect(0, 0, 768, 300); slabCard(g, 8, 8, 752, 284, 34, ok);
    engrave(g, 'BUILD HARBOUR', 384, 86, 92); g.globalAlpha = ok ? 1 : .8;
    engrave(g, 'TIMBER ' + (st.timber || 0) + '/' + HARBOUR.timber, 200, 172, 58, FONT_NUM, '700 '); engrave(g, 'STONE ' + (st.stone || 0) + '/' + HARBOUR.stone, 570, 172, 58, FONT_NUM, '700 ');
    engrave(g, 'FROM THE STORE · ONE SHIP · ' + shipCap(s) + ' UNITS', 384, 246, 40, FONT_NUM, '700 '); g.globalAlpha = 1; tabTx.needsUpdate = true; }

  // ---- the Isle folk tablet (pearls, five cargos, four stances) and the fishery tablet; buttons are rectangles in canvas space, hit by uv ----
  const isleC = document.createElement('canvas'); isleC.width = 768; isleC.height = 720; const isleTx = new THREE.CanvasTexture(isleC); isleTx.colorSpace = THREE.SRGBColorSpace;
  const isleTab = new THREE.Sprite(new THREE.SpriteMaterial({ map: isleTx, fog: false, depthTest: false, transparent: true })); isleTab.renderOrder = 12; isleTab.visible = false; reg.add(isleTab);
  const fishC = document.createElement('canvas'); fishC.width = 768; fishC.height = 300; const fishTx = new THREE.CanvasTexture(fishC); fishTx.colorSpace = THREE.SRGBColorSpace;
  const fishTab = new THREE.Sprite(new THREE.SpriteMaterial({ map: fishTx, fog: false, depthTest: false, transparent: true })); fishTab.renderOrder = 12; fishTab.visible = false; reg.add(fishTab);
  const IS_STANCES = ['trade', 'teach', 'spy', 'patron'], STANCE_NOTE = { trade: 'FULL PEARLS', teach: 'NO PEARLS · SCROLLS', spy: 'HALF PEARLS', patron: 'HALF PEARLS · DRIFT x2' }, CARGO_LABEL = { grain: 'GRAIN', timber: 'TIMBER', stone: 'STONE', goods: 'GOODS', ore: 'ORE' };
  let IB = [], isleSig = '', fishSig = '', selIsle = null, selFish = null, isleT = -9, fishT = -9, isleShake = -9;
  // carved plaque: a chamfered dressed-stone slab with a chiselled double border and iron studs, and sunk niches for its buttons (no rounded cards)
  const chamfer = (g, x, y, w, h, c) => { g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.lineTo(x, y + c); g.closePath(); };
  function plaque(g, x, y, w, h) {
    g.save(); g.fillStyle = 'rgba(40,28,18,.55)'; chamfer(g, x + 5, y + 10, w - 4, h - 4, 26); g.fill(); g.restore();
    g.save(); g.fillStyle = '#d3c6a7'; chamfer(g, x, y, w - 8, h - 10, 26); g.fill(); g.clip();
    let n = 11; const rn = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 520; i++) { g.fillStyle = i % 2 ? `rgba(255,248,230,${.05 + rn() * .1})` : `rgba(91,70,50,${.04 + rn() * .1})`; g.fillRect(x + rn() * w, y + rn() * h, 2 + rn() * 9, 1.5 + rn() * 2); }
    g.restore();
    g.lineWidth = 7; g.strokeStyle = 'rgba(60,44,30,.92)'; chamfer(g, x, y, w - 8, h - 10, 26); g.stroke();
    g.lineWidth = 4; g.strokeStyle = 'rgba(255,250,235,.85)'; chamfer(g, x + 5, y + 5, w - 18, h - 20, 20); g.stroke();
    g.lineWidth = 5; g.strokeStyle = 'rgba(60,44,30,.7)'; chamfer(g, x + 12, y + 12, w - 32, h - 34, 12); g.stroke();
    for (const [px, py] of [[x + 22, y + 22], [x + w - 38, y + 22], [x + 22, y + h - 40], [x + w - 38, y + h - 40]]) { g.fillStyle = 'rgba(40,28,18,.8)'; g.beginPath(); g.arc(px, py, 9, 0, 7); g.fill(); g.fillStyle = 'rgba(200,150,62,.9)'; g.beginPath(); g.arc(px - 1, py - 1, 6, 0, 7); g.fill(); } }
  function niche(g, x, y, w, h, glow) {
    g.save(); g.fillStyle = glow ? '#cdbd96' : '#bdb092'; g.fillRect(x, y, w, h); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = 'rgba(40,28,18,.38)'; g.fillRect(x, y, w, 8); g.fillRect(x, y, 8, h); g.fillStyle = 'rgba(255,250,235,.7)'; g.fillRect(x, y + h - 5, w, 5); g.fillRect(x + w - 5, y, 5, h); g.restore();
    g.lineWidth = 4; g.strokeStyle = 'rgba(60,44,30,.85)'; g.strokeRect(x, y, w, h);
    if (glow) { g.lineWidth = 6; g.strokeStyle = PAL.ochre; g.strokeRect(x + 7, y + 7, w - 14, h - 14); } }
  function drawIsle(s) { const g = isleC.getContext('2d'), cu = isleCulture(s), st = s.region.store, S = s.sea, n = (S.pearls || 0) | 0, sg = cu.stages.food, tot = cu.tracks.food + cu.tracks.wood + cu.tracks.stone + cu.tracks.metal;
    IB = []; g.clearRect(0, 0, 768, 720); plaque(g, 4, 4, 760, 712);
    engrave(g, 'ISLE FOLK', 384, 62, 84); engrave(g, (sg ? ISLE_STAGES[sg - 1].toUpperCase() + ' · ' : 'NO DRIFT YET · ') + Math.floor(tot) + (sg < 3 ? ' OF ' + DRIFT_AT[sg] : ''), 384, 122, 38, FONT_NUM, '700 ');
    const btn = (k, x, y, w, h, glow, lines, extra) => { niche(g, x, y, w, h, glow); g.globalAlpha = glow ? 1 : .72; for (const [txt, yy, size, fam, wt] of lines) engrave(g, txt, x + w / 2, y + yy, size, fam, wt); g.globalAlpha = 1; IB.push({ k, x, y, w, h, ...extra }); };
    btn('pearls', 24, 150, 720, 96, n >= PEARLS_PER_BP, [['PEARLS ' + n + '  ·  ' + PEARLS_PER_BP + ' BUY A BLUEPRINT', 48, 44, FONT_NUM, '700 ']]);
    engrave(g, 'SHIP A CARGO · ' + shipCap(s) + ' UNITS · ' + SHIP_T + 's', 384, 276, 36, FONT_NUM, '700 ');
    const list = STORE_SHIP.filter(c => c !== 'ore' || s.oreSeen || (st.ore || 0) > 0), cw = Math.floor(720 / list.length) - 6;
    list.forEach((c, i) => btn('cargo', 24 + i * (cw + 6), 298, cw, 108, (st[c] || 0) > 0, [[CARGO_LABEL[c], 32, 28], [String(st[c] || 0), 76, 40, FONT_NUM, '700 ']], { cargo: c }));
    engrave(g, 'STANCE', 384, 436, 34, FONT_NUM, '700 ');
    IS_STANCES.forEach((k, i) => { const cur = stanceOf(cu) === k, nxt = cu.reform && cu.reform.to === k; btn('stance', 24 + i * 183, 456, 174, 96, cur, [[k.toUpperCase(), nxt ? 34 : 48, 32], ...(nxt ? [[Math.ceil(STANCE_REFORM_T - cu.reform.t) + 's', 72, 30, FONT_NUM, '700 ']] : [])], { to: k }); });
    const ships = S.ships, idle = ships.filter(x => x.ph === 'idle').length, away = ships.find(x => x.ph !== 'idle'), secs = away ? Math.ceil((away.ph === 'out' ? SHIP_T * 2 - away.t : SHIP_T - away.t)) : 0, o = cu.order;
    engrave(g, !ships.length ? 'NO SHIPS · BUILD A HARBOUR' : idle + ' OF ' + ships.length + ' SHIPS IN PORT' + (away ? ' · HOME IN ' + secs + 's' : ''), 384, 594, 34, FONT_NUM, '700 ');
    engrave(g, o && !o.done ? 'ORDER ' + o.qty + ' ' + o.cargo.toUpperCase() + ' · ' + o.got + '/' + o.qty : STANCE_NOTE[stanceOf(cu)] || '', 384, 640, 32, FONT_NUM, '700 ');
    isleTx.needsUpdate = true; }
  function drawFish(s, i) { const g = fishC.getContext('2d'), st = s.region.store, f = fisheryAt(s, i); g.clearRect(0, 0, 768, 300);
    if (f) { slabCard(g, 8, 8, 752, 284, 34, true); engrave(g, 'LIFT FISHERY', 384, 86, 92); engrave(g, 'REFUND ' + FISHERY.timber + ' TIMBER', 384, 172, 56, FONT_NUM, '700 '); engrave(g, 'CAUGHT ' + (f.made || 0) + ' GRAIN', 384, 246, 44, FONT_NUM, '700 '); }
    else { const ok = fisheryOk(s); slabCard(g, 8, 8, 752, 284, 34, ok); g.globalAlpha = ok ? 1 : .8; engrave(g, 'BUILD FISHERY', 384, 86, 92); engrave(g, 'TIMBER ' + (st.timber || 0) + '/' + FISHERY.timber, 384, 172, 58, FONT_NUM, '700 '); engrave(g, 'FROM THE STORE · +1 GRAIN EVERY ' + FISH_T + 's', 384, 246, 38, FONT_NUM, '700 '); g.globalAlpha = 1; }
    fishTx.needsUpdate = true; }
  const isleHit = uv => { if (!uv) return null; const x = uv.x * 768, y = (1 - uv.y) * 720; return IB.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null; };

  // a ship's route to an isle: out of the mooring, round the ring the short way, to a dock on the isle's near side (arc length parametrised)
  function mkPath(moor, isle) { const N = SEA_HEXES, i0 = nearRing(moor.x, moor.z), fwd = (isle.idx - i0 + N) % N, dir = fwd <= N / 2 ? 1 : -1, steps = dir === 1 ? fwd : N - fwd, P = [{ x: moor.x, z: moor.z }];
    for (let k = 0; k <= steps; k++) { const p = pts[(i0 + dir * k + N) % N]; P.push({ x: p.x, z: p.z }); }
    const prev = P[P.length - 2], ip = pts[isle.idx]; P[P.length - 1] = { x: ip.x + (Math.sign(prev.x - ip.x) || 1) * 5.6, z: ip.z };
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z)); return { P, cum }; }
  function pathAt(path, u) { const d = u * path.cum[path.cum.length - 1]; let i = 1; while (i < path.cum.length - 1 && path.cum[i] < d) i++; const k = (d - path.cum[i - 1]) / ((path.cum[i] - path.cum[i - 1]) || 1); return { x: path.P[i - 1].x + (path.P[i].x - path.P[i - 1].x) * k, z: path.P[i - 1].z + (path.P[i].z - path.P[i - 1].z) * k }; }

  function sync(s, dt, t, f) {
    const on = !!(s.sea && s.sea.on);
    if (seen === null) { seen = on; floodT0 = on ? -99 : null; }
    if (on && floodT0 === null) floodT0 = t; // it floods while you play: 2.4s
    const fl = on ? clamp((t - floodT0) / SEA.flood, 0, 1) : 0, e = easeInOut(fl);
    water.visible = on && e > .002; waterMat.opacity = e * .94; water.position.y = SEA_Y - (1 - e) * .45; wtex.offset.set((t * .0065) % 1, (t * .0042) % 1); world.setFlood(e); seaG.visible = on;
    if (!on) { tablet.visible = false; first = false; return; }
    // ring of sea hexes and quays: only with the region table
    const rf = clamp((f - .5) / .4, 0, 1); ringG.visible = rf > .01;
    if (ringG.visible) { patchMat.opacity = .5 * rf * e; rimMat.opacity = .42 * rf * e;
      for (let i = 0; i < SEA_HEXES; i++) { const a = clamp(fl * 1.7 - i / SEA_HEXES * .7, 0, 1), sc = Math.max(.001, easeOutBack(a)), sw = Math.sin(t * 1.05 + i * .8);
        dum.position.set(pts[i].x, SEA_Y + .05 + sw * .03 + (1 - e) * -.3, pts[i].z); dum.scale.set(sc, 1, sc); dum.rotation.set(0, 0, 0); dum.updateMatrix(); patches.setMatrixAt(i, dum.matrix); dum.position.y += .01; dum.updateMatrix(); rims.setMatrixAt(i, dum.matrix);
        tcol.copy(CA).lerp(CB, .5 + .5 * Math.sin(t * .9 - i * .55)); patches.setColorAt(i, tcol); }
      patches.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true; patches.instanceColor.needsUpdate = true; }
    if (!built && s.region.tiles.length) buildQuays(s);
    const settled = f > .9; quayStone.visible = quayIron.visible = built && f > .5; quayStone.scale.y = quayIron.scale.y = Math.max(.001, easeOut(clamp(fl * 1.3 - .15, 0, 1)));
    // harbours (dressing on the table) and ships (on the water): built when the state gains them
    const hs = s.sea.harbours.map(h => h.q + ',' + h.r).join('|');     if (hs !== hSig) { for (const h of s.sea.harbours) { const k = h.q + ',' + h.r; if (!harbours[k]) { const q = quays.find(o => o.tl.q === h.q && o.tl.r === h.r); if (q) harbours[k] = mkHarbour(q, first ? -99 : t); } } hSig = hs; }
    for (const k in harbours) { const H = harbours[k], a = clamp((t - H.t0) / .8, 0, 1), sc = Math.max(.001, easeOutBack(a)); H.g.scale.set(H.d * sc, sc, sc); H.g.visible = f > .9 && quayStone.visible;
      H.jib.rotation.y = Math.sin(t * .45 + H.d) * .5 + (H.t0 > 0 && t - H.t0 < 2 ? Math.sin((t - H.t0) * 6) * .4 : 0); H.hook.position.y = -1.35 + Math.sin(t * 1.3) * .08;
      const w = (t * .22 + H.q.z) % 2, u = w < 1 ? w : 2 - w; H.v.position.x = -.9 - u * 1.0; H.v.rotation.y = w < 1 ? Math.PI / 2 : -Math.PI / 2; H.v.position.y = .08 + Math.abs(Math.sin(t * 7)) * .04; if (H.v.userData.tool) H.v.userData.tool.rotation.z = -.2 + Math.sin(t * 7) * .25; }
    const ids = new Set(s.sea.ships.map(x => x.id));
    wakeT = wakeT > t + 5 ? 0 : wakeT; // (clock never runs back; guard a reset)
    for (const sh of s.sea.ships) { let o = ships[sh.id]; const q = quays.find(x => x.tl.q === sh.q && x.tl.r === sh.r); if (!q) continue; if (!o) { o = ships[sh.id] = { g: mkShip(), t0: first ? -99 : t, d: q.d, z: q.z, ph: sh.id * 29, paths: {} }; seaG.add(o.g); }
      const a = clamp((t - o.t0) / 1.4, 0, 1), moor = { x: o.d * (SEA.TW + STEPS * STEP_W + 1.25), z: o.z }, away = sh.ph !== 'idle', isle = away ? (s.sea.isles || []).find(i => i.id === sh.isle) || (s.sea.isles || [])[0] : null;
      let x = moor.x, z = moor.z, hd = 0, u = 0, dir = 1;
      if (isle) { const path = o.paths[isle.id] || (o.paths[isle.id] = mkPath(moor, isle)), T = SHIP_T; u = sh.ph === 'out' ? easeInOut(clamp(sh.t / (T * .88), 0, 1)) : 1 - easeInOut(clamp((sh.t - T * .12) / (T * .88), 0, 1)); dir = sh.ph === 'out' ? 1 : -1;
        const p0 = pathAt(path, u), p1 = pathAt(path, clamp(u + dir * .02, 0, 1)); x = p0.x; z = p0.z; if (Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1e-3) hd = Math.atan2(p1.x - p0.x, p1.z - p0.z); else hd = o.hd == null ? 0 : o.hd; o.hd = hd; }
      else if (o.hd != null) hd = 0;
      o.yaw = o.yaw == null ? 0 : o.yaw; o.yaw += Math.atan2(Math.sin(hd - o.yaw), Math.cos(hd - o.yaw)) * Math.min(1, dt * 3);
      o.g.position.set(x, SEA_Y + .1 + Math.sin(t * 1.4 + o.ph) * .05 + (1 - easeOut(a)) * 3.5, z); o.g.rotation.set(Math.sin(t * 1.1 + o.ph) * .03, o.yaw, Math.sin(t * 1.3 + o.ph) * .04 + (away ? .05 * Math.sin(u * Math.PI) : 0));
      o.g.scale.setScalar(1.15 * Math.max(.001, easeOutBack(a))); o.g.userData.pn.rotation.y = Math.PI / 2 + Math.sin(t * 3 + o.ph) * .35; o.g.userData.rig.rotation.y = Math.sin(t * .8 + o.ph) * .08 + (away ? .25 : 0); o.g.visible = settled;
      o.g.userData.cr.visible = sh.ph !== 'back'; o.g.userData.pl.visible = sh.ph === 'back';
      if (o.lph != null && o.lph !== sh.ph && settled) { // anticipation and follow-through at every change of leg
        if (o.lph === 'idle') { sfx.sail(); o.kick = t; splash(x, z, t, true); } else if (sh.ph === 'back') { sfx.splash(); o.kick = t; const I = isles[sh.isle]; if (I) I.kick = t; splash(x, z, t, true); } else if (sh.ph === 'idle') { sfx.dock(); o.kick = t; splash(x, z, t, true); } }
      o.lph = sh.ph; if (o.kick != null) { const k = clamp((t - o.kick) / .9, 0, 1); o.g.position.y -= Math.sin(k * Math.PI * 3) * (1 - k) * .22; o.g.rotation.x += Math.sin(k * Math.PI * 4) * (1 - k) * .09; }
      if (away && settled && u > .02 && u < .98 && t - wakeT > .22) { wakeT = t; const bx = Math.sin(o.yaw), bz = Math.cos(o.yaw); splash(x - bx * 2.1, z - bz * 2.1, t, false); } }
    for (const w of wakes) if (w.m.visible) { const a = (t - w.t0) / (w.big > 1 ? 1.6 : 1.3); if (a >= 1 || a < 0) { w.m.visible = false; continue; } w.m.scale.setScalar((1 + easeOut(a) * 2.6) * w.big); w.m.material.opacity = .5 * (1 - a) * (w.big > 1 ? 1 : .7); }
    for (const id in ships) if (!ids.has(+id)) { seaG.remove(ships[id].g); delete ships[id]; }
    // the Isle folk's two islands, and the props their drift raises
    if (s.sea.isles) { const cu = isleCulture(s), stg = cu ? cu.stages.food : 0;
      for (const I of s.sea.isles) { let o = isles[I.id]; if (!o) { o = isles[I.id] = mkIsle(I, first ? -99 : t); o.stg = stg; seaG.add(o.g); }
        const a = clamp((t - Math.max(o.t0, floodT0 + 1.2)) / 1.1, 0, 1), sc = Math.max(.001, easeOutBack(a)) * clamp((f - .6) / .3, 0, 1); o.g.scale.setScalar(sc); o.g.visible = sc > .002;
        o.P.forEach((q, k) => { o.sc[k] += ((stg > k ? 1 : 0) - o.sc[k]) * Math.min(1, dt * 2.2); const e = Math.max(.001, easeOutBack(clamp(o.sc[k], 0, 1))); q.scale.setScalar(e); q.visible = o.sc[k] > .01; });
        o.P[1].children.forEach(r => { r.position.y = .22 + Math.sin(t * 1.2 + r.userData.ph) * .05; r.rotation.z = Math.sin(t * .9 + r.userData.ph) * .04; }); o.pn.rotation.y = Math.sin(t * 2.6 + I.id) * .35;
        { const k = clamp((t - o.kick) / 1.0, 0, 1); o.g.position.y = SEA_Y - Math.sin(k * Math.PI * 3) * (1 - k) * .3; if (stg !== o.stg) { if (o.stg != null && settled && stg > o.stg) { sfx.stage(); o.kick = t; splash(pts[I.idx].x, pts[I.idx].z, t, true); } o.stg = stg; } } } }
    // fisheries: wicker weirs on free sea hexes; ochre rings invite the next one
    { const fl = s.sea.fisheries || [], sites = fisherySites(s), more = fl.length < MAX_FISHERIES, ids2 = new Set(fl.map(x => x.i));
      for (const F of fl) { let o = fish[F.i]; if (!o) { o = fish[F.i] = mkFishery(F, first ? -99 : t); seaG.add(o.g); } const a = clamp((t - o.t0) / .9, 0, 1), sc = Math.max(.001, easeOutBack(a)) * clamp((f - .6) / .3, 0, 1);
        o.g.scale.setScalar(sc); o.g.visible = sc > .002; if ((F.made || 0) !== o.made) { o.made = F.made || 0; o.kick = t; if (settled) { sfx.fish(); splash(pts[F.i].x, pts[F.i].z, t, false); } } const k = clamp((t - o.kick) / .6, 0, 1);
        o.bk.position.y = .1 + Math.sin(t * 1.6 + F.i) * .05 + Math.sin(k * Math.PI) * .45 * (1 - k); o.bk.rotation.z = Math.sin(t * 1.3 + F.i) * .06; const rp = (t * .5 + F.i * .37) % 1; o.rip.scale.setScalar(1 + rp * 1.8); o.rip.material.opacity = .5 * (1 - rp); }
      for (const i in fish) if (!ids2.has(+i)) { seaG.remove(fish[i].g); delete fish[i]; }
      for (const i of sites) { const want = more && !ids2.has(i) && f > .9; let h = hints[i]; if (want && !h) { h = hints[i] = new THREE.Mesh(hintGeo, hintMat); h.position.set(pts[i].x, SEA_Y + .16, pts[i].z); h.renderOrder = 2; seaG.add(h); } if (h) { h.visible = want; h.scale.setScalar(1 + Math.sin(t * 2.4 + i) * .06); } } }
    // the harbour tablet over the selected quay
    { const show = !!sel && settled && !!s.region.tiles.length && !harbourAt(s, sel.q, sel.r) && (!!s.sea.on);
      if (show) { const sg = JSON.stringify(s.region.store) + s.sea.harbours.length + shipCap(s); if (sg !== tabSig) { tabSig = sg; drawTablet(s); } const q = quays.find(o => o.tl.q === sel.q && o.tl.r === sel.r), a = easeOutBack(clamp((t - selT) / .35, 0, 1)), sk = t - shakeT, sx = sk >= 0 && sk < .4 ? Math.sin(sk * 50) * .3 * (1 - sk / .4) : 0;
        if (q) { tablet.scale.set(8.4 * a, 3.28 * a, 1); tablet.position.set(q.x - q.d * 6.4 + sx, TOPR + 1.8, q.z - 0.2); } }
      tablet.visible = show && !!sel; if (!show && sel && !s.sea.on) sel = null; }
    { const show = selIsle != null && settled && !!s.sea.isles && !!isleCulture(s);
      if (show) { const sa = s.sea.ships.find(x => x.ph !== 'idle'), sg = JSON.stringify([s.region.store, s.sea.pearls, s.sea.ships.length, s.sea.ships.filter(x => x.ph === 'idle').length, sa && sa.ph, sa && Math.ceil(sa.t), s.oreSeen, shipCap(s)]) + JSON.stringify(isleCulture(s), (k, v) => k === 'queue' || k === 'fed' || k === 'price' || k === 'ot' ? undefined : (typeof v === 'number' ? Math.floor(v) : v));
        if (sg !== isleSig) { isleSig = sg; drawIsle(s); } const a = easeOutBack(clamp((t - isleT) / .35, 0, 1)), sk = t - isleShake, sx = sk >= 0 && sk < .4 ? Math.sin(sk * 50) * .5 * (1 - sk / .4) : 0;
        isleTab.scale.set(30 * a, 28.1 * a, 1); isleTab.position.set(sx, TOPR + 3.2, 2.5); }
      isleTab.visible = show; if (!show && selIsle != null && !s.sea.on) selIsle = null; }
    { const show = selFish != null && settled && !!s.sea.on && (!!fisheryAt(s, selFish) || (fisherySites(s).includes(selFish) && (s.sea.fisheries || []).length < MAX_FISHERIES));
      if (show) { const sg = JSON.stringify(s.region.store) + (fisheryAt(s, selFish) ? 'L' + fisheryAt(s, selFish).made : 'B') + selFish; if (sg !== fishSig) { fishSig = sg; drawFish(s, selFish); } const a = easeOutBack(clamp((t - fishT) / .35, 0, 1)), p = pts[selFish];
        fishTab.scale.set(24 * a, 9.4 * a, 1); fishTab.position.set(p.x * .35, TOPR + 3.2, p.z * .6); }
      fishTab.visible = show; if (!show) selFish = null; }
    first = false;
  }
  const pick = ray => { const h = ray.intersectObjects(hits, false)[0]; return h ? h.object.userData.quay : null; };
  const quayWorld = () => quays.map(q => ({ tl: q.tl, v: V3(q.x - q.d * .6, .4, q.z) }));
  const pickIsle = ray => { const h = ray.intersectObjects(isleHits, false).find(x => { const o = isles[x.object.userData.isle]; return o && o.g.visible; }); return h ? h.object.userData.isle : null; };
  const isleWorld = () => Object.values(isles).filter(o => o.g.visible).map(o => ({ id: o.I.id, v: V3(pts[o.I.idx].x, SEA_Y + 1.5, pts[o.I.idx].z) }));
  const fishWorld = s => { const L = fisherySites(s).filter(i => fisheryAt(s, i) || (s.sea.fisheries || []).length < MAX_FISHERIES); return L.map(i => ({ i, v: V3(pts[i].x, SEA_Y + .6, pts[i].z) })); };
  return { sync, pick, hits, tablet, quayWorld, pickIsle, isleWorld, fishWorld, isleTab, fishTab, isleHit, selectIsle: (id, t) => { selIsle = id; sel = null; selFish = null; isleSig = ''; isleT = t; }, selectFish: (i, t) => { selFish = i; sel = null; selIsle = null; fishSig = ''; fishT = t; },
    isleShake: t => { isleShake = t; }, get isleSel() { return selIsle; }, get fishSel() { return selFish; }, isleP: id => { const o = isles[id]; return o ? V3(pts[o.I.idx].x, 1, pts[o.I.idx].z) : V3(0, 1, 0); }, ringP: i => V3(pts[i].x, 1, pts[i].z),
    select: (tl, t) => { sel = tl; selIsle = null; selFish = null; tabSig = ''; selT = t; }, shake: t => { shakeT = t; }, get sel() { return sel; }, get floodT() { return floodT0; }, quayPos: (q, r) => { const o = quays.find(x => x.tl.q === q && x.tl.r === r); return o ? V3(o.x, 1, o.z) : null; } };
}
