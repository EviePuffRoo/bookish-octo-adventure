// P9 M2 whimsy: chimney smoke that curls up and thins out, and fireflies at dusk. Soft sprites, one draw call each.
import * as THREE from 'three';
import { KS } from './prefabs.js';

const glow = (inner, outer) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, inner); r.addColorStop(.5, outer); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

// chimney pots in prefab-local hex units, by building kind (x, y, z)
export const CHIMNEYS = {
  house: [[.9, 6.0, -.5]], farm: [[-1.2, 5.4, -2.0]], quarry: [[1.2, 5.4, -2.0]], hall: [[2.0, 6.4, -.4], [-2.4, 6.0, .6]],
};
for (const k in CHIMNEYS) CHIMNEYS[k] = CHIMNEYS[k].map(([x, y, z]) => new THREE.Vector3(x * KS, y * KS, z * KS));

export function createWhimsy(scene) {
  const N = 40, tex = glow('rgba(236,228,214,.95)', 'rgba(205,196,182,.45)'), puffs = [];
  for (let i = 0; i < N; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); m.visible = false; scene.add(m); puffs.push({ m, age: 9, life: 3, x0: 0, y0: 0, z0: 0, ph: 0 }); }
  const srcs = new Map(); let cursor = 0;
  const FF = 46, ffTex = glow('rgba(255,240,150,1)', 'rgba(255,214,90,.55)'), ffPos = new Float32Array(FF * 3), ffSeed = [];
  for (let i = 0; i < FF; i++) ffSeed.push([Math.random() * 6.28, Math.random() * 6.28, .3 + Math.random() * .7, Math.random() * 6.28]);
  const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({ map: ffTex, size: .26, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, sizeAttenuation: true });
  const ff = new THREE.Points(ffGeo, ffMat); ff.frustumCulled = false; ff.visible = false; scene.add(ff);
  return {
    // sources: [{ id, pos: Vector3 (world position of the building base), kind }]; call every frame with the lit chimneys
    update(dt, t, list, dusk = 0, wind = 0) {
      const live = new Set();
      for (const s of list) { const ch = CHIMNEYS[s.kind]; if (!ch) continue; ch.forEach((c, i) => { const id = s.id + ':' + i; live.add(id); let e = srcs.get(id); if (!e) { e = { next: t + Math.random() * 1.2 }; srcs.set(id, e); }
        if (t >= e.next) { e.next = t + .9 + Math.random() * .5; const p = puffs[cursor++ % N]; p.age = 0; p.life = 3.2 + Math.random(); p.x0 = s.pos.x + c.x; p.y0 = s.pos.y + c.y; p.z0 = s.pos.z + c.z; p.ph = Math.random() * 6.28; } }); }
      for (const id of [...srcs.keys()]) if (!live.has(id)) srcs.delete(id);
      for (const p of puffs) {
        if (p.age >= p.life) { p.m.visible = false; continue; } p.age += dt; const u = Math.min(1, p.age / p.life);
        p.m.visible = true; const rise = u * .95 + u * u * .25, curl = Math.sin(u * 5 + p.ph) * .09 * u + .12 * u * u; // wind pushes it east as it climbs
        p.m.position.set(p.x0 + curl + wind * u * .2, p.y0 + rise, p.z0 + Math.cos(u * 4 + p.ph) * .04 * u); p.m.scale.setScalar(.07 + u * .3);
        p.m.material.opacity = Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (1 - u) * .62; }
      // fireflies: only at dusk, drifting lazily over the settlement
      const a = Math.max(0, (dusk - .25) / .75); ff.visible = a > .01; ffMat.opacity = a * (.7 + .3 * Math.sin(t * 2));
      if (ff.visible) for (let i = 0; i < FF; i++) { const [a1, a2, sp, ph] = ffSeed[i];
        ffPos[i * 3] = Math.sin(t * .23 * sp + a1) * 4.6 + Math.sin(t * .9 + ph) * .25; ffPos[i * 3 + 1] = .35 + (Math.sin(t * .31 * sp + a2) * .5 + .5) * .9 + Math.sin(t * 1.3 + ph) * .08; ffPos[i * 3 + 2] = Math.cos(t * .19 * sp + a2) * 4.0 + Math.cos(t * .8 + ph) * .25; }
      if (ff.visible) ffGeo.attributes.position.needsUpdate = true;
    },
  };
}
