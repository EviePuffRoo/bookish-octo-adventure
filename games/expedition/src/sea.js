// P6b Sea, M1: the flood (once), 24 sea hexes round the region table, stone quays on coastal tiles, harbours and ships.
// Drawing only: reads state, never mutates it. The water lives in the gallery (visible at every scale); quays and harbours stand on the table.
import * as THREE from 'three';
import { PAL, FONT_NUM } from './style.js';
import { M, mat, box, cyl, cone, shadowed, textPlane, engrave, stoneLabel, bevBox, easeInOut, easeOut, easeOutBack, makeVillager } from './world.js';
import { HARBOUR, SEA_HEXES, MAX_HARBOURS, SHIP_CAP, SHIP_T, coastDir, harbourAt, harbourOk, canHarbour } from './state.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const SEA = { a: 20.0, b: 25.8, flood: 2.4, TW: 14.95, R: 4.3 }; // ring half-extents round the table (half 14.95 x 20.75); hex radius; flood seconds
const STEPS = 5, STEP_W = .55;

// 24 points spaced evenly along a rounded rectangle round the table
function ringPoints() {
  const raw = [], N = 480; for (let i = 0; i <= N; i++) { const th = i / N * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); raw.push([SEA.a * Math.sign(c) * Math.pow(Math.abs(c), .5), SEA.b * Math.sign(s) * Math.pow(Math.abs(s), .5)]); }
  const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const out = []; let j = 0; for (let k = 0; k < SEA_HEXES; k++) { const d = cum[cum.length - 1] * k / SEA_HEXES; while (j < raw.length - 2 && cum[j + 1] < d) j++; const u = (d - cum[j]) / ((cum[j + 1] - cum[j]) || 1); out.push({ x: raw[j][0] + (raw[j + 1][0] - raw[j][0]) * u, z: raw[j][1] + (raw[j + 1][1] - raw[j][1]) * u }); }
  return out;
}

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
  const pts = ringPoints(), ringG = new THREE.Group(); seaG.add(ringG);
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
  function mkShip() { const g = new THREE.Group(), h = new THREE.Mesh(hullG, hullMat); g.add(h); const dk = new THREE.Mesh(deckG, deckMat); dk.position.y = .55; g.add(dk);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.9, .12, .1), M.ochre); band.position.set(0, .45, -1.72); g.add(band);
    g.add(cyl(.06, .08, 3.4, M.wood, 0, 2.25, .1, 6)); const rig = new THREE.Group(); rig.position.set(0, .75, .1); const sail = new THREE.Mesh(sailG, sailMat), st = new THREE.Mesh(stripeG, stripeM); sail.position.z = st.position.z = .02; st.position.z = .03; sail.rotation.y = Math.PI / 2; st.rotation.y = Math.PI / 2; rig.add(sail, st); g.add(rig);
    const boom = cyl(.04, .04, 2.2, M.wood, 0, .78, -.95, 5); boom.rotation.x = Math.PI / 2; g.add(boom);
    const pn = new THREE.Mesh(new THREE.PlaneGeometry(.7, .26), new THREE.MeshStandardMaterial({ color: PAL.ochre, side: THREE.DoubleSide })); pn.geometry.translate(.35, 0, 0); pn.position.set(0, 3.85, .1); pn.rotation.y = Math.PI / 2; g.add(pn); g.userData.pn = pn; g.userData.rig = rig;
    for (const [x, z] of [[-.3, -.9], [.35, -.7], [0, -1.2]]) g.add(box(.5, .38, .5, M.wood, x, .76, z)); g.add(box(.46, .3, .46, M.stone, .1, 1.05, -.8));
    g.scale.setScalar(1.15); return shadowed(g); }
  const ships = {}; // by id: { g, t0, hk }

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
  const tabC = document.createElement('canvas'); tabC.width = 768; tabC.height = 300; const tabTx = new THREE.CanvasTexture(tabC); tabTx.colorSpace = THREE.SRGBColorSpace;
  const tablet = new THREE.Sprite(new THREE.SpriteMaterial({ map: tabTx, fog: false, depthTest: false, transparent: true })); tablet.renderOrder = 12; tablet.visible = false; tablet.center.set(.5, 0); reg.add(tablet);
  let sel = null, selT = -9, tabSig = '', shakeT = -9, floodT0 = null, seen = null, first = true;
  function drawTablet(s) { const g = tabC.getContext('2d'), st = s.region.store, ok = harbourOk(s); g.clearRect(0, 0, 768, 300); slabCard(g, 8, 8, 752, 284, 34, ok);
    engrave(g, 'BUILD HARBOUR', 384, 86, 92); g.globalAlpha = ok ? 1 : .8;
    engrave(g, 'TIMBER ' + (st.timber || 0) + '/' + HARBOUR.timber, 200, 172, 58, FONT_NUM, '700 '); engrave(g, 'STONE ' + (st.stone || 0) + '/' + HARBOUR.stone, 570, 172, 58, FONT_NUM, '700 ');
    engrave(g, 'FROM THE STORE · ONE SHIP · ' + SHIP_CAP + ' UNITS', 384, 246, 40, FONT_NUM, '700 '); g.globalAlpha = 1; tabTx.needsUpdate = true; }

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
    for (const sh of s.sea.ships) { let o = ships[sh.id]; const q = quays.find(x => x.tl.q === sh.q && x.tl.r === sh.r); if (!q) continue; if (!o) { o = ships[sh.id] = { g: mkShip(), t0: first ? -99 : t, d: q.d, z: q.z, ph: sh.id * 29 }; seaG.add(o.g); }
      const a = clamp((t - o.t0) / 1.4, 0, 1), cyc = ((t + o.ph) % 120) / 120; // moored most of the time; every two minutes a short cosmetic sail out and back
      const out = cyc < .5 ? 0 : cyc < .62 ? easeInOut((cyc - .5) / .12) : cyc < .8 ? 1 : cyc < .92 ? 1 - easeInOut((cyc - .8) / .12) : 0, sailing = out > .001 && out < .999;
      const bx = o.d * (SEA.TW + STEPS * STEP_W + 1.25), x = bx + o.d * out * 9, z = o.z - Math.sin(out * Math.PI) * 3.4, hd = sailing ? Math.atan2(o.d * 9 * (cyc < .7 ? 1 : -1), -Math.cos(out * Math.PI) * 3.4 * Math.PI * (cyc < .7 ? 1 : -1)) : 0;
      o.yaw = o.yaw == null ? 0 : o.yaw; o.yaw += Math.atan2(Math.sin(hd - o.yaw), Math.cos(hd - o.yaw)) * Math.min(1, dt * 3);
      o.g.position.set(x, SEA_Y + .1 + Math.sin(t * 1.4 + o.ph) * .05 + (1 - easeOut(a)) * 3.5, z); o.g.rotation.set(Math.sin(t * 1.1 + o.ph) * .03, o.yaw, Math.sin(t * 1.3 + o.ph) * .04 + (sailing ? .05 * o.d : 0));
      o.g.scale.setScalar(1.15 * Math.max(.001, easeOutBack(a))); o.g.userData.pn.rotation.y = Math.PI / 2 + Math.sin(t * 3 + o.ph) * .35; o.g.userData.rig.rotation.y = Math.sin(t * .8 + o.ph) * .08 + (sailing ? .25 : 0); o.g.visible = settled; }
    for (const id in ships) if (!ids.has(+id)) { seaG.remove(ships[id].g); delete ships[id]; }
    // the harbour tablet over the selected quay
    { const show = !!sel && settled && !!s.region.tiles.length && !harbourAt(s, sel.q, sel.r) && (!!s.sea.on);
      if (show) { const sg = JSON.stringify(s.region.store) + s.sea.harbours.length; if (sg !== tabSig) { tabSig = sg; drawTablet(s); } const q = quays.find(o => o.tl.q === sel.q && o.tl.r === sel.r), a = easeOutBack(clamp((t - selT) / .35, 0, 1)), sk = t - shakeT, sx = sk >= 0 && sk < .4 ? Math.sin(sk * 50) * .3 * (1 - sk / .4) : 0;
        if (q) { tablet.scale.set(8.4 * a, 3.28 * a, 1); tablet.position.set(q.x - q.d * 6.4 + sx, TOPR + 1.8, q.z - 0.2); } }
      tablet.visible = show && !!sel; if (!show && sel && !s.sea.on) sel = null; }
    first = false;
  }
  const pick = ray => { const h = ray.intersectObjects(hits, false)[0]; return h ? h.object.userData.quay : null; };
  const quayWorld = () => quays.map(q => ({ tl: q.tl, v: V3(q.x - q.d * .6, .4, q.z) }));
  return { sync, pick, hits, tablet, quayWorld, select: (tl, t) => { sel = tl; tabSig = ''; selT = t; }, shake: t => { shakeT = t; }, get sel() { return sel; }, get floodT() { return floodT0; }, quayPos: (q, r) => { const o = quays.find(x => x.tl.q === q && x.tl.r === r); return o ? V3(o.x, 1, o.z) : null; } };
}
