// Expedition play-through scenario for studio/play.mjs. Actions under test are real touches; __game is read for state and
// positions. "Jumps" write state only to reach a later part of the game (stock, the flood, a salt caravan).
import { save as midSave, key } from './midgame.mjs';
import { deserialize, serialize, step as apply, canBuild } from '../src/state.js';

export const sound = './src/sound.js';
export const groups = [['busy'], ['fresh', 'chapter1', 'tap-settlement'], ['visit', 'region', 'overlay'], ['mid-settlement', 'active-settlement', 'sea', 'board']];
export const alone = [['perf'], ['growth']]; // timed one at a time, with the machine to themselves
export const handles = '({ scene: window.__game.world.scene, camera: window.__game.camera, renderer: window.__game.world.renderer })';
// frame-time parts, timed in the page
export const instrument = `(() => { const g = window.__game, P = window.__probe;
  P.time('world.sync', g.world, 'sync'); P.time('region.sync', g.region, 'sync'); P.time('hall.sync', g.hall, 'sync'); P.time('guide.sync', g.guideV, 'sync'); P.time('under.sync', g.under, 'sync');
  P.time('card rebuild: pegs', g.world, 'showPegs'); P.time('card rebuild: cargo', g.world, 'showCargo'); g.mergers.forEach(m => P.time('mesh merger', m, 'update'));
  P.time('state clone: stringify', JSON, 'stringify'); P.time('state clone: parse', JSON, 'parse'); })()`;

// the mid-game save as an old save would arrive: no guide block, so met seals are already broken, and no dev start view
function mid() { const s = deserialize(midSave()); delete s.startView; delete s.guide; s.version = 28; return serialize(s); }

// the state on the human's phone: home settlement, Hall III, every hand at work, several buildings, stock still climbing
function busy() {
  let s = deserialize(mid()); const full = () => { s.stock = { ...s.stock, grain: 200, timber: 200, stone: 200 }; };
  for (const kind of ['farm', 'lumber', 'quarry', 'house', 'farm', 'house']) { full(); const h = s.hexes.find(h => canBuild(s, h.q, h.r, kind)); if (h) s = apply(s, { type: 'build', q: h.q, r: h.r, kind }); }
  for (let t = 0; t < 60; t += .25) s = apply(s, { type: 'tick', dt: .25 });
  const spots = s.hexes.filter(h => ['meadow', 'forest', 'rock'].includes(h.terrain) && !h.building && (h.q || h.r));
  const taken = h => s.villagers.some(o => o.target && o.target.q === h.q && o.target.r === h.r);
  for (let i = 0; i < s.villagers.length; i++) for (let k = 0; k < spots.length && !s.villagers[i].target; k++) { const h = spots[(i * 5 + k) % spots.length]; if (!taken(h)) s = apply(s, { type: 'assign', id: i, q: h.q, r: h.r }); }
  s.stock = { ...s.stock, grain: 60, timber: 50, stone: 60 };
  s.folded = false; s.blueprints = 0; delete s.guide; s.version = 28; s = deserialize(serialize(s)); // not folded yet, as on the phone: the pennant says FOLD IT
  s.guide.hints = Object.fromEntries(['hex', 'villager', 'pegs', 'hall', 'culture', 'charter', 'refinery', 'waystation', 'seal', 'ledger', 'bell', 'sundial', 'rack', 'vitrine', 'drawer', 'mound', 'stance', 'stack', 'book'].map(k => [k, 1]));
  return serialize(s);
}

// every tappable of the current view, projected to css px. Ids match the names main.js gives its hits.
async function targets(view) {
  const g = window.__game, s = g.state, T = [], V = g.camera.position.constructor;
  const scr = v => { const p = v.clone().project(g.camera); return { x: (p.x + 1) / 2 * g.VW(), y: (1 - p.y) / 2 * g.VH(), z: p.z }; };
  const add = (id, v) => { if (!v) return; const p = scr(v); if (p.z < 1) T.push({ id, x: p.x, y: p.y }); };
  const wp = o => o.getWorldPosition(new V());
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const find = f => { const a = []; g.world.scene.traverse(o => { if (f(o)) a.push(o); }); return a; };
  const w = g.world, hex = (q, r, y = .3) => { const p = w.hexPos(q, r); return new V(p.x, y, p.z); };
  if (view === 'settlement') {
    for (const [id, p] of [['rim:ledger', g.pts.LEDGER_POS], ['rim:bell', g.pts.BELL_POS], ['rim:sundial', g.pts.SUNDIAL_POS], ['rim:vitrine', w.VTAB_POS], ['seal:fold', w.SEAL2_POS]]) add(id, new V(p.x, p.y === undefined ? .3 : p.y, p.z));
    if (s.folded) add('rim:rack', new V(g.pts.RACK_POS.x, g.pts.RACK_POS.y || .3, g.pts.RACK_POS.z));
    for (const [id, fn] of [['rim:book', 'lectScreen'], ['rim:stone', 'stoneScreen']]) { const p = g.guideV[fn](); T.push({ id, x: p.x, y: p.y }); }
    for (const c of w.cultureMeshes) add('culture:' + c.userData.culture, wp(c));
    for (const p of w.panelMeshes) if (shown(p)) add('panel:' + p.userData.kind, wp(p));
    add('waystation', wp(w.wsHit)); add('refinery', w.sitePosV().clone());
    w.vill.forEach((v, i) => { if (v.visible) add('villager:' + i, v.position.clone().add(new V(0, .45, 0))); });
    // empty hexes with nobody standing on them: whoever taps one means the hex
    const free = (q, r) => { const p = w.hexPos(q, r); return !w.pegs.children.length && !w.vill.some(v => Math.hypot(v.position.x - p.x, v.position.z - p.z) < .9); };
    for (const h of s.hexes) if (!h.building && !h.site && !h.mound && (h.q || h.r) && free(h.q, h.r)) add('hex:' + h.q + ',' + h.r, hex(h.q, h.r));
  } else if (view === 'empty-hexes') {
    for (const h of s.hexes) if (!h.building && !h.site && !h.mound && (h.q || h.r)) add('hex:' + h.q + ',' + h.r, hex(h.q, h.r));
  } else if (view === 'pegs') {
    for (const p of w.pegs.children) add('peg:' + p.userData.peg.kind, wp(p.userData.hit));
  } else if (view === 'visit') {
    add('visit:home', wp(w.arrowHit));
    for (const c of w.cargoG.children) add('stack:' + c.userData.opt.cargo, c.position.clone().add(new V(0, .3, 0)));
    if (s.folded) for (const o of w.stoneHits()) if (shown(o)) { const p = wp(o), C = w.CULT[g.visitNow]; if (C && Math.hypot(p.x - C.x, p.z - C.z) < 4) add('stone:' + g.visitNow, p); }
    for (const c of w.cultureMeshes) if (c.userData.culture === g.visitNow) add('culture:' + g.visitNow, wp(c));
  } else if (view === 'ledger') {
    const { PAGE } = await import('./src/world.js'), face = w.page, par = face.geometry.parameters;
    for (const [n, [x, y, bw, bh]] of Object.entries(PAGE.buttons)) add('ledger:' + n, face.localToWorld(new V(((x + bw / 2) / PAGE.w - .5) * par.width, (.5 - (y + bh / 2) / PAGE.h) * par.height, 0)));
  } else if (view === 'vitrine') {
    const { RELICS } = await import('./src/state.js');
    for (const r of RELICS) add('vit:slot:' + r.id, g.vit.slotWorld(r.id));
    add('vit:wear', g.vit.wearWorld()); add('vit:urn', g.vit.urnWorld()); add('vit:close', g.vit.closeWorld());
  } else if (view === 'region' || view === 'sea') {
    for (const t of s.region.tiles) if (t.q || t.r) add('tile:' + t.q + ',' + t.r, g.region.tileWorld(t));
    add('region:home', g.region.homeHit.getWorldPosition(new V()));
    for (const o of g.region.yard.hits) if (shown(o.parent)) { const d = o.userData.yard; add('yard:' + d.k + (d.k === 'sack' ? ':' + d.i : ''), wp(o)); }
    if (g.hall.cue.visible) add('region:hall', g.hall.cueCenter.clone());
    if (g.region.offer.visible && s.salt && s.salt.offer) add('region:offer', wp(g.region.offer));
    if (s.sea && s.sea.on) {
      for (const o of g.region.sea.quayWorld()) add('quay:' + o.tl.q + ',' + o.tl.r, o.v.clone());
      if (s.sea.isles) for (const o of g.region.sea.isleWorld()) add('isle:' + o.id, o.v.clone());
      for (const o of g.region.sea.fishWorld(s)) add('fish:' + o.i, o.v.clone());
    }
  } else if (view === 'board') {
    for (const o of find(o => o.userData.k === 'march' || o.userData.k === 'auto')) if (shown(o.parent)) add('board:' + o.userData.k, wp(o));
    for (const q of s.command.squads) for (const o of find(o => o.isMesh && o.userData.id === q.id)) if (shown(o.parent)) add('squad:' + q.id, wp(o));
  } else if (view === 'hall') {
    for (const o of g.hall.hitsOf()) if (shown(o)) { const d = o.userData.hall, p = wp(o), q = scr(p); if (q.x > 0 && q.x < innerWidth && q.y > 0 && q.y < innerHeight) add('hall:' + d.k + (d.i != null ? ':' + d.i : ''), p); }
    add('hall:home', wp(w.arrowHit));
  }
  return T;
}
// meshes removed from the scene (old build cards) that the mesh mergers still hold or still draw
function held() {
  const g = window.__game; let cands = 0, detached = 0, drawn = 0, verts = 0;
  const gone = o => { while (o.parent) o = o.parent; return o !== g.world.scene; };
  for (const m of g.mergers) { for (const o of m.cands.keys()) { cands++; if (gone(o)) detached++; } for (const gr of m.groups.values()) { verts += gr.mesh.geometry.attributes.position.count; for (const o of gr.members) if (gone(o)) drawn++; } }
  return { mergerWatches: cands, removedStillWatched: detached, removedStillDrawn: drawn, mergedVerts: verts };
}
const tg = view => `(${targets.toString()})(${JSON.stringify(view)})`;

// names and screen boxes of props/markers, and of the things they must not cover
async function boxes() {
  const g = window.__game, s = g.state, w = g.world, V = g.camera.position.constructor, { CHAPTERS } = await import('./src/guidance.js');
  const scr = (x, y, z) => { const p = new V(x, y, z).project(g.camera); return [(p.x + 1) / 2 * g.VW(), (1 - p.y) / 2 * g.VH()]; };
  const box = pts => [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
  const disc = (x, z, r, h = .2) => box([[-r, 0], [r, 0], [0, -r], [0, r]].flatMap(([dx, dz]) => [scr(x + dx, .3, z + dz), scr(x + dx * .7, .3 + h, z + dz * .7)]));
  const pens = CHAPTERS.flatMap(c => c.items.map(i => i.pen)), over = [], under = [];
  for (const l of window.__probe.labelsNow()) if (pens.some(p => l.key.includes(p))) over.push({ name: 'goal pennant "' + l.key.slice(0, 24) + '"', rect: l.rect });
  const sp = g.guideV.STONE_POS; over.push({ name: '? stone', rect: disc(sp.x, sp.z, .7, 1.2) });
  const ch = g.guideV.chalk.mesh;
  if (ch && ch.visible) { if (!ch.geometry.boundingBox) ch.geometry.computeBoundingBox(); const b = ch.geometry.boundingBox; ch.updateMatrixWorld(); over.push({ name: 'chalk ring and arrow', rect: box([[b.min.x, b.min.y, b.min.z], [b.max.x, b.max.y, b.max.z], [b.min.x, b.min.y, b.max.z], [b.max.x, b.min.y, b.min.z]].map(c => { const v = new V(...c).applyMatrix4(ch.matrixWorld); return scr(v.x, v.y, v.z); })) }); }
  for (const h of s.hexes) if (h.building) { const p = w.hexPos(h.q, h.r); under.push({ name: h.building + ' building', rect: disc(p.x, p.z, .6, .9) }); }
  const rf = w.sitePosV(); under.push({ name: 'refinery', rect: disc(rf.x, rf.z, .8, 1.4) });
  for (const h of s.hexes) if (!h.building && s.villagers.some(v => v.target && v.target.q === h.q && v.target.r === h.r)) { const p = w.hexPos(h.q, h.r); under.push({ name: 'a working hand\'s hex ' + h.q + ',' + h.r, rect: disc(p.x, p.z, .6, .5) }); }
  under.push({ name: 'fold seal', rect: disc(w.SEAL2_POS.x, w.SEAL2_POS.z, .7) }, { name: 'sundial', rect: disc(g.pts.SUNDIAL_POS.x, g.pts.SUNDIAL_POS.z, .6) });
  return { over, under };
}

// the controls tap() finds by screen distance, in the order it tests them: where two circles overlap the earlier one wins
async function circles() {
  const g = window.__game, w = g.world, V = g.camera.position.constructor;
  const at = p => { const v = new V(p.x, p.y === undefined ? .3 : p.y, p.z).project(g.camera); return { x: (v.x + 1) / 2 * g.VW(), y: (1 - v.y) / 2 * g.VH() }; };
  const L = g.guideV.lectScreen(), S = g.guideV.stoneScreen();
  const list = [['book', L, 50], ['? stone', S, 44], ...(g.state.folded ? [['scroll rack', at(g.pts.RACK_POS), 56]] : []), ['ledger', at(g.pts.LEDGER_POS), 50], ['bell', at(g.pts.BELL_POS), 50], ['sundial', at(g.pts.SUNDIAL_POS), 50], ['strata drawer', at(g.under.TAB), 52], ['vitrine', at(w.VTAB_POS), 60], ['seal', at(w.SEAL_POS), 50], ['seal', at(w.SEAL2_POS), 50], ['refinery', at(w.sitePosV()), 54]];
  const out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const [a, A, ra] = list[i], [b, B, rb] = list[j], d = Math.hypot(A.x - B.x, A.y - B.y); if (a === b || d >= ra + rb) continue;
    // pairs that tap() settles by which is nearer: book/stone, rack/ledger, sundial/seal
    const near = (a === 'book' && b === '? stone') || (a === 'scroll rack' && b === 'ledger') || (a === 'sundial' && b === 'seal');
    let tot = 0, lost = 0; for (let x = -rb; x <= rb; x += 2) for (let y = -rb; y <= rb; y += 2) { if (x * x + y * y > rb * rb) continue; tot++; const da = Math.hypot(B.x + x - A.x, B.y + y - A.y); if (da < ra && (!near || da <= Math.hypot(x, y))) lost++; }
    if (lost) out.push({ winner: a, loser: b, r: rb, apart: Math.round(d), stolenPct: Math.round(lost / tot * 100), centre: d < ra && !near });
  }
  return out;
}

export default async function (T) {
  const { ev, until, sleep, tap, drag, shot, labels, watch, motion, tapGrid, check, step, note } = T;
  const list = view => ev(tg(view));
  // a real tap on the named tappable of a view; returns what the game says it hit
  const reveal = async (view, id) => {
    let t = (await list(view)).find(q => q.id === id);
    for (let i = 0; i < 4 && t && (t.y < 40 || t.y > T.H - 40); i++) { const d = Math.max(-T.H * .45, Math.min(T.H * .45, T.H * .4 - t.y)); await drag({ x: T.W * .5, y: T.H / 2 - d / 2 }, { x: T.W * .5, y: T.H / 2 + d / 2 }, { ms: 400 }); await settle(.4); t = (await list(view)).find(q => q.id === id); }
    return t;
  };
  const press = async (view, id, opts = { wobble: 3 }) => {
    const t = await reveal(view, id); if (!t) { note(`play: no tappable ${id} in ${view}`); return null; }
    const n = await ev(() => window.__game.lastHit.n); await tap(t.x, t.y, opts); return ev(n => window.__probe.hitAfter(n), n);
  };
  const ready = () => until(() => window.__game.clock > 7);
  const settle = s => sleep(s * 1000);
  const openWith = async (save, hash) => { await T.open({ storage: [key, save], hash }); await ready(); await settle(1); };
  // one harmless tap on bare sand first, so the audio context exists and idle sound is really played
  const openMid = hash => openWith(mid(), hash), openBusy = async () => { await openWith(busy()); await tap(8, T.H * .42, { wobble: 0 }); await settle(.5); };
  const grid = (view, name, opts) => tapGrid(name || view, tg(view), opts);
  // open a culture visit the way a player must: pan until the village shows, tap it, wait for the glide
  const visit = async id => { const got = await press('settlement', 'culture:' + id); const ok = await until(i => window.__game.visitNow === i, id, 8000); if (!ok) note(`could not open the ${id} visit: the tap hit ${got}`); await settle(1.8); return ok; };
  const onScreen = t => t.x > 5 && t.x < T.W - 5 && t.y > 5 && t.y < T.H - 5;
  const pickOne = l => l[Math.floor(T.rnd() * l.length)];
  // a mid-screen hex that brings up build cards
  const cardsUp = async () => {
    for (const h of (await list('empty-hexes')).filter(t => t.y > T.H * .3 && t.y < T.H * .75)) { await tap(h.x, h.y, { wobble: 0 }); await settle(.6); if ((await list('pegs')).length > 1) return h; }
    note('no hex brought up two or more build cards'); return null;
  };

  await step('fresh', async () => {
    await T.open(); await until(() => window.__game.clock > 2.5); await motion('intro crane (scripted)', () => sleep(2500));
    await until(() => window.__game.guideV.B.a >= .999, null, 30000);
    await labels('fresh book open', 1200, { occlude: false }); await shot('01-fresh-book');
    await tap(T.W / 2, T.H - 60); await until(() => window.__game.guideV.B.a <= .001); await settle(1);
    await labels('fresh settlement'); await shot('02-fresh-settlement');
    // detector self-test on known faults
    await ev(() => window.__probe.fault()); await ev(() => window.__probe.begin('selftest', { labels: true, repeats: true, camera: true })); await settle(3);
    const r = await ev(() => window.__probe.end()), o = await ev(() => window.__probe.occlusion()); await ev(() => window.__probe.unfault());
    const has = (a, f) => (a || []).some(f);
    check('overlap', has(r.labels.overlaps, x => x.front.includes('SELFTEST OVER') && x.back.includes('SELFTEST UNDER')), 'planted pair');
    check('small text', has(r.labels.small, x => x.text === 'SELFTEST TINY'), 'planted 9px label');
    check('clipping', has(r.labels.clipped, x => x.text === 'SELFTEST CUT'), 'planted edge label');
    check('flashing', has(r.flashing, x => x.text === 'SELFTEST BLINK' && x.blinks >= 5), 'planted blinking label');
    check('occlusion', has(o.hidden, x => x.text === 'SELFTEST UNDER'), 'planted cover');
    check('no false blink', !has(r.flashing, x => x.text.startsWith('SELFTEST') && x.text !== 'SELFTEST BLINK'), 'steady labels');
    check('idle camera still', r.cam && r.cam.reversals === 0, JSON.stringify(r.cam));
  });

  // chapter I by touch from the fresh save
  await step('chapter1', async () => {
    await T.open(); await ready(); await until(() => window.__game.guideV.B.a >= .999, null, 30000); await tap(T.W / 2, T.H - 60); await until(() => window.__game.guideV.B.a <= .001); await settle(1);
    await watch('fresh play: chapter I', 0, { play: async () => {
      const hexes = await list('settlement'), h = hexes.filter(t => t.id.startsWith('hex:') && onScreen(t));
      const meadow = await ev(ids => ids.find(id => { const [q, r] = id.slice(4).split(',').map(Number); return window.__game.state.hexes.find(h => h.q === q && h.r === r).terrain === 'meadow'; }), h.map(t => t.id));
      const others = h.map(t => t.id).filter(id => id !== meadow);
      for (let i = 0; i < 3; i++) { // one hand to a hex
        const hx = i ? others[i * 3] : meadow; const g0 = await press('empty-hexes', hx); await settle(.8); const got = await press('settlement', 'villager:' + i); if (got !== 'villager:' + i || g0 !== hx) note(`play: aimed ${hx} then villager:${i}, got ${g0} then ${got}`); await settle(1.2); }
      await shot('03-chapter1-hands'); await settle(2);
      await ev(() => { const s = window.__game.state; s.stock.grain = 60; s.stock.timber = 60; s.stock.stone = 60; }); // jump: skip the gathering wait
      const c = await ev(() => { const g = window.__game, V = g.camera.position.constructor, p = new V(0, .3, 0).project(g.camera); return { x: (p.x + 1) / 2 * g.VW(), y: (1 - p.y) / 2 * g.VH() }; });
      // hands stand around the Hall: try points across its hex until the upgrade peg shows
      let tries = 0; const got = [];
      for (const [dx, dy] of [[0, 0], [0, -14], [-18, 6], [18, 6], [0, 18]]) { if ((await list('pegs')).some(p => p.id === 'peg:upgrade')) break; const n0 = await ev(() => window.__game.lastHit.n); await tap(c.x + dx, c.y + dy); await settle(.8); got.push(await ev(n => window.__probe.hitAfter(n), n0)); tries++; }
      note(`raising the Hall: ${tries} taps on the Hall hex hit ${got.join(', ')}; upgrade peg ${(await list('pegs')).some(p => p.id === 'peg:upgrade') ? 'shown' : 'NOT shown'}`);
      await shot('04-chapter1-pegs');
    } });
    await labels('fresh pegs', 600, { occlude: false });
    await watch('fresh play: hall and cart', 0, { play: async () => {
      await press('pegs', 'peg:upgrade'); await settle(2);
      if (await visit('river')) { const st = (await list('visit')).find(t => t.id.startsWith('stack:')); if (st) await press('visit', st.id); await settle(2.5); await press('visit', 'visit:home'); await settle(2); }
    } });
    note('chapter I by touch from a fresh save, seals broken: ' + (await ev(() => window.__game.state.guide.broken.join()) || 'none') + ' (stock was jumped; the fold clasp is tapped on the mid-game save)');
  });

  // the human's phone: Hall III, all hands working, a hex selected so the build cards are up
  await step('busy', async () => {
    await openBusy();
    note('busy state reproduced: ' + await ev(() => { const s = window.__game.state; return `Hall ${s.hall.level}, ${s.villagers.filter(v => v.target).length}/${s.villagers.length} hands working, ${s.hexes.filter(h => h.building).length} buildings`; }));
    await watch('busy settlement idle, nothing selected', 20);
    await labels('busy settlement'); await T.covers('busy settlement', boxes); await shot('02b-busy'); T.framing('default view, Hall III', await list('settlement'));
    T.R.circles.push(...(await ev(circles)).map(c => ({ view: 'default view', ...c })));
    // every mid-screen hex that shows build cards: do the cards cover each other?
    let n = 0;
    for (const h of (await list('empty-hexes')).filter(onScreen)) {
      await tap(h.x, h.y, { wobble: 0 }); await settle(.6); if ((await list('pegs')).length < 2) continue;
      await labels('cards on ' + h.id, 500, { occlude: false }); await T.covers('cards on ' + h.id, boxes); if (++n >= 5) break;
    }
    await openBusy(); await cardsUp();
    await labels('busy, cards up'); await T.covers('busy, cards up', boxes); await shot('02c-busy-cards');
    await watch('busy, cards up, idle', 40);
    // the same in the river visit: the cargo stacks are rebuilt by the same trigger
    await openBusy(); if (await visit('river')) { await watch('busy, river visit idle', 20); await labels('busy river visit'); await shot('02d-busy-visit'); }
    // sound while tapping, one tap every 0.7 s
    await openBusy();
    await T.listen('busy settlement, tapping', 20, async more => { while (more()) { const l = (await list('settlement')).filter(t => /^(hex|villager|waystation|refinery|panel)/.test(t.id) && onScreen(t)); const t = pickOne(l); await tap(t.x, t.y); await sleep(600); } });
  });

  await step('mid-settlement', async () => {
    await openMid();
    await watch('mid settlement idle', 10);
    await labels('settlement'); await T.covers('mid settlement', boxes); await shot('05-settlement');
    await motion('settlement pan, straight finger', () => drag({ x: T.W * .6, y: T.H * .55 }, { x: T.W * .36, y: T.H * .42 }, { ms: 1500, steps: 60 }));
    await motion('settlement pan, 4px wobble finger', () => drag({ x: T.W * .36, y: T.H * .42 }, { x: T.W * .6, y: T.H * .55 }, { ms: 1500, steps: 60, wobble: 4 }));
    // Android's URL bar showing and hiding resizes the viewport: does a pinch zoom survive it?
    const d0 = await ev(() => window.__game.cam.dist);
    await T.pinch({ x: T.W / 2, y: T.H / 2 }, 120, 240); await settle(.5);
    const d1 = await ev(() => window.__game.cam.dist);
    await motion('viewport 56px shorter and back (URL bar)', async () => { await T.page.setViewportSize({ width: T.W, height: T.H - 56 }); await settle(.6); await T.page.setViewportSize({ width: T.W, height: T.H }); await settle(.6); });
    const d2 = await ev(() => window.__game.cam.dist);
    note(`pinch zoom: camera distance ${d0.toFixed(1)} -> ${d1.toFixed(1)}; after a URL-bar style resize ${d2.toFixed(1)} (${Math.abs(d2 - d1) > .5 ? 'ZOOM LOST' : 'kept'})`);
  });

  await step('tap-settlement', async () => {
    await openMid();
    await grid('settlement', 'settlement', { perKind: 2 });
    // the south rim is reached by panning
    for (let i = 0; i < 2; i++) await drag({ x: T.W / 2, y: T.H * .75 }, { x: T.W / 2, y: T.H * .25 }, { ms: 400 });
    await settle(.5); await labels('settlement south rim'); await T.covers('south rim', boxes); await shot('06-south-rim');
    T.R.circles.push(...(await ev(circles)).map(c => ({ view: 'south rim', ...c })));
    await grid('settlement', 'settlement south rim', { perKind: 2 });
    await openBusy(); if (await cardsUp()) await grid('pegs', 'build cards', { perKind: 6 });
    await openMid();
    await ev(() => { window.__game.cam.z += 4; }); await settle(.5); // jump the camera toward the rim
    if (await press('settlement', 'rim:vitrine') === 'rim:vitrine') { await settle(2.5); await labels('vitrine'); await shot('08-vitrine'); await grid('vitrine', 'vitrine', { perKind: 2 }); }
    await openMid();
    await ev(() => { const g = window.__game; g.cam.z = g.pts.LEDGER_POS.z - 3; g.cam.x = 0; }); await settle(.5);
    if (await press('settlement', 'rim:ledger') === 'rim:ledger') { await settle(1.5); await labels('ledger', 1200, { occlude: false }); await shot('09-ledger'); await grid('ledger', 'ledger', { perKind: 4 }); }
  });

  await step('visit', async () => {
    await openMid();
    await reveal('settlement', 'culture:river'); await settle(.5);
    await motion('visit glide (tap river)', async () => { await press('settlement', 'culture:river'); await settle(1.8); });
    if (!await ev(() => window.__game.visitNow === 'river')) return note('could not open the river visit');
    await labels('river visit'); await shot('10-river-visit');
    await watch('river visit idle', 8);
    await grid('visit', 'river visit', { perKind: 4 });
    await watch('river visit: tapping stacks and stone', 15, { play: async more => { while (more()) { const l = (await list('visit')).filter(t => t.id !== 'visit:home'); if (!l.length) break; const t = pickOne(l); await tap(t.x, t.y); await sleep(700); } } });
    await shot('11-river-after-taps');
    await motion('visit glide home', async () => { await press('visit', 'visit:home'); await settle(1.8); });
    await settle(1); if (await visit('hills')) { await labels('hills visit'); await shot('12-hills-visit'); }
  });

  await step('active-settlement', async () => {
    await openBusy();
    await watch('settlement active: tapping', 30, { play: async more => {
      while (more()) {
        const l = (await list('settlement')).filter(t => /^(villager|panel|waystation|refinery|rim:bell|rim:stone)/.test(t.id) && onScreen(t)), hexes = (await list('empty-hexes')).filter(onScreen), pegs = await list('pegs');
        const t = pickOne(l.concat(hexes.slice(0, 8), pegs.filter(p => p.id !== 'peg:raze' && onScreen(p))));
        await tap(t.x, t.y); await sleep(600);
        if (await ev(() => !!window.__game.visitNow)) { await press('visit', 'visit:home'); await sleep(1500); }
      }
    } });
    await shot('13-after-active');
  });

  await step('region', async () => {
    await openMid();
    await motion('fold (tap seal)', async () => { await press('settlement', 'seal:fold'); await settle(3.5); });
    await until(() => window.__game.foldP >= 1, null, 10000);
    await watch('region idle', 15);
    await labels('region'); await shot('14-region');
    await grid('region', 'region', { perKind: 3 });
    await motion('region pan, 4px wobble finger', () => drag({ x: T.W * .6, y: T.H * .6 }, { x: T.W * .38, y: T.H * .46 }, { ms: 1500, steps: 60, wobble: 4 }));
    // the hall: a swipe in from the right edge
    await motion('walk to hall (edge swipe)', async () => { await drag({ x: T.W - 16, y: T.H * .5 }, { x: T.W * .38, y: T.H * .5 + 5 }, { ms: 300, steps: 12 }); await settle(2.5); });
    if (await ev(() => window.__game.hallU > .5)) {
      await labels('hall members'); await shot('15-hall'); await grid('hall', 'hall members', { perKind: 3 });
      await watch('hall idle', 8);
      for (const [i, name] of [[1, 'works'], [2, 'rivals'], [4, 'grand']]) { await ev(i => window.__game.setPage(i), i); await settle(3); await labels('hall ' + name); await shot('16-hall-' + name); if (name === 'works') await grid('hall', 'hall works', { perKind: 3 }); }
    } else note('the edge swipe did not reach the hall');
  });

  await step('sea', async () => {
    await openMid();
    await press('settlement', 'seal:fold'); await until(() => window.__game.foldP >= 1, null, 10000); await settle(1);
    await ev(() => { // jump: found two settlements and flood the gallery
      const g = window.__game, s = g.state; s.region.store = { goods: 80, timber: 140, stone: 90, ore: 0 };
      for (let k = 0; k < 2; k++) { const t = g.state.region.tiles.find(x => x.sid == null && g.canFound(x.q, x.r)); if (t) g.act({ type: 'found', q: t.q, r: t.r }); }
      const st = g.state, b = [st, ...(st.settlements || [])].find(x => x && x.below).below; for (let i = 0; i < 12; i++) b.lit.push('6,' + i);
    });
    await settle(7);
    await ev(() => { const g = window.__game, q = g.region.sea.quayWorld().find(o => { const t = g.state.region.tiles.find(t => t.q === o.tl.q && t.r === o.tl.r); return t && t.sid > 0; }); if (q) g.act({ type: 'harbour', q: q.tl.q, r: q.tl.r }); }); // jump: a harbour
    await settle(3);
    await labels('sea'); await shot('17-sea'); await grid('sea', 'sea', { perKind: 3 });
    await watch('sea idle', 10);
    for (const [kind, name] of [['isle:', 'isle tablet'], ['fish:', 'fishery tablet']]) { const t = (await list('sea')).find(t => t.id.startsWith(kind) && onScreen(t)); if (t) { await press('sea', t.id); await settle(1.5); await labels('sea ' + name); await shot('18-sea-' + kind.slice(0, -1)); } }
  });

  await step('board', async () => {
    await openMid();
    await press('settlement', 'seal:fold'); await until(() => window.__game.foldP >= 1, null, 10000); await settle(1);
    await ev(() => { // jump: salt camp, fed garrisons, a caravan fighting, so TAKE COMMAND is offered
      const g = window.__game; g.state.saltT = 599.8; g.act({ type: 'tick', dt: .5 });
      const st = g.state; for (const c of st.cultures) if (c.id !== 'salt') { c.reform = null; c.stance = 'garrison'; c.fed = [{ t: st.time, n: 50 }]; }
      st.salt.cT = 88.5; for (let i = 0; i < 600 && !(g.state.salt && g.state.salt.offer); i++) g.act({ type: 'tick', dt: .25 });
    });
    await settle(2);
    if (!await ev(() => window.__game.region.offer.visible)) return note('no TAKE COMMAND offer reached; board not played');
    await labels('region with offer'); await shot('19-offer');
    await press('region', 'region:offer'); await settle(2.5);
    if (!await ev(() => !!window.__game.state.command)) return note('tapping the offer did not open the board');
    await labels('board'); await shot('20-board'); await grid('board', 'board', { perKind: 3 });
    const sq = (await list('board')).find(t => t.id.startsWith('squad:')); if (sq) { await press('board', sq.id); await settle(1); await labels('board squad selected'); }
    await watch('board: march', 12, { play: async () => { await press('board', 'board:march'); await settle(4); await press('board', 'board:march'); await settle(4); } });
    await shot('21-board-marched');
  });

  await step('perf', async () => {
    await openBusy();
    await watch('phone-like CPU: busy settlement, nothing selected', 12, { throttle: 4 });
    await cardsUp(); await watch('phone-like CPU: busy settlement, cards up', 12, { throttle: 4 });
    await T.fast(false); T.R.breakdown.push({ view: 'busy settlement, cards up', ...await ev(() => window.__probe.breakdown(4)) }); await T.fast(true);
    await openMid(); await T.perf('settlement', 3);
    if (await visit('river')) { await T.perf('river visit', 3); await press('visit', 'visit:home'); await settle(2); }
    await press('settlement', 'seal:fold'); await until(() => window.__game.foldP >= 1, null, 10000); await settle(1); await T.perf('region', 3);
  });

  // two minutes of busy play: what keeps piling up?
  await step('growth', async () => {
    await openBusy();
    await T.growth('busy settlement, tapping, visits', { samples: 6, secs: 20, counts: held, play: async more => {
      let i = 0;
      while (more()) {
        const l = (await list('empty-hexes')).filter(onScreen).slice(0, 8).concat((await list('settlement')).filter(t => /^villager/.test(t.id) && onScreen(t)), (await list('pegs')).filter(p => p.id !== 'peg:raze' && onScreen(p)));
        const t = pickOne(l); await tap(t.x, t.y); await sleep(700);
        if (++i % 12 === 0 && !await ev(() => !!window.__game.visitNow)) { if (await visit('river')) { await sleep(2000); await press('visit', 'visit:home'); await sleep(1500); await reveal('settlement', 'refinery'); } }
      }
    } });
  });

  await step('overlay', async () => {
    const before = T.requests.filter(u => u.endsWith('/src/debug.js')).length;
    await openBusy(); const off = T.requests.filter(u => u.endsWith('/src/debug.js')).length - before;
    await openWith(busy(), '#debug'); await T.fast(false);
    await ev(() => window.__probe.frames(4));
    const t = (await list('settlement')).find(t => t.id === 'refinery');
    const n = await ev(() => window.__game.lastHit.n); await T.touch('touchStart', [{ x: t.x + 9, y: t.y + 4 }]); await T.touch('touchEnd', []); await ev(() => window.__probe.frames(3));
    const hit = await ev(n => window.__probe.hitAfter(n), n);
    await shot('22-overlay');
    check('overlay off by default', off === 0, 'debug.js requested without #debug: ' + off);
    check('overlay does not swallow touches', hit === 'refinery', 'hit ' + hit);
  });
}
