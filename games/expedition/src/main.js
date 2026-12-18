import * as THREE from 'three';
import { newState, step, hexAt, canBuild, canAfford, COSTS, isWorkable, neighboursSame } from './state.js';
import { createWorld, pixelToHex, hexPos, easeInOut, S } from './world.js';

const canvas = document.getElementById('c');
let state = newState();
const act = a => { state = step(state, a); };
const world = createWorld(canvas, state);
const { camera, renderer } = world;

// camera rig: target on the ground, pitch, distance
const cam = { x: 0, z: 0.0, y: 0.2, pitch: 56, dist: 40, minD: 14, maxD: 70 };
function fitDist() { const a = innerWidth / innerHeight, t = Math.tan(camera.fov * Math.PI / 360); cam.dist = 6.2 / (t * Math.min(a, 1)); cam.maxD = cam.dist * 1.5; cam.minD = cam.dist * .35; }
function onResize() { world.resize(); fitDist(); }
addEventListener('resize', onResize); onResize();
function applyCam(c) {
  const p = c.pitch * Math.PI / 180;
  camera.position.set(c.x, c.y + Math.sin(p) * c.dist, c.z + Math.cos(p) * c.dist);
  camera.lookAt(c.x, c.y, c.z);
}

// signature moment: start level with the carved title, crane up as the sun rises
const INTRO = 3.6;
const from = { x: 0, y: -0.7, z: 6.6, pitch: 3, dist: cam.dist * .55, sun: 4 };
let selected = null, selPegs = [];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// input
const ptrs = new Map(); let drag = null, pinch0 = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function setNdc(e) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
function groundHit() { const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3), v = new THREE.Vector3(); return ray.ray.intersectPlane(pl, v); }
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: cam.dist }; if (drag) drag.moved = true; }
});
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 2 && pinch0) { const [a, b] = [...ptrs.values()]; cam.dist = clamp(pinch0.dist * pinch0.d / Math.hypot(a.x - b.x, a.y - b.y), cam.minD, cam.maxD); return; }
  if (drag && e.pointerId === drag.id) {
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    if (drag.moved) { const k = cam.dist * Math.tan(camera.fov * Math.PI / 360) * 2 / innerHeight; cam.x = clamp(cam.x - dx * k, -7, 7); cam.z = clamp(cam.z - dy * k / Math.sin(cam.pitch * Math.PI / 180), -6, 7); }
  }
});
const up = e => {
  const wasTap = drag && e.pointerId === drag.id && !drag.moved && ptrs.size === 1 && e.type === 'pointerup';
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = null;
  if (wasTap && clock > INTRO) tap(e); if (ptrs.size === 0) drag = null;
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.001), cam.minD, cam.maxD); }, { passive: false });

function tap(e) {
  setNdc(e);
  const pegHits = ray.intersectObjects(world.pegs.children.map(g => g.userData.hit), false);
  if (pegHits.length) {
    const o = pegHits[0].object.parent.userData.peg;
    if (o.afford) { act({ type: 'build', q: o.q0, r: o.r0, kind: o.kind }); refreshPegs(); } else { wobble = clock; }
    return;
  }
  if (selected) {
    const vh = ray.intersectObjects(world.vill.map(v => v.userData.hit), false);
    if (vh.length) {
      const id = world.vill.findIndex(v => v.userData.hit === vh[0].object);
      act({ type: 'assign', id, q: selected.q, r: selected.r }); return;
    }
  }
  const p = groundHit(); if (!p) return;
  const h = pixelToHex(p.x, p.z), hex = hexAt(state, h.q, h.r);
  if (!hex || (selected && selected.q === h.q && selected.r === h.r)) selected = null; else selected = { q: h.q, r: h.r };
  refreshPegs();
}
let wobble = -9;
function refreshPegs() {
  world.pegs.clear(); if (!selected) return;
  const h = hexAt(state, selected.q, selected.r);
  if (!canBuild(state, h.q, h.r, 'farm')) return;
  // the option stands on a neighbouring hex
  const sp = hexPos(h.q, h.r), cands = [[-1, 0], [1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]
    .map(([dq, dr]) => hexAt(state, h.q + dq, h.r + dr)).filter(n => n && !n.building && n.terrain !== 'forest' || false);
  const spot = cands.find(n => n.q !== 0 || n.r !== 0) || cands[0]; if (!spot) return;
  const ok = canAfford(state, 'farm'), adj = neighboursSame({ ...state, hexes: state.hexes.map(x => x === h ? { ...x, building: 'farm' } : x) }, { ...h, building: 'farm' });
  world.showPegs([{ q: spot.q, r: spot.r, q0: h.q, r0: h.r, kind: 'farm', afford: ok,
    lines: ['FARM', `${COSTS.farm.timber} timber  +${adj * 25}%`] }], clock);
}

let clock = 0, last = performance.now(), lastStock = '';
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
  act({ type: 'tick', dt });
  const stockSig = JSON.stringify(state.stock) + state.hexes.filter(h => h.building).length;
  if (stockSig !== lastStock) { lastStock = stockSig; if (selected) refreshPegs(); }
  const u = easeInOut(clamp(clock / INTRO, 0, 1));
  const c = clock >= INTRO ? cam : { x: from.x + (cam.x - from.x) * u, y: from.y + (cam.y - from.y) * u, z: from.z + (cam.z - from.z) * u,
    pitch: from.pitch + (cam.pitch - from.pitch) * u, dist: from.dist + (cam.dist - from.dist) * u };
  applyCam(c);
  world.setSun(from.sun + (35 - from.sun) * u);
  world.sync(state, dt, clock, selected, selected);
  renderer.render(world.scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__game = { get state() { return state; }, act, select: (q, r) => { selected = { q, r }; refreshPegs(); } };
