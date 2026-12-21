// P9 M2: real CC0 glTF (Quaternius Medieval Village, Stylized Nature, Fantasy Props MegaKits) packed into three .glb files
// (tools/pack_models.py). Kit pieces are cloned by name and baked into merged prefabs: one mesh per material.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from '../lib/three/addons/utils/BufferGeometryUtils.js';

// P9 M2b: every kit piece shares ONE material: the kit textures (village, props, nature) are packed into a single array texture (one
// layer per source texture, 512px) and each vertex carries its layer, so a whole prefab, a hex of grass or a grove is one draw call.
// Windows are a solid layer with a "glow" flag (lit at dusk); wind sways the nature pieces in the vertex shader.
const kitMats = [];
export const setGlassGlow = d => { for (const m of kitMats) m.emissiveIntensity = WINDOW_GLOW.intensity + d * 1.6; };
const KITS = ['village', 'nature', 'props', 'guide'], pieces = {};
export const MODELS_READY = { done: false };
export const WINDOW_GLOW = { color: '#ffd9a0', emissive: '#ff9a3c', intensity: .75 };
export const WIND = { value: 0 };
const LAYER = 512, layerOf = new Map(); let arrayTex = null, glassLayer = 0, depthKit = null;
export async function loadModels() {
  const L = new GLTFLoader();
  const lodMeta = await (await fetch(new URL('../assets/models/kitlod.json', import.meta.url))).json(), lodBin = await (await fetch(new URL('../assets/models/kitlod.bin', import.meta.url))).arrayBuffer();
  await Promise.all(KITS.map(k => L.loadAsync(new URL(`../assets/models/${k}.glb`, import.meta.url).href).then(g => {
    // lighter triangle sets (tools/pack_kitlod.mjs): same vertices, about half the triangles
    g.scene.traverse(o => { if (!o.isMesh || o.geometry.userData.lod) return; const a = g.parser.associations.get(o), m = a && lodMeta[`${k}:${a.meshes}:${a.primitives}`]; if (m) { o.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(lodBin, m[0], m[1]), 1)); o.geometry.userData.lod = 1; } });
    for (const c of g.scene.children) pieces[c.name] = c; })));
  packArray();
  MODELS_READY.done = true;
}
function packArray() {
  const maps = []; let glass = false;
  for (const n in pieces) pieces[n].traverse(o => { if (!o.isMesh) return; const m = o.material; if (/WindowGlass/.test(m.name)) glass = true; else if (m.map && !maps.includes(m.map)) maps.push(m.map); });
  const layers = maps.length + 1, cv = document.createElement('canvas'); cv.width = cv.height = LAYER; const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(layers * LAYER * LAYER * 4);
  g.imageSmoothingQuality = 'high';
  maps.forEach((m, i) => { g.clearRect(0, 0, LAYER, LAYER); g.drawImage(m.image, 0, 0, LAYER, LAYER); data.set(g.getImageData(0, 0, LAYER, LAYER).data, i * LAYER * LAYER * 4); layerOf.set(m, i); });
  glassLayer = maps.length; g.fillStyle = WINDOW_GLOW.color; g.fillRect(0, 0, LAYER, LAYER); data.set(g.getImageData(0, 0, LAYER, LAYER).data, glassLayer * LAYER * LAYER * 4);
  arrayTex = new THREE.DataArrayTexture(data, LAYER, LAYER, layers); arrayTex.colorSpace = THREE.SRGBColorSpace; arrayTex.generateMipmaps = true; arrayTex.minFilter = THREE.LinearMipmapLinearFilter; arrayTex.magFilter = THREE.LinearFilter;
  arrayTex.wrapS = arrayTex.wrapT = THREE.RepeatWrapping; arrayTex.anisotropy = 4; arrayTex.needsUpdate = true;
}
// the shader patch shared by the colour material and its shadow depth material
const dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); dummy.needsUpdate = true;
function patch(sh) {
  sh.uniforms.uArr = { value: arrayTex }; sh.uniforms.uWind = WIND;
  sh.vertexShader = 'attribute float sway;\nattribute float layer;\nattribute float glow;\nvarying float vLayer;\nvarying float vGlow;\nuniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vLayer = layer; vGlow = glow;
      float fl = step(1.5, sway);
      float sw = (1.0 - fl) * sway * clamp(position.y * 2.2, 0.0, 1.0);
      transformed.x += fl * sin(uWind * 3.4 + position.y * 22.0 + position.z * 9.0) * 0.011;
      transformed.z += fl * sin(uWind * 2.7 + position.x * 20.0 + position.y * 16.0) * 0.015;
      transformed.x += (sin(uWind * 1.9 + position.x * 4.0 + position.z * 3.0) * 0.5 + 0.15) * 0.07 * sw;
      transformed.z += cos(uWind * 1.5 + position.z * 4.0) * 0.04 * sw;`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_pars_fragment>', 'uniform sampler2DArray uArr;\nvarying float vLayer;\nvarying float vGlow;')
    .replace('#include <map_fragment>', 'diffuseColor *= texture(uArr, vec3(vMapUv, floor(vLayer + .5)));')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vGlow;');
}
function kitMaterial(color = '#ffffff') {
  const m = new THREE.MeshStandardMaterial({ map: dummy, color, alphaTest: .5, side: THREE.DoubleSide, roughness: .9, metalness: 0, emissive: WINDOW_GLOW.emissive, emissiveIntensity: WINDOW_GLOW.intensity });
  m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'kit'; kitMats.push(m); return m;
}
const kitMain = () => kitMain.m || (kitMain.m = kitMaterial());
function depthMaterial() {
  if (!depthKit) { depthKit = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: dummy, alphaTest: .5 }); depthKit.onBeforeCompile = sh => { patch(sh); }; depthKit.customProgramCacheKey = () => 'kitdepth'; }
  return depthKit;
}
// tinted copies of kit pieces: '@crop' is the kit's tall grass in wheat gold (rows of ripe crop)
const ALIAS = { '@crop': ['Grass_Wispy_Tall', '#f0c860'], '@ore': ['Rock_Medium_2', '#7d6a58'], '@coal': ['Rock_Medium_1', '#4a3f38'], '@wheat': ['Grass_Common_Tall', '#e8c860'] }, tinted = new Map();
const tintMat = hex => { if (!tinted.has(hex)) tinted.set(hex, kitMaterial(hex)); return tinted.get(hex); };
const SWAYS = /^(Grass|Flower|Clover|Fern|Plant)/;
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
      const gl = /WindowGlass/.test(o.material.name), cnt = g.attributes.position.count;
      g.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(cnt).fill(/_Cloth$/.test(name) ? 2 : SWAYS.test(al ? al[0] : name) ? 1 : 0), 1)); // 2 = banner cloth: flutters
      g.setAttribute('layer', new THREE.BufferAttribute(new Float32Array(cnt).fill(gl ? glassLayer : layerOf.get(o.material.map) ?? 0), 1));
      g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(cnt).fill(gl ? 1 : 0), 1));
      if (g.index) g = g.toNonIndexed(); g.applyMatrix4(m4);
      const k = al ? tintMat(al[1]) : kitMain(); if (!byMat.has(k)) byMat.set(k, []); byMat.get(k).push(g);
    });
  }
  for (const [m, gs] of byMat) { const mesh = new THREE.Mesh(mergeGeometries(gs), m); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.customDepthMaterial = depthMaterial(); root.add(mesh); }
  return root;
}
