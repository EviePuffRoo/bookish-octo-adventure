#!/usr/bin/env python3
"""Heads and hands for the Peasant/Ranger outfits (Universal Base Characters, CC0): keeps only the head, neck and hand triangles of the base body,
plus eyes, eyebrows and a hairstyle, retargets them to the outfit skeleton's bind pose and packs one atlas. Output: heads.json, heads.bin, heads.png.
Usage: python3 -I tools/pack_heads.py <ubc-dir> <outfits-dir> <out-dir>"""
import json, os, sys, io
import numpy as np
from PIL import Image
ubc, od, out = sys.argv[1:4]
B = os.path.join(ubc, 'Base Characters/Godot - UE/'); T = os.path.join(ubc, 'Base Characters/Textures/'); H = os.path.join(ubc, 'Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/')
def load(path):
    j = json.load(open(path)); return j, open(os.path.join(os.path.dirname(path), j['buffers'][0]['uri']), 'rb').read()
def acc(j, b, i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; ct = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    return np.frombuffer(b, dtype=ct, count=a['count'] * n, offset=bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n)
def skin(j, b):
    s = j['skins'][0]; names = [j['nodes'][k]['name'] for k in s['joints']]; ib = acc(j, b, s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); return names, ib
oj, ob = load(os.path.join(od, 'Male_Peasant.gltf')); onames, oib = skin(oj, ob)
fj, fb = load(os.path.join(od, 'Female_Peasant.gltf')); fnames, fib = skin(fj, fb)
KEEP = ('head', 'neck')
def prims(path, only_skin_filter=None):
    j, b = load(path); names, ib = skin(j, b); res = []
    for m in j['meshes']:
        for p in m['primitives']:
            at = p['attributes']; res.append(dict(mesh=m['name'], mat=j['materials'][p['material']]['name'], pos=acc(j, b, at['POSITION']).astype(np.float64), nrm=acc(j, b, at['NORMAL']).astype(np.float64), uv=acc(j, b, at['TEXCOORD_0']).astype(np.float64),
                jn=acc(j, b, at['JOINTS_0']).astype(np.int64), wt=acc(j, b, at['WEIGHTS_0']).astype(np.float64), idx=acc(j, b, p['indices']).astype(np.int64).reshape(-1, 3)))
    return names, ib, res
def retarget(r, names, ib, oib_, onames_):
    assert names == onames_
    M = np.einsum('jab,jbc->jac', np.linalg.inv(oib_), ib)  # per joint: base bone-local -> outfit world at rest
    v = np.concatenate([r['pos'], np.ones((len(r['pos']), 1))], 1); n = np.concatenate([r['nrm'], np.zeros((len(r['nrm']), 1))], 1)
    P = np.zeros_like(v); N = np.zeros_like(n)
    for k in range(4):
        w = r['wt'][:, k:k + 1]; m = M[r['jn'][:, k]]; P += w * np.einsum('nab,nb->na', m, v); N += w * np.einsum('nab,nb->na', m, n)
    N = N[:, :3]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); return P[:, :3], N
TINT = {'hair1': (105, 68, 38), 'hair2': (135, 82, 42)}  # the hair maps are grey: tint to warm brown and auburn
def cell(path, size=512, tint=None):
    im = Image.open(path).convert('RGBA').resize((size, size), Image.LANCZOS)
    if tint:
        r, g, b, a = im.split(); im = Image.merge('RGBA', [r.point(lambda v: v * tint[0] // 255 * 2 if v * tint[0] // 255 * 2 < 255 else 255), g.point(lambda v: min(255, v * tint[1] // 255 * 2)), b.point(lambda v: min(255, v * tint[2] // 255 * 2)), a])
    return im
CELLS = ['skinM_dark', 'skinM_light', 'skinF_dark', 'skinF_light', 'eyes', 'hair1', 'hair2']; COLS = 4
imgs = {'skinM_dark': T + 'T_Superhero_Male_Dark.png', 'skinM_light': T + 'T_Superhero_Male_Ligh.png', 'skinF_dark': T + 'T_Superhero_Female_Dark_BaseColor.png', 'skinF_light': T + 'T_Superhero_Female_Light_BaseColor.png', 'eyes': T + 'T_Eye_Brown.png', 'hair1': T + 'T_Hair_1_BaseColor.png', 'hair2': T + 'T_Hair_2_BaseColor.png'}
atlas = Image.new('RGBA', (512 * COLS, 512 * 2), (0, 0, 0, 0))
for i, k in enumerate(CELLS): atlas.paste(cell(imgs[k], 512, TINT.get(k)), ((i % COLS) * 512, (i // COLS) * 512))
atlas.save(os.path.join(out, 'heads.png'), optimize=True)
def cellof(k): i = CELLS.index(k); return i % COLS, i // COLS
binb = bytearray(); meta = {'cols': COLS, 'rows': 2, 'variants': {}}
def put(arr, dt):
    a = np.ascontiguousarray(arr.astype(dt)); off = len(binb); binb.extend(a.tobytes()); return {'off': off, 'n': int(a.size)}
def build(name, base_file, onames_, oib_, skin_cell, hair_file, hair_cell):
    names, ib, rs = prims(B + base_file); parts = []
    for r in rs:
        if r['mat'] == 'MI_Eyes': cl = 'eyes'
        elif r['mat'].startswith('MI_Hair'): cl = hair_cell if 'Hair' in r['mat'] else skin_cell; cl = hair_cell
        else: cl = skin_cell
        if cl == skin_cell and r['mat'].startswith('MI_Superhero'):
            dom = r['jn'][np.arange(len(r['jn'])), np.argmax(r['wt'], 1)]; ok = np.array([any(s in names[d].lower() for s in KEEP) for d in dom]); r['idx'] = r['idx'][ok[r['idx']].all(1)]
        parts.append((r, cl, names, ib)); print('  ', name, r['mesh'], r['mat'], len(r['idx']))
    hn, hib, hrs = prims(H + hair_file)
    for r in hrs: parts.append((r, hair_cell, hn, hib)); print('  hair', hair_file, len(r['idx']))
    P = []; N = []; U = []; J = []; W = []; I = []; base = 0
    for r, cl, nm, ibm in parts:
        used = np.unique(r['idx']); remap = -np.ones(len(r['pos']), np.int64); remap[used] = np.arange(len(used))
        sub = {k: (v[used] if k != 'idx' and k != 'mesh' and k != 'mat' else v) for k, v in r.items()}
        p, n = retarget(sub, nm, ibm, oib_, onames_); cx, cy = cellof(cl)
        uv = sub['uv'].copy(); uv[:, 0] = (cx + np.clip(uv[:, 0], 0, 1)) / COLS; uv[:, 1] = (cy + np.clip(uv[:, 1], 0, 1)) / 2
        P.append(p); N.append(n); U.append(uv); J.append(sub['jn']); W.append(sub['wt']); I.append(remap[r['idx']].reshape(-1) + base); base += len(used)
    v = {'pos': put(np.concatenate(P), '<f4'), 'nrm': put(np.concatenate(N), '<f4'), 'uv': put(np.concatenate(U), '<f4'), 'jn': put(np.concatenate(J), '<u2'), 'wt': put(np.concatenate(W), '<f4'), 'idx': put(np.concatenate(I), '<u4')}
    meta['variants'][name] = v; print(name, base, 'verts', len(np.concatenate(I)) // 3, 'tris')
build('male_a', 'Superhero_Male_FullBody.gltf', onames, oib, 'skinM_dark', 'Hair_SimpleParted.gltf', 'hair1')
build('male_b', 'Superhero_Male_FullBody.gltf', onames, oib, 'skinM_light', 'Hair_Buzzed.gltf', 'hair1')
build('female_a', 'Superhero_Female_FullBody.gltf', fnames, fib, 'skinF_light', 'Hair_Long.gltf', 'hair2')
build('female_b', 'Superhero_Female_FullBody.gltf', fnames, fib, 'skinF_dark', 'Hair_Buns.gltf', 'hair2')
json.dump(meta, open(os.path.join(out, 'heads.json'), 'w')); open(os.path.join(out, 'heads.bin'), 'wb').write(binb)
print(len(binb) // 1024, 'KB bin', os.path.getsize(os.path.join(out, 'heads.png')) // 1024, 'KB png')
