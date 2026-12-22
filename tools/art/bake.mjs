// Rebuilds every picture in game/assets from the CC0 models kept in this repo's git history.
// Usage: node tools/art/bake.mjs [sprites|raider|raider_winter|winter|spring|summer|autumn|pine_spring|...|county|all]      (needs Playwright and Python Pillow; dev only)
// 'sprites' is the main sheet; each season is its own map picture, and winter also has its own snowy sheet.
import { execSync } from 'node:child_process'; import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
const SOURCE = '40a352a'; // last commit that held the source models
const root = path.resolve(import.meta.dirname, '../..'), what = process.argv[2] || 'all', SEASONS = ['spring', 'summer', 'autumn', 'winter'];
if (what === 'all') { for (const w of ['sprites', 'raider', 'raider_winter', ...SEASONS, ...SEASONS.map(q => 'pine_' + q), 'county']) execSync(`node "${process.argv[1]}" ${w}`, { stdio: 'inherit' }); process.exit(); }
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
const open = async (season, set = '', map = 'home') => { await p.goto(`http://localhost:${srv.address().port}/?season=${season}&set=${set}&map=${map}`); await p.waitForFunction('window.ready'); };
const save = (n, u) => fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(u.split(',')[1], 'base64'));
const meta = {}, keep = o => { for (const k in o) { save(k, o[k].url); delete o[k].url; meta[k] = o[k]; } };
if (what === 'sprites') { for (const k of ['summer', 'spring', 'autumn']) { await open(k); keep(await p.evaluate('bakeAll(156)')); } keep(await p.evaluate('bakeStamps()')); }
else if (what.startsWith('raider')) { await open(what === 'raider' ? 'summer' : 'winter', 'raider'); keep(await p.evaluate('bakeAll(156)')); }
else if (what === 'county' || what.startsWith('pine_')) {
  const pine = what !== 'county', at = pine ? what.slice(5) : 'summer', load = `(async()=>{const m=await import("/src/models.js");if(!m.MODELS_READY.done)await m.loadModels();return bakeGround(`;
  await open(at, '', pine ? 'pine' : 'county'); save(pine ? '_pine_' + SEASONS.indexOf(at) : '_county', await p.evaluate(`${load}${pine ? 128 : 72},false)})()`));
  if (at === 'summer' && pine) save('_pine_murky', await p.evaluate('bakeGround(64,true)'));
}
else {
  await open(what); if (what === 'winter') keep(await p.evaluate('bakeAll(156)'));
  save('_ground_' + SEASONS.indexOf(what), await p.evaluate(`(async()=>{const m=await import("/src/models.js");if(!m.MODELS_READY.done)await m.loadModels();return bakeGround(128,false)})()`));
  if (what === 'summer') save('_murky', await p.evaluate('bakeGround(64,true)'));
}
if (Object.keys(meta).length) fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta));
await b.close(); srv.close();
execSync(`python3 "${import.meta.dirname}/pack.py" "${out}" "${root}/game/assets" ${/winter|raider/.test(what) ? what : 'sheet'}`, { stdio: 'inherit' });
