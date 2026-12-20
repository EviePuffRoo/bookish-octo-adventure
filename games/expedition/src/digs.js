// P5 Relics, M2: dig mounds in a settlement: an earth mound with a stake flag; a villager digs it and carries the shard away.
// Drawing only: reads state, never mutates it.
import * as THREE from 'three';
import { PAL } from './style.js';
import { TOP, hexPos, M, mat, box, cyl, cone, shadowed, stoneLabel, easeOut, easeOutBack } from './world.js';
import { DIG_T, DIG_STONE } from './state.js';

export function createDigs({ world }) {
  const root = new THREE.Group(); world.root.add(root);
  const soil = mat('#6b4d30', 1), soil2 = mat('#85633d', 1), cloth = new THREE.MeshStandardMaterial({ color: PAL.ochre, roughness: .8, side: THREE.DoubleSide });
  const items = {}, hits = [];
  function make(h) {
    const g = new THREE.Group(), dome = new THREE.Mesh(new THREE.SphereGeometry(.56, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), soil); dome.scale.y = .62; g.add(dome);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, c = box(.2, .12, .17, i % 2 ? soil2 : soil, Math.cos(a) * .6, .05, Math.sin(a) * .6); c.rotation.y = a * 2; g.add(c); }
    const spoil = cone(.36, .5, soil2, .85, .2, .2, 7, 0); spoil.scale.setScalar(.001); g.add(spoil);
    const stake = cyl(.03, .04, 1.25, M.wood, -.5, .62, -.28, 5), flag = new THREE.Mesh(new THREE.PlaneGeometry(.55, .34), cloth); flag.position.set(-.22, 1.08, -.28); g.add(stake, flag);
    const spade = new THREE.Group(); spade.add(cyl(.025, .025, .9, M.wood, 0, .45, 0, 5), box(.22, .26, .04, M.dark, 0, -.02, 0)); spade.position.set(.22, .32, .12); spade.rotation.set(.35, 0, -.25); g.add(spade);
    const lab = stoneLabel(1.9, .62); lab.rotation.x = -1.05; lab.position.set(0, .18, .72); lab.renderOrder = 12; lab.material.depthTest = false; lab.scale.setScalar(1.25); g.add(lab);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, 1.4, 10), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .5; hit.userData.dig = { q: h.q, r: h.r }; g.add(hit); hits.push(hit);
    shadowed(g); lab.castShadow = false; root.add(g);
    return { g, dome, spoil, flag, spade, lab, hit, txt: '', t0: null, q: h.q, r: h.r, gone: -1 };
  }
  function sync(s, dt, t, sel, fold) {
    root.visible = fold < .3; if (!root.visible) return;
    const want = new Set();
    for (const h of s.hexes) if (h.mound) { const k = h.q + ',' + h.r; want.add(k); let it = items[k]; if (!it) { it = items[k] = make(h); it.t0 = t; }
      const p = hexPos(h.q, h.r), m = h.mound, a = Math.min(1, Math.max(0, (t - it.t0) / .9)), pr = Math.min(1, m.prog / DIG_T), lift = sel && sel.q === h.q && sel.r === h.r ? .12 : 0;
      it.g.position.set(p.x, TOP + lift, p.z); it.g.scale.setScalar(Math.max(.001, easeOutBack(a)) * 1.2); it.g.position.y += (1 - easeOut(a)) * -.4;
      it.dome.scale.y = .62 * (1 - pr * .55); it.spoil.scale.setScalar(Math.max(.001, .25 + pr * 1.0)); it.flag.rotation.y = Math.sin(t * 3 + p.x) * .4;
      const dig = m.worker != null; it.spade.visible = !dig; it.spade.rotation.z = -.25 + Math.sin(t * 2 + p.z) * .02;
      const left = Math.max(0, Math.ceil(DIG_T - m.prog)), tx = dig ? 'DIGGING ' + left + 's' : m.paid ? 'DIG ON' : 'DIG · ' + DIG_STONE + ' STONE'; if (tx !== it.txt) { it.txt = tx; it.lab.userData.redraw(tx); }
      it.hit.visible = true; it.g.userData.pr = pr; }
    for (const k in items) if (!want.has(k)) { const it = items[k]; if (it.gone < 0) it.gone = t; const a = (t - it.gone) / .6;
      if (a >= 1) { root.remove(it.g); hits.splice(hits.indexOf(it.hit), 1); delete items[k]; } else it.g.scale.setScalar(Math.max(.001, 1 - easeOut(a))); }
  }
  const pick = ray => { const h = ray.intersectObjects(hits, false)[0]; return h ? { ...h.object.userData.dig } : null; };
  const posOf = (q, r) => { const p = hexPos(q, r); return new THREE.Vector3(p.x, TOP + 1.2, p.z); };
  return { sync, pick, posOf, root };
}
