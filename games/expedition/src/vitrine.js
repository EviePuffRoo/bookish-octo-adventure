// P5 Relics, M2: the vitrine, a glass case on the gallery sand west of the plinth. Shelves of relic silhouettes (finished ones gleam, partial ones show n/3),
// a dust urn on the ledge, a CLOSE plaque. Drawing only: reads state, never mutates it.
import * as THREE from 'three';
import { PAL, FONT_NUM, FONT_CARVED } from './style.js';
import { CENTER_Z, M, mat, box, cyl, shadowed, textPlane, engrave, stoneLabel, bevBox, easeInOut, easeOut, easeOutBack } from './world.js';
import { RELICS, TIER_NAMES, BUY_COST, LOOK_SLOT, canWear, wornId } from './state.js';
import { TIER_COL } from './yard.js';

export const VIT = { x: -9.3, zOff: -1, w: 6.0, h: 7.85, ledge: .9, base: 1.1, cw: 1024, ch: 1340 };
const U = VIT.cw / VIT.w, HEAD = 160, ROW = 290, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const DONE_COL = ['#857f6c', TIER_COL[1], TIER_COL[2], TIER_COL[3]];
const TIERS = [0, 1, 2, 3].map(t => RELICS.filter(r => r.tier === t));
// canvas rectangle of one relic's slot
export function slotRect(id) {
  const r = RELICS.find(x => x.id === id), row = TIERS[r.tier], i = row.indexOf(r), n = row.length, sw = n === 4 ? 244 : 320, cx = 512 + (i - (n - 1) / 2) * (sw + 8), y = HEAD + r.tier * ROW + 44;
  return { x: cx - sw / 2, y, w: sw, h: ROW - 52, cx, cy: y + (ROW - 52) / 2 };
}
const nameLines = nm => { const w = nm.split(' '); if (w.length < 2) return [nm]; let best = 1, bd = 1e9; for (let k = 1; k < w.length; k++) { const d = Math.abs(w.slice(0, k).join(' ').length - w.slice(k).join(' ').length); if (d < bd) { bd = d; best = k; } } return [w.slice(0, best).join(' '), w.slice(best).join(' ')]; };

// simple silhouettes, drawn in a unit box (-1..1) scaled by u
function path(g, id, u) {
  const P = pts => { g.moveTo(pts[0][0] * u, pts[0][1] * u); for (const p of pts.slice(1)) g.lineTo(p[0] * u, p[1] * u); g.closePath(); }, R = (x, y, w, h) => g.rect(x * u, y * u, w * u, h * u), C = (x, y, r) => { g.moveTo((x + r) * u, y * u); g.arc(x * u, y * u, r * u, 0, 7); };
  const hex = (x, y, r) => P([0, 1, 2, 3, 4, 5].map(k => [x + Math.cos(k * Math.PI / 3 + Math.PI / 6) * r, y + Math.sin(k * Math.PI / 3 + Math.PI / 6) * r]));
  g.beginPath();
  if (id === 'basalt' || id === 'marble') { R(-.95, .3, 1.9, .55); R(-.72, -.12, 1.44, .44); R(-.5, -.7, 1, .6); }
  else if (id === 'linen' || id === 'dyer') P([[-.35, -.85], [-.12, -.66], [.12, -.66], [.35, -.85], [.98, -.38], [.72, -.04], [.47, -.24], [.47, .85], [-.47, .85], [-.47, -.24], [-.72, -.04], [-.98, -.38]]);
  else if (id === 'oakcart' || id === 'paintcart' || id === 'ancient') { R(-.85, -.3, 1.45, .55); C(-.45, .5, .32); C(.3, .5, .32); P([[.6, -.1], [1.0, .3], [.92, .38], [.55, .05]]); if (id !== 'oakcart') { P([[-.85, -.3], [-.55, -.78], [.3, -.78], [.6, -.3]]); } }
  else if (id === 'moss') { hex(-.3, -.15, .62); hex(.5, .12, .5); hex(-.1, .62, .4); }
  else if (id === 'jade') { C(0, 0, .92); C(0, 0, .55); }
  else if (id === 'lantern') { g.arc(0, -.62, .3 * u, Math.PI, 0); P([[-.55, -.55], [.55, -.55], [.4, -.3], [-.4, -.3]]); R(-.45, -.3, .9, 1.0); R(-.6, .7, 1.2, .2); }
  else if (id === 'gilded') { P([[-1, -.55], [1, -.55], [1, .35], [.2, .35], [0, .75], [-.2, .35], [-1, .35]]); }
  else if (id === 'nightsky') { g.moveTo(-.75 * u, .85 * u); g.lineTo(-.75 * u, -.05 * u); g.arc(0, -.05 * u, .75 * u, Math.PI, 0); g.lineTo(.75 * u, .85 * u); g.closePath(); }
}
function icon(g, id, cx, cy, u, state, tier) {
  g.save(); g.translate(cx, cy); g.lineJoin = 'round';
  const done = state === 2, part = state === 1;
  path(g, id, u); g.fillStyle = done ? DONE_COL[tier] : part ? 'rgba(91,70,50,.5)' : 'rgba(91,70,50,.2)';
  g.fill('evenodd'); g.strokeStyle = done ? 'rgba(60,44,30,.9)' : 'rgba(60,44,30,.45)'; g.lineWidth = 5; g.stroke();
  if (done) { g.strokeStyle = 'rgba(255,248,230,.75)'; g.lineWidth = 3; g.translate(-2, -3); g.stroke(); }
  if (id === 'nightsky') { g.fillStyle = done ? '#f3ead0' : 'rgba(240,230,200,.5)'; for (const [x, y, s] of [[-.3, -.2, .13], [.25, -.4, .1], [.1, .15, .14], [-.25, .45, .09]]) { g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = (k % 2 ? .4 : 1) * s * u; g.lineTo(x * u + Math.cos(a) * r, y * u + Math.sin(a) * r); } g.closePath(); g.fill(); } }
  if (id === 'gilded' && done) { g.strokeStyle = 'rgba(60,44,30,.7)'; g.lineWidth = 4; for (const y of [-.3, 0]) { g.beginPath(); g.moveTo(-.7 * u, y * u); g.lineTo(.7 * u, y * u); g.stroke(); } }
  if (id === 'paintcart' || id === 'dyer') { g.strokeStyle = done ? '#f3ead0' : 'rgba(240,230,200,.45)'; g.lineWidth = 6; g.beginPath(); g.moveTo(-.5 * u, -.05 * u); g.lineTo(.4 * u, -.05 * u); g.stroke(); }
  g.restore();
}

export function createVitrine({ world, onRoot }) {
  const { capMat, PH } = world, CASE = { x: VIT.x, z: CENTER_Z + VIT.zOff };
  const g = new THREE.Group(); g.position.set(CASE.x, -PH, CASE.z); onRoot.add(g);
  const hits = [];
  const hitBox = (w, h, d, x, y, z, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData.vit = { k }; g.add(m); hits.push(m); return m; };
  // body: a stepped limestone base with a ledge, two posts, a lintel, side and back walls
  const base = bevBox(VIT.w + .9, VIT.ledge, 2.6, .07, capMat); base.position.set(0, VIT.ledge / 2, .5); g.add(base);
  const foot = bevBox(VIT.w + 1.3, .28, 3.0, .06, capMat); foot.position.set(0, .14, .5); g.add(foot);
  for (const sx of [-1, 1]) { const p = bevBox(.3, VIT.h + .3, 1.3, .06, capMat); p.position.set(sx * (VIT.w / 2 + .12), VIT.base + VIT.h / 2, -.1); g.add(p); }
  { const l = bevBox(VIT.w + .8, .5, .6, .07, capMat); l.position.set(0, VIT.base + VIT.h + .2, -.5); g.add(l); }
  { const l = bevBox(VIT.w + .2, .2, 1.3, .05, capMat); l.position.set(0, VIT.base - .05, -.1); g.add(l); }
  const lab = textPlane(1024, 130, 4.4, .56, (c, w, h) => { c.fillStyle = PAL.limestone; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(91,70,50,.4)'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = PAL.loam; engrave(c, 'THE VITRINE', w / 2, h / 2 + 4, 92); });
  lab.userData.redraw(); lab.position.set(0, VIT.base + VIT.h + .2, -.18); g.add(lab);
  // the shelves: one canvas back panel
  const dustOf = s => s.relics.dust;
  let sig = '', cur = null, selId = null;
  const panel = textPlane(VIT.cw, VIT.ch, VIT.w, VIT.h, (c, w, h, s) => {
    c.fillStyle = '#cdbf9f'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(91,70,50,.45)'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    const R = s.relics, doneN = R.done.length; engrave(c, doneN + ' OF 12 FINISHED', w / 2, 92, 46, FONT_NUM, '700 ');
    TIERS.forEach((row, ti) => { const y0 = HEAD + ti * ROW; c.strokeStyle = 'rgba(91,70,50,.3)'; c.lineWidth = 3; c.beginPath(); c.moveTo(30, y0 + 8); c.lineTo(w - 30, y0 + 8); c.stroke();
      engrave(c, TIER_NAMES[ti] + ' · BUY A SHARD ' + BUY_COST[ti] + ' DUST', w / 2, y0 + 28, 36);
      for (const r of row) { const q = slotRect(r.id), n = R.shards[r.id] || 0, done = R.done.includes(r.id), st = done ? 2 : n > 0 ? 1 : 0, can = !done && R.dust >= BUY_COST[ti];
        c.fillStyle = done ? 'rgba(255,248,230,.45)' : 'rgba(80,60,40,.14)'; c.beginPath(); c.roundRect(q.x, q.y, q.w, q.h, 22); c.fill();
        const sel = selId === r.id, wn = wornId(s, r.id); c.strokeStyle = sel ? PAL.loam : can ? PAL.ochre : wn ? PAL.lichen : 'rgba(60,44,30,.5)'; c.lineWidth = sel ? 12 : can || wn ? 8 : 4; c.beginPath(); c.roundRect(q.x, q.y, q.w, q.h, 22); c.stroke();
        icon(c, r.id, q.cx, q.y + 64, 46, st, ti);
        const ls = nameLines(r.label); let f = 38; c.font = `${f}px ${FONT_CARVED}`; while (Math.max(...ls.map(l => c.measureText(l).width)) > q.w - 20 && f > 24) { f -= 2; c.font = `${f}px ${FONT_CARVED}`; }
        ls.forEach((l, k) => engrave(c, l, q.cx, q.y + 134 + k * (f + 2) + (ls.length < 2 ? f / 2 : 0), f));
        engrave(c, wn ? 'WORN' : (done ? 3 : n) + '/3', q.cx, q.y + q.h - 24, 44, FONT_NUM, '700 '); } });
  });
  Object.assign(panel.material, { emissive: new THREE.Color('#ffffff'), emissiveMap: panel.material.map, emissiveIntensity: .6 }); panel.position.set(0, VIT.base + VIT.h / 2, -.5); g.add(panel); hits.push(panel); panel.userData.vit = { k: 'panel' }; panel.receiveShadow = false;
  for (const sx of [-1, 1]) g.add(box(.12, VIT.h, 1.0, M.dark, sx * (VIT.w / 2 - .02), VIT.base + VIT.h / 2, 0)); // inner side walls
  // glass door, hinged at the top, swings up and out toward the camera
  const door = new THREE.Group(); door.position.set(0, VIT.base + VIT.h, .6); g.add(door);
  { const gl = new THREE.Mesh(new THREE.PlaneGeometry(VIT.w, VIT.h), new THREE.MeshStandardMaterial({ color: '#dfe8e4', roughness: .1, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })); gl.position.y = -VIT.h / 2; gl.renderOrder = 4; door.add(gl);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(VIT.w, .14, .14), M.ochre); fr.position.y = -.05; const fb = fr.clone(); fb.position.y = -VIT.h + .05; door.add(fr, fb);
    for (const sx of [-1, 1]) { const s2 = new THREE.Mesh(new THREE.BoxGeometry(.1, VIT.h, .1), M.ochre); s2.position.set(sx * (VIT.w / 2 - .05), -VIT.h / 2, 0); door.add(s2); } }
  hitBox(VIT.w + 1, VIT.h + 1, 2, 0, VIT.base + VIT.h / 2, .3, 'case'); const caseHit = hits[hits.length - 1];
  // gleam on finished relics, and flashes when a shard lands
  const gl = {}, fl = {}; for (const r of RELICS) { const q = slotRect(r.id), mk = (c, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(q.w / U, q.h / U), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, fog: false })); m.position.set((q.cx - 512) / U, VIT.base + VIT.h / 2 - (q.y + q.h / 2 - VIT.ch / 2) / U, -.45 + o); m.renderOrder = 3; g.add(m); return m; };
    gl[r.id] = mk('#fff6dc', .02); fl[r.id] = mk(PAL.ochre, .03); }
  // dust urn and its count plaque, on the ledge; CLOSE plaque
  const urn = new THREE.Group(); urn.position.set(2.15, VIT.ledge, 1.0); g.add(urn);
  { const pr = [[0, 0], [.42, 0], [.5, .12], [.6, .45], [.52, .8], [.34, .95], [.4, 1.05], [.46, 1.12], [.36, 1.14]].map(([r, y]) => new THREE.Vector2(r, y)), lm = new THREE.LatheGeometry(pr, 16), um = new THREE.Mesh(lm, mat('#b8956a', .8)); um.castShadow = um.receiveShadow = true; urn.add(um);
    const band = new THREE.Mesh(new THREE.TorusGeometry(.56, .045, 6, 18), M.ochre); band.rotation.x = Math.PI / 2; band.position.y = .5; urn.add(band); }
  const dustTop = new THREE.Mesh(new THREE.CircleGeometry(.34, 14), mat('#d8cdb0', 1)); dustTop.rotation.x = -Math.PI / 2; dustTop.position.y = .85; urn.add(dustTop);
  const dustPl = stoneLabel(1.9, .62); dustPl.position.set(2.15, .62, 1.835); g.add(dustPl); let dustTxt = '';
  const closePl = stoneLabel(1.9, .62); closePl.position.set(-2.2, .62, 1.835); closePl.userData.redraw('CLOSE'); g.add(closePl);
  hitBox(1.5, 1.6, 1.5, 2.15, VIT.ledge + .7, 1.3, 'urn'); hitBox(2.3, .9, 1.0, -2.2, .55, 1.8, 'close'); hitBox(2.3, .9, 1.0, 2.15, .55, 1.8, 'urn');
  const wearPl = stoneLabel(2.0, .62); wearPl.position.set(0, .62, 1.835); g.add(wearPl); let wearTxt = '', wearKick = -9;
  hitBox(2.0, .9, 1.0, 0, .55, 1.8, 'wear');
  shadowed(base); shadowed(foot);
  const chips = [], flash = {};
  let doorA = 0, doorV = 0, urnKick = -9, urnPos = V3(0, 0, 0);
  const slotWorld = id => { const q = slotRect(id); return V3(CASE.x + (q.cx - 512) / U, -PH + VIT.base + VIT.h / 2 - (q.y + q.h / 2 - VIT.ch / 2) / U, CASE.z - .3); };
  const chipMat = t => mat(TIER_COL[t], .7);
  function fly(id, tier, t, from) { const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, .5), chipMat(tier)); shadowed(m); m.position.copy(from); onRoot.add(m); chips.push({ m, from: from.clone(), to: slotWorld(id).setZ(CASE.z + .4), id, t0: t, d: .9 }); }
  function sync(s, dt, t, open) {
    const R = s.relics, sg = JSON.stringify([R.shards, R.dust, R.done, R.worn, selId]); if (sg !== sig) { sig = sg; panel.userData.redraw(s); }
    const want = open ? 1 : 0; for (let n = 0, h = Math.min(dt, .1) / 4; n < 4; n++) { doorV += ((want - doorA) * 120 - doorV * 10) * h; doorA += doorV * h; } door.rotation.x = -2.4 * Math.max(0, doorA);
    for (const r of RELICS) { const done = R.done.includes(r.id), k = Math.max(0, Math.sin(t * 1.3 + RELICS.indexOf(r) * 1.1)); gl[r.id].material.opacity = done ? .03 + Math.pow(k, 8) * .16 : 0;
      const u = flash[r.id] != null ? (t - flash[r.id]) / .9 : 1, f = u < 0 ? 0 : Math.max(0, 1 - u); fl[r.id].material.opacity = f * .55; }
    { const tx2 = !selId ? 'CHOOSE' : wornId(s, selId) ? 'TAKE OFF' : 'WEAR'; if (tx2 !== wearTxt) { wearTxt = tx2; wearPl.userData.redraw(tx2); }
      const k = t - wearKick, sq = k >= 0 && k < .4 ? Math.sin(k / .4 * Math.PI) : 0; wearPl.scale.set(1 + sq * .1, 1 + sq * .1, 1); wearPl.position.y = .62 + sq * .05; wearPl.material.opacity = selId ? 1 : .55; }
    const tx = 'DUST ' + R.dust; if (tx !== dustTxt) { dustTxt = tx; dustPl.userData.redraw(tx); }
    { const k = t - urnKick, sq = k >= 0 && k < .4 ? Math.sin(k / .4 * Math.PI) : 0; urn.scale.set(1 + sq * .12, 1 - sq * .08, 1 + sq * .12); urn.rotation.z = k >= 0 && k < .5 ? Math.sin(k * 30) * .06 * (1 - k * 2) : 0; dustTop.position.y = .8 + Math.min(R.dust, 40) / 40 * .16; }
    for (let i = chips.length - 1; i >= 0; i--) { const c = chips[i], a = (t - c.t0) / c.d; if (a < 0) { c.m.visible = false; continue; } c.m.visible = true;
      if (a >= 1) { onRoot.remove(c.m); chips.splice(i, 1); flash[c.id] = t; continue; }
      const e = easeInOut(a); c.m.position.lerpVectors(c.from, c.to, e); c.m.position.y += Math.sin(a * Math.PI) * 1.6; c.m.rotation.y = a * 7; c.m.scale.setScalar(1 - a * .35); }
  }
  const pick = (ray, open) => { const set = open ? hits.filter(h => h !== caseHit) : [caseHit], h = ray.intersectObjects(set, false)[0]; if (!h) return null; const d = h.object.userData.vit;
    if (d.k === 'panel') { const cx = h.uv.x * VIT.cw, cy = (1 - h.uv.y) * VIT.ch; for (const r of RELICS) { const q = slotRect(r.id); if (cx >= q.x && cx <= q.x + q.w && cy >= q.y && cy <= q.y + q.h) return { k: 'slot', id: r.id }; } return { k: 'panel' }; }
    return { k: d.k }; };
  return { group: g, CASE, slotWorld, pick, sync, fly, flashSlot: (id, t) => { flash[id] = t; }, kickUrn: t => { urnKick = t; }, kickWear: t => { wearKick = t; }, select: id => { selId = id; }, get sel() { return selId; }, wearWorld: () => V3(CASE.x, -PH + VIT.ledge + .3, CASE.z + 1.95), urnWorld: () => V3(CASE.x + 2.15, -PH + VIT.ledge + 1.3, CASE.z + 1.0), closeWorld: () => V3(CASE.x - 2.2, -PH + VIT.ledge + .3, CASE.z + 1.95), caseWorld: () => V3(CASE.x, -PH + 3.8, CASE.z + .6), get open() { return doorA; } };
}
