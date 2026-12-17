// Classic script (module scripts are blocked on file://); three.js comes in through the import map.
import('three').then(THREE => {

// ---- Palette & type (GAME.md Look & UI) ----
const LEAD = '#2B1D2A', AMBER = '#E8892B', BRICK = '#C8473A', SAGE = '#7A8C6A', CREAM = '#F3D9A4';
const WALNUT = '#4A2F27', BRASS = '#B58A3C', COPPER = '#C9692F';
const FONT_DISPLAY = 'Rye, serif', FONT_BODY = '"Special Elite", "Courier New", monospace';

// ---- Tuning ----
const VIEW_H = 11, COUNTER_TOP = -3.5, FLOOR_Y = -3.2;
const SIGN = { cols: 4, rows: 6, w: 4.4, h: 6.2, cx: 0, bottom: -2.4 };
const TETHER_RANGE = 2.5, FOLD_MS = 80, GRAVITY = 9, START_CLOCK = 30;

const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const rand = (a, b) => a + Math.random() * (b - a);
const easeOutBack = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

// ---- Renderer / scene ----
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(LEAD);
const FOV = 34;
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
let camDist = 20;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const visH = Math.max(VIEW_H, 6.6 / camera.aspect);
  camDist = (visH / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---- Sky: large flat dusk bands, leaded ----
(function buildSky() {
  const cols = [mix(AMBER, LEAD, 0.25), mix(AMBER, BRICK, 0.55), mix(BRICK, LEAD, 0.35), mix(BRICK, LEAD, 0.65), mix(LEAD, SAGE, 0.12), LEAD];
  const bandH = 5.5, y0 = -9;
  cols.forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(70, bandH), new THREE.MeshBasicMaterial({ color: c }));
    m.position.set(0, y0 + bandH * (i + 0.5), -6); scene.add(m);
    const l = new THREE.Mesh(new THREE.PlaneGeometry(70, 0.14), new THREE.MeshBasicMaterial({ color: LEAD }));
    l.position.set(0, y0 + bandH * i, -5.95); scene.add(l);
  });
  // desert ridge: flat sage panes
  const ridge = new THREE.Shape();
  ridge.moveTo(-30, -9); ridge.lineTo(-30, -2.8); ridge.lineTo(-9, -3.6); ridge.lineTo(-3.5, -2.9); ridge.lineTo(4, -3.8); ridge.lineTo(12, -2.7); ridge.lineTo(30, -3.4); ridge.lineTo(30, -9);
  const r = new THREE.Mesh(new THREE.ShapeGeometry(ridge), new THREE.MeshBasicMaterial({ color: mix(SAGE, LEAD, 0.72) }));
  r.position.z = -5.5; scene.add(r);
})();

// ---- Counter (3D object, UI home; dials arrive in M2) ----
const hudCanvas = document.createElement('canvas'); hudCanvas.width = 720; hudCanvas.height = 240;
const hudTex = new THREE.CanvasTexture(hudCanvas); hudTex.colorSpace = THREE.SRGBColorSpace;
(function buildCounter() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(16, 2.4, 3), new THREE.MeshBasicMaterial({ color: WALNUT }));
  box.position.set(0, COUNTER_TOP - 1.2, 0.3); g.add(box);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.16, 3.1), new THREE.MeshBasicMaterial({ color: mix(WALNUT, CREAM, 0.3) }));
  lip.position.set(0, COUNTER_TOP, 0.3); g.add(lip);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6, 2), new THREE.MeshBasicMaterial({ map: hudTex, transparent: true }));
  face.position.set(0, COUNTER_TOP - 1.2, 1.81); g.add(face);
  scene.add(g);
  // pole stub
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2, 0.45), new THREE.MeshBasicMaterial({ color: mix(LEAD, SAGE, 0.2) }));
  pole.position.set(0, SIGN.bottom - 0.9, -0.3); scene.add(pole);
})();

// ---- Pane textures: grayscale glass (base, offset radial blob, 20 faint streaks) ----
const paneTextures = [];
for (let i = 0; i < 8; i++) {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 96, 96);
  const bx = rand(20, 76), by = rand(20, 76);
  const gr = x.createRadialGradient(bx, by, 2, bx, by, rand(40, 70));
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(120,120,120,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 96, 96);
  for (let s = 0; s < 20; s++) {
    x.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.10)';
    x.lineWidth = rand(0.5, 1.6); x.beginPath();
    const sx = rand(-10, 96), sy = rand(0, 96); x.moveTo(sx, sy); x.lineTo(sx + rand(20, 60), sy + rand(-12, 12)); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; paneTextures.push(t);
}
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,200,120,1)'); g.addColorStop(0.5, 'rgba(232,137,43,0.5)'); g.addColorStop(1, 'rgba(232,137,43,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();

// ---- Sign ----
let sign = null;
const leadMat = new THREE.MeshBasicMaterial({ color: LEAD });
const hiMat = new THREE.MeshBasicMaterial({ color: CREAM });
const UNLIT = new THREE.Color(SAGE).multiplyScalar(0.35), LIT = new THREE.Color(AMBER);

function segmentMesh(a, b, thick, depth, mat, z) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len + thick * 0.6, thick, depth), mat);
  m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, z);
  m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
  return m;
}
function pointInPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function buildSign() {
  if (sign) { scene.remove(sign.group); sign.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  const group = new THREE.Group();
  const { cols, rows, w, h, cx, bottom } = SIGN;
  const joints = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const edge = r === 0 || c === 0 || r === rows || c === cols;
    const jx = edge && (c === 0 || c === cols) ? 0 : rand(-0.28, 0.28);
    const jy = edge && (r === 0 || r === rows) ? 0 : rand(-0.28, 0.28);
    joints.push({ x: cx - w / 2 + (c / cols) * w + jx, y: bottom + (r / rows) * h + jy, z: 0 });
  }
  const J = (r, c) => joints[r * (cols + 1) + c];
  // cabinet behind the glass: the sign has real depth
  const cab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.5), new THREE.MeshBasicMaterial({ color: mix(LEAD, BRICK, 0.2) }));
  cab.position.set(cx, bottom + h / 2, -0.35); group.add(cab);
  const panes = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const poly = [J(r, c), J(r, c + 1), J(r + 1, c + 1), J(r + 1, c)];
    const shape = new THREE.Shape(poly.map(p => new THREE.Vector2(p.x, p.y)));
    const geo = new THREE.ShapeGeometry(shape);
    const xs = poly.map(p => p.x), ys = poly.map(p => p.y);
    const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - minx) / (maxx - minx), (pos.getY(i) - miny) / (maxy - miny));
    const mat = new THREE.MeshBasicMaterial({ color: UNLIT.clone(), map: paneTextures[(Math.random() * 8) | 0] });
    const mesh = new THREE.Mesh(geo, mat); mesh.position.z = -0.08; group.add(mesh);
    const gw = (maxx - minx) * 2.1, gh = (maxy - miny) * 2.1;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshBasicMaterial({
      map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set((minx + maxx) / 2, (miny + maxy) / 2, 0.2); group.add(glow);
    panes.push({ poly, mesh, glow, lit: false, litAt: 0 });
  }
  // lead lines + cream highlight
  const edges = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    if (c < cols) edges.push([J(r, c), J(r, c + 1), r === 0 || r === rows]);
    if (r < rows) edges.push([J(r, c), J(r + 1, c), c === 0 || c === cols]);
  }
  for (const [a, b, border] of edges) {
    group.add(segmentMesh(a, b, border ? 0.17 : 0.1, 0.16, leadMat, 0));
    group.add(segmentMesh(a, b, 0.018, 0.02, hiMat, 0.085));
  }
  for (const j of joints) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), leadMat); s.position.set(j.x, j.y, 0.04); group.add(s);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), hiMat); hl.position.set(j.x - 0.04, j.y + 0.04, 0.14); group.add(hl);
  }
  scene.add(group);
  sign = { group, joints, panes, litCount: 0, shudder: 0 };
}

// ---- Moth: small leaded pieces ----
const moth = new THREE.Group();
const wingL = new THREE.Group(), wingR = new THREE.Group();
(function buildMoth() {
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.05); wingShape.lineTo(0.32, 0.26); wingShape.lineTo(0.42, -0.02); wingShape.lineTo(0.26, -0.22); wingShape.lineTo(0, -0.1); wingShape.closePath();
  const wingGeo = new THREE.ShapeGeometry(wingShape);
  const inner = new THREE.Shape();
  inner.moveTo(0.03, 0.03); inner.lineTo(0.24, 0.17); inner.lineTo(0.3, -0.01); inner.lineTo(0.03, -0.06); inner.closePath();
  const innerGeo = new THREE.ShapeGeometry(inner);
  for (const [grp, dir] of [[wingL, -1], [wingR, 1]]) {
    const outline = new THREE.Mesh(wingGeo, new THREE.MeshBasicMaterial({ color: LEAD, side: THREE.DoubleSide }));
    outline.scale.set(1.12, 1.18, 1); outline.position.z = -0.005;
    const pane = new THREE.Mesh(wingGeo, new THREE.MeshBasicMaterial({ color: CREAM, side: THREE.DoubleSide }));
    const pane2 = new THREE.Mesh(innerGeo, new THREE.MeshBasicMaterial({ color: AMBER, side: THREE.DoubleSide })); pane2.position.z = 0.004;
    grp.add(outline, pane, pane2); grp.scale.x = dir; moth.add(grp);
  }
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.2, 4, 8), new THREE.MeshBasicMaterial({ color: LEAD }));
  moth.add(body);
  moth.position.z = 0.3; moth.scale.setScalar(1.15); scene.add(moth);
})();
const glowSprite = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({
  map: glowTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
glowSprite.position.z = 0.28; scene.add(glowSprite);

// ---- Tether wire (copper foil, sagging, damped spring) ----
const wireMat = new THREE.MeshBasicMaterial({ color: COPPER });
let wire = null;
const sagSpring = { x: 0, v: 0 };
function updateWire(show, a, b, slackTarget, dt) {
  if (wire) { scene.remove(wire); wire.geometry.dispose(); wire = null; }
  if (!show) return;
  sagSpring.v += ((slackTarget - sagSpring.x) * 180 - sagSpring.v * 9) * dt;
  sagSpring.x += sagSpring.v * dt;
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sagSpring.x * 4 * t * (1 - t), 0.2));
  }
  wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.022, 5, false), wireMat);
  scene.add(wire);
}

// ---- Game state ----
const S = { mode: 'free', clock: START_CLOCK, chain: 0, lastLit: -99, joint: null, L: 2, foldT: 0, releaseT: 9, overT: 0,
            p: new THREE.Vector2(0, 0.5), v: new THREE.Vector2(1.5, 0), holding: false, time: 0, runs: 0, glow: 0, paused: false };

function newRun() {
  buildSign();
  S.mode = 'free'; S.clock = START_CLOCK; S.chain = 0; S.joint = null; S.overT = 0;
  S.p.set(0, 0.2); S.v.set(1.2, 1);
  S.runs++;
}
newRun();

// ---- Input: one button (pointer, touch, Space) ----
function hold(v) { S.holding = v; if (!v) release(); }
addEventListener('pointerdown', e => { e.preventDefault(); hold(true); });
addEventListener('pointerup', () => hold(false));
addEventListener('pointercancel', () => hold(false));
addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) hold(true); } });
addEventListener('keyup', e => { if (e.code === 'Space') hold(false); });
addEventListener('blur', () => { S.paused = true; S.holding = false; release(); });
addEventListener('focus', () => { S.paused = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) S.paused = true; else S.paused = false; });

function nearestJoint() {
  let best = null, bd = TETHER_RANGE;
  for (const j of sign.joints) { const d = Math.hypot(j.x - S.p.x, j.y - S.p.y); if (d < bd) { bd = d; best = j; } }
  return best;
}
function release() {
  if (S.mode === 'tether' || S.mode === 'folding') {
    if (S.mode === 'tether') { S.v.multiplyScalar(1.18); S.releaseT = 0; }
    S.mode = 'free'; S.joint = null;
  }
}

function lightPane(p) {
  p.lit = true; p.litAt = S.time; sign.litCount++;
  S.chain = (S.time - S.lastLit < 2.6) ? S.chain + 1 : 1;
  S.lastLit = S.time;
  S.clock += 0.8 + 0.3 * Math.min(S.chain, 8);
  if (sign.litCount === sign.panes.length) { S.clock += 8; sign.shudder = 1; setTimeout(() => S.mode !== 'over' && newRun(), 900); }
}

// ---- Update ----
function update(dt) {
  S.time += dt;
  if (S.mode === 'over') {
    S.overT += dt;
    S.v.y -= GRAVITY * 0.4 * dt; S.v.x *= 0.96; S.p.addScaledVector(S.v, dt);
    if (S.p.y < FLOOR_Y) { S.p.y = FLOOR_Y; S.v.set(0, 0); }
    if (S.overT > 3.2) newRun();
    return;
  }
  if (S.holding && S.mode === 'free') {
    const j = nearestJoint();
    if (j) { S.mode = 'folding'; S.foldT = 0; S.joint = j; }
  }
  if (S.mode === 'folding') {
    S.foldT += dt * 1000;
    if (S.foldT >= FOLD_MS) {
      S.mode = 'tether';
      S.L = Math.max(0.7, Math.hypot(S.joint.x - S.p.x, S.joint.y - S.p.y));
      sagSpring.x = 0.5; sagSpring.v = 0;
    }
  }
  // physics
  S.v.y -= GRAVITY * dt;
  S.v.multiplyScalar(1 - 0.12 * dt);
  S.p.addScaledVector(S.v, dt);
  if (S.mode === 'tether') {
    S.L = Math.max(0.9, S.L - 0.35 * dt);
    const dx = S.p.x - S.joint.x, dy = S.p.y - S.joint.y, d = Math.hypot(dx, dy) || 1e-4;
    if (d > S.L) {
      const nx = dx / d, ny = dy / d;
      S.p.set(S.joint.x + nx * S.L, S.joint.y + ny * S.L);
      const vr = S.v.x * nx + S.v.y * ny;
      if (vr > 0) S.v.x -= vr * nx, S.v.y -= vr * ny;
    }
  }
  // bounds
  const lim = 3.4;
  if (S.p.x > lim) { S.p.x = lim; S.v.x *= -0.5; } else if (S.p.x < -lim) { S.p.x = -lim; S.v.x *= -0.5; }
  if (S.p.y > 5.2) { S.p.y = 5.2; S.v.y = Math.min(S.v.y, 0) * 0.5; }
  if (S.p.y < FLOOR_Y) { S.p.y = FLOOR_Y; S.v.y = Math.abs(S.v.y) * 0.45 + 1.2; S.v.x *= 0.8; }
  // clock: ticks while airborne, slowly while tethered
  S.clock -= dt * (S.mode === 'tether' ? 0.25 : 1);
  // pane under the moth lights
  for (const p of sign.panes) if (!p.lit && pointInPoly(S.p, p.poly)) lightPane(p);
  if (S.clock <= 0) { S.clock = 0; S.mode = 'over'; S.overT = 0; S.glow += sign.litCount; S.joint = null; S.v.set(0, 0); S.holding = false; }
}

// ---- Visuals ----
function visuals(dt) {
  // panes: neon strike, two flickers then solid (180ms)
  for (const p of sign.panes) {
    let k = 0;
    if (p.lit) {
      const t = (S.time - p.litAt) * 1000;
      k = t < 180 ? ([1, 0.1, 1, 0.1, 1, 1][Math.min(5, Math.floor(t / 30))]) : 1;
    }
    p.mesh.material.color.copy(UNLIT).lerp(LIT, k);
    p.glow.material.opacity = k * 0.55;
  }
  sign.shudder = Math.max(0, sign.shudder - dt * 2.2);
  sign.group.rotation.z = Math.sin(S.time * 55) * 0.012 * sign.shudder;

  // moth
  moth.position.x = S.p.x; moth.position.y = S.p.y; glowSprite.position.x = S.p.x; glowSprite.position.y = S.p.y;
  const tgtTilt = S.mode === 'tether' ? Math.atan2(S.joint.x - S.p.x, S.joint.y - S.p.y) * -0.6 : THREE.MathUtils.clamp(-S.v.x * 0.08, -0.5, 0.5);
  moth.rotation.z += (tgtTilt - moth.rotation.z) * Math.min(1, dt * 10);
  S.releaseT += dt;
  let open;
  if (S.mode === 'folding') open = 1 - (S.foldT / FOLD_MS) * 0.85;       // anticipation: wings fold before latching
  else if (S.mode === 'tether') open = 0.15 + 0.1 * Math.abs(Math.sin(S.time * 6));
  else if (S.mode === 'over') open = 0.3;
  else {
    const flap = 0.55 + 0.45 * Math.cos(S.time * 26);
    const snap = S.releaseT < 0.25 ? easeOutBack(S.releaseT / 0.25) : 1;
    open = S.releaseT < 0.25 ? 0.15 + 0.85 * snap : flap;
  }
  wingL.scale.x = -open; wingR.scale.x = open;
  glowSprite.material.opacity = 0.35 + 0.25 * Math.sin(S.time * 4);

  // wire
  if (S.mode === 'tether' || S.mode === 'folding') {
    const dist = Math.hypot(S.joint.x - S.p.x, S.joint.y - S.p.y);
    updateWire(true, S.joint, S.p, (S.mode === 'folding' ? 0.4 : Math.max(0, S.L - dist) * 1.2 + 0.05), dt);
  } else updateWire(false);

  // camera: slight follow gives the sign real parallax
  const cx = S.p.x * 0.18, cy = S.p.y * 0.05 + 0.2;
  camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 3);
  camera.position.y += (cy - camera.position.y) * Math.min(1, dt * 3);
  camera.position.z = camDist;
  camera.lookAt(camera.position.x * 0.3, -0.1, 0);
}

// ---- Counter readout (placeholder, in-world; full UI in M2) ----
let hudTimer = 0;
function drawHud() {
  const x = hudCanvas.getContext('2d'), W = hudCanvas.width, H = hudCanvas.height;
  x.clearRect(0, 0, W, H);
  x.fillStyle = mix(WALNUT, LEAD, 0.3); x.fillRect(40, 30, 640, 170);
  x.strokeStyle = BRASS; x.lineWidth = 5; x.strokeRect(40, 30, 640, 170);
  // MOTH dial
  const dial = (cx, label, frac, txt) => {
    x.fillStyle = CREAM; x.beginPath(); x.arc(cx, 115, 62, 0, 7); x.fill();
    x.strokeStyle = LEAD; x.lineWidth = 4; x.stroke();
    x.strokeStyle = BRICK; x.lineWidth = 9; x.beginPath(); x.arc(cx, 115, 48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, frac)); x.stroke();
    x.fillStyle = LEAD; x.textAlign = 'center'; x.font = `26px ${FONT_BODY}`; x.fillText(txt, cx, 124);
    x.font = `15px ${FONT_BODY}`; x.fillText(label, cx, 154);
  };
  dial(170, 'MOTH', Math.min(1, S.clock / START_CLOCK), S.clock.toFixed(0));
  dial(360, 'SIGN', sign.litCount / sign.panes.length, `${sign.litCount}/${sign.panes.length}`);
  // key tag with chain count
  x.fillStyle = BRASS; x.beginPath(); x.roundRect(480, 60, 170, 110, 10); x.fill();
  x.fillStyle = LEAD; x.textAlign = 'center'; x.font = `18px ${FONT_BODY}`; x.fillText('CHAIN', 565, 92);
  x.font = `54px ${FONT_DISPLAY}`; x.fillText(String(S.chain), 565, 150);
  if (S.mode === 'over') { x.fillStyle = CREAM; x.font = `28px ${FONT_DISPLAY}`; x.fillText('FLAG FALLS', 360, 24); }
  hudTex.needsUpdate = true;
}

// ---- Loop ----
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!S.paused) update(dt);
  visuals(S.paused ? 0 : dt);
  hudTimer -= dt; if (hudTimer <= 0) { hudTimer = 0.1; drawHud(); }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
window.__vacancy = S;
});
