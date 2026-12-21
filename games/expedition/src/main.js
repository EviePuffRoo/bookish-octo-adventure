import * as THREE from 'three';
import { newState, step, hexAt, canBuild, canAfford, canClear, canRaze, canUpgrade, costOk, BUILDINGS, HALL, COSTS, adjPct,
  canWear, wornId, inReach, canCarve, CULTURES, CARGOS, CART_CAP, WAYSTATION, MAX_CARTS, cargoAvail, idleCart, canShip, canWaystation, payRes, payFor, ORDER_BONUS, priceOf, CHARTERS, GOODS_CAP, CARVE_T, RECARVE_T, CHARTER_BONUS, serialize, deserialize, CLEAR_T, CLEAR_PAY, key, isMature, canFold, matureNeeds, canFound, foundOk, FOUND, foundedCount, MAX_FOUNDED, settlementOf, isClaimed, canRoad, roadOk, isBuilt, ROAD_COST, RESEED_T, onAnyRoad, STANCES, STANCE_LIVE, STANCE_REFORM_T, PERKS, stanceOf, canStance, squadMoves, maxFounded, maxCarts, UPGRADES, upgradeList, canBuyUp, STEAL, unitValue, BP_EVERY, cargoRes, provPlan, canSetOut, expLeg, TIER_NAMES, RELICS, BEARINGS, EXP_GOODS, MAX_LEGS, LEG_T, DIG_STONE, DIG_T, canDig, buyOk, BUY_COST, canHarbour, harbourAt, harbourOk, HARBOUR, MAX_HARBOURS, shipCap, SHIP_T, isCoastal, canSail, sailBlock, canFish, fisheryAt, fisheryOk, FISHERY, PEARLS_PER_BP, isleCulture, fisherySites, playerNeed, memberNeed, canGift, parcelOf, GIFT_T } from './state.js';
import { initAudio, sfx, setMuted, setBeds } from './sound.js';
import { createSyndicate } from './syndicate.js';
import { createHall, HALLV, giveCargo, pageX, pageZ, pagePitch } from './hall.js';
import { createWorld, pixelToHex, hexPos, easeInOut, costText, PAGE, LEDGER_POS, SUNDIAL_POS, BELL_POS, PLINTH, CENTER_Z, BP, RACK_POS } from './world.js';
import { createRegion } from './region.js';
import { createGuideView } from './guide-view.js';
import { HINTS } from './guidance.js';
import { BOARD_W, BOARD_Y } from './board.js';
import { createDigs } from './digs.js';
import { createVitrine, VIT } from './vitrine.js';
import { createUnder, UN } from './under.js';
import { worksNeeds, WORKS, WORK_STAGES, workOf, canContribute, workLack, WORK_CARGOS, ROSTER, WORK_PERK } from './state.js';
import { friendFromCode } from './state.js';
import { standings, worksNeedsOf, perksOf, rivalMembers, canSpyRival, SPY_T, rivalStages } from './state.js';
import { BELOW_BUILD, belowOpts, canBuildBelow, canTunnel, drawerOpen, exploredCount, BELOW_T, BELOW_LABEL, belowHex, isLit } from './state.js';

const SAVE_KEY = 'expedition.save';
const canvas = document.getElementById('c');
// the canvas's real size and rect are the one truth for fitting and for mapping touches (URL bar safe)
const VW = () => canvas.clientWidth || innerWidth, VH = () => canvas.clientHeight || innerHeight;
const PX = e => e.clientX - canvas.getBoundingClientRect().left, PY = e => e.clientY - canvas.getBoundingClientRect().top;
await Promise.all(["40px 'IM Fell English SC'", "40px Alegreya", "700 40px Alegreya"].map(f => document.fonts.load(f)));
import { loadModels } from './models.js';
import { createMerger, mergeStats } from './merge.js';
import { loadCharacters } from './characters.js';
await Promise.all([loadModels(), loadCharacters()]);
let state = null;
try { state = deserialize(localStorage.getItem(SAVE_KEY)); } catch (e) {}
state = state || newState();
const act = a => { const was = state.active; state = step(state, a); if (state.active !== was && true) world.reseed(state); };
const synd = createSyndicate(() => state.syndicate.members, members => act({ type: 'members', members }),
  () => { const Y = state.syndicate, n = playerNeed(state); return { need: n.low ? n.cargo : null, favs: Object.fromEntries(Y.members.map(m => [m.id, m.favour])), needs: Y.members.map(m => ({ id: m.id, ...memberNeed(m) })).filter(n => n.low), give: Y.pend.slice(), works: worksNeeds(state), perks: state.perks || null }; },
  () => { if (state.syndicate.pend.length) act({ type: 'pendclear' }); });
// P7c: the rival syndicates tick in their own worker, always at 1 Hz (they are only ever seen through arches)
const rsynd = createSyndicate(() => rivalMembers(state), members => act({ type: 'rivals', members }),
  () => ({ rv: Object.fromEntries(state.exhibition.rivals.flatMap(r => r.members.map(m => [m.id, { works: worksNeedsOf(r), perks: r.perks || perksOf(r) }]))) }));
const world = createWorld(canvas, state), region = createRegion(world, state), hall = createHall({ world });
const guideV = createGuideView({ world, VW, VH, act, sfx });
const { camera, renderer } = world, digs = createDigs({ world }), vit = createVitrine({ world, onRoot: world.rimG }), under = createUnder({ world });
const mergers = [createMerger(world.rimG), createMerger(world.root, { exclude: [world.rimG, under.root] }), createMerger(region.root, { trim: .8 }), createMerger(hall.group), createMerger(under.root), createMerger(region.sea.root)], rimMerge = mergers[0];
world.setOnEvent((type, a) => { if (type === 'gather') sfx.gather(a); else if (type === 'shard') sfx.crate(a); else if (type === 'grind') sfx.grind2(); else if (type === 'settle') sfx.settle(a); else if (sfx[type]) sfx[type](); });
const save = () => { try { localStorage.setItem(SAVE_KEY, serialize(state)); return true; } catch (e) { return false; } };

// camera rig: target on the plinth centre, pitch, distance. Fits the whole plinth to the screen.
const CLOSE = .85, cam = { base: 40, x: 0, z: CENTER_Z - 1.2, y: 0.2, pitch: 68, dist: 40, minD: 14, maxD: 70 };
function fitDist() {
  const a = VW() / VH(), t = Math.tan(camera.fov * Math.PI / 360);
  cam.dist = Math.max(PLINTH.w / 2 * .93 / (t * Math.min(a, 1)), 9.6 / t);
  // P9 M2b: the default view is closer (0.85 of the whole-plinth fit, a lower pitch) so the models show their detail; the rim is reached by panning, and pinching out still shows the whole plinth
  cam.dist *= 1.17; cam.base = cam.dist; cam.maxD = cam.base * 1.1; cam.minD = cam.base * .3; cam.dist = cam.base * CLOSE; cam.pitch = 63;
}
// visit rig: camera glides over the sand until one culture fills the phone
function visitRig(k) {
  const C = world.CULT[k], a = VW() / VH(), t = Math.tan(camera.fov * Math.PI / 360);
  return { x: C.x, y: .2, z: C.z + 3.7, pitch: 58, dist: Math.max(2.7 / (t * Math.min(a, 1)), 5.0 / t) };
}
// region rig (P3): the Fold is one continuous pull-out from the tile camera to this one
const rcam = { x: 0, z: 1.2, y: .2, pitch: 65, dist: 100, min: 60, max: 125 };
// P6b: once the sea has risen the region camera sits 1.6x further back so the table, its quays and the ring of sea hexes fit the phone
function fitRegion() { const a = VW() / VH(), t = Math.tan(camera.fov * Math.PI / 360), base = 10.2 / (t * Math.min(a, 1)), m = state.sea && state.sea.on ? 1.6 : 1; rcam.dist = base * m; rcam.max = base * m * 1.15 * (m > 1 ? 1.3 : 1); rcam.min = base * .45; seaPull = null; }
let seaPull = null, seaSeen = !!(state.sea && state.sea.on), pearlsSeen = state.sea ? state.sea.pearls || 0 : 0;
const FOLD_T = 2.4, UNFOLD_T = 1.6; let foldP = state.scale === 'region' ? 1 : 0, foldTo = foldP, overpull = 0;
// the centre tile swaps between settlements behind a dissolve: the live tile fades out, the state swaps, the new one fades in
let dis = 0, disDir = 0, disFn = null;
const swapDissolve = fn => { disFn = fn; disDir = 1; sfx.dust(); };
function startFold(after) {
  bp = false;
  if (foldP > 0 || state.scale !== 'tile' || !canFold(state) || visit || ledger || vu > 0 || disDir || drOpen || drU > 0) return false;
  const swap = () => { act({ type: 'fold' }); if (after) after(); save(); };
  if (state.active !== 0) pendingSwap = swap; else swap();
  foldTo = 1; selected = null; cultureSel = null; refreshCargo(); world.pegs.clear(); region.select(null, 0); sfx.foldOut(); save(); return true;
}
let pendingSwap = null, cmdU = 0;
const boardRig = () => { const f = region.board.focus, a = VW() / VH(), t = Math.tan(camera.fov * Math.PI / 360); return { x: f.x, y: BOARD_Y, z: f.z, pitch: 58, dist: BOARD_W / (t * Math.min(a, 1)) }; };
function endFold(sid = 0) { if (foldP < .999 || foldTo !== 1 || disDir) return; region.select(null, 0); selected = null; world.pegs.clear(); foldTo = 0; sfx.foldIn();
  if (sid !== state.active) swapDissolve(() => { act({ type: 'enter', sid }); selected = null; world.pegs.clear(); save(); }); else { act({ type: 'enter', sid }); save(); } }
function onResize() { world.resize(); fitDist(); fitRegion(); }
addEventListener('resize', onResize); if (window.visualViewport) visualViewport.addEventListener('resize', onResize); onResize();
function applyCam(c) {
  const p = c.pitch * Math.PI / 180;
  camera.position.set(c.x, c.y + Math.sin(p) * c.dist, c.z + Math.cos(p) * c.dist);
  camera.lookAt(c.x, c.y, c.z);
  if (cmdU > .5) camera.position.y += region.board.jolt;
}

// signature moment: start level with the carved title, crane up as the sun rises
const INTRO = 5.4;
const from = { sun: 4 }, lastCult = (state.routes && state.routes.length ? state.routes[state.routes.length - 1].to : null) || 'river';
const introRig = u => { // open level with the carved title, crane up and back along the chalk line, then settle home
  const a = easeInOut(clamp((u - .1) / .5, 0, 1)), b = easeInOut(clamp((u - .52) / .48, 0, 1)), m = world.routePoint(lastCult, .5), lift = Math.sin(clamp((u - .1) / .5, 0, 1) * Math.PI) * .3;
  const T = { x: 0, y: 0, z: world.zFront - 8.5, pitch: 36 + u * 8, dist: cam.base * .9 }, M = { x: m.x * .4, y: .45 + lift, z: m.z + 3.5, pitch: 46, dist: cam.base * .8 };
  const A = { x: T.x + (M.x - T.x) * a, y: T.y + (M.y - T.y) * a, z: T.z + (M.z - T.z) * a, pitch: T.pitch + (M.pitch - T.pitch) * a, dist: T.dist + (M.dist - T.dist) * a };
  return { x: A.x + (cam.x - A.x) * b, y: A.y + (cam.y - A.y) * b, z: A.z + (cam.z - A.z) * b, pitch: A.pitch + (cam.pitch - A.pitch) * b, dist: A.dist + (cam.dist - A.dist) * b }; };
const startView = state.startView; delete state.startView; // dev/playtest hook: begin inside a culture visit
let drSel = null, drOpen = false, drU = 0, dgSeen = null, litN = -1;
let seasonSeen = state.exhibition ? state.exhibition.season : 0;
let hallOpen = false, hallU = 0, hallT0 = 0, hallPage = 0, pageU = 0;
let vitOpen = false, vitU = 0, seqSeen = (state.relics && state.relics.seq) || 0;
let bp = false, visit = startView || null, vu = startView ? 1 : 0, cultureSel = null, selected = null, ledger = false, status = 'Saved on this device', duskT = state.paused ? 1 : 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// input
const ptrs = new Map(); let drag = null, pinch0 = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
// P9 M5: every tap branch names what it hit (for the #debug overlay and studio/play.mjs). `dry` lets the play test tap without acting.
let dbg = null, lastHit = { n: 0, id: null, at: null }, dry = false;
const H = (id, at) => { lastHit = { n: lastHit.n + 1, id, at: at || null }; if (dbg) dbg.hit(lastHit); return dry; };
const wp = o => o.getWorldPosition(new THREE.Vector3()), XZ = (x, z, y = .3) => new THREE.Vector3(x, y, z);
if (/[#&]debug\b/.test(location.hash)) import('./debug.js').then(m => { dbg = m.createDebug({ canvas, camera }); });
function setNdc(e) { ndc.set(PX(e) / VW() * 2 - 1, -(PY(e) / VH()) * 2 + 1); ray.setFromCamera(ndc, camera); }
function groundHit() { const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3), v = new THREE.Vector3(); return ray.ray.intersectPlane(pl, v); }
const settled = () => foldP === foldTo, inRegion = () => foldP > .001;
canvas.addEventListener('pointerdown', e => {
  initAudio();
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, t0: performance.now(), edge: PX(e) > VW() * .8, h: false };
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: inRegion() ? rcam.dist : cam.dist }; if (drag) drag.moved = true; }
});
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (state.command || cmdU > .02 || guideV.opened) return;
  if (ptrs.size === 2 && pinch0 && !visit && !vitOpen && !drOpen && !hallOpen) { const [a, b] = [...ptrs.values()], raw = pinch0.dist * pinch0.d / Math.hypot(a.x - b.x, a.y - b.y);
    if (inRegion()) { if (settled()) { rcam.dist = clamp(raw, rcam.min * .8, rcam.max); if (raw < rcam.min * .8) { endFold(); pinch0 = null; drag = null; } } }
    else { cam.dist = clamp(raw, cam.minD, cam.maxD); if (raw > cam.maxD * 1.1 && startFold()) { pinch0 = null; drag = null; } }
    return; }
  if (drag && e.pointerId === drag.id) {
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    if (drag.moved && hallOpen) { /* the hall is walked by swiping, not panned */ }
    else if (drag.moved && inRegion() && drag.edge && (drag.h || Math.abs(e.clientX - drag.x) > Math.abs(e.clientY - drag.y) * 1.3)) { drag.h = true; /* a drag begun at the right edge and going sideways is the gallery swipe, not a pan */ }
    else if (drag.moved && inRegion()) { if (settled()) { const k = rcam.dist * Math.tan(camera.fov * Math.PI / 360) * 2 / VH(); rcam.x = clamp(rcam.x - dx * k, -8, 8); rcam.z = clamp(rcam.z - dy * k / Math.sin(rcam.pitch * Math.PI / 180), -13, 13); } }
    else if (drag.moved && !visit && !vitOpen && !drOpen) { const k = cam.dist * Math.tan(camera.fov * Math.PI / 360) * 2 / VH(); cam.x = clamp(cam.x - dx * k, -9, 6); cam.z = clamp(cam.z - dy * k / Math.sin(cam.pitch * Math.PI / 180), CENTER_Z - 9, CENTER_Z + 9); }
  }
});
// swipe sideways from the region to walk the gallery to the syndicate hall; swipe back (or tap the arrow) to return
function swipe(dx, dy, ms, edge) {
  if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
  if (hallOpen) { if (dx < 0 && hallPage < 4) setPage(hallPage + 1); else if (dx > 0 && hallPage > 0) setPage(hallPage - 1); else if (dx > 0) closeHall(); }
  else if (edge && dx < 0 && Math.abs(dx) >= 110 && inRegion()) openHall(); // only a deliberate swipe from the right edge (or the banner) walks to the hall; any other drag pans the region
}
function setPage(p) { if (p === hallPage) return; hallPage = p; sfx.page(); }
const up = e => {
  if (drag && e.pointerId === drag.id && drag.moved && ptrs.size === 1 && e.type === 'pointerup' && clock > INTRO && !state.command) swipe(e.clientX - drag.x, e.clientY - drag.y, performance.now() - drag.t0, drag.edge);
  const wasTap = drag && e.pointerId === drag.id && !drag.moved && ptrs.size === 1 && e.type === 'pointerup';
  if (drag && e.pointerId === drag.id && !wasTap) H(e.type === 'pointerup' && drag.moved ? 'pan' : 'cancel');
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = null;
  if (wasTap && clock <= INTRO) H('intro');
  if (wasTap && clock > INTRO) tap(e); if (ptrs.size === 0) drag = null;
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (guideV.opened || visit || vitOpen || drOpen || hallOpen || state.command || cmdU > .02) return;
  if (inRegion()) { if (settled()) { const d = rcam.dist * Math.exp(e.deltaY * 0.001); if (d < rcam.min * .85) endFold(); else rcam.dist = clamp(d, rcam.min, rcam.max); } return; }
  const d = cam.dist * Math.exp(e.deltaY * 0.001); if (e.deltaY > 0 && cam.dist >= cam.maxD * .999) { overpull += e.deltaY; if (overpull > 240) { overpull = 0; startFold(); } } else overpull = 0;
  cam.dist = clamp(d, cam.minD, cam.maxD); }, { passive: false });

const screenDist = (v3, e) => { const p = v3.clone().project(camera); return Math.hypot((p.x + 1) / 2 * VW() - PX(e), (1 - p.y) / 2 * VH() - PY(e)); };
const TAP_R = 50; // px, generous so corner props are easy to hit

async function doExport() {
  const str = serialize(state); save();
  try { await navigator.clipboard.writeText(str); status = 'Save copied to clipboard'; }
  catch (e) { try { prompt('Copy this save string', str); status = 'Save string shown'; } catch (e2) { status = 'Could not copy'; } }
}
// P7d M2: a friend's ledger code becomes a member. The code is validated in step() (friendFromCode); here we only ask for it and report.
function doFriend() {
  let str = null; try { str = prompt('Paste a friend\'s ledger code'); } catch (e) {}
  if (!str) { status = 'Nothing added'; return; }
  const r = friendFromCode(str); if (!r.ok) { status = r.why.charAt(0) + r.why.slice(1).toLowerCase(); return; }
  act({ type: 'friend', code: str }); synd.reset(); hall.setSel(0); save(); status = r.member.name + ' joins your syndicate'; sfx.page();
}
function doImport() {
  let str = null; try { str = prompt('Paste a save string'); } catch (e) {}
  if (!str) { status = 'Nothing loaded'; return; }
  const s = deserialize(str);
  if (!s) { status = 'That save was not readable'; return; }
  state = s; guideV.B.lastN = -1; guideV.close(); synd.reset(); rsynd.reset(); seaSeen = !!(s.sea && s.sea.on); pearlsSeen = s.sea ? s.sea.pearls || 0 : 0; fitRegion(); world.reseed(state); setMuted(!!s.muted, true); selected = null; cultureSel = null; refreshCargo(); world.pegs.clear(); duskT = state.paused ? 1 : 0; save(); status = 'Save loaded';
}

function buyUp(id, P) { const u = UPGRADES[id];
  if (state.upgrades.includes(id)) { world.floater(u.label + ': CARVED', new THREE.Vector3(P.x, 4.2, P.z - 1.6), clock, undefined, true); sfx.select(); return; }
  if (!canBuyUp(state, id)) { world.floater(UPGRADES[id].charter && UPGRADES[id].charter !== (state.charter && state.charter.kind) && id !== 'surveyor' ? 'NEEDS THAT CHARTER' : 'NEEDS ' + u.cost + ' SCROLLS', new THREE.Vector3(P.x, 4.2, P.z - 1.6), clock, undefined, true); sfx.deny(); return; }
  act({ type: 'blueprint', id }); world.chiselTile(id, clock); sfx.chisel(); world.floater(u.label + ': ' + u.note, new THREE.Vector3(P.x, 4.2, P.z - 1.6), clock, undefined, true); save(); }
let bpSeen = state.blueprints || 0, stolenSeen = state.cultures.reduce((n, c) => n + (c.stolen || []).length, 0);
function goHome() { if (!visit) return; visit = null; cultureSel = null; refreshCargo(); sfx.page(); }
function stackShip(g, C) { const o = g.userData.opt, P = g.position;
  world.pulseAt(P.x, P.z, clock, '#C8963E', 1.1, P.y + .1);
  if (!o.afford) { world.tradeTap(o.why, C.x, C.z, clock, true); world.stackTap(o.cargo, false, clock); sfx.deny(); return; }
  act({ type: 'ship', cid: visit, cargo: o.cargo }); world.tradeTap('CART SENT: ' + o.lines[0], C.x, C.z, clock, true); sfx.crouch(); refreshCargo(); world.stackTap(o.cargo, true, clock); }
// a forgiving tap: the stack nearest the finger (within ~120px) lifts, so a visit tap always shows the stack respond
function nearestStack(e) { let best = null, bd = 120; const v = new THREE.Vector3();
  for (const g of world.cargoG.children) { v.copy(g.position).setY(g.position.y + .3).project(camera); const d = Math.hypot((v.x + 1) / 2 * VW() - PX(e), (1 - v.y) / 2 * VH() - PY(e)); if (d < bd) { bd = d; best = g; } }
  return best; }
// stance stone: each tap turns it to the next playable face; after a short rest the Reform begins
let preview = null; const stanceAsk = { cid: null, t: 0 };
function stoneTap(cid) {
  const cu = state.cultures.find(c => c.id === cid), C = world.CULT[cid];
  if (cu.reform) { world.tradeTap('REFORMING TO ' + cu.reform.to.toUpperCase() + ' ' + Math.ceil(STANCE_REFORM_T - cu.reform.t) + 's', C.x, C.z, clock, true); sfx.select(); return; }
  let f = preview && preview.cid === cid ? preview.face : STANCES.indexOf(stanceOf(cu)); do f = (f + 1) % STANCES.length; while (!STANCE_LIVE.includes(STANCES[f]) || (cid === 'salt' && STANCES[f] === 'garrison'));
  preview = { cid, face: f }; stanceAsk.cid = cid; stanceAsk.t = 1.5; sfx.select(); sfx.face(STANCES[f]); world.pulseAt(C.x - .02 * 1.75, C.z + .74 * 1.75, clock, '#C8963E', 1.0, .5);
  world.tradeTap(STANCES[f] === stanceOf(cu) ? stanceOf(cu).toUpperCase() + ' HOLDS' : STANCES[f].toUpperCase() + ': ' + STANCE_REFORM_T + 's REFORM', C.x, C.z, clock, true); }
function stanceTick(dt) { if (!preview) return; stanceAsk.t -= dt; if (stanceAsk.t > 0) return;
  const to = STANCES[preview.face], cid = preview.cid; preview = null;
  if (canStance(state, cid, to)) { act({ type: 'stance', cid, to }); sfx.stone(); save(); } }
function visitTap(e) {
  if (vu < .99 || !visit) return;
  if (ray.intersectObject(world.arrowHit, false).length || screenDist(arrowPos(), e) < 56) { if (H('visit:home', arrowPos())) return; world.pulseAt(arrowPos().x, arrowPos().z, clock, '#C8963E', 1.1, .5); goHome(); return; }
  const th = ray.intersectObjects(world.cargoG.children.map(g => g.userData.hit), false)[0], C = world.CULT[visit];
  if (th) { if (H('stack:' + th.object.parent.userData.opt.cargo, th.point)) return; guideHint('stack', e); stackShip(th.object.parent, C); return; }
  const sh = state.folded ? ray.intersectObjects(world.stoneHits(), false)[0] : null;
  if (sh) { if (H('stone:' + visit, sh.point)) return; guideHint('stance', e); stoneTap(visit); return; }
  { const near = nearestStack(e); if (near) { if (H('stack:' + near.userData.opt.cargo, wp(near))) return; stackShip(near, C); return; } }
  const ch = ray.intersectObjects(world.cultureMeshes, false)[0];
  if (ch) { if (H('culture:' + visit, ch.point)) return; world.tradeTap(visit === 'salt' ? 'SALT PAYS YOUR LEAST STOCK' : CULTURES[visit].label + ' PAYS ' + CULTURES[visit].pays.join(' OR ').toUpperCase(), C.x, C.z, clock, true); sfx.select(); return; }
  H('none');
}
// P4c: tap a squad to select it (chalk rings show where it can step), tap a ring to move, tap the squad again to brace, tap MARCH to end the turn
function boardTap(e) {
  const cmd = state.command, B = region.board; if (!cmd || cmdU < .95 || cmd.over) return;
  const h = B.pick(ray, state);
  if (H(!h ? 'none' : h.k === 'squad' ? 'squad:' + h.id : h.k === 'ring' ? 'ring:' + h.q + ',' + h.r : 'board:' + h.k)) return;
  if (!h || h.k === 'hex' || h.k === 'train') { B.select(null); return; }
  if (h.k === 'march') { B.select(null); B.pressMarch(clock); act({ type: 'cmdmarch' }); sfx.stone(); return; }
  if (h.k === 'auto') { B.select(null); B.pressAuto(clock); act({ type: 'cmdauto' }); sfx.stone(); return; }
  if (h.k === 'ring') { const id = B.sel; B.select(null); act({ type: 'cmdmove', id, q: h.q, r: h.r }); sfx.crouch(); return; }
  const sq = cmd.squads.find(x => x.id === h.id);
  if (!sq) return;
  if (sq.acted || sq.ally) { B.nudge(sq.id, clock); B.select(null); sfx.deny(); return; }
  if (B.sel === sq.id) { act({ type: 'cmdbrace', id: sq.id }); B.select(null); sfx.crouch(); return; }
  B.select(sq.id); sfx.select();
}
// P5 M1 expedition yard: tap the dial ring to set a bearing, a sack to stack or unstack a leg of food, the slab to SET OUT, a sealed crate to open it
function yardTap(h, e) {
  const Y = region.yard, ex = state.expedition, say = (txt, p) => region.sayXZ(txt, p.x, p.z, clock, 2.6);
  if (h.k === 'dial') { if (ex.phase !== 'idle') { say('CART IS OUT', Y.pos.dial); Y.kickDial(clock); sfx.deny(); return; }
    const b = h.b < 0 ? (ex.bearing + 1) % 6 : h.b; act({ type: 'expdial', b }); Y.kickDial(clock); sfx.dial(); say('BEARING ' + BEARINGS[b], Y.pos.dial); save(); return; }
  if (h.k === 'sack') { if (ex.phase !== 'idle') { say('PROVISIONS ARE ON THE CART', Y.pos.sack(h.i)); Y.kickSack(h.i, clock); sfx.deny(); return; }
    const n = h.i + 1 === ex.legs ? Math.max(1, ex.legs - 1) : h.i + 1; act({ type: 'explegs', n }); Y.kickSack(h.i, clock); sfx.crouch();
    const p = provPlan(state, state.expedition.legs); say(state.expedition.legs + (state.expedition.legs > 1 ? ' LEGS' : ' LEG') + ' · FOOD ' + p.need + (p.ok ? '' : ' · SHORT'), Y.pos.sack(h.i)); save(); return; }
  if (h.k === 'go') { Y.press(clock);
    if (ex.phase !== 'idle') { Y.shake(clock); say('LEG ' + expLeg(ex) + ' OF ' + ex.legs + ' · AWAY', Y.pos.slab); sfx.select(); return; }
    if (!canSetOut(state)) { const p = provPlan(state, ex.legs); Y.shake(clock); say(!p.goodsOk ? 'NEED ' + EXP_GOODS + ' GOODS' : 'NEED FOOD ' + p.need, Y.pos.slab); sfx.deny(); return; }
    act({ type: 'expgo' }); sfx.cartgo(); sfx.stone(); say('SET OUT · ' + BEARINGS[state.expedition.bearing], Y.pos.slab); save(); }
}
function crateTap(e) { const Y = region.yard, v = new THREE.Vector3(); let best = -1, bd = 62;
  Y.crateWorld().forEach((p, i) => { v.copy(p).project(camera); const d = Math.hypot((v.x + 1) / 2 * VW() - PX(e), (1 - v.y) / 2 * VH() - PY(e)); if (d < bd) { bd = d; best = i; } });
  if (best < 0) return false;
  if (H('crate:' + best, Y.crateWorld()[best])) return true;
  const P = Y.crateWorld()[best]; Y.open(best, clock); act({ type: 'expopen', i: best }); const o = state.expedition.opened, r = RELICS.find(x => x.id === o.id);
  region.sayXZ(TIER_NAMES[o.tier] + ' · ' + r.label + (o.dust ? ' · DUST +' + o.dust : ' ' + o.n + '/3'), Math.max(P.x, -3.6), P.z, clock, 3.4); sfx.crate(o.tier); save(); return true; }
function regionTap(e) {
  if (!settled() || foldP < 1) return;
  if (hall.pickCue(ray) || (hall.cue.visible && screenDist(hall.cueCenter, e) < 70)) { if (H('region:hall', hall.cueCenter)) return; world.pulseAt(hall.cue.position.x, hall.cue.position.z, clock, '#C8963E', 1.2, .6); openHall(); return; }
  if (region.offer.visible && state.salt.offer && (ray.intersectObject(region.offer, false).length || screenDist(region.offer.position, e) < 70)) { if (H('region:offer', region.offer.position)) return; act({ type: 'command' }); if (state.command) { region.board.select(null); sfx.stone(); } return; }
  if (region.tablet.visible && ray.intersectObject(region.tablet, false).length) { const tl = region.selected, hit = ray.intersectObject(region.tablet, false)[0], row = hit.uv ? (1 - hit.uv.y) * 440 : 0;
    if (H('region:tablet', hit.point)) return;
    if (region.tabMode === 'lift') { act({ type: 'lift', q: tl.q, r: tl.r }); region.pulse(tl.q, tl.r, clock); region.say('LIFTED', tl, clock); region.select(null, clock); sfx.lift(); save(); return; }
    if (row > 300) { if (canRoad(state, tl.q, tl.r) && roadOk(state)) { act({ type: 'road', q: tl.q, r: tl.r }); region.pulse(tl.q, tl.r, clock); region.pulse(tl.q, tl.r, clock + .25); region.say('ROAD LAID', tl, clock); region.select(null, clock); sfx.road(); save(); }
      else { region.pulse(tl.q, tl.r, clock); region.say('NEEDS ' + ROAD_COST.stone + ' STONE', tl, clock); sfx.deny(); } return; }
    if (canFound(state, tl.q, tl.r) && foundOk(state)) { act({ type: 'found', q: tl.q, r: tl.r }); region.foundFx(tl, clock); region.say('FOUNDED', tl, clock); region.select(null, clock); sfx.found(); save(); }
    else { region.pulse(tl.q, tl.r, clock); sfx.deny(); } return; }
  { const S = region.sea, sv = state.sea;
    if (sv.on && S.isleTab.visible && ray.intersectObject(S.isleTab, false).length) { const hit = ray.intersectObject(S.isleTab, false)[0], b = S.isleHit(hit.uv), P = S.isleP(S.isleSel), say = txt => region.sayXZ(txt, P.x, P.z, clock, 3.8);
      if (H('sea:isletab' + (b ? ':' + b.k : ''), hit.point)) return; if (!b) return;
      if (b.k === 'pearls') { if ((sv.pearls || 0) >= PEARLS_PER_BP) { act({ type: 'pearls' }); say('PEARLS BOUGHT A BLUEPRINT'); sfx.coin(); save(); } else { S.isleShake(clock); say('NEEDS ' + PEARLS_PER_BP + ' PEARLS'); sfx.deny(); } return; }
      if (b.k === 'cargo') { const why = sailBlock(state, b.cargo); if (!why) { const n = Math.min(shipCap(state), state.region.store[b.cargo]); act({ type: 'sail', isle: S.isleSel, cargo: b.cargo }); say('SAILING · ' + n + ' ' + b.cargo.toUpperCase()); sfx.cartgo(); sfx.harbour(); save(); } else { S.isleShake(clock); say(why); sfx.deny(); } return; }
      if (b.k === 'stance') { const cu = isleCulture(state); if (canStance(state, 'isle', b.to)) { act({ type: 'stance', cid: 'isle', to: b.to }); say('REFORM · ' + b.to.toUpperCase() + ' · ' + STANCE_REFORM_T + 's'); sfx.stone(); save(); } else { S.isleShake(clock); say(cu && cu.reform ? 'REFORM UNDER WAY' : 'ALREADY ' + b.to.toUpperCase()); sfx.deny(); } return; }
      return; }
    if (sv.on && S.fishTab.visible && ray.intersectObject(S.fishTab, false).length) { const i = S.fishSel, P = S.ringP(i), say = txt => region.sayXZ(txt, P.x, P.z, clock, 3.4);
      if (H('sea:fishtab', P)) return;
      if (fisheryAt(state, i)) { act({ type: 'unfish', i }); say('FISHERY LIFTED'); sfx.lift(); S.select(null, clock); save(); }
      else if (canFish(state, i)) { act({ type: 'fishery', i }); say('FISHERY BUILT'); sfx.harbour(); S.select(null, clock); save(); }
      else { say('STORE NEEDS ' + FISHERY.timber + ' TIMBER'); sfx.deny(); } return; }
    if (sv.on && sv.isles) { let ih = S.pickIsle(ray); if (ih == null) { let bd = 60; for (const o of S.isleWorld()) { const d = screenDist(o.v, e); if (d < bd) { bd = d; ih = o.id; } } }
      if (ih != null) { if (H('isle:' + ih)) return; region.select(null, clock); S.selectIsle(ih, clock); sfx.tablet(); return; }
      let fi = null, bd = 40; for (const o of S.fishWorld(state)) { const d = screenDist(o.v, e); if (d < bd) { bd = d; fi = o.i; } }
      if (fi != null) { if (H('fish:' + fi, S.ringP(fi))) return; region.select(null, clock); S.selectFish(fi, clock); sfx.tablet(); return; } }
  }
  { const S = region.sea, tl0 = S.sel;
    if (tl0 && S.tablet.visible && ray.intersectObject(S.tablet, false).length) {
      if (H('sea:tablet')) return;
      if (canHarbour(state, tl0.q, tl0.r)) { act({ type: 'harbour', q: tl0.q, r: tl0.r }); for (let i = 0; i < 3; i++) region.pulse(tl0.q, tl0.r, clock + i * .25); region.say('HARBOUR BUILT', tl0, clock); S.select(null, clock); sfx.harbour(); save(); }
      else { S.shake(clock); region.say(!harbourOk(state) ? 'STORE NEEDS ' + HARBOUR.timber + ' TIMBER · ' + HARBOUR.stone + ' STONE' : 'NO HARBOUR HERE', tl0, clock); sfx.deny(); }
      return; }
    let qt = state.sea.on ? S.pick(ray) : null; if (!qt && state.sea.on) { let bd = 30; for (const o of S.quayWorld()) { const d = screenDist(o.v, e); if (d < bd) { bd = d; qt = o.tl; } } }
    if (qt) { if (H('quay:' + qt.q + ',' + qt.r, S.quayPos(qt.q, qt.r))) return; guideHint('quay', e); const tl = state.region.tiles.find(t => t.q === qt.q && t.r === qt.r); region.select(null, clock); region.pulse(tl.q, tl.r, clock); sfx.tablet();
      if (!(tl.sid > 0)) { S.select(null, clock); region.say('QUAY · FOUND A SETTLEMENT HERE FIRST', tl, clock); }
      else if (harbourAt(state, tl.q, tl.r)) { S.select(null, clock); region.say('HARBOUR · SHIP ' + shipCap(state) + ' UNITS · ' + SHIP_T + 's', tl, clock); }
      else if (state.sea.harbours.length >= MAX_HARBOURS) { S.select(null, clock); region.say('TWO HARBOURS STAND', tl, clock); }
      else S.select(tl, clock);
      return; }
    S.select(null, clock); }
  { const yh = region.yard.pick(ray); if (yh) { if (H('yard:' + yh.k + (yh.k === 'sack' ? ':' + yh.i : ''))) return; guideHint('yard', e); yardTap(yh, e); return; } if (crateTap(e)) return; }
  if (ray.intersectObject(region.homeHit, false).length) { if (H('region:home', region.homeHit.position)) return; region.pulse(0, 0, clock); endFold(0); return; }
  const h = ray.intersectObjects(region.hits, false)[0];
  if (H(h ? 'tile:' + h.object.userData.tile.q + ',' + h.object.userData.tile.r : 'none', h && h.point)) return;
  if (!h) { region.select(null, clock); return; }
  const tl = state.region.tiles.find(t => t.q === h.object.userData.tile.q && t.r === h.object.userData.tile.r);
  region.tapTile(tl, clock); region.pulse(tl.q, tl.r, clock); sfx.tablet(); guideHint('tile', e);
  if (tl.sid != null && tl.sid > 0) { region.select(null, clock); if (tl.reseed != null) region.say('RE-SEEDING ' + Math.ceil(tl.reseed) + 's', tl, clock); else endFold(tl.sid); return; }
  { const sl = state.salt;
    if (sl && sl.camp && tl.q === sl.camp.q && tl.r === sl.camp.r) { region.select(null, clock); region.say('SALT CAMP', tl, clock); endFold(0); if (foldTo === 0) startVisit('salt'); return; }
    if (isClaimed(state, tl.q, tl.r)) { region.select(null, clock); region.say('SALT CLAIM', tl, clock); return; } }
  if (tl.kind === 'river' || tl.kind === 'hills') { region.select(null, clock); region.say(CULTURES[tl.kind].label, tl, clock); return; }
  if (isBuilt(state, tl.q, tl.r) || canFound(state, tl.q, tl.r) || canRoad(state, tl.q, tl.r)) { region.select(tl, clock); return; }
  region.select(null, clock); region.say(onAnyRoad(tl.q, tl.r) ? 'ON THE ROAD' : foundedCount(state) >= maxFounded(state) ? 'REGION FULL' : 'NEEDS A ROAD', tl, clock);
}
// P5 M2: tap a dig mound (a villager digs it for 5 stone, 30s); tap the vitrine to open it, a silhouette to buy a shard with dust
function digTap() {
  const d = digs.pick(ray); if (!d) return false; if (H('mound:' + d.q + ',' + d.r, digs.posOf(d.q, d.r))) return true; guideHint('mound', lastTapE);
  const h = hexAt(state, d.q, d.r), P = digs.posOf(d.q, d.r), m = h && h.mound; if (!m) return false;
  world.pulseAt(P.x, P.z, clock, '#C8963E', 1.3, .4); selected = null; refreshPegs();
  if (m.worker != null) { world.floater('DIGGING ' + Math.ceil(DIG_T - m.prog) + 's', P, clock, undefined, true); sfx.select(); return true; }
  if (!canDig(state, d.q, d.r)) { world.floater('NEEDS ' + DIG_STONE + ' STONE', P, clock, undefined, true); sfx.deny(); return true; }
  act({ type: 'dig', q: d.q, r: d.r }); world.floater(m.paid ? 'DIG ON' : 'DIG · -' + DIG_STONE + ' STONE', P, clock, undefined, true); sfx.crouch(); save(); return true;
}
function openVit() { act({ type: 'guidedid', key: 'vit' }); vitOpen = true; vit.select(null); act({ type: 'vitseen' }); selected = null; cultureSel = null; refreshCargo(); world.pegs.clear(); sfx.page(); world.pulseAt(vit.CASE.x, vit.CASE.z + 1.2, clock, '#C8963E', 2.4, .1); }
function vitTap(e) {
  if (vitU < .9) return;
  const h = vit.pick(ray, true), R = state.relics, say = (txt, p) => world.floater(txt, p, clock, undefined, true);
  if (H(!h ? 'vit:outside' : 'vit:' + h.k + (h.id ? ':' + h.id : ''), h && h.k === 'slot' ? vit.slotWorld(h.id) : null)) return;
  if (!h || h.k === 'close') { vitOpen = false; sfx.page(); return; }
  if (h.k === 'wear') { const id = vit.sel, WP = vit.wearWorld().add(new THREE.Vector3(0, .6, .2)); vit.kickWear(clock);
    if (!id || !canWear(state, id)) { say('TAP A FINISHED RELIC', WP); sfx.deny(); return; }
    const was = wornId(state, id), r = RELICS.find(x => x.id === id); act({ type: 'wear', id }); vit.flashSlot(id, clock); say(was ? 'TAKEN OFF' : 'WORN: ' + r.label, WP); sfx.wear(was ? -1 : r.tier);
    world.pulseAt(vit.CASE.x, vit.CASE.z + 1.4, clock, was ? '#5B4632' : '#C8963E', 2.6, .1); save(); return; }
  if (h.k === 'urn') { vit.kickUrn(clock); say('DUST ' + R.dust, vit.urnWorld()); sfx.select(); return; }
  if (h.k === 'slot') { const r = RELICS.find(x => x.id === h.id), P = vit.slotWorld(h.id).add(new THREE.Vector3(0, .5, 1.2));
    if (R.done.includes(h.id)) { vit.select(vit.sel === h.id ? null : h.id); say(r.label + (wornId(state, h.id) ? ': WORN' : ': FINISHED'), P); vit.flashSlot(h.id, clock); sfx.select(); return; }
    if (!buyOk(state, h.id)) { say('NEEDS ' + BUY_COST[r.tier] + ' DUST · HAVE ' + R.dust, P); vit.kickUrn(clock); sfx.deny(); return; }
    act({ type: 'buyshard', id: h.id }); vit.fly(h.id, r.tier, clock, vit.urnWorld()); vit.kickUrn(clock); say('+1 SHARD · -' + BUY_COST[r.tier] + ' DUST', P); sfx.crate(r.tier); save(); return; }
}
// P6a: the strata drawer. Tap the brass STRATA pull on the rim; the drawer slides out and the camera follows. Tap a dark hex beside a lit one to tunnel it.
let oreN = -1;
function openDrawer() { drOpen = true; selected = null; cultureSel = null; refreshCargo(); world.pegs.clear(); bp = false; under.kickTab(clock); sfx.drawer(); world.pulseAt(under.TAB.x, under.TAB.z, clock, '#C8963E', 1.5, .3); }
function closeDrawer() { drOpen = false; drSel = null; under.kickTab(clock); sfx.drawer(); }
function drawerTap(e) {
  if (drU < .9) return;
  const b = state.below;
  if (ray.intersectObject(world.arrowHit, false).length || screenDist(arrowPos(), e) < 56 || under.pickHandle(ray)) { if (H('drawer:close', arrowPos())) return; closeDrawer(); return; }
  const say = (txt, w) => world.floater(txt, new THREE.Vector3(w.x, w.y + 1.1, w.z), clock, undefined, true);
  const ok = under.pickOpt(ray); // a carved option plaque over the selected hex: build here, or LIFT it
  if (ok && drSel) { if (H('below:opt:' + ok)) return; const { q, r } = drSel, W0 = under.hexW(q, r, 0), hx = belowHex(state, q, r);
    if (ok === 'lift') { act({ type: 'blift', q, r }); say('LIFTED · REFUNDED', W0); sfx.stone(); }
    else if (!canBuildBelow(state, q, r, ok)) { say('NEEDS ' + costText(BELOW_BUILD[ok].cost), W0); sfx.deny(); return; }
    else { act({ type: 'bbuild', q, r, kind: ok }); say(BELOW_BUILD[ok].label, W0); world.pulseAt(W0.x, W0.z, clock, '#7E8B5E', 1.4, W0.y + .1); sfx.build(); }
    drSel = null; save(); return; }
  const h = under.pickHex(ray, state);
  if (H(h ? 'below:' + h.q + ',' + h.r : 'none', h ? under.hexW(h.q, h.r, 0) : null)) return;
  drSel = null;
  if (!h) return;
  const W = under.hexW(h.q, h.r, 0); world.pulseAt(W.x, W.z, clock, '#C8963E', 1.1 * .8, W.y + .1);
  if (isLit(state, h.q, h.r)) {
    if (h.b) { drSel = { q: h.q, r: h.r, opts: [{ kind: 'lift', label: 'LIFT', sub: BELOW_BUILD[h.b].label, note: 'FULL REFUND', afford: true }] }; sfx.select(); return; }
    const ks = belowOpts(state, h);
    if (ks.length) { drSel = { q: h.q, r: h.r, opts: ks.map(k => ({ kind: k, label: BELOW_BUILD[k].label, sub: costText(BELOW_BUILD[k].cost), note: BELOW_BUILD[k].note, afford: canBuildBelow(state, h.q, h.r, k) })) }; sfx.select(); return; }
    say(BELOW_LABEL[h.k], W); sfx.select(); return; }
  if (b.dig) { const d = b.dig, same = d.q === h.q && d.r === h.r; say(same ? 'TUNNELLING ' + Math.max(1, Math.ceil(BELOW_T - d.prog)) + 's' : 'ONE TUNNEL AT A TIME', W); sfx.deny(); return; }
  if (!canTunnel(state, h.q, h.r)) { say('DARK · START NEXT TO A LIT HEX', W); sfx.deny(); return; }
  act({ type: 'tunnel', q: h.q, r: h.r }); say('TUNNEL · ' + BELOW_T + 's', W); sfx.crouch(); save();
}
const vitRig = () => { const a = VW() / VH(), t = Math.tan(camera.fov * Math.PI / 360); return { x: vit.CASE.x, y: -world.PH + 4.3, z: vit.CASE.z + .6, pitch: 22, dist: (VIT.w / 2 + .35) / (t * Math.min(a, 1)) }; };
const arrowV = new THREE.Vector3(), arrowPos = () => arrowV;
function startVisit(k) { if (k === 'salt') act({ type: 'guidedid', key: 'visit:salt' }); world.signKick(k, clock); visit = k; selected = null; world.pegs.clear(); cultureSel = null; refreshCargo(); sfx.select(); }
function openHall() {
  if (hallOpen || foldP < 1 || foldTo !== 1 || visit || vitOpen || drOpen || bp || ledger || state.command || cmdU > .02 || disDir || !state.syndicate.members.length) return;
  hallOpen = true; region.select(null, clock); selected = null; hallT0 = clock; sfx.page();
}
function closeHall() { if (!hallOpen) return; hallOpen = false; hallPage = 0; sfx.page(); }
const TRAIT_WORD = { thrift: 'THRIFTY', boldness: 'BOLD', generosity: 'GENEROUS', focus: 'FOCUSED' };
function hallTap(e) {
  if (hallU < .9) return;
  if (ray.intersectObject(world.arrowHit, false).length || screenDist(arrowPos(), e) < 56) { if (H('hall:home', arrowPos())) return; world.pulseAt(arrowPos().x, arrowPos().z, clock, '#C8963E', 1.1, .5); closeHall(); return; }
  const h = hall.pick(ray), ms = state.syndicate.members, m = ms[hall.sel] || ms[0];
  if (H(h ? 'hall:' + h.k + (h.i != null ? ':' + h.i : '') : 'none')) return; if (!h || !m) return;
  const say = txt => hall.say(txt, clock);
  guideHint(({ tab: 'member', ally: 'member', work: 'work', grand: 'grand', arch: 'rival', send: 'gift', need: 'gift' })[h.k], e);
  if (h.k === 'tab') { if (!ms[h.i]) return; hall.setSel(h.i); const t = ms[h.i].traits, top = Object.keys(t).sort((a, b) => t[b] - t[a]).slice(0, 2).map(k => TRAIT_WORD[k]); say(ms[h.i].name + ' · ' + top.join(' · ')); sfx.select(); return; }
  if (h.k === 'works') { setPage(1); return; }
  if (h.k === 'rivals') { setPage(2); return; }
  if (h.k === 'back1') { setPage(1); return; }
  if (h.k === 'back2') { setPage(2); return; }
  if (h.k === 'next3' || h.k === 'back3') { setPage(3); return; }
  if (h.k === 'grand') { setPage(4); return; }
  if (h.k === 'bell') { hall.kickBell(clock); sfx.bell(); say(hall.seasonSay(state)); return; }
  if (h.k === 'plaque') { say(standings(state).map(e => e.name + ' ' + e.score).join(' · ')); sfx.select(); return; }
  if (h.k === 'arch') { const rv = state.exhibition.rivals[h.i]; if (!rv) return; say(rv.name + ' · ' + rv.members.map(x => x.name).join(' · ') + ' · ' + rivalStages(rv) + ' OF 12 STAGES'); sfx.select(); return; }
  if (h.k === 'spy') { const rv = state.exhibition.rivals[h.i]; if (!rv) return;
    if (!canSpyRival(state)) { say('PUT A CULTURE ON THE SPY STANCE FIRST'); sfx.deny(); return; }
    act({ type: 'spyrival', rid: rv.id }); hall.kickSpy(h.i, clock); say('SPYING ON ' + rv.name + ' · ' + SPY_T + 's'); sfx.tablet(); save(); return; }
  if (h.k === 'members') { setPage(0); return; }
  if (h.k === 'work') { const kind = h.i, w = workOf(state, kind), lab = WORKS[kind].label, c = giveCargo(state, kind);
    if (!w) return; if (w.stage >= WORK_STAGES) { say('THE ' + lab + ' STANDS FINISHED'); sfx.select(); return; }
    if (!c) { say('NOTHING THE ' + lab + ' NEEDS'); sfx.deny(); return; }
    const n = Math.min(CART_CAP, cargoAvail(state, c), workLack(w)[c]), st0 = w.stage; act({ type: 'contribute', kind, cargo: c }); hall.kickWork(kind, clock);
    if (workOf(state, kind).stage > st0) { const fin = workOf(state, kind).stage >= WORK_STAGES; say(fin ? 'THE ' + lab + ' STANDS · ' + WORK_PERK[kind] : 'THE ' + lab + ' RAISED STAGE ' + workOf(state, kind).stage); sfx.upgrade(); } else { say('GAVE ' + n + ' ' + (c === 'goods' ? 'TOOLS' : c.toUpperCase()) + ' TO THE ' + lab); sfx.stone(); }
    save(); return; }
  if (h.k === 'send') { const need = memberNeed(m), par = parcelOf(state, m.id);
    if (par) { say('CART ON THE ROAD · ' + Math.max(1, Math.ceil(GIFT_T - par.t)) + 's'); sfx.select(); return; }
    if (!canGift(state, m.id, need.cargo)) { say('YOU HAVE NO ' + need.cargo.toUpperCase()); sfx.deny(); return; }
    act({ type: 'gift', mid: m.id, cargo: need.cargo }); const p = parcelOf(state, m.id); hall.kickSend(clock); say('CART SENT: ' + p.qty + ' ' + need.cargo.toUpperCase()); sfx.crouch(); save(); return; }
  if (h.k === 'need') { say(m.name + ' GIVES IN TURN · SOONER WITH REGARD'); sfx.select(); return; }
  if (h.k === 'note') { hall.sinkNote(h.i, clock); sfx.select(); return; }
  if (h.k === 'ally') { const t = m.traits, top = Object.keys(t).sort((a, b) => t[b] - t[a]).slice(0, 2).map(k => TRAIT_WORD[k]); say(m.name + ' · ' + top.join(' · ')); sfx.select(); }
}
// P9 M4: first tap on anything new carves one hint on a signboard (what it does and why); each hint shows once, the ? stone brings them back
function guideHint(id, e) { if (!state.guide || state.guide.hints[id] || !HINTS[id]) return; act({ type: 'guidehint', id }); guideV.showHint(HINTS[id], PX(e), PY(e), clock); save(); }
const plainView = () => clock > INTRO && !inRegion() && !visit && vu < .001 && !vitOpen && vitU < .001 && !drOpen && drU < .001 && !hallOpen && hallU < .001 && !state.command && cmdU < .02 && !ledger && !bp && !disDir;
// where the chalk goes for a seal's target (null when it is not on this view)
function chalkTarget(seal) {
  const s = state, t = seal.target; if (s.scale !== 'tile') return null;
  if (t === 'hex') { const sel = selected && hexAt(s, selected.q, selected.r), h = sel && ['meadow', 'forest', 'rock'].includes(sel.terrain) && !sel.building ? sel : s.hexes.find(x => x.terrain === 'meadow' && inReach(s, x) && !x.building) || s.hexes.find(x => x.terrain === 'meadow'); if (!h) return null; const p = hexPos(h.q, h.r); return { x: p.x, z: p.z, y: .34, r: .8 }; }
  if (t === 'hall') { const p = hexPos(0, 0); return { x: p.x, z: p.z, y: .34, r: 1.15 }; }
  if (t.startsWith('cult:')) { const k = t.slice(5), C = world.CULT[k]; if (!C || (k === 'salt' && !(s.salt && s.salt.camp))) return null; return { x: C.x, z: C.z, y: .32, r: C.r + .35 }; }
  if (t === 'seal') return { x: world.SEAL2_POS.x, z: world.SEAL2_POS.z, y: .32, r: .95 };
  if (t === 'mound') { const h = s.hexes.find(x => x.mound); if (!h) return null; const p = hexPos(h.q, h.r); return { x: p.x, z: p.z, y: .34, r: .8 }; }
  if (t === 'drawer') return drawerOpen(s) ? { x: under.TAB.x, z: under.TAB.z, y: .32, r: .95 } : null;
  if (t === 'vtab') return { x: world.VTAB_POS.x, z: world.VTAB_POS.z, y: .32, r: .85 };
  return null;
}
let lastTapE = null;
function tap(e) {
  setNdc(e); lastTapE = e;
  if (guideV.opened) { if (H('book:page')) return; guideV.tapBook(PX(e), PY(e), clock); return; } // the open Founding Book: arrows turn chapters, anywhere else closes it
  if (bp) { const hit = ray.intersectObject(world.bpFace, false)[0], P = world.bpFace.getWorldPosition(new THREE.Vector3());
    if (hit && hit.uv) { const cx = hit.uv.x * BP.w, cy = (1 - hit.uv.y) * BP.h, ids = upgradeList(state);
      for (let i = 0; i < ids.length; i++) { const [x, y, w, h] = BP.rect(i); if (cx >= x && cx <= x + w && cy >= y && cy <= y + h) { if (H('bp:' + ids[i], hit.point)) return; buyUp(ids[i], P); return; } }
      H('bp:page', hit.point); return; }
    if (H('bp:close')) return; bp = false; sfx.page(); return; }
  if (ledger) {
    const hit = ray.intersectObject(world.page, false)[0];
    if (hit && hit.uv) {
      const cx = hit.uv.x * PAGE.w, cy = (1 - hit.uv.y) * PAGE.h;
      for (const [name, [x, y, w, h]] of Object.entries(PAGE.buttons)) if (cx >= x && cx <= x + w && cy >= y && cy <= y + h) {
        if (H('ledger:' + name, hit.point)) return;
        if (name === 'export') doExport(); else if (name === 'import') doImport(); else if (name === 'friend') doFriend(); else { ledger = false; sfx.page(); } return; }
      H('ledger:page', hit.point); return;
    }
    if (H('ledger:close')) return; ledger = false; return;
  }
  if (state.command || cmdU > .02) { boardTap(e); return; }
  if (hallOpen) { hallTap(e); return; }
  if (vitOpen) { vitTap(e); return; }
  if (drOpen) { drawerTap(e); return; }
  if (inRegion()) { regionTap(e); return; }
  if (visit) { visitTap(e); return; }
  { const gh = guideV.rimHit(PX(e), PY(e)); if (gh === 'book') { if (H('rim:book', guideV.LECT_POS)) return; world.pulseAt(guideV.LECT_POS.x, guideV.LECT_POS.z, clock, '#C8963E', 1.2, .3); guideV.open(state, clock); selected = null; world.pegs.clear(); return; }
    if (gh === 'stone') { if (H('rim:stone', guideV.STONE_POS)) return; act({ type: 'guidehints' }); save(); guideV.kickStone(clock); world.pulseAt(guideV.STONE_POS.x, guideV.STONE_POS.z, clock, '#C8963E', 1.0, .3); world.floater('HINTS ARE BACK', new THREE.Vector3(guideV.STONE_POS.x, 1.5, guideV.STONE_POS.z - .6), clock, undefined, true); sfx.chalk(); return; } }
  if (state.folded && screenDist(RACK_POS, e) < 56 && screenDist(RACK_POS, e) < screenDist(LEDGER_POS, e)) { if (H('rim:rack', RACK_POS)) return; guideHint('rack', e); bp = true; selected = null; cultureSel = null; refreshCargo(); world.pegs.clear(); world.pulseAt(RACK_POS.x, RACK_POS.z, clock, '#C8963E', 1.2, .3); world.rackKick(clock); sfx.page(); return; }
  if (screenDist(LEDGER_POS, e) < TAP_R) { if (H('rim:ledger', LEDGER_POS)) return; guideHint('ledger', e); world.pulseAt(LEDGER_POS.x, LEDGER_POS.z, clock, '#C8963E', 1.1, .3); sfx.page(); ledger = true; selected = null; cultureSel = null; refreshCargo(); world.pegs.clear(); status = 'Saved on this device'; save(); return; }
  if (screenDist(BELL_POS, e) < TAP_R) {
    if (H('rim:bell', BELL_POS)) return; guideHint('bell', e); act({ type: 'mute' }); world.ringBell(clock); world.pulseAt(BELL_POS.x, BELL_POS.z, clock, '#C8963E', 1.1, .3);
    if (state.muted) { sfx.muffle(); setMuted(true); } else { setMuted(false, true); sfx.ring(); } save(); return; }
  if (screenDist(SUNDIAL_POS, e) < TAP_R && screenDist(SUNDIAL_POS, e) <= screenDist(world.SEAL2_POS, e)) { if (H('rim:sundial', SUNDIAL_POS)) return; guideHint('sundial', e); world.pulseAt(SUNDIAL_POS.x, SUNDIAL_POS.z, clock, '#C8963E', 1.1, .3); act({ type: 'pause' }); state.paused ? sfx.dusk() : sfx.dawn(); return; }
  if (drawerOpen(state) && foldP < .01 && (under.pickTab(ray) || screenDist(under.TAB, e) < 52) && !visit) { if (H('rim:drawer', under.TAB)) return; guideHint('drawer', e); openDrawer(); return; }
  if (vit.pick(ray, false) || screenDist(world.VTAB_POS, e) < 60) { if (H('rim:vitrine', world.VTAB_POS)) return; if (screenDist(world.VTAB_POS, e) < 60) world.vtabKick(clock); guideHint('vitrine', e); openVit(); return; }
  if (digTap()) return;
  { const th = ray.intersectObjects(world.cargoG.children.map(g => g.userData.hit), false)[0];
    if (th) { if (H('stack:' + th.object.parent.userData.opt.cargo, th.point)) return; guideHint('stack', e); const o = th.object.parent.userData.opt, C = world.CULT[cultureSel];
      if (!o.afford) { world.tradeTap(o.why, C.x, C.z, clock, !!visit); sfx.deny(); return; }
      act({ type: 'ship', cid: cultureSel, cargo: o.cargo }); world.tradeTap('CART SENT: ' + o.lines[0], C.x, C.z, clock, !!visit); sfx.crouch(); cultureSel = null; refreshCargo(); return; }
    const ch = ray.intersectObjects(world.cultureMeshes, false)[0];
    if (ch) { if (H('culture:' + ch.object.userData.culture, ch.point)) return; guideHint('culture', e); startVisit(ch.object.userData.culture); return; }
    const wh = ray.intersectObject(world.wsHit, false)[0];
    if (wh) { if (H('waystation', wh.point)) return; guideHint('waystation', e); const D = world.DEPOT; cultureSel = null; refreshCargo();
      if (state.carts.length >= maxCarts(state)) { world.tradeTap('ALL ' + maxCarts(state) + ' CARTS BUILT', D.x, D.z, clock, !!visit); sfx.select(); return; }
      if (!canWaystation(state)) { world.tradeTap('NEEDS ' + costText(WAYSTATION), D.x, D.z, clock, !!visit); sfx.deny(); return; }
      act({ type: 'waystation' }); world.tradeTap('WAYSTATION: CART ' + state.carts.length, D.x, D.z, clock, !!visit); sfx.build(); return; } }
  { const ph = ray.intersectObjects(world.panelMeshes, false)[0];
    if (ph) { if (H('panel:' + ph.object.userData.kind, ph.point)) return; guideHint('charter', e); const kind = ph.object.userData.kind, c = CHARTERS[kind], ch = state.charter, car = ch.carving;
      if (state.hall.level < 2) { world.panelTap(kind, 'SEALED: HALL II FIRST', clock); sfx.deny(); return; }
      if (kind === 'smith' && !state.oreSeen && ch.kind !== 'smith' && !(car && car.to === 'smith')) { world.panelTap(kind, 'BUILD A MINE FIRST', clock); sfx.deny(); return; }
      if (car) { world.panelTap(kind, car.to === kind ? 'CARVING ' + c.label + ' ' + Math.round(car.t / car.dur * 100) + '%' : 'CHISEL BUSY', clock); sfx.select(); return; }
      if (ch.kind === kind) { world.panelTap(kind, c.label + ' +' + CHARTER_BONUS * 100 + '% ' + c.res.toUpperCase(), clock); sfx.select(); return; }
      act({ type: 'charter', kind }); world.panelTap(kind, (ch.kind ? 'REFORM: ' : 'CARVE: ') + c.label + ' ' + (ch.kind ? RECARVE_T : CARVE_T) + 's', clock); sfx.crouch(); return; } }
  if (state.active !== 0 && screenDist(world.SEAL3_POS, e) < TAP_R && screenDist(world.SEAL3_POS, e) < screenDist(world.SEAL2_POS, e)) { if (H('seal:reseed', world.SEAL3_POS)) return; world.reseedTap(clock);
    if (clock < reseedArm) { const sid = state.active; reseedArm = 0; world.pulseAt(world.SEAL3_POS.x, world.SEAL3_POS.z, clock, '#7E8B5E', 1.4, .3); sfx.crouch(); startFold(() => { act({ type: 'reseed', sid }); }); return; }
    reseedArm = clock + 3.5; world.floater('TAP AGAIN: RE-SEED ' + RESEED_T + 's', new THREE.Vector3(world.SEAL3_POS.x, 1.6, world.SEAL3_POS.z - 1.2), clock, undefined, true); sfx.select(); return; }
  if (screenDist(world.SEAL_POS, e) < TAP_R || screenDist(world.SEAL2_POS, e) < TAP_R) { if (H('seal:fold', screenDist(world.SEAL_POS, e) < screenDist(world.SEAL2_POS, e) ? world.SEAL_POS : world.SEAL2_POS)) return; guideHint('seal', e); world.sealTap(clock);
    if (canFold(state)) { startFold(); return; }
    world.floater('NEEDS ' + matureNeeds(state)[0], new THREE.Vector3(0, 1.5, PLINTH.z1 - 1.4), clock, undefined, true); sfx.deny(); return; }
  { const rf = state.refinery, near = screenDist(world.sitePosV(), e) < 54, hs = pixelToHex(...(g => g ? [g.x, g.z] : [99, 99])(groundHit())), onSite = hexAt(state, hs.q, hs.r)?.site;
    if (near || onSite) { if (H('refinery', world.sitePosV())) return; guideHint('refinery', e); const g = rf.good;
      world.refineryTap(rf.on && g ? 'REFINERY: ' + CHARTERS[g].good.toUpperCase() + ' ' + rf.goods + '/' + GOODS_CAP : 'REFINERY: CARVE A CHARTER', clock); sfx.select(); return; } }
  const pegHits = ray.intersectObjects(world.pegs.children.map(g => g.userData.hit), false);
  if (pegHits.length) {
    const o = pegHits[0].object.parent.userData.peg; if (H('peg:' + o.kind, pegHits[0].point)) return; guideHint('pegs', e);
    if (!o.afford) { world.shakePegs(clock); sfx.deny(); return; }
    act(o.action); world.pulse(o.q0, o.r0, clock, '#7E8B5E'); if (o.action.type === 'clear') sfx.crouch(); refreshPegs(); return;
  }
  const vh = ray.intersectObjects(world.vill.map(v => v.userData.hit), false);
  if (vh.length) {
    const id = world.vill.findIndex(v => v.userData.hit === vh[0].object); if (H('villager:' + id, vh[0].point)) return; guideHint('villager', e); world.hopVillager(id, clock); const vp = world.vill[id].position, vv = state.villagers[id]; world.pulseAt(vp.x, vp.z, clock, '#C8963E', 1.1, vp.y + .05); world.pulseAt(vp.x, vp.z, clock + .12, '#D9CBB0', .8, vp.y + .05); world.floater(vv.task === 'work' ? 'WORKING' : vv.target ? 'ON THE WAY' : 'READY', new THREE.Vector3(vp.x, vp.y + 1.5, vp.z), clock);
    if (selected && ['meadow', 'forest', 'rock'].includes(hexAt(state, selected.q, selected.r).terrain)) {
      act({ type: 'assign', id, q: selected.q, r: selected.r }); world.pulse(selected.q, selected.r, clock); sfx.crouch();
    }
    return;
  }
  const p = groundHit(); if (!p) return;
  { const t = pixelToHex(p.x, p.z); if (H(hexAt(state, t.q, t.r) ? 'hex:' + t.q + ',' + t.r : 'none', p)) return; }
  if (cultureSel) { cultureSel = null; refreshCargo(); }
  world.pulseAt(p.x, p.z, clock, '#C8963E', 1.0, .32); world.pulseAt(p.x, p.z, clock + .12, '#D9CBB0', .7, .32);
  const h = pixelToHex(p.x, p.z), hex = hexAt(state, h.q, h.r);
  if (!hex || (selected && selected.q === h.q && selected.r === h.r)) selected = null; else { selected = { q: h.q, r: h.r }; world.pulse(h.q, h.r, clock, '#D9CBB0'); sfx.select(); world.floater(({ meadow: 'MEADOW', forest: 'FOREST', rock: 'ROCK', plain: hex.building ? 'BUILT' : 'PLAIN' })[hex.terrain] || '', new THREE.Vector3(p.x, 1.4, p.z), clock); }
  refreshPegs();
  if (selected) guideHint(h.q === 0 && h.r === 0 ? 'hall' : world.pegs.children.length ? 'pegs' : 'hex', e);
}

const CNAME = { grain: 'GRAIN', timber: 'TIMBER', stone: 'STONE', ore: 'ORE' };
function refreshCargo() {
  if (!cultureSel) { world.showCargo(null, [], clock); return; }
  const s = state, free = !!idleCart(s), cu = s.cultures.find(x => x.id === cultureSel), o = cu.order, list = CARGOS.filter(c => (c !== 'goods' || s.refinery.on) && (c !== 'ore' || s.oreSeen)).map(c => { const n = Math.min(CART_CAP, cargoAvail(s, c));
    return { cargo: c, n, afford: canShip(s, cultureSel, c), why: !free ? 'NO CART FREE' : 'NONE TO SEND',
      lines: [c === 'goods' ? CHARTERS[s.refinery.good].good.toUpperCase() : CNAME[c], stanceOf(cu) === 'teach' ? 'x' + n + ' = +' + unitValue(c, n) + ' LORE' : stanceOf(cu) === 'garrison' ? 'x' + n + (cargoRes(s, c) === 'grain' ? ' = +' + n + ' FOOD' : ' = NO FOOD') : 'x' + n + ' = ' + (n ? payFor(s, cultureSel, c, n) : 0) + (o && !o.done && o.cargo === c ? ' +50%' : '')] }; });
  world.showCargo(cultureSel, list, clock);
}
// build/act menu: option pegs stand on neighbouring hexes
function optionsFor(h) {
  const s = state, opts = [];
  const bopt = kind => ({ kind, action: { type: 'build', q: h.q, r: h.r, kind }, afford: canAfford(s, kind),
    lines: [BUILDINGS[kind].label, costText(COSTS[kind]) + (adjPct(s, kind, h) ? ` +${adjPct(s, kind, h)}%` : '')] });
  if (h.q === 0 && h.r === 0) {
    if (canUpgrade(s)) { const nl = s.hall.level + 1; opts.push({ kind: 'upgrade', action: { type: 'upgrade' }, afford: costOk(s, HALL[nl].cost), lines: ['HALL ' + ['', 'I', 'II', 'III'][nl], (c => `${c.timber}t ${c.stone}s ${c.grain}g`)(HALL[nl].cost)] }); }
  } else if (h.site) {
  } else if (h.building) {
    if (canRaze(s, h.q, h.r)) opts.push({ kind: 'raze', action: { type: 'raze', q: h.q, r: h.r }, afford: true, lines: ['RAZE', 'refunds all'] });
  } else if (inReach(s, h) && h.clear == null) {
    for (const k of Object.keys(BUILDINGS)) if (canBuild(s, h.q, h.r, k)) opts.push(bopt(k));
    if (canClear(s, h.q, h.r)) opts.push({ kind: 'clear', action: { type: 'clear', q: h.q, r: h.r }, afford: true, lines: ['CLEAR', `${CLEAR_T}s  +${CLEAR_PAY} timber`] });
  }
  return opts;
}
function refreshPegs() {
  world.pegs.clear(); if (!selected) return;
  const h = hexAt(state, selected.q, selected.r), opts = optionsFor(h); if (!opts.length) return;
  const nb = [[-1, 0], [1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([dq, dr]) => hexAt(state, h.q + dq, h.r + dr)).filter(Boolean);
  const spots = [...nb.filter(n => !n.building && (n.q || n.r)), ...nb.filter(n => n.building || (!n.q && !n.r))];
  // favour the south side so tags read toward the camera
  spots.sort((a, b) => (b.r + b.q * .01) - (a.r + a.q * .01));
  const hallSpots = { upgrade: [-2, 1] };
  world.showPegs(opts.map((o, i) => { const hs = h.q === 0 && h.r === 0 && hallSpots[o.kind], sp = hs ? { q: hs[0], r: hs[1] } : spots[i % spots.length]; return { ...o, hall: !!hs, q: sp.q, r: sp.r, q0: h.q, r0: h.r }; }), clock);
}

// First-session onboarding lives in the world: a breathing ring shows the next obvious move, and vanishes once the player does it.
function hintFor(s) {
  if (s.hexes.some(h => h.building) || s.paused) return null;
  const work = s.villagers.some(v => v.target);
  const sel = selected && hexAt(s, selected.q, selected.r);
  const meadow = s.hexes.find(h => h.terrain === 'meadow' && inReach(s, h)) || s.hexes.find(h => h.terrain === 'meadow');
  if (!work) {
    if (sel && ['meadow', 'forest', 'rock'].includes(sel.terrain)) return { villager: s.villagers.findIndex(v => v.task === 'idle') };
    return { hex: meadow };
  }
  if (canAfford(s, 'farm')) {
    if (sel && sel.terrain === 'meadow' && inReach(s, sel)) return { pegs: true };
    return { hex: meadow };
  }
  return null;
}
let nextGust = INTRO + 1.5, introRip = false, reseedArm = 0;
let clock = startView || foldP === 1 ? INTRO : 0, last = performance.now(), lastSig = '', saveT = 0;
const sigOf = () => JSON.stringify(state.stock) + state.hall.level + [state.charter.kind, state.charter.carving && state.charter.carving.to, state.refinery.on, state.refinery.goods, state.carts.map(c => c.ph).join('')].join() + state.cultures.map(c => Object.values(c.price).map(v => Math.round(v * 10)).join('.') + (c.order ? c.order.cargo + (c.order.done ? 1 : 0) : '')).join() + state.hexes.map(h => (h.building || '-') + h.terrain[0] + (h.clear != null ? 'c' : '') + (h.razing != null ? 'r' : '')).join('');
let saltN = state.salt ? (state.salt.camp ? 1 + state.salt.claims.length : 0) : 0;
let cvSeen = {}, visitId = null, trkSeen = state.region ? state.region.trkN || 0 : 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
  act({ type: 'tick', dt }); synd.frame(dt, state.paused); rsynd.frame(dt, state.paused); stanceTick(dt);
  { const nb = state.blueprints || 0; if (nb > bpSeen) { world.rackKick(clock); sfx.order(); world.floater('+' + (nb - bpSeen) + ' SCROLL', new THREE.Vector3(RACK_POS.x + .6, 1.6, RACK_POS.z - .6), clock, undefined, true); } bpSeen = nb;
    const ns = state.cultures.reduce((n, c) => n + (c.stolen || []).length, 0); if (ns > stolenSeen) { const cu = state.cultures.find(c => (c.stolen || []).length && STEAL[c.id] && c.stolen.includes(STEAL[c.id].id) && true), l = Object.values(STEAL).filter(x => state.cultures.some(c => (c.stolen || []).includes(x.id))).pop(); sfx.stage(); world.floater('STOLEN: ' + (l ? l.label : 'BLUEPRINT'), new THREE.Vector3(0, 1.6, visit ? world.CULT[visit].z + 1.8 : -7), clock, undefined, true); } stolenSeen = ns; } { const n = state.region ? state.region.trkN || 0 : 0; if (n > trkSeen) { sfx.trickle(); } trkSeen = n; }
  { const n = state.salt && state.salt.camp ? 1 + state.salt.claims.length : 0; if (n > saltN) { if (saltN === 0) { world.floater('SALT CARAVANS HAVE ARRIVED', new THREE.Vector3(0, 1.5, PLINTH.z1 - 1.4), clock, undefined, true); sfx.saltCamp(); } else { const c = state.salt.claims[state.salt.claims.length - 1], tl = c && state.region.tiles.find(t => t.q === c.q && t.r === c.r); if (tl && foldP > .9) { region.say('SALT CLAIMS', tl, clock); region.tapTile(tl, clock); } sfx.saltClaim(); } } saltN = n; }
 { const sl = state.salt, cv = sl ? sl.caravans : [];
    for (const c of cv) { const seen = cvSeen[c.id] || 0, res = c.fight && c.fight.res ? 2 : c.fight ? 1 : 0;
      if (!seen && foldP > .9) c.trade ? sfx.traders() : sfx.horn();
      if (foldP > .9 && c.ph === 'walk' && cvSeen['i' + c.id] !== c.i) { sfx.hoof(); } cvSeen['i' + c.id] = c.i;
      if (c.traded && !cvSeen['t' + c.id]) { cvSeen['t' + c.id] = 1; if (foldP > .9) sfx.coin(); }
      if (res > seen - 1) { if (res === 1 && foldP > .9) sfx.clash(); if (res === 2) { const F = c.fight, tl = state.region.tiles.find(t => t.q === F.q && t.r === F.r); if (foldP > .9 && tl) region.say(F.win ? 'HELD  +' + (F.cmd ? 2 : 1) + ' SCROLL' + (F.cmd ? 'S' : '') : 'ROAD BLOCKED', tl, clock); if (!F.cmd) setTimeout(() => F.win ? sfx.held() : sfx.broke(), 650); } }
      cvSeen[c.id] = 1 + res; }
    { const of = state.salt && state.salt.offer ? state.salt.offer.id : null; if (of != null && of !== cvSeen.of && foldP > .9) sfx.offer(); cvSeen.of = of; }
    const nb = (state.blocks || []).length; if (nb > (cvSeen.nb || 0) && foldP > .9) sfx.logdrop(); cvSeen.nb = nb; }
  if (state.sea && state.sea.on && !seaSeen) { seaSeen = true; sfx.flood(); world.floater('THE GALLERY FLOODS', new THREE.Vector3(0, 1.5, PLINTH.z1 - 1.4), clock, undefined, true); if (inRegion()) seaPull = rcam.dist * 1.6; else fitRegion(); }
  { const pn = state.sea ? state.sea.pearls || 0 : 0; if (pn > pearlsSeen && foldP > .9) { const L = state.sea.last, sh = L && state.sea.ships.find(x => x.id === L.id), q = sh && region.sea.quayPos(sh.q, sh.r); sfx.coin(); if (q) region.sayXZ('+' + (pn - pearlsSeen) + ' PEARLS', q.x, q.z, clock, 3.2); } pearlsSeen = pn; }
  setBeds(drOpen, !!(state.sea && state.sea.on), foldP > .9 && inRegion());
  if (seaPull) { rcam.dist += (seaPull - rcam.dist) * Math.min(1, dt * 1.6); rcam.max = Math.max(rcam.max, seaPull * 1.5); if (Math.abs(seaPull - rcam.dist) < .1) { rcam.min = Math.min(rcam.min, rcam.dist * .3); seaPull = null; } }
  if (!introRip && clock > .6) { introRip = true; world.ripple(clock); sfx.gust(); }
  if (clock > nextGust && !state.paused) { nextGust = clock + 6 + Math.random() * 4; world.ripple(clock); sfx.gust(); }
  world.setHint(null); // the old breathing ring gave way to the chalk marks (src/guide-view.js)
  const sg = sigOf(); if (sg !== lastSig) { lastSig = sg; if (selected) refreshPegs(); if (cultureSel) refreshCargo(); }
  duskT = clamp(duskT + (state.paused ? 1 : -1) * dt / 1.2, 0, 1);
  saveT += dt; if (saveT > 5) { saveT = 0; save(); }
  if (visit) visitId = visit; else if (vu <= 0) visitId = null;
  vu = clamp(vu + (visit ? 1 : -1) * dt / 1.2, 0, 1);
  if (visit && vu >= 1 && cultureSel !== visit) { cultureSel = visit; refreshCargo(); }
  const u = easeInOut(clamp(clock / INTRO, 0, 1));
  let c = clock >= INTRO ? cam : introRig(clock / INTRO);
  if (vu > 0 && visitId) { const V = visitRig(visitId), e = easeInOut(vu), L = Math.sin(vu * Math.PI);
    c = { x: c.x + (V.x - c.x) * e, y: c.y + (V.y - c.y) * e + L * 2.5, z: c.z + (V.z - c.z) * e, pitch: c.pitch + (V.pitch - c.pitch) * e - L * 6, dist: c.dist + (V.dist - c.dist) * e + L * c.dist * .22 }; }
  cmdU = clamp(cmdU + (state.command ? 1 : -1) * dt / 1.2, 0, 1);
  if (pendingSwap && foldP > .45) { swapDissolve(pendingSwap); pendingSwap = null; }
  if (disDir) { dis = clamp(dis + disDir * dt / .5, 0, 1); if (disDir > 0 && dis >= 1) { disFn && disFn(); disFn = null; disDir = -1; } else if (disDir < 0 && dis <= 0) disDir = 0; }
  region.setDust(easeInOut(dis));
  if (foldP !== foldTo) foldP = clamp(foldP + Math.sign(foldTo - foldP) * dt / (foldTo > foldP ? FOLD_T : UNFOLD_T), 0, 1) , foldP = Math.abs(foldTo - foldP) < .0005 ? foldTo : foldP;
  if (inRegion()) { const ef = easeInOut(foldP), L = Math.sin(foldP * Math.PI);
    c = { x: c.x + (rcam.x - c.x) * ef, y: c.y + (rcam.y - c.y) * ef + L * 3, z: c.z + (rcam.z - c.z) * ef, pitch: c.pitch + (rcam.pitch - c.pitch) * ef - L * 4, dist: (c.dist + (rcam.dist - c.dist) * ef) * (1 + L * .1) };}
  if (cmdU > 0) { const B = boardRig(), e = easeInOut(cmdU), L = Math.sin(cmdU * Math.PI); c = { x: c.x + (B.x - c.x) * e, y: c.y + (B.y - c.y) * e + L * 2.5, z: c.z + (B.z - c.z) * e, pitch: c.pitch + (B.pitch - c.pitch) * e - L * 5, dist: c.dist + (B.dist - c.dist) * e }; }
  drU = clamp(drU + (drOpen ? 1 : -1) * dt / 1.2, 0, 1);
  if (drU > 0) { const a = VW() / VH(), tn = Math.tan(camera.fov * Math.PI / 360), D = { x: 0, y: UN.y0 - .5, z: under.zOpen + .4, pitch: 58, dist: (UN.hw + .6) / (tn * Math.min(a, 1)) }, e = easeInOut(drU), L = Math.sin(drU * Math.PI);
    c = { x: c.x + (D.x - c.x) * e, y: c.y + (D.y - c.y) * e + L * 2, z: c.z + (D.z - c.z) * e, pitch: c.pitch + (D.pitch - c.pitch) * e - L * 5, dist: c.dist + (D.dist - c.dist) * e + L * c.dist * .1 }; }
  vitU = clamp(vitU + (vitOpen ? 1 : -1) * dt / 1.2, 0, 1);
  if (vitU > 0) { const V = vitRig(), e = easeInOut(vitU), L = Math.sin(vitU * Math.PI); c = { x: c.x + (V.x - c.x) * e, y: c.y + (V.y - c.y) * e + L * 2, z: c.z + (V.z - c.z) * e, pitch: c.pitch + (V.pitch - c.pitch) * e - L * 5, dist: c.dist + (V.dist - c.dist) * e + L * c.dist * .12 }; }
  pageU = pageU < hallPage ? Math.min(hallPage, pageU + dt / 1.1) : Math.max(hallPage, pageU - dt / 1.1);
  hallU = clamp(hallU + (hallOpen ? 1 : -1) * dt / 1.4, 0, 1); synd.setOnScreen(hallU > .5);
  if (hallU > 0) { const a = VW() / VH(), tn = Math.tan(camera.fov * Math.PI / 360), H = { x: HALLV.x + pageX(pageU), y: -world.PH + 1.2, z: HALLV.z + pageZ(pageU), pitch: pagePitch(pageU), dist: Math.max(6.1 / (tn * Math.min(a, 1)), 9.2 / tn) }, e = easeInOut(hallU), L = Math.sin(hallU * Math.PI), cr = hall.crane; H.y += cr * 4.5; H.pitch -= cr * 7; H.dist *= 1 + cr * .14;
    c = { x: c.x + (H.x - c.x) * e, y: c.y + (H.y - c.y) * e + L * 3, z: c.z + (H.z - c.z) * e, pitch: c.pitch + (H.pitch - c.pitch) * e - L * 5, dist: c.dist + (H.dist - c.dist) * e + L * c.dist * .08 }; }
  applyCam(c);
  { camera.updateMatrixWorld(); const a = Math.max(clamp((vu - .55) / .45, 0, 1), clamp((drU - .55) / .45, 0, 1), clamp((hallU - .55) / .45, 0, 1)), k = c.dist * Math.tan(camera.fov * Math.PI / 360) * 2 / VH(), nx = VW() < 600 ? -.5 : -.7;
    ray.setFromCamera(new THREE.Vector2(nx, -.74), camera); const h = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -.5), arrowV);
    if (h) world.setArrow(arrowV.x, arrowV.z, 84 * k, a, clock); else world.setArrow(0, 0, 1, 0, clock); }
  if (visitId) { ray.setFromCamera(new THREE.Vector2(VW() < 600 ? .34 : .3, -.88), camera); const th = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -.3), new THREE.Vector3()), k2 = c.dist * Math.tan(camera.fov * Math.PI / 360) * 2 / VH();
    if (th) world.setToastAnchor(th.x, .3, th.z, 188 * k2 / 3, (90 - c.pitch) * Math.PI / 180); }
  world.setFold(foldP); world.setFocus(CENTER_Z * (1 - easeInOut(foldP)) * (1 - easeInOut(hallU)) + 6 * easeInOut(drU) + HALLV.z * easeInOut(hallU), 16 + 16 * easeInOut(foldP) * (1 - .5 * easeInOut(hallU)), easeInOut(foldP), (HALLV.x + pageX(pageU)) * easeInOut(hallU));
  hall.sync(state, dt, clock, foldP, easeInOut(hallU), hallOpen, pageU); region.sync(state, dt, clock, foldP, { cmdU });
  for (const q of hall.cues()) { if (q === 'bell') sfx.bell(); else if (q === 'chisel') sfx.chisel(); else if (q === 'done') { act({ type: 'rankseen' }); save(); } }
  if (state.exhibition && state.exhibition.season !== seasonSeen) { seasonSeen = state.exhibition.season; if (hallOpen) setPage(4); else sfx.bell(); save(); } // the season ends: the bell rings (in the Grand Hall it is the ceremony)
  digs.sync(state, dt, clock, selected, foldP); if (drSel && (!drOpen || !belowHex(state, drSel.q, drSel.r))) drSel = null; if (drSel) { const h = belowHex(state, drSel.q, drSel.r); if (!h.b) for (const o of drSel.opts) o.afford = canBuildBelow(state, h.q, h.r, o.kind); }
  under.sync(state, dt, clock, drU, foldP, { sel: drSel, emit: q => sfx[q] && sfx[q]() });
  { const o = Math.floor(state.stock.ore || 0); if (oreN >= 0 && o > oreN) { const from = drU > .5 ? under.hexW(0, 0, .6) : under.TAB; for (let i = 0; i < Math.min(3, o - oreN); i++) world.flyOre(from, clock + .15 + i * .1); } oreN = o; }
  { const n = exploredCount(state); if (litN >= 0 && n > litN) { const l = state.below.lit[state.below.lit.length - 1].split(',').map(Number), h = belowHex(state, l[0], l[1]); under.kickTab(clock); sfx.reveal(h && h.k); if (h && drU > .5) { const W = under.hexW(h.q, h.r, 0); world.floater('REVEALED: ' + BELOW_LABEL[h.k], new THREE.Vector3(W.x, W.y + 1.1, W.z), clock, undefined, true); world.pulseAt(W.x, W.z, clock, '#C8963E', 1.4 * .8, W.y + .1); } save(); } litN = n; } vit.sync(state, dt, clock, vitOpen);
  { const R = state.relics; if ((R.seq || 0) > seqSeen) { if (R.last && R.last.src === 'dig') vit.flashSlot(R.last.id, clock + .8); seqSeen = R.seq; world.vtabKick(clock); sfx.vtab(); } }
  world.setSun(from.sun + (35 - from.sun) * u);
  world.sync(state, dt, clock, selected, { vtabGlow: (state.relics.seq || 0) > (state.relics.seen || 0), visit: visitId ? { id: visitId, e: easeInOut(vu) } : null, preview, dusk: easeInOut(duskT), ledger, bp, fold: foldP, mature: canFold(state), reseedable: state.active !== 0 && state.scale === 'tile', reseedArmed: clock < reseedArm, status, muted: state.muted });
  // P9 M4b: on a fresh save the Founding Book opens itself once on chapter I, shortly after the opening shot lands (a tap closes it; nothing is gated)
  if (state.guide && !state.guide.hints.book && !state.guide.broken.length && plainView() && clock > INTRO + 1.0 && !guideV.opened) { act({ type: 'guidehint', id: 'book' }); guideV.open(state, clock); save(); }
  guideV.sync(state, dt, clock, { plain: plainView(), clockOK: clock > INTRO, target: chalkTarget });
  for (const m of mergers) m.update();
  renderer.shadowMap.autoUpdate = !((foldP > .001 && foldP < .999) || disDir); // the shadow map holds still while the camera folds between scales (about 2s of static shadows, half the draw calls)
  renderer.render(world.scene, camera);
  if (dbg) dbg.frame(now, renderer);
  requestAnimationFrame(frame);
}
addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
setMuted(!!state.muted, true);
requestAnimationFrame(frame);
window.__game = { get lastHit() { return lastHit; }, set dry(v) { dry = !!v; }, get dry() { return dry; }, guideV, rimMerge, mergers, mergeStats, camera, get visitNow() { return visit; }, get stancePreview() { return preview; }, get cultureSelNow() { return cultureSel; }, get ledgerNow() { return ledger; }, pts: { SUNDIAL_POS, LEDGER_POS, BELL_POS, RACK_POS }, VW, VH, setPage, rsynd, get hallPage() { return hallPage; }, hall, openHall, closeHall, get hallU() { return hallU; }, synd, sites: () => fisherySites(state), under, openDrawer, closeDrawer, get drU() { return drU; }, vit, digs, openVit, closeVit: () => { vitOpen = false; }, squadMoves: id => squadMoves(state, id), get cmdU() { return cmdU; }, visit: k => startVisit(k), setBp: v => { bp = !!v; }, get clock() { return clock; }, canRoad: (q, r) => canRoad(state, q, r), region, swapDissolve, canFound: (q, r) => canFound(state, q, r), enterTile: tl => endFold(tl.sid), cam, rcam, startFold, endFold, get foldP() { return foldP; }, get state() { return state; }, act, select: (q, r) => { selected = { q, r }; refreshPegs(); }, save, world };
