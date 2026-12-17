// Classic script (module scripts are blocked on file://); three.js is vendored in assets/ (three.min.js is the same r160 build as three.module.js).
(function () {
const THREE = window.THREE;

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

const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,200,120,1)'); g.addColorStop(0.5, 'rgba(232,137,43,0.5)'); g.addColorStop(1, 'rgba(232,137,43,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
// ---- Counter: the front desk (UI home). 3D objects; dials, key tag and register card are canvas textures ----
['20px Rye', '20px "Special Elite"'].forEach(f => document.fonts && document.fonts.load(f).catch(() => {}));
const mkTex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, t, x: c.getContext('2d') }; };
const basic = (color, extra) => new THREE.MeshBasicMaterial(Object.assign({ color }, extra));
const faceTex = mkTex(640, 256), tagTex = mkTex(128, 184), cardTex = mkTex(540, 350);
const desk = { pm: { x: 1, v: 0 }, ps: { x: 0.2, v: 0 }, cs: { x: 1, v: 0 }, ss: { x: 0, v: 0 }, flag: { x: 0, v: 0 }, tag: { x: 0, v: 0 },
               clack: 0, jarShown: 0, tagKey: '' };
(function buildCounter() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(16, 2.4, 3), basic(WALNUT));
  box.position.set(0, COUNTER_TOP - 1.2, 0.3); g.add(box);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.16, 3.1), basic(mix(WALNUT, CREAM, 0.3)));
  lip.position.set(0, COUNTER_TOP, 0.3); g.add(lip);
  // chess clock: walnut case, brass trim, two plungers
  const clock = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.5, 0.8), basic(mix(WALNUT, LEAD, 0.25)));
  clock.position.set(0, -4.5, 2.0); g.add(clock);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.07, 0.9), basic(BRASS)); trim.position.set(0, -3.74, 2.0); g.add(trim);
  const dface = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.28), new THREE.MeshBasicMaterial({ map: faceTex.t })); dface.position.set(0, -4.5, 2.41); g.add(dface);
  desk.plungers = [-1, 1].map(sx => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.55), basic(sx < 0 ? BRICK : BRASS)); p.position.set(sx * 1.0, -3.6, 2.0); g.add(p); return p; });
  // key tag, swings from the clock's corner
  desk.tagPivot = new THREE.Group(); desk.tagPivot.position.set(1.52, -3.9, 2.5);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.89), new THREE.MeshBasicMaterial({ map: tagTex.t, transparent: true }));
  tag.position.y = -0.46; desk.tagPivot.add(tag); g.add(desk.tagPivot);
  // mason jar of glow
  const jar = new THREE.Group(); jar.position.set(-2.5, -3.0, 1.2);
  jar.add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 16), basic(CREAM, { transparent: true, opacity: 0.22 })));
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.78, 16), basic(AMBER)); fill.geometry.translate(0, 0.39, 0);
  fill.position.y = -0.39; fill.scale.y = 0.1; jar.add(fill); desk.fill = fill;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.12, 16), basic(BRASS)); lid.position.y = 0.5; jar.add(lid);
  const jarGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
  jarGlow.position.z = 0.5; jar.add(jarGlow); desk.jarGlow = jarGlow;
  g.add(jar);
  desk.stream = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1, 0.07), basic(AMBER)); desk.stream.position.set(-2.5, -2.0, 1.4); desk.stream.visible = false; g.add(desk.stream);
  // postcard rack: one card per motel
  const rack = new THREE.Group(); rack.position.set(2.55, -3.1, 1.2);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.06), basic(mix(WALNUT, CREAM, 0.15))); back.position.set(0, 0.1, -0.2); rack.add(back);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.5), basic(WALNUT)); base.position.y = -0.3; rack.add(base);
  const skies = [[AMBER, BRICK], [BRICK, LEAD], [SAGE, AMBER], [CREAM, SAGE]];
  desk.cards = skies.map((s, i) => {
    const t = mkTex(96, 64), x = t.x;
    x.fillStyle = s[0]; x.fillRect(0, 0, 96, 40); x.fillStyle = s[1]; x.beginPath(); x.moveTo(0, 64); x.lineTo(0, 40); x.lineTo(30, 30); x.lineTo(60, 42); x.lineTo(96, 34); x.lineTo(96, 64); x.fill();
    x.fillStyle = CREAM; x.beginPath(); x.arc(70, 16, 8, 0, 7); x.fill(); x.strokeStyle = LEAD; x.lineWidth = 5; x.strokeRect(0, 0, 96, 64);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), new THREE.MeshBasicMaterial({ map: t.t }));
    m.position.set(-0.12 + i * 0.1, -0.06 + i * 0.11, -0.12 + i * 0.07); m.rotation.z = (i - 1.5) * 0.06; rack.add(m); return m; });
  g.add(rack);
  // specimen board on the wall behind the desk
  const bt = mkTex(150, 190), bx = bt.x;
  bx.fillStyle = WALNUT; bx.fillRect(0, 0, 150, 190); bx.fillStyle = mix(CREAM, WALNUT, 0.15); bx.fillRect(10, 10, 130, 170);
  [[75, 55, true], [75, 105, false], [75, 150, false]].forEach(([cx, cy, on]) => {
    bx.strokeStyle = LEAD; bx.lineWidth = 3; bx.fillStyle = on ? AMBER : 'rgba(43,29,42,0.12)';
    for (const d of [-1, 1]) { bx.beginPath(); bx.moveTo(cx, cy); bx.lineTo(cx + d * 40, cy - 16); bx.lineTo(cx + d * 46, cy + 6); bx.lineTo(cx + d * 24, cy + 20); bx.closePath(); bx.fill(); if (on) bx.stroke(); }
    bx.fillStyle = LEAD; bx.fillRect(cx - 3, cy - 10, 6, 28);
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.95), new THREE.MeshBasicMaterial({ map: bt.t })); board.position.set(-2.85, -1.75, -0.8); scene.add(board);
  // register card (slides out of the drawer at the end)
  desk.card = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), new THREE.MeshBasicMaterial({ map: cardTex.t })); desk.card.visible = false; g.add(desk.card);
  scene.add(g);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2, 0.45), basic(mix(LEAD, SAGE, 0.2)));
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
  sign = { group, joints, panes, litCount: 0, shudder: 0, noAt: 0, dim: 1 };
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
const store = { get: (k, d) => { try { return +localStorage.getItem('vacancy.' + k) || d; } catch (e) { return d; } },
                set: (k, v) => { try { localStorage.setItem('vacancy.' + k, v); } catch (e) {} } };
const S = { mode: 'title', titleT: 0, tapped: false, clock: START_CLOCK, chain: 0, best: 0, lastLit: -99, joint: null, L: 2, foldT: 0, releaseT: 9, overT: 0,
            p: new THREE.Vector2(-4.6, 1.6), v: new THREE.Vector2(0, 0), holding: false, time: 0, runs: 0, paused: false,
            glow: store.get('glow', 0), motel: store.get('motel', 1), cardT: -1, fileT: 0, filing: false, feats: [], earned: 0, endLit: 0, endTotal: 24 };
const TITLE_HOVER = { x: 0.4, y: 0.7 };
desk.jarShown = S.glow;

function newRun() {
  buildSign();
  S.mode = 'title'; S.titleT = 0; S.clock = START_CLOCK; S.chain = 0; S.best = 0; S.joint = null; S.overT = 0; S.cardT = -1; S.fileT = 0; S.filing = false;
  S.lastLit = -99; S.p.set(-4.6, 1.6); S.v.set(0, 0);
  S.runs++; desk.cs.x = 1; desk.ss.x = 0;
}
newRun();


// ---- Sound (WebAudio): transformer hum, neon buzz per pane, chess-clock clack, clunk ----
const AU = { ctx: null, master: null, hum: null };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = AU.ctx = new C(); AU.master = ctx.createGain(); AU.master.gain.value = 0.6; AU.master.connect(ctx.destination);
    const hg = AU.hum = ctx.createGain(); hg.gain.value = 0.0; hg.connect(AU.master);
    [60, 120, 180].forEach((f, i) => { const o = ctx.createOscillator(); o.type = i ? 'sine' : 'sawtooth'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = [0.05, 0.03, 0.012][i]; o.connect(g); g.connect(hg); o.start(); });
  } catch (e) { AU.ctx = null; }
}
function noiseBuf() {
  if (AU.nb) return AU.nb; const n = AU.ctx.sampleRate * 0.5, b = AU.ctx.createBuffer(1, n, AU.ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return AU.nb = b;
}
function tone(type, f0, f1, dur, vol, delay = 0) {
  if (!AU.ctx) return; const t = AU.ctx.currentTime + delay, o = AU.ctx.createOscillator(), g = AU.ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(freq, dur, vol, delay = 0) {
  if (!AU.ctx) return; const t = AU.ctx.currentTime + delay, s = AU.ctx.createBufferSource(), f = AU.ctx.createBiquadFilter(), g = AU.ctx.createGain();
  s.buffer = noiseBuf(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 3; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(t); s.stop(t + dur + 0.02);
}
const sfx = {
  clack() { noise(2400, 0.05, 0.5); tone('square', 900, 300, 0.04, 0.12); noise(1200, 0.07, 0.35, 0.09); },
  buzz(i) { const f = 220 * Math.pow(2, [0, 2, 4, 7, 9, 12][i % 6] / 12) * (i > 11 ? 2 : 1); tone('sawtooth', f, f * 0.98, 0.18, 0.07); tone('square', f * 2, f * 2, 0.06, 0.04, 0.03); noise(5000, 0.08, 0.08); },
  latch() { tone('triangle', 520, 380, 0.07, 0.12); },
  fling() { noise(1800, 0.18, 0.12); tone('sine', 300, 700, 0.14, 0.05); },
  clunk() { tone('sine', 90, 35, 0.5, 0.7); noise(300, 0.25, 0.5); tone('sawtooth', 110, 110, 0.9, 0.08, 0.1); },
  fall() { tone('triangle', 260, 70, 0.7, 0.18); noise(600, 0.2, 0.2, 0.55); },
  file() { noise(900, 0.15, 0.25); },
};
function audioFrame(dt) {
  if (!AU.ctx) return;
  const target = S.paused ? 0 : (S.mode === 'title' ? 0.4 : 0.9) * sign.dim;
  AU.hum.gain.value += (target - AU.hum.gain.value) * Math.min(1, dt * 4);
  if (S.paused && AU.ctx.state === 'running') AU.ctx.suspend(); else if (!S.paused && AU.ctx.state === 'suspended') AU.ctx.resume();
}

// ---- Input: one button (pointer, touch, Space) ----
function tap() { S.tapped = true; audioInit(); }
function hold(v) { S.holding = v; if (!v) release(); }
addEventListener('pointerdown', e => { e.preventDefault(); tap(); hold(true); });
addEventListener('pointerup', () => hold(false));
addEventListener('pointercancel', () => hold(false));
addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { tap(); hold(true); } } });
addEventListener('keyup', e => { if (e.code === 'Space') hold(false); });
addEventListener('blur', () => { S.paused = true; S.tapped = false; S.holding = false; release(); });
addEventListener('focus', () => { S.paused = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) S.paused = true; else S.paused = false; });

function nearestJoint() {
  let best = null, bd = TETHER_RANGE;
  for (const j of sign.joints) { const d = Math.hypot(j.x - S.p.x, j.y - S.p.y); if (d < bd) { bd = d; best = j; } }
  return best;
}
function release() {
  if (S.mode === 'tether' || S.mode === 'folding') {
    if (S.mode === 'tether') { S.v.multiplyScalar(1.18); S.releaseT = 0; sfx.fling(); kick(0.03); }
    S.mode = 'free'; S.joint = null;
  }
}

function lightPane(p) {
  p.lit = true; p.litAt = S.time; sign.litCount++;
  S.chain = (S.time - S.lastLit < 2.6) ? S.chain + 1 : 1;
  S.lastLit = S.time;
  S.best = Math.max(S.best, S.chain); desk.clack = 1; sfx.clack(); sfx.buzz(sign.litCount); kick(0.05); desk.tag.v += (Math.random() < 0.5 ? -1 : 1) * 5;
  S.clock += 0.8 + 0.3 * Math.min(S.chain, 8);
  if (sign.litCount === sign.panes.length) { S.clock += 8; sign.shudder = 1; sign.noAt = S.time; sign.ripple = { t0: S.time, x: S.p.x, y: S.p.y }; kick(0.35); setTimeout(sfx.clunk, 120); S.glow += 10; S.motel++; store.set('glow', S.glow); store.set('motel', S.motel); setTimeout(() => S.mode !== 'over' && newRun(), 2200); }
}

// ---- Update ----
function endRun() {
  sfx.fall(); S.mode = 'over'; S.overT = 0; S.cardT = -1.8; S.fileT = 0; S.filing = false; S.joint = null; S.holding = false; S.overFrom = S.p.clone();
  S.endLit = sign.litCount; S.endTotal = sign.panes.length; S.earned = sign.litCount + S.best;
  S.feats = []; if (S.endLit >= 1) S.feats.push('FIRST LIGHT'); if (S.best >= 5) S.feats.push('CHAIN OF 5'); if (S.endLit >= S.endTotal / 2) S.feats.push('HALF A SIGN');
  S.glow += S.earned; store.set('glow', S.glow);
}
function update(dt) {
  S.time += dt;
  const tapped = S.tapped; S.tapped = false;
  if (S.mode === 'title') {
    S.titleT += dt;
    const k = ease3((S.titleT - 1.2) / 2.2), t = S.titleT;
    const nx = -4.6 + (TITLE_HOVER.x + 4.6) * k, ny = 1.6 + (TITLE_HOVER.y - 1.6) * k + 0.35 * Math.sin(t * 9) * (1 - k) + 0.08 * Math.sin(t * 3) * k;
    S.v.set((nx - S.p.x) / dt, (ny - S.p.y) / dt); S.p.set(nx, ny);
    if (!tapped) return;
    S.p.set(TITLE_HOVER.x, TITLE_HOVER.y); S.v.set(0, 0); S.mode = 'free'; S.releaseT = 9;   // the first tap is the first tether
  }
  if (S.mode === 'over') {
    S.overT += dt; S.cardT += dt;
    const k = ease3(S.overT / 1.6);
    S.p.set(S.overFrom.x + (0 - S.overFrom.x) * k * 0.6 + Math.sin(S.overT * 3) * 0.25 * (1 - k), S.overFrom.y + (FLOOR_Y - S.overFrom.y) * k);
    S.v.set(Math.cos(S.overT * 3) * 0.3 * (1 - k), -2 * (1 - k));
    if (S.filing) { S.fileT += dt; if (S.fileT > 0.5) newRun(); }
    else if (tapped && S.cardT > 1.0) { S.filing = true; S.fileT = 0; sfx.file(); }
    return;
  }
  if (S.holding && S.mode === 'free') {
    const j = nearestJoint();
    if (j) { S.mode = 'folding'; S.foldT = 0; S.joint = j; }
  }
  if (S.mode === 'folding') {
    S.foldT += dt * 1000;
    if (S.foldT >= FOLD_MS) {
      S.mode = 'tether'; sfx.latch(); kick(0.02);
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
  if (S.clock <= 0) { S.clock = 0; endRun(); }
}

// ---- Juice: camera shake, moth trail, completion ripple ----
let shake = 0; const kick = a => { shake = Math.min(0.4, shake + a); };
const trail = [];
for (let i = 0; i < 12; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.z = 0.25; scene.add(m); trail.push({ m, age: 9 });
}
let trailI = 0, trailAcc = 0;
function updateTrail(dt) {
  trailAcc += dt;
  if (trailAcc > 0.03 && (S.mode === 'free' || S.mode === 'tether') && S.v.length() > 2) { trailAcc = 0; const t = trail[trailI++ % trail.length]; t.age = 0; t.m.position.x = S.p.x; t.m.position.y = S.p.y; }
  for (const t of trail) { t.age += dt; const k = Math.max(0, 1 - t.age / 0.4); t.m.material.opacity = k * 0.35 * sign.dim; t.m.scale.setScalar(0.4 + k * 0.8); }
}

// ---- Visuals ----
function visuals(dt, rdt) {
  sign.dim += ((S.paused ? 0.4 : 1) - sign.dim) * Math.min(1, rdt * 5);
  const dim = sign.dim;
  // panes: neon strike, two flickers then solid (180ms)
  for (const p of sign.panes) {
    let k = 0;
    if (p.lit) {
      const t = (S.time - p.litAt) * 1000;
      k = t < 180 ? ([1, 0.1, 1, 0.1, 1, 1][Math.min(5, Math.floor(t / 30))]) : 1;
    }
    p.mesh.material.color.copy(UNLIT).lerp(LIT, k).multiplyScalar(dim);
    let rip = 0;
    if (sign.ripple) { const c = p.mesh.position, px = (p.poly[0].x + p.poly[2].x) / 2, py = (p.poly[0].y + p.poly[2].y) / 2;
      const d = Math.hypot(px - sign.ripple.x, py - sign.ripple.y), w = (S.time - sign.ripple.t0) * 9 - d; rip = Math.max(0, 1 - Math.abs(w) / 1.4) * 0.6; }
    p.mesh.material.color.addScalar(rip * 0.25);
    p.glow.material.opacity = (k * 0.55 + rip) * dim;
  }
  sign.shudder = Math.max(0, sign.shudder - dt * 2.2);
  drawBanner(dim);
  updateTrail(dt);
  sign.group.rotation.z = Math.sin(S.time * 55) * 0.012 * sign.shudder;

  // moth
  moth.position.x = S.p.x; moth.position.y = S.p.y; glowSprite.position.x = S.p.x; glowSprite.position.y = S.p.y;
  const tgtTilt = S.mode === 'tether' ? Math.atan2(S.joint.x - S.p.x, S.joint.y - S.p.y) * -0.6 : THREE.MathUtils.clamp(-S.v.x * 0.08, -0.5, 0.5);
  moth.rotation.z += (tgtTilt - moth.rotation.z) * Math.min(1, dt * 10);
  S.releaseT += dt;
  let open;
  if (S.mode === 'folding') open = 1 - (S.foldT / FOLD_MS) * 0.85;       // anticipation: wings fold before latching
  else if (S.mode === 'tether') open = 0.15 + 0.1 * Math.abs(Math.sin(S.time * 6));
  else if (S.mode === 'over') open = 0.15 + 0.25 * Math.max(0, 1 - S.overT / 1.6);
  else {
    const flap = 0.55 + 0.45 * Math.cos(S.time * 26);
    const snap = S.releaseT < 0.25 ? easeOutBack(S.releaseT / 0.25) : 1;
    open = S.releaseT < 0.25 ? 0.15 + 0.85 * snap : flap;
  }
  wingL.scale.x = -open; wingR.scale.x = open;
  glowSprite.material.opacity = (0.35 + 0.25 * Math.sin(S.time * 4)) * dim;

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
  shake = Math.max(0, shake - dt * 1.6);
  camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake;
  camera.lookAt(camera.position.x * 0.3, -0.1, 0);
}

// ---- Desk drawing + animation (all UI lives here) ----
const spring = (s, target, dt, k = 150, d = 9) => { s.v += ((target - s.x) * k - s.v * d) * dt; s.x += s.v * dt; };
const ease3 = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

function drawDial(x, cx, cy, label, frac, sector, txt) {
  const r = 84;
  x.fillStyle = BRASS; x.beginPath(); x.arc(cx, cy, r + 7, 0, 7); x.fill();
  x.fillStyle = CREAM; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  const a = -Math.PI / 2 + Math.PI * 2 * Math.min(1, Math.max(0, frac));
  if (sector) { x.fillStyle = mix(AMBER, CREAM, 0.35); x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r - 6, -Math.PI / 2, a); x.closePath(); x.fill(); }
  else { x.strokeStyle = BRICK; x.lineWidth = 9; x.beginPath(); x.arc(cx, cy, r - 10, -Math.PI / 2 + Math.PI * 2 * 0.8, Math.PI * 1.5); x.stroke(); }
  x.strokeStyle = LEAD; x.lineWidth = 3;
  for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.cos(t) * (r - 4), cy + Math.sin(t) * (r - 4)); x.lineTo(cx + Math.cos(t) * (r - 15), cy + Math.sin(t) * (r - 15)); x.stroke(); }
  x.fillStyle = LEAD; x.textAlign = 'center'; x.font = `17px ${FONT_BODY}`; x.fillText(label, cx, cy + 34); x.font = `15px ${FONT_BODY}`; x.fillText(txt, cx, cy + 56);
  x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22)); x.stroke();
  x.beginPath(); x.arc(cx, cy, 8, 0, 7); x.fill();
}
function drawFace() {
  const x = faceTex.x; x.clearRect(0, 0, 640, 256);
  x.fillStyle = mix(WALNUT, LEAD, 0.3); x.fillRect(0, 0, 640, 256);
  x.strokeStyle = BRASS; x.lineWidth = 6; x.strokeRect(5, 5, 630, 246);
  drawDial(x, 165, 135, 'MOTH', desk.cs.x, false, Math.ceil(S.clock) + 's');
  drawDial(x, 475, 135, 'SIGN', desk.ss.x, true, `${sign.litCount}/${sign.panes.length}`);
  // the flag on the MOTH dial: falls when the time is out
  x.save(); x.translate(165 - 14, 135 - 98); x.rotate(Math.max(0, desk.flag.x) * 1.5);
  x.fillStyle = BRICK; x.strokeStyle = LEAD; x.lineWidth = 3; x.fillRect(0, -16, 30, 16); x.strokeRect(0, -16, 30, 16); x.restore();
  faceTex.t.needsUpdate = true;
}
function drawTag(n) {
  const x = tagTex.x; x.clearRect(0, 0, 128, 184);
  x.fillStyle = BRASS; x.strokeStyle = LEAD; x.lineWidth = 5; x.beginPath(); x.roundRect(8, 24, 112, 152, 22); x.fill(); x.stroke();
  x.fillStyle = LEAD; x.beginPath(); x.arc(64, 44, 8, 0, 7); x.fill();
  x.strokeStyle = COPPER; x.lineWidth = 4; x.beginPath(); x.arc(64, 14, 12, 0, 7); x.stroke();
  x.textAlign = 'center'; x.font = `16px ${FONT_BODY}`; x.fillText('CHAIN', 64, 82);
  x.font = `62px ${FONT_DISPLAY}`; x.fillText(String(n), 64, 150);
  tagTex.t.needsUpdate = true;
}
function drawCard(t) {
  const x = cardTex.x, W = 540, H = 350;
  x.fillStyle = CREAM; x.fillRect(0, 0, W, H);
  x.strokeStyle = LEAD; x.lineWidth = 4; x.strokeRect(8, 8, W - 16, H - 16);
  x.textAlign = 'center'; x.fillStyle = BRICK; x.font = `34px ${FONT_DISPLAY}`; x.fillText('GUEST REGISTER', W / 2, 62);
  x.fillStyle = LEAD; x.font = `16px ${FONT_BODY}`; x.fillText(`MOTEL No. ${S.motel}   -   ONE DUSK`, W / 2, 90);
  x.lineWidth = 2; x.beginPath(); x.moveTo(30, 104); x.lineTo(W - 30, 104); x.stroke();
  const lines = [`PANES LIT ...... ${S.endLit}/${S.endTotal}`, `BEST CHAIN ..... ${S.best}`, `GLOW EARNED .... +${S.earned}`];
  let n = Math.floor(Math.max(0, t) * 55); x.textAlign = 'left'; x.font = `25px ${FONT_BODY}`;
  lines.forEach((l, i) => { const s = l.slice(0, Math.max(0, n)); n -= l.length + 4; x.fillText(s, 40, 146 + i * 40); });
  x.textAlign = 'center';
  if (!S.feats.length && t > 1.4) { x.font = `18px ${FONT_BODY}`; x.fillText('NO FEATS THIS DUSK. THE LIGHT WAS ON, THOUGH.', W / 2, 290); }
  S.feats.forEach((f, i) => {
    const st = 1.4 + i * 0.35; if (t < st) return;
    const k = Math.min(1, (t - st) / 0.18), sc = 1.7 - 0.7 * k;
    x.save(); x.translate(100 + i * 170, 285); x.rotate(-0.12 + i * 0.1); x.scale(sc, sc); x.globalAlpha = k;
    x.strokeStyle = BRICK; x.fillStyle = BRICK; x.lineWidth = 4; x.strokeRect(-72, -26, 144, 52);
    x.font = `17px ${FONT_DISPLAY}`; x.fillText(f, 0, 6); x.restore();
  });
  if (t > 1.0 && !S.filing && Math.sin(t * 5) > -0.3) { x.fillStyle = LEAD; x.font = `15px ${FONT_BODY}`; x.fillText('TAP TO FILE IT IN THE DRAWER', W / 2, 336); }
  cardTex.t.needsUpdate = true;
}
function animateDesk(dt) {
  const over = S.mode === 'over', pausedNow = S.paused;
  const run = S.mode === 'free' || S.mode === 'tether' || S.mode === 'folding';
  desk.clack = Math.max(0, desk.clack - dt * 3.5);
  const c = Math.sin(Math.min(1, desk.clack) * Math.PI * 0.5);
  let tm = 0.85, ts = 0.85;
  if (pausedNow) tm = ts = 0.5; else if (over) { tm = 0.0; ts = 1; } else if (run) { tm = 1 - 0.65 * c; ts = 0.2 + 0.65 * c; }
  spring(desk.pm, tm, dt, 260, 16); spring(desk.ps, ts, dt, 260, 16);
  desk.plungers[0].position.y = -3.76 + 0.2 * desk.pm.x; desk.plungers[1].position.y = -3.76 + 0.2 * desk.ps.x;
  spring(desk.cs, Math.min(1, S.clock / START_CLOCK), dt, 140, 9);   // the hand ticks back with overshoot
  spring(desk.ss, sign.litCount / sign.panes.length, dt, 140, 9);
  spring(desk.flag, over ? 1 : 0, dt, 90, 8);
  spring(desk.tag, 0, dt, 70, 2.4); desk.tagPivot.rotation.z = desk.tag.x;
  const ch = (S.time - S.lastLit < 2.6) ? S.chain : 0;
  if (String(ch) !== desk.tagKey) { desk.tagKey = String(ch); drawTag(ch); }
  drawFace();
  // jar
  const pouring = over && S.cardT > 1.0 && desk.jarShown < S.glow - 0.05;
  if (pouring) desk.jarShown = Math.min(S.glow, desk.jarShown + dt * 22);
  else if (!over) desk.jarShown = S.glow;
  desk.fill.scale.y = Math.max(0.06, 0.1 + 0.9 * Math.min(1, desk.jarShown / 200));
  desk.jarGlow.material.opacity = 0.2 + 0.5 * Math.min(1, desk.jarShown / 200) + (pouring ? 0.25 : 0);
  desk.stream.visible = pouring; if (pouring) { desk.stream.scale.y = 1.2; desk.stream.position.y = -2.0 + Math.sin(S.time * 40) * 0.02; }
  desk.cards.forEach((m, i) => m.visible = i < Math.min(4, S.motel));
  // register card
  if (over && S.cardT > -0.01 || S.filing) {
    desk.card.visible = true;
    const p = ease3(S.cardT / 0.7) * (1 - Math.pow(Math.min(1, S.fileT / 0.45), 3));
    desk.card.position.set(0, -4.6 + 3.65 * p, 1.0 + 1.6 * p); desk.card.rotation.z = -0.03 * p;
    drawCard(S.cardT);
  } else desk.card.visible = false;
}

// ---- The motel sign's banner: VACANCY buzzes on letter by letter; NO ignites on completion ----
const banner = mkTex(880, 300);
const bannerMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.5), new THREE.MeshBasicMaterial({ map: banner.t }));
bannerMesh.position.set(0, 4.55, -0.25); scene.add(bannerMesh);
let bannerKey = '';
const FLICK = [1, 0.1, 1, 0.1, 1, 1];
function letterB(i) {
  if (S.mode !== 'title') return 1;
  const t = (S.titleT - (0.5 + i * 0.33)) * 1000; if (t < 0) return 0;
  return t < 180 ? FLICK[Math.min(5, Math.floor(t / 30))] : 1;
}
function drawBanner(dim) {
  const word = 'VACANCY', bs = [...word].map((_, i) => letterB(i));
  const noB = sign.noAt > 0 ? (S.time - sign.noAt < 0.2 ? 0.1 : 1) : 0;
  const key = bs.join() + noB + dim.toFixed(2); if (key === bannerKey) return; bannerKey = key;
  const x = banner.x; x.clearRect(0, 0, 880, 300);
  x.fillStyle = mix(LEAD, BRICK, 0.2); x.fillRect(0, 0, 880, 300); x.strokeStyle = LEAD; x.lineWidth = 16; x.strokeRect(8, 8, 864, 284);
  x.strokeStyle = CREAM; x.lineWidth = 2; x.strokeRect(18, 18, 844, 264);
  const letter = (ch, cx, cy, size, b) => {
    b *= dim; x.font = `${size}px ${FONT_DISPLAY}`; x.textAlign = 'center';
    x.save(); x.shadowColor = AMBER; x.shadowBlur = 36 * b;
    x.fillStyle = mix(mix(BRICK, LEAD, 0.72), mix(BRICK, AMBER, 0.15), b); x.fillText(ch, cx, cy);
    if (b > 0.3) { x.shadowBlur = 0; x.strokeStyle = mix(BRICK, CREAM, b * 0.8); x.lineWidth = 2.5; x.strokeText(ch, cx, cy); } x.restore();
  };
  letter('NO', 130, 100, 70, noB);
  x.font = `128px ${FONT_DISPLAY}`; const adv = 112, x0 = 440 - adv * 3;
  [...word].forEach((ch, i) => letter(ch, x0 + i * adv, 245, 128, bs[i]));
  banner.t.needsUpdate = true;
}
// ---- Loop ----
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!S.paused) update(rdt);
  visuals(S.paused ? 0 : rdt, rdt);
  animateDesk(rdt);
  audioFrame(rdt);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
window.__vacancy = S;
})();
