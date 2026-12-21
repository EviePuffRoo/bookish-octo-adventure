#!/usr/bin/env python3
"""Pack Quaternius CC0 characters: outfits (Modular Character Outfits - Fantasy) with the base-colour texture only (1024 JPG),
and the Universal Animation Library reduced to the clips the game uses (animation-only .glb).
Usage: python3 -I tools/pack_chars.py <outfits-dir> <ual.glb> <out-dir>"""
import json, os, sys, struct, io
from PIL import Image
od, ual, out = sys.argv[1:4]

def write_glb(path, j, binb):
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(binb) % 4: binb += b'\0'
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb))); f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js); f.write(struct.pack('<II', len(binb), 0x004E4942)); f.write(binb)
    print(path, os.path.getsize(path) // 1024, 'KB')

for name, tex in [('Male_Peasant', 'T_Peasant_BaseColor.png'), ('Female_Peasant', 'T_Peasant_BaseColor.png'), ('Male_Ranger', 'T_Ranger_BaseColor.png')]:
    j = json.load(open(os.path.join(od, name + '.gltf'))); b = bytearray(open(os.path.join(od, j['buffers'][0]['uri']), 'rb').read())
    while len(b) % 4: b.append(0)
    im = Image.open(os.path.join(od, tex)).convert('RGB'); im = im.resize((1024, 1024), Image.LANCZOS); bio = io.BytesIO(); im.save(bio, 'JPEG', quality=85)
    off = len(b); b.extend(bio.getvalue()); j['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': len(bio.getvalue())})
    j['images'] = [{'bufferView': len(j['bufferViews']) - 1, 'mimeType': 'image/jpeg', 'name': tex}]; j['textures'] = [{'sampler': 0, 'source': 0}]
    if not j.get('samplers'): j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
    for m in j['materials']:
        m.pop('normalTexture', None); m.pop('occlusionTexture', None); m['pbrMetallicRoughness'] = {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .85}; m['doubleSided'] = True
    for p in j['meshes']:
        for q in p['primitives']: q['attributes'] = {k: v for k, v in q['attributes'].items() if k != 'TANGENT'}
    j['buffers'] = [{'byteLength': len(b)}]; j.pop('animations', None)
    write_glb(os.path.join(out, name + '.glb'), j, bytes(b))

# animations only
f = open(ual, 'rb').read(); l = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + l]); bin0 = f[20 + l + 8:]
KEEP = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Interact', 'Dance_Loop', 'Idle_Talking_Loop', 'PickUp_Table', 'Sword_Idle', 'Sword_Attack', 'Hit_Chest', 'Death01', 'Push_Loop', 'Walk_Formal_Loop']
anims = [a for a in j['animations'] if a['name'] in KEEP]; accs = []; accmap = {}; nb = bytearray(); bvs = []
def acc(i):
    if i in accmap: return accmap[i]
    a = dict(j['accessors'][i]); bv = j['bufferViews'][a['bufferView']]; data = bin0[bv.get('byteOffset', 0) + a.get('byteOffset', 0): bv.get('byteOffset', 0) + a.get('byteOffset', 0) + bv['byteLength'] if False else bv.get('byteOffset', 0) + a.get('byteOffset', 0) + a['count'] * {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']] * 4]
    while len(nb) % 4: nb.append(0)
    bvs.append({'buffer': 0, 'byteOffset': len(nb), 'byteLength': len(data)}); nb.extend(data); a['bufferView'] = len(bvs) - 1; a.pop('byteOffset', None); accs.append(a); accmap[i] = len(accs) - 1; return accmap[i]
for an in anims:
    for s in an['samplers']: s['input'] = acc(s['input']); s['output'] = acc(s['output'])
nodes = [{k: v for k, v in n.items() if k not in ('mesh', 'skin')} for n in j['nodes']]
g = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': j['scenes'], 'nodes': nodes, 'animations': anims, 'accessors': accs, 'bufferViews': bvs, 'buffers': [{'byteLength': len(nb)}]}
write_glb(os.path.join(out, 'anims.glb'), g, bytes(nb))

# colour variants of the outfit texture (same UVs): Ranger_3 is the cream-and-gold caravan guard, Peasant_3 the blue-and-cream villager (1024 JPG)
tx = os.path.join(od, '../../../Textures')
for src, dst in [('Ranger/T_Ranger_3_BaseColor.png', 'Ranger_3.jpg'), ('Peasant/T_Peasant_3_BaseColor.png', 'Peasant_3.jpg')]:
    Image.open(os.path.join(tx, src)).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(os.path.join(out, dst), 'JPEG', quality=85)
