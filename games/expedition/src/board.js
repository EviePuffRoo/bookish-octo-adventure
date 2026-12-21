// P4c Command: the tactical board. A carved survey slab rises out of the region table at the fight's hex; 7 diorama hexes, squads, mule trains, chalk rings, a MARCH stone and a turn tally.
// Drawing only: reads state.command, never mutates it. main.js turns picks into actions.
import * as THREE from 'three';
import { PAL, FONT_NUM } from './style.js';
import { textPlane, carve, engrave, stoneLabel, bevBox, M, box, cyl, cone, shadowed, easeInOut, easeOut, easeOutBack, makeVillager } from './world.js';
const mkRanger = _ally => { const m = makeVillager('ranger'); m.userData.hit.visible = false; m.userData.pn = new THREE.Group(); return m; }; // squads are Quaternius rangers (green for friends, ruddy for the caravan)
import { sfx } from './sound.js';
import { roadLine, squadMoves, CMD_TURNS, key } from './state.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SQ3 = Math.sqrt(3);
const SLAB_R = 10.8, HEX_H = .5, ROCK_H = .85, PRE = .2, MOVE = .55, POST = .25; // slab radius; hex prism heights; crouch / step / settle seconds
export const BOARD_W = 9.2, BOARD_Y = 3.9; // half-width in world units the dive camera frames

export function createBoard(kit) {
  const { table, capMat, rpos, RS, TOPR, mkMule, mkSpear, slabCard, tmat, roadMat } = kit;
  const bd = new THREE.Group(); bd.visible = false; table.add(bd);
  const Y0 = TOPR + 3.4, stat = new THREE.Group(), dyn = new THREE.Group(); bd.add(stat, dyn);
  const raise = new THREE.Group(); // everything that rises with the slab
  // ---- the slab itself: a limestone hexagon, a front apron, strata lip ----
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(SLAB_R, SLAB_R + .25, 3.7, 6), capMat); slab.rotation.y = Math.PI / 6; slab.position.y = Y0 - 1.85; slab.castShadow = slab.receiveShadow = true; stat.add(slab);
  const apron = bevBox(12.2, 3.7, 5.0, .1, capMat); apron.position.set(0, Y0 - 1.85, 10.6); stat.add(apron);
  // turn tally: six chiselled slots on the apron's left, the current one filled ochre, spent ones struck with chalk
  const tally = textPlane(768, 300, 4.8, 1.88, (g, w, h, turn, over) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    engrave(g, 'TURN', w / 2, 52, 118);
    for (let i = 0; i < CMD_TURNS; i++) { const x = 34 + i * 117, y = 120, cw = 98, ch = 164, now = i + 1 === turn && !over;
      g.fillStyle = now ? PAL.ochre : 'rgba(80,60,40,.22)'; g.beginPath(); g.roundRect(x, y, cw, ch, 14); g.fill(); g.lineWidth = 6; g.strokeStyle = 'rgba(60,44,30,.85)'; g.stroke();
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,248,230,.8)'; g.beginPath(); g.roundRect(x + 3, y + 5, cw, ch, 14); g.stroke();
      engrave(g, String(i + 1), x + cw / 2, y + ch / 2 + 4, now ? 132 : 124, FONT_NUM, '700 ');
      if (i + 1 < turn) { g.strokeStyle = 'rgba(250,246,230,.9)'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 14, y + ch - 16); g.lineTo(x + cw - 14, y + 18); g.stroke(); } } });
  tally.rotation.x = -Math.PI / 2 + .55; tally.position.set(-3.7, Y0 + .55, 10.3); tally.userData.sig = ''; stat.add(tally);
  // MARCH stone: a carved block with the word cut into its sloped face; it sinks when pressed
  const march = new THREE.Group(); march.position.set(1.5, 0, 10.4); stat.add(march);
  const mBlock = bevBox(3.9, 1.2, 3.2, .14, capMat); mBlock.position.y = Y0 + .1; march.add(mBlock);
  const mFace = textPlane(512, 256, 3.5, 1.75, (g, w, h, word, dim) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); if (!dim) { g.fillStyle = 'rgba(200,150,62,.4)'; g.fillRect(0, 0, w, h); }
    g.strokeStyle = 'rgba(91,70,50,.6)'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); engrave(g, word, w / 2, h * .46, word.length > 6 ? 100 : 150); g.fillStyle = 'rgba(60,44,30,.8)'; g.beginPath(); g.moveTo(w * .36, h * .8); g.lineTo(w * .64, h * .8); g.lineTo(w * .62, h * .72); g.moveTo(w * .64, h * .8); g.lineTo(w * .62, h * .88); g.lineWidth = 7; g.strokeStyle = 'rgba(60,44,30,.8)'; g.stroke(); });
  mFace.rotation.x = -Math.PI / 2 + .5; mFace.position.set(0, Y0 + .72, .1); mFace.userData.sig = ''; march.add(mFace);
  const marchHit = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3, 4), new THREE.MeshBasicMaterial({ visible: false })); marchHit.position.set(0, Y0 + 1, 0); marchHit.userData = { k: 'march' }; march.add(marchHit);
  // AUTO stone: a smaller block beside MARCH; resolves the rest of the fight from the current strengths
  const auto = new THREE.Group(); auto.position.set(4.9, 0, 10.4); stat.add(auto);
  const aBlock = bevBox(2.5, 1.0, 3.0, .12, capMat); aBlock.position.y = Y0 + .0; auto.add(aBlock);
  const aFace = textPlane(384, 256, 2.36, 1.57, (g, w, h, word, dim) => { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.6)'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); engrave(g, word, w / 2, h * .5, 122); });
  aFace.rotation.x = -Math.PI / 2 + .5; aFace.position.set(0, Y0 + .55, .1); aFace.userData.redraw('AUTO'); auto.add(aFace);
  const autoHit = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3, 4), new THREE.MeshBasicMaterial({ visible: false })); autoHit.position.set(0, Y0 + 1, 0); autoHit.userData = { k: 'auto' }; auto.add(autoHit);
  // clash tally stones: three carved plaques over the clashing pairs show both strengths; the loser's number is struck through
  const clashPool = [0, 1, 2, 3].map(() => { const c = document.createElement('canvas'); c.width = 512; c.height = 200; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, fog: false, depthTest: false, transparent: true })); sp.renderOrder = 12; sp.visible = false; sp.center.set(.5, 0); stat.add(sp); return { sp, c, tx, t0: -9, on: false }; });
  function drawClash(o, cl) { const g = o.c.getContext('2d'), w = 512, h = 200; g.clearRect(0, 0, w, h); slabCard(g, 6, 6, w - 12, h - 12, 30, true);
    for (const [side, x, col] of [[cl.a, 130, 'rgba(200,150,62,.5)'], [cl.b, 382, 'rgba(79,95,107,.45)']]) { g.fillStyle = col; g.beginPath(); g.roundRect(x - 100, 26, 200, h - 52, 18); g.fill();
      engrave(g, String(side.v), x, h / 2 + 4, 120, FONT_NUM, '700 ');
      if (side.loss) { g.strokeStyle = 'rgba(250,246,230,.95)'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 62, h - 46); g.lineTo(x + 62, 46); g.stroke(); } }
    engrave(g, 'v', w / 2, h / 2 + 6, 96); o.tx.needsUpdate = true; }
  const CW = 3.3, CH = 1.29;
  let autoT = -9, cseqSeen = 0, cT0 = -9, pending = [];
  // result plaque over the board when the fight ends
  const rC = document.createElement('canvas'); rC.width = 768; rC.height = 300; const rTx = new THREE.CanvasTexture(rC); rTx.colorSpace = THREE.SRGBColorSpace;
  const result = new THREE.Sprite(new THREE.SpriteMaterial({ map: rTx, fog: false, depthTest: false, transparent: true })); result.renderOrder = 13; result.visible = false; result.center.set(.5, 0); stat.add(result);
  let resSig = '';
  function drawResult(o, lent) { const g = rC.getContext('2d'); g.clearRect(0, 0, 768, 300); slabCard(g, 8, 8, 752, 284, 34, true);
    const L = lent && lent.length, nm = L ? lent.map(l => l.name).join(' + ') + ' HELPED' : ''; engrave(g, o === 'win' ? 'ROAD HELD' : 'ROAD BLOCKED', 384, L ? 92 : 120, L ? 84 : 96); engrave(g, o === 'win' ? '+2 SCROLLS' : 'GARRISON -2', 384, L ? 170 : 224, L ? 80 : 92); if (L) engrave(g, nm, 384, 252, nm.length > 14 ? 62 : 72); rTx.needsUpdate = true; }
  // chalk ring texture: a rough dashed circle
  const chalkC = document.createElement('canvas'); chalkC.width = chalkC.height = 256; { const g = chalkC.getContext('2d'); let n = 7; const rn = () => (n = (n * 16807) % 2147483647) / 2147483647;
    g.lineCap = 'round'; for (let pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? 'rgba(250,246,228,.95)' : 'rgba(250,246,228,.5)'; g.lineWidth = pass ? 11 : 20; for (let i = 0; i < 18; i++) { const a0 = i / 18 * 6.283 + rn() * .05, a1 = a0 + .27 + rn() * .05; g.beginPath(); g.arc(128, 128, 104 + rn() * 5, a0, a1); g.stroke(); } } }
  const chalkTx = new THREE.CanvasTexture(chalkC); chalkTx.colorSpace = THREE.SRGBColorSpace;
  const chalkGeo = new THREE.PlaneGeometry(RS * 1.55, RS * 1.55), chalkMat = new THREE.MeshBasicMaterial({ map: chalkTx, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const haloGeo = new THREE.RingGeometry(1.25, 1.65, 28), haloMat = new THREE.MeshBasicMaterial({ color: PAL.ochre, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const shieldMat = new THREE.MeshStandardMaterial({ color: PAL.ochre, roughness: .6 }), shieldRim = new THREE.MeshStandardMaterial({ color: '#7b5a3a', roughness: .8 });
  // flat expanding rings: dust where units land, an ochre flash where a clash lands, a lichen flare for allies
  const fxGeo = new THREE.RingGeometry(.55, 1, 28), fxPool = []; for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(fxGeo, new THREE.MeshBasicMaterial({ color: PAL.limestone, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 8; stat.add(m); fxPool.push({ m, t0: -9, dur: 1, size: 1, on: false }); }
  let fxN = 0, jt = -9, jamp = 0, jolt = 0, tallySeen = null, tallyT = -9, risen = false, sunk = false, entN = 0;
  function ringFx(x, y, z, col, size, dur, t) { const f = fxPool[fxN++ % fxPool.length]; f.on = true; f.t0 = t; f.dur = dur; f.size = size; f.m.material.color.set(col); f.m.position.set(x, y, z); f.m.visible = true; }
  function landFx(o, isSq, t, ent) { const col = o.ally ? PAL.lichen : PAL.limestone; ringFx(o.pos.x, o.pos.y + .1, o.pos.z, col, isSq ? 2.6 : 2.2, .55, t); if (ent && o.ally) { ringFx(o.pos.x, o.pos.y + .12, o.pos.z, PAL.lichen, 4.2, .9, t); sfx.ally(); } else if (ent) sfx.drop(); else isSq ? sfx.step() : sfx.hoof(); }
  // ---- per-fight build ----
  let cur = null, built = null, gone = [], ctr = null, objs = {}, hexObj = {}, hexHits = [], rings = [], windy = [], sel = null, selT = -9, marchT = -9, shake = {}, u = 0, resT = -9, ringSig = '';
  const lp = (q, r) => { const p = rpos(q - ctr.q, r - ctr.r); return { x: p.x, z: p.z }; };
  const topOf = h => Y0 + (h && h.t === 'rock' ? ROCK_H : HEX_H);
  function clearDyn() { while (dyn.children.length) { const c = dyn.children.pop(); c.traverse(o => { if (o.material && o.material.map && o.material.map.userData.own) o.material.map.dispose(); }); } objs = {}; gone = []; hexObj = {}; hexHits = []; rings = []; windy = []; sel = null; ringSig = ''; resSig = ''; fxPool.forEach(f => { f.on = false; f.m.visible = false; }); }
  const hexGeo = n => { const g = new THREE.CylinderGeometry(RS * .97, RS * .99, n, 6); g.translate(0, n / 2, 0); return g; };
  const geoN = hexGeo(HEX_H), geoR = hexGeo(ROCK_H);
  const KIND = { meadow: 'riverland', forest: 'forest', rock: 'uplands', plain: 'plains' };
  function mkTree(x, y, z, s, ph) { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.add(cyl(.07, .1, .45, M.wood, 0, .22, 0, 5)); for (let j = 0; j < 3; j++) g.add(cone(.46 - j * .1, .75, M.leaf, 0, .66 + j * .4, 0, 6, 0)); g.userData.ph = ph; windy.push(g); return g; }
  function mkRockProp(x, z, s) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.5 * s), M.stone); m.position.set(x, .25 * s, z); m.scale.y = .75; m.castShadow = true; return m; }
  function build(cmd) {
    clearDyn(); entN = 0; tallySeen = null; risen = false; sunk = false; sfx.slabUp(); ctr = { q: cmd.q, r: cmd.r }; const p = rpos(cmd.q, cmd.r); bd.position.set(p.x, 0, p.z);
    cmd.hexes.forEach((h, i) => { const g = new THREE.Group(), l = lp(h.q, h.r); g.position.set(l.x, Y0, l.z); dyn.add(g);
      const body = new THREE.Mesh(h.t === 'rock' ? geoR : geoN, tmat(KIND[h.t] || 'plains')); body.castShadow = body.receiveShadow = true; g.add(body);
      const top = h.t === 'rock' ? ROCK_H : HEX_H;
      if (h.t === 'forest') for (let j = 0; j < 7; j++) g.add(mkTree(Math.cos(j * 2.4 + i) * (1.2 + (j % 3) * .55), top, Math.sin(j * 2.4 + i) * (1.1 + (j % 2) * .6), 1.35 + (j % 3) * .25, j + i));
      if (h.t === 'rock') for (let j = 0; j < 5; j++) { const m = mkRockProp(Math.cos(j * 2.7 + i) * 1.8, Math.sin(j * 2.7 + i) * 1.6, 1.5 + (j % 3) * .5); m.position.y += top; g.add(m); }
      if (h.t === 'meadow') for (let j = 0; j < 9; j++) { const t = cone(.07, .5, M.leaf, Math.cos(j * 1.9) * 2, top + .25, Math.sin(j * 1.9) * 1.7, 4, 0); g.add(t); }
      if (h.t === 'plain' && !h.road) for (let j = 0; j < 4; j++) { const m = mkRockProp(Math.cos(j * 2.2 + i) * 1.9, Math.sin(j * 2.2 + i) * 1.6, .5); m.position.y += top; g.add(m); }
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(RS * .95, RS * .95, 3.2, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1; hit.userData = { k: 'hex', q: h.q, r: h.r }; g.add(hit); hexHits.push(hit); hexObj[key(h.q, h.r)] = { g, l, h };
      if (!h.road) { /* nothing more */ } });
    // the road: entry -> centre -> exit, a flat chalk-track ribbon over the road hexes
    const line = roadLine(cmd);
    for (let i = 0; i < 2; i++) { const a = lp(line[i].q, line[i].r), b = lp(line[i + 1].q, line[i + 1].r), len = Math.hypot(b.x - a.x, b.z - a.z), W = 2.3, geo = new THREE.PlaneGeometry(len, W), uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * len / (W * 2.67));
      const m = new THREE.Mesh(geo, roadMat); m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.position.set((a.x + b.x) / 2, Y0 + HEX_H + .03, (a.z + b.z) / 2); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); m.receiveShadow = true; m.renderOrder = 1; dyn.add(m); }
    // IN / HOME labels cut beside the road ends
    for (const [h, word] of [[cmd.entry, 'ENTRY'], [cmd.exit, 'HOME']]) { const l = lp(h.q, h.r), lab = stoneLabel(3.8, 1.38); lab.userData.redraw(word); lab.rotation.x = -Math.PI / 2; const o = { x: l.x * .55, z: l.z * .55 }; lab.position.set(l.x + o.x * .5, Y0 + HEX_H + .06, l.z + o.z * .5 + (Math.abs(l.z) < .1 ? 1.9 : 0)); lab.renderOrder = 2; dyn.add(lab); }
    // chalk rings (pool of 6) and the selection halo
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(chalkGeo, chalkMat); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 5; dyn.add(m); rings.push({ m, q: 0, r: 0, t0: -9, on: false }); }
    built = cmd.fight; for (const sq of cmd.squads) addUnit('sq' + sq.id, sq, true, cmd); for (const t of cmd.trains) addUnit('tr' + t.id, t, false, cmd);
  }
  // pip-stone: three carved sockets, filled for strength; an ochre band when braced
  function pipFace(g, w, h, str, max, brace, isSq, ally) { g.fillStyle = PAL.limestone; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(91,70,50,.65)'; g.lineWidth = 9; g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = ally ? 'rgba(126,139,94,.8)' : isSq ? 'rgba(200,150,62,.55)' : 'rgba(79,95,107,.5)'; const sh = ally || brace ? 54 : 26; g.fillRect(14, 14, w - 28, sh); if (ally) engrave(g, ally, w / 2, 14 + sh / 2 + 2, 50);
    for (let i = 0; i < max; i++) { const x = w / 2 + (i - (max - 1) / 2) * 52, y = h * .74; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fillStyle = 'rgba(80,60,40,.25)'; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(60,44,30,.85)'; g.stroke();
      if (i < str) { g.beginPath(); g.arc(x, y, 14, 0, 7); g.fillStyle = isSq ? PAL.loam : PAL.slate; g.fill(); g.beginPath(); g.arc(x - 4, y - 5, 4, 0, 7); g.fillStyle = 'rgba(255,248,230,.5)'; g.fill(); } }
    if (brace) { engrave(g, '+1', w - 44, 42, 52, FONT_NUM, '700 '); g.strokeStyle = PAL.ochre; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); } }
  function addUnit(id, u0, isSq, cmd) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); const o = { id, g, body, isSq, men: [], pos: null, anim: null, hk: null, sig: '', bra: 0, hop: -9, ally: !!u0.ally, in: null, entered: false, pop: null, wasBr: false, delay: u0.ally ? .95 + .3 * (entN++) : isSq ? .1 * (entN++ % 4) : .45 + .12 * (u0.id || 0) };
    const n = isSq ? 3 : 3;
    for (let i = 0; i < n; i++) { const m = isSq ? mkRanger(u0.ally) : mkMule(); const off = isSq ? [[0, 0], [1.0, .5], [-1.0, .5]][i] : [[0, 0], [.2, -1.9], [-.2, 1.9]][i]; m.position.set(off[0], 0, off[1]); m.scale.setScalar(isSq ? 3.0 : 2.2); m.userData.ph = i * 1.3; body.add(m); o.men.push(m); }
    if (isSq) { const sh = new THREE.Group(); sh.add(cyl(.46, .46, .07, shieldMat, 0, 0, 0, 14), cyl(.5, .5, .04, shieldRim, 0, -.03, 0, 14), cyl(.1, .1, .1, shieldRim, 0, .06, 0, 8)); sh.rotation.x = Math.PI / 2; sh.position.set(0, .95, 1.0); sh.scale.setScalar(.001); body.add(sh); o.shield = sh;
      const halo = new THREE.Mesh(haloGeo, haloMat.clone()); if (u0.ally) halo.material.color.set(PAL.lichen); halo.rotation.x = -Math.PI / 2; halo.position.y = .05; halo.renderOrder = 6; g.add(halo); o.halo = halo; }
    const ps = new THREE.Group(), stone = bevBox(1.7, .5, .9, .07, capMat); stone.position.y = .25; const face = textPlane(192, 128, 1.55, 1.0, (gg, w, h, str, max, brace) => pipFace(gg, w, h, str, max, brace, isSq, u0.name)); face.rotation.x = -Math.PI / 2 + .6; face.position.set(0, .56, .03); ps.add(stone, face); ps.position.set(0, 0, isSq ? 2.2 : 2.6); ps.scale.setScalar(1.8); g.add(ps); o.face = face; o.ps = ps;
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.9, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1.0; hit.userData = { k: isSq ? 'squad' : 'train', id: u0.id, ally: !!u0.ally }; g.add(hit); o.hit = hit;
    shadowed(body); dyn.add(g); objs[id] = o; return o;
  }
  const stackOff = (cmd, uu, isSq) => { const list = (isSq ? cmd.squads : cmd.trains).filter(x => x.q === uu.q && x.r === uu.r); if (list.length < 2) return { x: 0, z: 0 }; const i = list.findIndex(x => x.id === uu.id), a = i / list.length * Math.PI * 2 + .6; return { x: Math.cos(a) * 1.5, z: Math.sin(a) * 1.0 }; };
  function syncUnit(o, uu, cmd, t, dt, show) {
    const isSq = o.isSq, h = cmd.hexes.find(x => x.q === uu.q && x.r === uu.r), l = lp(uu.q, uu.r), so = stackOff(cmd, uu, isSq), tx = l.x + so.x, tz = l.z + so.z, ty = topOf(h), hk = key(uu.q, uu.r);
    if (!o.pos) { o.pos = { x: tx, z: tz, y: ty }; o.hk = hk; o.tgt = { x: tx, z: tz, y: ty }; }
    if (hk !== o.hk || Math.abs(tx - o.tgt.x) > .01 || Math.abs(tz - o.tgt.z) > .01) { o.anim = { fx: o.pos.x, fz: o.pos.z, fy: o.pos.y, tx, tz, ty, t0: t, mv: isSq ? MOVE : .9, pre: isSq ? PRE : .12 }; o.tgt = { x: tx, z: tz, y: ty }; o.hk = hk; }
    let crouch = 0, hop = 0, hd = null, land = false;
    if (o.anim) { const A = o.anim, a = t - A.t0, mv = A.mv, tot = A.pre + mv + POST;
      if (a >= tot) { o.pos = { x: A.tx, z: A.tz, y: A.ty }; o.anim = null; if (!A.landed) land = true; }
      else if (a < A.pre) { crouch = Math.sin(a / A.pre * Math.PI / 2); o.pos = { x: A.fx, z: A.fz, y: A.fy }; }
      else if (a < A.pre + mv) { const e = easeInOut((a - A.pre) / mv); crouch = 1 - e; hop = Math.sin(e * Math.PI) * (isSq ? .5 : .12); hd = Math.atan2(A.tx - A.fx, A.tz - A.fz); o.pos = { x: A.fx + (A.tx - A.fx) * e, z: A.fz + (A.tz - A.fz) * e, y: A.fy + (A.ty - A.fy) * e }; }
      else { const e = (a - A.pre - mv) / POST; crouch = -Math.sin(e * Math.PI) * .35 * (1 - e); o.pos = { x: A.tx, z: A.tz, y: A.ty }; if (!A.landed) { A.landed = true; land = true; } } }
    if (land && show && o.entered) landFx(o, isSq, t, false);
    if (o.in == null && show) o.in = t + o.delay; const ea = o.in == null ? 0 : clamp((t - o.in) / .5, 0, 1), yoff = (1 - ea * ea) * 4.5;
    if (ea >= 1 && !o.entered) { o.entered = true; if (show) landFx(o, isSq, t, true); }
    if (ea >= 1 && o.entered) { const la = (t - o.in - .5) / .3; if (la >= 0 && la < 1) crouch = Math.max(crouch, Math.sin(la * Math.PI) * .8); }
    const moving = !!o.anim && t - o.anim.t0 > o.anim.pre && t - o.anim.t0 < o.anim.pre + o.anim.mv;
    o.g.position.set(o.pos.x, o.pos.y + hop + yoff, o.pos.z); o.g.visible = show && ea > 0;
    // face: squads toward the nearest mule train, trains along the road toward home
    let fa = o.fa == null ? 0 : o.fa; if (hd != null) fa = hd; else if (isSq) { const tr = cmd.trains.slice().sort((a, b) => Math.hypot(a.q - uu.q, a.r - uu.r) - Math.hypot(b.q - uu.q, b.r - uu.r))[0]; if (tr) { const a = lp(tr.q, tr.r); if (Math.hypot(a.x - l.x, a.z - l.z) > .1) fa = Math.atan2(a.x - l.x, a.z - l.z); else fa = Math.atan2(lp(cmd.entry.q, cmd.entry.r).x - l.x, lp(cmd.entry.q, cmd.entry.r).z - l.z); } } else { const ln = roadLine(cmd), i = ln.findIndex(x => x.q === uu.q && x.r === uu.r), n = ln[Math.min(2, i + 1)] || ln[2], a = lp(n.q, n.r); if (Math.hypot(a.x - l.x, a.z - l.z) > .1) fa = Math.atan2(a.x - l.x, a.z - l.z); else fa = Math.atan2(lp(cmd.exit.q, cmd.exit.r).x - l.x, lp(cmd.exit.q, cmd.exit.r).z - l.z); }
    o.fa = o.fa == null ? fa : o.fa + Math.atan2(Math.sin(fa - o.fa), Math.cos(fa - o.fa)) * Math.min(1, dt * 9); o.body.rotation.y = o.fa; o.body.scale.y = 1 - crouch * .16; o.body.scale.x = o.body.scale.z = 1 + crouch * .05;
    const shk = shake[o.id] != null ? t - shake[o.id] : 9, sk = shk >= 0 && shk < .35 ? Math.sin(shk * 50) * .25 * (1 - shk / .35) : 0; o.body.position.x = sk;
    o.men.forEach((m, i) => { const vis = i < Math.min(3, uu.str); m.visible = vis; const ph = t * 8 + m.userData.ph;
      if (isSq) { m.userData.pn.rotation.y = Math.sin(t * 3 + i) * .4; m.position.y = moving ? Math.abs(Math.sin(ph)) * .08 : 0; }
      else { m.position.y = moving ? Math.abs(Math.sin(ph)) * .05 : 0; m.userData.legs.forEach((lg, k) => { lg.rotation.x = moving ? Math.sin(ph + (k % 2 ? Math.PI : 0) + (k > 1 ? 1.6 : 0)) * .55 : 0; }); } });
    if (isSq) { if (uu.brace && !o.wasBr && show && o.entered) { sfx.shield(); ringFx(o.pos.x, o.pos.y + .14, o.pos.z, uu.ally ? PAL.lichen : PAL.ochre, 3.2, .5, t); } o.wasBr = !!uu.brace; const isSel = sel === uu.id, can = !uu.acted && !cmd.over; o.bra += ((uu.brace ? 1 : 0) - o.bra) * Math.min(1, dt * 9); o.shield.scale.setScalar(Math.max(.001, easeOutBack(clamp(o.bra, 0, 1)) * 1.9)); o.shield.visible = o.bra > .02; o.shield.position.y = .55 + o.bra * .55;
      o.halo.visible = (isSel || can || !!uu.ally) && show; o.halo.material.opacity = isSel ? .95 : uu.ally ? .7 : .3 + .2 * Math.sin(t * 3 + uu.id); o.halo.scale.setScalar((isSel ? 1.15 + Math.sin(t * 6) * .06 : 1) * (1 + .04 * Math.sin(t * 3)));
      o.body.position.y = isSel ? .22 + Math.sin(t * 5) * .03 : 0; }
    const sg = uu.str + '/' + uu.max + (uu.brace ? 'b' : '') + (uu.name || ''); if (sg !== o.sig) { if (o.sig && show) { o.pop = t; sfx.pip(); } o.sig = sg; o.face.userData.redraw(uu.str, uu.max, uu.brace); }
    { const pa = o.pop != null ? clamp((t - o.pop) / .45, 0, 1) : 1, pk = Math.sin(pa * Math.PI); o.ps.scale.setScalar(1.8 * (1 + .3 * pk)); o.ps.position.y = pk * .5; }
  }
  // ---- sync every frame: u is the dive progress (0..1) ----
  function sync(s, dt, t, uProg) {
    u = uProg; const cmd = s.command || (u > .002 ? cur : null);
    if (!cmd || u <= .002) { bd.visible = false; if (!s.command && cur && u <= .002) { clearDyn(); built = null; cur = null; } return; }
    if (s.command) cur = s.command; if (built !== cmd.fight) build(cmd);
    bd.visible = true; const e = easeOutBack(clamp(u * 1.15, 0, 1)); stat.position.y = dyn.position.y = -(1 - Math.min(1.08, e)) * 6.6; const show = u > .45;
    // tally + march faces
    if (show && !risen && u > .9) { risen = true; ringFx(0, Y0 + .08, 0, PAL.limestone, SLAB_R * 1.5, .9, t); }
    if (!s.command && show && !sunk && u < .9) { sunk = true; sfx.slabDown(); }
    if (show && tallySeen !== cmd.turn) { if (tallySeen != null) { tallyT = t; sfx.chisel(); } tallySeen = cmd.turn; }
    { const ta = (t - tallyT) / .5; tally.scale.setScalar(ta >= 0 && ta < 1 ? 1 + Math.sin(ta * Math.PI) * .09 : 1); tally.position.y = Y0 + .55 + (ta >= 0 && ta < 1 ? Math.sin(ta * Math.PI) * .3 : 0); }
    { const sg = cmd.turn + '|' + cmd.over; if (tally.userData.sig !== sg) { tally.userData.sig = sg; tally.userData.redraw(cmd.turn, !!cmd.over); } const sm = (cmd.over ? 'HOLD' : 'MARCH') + (cmd.over ? 1 : 0); if (mFace.userData.sig !== sm) { mFace.userData.sig = sm; mFace.userData.redraw(cmd.over ? 'HOLD' : 'MARCH', !!cmd.over); } }
    const mp = t - marchT, sink = mp >= 0 && mp < .5 ? Math.sin(mp / .5 * Math.PI) * .32 : 0; march.position.y = -sink; march.scale.setScalar(1 + (mp >= 0 && mp < .35 ? Math.sin(mp / .35 * Math.PI) * .03 : 0));
    { const ap = t - autoT; auto.position.y = -(ap >= 0 && ap < .5 ? Math.sin(ap / .5 * Math.PI) * .3 : 0); aFace.visible = bd.visible; }
    // hex wind
    for (const g of windy) { const w = Math.sin(t * 2.2 + g.userData.ph) * .06; g.rotation.z = w; g.rotation.x = Math.cos(t * 1.7 + g.userData.ph) * .04; }
    // units
    for (const sq of cmd.squads) syncUnit(objs['sq' + sq.id], sq, cmd, t, dt, show);
    for (const tr of cmd.trains) syncUnit(objs['tr' + tr.id], tr, cmd, t, dt, show);
    // routed units (gone from state) walk off the board's edge, then vanish
    for (const [id, o] of Object.entries(objs)) { const list = o.isSq ? cmd.squads : cmd.trains; if (list.some(x => 'sq' + x.id === id || 'tr' + x.id === id)) continue; if (!o.out) { if (show) { sfx.rout(); ringFx(o.pos.x, o.pos.y + .1, o.pos.z, PAL.limestone, 3, .6, t); } o.out = { t0: t, fx: o.pos.x, fz: o.pos.z, d: Math.atan2(o.pos.x, o.pos.z + (Math.abs(o.pos.x) + Math.abs(o.pos.z) < .1 ? 1 : 0)) }; o.anim = null; }
      const a = clamp((t - o.out.t0 - .5) / 1.3, 0, 1), e = a * a; o.g.position.x = o.out.fx + Math.sin(o.out.d) * e * (SLAB_R + 3); o.g.position.z = o.out.fz + Math.cos(o.out.d) * e * (SLAB_R + 3); o.g.visible = show && a < 1; o.body.rotation.y = o.out.d; o.ps.visible = a < .02; if (o.halo) o.halo.visible = false;
      o.men.forEach((m, i) => { m.visible = true; m.position.y = Math.abs(Math.sin(t * 8 + i)) * .07 * (a > 0 ? 1 : 0); }); }
    // clashes: a tally plaque over each pair, the loser shakes
    if (cmd.cseq !== cseqSeen) { pending = cmd.cseq > cseqSeen ? (cmd.clashes || []).slice(0, 4) : []; cT0 = t + .45; cseqSeen = cmd.cseq; clashPool.forEach(o => { o.on = false; }); const placed = []; pending.forEach((cl, i) => { const o = clashPool[i]; o.on = true; o.t0 = cT0 + i * .12; o.sp.userData.cl = cl; drawClash(o, cl); const a = lp(cl.a.q, cl.a.r), b = lp(cl.b.q, cl.b.r); let px = (a.x + b.x) / 2, pz = (a.z + b.z) / 2 + 1.2, tier = 0; // plaques are CW wide and CH tall: stack any that would overlap into higher tiers, and nudge sideways
      px = clamp(px, -4.6, 4.6); while (tier < 4 && placed.some(p => Math.abs(p.x - px) < CW + .2 && p.tier === tier)) tier++; placed.push({ x: px, tier }); o.tier = tier; o.sp.position.set(px, Y0 + 2.2 + tier * .5, pz - tier * 1.9); o.base = Y0 + 2.2 + tier * .5; o.sh = false; }); }
    clashPool.forEach(o => { const a = (t - o.t0) / .35, fade = o.on ? clamp((o.t0 + 2.6 - t) / .5, 0, 1) : 0; o.sp.visible = o.on && show && a >= 0 && fade > 0; if (o.on && a >= 0 && !o.sh) { o.sh = true; const cl = o.sp.userData.cl; { const A = lp(cl.a.q, cl.a.r), B = lp(cl.b.q, cl.b.r), both = cl.a.loss && cl.b.loss, my = Y0 + HEX_H + .15; ringFx((A.x + B.x) / 2, my, (A.z + B.z) / 2, PAL.ochre, 3.4, .5, t); ringFx((A.x + B.x) / 2, my + .02, (A.z + B.z) / 2, PAL.limestone, 5, .8, t); sfx.knock(both ? 1.2 : 1); jt = t; jamp = Math.max(jamp * .5, both ? .3 : .2); } if (cl.a.loss) shake['sq' + cl.a.id] = t; if (cl.b.loss) shake['tr' + cl.b.id] = t; }
      const k = easeOutBack(clamp(a, 0, 1)); o.sp.scale.set(CW * k, CH * k, 1); o.sp.position.y = (o.base || Y0 + 2.2) + easeOut(clamp(a, 0, 1)) * .5; o.sp.material.opacity = fade; });
    // chalk rings: hexes the selected squad can reach
    if (sel != null && cmd.over) sel = null;
    const mv = sel != null ? squadMoves(s, sel) : [], sg = sel + '|' + mv.map(h => key(h.q, h.r)).join();
    if (sg !== ringSig) { ringSig = sg; rings.forEach((r, i) => { const h = mv[i]; r.on = !!h; if (h) { r.q = h.q; r.r = h.r; r.t0 = t + i * .05; const l = lp(h.q, h.r), hx = cmd.hexes.find(x => x.q === h.q && x.r === h.r); r.m.position.set(l.x, topOf(hx) + .09, l.z); } }); }
    rings.forEach((r, i) => { const a = clamp((t - r.t0) / .3, 0, 1); r.m.visible = r.on && show; const k = Math.max(.001, easeOutBack(a)) * (1 + Math.sin(t * 4 + i) * .035); r.m.scale.setScalar(k); r.m.rotation.z = Math.sin(t * .8 + i) * .08; });
    // fx rings and the camera jolt
    for (const f of fxPool) { if (!f.on) continue; const a = (t - f.t0) / f.dur; if (a >= 1) { f.on = false; f.m.visible = false; continue; } f.m.visible = show; f.m.scale.setScalar(f.size * (.35 + easeOut(a) * .65)); f.m.material.opacity = (1 - a) * (1 - a) * .85; }
    { const ja = t - jt; jolt = ja >= 0 && ja < 1 ? jamp * Math.exp(-ja * 7) * Math.sin(ja * 55) : 0; }
    // result plaque
    if (cmd.over) { if (resT < -8 || resSig !== cmd.over) { resSig = cmd.over; resT = t; drawResult(cmd.over, cmd.lent); if (cmd.over === 'win') { sfx.held(); ringFx(0, Y0 + HEX_H + .2, 0, PAL.ochre, 11, 1.2, t); } else { sfx.broke(); jt = t; jamp = .45; ringFx(0, Y0 + HEX_H + .2, 0, PAL.limestone, 11, 1.2, t); } } const a = clamp((t - resT) / .5, 0, 1), fo = cmd.hold < .5 ? clamp(cmd.hold / .5, 0, 1) : 1; result.visible = true; result.scale.set(9.2 * easeOutBack(a), 3.6 * easeOutBack(a), 1); result.position.set(0, Y0 + 3.2 + easeOut(a) * .8 + Math.sin(t * 2.2) * .08 * a, 0); result.material.opacity = fo; } else { result.visible = false; resT = -9; resSig = ''; }
  }
  // ---- picking ----
  function pick(ray, s) {
    const cmd = s.command; if (!cmd || u < .95) return null;
    const sh = ray.intersectObjects(Object.values(objs).filter(o => o.isSq).map(o => o.hit), false)[0]; if (sh) return { k: 'squad', id: sh.object.userData.id };
    const mh = ray.intersectObject(marchHit, false)[0], ah = ray.intersectObject(autoHit, false)[0]; if (mh && (!ah || mh.distance <= ah.distance)) return { k: 'march' }; if (ah) return { k: 'auto' };
    const hh = ray.intersectObjects(hexHits, false)[0]; if (hh) { const d = hh.object.userData; if (sel != null && squadMoves(s, sel).some(h => h.q === d.q && h.r === d.r)) return { k: 'ring', q: d.q, r: d.r }; const un = [...cmd.squads].find(x => x.q === d.q && x.r === d.r); if (un) return { k: 'squad', id: un.id }; return { k: 'hex' }; }
    return null;
  }
  return { sync, pick, bd, get sel() { return sel; }, select: id => { sel = id; selT = 0; }, pressMarch: t => { marchT = t; }, pressAuto: t => { autoT = t; }, nudge: (id, t) => { shake['sq' + id] = t; }, get focus() { return ctr ? { x: bd.position.x, z: bd.position.z + 2.6 } : { x: 0, z: 0 }; }, get jolt() { return jolt; }, get active() { return bd.visible; }, marchPos: () => march.getWorldPosition(new THREE.Vector3()) };
}
