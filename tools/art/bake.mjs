// Rebuilds every picture in game/assets from the CC0 models kept in this repo's git history.
// Usage: node tools/art/bake.mjs [sprites|guests|span|fits|cave|harbor|bay_ground|bay_spring|bay_autumn|bay_winter|crew|coast_spring|coast_summer|coast_autumn|coast_winter|span_ground|raider|raider_winter|winter|spring|summer|autumn|pine_spring|...|pine_set|pine_set_winter|county|all]      (needs Playwright and Python Pillow; dev only)
// 'sprites' is the main sheet; each season is its own map picture, and winter also has its own snowy sheet.
import { execSync } from 'node:child_process'; import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
const SOURCE = '40a352a'; // last commit that held the source models
const root = path.resolve(import.meta.dirname, '../..'), what = process.argv[2] || 'all', SEASONS = ['spring', 'summer', 'autumn', 'winter'];
if (what === 'all') { for (const w of ['sprites', 'raider', 'raider_winter', 'guests', ...SEASONS, ...SEASONS.map(q => 'pine_' + q), 'pine_set', 'pine_set_winter', 'county', 'span', 'span_ground', 'fits', 'cave', 'harbor', 'bay_ground', 'bay_spring', 'bay_autumn', 'bay_winter', 'crew', ...SEASONS.map(q => 'coast_' + q)]) execSync(`node "${process.argv[1]}" ${w}`, { stdio: 'inherit' }); process.exit(); }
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
p.on('pageerror', e => { console.log('ERR', e.message); process.exit(1); }); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 600)));
p.setDefaultTimeout(600000);
const open = async (season, set = '', map = 'home') => { await p.goto(`http://localhost:${srv.address().port}/?season=${season}&set=${set}&map=${map}`); await p.waitForFunction('window.ready'); };
const save = (n, u) => fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(u.split(',')[1], 'base64'));
const batches = async (season, set, parts) => { for (let i = 0; i < parts; i++) { await open(season, set); keep(await p.evaluate(`bakeAll(156,${i},${parts})`)); if (await p.evaluate('window.lost')) throw new Error('the renderer crashed: use more batches'); } };
const meta = {}, keep = o => { for (const k in o) { save(k, o[k].url); delete o[k].url; meta[k] = o[k]; } };
if (what === 'sprites') { await batches('summer', '', 6); for (const k of ['spring', 'autumn']) await batches(k, '', 1); keep(await p.evaluate('bakeStamps()')); }
else if (what === 'guests' || what === 'span') { await batches('summer', what, 1); }
else if (what === 'fits') { await batches('summer', 'fits', 1); await batches('winter', 'fits', 1); }
else if (what === 'harbor') { await batches('summer', 'bay', 2); }
else if (what.startsWith('bay_')) { const at = what === 'bay_ground' ? 'summer' : what.slice(4), n = at === 'summer' ? '' : '_' + SEASONS.indexOf(at); await open(at); save('_bay' + n, await p.evaluate('bakeCoast(96)')); await open(at); save('_wall_full' + n, await p.evaluate('bakeCoast(96, true)')); }
else if (what === 'crew') { await batches('summer', 'crew', 3); }
else if (what.startsWith('coast_')) { const at = what.slice(6); await open(at); save('_coast_' + SEASONS.indexOf(at), await p.evaluate(`bakeCoast(80, false, 'coast')`)); }
else if (what === 'cave') { await open('summer'); save('_cave', await p.evaluate('bakeCave(128)')); }
else if (what === 'span_ground') { const load = f => `(async()=>{const m=await import("/src/models.js");if(!m.MODELS_READY.done)await m.loadModels();return bakeGround(${f})})()`; await open('summer', '', 'span'); save('_span_ground', await p.evaluate(load('128,false'))); save('_span_murky', await p.evaluate(load('64,true'))); }
else if (what.startsWith('raider')) { await batches(what === 'raider' ? 'summer' : 'winter', 'raider', 2); }
else if (what.startsWith('pine_set')) { await batches(what === 'pine_set' ? 'summer' : 'winter', 'pine', 4); }
else if (what.startsWith('lake_')) { const at = what.slice(5), load = f => `(async()=>{const m=await import("/src/models.js");if(!m.MODELS_READY.done)await m.loadModels();return bakeGround(${f})})()`; await open(at, '', 'home_lake'); save('_lake_' + SEASONS.indexOf(at), await p.evaluate(load('128,false'))); if (at === 'summer') save('_lake_murky', await p.evaluate(load('64,true'))); }
else if (what === 'county' || what.startsWith('pine_')) {
  const pine = what !== 'county', at = pine ? what.slice(5) : 'summer', load = `(async()=>{const m=await import("/src/models.js");if(!m.MODELS_READY.done)await m.loadModels();return bakeGround(`;
  await open(at, '', pine ? 'pine' : 'county'); save(pine ? '_pine_' + SEASONS.indexOf(at) : '_county', await p.evaluate(`${load}${pine ? 128 : 72},false)})()`));
  if (at === 'summer' && pine) save('_pine_murky', await p.evaluate('bakeGround(64,true)'));
}
else {
  if (what === 'winter') await batches(what, '', 5); await open(what);
  save('_ground_' + SEASONS.indexOf(what), await p.evaluate(`(async()=>{const m=await import("/src/models.js");if(!m.MODELS_READY.done)await m.loadModels();return bakeGround(128,false)})()`));
  if (what === 'summer') save('_murky', await p.evaluate('bakeGround(64,true)'));
}
if (Object.keys(meta).length) fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta));
await b.close(); srv.close();
execSync(`python3 "${import.meta.dirname}/pack.py" "${out}" "${root}/game/assets" ${/winter|raider|pine_set|guests|span|fits|harbor|crew/.test(what) ? what.replace('_set', '') : 'sheet'}`, { stdio: 'inherit' });
