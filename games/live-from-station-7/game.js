'use strict';
// ---------- constants ----------
const PAPER = '#F1EFE8', INK = '#2A2420', PRUSSIAN = '#557287', SAP = '#717F3B', GAMBOGE = '#D49A22';
const FONT_TEXT = '"Old Standard TT", serif', FONT_HAND = '"Pinyon Script", serif';
const W = 1280, H = 800, PM = 18;      // plate design size and platemark inset
const TIP_DEG = 45, DANGER_DEG = 30;
const CRUISE = 210;                    // internal speed units
const WORLD_K = 12 / 210;              // internal speed -> world units per second
const LANE = 5.2, CHUNK = 19, AHEAD = 105;
const SPECIES = {
  lichen: { latin: 'Xanthoria elegans', side: -1, w: 1.0 },
  moss:   { latin: 'Racomitrium lanuginosum', side: 1, w: 1.0 },
  pod:    { latin: 'Papaver radicatum', side: 0, w: 1.2 },
};

(async function main() {
const THREE = await import('three');
THREE.ColorManagement.enabled = false;

// ---------- helpers ----------
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = t => 1 - Math.pow(1 - t, 3);
const rad = d => d * Math.PI / 180;
const C = h => new THREE.Color(h);

// 2D engraving helpers (paper, plumb scale, frost, test card)
function lens(c, x0, y0, x1, y1, w) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l * w, ny = dx / l * w;
  c.moveTo(x0, y0); c.quadraticCurveTo(mx + nx, my + ny, x1, y1); c.quadraticCurveTo(mx - nx, my - ny, x0, y0);
}
function blob(c, cx, cy, rx, ry, seed, n = 9) {
  const p = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = 1 + (rnd(seed + i * 7.1) - 0.5) * 0.32; p.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]); }
  c.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2); }
  c.closePath();
}
function wash2d(c, col, build) {
  c.save(); c.translate(2, 1.5); c.beginPath(); build();
  c.globalAlpha = 0.55; c.fillStyle = col; c.fill();
  c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.8; c.lineWidth = 2; c.strokeStyle = col; c.stroke();
  c.restore();
}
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

// ---------- renderer ----------
const cv = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = false;
renderer.setClearColor(C(PAPER), 1);
// shared uniforms: every engraving shader reads the same objects
const U = {
  uScale: { value: 1 }, uRes: { value: new THREE.Vector2(W, H) },
  uLight: { value: new THREE.Vector3(-0.6, 0.8, 0.5).normalize() },
  uFar0: { value: 60 }, uFar1: { value: 100 },
  uPaper: { value: C(PAPER) }, uInk: { value: C(INK) }, uPrussian: { value: C(PRUSSIAN) },
};
function resize() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  const cw = Math.floor(W * s), ch = Math.floor(H * s);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(cw, ch, false);
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  const pr = renderer.getPixelRatio();
  U.uScale.value = cw * pr / W; U.uRes.value.set(cw * pr, ch * pr);
}
addEventListener('resize', resize); resize();

// ---------- engraving shaders ----------
const LINEFN = `
uniform float uScale;
float hline(vec2 p, float ang, float gap, float w) {
  vec2 d = vec2(cos(ang), sin(ang));
  float u = dot(p, d) / (gap * uScale);
  u += 0.10 * sin(dot(p, vec2(-d.y, d.x)) * 0.05 / uScale + gap);   // hand jitter
  float dpx = abs(fract(u) - 0.5) * gap * uScale;
  return clamp(w * uScale - dpx + 0.5, 0.0, 1.0);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;
const hatchVS = `
varying vec3 vN; varying vec3 vV; varying float vDepth;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  vec4 mv = viewMatrix * wp; vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const hatchFS = LINEFN + `
uniform vec3 uWash; uniform float uWashAmt; uniform float uBias;
uniform vec3 uLight, uPaper, uInk; uniform float uFar0, uFar1;
varying vec3 vN; varying vec3 vV; varying float vDepth;
void main() {
  vec3 N = normalize(vN);
  float tone = 0.5 + 0.5 * dot(N, uLight);
  float d = clamp((1.0 - tone) * 1.25 - 0.05 + uBias, 0.0, 1.0);
  vec2 p = gl_FragCoord.xy;
  float ink = 0.0;
  ink = max(ink, hline(p, 0.785, 3.8 - 1.6 * d, 0.30 + 1.0 * d) * smoothstep(0.10, 0.22, d));
  ink = max(ink, hline(p, -0.785, 4.0 - 1.0 * d, 0.30 + 0.9 * d) * smoothstep(0.52, 0.64, d));
  vec3 base = mix(uPaper, uWash, uWashAmt);
  float e = pow(1.0 - abs(dot(N, normalize(vV))), 3.0);
  base = mix(base, uWash * 0.8, e * 0.7 * uWashAmt);
  vec3 col = mix(base, uInk, ink);
  col = mix(col, uPaper, smoothstep(uFar0, uFar1, vDepth));
  gl_FragColor = vec4(col, 1.0);
}`;
const hullVS = `
uniform vec2 uRes; uniform float uScale; varying float vDepth;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0); vDepth = -mv.z;
  vec4 p = projectionMatrix * mv;
  vec3 n = normalize(normalMatrix * normal); vec2 o = n.xy; float l = length(o);
  o = l > 0.001 ? o / l : vec2(0.0);
  p.xy += o * 1.3 * uScale * 2.0 / uRes * p.w;
  gl_Position = p;
}`;
const inkFS = `
uniform vec3 uPaper, uInk; uniform float uFar0, uFar1; varying float vDepth;
void main() { gl_FragColor = vec4(mix(uInk, uPaper, smoothstep(uFar0, uFar1, vDepth)), 1.0); }`;
const edgeVS = `varying float vDepth; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vDepth=-mv.z; gl_Position = projectionMatrix*mv; }`;
const hullMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: hullVS, fragmentShader: inkFS, side: THREE.BackSide });
const edgeMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: edgeVS, fragmentShader: inkFS });
const hatchCache = {};
function hatchMat(wash, bias) {
  const k = wash + '|' + bias;
  return hatchCache[k] || (hatchCache[k] = new THREE.ShaderMaterial({
    uniforms: { ...U, uWash: { value: C(wash || PAPER) }, uWashAmt: { value: wash ? 0.55 : 0 }, uBias: { value: bias } },
    vertexShader: hatchVS, fragmentShader: hatchFS,
  }));
}
const edgeCache = new Map();
function solid(geo, wash, o = {}) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, hatchMat(wash, o.bias || 0)));
  if (o.hull) g.add(new THREE.Mesh(geo, hullMat));
  if (o.edges) {
    if (!edgeCache.has(geo)) edgeCache.set(geo, new THREE.EdgesGeometry(geo, 30));
    g.add(new THREE.LineSegments(edgeCache.get(geo), edgeMat));
  }
  return g;
}
const geoSph = new THREE.SphereGeometry(1, 14, 10);
const geoHemi = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoCyl = new THREE.CylinderGeometry(1, 1, 1, 7);
function put(g, sx, sy, sz, x, y, z) { g.scale.set(sx, sy, sz); g.position.set(x, y, z); return g; }
const ell = (wash, sx, sy, sz, x, y, z) => put(solid(geoSph, wash, { hull: true }), sx, sy, sz, x, y, z);
const box = (sx, sy, sz, x, y, z, wash, bias) => put(solid(geoBox, wash, { edges: true, bias }), sx, sy, sz, x, y, z);
const cyl = (r, h, x, y, z, wash) => put(solid(geoCyl, wash, { edges: true }), r, h, r, x, y, z);

// ---------- scene ----------
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, W / H, 0.5, 700);
// sky: closely ruled Prussian lines by elevation, bare paper cloud gaps and haze at the horizon
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), new THREE.ShaderMaterial({
  uniforms: U, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uScale; uniform vec3 uPaper, uPrussian; varying vec3 vDir;
  void main(){
    vec3 dd = normalize(vDir); float el = dd.y; float az = atan(dd.x, -dd.z);
    float q = 170.0 * el + 300.0 * el * el;
    float fw = max(fwidth(q), 1e-5);
    float dpx = abs(fract(q) - 0.5) / fw;
    float t = clamp(el / 0.5, 0.0, 1.0);
    float cov = clamp((mix(0.55, 0.95, t)) * uScale - dpx + 0.5, 0.0, 1.0);
    cov *= smoothstep(1.8 * uScale, 3.2 * uScale, 1.0 / fw);
    float n = sin(az * 7.0 + el * 40.0) * sin(az * 3.1 - el * 23.0 + 1.0);
    cov *= 1.0 - smoothstep(0.35, 0.65, n * (1.0 - t));
    cov *= smoothstep(0.004, 0.035, el);
    gl_FragColor = vec4(mix(uPaper, uPrussian, cov * 0.85), 1.0);
  }`,
}));
sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
// ground: mostly bare snow with sparse wavy ink strokes, in four scales so line spacing stays readable
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `varying vec3 vW; void main(){ vec4 wp = modelMatrix*vec4(position,1.); vW = wp.xyz; gl_Position = projectionMatrix*viewMatrix*wp; }`,
  fragmentShader: `uniform vec3 uPaper, uInk; varying vec3 vW;` + LINEFN + `
  float layer(vec2 xz, float gap, float seed) {
    float x = xz.x, z = xz.y;
    float zc = z + 0.3 * gap * sin(x / (gap * 3.0) + seed * 1.7);
    float q = zc / gap; float fi = floor(q + 0.5);
    float fw = max(fwidth(q), 1e-5);
    float dpx = abs(q - fi) / fw;
    float seg = x / (gap * 3.0) + seed * 7.0;
    float keep = step(0.62, hash(vec2(floor(seg), fi + seed)));
    float swell = sin(3.14159 * fract(seg));
    float w = (0.25 + 0.6 * swell) * uScale;
    float cov = clamp(w - dpx + 0.5, 0.0, 1.0) * keep;
    float sp = 1.0 / fw;
    return cov * smoothstep(3.5 * uScale, 6.5 * uScale, sp) * (1.0 - smoothstep(45.0 * uScale, 90.0 * uScale, sp));
  }
  void main(){
    float ink = max(max(layer(vW.xz, 1.6, 0.0), layer(vW.xz, 6.4, 1.0)), max(layer(vW.xz, 25.6, 2.0), layer(vW.xz, 102.4, 3.0)));
    gl_FragColor = vec4(mix(uPaper, uInk, ink * 0.9), 1.0);
  }`,
}));
scene.add(ground);
// distant ridge: bare paper silhouette edged with close hatching
(function () {
  const pos = [], uv = [], idx = [], N = 100;
  for (let i = 0; i <= N; i++) {
    const x = -700 + i * 14, h = 12 + 6 * Math.sin(x / 210 + 1) + 4 * Math.sin(x / 83 + 2);
    pos.push(x, -4, 0, x, h, 0); uv.push(i / N, 0, i / N, 1);
    if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uPaper, uInk; varying vec2 vUv;` + LINEFN + `
    void main(){
      float d = 0.55 - vUv.y * 0.35;
      float ink = max(hline(gl_FragCoord.xy, 1.25, 3.0, 0.5 + 0.8 * d), hline(gl_FragCoord.xy, 0.0, 6.0, 0.4) * step(0.55, d));
      ink *= 1.0 - smoothstep(0.86, 0.97, vUv.y) ;
      gl_FragColor = vec4(mix(uPaper, uInk, ink), 1.0);
    }`,
  }));
  m.frustumCulled = false; ridge = m; scene.add(m);
})();
var ridge;

// shadows: cross-hatched blobs on the snow
const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const shadowMat = new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: `varying vec2 vUv; varying float vDepth; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vDepth=-mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 uInk; uniform float uFar0, uFar1; varying vec2 vUv; varying float vDepth;` + LINEFN + `
  void main(){
    vec2 c = vUv - 0.5; float r = length(c) * 2.0;
    r += 0.06 * sin(atan(c.y, c.x) * 5.0);
    if (r > 1.0) discard;
    float d = 1.0 - r * 0.7;
    float ink = max(hline(gl_FragCoord.xy, 0.785, 3.2, 0.4 + 0.7 * d), hline(gl_FragCoord.xy, -0.785, 3.6, 0.35 + 0.5 * d) * step(0.35, d));
    ink *= 1.0 - smoothstep(0.75, 1.0, r);
    ink *= 1.0 - smoothstep(uFar0, uFar1, vDepth);
    if (ink < 0.02) discard;
    gl_FragColor = vec4(uInk, ink * 0.8);
  }`,
});
function shadow(sx, sz) { const m = new THREE.Mesh(shadowGeo, shadowMat); m.scale.set(sx, 1, sz); m.position.y = 0.03; return m; }

// ---------- models ----------
function makeSpec(type) {
  const g = new THREE.Group();
  if (type === 'lichen') {
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(ell(SAP, 0.42, 0.15, 0.36, Math.cos(a) * 0.5, 0.13, Math.sin(a) * 0.4)); }
    g.add(ell(SAP, 0.5, 0.2, 0.42, 0, 0.17, 0));
  } else if (type === 'moss') {
    g.add(put(solid(geoHemi, SAP, { hull: true }), 0.95, 0.6, 0.85, 0, 0, 0));
    g.add(ell(SAP, 0.3, 0.2, 0.28, 0.5, 0.1, 0.2)); g.add(ell(SAP, 0.26, 0.18, 0.24, -0.45, 0.08, -0.3));
  } else {
    g.add(box(0.05, 1.0, 0.05, 0, 0.5, 0));
    g.add(ell(SAP, 0.4, 0.06, 0.12, -0.3, 0.12, 0.05)); g.add(ell(SAP, 0.4, 0.06, 0.12, 0.3, 0.14, -0.05));
    g.add(ell(GAMBOGE, 0.24, 0.3, 0.24, 0, 1.08, 0)); g.add(ell(GAMBOGE, 0.2, 0.26, 0.2, -0.3, 0.8, 0)); g.add(ell(GAMBOGE, 0.2, 0.26, 0.2, 0.3, 0.84, 0));
  }
  return g;
}
const hummockGeo = geoSph;
function makeBump() { const g = solid(hummockGeo, null, { hull: true, bias: 0.05 }); g.scale.set(1.6, 0.5, 1.2); return g; }

function makeSastrugi(sign) {          // a field of engraved wind-ridges, slanted toward the side the jolt throws you
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const r = solid(geoSph, null, { hull: true, bias: 0.3 });
    r.scale.set(1.9 - k * 0.12, 0.3, 0.34);
    r.position.set(sign * (k - 1.5) * 0.35, 0, (k - 1.5) * 0.85);
    r.rotation.y = sign * 0.22; g.add(r);
  }
  return g;
}

const sledge = new THREE.Group();     // origin at the runner soles: lean rolls about it
const body = new THREE.Group(); sledge.add(body);
for (const sx of [-1, 1]) {
  body.add(box(0.16, 0.14, 3.4, sx * 1.0, 0.1, 0.1, null, 0.1));
  const tip = box(0.16, 0.14, 0.9, sx * 1.0, 0.3, -1.75, null, 0.1); tip.rotation.x = 0.55; body.add(tip);
  body.add(box(0.1, 0.3, 0.12, sx * 1.0, 0.25, 0.9)); body.add(box(0.1, 0.3, 0.12, sx * 1.0, 0.25, -0.9));
}
body.add(box(2.6, 0.12, 3.2, 0, 0.45, 0, PRUSSIAN, 0.1));
for (const sx of [-1, 1]) {
  for (const sz of [-1.45, 1.45]) body.add(cyl(0.05, 0.85, sx * 1.25, 0.9, sz));
  body.add(box(0.08, 0.08, 2.95, sx * 1.25, 1.32, 0));
}
body.add(box(0.1, 2.0, 0.1, 0, 1.45, 1.4));
body.add(box(0.06, 0.95, 0.06, 0, 3.4, 1.4));
// pennant: streams with the wind; hangs when calm
const PN = 9, PLEN = 1.5, penPos = new Float32Array(PN * 2 * 3);
const penGeo = new THREE.BufferGeometry(); penGeo.setAttribute('position', new THREE.BufferAttribute(penPos, 3));
const pidx = []; for (let i = 0; i < PN - 1; i++) { const a = i * 2; pidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } penGeo.setIndex(pidx);
const penant = new THREE.Mesh(penGeo, new THREE.MeshBasicMaterial({ color: C('#E4C47A'), side: THREE.DoubleSide }));
const penLineGeo = new THREE.BufferGeometry(); const penLinePos = new Float32Array((PN * 2) * 3);
penLineGeo.setAttribute('position', new THREE.BufferAttribute(penLinePos, 3));
const penLine = new THREE.LineLoop(penLineGeo, new THREE.LineBasicMaterial({ color: C(INK) }));
penant.frustumCulled = false; penLine.frustumCulled = false; body.add(penant); body.add(penLine);
let penW = 0;
function posePennant(w, tt) {
  const phi = clamp(w, -1, 1) * 1.38, I = Math.abs(w), sx = Math.sin(phi), sy = -Math.cos(phi);
  const px = -sy, py = sx;                              // perpendicular, for the pennant's width
  for (let i = 0; i < PN; i++) {
    const u = i / (PN - 1), s = u * PLEN, fl = Math.sin(tt * (7 + 14 * I) - u * 7) * u * (0.04 + 0.2 * I);
    const half = 0.17 * (1 - u * 0.95), cx = s * sx + px * fl, cy = 3.72 + s * sy + py * fl;
    penPos.set([cx + px * half, cy + py * half, 1.4, cx - px * half, cy - py * half, 1.4], i * 6);
    penLinePos.set([cx + px * half, cy + py * half, 1.4], i * 3);
    penLinePos.set([cx - px * half, cy - py * half, 1.4], (PN * 2 - 1 - i) * 3);
  }
  penGeo.attributes.position.needsUpdate = true; penLineGeo.attributes.position.needsUpdate = true;
}
// plumb-bob plate: engraved arc scale on a transparent plane, bob hangs from its pivot
const PW = 2.4, PH = 1.4, PCY = 2.3, plateCv = document.createElement('canvas');
plateCv.width = 512; plateCv.height = 300;
(function () {
  const c = plateCv.getContext('2d'), PX = 256, PY = 40, r0 = 140, r1 = 166;
  const a0 = rad(90 - TIP_DEG), a1 = rad(90 + TIP_DEG), dA = rad(90 - DANGER_DEG), dB = rad(90 + DANGER_DEG);
  const band = (A, B) => { c.moveTo(PX + Math.cos(A) * r0, PY + Math.sin(A) * r0); c.arc(PX, PY, r1, A, B); c.arc(PX, PY, r0, B, A, true); c.closePath(); };
  c.fillStyle = 'rgba(241,239,232,0.55)'; c.beginPath(); band(a0, a1); c.fill();
  c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(PX, PY, r1, a0, a1); c.moveTo(PX + Math.cos(a1) * r0, PY + Math.sin(a1) * r0); c.arc(PX, PY, r0, a1, a0, true); c.closePath(); c.stroke();
  for (const [A, B] of [[a0, dA], [dB, a1]]) {
    const b = () => band(A, B);
    hatchIn(c, b, PX - 180, PY, 360, 190, rad(45), 4, 3, 1.6); hatchIn(c, b, PX - 180, PY, 360, 190, rad(-45), 4, 4, 1.6);
  }
  c.fillStyle = INK; c.beginPath();
  for (let d = -TIP_DEG; d <= TIP_DEG; d += 5) { const A = rad(90 + d), big = d % 15 === 0, rr = r0 - (big ? 22 : 11); lens(c, PX + Math.cos(A) * rr, PY + Math.sin(A) * rr, PX + Math.cos(A) * r0, PY + Math.sin(A) * r0, 2.4); }
  c.fill();
  c.beginPath(); c.arc(PX, PY, 6, 0, Math.PI * 2); c.fill();
})();
const plateTex = new THREE.CanvasTexture(plateCv); plateTex.anisotropy = 4;
const plate = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: plateTex, transparent: true, depthWrite: false }));
plate.position.set(0, PCY, 1.45); body.add(plate);
const bobPivot = new THREE.Group(); bobPivot.position.set(0, PCY + PH / 2 - 40 * PH / 300, 1.5); body.add(bobPivot);
const BOB_L = 128 * PH / 300;
const bobMat = new THREE.MeshBasicMaterial({ color: C(INK) });
bobPivot.add(new THREE.Mesh(new THREE.BoxGeometry(0.018, BOB_L, 0.018), bobMat).translateY(-BOB_L / 2));
const bobWeight = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 8), bobMat); bobWeight.rotation.x = Math.PI; bobWeight.position.y = -BOB_L - 0.07; bobPivot.add(bobWeight);
sledge.add(shadow(3.2, 4.2));
scene.add(sledge);
const cargoGroup = new THREE.Group(); body.add(cargoGroup);
const crustGroup = new THREE.Group(); body.add(crustGroup);
const podGroup = new THREE.Group(); body.add(podGroup);

// ---------- paper, platemark, caption layer (2D canvases as in-scene quads) ----------
const OK = 1.5;
function makeLayer(order) {
  const cvn = document.createElement('canvas'); cvn.width = W * OK; cvn.height = H * OK;
  const tex = new THREE.CanvasTexture(cvn);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  m.renderOrder = order; m.frustumCulled = false;
  return { cv: cvn, c: cvn.getContext('2d'), tex, mesh: m };
}
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const paperL = makeLayer(0), overL = makeLayer(1);
const windMat = new THREE.ShaderMaterial({
  uniforms: { uScale: U.uScale, uInk: U.uInk, uT: { value: 0 }, uWind: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `uniform float uScale, uT, uWind; uniform vec3 uInk; varying vec2 vUv;
  float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  void main(){
    float I = abs(uWind); if (I < 0.03) discard;
    float dir = uWind > 0.0 ? 1.0 : -1.0;
    vec2 p = vec2(vUv.x * 1280.0, (1.0 - vUv.y) * 800.0);
    if (p.x < 22.0 || p.x > 1258.0 || p.y < 22.0 || p.y > 778.0) discard;
    float x = dir > 0.0 ? p.x : 1280.0 - p.x;
    float ROW = 30.0, i0 = floor(p.y / ROW), cov = 0.0;
    for (int k = -1; k <= 1; k++) {
      float i = i0 + float(k);
      float h = h1(i + 1.3), h2 = h1(i * 3.7 + 5.0), h3 = h1(i * 1.9 + 9.0);
      if (h > I * 1.2 + 0.2) continue;
      float yc = (i + 0.5) * ROW + (h2 - 0.5) * 14.0 + sin(x * 0.012 + i) * 2.5;
      float sw = 0.7 + 0.6 * I; float len = (220.0 + h3 * 260.0) * sw, sp = 650.0 + h2 * 550.0, span = 1280.0 + len + 100.0;
      float xh = mod(uT * sp + h * span, span) - 60.0;
      float along = (xh - x) / len;
      if (along >= 0.0 && along <= 1.0) {
        float w = 0.9 + (2.6 + 2.2 * I) * sin(3.14159 * pow(along, 0.6)) * (1.0 - along * 0.4);
        cov = max(cov, clamp((w - abs(p.y - yc)) * uScale + 0.5, 0.0, 1.0));
      }
      vec2 q = vec2(x - (xh + 3.0), p.y - (yc - 14.0)); float r = length(q), a = atan(q.y, q.x);
      float arc = step(abs(a), 2.5);
      cov = max(cov, clamp((1.6 - abs(r - 13.0)) * uScale + 0.5, 0.0, 1.0) * arc * step(0.4, h3));
      cov = max(cov, clamp((1.3 - abs(r - 6.5)) * uScale + 0.5, 0.0, 1.0) * step(abs(a - 0.8), 2.2) * step(0.4, h3));
    }
    gl_FragColor = vec4(uInk, cov * clamp(0.45 + I * 1.2, 0.0, 0.95));
  }`,
});
const windMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), windMat); windMesh.renderOrder = 0.5; windMesh.frustumCulled = false;
const paperScene = new THREE.Scene(); paperScene.add(paperL.mesh);
const overScene = new THREE.Scene(); overScene.add(windMesh); overScene.add(overL.mesh);
(function () {
  const c = paperL.c; c.scale(OK, OK);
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
  paperL.tex.needsUpdate = true;
})();

// ---------- game state ----------
let state, t, cam, speed, theta, omega, leanEff, bobRel, bobV, zs, zv, ySp, yV, squash, dip, cargo, counts, objs, nextChunk, caption, captionT, shake, tipT, tipDir, frost, windV, windF, tiltS = 0, fontsReady = 0;
const keys = {};
const ctl = { tilt: 0, zone: 0, brake: false };
function clearWorld() { for (const o of objs || []) if (o.mesh) scene.remove(o.mesh); for (const g of [cargoGroup, crustGroup, podGroup]) g.clear(); }
function reset() {
  clearWorld();
  state = 'wait'; t = 0; cam = 0; speed = 0; theta = 0; omega = 0; leanEff = 0; bobRel = 0; bobV = 0;
  zs = 0.5; zv = 0; ySp = 0; yV = 0; squash = 1; dip = 0; cargo = []; counts = { lichen: 0, moss: 0, pod: 0 };
  objs = []; nextChunk = 1; windV = 0; windF = 0; caption = ''; captionT = 0; shake = 0; tipT = 0; tipDir = 1; frost = 0;
}
reset();
const laneX = z => lerp(-LANE, LANE, z);
function genUntil(dMax) {
  while (nextChunk * CHUNK < dMax) {
    const c = nextChunk++, r = k => rnd(c * 11 + k);
    const d = c === 1 ? 24 : c * CHUNK + r(1) * 10, z = c <= 3 ? 0.35 + r(2) * 0.3 : 0.1 + r(2) * 0.82;
    const type = r(3) < 0.34 ? 'lichen' : r(3) < 0.67 ? 'moss' : 'pod';
    const mesh = new THREE.Group(); const m = makeSpec(type); m.scale.setScalar(1.6); mesh.add(m); mesh.add(shadow(1.8, 1.2));
    mesh.position.set(laneX(z), 0, -d); scene.add(mesh);
    objs.push({ kind: 'spec', type, d, z, seed: c * 9.3, taken: false, mesh, inner: m });
    if (r(4) < 0.65 && d > 100) {
      let bz = 0.1 + r(5) * 0.82; if (Math.abs(bz - z) < 0.2) bz = (bz + 0.45) % 0.9 + 0.05;
      const bd = d + 6 + r(6) * 6, bm = new THREE.Group(); const sg = r(7) < 0.5 ? -1 : 1; bm.add(makeSastrugi(sg)); bm.add(shadow(4, 4));
      bm.position.set(laneX(bz), 0, -bd); scene.add(bm);
      objs.push({ kind: 'bump', d: bd, z: bz, sign: sg, hit: false, mesh: bm });
    }
    for (let k = 0; k < 2; k++) {                     // drifts off the track for depth and motion cues
      const side = r(20 + k) < 0.5 ? -1 : 1, dx = side * (LANE + 4 + r(22 + k) * 26), dd = d + r(24 + k) * CHUNK;
      const dm = new THREE.Group(), b = makeBump(); b.scale.multiplyScalar(0.7 + r(26 + k) * 1.4); dm.add(b);
      dm.position.set(dx, 0, -dd); scene.add(dm); objs.push({ kind: 'decor', d: dd, mesh: dm });
    }
  }
}

// ---------- sound: wind hiss and bump thud (WebAudio, started on first input) ----------
let ac = null, windGain = null, windFilt = null;
function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC();
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
  windFilt = ac.createBiquadFilter(); windFilt.type = 'bandpass'; windFilt.frequency.value = 600; windFilt.Q.value = 0.8;
  windGain = ac.createGain(); windGain.gain.value = 0;
  src.connect(windFilt); windFilt.connect(windGain); windGain.connect(ac.destination); src.start();
}
function thud(k) {
  if (!ac) return; const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(110, n); o.frequency.exponentialRampToValueAtTime(38, n + 0.22);
  g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.5 * k, n + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.3);
  o.connect(g); g.connect(ac.destination); o.start(n); o.stop(n + 0.32);
}
function audioStep(I) {
  if (!windGain) return; const n = ac.currentTime;
  windGain.gain.setTargetAtTime(state === 'play' ? 0.012 + 0.2 * I : 0.0, n, 0.15);
  windFilt.frequency.setTargetAtTime(450 + 1500 * I, n, 0.15);
}

// ---------- input ----------
addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true; initAudio();
  if (state === 'wait' && ['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    state = 'play'; omega += (e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0) * 6;   // first lean rocks the sledge free
  }
  if (state === 'cut' && tipT > 2) reset();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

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
function touchStep(dt) {
  const now = performance.now(); let brake = false, zone = 0;
  const useTilt = tiltLive && now - lastTiltT < 500;
  for (const o of touches.values()) {
        if (!useTilt && o.zone) { zone += o.zone; continue; }
    if (now - o.t0 > 120) brake = true;
  }
  ctl.brake = brake; ctl.zone = clamp(zone, -1, 1);
  tiltS += ((useTilt ? ctl.tiltRaw || 0 : 0) - tiltS) * (1 - Math.exp(-dt * 7));   // smoothed, so shaky hands do not jerk the lean
  ctl.tilt = clamp(Math.sign(tiltS) * Math.max(0, Math.abs(tiltS) - 3) / 30, -1, 1);   // 3 deg dead zone, full lean at 33 deg
}
function tpos(t) { const r = cv.getBoundingClientRect(); return { x: (t.clientX - r.left) / r.width, y: (t.clientY - r.top) / r.height }; }
cv.addEventListener('touchstart', e => {
  e.preventDefault(); askTilt(); initAudio();
  for (const tc of e.changedTouches) {
    const p = tpos(tc), edge = tiltLive ? 0 : (p.x < 0.28 ? -1 : p.x > 0.72 ? 1 : 0);
    touches.set(tc.identifier, { x0: p.x * 1000, y0: p.y * 1000, x: p.x * 1000, y: p.y * 1000, t0: performance.now(), zone: edge, moved: false });
  }
  if (state === 'wait') { state = 'play'; omega += (ctl.zone || Math.sign(ctl.tiltRaw || 0)) * 6; }
  if (state === 'cut' && tipT > 2) reset();
}, { passive: false });
cv.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const tc of e.changedTouches) { const o = touches.get(tc.identifier), p = tpos(tc); if (o) { o.x = p.x * 1000; o.y = p.y * 1000; } }
}, { passive: false });
const touchEnd = e => { for (const tc of e.changedTouches) touches.delete(tc.identifier); if (!touches.size) { ctl.brake = false; ctl.zone = 0; } };
cv.addEventListener('touchend', touchEnd); cv.addEventListener('touchcancel', touchEnd);
if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== 'function') askTilt();

// ---------- update ----------
function addCargo(type) {
  const sp = SPECIES[type];
  const side = sp.side || (rnd(cargo.length * 3.3 + 1) < 0.5 ? -1 : 1);
  const i = cargo.filter(c => c.side === side).length;
  const m = makeSpec(type), holder = new THREE.Group(); holder.add(m); cargoGroup.add(holder);
  cargo.push({ type, side, born: t, holder, i, m });
  counts[type]++;
  omega += side * 20;
  yV += 60; shake = 1;
  caption = 'Fig. ' + cargo.length + '. ' + sp.latin; captionT = t;
  if (type === 'lichen') {                        // sap-green crust creeping along the left rail
    const k = counts.lichen;
    for (let j = 0; j < 2; j++) crustGroup.add(ell(SAP, 0.13, 0.07, 0.2, -1.25, 1.38, 1.0 - (k * 2 + j) * 0.3));
  }
  if (type === 'pod' && podGroup.children.length < 4) {   // seed pods rattle loose on the runners
    const n = podGroup.children.length, p = ell(GAMBOGE, 0.12, 0.16, 0.12, (n % 2 ? 1 : -1) * 1.17, 0.3, 0.8 - Math.floor(n / 2) * 0.6);
    p.userData.base = p.position.clone(); podGroup.add(p);
  }
}

function update(dt) {
  t += dt; touchStep(dt);
  shake = Math.max(0, shake - dt * 3);
  genUntil(cam + AHEAD + 12);
  if (state === 'wait') speed = 0;
  if (state === 'play') {
    const n = cargo.length, pods = counts.pod, braking = !!keys.Space || ctl.brake;
    const target = braking ? 55 : CRUISE, rate = braking ? 3.4 / (1 + 0.45 * pods) : 1.1;
    speed += (target - speed) * (1 - Math.exp(-dt * rate));
    const lt = clamp((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0) + ctl.tilt + ctl.zone, -1, 1);
    zv += (lt * 0.8 - zv) * (1 - Math.exp(-dt * 8));
    zs += zv * dt; if (zs < 0.06 || zs > 0.94) { zs = clamp(zs, 0.06, 0.94); zv = 0; }
    cam += speed * dt * WORLD_K;
    const prev = leanEff; leanEff += (lt - leanEff) * (1 - Math.exp(-dt / 0.06));   // 60ms wind-up
    dip = Math.max(dip * Math.exp(-dt * 14), 0) + Math.abs(leanEff - prev) * 4;
    const lean = leanEff * 90 / (1 + 0.05 * n);
    let bias = 0; for (const c of cargo) bias += c.side * SPECIES[c.type].w * 3;
    bias -= counts.lichen * 2.5;
    // gusts: telegraphed by streaks and pennant ~1s before the force arrives; calm for the opening stretch
    const calm = clamp((cam - 90) / 300, 0, 1), sc = 0.2 + 0.8 * calm, sp = speed / CRUISE;
    let gv = 0, gf = 0;
    for (let i = Math.floor((t - 5) / 7.5) - 1; i <= Math.floor((t - 5) / 7.5) + 1; i++) {
      if (i < 0) continue;
      const r = k => rnd(i * 5.3 + k), st = 5 + i * 7.5 + r(1) * 3, du = 2.4 + r(2) * 1.2, sg = r(3) < 0.5 ? -1 : 1, str = (0.6 + 0.4 * r(4)) * sc;
      if (t < st) { const w = clamp((t - (st - 1.2)) / 1.2, 0, 1); gv += sg * str * 0.4 * w * w; }
      else if (t < st + du) { const e = Math.pow(Math.sin(Math.PI * (t - st) / du), 2); gv += sg * str * Math.max(e, 0.4 * (1 - (t - st) / 0.6 > 0 ? 1 - (t - st) / 0.6 : 0)); gf += sg * str * e; }
    }
    windF = gf; windV += (gv - windV) * (1 - Math.exp(-dt * 6));
    const wind = windF * 15 * (0.5 + 0.5 * sp);
    const damp = braking ? 4.4 : 2.6;
    const a = 1.6 * theta - damp * omega + bias + wind + lean;
    omega += a * dt; theta += omega * dt;
    bobV += (-90 * (bobRel + theta) - 7 * bobV) * dt; bobRel += bobV * dt;
    squash += ((braking && speed > 80 ? 0.96 : 1) - squash) * (1 - Math.exp(-dt * 12));
    for (const o of objs) {
      if (o.kind === 'spec' && !o.taken && Math.abs(o.d - cam) < 1.9 && Math.abs(o.z - zs) < 0.13) { o.taken = true; o.mesh.visible = false; addCargo(o.type); }
      if (o.kind === 'bump' && !o.hit && Math.abs(o.d - cam) < 1.6 && Math.abs(o.z - zs) < 0.16) {
        o.hit = true; omega += o.sign * (speed / CRUISE) * 22 * (0.3 + 0.7 * calm); yV += 130 * (speed / CRUISE); shake = 0.9; thud(0.4 + 0.6 * (speed / CRUISE));
      }
    }
    frost += (Math.min(counts.moss, 6) - frost) * (1 - Math.exp(-dt * 1.2));
    if (Math.abs(theta) >= TIP_DEG) { state = 'tip'; tipT = 0; tipDir = Math.sign(theta) || 1; }
  } else if (state === 'tip') {
    tipT += dt; speed *= Math.exp(-dt * 3);
    omega += tipDir * 500 * dt; theta += omega * dt; theta = clamp(theta, -100, 100);
    bobV += (-90 * (bobRel + theta) - 7 * bobV) * dt; bobRel += bobV * dt;
    cam += speed * dt * WORLD_K;
    if (tipT > 1.2) { state = 'cut'; tipT = 0; }
  } else if (state === 'cut') tipT += dt;
  if (state !== 'play') windV *= Math.exp(-dt * 3);
  audioStep(Math.min(1, Math.abs(windV)));
  yV += (-140 * ySp - 11 * yV) * dt; ySp += yV * dt;
  for (let i = objs.length - 1; i >= 0; i--) if (objs[i].d < cam - 14) { scene.remove(objs[i].mesh); objs.splice(i, 1); }
}

// ---------- pose the 3D scene ----------
function pose() {
  const xs = laneX(zs), sp = speed / CRUISE;
  sledge.position.set(xs, -(dip * 0.8 + ySp) / 55, 0);
  body.rotation.set(0, 0, -rad(theta));
  sledge.rotation.y = -zv * 0.12;
  sledge.scale.set(1, squash, 1 + (1 - squash) * -0.5);
  bobPivot.rotation.z = -rad(clamp(bobRel, -70, 70));
  posePennant(penW += ((windV * 1.15 + 0.06 * Math.sin(t * 0.9)) - penW) * Math.min(1, 0.2), t);
  windMat.uniforms.uWind.value = windV; windMat.uniforms.uT.value = t;
  for (const c of cargo) {
    const age = clamp((t - c.born) / 0.35, 0, 1), i = c.i, row = Math.floor(i / 3);
    c.holder.position.set(c.side * (0.85 - (row % 2) * 0.18), 0.52 + row * 0.38 + (1 - easeOut(age)) * 1.1, ((i % 3) - 1) * 0.85);
    c.holder.scale.setScalar(0.5 * (age < 1 ? 1 + 0.15 * Math.sin(age * Math.PI) : 1));
  }
  podGroup.children.forEach((p, i) => {
    p.position.set(p.userData.base.x + Math.sin(t * 38 + i * 2) * 0.03 * sp, p.userData.base.y + Math.abs(Math.sin(t * 31 + i)) * 0.06 * sp, p.userData.base.z);
  });
  for (const o of objs) if (o.kind === 'spec' && !o.taken) { o.inner.rotation.y = Math.sin(t * 1.3 + o.seed) * 0.15; o.inner.rotation.z = Math.sin(t * 1.1 + o.seed) * 0.04; }
  sledge.position.z = -cam; camera.position.set(xs * 0.75, 3.7, -cam + 9.4);
  if (shake > 0) camera.position.add(new THREE.Vector3(Math.sin(t * 60) * shake * 0.06, Math.cos(t * 47) * shake * 0.06, 0));
  camera.lookAt(xs * 0.75, 0.3, -cam - 14);
  camera.rotateZ(-rad(theta * 0.3));          // the cameraman fights the tilt
  sky.position.copy(camera.position);
  ground.position.set(0, 0, -cam - 300);
  ridge.position.set(0, 0, -cam - 430);
  ground.position.x = 0;
  for (const o of objs) o.mesh.visible = !(o.kind === 'spec' && o.taken);
}

// ---------- overlay: frost, platemark, caption, test card ----------
let ovKey = '';
function drawOverlay() {
  const capA = caption ? clamp(1 - (t - captionT - 3) / 1, 0, 1) * clamp((t - captionT) / 0.2, 0, 1) : 0;
  const cutA = state === 'cut' ? easeOut(clamp(tipT / 0.5, 0, 1)) : 0;
  const key = [Math.round(frost * 20), Math.round(capA * 40), caption, Math.round(cutA * 40), fontsReady].join('|');
  if (key === ovKey) return; ovKey = key;
  const c = overL.c;
  c.setTransform(OK, 0, 0, OK, 0, 0); c.clearRect(0, 0, W, H);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  if (frost > 0.02) {
    c.save(); c.beginPath(); c.rect(PM, PM, W - PM * 2, H - PM * 2); c.clip();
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
    c.fill(); c.restore(); c.globalAlpha = 1;
  }
  if (cutA > 0) {
    c.globalAlpha = cutA; c.fillStyle = PAPER; c.fillRect(PM, PM, W - PM * 2, H - PM * 2);
    c.strokeStyle = INK; c.lineWidth = 1; c.beginPath();
    for (let r = 40; r < 300; r += 14) { c.moveTo(W / 2 + r, H / 2); c.arc(W / 2, H / 2, r, 0, Math.PI * 2); }
    c.stroke();
    c.save(); c.translate(W / 2, H / 2 - 10); c.scale(2.2, 2.2);
    const seed = 4;
    c.fillStyle = INK; c.beginPath(); lens(c, 0, 0, 1, -28, 1.4); lens(c, 1, -20, -9, -22, 1.1); lens(c, 1, -20, 9, -24, 1.1); c.fill();
    for (const [x, y, rx, ry] of [[0, -34, 6.5, 8.5], [-10, -23, 5, 7], [10, -25, 5, 7]]) {
      const build = () => blob(c, x, y, rx, ry, seed + x, 8);
      wash2d(c, GAMBOGE, build); hatchIn(c, build, x - rx, y - ry, rx * 2, ry * 2, rad(70), 2.2, seed + y, 1.0);
    }
    c.restore();
    c.fillStyle = INK; c.textAlign = 'center'; c.font = '54px ' + FONT_HAND; c.fillText('Technical Difficulties', W / 2, H / 2 + 200);
    c.globalAlpha = 1;
  }
  c.strokeStyle = PAPER; c.lineWidth = 1; c.strokeRect(PM + 1.5, PM + 1.5, W - PM * 2, H - PM * 2);
  c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(PM + 0.5, PM + 0.5, W - PM * 2, H - PM * 2);
  if (capA > 0 && cutA < 0.5) {
    c.globalAlpha = capA; c.fillStyle = INK; c.textAlign = 'center'; c.font = 'italic 22px ' + FONT_TEXT;
    c.fillText(caption, W / 2, H - 46); c.globalAlpha = 1;
  }
  overL.tex.needsUpdate = true;
}
if (document.fonts) {
  Promise.all([document.fonts.load('italic 20px "Old Standard TT"'), document.fonts.load('40px "Pinyon Script"')]).then(() => { fontsReady = 1; }).catch(() => {});
}

// ---------- render ----------
function render() {
  const pr = renderer.getPixelRatio(), cw = cv.width / pr, ch = cv.height / pr, k = cw / W;
  renderer.setScissorTest(false); renderer.clear();
  renderer.render(paperScene, ortho);
  renderer.setScissorTest(true);
  renderer.setScissor(PM * k, PM * k, cw - PM * 2 * k, ch - PM * 2 * k);
  renderer.clearDepth();
  renderer.render(scene, camera);
  renderer.setScissorTest(false);
  drawOverlay();
  renderer.render(overScene, ortho);
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); pose(); render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})().catch(e => { console.error('Station 7 failed to start:', e); });
