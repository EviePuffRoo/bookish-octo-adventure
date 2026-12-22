"""Packs baked PNGs into one sprite sheet (sheet.webp + sheet.json) and the map pictures."""
import json, os, sys
from PIL import Image
src, dst = sys.argv[1:3]
os.makedirs(dst, exist_ok=True)
for a, b, q in (('_ground', 'ground', 78), ('_murky', 'murky', 60)):
    f = f'{src}/{a}.png'
    if os.path.exists(f):
        im = Image.open(f); (im.convert('RGB') if a == '_ground' else im).save(f'{dst}/{b}.webp', quality=q, method=6)
if os.path.exists(f'{src}/meta.json'):
    items = []
    for k, m in json.load(open(f'{src}/meta.json')).items():
        im = Image.open(f'{src}/{k}.png').convert('RGBA')
        s = 96 / max(im.size) if m.get('icon') else 1 if k in ('dirt', 'glow', 'puff') else .5
        im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
        items.append((k, im, m['ax'] * s, m['ay'] * s))
    items.sort(key=lambda i: -i[1].height)
    W, x, y, row, out = 1400, 0, 0, 0, {}
    sheet = Image.new('RGBA', (W, 4096))
    for k, im, ax, ay in items:
        if x + im.width + 2 > W: x, y, row = 0, y + row + 2, 0
        sheet.paste(im, (x, y)); out[k] = [x, y, im.width, im.height, round(ax, 1), round(ay, 1)]
        x += im.width + 2; row = max(row, im.height)
    sheet.crop((0, 0, W, y + row)).save(f'{dst}/sheet.webp', quality=88, method=6)
    json.dump(out, open(f'{dst}/sheet.json', 'w'), separators=(',', ':'))
    print('sheet', W, y + row)
print({f: os.path.getsize(f'{dst}/{f}') // 1024 for f in os.listdir(dst) if os.path.isfile(f'{dst}/{f}')}, 'KB')
