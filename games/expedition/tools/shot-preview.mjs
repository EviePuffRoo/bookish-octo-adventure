// node tools/shot-preview.mjs "p=Wall_Plaster_Straight,..&m=iso" out.png
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path';
import { start } from '../../../studio/serve.mjs';
const server = await start(path.resolve(import.meta.dirname, '..'));
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CERR', m.text()));
await p.goto(`http://localhost:${server.address().port}/tools/preview.html?` + process.argv[2]); await p.waitForFunction('window.done', null, { timeout: 30000 }).catch(() => console.log('timeout'));
await p.screenshot({ path: process.argv[3] }); await b.close(); server.close();
