// Drawing only: builds the lit relief diorama and syncs it from state. Never mutates state.
import * as THREE from 'three';
import { PAL, FONT_CARVED, FONT_NUM, SUN_ELEV } from './style.js';
import { RES_OF, hexAt, key, DIRS, dist } from './state.js';

export const S = 1, SQ3 = Math.sqrt(3), TOP = 0.3;
export const hexPos = (q, r) => ({ x: S * SQ3 * (q + r / 2), z: S * 1.5 * r });
export function pixelToHex(x, z) {
  const qf = (SQ3 / 3 * x - z / 3) / S, rf = (2 / 3 * z) / S;
  let cx = qf, cz = rf, cy = -cx - cz, rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz);
  const dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
  return { q: rx, r: rz };
}
export const easeOutBack = t => { const c = 1.70158; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const col = c => new THREE.Color(c);

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function terrainTex(kind) {
  const base = { meadow: '#8a9a5c', forest: '#5f6e45', rock: '#9b9486', plain: '#c4b58f' }[kind];
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); seed = 11 + kind.length;
    for (let i = 0; i < 2600; i++) {
      const l = rnd(); g.fillStyle = `rgba(${l > .5 ? '255,245,200' : '40,35,20'},${0.05 + rnd() * 0.1})`;
      const x = rnd() * w, y = rnd() * h;
      if (kind === 'meadow') g.fillRect(x, y, 1.2, 3 + rnd() * 6);
      else if (kind === 'rock') { g.fillRect(x, y, 2 + rnd() * 5, 1 + rnd() * 2); }
      else g.fillRect(x, y, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    if (kind === 'meadow') for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(214,180,80,.35)'; g.fillRect(rnd() * w, rnd() * h, 2, 8 + rnd() * 6); }
    if (kind === 'rock') { g.strokeStyle = 'rgba(50,45,40,.35)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(rnd() * w, rnd() * h); g.lineTo(rnd() * w, rnd() * h); g.stroke(); } }
  }, true);
}
function strataTex() {
  return canvasTex(512, 128, (g, w, h) => {
    const cols = ['#d9cbb0', '#c9b48f', '#a88b64', '#7a5f42', '#8d7350'];
    let y = 0, i = 0; seed = 5;
    while (y < h) { const th = 10 + rnd() * 20; g.fillStyle = cols[i++ % cols.length]; g.fillRect(0, y, w, th); y += th; }
    for (let k = 0; k < 2200; k++) { g.fillStyle = `rgba(60,45,30,${rnd() * .18})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
  }, true);
}
function textPlane(w, h, pw, ph, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }));
  m.userData.redraw = (...a) => { draw(g, w, h, ...a); tex.needsUpdate = true; };
  m.receiveShadow = true; return m;
}
const carve = (g, txt, x, y, size, align = 'center') => {
  g.font = `${size}px ${FONT_CARVED}`; g.textAlign = align; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,250,235,.7)'; g.fillText(txt, x + 1.5, y + 1.5);
  g.fillStyle = PAL.loam; g.fillText(txt, x, y);
};

export function makeTag(lines, afford) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = afford ? '#b78a55' : '#e4dac4'; g.beginPath(); g.roundRect(6, 6, 244, 116, 10); g.fill();
  g.strokeStyle = PAL.loam; g.lineWidth = 3; g.stroke();
  g.fillStyle = afford ? '#2c2014' : PAL.slate; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `44px ${FONT_CARVED}`; g.fillText(lines[0], 128, 40);
  g.font = `40px ${FONT_NUM}`; g.fillText(lines[1], 128, 90);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false }));
  sp.scale.set(2.7, 1.35, 1); return sp;
}

const mat = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, flatShading: true });
const M = { stone: mat('#a9a392'), wood: mat('#7b5a3a'), thatch: mat('#b8923f'), leaf: mat('#4b6238'), wall: mat('#c8bba0'),
  body: mat(PAL.loam), scarf: mat(PAL.ochre), skin: mat('#c79a76'), plot: mat('#6e5a36'), crop: mat('#c9a845'),
  limeBox: mat(PAL.limestone, .95), pale: mat('#e6dcc6', .95) };
const shadowed = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

export function makeFarmMini() {
  const g = new THREE.Group();
  const plot = new THREE.Mesh(new THREE.BoxGeometry(1.25, .08, 1.25), M.plot); plot.position.y = .04; g.add(plot);
  for (let i = -2; i <= 2; i++) { const row = new THREE.Mesh(new THREE.BoxGeometry(1.1, .12, .1), M.crop); row.position.set(0, .12, i * .22); g.add(row); }
  const barn = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, .4), M.wood); barn.position.set(.4, .25, -.4); g.add(barn);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(.45, .3, 4), M.thatch); roof.rotation.y = Math.PI / 4; roof.position.set(.4, .56, -.4); g.add(roof);
  return shadowed(g);
}
function makeHall() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, .2, 1.3), M.stone); base.position.y = .1; g.add(base);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, .7, 1.0), M.wall); body.position.y = .55; g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.0, .6, 4), M.thatch); roof.rotation.y = Math.PI / 4; roof.position.y = 1.2; g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(.3, .45, .05), M.wood); door.position.set(0, .42, .52); g.add(door);
  return shadowed(g);
}
function makeVillager() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const b = new THREE.Mesh(new THREE.ConeGeometry(.17, .4, 8), M.body); b.position.y = .22; body.add(b);
  const sc = new THREE.Mesh(new THREE.TorusGeometry(.1, .035, 6, 10), M.scarf); sc.rotation.x = Math.PI / 2; sc.position.y = .4; body.add(sc);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), M.skin); head.position.y = .5; body.add(head);
  const tool = new THREE.Group(); tool.position.set(.14, .36, 0);
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .5, 5), M.wood); haft.position.y = .1; tool.add(haft);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(.14, .08, .03), M.stone); blade.position.set(.05, .33, 0); tool.add(blade);
  body.add(tool);
  const carry = new THREE.Mesh(new THREE.BoxGeometry(.16, .12, .16), M.thatch); carry.position.set(0, .62, 0); carry.visible = false; g.add(carry);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(.9, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = .3; g.add(hit);
  g.userData = { body, head, tool, carry, hit };
  return shadowed(g);
}

export function createWorld(canvas, state) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = col('#d3c7ae'); scene.fog = new THREE.Fog('#d3c7ae', 60, 140);
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 250);
  scene.add(new THREE.HemisphereLight('#efe2c6', PAL.slate, 0.75));
  const sun = new THREE.DirectionalLight('#ffd9a0', 2.6); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 80 }); sun.shadow.bias = -0.0006;
  const setSun = (elev, az = 235) => {
    const e = elev * Math.PI / 180, a = az * Math.PI / 180;
    sun.position.set(Math.cos(e) * Math.sin(a) * 35, Math.sin(e) * 35, Math.cos(e) * Math.cos(a) * 35);
  };
  setSun(SUN_ELEV);

  // ground + plinth
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: '#d3c7ae', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -1.6; ground.receiveShadow = true; scene.add(ground);
  const PW = 13.4, PD = 13.2, PH = 1.6, zFront = PD / 2;
  const st = strataTex(); st.repeat.set(1, 1);
  const sideMat = new THREE.MeshStandardMaterial({ map: st, roughness: 1 });
  const topMat = new THREE.MeshStandardMaterial({ color: PAL.limestone, roughness: .95 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, PD), [sideMat, sideMat, topMat, topMat, sideMat, sideMat]);
  plinth.position.y = -PH / 2; plinth.castShadow = plinth.receiveShadow = true; scene.add(plinth);
  const title = textPlane(1024, 128, 8, 1, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(217,203,176,.88)'; g.fillRect(0, 0, w, h);
    carve(g, 'EXPEDITION', w / 2, h / 2, 84);
  });
  title.userData.redraw(); title.position.set(0, -0.62, zFront + 0.01); scene.add(title);

  // stock counters on the south rim
  const counters = textPlane(1024, 160, 8.2, 1.28, (g, w, h) => drawCounters(g, w, h));
  counters.rotation.x = -Math.PI / 2; counters.position.set(0, 0.012, zFront - 0.58); scene.add(counters);
  const shown = { grain: -1, timber: -1, stone: -1 }, disp = { grain: 0, timber: 0, stone: 0 };
  function drawCounters(g, w, h) {
    g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(91,70,50,.35)'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
    ['grain', 'timber', 'stone'].forEach((k, i) => {
      const cx = 170 + i * 342;
      carve(g, k.toUpperCase(), cx, 24, 28);
      g.fillStyle = '#b9aa8c'; g.beginPath(); g.roundRect(cx - 100, 52, 200, 90, 14); g.fill();
      g.strokeStyle = PAL.loam; g.lineWidth = 3; g.stroke();
      const v = disp[k], base = Math.floor(v), f = v - base;
      g.save(); g.beginPath(); g.roundRect(cx - 98, 54, 196, 86, 12); g.clip();
      g.fillStyle = PAL.loam; g.font = `bold 70px ${FONT_NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(base), cx, 98 - f * 80); g.fillText(String(base + 1), cx, 98 + 80 - f * 80);
      g.restore();
    });
  }

  // hexes
  const hexGeo = new THREE.CylinderGeometry(S * 0.93, S * 0.98, TOP + 0.05, 6); hexGeo.translate(0, (TOP + 0.05) / 2 - 0.05, 0);
  const kinds = ['meadow', 'forest', 'rock', 'plain'];
  const inst = {}, slot = {}, lift = {}, liftT = {};
  kinds.forEach(k => {
    const list = state.hexes.filter(h => h.terrain === k);
    const im = new THREE.InstancedMesh(hexGeo, new THREE.MeshStandardMaterial({ map: terrainTex(k), roughness: .92 }), list.length);
    im.receiveShadow = im.castShadow = true; inst[k] = im; scene.add(im);
    list.forEach((h, i) => { slot[key(h.q, h.r)] = [k, i]; });
  });
  const dummy = new THREE.Object3D();
  function setHexMatrix(h) {
    const [k, i] = slot[key(h.q, h.r)], p = hexPos(h.q, h.r);
    dummy.position.set(p.x, lift[key(h.q, h.r)] || 0, p.z); dummy.rotation.y = 0; dummy.updateMatrix();
    inst[k].setMatrixAt(i, dummy.matrix); inst[k].instanceMatrix.needsUpdate = true;
  }
  state.hexes.forEach(setHexMatrix);

  // props per hex
  const props = {}, buildingAnim = {}, nod = {};
  state.hexes.forEach(h => {
    const p = hexPos(h.q, h.r), g = new THREE.Group(); g.position.set(p.x, TOP, p.z); scene.add(g);
    seed = 31 + h.q * 13 + h.r * 7;
    if (h.terrain === 'forest') for (let i = 0; i < 4; i++) {
      const t = new THREE.Group(), s = .7 + rnd() * .5;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, .3, 5), M.wood); trunk.position.y = .15; t.add(trunk);
      for (let j = 0; j < 2; j++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.28 - j * .07, .5, 6), M.leaf); c.position.y = .45 + j * .28; t.add(c); }
      t.scale.setScalar(s); t.position.set((rnd() - .5) * 1.1, 0, (rnd() - .5) * 1.0); g.add(shadowed(t));
    }
    if (h.terrain === 'rock') for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(.18 + rnd() * .2), M.stone);
      r.position.set((rnd() - .5) * 1.0, .12, (rnd() - .5) * .9); r.rotation.set(rnd() * 3, rnd() * 3, 0); r.scale.y = .7; g.add(shadowed(r));
    }
    if (h.terrain === 'meadow') for (let i = 0; i < 14; i++) {
      const b = new THREE.Mesh(new THREE.ConeGeometry(.03, .18, 3), M.leaf);
      b.position.set((rnd() - .5) * 1.4, .09, (rnd() - .5) * 1.3); g.add(b); b.userData.sway = rnd() * 6;
    }
    props[key(h.q, h.r)] = g;
  });
  const hallM = makeHall(); const hp = hexPos(0, 0); hallM.position.set(hp.x, TOP, hp.z); scene.add(hallM);
  // dry-stone boundary wall
  const wall = new THREE.Group(); const apo = 2.62, R = apo / Math.cos(Math.PI / 6);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, b = new THREE.Mesh(new THREE.BoxGeometry(R * 0.96, .16, .13), M.wall);
    b.position.set(Math.cos(a) * apo, TOP + .08, Math.sin(a) * apo); b.rotation.y = -a + Math.PI / 2; wall.add(shadowed(b));
  }
  wall.position.set(hp.x, 0, hp.z); scene.add(wall);

  // selection ring (only the bevel glows ochre)
  const ring = new THREE.Mesh(new THREE.RingGeometry(S * 0.84, S * 0.94, 6), new THREE.MeshBasicMaterial({ color: PAL.ochre, side: THREE.DoubleSide, fog: false }));
  ring.rotation.set(-Math.PI / 2, 0, Math.PI / 2); ring.visible = false; scene.add(ring);
  const surplusG = new THREE.Group(); scene.add(surplusG);
  const surplusCount = { grain: 0, timber: 0, stone: 0 };

  // villagers
  const vill = state.villagers.map(v => { const m = makeVillager(); scene.add(m); return m; });
  const vstate = state.villagers.map(() => ({ face: 0, crouch: 0, lastTask: 'idle' }));

  const pegs = new THREE.Group(); scene.add(pegs);

  function sync(s, dt, t, sel, selected) {
    // counters odometer
    let dirty = false;
    for (const k of ['grain', 'timber', 'stone']) {
      disp[k] += (s.stock[k] - disp[k]) * Math.min(1, dt * 8); if (Math.abs(s.stock[k] - disp[k]) < .01) disp[k] = s.stock[k];
      const r = Math.round(disp[k] * 20); if (r !== shown[k]) { shown[k] = r; dirty = true; }
    }
    if (dirty) counters.userData.redraw();
    // hex lift
    for (const h of s.hexes) {
      const k = key(h.q, h.r), want = sel && sel.q === h.q && sel.r === h.r ? 0.12 : 0, cur = lift[k] || 0;
      if (cur !== want) {
        const a = liftT[k] = Math.min(1, (liftT[k] ?? 0) + dt / 0.22);
        const from = want > 0 ? 0 : 0.12; lift[k] = from + (want - from) * (want > 0 ? easeOutBack(a) : easeOut(a));
        if (a >= 1) { lift[k] = want; liftT[k] = 0; }
        setHexMatrix(h); const p = props[k]; p.position.y = TOP + lift[k];
        if (buildingAnim[k]?.mesh) buildingAnim[k].mesh.position.y = lift[k];
      }
    }
    if (sel) { const p = hexPos(sel.q, sel.r); ring.position.set(p.x, TOP + 0.012 + (lift[key(sel.q, sel.r)] || 0), p.z); ring.visible = true; } else ring.visible = false;
    ring.material.color.set(PAL.ochre).multiplyScalar(0.85 + 0.15 * Math.sin(t * 4));
    // buildings
    for (const h of s.hexes) {
      const k = key(h.q, h.r);
      if (h.building && !buildingAnim[k]) {
        const m = makeFarmMini(), p = hexPos(h.q, h.r);
        m.position.set(p.x, TOP, p.z); scene.add(m);
        const sc = new THREE.Group(); // scaffold poles
        for (const [x, z] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .8, 5), M.wood); pole.position.set(x, .4, z); sc.add(pole); }
        m.add(shadowed(sc));
        buildingAnim[k] = { mesh: m, scaffold: sc, t0: t };
        for (const [dq, dr] of DIRS) { const n = hexAt(s, h.q + dq, h.r + dr); if (n && n.building === h.building) nod[key(n.q, n.r)] = t + 0.5; }
      }
      const a = buildingAnim[k];
      if (a) {
        const u = (t - a.t0) / 1.0;
        a.mesh.children.forEach(c => { if (c !== a.scaffold) c.scale.y = u < .45 ? Math.max(.001, u / .45 * .85) : easeOutBack(Math.min(1, (u - .45) / .55)) * .15 + .85; });
        a.scaffold.visible = u < .6;
        const n = nod[k]; a.mesh.rotation.z = n && t > n && t < n + .4 ? Math.sin((t - n) / .4 * Math.PI * 2) * .06 : 0;
        const n2 = nod[k]; if (n2 && t < n2 && t > n2 - 0.5) a.mesh.rotation.z = 0;
      }
      // meadow sway
      const g = props[k]; if (h.terrain === 'meadow') g.children.forEach(c => { if (c.userData.sway !== undefined) c.rotation.z = Math.sin(t * 1.6 + c.userData.sway) * 0.12; });
    }
    // surplus stacks beside the storehouse
    const spots = { grain: [-0.45, 0.5], timber: [0, 0.5], stone: [0.45, 0.5] };
    const sp = hexPos(0, 1);
    for (const k of ['grain', 'timber', 'stone']) {
      const n = Math.min(12, Math.floor(s.surplus[k] / 3) + (s.surplus[k] > 0 ? 1 : 0));
      if (n !== surplusCount[k]) {
        surplusCount[k] = n;
        surplusG.children.filter(c => c.userData.k === k).forEach(c => surplusG.remove(c));
        for (let i = 0; i < n; i++) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(.26, .12, k === 'timber' ? .36 : .26), k === 'grain' ? M.thatch : k === 'timber' ? M.wood : M.stone);
          b.position.set(sp.x + spots[k][0] * 1.2 + ((i % 2) - .5) * .08, TOP + .06 + Math.floor(i / 2) * .12, sp.z - .2 + spots[k][1] * 0);
          b.userData.k = k; surplusG.add(shadowed(b));
        }
      }
    }
    // villagers
    s.villagers.forEach((v, i) => {
      const m = vill[i], d = m.userData, vs = vstate[i], hp0 = hexPos(v.at.q, v.at.r);
      let x = hp0.x, z = hp0.z, bob = 0, tx = null;
      const atHall = v.at.q === 0 && v.at.r === 0 && !v.next && v.task === 'idle';
      const ang = i * 2.1 + 0.5;
      if (v.next) { const np = hexPos(v.next.q, v.next.r), e = easeInOut(v.t); x += (np.x - x) * e; z += (np.z - z) * e; tx = [np.x - hp0.x, np.z - hp0.z]; bob = Math.abs(Math.sin(v.t * Math.PI * 2)) * .06; }
      else if (atHall) { x += Math.cos(ang) * .95; z += Math.sin(ang) * .95 + .2; }
      else { x += Math.cos(ang) * .3; z += Math.sin(ang) * .3; }
      let tgt = v.target ? hexPos(v.target.q, v.target.r) : null;
      if (tx) vs.face = Math.atan2(tx[0], tx[1]); else if (tgt && !atHall) vs.face = Math.atan2(tgt.x - x, tgt.z - z);
      else if (sel) { const sp2 = hexPos(sel.q, sel.r); vs.face = Math.atan2(sp2.x - x, sp2.z - z); }
      let df = ((vs.face - m.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; m.rotation.y += df * Math.min(1, dt * 8);
      const hung = s.stock.grain <= 0;
      const crouchWant = v.task === 'crouch' ? 1 : 0; vs.crouch += (crouchWant - vs.crouch) * Math.min(1, dt * 14);
      let sy = 1 - vs.crouch * .22, lean = 0;
      let swing = 0;
      if (v.task === 'work') { const need = 3, ph = (t * 2.4 + i) % 1; swing = ph < .3 ? -ph / .3 : (1 - (ph - .3) / .7) * -1 + 1 - 1; swing = Math.sin(t * 7.5 + i) * .6; lean = .15; }
      d.body.scale.y = sy; d.body.rotation.x = lean + (hung ? .25 : 0);
      d.tool.rotation.z = v.task === 'work' ? -.4 + swing : -.2 - (v.next ? .2 : 0);
      m.position.set(x, TOP + (lift[key(v.at.q, v.at.r)] || 0) + bob - vs.crouch * .0, z);
      d.carry.visible = !!v.carry;
      if (v.carry) { d.carry.material = v.carry === 'timber' ? M.wood : v.carry === 'stone' ? M.stone : M.thatch; d.carry.position.y = .7 + Math.sin(t * 6) * .01; }
      const prog = !!s; d.head.rotation.y = 0;
    });
    // pegs pop-in
    pegs.children.forEach(p => { const a = Math.min(1, (t - p.userData.t0) / .3); p.scale.setScalar(Math.max(.001, easeOutBack(a))); });
  }

  function showPegs(list, t) {
    pegs.clear();
    for (const o of list) {
      const g = new THREE.Group(), p = hexPos(o.q, o.r); g.position.set(p.x, TOP, p.z);
      const mini = o.afford ? makeFarmMini() : makeFarmMini();
      mini.scale.setScalar(.45); g.add(mini);
      if (!o.afford) mini.traverse(c => { if (c.isMesh) c.material = M.pale; });
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .9, 5), M.wood); stake.position.set(0, .45, .25); g.add(stake);
      const tag = makeTag(o.lines, o.afford); tag.position.set(0, 1.15, .25); g.add(tag);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(.95, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .6; g.add(hit);
      g.userData = { t0: t, peg: o, hit }; pegs.add(g);
    }
  }
  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  return { renderer, scene, camera, setSun, sync, showPegs, pegs, vill, resize, zFront, hexPos };
}
