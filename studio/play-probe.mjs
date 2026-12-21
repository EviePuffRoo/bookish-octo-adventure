// The in-page half of studio/play.mjs, installed before the game's scripts run. Generic: canvas text, rAF, three.js scene.
export function probe({ fast, handles }) {
  const P = window.__probe = { fast };
  const W = () => innerWidth, H = () => innerHeight;

  // ---- sound: every one-shot source that starts, so peak simultaneous voices can be counted (loops are beds, not voices) ----
  let voices = [], sfxN = {};
  const SN = window.AudioScheduledSourceNode && AudioScheduledSourceNode.prototype;
  for (const C of [window.AudioBufferSourceNode, window.OscillatorNode]) if (C) {
    const start = C.prototype.start || SN.start, stop = C.prototype.stop || SN.stop;
    C.prototype.start = function (when = 0, ...rest) {
      const at = performance.now() / 1000 + Math.max(0, when - this.context.currentTime);
      if (!this.loop) { const v = { a: at, b: at + (this.buffer ? this.buffer.duration / (this.playbackRate.value || 1) : 1) }; this.__v = v; voices.push(v); if (voices.length > 20000) voices.splice(0, 10000); }
      return start.call(this, when, ...rest);
    };
    C.prototype.stop = function (when = 0) { if (this.__v) this.__v.b = performance.now() / 1000 + Math.max(0, when - this.context.currentTime); return stop.call(this, when); };
  }
  P.hookSound = async url => { const { sfx } = await import(url); for (const k of Object.keys(sfx)) { const f = sfx[k]; sfx[k] = function (...a) { sfxN[k] = (sfxN[k] || 0) + 1; return f.apply(this, a); }; } };
  function soundStats(from, secs) {
    const ev = []; for (const v of voices) if (v.b > from) ev.push([Math.max(v.a, from), 1], [v.b, -1]);
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let n = 0, peak = 0; for (const [, d] of ev) { n += d; if (n > peak) peak = n; }
    const calls = Object.values(sfxN).reduce((a, b) => a + b, 0), per = x => Math.round(x / secs * 60);
    return { callsPerMin: per(calls), sourcesPerMin: per(voices.filter(v => v.a >= from).length), peakVoices: peak, byName: Object.fromEntries(Object.entries(sfxN).sort((a, b) => b[1] - a[1]).map(([k, c]) => [k, per(c)])) };
  }

  // ---- which canvases hold text, and where on them ----
  const reg = new WeakMap();
  const rec = c => { let r = reg.get(c); if (!r) reg.set(c, r = { items: [], v: 0 }); return r; };
  const proto = CanvasRenderingContext2D.prototype, ft = proto.fillText, fr = proto.fillRect, cr = proto.clearRect;
  proto.fillText = function (txt, x, y, ...rest) {
    const s = String(txt).trim();
    if (s && this.canvas) {
      const m = this.getTransform(), tm = this.measureText(String(txt)), k = Math.hypot(m.a, m.b), size = parseFloat((this.font.match(/([\d.]+)px/) || [0, 0])[1]) * k;
      const xs = [], ys = [];
      for (const [px, py] of [[x - tm.actualBoundingBoxLeft, y - tm.actualBoundingBoxAscent], [x + tm.actualBoundingBoxRight, y - tm.actualBoundingBoxAscent], [x + tm.actualBoundingBoxRight, y + tm.actualBoundingBoxDescent], [x - tm.actualBoundingBoxLeft, y + tm.actualBoundingBoxDescent]]) { xs.push(m.a * px + m.c * py + m.e); ys.push(m.b * px + m.d * py + m.f); }
      const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], r = rec(this.canvas); r.v++;
      // engraved text is drawn two or three times a hair apart: keep one
      const old = r.items.find(i => i.text === s && box[0] < i.box[2] && box[2] > i.box[0] && box[1] < i.box[3] && box[3] > i.box[1]);
      if (!old) r.items.push({ text: s, size, box });
    }
    return ft.call(this, txt, x, y, ...rest);
  };
  const wipes = (c, x, y, w, h) => { const m = c.getTransform(), cv = c.canvas; return w * m.a >= cv.width * .9 && h * m.d >= cv.height * .9; };
  const reset = c => { const r = reg.get(c); if (r) { r.items = []; r.v++; } };
  proto.clearRect = function (x, y, w, h) { if (wipes(this, x, y, w, h)) reset(this.canvas); return cr.call(this, x, y, w, h); };
  proto.fillRect = function (x, y, w, h) { if (typeof this.fillStyle === 'string' && this.fillStyle[0] === '#' && this.globalAlpha === 1 && wipes(this, x, y, w, h)) reset(this.canvas); return fr.call(this, x, y, w, h); };
  for (const k of ['width', 'height']) { const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, k); Object.defineProperty(HTMLCanvasElement.prototype, k, { ...d, set(v) { d.set.call(this, v); reset(this); } }); }
  // the visible plate of a canvas (its non-transparent part), in canvas fractions
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = 48; const tg = tmp.getContext('2d', { willReadFrequently: true });
  function plate(cv, r) {
    if (r.pv === r.v) return r.plate;
    cr.call(tg, 0, 0, 48, 48); tg.drawImage(cv, 0, 0, 48, 48); const d = tg.getImageData(0, 0, 48, 48).data; let x0 = 48, y0 = 48, x1 = -1, y1 = -1;
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (d[(y * 48 + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    r.pv = r.v; return r.plate = x1 < 0 ? null : [x0 / 48, y0 / 48, (x1 + 1) / 48, (y1 + 1) / 48];
  }

  // ---- frame timing: JS time of each game frame, long tasks, timed functions ----
  const raf = window.requestAnimationFrame.bind(window);
  let frameNo = 0, lastT = 0, jsMs = [], gaps = [], longs = [], costs = {}, probeMs = 0;
  window.requestAnimationFrame = cb => raf(t => { const a = performance.now(); if (lastT) gaps.push(a - lastT); lastT = a; probeMs = 0; cb(t); jsMs.push(performance.now() - a - probeMs); frameNo++; for (const c of Object.values(costs)) { c.max = Math.max(c.max, c.cur); c.cur = 0; } if (jsMs.length > 40000) jsMs.splice(0, 20000); });
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) longs.push(e.duration); }).observe({ type: 'longtask', buffered: false }); } catch (e) {}
  P.time = (label, obj, name) => { if (!obj || !obj[name] || obj[name].__timed) return; const f = obj[name]; const w = function (...a) { const s = performance.now(); try { return f.apply(obj, a); } finally { const c = costs[label] || (costs[label] = { sum: 0, cur: 0, max: 0, n: 0 }), d = performance.now() - s; c.sum += d; c.cur += d; c.n++; } }; w.__timed = true; obj[name] = w; };
  P.frames = n => new Promise(ok => { const from = frameNo, go = () => frameNo >= from + n ? ok() : raf(go); go(); });

  // ---- the game's scene ----
  let G = null, THREE = null, H3 = null;
  P.ready = () => {
    if (G) return true;
    let h; try { h = (0, eval)(handles); } catch (e) { return false; }
    if (!h || !h.renderer) return false;
    G = h; const real = G.renderer.render.bind(G.renderer), gl = G.renderer.getContext(), px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    // shadow pass timed on its own; a one-pixel read makes the software renderer finish, so the number is the whole job
    const sm = G.renderer.shadowMap, smr = sm.render; sm.render = (...a) => { const s = performance.now(); smr.apply(sm, a); if (P.timing) { sync(); P.timing.shadow.push(performance.now() - s); } };
    G.renderer.render = (scene, camera) => { if (P.fast) { scene.updateMatrixWorld(); camera.updateMatrixWorld(); } else { const s = performance.now(); real(scene, camera); if (P.timing) { sync(); P.timing.render.push(performance.now() - s); } }
      const p0 = performance.now(); if (P.upload && P.fast) upload(scene, camera, real); sample(); probeMs += performance.now() - p0; };
    import('three').then(m => { THREE = m; });
    return true;
  };

  // ---- while stubbed, hand every new texture and geometry to the GPU as a real frame would, so renderer.info.memory stays honest ----
  const seenTex = new WeakSet(), seenGeo = new WeakSet(); let scratch = null, scratchMat = null;
  function upload(scene, camera, real) {
    if (!THREE) return;
    scratch = scratch || new THREE.Scene(); scratchMat = scratchMat || new THREE.MeshBasicMaterial();
    scene.traverseVisible(o => {
      const m = !Array.isArray(o.material) && o.material; if (m && m.map && m.map.image && !seenTex.has(m.map)) { seenTex.add(m.map); G.renderer.initTexture(m.map); }
      const g = o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.geometry; if (g && !seenGeo.has(g)) { seenGeo.add(g); const x = new THREE.Mesh(g, scratchMat); x.frustumCulled = false; scratch.add(x); }
    });
    if (scratch.children.length) { real(scratch, camera); scratch.clear(); }
  }
  P.objects = () => { let n = 0; G.scene.traverse(() => n++); return n; };

  // ---- labels ----
  const chainVisible = o => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
  function proj(e, x, y, z) { // column-major 4x4 * point, to css px
    const w = e[3] * x + e[7] * y + e[11] * z + e[15]; if (w <= 0) return null;
    return [((e[0] * x + e[4] * y + e[8] * z + e[12]) / w + 1) / 2 * W(), (1 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w) / 2 * H()];
  }
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const bounds = pts => pts.some(p => !p) ? null : [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
  function readLabels() {
    const cam = G.camera, vp = mul(cam.projectionMatrix.elements, cam.matrixWorldInverse.elements), found = [];
    G.scene.traverse(o => {
      if (!(o.isMesh || o.isSprite)) return; const m = o.material; if (!m || Array.isArray(m) || !m.map) return;
      const cv = m.map.image; if (!cv || !cv.getContext) return; const r = reg.get(cv); if (!r || !r.items.length) return;
      if (!m.visible || m.colorWrite === false || (m.transparent && m.opacity < .25) || !chainVisible(o)) return;
      const pl = plate(cv, r); if (!pl) return;
      let toScreen, local;
      if (o.isSprite) {
        const mw = o.matrixWorld.elements, v = cam.matrixWorldInverse.elements, cx = v[0] * mw[12] + v[4] * mw[13] + v[8] * mw[14] + v[12], cy = v[1] * mw[12] + v[5] * mw[13] + v[9] * mw[14] + v[13], cz = v[2] * mw[12] + v[6] * mw[13] + v[10] * mw[14] + v[14];
        const sx = Math.hypot(mw[0], mw[1], mw[2]), sy = Math.hypot(mw[4], mw[5], mw[6]);
        toScreen = (u, w) => proj(cam.projectionMatrix.elements, cx + (u - o.center.x) * sx, cy + ((1 - w) - o.center.y) * sy, cz);
      } else {
        const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (b.max.z - b.min.z > .02) return; // only flat text faces
        const mvp = mul(vp, o.matrixWorld.elements);
        local = (u, w) => [b.min.x + u * (b.max.x - b.min.x), b.max.y - w * (b.max.y - b.min.y), b.max.z];
        toScreen = (u, w) => proj(mvp, ...local(u, w));
      }
      const quad = ([u0, v0, u1, v1]) => bounds([toScreen(u0, v0), toScreen(u1, v0), toScreen(u1, v1), toScreen(u0, v1)]);
      const P0 = toScreen(.5, 0), P1 = toScreen(.5, 1), rect = quad(pl); if (!rect || !P0 || !P1) return;
      const perPx = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) / cv.height;
      const texts = r.items.map(i => { const uv = [i.box[0] / cv.width, i.box[1] / cv.height, i.box[2] / cv.width, i.box[3] / cv.height]; return { t: i.text, rect: quad(uv), px: i.size * perPx, uv }; }).filter(t => t.rect && t.rect[3] - t.rect[1] > 2);
      if (!texts.length || rect[2] < 0 || rect[0] > W() || rect[3] < 0 || rect[1] > H()) return;
      const p = o.matrixWorld.elements, cp = cam.matrixWorld.elements;
      found.push({ o, key: [...new Set(texts.map(t => t.t))].join(' | ').slice(0, 90), rect, texts, toScreen, local, sprite: !!o.isSprite, over: m.depthTest === false, order: o.renderOrder, dist: Math.hypot(p[12] - cp[12], p[13] - cp[13], p[14] - cp[14]), wx: p[12], wy: p[13], wz: p[14] });
    });
    return found;
  }
  const area = r => Math.max(0, r[2] - r[0]) * Math.max(0, r[3] - r[1]);
  const inter = (a, b) => area([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]);
  // is A drawn over B?
  const above = (a, b) => a.over !== b.over ? a.over : a.over ? (a.order !== b.order ? a.order > b.order : a.dist < b.dist) : a.dist < b.dist;

  // ---- a watching session ----
  let S = null;
  P.begin = (view, opts) => {
    S = { view, opts, t: performance.now(), n: 0, lastLab: 0, over: new Map(), clip: new Map(), size: new Map(), labSamples: 0, seen: new Map(), cam: [], objIds: new WeakMap() };
    jsMs = []; longs = []; for (const c of Object.values(costs)) { c.sum = c.cur = c.max = c.n = 0; } sfxN = {};
  };
  function sample() {
    if (!S || !G) return;
    const now = (performance.now() - S.t) / 1000; S.n++;
    if (S.opts.camera) S.cam.push([now, [...mul(G.camera.projectionMatrix.elements, G.camera.matrixWorldInverse.elements)], G.camera.position.toArray()]);
    if (!S.opts.labels) return;
    const every = now - S.lastLab >= .2; if (!every && !S.opts.repeats) return;
    const list = readLabels();
    if (S.opts.repeats) { // every frame: when each message (by text and place) comes and goes
      const nowKeys = new Set();
      for (const l of list) {
        const text = l.key.replace(/\d+/g, '#'); let e = null;
        const id = S.objIds.get(l.o);
        if (id && id.text === text) e = id.e; else { const place = [l.wx, l.wz].map(v => Math.round(v / 2) * 2).join(','); const k = text + ' @' + place; e = S.seen.get(k); if (!e) S.seen.set(k, e = { text: l.key, place, eps: [] }); S.objIds.set(l.o, { text, e }); }
        // the same message re-made (a new object) or popping in again from nothing reads as a flash
        const h = l.rect[3] - l.rect[1];
        if (!nowKeys.has(e)) { if (e.obj && e.obj !== l.o) e.swaps = (e.swaps || 0) + 1; if (e.h && h < e.h * .5) e.pops = (e.pops || 0) + 1; e.obj = l.o; e.h = h; }
        nowKeys.add(e);
      }
      for (const e of S.seen.values()) {
        const last = e.eps[e.eps.length - 1];
        if (nowKeys.has(e)) { if (!last || last.end !== undefined) e.eps.push({ start: now, startN: S.n }); } else if (last && last.end === undefined) { last.end = now; last.endN = S.n; }
      }
    }
    if (!every) return;
    S.lastLab = now; S.labSamples++;
    const over = new Set();
    for (const a of list) {
      for (const t of a.texts) { const c = S.size.get(t.t + '|' + a.key); if (!c || t.px > c.px) S.size.set(t.t + '|' + a.key, { px: t.px, text: t.t }); }
      let cut = 0, edge = '';
      for (const t of a.texts) { const r = t.rect, inR = inter(r, [0, 0, W(), H()]), c = 1 - inR / (area(r) || 1); const px = Math.max(-r[0], r[2] - W(), -r[1], r[3] - H()); if (inR > 0 && px >= 4 && c > cut) { cut = c; edge = r[0] < 0 ? 'left' : r[2] > W() ? 'right' : r[1] < 0 ? 'top' : 'bottom'; } }
      if (cut >= .08) { const c = S.clip.get(a.key) || { text: a.key, cut: 0, edge, n: 0 }; c.n++; if (cut > c.cut) { c.cut = cut; c.edge = edge; } S.clip.set(a.key, c); }
      for (const b of list) {
        if (a === b || !above(a, b) || area(a.rect) > W() * H() * .3) continue; // a full page (book, ledger) covering things is meant
        if (a.key === b.key && Math.hypot(a.wx - b.wx, a.wy - b.wy, a.wz - b.wz) < .05) continue;
        let cov = 0; for (const t of b.texts) { const ar = area(t.rect); if (ar > 30) { const f = inter(a.rect, t.rect) / ar; if (inter(a.rect, t.rect) > 30 && f > cov) cov = f; } }
        if (cov >= .15) { const k = a.key + ' > ' + b.key; if (over.has(k)) continue; over.add(k); const c = S.over.get(k) || { front: a.key, back: b.key, cover: 0, n: 0, transient: a.sprite }; c.n++; c.cover = Math.max(c.cover, cov); S.over.set(k, c); }
      }
    }
  }
  const r2 = v => Math.round(v * 100) / 100;
  const quant = (a, q) => a.length ? r2(a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))]) : 0;
  function camStats(cam) {
    if (cam.length < 3) return null;
    // follow two ground points (under the screen centre and lower third at the start) from frame to frame
    const m0 = cam[0][1], pts = [];
    const inv = new THREE.Matrix4().fromArray(m0).invert();
    for (const ny of [0, -.5]) { const a = new THREE.Vector3(0, ny, -1).applyMatrix4(inv), b = new THREE.Vector3(0, ny, 1).applyMatrix4(inv), d = b.sub(a); const k = d.y ? (.3 - a.y) / d.y : 0; pts.push(a.addScaledVector(d, k)); }
    const scr = cam.map(([, m]) => pts.map(p => proj(m, p.x, p.y, p.z) || [0, 0]));
    let rev = 0, moving = 0, max = 0, prev = null;
    for (let i = 1; i < scr.length; i++) {
      const d = [scr[i][0][0] - scr[i - 1][0][0], scr[i][0][1] - scr[i - 1][0][1]], len = Math.hypot(...d);
      const step = Math.max(len, Math.hypot(scr[i][1][0] - scr[i - 1][1][0], scr[i][1][1] - scr[i - 1][1][1]));
      if (step > .25) moving++; max = Math.max(max, step);
      if (len > .3) { if (prev && d[0] * prev[0] + d[1] * prev[1] < 0) rev++; prev = d; }
    }
    const secs = cam[cam.length - 1][0] - cam[0][0], dist = i => Math.hypot(...cam[i][2]);
    return { frames: cam.length, secs: r2(secs), revPerSec: r2(rev / (secs || 1)), reversals: rev, movingPct: Math.round(moving / (cam.length - 1) * 100), maxStepPx: r2(max), zoom: r2(dist(0)) + '->' + r2(dist(cam.length - 1)) };
  }
  P.end = () => {
    const s = S; S = null;
    const secs = (performance.now() - s.t) / 1000, n = s.labSamples || 1;
    const out = { frames: s.n };
    out.labels = { overlaps: [...s.over.values()].map(o => ({ ...o, cover: r2(o.cover), share: r2(o.n / n) })), clipped: [...s.clip.values()].map(c => ({ ...c, cut: r2(c.cut), share: r2(c.n / n) })), small: [...s.size.values()].filter(t => t.px < 15.9).map(t => ({ text: t.text, px: Math.round(t.px * 10) / 10 })), samples: s.labSamples };
    if (s.opts.camera) out.cam = camStats(s.cam);
    if (s.opts.repeats) {
      out.flashing = []; out.repeats = [];
      for (const e of s.seen.values()) {
        let blinks = 0, minGap = 9;
        for (let i = 1; i < e.eps.length; i++) { const gap = e.eps[i].start - e.eps[i - 1].end; if (gap < 3) { blinks++; minGap = Math.min(minGap, gap); } }
        const swaps = e.swaps || 0, pops = e.pops || 0;
        if (blinks || pops >= 2) out.flashing.push({ text: e.text, place: e.place, blinks, pops, swaps, perMin: r2(Math.max(blinks, pops) / secs * 60), minGap: r2(minGap), episodes: e.eps.length });
        const born = e.eps.filter(x => x.start > .3).length; // already on screen when the watch began does not count
        if (born >= 2) out.repeats.push({ text: e.text, place: e.place, count: born, secs: Math.round(secs), perMin: r2(born / secs * 60) });
      }
    }
    {
      const sorted = jsMs.slice();
      out.js = { p50: quant(sorted, .5), p95: quant(sorted, .95), max: quant(sorted, 1), over33: sorted.filter(v => v > 33).length, frames: sorted.length };
      out.costs = Object.fromEntries(Object.entries(costs).map(([k, c]) => [k, { perFrame: r2(c.sum / (sorted.length || 1)), max: r2(c.max), callsPerMin: Math.round(c.n / secs * 60) }]));
      out.sound = soundStats(s.t / 1000, secs);
      out.memory = { ...G.renderer.info.memory };
      out.longTasks = { n: longs.length, max: Math.round(Math.max(0, ...longs)) };
    }
    return out;
  };

  // ---- text behind models, and text sharing its surface with something else ----
  P.occlusion = () => {
    const list = readLabels(), cam = G.camera, ray = new THREE.Raycaster(), v = new THREE.Vector3(), from = new THREE.Vector3(); ray.layers.enableAll(); cam.getWorldPosition(from);
    const solid = [];
    G.scene.traverse(o => { if (!o.isMesh || o.userData.merged || !chainVisible(o)) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || !m.visible || m.colorWrite === false || (m.transparent && m.opacity < .6) || m.depthTest === false) return; solid.push(o); });
    const kin = (a, b) => { for (let o = a; o; o = o.parent) if (o === b) return true; return false; };
    const name = o => { let p = o; const bits = []; for (let i = 0; i < 4 && p; i++, p = p.parent) if (p.name) bits.push(p.name); const mw = o.matrixWorld.elements; return `${o.isInstancedMesh ? 'instanced ' : o.isSkinnedMesh ? 'character ' : ''}${bits[0] || (o.material && o.material.name) || o.geometry.type.replace('Geometry', '')} near (${mw[12].toFixed(1)},${mw[14].toFixed(1)})`; };
    const hidden = [], coplanar = [], samples = new Map();
    for (const l of list) {
      if (l.over || l.sprite) continue;
      let tot = 0, bad = 0, by = '', co = null;
      for (const t of l.texts) for (const fu of [.08, .3, .5, .7, .92]) {
        const u = t.uv[0] + (t.uv[2] - t.uv[0]) * fu, w = (t.uv[1] + t.uv[3]) / 2, s = l.toScreen(u, w); if (!s || s[0] < 0 || s[0] > W() || s[1] < 0 || s[1] > H()) continue;
        v.set(...l.local(u, w)).applyMatrix4(l.o.matrixWorld); const d = v.distanceTo(from); ray.set(from, v.clone().sub(from).normalize()); ray.far = d + .02; tot++;
        const hits = ray.intersectObjects(solid, false).filter(h => !kin(h.object, l.o));
        const front = hits.find(h => h.distance < d - .02);
        if (front) { bad++; by = name(front.object); }
        const same = hits.find(h => Math.abs(h.distance - d) < .006 && !l.o.material.polygonOffset && !(h.object.material && h.object.material.polygonOffset));
        if (same) co = { gap: r2(Math.abs(same.distance - d)), with: name(same.object) };
      }
      if (tot && bad / tot >= .2) hidden.push({ text: l.key, hidden: r2(bad / tot), by });
      if (co) coplanar.push({ text: l.key, ...co });
    }
    return { hidden, coplanar };
  };

  P.hitAfter = async n => { for (let i = 0; i < 6; i++) { const h = window.__game.lastHit; if (h.n > n) return h.id; await P.frames(1); } return 'ignored'; };
  let kept = null;
  const rigs = () => [window.__game.cam, window.__game.rcam].filter(Boolean);
  P.keepCam = () => { kept = rigs().map(r => ({ ...r })); };
  P.restoreCam = () => { if (kept) rigs().forEach((r, i) => Object.assign(r, kept[i])); };
  P.memory = () => ({ ...G.renderer.info.memory });
  P.breakdown = async n => { // real rendering: as shipped, then with the shadow pass held, then at pixel ratio 1
    const r = G.renderer, run = async () => { await P.frames(1); P.timing = { render: [], shadow: [] }; gaps = []; lastT = 0; jsMs = []; await P.frames(n + 1); const t = P.timing; P.timing = null;
      return { frame: Math.round(quant(gaps.slice(1), .5)), render: Math.round(quant(t.render, .5)), shadow: Math.round(quant(t.shadow, .5)), calls: r.info.render.calls, tris: Math.round(r.info.render.triangles / 1000) }; };
    const pr = r.getPixelRatio(), lights = []; G.scene.traverse(o => { if (o.isLight && o.castShadow) lights.push(o.shadow.mapSize.x + 'x' + o.shadow.mapSize.y); });
    const out = { devicePixelRatio, pixelRatio: pr, buffer: r.domElement.width + 'x' + r.domElement.height, shadowMaps: lights };
    out.asShipped = await run();
    const sr = r.shadowMap.render; r.shadowMap.render = () => {}; out.noShadowPass = await run(); r.shadowMap.render = sr;
    r.setPixelRatio(1); out.pixelRatio1 = await run(); r.setPixelRatio(pr);
    return out;
  };
  P.labelsNow = () => readLabels().map(l => ({ key: l.key, rect: l.rect }));
  P.perf = async n => {
    await P.frames(1); gaps = []; lastT = 0; await P.frames(n + 1); const i = G.renderer.info.render, g = gaps.slice(1);
    return { calls: i.calls, tris: Math.round(i.triangles / 1000), frames: g.length, p50: Math.round(quant(g, .5)), p95: Math.round(quant(g, .95)), max: Math.round(quant(g, 1)) };
  };
  // detector self-test: put known faults in front of the camera, expect each detector to report them
  P.fault = () => {
    const cam = G.camera, faults = new THREE.Group(); G.scene.add(faults);
    const make = (txt, font, x, y, d, scale) => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#000000'; g.font = font + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 32);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
      const k = 2 * d * Math.tan(cam.fov * Math.PI / 360) / H(); m.position.set((x - W() / 2) * k, -(y - H() / 2) * k, -d).applyMatrix4(cam.matrixWorld); m.quaternion.copy(cam.quaternion); m.scale.setScalar(scale * k / 4); faults.add(m); return m; };
    make('SELFTEST UNDER', 40, 200, 450, 6, 200); make('SELFTEST OVER', 40, 230, 455, 5, 200);
    make('SELFTEST TINY', 40, 200, 250, 5, 60); make('SELFTEST CUT', 40, 400, 600, 5, 200);
    const blink = make('SELFTEST BLINK', 40, 200, 700, 5, 200);
    let i = 0; const iv = setInterval(() => { blink.visible = !blink.visible; if (++i > 40) clearInterval(iv); }, 120);
    P.unfault = () => { clearInterval(iv); G.scene.remove(faults); };
  };
}
