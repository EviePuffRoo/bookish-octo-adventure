"""Packs baked PNGs into one sprite sheet (sheet.webp + sheet.json) and the map pictures."""
import json, os, sys
from PIL import Image
src, dst, name = sys.argv[1:4]
os.makedirs(dst, exist_ok=True)
for f in sorted(os.listdir(src)):
    if f.startswith('_'):
        im = Image.open(f'{src}/{f}'); murky = 'murky' in f
        if f.startswith('_wall_full'):  # only the corner that changes
            q = 96; im.convert('RGB').crop((6 * q, round(14 * q * .75), 12 * q, round(19 * q * .75))).save(f'{dst}/bay_wall{f[10:-4]}.webp', quality=80, method=6); continue
        (im if murky else im.convert('RGB')).save(f'{dst}/{f[1:-4]}.webp', quality=60 if murky else 66 if 'pine' in f else 74, method=6)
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
    sheet.crop((0, 0, W, y + row)).save(f'{dst}/{name}.webp', quality=80 if 'pine' in name else 74 if name == 'crew' else 84, method=6)
    json.dump(out, open(f'{dst}/{name}.json', 'w'), separators=(',', ':'))
    print(name, W, y + row)
