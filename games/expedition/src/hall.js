// P7a M2: the syndicate hall. A long dais east of the region table, reached by swiping from the region. The ally's plinth carries a live miniature of its
// settlement, a carved plaque (name, regard both ways), two slate need tablets hung from a beam, note-stones that surface on the dais and sink after 30s,
// and a chalk road along which gift carts run. Drawing only: reads state, never mutates it.
import * as THREE from 'three';
import { PAL, FONT_NUM, FONT_CARVED, RIVAL_COL } from './style.js';
import { mat, M, box, cyl, shadowed, textPlane, engrave, stoneLabel, bevBox, easeInOut, easeOut, easeOutBack, hexPos } from './world.js';
import { settlementOf, memberNeed, playerNeed, parcelOf, GIFT_T, CART_CAP, FAV_MAX, WORKS, WORK_KINDS, WORK_STAGES, WORK_CARGOS, workReq, workLack, canContribute, WORK_PERK, WORK_RELIC, RELICS, favOf, rivalStages, canSpyRival, SPY_T, standings, seasonLeft, SEASON_T, cultureFavour } from './state.js';

export const HALLV = { x: 56, z: 0, w: 10.4, notes: 3, noteLife: 30, wx: 14 };
// the camera's rig for a (fractional) page: 0 members, 1 works, 2 KILN, 3 TIDE (both on the rivals dais, one bay each), 4 the Grand Hall; each step glides eased
// wx: each dais stands this far east of the last. The rival bays are BAY apart in z; the camera looks down steeper on the rival bays so arch crowns never hide the miniatures
const e01 = u => easeInOut(Math.max(0, Math.min(1, u))), BAY = [-8, 11], GZ = 1.4, RZ = [BAY[0] + 7.1, BAY[1] + 7.1];
export const pageX = u => HALLV.wx * (e01(u) + e01(u - 1) + e01(u - 3));
export const pageZ = u => 3.0 + (RZ[0] - 3.0) * e01(u - 1) + (RZ[1] - RZ[0]) * e01(u - 2) + (GZ - RZ[1]) * e01(u - 3);
export const pagePitch = u => 57 + 15 * e01(u - 1) - 10 * e01(u - 3);
const MS = .42, PT = 1.46, V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TERR_COL = { meadow: '#8da05a', forest: '#5d7243', rock: '#a39b8a', plain: '#c9b98f' }, TERR_H = { meadow: .07, forest: .09, rock: .14, plain: .06 };
const BLD_COL = { farm: '#c9a845', lumber: '#7b5a3a', quarry: '#7f7a6b', house: '#b8923f', mill: '#e6dcc6' }, FLAG_COL = { granary: '#c9a845', timberwright: '#7b5a3a', mason: '#a9a392', smith: '#4F5F6B' };
const CARGO_COL = { grain: '#c9a845', timber: '#7b5a3a', stone: '#a9a392' };
const CHALK = '#EEE7D3';
const ROAD = [V3(-4.6, 0, 6.6), V3(-4.6, 0, 1.4), V3(-3.55, 0, 1.4)]; // gate (south-west) to the plinth's west face
const roadLen = ROAD.slice(1).reduce((a, p, i) => a + p.distanceTo(ROAD[i]), 0);
const onRoad = u => { let d = clamp(u, 0, 1) * roadLen; for (let i = 1; i < ROAD.length; i++) { const l = ROAD[i].distanceTo(ROAD[i - 1]); if (d <= l || i === ROAD.length - 1) { const k = l ? clamp(d / l, 0, 1) : 0; return { p: ROAD[i - 1].clone().lerp(ROAD[i], k), dir: ROAD[i].clone().sub(ROAD[i - 1]).normalize() }; } d -= l; } };
const CNAME = { grain: 'GRAIN', timber: 'TIMBER', stone: 'STONE', goods: 'TOOLS' };
const CLAB = c => CNAME[c] || String(c).toUpperCase();
// the cargo a tap on a work would give right now (null when nothing fits)
export const giveCargo = (s, kind) => WORK_CARGOS.find(c => canContribute(s, kind, c)) || null;
const words = t => { const w = t.split(' '); if (t.length <= 24 || w.length < 3) return [t]; let best = 1, bd = 1e9; for (let k = 1; k < w.length; k++) { const d = Math.abs(w.slice(0, k).join(' ').length - w.slice(k).join(' ').length); if (d < bd) { bd = d; best = k; } } return [w.slice(0, best).join(' '), w.slice(best).join(' ')]; };
export const workNote = e => e.done ? (e.stage >= WORK_STAGES ? 'THE ' + WORKS[e.kind].label + ' STANDS · ' + WORK_PERK[e.kind] : 'THE ' + WORKS[e.kind].label + ' RAISED STAGE ' + e.stage) : e.who + ' GAVE ' + e.n + ' ' + CLAB(e.cargo) + ' TO THE ' + WORKS[e.kind].label;
export const noteText = (name, e) => e.cat === 'gift' ? name + ' SENT ' + e.n + ' ' + CNAME[e.cargo] : e.cat === 'got' ? e.n + ' ' + CNAME[e.cargo] + ' REACHED ' + name
  : ({ build: name + ' BUILT A ' + String(e.kind || 'BUILDING').toUpperCase(), upgrade: e.type === 'fold' ? name + ' FOLDED' : e.type === 'charter' ? name + ' CARVED A CHARTER' : name + ' RAISED THE HALL', ship: name + ' SHIPPED ' + String(e.cargo || 'GOODS').toUpperCase(),
    stance: name + ' CHANGED A STANCE', found: e.type === 'road' ? name + ' LAID A ROAD' : name + ' FOUNDED A TILE', expedition: name + ' SET OUT' })[e.cat] || null;

// a sunk tablet with a chiselled word, drawn at 1024px so the big toast stays crisp
function bigLabel(pw, ph) {
  const m = textPlane(1024, Math.round(1024 * ph / pw), pw, ph, (g, w, h, txt) => { g.clearRect(0, 0, w, h);
    const r = h * .22; g.fillStyle = 'rgba(80,60,40,.34)'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, r); g.fill();
    g.strokeStyle = 'rgba(60,44,30,.85)'; g.lineWidth = 8; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, r); g.stroke();
    g.strokeStyle = 'rgba(255,248,230,.85)'; g.lineWidth = 5; g.beginPath(); g.roundRect(11, 14, w - 12, h - 12, r); g.stroke();
    let f = h * .62; g.font = `${f}px ${FONT_CARVED}`; while (g.measureText(txt).width > w * .86 && f > 24) { f -= 4; g.font = `${f}px ${FONT_CARVED}`; } engrave(g, txt, w / 2, h / 2 + h * .03, f); });
  Object.assign(m.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.receiveShadow = false; m.renderOrder = 4; return m;
}

export function createHall({ world }) {
  const { realScene, capMat, PH } = world;
  const g = new THREE.Group(); g.position.set(HALLV.x, -PH, HALLV.z); g.visible = false; realScene.add(g);
  const hits = [], hitBox = (w, h, d, x, y, z, k, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData.hall = { k, i }; g.add(m); hits.push(m); return m; };
  const slate = mat(PAL.slate, .9), slateIn = mat('#c9bb99', .95), rope = mat('#8a7350', .95);
  // the dais, the plinth, the stone the plaque lies on
  const dais = bevBox(HALLV.w + 1.6, .34, 19.0, .06, capMat); dais.position.set(0, .17, 3.9); g.add(dais);
  const plinth = bevBox(6.8, 1.12, 5.0, .07, capMat); plinth.position.set(0, .34 + .56, -.3); g.add(plinth);
  const plSlab = bevBox(6.4, .36, 2.9, .06, capMat); plSlab.position.set(0, .34 + .18, 8.15); g.add(plSlab);
  shadowed(dais); shadowed(plinth); shadowed(plSlab); hitBox(6.8, 2.4, 5.0, 0, 1.5, -.3, 'ally');
  // --- the live miniature: instanced hex prisms, trees, buildings and villagers on the plinth
  const mini = new THREE.Group(); mini.position.set(0, PT, -.3); g.add(mini);
  const hexGeo = new THREE.CylinderGeometry(MS * .965, MS * .965, 1, 6); hexGeo.translate(0, .5, 0);
  const treeGeo = new THREE.ConeGeometry(.5, 1, 6); treeGeo.translate(0, .5, 0); const bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, .5, 0);
  const white = mat('#ffffff', .85), hexI = new THREE.InstancedMesh(hexGeo, white, 37), treeI = new THREE.InstancedMesh(treeGeo, white, 80), bldI = new THREE.InstancedMesh(bGeo, white, 48), vilI = new THREE.InstancedMesh(bGeo, white, 14);
  for (const m of [hexI, treeI, bldI, vilI]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; mini.add(m); }
  const flag = new THREE.Group(); { const pole = box(.012, .34, .012, M.wood, 0, .17, 0), cl = new THREE.Mesh(new THREE.PlaneGeometry(.2, .12), new THREE.MeshStandardMaterial({ color: PAL.ochre, side: THREE.DoubleSide, roughness: .9 })); cl.geometry.translate(.1, 0, 0); cl.position.y = .3; flag.add(pole, cl); flag.userData.cloth = cl; mini.add(flag); }
  const tmp = new THREE.Object3D(), col = new THREE.Color(); let sigM = '', ally = null;
  const hexXZ = (q, r) => { const p = hexPos(q, r); return { x: p.x * MS, z: p.z * MS }; };
  function rebuild(st) {
    let nt = 0, nb = 0; const hs = st.hexes;
    hs.forEach((h, i) => { const p = hexXZ(h.q, h.r), ht = (TERR_H[h.terrain] || .06) * 1.0 + .0;
      tmp.position.set(p.x, 0, p.z); tmp.rotation.set(0, 0, 0); tmp.scale.set(1, ht * 1.9 + .05, 1); tmp.updateMatrix(); hexI.setMatrixAt(i, tmp.matrix);
      hexI.setColorAt(i, col.set(TERR_COL[h.terrain] || '#c9b98f')); const top = ht * 1.9 + .05;
      if (h.terrain === 'forest' && !h.building) for (let k = 0; k < 2 && nt < 80; k++) { tmp.position.set(p.x + (k ? .09 : -.08), top, p.z + (k ? -.05 : .06)); tmp.scale.set(.2, .26 - k * .06, .2); tmp.updateMatrix(); treeI.setMatrixAt(nt, tmp.matrix); treeI.setColorAt(nt++, col.set(k ? '#4b6238' : '#5d7243')); }
      if (h.building && nb < 47) { const L = h.level || 1; tmp.position.set(p.x, top, p.z); tmp.scale.set(.3, .1 + .05 * L, .3); tmp.updateMatrix(); bldI.setMatrixAt(nb, tmp.matrix); bldI.setColorAt(nb++, col.set(BLD_COL[h.building] || '#b8923f')); }
      else if (h.site) { tmp.position.set(p.x, top, p.z); tmp.scale.set(.26, .3, .26); tmp.updateMatrix(); bldI.setMatrixAt(nb, tmp.matrix); bldI.setColorAt(nb++, col.set('#8b5e3c')); } });
    { const hh = .18 + .08 * st.hall.level; tmp.position.set(0, .12, 0); tmp.scale.set(.42, hh, .42); tmp.updateMatrix(); bldI.setMatrixAt(nb, tmp.matrix); bldI.setColorAt(nb++, col.set('#d9cbb0')); flag.position.set(0, .12 + hh, 0); }
    treeI.count = nt; bldI.count = nb; for (const m of [hexI, treeI, bldI]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    flag.visible = !!st.charter.kind; if (st.charter.kind) flag.userData.cloth.material.color.set(FLAG_COL[st.charter.kind] || PAL.ochre);
  }
  const vp = [];
  function villagers(st, dt, t) {
    const vs = st.villagers; vilI.count = Math.min(vs.length, 14);
    vs.slice(0, 14).forEach((v, i) => { const a = hexXZ(v.at.q, v.at.r), b = v.next ? hexXZ(v.next.q, v.next.r) : a, w = v.task === 'work' && v.target ? hexXZ(v.target.q, v.target.r) : a, tx = (v.next ? b.x : w.x * 0 + a.x), tz = (v.next ? b.z : a.z);
      const o = vp[i] || (vp[i] = { x: a.x, z: a.z }), k = 1 - Math.exp(-dt * 5); o.x += (tx - o.x) * k; o.z += (tz - o.z) * k;
      const moving = Math.hypot(tx - o.x, tz - o.z) > .02, working = v.task === 'work', hop = moving ? Math.abs(Math.sin(t * 9 + i)) * .03 : working ? Math.max(0, Math.sin(t * 5 + i * 2)) * .025 : 0;
      tmp.position.set(o.x + (i % 3 - 1) * .035, .14 + hop, o.z + (i % 2 ? .05 : -.05)); tmp.scale.set(.05, .14, .05); tmp.updateMatrix(); vilI.setMatrixAt(i, tmp.matrix); vilI.setColorAt(i, col.set(working ? PAL.ochre : PAL.loam)); });
    vilI.instanceMatrix.needsUpdate = true; if (vilI.instanceColor) vilI.instanceColor.needsUpdate = true;
  }
  // --- the carved plaque: name, regard both ways, tallies
  const PLW = 6.0, PLH = 2.5;
  const plaque = textPlane(1024, Math.round(1024 * PLH / PLW), PLW, PLH, (c, w, h, m) => {
    c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(91,70,50,.5)'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    engrave(c, m.name, 230, 76, 100); engrave(c, m.charter.toUpperCase() + ' · HALL ' + ['', 'I', 'II', 'III'][m.hall], 700, 80, 46);
    const track = (y, label, v, colr) => { engrave(c, label, 190, y, 38); const x0 = 380, x1 = 960;
      c.strokeStyle = 'rgba(60,44,30,.7)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
      for (let i = 0; i <= 20; i++) { const x = x0 + (x1 - x0) * i / 20; c.beginPath(); c.moveTo(x, y - (i % 10 ? 8 : 16)); c.lineTo(x, y + (i % 10 ? 8 : 16)); c.stroke(); }
      const mx = x0 + (x1 - x0) * (clamp(v, -FAV_MAX, FAV_MAX) + FAV_MAX) / (FAV_MAX * 2); c.fillStyle = colr; c.beginPath(); c.arc(mx, y, 21, 0, 7); c.fill(); c.strokeStyle = 'rgba(60,44,30,.9)'; c.lineWidth = 5; c.stroke();
      engrave(c, (v > 0 ? '+' : '') + (Math.round(v * 10) / 10), mx, y - 44, 36, FONT_NUM, '700 '); };
    track(178, 'THEIR REGARD', m.fav, m.fav >= 0 ? PAL.lichen : PAL.slate); track(262, 'YOUR REGARD', m.owe, m.owe >= 0 ? PAL.lichen : PAL.slate);
    engrave(c, 'YOU SENT ' + m.youGave + ' · THEY SENT ' + m.gaveYou, w / 2, 336, 42, FONT_NUM, '700 ');
    engrave(c, m.others, w / 2, 394, 44, FONT_NUM, '700 '); });
  plaque.rotation.x = -Math.PI / 2; plaque.position.set(0, .34 + .37, 8.15); g.add(plaque); plaque.receiveShadow = true;
  // --- the beam and two hanging slate need tablets (chalk)
  const BY = 5.7, BZ = -3.9;
  for (const sx of [-1, 1]) { const p = bevBox(.34, BY, .34, .05, capMat); p.position.set(sx * 4.9, .34 + BY / 2, BZ); g.add(p); shadowed(p); }
  { const b = bevBox(10.4, .3, .32, .05, capMat); b.position.set(0, .34 + BY, BZ); g.add(b); shadowed(b); }
  const TW = 4.5, TH = 2.7;
  function tablet(x, hitK) {
    const pv = new THREE.Group(); pv.position.set(x, .34 + BY - .1, BZ + .1); g.add(pv);
    const sl = bevBox(TW, TH, .24, .05, capMat); sl.position.y = -1.0 - TH / 2; pv.add(sl); shadowed(sl);
    const inset = bevBox(TW - .5, TH - .5, .08, .03, slateIn); inset.position.set(0, -1.0 - TH / 2, .12); pv.add(inset);
    for (const sx of [-1, 1]) { const r = box(.04, 1.0, .04, rope, sx * TW * .36, -.5, 0); pv.add(r); for (const sy of [-1, 1]) { const st = cyl(.07, .07, .05, M.ochre, sx * (TW / 2 - .17), -1.0 - TH / 2 + sy * (TH / 2 - .17), .13, 8); st.rotation.x = Math.PI / 2; pv.add(st); } }
    const face = textPlane(768, Math.round(768 * TH / TW), TW - .56, TH - .56, (c, w, h, o) => { c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(60,44,30,.6)'; c.lineWidth = 5; c.strokeRect(12, 12, w - 24, h - 24); c.strokeStyle = 'rgba(255,248,230,.55)'; c.lineWidth = 3; c.strokeRect(17, 18, w - 24, h - 24);
      const carve = (txt, y, size, fam, wt, a = 1) => { let f = size; c.font = `${wt}${f}px ${fam}`; while (c.measureText(txt).width > w * .84 && f > 24) { f -= 3; c.font = `${wt}${f}px ${fam}`; } c.globalAlpha = a; engrave(c, txt, w / 2, y, f, fam, wt); c.globalAlpha = 1; };
      carve(o.l1, h * .2, 74, FONT_CARVED, ''); carve(o.l2, h * .5, 130, FONT_NUM, '700 '); carve(o.l3, h * .8, 64, FONT_CARVED, '', .85); });
    Object.assign(face.material, { transparent: true }); face.position.set(0, -1.0 - TH / 2, .2); face.receiveShadow = false; pv.add(face); face.userData.sig = '';
    hitBox(TW, TH, .6, x, .34 + BY - .1 - 1.0 - TH / 2, BZ + .15, hitK);
    return { pv, face, sig: '', kick: -9 };
  }
  const tl = tablet(-2.55, 'send'), tr = tablet(2.55, 'need');
  // --- note-stones: slabs that surface on the dais and sink after 30s
  const notes = [], noteSeen = new Set(); let noteN = 0;
  const NZ = [3.15, 4.55, 5.95], NW = 6.4, NH = 1.3;
  for (let i = 0; i < HALLV.notes; i++) { const grp = new THREE.Group(); grp.position.set(0, .34, NZ[i]); g.add(grp); const sl = bevBox(NW, .46, NH, .06, capMat); sl.position.y = .12; grp.add(sl); shadowed(sl);
    const lab = textPlane(1024, Math.round(1024 * (NH - .2) / (NW - .2)), NW - .2, NH - .2, (c, w, h, txt) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(80,60,40,.18)'; c.beginPath(); c.roundRect(10, 10, w - 20, h - 20, 26); c.fill(); c.strokeStyle = 'rgba(60,44,30,.7)'; c.lineWidth = 5; c.stroke();
      const ls = words(txt); let f = ls.length > 1 ? 70 : 96; c.font = `${f}px ${FONT_CARVED}`; while (Math.max(...ls.map(l => c.measureText(l).width)) > w * .86 && f > 26) { f -= 3; c.font = `${f}px ${FONT_CARVED}`; }
      ls.forEach((l, k) => engrave(c, l, w / 2, h / 2 + (k - (ls.length - 1) / 2) * (f + 6) + 4, f)); });
    Object.assign(lab.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); lab.rotation.x = -Math.PI / 2; lab.position.set(0, .365, 0); lab.renderOrder = 3; grp.add(lab);
    grp.visible = false; hitBox(NW, .9, NH + .1, 0, .6, NZ[i], 'note', i); notes.push({ grp, lab, t0: -99, txt: '', id: 0 }); }
  function addNote(txt, t) { if (!txt) return; let n = notes.find(x => !x.grp.visible) || notes.slice().sort((a, b) => a.t0 - b.t0)[0]; n.txt = txt; n.t0 = t; n.id = ++noteN; n.lab.userData.redraw(txt); n.grp.visible = true; n.grp.position.y = -.7; }
  // --- the chalk road and carts
  const dashI = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, .02, .5), new THREE.MeshBasicMaterial({ color: CHALK, transparent: true, opacity: .8, fog: false }), 40);
  { let n = 0; for (let d = .3; d < roadLen && n < 40; d += .95) { const q = onRoad(d / roadLen); tmp.position.set(q.p.x, .36, q.p.z); tmp.rotation.set(0, Math.atan2(q.dir.x, q.dir.z), 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix(); dashI.setMatrixAt(n++, tmp.matrix); } dashI.count = n; dashI.instanceMatrix.needsUpdate = true; tmp.rotation.set(0, 0, 0); g.add(dashI); }
  { const gate = []; for (const sx of [-1, 1]) { const p = bevBox(.34, 1.8, .34, .05, capMat); p.position.set(-4.6 + sx * .9, .34 + .9, 6.7); g.add(p); shadowed(p); } const lin = bevBox(2.4, .3, .4, .05, capMat); lin.position.set(-4.6, .34 + 1.9, 6.7); g.add(lin); shadowed(lin); }
  function makeCart() { const c = new THREE.Group(), bed = new THREE.Group(); c.add(bed);
    bed.add(box(.5, .06, .8, M.wood, 0, .2, 0), box(.5, .12, .04, M.dark, 0, .28, .38), box(.5, .12, .04, M.dark, 0, .28, -.38), box(.04, .12, .8, M.dark, .23, .28, 0), box(.04, .12, .8, M.dark, -.23, .28, 0));
    for (const sx of [-1, 1]) { const w = cyl(.17, .17, .05, mat('#3a2b1c'), sx * .3, .17, 0, 10); w.rotation.z = Math.PI / 2; bed.add(w); }
    const load = new THREE.Mesh(new THREE.BoxGeometry(.4, .24, .6), mat(CARGO_COL.timber)); load.position.y = .38; bed.add(load); c.userData.load = load; c.scale.setScalar(1.35); shadowed(c); c.visible = false; g.add(c); return c; }
  const cartIn = makeCart(), cartOut = makeCart(); let outRun = null;
  // --- stone toast (carved word that rises from the dais)
  const toast = new THREE.Group(); toast.position.set(0, .9, -9.4); g.add(toast); let toastT = -9;
  { const sl = bevBox(8.2, .24, 1.7, .06, capMat); sl.position.y = .05; toast.add(sl); shadowed(sl); } const toastLab = bigLabel(7.9, 1.5); toastLab.rotation.x = -Math.PI / 2; toastLab.position.set(0, .17, 0); toast.add(toastLab); toast.visible = false;
  const say = (txt, t) => { toastLab.userData.redraw(txt); toastT = t; };
  // --- the cue on the region table: a tall carved slab in the free east strip of the south band (x 8..10.6), with an ochre inlay and chevrons that march toward the gallery
  const CW = 1.85, CD = 5.4, cuePos = V3(8.55, 0, 14.5);
  const cue = new THREE.Group(); cue.position.copy(cuePos); cue.visible = false; realScene.add(cue);
  { const sl = bevBox(CW, .5, CD, .07, capMat); sl.position.y = .25; cue.add(sl); shadowed(sl); }
  const cueFace = textPlane(296, Math.round(296 * CD / CW), CW - .2, CD - .2, (c, w, h, o) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h);
    c.strokeStyle = o.glow ? PAL.ochre : 'rgba(91,70,50,.6)'; c.lineWidth = o.glow ? 22 : 9; c.strokeRect(10, 10, w - 20, h - 20); c.strokeStyle = 'rgba(91,70,50,.35)'; c.lineWidth = 4; c.strokeRect(34, 34, w - 68, h - 68);
    engrave(c, 'HALL', w / 2, h * .12, 84); engrave(c, 'THE', w / 2, h * .73, 48); engrave(c, 'GALLERY', w / 2, h * .8, 44); engrave(c, 'SWIPE >', w / 2, h * .89, 40); });
  cueFace.rotation.x = -Math.PI / 2; cueFace.position.y = .505; cue.add(cueFace); let cueSig = '';
  const chevTex = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = PAL.ochre; c.strokeStyle = PAL.loam; c.lineWidth = 8; c.beginPath(); c.moveTo(16, 14); c.lineTo(96, 64); c.lineTo(16, 114); c.lineTo(46, 64); c.closePath(); c.fill(); c.stroke(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const chevs = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), new THREE.MeshBasicMaterial({ map: chevTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.rotation.x = -Math.PI / 2; m.position.y = .52; m.renderOrder = 5; cue.add(m); return m; });
  const cueHit = new THREE.Mesh(new THREE.BoxGeometry(CW + 1.2, 2, CD + .6), new THREE.MeshBasicMaterial({ visible: false })); cueHit.position.set(-.4, 1, 0); cue.add(cueHit); const cueCenter = V3(cuePos.x, .5, cuePos.z);
  // --- the member tabs (five carved stones on the dais front; the fifth is an imported friend) and the way to the Works page
  const tabs = []; let sel = 0, selChanged = true;
  const stoneTab = (w, d, draw, k, i, x, z, grp) => { const body = bevBox(w, .4, d, .06, capMat); body.position.set(x, .34 + .2, z); grp.add(body); shadowed(body);
    const f = textPlane(512, Math.round(512 * d * .86 / (w * .94)), w * .94, d * .86, draw); f.rotation.x = -Math.PI / 2; f.position.set(x, .34 + .405, z); f.receiveShadow = false; Object.assign(f.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); f.renderOrder = 3; grp.add(f);
    const h = new THREE.Mesh(new THREE.BoxGeometry(w + .1, 1.2, d + .5), new THREE.MeshBasicMaterial({ visible: false })); h.position.set(x, .8, z); h.userData.hall = { k, i }; grp.add(h); hits.push(h); return { body, f, sig: '' }; };
  const TABX = [-4, -2, 0, 2, 4], TABZ = 10.55; // P7d: a fifth stone for an imported friend
  for (let i = 0; i < 5; i++) tabs.push(stoneTab(1.9, 1.25, (c, w, h, o) => { c.fillStyle = o.on ? '#e2d3a8' : '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = o.on ? PAL.ochre : 'rgba(91,70,50,.5)'; c.lineWidth = o.on ? 22 : 8; c.strokeRect(8, 8, w - 16, h - 16);
    let f = 120; c.font = `${f}px ${FONT_CARVED}`; while (c.measureText(o.name).width > w * .8 && f > 30) { f -= 4; c.font = `${f}px ${FONT_CARVED}`; } engrave(c, o.name, w / 2, h * .48, f); }, 'tab', i, TABX[i], TABZ, g));
  const navArrow = (c, w, h, dir) => { const x0 = dir > 0 ? w * .87 : w * .12, k = .72; c.fillStyle = 'rgba(70,50,34,.92)'; c.beginPath(); c.moveTo(x0 + dir * 70 * k, h / 2); c.lineTo(x0 - dir * 10 * k, h / 2 - 78 * k); c.lineTo(x0 - dir * 10 * k, h / 2 - 28 * k); c.lineTo(x0 - dir * 80 * k, h / 2 - 28 * k); c.lineTo(x0 - dir * 80 * k, h / 2 + 28 * k); c.lineTo(x0 - dir * 10 * k, h / 2 + 28 * k); c.lineTo(x0 - dir * 10 * k, h / 2 + 78 * k); c.closePath(); c.fill(); };
  const toWorks = stoneTab(4.0, 1.25, (c, w, h, o) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = o.glow ? PAL.ochre : 'rgba(91,70,50,.5)'; c.lineWidth = o.glow ? 22 : 8; c.strokeRect(8, 8, w - 16, h - 16); engrave(c, 'WORKS', w * .38, h * .5, 92); navArrow(c, w, h, 1); }, 'works', 0, 0, 12.2, g);
  // --- the Works page: a second dais east of the members page; three works, each on its own stone band with a carved progress panel
  const wg = new THREE.Group(); wg.position.set(HALLV.wx, 0, 0); g.add(wg);
  { const d = bevBox(HALLV.w + 1.6, .34, 21.6, .06, capMat); d.position.set(0, .17, 2.6); wg.add(d); shadowed(d); }
  const toMembers = stoneTab(4.0, 1.25, (c, w, h) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(91,70,50,.5)'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); engrave(c, 'MEMBERS', w * .6, h * .5, 66); navArrow(c, w, h, -1); }, 'members', 0, -2.1, 11.4, wg);
  const toRivals = stoneTab(3.9, 1.25, (c, w, h) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(91,70,50,.5)'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); engrave(c, 'RIVALS', w * .4, h * .5, 70); navArrow(c, w, h, 1); }, 'rivals', 0, 2.1, 11.4, wg);
  const lampMat = new THREE.MeshStandardMaterial({ color: '#f2d9a0', emissive: '#C8963E', emissiveIntensity: 0, roughness: .6 });
  const cut = mat('#cdbf9f', .9), warm = mat('#b8a47c', .9), pale = mat('#e6dcc6', .85), rough = mat('#a39b8a', .95), water = mat('#6f8a96', .6);
  const part = (grp, base, ...kids) => { const p = new THREE.Group(); p.position.y = base; for (const k of kids) p.add(k); shadowed(p); grp.add(p); return { g: p, base }; };
  const BUILD = {
    span: (M0, lm) => [part(M0, 0, box(.9, 1.0, 1.7, cut, -1.65, .5, 0), box(.9, 1.0, 1.7, cut, 1.65, .5, 0)),
      part(M0, 0, cyl(.3, .38, .95, warm, -.5, .47, 0, 8), cyl(.3, .38, .95, warm, .5, .47, 0, 8)),
      part(M0, 1.0, box(4.4, .2, 1.3, pale, 0, .1, 0)),
      part(M0, 1.2, box(4.4, .22, .1, cut, 0, .11, .6), box(4.4, .22, .1, cut, 0, .11, -.6), box(.18, .6, .18, warm, -2.1, .3, .6), box(.18, .6, .18, warm, 2.1, .3, .6), box(.18, .6, .18, warm, -2.1, .3, -.6), box(.18, .6, .18, warm, 2.1, .3, -.6), (() => { const l = new THREE.Mesh(new THREE.SphereGeometry(.17, 8, 6), lm); l.position.set(0, .5, 0); return l; })())],
    lighthouse: (M0, lm) => [part(M0, 0, cyl(1.0, 1.15, .9, cut, 0, .45, 0, 9)), part(M0, .9, cyl(.78, 1.0, .95, pale, 0, .475, 0, 9)), part(M0, 1.85, cyl(.58, .78, .9, cut, 0, .45, 0, 9)),
      part(M0, 2.75, cyl(.7, .7, .1, warm, 0, .05, 0, 9), cyl(.4, .4, .45, lm, 0, .33, 0, 9), cyl(0, .6, .5, mat('#8b5e3c'), 0, .8, 0, 9))],
    observatory: (M0, lm) => [part(M0, 0, box(2.0, .8, 2.0, cut, 0, .4, 0)), part(M0, .8, cyl(.82, .9, .8, pale, 0, .4, 0, 10)),
      part(M0, 1.6, new THREE.Mesh(new THREE.SphereGeometry(.82, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), mat('#8d9a8e', .6))),
      part(M0, 1.6, (() => { const t = cyl(.1, .13, 1.1, warm, .2, .75, .0, 8); t.rotation.z = -.9; return t; })(), cyl(0, .08, .4, lm, -.1, 1.65, 0, 6))] };
  const TOPS = { span: [1.0, 1.0, 1.2, 1.8], lighthouse: [.9, 1.85, 2.75, 3.6], observatory: [.8, 1.6, 2.4, 2.9] }, FP = { span: [5.0, 2.1], lighthouse: [2.6, 2.6], observatory: [2.7, 2.7] };
  // one work's model: its parts (each a stage), the scaffold that climbs after them, and where they stand
  function mkWork(kind, parent, scale, lm, px, py, pz) {
    const M0 = new THREE.Group(); M0.position.set(px, py, pz); M0.scale.setScalar(scale); parent.add(M0);
    if (kind === 'span') { const w = box(5.4, .05, 2.2, water, 0, .03, 0); M0.add(w); }
    const parts = BUILD[kind](M0, lm), sc = new THREE.Group(); M0.add(sc); const [fw, fd] = FP[kind];
    const poles = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => { const p = box(.07, 1, .07, M.wood, a * fw / 2, .5, b * fd / 2); sc.add(p); return p; }); const rungs = [];
    for (let l = 0; l < 4; l++) { const grpR = new THREE.Group(); grpR.position.y = .7 + l * .9; for (const sz of [-1, 1]) grpR.add(box(fw, .06, .06, M.wood, 0, 0, sz * fd / 2)); for (const sx of [-1, 1]) grpR.add(box(.06, .06, fd, M.wood, sx * fw / 2, 0, 0)); sc.add(grpR); rungs.push(grpR); }
    shadowed(sc); return { M0, parts, sc, poles, rungs, disp: [0, 0, 0, 0], scH: 0, bump: -9, tops: TOPS[kind], lamp: 0, s0: scale };
  }
  // the part being built rises with what has arrived; finished parts stand; scaffolding climbs after it. Returns the finished-lamp level.
  function driveWork(o, w, dt, t, snap) {
    const need = workReq(w.kind, Math.min(w.stage, WORK_STAGES - 1)), req = Object.values(need).reduce((a, b) => a + b, 0), got = Object.values(w.given).reduce((a, b) => a + b, 0), prog = w.stage >= WORK_STAGES ? 0 : got / req, k = snap ? 1 : 1 - Math.exp(-dt * 3.2);
    let top = 0;
    o.parts.forEach((p, i) => { const tg = i < w.stage ? 1 : i === w.stage ? prog : 0; o.disp[i] += (tg - o.disp[i]) * k; const v = o.disp[i]; p.g.visible = v > .01; p.g.scale.y = Math.max(.001, v); if (p.g.visible) top = Math.max(top, p.base + (o.tops[i] - p.base) * v); });
    const sh = w.stage >= WORK_STAGES ? 0 : top + .9; o.scH += (sh - o.scH) * k; o.sc.visible = o.scH > .08;
    for (const p of o.poles) { p.scale.y = Math.max(.01, o.scH); p.position.y = o.scH / 2; } o.rungs.forEach((r, i) => { r.visible = r.position.y < o.scH - .1; });
    const lampT = w.stage >= WORK_STAGES ? .9 + Math.sin(t * 2) * .2 : 0; o.lamp += (lampT - o.lamp) * k;
    const bp = clamp((t - o.bump) / .5, 0, 1); o.M0.scale.y = o.s0 * (1 + Math.sin(bp * Math.PI) * .06); return o.lamp;
  }
  const works = {}, WZ = { span: -3.6, lighthouse: 1.5, observatory: 6.6 };
  const PW = 5.6, PHH = 3.9, ROM = ['I', 'II', 'III', 'IV'];
  for (const kind of WORK_KINDS) {
    const bg = new THREE.Group(); bg.position.set(0, .34, WZ[kind]); wg.add(bg);
    const band = bevBox(9.8, .26, 4.8, .06, capMat); band.position.y = .13; bg.add(band); shadowed(band);
    const wm = mkWork(kind, bg, kind === 'span' ? .6 : .95, lampMat, -3.3, .26, 0), { M0, parts, sc, poles, rungs } = wm;
    const panel = textPlane(1120, Math.round(1120 * PHH / PW), PW, PHH, (c, w, h, o) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(91,70,50,.5)'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
      engrave(c, o.label, w / 2, 92, 140);
      for (let i = 0; i < WORK_STAGES; i++) { const x = w / 2 - 150 + i * 100, y = 205; c.beginPath(); c.moveTo(x, y - 36); c.lineTo(x + 36, y); c.lineTo(x, y + 36); c.lineTo(x - 36, y); c.closePath();
        c.fillStyle = i < o.stage ? PAL.lichen : 'rgba(80,60,40,.18)'; c.fill(); c.strokeStyle = 'rgba(60,44,30,.8)'; c.lineWidth = 5; c.stroke(); }
      if (o.stage >= WORK_STAGES) { engrave(c, 'FINISHED', w / 2, 380, 150); engrave(c, o.perk, w / 2, 505, 64, FONT_NUM, '700 '); engrave(c, 'LOOK · ' + o.look, w / 2, 595, 58, FONT_NUM, '700 '); engrave(c, o.foot, w / 2, 705, 60); return; }
      engrave(c, 'STAGE ' + ROM[o.stage] + ' OF IV', w / 2, 290, 72);
      o.rows.forEach((r, i) => { const y = 400 + i * 118; engrave(c, r.name, 185, y, 62); const x0 = 360, x1 = 800; c.fillStyle = 'rgba(80,60,40,.22)'; c.fillRect(x0, y - 26, x1 - x0, 52);
        c.fillStyle = r.have >= r.need ? PAL.lichen : PAL.ochre; c.fillRect(x0, y - 26, (x1 - x0) * Math.min(1, r.have / r.need), 52); c.strokeStyle = 'rgba(60,44,30,.8)'; c.lineWidth = 5; c.strokeRect(x0, y - 26, x1 - x0, 52);
        engrave(c, r.have + '/' + r.need, 955, y, 84, FONT_NUM, '700 '); });
      engrave(c, o.foot, w / 2, 770, 62); });
    panel.rotation.x = -Math.PI / 2; panel.position.set(2.05, .26 + .02, 0); bg.add(panel); panel.receiveShadow = true;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(9.8, 1.6, 4.8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(0, .9, 0); hit.userData.hall = { k: 'work', i: kind }; bg.add(hit); hits.push(hit);
    works[kind] = { ...wm, bg, panel, sig: '' };
  }
  // --- P7c: the rivals page, a third dais east of the Works page. Each rival hall stands behind a stone arch: a floor under its banner with its three works in miniature,
  // a carved tablet in front (what you can see, and what a spy learns) and a SPY stone. Two bays, KILN then TIDE.
  const rg = new THREE.Group(); rg.position.set(HALLV.wx * 2, 0, 0); g.add(rg); rg.visible = false;
  const RX = HALLV.wx * 2, TW2 = 11.0, CH2 = 760, TH2 = TW2 * CH2 / 1024;
  { const d = bevBox(HALLV.w + 1.6, .34, BAY[1] - BAY[0] + 21.5, .06, capMat); d.position.set(0, .17, (BAY[0] + BAY[1]) / 2 + 7.2); rg.add(d); shadowed(d); }
  // nav stones: a label with an arrow, one each side at a bay's foot (and the Grand Hall's)
  const navList = [], navStone = (label, dir, k, x, z, grp, glow) => { const st = stoneTab(4.0, 1.25, (c, w, h, o) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = o.glow ? PAL.ochre : 'rgba(91,70,50,.5)'; c.lineWidth = o.glow ? 22 : 8; c.strokeRect(8, 8, w - 16, h - 16);
      let f = 66; c.font = `${f}px ${FONT_CARVED}`; while (c.measureText(label).width > w * .64 && f > 30) { f -= 3; c.font = `${f}px ${FONT_CARVED}`; } engrave(c, label, dir > 0 ? w * .36 : w * .64, h * .5, f); navArrow(c, w, h, dir); }, k, 0, x, z, grp); st.o = { glow: false }; navList.push(st); return st; };
  let grandNav = null;
  function archGeo(W, H, ow, oh, sp, depth) { // a slab W x H with an arched opening ow wide, oh high at its crown, springing at height sp
    const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(-ow / 2, 0); sh.lineTo(-ow / 2, sp); sh.absellipse(0, sp, ow / 2, oh - sp, Math.PI, 0, true); sh.lineTo(ow / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, H); sh.lineTo(-W / 2, H); sh.closePath();
    const g2 = new THREE.ExtrudeGeometry(sh, { depth: depth - .12, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 2, curveSegments: 14 }); g2.translate(0, 0, -(depth - .12) / 2); return g2; }
  const bannerTex = (col, letter) => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 360; const c = cv.getContext('2d');
    c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.lineTo(128, 0); c.lineTo(128, 330); c.lineTo(64, 360); c.lineTo(0, 330); c.closePath(); c.fill();
    c.fillStyle = PAL.ochre; c.fillRect(0, 0, 128, 22); c.fillRect(0, 30, 128, 5); c.strokeStyle = 'rgba(40,28,18,.5)'; c.lineWidth = 6; c.strokeRect(3, 3, 122, 326);
    engrave(c, letter, 64, 160, 120); const t2 = new THREE.CanvasTexture(cv); t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = 4; return t2; };
  const rivals = [], hitR = (w, h, d, x, y, z, k, i) => hitBox(w, h, d, x + RX, y, z, k, i);
  for (let i = 0; i < 2; i++) { const col = RIVAL_COL[i], z0 = BAY[i], bg = new THREE.Group(); bg.position.set(0, .34, z0); rg.add(bg); const cm = mat(col, .8);
    const lm = new THREE.MeshStandardMaterial({ color: '#f2d9a0', emissive: '#C8963E', emissiveIntensity: 0, roughness: .6 });
    // the hall: a floor tinted with the syndicate colour, a back wall with its banner, three works in miniature
    const fl = bevBox(9.0, .2, 4.6, .04, mat(new THREE.Color(PAL.limestone).lerp(new THREE.Color(col), .22), .9)); fl.position.set(0, .1, .7); bg.add(fl); shadowed(fl);
    const wall = bevBox(9.6, 2.2, .32, .05, capMat); wall.position.set(0, 1.1, -1.6); bg.add(wall); shadowed(wall);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.75), new THREE.MeshStandardMaterial({ map: bannerTex(col, ['K', 'T'][i]), roughness: .9, transparent: true, alphaTest: .5, side: THREE.DoubleSide })); back.position.set(0, 1.2, -1.42); bg.add(back);
    const ws = {}; WORK_KINDS.forEach((kind, k) => { ws[kind] = mkWork(kind, bg, kind === 'span' ? .38 : .5, lm, [-2.9, 0, 2.9][k], .2, -.1); });
    // the arch with its two hanging banners and the name laid on its crown
    const arch = new THREE.Mesh(archGeo(11.4, 4.0, 7.4, 3.2, 1.8, .9), capMat); arch.position.set(0, 0, 3.7); arch.castShadow = arch.receiveShadow = true; bg.add(arch);
    const bans = [-1, 1].map(sx => { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.6), new THREE.MeshStandardMaterial({ map: bannerTex(col, ['K', 'T'][i]), roughness: .9, transparent: true, alphaTest: .5, side: THREE.DoubleSide }));
      const pv = new THREE.Group(); pv.position.set(sx * 4.7, 3.1, 3.7 + .5); b.position.y = -1.3; pv.add(b); bg.add(pv); return pv; });
    const crown = textPlane(1024, 100, 11.0, 1.0, (c, w, h, nm) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.strokeStyle = PAL.ochre; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); engrave(c, nm + ' SYNDICATE', w / 2, h * .54, 76); });
    crown.rotation.x = -Math.PI / 2; crown.position.set(0, 4.08, 3.7); bg.add(crown); crown.userData.redraw(i === 0 ? 'KILN' : 'TIDE');
    // the tablet on its own slab, then the SPY stone
    const slab = bevBox(TW2 + .5, .2, TH2 + .35, .05, capMat); slab.position.set(0, .1, 3.7 + .45 + (TH2 + .35) / 2 + .15); bg.add(slab); shadowed(slab);
    const tz = slab.position.z, tab = textPlane(1024, CH2, TW2, TH2, (c, w, h, o) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(91,70,50,.5)'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
      c.fillStyle = col; c.fillRect(8, 8, 26, h - 16); let y = 64; // every line is at least 52 canvas px (about 18px on a phone): long ones wrap at the dots instead of shrinking
      for (const [txt, size, fam, wt] of o.lines) for (const ln of wrapDots(c, txt, w * .86, size, fam, wt)) { engrave(c, ln, w / 2 + 14, y, size, fam, wt); y += size + 9; }
      if (o.spied > 0) { c.fillStyle = 'rgba(80,60,40,.22)'; c.fillRect(60, h - 30, w - 100, 14); c.fillStyle = PAL.ochre; c.fillRect(60, h - 30, (w - 100) * o.spied / SPY_T, 14); } });
    tab.rotation.x = -Math.PI / 2; tab.position.set(0, .212, tz); bg.add(tab);
    const spyZ = tz + (TH2 + .35) / 2 + 1.0, spy = stoneTab(4.8, 1.25, (c, w, h, o) => { c.fillStyle = o.on ? '#e2d3a8' : '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = o.on ? PAL.ochre : 'rgba(91,70,50,.5)'; c.lineWidth = o.on ? 22 : 8; c.strokeRect(8, 8, w - 16, h - 16);
      engrave(c, o.on ? 'SPYING · ' + Math.ceil(o.left) + 's' : 'SPY ON ' + o.name, w / 2, h * .38, 72); engrave(c, o.on ? 'NEXT STAGES SHOWN' : o.ready ? 'TAP · SEE ITS NEXT STAGES' : 'NEEDS A SPY STANCE', w / 2, h * .74, 40, FONT_NUM, '700 '); }, 'spy', i, 0, z0 + spyZ, rg);
    hitR(9.0, 4.0, 5.6, 0, 2.0, z0 + .9, 'arch', i);
    const nz = z0 + spyZ + 1.9; if (i === 0) { navStone('WORKS', -1, 'back1', -2.15, nz, rg); navStone('TIDE', 1, 'next3', 2.15, nz, rg); } else { navStone('KILN', -1, 'back2', -2.15, nz, rg); grandNav = navStone('GRAND HALL', 1, 'grand', 2.15, nz, rg); }
    rivals.push({ bg, ws, lm, bans, tab, spy, tsig: '', ssig: '', wseq: 0, cuts: -1, kick: -9, cutT: -9, shown: false });
  }
  // wrap a line at its ' · ' breaks so no text ever drops under `size`; a single token wider than the stone shrinks (never under 46)
  function wrapDots(c, txt, maxW, size, fam, wt) { c.font = `${wt}${size}px ${fam}`; const out = []; let cur = '';
    for (const tok of txt.split(' · ')) { const nx = cur ? cur + ' · ' + tok : tok; if (cur && c.measureText(nx).width > maxW) { out.push(cur); cur = tok; } else cur = nx; } if (cur) out.push(cur); return out; }
  const rivalTablet = (rv, i) => { const R = ROM, N = '700 ', ls = [[rv.name + ' · ' + rv.members.map(m => m.name).join(' · '), 62, FONT_CARVED, ''], ['STAGES ' + rivalStages(rv) + ' OF 12 · PRICES CUT ×' + rv.cuts, 54, FONT_NUM, N]];
    for (const k of WORK_KINDS) { const w = rv.works.find(x => x.kind === k), nm = WORKS[k].label; if (!w) ls.push([nm + ' · ?', 54, FONT_NUM, N]); else if (w.stage >= WORK_STAGES) ls.push([nm + ' · FINISHED', 54, FONT_NUM, N]); else if (rv.spied <= 0) ls.push([nm + ' · HIDDEN', 54, FONT_NUM, N]);
      else { const lk = workLack(w); ls.push([nm + ' ' + R[w.stage], 54, FONT_NUM, N], [WORK_CARGOS.filter(c => lk[c]).map(c => CLAB(c) + ' ' + lk[c]).join(' · ') || 'COMPLETE', 52, FONT_NUM, N]); } }
    ls.push([rv.spied > 0 ? 'NEEDS · ' + rv.members.map(m => m.name + ' ' + CLAB(memberNeed(m).cargo)).join(' · ') : 'SPY ON IT BELOW TO SEE THEM', 52, FONT_NUM, N]);
    return { lines: ls, spied: rv.spied }; };
  function syncRivals(s, dt, t, pg) {
    const X = s.exhibition; if (!X) return; const vis = pg > 1.02 && pg < 4.98; rg.visible = vis;
    X.rivals.forEach((rv, i) => { const R = rivals[i]; if (!R) return;
      for (const e of rv.wlog) if (e.seq > R.wseq) { R.wseq = e.seq; if (R.shown && R.ws[e.kind]) R.ws[e.kind].bump = t; }
      if (R.cuts >= 0 && rv.cuts > R.cuts) R.cutT = t; R.cuts = rv.cuts;
      if (!vis) return;
      const snap = !R.shown; R.shown = true; let lampMax = 0;
      for (const w of rv.works) { const o = R.ws[w.kind]; if (o) lampMax = Math.max(lampMax, driveWork(o, w, dt, t, snap)); } R.lm.emissiveIntensity = lampMax;
      const T = rivalTablet(rv, i), sg = JSON.stringify([T, rv.spied > 0 ? Math.ceil(rv.spied) : 0]); if (sg !== R.tsig) { R.tsig = sg; R.tab.userData.redraw(T); }
      const ready = canSpyRival(s), sg2 = [Math.ceil(rv.spied), ready].join(); if (sg2 !== R.ssig) { R.ssig = sg2; R.spy.f.userData.redraw({ on: rv.spied > 0, left: rv.spied, ready, name: rv.name }); }
      const ks = clamp((t - R.cutT) / 1.6, 0, 1), swing = ks < 1 ? Math.sin(ks * 14) * .35 * Math.exp(-ks * 3) : 0;
      R.bans.forEach((b, k) => { b.rotation.x = Math.sin(t * 1.6 + k * 1.9 + i) * .07 + swing; b.rotation.z = Math.sin(t * 1.1 + k) * .03; });
      const kk = clamp((t - R.kick) / .5, 0, 1); R.spy.body.position.y = .34 + .2 - Math.sin(kk * Math.PI) * .08; });
  }
  // --- P7c M2: the Grand Hall, a fourth dais east of the rivals. A brass bell hangs in a stone frame at the back, three plaques stand on blocks (the live standings, first in the middle),
  // and a carved tablet in front keeps the season clock and the ranks of seasons gone. When a season ends the bell rings, the camera cranes up and the new rank is chiselled in.
  const gg = new THREE.Group(); gg.position.set(HALLV.wx * 3, 0, 0); g.add(gg); gg.visible = false; const GX = HALLV.wx * 3, ORD = ['', '1ST', '2ND', '3RD'], GW = 10.6, GH = 740, GTH = GW * GH / 1024;
  { const d = bevBox(HALLV.w + 1.6, .34, 25.2, .06, capMat); d.position.set(0, .17, 1.9); gg.add(d); shadowed(d); }
  const toRivals2 = navStone('TIDE', -1, 'back3', 0, 13.0, gg);
  const crownG = textPlane(1024, 112, 10.4, 1.14, (c, w, h) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = PAL.ochre; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); engrave(c, 'THE GRAND EXHIBITION', w / 2, h * .54, 76); });
  { const sl = bevBox(10.8, .2, 1.5, .05, capMat); sl.position.set(0, .44, -10.1); gg.add(sl); shadowed(sl); crownG.rotation.x = -Math.PI / 2; crownG.position.set(0, .547, -10.1); gg.add(crownG); crownG.userData.redraw(); }
  // the bell: two posts, a beam, a lathe-turned brass bell on a pivot that swings (anticipation back, then damped swings)
  const brass = new THREE.MeshStandardMaterial({ color: '#b8923f', roughness: .38, metalness: .25 }), bellG = new THREE.Group(); bellG.position.set(0, .34 + 3.55, -6.6); gg.add(bellG);
  { const bs = bevBox(5.2, .3, 2.2, .05, capMat); bs.position.set(0, .34 + .15, -6.6); gg.add(bs); shadowed(bs);
    for (const sx of [-1, 1]) { const po = cyl(.22, .27, 3.7, capMat, sx * 2.1, .34 + 2.0, -6.6, 10); gg.add(po); shadowed(po); }
    const bm = bevBox(4.9, .34, .5, .05, capMat); bm.position.set(0, .34 + 3.85, -6.6); gg.add(bm); shadowed(bm);
    const pts = [[.05, 1.3], [.3, 1.22], [.44, 1.0], [.54, .62], [.72, .22], [.92, -.1], [1.04, -.34], [.95, -.4], [.82, -.24], [.05, -.22]].map(([x, y]) => new THREE.Vector2(x, y));
    const bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), brass); bell.position.y = -1.3; bell.scale.set(1.1, 1.1, 1.1); bell.castShadow = true; bellG.add(bell);
    const cl = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), brass); cl.position.y = -1.95; bellG.add(cl); bellG.userData.cl = cl; bellG.position.y = .34 + 3.55; }
  hitBox(5.4, 4.4, 2.8, GX, 2.4, -6.6, 'bell', 0);
  // plaques: three blocks (middle tallest); each carries the live place, name and score
  const GPH = [.9, .62, .4], PLX = [0, -3.55, 3.55], PLZ = -1.5, plaques = [];
  for (let i = 0; i < 3; i++) { const blk = bevBox(3.3, GPH[i], 3.4, .06, capMat); blk.position.set(PLX[i], .34 + GPH[i] / 2, PLZ); gg.add(blk); shadowed(blk);
    const f = textPlane(512, 523, 3.1, 3.2, (c, w, h, o) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = o.col; c.lineWidth = 26; c.strokeRect(13, 13, w - 26, h - 26); c.strokeStyle = 'rgba(91,70,50,.45)'; c.lineWidth = 5; c.strokeRect(40, 40, w - 80, h - 80);
      engrave(c, ORD[o.place], w / 2, h * .2, 104); engrave(c, o.name, w / 2, h * .46, 110); engrave(c, o.score + ' PTS', w / 2, h * .74, 96, FONT_NUM, '700 '); });
    f.rotation.x = -Math.PI / 2; f.position.set(PLX[i], .34 + GPH[i] + .012, PLZ); f.receiveShadow = false; gg.add(f);
    hitBox(3.3, 1.2, 3.4, PLX[i] + GX, .34 + GPH[i], PLZ, 'plaque', i); plaques.push({ blk, f, sig: '', kick: -9, h: GPH[i] }); }
  const gslab = bevBox(GW + .4, .2, GTH + .35, .05, capMat), gtz = 2.4 + GTH / 2; gslab.position.set(0, .1 + .34, gtz); gg.add(gslab); shadowed(gslab);
  const gtab = textPlane(1024, GH, GW, GTH, (c, w, h, o) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(91,70,50,.5)'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    let y = 66, ri = 0; const nr = o.lines.filter(l => l[4]).length;
    for (const [txt, size, fam, wt, rv] of o.lines) { const f = rv ? Math.max(0, Math.min(1, o.reveal * nr - ri++)) : 1;
      for (const ln of wrapDots(c, txt, w * .88, size, fam, wt)) { if (f > 0) { c.save(); c.beginPath(); c.rect(30, y - size, (w - 60) * f, size * 2); c.clip(); engrave(c, ln, w / 2, y, size, fam, wt); c.restore(); } y += size + 9; } } });
  gtab.rotation.x = -Math.PI / 2; gtab.position.set(0, .34 + .202, gtz); gg.add(gtab);
  const gstate = { cer: null, cues: [], done: false, craneK: 0, bellT: -9, bellA: 0, tsig: '', last: 0 };
  const youParts = s => standings(s).find(e => e.id === 'you');
  const ordOf = n => ORD[n] || n + 'TH';
  function grandLines(s, nowSec) { const X = s.exhibition, N = '700 ', Y = youParts(s), L = [['SEASON ' + X.season + ' · ' + Math.max(1, Math.ceil(seasonLeft(s) / 60)) + ' MIN LEFT', 62, FONT_CARVED, ''],
      ['YOU · STAGES ' + Y.stages + ' · CARGOS ' + Y.cargos + ' · FAVOUR ' + Y.fav, 52, FONT_NUM, N]];
    for (const r of X.ranks.slice(-2).reverse()) { const rv = !r.seen, me = r.rows.find(e => e.id === 'you');
      L.push(['SEASON ' + r.season + ' · YOU TOOK ' + ordOf(r.place) + ' WITH ' + me.score, 54, FONT_NUM, N, rv], [r.rows.map(e => e.name + ' ' + e.score).join(' · '), 52, FONT_NUM, N, rv],
        ['+' + r.dust + ' DUST' + (r.look ? ' · ' + r.look.label + (r.look.dust ? ' (OWNED, +' + r.look.dust + ' DUST)' : ' SHARD') : ''), 52, FONT_NUM, N, rv]); }
    L.push(['REWARDS · 1ST 12 DUST AND A LOOK · 2ND 6 DUST AND A LOOK · 3RD 3 DUST', 48, FONT_NUM, N]); return L; }
  function syncGrand(s, dt, t, pg) { const X = s.exhibition; if (!X) return; const vis = pg > 3.02; gg.visible = vis; const G = gstate;
    const unseen = X.ranks.some(r => !r.seen);
    if (!unseen) { G.cer = null; G.done = false; }
    if (!vis) { G.craneK = 0; return; }
    if (unseen && !G.cer && !G.done && pg > 3.95) G.cer = { t0: t, nextChip: 1.3, ring2: false };
    let reveal = unseen ? 0 : 1; G.craneK = 0;
    if (G.cer) { const k = t - G.cer.t0; G.craneK = Math.sin(clamp(k / 5.2, 0, 1) * Math.PI);
      if (k >= .5 && G.bellT < G.cer.t0) { G.bellT = t; G.bellA = .62; G.cues.push('bell'); }
      if (k >= 2.7 && !G.cer.ring2) { G.cer.ring2 = true; G.bellT = t; G.bellA = .4; G.cues.push('bell'); }
      reveal = clamp((k - 1.3) / 3.2, 0, 1); while (k >= G.cer.nextChip && G.cer.nextChip < 4.5) { G.cues.push('chisel'); G.cer.nextChip += .26; }
      if (k >= 5.4) { G.cer = null; G.done = true; G.cues.push('done'); reveal = 1; } }
    const st = standings(s);
    st.forEach((e, k) => { const pi = [0, 1, 2][k], P = plaques[pi]; if (!P) return; const col = e.id === 'you' ? PAL.ochre : RIVAL_COL[e.id - 1], sg = [k, e.id, e.score].join(); if (sg !== P.sig) { if (P.sig) P.kick = t; P.sig = sg; P.f.userData.redraw({ place: k + 1, name: e.name, score: e.score, col }); }
      const kk = clamp((t - P.kick) / .6, 0, 1), bob = Math.sin(kk * Math.PI) * .12 * (1 - kk); P.blk.position.y = .34 + P.h / 2 + bob; P.f.position.y = .34 + P.h + .012 + bob; });
    const ln = grandLines(s), sg = JSON.stringify([ln, Math.round(reveal * 60)]); if (sg !== G.tsig) { G.tsig = sg; gtab.userData.redraw({ lines: ln, reveal }); }
    const bk = t - G.bellT, ang = bk >= 0 && bk < 6 ? G.bellA * Math.exp(-bk * .75) * Math.sin(bk * 4.4) : 0, pre = G.cer && t - G.cer.t0 < .5 ? -.22 * Math.sin((t - G.cer.t0) / .5 * Math.PI / 2) : 0;
    bellG.rotation.z = ang + pre + Math.sin(t * .8) * .012; bellG.userData.cl.position.x = Math.sin((bk > 0 ? bk : 0) * 4.4 + 1.1) * .16 * Math.exp(-Math.max(0, bk) * .6);
  }
  const lastBy = (y, kind) => { for (let i = y.wlog.length - 1; i >= 0; i--) if (y.wlog[i].kind === kind && !y.wlog[i].done) return y.wlog[i]; return null; };
  function syncWorks(s, dt, t) {
    const y = s.syndicate; let lampMax = 0;
    for (const w of y.works) { const o = works[w.kind]; if (!o) continue;
      const need = workReq(w.kind, Math.min(w.stage, WORK_STAGES - 1)), gc = giveCargo(s, w.kind), lb = lastBy(y, w.kind);
      const foot = w.stage >= WORK_STAGES ? 'RAISED BY ALL HANDS' : gc ? 'TAP · GIVE ' + Math.min(CART_CAP, gc === 'goods' ? s.refinery.goods : s.stock[gc], workLack(w)[gc]) + ' ' + CLAB(gc) : lb ? 'LAST: ' + lb.who + ' ' + lb.n + ' ' + CLAB(lb.cargo) : 'NOTHING IN STOCK TO GIVE';
      const sg = JSON.stringify([w.stage, w.given, foot]); if (sg !== o.sig) { o.sig = sg; o.panel.userData.redraw({ label: WORKS[w.kind].label, stage: w.stage, foot, perk: WORK_PERK[w.kind], look: (RELICS.find(r => r.id === WORK_RELIC[w.kind]) || {}).label || '', rows: WORK_CARGOS.map(c => ({ name: CLAB(c), have: w.given[c] || 0, need: need[c] })) }); }
      lampMax = Math.max(lampMax, driveWork(o, w, dt, t)); }
    lampMat.emissiveIntensity = lampMax;
  }
  // --- sync
  let kickT = -9, bump = -9, lastAct = new Map(), plSig = '', warmed = false;
  let allM = [];
  function noteFrom(m, t, quiet) { // new log entries and gifts become note-stones (the first look just remembers what was already there)
    for (const e of m.log) { const key = m.id + ':' + e.t + e.type; if (noteSeen.has(key)) continue; noteSeen.add(key); if (warmed && !quiet && e.cat !== 'assign') addNote(noteText(m.name, { ...e, cat: e.cat }), t); }
    for (const o of m.out || []) { const key = m.id + ':out' + o.seq; if (noteSeen.has(key)) continue; noteSeen.add(key); if (warmed && !quiet) { const to = o.to ? allM.find(x => x.id === o.to) : null;
      if (to) addNote(noteText(m.name, { cat: 'gift', n: o.n, cargo: o.cargo }) + ' TO ' + to.name, t); else { addNote(noteText(m.name, { cat: 'gift', n: o.n, cargo: o.cargo }), t); if (ally && m.id === ally.id) outRun = { t0: t, dur: 8, cargo: o.cargo }; } } }
    if (noteSeen.size > 700) { let k = 0; for (const x of noteSeen) { noteSeen.delete(x); if (++k > 300) break; } }
  }
  const wSeen = new Set();
  function noteWorks(s, t, quiet) { for (const e of s.syndicate.wlog) { if (wSeen.has(e.seq)) continue; wSeen.add(e.seq); if (warmed && !quiet && e.who !== 'YOU') addNote(workNote(e), t); if (warmed && !quiet && works[e.kind]) works[e.kind].bump = t; } }
  const tabText = (s, m) => { const mn = memberNeed(m), pn = playerNeed(s), have = s.stock[mn.cargo] || 0, par = parcelOf(s, m.id);
    return { l: { l1: mn.low ? m.name + ' NEEDS' : m.name + ' COULD USE', l2: mn.n + ' ' + CNAME[mn.cargo], l3: par ? 'CART ' + Math.max(1, Math.ceil(GIFT_T - par.t)) + 's' : have > 0 ? 'TAP · SEND ' + Math.min(CART_CAP, have) : 'YOU HAVE NONE' },
      r: pn.low ? { l1: 'YOU NEED', l2: pn.n + ' ' + CNAME[pn.cargo], l3: m.name + ' GIVES IN TURN' } : { l1: 'YOU NEED NOTHING', l2: 'ALL WELL', l3: m.name + ' WAITS' } }; };
  function sync(s, dt, t, f, u, open, page = 0) {
    const ms = s.syndicate && s.syndicate.members, m = ms && (ms[sel] || ms[0]); g.visible = u > .004 && !!m; cue.visible = f > .9 && u < .02 && !!m && !s.command;
    if (!m) return;
    allM = ms; wg.visible = page > .02 && page < 2.98; const unseenR = !!s.exhibition && s.exhibition.ranks.some(r => !r.seen); if (grandNav && grandNav.o.glow !== unseenR) { grandNav.o.glow = unseenR; grandNav.f.userData.redraw(grandNav.o); }
    if (cue.visible) { const glow = !ms.some(x => x.youGave || x.gaveYou), sg = 'c' + glow; if (sg !== cueSig) { cueSig = sg; cueFace.userData.redraw({ glow }); }
      // chevrons march east in turn (a slight crouch west first), brightest when you have never visited
      chevs.forEach((m, i) => { const ph = (t * .5 + i / 3) % 1, k = easeInOut(ph); m.position.set(-.6 + k * 1.2 + (ph < .1 ? -.08 * Math.sin(ph / .1 * Math.PI) : 0), .52, -.3); m.material.opacity = Math.sin(ph * Math.PI) * (glow ? 1 : .65); });
      cue.position.y = Math.max(0, Math.sin(t * 2.2) * .02 * (glow ? 1 : 0)); }
    if (!g.visible) { for (const x of ms) noteFrom(x, t, true); noteWorks(s, t, true); syncRivals(s, dt, t, 0); syncGrand(s, dt, t, 0); warmed = true; return; }
    for (const x of ms) noteFrom(x, t); noteWorks(s, t); ally = m; syncWorks(s, dt, t); syncRivals(s, dt, t, page); syncGrand(s, dt, t, page);
    if (selChanged) { selChanged = false; sigM = ''; plSig = ''; tl.sig = tr.sig = ''; vp.length = 0; cartIn.visible = false; lastAct.delete('par'); for (let i = 0; i < 5; i++) tabs[i].sig = ''; }
    for (let i = 0; i < 5; i++) { tabs[i].body.visible = tabs[i].f.visible = !!ms[i]; if (!ms[i]) continue; const sg = ms[i].name + (i === sel); if (sg !== tabs[i].sig) { tabs[i].sig = sg; tabs[i].f.userData.redraw({ name: ms[i].name, on: i === sel }); } }
    { const sg = 'w' + (!ms.some(x => x.youGave || x.gaveYou) ? 1 : 0); if (sg !== toWorks.sig) { toWorks.sig = sg; toWorks.f.userData.redraw({ glow: false }); toMembers.f.userData.redraw(); toRivals.f.userData.redraw(); for (const n of navList) n.f.userData.redraw(n.o); } }
    const st = m.state, hs = settlementOf(st, 0) || st;
    { const sg = m.id + st.hexes.map(h => (h.building || '-') + h.terrain[0] + (h.level || 0) + (h.site ? 's' : '')).join('') + st.hall.level + st.charter.kind; if (sg !== sigM) { sigM = sg; rebuild(st); } }
    villagers(st, dt, t); flag.userData.cloth.rotation.y = Math.sin(t * 3) * .35;
    mini.scale.y = 1 + Math.max(0, Math.sin(clamp((t - bump) / .5, 0, 1) * Math.PI)) * .12;
    { const oth = ms.filter(x => x.id !== m.id).map(x => x.name + ' ' + (favOf(m, x.id) > 0 ? '+' : '') + Math.round(favOf(m, x.id))).join(' · '), sg = [m.id, oth, Math.round(m.favour.player * 10), Math.round(m.owe * 10), Math.round(m.youGave), Math.round(m.gaveYou), st.hall.level, m.charter].join(); if (sg !== plSig) { plSig = sg; plaque.userData.redraw({ name: m.name, charter: m.charter, hall: st.hall.level, fav: m.favour.player, owe: m.owe, youGave: m.youGave, gaveYou: m.gaveYou, others: 'REGARD · ' + oth }); } }
    { const T = tabText(s, m), sl = JSON.stringify(T.l), sr = JSON.stringify(T.r); if (sl !== tl.sig) { tl.sig = sl; tl.face.userData.redraw(T.l); } if (sr !== tr.sig) { tr.sig = sr; tr.face.userData.redraw(T.r); }
      for (const [o, ph] of [[tl, 0], [tr, 1.9]]) { const k = t - (o === tl ? kickT : -9), sw = k >= 0 && k < 1.6 ? Math.sin(k * 9) * .12 * Math.exp(-k * 2.2) : 0; o.pv.rotation.z = Math.sin(t * .9 + ph) * .012 + sw; o.pv.rotation.x = -.5 + Math.sin(t * .7 + ph) * .012; } }
    // notes: surface, hold, sink
    for (const n of notes) { if (!n.grp.visible) continue; const age = t - n.t0, rise = easeOutBack(clamp(age / .6, 0, 1)), sink = age > HALLV.noteLife ? easeInOut(clamp((age - HALLV.noteLife) / .7, 0, 1)) : 0;
      n.grp.position.y = .34 - .7 + .7 * rise - .8 * sink; if (age > HALLV.noteLife + .7) n.grp.visible = false; }
    // carts: your parcel on its way in (12s), their gift going home
    const par = parcelOf(s, m.id);
    if (par) { const p = onRoad(par.t / GIFT_T); cartIn.visible = true; cartIn.position.copy(p.p); cartIn.rotation.y = Math.atan2(p.dir.x, p.dir.z); cartIn.userData.load.material.color.set(CARGO_COL[par.cargo]); cartIn.children[0].position.y = Math.abs(Math.sin(t * 9)) * .012; lastAct.set('par', par.id); }
    else { if (cartIn.visible && lastAct.get('par')) { bump = t; say('REACHED ' + m.name, t); } cartIn.visible = false; lastAct.delete('par'); }
    if (outRun) { const a = (t - outRun.t0) / outRun.dur; if (a >= 1) { outRun = null; cartOut.visible = false; } else { const p = onRoad(1 - easeInOut(a)); cartOut.visible = true; cartOut.position.copy(p.p); cartOut.rotation.y = Math.atan2(-p.dir.x, -p.dir.z); cartOut.userData.load.material.color.set(CARGO_COL[outRun.cargo]); cartOut.userData.load.visible = true; } }
    // toast
    { const age = t - toastT; toast.visible = age >= 0 && age < 2.8; if (toast.visible) { const rise = easeOutBack(clamp(age / .35, 0, 1)), sink = age > 2.2 ? easeInOut((age - 2.2) / .6) : 0; toast.position.set(pageX(page), .34 - .7 + .7 * rise - .8 * sink + .3, pageZ(page) - 12.4 - Math.min(1, page) * 2.2 - Math.max(0, Math.min(1, page - 1)) * 1.2); toast.rotation.x = -.22; } }
  }
  function pick(ray) { const h = ray.intersectObjects(hits, false)[0]; if (h) return { ...h.object.userData.hall }; return null; }
  const pickCue = ray => cue.visible && !!ray.intersectObject(cueHit, false).length;
  return { group: g, cue, cueCenter, pick, pickCue, sync, say, hitsOf: () => hits, kickSend: t => { kickT = t; }, sinkNote: (i, t) => { const n = notes[i]; if (n && n.grp.visible) n.t0 = Math.min(n.t0, t - HALLV.noteLife); },
    addNote, setSel: i => { if (i !== sel) { sel = i; selChanged = true; } }, get sel() { return sel; }, kickSpy: (i, t) => { if (rivals[i]) rivals[i].kick = t; }, kickWork: (k, t) => { if (works[k]) works[k].bump = t; }, noteCount: () => notes.filter(n => n.grp.visible).length, get ally() { return ally; }, bumpAt: t => { bump = t; }, kickBell: t => { gstate.bellT = t; gstate.bellA = .5; },
    cues: () => gstate.cues.splice(0), get crane() { return gstate.craneK; }, seasonSay: s => 'SEASON ' + s.exhibition.season + ' · ' + Math.max(1, Math.ceil(seasonLeft(s) / 60)) + ' MIN LEFT' };
}
