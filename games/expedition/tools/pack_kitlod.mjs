// P9 M2b: lighter index sets for the kit pieces (the kits ship 8-13k-triangle buildings; the phone budget is far lower).
// Vertices are untouched, only the triangles drawn change. Output: assets/models/kitlod.json + kitlod.bin, keyed "kit:mesh:primitive".
// Usage: MESHOPT=/path/to/meshoptimizer/index.js node tools/pack_kitlod.mjs
import fs from 'node:fs';
import path from 'node:path';
import { load, acc } from './glbinfo.mjs';
const { MeshoptSimplifier } = await import(process.env.MESHOPT || 'meshoptimizer');
await MeshoptSimplifier.ready;
const M = path.resolve(import.meta.dirname, '../assets/models'), out = [], meta = {}; let off = 0, before = 0, after = 0;
for (const kit of ['village', 'props', 'nature']) {
  const g = load(path.join(M, kit + '.glb'));
  g.j.meshes.forEach((m, mi) => m.primitives.forEach((p, pi) => {
    const idx = Uint32Array.from(acc(g, p.indices)), tris = idx.length / 3; before += tris;
    if (tris < 160) { after += tris; return; }
    const frac = tris > 4000 ? .22 : tris > 1500 ? .32 : tris > 600 ? .45 : .6;
    const pos = acc(g, p.attributes.POSITION), nrm = acc(g, p.attributes.NORMAL), uv = acc(g, p.attributes.TEXCOORD_0 || p.attributes.NORMAL);
    const n = pos.length / 3, at = new Float32Array(n * 5); for (let i = 0; i < n; i++) { at.set(nrm.subarray(i * 3, i * 3 + 3), i * 5); if (p.attributes.TEXCOORD_0) at.set(uv.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
    const [s] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, at, 5, [.6, .6, .6, .4, .4], null, Math.max(36, Math.floor(tris * frac) * 3), 0.06, ['LockBorder']);
    after += s.length / 3; const o = off; out.push(Buffer.from(s.buffer, s.byteOffset, s.byteLength)); off += s.byteLength; meta[`${kit}:${mi}:${pi}`] = [o, s.length];
  }));
}
fs.writeFileSync(path.join(M, 'kitlod.bin'), Buffer.concat(out)); fs.writeFileSync(path.join(M, 'kitlod.json'), JSON.stringify(meta));
console.log('kit pieces: triangles', before, '->', after, ' bytes', off);
