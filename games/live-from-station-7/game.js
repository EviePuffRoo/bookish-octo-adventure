'use strict';
// ---------- constants ----------
const PAPER = '#F1EFE8', INK = '#2A2420', PRUSSIAN = '#557287', SAP = '#717F3B', GAMBOGE = '#D49A22';
const FONT_TEXT = '"Old Standard TT", serif', FONT_HAND = '"Pinyon Script", serif';
const W = 1280, H = 800, PM = 18;      // plate design size and platemark inset
const TIP_DEG = 45, DANGER_DEG = 30;
const BRINK_T = 1.0;                   // seconds teetering on the brink before the picture is lost (a chance to recover)
const BOB_K = 90, BOB_C = 3.4;         // plumb-bob spring: damping ratio ~0.18, so it rings about two cycles
const CRUISE = 210;                    // internal speed units
const WORLD_K = 12 / 210;              // internal speed -> world units per second
const LANE = 5.2, CHUNK = 19, AHEAD = 105;
const SEGLEN = parseFloat(new URLSearchParams(location.search).get('seg')) || 180;   // one broadcast segment, seconds
const segLenFor = z => SEGLEN * (1 - 0.12 * z);   // daylight fades, so segments shorten
const SLOTS = 4;                       // specimens that fill one herbarium family page
const BANK_REQ = 2500;                 // ratings paid for filling the producer's request
const GEAR = [
  { id: 'out', name: 'Outriggers', desc: 'Stiffer return, lighter lopsided load', cost: 8000 },
  { id: 'gog', name: 'Goggles', desc: 'Gusts show earlier, less frost', cost: 6000 },
  { id: 'run', name: 'Runners', desc: 'Sharper brakes, fewer rattling pods', cost: 7000 },
];
const FAMILY = {
  lichen: { fam: 'Teloschistaceae', note: 'Pulls the sledge left', weak: 'Pulls only a little' },
  moss:   { fam: 'Grimmiaceae', note: 'Frosts the plate edge', weak: 'Frosts only a little' },
  pod:    { fam: 'Papaveraceae', note: 'Slows the brake', weak: 'Brakes almost clean' },
};
// zones open outward; each offers a safe, a middling and a risky route (wind and yield are 1-3 pips)
const ZONES = [
  { name: 'The Moraine', ice: 0, dusk: 0, rock: 0, routes: ['Lee of the cairn', 'Along the till', 'Over the crest'] },
  { name: 'The Sea Ice', ice: 1, dusk: 0.1, rock: 0, routes: ['Floe edge', 'Pressure ridges', 'Open lead'] },
  { name: 'The Nunatak', ice: 0.3, dusk: 0.25, rock: 1, routes: ['Scree shoulder', 'North col', 'Summit rim'] },
  { name: 'The Polar Night', ice: 0.6, dusk: 0.5, rock: 1, routes: ['Beneath the lamp', 'Dark flats', 'The long dark'] },
];
const ROUTE_T = [
  { wind: 0.55, dens: 0.8, mult: 0.8, bump: 0.5, wp: 1, yp: 1, glyph: 'clear' },
  { wind: 1.0, dens: 1.0, mult: 1.0, bump: 1.0, wp: 2, yp: 2, glyph: 'cloud' },
  { wind: 1.5, dens: 1.35, mult: 1.45, bump: 1.4, wp: 3, yp: 3, glyph: 'wind' },
];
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
function wash2d(c, col, build, k = 1) {
  c.save(); c.translate(2, 1.5); c.beginPath(); build();
  c.globalAlpha = 0.55 * k; c.fillStyle = col; c.fill();
  c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.8 * k; c.lineWidth = 2; c.strokeStyle = col; c.stroke();
  c.restore();
}
function hatchIn(c, build, bx, by, bw, bh, ang, gap, seed, w = 1.1, col = INK, alpha = 1, rule = 'nonzero') {
  c.save(); c.beginPath(); build(); c.clip(rule);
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
const skyDusk = { value: 0 };
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), new THREE.ShaderMaterial({
  uniforms: { ...U, uDusk: skyDusk }, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uScale, uDusk; uniform vec3 uPaper, uPrussian; varying vec3 vDir;
  void main(){
    vec3 dd = normalize(vDir); float el = dd.y; float az = atan(dd.x, -dd.z);
    float q = (170.0 * el + 300.0 * el * el) * (1.0 + 0.8 * uDusk);
    float fw = max(fwidth(q), 1e-5);
    float dpx = abs(fract(q) - 0.5) / fw;
    float t = clamp(el / 0.5, 0.0, 1.0);
    float cov = clamp((mix(0.55, 0.95, t) + 0.35 * uDusk) * uScale - dpx + 0.5, 0.0, 1.0);
    cov *= smoothstep(1.8 * uScale, 3.2 * uScale, 1.0 / fw);
    float n = sin(az * 7.0 + el * 40.0) * sin(az * 3.1 - el * 23.0 + 1.0);
    cov *= 1.0 - smoothstep(0.35, 0.65, n * (1.0 - t)) * (1.0 - 0.7 * uDusk);
    cov *= smoothstep(0.004, 0.035, el);
    gl_FragColor = vec4(mix(uPaper, uPrussian, cov * 0.85), 1.0);
  }`,
}));
sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
const iceU = { value: 0 };
// ground: mostly bare snow with sparse wavy ink strokes, in four scales so line spacing stays readable
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: { ...U, uIce: iceU },
  vertexShader: `varying vec3 vW; void main(){ vec4 wp = modelMatrix*vec4(position,1.); vW = wp.xyz; gl_Position = projectionMatrix*viewMatrix*wp; }`,
  fragmentShader: `uniform vec3 uPaper, uInk, uPrussian; uniform float uIce; varying vec3 vW;` + LINEFN + `
  float layer(vec2 xz, float gap, float seed) {
    float x = xz.x, z = xz.y;
    float zc = z + 0.3 * gap * sin(x / (gap * 3.0) + seed * 1.7);
    float q = zc / gap; float fi = floor(q + 0.5);
    float fw = max(fwidth(q), 1e-5);
    float dpx = abs(q - fi) / fw;
    float seg = x / (gap * 3.0) + seed * 7.0;
    float keep = step(mix(0.62, 0.42, uIce), hash(vec2(floor(seg), fi + seed)));
    float swell = sin(3.14159 * fract(seg));
    float w = (0.25 + 0.6 * swell) * uScale;
    float cov = clamp(w - dpx + 0.5, 0.0, 1.0) * keep;
    float sp = 1.0 / fw;
    return cov * smoothstep(3.5 * uScale, 6.5 * uScale, sp) * (1.0 - smoothstep(45.0 * uScale, 90.0 * uScale, sp));
  }
  void main(){
    float ink = max(max(layer(vW.xz, 1.6, 0.0), layer(vW.xz, 6.4, 1.0)), max(layer(vW.xz, 25.6, 2.0), layer(vW.xz, 102.4, 3.0)));
    gl_FragColor = vec4(mix(uPaper, mix(uInk, uPrussian * 0.85, uIce), ink * 0.9), 1.0);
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
function makeBump(rocky) { const g = solid(hummockGeo, null, { hull: true, bias: rocky ? 0.42 : 0.05 }); g.scale.set(1.6, rocky ? 1.2 : 0.5, 1.2); return g; }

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
const mastG = new THREE.Group(); body.add(mastG);   // mast and pennant swing on their own spring (follow-through)
mastG.add(box(0.1, 2.0, 0.1, 0, 1.45, 1.4));
mastG.add(box(0.06, 0.95, 0.06, 0, 3.4, 1.4));
// pennant: streams with the wind; hangs when calm
const PN = 9, PLEN = 1.5, penPos = new Float32Array(PN * 2 * 3);
const penGeo = new THREE.BufferGeometry(); penGeo.setAttribute('position', new THREE.BufferAttribute(penPos, 3));
const pidx = []; for (let i = 0; i < PN - 1; i++) { const a = i * 2; pidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } penGeo.setIndex(pidx);
const penant = new THREE.Mesh(penGeo, new THREE.MeshBasicMaterial({ color: C('#E4C47A'), side: THREE.DoubleSide }));
const penLineGeo = new THREE.BufferGeometry(); const penLinePos = new Float32Array((PN * 2) * 3);
penLineGeo.setAttribute('position', new THREE.BufferAttribute(penLinePos, 3));
const penLine = new THREE.LineLoop(penLineGeo, new THREE.LineBasicMaterial({ color: C(INK) }));
penant.frustumCulled = false; penLine.frustumCulled = false; mastG.add(penant); mastG.add(penLine);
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
const gearGroup = new THREE.Group(); body.add(gearGroup);
function buildGear(g) {          // bought gear is visible on the sledge
  gearGroup.clear();
  if (g.out) for (const sx of [-1, 1]) {
    const e = 1.1 + 0.4 * g.out;
    gearGroup.add(box(e, 0.07, 0.07, sx * (1.25 + e / 2), 0.7, 0.2));
    gearGroup.add(box(0.28, 0.14, 1.2, sx * (1.25 + e), 0.66, 0.2));
  }
  if (g.run) for (const sx of [-1, 1]) {
    gearGroup.add(box(0.1, 0.07, 3.4 + 0.5 * g.run, sx * 1.0, 0.03, 0.1 - 0.2 * g.run));
  }
  if (g.gog) for (const sx of [-1, 1]) {
    const l = cyl(0.17, 0.08, sx * 0.24, 2.75, 1.5, PRUSSIAN); l.rotation.x = Math.PI / 2; gearGroup.add(l);
  }
}

// station hut: the sledge starts parked beside it
const hut = new THREE.Group();
hut.add(box(5, 2.6, 4, 0, 1.3, 0, null, 0.0));
for (const sx of [-1, 1]) { const r = box(3.1, 0.25, 4.6, sx * 1.25, 3.25, 0, null, 0.0); r.rotation.z = -sx * 0.42; hut.add(r); }
hut.add(box(0.9, 1.7, 0.1, 0.4, 0.85, 2.03, null, 0.55)); hut.add(box(0.9, 0.7, 0.1, -1.4, 1.6, 2.03, null, 0.5));
hut.add(box(0.5, 1.2, 0.5, 1.5, 4.0, -0.8, null, 0.1)); hut.add(shadow(7, 6));
hut.position.set(-9.5, 0, -10); hut.rotation.y = 0.3; hut.scale.setScalar(0.8); scene.add(hut);

// the sun: gamboge-washed engraved disc with ruled rays, a sprite on the sky dome
const sunCv = document.createElement('canvas'); sunCv.width = sunCv.height = 512;
(function () {
  const c = sunCv.getContext('2d'); c.translate(256, 256);
  c.fillStyle = INK; c.beginPath();
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, r0 = 124, r1 = r0 + (i % 2 ? 26 : 58); lens(c, Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, 1.6); }
  c.fill();
  const disc = () => blob(c, 0, 0, 104, 104, 9, 14);
  wash2d(c, GAMBOGE, disc);
  hatchIn(c, disc, -104, -104, 208, 208, 0, 6, 5, 1.0, INK, 0.55);
  c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.arc(-2, -1.5, 104, 0, Math.PI * 2); c.stroke();
})();
const sun = new THREE.Mesh(new THREE.PlaneGeometry(92, 92), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sunCv), transparent: true, depthWrite: false }));
sun.renderOrder = -1; sun.frustumCulled = false; scene.add(sun);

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
// dusk: the plate darkens as ruled hatching gathers toward the top, never a fill or vignette
const duskMat = new THREE.ShaderMaterial({
  uniforms: { uScale: U.uScale, uInk: U.uInk, uDusk: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `uniform float uScale, uDusk; uniform vec3 uInk; varying vec2 vUv;
  void main(){
    if (uDusk < 0.02) discard;
    vec2 p = vec2(vUv.x * 1280.0, (1.0 - vUv.y) * 800.0);
    if (p.x < 22.0 || p.x > 1258.0 || p.y < 22.0 || p.y > 778.0) discard;
    float up = 1.0 - p.y / 800.0;
    float n = 0.5 + 0.25 * sin(p.x * 0.011 + p.y * 0.007) + 0.25 * sin(p.x * 0.023 - p.y * 0.017 + 2.0);
    float gate = smoothstep(1.0 - uDusk * (0.35 + 0.65 * up), 1.0 - uDusk * (0.35 + 0.65 * up) + 0.1, n + 0.25 * up);
    float u = (p.x * 0.7071 + p.y * 0.7071) / (4.0 + 2.0 * (1.0 - uDusk));
    float d = abs(fract(u) - 0.5) * (4.0 + 2.0 * (1.0 - uDusk));
    float line = clamp((0.35 + 0.55 * uDusk) * uScale - d * uScale + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(uInk, line * gate * 0.5 * uDusk);
  }`,
});
const duskMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), duskMat); duskMesh.renderOrder = 0.4; duskMesh.frustumCulled = false;
const overScene = new THREE.Scene(); overScene.add(duskMesh); overScene.add(windMesh); overScene.add(overL.mesh);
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
let bw, bwV, prevVr, prevVrV, wu, brink, brakeS, sqV, flights, ft, curls, frameDt = 0.016, curlAcc = 0, lastState = '';
let mastR, mastV, prevOm;
let playT, uiT = 0, titleT, pauseT, resuming, retT, viewers, sympathy, symDone, pending, snapOK, grab;
const snapCv = document.createElement('canvas'), snapC = snapCv.getContext('2d');
const BASE_VIEWERS = 41200, NS = 6, odo = [];
const keys = {};
let lastType = null;
// ---------- meta: funds, gear, herbarium pages, zone (kept between segments, saved in the browser) ----------
const SAVE_KEY = 'station7-meta-v1';
let meta = { funds: 0, gear: { out: 0, gog: 0, run: 0 }, herb: { lichen: 0, moss: 0, pod: 0 }, zone: 0, wins: 0, route: 1, runs: 0, won: false };
try { const sv = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (sv && sv.gear && sv.herb) meta = Object.assign(meta, sv); } catch (e) {}
{ const zq = parseInt(new URLSearchParams(location.search).get('zone')); if (zq >= 0 && zq <= 3) { meta.zone = zq; meta.route = 1; } }
const saveMeta = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); } catch (e) {} };
const weak = k => meta.herb[k] >= SLOTS;
const gearCost = i => GEAR[i].cost * (meta.gear[GEAR[i].id] + 1);
const routeOf = () => Object.assign({ name: ZONES[meta.zone].routes[meta.route] }, ROUTE_T[meta.route]);
let segLen = SEGLEN, route = routeOf(), reqType = 'pod', reqT = -9, bonus = 0, winFlag = false, folioT = 0, lastEarn = 0, newZone = false, fresh = [], routeT = 0, focus = { col: 1, idx: 3 }, buyT = [-9, -9, -9];
const pickReq = prev => { const o = ['lichen', 'moss', 'pod'].filter(k => k !== prev); return o[Math.floor(Math.random() * o.length)]; };
const ctl = { tilt: 0, zone: 0, brake: false };
function clearWorld() { for (const o of objs || []) if (o.mesh) scene.remove(o.mesh); for (const g of [cargoGroup, crustGroup, podGroup]) g.clear(); }
function reset() {
  clearWorld();
  state = 'wait'; t = 0; cam = 0; speed = 0; theta = 0; omega = 0; leanEff = 0; bobRel = 0; bobV = 0;
  zs = 0.5; zv = 0; ySp = 0; yV = 0; squash = 1; dip = 0; cargo = []; counts = { lichen: 0, moss: 0, pod: 0 };
  objs = []; nextChunk = 1; windV = 0; windF = 0; caption = { fig: 'Pl. VII.', latin: ZONES[meta.zone].name + ', live' }; captionT = uiT; shake = 0; tipT = 0; tipDir = 1; frost = 0;
  playT = 0; titleT = 0; pauseT = 0; resuming = false; retT = 0; sympathy = 0; symDone = false; pending = null; snapOK = false; grab = false;
  bw = 0; bwV = 0; prevVr = 0; prevVrV = 0; wu = 0; brink = 0; brakeS = 0; sqV = 0; flights = []; ft = 0; curls = []; mastR = 0; mastV = 0; prevOm = 0;
  viewers = BASE_VIEWERS; setOdo(viewers, true); lastType = null;
  route = routeOf(); segLen = segLenFor(meta.zone); bonus = 0; winFlag = false; reqType = pickReq(null); reqT = -9;
  const zn = ZONES[meta.zone]; iceU.value = zn.ice; buildGear(meta.gear);
  if (meta.zone === 3 && !meta.won) addPoppy();
}
function addPoppy() {                             // the season's goal: one Arctic poppy waiting in the polar night
  const mesh = new THREE.Group(), m = makeSpec('pod'); m.scale.setScalar(3.4); mesh.add(m); mesh.add(shadow(3.4, 2.4));
  mesh.position.set(0, 0, -560); scene.add(mesh);
  objs.push({ kind: 'spec', type: 'poppy', d: 560, z: 0.5, seed: 1, taken: false, mesh, inner: m });
}
reset();
window.G = { pos: 0, target: 1, state: 'idle' };
const laneX = z => lerp(-LANE, LANE, z);
function genUntil(dMax) {
  while (nextChunk * CHUNK / route.dens < dMax) {
    const c = nextChunk++, r = k => rnd(c * 11 + k);
    const d = c === 1 ? 24 : c * CHUNK / route.dens + r(1) * 10, z = c <= 3 ? 0.35 + r(2) * 0.3 : 0.1 + r(2) * 0.82;
    const type = r(3) < 0.34 ? 'lichen' : r(3) < 0.67 ? 'moss' : 'pod';
    const mesh = new THREE.Group(); const m = makeSpec(type); m.scale.setScalar(1.6); mesh.add(m); mesh.add(shadow(1.8, 1.2));
    mesh.position.set(laneX(z), 0, -d); scene.add(mesh);
    objs.push({ kind: 'spec', type, d, z, seed: c * 9.3, taken: false, mesh, inner: m });
    if (r(4) < 0.65 * route.bump && d > 100) {
      let bz = 0.1 + r(5) * 0.82; if (Math.abs(bz - z) < 0.2) bz = (bz + 0.45) % 0.9 + 0.05;
      const bd = d + 6 + r(6) * 6, bm = new THREE.Group(); const sg = r(7) < 0.5 ? -1 : 1; bm.add(makeSastrugi(sg)); bm.add(shadow(4, 4));
      bm.position.set(laneX(bz), 0, -bd); scene.add(bm);
      objs.push({ kind: 'bump', d: bd, z: bz, sign: sg, hit: false, mesh: bm });
    }
    for (let k = 0; k < 2; k++) {                     // drifts off the track for depth and motion cues
      const side = r(20 + k) < 0.5 ? -1 : 1, dx = side * (LANE + 4 + r(22 + k) * 26), dd = d + r(24 + k) * CHUNK;
      const dm = new THREE.Group(), b = makeBump(ZONES[meta.zone].rock && r(30 + k) < 0.7); b.scale.multiplyScalar(0.7 + r(26 + k) * 1.4); dm.add(b);
      dm.position.set(dx, 0, -dd); scene.add(dm); objs.push({ kind: 'decor', d: dd, mesh: dm });
    }
  }
}

// ---------- sound: wind hiss and bump thud (WebAudio, started on first input) ----------
let ac = null, windGain = null, windFilt = null, noiseBuf = null, scrapeGain = null, scrapeFilt = null, toneNode = null, nextBeep = 0;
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
  noiseBuf = buf;
  const s2 = ac.createBufferSource(); s2.buffer = buf; s2.loop = true; s2.playbackRate.value = 0.8;   // runner scrape, pitched to speed
  scrapeFilt = ac.createBiquadFilter(); scrapeFilt.type = 'bandpass'; scrapeFilt.frequency.value = 900; scrapeFilt.Q.value = 3;
  scrapeGain = ac.createGain(); scrapeGain.gain.value = 0;
  s2.connect(scrapeFilt); scrapeFilt.connect(scrapeGain); scrapeGain.connect(ac.destination); s2.start();
}
function sting() {                               // muffled studio brass: a low chord and a late fourth, through a lowpass
  if (!ac) return; const n = ac.currentTime, f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'lowpass'; f.frequency.value = 850; f.Q.value = 0.6;
  g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.15, n + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.7);
  f.connect(g); g.connect(ac.destination);
  for (const [fr, dl] of [[196, 0], [247, 0.01], [294, 0.02], [392, 0.1]]) {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = (dl * 400) - 3;
    o.connect(f); o.start(n + dl); o.stop(n + 0.75);
  }
}
function beep(fr, du, vol) {
  if (!ac) return; const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.value = fr; g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(vol, n + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, n + du);
  o.connect(g); g.connect(ac.destination); o.start(n); o.stop(n + du + 0.02);
}
function applause() {                            // distant: filtered noise clapped in many small bursts, swelling then thinning
  if (!ac || !noiseBuf) return; const n = ac.currentTime, src = ac.createBufferSource(), f = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf; src.loop = true; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.5; lp.type = 'lowpass'; lp.frequency.value = 3200;
  g.gain.setValueAtTime(0, n); src.connect(f); f.connect(lp); lp.connect(g); g.connect(ac.destination);
  for (let i = 0; i < 80; i++) {
    const tt = n + 0.15 + i * 0.04 + Math.random() * 0.03, env = Math.pow(Math.sin(Math.PI * i / 80), 0.8);
    g.gain.setValueAtTime(0.01 + 0.09 * env * (0.4 + Math.random() * 0.6), tt); g.gain.setTargetAtTime(0.003, tt + 0.004, 0.018);
  }
  g.gain.setValueAtTime(0, n + 3.6); src.start(n); src.stop(n + 3.7);
}
function thud(k) {
  if (!ac) return; const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(110, n); o.frequency.exponentialRampToValueAtTime(38, n + 0.22);
  g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.5 * k, n + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.3);
  o.connect(g); g.connect(ac.destination); o.start(n); o.stop(n + 0.32);
}
function audioStep(I) {
  if (!windGain) { lastState = state; return; } const n = ac.currentTime;
  windGain.gain.setTargetAtTime(state === 'play' ? 0.012 + 0.2 * I : 0.0, n, 0.15);
  windFilt.frequency.setTargetAtTime(450 + 1500 * I, n, 0.15);
  const sp = clamp(speed / CRUISE, 0, 1.2), br = (keys.Space || ctl.brake) ? 1 : 0;
  scrapeGain.gain.setTargetAtTime(state === 'play' ? 0.05 * sp * sp * (1 + 0.9 * br) : 0, n, 0.1);
  scrapeFilt.frequency.setTargetAtTime(500 + 1300 * sp - 250 * br, n, 0.1);
  if (state !== lastState) { if (state === 'return') applause(); lastState = state; }
  if (state === 'cut' && tipT > 2.1 && !toneNode) {             // 1kHz line-up tone under the test card
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 1000; g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.05, n + 0.05);
    o.connect(g); g.connect(ac.destination); o.start(); toneNode = { o, g };
  } else if (state !== 'cut' && toneNode) { toneNode.g.gain.setTargetAtTime(0.0001, n, 0.03); toneNode.o.stop(n + 0.2); toneNode = null; }
  if (state === 'play' && brink > 0 && uiT > nextBeep) { nextBeep = uiT + 0.2; beep(660, 0.1, 0.07); }
}

// ---------- input ----------
addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape') { if (state === 'play') pending = 'pause'; else if (state === 'pause') resuming = true; return; }
  keys[e.code] = true; initAudio();
  if (state === 'folio') { if (!e.repeat) folioKey(e.code); return; }
  if (state === 'pause') { resuming = true; return; }
  if (state === 'wait' && ['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    state = 'play'; omega += (e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0) * 6;   // first lean rocks the sledge free
  }
  if (state === 'cut' && tipT > 4.2) enterFolio('tip');
  else if (state === 'return' && retT > 2.5) enterFolio('return');
});
addEventListener('blur', () => { if (state === 'play') pending = 'pause'; });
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
  if (state === 'folio') { const p = tpos(e.changedTouches[0]); folioPoint(p.x * W, p.y * H, true); return; }
  for (const tc of e.changedTouches) {
    const p = tpos(tc), edge = tiltLive ? 0 : (p.x < 0.28 ? -1 : p.x > 0.72 ? 1 : 0);
    touches.set(tc.identifier, { x0: p.x * 1000, y0: p.y * 1000, x: p.x * 1000, y: p.y * 1000, t0: performance.now(), zone: edge, moved: false });
  }
  if (state === 'wait') { state = 'play'; omega += (ctl.zone || Math.sign(ctl.tiltRaw || 0)) * 6; }
  if (state === 'pause') resuming = true;
  if (state === 'cut' && tipT > 4.2) enterFolio('tip');
  else if (state === 'return' && retT > 2.5) enterFolio('return');
}, { passive: false });
cv.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const tc of e.changedTouches) { const o = touches.get(tc.identifier), p = tpos(tc); if (o) { o.x = p.x * 1000; o.y = p.y * 1000; } }
}, { passive: false });
const touchEnd = e => { for (const tc of e.changedTouches) touches.delete(tc.identifier); if (!touches.size) { ctl.brake = false; ctl.zone = 0; } };
cv.addEventListener('touchend', touchEnd); cv.addEventListener('touchcancel', touchEnd);
cv.addEventListener('pointermove', e => { if (state === 'folio' && e.pointerType !== 'touch') { const p = tpos(e); folioPoint(p.x * W, p.y * H, false); } });
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; initAudio(); if (state === 'folio') { const p = tpos(e); folioPoint(p.x * W, p.y * H, true); } else if (state === 'cut' && tipT > 4.2) enterFolio('tip'); else if (state === 'return' && retT > 2.5) enterFolio('return'); });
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
  caption = { fig: 'Fig. ' + cargo.length + '.', latin: sp.latin }; captionT = uiT;
  if (type === reqType) {                         // the producer's request is filled
    bonus += BANK_REQ; reqT = uiT; reqType = pickReq(type);
    caption = { fig: 'Wanted.', latin: 'Request filled, +' + BANK_REQ }; captionT = uiT; sting();
  }
  if (type === 'lichen') {                        // sap-green crust creeping along the left rail
    const k = counts.lichen;
    for (let j = 0; j < 2; j++) crustGroup.add(ell(SAP, 0.13, 0.07, 0.2, -1.25, 1.38, 1.0 - (k * 2 + j) * 0.3));
  }
  if (type === 'pod' && podGroup.children.length < 4) {   // seed pods rattle loose on the runners
    const n = podGroup.children.length, p = ell(GAMBOGE, 0.12, 0.16, 0.12, (n % 2 ? 1 : -1) * 1.17, 0.3, 0.8 - Math.floor(n / 2) * 0.6);
    p.userData.base = p.position.clone(); podGroup.add(p);
  }
}

const FLIGHT = 0.9;
let curlBurst = 0;
function pluck(o) {                              // the plant leaves the snow and flies to the ribbon; it only lands (and weighs) when it arrives
  const v = new THREE.Vector3(o.mesh.position.x, 1.1, o.mesh.position.z).project(camera);
  flights.push({ type: o.type, x0: (v.x + 1) / 2 * W, y0: (1 - v.y) / 2 * H, t0: ft, done: false, landT: 0 });
  sting();
}
function update(dt) {
  uiT += dt; frameDt = dt;
  if (state === 'pause') { pauseT += resuming ? -dt : dt; if (resuming && pauseT <= 0) { state = 'play'; resuming = false; pauseT = 0; } return; }
  ft += dt;
  for (const f of flights) if (!f.done && ft - f.t0 >= FLIGHT) { f.done = true; f.landT = ft; lastType = f.type; thud(0.55); addCargo(f.type); }
  while (flights.length && flights[0].done && ft - flights[0].landT > 0.6) flights.shift();
  if (state === 'return') { retT += dt; audioStep(0); return; }
  if (state === 'folio') { folioT += dt; audioStep(0); return; }
  t += dt; touchStep(dt);
  if (state === 'wait') titleT += dt;
  if (state === 'play') { playT += dt; if (playT >= segLen && !pending) pending = 'return'; }
  shake = Math.max(0, shake - dt * 3);
  genUntil(cam + AHEAD + 12);
  if (state === 'wait') speed = 0;
  if (state === 'play') {
    const n = cargo.length, pods = counts.pod, braking = !!keys.Space || ctl.brake;
    const target = braking ? 55 : CRUISE, rate = braking ? 3.4 * (1 + 0.2 * meta.gear.run) / (1 + 0.45 * pods * (weak('pod') ? 0.4 : 1) * (1 - 0.25 * meta.gear.run)) : 1.1;
    speed += (target - speed) * (1 - Math.exp(-dt * rate));
    const lt = clamp((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0) + ctl.tilt + ctl.zone, -1, 1);
    zv += (lt * 0.8 - zv) * (1 - Math.exp(-dt * 8));
    zs += zv * dt; if (zs < 0.06 || zs > 0.94) { zs = clamp(zs, 0.06, 0.94); zv = 0; }
    cam += speed * dt * WORLD_K;
    const prev = leanEff, dl = lt - leanEff; leanEff += dl * (1 - Math.exp(-dt / 0.06));   // 60ms wind-up
    dip = Math.max(dip * Math.exp(-dt * 14), 0) + Math.abs(leanEff - prev) * 4;
    // anticipation: the sledge first rolls the opposite way (a visible dip), and rebounds a little when the lean lets go
    const wuT = -dl * (Math.abs(lt) >= Math.abs(leanEff) ? 11 : 3);
    wu += (wuT - wu) * (1 - Math.exp(-dt / 0.03));
    const lean = leanEff * 90 / (1 + 0.05 * n);
    let bias = 0; for (const c of cargo) bias += c.side * SPECIES[c.type].w * 3;
    bias -= counts.lichen * (weak('lichen') ? 1.0 : 2.5);
    bias *= 1 - 0.12 * meta.gear.out;
    // gusts: telegraphed by streaks and pennant ~1s before the force arrives; calm for the opening stretch
    const calm = clamp((cam - 90) / 300, 0, 1), sc = (0.2 + 0.8 * calm) * route.wind, sp = speed / CRUISE;
    let gv = 0, gf = 0;
    for (let i = Math.floor((t - 5) / 7.5) - 1; i <= Math.floor((t - 5) / 7.5) + 1; i++) {
      if (i < 0) continue;
      const r = k => rnd(i * 5.3 + k), st = 5 + i * 7.5 + r(1) * 3, du = 2.4 + r(2) * 1.2, sg = r(3) < 0.5 ? -1 : 1, str = (0.6 + 0.4 * r(4)) * sc;
      if (t < st) { const tel = 1.2 + 0.45 * meta.gear.gog, w = clamp((t - (st - tel)) / tel, 0, 1); gv += sg * str * 0.4 * w * w; }
      else if (t < st + du) { const e = Math.pow(Math.sin(Math.PI * (t - st) / du), 2); gv += sg * str * Math.max(e, 0.4 * (1 - (t - st) / 0.6 > 0 ? 1 - (t - st) / 0.6 : 0)); gf += sg * str * e; }
    }
    windF = gf; windV += (gv - windV) * (1 - Math.exp(-dt * 6));
    const wind = windF * 15 * (0.5 + 0.5 * sp);
    const damp = braking ? 4.4 : 2.6;
    // gentler fall: past the danger zone the sledge is slowed (extra damping, half the tipping pull), so a new player has time to lean back
    const ex = clamp((Math.abs(theta) - DANGER_DEG) / (TIP_DEG - DANGER_DEG), 0, 1);
    const a = (1.6 - 1.0 * ex + 0.3 * meta.gear.out) * theta - (damp + 4.6 * ex) * omega + bias + wind + lean;
    omega += a * dt; theta += omega * dt;
    const bk = braking && speed > 80 ? 1 : 0;
    if (bk && brakeS < 0.05) sqV += 0.5;            // a small rise before the squash
    brakeS += (bk - brakeS) * (1 - Math.exp(-dt * 10));
    sqV += (-(squash - (1 - 0.04 * bk)) * 260 - sqV * 17) * dt; squash += sqV * dt;
    for (const o of objs) {
      if (o.kind === 'spec' && !o.taken && Math.abs(o.d - cam) < 1.9 && Math.abs(o.z - zs) < (o.type === 'poppy' ? 0.2 : 0.13)) {
        o.taken = true; o.mesh.visible = false;
        if (o.type === 'poppy') { winFlag = true; bonus += 30000; sting(); pending = 'return'; } else pluck(o);
      }
      if (o.kind === 'bump' && !o.hit && Math.abs(o.d - cam) < 1.6 && Math.abs(o.z - zs) < 0.16) {
        o.hit = true; omega += o.sign * (speed / CRUISE) * 22 * (0.3 + 0.7 * calm); yV += 130 * (speed / CRUISE); shake = 0.9; curlBurst = 14; thud(0.4 + 0.6 * (speed / CRUISE));
      }
    }
    frost += (Math.min(counts.moss, 6) * (weak('moss') ? 0.4 : 1) * (1 - 0.2 * meta.gear.gog) - frost) * (1 - Math.exp(-dt * 1.2));
    // a beat of warning: teetering on the brink, the picture can still be saved before Technical Difficulties
    if (Math.abs(theta) >= TIP_DEG) {
      brink += dt; shake = Math.max(shake, 0.45);
      if (Math.abs(theta) > TIP_DEG + 4) { theta = Math.sign(theta) * (TIP_DEG + 4); if (omega * theta > 0) omega *= 0.3; }
      if (brink >= BRINK_T) { state = 'tip'; tipT = 0; tipDir = Math.sign(theta) || 1; }
    } else brink = Math.max(0, brink - dt * (Math.abs(theta) < TIP_DEG - 3 ? 2.5 : 0.4));
    bobStep(dt);

  } else if (state === 'tip') {
    tipT += dt; speed *= Math.exp(-dt * 3);
    omega += tipDir * 420 * dt; theta += omega * dt; theta = clamp(theta, -100, 100);
    bobStep(dt);
    cam += speed * dt * WORLD_K;
    if (tipT > 1.4) { state = 'cut'; tipT = 0; grab = true; }
  } else if (state === 'cut') {
    tipT += dt;
    if (tipT > 3.0 && !symDone) { symDone = true; sympathy = 3200 + 400 * cargo.length; }
  }
  if (state !== 'play') { windV *= Math.exp(-dt * 3); wu *= Math.exp(-dt * 10); brink = state === 'tip' ? brink : 0; }
  audioStep(Math.min(1, Math.abs(windV)));
  { const vt = BASE_VIEWERS + Math.round(cargo.length * 1850 * route.mult) + bonus + Math.floor(cam / 30) * 150 + sympathy; if (vt !== viewers) { viewers = vt; setOdo(vt); } }
  yV += (-140 * ySp - 11 * yV) * dt; ySp += yV * dt;
  for (let i = objs.length - 1; i >= 0; i--) if (objs[i].d < cam - 14) { scene.remove(objs[i].mesh); objs.splice(i, 1); }
}

function bobStep(dt) {                            // the plumb-bob is a true pendulum in the world; the sledge rolls under it
  if (dt < 1e-4) return;
  const vr = theta + wu, v = (vr - prevVr) / dt;
  bwV += 0.35 * (v - prevVrV);                    // the pivot is shoved sideways by the roll: the bob lags, then rings
  mastV -= 0.25 * (v - prevVrV);                  // the mast whips against the roll, then settles in two cycles
  mastV += (-120 * mastR - 3.2 * mastV) * dt; mastR = clamp(mastR + mastV * dt, -14, 14);
  prevVr = vr; prevVrV = v;
  bwV += (-BOB_K * bw - BOB_C * bwV) * dt; bw = clamp(bw + bwV * dt, -60, 60);
  bobRel = bw - vr;
}
// ---------- pose the 3D scene ----------
function pose() {
  const xs = laneX(zs), sp = speed / CRUISE;
  sledge.position.set(xs, -(dip * 0.8 + ySp) / 55, 0);
  body.rotation.set(0, 0, -rad(theta + wu));
  sledge.rotation.y = -zv * 0.12;
  sledge.scale.set(1, squash, 1 + (1 - squash) * -0.5);
  sledge.rotation.x = -0.05 * brakeS;             // nose dips as the brake bites
  { const a = -rad(mastR); mastG.rotation.z = a; mastG.position.set(0.45 * Math.sin(a), 0.45 - 0.45 * Math.cos(a), 0); }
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
  // sun timer: climbs low across the sky then sinks behind the ridge; sky tightens and the plate darkens
  const pr = clamp(playT / segLen, 0, 1), sk = clamp((pr - 0.88) / 0.12, 0, 1);
  const az = rad(-24 + 48 * pr), el = rad(-1 + 10 * Math.sin(Math.PI * (0.12 + 0.76 * pr)) - 5 * sk * sk);
  sun.position.set(camera.position.x + Math.sin(az) * Math.cos(el) * 520, camera.position.y + Math.sin(el) * 520, camera.position.z - Math.cos(az) * Math.cos(el) * 520);
  sun.quaternion.copy(camera.quaternion);
  skyDusk.value = duskMat.uniforms.uDusk.value = Math.max(ZONES[meta.zone].dusk, pr * pr);
  // feel trace hooks for studio/shot.mjs: lean (theta/12deg) as the "pos", the plumb needle as the drawn needle
  window.G = { pos: theta / 12, target: 1, state: state === 'play' ? 'locked' : 'idle', theta, omega, bob: bobRel, wu, zs, aim: (objs.find(o => o.kind === 'spec' && !o.taken && o.d > cam - 2) || {}).z, cargo: cargo.length, flights: flights.length, curls: curls.length };
}
window.FEEL_KEY = 'ArrowRight';
window.needlePos = () => clamp(-bobRel / TIP_DEG, -1.5, 1.5);   // 0 at rest, negative while the wind-up dips the other way

// ---------- overlay: plate UI, test card, herbarium, leaf turn ----------
const X0 = PM, Y0 = PM, WI = W - PM * 2, HI = H - PM * 2;
const easeIO = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
const BUG_X = W - PM - 160, BUG_Y = PM + 74, RB_Y = 694, RB_T = 640;
function txt(c, s, x, y, font, align, col, caps) {
  c.font = font; c.textAlign = align || 'left'; c.fillStyle = col || INK; c.textBaseline = 'alphabetic';
  if ('fontVariantCaps' in c) c.fontVariantCaps = caps ? 'small-caps' : 'normal';
  c.fillText(s, x, y); if ('fontVariantCaps' in c) c.fontVariantCaps = 'normal';
}
// 2D engraved specimens (flat pressed versions of the 3D ones)
function drawSpec2d(c, type, x, y, s, press, drain) {   // drain 0..1: the wash fades and the outline is engraved in
  c.save(); c.translate(x, y); c.scale(s, s);
  const k = (1 - 0.6 * (press || 0)) * (1 - (drain || 0));
  const ol = b => { if (!drain) return; c.save(); c.setLineDash([260 * drain, 600]); c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath(); b(); c.stroke(); c.restore(); };
  if (type === 'pod') {
    c.fillStyle = INK; c.beginPath(); lens(c, 0, 0, 1, -28, 1.4); lens(c, 1, -20, -9, -22, 1.1); lens(c, 1, -20, 9, -24, 1.1); c.fill();
    for (const [bx, by, rx, ry] of [[0, -34, 6.5, 8.5], [-10, -23, 5, 7], [10, -25, 5, 7]]) {
      const b = () => blob(c, bx, by, rx, ry, 4 + bx, 8);
      wash2d(c, GAMBOGE, b, k); ol(b); hatchIn(c, b, bx - rx, by - ry, rx * 2, ry * 2, rad(70), 2.2, 4 + by, 1.0);
    }
  } else {
    const b = type === 'lichen'
      ? () => { blob(c, 0, -6, 12, 6, 3, 9); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; blob(c, Math.cos(a) * 14, -6 + Math.sin(a) * 5.5, 8, 4.5, 5 + i, 7); } }
      : () => { blob(c, 0, -10, 22, 12, 6, 10); blob(c, 14, -5, 7, 5, 8, 7); blob(c, -15, -4, 6, 4.5, 9, 7); };
    wash2d(c, SAP, b, k); ol(b); hatchIn(c, b, -26, -22, 52, 24, rad(type === 'lichen' ? 20 : 75), 2.4, 11, 1.0);
    c.fillStyle = INK; c.beginPath(); lens(c, -22, 1, 22, 1, 1.0); c.fill();
  }
  c.restore();
}
function newCv(w, h) { const cv2 = document.createElement('canvas'); cv2.width = w * OK; cv2.height = h * OK; const c = cv2.getContext('2d'); c.scale(OK, OK); return { cv: cv2, c }; }
// cached station bug: engraved oval cartouche reading Pl. VII
const bugL = newCv(340, 160);
// cached caption ribbon
const ribL = newCv(W, 150);
let artKey = -1;
function buildArt() {
  { const c = bugL.c; c.clearRect(0, 0, 340, 160); c.save(); c.translate(170, 80);
    const oval = (rx, ry) => () => { c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); };
    c.fillStyle = PAPER; c.beginPath(); oval(150, 62)(); c.fill();
    hatchIn(c, () => { oval(150, 62)(); c.moveTo(138, 0); c.ellipse(0, 0, 138, 52, 0, 0, Math.PI * 2, true); }, -150, -62, 300, 124, rad(45), 2.4, 7, 0.9, INK, 0.8, 'evenodd');
    c.strokeStyle = PAPER; c.lineWidth = 1; c.beginPath(); c.ellipse(1, 1, 150, 62, 0, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); oval(150, 62)(); c.stroke();
    c.lineWidth = 0.8; c.beginPath(); oval(138, 52)(); c.stroke();
    c.fillStyle = INK; for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 150, 0); c.lineTo(sx * 158, -5); c.lineTo(sx * 166, 0); c.lineTo(sx * 158, 5); c.closePath(); c.fill(); }
    txt(c, 'ON AIR', -88, -8, '16px ' + FONT_TEXT, 'left', INK, true);
    txt(c, 'Pl. VII', 118, -6, '700 28px ' + FONT_TEXT, 'right');
    c.restore(); bugL.tex = true; }
  { const c = ribL.c; c.clearRect(0, 0, W, 150); c.save(); c.translate(0, -RB_T);
    // swallow-tailed tails behind the band, each with a hatched fold
    for (const sx of [0, 1]) {
      const tail = () => { if (!sx) { c.moveTo(66, 708); c.lineTo(160, 708); c.lineTo(160, 766); c.lineTo(66, 766); c.lineTo(86, 737); } else { c.moveTo(W - 66, 708); c.lineTo(W - 160, 708); c.lineTo(W - 160, 766); c.lineTo(W - 66, 766); c.lineTo(W - 86, 737); } c.closePath(); };
      c.fillStyle = PAPER; c.beginPath(); tail(); c.fill();
      hatchIn(c, tail, sx ? W - 160 : 66, 708, 94, 58, rad(45), 3.4, 21 + sx, 1.0, INK, 0.9);
      c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); tail(); c.stroke();
    }
    const band = () => { c.moveTo(130, RB_Y); c.quadraticCurveTo(W / 2, RB_Y - 8, W - 130, RB_Y); c.lineTo(W - 130, RB_Y + 58); c.quadraticCurveTo(W / 2, RB_Y + 50, 130, RB_Y + 58); c.closePath(); };
    c.fillStyle = PAPER; c.beginPath(); band(); c.fill();
    for (const sx of [0, 1]) {            // the folds where the band turns back
      const f = () => { if (!sx) { c.moveTo(130, RB_Y + 58); c.lineTo(160, RB_Y + 58); c.lineTo(160, 766); } else { c.moveTo(W - 130, RB_Y + 58); c.lineTo(W - 160, RB_Y + 58); c.lineTo(W - 160, 766); } c.closePath(); };
      c.fillStyle = INK; c.beginPath(); f(); c.fill();
    }
    c.strokeStyle = PAPER; c.lineWidth = 1; c.beginPath(); c.moveTo(130, RB_Y + 1); c.quadraticCurveTo(W / 2, RB_Y - 7, W - 130, RB_Y + 1); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 1.7; c.beginPath(); band(); c.stroke();
    c.lineWidth = 0.7; c.beginPath(); c.moveTo(138, RB_Y + 6); c.quadraticCurveTo(W / 2, RB_Y - 2, W - 138, RB_Y + 6); c.moveTo(138, RB_Y + 52); c.quadraticCurveTo(W / 2, RB_Y + 44, W - 138, RB_Y + 52); c.stroke();
    c.restore(); }
  artKey = fontsReady;
}
// cached frost-ferns growing inward from the platemark (moss affliction)
const frostL = newCv(W, H); let frostKey = -1;
function buildFrost() {
  const c = frostL.c; c.clearRect(0, 0, W, H);
  c.save(); c.beginPath(); c.rect(PM, PM, W - PM * 2, H - PM * 2); c.clip();
  c.fillStyle = PRUSSIAN; c.globalAlpha = 0.85; c.beginPath();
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
  c.fill(); c.restore();
}
// ratings: odometer drums, right digit first, 40ms stagger, ease-out roll. Each drum counts whole ticks (floor(v/10^j)),
// so it always ends exactly on a digit and carries roll forward like a real odometer.
function odoPos(s) { return s.from + (s.to - s.from) * easeOut(clamp((uiT - s.t0) / s.dur, 0, 1)); }
function setOdo(v, init) {
  for (let i = 0; i < NS; i++) {
    const j = NS - 1 - i, tgt = Math.floor(v / Math.pow(10, j));
    if (init || !odo[i]) { odo[i] = { from: tgt, to: tgt, t0: 0, dur: 0.5, up: -9 }; continue; }
    const s = odo[i]; if (tgt === s.to) continue;
    let from = odoPos(s); if (Math.abs(tgt - from) > 12) from = tgt - Math.sign(tgt - from) * 12;   // long jumps only show the last turns
    odo[i] = { from, to: tgt, t0: uiT + j * 0.04, dur: 0.55 + Math.min(0.3, Math.abs(tgt - from) * 0.03), up: uiT };
  }
}
function drawGlyph(c, kind, ox, oy) {            // forecast glyph, engraved and washed: clear, cloud or wind
  c.save(); c.translate(ox, oy);
  if (kind === 'clear') {
    wash2d(c, GAMBOGE, () => blob(c, 0, 0, 9, 9, 5, 9));
    c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); c.stroke();
    c.fillStyle = INK; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; lens(c, Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(a) * 18, Math.sin(a) * 18, 0.7); } c.fill();
  } else {
    c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-16, 6); c.quadraticCurveTo(-20, -6, -8, -6); c.quadraticCurveTo(-6, -16, 4, -12); c.quadraticCurveTo(12, -16, 14, -4); c.quadraticCurveTo(20, 4, 12, 6); c.closePath(); c.stroke();
    wash2d(c, PRUSSIAN, () => { blob(c, 0, -3, 15, 8, 3, 8); });
    c.fillStyle = INK; c.beginPath();
    if (kind === 'wind') { lens(c, -20, 12, 20, 12, 0.9); lens(c, -14, 17, 24, 17, 0.9); lens(c, -22, 22, 10, 22, 0.8); }
    else { lens(c, -18, 12, 12, 12, 0.9); lens(c, -12, 16, 6, 16, 0.8); }
    c.fill();
  }
  c.restore();
}
function drawBug(c) {
  const br = 0.99 + 0.01 * Math.sin(uiT * Math.PI * 2 / 3);
  c.save(); c.translate(BUG_X, BUG_Y); c.scale(br, br);
  c.drawImage(bugL.cv, -170, -80, 340, 160);
  const k = brink > 0 ? (1 + Math.sin(uiT * 38)) / 2 : (1 + Math.sin(uiT * Math.PI)) / 2, r = 11 * (0.94 + 0.06 * k);        // ON AIR lamp, 0.9 to 1.0 every 2s
  wash2d(c, GAMBOGE, () => blob(c, -104, -14, r, r, 3, 10), 0.9 + 0.1 * k);
  c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath(); c.arc(-104, -14, r + 1.5, 0, Math.PI * 2); c.stroke();
  drawGlyph(c, route.glyph, -100, 26);
  { const fl = clamp((uiT - reqT) / 0.9, 0, 1);       // the producer's request: a tinted specimen and "wanted" in the producer's hand
    c.save(); c.translate(0, 0); if (fl < 1) { c.strokeStyle = GAMBOGE; c.globalAlpha = 1 - fl; c.lineWidth = 2.5; c.beginPath(); c.ellipse(-30, 30, 50 + 40 * easeOut(fl), 22 + 16 * easeOut(fl), 0, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; }
    const pop = 1 + 0.25 * Math.sin(Math.PI * clamp(fl * 2, 0, 1));
    drawSpec2d(c, reqType, -56, 40, 0.75 * pop, 0); txt(c, 'wanted', -22, 38, '24px ' + FONT_HAND); c.restore(); }
  c.fillStyle = INK; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; lens(c, -104 + Math.cos(a) * (r + 3), -14 + Math.sin(a) * (r + 3), -104 + Math.cos(a) * (r + 3 + 5 * k), -14 + Math.sin(a) * (r + 3 + 5 * k), 0.7); } c.fill();
  c.restore();
}
function drawRibbon(c) {
  c.drawImage(ribL.cv, 0, RB_T, W, 150);
  // name super: Fig. n. and the Latin name write themselves in
  const rv = easeOut(clamp((uiT - captionT) / 0.8, 0, 1)); // the caption writes itself in when the plant lands
  c.save(); c.beginPath(); c.rect(150, RB_Y + 2, rv * 760, 54); c.clip();
  txt(c, caption.fig, 160, RB_Y + 38, '24px ' + FONT_TEXT);
  c.font = '24px ' + FONT_TEXT; const fw = c.measureText(caption.fig + ' ').width;
  txt(c, caption.latin, 160 + fw, RB_Y + 38, 'italic 24px ' + FONT_TEXT);
  c.restore();
  if (rv < 1) { const px = 150 + rv * 760; c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.moveTo(px, RB_Y + 14); c.lineTo(px + 4, RB_Y + 40); c.stroke(); }
  // ratings with odometer drums
  const RX = 1128, DW = 16, LH = 28, len = String(viewers).length;
  const xr = j => RX - j * DW - (j >= 3 ? 8 : 0);
  let leftX = RX;
  for (let i = NS - len; i < NS; i++) {
    const j = NS - 1 - i, x = xr(j) - DW / 2, s = odo[i], p = odoPos(s), fl = Math.floor(p), fr = p - fl;
    leftX = Math.min(leftX, xr(j) - DW);
    c.save(); c.beginPath(); c.rect(x - DW / 2, RB_Y + 10, DW, 36); c.clip();
    const col = uiT - s.up < 0.9 ? SAP : INK;
    txt(c, String(((fl % 10) + 10) % 10), x, RB_Y + 38 - fr * LH, '700 24px ' + FONT_TEXT, 'center', col);
    txt(c, String((((fl + 1) % 10) + 10) % 10), x, RB_Y + 38 - fr * LH + LH, '700 24px ' + FONT_TEXT, 'center', col);
    c.restore();
  }
  txt(c, 'Viewers', leftX - 10, RB_Y + 37, '20px ' + FONT_TEXT, 'right', INK, true);
  // at 20s left the ribbon's far end curls up to show "Back to the studio"
  const left = segLen - playT;
  if (state === 'play' && left <= 20) {
    const a = easeOut(clamp((20 - left) / 0.9, 0, 1)), L = 270 * a, ex = W - 130, ey = RB_Y - 2;
    if (a > 0.01) {
      c.save();
      const strip = () => { c.moveTo(ex, ey); c.lineTo(ex - L, ey - 4); c.lineTo(ex - L, ey - 42); c.lineTo(ex, ey - 46); c.closePath(); };
      c.fillStyle = PAPER; c.beginPath(); strip(); c.fill();
      c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); strip(); c.stroke();
      c.beginPath(); c.arc(ex - L, ey - 23, 19 * Math.min(1, a * 1.2), 0.5 * Math.PI, 1.5 * Math.PI); c.stroke();   // the curl
      c.beginPath(); c.arc(ex - L, ey - 23, 9 * Math.min(1, a * 1.2), 0.5 * Math.PI, 1.5 * Math.PI); c.stroke();
      c.beginPath(); c.rect(ex - L, ey - 46, L, 46); c.clip();
      txt(c, 'Back to the studio', ex - L / 2 + 6, ey - 12, '28px ' + FONT_HAND, 'center');
      c.restore();
    }
  }
}
// the page turn: the picture is a folio leaf hinged at the platemark's left edge
function drawLeaf(c, k) {          // k: 0 flat on the plate, 1 edge-on
  if (!snapOK) return;
  const phi = k * Math.PI * 0.5 * 0.985, cs = Math.cos(phi), sn = Math.sin(phi), sc = snapCv.width / W, N = 60;
  c.save(); c.beginPath(); c.rect(X0, Y0, WI, HI); c.clip();
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N, x0 = X0 + u0 * WI * cs, x1 = X0 + u1 * WI * cs, s = 1 / (1 + u0 * sn * 0.55), hh = HI * s;
    c.drawImage(snapCv, (X0 + u0 * WI) * sc, Y0 * sc, WI / N * sc, HI * sc, x0, Y0 + (HI - hh) / 2, x1 - x0 + 0.6, hh);
  }
  const ex = X0 + WI * cs, es = 1 / (1 + sn * 0.55);
  if (k > 0.01) {                                // the leaf's own shade and its cast hatching on the card
    c.fillStyle = INK; c.beginPath();
    for (let j = 0; j < 14; j++) { const x = ex + 3 + j * 3.2 * (1 + k), a = (1 - j / 14) * k; if (a > 0.05) lens(c, x, Y0 + (HI - HI * es) / 2 + 6 + j, x, Y0 + (HI + HI * es) / 2 - 6 - j, 0.35 + a * 0.9); }
    c.fill();
    c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath(); c.moveTo(ex, Y0 + (HI - HI * es) / 2); c.lineTo(ex, Y0 + (HI + HI * es) / 2); c.stroke();
  }
  c.restore();
}
function drawSlip(c, off) {
  if (!snapOK) return;
  const sc = snapCv.width / W;
  c.save(); c.beginPath(); c.rect(X0, Y0, WI, HI); c.clip();
  for (const o of [off, off - HI]) c.drawImage(snapCv, X0 * sc, Y0 * sc, WI * sc, HI * sc, X0, Y0 + o, WI, HI);
  c.fillStyle = INK; c.fillRect(X0, Y0 + off - 3, WI, 6);
  c.fillStyle = PAPER; c.fillRect(X0, Y0 + off - 0.5, WI, 1);
  c.restore();
}
function drawCard(c, title, type) {
  c.fillStyle = PAPER; c.fillRect(X0, Y0, WI, HI);
  c.strokeStyle = INK; c.lineWidth = 1; c.beginPath();
  for (let r = 40; r < 290; r += 14) { c.moveTo(W / 2 + r, H / 2); c.arc(W / 2, H / 2, r, 0, Math.PI * 2); }
  c.moveTo(X0 + 24, H / 2); c.lineTo(W / 2 - 290, H / 2); c.moveTo(W / 2 + 290, H / 2); c.lineTo(X0 + WI - 24, H / 2);
  c.moveTo(W / 2, Y0 + 24); c.lineTo(W / 2, H / 2 - 290); c.moveTo(W / 2, H / 2 + 290); c.lineTo(W / 2, Y0 + HI - 24);
  c.stroke();
  for (const [cx, cy] of [[X0 + 80, Y0 + 80], [X0 + WI - 80, Y0 + 80], [X0 + 80, Y0 + HI - 80], [X0 + WI - 80, Y0 + HI - 80]]) {
    c.beginPath(); c.arc(cx, cy, 34, 0, Math.PI * 2); c.moveTo(cx + 18, cy); c.arc(cx, cy, 18, 0, Math.PI * 2); c.stroke();
  }
  c.fillStyle = PAPER; c.beginPath(); c.arc(W / 2, H / 2, 120, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(W / 2, H / 2, 120, 0, Math.PI * 2); c.stroke();
  drawSpec2d(c, type, W / 2, H / 2 + 52, 2.8, 1);
  c.fillStyle = PAPER; c.fillRect(W / 2 - 250, H / 2 + 168, 500, 70);
  c.strokeStyle = INK; c.strokeRect(W / 2 - 250.5, H / 2 + 168.5, 500, 70); c.strokeRect(W / 2 - 245.5, H / 2 + 173.5, 490, 60);
  txt(c, title, W / 2, H / 2 + 218, '54px ' + FONT_HAND, 'center');
}
function drawSheet(c, st) {
  c.fillStyle = PAPER; c.fillRect(X0, Y0, WI, HI);
  c.strokeStyle = INK; c.lineWidth = 1.4; c.strokeRect(X0 + 16.5, Y0 + 16.5, WI - 33, HI - 33); c.lineWidth = 0.6; c.strokeRect(X0 + 22.5, Y0 + 22.5, WI - 45, HI - 45);
  txt(c, 'Herbarium', W / 2, 108, '64px ' + FONT_HAND, 'center');
  txt(c, 'Specimens gathered on ' + ZONES[meta.zone].name.toLowerCase(), W / 2, 142, 'italic 20px ' + FONT_TEXT, 'center');
  c.fillStyle = INK; c.beginPath(); lens(c, W / 2 - 220, 156, W / 2 + 220, 156, 1.6); c.fill();
  const n = Math.min(cargo.length, 12);
  for (let i = 0; i < n; i++) {
    const cg = cargo[i], col = i % 4, row = (i / 4) | 0, cx = 190 + col * 300 + 110, cy = 270 + row * 170;
    const p = clamp((st - (0.3 + i * 0.4)) / 0.45, 0, 1); if (p <= 0) continue;
    const drop = -(1 - easeOut(p)) * 80, sq = 1 - 0.12 * Math.sin(Math.PI * clamp((p - 0.7) / 0.3, 0, 1));
    c.save(); c.translate(cx, cy + 40 + drop); c.scale(1 / sq, sq); drawSpec2d(c, cg.type, 0, 0, 1.9, 1); c.restore();
    const rv = easeOut(clamp((st - (0.75 + i * 0.4)) / 0.8, 0, 1));
    c.save(); c.beginPath(); c.rect(cx - 140, cy + 52, 280 * rv, 36); c.clip();
    txt(c, 'Fig. ' + (i + 1) + '.', cx - 105, cy + 76, '18px ' + FONT_TEXT);
    txt(c, SPECIES[cg.type].latin, cx - 52, cy + 76, 'italic 18px ' + FONT_TEXT);
    c.restore();
  }
  if (cargo.length > 12) txt(c, '& ' + (cargo.length - 12) + ' more', W - 150, 640, 'italic 18px ' + FONT_TEXT, 'right');
  if (!cargo.length) txt(c, 'No specimens this segment.', W / 2, H / 2, 'italic 26px ' + FONT_TEXT, 'center');
  const ba = easeOut(clamp((st - 1.0 - n * 0.4) / 0.8, 0, 1));
  c.globalAlpha = ba; txt(c, 'Back to the studio', W / 2, 650, '36px ' + FONT_HAND, 'center'); c.globalAlpha = 1;
}
// title: small caps, Pinyon sub-title, and the floor manager's hand counting 3-2-1
function drawHand(c, T, out) {
  const enter = easeOut(clamp(T / 0.6, 0, 1)) * (1 - easeIO(out));
  if (enter < 0.01) return;
  const ticks = [0.8, 1.6, 2.4, 3.2]; let bob = 0;
  for (const tk of ticks) { const u = (T - tk) / 0.3; if (u > 0 && u < 1) bob = -9 * Math.sin(Math.PI * u) * (1 - u * 0.4); }
  const ext = [1, 1 - easeOut(clamp((T - 2.4) / 0.2, 0, 1)) * 1, 1 - easeOut(clamp((T - 1.6) / 0.2, 0, 1))];
  const pt = easeOut(clamp((T - 3.3) / 0.3, 0, 1));
  c.save(); c.beginPath(); c.rect(X0, Y0, WI, HI); c.clip();
  c.translate(X0 + (enter - 1) * 260, Y0 + (enter - 1) * 260 + bob * 0.5); c.translate(70, 54); c.rotate(0.62 + 0.1 * pt); c.scale(1.7, 1.7);
  const tube = (x0, y0, x1, y1, w) => { c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = w + 2.6; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = PAPER; c.lineWidth = w; c.stroke(); };
  const cuff = () => { c.rect(-130, -34, 92, 68); };
  c.fillStyle = PAPER; c.beginPath(); cuff(); c.fill(); hatchIn(c, cuff, -130, -34, 92, 68, rad(60), 3.2, 31, 1.0, INK, 0.9);
  c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); cuff(); c.stroke();
  c.fillStyle = PAPER; c.fillRect(-40, -26, 16, 52); c.strokeStyle = INK; c.beginPath(); c.moveTo(-40, -26); c.lineTo(-24, -24); c.moveTo(-40, 26); c.lineTo(-24, 24); c.stroke();
  const fy = [-20, -6.5, 7, 20];
  for (let i = 0; i < 4; i++) {
    let e = i === 3 ? 0 : i === 0 ? lerp(ext[0], 1.35, pt) : i === 1 ? ext[1] * (1 - pt) : ext[2] * (1 - pt);
    if (i === 0) e = lerp(ext[0], 1.35, pt);
    const L = 14 + e * 38; tube(26, fy[i], 26 + L, fy[i] + (i - 1.5) * 1.8 * e, 12);
  }
  tube(8, -30, 30, -40 + pt * 14 - (1 - pt) * 4, 12);
  const palm = () => blob(c, 10, 0, 36, 34, 5, 9);
  c.fillStyle = PAPER; c.beginPath(); palm(); c.fill(); hatchIn(c, palm, -26, -34, 72, 68, rad(60), 3.4, 33, 0.9, INK, 0.8);
  c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); palm(); c.stroke();
  c.restore();
}
function drawTitle(c) {
  const T = state === 'wait' ? titleT : 99, a = state === 'wait' ? 1 : clamp(1 - playT / 0.7, 0, 1);
  if (a <= 0.01) return;
  const out = state === 'wait' ? 0 : clamp(playT / 0.5, 0, 1);
  c.save(); c.globalAlpha = a * easeOut(clamp(titleT / 0.5, 0, 1));
  c.fillStyle = PAPER; c.globalAlpha *= 0.92; c.fillRect(W / 2 - 330, 44, 660, 112); c.globalAlpha = a * easeOut(clamp(titleT / 0.5, 0, 1));
  c.strokeStyle = INK; c.lineWidth = 1.4; c.strokeRect(W / 2 - 330.5, 44.5, 660, 112); c.lineWidth = 0.6; c.strokeRect(W / 2 - 324.5, 50.5, 648, 100);
  c.letterSpacing = '6px'; txt(c, 'Live from Station 7', W / 2 + 3, 86, '34px ' + FONT_TEXT, 'center', INK, true); c.letterSpacing = '0px';
  txt(c, 'A Botanical Broadcast', W / 2, 136, '44px ' + FONT_HAND, 'center');
  c.restore();
  c.save(); drawHand(c, titleT, out); c.restore();
}
// engraved snow curls: a swelling, tapering spiral stroke, thrown off the runners by the brake and by bumps
const _sv = new THREE.Vector3();
function scr(x, y, z) { _sv.set(x, y, z); sledge.localToWorld(_sv); _sv.project(camera); return [(_sv.x + 1) / 2 * W, (1 - _sv.y) / 2 * H]; }
function stepCurls(dt) {
  if (state === 'pause') return;
  const braking = state === 'play' && (keys.Space || ctl.brake) && speed > 80;
  if (braking) curlAcc += dt * 30; else curlAcc = 0;
  let n = Math.floor(curlAcc); curlAcc -= n;
  if (curlBurst > 0) { n += curlBurst; curlBurst = 0; }
  while (n-- > 0 && curls.length < 60) {
    const sd = Math.random() < 0.5 ? -1 : 1, [x, y] = scr(sd * 1.05, 0.15, 1.5);
    curls.push({ x, y, vx: sd * (50 + Math.random() * 140), vy: -(70 + Math.random() * 140), age: 0, life: 0.5 + Math.random() * 0.4, r: 9 + Math.random() * 10, rot: Math.random() * 6.28, sp: sd * (3 + Math.random() * 4) });
  }
  for (let i = curls.length - 1; i >= 0; i--) {
    const q = curls[i]; q.age += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 380 * dt; q.vx *= Math.exp(-1.8 * dt); q.rot += q.sp * dt;
    if (q.age > q.life) curls.splice(i, 1);
  }
}
function drawCurls(c) {
  c.save(); c.strokeStyle = INK; c.lineCap = 'round';
  for (const q of curls) {
    const k = q.age / q.life, al = (1 - k) * Math.min(1, k * 8) * 0.9, N = 14;
    c.globalAlpha = al; c.save(); c.translate(q.x, q.y); c.rotate(q.rot);
    let px = q.r, py = 0;
    for (let i = 1; i <= N; i++) {
      const f = i / N, a = f * Math.PI * 2.3, r = q.r * (1 - f * 0.78), x = Math.cos(a) * r, y = Math.sin(a) * r;
      c.lineWidth = 0.5 + 1.7 * Math.sin(Math.PI * f); c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); px = x; py = y;
    }
    c.restore();
  }
  c.restore();
}
// "pressed live": pluck (1-frame stretch), arc to the ribbon while the wash drains and the engraving draws in, land with a squash
const TGT = [112, RB_Y + 34];
function drawFlights(c) {
  if (lastType) {                                  // the pressed specimen resting in the ribbon
    const lf = flights.filter(f => f.done && f.type === lastType).pop(), u = lf ? clamp((ft - lf.landT) / 0.4, 0, 1) : 1;
    const sq = u < 0.4 ? lerp(1.15, 0.95, easeIO(u / 0.4)) : lerp(0.95, 1, easeOut((u - 0.4) / 0.6));
    c.save(); c.beginPath(); c.translate(TGT[0], TGT[1] + 14); c.scale(1 / sq, sq); drawSpec2d(c, lastType, 0, 0, 1.15, 1, 1); c.restore();
  }
  for (const f of flights) {
    if (f.done) continue;
    const a = clamp((ft - f.t0) / FLIGHT, 0, 1), u = easeIO(a), ox = f.x0, oy = f.y0, cx = (ox + TGT[0]) / 2 + 60, cy = Math.min(oy, TGT[1]) - 190;
    const x = (1 - u) * (1 - u) * ox + 2 * (1 - u) * u * cx + u * u * TGT[0], y = (1 - u) * (1 - u) * oy + 2 * (1 - u) * u * cy + u * u * (TGT[1] + 12);
    const stretch = (ft - f.t0) < 0.06 ? 1 : 0, dr = easeIO(clamp(a / 0.8, 0, 1)), sc = lerp(2.3, 1.15, u);
    c.save(); c.translate(x, y); c.rotate(Math.sin(a * Math.PI * 2) * 0.25 * (1 - a));
    c.scale(stretch ? 0.75 : 1, stretch ? 1.5 : 1); drawSpec2d(c, f.type, 0, 0, sc, dr, dr); c.restore();
  }
}
function drawFrame(c) {
  c.strokeStyle = PAPER; c.lineWidth = 1; c.strokeRect(PM + 1.5, PM + 1.5, W - PM * 2, H - PM * 2);
  c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(PM + 0.5, PM + 0.5, W - PM * 2, H - PM * 2);
}
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
// ---------- the return folio: herbarium and gear on the left leaf, the forecast map on the right ----------
function enterFolio(kind) {
  lastEarn = Math.max(0, viewers - BASE_VIEWERS); meta.funds += lastEarn;
  fresh = []; newZone = false;
  for (const g of (kind === 'return' ? cargo : cargo.slice(0, 1))) {       // a tip-over keeps one specimen
    const b = meta.herb[g.type]; meta.herb[g.type] = Math.min(SLOTS, b + 1); if (b < SLOTS && b + 1 >= SLOTS) fresh.push(g.type);
  }
  if (kind === 'return') {
    if (winFlag) meta.won = true;
    meta.wins++; if (meta.wins >= 2 && meta.zone < 3) { meta.zone++; meta.wins = 0; meta.route = 1; newZone = true; }
  }
  meta.runs++; saveMeta();
  state = 'folio'; folioT = 0; focus = { col: 1, idx: 3 }; routeT = uiT - 0.5; sting();
}
function folioRects() {
  const r = [];
  for (let i = 0; i < 3; i++) r.push({ col: 0, idx: i, x: 52, y: 528 + i * 60, w: 556, h: 54 });
  for (let i = 0; i < 3; i++) r.push({ col: 1, idx: i, x: 690, y: 500 + i * 46, w: 530, h: 42 });
  r.push({ col: 1, idx: 3, x: 940, y: 676, w: 290, h: 64 });
  return r;
}
function folioAct(col, idx) {
  if (col === 0) {
    const id = GEAR[idx].id, cost = gearCost(idx);
    if (meta.gear[id] >= 3 || meta.funds < cost) { beep(180, 0.15, 0.08); return; }
    meta.funds -= cost; meta.gear[id]++; buyT[idx] = uiT; saveMeta(); sting();
  } else if (idx < 3) { meta.route = idx; routeT = uiT; saveMeta(); beep(520, 0.08, 0.06); }
  else { saveMeta(); reset(); }
}
function folioKey(code) {
  if (folioT < 0.5) return;
  const n = focus.col === 0 ? 3 : 4;
  if (code === 'ArrowDown') focus.idx = (focus.idx + 1) % n;
  else if (code === 'ArrowUp') focus.idx = (focus.idx + n - 1) % n;
  else if (code === 'ArrowLeft') { focus.col = 0; focus.idx = Math.min(focus.idx, 2); }
  else if (code === 'ArrowRight') { focus.col = 1; focus.idx = Math.min(focus.idx, 3); }
  else if (code === 'Enter' || code === 'Space') folioAct(focus.col, focus.idx);
}
function folioPoint(x, y, click) {
  if (folioT < 0.5) return;
  for (const r of folioRects()) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { focus = { col: r.col, idx: r.idx }; if (click) folioAct(r.col, r.idx); return; }
}
function pips(c, x, y, n, of, col) {
  for (let k = 0; k < of; k++) { c.beginPath(); c.ellipse(x + k * 18, y, 6, 4.5, 0, 0, Math.PI * 2);
    if (k < n) { wash2d(c, col, () => c.ellipse(x + k * 18, y, 6, 4.5, 0, 0, Math.PI * 2)); } c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.ellipse(x + k * 18, y, 6, 4.5, 0, 0, Math.PI * 2); c.stroke(); }
}
function drawFolio(c, st) {
  const u = easeOut(clamp(st / 0.7, 0, 1));
  c.fillStyle = PAPER; c.fillRect(X0, Y0, WI, HI);
  c.strokeStyle = INK; c.lineWidth = 1.4; c.strokeRect(X0 + 16.5, Y0 + 16.5, WI - 33, HI - 33); c.lineWidth = 0.6; c.strokeRect(X0 + 22.5, Y0 + 22.5, WI - 45, HI - 45);
  c.save(); c.globalAlpha = u; c.translate(0, (1 - u) * 24);
  // spine: a pressed gutter of fading hatching
  c.fillStyle = INK; c.beginPath(); lens(c, W / 2, 44, W / 2, 756, 1.2);
  for (let j = 0; j < 10; j++) for (const sx of [-1, 1]) lens(c, W / 2 + sx * (5 + j * 3.4), 60 + j * 4, W / 2 + sx * (5 + j * 3.4), 740 - j * 4, 0.9 - j * 0.08);
  c.fill();
  // left leaf: herbarium family pages
  txt(c, 'Herbarium', 330, 100, '56px ' + FONT_HAND, 'center');
  txt(c, 'Ratings banked', 60, 134, '20px ' + FONT_TEXT, 'left', INK, true);
  txt(c, fmt(meta.funds), 610, 134, '700 24px ' + FONT_TEXT, 'right');
  if (lastEarn) txt(c, '+' + fmt(lastEarn) + ' this segment', 610, 156, 'italic 16px ' + FONT_TEXT, 'right', SAP);
  ['lichen', 'moss', 'pod'].forEach((k, i) => {
    const y = 168 + i * 112, n = meta.herb[k], wk = n >= SLOTS, fr = fresh.includes(k);
    c.fillStyle = INK; c.beginPath(); lens(c, 56, y, 604, y, 0.9); c.fill();
    txt(c, FAMILY[k].fam, 60, y + 28, '22px ' + FONT_TEXT, 'left', INK, true);
    txt(c, SPECIES[k].latin.split(' ')[0] + ' pages', 60, y + 48, 'italic 16px ' + FONT_TEXT);
    for (let q = 0; q < SLOTS; q++) {
      const cx = 94 + q * 66, cy = y + 94;
      if (q < n) { const p = clamp((st - 0.6 - q * 0.12) / 0.4, 0, 1); drawSpec2d(c, k, cx, cy - (1 - easeOut(p)) * 20, 1.0, 1); }
      else { c.save(); c.strokeStyle = INK; c.globalAlpha = 0.5; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.ellipse(cx, cy - 12, 26, 18, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
    }
    txt(c, wk ? FAMILY[k].weak : FAMILY[k].note, 390, y + 34, 'italic 18px ' + FONT_TEXT);
    txt(c, n + ' of ' + SLOTS + ' pressed', 390, y + 58, '16px ' + FONT_TEXT, 'left', wk ? SAP : INK);
    if (wk) {
      const sp = fr ? easeOut(clamp((st - 1.3) / 0.5, 0, 1)) : 1, sc = 1 + (1 - sp) * 0.8;
      c.save(); c.globalAlpha = sp; c.translate(440, y + 96); c.rotate(-0.08); c.scale(sc, sc);
      wash2d(c, GAMBOGE, () => blob(c, 0, -8, 70, 22, 4 + i, 10));
      txt(c, 'Complete', 0, 0, '34px ' + FONT_HAND, 'center'); c.restore();
    }
  });
  // gear ledger
  txt(c, 'Gear', 60, 520, '40px ' + FONT_HAND);
  GEAR.forEach((gr, i) => {
    const y = 528 + i * 60, L = meta.gear[gr.id], cost = gearCost(i), can = L < 3 && meta.funds >= cost, fl = clamp((uiT - buyT[i]) / 0.8, 0, 1);
    if (fl < 1) { c.save(); c.globalAlpha = 0.5 * (1 - fl); c.fillStyle = GAMBOGE; c.fillRect(52, y, 556, 54); c.restore(); }
    c.save(); c.globalAlpha = L >= 3 || can ? 1 : 0.55;
    txt(c, gr.name, 70, y + 24, '22px ' + FONT_TEXT, 'left', INK, true); txt(c, gr.desc, 70, y + 46, 'italic 16px ' + FONT_TEXT);
    pips(c, 420, y + 24, L, 3, GAMBOGE);
    txt(c, L >= 3 ? 'Full' : fmt(cost), 600, y + 32, '700 22px ' + FONT_TEXT, 'right');
    c.restore();
  });
  c.restore();
  // right leaf: the forecast map with inked routes
  c.save(); c.globalAlpha = u; c.translate(0, (1 - u) * 24);
  const zn = ZONES[meta.zone];
  txt(c, 'Forecast', 950, 100, '56px ' + FONT_HAND, 'center');
  txt(c, zn.name + ', ' + Math.round(segLenFor(meta.zone)) + ' seconds of daylight', 950, 134, 'italic 20px ' + FONT_TEXT, 'center');
  const mx = 686, my = 152, mw = 528, mh = 328;
  c.save(); c.beginPath(); c.rect(mx, my, mw, mh); c.clip();
  hatchIn(c, () => c.rect(mx, my, mw, mh), mx, my, mw, mh, rad(8), zn.ice > 0.5 ? 5 : 8, 17, 0.9, PRUSSIAN, 0.55);
  const land = () => { blob(c, 950, 520, 250, 110, 11, 12); };
  c.fillStyle = PAPER; c.beginPath(); land(); c.fill(); hatchIn(c, land, 700, 410, 500, 220, rad(60), 5, 23, 0.9, INK, 0.6);
  c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); land(); c.stroke();
  const stn = [950, 450], ends = [[770, 230], [950, 192], [1130, 232]];
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 1.5; c.strokeRect(mx + 0.5, my + 0.5, mw, mh); c.lineWidth = 0.6; c.strokeRect(mx + 5.5, my + 5.5, mw - 10, mh - 10);
  c.fillStyle = INK; c.fillRect(stn[0] - 9, stn[1] - 9, 18, 12); c.beginPath(); c.moveTo(stn[0] - 12, stn[1] - 9); c.lineTo(stn[0], stn[1] - 20); c.lineTo(stn[0] + 12, stn[1] - 9); c.fill();
  txt(c, 'Pl. VII', stn[0], stn[1] + 22, '16px ' + FONT_TEXT, 'center', INK, true);
  ends.forEach((e, i) => {
    const sel = i === meta.route, cx = (stn[0] + e[0]) / 2 + (i - 1) * 60, cy = (stn[1] + e[1]) / 2 + (i === 1 ? 0 : 36);
    const prog = sel ? easeOut(clamp((uiT - routeT) / 0.7, 0, 1)) : 1;
    c.save(); c.strokeStyle = INK; c.lineCap = 'round';
    if (sel) { c.lineWidth = 3; c.setLineDash([700 * prog, 800]); } else { c.lineWidth = 1.3; c.setLineDash([7, 8]); c.globalAlpha = 0.6; }
    c.beginPath(); c.moveTo(stn[0], stn[1] - 22); c.quadraticCurveTo(cx, cy, e[0], e[1] + 18); c.stroke(); c.restore();
    if (sel) wash2d(c, GAMBOGE, () => blob(c, e[0], e[1] + 20, 11 * prog, 11 * prog, 5 + i, 8), prog);
    c.fillStyle = INK; c.beginPath(); c.moveTo(e[0] - 11, e[1] + 30); c.lineTo(e[0], e[1] + 8); c.lineTo(e[0] + 11, e[1] + 30); c.closePath(); c.globalAlpha = sel ? 0.9 : 0.4; c.fill(); c.globalAlpha = 1;
    drawGlyph(c, ROUTE_T[i].glyph, e[0], e[1] - 12);
  });
  if (newZone) {
    const nz = easeOut(clamp((st - 0.9) / 0.6, 0, 1)); c.save(); c.globalAlpha = nz;
    c.fillStyle = PAPER; c.fillRect(mx + 40, my + 262, mw - 80, 46); c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(mx + 40.5, my + 262.5, mw - 80, 46);
    txt(c, 'A new zone opens: ' + zn.name, mx + mw / 2, my + 296, '30px ' + FONT_HAND, 'center'); c.restore();
  }
  zn.routes.forEach((nm, i) => {
    const y = 500 + i * 46, sel = i === meta.route, rt = ROUTE_T[i];
    if (sel) { wash2d(c, GAMBOGE, () => c.rect(690, y, 530, 42), 0.35); }
    txt(c, nm, 706, y + 28, 'italic 20px ' + FONT_TEXT);
    txt(c, 'wind', 960, y + 27, '16px ' + FONT_TEXT, 'left', INK, true); pips(c, 1018, y + 22, rt.wp, 3, PRUSSIAN);
    txt(c, 'yield', 1086, y + 27, '16px ' + FONT_TEXT, 'left', INK, true); pips(c, 1144, y + 22, rt.yp, 3, SAP);
  });
  txt(c, 'Sledge out', 1085, 724, '46px ' + FONT_HAND, 'center');
  c.fillStyle = INK; c.beginPath(); lens(c, 960, 738, 1210, 738, 1.2); c.fill();
  // focus: an engraved pointer and underline at the chosen line
  const fr = folioRects().find(r => r.col === focus.col && r.idx === focus.idx);
  if (fr) {
    const px = fr.x - 14 + 3 * Math.sin(uiT * 5), py = fr.y + fr.h / 2;
    c.fillStyle = INK; c.beginPath(); c.moveTo(px - 10, py - 8); c.lineTo(px + 4, py); c.lineTo(px - 10, py + 8); c.closePath(); c.fill();
    c.beginPath(); lens(c, fr.x, fr.y + fr.h - 1, fr.x + fr.w, fr.y + fr.h - 1, 1.1); c.fill();
  }
  c.restore();
}
function drawOverlay() {
  if (artKey !== fontsReady) buildArt();
  const c = overL.c;
  c.setTransform(OK, 0, 0, OK, 0, 0); c.clearRect(0, 0, W, H);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  const fk = Math.round(frost * 20);
  if (frost > 0.02) { if (fk !== frostKey) { frostKey = fk; buildFrost(); } c.drawImage(frostL.cv, 0, 0, W, H); }
  let under = null, leaf = -1, slip = null;
  const kept = cargo.length ? cargo[0].type : 'pod';
  if (state === 'cut' && snapOK) {
    const T = tipT, S = [[0, 0.45, 0.5], [0.55, 0.6, 0.28], [1.3, 0.8, 0.12]];
    for (const [t0, d, amp] of S) { const u = (T - t0) / d; if (u > 0 && u < 1) slip = amp * HI * Math.sin(Math.PI * easeOut(u)); if (u > -0.12 && u <= 0 && t0 === 0) slip = 0; }
    if (slip === null && T < 2.1) slip = 0;
    if (T >= 2.1) { under = ['card', 'Technical Difficulties', kept]; leaf = T < 2.7 ? easeIO((T - 2.1) / 0.6) : -1; slip = null; }
  } else if (state === 'pause') {
    under = ['card', 'Please Stand By', 'pod']; leaf = easeIO(clamp(pauseT / 0.6, 0, 1)); if (leaf >= 1) leaf = -1;
    if (pauseT < 0.6) leaf = easeIO(clamp(pauseT / 0.6, 0, 1)); else leaf = -1;
  } else if (state === 'return' && snapOK) {
    under = winFlag ? ['card', 'The Poppy, Live', 'pod'] : ['sheet']; leaf = retT < 0.7 ? easeIO(retT / 0.7) : -1;
  }
  stepCurls(frameDt); drawCurls(c);
  if (under) { c.save(); if (under[0] === 'card') drawCard(c, under[1], under[2]); else drawSheet(c, Math.max(0, retT - 0.7)); c.restore(); }
  if (state === 'folio') { drawFolio(c, folioT); drawFrame(c); overL.tex.needsUpdate = true; return; }
  drawBug(c); drawRibbon(c); drawFlights(c);
  if (slip !== null) drawSlip(c, slip);
  if (leaf >= 0) drawLeaf(c, leaf);
  drawFrame(c);
  if (state === 'wait' || (state === 'play' && playT < 0.7)) drawTitle(c);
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
  if (grab || pending) {                         // freeze the live picture: it becomes the leaf that turns or slips
    if (snapCv.width !== cv.width || snapCv.height !== cv.height) { snapCv.width = cv.width; snapCv.height = cv.height; }
    snapC.drawImage(cv, 0, 0); snapOK = true; grab = false;
    if (pending === 'pause' && state === 'play') { state = 'pause'; pauseT = 0; resuming = false; }
    else if (pending === 'return' && state === 'play') { state = 'return'; retT = 0; }
    pending = null;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})().catch(e => { console.error('Station 7 failed to start:', e); });
