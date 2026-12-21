// P9 M2: real CC0 glTF (Quaternius Medieval Village, Stylized Nature, Fantasy Props MegaKits) packed into three .glb files
// (tools/pack_models.py). Kit pieces are cloned by name and baked into merged prefabs: one mesh per material.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from '../lib/three/addons/utils/BufferGeometryUtils.js';

const glass = [];
export const setGlassGlow = d => { for (const m of glass) m.emissiveIntensity = WINDOW_GLOW.intensity + d * 1.6; };
const KITS = ['village', 'nature', 'props'], pieces = {}, mats = new Map();
export const MODELS_READY = { done: false };
// glass becomes a warm lit window (emissive, opaque, no post-processing); everything else keeps its painted texture
export const WINDOW_GLOW = { color: '#ffd9a0', emissive: '#ff9a3c', intensity: .75 };
function fixMat(m) {
  if (mats.has(m)) return mats.get(m);
  let n = m;
  if (/WindowGlass/.test(m.name)) { n = new THREE.MeshStandardMaterial({ color: WINDOW_GLOW.color, emissive: WINDOW_GLOW.emissive, emissiveIntensity: WINDOW_GLOW.intensity, roughness: .4 }); n.userData.glass = true; glass.push(n); }
  else { n.side = n.alphaTest > 0 ? THREE.DoubleSide : THREE.FrontSide; n.roughness = .9; n.metalness = 0; n.normalMap = null; n.vertexColors = false; }
  mats.set(m, n); return n;
}
export async function loadModels() {
  const L = new GLTFLoader();
  await Promise.all(KITS.map(k => L.loadAsync(new URL(`../assets/models/${k}.glb`, import.meta.url).href).then(g => {
    g.scene.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(fixMat) : fixMat(o.material); });
    for (const c of g.scene.children) pieces[c.name] = c;
  })));
  atlasDressing();
  MODELS_READY.done = true;
}
// tinted copies of kit pieces: '@crop' is the kit's tall grass in wheat gold (rows of ripe crop)
const ALIAS = { '@crop': ['Grass_Wispy_Tall', '#f0c860'] }, tinted = new Map();
const tintMat = (m, hex) => { const k = m.uuid + hex; if (!tinted.has(k)) { const n = m.clone(); n.color.set(hex); tinted.set(k, n); } return tinted.get(k); };

// ---- nature dressing: grass, flowers, plants, mushrooms and rocks share ONE atlas material, so a hex's dressing is one draw call ----
export const WIND = { value: 0 };
const DRESS = /^(Grass|Flower|Clover|Fern|Plant|Mushroom|Pebble|Rock_|RockPath)/, SWAYS = /^(Grass|Flower|Clover|Fern|Plant)/;
let atlasMat = null;
function atlasDressing() {
  const maps = []; // distinct source textures
  const dress = Object.keys(pieces).filter(n => DRESS.test(n));
  for (const n of dress) pieces[n].traverse(o => { if (o.isMesh && o.material.map && !maps.includes(o.material.map)) maps.push(o.material.map); });
  const C = 512, cols = 3, rows = Math.ceil(maps.length / cols), cv = document.createElement('canvas'); cv.width = C * cols; cv.height = C * rows;
  const g = cv.getContext('2d');
  maps.forEach((m, i) => g.drawImage(m.image, (i % cols) * C, Math.floor(i / cols) * C, C, C));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4;
  atlasMat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide, roughness: .9, metalness: 0 });
  atlasMat.onBeforeCompile = sh => {
    sh.uniforms.uWind = WIND;
    sh.vertexShader = 'attribute float sway;\nuniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float sw = sway * clamp(position.y * 2.2, 0.0, 1.0);
      transformed.x += (sin(uWind * 1.9 + position.x * 4.0 + position.z * 3.0) * 0.5 + 0.15) * 0.07 * sw;
      transformed.z += cos(uWind * 1.5 + position.z * 4.0) * 0.04 * sw;`);
  };
  for (const n of dress) pieces[n].traverse(o => {
    if (!o.isMesh) return; const i = maps.indexOf(o.material.map), cx = i % cols, cy = Math.floor(i / cols), uv = o.geometry.attributes.uv;
    if (o.userData.atlased) return; o.userData.atlased = true;
    if (i >= 0) for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + uv.getX(k)) / cols, (cy + uv.getY(k)) / rows);
    o.material = atlasMat;
  });
}
export const has = n => !!pieces[n];
export const piece = n => { if (!pieces[n]) throw new Error('model ' + n); return pieces[n].clone(true); };

// a part is [name, x, y, z, ry = 0, scale = 1, rx = 0, rz = 0]; bake() returns a Group of merged meshes (one per material)
export function bake(parts, shadow = true) {
  const byMat = new Map(), root = new THREE.Group(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [name, x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0] of parts) {
    const al = ALIAS[name], p = pieces[al ? al[0] : name]; if (!p) throw new Error('model ' + name + ' in ' + JSON.stringify(parts.slice(0, 40)).slice(0, 300));
    e.set(rx, ry, rz); q.setFromEuler(e); const sv = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    const base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, sv);
    p.updateWorldMatrix(true, true);
    p.traverse(o => {
      if (!o.isMesh) return;
      m4.copy(base).multiply(p.matrixWorld.clone().invert().multiply(o.matrixWorld));
      let g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(SWAYS.test(al ? al[0] : name) ? 1 : 0), 1));
      if (g.index) g = g.toNonIndexed(); g.applyMatrix4(m4);
      const k = al ? tintMat(o.material, al[1]) : o.material; if (!byMat.has(k)) byMat.set(k, []); byMat.get(k).push(g);
    });
  }
  for (const [m, gs] of byMat) { const mesh = new THREE.Mesh(mergeGeometries(gs), m); mesh.castShadow = shadow; mesh.receiveShadow = true; root.add(mesh); }
  return root;
}
export const materialOf = name => { for (const m of mats.values()) if (m.name === name) return m; return null; };
