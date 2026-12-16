'use strict';
// ---------- constants ----------
const PAPER = '#F1EFE8', INK = '#2A2420', PRUSSIAN = '#557287', SAP = '#717F3B', GAMBOGE = '#D49A22';
const FONT_TEXT = '"Old Standard TT", serif', FONT_HAND = '"Pinyon Script", serif';
const W = 1280, H = 800, PM = 18, HOR = 300;
const SX = 430;                 // sledge screen x
const TIP_DEG = 45, DANGER_DEG = 30;
const CRUISE = 210;
const SPECIES = {
  lichen: { latin: 'Xanthoria elegans', side: -1, w: 1.0 },
  moss:   { latin: 'Racomitrium lanuginosum', side: 1, w: 1.0 },
  pod:    { latin: 'Papaver radicatum', side: 0, w: 1.2 },
};

const cv = document.getElementById('c'), ctx = cv.getContext('2d');
function resize() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px';
  const d = Math.min(devicePixelRatio || 1, 2) * s;
  const k = Math.max(1, Math.min(d, 2));
  cv.width = Math.round(W * k); cv.height = Math.round(H * k); cv.k = k;
}
addEventListener('resize', resize); resize();
if (document.fonts) { document.fonts.load('20px "Old Standard TT"'); document.fonts.load('italic 20px "Old Standard TT"'); document.fonts.load('40px "Pinyon Script"'); }

// ---------- helpers ----------
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = t => 1 - Math.pow(1 - t, 3);
const rad = d => d * Math.PI / 180;
// swelling engraved line as a lens: width 0.5 -> w -> 0.5 along its length
function lens(c, x0, y0, x1, y1, w) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l * w, ny = dx / l * w;
  c.moveTo(x0, y0); c.quadraticCurveTo(mx + nx, my + ny, x1, y1); c.quadraticCurveTo(mx - nx, my - ny, x0, y0);
}
function blob(c, cx, cy, rx, ry, seed, n = 9) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, r = 1 + (rnd(seed + i * 7.1) - 0.5) * 0.32;
    p.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  c.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2); }
  c.closePath();
}
// hand-colouring: misregistered 2px, 55% fill, darker pooled edge
function wash(c, col, build) {
  c.save(); c.translate(2, 1.5); c.beginPath(); build();
  c.globalAlpha = 0.55; c.fillStyle = col; c.fill();
  c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.8; c.lineWidth = 2; c.strokeStyle = col; c.stroke();
  c.restore();
}
// parallel hatching clipped to a shape
function hatchIn(c, build, bx, by, bw, bh, ang, gap, seed, w = 1.1, col = INK, alpha = 1) {
  c.save(); c.beginPath(); build(); c.clip();
  c.fillStyle = col; c.globalAlpha = alpha; c.beginPath();
  const cx = bx + bw / 2, cy = by + bh / 2, R = Math.hypot(bw, bh) / 2, ca = Math.cos(ang), sa = Math.sin(ang);
  let i = 0;
  for (let o = -R; o < R; o += gap, i++) {
    const j = (rnd(seed + i) - 0.5) * 0.8;
    lens(c, cx - sa * (o + j) - ca * R, cy + ca * (o + j) - sa * R, cx - sa * (o + j) + ca * R, cy + ca * (o + j) + sa * R, w);
  }
  c.fill(); c.restore();
}

// ---------- cached paper and sky ----------
const paper = document.createElement('canvas'); paper.width = W; paper.height = H;
(function () {
  const c = paper.getContext('2d');
  c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
  c.fillStyle = INK; c.globalAlpha = 0.05;
  for (let x = 13; x < W; x += 26) c.fillRect(x, 0, 1, H);
  c.globalAlpha = 1;
  for (let i = 0; i < 14; i++) {
    const x = rnd(i * 3 + 1) * W, y = rnd(i * 3 + 2) * H, r = 8 + rnd(i * 3 + 3) * 22;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(212,154,34,0.13)'); g.addColorStop(1, 'rgba(212,154,34,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
})();
const SKY_X = 150, SKY_Y = 150;
const sky = document.createElement('canvas'); sky.width = W + SKY_X * 2; sky.height = HOR + SKY_Y;
(function () {
  const c = sky.getContext('2d');
  c.translate(SKY_X, SKY_Y);
  // sky: tight lines at the top, loosening to the horizon
  c.fillStyle = PRUSSIAN; c.globalAlpha = 0.85; c.beginPath();
  let y = -SKY_Y, i = 0;
  while (y < HOR - 6) {
    const t = clamp((y + SKY_Y) / (HOR + SKY_Y), 0, 1), gap = lerp(2.4, 6.5, t * t);
    const off = rnd(i * 3.7) * 420;
    for (let x = -SKY_X - off; x < W + SKY_X; x += 420) {
      const j = (rnd(i * 13 + x) - 0.5) * 0.8;
      lens(c, x, y + j, x + 424, y + (rnd(i * 5 + x) - 0.5) * 0.8, lerp(2.0, 1.3, t));
    }
    y += gap; i++;
  }
  c.fill(); c.globalAlpha = 1;
  // distant ridge: a bare-paper silhouette edged by close hatching
  const ridge = x => HOR - 30 - 16 * Math.sin(x / 210 + 1) - 9 * Math.sin(x / 83 + 2);
  c.fillStyle = INK; c.beginPath();
  for (let x = -SKY_X; x < W + SKY_X; x += 7) {
    const top = ridge(x);
    for (let y2 = top; y2 < HOR; y2 += 3.2) { const len = 5; lens(c, x + (y2 - top) * 0.4, y2, x + (y2 - top) * 0.4 + len, y2 + 1.5, 1.0); }
  }
  c.fill();
  c.globalAlpha = 1; c.fillStyle = PAPER; c.beginPath();
  for (let x = -SKY_X; x < W + SKY_X; x += 7) { const top = ridge(x); c.rect(x, top - 1.6, 7.5, 1.6); }
  c.fillStyle = INK; c.fill();
})();

// ---------- game state ----------
let state, t, cam, speed, theta, omega, leanEff, bobRel, bobV, zs, zv, ySp, yV, squash, dip, cargo, counts, objs, nextChunk, caption, captionT, shake, tipT, tipDir, frost, started;
const keys = {};
const ctl = { tilt: 0, zone: 0, steer: 0, brake: false };   // touch / tilt inputs
function reset() {
  state = 'wait'; t = 0; cam = 0; speed = 0; theta = 0; omega = 0; leanEff = 0; bobRel = 0; bobV = 0;
  zs = 0.55; zv = 0; ySp = 0; yV = 0; squash = 1; dip = 0; cargo = []; counts = { lichen: 0, moss: 0, pod: 0 };
  objs = []; nextChunk = 2; caption = ''; captionT = 0; shake = 0; tipT = 0; tipDir = 1; frost = 0;
}
reset();
function genUntil(xMax) {
  while (nextChunk * 330 < xMax) {
    const c = nextChunk++, r = k => rnd(c * 11 + k);
    const x = c * 330 + r(1) * 180, z = 0.1 + r(2) * 0.82;
    const type = r(3) < 0.34 ? 'lichen' : r(3) < 0.67 ? 'moss' : 'pod';
    objs.push({ kind: 'spec', type, x, z, seed: c * 9.3, taken: false });
    if (r(4) < 0.65) {
      let bz = 0.1 + r(5) * 0.82; if (Math.abs(bz - z) < 0.2) bz = (bz + 0.45) % 0.9 + 0.05;
      objs.push({ kind: 'bump', x: x + 120 + r(6) * 120, z: bz, sign: r(7) < 0.5 ? -1 : 1, hit: false, seed: c * 5.7 });
    }
  }
}

addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (state === 'wait' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
    state = 'play'; omega += (e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0) * 6; // first lean rocks the sledge free
  }
  if (state === 'cut' && tipT > 2) reset();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// ---------- touch: tilt to lean, swipe to steer, hold to brake ----------
let tiltBase = null, tiltLive = false, tiltAsked = false, lastTiltT = 0;
function onTilt(e) {
  const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  let v = e.gamma, a = Math.abs(ang);
  if (a === 90) v = (ang === 90 || ang === -270) ? e.beta : -e.beta;
  else if (a === 180) v = -e.gamma;
  if (v == null || isNaN(v)) return;
  tiltLive = true; lastTiltT = performance.now();
  if (tiltBase === null) tiltBase = v;
  ctl.tiltRaw = v - tiltBase;
}
function askTilt() {
  if (tiltAsked) return; tiltAsked = true;
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === 'function') D.requestPermission().then(r => { if (r === 'granted') addEventListener('deviceorientation', onTilt); }).catch(() => {});
  else if (D) addEventListener('deviceorientation', onTilt);
}
const touches = new Map();
function touchStep() {
  const now = performance.now(); let steer = 0, brake = false, zone = 0;
  const useTilt = tiltLive && now - lastTiltT < 500;
  for (const o of touches.values()) {
    const dx = o.x - o.x0, dy = o.y - o.y0;
    if (!useTilt && o.zone) { zone += o.zone; continue; }          // fallback touch zones at the screen edges
    if (Math.abs(dy) > 22 && Math.abs(dy) > Math.abs(dx)) { o.moved = true; steer += clamp(dy / 70, -1, 1); }
    else if (!o.moved && now - o.t0 > 120) brake = true;
  }
  ctl.steer = clamp(steer, -1, 1); ctl.brake = brake; ctl.zone = clamp(zone, -1, 1);
  ctl.tilt = useTilt ? clamp((ctl.tiltRaw || 0) / 18, -1, 1) : 0;
  if (Math.abs(ctl.tilt) < 0.06) ctl.tilt = 0;
}
function tpos(e, t) { const r = cv.getBoundingClientRect(); return { x: (t.clientX - r.left) / r.width, y: (t.clientY - r.top) / r.height }; }
cv.addEventListener('touchstart', e => {
  e.preventDefault(); askTilt();
  for (const t of e.changedTouches) {
    const p = tpos(e, t), edge = tiltLive ? 0 : (p.x < 0.28 ? -1 : p.x > 0.72 ? 1 : 0);
    touches.set(t.identifier, { x0: p.y * 0 + p.x * 1000, y0: p.y * 1000, x: p.x * 1000, y: p.y * 1000, t0: performance.now(), zone: edge, moved: false });
  }
  if (state === 'wait') { state = 'play'; omega += (ctl.zone || Math.sign(ctl.tiltRaw || 0)) * 6; }
  if (state === 'cut' && tipT > 2) reset();
}, { passive: false });
cv.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const t of e.changedTouches) { const o = touches.get(t.identifier), p = tpos(e, t); if (o) { o.x = p.x * 1000; o.y = p.y * 1000; } }
}, { passive: false });
const touchEnd = e => { for (const t of e.changedTouches) touches.delete(t.identifier); if (!touches.size) { ctl.steer = 0; ctl.brake = false; ctl.zone = 0; } };
cv.addEventListener('touchend', touchEnd); cv.addEventListener('touchcancel', touchEnd);
// Android and desktop browsers expose orientation without a prompt
if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== 'function') askTilt();

// ---------- update ----------
function addCargo(type) {
  const sp = SPECIES[type];
  let side = sp.side || (rnd(cargo.length * 3.3 + 1) < 0.5 ? -1 : 1);
  cargo.push({ type, side, born: t });
  counts[type]++;
  omega += side * 20;        // the weight thumps onto one rail
  yV += 60; shake = 1;
  caption = 'Fig. ' + cargo.length + '. ' + sp.latin; captionT = t;
}
function laneY(z) { return lerp(HOR + 130, 710, z); }
function laneS(z) { return lerp(0.72, 1.15, z); }

function update(dt) {
  t += dt; touchStep();
  shake = Math.max(0, shake - dt * 3);
  if (state === 'wait') { speed = 0; }
  if (state === 'play') {
    const n = cargo.length, pods = counts.pod, braking = !!keys.Space || ctl.brake;
    // speed and brake (seed pods slow braking)
    const target = braking ? 55 : CRUISE, rate = braking ? 3.4 / (1 + 0.45 * pods) : 1.1;
    speed += (target - speed) * (1 - Math.exp(-dt * rate));
    // steer
    const dz = clamp((keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0) + ctl.steer, -1, 1);
    zv += (dz * 0.8 - zv) * (1 - Math.exp(-dt * 8));
    zs += zv * dt; if (zs < 0.06 || zs > 0.94) { zs = clamp(zs, 0.06, 0.94); zv = 0; }
    cam += speed * dt;
    // lean, 60ms wind-up
    const lt = clamp((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0) + ctl.tilt + ctl.zone, -1, 1);
    const prev = leanEff; leanEff += (lt - leanEff) * (1 - Math.exp(-dt / 0.06));
    dip = Math.max(dip * Math.exp(-dt * 14), 0) + Math.abs(leanEff - prev) * 4;
    const lean = leanEff * 78 / (1 + 0.08 * n);
    let bias = 0; for (const c of cargo) bias += c.side * SPECIES[c.type].w * 5;
    bias -= counts.lichen * 4;                       // lichen pulls left
    const wind = (6 * Math.sin(t * 0.8) + 4 * Math.sin(t * 2.1 + 1)) * (speed / CRUISE);
    const steerKick = -zv * speed * 0.1;
    const damp = braking ? 4.2 : 2.2;
    const a = 3 * theta - damp * omega + bias + wind + steerKick + lean;
    omega += a * dt; theta += omega * dt;
    // plumb bob lags the sledge (2-cycle settle)
    bobV += (-90 * (bobRel + theta) - 7 * bobV) * dt; bobRel += bobV * dt;
    squash += ((braking && speed > 80 ? 0.96 : 1) - squash) * (1 - Math.exp(-dt * 12));
    // world
    genUntil(cam + W + 400);
    for (const o of objs) {
      if (o.kind === 'spec' && !o.taken && Math.abs(o.x - cam) < 48 && Math.abs(o.z - zs) < 0.1) { o.taken = true; addCargo(o.type); }
      if (o.kind === 'bump' && !o.hit && Math.abs(o.x - cam) < 30 && Math.abs(o.z - zs) < 0.09) {
        o.hit = true; omega += o.sign * (speed / CRUISE) * 38; yV += 90 * (speed / CRUISE); shake = 0.6;
      }
    }
    objs = objs.filter(o => o.x > cam - 300);
    frost += (Math.min(counts.moss, 6) - frost) * (1 - Math.exp(-dt * 1.2));
    if (Math.abs(theta) >= TIP_DEG) { state = 'tip'; tipT = 0; tipDir = Math.sign(theta) || 1; }
  } else if (state === 'tip') {
    tipT += dt; speed *= Math.exp(-dt * 3);
    omega += tipDir * 500 * dt; theta += omega * dt; theta = clamp(theta, -100, 100);
    bobV += (-90 * (bobRel + theta) - 7 * bobV) * dt; bobRel += bobV * dt;
    cam += speed * dt;
    if (tipT > 1.2) { state = 'cut'; tipT = 0; }
  } else if (state === 'cut') tipT += dt;
  yV += (-140 * ySp - 11 * yV) * dt; ySp += yV * dt;
}

// ---------- drawing ----------
function drawGround(c) {
  const N = 30, bottom = H + 150;
  c.fillStyle = INK; c.beginPath();
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1), y0 = lerp(HOR + 6, bottom, Math.pow(u, 1.7));
    const sc = lerp(0.35, 1.2, u), L = 110 * sc * 1.1, f = lerp(0.3, 1.15, u);
    const k0 = Math.floor((cam * f - SKY_X) / L), k1 = Math.ceil((cam * f + W + SKY_X) / L);
    for (let k = k0; k <= k1; k++) {
      const sd = i * 91 + k * 7.7;
      if (rnd(sd) < 0.5) continue;                       // snow is mostly bare paper
      const xa = k * L - cam * f + rnd(sd + 1) * L * 0.3, xb = xa + L * (0.45 + rnd(sd + 2) * 0.5);
      const ya = y0 + Math.sin((xa + cam * f) / 190 + i) * 4 * sc + (rnd(sd + 3) - 0.5) * 0.8;
      const yb = y0 + Math.sin((xb + cam * f) / 190 + i) * 4 * sc + (rnd(sd + 4) - 0.5) * 0.8;
      lens(c, xa, ya, xb, yb, 1.6 * Math.min(1, 0.55 + sc * 0.5));
    }
  }
  c.fill();
}
function crossShadow(c, x, y, rx, ry, seed) {
  hatchIn(c, () => blob(c, x, y, rx, ry, seed, 8), x - rx, y - ry, rx * 2, ry * 2, rad(45), 3.2, seed, 1.0, INK, 0.7);
  hatchIn(c, () => blob(c, x, y, rx * 0.8, ry * 0.8, seed + 1, 8), x - rx, y - ry, rx * 2, ry * 2, rad(-45), 3.6, seed + 3, 0.9, INK, 0.6);
}
function drawSpecimen(c, type, seed, s = 1) {
  c.save(); c.scale(s, s);
  if (type === 'lichen') {
    const build = () => { for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; blob(c, Math.cos(a) * 10, -9 + Math.sin(a) * 6, 8, 6, seed + i, 7); } blob(c, 0, -9, 7, 5, seed + 9, 7); };
    wash(c, SAP, build);
    hatchIn(c, build, -20, -20, 40, 22, rad(50), 2.6, seed, 1.0);
  } else if (type === 'moss') {
    const build = () => blob(c, 0, -10, 18, 11, seed, 10);
    wash(c, SAP, build);
    hatchIn(c, build, -18, -22, 36, 24, rad(80), 2.4, seed, 1.0);
    c.fillStyle = INK; c.beginPath();
    for (let i = 0; i < 9; i++) lens(c, -15 + i * 3.8, -17 + Math.abs(i - 4) * 1.2, -15 + i * 3.8 + (rnd(seed + i) - 0.5) * 3, -26 + Math.abs(i - 4) * 1.5, 1.3);
    c.fill();
  } else {
    const caps = [[0, -34, 6.5, 8.5], [-10, -23, 5, 7], [10, -25, 5, 7]];
    c.fillStyle = INK; c.beginPath(); lens(c, 0, 0, 1, -28, 1.4); lens(c, 1, -20, -9, -22, 1.1); lens(c, 1, -20, 9, -24, 1.1); c.fill();
    for (const [x, y, rx, ry] of caps) {
      const build = () => blob(c, x, y, rx, ry, seed + x, 8);
      wash(c, GAMBOGE, build);
      hatchIn(c, build, x - rx, y - ry, rx * 2, ry * 2, rad(70), 2.2, seed + y, 1.0);
    }
  }
  c.restore();
}
function drawBump(c, o, s) {
  c.save(); c.scale(s, s);
  const build = () => { c.moveTo(-34, 0); c.quadraticCurveTo(-8, -26, 34, -1); c.quadraticCurveTo(0, 6, -34, 0); };
  hatchIn(c, build, -34, -26, 68, 28, rad(35), 3.2, o.seed, 1.1, INK, 0.9);
  c.fillStyle = INK; c.beginPath(); lens(c, -34, 0, 34, -1, 1.6); c.fill();
  c.restore();
}
function drawSledge(c, x, yy) {
  c.save(); c.translate(x, yy);
  c.scale(laneS(zs) * 1.3, laneS(zs) * 1.3 * squash);
  c.translate(0, -14); c.rotate(rad(theta)); c.translate(0, 14);   // rear-on: lean tips it left/right
  const dipY = dip * 0.8 + ySp; c.translate(0, dipY);
  // two runners seen end-on, upturned tails
  c.strokeStyle = INK; c.lineCap = 'round';
  for (const rx of [-62, 62]) {
    c.lineWidth = 3; c.beginPath(); c.moveTo(rx - 9, -2); c.lineTo(rx + 9, -2); c.stroke();
    c.lineWidth = 1.4; c.beginPath(); c.moveTo(rx - 5, -6); c.lineTo(rx + 5, -6); c.stroke();
    c.lineWidth = 2.2; c.beginPath(); c.moveTo(rx, -3); c.lineTo(rx, -22); c.stroke();
  }
  // pods rattle loose on the runners
  const rat = Math.min(counts.pod, 4);
  for (let i = 0; i < rat; i++) {
    const side = i % 2 ? 1 : -1, jx = Math.sin(t * 38 + i * 2) * 1.8 * (speed / CRUISE), jy = Math.abs(Math.sin(t * 31 + i)) * -3 * (speed / CRUISE);
    const px = side * (62 + 13 + Math.floor(i / 2) * 9) + jx, py = -2 + jy;
    wash(c, GAMBOGE, () => blob(c, px, py - 4, 5, 6.5, i * 3.1, 7));
    c.fillStyle = INK; c.beginPath(); lens(c, px - 3, py - 8, px + 3, py - 1, 1.1); c.fill();
  }
  // deck: rear face, with the top surface receding above it
  const face = () => { c.moveTo(-84, -33); c.lineTo(84, -33); c.lineTo(82, -19); c.lineTo(-82, -19); c.closePath(); };
  const top = () => { c.moveTo(-84, -33); c.lineTo(-76, -41); c.lineTo(76, -41); c.lineTo(84, -33); c.closePath(); };
  wash(c, PRUSSIAN, face);
  hatchIn(c, face, -84, -33, 168, 14, rad(0), 2.6, 5, 1.1);
  hatchIn(c, face, -84, -33, 168, 14, rad(50), 4, 9, 0.9, INK, 0.7);
  hatchIn(c, top, -84, -41, 168, 8, rad(90), 5, 11, 0.8, INK, 0.6);
  c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-84, -33); c.lineTo(84, -33); c.lineTo(82, -19); c.lineTo(-82, -19); c.closePath(); c.stroke();
  c.lineWidth = 1.2; c.beginPath(); c.moveTo(-84, -33); c.lineTo(-76, -41); c.lineTo(76, -41); c.lineTo(84, -33); c.stroke();
  // left and right rails (posts plus top bars)
  c.lineWidth = 2.2; c.beginPath(); c.moveTo(-80, -38); c.lineTo(-80, -70); c.moveTo(80, -38); c.lineTo(80, -70); c.stroke();
  c.lineWidth = 1.5; c.beginPath(); c.moveTo(-80, -70); c.lineTo(-80, -66); c.moveTo(-80, -52); c.lineTo(-56, -52); c.moveTo(80, -52); c.lineTo(56, -52); c.stroke();
  // lichen crust creeping up the left rail
  const lc = Math.min(counts.lichen, 5);
  if (lc) wash(c, SAP, () => { for (let i = 0; i < lc * 2; i++) blob(c, -80 + (i % 2) * 2, -36 - i * 3.2, 5, 3.2, i * 2.3, 7); });
  // cargo piled on the left and right rails
  const stack = { '-1': 0, '1': 0 };
  for (const it of cargo) {
    const k = it.side, i = stack[k]++, age = clamp((t - it.born) / 0.35, 0, 1);
    const px = k * (66 - (i % 3) * 12), py = -38 - Math.floor(i / 3) * 13 - (1 - easeOut(age)) * 40;
    c.save(); c.translate(px, py); drawSpecimen(c, it.type, i * 4.7 + (it.type === 'pod' ? 2 : 0), 0.55 * (age < 1 ? 1 + 0.15 * Math.sin(age * Math.PI) : 1)); c.restore();
  }
  // central mast and arc scale with plumb-bob
  const PX = 0, PY = -118;
  c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -38); c.lineTo(0, PY); c.stroke();
  const a0 = rad(90 - TIP_DEG), a1 = rad(90 + TIP_DEG), r0 = 36, r1 = 42;
  const band = (A, B) => { c.moveTo(PX + Math.cos(A) * r0, PY + Math.sin(A) * r0); c.arc(PX, PY, r1, A, B); c.arc(PX, PY, r0, B, A, true); c.closePath(); };
  const dA = rad(90 - DANGER_DEG), dB = rad(90 + DANGER_DEG);
  c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.arc(PX, PY, r1, a0, a1); c.moveTo(PX + Math.cos(a1) * r0, PY + Math.sin(a1) * r0); c.arc(PX, PY, r0, a1, a0, true); c.stroke();
  for (const [A, B] of [[a0, dA], [dB, a1]]) {
    const b = () => band(A, B);
    hatchIn(c, b, PX - 45, PY, 90, 50, rad(45), 2.2, 3, 1.0); hatchIn(c, b, PX - 45, PY, 90, 50, rad(-45), 2.2, 4, 1.0);
  }
  c.fillStyle = INK; c.beginPath();
  for (let d = -TIP_DEG; d <= TIP_DEG; d += 5) { const A = rad(90 + d), big = d % 15 === 0; lens(c, PX + Math.cos(A) * (r0 - (big ? 6 : 3)), PY + Math.sin(A) * (r0 - (big ? 6 : 3)), PX + Math.cos(A) * r0, PY + Math.sin(A) * r0, 1.2); }
  c.fill();
  const ba = rad(90 + clamp(bobRel, -60, 60)), bl = 31, bx = PX + Math.cos(ba) * bl, by = PY + Math.sin(ba) * bl;
  c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.moveTo(PX, PY); c.lineTo(bx, by); c.stroke();
  c.save(); c.translate(bx, by); c.rotate(ba - Math.PI / 2);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(5, 2); c.lineTo(0, 11); c.lineTo(-5, 2); c.closePath(); c.fillStyle = INK; c.fill(); c.restore();
  c.restore();
}
function drawFrost(c) {
  if (frost < 0.02) return;
  c.strokeStyle = PRUSSIAN; c.fillStyle = PRUSSIAN; c.globalAlpha = 0.85; c.beginPath();
  const n = Math.round(frost * 7 + 4), len = 28 + frost * 24;
  for (let i = 0; i < n * 4; i++) {
    const e = i % 4, p = rnd(i * 2.9 + e), base = PM + 2;
    let x, y, dx, dy;
    if (e === 0) { x = lerp(40, W - 40, p); y = base; dx = 0; dy = 1; }
    else if (e === 1) { x = lerp(40, W - 40, p); y = H - base; dx = 0; dy = -1; }
    else if (e === 2) { x = base; y = lerp(40, H - 40, p); dx = 1; dy = 0; }
    else { x = W - base; y = lerp(40, H - 40, p); dx = -1; dy = 0; }
    const L = len * (0.5 + rnd(i * 1.7) * 0.8) * Math.min(1, frost / 3 + 0.25);
    lens(c, x, y, x + dx * L, y + dy * L, 1.5);
    for (let b = 0.2; b < 0.95; b += 0.16) {
      const bx = x + dx * L * b, by = y + dy * L * b, bl = L * 0.3 * (1 - b) + 3;
      lens(c, bx, by, bx + (dx * 0.5 + dy * 0.85) * bl, by + (dy * 0.5 + dx * 0.85) * bl, 1.0);
      lens(c, bx, by, bx + (dx * 0.5 - dy * 0.85) * bl, by + (dy * 0.5 - dx * 0.85) * bl, 1.0);
    }
  }
  c.fill(); c.globalAlpha = 1;
}
function drawScene(c) {
  c.drawImage(sky, -SKY_X, -SKY_Y);
  drawGround(c);
  // depth-sorted things
  const list = [];
  for (const o of objs) { if (o.kind === 'spec' && o.taken) continue; list.push(o); }
  list.push({ kind: 'sledge', z: zs });
  list.sort((a, b) => a.z - b.z);
  for (const o of list) {
    if (o.kind === 'sledge') {
      const y = laneY(zs), s = laneS(zs);
      crossShadow(c, SX, y + 2, 96 * s, 9 * s, 3);
      drawSledge(c, SX, y);
      continue;
    }
    const x = SX + (o.x - cam), y = laneY(o.z), s = laneS(o.z);
    if (x < -80 || x > W + 80) continue;
    c.save(); c.translate(x, y);
    if (o.kind === 'spec') {
      crossShadow(c, 0, 2, 20 * s, 4 * s, o.seed);
      c.rotate(Math.sin(t * 1.3 + o.seed) * 0.03);
      drawSpecimen(c, o.type, o.seed, s * 1.1);
    } else drawBump(c, o, s);
    c.restore();
  }
}
function render() {
  const c = ctx, k = cv.k;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  c.drawImage(paper, 0, 0);
  c.save();
  if (shake > 0) c.translate(Math.sin(t * 60) * shake * 3, Math.cos(t * 47) * shake * 3);
  const tilt = -theta * 0.3;   // the cameraman fights it
  c.translate(W / 2, H / 2); c.rotate(rad(tilt)); c.translate(-W / 2, -H / 2);
  c.save();
  c.beginPath(); c.rect(PM, PM, W - PM * 2, H - PM * 2); c.clip();
  drawScene(c);
  drawFrost(c);
  c.restore();
  // platemark: pressed rectangle, ink line plus paper-white highlight
  c.strokeStyle = PAPER; c.lineWidth = 1; c.strokeRect(PM + 1.5, PM + 1.5, W - PM * 2, H - PM * 2);
  c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(PM + 0.5, PM + 0.5, W - PM * 2, H - PM * 2);
  c.restore();
  // plate caption (placeholder for the M2 lower-third)
  if (caption) {
    const a = clamp(1 - (t - captionT - 3) / 1, 0, 1) * clamp((t - captionT) / 0.2, 0, 1);
    c.globalAlpha = a; c.fillStyle = INK; c.textAlign = 'center'; c.font = 'italic 22px ' + FONT_TEXT;
    c.fillText(caption, W / 2, H - 46); c.globalAlpha = 1;
  }
  if (state === 'cut') {
    const a = easeOut(clamp(tipT / 0.5, 0, 1));
    c.globalAlpha = a; c.fillStyle = PAPER; c.fillRect(PM, PM, W - PM * 2, H - PM * 2);
    c.strokeStyle = INK; c.lineWidth = 1; c.beginPath();
    for (let r = 40; r < 300; r += 14) { c.moveTo(W / 2 + r, H / 2); c.arc(W / 2, H / 2, r, 0, Math.PI * 2); }
    c.stroke();
    c.save(); c.translate(W / 2, H / 2 - 10); drawSpecimen(c, 'pod', 4, 2.2); c.restore();
    c.fillStyle = INK; c.textAlign = 'center'; c.font = '54px ' + FONT_HAND; c.fillText('Technical Difficulties', W / 2, H / 2 + 200);
    c.globalAlpha = 1;
  }
  c.strokeStyle = INK; c.lineWidth = 1;
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
