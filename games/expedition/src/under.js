// P6a Underground, M1: the strata drawer. At Hall L2 a brass-handled drawer slides out of the plinth's front strata band like a museum
// specimen drawer (1.2s, eased); its relief tray holds the 37-hex under-map. Drawing only: reads state, never mutates it.
import * as THREE from 'three';
import { PAL, FONT_CARVED } from './style.js';
import { hexPos, pixelToHex, PLINTH, M, mat, box, cyl, shadowed, stoneLabel, textPlane, engrave, bevBox, pbr, makeVillager, easeOut, easeOutBack, easeInOut } from './world.js';
import { BELOW_T, BELOW_LABEL, BELOW_BUILD, key, dist, isLit, exploredCount, drawerOpen } from './state.js';
import { FONT_NUM } from './style.js';

const SC = .8; // under-map hex scale: 37 hexes fit the plinth's width
export const UN = { y0: -.55, zFront: PLINTH.z1 + .04, hw: 5.3, hdB: 4.75, hdF: 5.35, slideZ: 10.5, tabZ: 6.6 };
const FLOOR = { soil: -.14, rock: -.14, vein: -.14, cavern: -.5, seep: -.34, shaft: -.72 }; // how deep each revealed hex is cut
const DARK = '#6a7881', COLS = { soil: '#b08a5c', rock: '#a8a59b', vein: '#a58a5c', cavern: '#8a7d68', seep: '#6c8794', shaft: '#3a342e' };
const WORK = { down: 1.0, out: 1.7, back: 6.4, home: 7.0 }; // seconds into the 8s tunnel job
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), tc = new THREE.Color(), dm = new THREE.Object3D();
const lerp = (a, b, k) => a + (b - a) * k, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (q, r, i) => { const x = Math.sin(q * 127.1 + r * 311.7 + i * 74.7) * 43758.5453; return x - Math.floor(x); };

export function createUnder({ world }) {
  const root = new THREE.Group(); world.root.add(root);
  const brass = new THREE.MeshStandardMaterial({ color: '#d3a24a', roughness: .35, metalness: .25, emissive: new THREE.Color(PAL.ochre), emissiveIntensity: .12 });
  const wood = mat('#6c4c30', .8), woodDark = mat('#4e3722', .9);
  // ---- the drawer (tray group slides along z)
  const tray = new THREE.Group(); root.add(tray);
  const inner = new THREE.Group(); tray.add(inner); // everything inside the plinth when closed
  const hw = UN.hw, hdB = UN.hdB, hdF = UN.hdF, hdTot = (hdB + hdF) / 2, zc = (hdF - hdB) / 2; // box centre z relative to hex centre
  { const fl = bevBox(hw * 2, .2, hdB + hdF, .05, woodDark); fl.position.set(0, -1.1, zc); inner.add(fl);
    const wl = (w, h, d, x, y, z) => { const b = bevBox(w, h, d, .04, wood); b.position.set(x, y, z); inner.add(b); return b; };
    wl(hw * 2, 1.25, .3, 0, -.5, -hdB + .15); wl(.3, 1.25, hdB + hdF, -hw + .15, -.5, zc); wl(.3, 1.25, hdB + hdF, hw - .15, -.5, zc);
    const rim = bevBox(hw * 2, 1.25, hdF - 4.45, .04, mat('#b9aa8c', .95)); rim.position.set(0, -.5, 4.45 + (hdF - 4.45) / 2); inner.add(rim); // front rim: a limestone ledge for the carving
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const b = box(.34, .44, .34, brass, x * (hw - .02), .02, z > 0 ? hdF - .02 : -hdB + .02); inner.add(b); }
    shadowed(inner); }
  const rimText = textPlane(2048, 150, hw * 2 - .5, .72, (g, w, h, txt) => { g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(91,70,50,.45)'; g.lineWidth = 6; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 24); g.stroke();
    engrave(g, txt, w / 2, h / 2 + 5, 92); });
  Object.assign(rimText.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); rimText.receiveShadow = false; rimText.renderOrder = 2;
  rimText.rotation.x = -Math.PI / 2; rimText.position.set(0, .13, 4.45 + (hdF - 4.45) / 2); inner.add(rimText); let rimSig = '';
  // fascia: the plinth's own strata layers carried on the drawer front, flush with the face, with a brass edge and two brass pulls
  const fas = new THREE.Group(); tray.add(fas); const fz = hdF + .08, fasTop = -.4 - UN.y0 + .02; let ytop = fasTop;
  world.strataH.forEach((h, i) => { const b = bevBox(hw * 2 + .3, h - .02, .16, .035, world.strataMats[i]); b.position.set(0, ytop - h / 2, fz); fas.add(b); ytop -= h; });
  const fasH = fasTop - ytop, fasMid = (fasTop + ytop) / 2;
  for (const x of [-1, 1]) fas.add(box(.05, fasH, .2, brass, x * (hw + .15), fasMid, fz));
  fas.add(box(hw * 2 + .4, .05, .2, brass, 0, ytop + .02, fz), box(hw * 2 + .4, .05, .2, brass, 0, fasTop, fz));
  const handles = [], handleHits = [];
  for (const x of [-4.4, 4.4]) { const g = new THREE.Group(); g.position.set(x, -.95, fz + .08);
    g.add(box(1.7, .5, .05, brass, 0, 0, 0), box(.08, .1, .24, brass, -.5, 0, .1), box(.08, .1, .24, brass, .5, 0, .1));
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, 1.3, 10), brass); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0, .24); g.add(bar);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 1.0), new THREE.MeshBasicMaterial({ visible: false })); hit.position.z = .1; g.add(hit); handleHits.push(hit);
    fas.add(shadowed(g)); handles.push(g); }
  // ---- relief: instanced hexes
  const hexGeo = new THREE.CylinderGeometry(.93, .98, 1.0, 6); hexGeo.translate(0, -.5, 0);
  const mk = (geo, material, n, shadow = true) => { const im = new THREE.InstancedMesh(geo, material, n); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = shadow; inner.add(im); return im; };
  const hexMat = pbr('rock_wall_08', '#ffffff', 1, 1, true);
  const darkIM = mk(hexGeo, hexMat, 37), cutIM = mk(hexGeo, hexMat.clone(), 37);
  for (const im of [darkIM, cutIM]) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(37 * 3), 3);
  const rubbleIM = mk(new THREE.DodecahedronGeometry(.2), mat('#55606a', .95), 120), stalIM = mk(new THREE.ConeGeometry(.12, .5, 5), mat('#a39a86', .9), 120);
  const veinMat = new THREE.MeshStandardMaterial({ color: '#d9a441', emissive: new THREE.Color(PAL.ochre), emissiveIntensity: .6, metalness: .4, roughness: .35, flatShading: true });
  const veinIM = mk(new THREE.OctahedronGeometry(.13), veinMat, 160);
  const waterMat = new THREE.MeshStandardMaterial({ color: '#4a6e86', roughness: .12, metalness: .2, transparent: true, opacity: .85 });
  const waterIM = mk(new THREE.CylinderGeometry(.74, .74, .04, 6), waterMat, 37, false);
  const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,200,120,1)'); r.addColorStop(.45, 'rgba(255,170,80,.45)'); r.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const poolGeo = new THREE.PlaneGeometry(1, 1); poolGeo.rotateX(-Math.PI / 2);
  const poolIM = mk(poolGeo, new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: .8 }), 37, false); poolIM.renderOrder = 3;
  const lampMat = new THREE.MeshStandardMaterial({ color: '#c99a45', emissive: new THREE.Color('#ffcf7a'), emissiveIntensity: 1.3, roughness: .4, metalness: .5 });
  const lampIM = mk(new THREE.CylinderGeometry(.07, .09, .2, 6), lampMat, 37, false);
  const chalkGeo = new THREE.RingGeometry(.55, .72, 6); chalkGeo.rotateX(-Math.PI / 2); chalkGeo.rotateY(Math.PI / 6);
  const chalkIM = mk(chalkGeo, new THREE.MeshBasicMaterial({ color: '#e9dcc0', transparent: true, opacity: .6, fog: false, depthWrite: false }), 37, false); chalkIM.renderOrder = 4;
  // shaft: timber frame and windlass over the Hall's hex, a rope lift with a platform
  const shaft = new THREE.Group(); inner.add(shaft);
  for (const x of [-.42, .42]) shaft.add(cyl(.06, .07, 2.0, M.wood, x, .28, 0, 5));
  shaft.add(box(1.0, .08, .12, M.wood, 0, 1.28, 0));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(.16, .04, 6, 14), brass); wheel.position.set(0, 1.2, 0); wheel.rotation.y = Math.PI / 2; shaft.add(wheel);
  const ropeM = mat('#8a6f4a', 1), rope = cyl(.02, .02, 1, ropeM, 0, 0, 0, 5), plat = new THREE.Group(); plat.add(box(.5, .05, .4, M.wood, 0, 0, 0), box(.02, .02, .02, ropeM, 0, 0, 0)); shaft.add(rope, plat);
  const rider = makeVillager(); rider.scale.setScalar(.62); rider.userData.hit.visible = false; shaft.add(rider);
  const digger = makeVillager(); digger.scale.setScalar(.62); digger.userData.hit.visible = false; inner.add(digger);
  shadowed(shaft);
  const pos = h => { const p = hexPos(h.q, h.r); return { x: p.x * SC, z: p.z * SC }; };
  // ---- the rim tab: a brass pull on the plinth's top rim, so the drawer can be reached from the default camera
  const TAB = V3(0, .3, UN.tabZ), tab = new THREE.Group(); tab.position.set(0, 0, UN.tabZ); root.add(tab);
  { const sl = bevBox(2.8, .12, 1.5, .035, world.capMat); sl.position.y = .06; tab.add(sl);
    const lab = stoneLabel(2.3, .55); lab.rotation.x = -Math.PI / 2; lab.position.set(0, .13, .42); lab.userData.redraw('STRATA'); tab.add(lab);
    for (const x of [-.65, .65]) tab.add(box(.14, .3, .14, brass, x, .24, -.28));
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, 1.5, 10), brass); bar.rotation.z = Math.PI / 2; bar.position.set(0, .36, -.28); tab.add(bar);
    tab.add(box(1.7, .05, .6, brass, 0, .13, -.28)); shadowed(tab); lab.castShadow = false; }
  const tabHit = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.4, 1.8), new THREE.MeshBasicMaterial({ visible: false })); tabHit.position.set(0, .5, 0); tab.add(tabHit);
  // ---- buildings below: a mine headframe with an ore cart, a mushroom bed, a cavern store of crates and shelves
  const bldG = new THREE.Group(); inner.add(bldG); const blds = {}; let bFirst = true;
  const oreM = mat('#8d6f45', .7), capM = [mat('#c9b99a', .85), mat('#a8693f', .85)], oreGlint = new THREE.MeshStandardMaterial({ color: '#d9a441', emissive: new THREE.Color(PAL.ochre), emissiveIntensity: .5, metalness: .4, roughness: .4, flatShading: true });
  function mkBld(kind) { const g = new THREE.Group(), d = { g }; g.userData = d;
    if (kind === 'mine') { // timber headframe over a pit, a wheel, rails and a cart heaped with ore
      for (const x of [-.3, .3]) { const l = cyl(.05, .06, 1.1, M.wood, x, .5, -.1, 5); l.rotation.z = -x * 1.2; g.add(l); }
      g.add(box(.7, .06, .08, M.wood, 0, .96, -.1)); const w = new THREE.Mesh(new THREE.TorusGeometry(.12, .035, 6, 12), brass); w.position.set(0, .96, -.1); w.rotation.y = Math.PI / 2; g.add(w); d.wheel = w;
      g.add(box(.06, .03, .9, M.dark, -.14, .03, .25), box(.06, .03, .9, M.dark, .14, .03, .25));
      const cart = new THREE.Group(); cart.add(box(.34, .16, .26, M.wood, 0, .17, 0), box(.26, .08, .2, oreGlint, 0, .27, 0)); cart.position.set(0, 0, .3); g.add(cart); d.cart = cart;
      for (let i = 0; i < 4; i++) g.add(box(.12, .1, .12, oreM, -.5 + (i % 2) * .14, .05 + Math.floor(i / 2) * .1, .4)); }
    else if (kind === 'mushroom') { // three raised beds of pale and rust caps
      d.caps = []; for (let i = 0; i < 3; i++) { g.add(box(.9, .08, .2, M.wood, 0, .06, -.34 + i * .34));
        for (let j = 0; j < 4; j++) { const m = new THREE.Group(); m.position.set(-.34 + j * .23, .1, -.34 + i * .34); m.add(cyl(.025, .03, .12, M.pale, 0, .06, 0, 5)); const c = new THREE.Mesh(new THREE.SphereGeometry(.08 + (j % 2) * .02, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), capM[(i + j) % 2]); c.position.y = .12; m.add(c); g.add(m); d.caps.push(m); } } }
    else { // cavern store: stacked crates and a shelf
      g.add(box(.9, .06, .5, M.dark, 0, .03, -.15)); for (const [x, y, z] of [[-.3, .18, -.1], [.1, .18, -.1], [-.1, .4, -.1], [.32, .18, .12], [-.38, .18, .2]]) g.add(box(.3, .24, .3, M.wood, x, y, z), box(.32, .03, .32, M.dark, x, y + .12, z));
      g.add(box(.05, .8, .05, M.wood, -.5, .4, -.38), box(.05, .8, .05, M.wood, .5, .4, -.38), box(1.05, .05, .1, M.wood, 0, .62, -.38), box(1.05, .05, .1, M.wood, 0, .3, -.38)); for (let i = 0; i < 4; i++) g.add(box(.14, .14, .12, M.stone, -.36 + i * .24, .7, -.38)); }
    shadowed(g); g.scale.setScalar(SC * 1.5); return d; }
  // option plaques: carved stones that stand over the tapped hex, one per thing it can hold (or LIFT)
  const optG = new THREE.Group(); inner.add(optG); let optSig = '', optT0 = -9; const optHits = [];
  function setOpts(s, sel, t) { const sig = sel ? sel.q + ',' + sel.r + ':' + sel.opts.map(o => o.kind + o.afford + o.sub).join('|') : '';
    if (sig === optSig) return; if (sig && sel && (!optSig || optSig.split(':')[0] !== sig.split(':')[0])) optT0 = t; optSig = sig;
    while (optG.children.length) { const c = optG.children[0]; optG.remove(c); c.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } optHits.length = 0; if (!sel) return;
    const h = s.below.hexes.find(x => x.q === sel.q && x.r === sel.r), p = pos(sel), n = sel.opts.length;
    sel.opts.forEach((o, i) => { const gp = new THREE.Group(), x = Math.max(-hw + 1.7, Math.min(hw - 1.7, p.x + (i - (n - 1) / 2) * 3.3)); gp.position.set(x, FLOOR[h.k] + 1.5, p.z + .9); gp.rotation.x = -.55; optG.add(gp);
      const sl = bevBox(3.15, .16, 1.6, .04, mat('#d6c8a6', .9)); gp.add(sl);
      const face = textPlane(512, 260, 3.03, 1.54, (g, w, hh) => { g.fillStyle = o.afford ? '#d9ccaa' : '#c3b794'; g.fillRect(0, 0, w, hh); g.strokeStyle = o.afford ? 'rgba(120,80,20,.75)' : 'rgba(91,70,50,.5)'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, hh - 16);
        let f = 66; g.font = `${f}px ${FONT_CARVED}`; while (g.measureText(o.label).width > w - 50 && f > 30) { f -= 4; g.font = `${f}px ${FONT_CARVED}`; }
        engrave(g, o.label, w / 2, 90, f); g.font = `700 52px ${FONT_NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = o.afford ? PAL.loam : PAL.slate; g.fillText(o.sub, w / 2, 168, w - 40); g.font = `700 44px ${FONT_NUM}`; g.fillStyle = o.afford ? '#4d5a33' : PAL.slate; g.fillText(o.note, w / 2, 224, w - 40); });
      face.userData.redraw(); face.rotation.x = -Math.PI / 2; face.position.y = .09; gp.add(face);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.2, 1.9), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.kind = o.kind; hit.position.y = .1; gp.add(hit); optHits.push(hit); });
    shadowed(optG); optG.traverse(o => { if (o.isMesh && o.material.map) o.castShadow = false; }); }
  // ---- state of the drawing
  let uPrev = 0, swingN = -1, liftSeen = '', litSeen = null, rv = {}, tabIn = -1, tabKick = -9, lastDust = -9, trayZ0 = 0, curZ = 0, digPrev = null, opened = false;
  const zClosed = UN.zFront - hdF - .16, zOpen = zClosed + UN.slideZ;
  const trayAt = u => { const e = easeInOut(u), n = u > 0 && u < .16 ? -.22 * Math.sin(Math.PI * u / .16) : 0, o = u > .84 && u < 1 ? .2 * Math.sin(Math.PI * (u - .84) / .16) : 0; return zClosed + UN.slideZ * e + n + o; }; // pull-back first, a small overshoot and settle at the end // a small pull-back before it glides out
  tray.position.set(0, UN.y0, zClosed);
  const hexW = (q, r, y = 0) => { const p = pos({ q, r }); return V3(p.x, UN.y0 + y, curZ + p.z); };
  const sourceOf = (s, h) => { let best = null, bd = 1e9; for (const n of s.below.hexes) if (n.k !== 'seep' && isLit(s, n.q, n.r) && dist(n, h) === 1) { const d = dist(n, { q: 0, r: 0 }); if (d < bd) { bd = d; best = n; } } return best; };

  function sync(s, dt, t, u, fold, ui = {}) {
    const emit = ui.emit || (() => {});
    const on = drawerOpen(s) && fold < .3; root.visible = on; if (!on) return;
    const b = s.below;
    if (tabIn < 0) tabIn = t - (ui.instant ? 9 : 0);
    const ta = cl((t - tabIn) / .6); tab.scale.setScalar(Math.max(.001, easeOutBack(ta)));
    const kick = Math.max(0, 1 - (t - tabKick) / .5), idle = exploredCount(s) === 0 && u < .02 ? .5 + .5 * Math.sin(t * 3) : 0;
    brass.emissiveIntensity = Math.max(kick * 1.2, idle * .55, .14);
    tab.position.y = -Math.sin(Math.min(1, kick) * Math.PI) * .06 * (kick > 0 ? 1 : 0);
    if (u >= .999 && uPrev < .999) emit('drawerThud'); else if (u <= .001 && uPrev > .001) emit('drawerThud');
    uPrev = u; curZ = trayAt(u); tray.position.z = curZ; inner.visible = u > .002; tray.visible = true;
    if (!inner.visible) return;
    // reveals
    const lit = new Set(b.lit); if (!litSeen) { litSeen = new Set(lit); for (const k of lit) rv[k] = -99; }
    for (const k of lit) if (!litSeen.has(k)) { litSeen.add(k); rv[k] = t; }
    const dg = b.dig, workerV = dg && s.villagers.find(v => v.id === dg.worker), below = workerV && workerV.task === 'tun', p = below ? dg.prog : 0;
    // lift platform + riders
    let platY = .06, riderOn = false, diggerOn = false, dgx = 0, dgz = 0, dgy = 0, face = 0, swing = 0;
    if (below) {
      const src = sourceOf(s, dg), tp = pos(dg), sp = src ? pos(src) : { x: 0, z: 0 }, sy = src ? FLOOR[src.k] : FLOOR.shaft, ex = sp.x + (tp.x - sp.x) * .3, ez = sp.z + (tp.z - sp.z) * .3;
      face = Math.atan2(tp.x - sp.x, tp.z - sp.z);
      if (p < WORK.down) { platY = lerp(.06, FLOOR.shaft + .08, easeInOut(p / WORK.down)); riderOn = true; }
      else if (p >= WORK.home) { platY = lerp(FLOOR.shaft + .08, .06, easeInOut((p - WORK.home) / (BELOW_T - WORK.home))); riderOn = true; }
      else { platY = FLOOR.shaft + .08; diggerOn = true;
        const wk = p < WORK.out ? easeInOut((p - WORK.down) / (WORK.out - WORK.down)) : p > WORK.back ? 1 - easeInOut((p - WORK.back) / (WORK.home - WORK.back)) : 1;
        dgx = lerp(0, ex, wk); dgz = lerp(0, ez, wk); dgy = lerp(FLOOR.shaft + .02, sy, wk); if (p >= WORK.out && p <= WORK.back) swing = Math.sin(t * 9) * .7; if (wk < 1) face = Math.atan2(dgx - lerp(0, ex, Math.max(0, wk - .05)), dgz - lerp(0, ez, Math.max(0, wk - .05))); }
      if (p > WORK.out && p < WORK.back) { const n = Math.floor(t * 9 / (2 * Math.PI)); if (swingN >= 0 && n !== swingN && u > .3) emit('pick'); swingN = n; }
      const ls = p < WORK.down ? 'd' + dg.q + dg.r : p >= WORK.home ? 'u' + dg.q + dg.r : ''; if (ls && ls !== liftSeen && u > .3) emit('ride'); liftSeen = ls;
      if (p > WORK.out && p < WORK.back && t - lastDust > .85) { lastDust = t; const w = hexW(dg.q, dg.r, -.12); world.pulseAt(w.x, w.z, t, '#D9CBB0', .8, w.y + .08); }
    }
    if (!below) { swingN = -1; liftSeen = ''; }
    // hexes
    let nd = 0, nc = 0, nr = 0, nv = 0, ns = 0, nw = 0, np = 0, nl = 0, nk = 0;
    for (const h of b.hexes) {
      const k = key(h.q, h.r), p0 = pos(h), isLitH = lit.has(k), dug = dg && dg.q === h.q && dg.r === h.r;
      if (!isLitH) {
        let y = 0, jx = 0;
        if (dug && below) { const wp = cl((p - WORK.out) / (WORK.back - WORK.out)); y = -.13 * easeInOut(wp); jx = p > WORK.out && p < WORK.back ? Math.sin(t * 38) * .012 : 0; }
        dm.position.set(p0.x + jx, y, p0.z); dm.scale.set(SC, 1, SC); dm.updateMatrix(); darkIM.setMatrixAt(nd, dm.matrix);
        const v = .86 + hash(h.q, h.r, 1) * .28; tc.set(DARK).multiplyScalar(v); darkIM.setColorAt(nd, tc); nd++;
        for (let i = 0; i < 3; i++) { const a = hash(h.q, h.r, i + 5) * 6.28, rr = .25 + hash(h.q, h.r, i + 9) * .45, sc = (.7 + hash(h.q, h.r, i + 13) * .8) * SC;
          dm.position.set(p0.x + Math.cos(a) * rr * SC, y + .02, p0.z + Math.sin(a) * rr * SC); dm.rotation.set(a, a * 2, 0); dm.scale.set(sc, sc * .65, sc); dm.updateMatrix(); rubbleIM.setMatrixAt(nr++, dm.matrix); }
        dm.rotation.set(0, 0, 0);
        if (!b.dig && canNext(s, h)) { const br = .5 + .5 * Math.sin(t * 2.4 + h.q); dm.position.set(p0.x, y + .02, p0.z); dm.scale.set(SC * (1 + br * .05), 1, SC * (1 + br * .05)); dm.updateMatrix(); chalkIM.setMatrixAt(nk++, dm.matrix); }
        continue; }
      const a = cl((t - (rv[k] ?? -99)) / .8), fl = FLOOR[h.k], y = lerp(-.13, fl, easeOutBack(a)), ps = Math.max(.001, easeOutBack(cl((a - .2) / .7)));
      dm.position.set(p0.x, y, p0.z); dm.scale.set(SC, 1, SC); dm.updateMatrix(); cutIM.setMatrixAt(nc, dm.matrix);
      tc.set(COLS[h.k]).multiplyScalar(.9 + hash(h.q, h.r, 2) * .2); cutIM.setColorAt(nc, tc); nc++;
      if (h.k === 'seep') { dm.position.set(p0.x, fl + .04, p0.z + Math.sin(t * 1.4 + h.q) * .01); dm.scale.set(SC * (1 + Math.sin(t * 1.7 + h.r) * .015), ps, SC); dm.updateMatrix(); waterIM.setMatrixAt(nw++, dm.matrix); }
      if (h.k === 'vein') for (let i = 0; i < 4; i++) { const ang = hash(h.q, h.r, i + 20) * 6.28, rr = .15 + hash(h.q, h.r, i + 30) * .4, sc = (.8 + hash(h.q, h.r, i + 40) * .9) * SC * ps;
        dm.position.set(p0.x + Math.cos(ang) * rr * SC, fl + .08 * sc, p0.z + Math.sin(ang) * rr * SC); dm.rotation.set(ang, ang * 1.7, .4); dm.scale.set(sc, sc * 1.7, sc); dm.updateMatrix(); veinIM.setMatrixAt(nv++, dm.matrix); }
      if (h.k === 'cavern') for (let i = 0; i < 3; i++) { const ang = hash(h.q, h.r, i + 50) * 6.28, rr = .35 + hash(h.q, h.r, i + 60) * .3, sc = (.8 + hash(h.q, h.r, i + 70) * .8) * SC * ps;
        dm.position.set(p0.x + Math.cos(ang) * rr * SC, fl + .24 * sc, p0.z + Math.sin(ang) * rr * SC); dm.rotation.set(0, ang, 0); dm.scale.set(sc, sc, sc); dm.updateMatrix(); stalIM.setMatrixAt(ns++, dm.matrix); }
      dm.rotation.set(0, 0, 0);
      const big = h.k === 'cavern' ? 1.35 : h.k === 'shaft' ? 1.2 : 1;
      if (h.k !== 'seep') { // a lantern sits on the hex and throws a warm pool
        const fli = .92 + Math.sin(t * 7 + h.q * 3 + h.r) * .05 + Math.sin(t * 11.3 + h.r * 5) * .03;
        dm.position.set(p0.x, fl + .035 + (1 - a) * .1, p0.z); dm.scale.set(2.5 * SC * big * Math.max(.001, easeOutBack(a)) * fli, 1, 2.5 * SC * big * Math.max(.001, easeOutBack(a)) * fli); dm.updateMatrix(); poolIM.setMatrixAt(np++, dm.matrix);
        if (h.k !== 'shaft') { dm.position.set(p0.x + .38 * SC, fl + .12 * ps, p0.z + .3 * SC); dm.scale.setScalar(SC * ps * 1.2); dm.updateMatrix(); lampIM.setMatrixAt(nl++, dm.matrix); } }
    }
    for (const [im, n, col] of [[darkIM, nd, 1], [cutIM, nc, 1], [rubbleIM, nr], [stalIM, ns], [veinIM, nv], [waterIM, nw], [poolIM, np], [lampIM, nl], [chalkIM, nk]]) { im.count = n; im.instanceMatrix.needsUpdate = true; if (col && im.instanceColor) im.instanceColor.needsUpdate = true; }
    veinMat.emissiveIntensity = .55 + Math.sin(t * 2.2) * .3; chalkIM.material.opacity = .45 + Math.sin(t * 2.4) * .2; lampMat.emissiveIntensity = 1.25 + Math.sin(t * 6) * .12;
    // rope lift
    plat.position.set(0, platY, 0); const top = 1.17, L = Math.max(.01, top - platY - .05); rope.scale.y = L; rope.position.set(0, platY + .05 + L / 2, 0); wheel.rotation.x = -platY * 4;
    rider.visible = riderOn; rider.position.set(0, platY + .03, 0); rider.rotation.y = Math.PI * .25; rider.userData.body.rotation.x = 0; rider.userData.tool.rotation.z = -.2;
    digger.visible = diggerOn; if (diggerOn) { digger.position.set(dgx, dgy + Math.abs(Math.sin(t * 9)) * .02 * (swing ? 1 : 0), dgz); digger.rotation.y = face; digger.userData.tool.rotation.z = swing ? -.4 + swing : -.2; digger.userData.body.rotation.x = swing ? .2 : 0; }
    // buildings below
    for (const h of b.hexes) { const k = key(h.q, h.r); let d = blds[k];
      if (h.b && (!d || d.kind !== h.b)) { if (d) bldG.remove(d.g); d = blds[k] = mkBld(h.b); d.kind = h.b; d.t0 = bFirst ? t - 9 : t; d.made = h.made || 0; const p0 = pos(h); d.g.position.set(p0.x, FLOOR[h.k], p0.z); bldG.add(d.g); }
      else if (!h.b && d) { bldG.remove(d.g); delete blds[k]; continue; }
      if (!d) continue; const a = cl((t - d.t0) / .7), e = Math.max(.001, easeOutBack(a)); d.g.scale.set(SC * 1.5, SC * 1.5 * e, SC * 1.5);
      if ((h.made || 0) > d.made) { d.made = h.made; d.kick = t; emit(h.b === 'mine' ? 'oreClink' : 'mushPop'); if (u > .5) { const w = hexW(h.q, h.r, FLOOR[h.k] + .9); world.floater(h.b === 'mine' ? '+1 ORE' : '+1 GRAIN', w, t, PAL.loam, false); } }
      const kk = d.kick != null ? cl((t - d.kick) / .6) : 1, hop = Math.sin(kk * Math.PI);
      if (d.wheel) d.wheel.rotation.x = t * (s.paused ? 0 : 1.2) + hop * 2; if (d.cart) d.cart.position.z = .3 - hop * .35;
      if (d.caps) d.caps.forEach((m, i) => { m.scale.setScalar(1 + hop * .25 * (i % 3 === 0 ? 1 : .4) + Math.sin(t * 1.3 + i) * .02); }); }
    bFirst = false; setOpts(s, ui.sel, t); optG.visible = u > .9; optG.scale.setScalar(Math.max(.001, easeOutBack(cl((t - optT0) / .35))));
    // the carved count on the drawer's front rim
    const sig = exploredCount(s) + '/' + (b.hexes.length - 1) + (b.dig ? 'd' : '') + (s.oreSeen ? 'o' + Math.floor(s.stock.ore || 0) : '');
    if (sig !== rimSig) { rimSig = sig; rimText.userData.redraw('STRATA  ·  EXPLORED ' + exploredCount(s) + ' OF ' + (b.hexes.length - 1) + (s.oreSeen ? '  ·  ORE ' + Math.floor(s.stock.ore || 0) : '')); }
  }
  const canNext = (s, h) => h.k !== 'shaft' && !isLit(s, h.q, h.r) && s.below.hexes.some(n => n.k !== 'seep' && isLit(s, n.q, n.r) && dist(n, h) === 1);
  // picking
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt = new THREE.Vector3();
  function pickHex(ray, s) {
    if (!s.below) return null; plane.constant = -(UN.y0 - .05); if (!ray.ray.intersectPlane(plane, pt)) return null;
    const h = pixelToHex((pt.x) / SC, (pt.z - curZ) / SC); return s.below.hexes.find(x => x.q === h.q && x.r === h.r) || null;
  }
  const pickHandle = ray => !!ray.intersectObjects(handleHits, false).length;
  const pickTab = ray => tab.visible && root.visible && !!ray.intersectObject(tabHit, false).length;
  const pickOpt = ray => { const h = ray.intersectObjects(optHits, false)[0]; return h ? h.object.userData.kind : null; };
  return { pickOpt, root, sync, pickHex, pickHandle, pickTab, TAB, hexW, kickTab: t => { tabKick = t; }, get focusZ() { return zOpen; }, UN, zOpen, handleHits };
}
