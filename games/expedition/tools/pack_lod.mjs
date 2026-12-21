// P9 M2b: decimated index sets for the characters (two levels of detail). The vertices are not touched, only which triangles are drawn,
// so skin weights and UVs stay valid. Output: assets/models/lod.json + lod.bin (Uint32 indices).
// Usage: node tools/pack_lod.mjs   (needs `npm i meshoptimizer` somewhere; set MESHOPT=/path/to/node_modules/meshoptimizer/index.js)
import fs from 'node:fs';
import path from 'node:path';
import { load, acc } from './glbinfo.mjs';
const { MeshoptSimplifier } = await import(process.env.MESHOPT || 'meshoptimizer');
await MeshoptSimplifier.ready;
const M = path.resolve(import.meta.dirname, '../assets/models');
const out = [], meta = {}; let off = 0;
const put = a => { const o = off; out.push(Buffer.from(new Uint32Array(a).buffer)); off += a.length * 4; return [o, a.length]; };
// [fraction of the original triangles kept] per level: level 0 near, level 1 far
const FRAC = { Male_Peasant: [.6, .14], Female_Peasant: [.6, .14], Male_Ranger: [.32, .08], head: [.36, .075] };
function lods(idx, pos, uv, fr) {
  const res = [];
  for (const f of fr) {
    const target = Math.max(36, Math.floor(idx.length * f / 3) * 3);
    const attr = new Float32Array(uv.length); attr.set(uv);
    const [simp] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, 2, [1, 1], null, target, 0.2, ['LockBorder']);
    res.push(put(simp));
  }
  return res;
}
let before = 0, after = [0, 0];
for (const n of ['Male_Peasant', 'Female_Peasant', 'Male_Ranger']) {
  const g = load(path.join(M, n + '.glb'));
  for (const nd of g.j.nodes) if (nd.mesh != null) for (const p of g.j.meshes[nd.mesh].primitives) {
    const idx = Uint32Array.from(acc(g, p.indices)), pos = acc(g, p.attributes.POSITION), uv = acc(g, p.attributes.TEXCOORD_0);
    const r = lods(idx, pos, uv, FRAC[n]); meta[nd.name] = r; before += idx.length / 3; r.forEach((x, i) => after[i] += x[1] / 3);
  }
}
const h = JSON.parse(fs.readFileSync(path.join(M, 'heads.json'))), hb = fs.readFileSync(path.join(M, 'heads.bin'));
for (const [k, v] of Object.entries(h.variants)) {
  const idx = Uint32Array.from(new Uint32Array(hb.buffer.slice(hb.byteOffset + v.idx.off, hb.byteOffset + v.idx.off + v.idx.n * 4))), pos = new Float32Array(hb.buffer.slice(hb.byteOffset + v.pos.off, hb.byteOffset + v.pos.off + v.pos.n * 4)), uv = new Float32Array(hb.buffer.slice(hb.byteOffset + v.uv.off, hb.byteOffset + v.uv.off + v.uv.n * 4));
  const r = lods(idx, pos, uv, FRAC.head); meta['head:' + k] = r; before += idx.length / 3; r.forEach((x, i) => after[i] += x[1] / 3);
}
fs.writeFileSync(path.join(M, 'lod.bin'), Buffer.concat(out)); fs.writeFileSync(path.join(M, 'lod.json'), JSON.stringify(meta));
console.log('triangles before', before, 'after lod0', after[0], 'lod1', after[1], 'bytes', off);
