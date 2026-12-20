// P7a M2: the syndicate hall. A long dais east of the region table, reached by swiping from the region. The ally's plinth carries a live miniature of its
// settlement, a carved plaque (name, regard both ways), two slate need tablets hung from a beam, note-stones that surface on the dais and sink after 30s,
// and a chalk road along which gift carts run. Drawing only: reads state, never mutates it.
import * as THREE from 'three';
import { PAL, FONT_NUM, FONT_CARVED } from './style.js';
import { mat, M, box, cyl, shadowed, textPlane, engrave, stoneLabel, bevBox, easeInOut, easeOut, easeOutBack, hexPos } from './world.js';
import { settlementOf, memberNeed, playerNeed, parcelOf, GIFT_T, CART_CAP, FAV_MAX } from './state.js';

export const HALLV = { x: 56, z: 0, w: 10.4, notes: 3, noteLife: 30 };
const MS = .42, PT = 1.46, V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TERR_COL = { meadow: '#8da05a', forest: '#5d7243', rock: '#a39b8a', plain: '#c9b98f' }, TERR_H = { meadow: .07, forest: .09, rock: .14, plain: .06 };
const BLD_COL = { farm: '#c9a845', lumber: '#7b5a3a', quarry: '#7f7a6b', house: '#b8923f', mill: '#e6dcc6' }, FLAG_COL = { granary: '#c9a845', timberwright: '#7b5a3a', mason: '#a9a392', smith: '#4F5F6B' };
const CARGO_COL = { grain: '#c9a845', timber: '#7b5a3a', stone: '#a9a392' };
const CHALK = '#EEE7D3';
const ROAD = [V3(-4.6, 0, 6.6), V3(-4.6, 0, 1.4), V3(-3.55, 0, 1.4)]; // gate (south-west) to the plinth's west face
const roadLen = ROAD.slice(1).reduce((a, p, i) => a + p.distanceTo(ROAD[i]), 0);
const onRoad = u => { let d = clamp(u, 0, 1) * roadLen; for (let i = 1; i < ROAD.length; i++) { const l = ROAD[i].distanceTo(ROAD[i - 1]); if (d <= l || i === ROAD.length - 1) { const k = l ? clamp(d / l, 0, 1) : 0; return { p: ROAD[i - 1].clone().lerp(ROAD[i], k), dir: ROAD[i].clone().sub(ROAD[i - 1]).normalize() }; } d -= l; } };
const CNAME = { grain: 'GRAIN', timber: 'TIMBER', stone: 'STONE' };
const words = t => { const w = t.split(' '); if (t.length <= 15 || w.length < 3) return [t]; let best = 1, bd = 1e9; for (let k = 1; k < w.length; k++) { const d = Math.abs(w.slice(0, k).join(' ').length - w.slice(k).join(' ').length); if (d < bd) { bd = d; best = k; } } return [w.slice(0, best).join(' '), w.slice(best).join(' ')]; };
export const noteText = (name, e) => e.cat === 'gift' ? name + ' SENT ' + e.n + ' ' + CNAME[e.cargo] : e.cat === 'got' ? e.n + ' ' + CNAME[e.cargo] + ' REACHED ' + name
  : ({ build: name + ' BUILT A ' + String(e.kind || 'BUILDING').toUpperCase(), upgrade: e.type === 'fold' ? name + ' FOLDED' : e.type === 'charter' ? name + ' CARVED A CHARTER' : name + ' RAISED THE HALL', ship: name + ' SHIPPED ' + String(e.cargo || 'GOODS').toUpperCase(),
    stance: name + ' CHANGED A STANCE', found: e.type === 'road' ? name + ' LAID A ROAD' : name + ' FOUNDED A TILE', expedition: name + ' SET OUT' })[e.cat] || null;

export function createHall({ world }) {
  const { realScene, capMat, PH } = world;
  const g = new THREE.Group(); g.position.set(HALLV.x, -PH, HALLV.z); g.visible = false; realScene.add(g);
  const hits = [], hitBox = (w, h, d, x, y, z, k, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData.hall = { k, i }; g.add(m); hits.push(m); return m; };
  const slate = mat(PAL.slate, .9), rope = mat('#8a7350', .95);
  // the dais, the plinth, the stone the plaque lies on
  const dais = bevBox(HALLV.w + 1.6, .34, 13.6, .06, capMat); dais.position.set(0, .17, 1.2); g.add(dais);
  const plinth = bevBox(6.8, 1.12, 5.0, .07, capMat); plinth.position.set(0, .34 + .56, -.3); g.add(plinth);
  const plSlab = bevBox(6.4, .36, 2.9, .06, capMat); plSlab.position.set(0, .34 + .18, 5.2); g.add(plSlab);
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
    track(190, 'THEIR REGARD', m.fav, m.fav >= 0 ? PAL.lichen : PAL.slate); track(290, 'YOUR REGARD', m.owe, m.owe >= 0 ? PAL.lichen : PAL.slate);
    engrave(c, 'YOU SENT ' + m.youGave + ' · THEY SENT ' + m.gaveYou, w / 2, 385, 46, FONT_NUM, '700 '); });
  plaque.rotation.x = -Math.PI / 2; plaque.position.set(0, .34 + .37, 5.2); g.add(plaque); plaque.receiveShadow = true;
  // --- the beam and two hanging slate need tablets (chalk)
  const BY = 5.7, BZ = -3.9;
  for (const sx of [-1, 1]) { const p = bevBox(.34, BY, .34, .05, capMat); p.position.set(sx * 4.9, .34 + BY / 2, BZ); g.add(p); shadowed(p); }
  { const b = bevBox(10.4, .3, .32, .05, capMat); b.position.set(0, .34 + BY, BZ); g.add(b); shadowed(b); }
  const TW = 4.5, TH = 2.7;
  function tablet(x, hitK) {
    const pv = new THREE.Group(); pv.position.set(x, .34 + BY - .1, BZ + .1); g.add(pv);
    const sl = bevBox(TW, TH, .2, .05, slate); sl.position.y = -1.0 - TH / 2; pv.add(sl); shadowed(sl);
    for (const sx of [-1, 1]) { const r = box(.04, 1.0, .04, rope, sx * TW * .36, -.5, 0); pv.add(r); }
    const face = textPlane(768, Math.round(768 * TH / TW), TW - .26, TH - .26, (c, w, h, o) => { c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(238,231,211,.55)'; c.lineWidth = 5; c.setLineDash([22, 10]); c.strokeRect(14, 14, w - 28, h - 28); c.setLineDash([]);
      const chalk = (txt, y, size, fam, wt, a = .95) => { c.font = `${wt}${size}px ${fam}`; let f = size; while (c.measureText(txt).width > w * .86 && f > 24) { f -= 3; c.font = `${wt}${f}px ${fam}`; }
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = `rgba(238,231,211,${a})`; c.fillText(txt, w / 2, y); c.fillStyle = 'rgba(238,231,211,.22)'; c.fillText(txt, w / 2 + 2, y + 2); };
      chalk(o.l1, h * .2, 74, FONT_CARVED, ''); chalk(o.l2, h * .5, 130, FONT_NUM, '700 '); chalk(o.l3, h * .8, 64, FONT_CARVED, '', .85); });
    Object.assign(face.material, { transparent: true }); face.position.set(0, -1.0 - TH / 2, .115); face.receiveShadow = false; pv.add(face); face.userData.sig = '';
    hitBox(TW, TH, .6, x, .34 + BY - .1 - 1.0 - TH / 2, BZ + .15, hitK);
    return { pv, face, sig: '', kick: -9 };
  }
  const tl = tablet(-2.55, 'send'), tr = tablet(2.55, 'need');
  // --- note-stones: slabs that surface on the dais and sink after 30s
  const notes = [], noteSeen = new Set(); let noteN = 0;
  const NX = [-3.45, 0, 3.45];
  for (let i = 0; i < HALLV.notes; i++) { const grp = new THREE.Group(); grp.position.set(NX[i], .34, 3.3); g.add(grp); const sl = bevBox(3.2, .46, .95, .06, capMat); sl.position.y = .12; grp.add(sl); shadowed(sl);
    const lab = textPlane(768, 226, 3.0, .88, (c, w, h, txt) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(80,60,40,.18)'; c.beginPath(); c.roundRect(10, 10, w - 20, h - 20, 26); c.fill(); c.strokeStyle = 'rgba(60,44,30,.7)'; c.lineWidth = 5; c.stroke();
      const ls = words(txt); let f = ls.length > 1 ? 66 : 74; c.font = `${f}px ${FONT_CARVED}`; while (Math.max(...ls.map(l => c.measureText(l).width)) > w * .86 && f > 26) { f -= 3; c.font = `${f}px ${FONT_CARVED}`; }
      ls.forEach((l, k) => engrave(c, l, w / 2, h / 2 + (k - (ls.length - 1) / 2) * (f + 6) + 4, f)); });
    Object.assign(lab.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); lab.rotation.x = -Math.PI / 2; lab.position.set(0, .365, 0); lab.renderOrder = 3; grp.add(lab);
    grp.visible = false; hitBox(3.2, .9, 1.1, NX[i], .6, 3.3, 'note', i); notes.push({ grp, lab, t0: -99, txt: '', id: 0 }); }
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
  const toast = new THREE.Group(); toast.position.set(0, .34, 2.35); g.add(toast); let toastT = -9;
  { const sl = bevBox(5.4, .2, 1.05, .05, capMat); sl.position.y = .05; toast.add(sl); shadowed(sl); } const toastLab = stoneLabel(5.1, .86); toastLab.rotation.x = -Math.PI / 2; toastLab.position.set(0, .17, 0); toast.add(toastLab); toast.visible = false;
  const say = (txt, t) => { toastLab.userData.redraw(txt); toastT = t; };
  // --- the cue on the region table: a carved arrow tablet on the south-east rim (swiping east also works)
  const cue = new THREE.Group(); cue.position.set(8.9, 0, 13.4); cue.visible = false; realScene.add(cue);
  { const sl = bevBox(2.4, .5, 1.3, .06, capMat); sl.position.y = .25; cue.add(sl); shadowed(sl); }
  const cueFace = textPlane(768, 416, 2.2, 1.17, (c, w, h, o) => { c.fillStyle = '#cfc2a2'; c.fillRect(0, 0, w, h); c.strokeStyle = o.glow ? PAL.ochre : 'rgba(91,70,50,.55)'; c.lineWidth = o.glow ? 16 : 7; c.strokeRect(10, 10, w - 20, h - 20);
    engrave(c, 'HALL', 250, h / 2 + 6, 150);
    const sh = (dx, cc) => { c.fillStyle = cc; c.beginPath(); c.moveTo(560 + dx, 110); c.lineTo(710 + dx, 208); c.lineTo(560 + dx, 306); c.lineTo(560 + dx, 250); c.lineTo(470 + dx, 250); c.lineTo(470 + dx, 166); c.lineTo(560 + dx, 166); c.closePath(); c.fill(); };
    sh(6, 'rgba(255,248,230,.8)'); sh(0, 'rgba(70,50,34,.92)'); });
  cueFace.rotation.x = -Math.PI / 2; cueFace.position.y = .515; cue.add(cueFace); let cueSig = '';
  const cueHit = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 2.4), new THREE.MeshBasicMaterial({ visible: false })); cueHit.position.y = .5; cue.add(cueHit);
  const cueCenter = V3(8.9, .5, 13.4);
  // --- sync
  let kickT = -9, bump = -9, lastAct = new Map(), plSig = '', warmed = false;
  function noteFrom(m, t) { // new log entries and gifts become note-stones (the first look just remembers what was already there)
    for (const e of m.log) { const key = m.id + ':' + e.t + e.type; if (noteSeen.has(key)) continue; noteSeen.add(key); if (warmed && e.cat !== 'assign') addNote(noteText(m.name, { ...e, cat: e.cat }), t); }
    for (const o of m.out || []) { const key = m.id + ':out' + o.seq; if (noteSeen.has(key)) continue; noteSeen.add(key); if (warmed) { addNote(noteText(m.name, { cat: 'gift', n: o.n, cargo: o.cargo }), t); outRun = { t0: t, dur: 8, cargo: o.cargo }; } }
    if (noteSeen.size > 400) noteSeen.clear();
  }
  const tabText = (s, m) => { const mn = memberNeed(m), pn = playerNeed(s), have = s.stock[mn.cargo] || 0, par = parcelOf(s, m.id);
    return { l: { l1: mn.low ? m.name + ' NEEDS' : m.name + ' COULD USE', l2: mn.n + ' ' + CNAME[mn.cargo], l3: par ? 'CART ' + Math.max(1, Math.ceil(GIFT_T - par.t)) + 's' : have > 0 ? 'TAP · SEND ' + Math.min(CART_CAP, have) : 'YOU HAVE NONE' },
      r: pn.low ? { l1: 'YOU NEED', l2: pn.n + ' ' + CNAME[pn.cargo], l3: m.name + ' GIVES IN TURN' } : { l1: 'YOU NEED NOTHING', l2: 'ALL WELL', l3: m.name + ' WAITS' } }; };
  function sync(s, dt, t, f, u, open) {
    const m = s.syndicate && s.syndicate.members[0]; g.visible = u > .004 && !!m; cue.visible = f > .9 && u < .02 && !!m && !s.command;
    if (!m) return;
    const nm = { name: m.name, charter: m.charter };
    if (cue.visible) { const glow = !m.youGave && !m.gaveYou, sg = m.name + glow; if (sg !== cueSig) { cueSig = sg; cueFace.userData.redraw({ name: m.name, glow }); } cue.position.y = Math.max(0, Math.sin(t * 2.2) * .02 * (glow ? 1 : 0)); }
    if (!g.visible && !warmed) { noteFrom(m, t); warmed = true; }
    if (!g.visible) return;
    warmed = true; noteFrom(m, t); ally = m;
    const st = m.state, hs = settlementOf(st, 0) || st;
    { const sg = st.hexes.map(h => (h.building || '-') + h.terrain[0] + (h.level || 0) + (h.site ? 's' : '')).join('') + st.hall.level + st.charter.kind; if (sg !== sigM) { sigM = sg; rebuild(st); } }
    villagers(st, dt, t); flag.userData.cloth.rotation.y = Math.sin(t * 3) * .35;
    mini.scale.y = 1 + Math.max(0, Math.sin(clamp((t - bump) / .5, 0, 1) * Math.PI)) * .12;
    { const sg = [Math.round(m.favour.player * 10), Math.round(m.owe * 10), Math.round(m.youGave), Math.round(m.gaveYou), st.hall.level, m.charter].join(); if (sg !== plSig) { plSig = sg; plaque.userData.redraw({ name: m.name, charter: m.charter, hall: st.hall.level, fav: m.favour.player, owe: m.owe, youGave: m.youGave, gaveYou: m.gaveYou }); } }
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
    { const age = t - toastT; toast.visible = age >= 0 && age < 2.8; if (toast.visible) { const rise = easeOutBack(clamp(age / .35, 0, 1)), sink = age > 2.2 ? easeInOut((age - 2.2) / .6) : 0; toast.position.y = .34 - .5 + .5 * rise - .6 * sink; toast.rotation.x = -.22; } }
  }
  function pick(ray) { const h = ray.intersectObjects(hits, false)[0]; if (h) return { ...h.object.userData.hall }; return null; }
  const pickCue = ray => cue.visible && !!ray.intersectObject(cueHit, false).length;
  return { group: g, cue, cueCenter, pick, pickCue, sync, say, hitsOf: () => hits, kickSend: t => { kickT = t; }, sinkNote: (i, t) => { const n = notes[i]; if (n && n.grp.visible) n.t0 = Math.min(n.t0, t - HALLV.noteLife); },
    addNote, noteCount: () => notes.filter(n => n.grp.visible).length, get ally() { return ally; }, bumpAt: t => { bump = t; } };
}
