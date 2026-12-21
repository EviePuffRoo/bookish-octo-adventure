// P9 M4 guidance, drawing side: the Founding Book on its lectern (NW rim corner), the ? stone, chalk marks on the target of the current seal,
// the goal pennant on the Hall roof and the carved hint signboard. Reads state.guide (src/guidance.js); never mutates state: it asks
// main through `act`. Text objects are sized in css px (screen constant) so they stay >= 16px at every zoom.
import * as THREE from 'three';
import { PAL, FONT_CARVED, FONT_NUM } from './style.js';
import { bake } from './models.js';
import { easeInOut, easeOut, easeOutBack, hexPos, TOP } from './world.js';
import { CHAPTERS, SEALS, currentSeal, isBroken, unseenBreaks, chalkOn, currentChapter, NOTES, SEAL_DUST } from './guidance.js';

const PARCH = '#E8DCC2', PARCH_DK = '#CDBF9F', WOOD = '#7B5A3A', WOOD_DK = '#4E3822', CREAM = '#F3E8CC', CHALK = '#F6F1E2'; // parchment is limestone lightened; wood is the world's plank colour
const KS = .185, LECT_POS = new THREE.Vector3(-4.3, .2, -5.35), STONE_POS = new THREE.Vector3(-4.5, .2, -3.95), LECT_S = 1.5, STONE_S = 2.0; // rim furniture is drawn large: each reads as a book and a stone (>= 44px) on a 412px phone
const WASH = { river: PAL.lichen, hills: PAL.ochre, salt: PAL.slate }; // the illustrations lean toward the culture your main export feeds
const PLINTH_RECT = { x0: -5.8, x1: 5.8, z0: -6.9, z1: 13.6 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const RS = 2; // texture pixels per css px

// glyph and pop-up shapes in a unit box: x in [-1, 1], y in [-2, 0] (up is negative). [type, ...numbers]; 'p' polygon, 'c' circle, 'l' line
const SHAPES = {
  hand: [['c', 0, -1.65, .3], ['p', -.55, 0, -.4, -1.25, .4, -1.25, .55, 0], ['l', .4, -1.1, .85, -1.7]],
  roof: [['p', -.8, 0, -.8, -.9, .8, -.9, .8, 0], ['p', -1, -.9, 0, -1.9, 1, -.9], ['p', -.2, 0, -.2, -.55, .2, -.55, .2, 0]],
  cart: [['p', -.9, -.55, -.9, -1.15, .6, -1.15, .6, -.55], ['l', .6, -.9, 1.1, -1.3], ['c', -.5, -.3, .3], ['c', .3, -.3, .3]],
  seal: [['c', 0, -1, .85], ['p', 0, -1.6, .5, -1.3, .5, -.7, 0, -.4, -.5, -.7, -.5, -1.3]],
  tent: [['p', -1, 0, 0, -1.8, 1, 0], ['p', -.25, 0, 0, -.7, .25, 0]],
  scale: [['l', 0, 0, 0, -1.7], ['l', -1, -1.6, 1, -1.6], ['p', -1, -1.1, -.5, -.6, 0, -1.1], ['p', 0, -1.1, .5, -.6, 1, -1.1]],
  salt: [['p', -1, 0, -.4, -.9, 0, -.6, .5, -1.3, 1, 0]],
  wheat: [['l', 0, 0, 0, -1.8], ['c', -.3, -1.5, .22], ['c', .3, -1.3, .22], ['c', -.3, -.95, .22], ['c', .3, -.75, .22], ['c', 0, -1.85, .22]],
  shard: [['p', 0, -1.9, .6, -1, 0, 0, -.6, -1]],
  pick: [['l', -.6, 0, .5, -1.7], ['p', -.4, -1.5, .1, -1.9, .9, -1.35, .7, -1.2, .1, -1.55, -.2, -1.2]],
  sail: [['p', -1, -.5, 1, -.5, .6, 0, -.6, 0], ['l', 0, -.5, 0, -1.9], ['p', .1, -1.8, .1, -.7, .9, -.7]],
  gem: [['p', -.7, -1.4, -.4, -1.9, .4, -1.9, .7, -1.4, 0, -.1], ['l', -.7, -1.4, .7, -1.4]],
  arch: [['p', -.9, 0, -.9, -1.2, -.5, -1.2, -.5, 0], ['p', .5, 0, .5, -1.2, .9, -1.2, .9, 0], ['p', -1, -1.2, -.5, -1.8, .5, -1.8, 1, -1.2]],
  brick: [['p', -.9, 0, -.9, -.55, .9, -.55, .9, 0], ['p', -.6, -.55, -.6, -1.1, 1, -1.1, 1, -.55], ['p', -.9, -1.1, -.9, -1.65, .5, -1.65, .5, -1.1]],
  bell: [['p', -.8, 0, -.55, -.9, -.4, -1.5, 0, -1.75, .4, -1.5, .55, -.9, .8, 0], ['c', 0, -.1, .17]],
  crown: [['p', -1, -.2, -1, -1.2, -.5, -.7, 0, -1.6, .5, -.7, 1, -1.2, 1, -.2]],
};
function drawShape(g, kind, fill, stroke, lw) {
  for (const [t, ...a] of SHAPES[kind] || []) {
    g.beginPath();
    if (t === 'c') g.arc(a[0], a[1], a[2], 0, 7); else if (t === 'l') { g.moveTo(a[0], a[1]); g.lineTo(a[2], a[3]); }
    else { g.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]); g.closePath(); }
    if (fill && t !== 'l') { g.fillStyle = fill; g.fill(); } g.lineWidth = lw; g.strokeStyle = stroke; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
  }
}
function wrap(g, txt, maxW) {
  const lines = []; let cur = '';
  for (const w of txt.split(' ')) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
const F = { goal: `700 17px ${FONT_NUM}`, why: `400 16px ${FONT_NUM}`, head: `22px ${FONT_CARVED}`, small: `700 16px ${FONT_NUM}`, nav: `18px ${FONT_CARVED}` };

export function createGuideView({ world, VW, VH, act, sfx }) {
  const camera = world.camera, scene = world.scene, scratch = document.createElement('canvas').getContext('2d');
  const noPick = o => { o.userData.merged = true; return o; }; // opt out of the static merger: these animate
  const kpx = (dist = 10) => 2 * dist * Math.tan(camera.fov * Math.PI / 360) / VH();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  // a screen-anchored group: origin at css px (px, py) from the canvas top-left, 1 unit = 1 css px, +y up
  function placeScreen(o, px, py, dist = 10) {
    tmp.set(px / VW() * 2 - 1, -(py / VH()) * 2 + 1, .5).unproject(camera).sub(camera.position).normalize();
    o.position.copy(camera.position).addScaledVector(tmp, dist); o.quaternion.copy(camera.quaternion); o.scale.setScalar(kpx(dist));
  }
  const toScreen = v => { tmp2.copy(v).project(camera); return { x: (tmp2.x + 1) / 2 * VW(), y: (1 - tmp2.y) / 2 * VH(), behind: tmp2.z > 1 }; };
  const flat = (w, h, color, opacity = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = 60; return noPick(m); };
  const canvasMesh = (cw, ch, w, h) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = 62; m.userData.cv = c; m.userData.tex = t; return noPick(m); };

  // ---- the lectern and the ? stone (rim furniture, kit pieces) ----
  // the kit lectern with the closed Founding Book (its clasp is the metal piece) lying on the slope
  const lect = new THREE.Group(); lect.position.copy(LECT_POS); lect.scale.setScalar(LECT_S); const lectBody = bake([['BookStand', 0, 0, 0, 0, 1], ['Book_7', 0, 1.34, -.03, 0, 1.25, .55]]); lectBody.children.forEach(m => m.geometry.scale(KS * 7.5, KS * 7.5, KS * 8.5)); lect.add(lectBody); world.rimG.add(lect);
  const stone = new THREE.Group(); stone.position.copy(STONE_POS); stone.scale.setScalar(STONE_S); stone.add(bake([['Rock_Medium_2', 0, 0, 0, .6, .22], ['Pebble_Round_1', -.35, 0, .25, 0, .5]])); world.rimG.add(stone);
  const qMark = canvasMesh(128, 128, 1.15, 1.15); { const g = qMark.userData.cv.getContext('2d'); g.clearRect(0, 0, 128, 128); g.font = `104px ${FONT_CARVED}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.lineJoin = 'round'; g.strokeStyle = '#2C2014'; g.strokeText('?', 64, 70); g.fillStyle = CREAM; g.fillText('?', 64, 70); qMark.userData.tex.needsUpdate = true; } // carved: cream letter, dark cut
  qMark.material.depthTest = false; qMark.renderOrder = 4; qMark.rotation.x = -.9; qMark.position.set(0, .62, .5); stone.add(qMark);

  // ---- the open book: a parchment panel lifted toward the camera ----
  const book = new THREE.Group(), shadow = flat(10, 10, '#000000', .28), cover = flat(10, 10, PAL.loam), edge = flat(10, 10, PARCH_DK);
  let paper = canvasMesh(8, 8, 1, 1); const spine = flat(4, 10, WOOD_DK);
  book.add(shadow, cover, edge, paper, spine); book.visible = false; scene.add(book); [shadow, cover, edge, spine].forEach((m, i) => { m.renderOrder = 60 + i * .1; }); paper.renderOrder = 61;
  const B = { open: false, a: 0, ch: 0, W: 0, H: 0, lay: null, flip: null, anim: null, sig: '', cx: 0, cy: 0, sc: 1, lastN: -1, seq: -1, glow: 0, kick: -9 };
  const bookW = () => VW() >= VH() * 1.05 ? Math.min(440, Math.round(VW() * .5)) : Math.round(clamp(VW() * .74, 300, 360));

  function layout(W, ch) { // measure rows so the page is exactly as tall as its text needs
    const C = CHAPTERS[ch], rows = []; let y = 142;
    for (const it of C.items) { scratch.font = F.goal; const goal = wrap(scratch, it.goal, W - 84); scratch.font = F.why; const why = wrap(scratch, it.why, W - 84);
      const h = Math.max(64, 12 + goal.length * 21 + why.length * 19 + 10); rows.push({ it, y, h, goal, why }); y += h; }
    return { rows, endY: y, W };
  }
  function layoutFull(s) { // the tallest chapter fixes one page height, so flipping pages never resizes the book
    const W = bookW(); let mx = 0, notes = [];
    scratch.font = F.why; for (const n of NOTES) if (s.guide.notes.includes(n.id)) notes.push('- ' + n.text);
    const nl = notes.reduce((a, t) => a + wrap(scratch, t, W - 36).length, 0);
    for (let i = 0; i < CHAPTERS.length; i++) mx = Math.max(mx, layout(W, i).endY);
    return { W, H: Math.ceil(mx + (nl ? 28 + nl * 19 : 6) + 66), notes, nl };
  }

  const wax = (g, x, y, r, t) => { g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, rr = r * (1 + (i % 2 ? .06 : -.02) + Math.sin(a * 3 + t) * .03); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); };
  function drawSeal(g, it, x, y, st, tt, wash) { // st: 0 whole, 1 cracked and resting, 2 cracking (tt = seconds since the crack)
    g.save(); g.translate(x, y);
    const half = (dx, dy, rot, clip) => { g.save(); g.translate(dx, dy); g.rotate(rot); g.beginPath(); g.rect(clip ? -30 : 0, -30, 30, 60); g.clip(); wax(g, 0, 0, 20, 0); g.fillStyle = st ? '#A97B2E' : PAL.ochre; g.fill(); g.lineWidth = 2.5; g.strokeStyle = PAL.loam; g.stroke(); g.save(); g.translate(0, 8); g.scale(7, 7); drawShape(g, it.glyph, null, PAL.loam, .3); g.restore(); g.restore(); };
    if (st === 0) { wax(g, 0, 0, 20, 0); g.fillStyle = PAL.ochre; g.fill(); g.lineWidth = 2.5; g.strokeStyle = PAL.loam; g.stroke(); g.fillStyle = 'rgba(255,240,200,.35)'; g.beginPath(); g.arc(-6, -7, 6, 0, 7); g.fill(); g.save(); g.translate(0, 8); g.scale(7, 7); drawShape(g, it.glyph, null, PAL.loam, .3); g.restore(); }
    else if (st === 1) { half(-4, 1, -.18, true); half(4, 2, .2, false); }
    else { const e = easeOut(clamp(tt / .5, 0, 1)); half(-4 - e * 9, e * 16, -.18 - e * .7, true); half(4 + e * 9, e * 20, .2 + e * .8, false); }
    g.restore();
  }
  function drawBook(s, clock) {
    const L = B.lay, W = L.W, H = L.H, ch = B.ch, C = CHAPTERS[ch], lay = layout(W, ch), g = paper.userData.cv.getContext('2d'), wash = WASH[mainCulture(s)] || PAL.ochre, an = B.anim;
    g.setTransform(RS, 0, 0, RS, 0, 0); g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, PARCH); bg.addColorStop(1, '#DFD0B0'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(91,70,50,.55)'; g.lineWidth = 2; g.strokeRect(7, 7, W - 14, H - 14); g.lineWidth = 1; g.strokeRect(11, 11, W - 22, H - 22);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAL.loam; g.font = F.head; g.fillText(C.id + '.  ' + C.title, W / 2, 34);
    g.beginPath(); g.moveTo(34, 52); g.lineTo(W - 34, 52); g.stroke();
    // pop-up cut-outs: one per item, standing up once its seal is broken
    const slotW = (W - 40) / 4, base = 128, fs = Math.min(30, slotW * .46);
    g.strokeStyle = 'rgba(91,70,50,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(22, base + 3); g.lineTo(W - 22, base + 3); g.stroke();
    lay.rows.forEach((r, i) => { const it = r.it, broken = isBroken(s, it.id); let rise = broken && s.guide.seen.includes(it.id) ? 1 : 0;
      if (an && an.id === it.id) rise = clamp((an.t - .75) / .6, 0, 1);
      g.save(); g.translate(20 + slotW * (i + .5), base);
      if (rise <= 0) { g.scale(fs, fs); g.globalAlpha = .38; g.setLineDash([.2, .16]); drawShape(g, it.glyph, null, PAL.loam, 2 / fs); g.setLineDash([]); g.globalAlpha = 1; } // not yet stood up: a dashed, flat cut-out
      else { const sy = rise < 1 ? Math.max(.12, easeOutBack(rise)) : 1; g.scale(fs, fs * sy); g.save(); g.translate(.1, .03); drawShape(g, it.glyph, 'rgba(91,70,50,.25)', 'rgba(91,70,50,0)', 0); g.restore(); drawShape(g, it.glyph, wash, PAL.loam, 2 / fs); }
      g.restore(); });
    // seal rows
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const cur = currentSeal(s);
    lay.rows.forEach(r => { const it = r.it, y = r.y, broken = isBroken(s, it.id), breaking = an && an.id === it.id;
      const sx = 38, sy = y + 30;
      if (cur && cur.id === it.id && !broken) { g.save(); g.strokeStyle = 'rgba(200,150,62,' + (.35 + .25 * Math.sin(clock * 3)) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(sx, sy, 25 + Math.sin(clock * 3) * 1.5, 0, 7); g.stroke(); g.restore(); }
      const shk = breaking && an.t < .45 ? Math.sin(an.t * 70) * (an.t / .45) * 2.2 : 0;
      drawSeal(g, it, sx + shk, sy, broken && !(breaking && an.t < .45) ? (breaking ? 2 : 1) : 0, breaking ? an.t - .45 : 0, wash);
      g.globalAlpha = broken && !breaking ? .62 : 1; g.fillStyle = PAL.loam; g.font = F.goal; r.goal.forEach((l, k) => g.fillText(l, 70, y + 26 + k * 21)); g.font = F.why; r.why.forEach((l, k) => g.fillText(l, 70, y + 28 + r.goal.length * 21 + k * 19 - 4)); g.globalAlpha = 1;
      if (it.clasp) { g.strokeStyle = 'rgba(91,70,50,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(24, y - 2); g.lineTo(W - 24, y - 2); g.stroke(); }
      if (breaking) { // shards drop onto the page, and the reward lifts off the seal
        for (let k = 0; k < 3; k++) { const t0 = an.t - .5 - k * .06; if (t0 < 0 || t0 > 1.1) continue; const px = sx + (k - 1) * 14 + k * 3, py = sy + 8 + t0 * t0 * 70 * (1 + k * .15); g.save(); g.translate(px, Math.min(py, y + r.h - 6)); g.rotate(t0 * 5 + k); g.fillStyle = k % 2 ? PAL.ochre : '#A97B2E'; g.strokeStyle = PAL.loam; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -6); g.lineTo(5, 5); g.lineTo(-5, 3); g.closePath(); g.fill(); g.stroke(); g.restore(); }
        const tr = an.t - .7; if (tr > 0 && tr < 1.5) { g.globalAlpha = clamp(1.4 - tr, 0, 1); g.fillStyle = PAL.lichen; g.font = F.small; g.textAlign = 'right'; g.fillText(it.clasp ? '+1 SHARD' : '+' + SEAL_DUST + ' DUST', W - 22, y + 20 - tr * 14); g.textAlign = 'left'; g.globalAlpha = 1; } }
    });
    // margin notes (hidden until earned)
    let y = lay.endY + 8;
    if (L.nl) { g.fillStyle = PAL.loam; g.font = F.small; g.fillText('IN THE MARGIN', 24, y + 14); g.font = F.why; y += 32; for (const t of L.notes) for (const l of wrap(g, t, W - 36)) { g.fillText(l, 24, y); y += 19; } }
    // nav: a drawn arrow each side (>= 44px targets), the chapter count and how to close
    const ny = H - 34; g.strokeStyle = PAL.loam; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [dir, x] of [[-1, 32], [1, W - 32]]) { const off = dir < 0 ? ch === 0 : ch === CHAPTERS.length - 1; g.globalAlpha = off ? .22 : 1; g.beginPath(); g.moveTo(x - dir * 9, ny - 11); g.lineTo(x + dir * 9, ny); g.lineTo(x - dir * 9, ny + 11); g.stroke(); g.globalAlpha = 1; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAL.loam; g.font = F.nav; g.fillText(C.id + '  OF  IV', W / 2, ny - 8); g.font = `400 16px ${FONT_NUM}`; g.globalAlpha = .75; g.fillText('tap the page to close', W / 2, ny + 13); g.globalAlpha = 1;
    if (an && an.t > .9 && an.t < 1.8) { // the page curls at its corner and settles
      const c = Math.sin(clamp((an.t - .9) / .9, 0, 1) * Math.PI) * 58; if (c > 1) { g.save(); g.fillStyle = PARCH_DK; g.beginPath(); g.moveTo(W, H - c); g.lineTo(W - c, H); g.lineTo(W - c * .35, H - c * .35); g.closePath(); g.fill(); g.strokeStyle = 'rgba(91,70,50,.5)'; g.lineWidth = 1.5; g.stroke(); g.restore(); } }
    paper.userData.tex.needsUpdate = true;
  }
  const mainCulture = s => { let best = null, bv = 0; for (const c of s.cultures || []) { const v = Object.values(c.tracks || {}).reduce((a, b) => a + b, 0); if (v > bv) { bv = v; best = c.id; } } return best; };
  function resize(s) { // (re)make the page canvas when the book's css size changes
    const L = layoutFull(s), sig = L.W + 'x' + L.H + 'n' + L.nl; if (sig === B.sig) return; B.sig = sig; B.lay = L;
    const cv = paper.userData.cv; cv.width = Math.ceil(L.W * RS); cv.height = Math.ceil(L.H * RS); paper.userData.tex.dispose(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; paper.material.map = t; paper.userData.tex = t; paper.material.needsUpdate = true;
    paper.geometry.dispose(); paper.geometry = new THREE.PlaneGeometry(L.W, L.H); cover.geometry.dispose(); cover.geometry = new THREE.PlaneGeometry(L.W + 16, L.H + 16); shadow.geometry.dispose(); shadow.geometry = new THREE.PlaneGeometry(L.W + 16, L.H + 16);
    edge.geometry.dispose(); edge.geometry = new THREE.PlaneGeometry(L.W + 8, L.H + 8); spine.geometry.dispose(); spine.geometry = new THREE.PlaneGeometry(5, L.H + 16);
    shadow.position.set(7, -9, -.3); cover.position.set(0, 0, -.2); edge.position.set(3, -3, -.1); spine.position.set(-L.W / 2 - 5, 0, 0);
  }

  // ---- chalk marks: wobbly limestone-white strokes that draw on over .6s, then breathe ----
  const chalkTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'); let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.clearRect(0, 0, 256, 32); for (let i = 0; i < 7000; i++) { const x = r() * 256, y = 2 + r() * 28, d = Math.abs(y - 16) / 14; g.fillStyle = `rgba(255,252,240,${(1 - d * d) * (.7 + r() * .3)})`; g.fillRect(x, y, 1 + r() * 2, 1 + r()); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; })();
  const chalk = { mesh: null, key: '', t0: 0, total: 0, vis: 0, at: null };
  function strokeQuads(pts, w, y, pos, uv, idx) { // a ribbon along pts (x, z pairs), flat at height y
    for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2, k = pos.length / 3;
      pos.push(pts[i][0] + nx, y, pts[i][1] + nz, pts[i][0] - nx, y, pts[i][1] - nz); uv.push(i * .5, 0, i * .5, 1); if (i) idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } return pts.length - 1; }
  function buildChalk(t) { // ring (a bit more than one lap, drifting outward) then a short arrow with two head strokes
    const pos = [], uv = [], idx = [], R = t.r, N = 46, ring = [];
    for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + i / N * Math.PI * 2.14, rr = R * (1 + .035 * Math.sin(a * 3 + 1) + .02 * Math.sin(a * 7)) + i / N * .09; ring.push([t.x + Math.cos(a) * rr, t.z + Math.sin(a) * rr]); }
    let e = { x: clamp(t.x, PLINTH_RECT.x0, PLINTH_RECT.x1), z: clamp(t.z, PLINTH_RECT.z0, PLINTH_RECT.z1) }, dx = e.x - t.x, dz = e.z - t.z;
    if (Math.hypot(dx, dz) < R + .8) { const d = [[t.x - PLINTH_RECT.x0, -1, 0], [PLINTH_RECT.x1 - t.x, 1, 0], [t.z - PLINTH_RECT.z0, 0, -1], [PLINTH_RECT.z1 - t.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; dx = d[1]; dz = d[2]; }
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const nx = -dz, nz = dx, A = R + 3.0, Bd = R + .35, arrow = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12, d = A + (Bd - A) * u, bow = Math.sin(u * Math.PI) * .28; arrow.push([t.x + dx * d + nx * bow, t.z + dz * d + nz * bow]); }
    const tip = arrow[12], hd = a => [[tip[0], tip[1]], [tip[0] + (dx * Math.cos(a) - dz * Math.sin(a)) * .62, tip[1] + (dx * Math.sin(a) + dz * Math.cos(a)) * .62]];
    const q1 = strokeQuads(ring, .42, t.y, pos, uv, idx), q2 = strokeQuads(arrow, .42, t.y, pos, uv, idx), q3 = strokeQuads(hd(.5), .36, t.y, pos, uv, idx), q4 = strokeQuads(hd(-.5), .36, t.y, pos, uv, idx);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    // quads are two triangles each: stroke starts, so progress can reveal them in drawing order
    chalk.q = [q1, q2, q3, q4];
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: chalkTex, color: '#FFFFFF', transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); m.renderOrder = 9; m.frustumCulled = false;
    const sh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: chalkTex, color: PAL.loam, transparent: true, opacity: .8, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); sh.position.set(.05, 0, .07); sh.renderOrder = 8; sh.frustumCulled = false; m.add(noPick(sh)); m.userData.sh = sh; // a faint loam shadow keeps the chalk readable on pale stone
    return noPick(m);
  }
  function syncChalk(s, clock, ctx, plain) {
    const seal = currentSeal(s), t = plain && ctx.clockOK && seal && chalkOn(s, seal) && !B.open ? ctx.target(seal) : null;
    if (!t) { if (chalk.mesh) chalk.mesh.visible = false; chalk.at = null; world.setChalk(null); chalk.key = ''; return; }
    const key = seal.id + '|' + t.x.toFixed(2) + '|' + t.z.toFixed(2) + '|' + t.r.toFixed(2);
    if (key !== chalk.key) { chalk.key = key; if (chalk.mesh) { world.root.remove(chalk.mesh); chalk.mesh.geometry.dispose(); } chalk.mesh = buildChalk(t); world.root.add(chalk.mesh); chalk.t0 = clock; sfx.chalk(); }
    const p = clamp((clock - chalk.t0) / .6, 0, 1), pe = easeInOut(p);
    let n = 0; const qs = chalk.q; // ring takes the first 62%, the arrow 26%, the head the last 12%
    const ringP = clamp(pe / .62, 0, 1), arrP = clamp((pe - .62) / .26, 0, 1), headP = clamp((pe - .88) / .12, 0, 1);
    n = Math.floor(ringP * qs[0]) + Math.floor(arrP * qs[1]) + Math.floor(headP * qs[2]) * 2;
    chalk.mesh.geometry.setDrawRange(0, n * 6); chalk.mesh.visible = n > 0; chalk.mesh.material.opacity = p < 1 ? 1 : .93 + .07 * Math.sin(clock * 1.5); chalk.mesh.userData.sh.material.opacity = .8 * chalk.mesh.material.opacity;
    chalk.at = { x: t.x, z: t.z }; world.setChalk(chalk.at);
  }

  // ---- the goal pennant on the Hall roof ----
  const pen = new THREE.Group(), pole = bake([['Corner_Exterior_Wood', 0, 0, 0, 0, 1]]); pen.add(pole); world.root.add(pen);
  { pole.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(pole), sz = bb.getSize(new THREE.Vector3()); pole.children.forEach(m => m.geometry.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2)); pole.scale.set(.1 / Math.max(.01, sz.x), 2.0 / Math.max(.01, sz.y), .1 / Math.max(.01, sz.z)); }
  const flag = new THREE.Group(); pen.add(flag);
  const P = { text: '', w: 0, mesh: null, lowT: -9, pending: null };
  function drawPennant(text) {
    scratch.font = F.goal; const tw = Math.ceil(scratch.measureText(text).width), W = tw + 66, H = 38;
    if (P.mesh) { flag.remove(P.mesh); P.mesh.geometry.dispose(); P.mesh.material.map.dispose(); }
    const m = canvasMesh(Math.ceil(W * RS), Math.ceil(H * RS), W, H); const g = m.userData.cv.getContext('2d'); g.setTransform(RS, 0, 0, RS, 0, 0); g.clearRect(0, 0, W, H);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W - 12, H / 2); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fillStyle = PAL.ochre; g.fill(); g.lineWidth = 2; g.strokeStyle = PAL.loam; g.stroke();
    g.fillStyle = 'rgba(255,236,190,.25)'; g.fillRect(2, 2, W - 16, 5);
    g.strokeStyle = PAL.loam; g.lineWidth = 2.5; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(10, H / 2); g.lineTo(28, H / 2); g.moveTo(22, H / 2 - 6); g.lineTo(28, H / 2); g.lineTo(22, H / 2 + 6); g.stroke();
    g.fillStyle = PAL.loam; g.font = F.goal; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(text, 36, H / 2 + 1);
    m.userData.tex.needsUpdate = true; m.geometry.dispose(); m.geometry = new THREE.PlaneGeometry(W, H, 10, 2); m.geometry.translate(W / 2, -H / 2, 0); m.geometry.userData.base = m.geometry.attributes.position.array.slice();
    m.material.depthTest = false; m.renderOrder = 70; P.mesh = m; P.w = W; P.H = H; flag.add(m); P.text = text;
  }
  function hallTop() {
    const hall = world.root.children.find(c => c.userData && c.userData.wing); if (!hall) return null;
    const box = new THREE.Box3(), seen = o => { for (let n = o; n && n !== hall.parent; n = n.parent) if (!n.visible) return false; return true; };
    hall.updateMatrixWorld(true); hall.traverse(o => { if (o.userData && o.userData.cloth) { o.visible = false; return; } if (o.isMesh && seen(o)) box.expandByObject(o); }); // the old hall flag gives way to the pennant
    return { y: box.max.y, x: hall.position.x, z: hall.position.z };
  }
  let hallT = null, hallAt = -9;
  function syncPennant(s, clock, dt, show) {
    const seal = currentSeal(s), text = seal ? seal.pen : 'ALL SEALS BROKEN';
    if (!hallT || clock - hallAt > 1) { hallAt = clock; hallT = hallTop() || hallT; }
    pen.visible = !!hallT && show; if (!hallT) return;
    if (!P.mesh) drawPennant(text);
    else if (text !== P.text && P.pending !== text) { P.pending = text; P.lowT = clock; sfx.hint(); }
    let low = 0; // a new seal: the pennant slides down the pole, the words change, and it is raised again
    if (P.pending) { const a = clock - P.lowT; if (a < .5) low = easeInOut(a / .5); else { if (P.text !== P.pending) drawPennant(P.pending); const b = clamp((a - .6) / .6, 0, 1); low = 1 - easeOutBack(b); if (b >= 1) { P.pending = null; low = 0; } } }
    pen.position.set(hallT.x, hallT.y - .45, hallT.z);
    flag.quaternion.copy(camera.quaternion); flag.scale.setScalar(kpx(camera.position.distanceTo(pen.position))); flag.position.set(0, 2.0 - low * 1.6, 0);
    // flutter: the cloth's vertices ripple in the wind
    const a = P.mesh.geometry.attributes.position, b = P.mesh.geometry.userData.base;
    for (let i = 0; i < a.count; i++) { const x = b[i * 3]; a.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(clock * 4.2 + x * .06) * 2.4 * (x / P.w); a.array[i * 3 + 2] = Math.cos(clock * 3 + x * .05) * 1.5 * (x / P.w); } a.needsUpdate = true;
  }

  // ---- the hint signboard: drops on a rope above the tapped thing, swings, holds 4s, winches up ----
  const brd = new THREE.Group(), hintMesh = canvasMesh(8, 8, 1, 1), ropeL = flat(3, 1400, WOOD_DK), ropeR = flat(3, 1400, WOOD_DK), hdr = flat(8, 8, WOOD_DK);
  brd.add(ropeL, ropeR, hdr, hintMesh); brd.visible = false; scene.add(brd); [ropeL, ropeR].forEach(m => { m.renderOrder = 64; }); hdr.renderOrder = 65; hintMesh.renderOrder = 66;
  const Hn = { on: false, t0: 0, W: 0, H: 0, px: 0, py: 0, top: 0 };
  function showHint(text, px, py, clock) {
    const W = Math.round(Math.min(VW() - 24, 372)), cv = hintMesh.userData.cv; scratch.font = F.goal; const lines = wrap(scratch, text, W - 40), H = 28 + lines.length * 23;
    cv.width = Math.ceil(W * RS); cv.height = Math.ceil(H * RS); const g = cv.getContext('2d'); g.setTransform(RS, 0, 0, RS, 0, 0);
    g.fillStyle = WOOD; g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, 6); g.fill(); g.lineWidth = 3; g.strokeStyle = WOOD_DK; g.stroke();
    g.strokeStyle = 'rgba(40,26,14,.28)'; g.lineWidth = 1; for (let i = 0; i < H; i += 7) { g.beginPath(); g.moveTo(6, i + 3 + Math.sin(i) * 1.5); g.lineTo(W - 6, i + 4 + Math.cos(i * .7) * 1.5); g.stroke(); }
    g.fillStyle = '#2C2014'; for (const x of [12, W - 12]) for (const y of [12, H - 12]) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
    g.font = F.goal; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => { const y = 14 + 23 / 2 + 3 + i * 23; g.fillStyle = 'rgba(30,20,10,.7)'; g.fillText(l, W / 2 + 1, y + 1.5); g.fillStyle = CREAM; g.fillText(l, W / 2, y); });
    hintMesh.userData.tex.dispose(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; hintMesh.material.map = t; hintMesh.userData.tex = t; hintMesh.material.needsUpdate = true;
    hintMesh.geometry.dispose(); hintMesh.geometry = new THREE.PlaneGeometry(W, H); hintMesh.geometry.translate(0, -H / 2, 0); hdr.geometry.dispose(); hdr.geometry = new THREE.PlaneGeometry(W - 24, 6); hdr.geometry.translate(0, 0, 0);
    ropeL.position.set(-W / 2 + 14, 700, 0); ropeR.position.set(W / 2 - 14, 700, 0);
    Hn.W = W; Hn.H = H; Hn.t0 = clock; Hn.on = true; Hn.px = clamp(px, W / 2 + 6, VW() - W / 2 - 6); Hn.top = py - 34 - H; if (Hn.top < 10) Hn.top = py + 46; sfx.hint();
  }
  function syncHint(clock) {
    if (!Hn.on) { brd.visible = false; return; }
    const a = clock - Hn.t0, DROP = .55, HOLD = 4, UP = .5; brd.visible = true; let off = 0, sw = 0;
    if (a < DROP) off = -(1 - easeOutBack(a / DROP)) * (Hn.top + Hn.H + 60); else { const b = a - DROP; sw = Math.sin(b * 7) * Math.exp(-b * 2) * .16; if (b > HOLD) { const u = (b - HOLD) / UP; off = -easeInOut(clamp(u, 0, 1)) * (Hn.top + Hn.H + 60); if (u >= 1) { Hn.on = false; brd.visible = false; return; } } }
    placeScreen(brd, Hn.px, Hn.top + off, 9.5); brd.rotateZ(sw);
  }

  // ---- sync, taps ----
  function lectScreen() { return toScreen(tmp2.copy(LECT_POS).add(new THREE.Vector3(0, .6 * LECT_S, 0))); }
  function stoneScreen() { return toScreen(tmp2.copy(STONE_POS).add(new THREE.Vector3(0, .25 * STONE_S, 0))); }
  function open(s, clock) { if (B.open) return; B.open = true; B.t0 = clock; B.ch = unseenBreaks(s).length ? SEALS.find(x => x.id === unseenBreaks(s)[0]).ch : currentChapter(s); B.flip = null; sfx.bookopen(); }
  function close() { if (!B.open) return; B.open = false; B.t0 = -9; sfx.page(); }
  function flipTo(ch, clock) { if (ch < 0 || ch >= CHAPTERS.length || ch === B.ch || (B.flip && B.flip.t < .6)) return false; B.flip = { from: B.ch, to: ch, t0: clock, swapped: false }; sfx.page(); return true; }

  function sync(s, dt, clock, ctx) {
    camera.updateMatrixWorld(); const g = s.guide; if (!g) return;
    resize(s);
    // lectern: ochre pulse and a hop when a seal has broken and the player has not read it yet
    const unseen = unseenBreaks(s), n = g.broken.length;
    if (B.lastN < 0) { B.lastN = n; B.seq = g.seq; }
    if (n > B.lastN) { B.lastN = n; if (!B.open) { B.kick = clock; sfx.sealbreak(); const sl = SEALS.find(x => x.id === g.last.id); world.floater((sl && sl.clasp ? 'CLASP OPENED · +1 SHARD' : 'SEAL BROKEN · +' + SEAL_DUST + ' DUST'), tmp.copy(LECT_POS).setY(2.3), clock, undefined, true); } }
    if (g.seq !== B.seq) { B.seq = g.seq; if (g.last && g.last.id.startsWith('note:') && !B.open) { B.kick = clock; sfx.hint(); world.floater('MARGIN NOTE · +1 DUST', tmp.copy(LECT_POS).setY(2.3), clock, undefined, true); } }
    const k = clock - B.kick, hop = k >= 0 && k < 1.2 ? Math.sin(k / 1.2 * Math.PI) * Math.exp(-k * .8) : 0;
    lect.position.y = LECT_POS.y + hop * .12; lect.rotation.z = Math.sin(k * 16) * .05 * hop; lect.visible = stone.visible = !!ctx.plain || B.a > .02; // the rim furniture belongs to the settlement view; a visit or the region shows none of it
    if (unseen.length && !B.open && ctx.plain && Math.sin(clock * 1.6) > .97) world.pulseAt(LECT_POS.x, LECT_POS.z, clock, '#C8963E', 1.0, .3);
    // open / close ease
    const target = B.open && ctx.plain ? 1 : 0; if (B.open && !ctx.plain) close();
    const sp = B.open ? 1 / .55 : 1 / .35; B.a = target > B.a ? Math.min(1, B.a + dt * sp) : target < B.a ? Math.max(0, B.a - dt * sp) : B.a;
    book.visible = B.a > .01;
    if (book.visible) {
      const L = B.lay, a = B.a, e = B.open ? easeOutBack(a) : easeInOut(a), ls = lectScreen(), cx = VW() / 2, cy = clamp(VH() * .47, L.H / 2 + 8, VH() - L.H / 2 - 8);
      const fit = Math.min(1, (VH() - 16) / (L.H + 16));
      B.cx = cx; B.cy = cy; B.sc = fit; const sc = fit * (.1 + .9 * e), ex = easeInOut(a);
      const px = ls.x + (cx - ls.x) * ex, py = ls.y + (cy - ls.y) * ex - Math.sin(a * Math.PI) * 24;
      placeScreen(book, px, py, 9); book.scale.multiplyScalar(sc); book.rotateZ((1 - a) * -.25 + (B.open && a < 1 ? Math.sin(a * 9) * .03 * (1 - a) : 0));
      // chapter flip: the page squashes about its spine, the text swaps while it is edge-on
      if (B.flip) { const f = B.flip, u = clamp((clock - f.t0) / .6, 0, 1); if (u >= .5 && !f.swapped) { f.swapped = true; B.ch = f.to; } const sx = Math.abs(Math.cos(u * Math.PI)); paper.scale.x = Math.max(.02, sx); paper.position.x = -L.W / 2 * (1 - paper.scale.x); if (u >= 1) { B.flip = null; paper.scale.x = 1; paper.position.x = 0; } }
      // seal-break page turn: plays once per new break while the book is open
      if (!B.anim && B.open && a > .92 && !B.flip && unseen.length) { const id = unseen[0], it = SEALS.find(x => x.id === id); if (it.ch !== B.ch) flipTo(it.ch, clock); else B.anim = { id, t: 0, c1: false, c2: false }; }
      if (B.anim) { B.anim.t += dt; const an = B.anim; if (!an.c1 && an.t > .45) { an.c1 = true; sfx.sealbreak(); } if (!an.c2 && an.t > .95) { an.c2 = true; sfx.page(); }
        if (an.t > 2.1) { act({ type: 'guideseen', id: an.id }); const it = SEALS.find(x => x.id === an.id); B.anim = null; if (it.clasp && currentChapter(s) !== B.ch) setTimeout(() => { B.pendingFlip = true; }, 350); } }
      if (B.pendingFlip && !B.anim && B.open) { B.pendingFlip = false; flipTo(currentChapter(s), clock); }
      const dirty = B.anim || B.flip || (a > .02); if (dirty) drawBook(s, clock);
    }
    syncChalk(s, clock, ctx, ctx.plain);
    syncPennant(s, clock, dt, ctx.plain && !B.open);
    syncHint(clock);
  }
  function tapBook(px, py, clock) { // returns true when the tap was consumed
    if (!B.open || B.a < .8) return B.open;
    const L = B.lay, x = px - (B.cx - L.W * B.sc / 2), y = py - (B.cy - L.H * B.sc / 2), u = x / B.sc, v = y / B.sc;
    if (u >= 0 && u <= L.W && v >= L.H - 58 && v <= L.H) { if (u < 58) { flipTo(B.ch - 1, clock); return true; } if (u > L.W - 58) { flipTo(B.ch + 1, clock); return true; } }
    close(); return true;
  }
  const rimHit = (px, py) => { if (B.open) return null; const l = lectScreen(), st = stoneScreen(), dl = Math.hypot(l.x - px, l.y - py), ds = Math.hypot(st.x - px, st.y - py); if (dl < 50 && dl <= ds) return 'book'; if (ds < 44) return 'stone'; return null; };
  return { book, brd, LECT_POS, STONE_POS, sync, showHint, open, close, tapBook, rimHit, get isOpen() { return B.open || B.a > .02; }, get opened() { return B.open; }, kickStone: clock => { B.kick = clock; }, hintOn: () => Hn.on, lectScreen, stoneScreen, flipTo, B, chalk };
}
