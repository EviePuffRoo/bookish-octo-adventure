// Rebuilds every picture in game/assets from the CC0 models kept in this repo's git history.
// Usage: node tools/art/bake.mjs [sprites|ground|all]      (needs Playwright and Python Pillow; dev only)
import { execSync } from 'node:child_process'; import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
const SOURCE = '40a352a'; // last commit that held the source models
const root = path.resolve(import.meta.dirname, '../..'), what = process.argv[2] || 'all';
const tmp = path.join(os.tmpdir(), 'rivertown-art'), src = path.join(tmp, 'src', 'games/expedition'), out = path.join(tmp, 'out-' + what); // 'sprites' and 'ground' can run side by side
if (!fs.existsSync(src)) { fs.mkdirSync(path.join(tmp, 'src'), { recursive: true }); execSync(`git -C "${root}" archive ${SOURCE} games/expedition | tar -x -C "${tmp}/src"`); }
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const mime = { '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end('<script type="importmap">{"imports":{"three":"/lib/three/three.module.js"}}</script><script type="module" src="/bake-page.js"></script>'); }
  const f = u === '/bake-page.js' ? path.join(import.meta.dirname, 'bake-page.js') : u.startsWith('/game/') ? path.join(root, 'game/src', u.slice(6)) : path.join(src, u);
  fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); r.end(b); });
}).listen(0);
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 600)));
p.setDefaultTimeout(600000);
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.ready');
const save = (n, u) => fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(u.split(',')[1], 'base64'));
if (what !== 'ground') { const s = { ...await p.evaluate('bakeAll(156)'), ...await p.evaluate('bakeStamps()') }, meta = {}; for (const k in s) { save(k, s[k].url); delete s[k].url; meta[k] = s[k]; } fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta)); console.log(Object.keys(s).length, 'sprites'); }
if (what !== 'sprites') for (const k of [false, true]) save(k ? '_murky' : '_ground', await p.evaluate(`(async()=>{${k ? '' : 'const m=await import("/src/models.js");if(!m.MODELS_READY.done)await m.loadModels();'}return bakeGround(${k ? 64 : 128},${k})})()`));
await b.close(); srv.close();
execSync(`python3 "${import.meta.dirname}/pack.py" "${out}" "${root}/game/assets"`, { stdio: 'inherit' });
