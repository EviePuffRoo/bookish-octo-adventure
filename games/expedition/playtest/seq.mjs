// dev: node playtest/seq.mjs [fresh|mid] -> .shots/seq/<mode>-N.png, 8 frames 600ms apart (spot repeating toasts/overlaps)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path'; import fs from 'node:fs';
import { start } from '../../../studio/serve.mjs';
import { key, save } from './midgame.mjs';
const mode = process.argv[2] || 'mid';
const out = path.resolve(import.meta.dirname, '../.shots/seq'); fs.mkdirSync(out, { recursive: true });
const server = await start(path.resolve(import.meta.dirname, '..'));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
if (mode !== 'fresh') await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, save()]);
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(9000);
for (let i = 0; i < 8; i++) { await page.screenshot({ path: path.join(out, `${mode}-${i}.png`) }); await page.waitForTimeout(600); }
await browser.close(); server.close();
