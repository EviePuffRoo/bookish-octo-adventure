#!/usr/bin/env python3
"""Pack chosen Quaternius CC0 glTF pieces into one .glb per kit (base colour textures only, downscaled).
Usage: python3 -I tools/pack_models.py <kit-glTF-dir> <textures-dir> <out.glb> <max-tex> piece1 piece2 ...
Each piece becomes one named top-level node. Not run by the game; kept so the assets can be rebuilt."""
import json, os, sys, struct, io
from PIL import Image

src, texdir, out, maxtex = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
pieces = sys.argv[5:]
buf = bytearray(); bvs = []; accs = []; meshes = []; nodes = []; mats = []; texs = []; imgs = []
matidx = {}; imgidx = {}; roots = []
def align(): 
    while len(buf) % 4: buf.append(0)
def add_bv(data, target=None):
    align(); off = len(buf); buf.extend(data)
    bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target: bv['target'] = target
    bvs.append(bv); return len(bvs) - 1
def image_for(name):
    if name in imgidx: return imgidx[name]
    p = None
    for cand in (os.path.join(texdir, name), os.path.join(os.path.dirname(src), 'Textures', name), os.path.join(src, name)):
        if os.path.exists(cand): p = cand; break
    if not p: raise SystemExit('missing texture ' + name)
    im = Image.open(p); im.load()
    if max(im.size) > maxtex: s = maxtex / max(im.size); im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    alpha = im.mode == 'RGBA' and im.getchannel('A').getextrema()[0] < 250
    b = io.BytesIO()
    if alpha: im.convert('RGBA').save(b, 'PNG', optimize=True); mime = 'image/png'
    else: im.convert('RGB').save(b, 'JPEG', quality=84); mime = 'image/jpeg'
    bv = add_bv(b.getvalue()); imgs.append({'bufferView': bv, 'mimeType': mime, 'name': name}); texs.append({'sampler': 0, 'source': len(imgs) - 1})
    imgidx[name] = len(texs) - 1; return imgidx[name]
for pc in pieces:
    j = json.load(open(os.path.join(src, pc + '.gltf')))
    data = open(os.path.join(src, j['buffers'][0]['uri']), 'rb').read()
    bvb = len(bvs); acb = len(accs); meb = len(meshes); nob = len(nodes)
    align(); base = len(buf); buf.extend(data)
    for bv in j['bufferViews']:
        n = {k: v for k, v in bv.items() if k != 'buffer'}; n['buffer'] = 0; n['byteOffset'] = base + bv.get('byteOffset', 0); bvs.append(n)
    for a in j['accessors']:
        n = dict(a); n['bufferView'] = a['bufferView'] + bvb; accs.append(n)
    mmap = {}
    for i, m in enumerate(j.get('materials', [])):
        pm = m.get('pbrMetallicRoughness', {}); bc = pm.get('baseColorTexture')
        iname = None
        if bc: iname = j['images'][j['textures'][bc['index']]['source']]['uri']
        k = (iname, str(pm.get('baseColorFactor'))) if iname else (m['name'], None)  # one material per texture
        if k not in matidx:
            o = {'name': m['name'], 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .88}}
            if 'baseColorFactor' in pm: o['pbrMetallicRoughness']['baseColorFactor'] = pm['baseColorFactor']
            if iname: o['pbrMetallicRoughness']['baseColorTexture'] = {'index': image_for(iname)}
            if m.get('alphaMode'): o['alphaMode'] = m['alphaMode']
            if m.get('alphaCutoff') is not None: o['alphaCutoff'] = m['alphaCutoff']
            mats.append(o); matidx[k] = len(mats) - 1
        mmap[i] = matidx[k]
    for m in j['meshes']:
        n = {'name': m.get('name', pc), 'primitives': []}
        for p in m['primitives']:
            q = {'attributes': {k: v + acb for k, v in p['attributes'].items() if k != 'TANGENT'}, 'mode': p.get('mode', 4)}
            if 'indices' in p: q['indices'] = p['indices'] + acb
            if 'material' in p: q['material'] = mmap[p['material']]
            n['primitives'].append(q)
        meshes.append(n)
    for nd in j['nodes']:
        n = {k: v for k, v in nd.items() if k not in ('children', 'mesh', 'skin', 'camera')}
        if 'children' in nd: n['children'] = [c + nob for c in nd['children']]
        if 'mesh' in nd: n['mesh'] = nd['mesh'] + meb
        nodes.append(n)
    nodes.append({'name': pc, 'children': [c + nob for c in j['scenes'][j.get('scene', 0)]['nodes']]}); roots.append(len(nodes) - 1)
align()
g = {'asset': {'version': '2.0', 'generator': 'pack_models.py'}, 'scene': 0, 'scenes': [{'nodes': roots}], 'nodes': nodes, 'meshes': meshes, 'materials': mats,
     'textures': texs, 'images': imgs, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(buf)}]}
js = json.dumps(g, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
with open(out, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf))); f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js); f.write(struct.pack('<II', len(buf), 0x004E4942)); f.write(buf)
print(out, os.path.getsize(out) // 1024, 'KB', len(pieces), 'pieces', len(mats), 'materials')
