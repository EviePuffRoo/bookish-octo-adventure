// P9 M2/M2b: animated Quaternius CC0 characters (Modular Character Outfits - Fantasy: Peasants and Rangers) driven by clips from the
// Universal Animation Library (same skeleton). Each character is one merged skinned mesh plus a head, in two levels of detail
// (tools/pack_lod.mjs): near ~5k triangles, far ~1.5k with a small head. folk.update(dt, camera) steps every live mixer and picks the level.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../lib/three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from '../lib/three/addons/utils/BufferGeometryUtils.js';

const src = {}, clips = {}, heads = {}, mats = {}, bodyLods = {}; let headMat = null, headImg = null, sheets = {}, combos = new Map(); const live = new Set();
const NAMES = ['Male_Peasant', 'Female_Peasant', 'Male_Ranger'];
export const FOLK = { lod0: .028, tris: [0, 0] }; // a character nearer than this (height / distance) is drawn at full detail
export async function loadCharacters() {
  const L = new GLTFLoader(), u = n => new URL(`../assets/models/${n}.glb`, import.meta.url).href;
  const rawTex = async n => { const t = await new THREE.TextureLoader().loadAsync(new URL(`../assets/models/${n}.jpg`, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t; };
  const [an, ...ch] = await Promise.all(['anims', ...NAMES].map(n => L.loadAsync(u(n))));
  for (const a of an.animations) clips[a.name] = a;
  // heads (face, hair, eyes) from the Universal Base Characters, retargeted to the outfit skeleton by tools/pack_heads.py
  const meta = await (await fetch(u('heads').replace('.glb', '.json'))).json(), hb = await (await fetch(u('heads').replace('.glb', '.bin'))).arrayBuffer();
  const lodMeta = await (await fetch(u('lod').replace('.glb', '.json'))).json(), lb = await (await fetch(u('lod').replace('.glb', '.bin'))).arrayBuffer();
  const view = (b, o, T) => new T(b, o.off, o.n), lodIdx = (k, i) => new Uint32Array(lb, lodMeta[k][i][0], lodMeta[k][i][1]);
  for (const [k, v] of Object.entries(meta.variants)) {
    const mk = idx => { const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(view(hb, v.pos, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(view(hb, v.nrm, Float32Array), 3)); g.setAttribute('uv', new THREE.BufferAttribute(view(hb, v.uv, Float32Array), 2));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(view(hb, v.jn, Uint16Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(view(hb, v.wt, Float32Array), 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g; };
    heads[k] = [mk(lodIdx('head:' + k, 0)), mk(lodIdx('head:' + k, 1))];
  }
  const tex = await new THREE.TextureLoader().loadAsync(u('heads').replace('.glb', '.png')); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4;
  headMat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide, roughness: .75 });
  const [rangerFoe, peasantBlue] = await Promise.all([rawTex('Ranger_3'), rawTex('Peasant_3')]);
  headImg = tex.image;
  const sheetOf = img => { const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 1024, 1024); g.drawImage(headImg, 1024, 0, 1024, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, roughness: .8 }); }; // body and head share one sheet: one draw call per villager
  NAMES.forEach((n, i) => {
    const g = ch[i].scene, ms = []; g.traverse(o => { if (o.isSkinnedMesh) ms.push(o); });
    // merge the outfit's pieces into one skinned mesh sharing the skeleton, once per level of detail
    const prep = m => { const q = m.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].includes(k)) q.deleteAttribute(k); q.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(q.attributes.skinIndex.array), 4)); q.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Float32Array.from(q.attributes.skinWeight.array), 4));
      if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
      for (const k of ['position', 'normal', 'uv']) { const at = q.attributes[k]; q.setAttribute(k, new THREE.Float32BufferAttribute(Float32Array.from({ length: at.count * at.itemSize }, (_, j) => at.array[j]), at.itemSize)); } return q; };
    const bases = ms.map(prep), lods = [0, 1].map(l => { const geos = bases.map((q, j) => { const c = q.clone(); c.setIndex(new THREE.BufferAttribute(lodIdx(ms[j].name, l), 1)); const r = c.toNonIndexed(); r.clearGroups(); r.morphTargetsRelative = false; for (const k in r.morphAttributes) delete r.morphAttributes[k]; return r; });
      const mg = mergeGeometries(geos); if (!mg) throw new Error('character merge failed'); return mg; });
    const mat = ms[0].material; mat.vertexColors = false; mat.side = THREE.DoubleSide; mat.normalMap = null; mat.roughness = .85;
    mats[n] = mat;
    if (n === 'Male_Ranger') { mats.foe = mat.clone(); mats.foe.map = rangerFoe; mats.foe.emissive = new THREE.Color(0x6a5426); mats.foe.needsUpdate = true; mats.ally = mat.clone(); mats.ally.emissive = new THREE.Color(0x1f6a2a); mats.ally.needsUpdate = true; }
    else if (n === 'Male_Peasant') { sheets.base = sheetOf(mat.map.image); sheets.blue = sheetOf(peasantBlue.image); }
    const merged = new THREE.SkinnedMesh(lods[0], mat); merged.bind(ms[0].skeleton, ms[0].bindMatrix); bodyLods[n] = lods; // (not in userData: cloning would JSON-copy it)
    ms.forEach(m => m.parent.remove(m)); g.add(merged); merged.frustumCulled = false; merged.castShadow = true; merged.receiveShadow = true;
    src[n] = g;
  });
  FOLK.tris = [bodyLods.Male_Peasant.map(l => l.attributes.position.count / 3), heads.male_a.map(h => h.index.count / 3)];
}
let n = 0;
const _p = new THREE.Vector3(), _s = new THREE.Vector3();
// kind: 'peasant' (alternating man and woman, one in three in blue) or 'ranger'. team: 'ally' (green cloaks, the default) or 'foe' (cream and gold).
// Returns { root, mixer, play(name, speed, fade), once(name, secs), cheer(secs), wave(secs), carry, work }.
export function makeFolk(kind = 'peasant', variant = n++, team = null) {
  const name = kind === 'ranger' ? 'Male_Ranger' : (variant % 2 ? 'Female_Peasant' : 'Male_Peasant');
  const root = cloneSkinned(src[name]), mixer = new THREE.AnimationMixer(root), acts = {};
  const f = { root, mixer, cur: null, speed: 1, work: false, carry: false, until: 0, mood: null, clock: 0, lod: 0, play(clipName, timeScale = 1, fade = .25) {
    const a = acts[clipName] || (acts[clipName] = mixer.clipAction(clips[clipName]));
    if (this.cur !== a) { a.reset().fadeIn(fade).play(); if (this.cur) this.cur.fadeOut(fade); this.cur = a; this.name = clipName; }
    a.timeScale = timeScale; },
    // a clip that takes over for a while (wave, cheer, the lift before a carry): 'Dance_Loop' = cheer, 'Idle_Talking_Loop' = wave, 'PickUp_Table' = pick up
    once(clip, secs) { this.mood = clip; this.until = this.clock + secs; }, cheer(secs = 2) { this.once('Dance_Loop', secs); }, wave(secs = 1.6) { this.once('Idle_Talking_Loop', secs); } };
  const main = root.getObjectByProperty('isSkinnedMesh', true);
  const hv = name === 'Male_Peasant' ? (variant >> 1) % 2 ? 'male_b' : 'male_a' : name === 'Male_Ranger' ? 'male_b' : (variant >> 1) % 2 ? 'female_b' : 'female_a';
  if (kind === 'ranger') main.material = team === 'foe' ? mats.foe : mats.ally;
  f.body = main; f.lods = bodyLods[name]; f.hv = hv; f.outfit = name; f.team = team;
  if (kind !== 'ranger') { main.material = (variant >> 2) % 3 === 2 ? sheets.blue : sheets.base; main.geometry = comboOf(name, hv, 0); } // the ranger's hood covers the head
  f.play('Idle_Loop'); mixer.update(Math.random() * 2); live.add(f); f.last = new THREE.Vector3(); f.t = 0; f.moving = 0;
  return f;
}
// body + head as one geometry (head UVs point into the right half of the shared sheet), cached per outfit, head and level of detail
function comboOf(name, hv, l) { const k = name + hv + l; let g = combos.get(k); if (g) return g;
  const bg = bodyLods[name][l].clone(), hg = heads[hv][l].toNonIndexed(), remap = (geo, f) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) f(uv, i); };
  remap(bg, (uv, i) => uv.setXY(i, uv.getX(i) * .5, uv.getY(i))); remap(hg, (uv, i) => uv.setXY(i, .5 + uv.getX(i) * .5, uv.getY(i) * .5));
  for (const q of [bg, hg]) { q.clearGroups(); }
  g = mergeGeometries([bg, hg]); combos.set(k, g); return g; }
const setLod = (f, l) => { if (f.lod === l) return; f.lod = l; f.body.geometry = f.hv && f.outfit !== 'Male_Ranger' ? comboOf(f.outfit, f.hv, l) : f.lods[l]; f.body.castShadow = l === 0; };
export const folkUpdate = (dt, camera) => {
  if (camera) camera.getWorldPosition(_s);
  for (const f of live) {
    let o = f.root, vis = true; while (o) { if (!o.visible) { vis = false; break; } o = o.parent; } if (!vis || !f.root.parent) { f.last.set(1e9, 0, 0); continue; }
    f.root.getWorldPosition(_p); const d = f.last.x > 1e8 ? 0 : _p.distanceTo(f.last) / Math.max(dt, 1e-3); f.last.copy(_p);
    f.moving += (Math.min(d, 6) - f.moving) * Math.min(1, dt * 8); f.clock += dt;
    if (camera) { const h = 1.8 * f.root.getWorldScale(_p).x, dist = Math.max(.1, _p.set(0, 0, 0).setFromMatrixPosition(f.root.matrixWorld).distanceTo(_s)); setLod(f, h / dist > FOLK.lod0 ? 0 : 1); }
    if (f.mood && f.clock < f.until) f.play(f.mood, 1, .2);
    else { f.mood = null;
      if (f.moving > .08) f.play(f.carry ? 'Walk_Formal_Loop' : 'Walk_Loop', Math.min(1.6, .5 + f.moving * 1.4));
      else f.play(f.carry ? 'Idle_Loop' : f.work ? 'Interact' : 'Idle_Loop', 1); }
    f.mixer.update(dt);
  }
};
export const releaseFolk = f => live.delete(f);
