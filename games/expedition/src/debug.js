// P9 M5 phone debug overlay, loaded only with #debug in the URL. Dev-only: sits over the world, takes no pointer events.
// Frame rate + frame-time strip + draw calls in the top-left; a ring at each touch and a line to what it hit.
import * as THREE from 'three';
import { PAL, FONT_NUM } from './style.js';

const N = 110, KEEP = 3000, INK = 'rgba(52,38,24,.9)';
export function createDebug({ canvas, camera }) {
  const c = document.createElement('canvas'); c.id = 'debug';
  c.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:9';
  document.body.appendChild(c);
  const g = c.getContext('2d'), times = [], marks = [], v = new THREE.Vector3();
  let last = 0, W = 0, H = 0, dpr = 1;
  const at = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX, y: e.clientY, r }; };
  let cur = null;
  addEventListener('pointerdown', e => { cur = { id: e.pointerId, down: at(e), up: null, far: 0, t: performance.now(), hit: null }; marks.push(cur); if (marks.length > 5) marks.shift(); }, { capture: true, passive: true });
  addEventListener('pointermove', e => { if (cur && !cur.up && e.pointerId === cur.id) cur.far = Math.max(cur.far, Math.hypot(e.clientX - cur.down.x, e.clientY - cur.down.y)); }, { capture: true, passive: true });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (cur && e.pointerId === cur.id) { cur.up = at(e); cur.t = performance.now(); } }, { capture: true, passive: true });
  function hit(h) {
    if (!cur) return;
    let p = null;
    if (h.at) { v.set(h.at.x, h.at.y === undefined ? .3 : h.at.y, h.at.z).project(camera); const r = canvas.getBoundingClientRect(); p = { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }
    cur.hit = { id: h.id, p };
  }
  function text(str, x, y, size, fill = PAL.limestone) { g.font = `700 ${size}px ${FONT_NUM}`; g.fillStyle = fill; g.fillText(str, x, y); }
  function frame(now, renderer) {
    if (last) { times.push(now - last); if (times.length > N) times.shift(); } last = now;
    dpr = Math.min(devicePixelRatio || 1, 2);
    if (W !== innerWidth || H !== innerHeight) { W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px'; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const recent = times.slice(-30), mean = recent.reduce((a, b) => a + b, 0) / (recent.length || 1), worst = Math.max(0, ...times), info = renderer.info.render;
    g.fillStyle = INK; g.fillRect(6, 6, 236, 124);
    text(Math.round(1000 / (mean || 1000)) + ' fps', 14, 38, 32);
    text('worst ' + Math.round(worst) + ' ms', 126, 36, 17);
    text(info.calls + ' draws  ' + Math.round(info.triangles / 1000) + 'k tris', 14, 62, 18);
    // strip: one bar per frame, 100 ms tall at most; the line is 33 ms (30 fps)
    const base = 122, hMax = 50;
    times.forEach((t, i) => { g.fillStyle = t <= 20 ? PAL.lichen : t <= 34 ? PAL.ochre : '#d9573b'; const h = Math.max(1, Math.min(t, 100) / 100 * hMax); g.fillRect(14 + i * 2, base - h, 2, h); });
    g.fillStyle = PAL.limestone; g.fillRect(14, base - hMax * .333, N * 2, 1);
    for (const m of marks) {
      if (m.up && now - m.t > KEEP) continue;
      const up = m.up || m.down, h = m.hit;
      g.lineWidth = 5; g.strokeStyle = INK; g.beginPath(); g.arc(up.x, up.y, 15, 0, 7); g.stroke(); g.lineWidth = 2.5; g.strokeStyle = PAL.limestone; g.stroke();
      g.fillStyle = '#d9573b'; g.beginPath(); g.arc(m.down.x, m.down.y, 4, 0, 7); g.fill();
      if (h && h.p) { g.lineWidth = 5; g.strokeStyle = INK; g.beginPath(); g.moveTo(up.x, up.y); g.lineTo(h.p.x, h.p.y); g.stroke(); g.lineWidth = 2.5; g.strokeStyle = PAL.ochre; g.stroke(); g.fillStyle = PAL.ochre; g.beginPath(); g.arc(h.p.x, h.p.y, 6, 0, 7); g.fill(); }
      const label = (h ? h.id : m.up ? 'ignored' : '...') + '  ' + Math.round(m.far) + 'px';
      g.font = `700 18px ${FONT_NUM}`; const w = g.measureText(label).width + 12, x = Math.max(4, Math.min(W - w - 4, up.x - w / 2)), y = up.y > 190 ? up.y - 48 : up.y + 24;
      g.fillStyle = INK; g.fillRect(x, y, w, 25); text(label, x + 6, y + 19, 18);
    }
  }
  return { hit, frame };
}
