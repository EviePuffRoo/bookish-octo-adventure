// P5 Relics, M1: the expedition yard on the region table's north rim (bearing dial, provision sacks, SET OUT slab, gate, cart, sealed crates)
// plus the sand beyond the table (ramp, chalk lines, chart hexes). Drawing only: reads state, never mutates it.
import * as THREE from 'three';
import { PAL, FONT_NUM } from './style.js';
import { M, mat, box, cyl, cone, shadowed, textPlane, carve, engrave, bevBox, easeInOut, easeOut, easeOutBack, makeVillager } from './world.js';
import { FONT_CARVED } from './style.js';
import { LEG_T, BEARINGS, TIER_NAMES, EXP_GOODS, provPlan, canSetOut, expLeg, maxLegs } from './state.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const YARD = { dial: { x: 0, z: -16.9 }, park: { x: 6.9, z: -19.3 }, gate: { x: 6.9, z: -20.75 }, slab: { x: 6.9, z: -15.85 }, sacks: [[-5.5, -15.5], [-8.2, -15.5], [-5.5, -18.3], [-8.2, -18.3], [-2.9, -18.3]], crates: [-8.1, -6.6, -5.1, -3.6].map(x => [x, -20.05]) };
const TW = 14.95, TD = 20.75, RAMP_Z = -26.4, HEXR = 2.3, WIDE = 19.8;
export const TIER_COL = ['#a9a392', '#7E8B5E', '#4F5F6B', '#C8963E'];

export function createYard({ world, table, reg, slabCard }) {
  const { capMat, PH } = world, FLOOR = -PH + .03;
  const yard = new THREE.Group(); table.add(yard);
  const outer = new THREE.Group(); reg.add(outer); // sand beyond the table: ramp, chalk, charts
  const hits = [];
  const hitMesh = (r, h, x, y, z, data) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData.yard = data; yard.add(m); hits.push(m); return m; };

  // ---- bearing dial: fixed labelled ring over the rose, a turning bezel with an ochre lug and needle ----
  const D = YARD.dial, ringLab = textPlane(512, 512, 7.0, 7.0, (g, w, h, sel = 0) => {
    g.clearRect(0, 0, w, h); const c = w / 2;
    g.fillStyle = PAL.limestone; g.beginPath(); g.arc(c, c, 252, 0, 7); g.arc(c, c, 150, 0, 7, true); g.fill('evenodd');
    g.strokeStyle = 'rgba(91,70,50,.7)'; g.lineWidth = 6; for (const r of [250, 152]) { g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); }
    g.strokeStyle = 'rgba(255,248,230,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, 158, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = i % 2 ? 3 : 5; g.beginPath(); g.moveTo(c + Math.sin(a) * 154, c - Math.cos(a) * 154); g.lineTo(c + Math.sin(a) * (i % 2 ? 160 : 166), c - Math.cos(a) * (i % 2 ? 160 : 166)); g.stroke(); }
    BEARINGS.forEach((n, k) => { const a = k * Math.PI / 3, x = c + Math.sin(a) * 204, y = c - Math.cos(a) * 204;
      if (k === sel) { g.fillStyle = 'rgba(200,150,62,.75)'; g.beginPath(); g.arc(x, y, 46, 0, 7); g.fill(); g.strokeStyle = 'rgba(60,44,30,.85)'; g.lineWidth = 4; g.stroke(); }
      engrave(g, n, x, y + 3, n.length > 1 ? 66 : 80); }); });
  ringLab.userData.redraw(0); ringLab.material.transparent = true; Object.assign(ringLab.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  ringLab.rotation.x = -Math.PI / 2; ringLab.position.set(D.x, .03, D.z); ringLab.renderOrder = 2; yard.add(ringLab);
  const dialRot = new THREE.Group(); dialRot.position.set(D.x, .2, D.z); yard.add(dialRot);
  { const bez = new THREE.Mesh(new THREE.TorusGeometry(3.05, .1, 6, 36), M.dark); bez.rotation.x = Math.PI / 2; dialRot.add(bez);
    dialRot.add(box(.62, .34, .8, M.ochre, 0, .02, -3.05)); const lug = cone(.36, .7, M.ochre, 0, .2, -3.62, 4, Math.PI / 4); lug.rotation.x = -Math.PI / 2; dialRot.add(lug);
    for (const k of [1, 2, 3, 4, 5]) { const a = k * Math.PI / 3; dialRot.add(cyl(.17, .17, .3, M.dark, Math.sin(a) * 3.05, .08, -Math.cos(a) * 3.05, 8)); }
    const nd = cone(.3, 2.1, M.ochre, 0, .16, -1.05, 4, Math.PI / 4); nd.rotation.x = -Math.PI / 2; dialRot.add(nd);
    const tail = cone(.24, .9, M.dark, 0, .16, .45, 4, Math.PI / 4); tail.rotation.x = Math.PI / 2; dialRot.add(tail); dialRot.add(cyl(.34, .38, .26, M.dark, 0, .1, 0, 14)); shadowed(dialRot); }
  const dialHit = hitMesh(3.4, .8, D.x, .3, D.z, { k: 'dial' });
  let dAng = 0, dVel = 0, dKick = -9;

  // ---- provision sacks: 4 legs of 10 food each ----
  let legCap = 4;
  const sacks = YARD.sacks.map(([x, z], i) => { const g = new THREE.Group(); g.position.set(x, 0, z); yard.add(g);
    const bm = mat('#b59a63', .95), body = new THREE.Mesh(new THREE.SphereGeometry(.82, 14, 10), bm); body.position.y = .55; g.add(body);
    const neck = cyl(.28, .46, .4, bm, 0, 1.12, 0, 10), tie = new THREE.Mesh(new THREE.TorusGeometry(.33, .07, 6, 14), M.ochre); tie.rotation.x = Math.PI / 2; tie.position.y = 1.0; g.add(neck, tie, cone(.28, .38, bm, 0, 1.42, 0, 8, 0));
    const patch = new THREE.Mesh(new THREE.CircleGeometry(.3, 14), mat('#7E8B5E', 1)); patch.position.set(0, .05, .83); body.add(patch); shadowed(g);
    hitMesh(1.3, 1.6, x, .7, z, { k: 'sack', i }); return { g, body, bm, tie, neck, val: i === 0 ? 1 : 0, vel: 0, kick: -9 }; });

  // ---- SET OUT slab (tilted toward the camera) ----
  const SL = YARD.slab, slabG = new THREE.Group(); slabG.position.set(SL.x, 0, SL.z); slabG.scale.setScalar(1.04); yard.add(slabG);
  const slabTilt = new THREE.Group(); slabTilt.rotation.x = .26; slabG.add(slabTilt);
  { const b = bevBox(6.5, .46, 3.5, .07, capMat); b.position.y = .23; slabTilt.add(b); }
  const slabTx = textPlane(1024, 560, 6.1, 3.33, (g, w, h, o) => { g.clearRect(0, 0, w, h); slabCard(g, 6, 6, w - 12, h - 12, 44, !!o.glow); g.globalAlpha = o.dim ? .72 : 1;
    const fitT = (t, f) => { while (f > 40) { g.font = `${f}px ${FONT_CARVED}`; if (g.measureText(t).width <= w * .86) break; f -= 4; } return f; }; engrave(g, o.title, w / 2, 150, fitT(o.title, 150)); const fitN = (t, f) => { while (f > 40) { g.font = `700 ${f}px ${FONT_NUM}`; if (g.measureText(t).width <= w * .86) break; f -= 4; } return f; }; engrave(g, o.l2, w / 2, 292, fitN(o.l2, 150), FONT_NUM, '700 '); engrave(g, o.l3, w / 2, 430, fitN(o.l3, 150), FONT_NUM, '700 '); g.globalAlpha = 1; });
  slabTx.rotation.x = -Math.PI / 2; slabTx.position.y = .47; slabTx.material.transparent = true; Object.assign(slabTx.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); slabTilt.add(slabTx);
  hitMesh(3.7, 1.4, SL.x, .5, SL.z, { k: 'go' });
  let slabSig = '', pressT = -9, shakeT = -9;

  // ---- gate (two posts, a lintel carved EXPEDITION YARD) and the ramp down to the sand ----
  { const gx = YARD.gate.x, gate = new THREE.Group(); gate.position.set(gx, 0, -20.2); yard.add(gate);
    for (const sx of [-3.1, 3.1]) { const p = bevBox(.8, 3.7, .8, .08, capMat); p.position.set(sx, 1.85, 0); gate.add(p); const cap = bevBox(1.1, .3, 1.1, .05, capMat); cap.position.set(sx, 3.8, 0); gate.add(cap); }
    const lin = bevBox(7.4, .9, .9, .08, capMat); lin.position.set(0, 4.3, 0); gate.add(lin);
    const ks = cyl(.42, .5, .24, M.ochre, 0, 4.3, .5, 6); ks.rotation.x = Math.PI / 2; gate.add(ks);
    const lt = textPlane(1024, 160, 5.6, .72, (g, w, h) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); carve(g, 'YARD', w / 2, h / 2 + 4, 170); }); lt.userData.redraw(); lt.position.set(0, 4.3, .46); gate.add(lt);
    shadowed(gate); }
  { const L = Math.hypot(Math.abs(RAMP_Z) - TD, PH), ang = Math.atan2(PH, Math.abs(RAMP_Z) - TD), ramp = new THREE.Group();
    ramp.position.set(YARD.gate.x, -PH / 2, -(TD + Math.abs(RAMP_Z)) / 2); ramp.rotation.x = -ang; outer.add(ramp);
    ramp.add(box(2.6, .24, L, M.wood, 0, 0, 0)); for (let i = 0; i < 9; i++) ramp.add(box(2.8, .1, .22, M.dark, 0, .15, -L / 2 + .5 + i * (L - 1) / 8));
    for (const sx of [-1.35, 1.35]) ramp.add(box(.16, .34, L, M.dark, sx, .2, 0)); shadowed(ramp); }

  // ---- the cart ----
  function mkCart() { const g = new THREE.Group(), wheels = [], wd = mat('#6b4d30', .9);
    g.add(box(1.3, .18, 2.1, M.wood, 0, .62, 0), box(.1, .38, 2.1, M.wood, -.65, .85, 0), box(.1, .38, 2.1, M.wood, .65, .85, 0), box(1.3, .38, .1, M.wood, 0, .85, -1.0));
    for (const sx of [-1, 1]) { const w = new THREE.Group(); w.position.set(sx * .78, .55, -.15); const r = new THREE.Mesh(new THREE.TorusGeometry(.5, .07, 6, 16), wd); r.rotation.y = Math.PI / 2; w.add(r);
      for (let k = 0; k < 4; k++) { const sp = box(.07, .96, .07, wd, 0, 0, 0); sp.rotation.x = k * Math.PI / 4; w.add(sp); } g.add(w); wheels.push(w); }
    for (const sx of [-.45, .45]) { const sh = box(.08, .08, 1.4, wd, sx, .66, 1.7); g.add(sh); }
    for (const z of [-.8, 0, .8]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.66, .045, 5, 12, Math.PI), wd); h.position.set(0, 1.02, z); g.add(h); }
    const sk = new THREE.Mesh(new THREE.SphereGeometry(.34, 8, 6), mat('#b59a63', .95)); sk.position.set(-.25, 1.1, .1); const sk2 = sk.clone(); sk2.position.set(.28, 1.05, -.3); g.add(sk, sk2);
    const cv = new THREE.Mesh(new THREE.CylinderGeometry(.68, .68, 1.9, 10, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: '#d8cdb0', roughness: 1, side: THREE.DoubleSide })); cv.rotation.x = Math.PI / 2; cv.position.set(0, 1.02, 0); g.add(cv);
    const v = makeVillager(); v.scale.setScalar(.9); v.position.set(0, .62, 1.0); g.add(v); g.userData.v = v; g.userData.wheels = wheels; g.scale.setScalar(1.25); shadowed(g); return g; }
  const cart = mkCart(); cart.rotation.order = 'YXZ'; cart.rotation.y = Math.PI; cart.position.set(YARD.park.x, 0, YARD.park.z); reg.add(cart);
  let cartD = 0, cartLast = null, cartVis = false;

  // ---- sealed crates, opening crates, and the tumbling shard ----
  const crateMat = mat('#8a6a42', .9), strapMat = mat('#4a3a2a', .9);
  function mkCrate() { const g = new THREE.Group(); g.scale.setScalar(1); g.add(box(1.25, .74, 1.05, crateMat, 0, .41, 0)); for (const x of [-.45, .45]) g.add(box(.12, .86, 1.2, strapMat, x, .41, 0));
    const lid = new THREE.Group(); lid.position.set(0, .82, -.57); lid.add(box(1.46, .16, 1.2, crateMat, 0, .08, .58)); for (const x of [-.45, .45]) lid.add(box(.12, .2, 1.24, strapMat, x, .09, .58));
    const seal = cyl(.24, .24, .07, M.ochre, 0, .18, .86, 12); lid.add(seal); g.add(lid); g.userData.lid = lid; shadowed(g); return g; }
  const sealed = [], flying = []; let firstSync = true;
  const shardTx = tier => { const t = textPlane(128, 128, 1.0, 1.0, (g, w, h) => { g.fillStyle = TIER_COL[tier]; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,44,30,.85)'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = 'rgba(255,248,230,.85)'; for (let k = 0; k <= tier; k++) { g.beginPath(); g.arc(w / 2 + (k - tier / 2) * 26, h / 2, 9, 0, 7); g.fill(); } g.strokeStyle = 'rgba(255,248,230,.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(24, h - 28); g.lineTo(w - 24, h - 28); g.stroke(); }); t.userData.redraw(); return t; };
  function mkShard(tier) { const g = new THREE.Group(), b = bevBox(.95, .22, .95, .05, mat(TIER_COL[tier], .8)); g.add(b); const f = shardTx(tier); f.rotation.x = -Math.PI / 2; f.position.y = .13; g.add(f); g.rotation.order = 'YXZ'; return shadowed(g); }
  function crateSlot(i) { const [x, z] = YARD.crates[i % 4]; return V3(x, 0, z); }
  function open(i, t) { const c = sealed[i]; if (!c) return; sealed.splice(i, 1); flying.push({ g: c.g, lid: c.g.userData.lid, shard: mkShard(c.tier), t0: t, tier: c.tier }); yard.add(flying[flying.length - 1].shard); }

  // ---- charts, chalk lines ----
  const chartG = new THREE.Group(), chalkG = new THREE.Group(); outer.add(chartG, chalkG);
  const chalkMat = new THREE.MeshBasicMaterial({ color: '#f5efdc', transparent: true, opacity: .8, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide });
  const hexRing = new THREE.RingGeometry(HEXR * .84, HEXR, 6), hexFill = new THREE.CircleGeometry(HEXR * .84, 6), hexMat = new THREE.MeshBasicMaterial({ color: '#5B4632', transparent: true, opacity: .1, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const chartMeshes = {}, chartMark = new THREE.BoxGeometry(.9, .02, .12);
  const dashCv = document.createElement('canvas'); dashCv.width = 64; dashCv.height = 8; { const g = dashCv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 8); g.fillStyle = '#fff'; g.fillRect(4, 0, 38, 8); }
  const dashTex = new THREE.CanvasTexture(dashCv); dashTex.wrapS = THREE.RepeatWrapping;
  const dashMat = new THREE.MeshBasicMaterial({ color: '#f5efdc', alphaMap: dashTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: false });
  const chartPos = (b, l) => { const th = b * Math.PI / 3, dx = Math.sin(th), dz = -Math.cos(th), ex = Math.abs(dx) > 1e-6 ? TW / Math.abs(dx) : 1e9, ez = Math.abs(dz) > 1e-6 ? TD / Math.abs(dz) : 1e9, R = Math.min(ex, ez) + HEXR + .6 + (l - 1) * 4.4; return V3(dx * R, FLOOR, dz * R); };
  // the planned route to leg `legs` along bearing b: yard -> gate -> ramp foot -> (round the table) -> hexes
  function routePts(b, legs) {
    const P = [V3(YARD.park.x, 0, YARD.park.z), V3(YARD.gate.x, 0, YARD.gate.z), V3(YARD.gate.x, FLOOR, RAMP_Z)], T = [...Array(legs).keys()].map(i => chartPos(b, i + 1)), t1 = T[0];
    if (t1.z > -22.5) { const sx = t1.x < 0 ? -1 : 1; P.push(V3(sx * WIDE, FLOOR, RAMP_Z)); if (t1.z > 20) P.push(V3(sx * WIDE, FLOOR, Math.abs(RAMP_Z))); }
    const idx = []; for (const t of T) { P.push(t); idx.push(P.length - 1); } return { P, idx };
  }
  function buildLine(b, legs) {
    const { P, idx } = routePts(b, legs), cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
    const pos = [], uv = [], ind = [], W = .16, start = 2, N0 = cum[start]; let n = 0, L = 0;
    for (let s = start; s < P.length - 1; s++) { const a = P[s], c = P[s + 1], seg = a.distanceTo(c), steps = Math.max(1, Math.round(seg / .5)), dx = c.x - a.x, dz = c.z - a.z, m = Math.hypot(dx, dz) || 1, nx = -dz / m * W, nz = dx / m * W;
      for (let k = 0; k <= steps; k++) { if (s > start && k === 0) continue; const p = a.clone().lerp(c, k / steps); pos.push(p.x + nx, p.y + .04, p.z + nz, p.x - nx, p.y + .04, p.z - nz); uv.push(L / .9, 0, L / .9, 1); L += seg / steps; if (n > 0) { const j = (n - 1) * 2; ind.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } n++; } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ind);
    const m = new THREE.Mesh(geo, dashMat); m.renderOrder = 3; chalkG.add(m);
    const along = d => Math.max(0, Math.min(ind.length / 6, Math.floor(((d - N0) / (cum[cum.length - 1] - N0 || 1)) * (ind.length / 6) + 1e-6)));
    return { m, P, cum, idx, legs, N0, along, total: ind.length };
  }
  const lines = {}; let lineSig = '';
  const here = (R, D2) => { // point on the route at arclength D2, with heading and slope
    const { P, cum } = R, d = clamp(D2, 0, cum[cum.length - 1]); let i = 1; while (i < P.length - 1 && cum[i] < d) i++;
    const a = P[i - 1], c = P[i], seg = cum[i] - cum[i - 1] || 1, u = (d - cum[i - 1]) / seg, p = a.clone().lerp(c, u), hz = Math.hypot(c.x - a.x, c.z - a.z) || 1;
    return { p, yaw: Math.atan2(c.x - a.x, c.z - a.z), slope: -(c.y - a.y) / hz }; };

  function sync(s, dt, t, f, cf = 1) {
    slabG.scale.setScalar(1.04 * Math.max(.001, cf));
    const ex = s.expedition, away = ex.phase === 'away'; yard.visible = f > .5; outer.visible = f > .93; cart.visible = f > .93;
    if (!yard.visible) return;
    // dial: spring to the bearing; the lug and needle swing round with a little overshoot
    { const tgt = -ex.bearing * Math.PI / 3; let d = tgt - dAng; d = Math.atan2(Math.sin(d), Math.cos(d)); for (let n = 0, h = Math.min(dt, .1) / 4; n < 4; n++) { dVel += (d * 150 - dVel * 11) * h; dAng += dVel * h; d = tgt - dAng; d = Math.atan2(Math.sin(d), Math.cos(d)); } dialRot.rotation.y = dAng; const k = t - dKick; dialRot.position.y = .2 + (k >= 0 && k < .3 ? Math.sin(k / .3 * Math.PI) * .12 : 0); }
    const sel = ex.bearing + '|'; if (ringLab.userData.sig !== sel) { ringLab.userData.sig = sel; ringLab.userData.redraw(ex.bearing); }
    // sacks: filled up to `legs`; those the stores can't cover look drained
    legCap = maxLegs(s); // the Lighthouse adds a fifth sack
    sacks.forEach((S, i) => { S.g.visible = i < legCap; const want = i < ex.legs ? 1 : 0, ok = provPlan(s, i + 1).ok; for (let n = 0, h = Math.min(dt, .1) / 4; n < 4; n++) { S.vel += ((want - S.val) * 190 - S.vel * 12) * h; S.val += S.vel * h; } S.val = clamp(S.val, -.15, 1.25);
      const kk = t - S.kick, sq = kk >= 0 && kk < .3 ? Math.sin(kk / .3 * Math.PI) * -.12 : 0, v = S.val;
      S.body.scale.set(.82 + v * .26 - sq * .5, .34 + v * .66 + sq, .82 + v * .26 - sq * .5); S.body.position.y = .22 + S.body.scale.y * .42; S.neck.position.y = S.body.position.y + .46 * S.body.scale.y + .18; S.neck.scale.y = .5 + v * .5; S.tie.position.y = S.neck.position.y - .12; S.tie.visible = v > .3;
      S.bm.color.set(want ? (ok ? '#b59a63' : '#8e8470') : '#9a9078'); S.g.children[3].position.y = S.neck.position.y + .3; });
    // slab text
    { const plan = provPlan(s, ex.legs), canGo = canSetOut(s), left = Math.max(0, ex.legs * LEG_T - ex.t), mm = Math.floor(left / 60), ss = String(Math.floor(left % 60)).padStart(2, '0');
      let o;
      if (away) o = { title: 'LEG ' + expLeg(ex) + ' OF ' + ex.legs, l2: mm + ':' + ss + ' LEFT', l3: 'BEARING ' + BEARINGS[ex.bearing], glow: false, dim: false };
      else if (canGo) o = { title: 'SET OUT', l2: ex.legs + (ex.legs > 1 ? ' LEGS · ' : ' LEG · ') + ex.legs * 2 + ' MIN', l3: 'FOOD ' + plan.need, glow: true, dim: false };
      else o = { title: 'SET OUT', l2: ex.legs + (ex.legs > 1 ? ' LEGS · ' : ' LEG · ') + ex.legs * 2 + ' MIN', l3: !plan.goodsOk ? 'NEED ' + EXP_GOODS + ' GOODS' : 'NEED FOOD ' + plan.need, glow: false, dim: true };
      const sg = JSON.stringify(o); if (sg !== slabSig) { slabSig = sg; slabTx.userData.redraw(o); } }
    { const pt = t - pressT, sh = t - shakeT; slabG.position.y = pt >= 0 && pt < .5 ? -Math.sin(pt / .5 * Math.PI) * .22 : 0; slabG.position.x = YARD.slab.x + (sh >= 0 && sh < .4 ? Math.sin(sh * 50) * .1 * (1 - sh / .4) : 0); }
    // charts + chalk lines (rebuilt when the set changes)
    const byB = {}; for (const c of s.charts) byB[c.b] = Math.max(byB[c.b] || 0, c.l); if (away) byB[ex.bearing] = Math.max(byB[ex.bearing] || 0, ex.legs);
    const sg = Object.entries(byB).join(';'); if (sg !== lineSig) { lineSig = sg; for (const k in lines) { chalkG.remove(lines[k].m); lines[k].m.geometry.dispose(); delete lines[k]; } for (const b in byB) lines[b] = buildLine(+b, byB[b]); }
    for (const c of s.charts) { const k = c.b + ':' + c.l; if (!chartMeshes[k]) { const g = new THREE.Group(), p = chartPos(c.b, c.l); g.position.copy(p); g.rotation.y = 0;
        const ring = new THREE.Mesh(hexRing, chalkMat), fill = new THREE.Mesh(hexFill, hexMat); ring.rotation.x = fill.rotation.x = -Math.PI / 2; ring.rotation.z = fill.rotation.z = Math.PI / 6; ring.renderOrder = fill.renderOrder = 3; g.add(fill, ring);
        for (let i = 0; i < c.l; i++) { const m = new THREE.Mesh(chartMark, chalkMat); m.position.set((i - (c.l - 1) / 2) * .6, .05, 0); m.rotation.y = Math.PI / 2 + .35; m.scale.set(.7, 1, 1.4); m.renderOrder = 3; g.add(m); }
        g.userData.t0 = firstSync ? -99 : t; chartG.add(g); chartMeshes[k] = g; }
      const g = chartMeshes[k], a = clamp((t - g.userData.t0) / .9, 0, 1); g.scale.setScalar(Math.max(.001, easeOutBack(a))); g.position.y = FLOOR + (1 - easeOut(a)) * 1.2; }
    const carvedKeys = new Set(s.charts.map(c => c.b + ':' + c.l)); for (const k in chartMeshes) if (!carvedKeys.has(k)) { chartG.remove(chartMeshes[k]); delete chartMeshes[k]; }
    // cart: parked, rolling out through the gate and down the ramp, out and back along the chalk per leg, then home again
    let D2 = 0, wheelSpin = 0, R = lines[ex.bearing] || (Object.values(lines)[0]);
    const base = R ? R.cum[2] : 0;
    if (R) { const p = away ? ex.t / LEG_T : 0, li = Math.min(ex.legs - 1, Math.floor(p)), u = p - li, lead = clamp((s.time - ex.start) / 2.4, 0, 1);
      if (away) { const dEnd = R.cum[R.idx[li]], out = u < .5 ? easeInOut(u / .5) : 1 - easeInOut((u - .5) / .5); D2 = lead < 1 && p < .03 ? base * easeInOut(lead) : base + (dEnd - base) * out;
        const reveal = li === 0 && u < .5 ? base + (dEnd - base) * easeInOut(u / .5) : li > 0 ? Math.max(R.cum[R.idx[li - 1]], u < .5 ? R.cum[R.idx[li - 1]] + (dEnd - R.cum[R.idx[li - 1]]) * easeInOut(u / .5) : dEnd) : dEnd; R.m.geometry.setDrawRange(0, R.along(reveal) * 6); }
      else { const back = ex.back != null ? clamp((s.time - ex.back) / 2.4, 0, 1) : 1; D2 = base * (1 - easeInOut(back)); }
      for (const b in lines) if (!(away && +b === ex.bearing)) lines[b].m.geometry.setDrawRange(0, lines[b].total); }
    if (R && (away || D2 > .05)) { const h = here(R, D2), ahead = away ? (ex.t / LEG_T % 1) < .5 : false, back = away ? (ex.t / LEG_T % 1) >= .5 : D2 > 0, yaw = h.yaw + (back ? Math.PI : 0), moving = cartLast != null && Math.abs(D2 - cartLast) > 1e-4;
      cart.position.copy(h.p); cart.position.y += (moving ? Math.abs(Math.sin(t * 9)) * .04 : 0); cart.rotation.y = yaw; cart.rotation.x = back ? -h.slope * 1 : h.slope; void ahead;
      wheelSpin = cartLast != null ? (D2 - cartLast) * (back ? -1 : 1) : 0; cartLast = D2; }
    else { cart.position.set(YARD.park.x, 0, YARD.park.z); cart.rotation.set(0, Math.PI, 0); cartLast = null; }
    for (const w of cart.userData.wheels) w.rotation.x += wheelSpin / .5; cart.userData.v.userData.tool && (cart.userData.v.userData.tool.rotation.z = -.2 + Math.sin(t * 6) * (away ? .2 : .04));
    // crates
    while (sealed.length < ex.finds.length) { const i = sealed.length, g = mkCrate(); g.position.copy(crateSlot(i)); yard.add(g); sealed.push({ g, tier: ex.finds[i], t0: firstSync ? -99 : t, x: g.position.x }); }
    while (sealed.length > ex.finds.length) { const c = sealed.pop(); yard.remove(c.g); }
    sealed.forEach((c, i) => { const a = clamp((t - c.t0) / .7, 0, 1), tg = crateSlot(i); c.x += (tg.x - c.x) * Math.min(1, dt * 8); c.g.position.set(c.x, (1 - easeOutBack(a)) * 4 * (a < 1 ? 1 : 0), tg.z); c.g.scale.setScalar(Math.max(.001, easeOutBack(a))); c.g.rotation.y = Math.sin(t * 1.7 + i) * .02 * (1 - a); c.g.userData.lid.rotation.x = 0; });
    for (let i = flying.length - 1; i >= 0; i--) { const F = flying[i], u = t - F.t0; if (u > 3.4) { yard.remove(F.g); yard.remove(F.shard); flying.splice(i, 1); continue; }
      F.lid.rotation.x = -easeOutBack(clamp(u / .55, 0, 1)) * 1.9; const v = clamp((u - .3) / 1.1, 0, 1), cp = F.g.position;
      F.shard.visible = u > .3; const hover = v >= 1 ? Math.sin((u - 1.4) * 2.6) * .12 : 0; F.shard.position.set(cp.x, .9 + easeOut(v) * 1.9 + Math.sin(v * Math.PI) * 1.5 + hover, cp.z + .2 + Math.sin(v * Math.PI) * .5);
      F.shard.rotation.set(Math.sin(v * 5) * (1 - v) * 1.2 + .25, (u - .3) * (v < 1 ? 7 : 1.6), Math.cos(v * 5) * (1 - v) * .8); F.shard.scale.setScalar(u > 2.5 ? Math.max(.001, 1 - easeInOut((u - 2.5) / .8)) : Math.max(.001, easeOutBack(clamp((u - .3) / .3, 0, 1))) * 1.1);
      F.g.scale.setScalar(u > 2.4 ? Math.max(.001, 1 - easeInOut((u - 2.4) / .8)) : 1); }
    firstSync = false;
  }
  const crateWorld = () => sealed.map(c => c.g.position.clone().setY(.7));
  const pick = ray => { const h = ray.intersectObjects(hits.filter(m => !(m.userData.yard.k === 'sack' && m.userData.yard.i >= legCap)), false)[0]; if (!h) return null; const d = h.object.userData.yard;
    if (d.k === 'dial') { const dx = h.point.x - D.x, dz = h.point.z - D.z, r = Math.hypot(dx, dz); if (r < .8) return { k: 'dial', b: -1 }; const ang = Math.atan2(dx, -dz) * 180 / Math.PI; return { k: 'dial', b: ((Math.round(ang / 60) % 6) + 6) % 6 }; }
    return { ...d }; };
  return { sync, pick, hits, open, crateWorld, press: t => { pressT = t; }, shake: t => { shakeT = t; }, kickSack: (i, t) => { if (sacks[i]) sacks[i].kick = t; }, kickDial: t => { dKick = t; }, get sealedCount() { return sealed.length; }, pos: { slab: V3(SL.x, .9, SL.z), dial: V3(D.x, .4, D.z), sack: i => V3(YARD.sacks[i][0], 1, YARD.sacks[i][1]) } };
}
