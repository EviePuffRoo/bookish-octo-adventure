// P9 M2: animated Quaternius CC0 characters (Modular Character Outfits - Fantasy: Peasants and Rangers) driven by clips from the
// Universal Animation Library (same skeleton). Each character is one merged skinned mesh (one draw call). folk.update(dt) steps every live mixer.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../lib/three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from '../lib/three/addons/utils/BufferGeometryUtils.js';

const src = {}, clips = {}, heads = {}; let headMat = null; const live = new Set();
export async function loadCharacters() {
  const L = new GLTFLoader(), u = n => new URL(`../assets/models/${n}.glb`, import.meta.url).href;
  const [an, ...ch] = await Promise.all(['anims', 'Male_Peasant', 'Female_Peasant', 'Male_Ranger'].map(n => L.loadAsync(u(n))));
  for (const a of an.animations) clips[a.name] = a;
  // heads (face, hair, eyes) from the Universal Base Characters, retargeted to the outfit skeleton by tools/pack_heads.py
  const meta = await (await fetch(u('heads').replace('.glb', '.json'))).json(), bin = await (await fetch(u('heads').replace('.glb', '.bin'))).arrayBuffer();
  const view = (o, T) => new T(bin, o.off, o.n);
  for (const [k, v] of Object.entries(meta.variants)) { const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(view(v.pos, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(view(v.nrm, Float32Array), 3)); g.setAttribute('uv', new THREE.BufferAttribute(view(v.uv, Float32Array), 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(view(v.jn, Uint16Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(view(v.wt, Float32Array), 4)); g.setIndex(new THREE.BufferAttribute(view(v.idx, Uint32Array), 1)); heads[k] = g; }
  const tex = await new THREE.TextureLoader().loadAsync(u('heads').replace('.glb', '.png')); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4;
  headMat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide, roughness: .75 });
  ['Male_Peasant', 'Female_Peasant', 'Male_Ranger'].forEach((n, i) => {
    const g = ch[i].scene, ms = []; g.traverse(o => { if (o.isSkinnedMesh) ms.push(o); });
    // merge the outfit's pieces into one skinned mesh sharing the skeleton
    const geos = ms.map(m => { const q = m.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].includes(k)) q.deleteAttribute(k); q.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(q.attributes.skinIndex.array), 4)); q.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Float32Array.from(q.attributes.skinWeight.array), 4));
      if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
      for (const k of ['position', 'normal', 'uv']) { const at = q.attributes[k]; q.setAttribute(k, new THREE.Float32BufferAttribute(Float32Array.from({ length: at.count * at.itemSize }, (_, i) => at.array[i]), at.itemSize)); }
      const r = q.index ? q.toNonIndexed() : q; r.clearGroups(); r.morphTargetsRelative = false; for (const k in r.morphAttributes) delete r.morphAttributes[k]; return r; });
    const mat = ms[0].material; mat.vertexColors = false; mat.side = THREE.DoubleSide; mat.normalMap = null; mat.roughness = .85;
    const mg = mergeGeometries(geos); if (!mg) throw new Error('character merge failed: ' + geos.map(q => Object.entries(q.attributes).map(([k, a]) => k + a.array.constructor.name + a.itemSize + a.normalized).join('/') + (q.index ? 'i' : '')).join(' | '));
    const merged = new THREE.SkinnedMesh(mg, mat); merged.bind(ms[0].skeleton, ms[0].bindMatrix);
    ms.forEach(m => m.parent.remove(m)); const sk = ms[0].skeleton.bones[0]; g.add(merged); merged.frustumCulled = false; merged.castShadow = true; merged.receiveShadow = true;
    src[n] = g;
  });
}
let n = 0;
// kind: 'peasant' (alternating man and woman) or 'ranger'. Returns { root, mixer, play(name, speed) }.
const tints = new Map();
export function makeFolk(kind = 'peasant', variant = n++, tint = null) {
  const name = kind === 'ranger' ? 'Male_Ranger' : (variant % 2 ? 'Female_Peasant' : 'Male_Peasant');
  const root = cloneSkinned(src[name]), mixer = new THREE.AnimationMixer(root), acts = {};
  const f = { root, mixer, cur: null, speed: 1, work: false, play(clipName, timeScale = 1, fade = .25) {
    const a = acts[clipName] || (acts[clipName] = mixer.clipAction(clips[clipName]));
    if (this.cur !== a) { a.reset().fadeIn(fade).play(); if (this.cur) this.cur.fadeOut(fade); this.cur = a; this.name = clipName; }
    a.timeScale = timeScale; } };
  const main = root.getObjectByProperty('isSkinnedMesh', true), hv = name === 'Male_Peasant' ? (variant >> 1) % 2 ? 'male_b' : 'male_a' : name === 'Male_Ranger' ? 'male_b' : (variant >> 1) % 2 ? 'female_b' : 'female_a';
  if (tint) { if (!tints.has(tint)) tints.set(tint, main.material.clone()); tints.get(tint).color.set(tint); main.material = tints.get(tint); }
  if (kind === 'ranger') { f.play('Idle_Loop'); mixer.update(Math.random() * 2); live.add(f); f.last = new THREE.Vector3(); f.t = 0; f.moving = 0; return f; } // the hood covers the head
  const hd = new THREE.SkinnedMesh(heads[hv], headMat); hd.bind(main.skeleton, main.bindMatrix); hd.frustumCulled = false; hd.castShadow = true; main.parent.add(hd);
  f.play('Idle_Loop'); mixer.update(Math.random() * 2); live.add(f); f.last = new THREE.Vector3(); f.t = 0; f.moving = 0;
  return f;
}
export const folkUpdate = (dt) => {
  const p = new THREE.Vector3();
  for (const f of live) {
    let o = f.root, vis = true; while (o) { if (!o.visible) { vis = false; break; } o = o.parent; } if (!vis || !f.root.parent) { f.last.set(1e9, 0, 0); continue; }
    f.root.getWorldPosition(p); const d = f.last.x > 1e8 ? 0 : p.distanceTo(f.last) / Math.max(dt, 1e-3); f.last.copy(p);
    f.moving += (Math.min(d, 6) - f.moving) * Math.min(1, dt * 8);
    const sc = f.root.getWorldScale(new THREE.Vector3()).x || 1, v = f.moving / sc; // speed in model units
    if (f.override) f.play(f.override, 1); else if (f.moving > .08) f.play(f.work ? 'Walk_Loop' : 'Walk_Loop', Math.min(1.6, .5 + f.moving * 1.4)); else f.play(f.work ? 'Interact' : 'Idle_Loop', 1);
    f.mixer.update(dt);
  }
};
export const releaseFolk = f => live.delete(f);
