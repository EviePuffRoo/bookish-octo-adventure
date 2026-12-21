import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path';
import { start } from '../../../studio/serve.mjs';
import { key, save } from '../playtest/midgame.mjs';
const view = process.argv[2] || 'settlement';
const server = await start(path.resolve(import.meta.dirname, '..'));
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
const s = JSON.parse(Buffer.from(save(), 'base64').toString()); delete s.startView;
await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, Buffer.from(JSON.stringify(s)).toString('base64')]);
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(15000);
if (view === 'region') { await page.evaluate(() => window.__game.startFold()); await page.waitForTimeout(5000); }
const r = await page.evaluate(async () => {
  const THREE = await import('three'), fr = new THREE.Frustum(), cm = window.__game.world.camera; cm.updateMatrixWorld(); fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cm.projectionMatrix, cm.matrixWorldInverse)); const inView = o => { if (o.isInstancedMesh || o.isSkinnedMesh || o.frustumCulled === false) return true; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const sp = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); return fr.intersectsSphere(sp); };
  const g = window.__game, sc = g.world.scene, out = {};
  sc.traverse(o => { if (!o.isMesh || !(o.layers.mask & 1) || !inView(o)) return; let p = o, vis = true; while (p) { if (!p.visible) { vis = false; break; } p = p.parent; } if (!vis) return;
    const m = o.material; if (!m.transparent && m.map) return;
    const k = o.geometry.type.replace('Geometry', '') + ' op=' + (m.opacity ?? 1).toFixed(1) + (m.map ? ' map' : '') + (m.transparent ? ' T' : '') + (o.castShadow ? ' S' : '') + ' ' + (m.color ? m.color.getHexString() : ''); out[k] = (out[k] || 0) + 1; });
  return Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 40);
});
console.log(view, r.map(x => x[0] + ' x' + x[1]).join('\n'));
await b.close(); server.close();
