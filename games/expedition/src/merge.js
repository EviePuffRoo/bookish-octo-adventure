// P9 M2b: automatic static merge. Rim furniture, rails, panels and props are built from hundreds of small meshes. After a short
// warm-up this finds the ones that never move, change visibility or change shadow flags, and bakes them into one mesh per material
// (and per shadow/depth setting). If something later does move or toggle (a tap, a build, a fold), its mesh is released from the merge
// and drawn on its own again, so no animation code needs to know. Originals stay in the scene graph (still raycast targets): they are
// only moved to a hidden layer, and raycasters are told to look at that layer too.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/three/addons/utils/BufferGeometryUtils.js';

export const HIDDEN_LAYER = 29;
for (const fn of ['intersectObject', 'intersectObjects']) { const o = THREE.Raycaster.prototype[fn]; THREE.Raycaster.prototype[fn] = function (...a) { this.layers.enable(HIDDEN_LAYER); return o.apply(this, a); }; }

const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
const chainVisible = (o, root) => { while (o && o !== root) { if (!o.visible) return false; o = o.parent; } return true; }; // the root's own visibility (a whole view hidden at the Fold) does not count
const sig = o => (o.castShadow ? 1 : 0) + (o.receiveShadow ? 2 : 0) + o.renderOrder * 4;
const same = (a, b) => { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-5) return false; return true; };
const MERGED = { n: 0, groups: 0, per: {} }; let ids = 0;
export const mergeStats = MERGED;

export function createMerger(root, { warm = 3, settle = 350, trim = .45, exclude = [] } = {}) {
  const cands = new Map(); // mesh -> { m: relative matrix elements, sig, stable: frames unchanged, state: 'watch' | 'merged' | 'never' }
  let frames = 0, groups = new Map(), started = false, lastCollect = 0; const id = ids++;
  const eligible = o => o.isMesh && !o.userData.merged && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.material && o.material.visible !== false && !o.material.transparent && o.geometry && !o.geometry.morphAttributes.position && o.geometry.attributes.position;
  const _s = new THREE.Vector3();
  // small things (a pebble, a stud, a lantern) do not need to cast a shadow: trimming them halves the shadow pass
  const walk = (o, f) => { if (exclude.includes(o)) return; f(o); for (const c of o.children) walk(c, f); };
  function collect() { root.updateWorldMatrix(true, true); walk(root, o => { if (o.isMesh && o.castShadow && o.material && !Array.isArray(o.material) && o.material.transparent && !o.userData.keepShadow) o.castShadow = false; // glass and fades cast no shadow
    if (o !== root && eligible(o) && !cands.has(o)) {
    if (o.castShadow && !o.userData.keepShadow) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * o.getWorldScale(_s).x < trim) o.castShadow = false; }
    cands.set(o, { m: null, sig: -1, stable: 0, state: 'watch', vis: true }); } }); }
  const keyOf = o => { const g = o.geometry; return o.material.uuid + '|' + Object.keys(g.attributes).sort().join(',') + (g.index ? 'i' : '') + '|' + sig(o) + '|' + (o.customDepthMaterial ? o.customDepthMaterial.uuid : ''); };
  function build(key, members) {
    const old = groups.get(key); if (old) { root.remove(old.mesh); old.mesh.geometry.dispose(); groups.delete(key); }
    if (members.length < 2) { for (const o of members) { o.layers.set(0); cands.get(o).state = 'never'; } return; }
    const first = members[0], geos = [], indexed = !!first.geometry.index; root.updateWorldMatrix(true, false); inv.copy(root.matrixWorld).invert();
    for (const o of members) { let g = o.geometry.clone(); if (!indexed && g.index) g = g.toNonIndexed(); rel.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(rel); g.clearGroups(); geos.push(g); }
    const mg = mergeGeometries(geos); if (!mg) { for (const o of members) { o.layers.set(0); cands.get(o).state = 'never'; } return; }
    const mesh = new THREE.Mesh(mg, first.material); mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    if (first.customDepthMaterial) mesh.customDepthMaterial = first.customDepthMaterial; mesh.userData.merged = true; mesh.name = 'merged'; root.add(mesh); groups.set(key, { mesh, members: new Set(members) });
    for (const o of members) { o.layers.set(HIDDEN_LAYER); const c = cands.get(o); c.state = 'merged'; c.key = key; }
  }
  // call every frame after the world has been updated and before it is rendered
  function update() {
    frames++; if (frames === 1) { collect(); lastCollect = performance.now(); }
    root.updateWorldMatrix(true, false); inv.copy(root.matrixWorld).invert();
    const release = new Set(), merging = new Map();
    const redo = new Map();
    for (const [o, c] of cands) {
      // short-lived things (flying goods, build cards) leave the scene for good: forget them, or they pile up here and get baked in as ghosts
      let top = o; while (top && top !== root) top = top.parent;
      if (!top) { o.layers.set(0); const g = c.state === 'merged' && groups.get(c.key); if (g) { g.members.delete(o); redo.set(c.key, true); } cands.delete(o); continue; }
      const vis = chainVisible(o, root), s = sig(o), now = performance.now(); if (c.since === undefined) c.since = now; rel.multiplyMatrices(inv, o.matrixWorld);
      if (c.state === 'never') { // animated: drawn on its own. It is given another chance once it has held still for 3s (a fold moves whole views, which must not retire things for good)
        if (c.m === null || s !== c.sig || !same(c.m, rel.elements)) { c.m = rel.elements.slice(); c.sig = s; c.last = now; } else if (now - (c.last || 0) > 3000) { c.state = 'watch'; c.changes = 0; c.stable = 0; c.since = now; c.vis = vis; }
        continue; }
      const moved = c.m === null ? false : (!same(c.m, rel.elements) || s !== c.sig), flipped = c.m !== null && vis !== c.vis, changed = moved || flipped; // a view hiding and showing again (a fold) is not animation: it never counts towards 'never'
      if (c.state === 'merged') { if (changed || (o.layers.mask & 1)) { release.add(o); if (moved) c.moved = true; } continue; }
      if (changed) { c.stable = 0; c.since = now; if (moved && now - (c.last || -1e9) > 800) c.changes = (c.changes || 0) + 1; if (moved) c.last = now; if (c.changes > 6) c.state = 'never'; } else c.stable++;
      c.m = rel.elements.slice(); c.sig = s; c.vis = vis;
      if (frames > warm && c.state === 'watch' && c.stable >= 2 && now - c.since > settle && vis && started) { const k = keyOf(o); (merging.get(k) || merging.set(k, []).get(k)).push(o); }
    }
    if (frames > warm) started = true;
    for (const o of release) { const c = cands.get(o), k = c.key; o.layers.set(0); if (c.moved) { c.moved = false; if (performance.now() - (c.last || -1e9) > 800) c.changes = (c.changes || 0) + 1; c.last = performance.now(); } c.state = c.changes > 6 ? 'never' : 'watch'; c.m = null; c.stable = 0; c.since = performance.now(); const g = groups.get(k); if (g) { g.members.delete(o); redo.set(k, true); } }
    for (const k of redo.keys()) { const g = groups.get(k); build(k, g ? [...g.members] : []); }
    for (const [k, list] of merging) { const g = groups.get(k); build(k, g ? [...g.members, ...list] : list); }
    let n = 0; for (const g of groups.values()) n += g.members.size; MERGED.per[id] = [n, groups.size]; MERGED.n = Object.values(MERGED.per).reduce((a, b) => a + b[0], 0); MERGED.groups = Object.values(MERGED.per).reduce((a, b) => a + b[1], 0);
    // meshes added later (new builds) join the watch list
    if (performance.now() - lastCollect > 500) { lastCollect = performance.now(); collect(); }
  }
  return { update, groups, cands };
}
