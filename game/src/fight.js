// A landing, played in rounds on a small field. Pure rules on plain JSON: nothing here is random once a fight has begun.
// Skarn shows what it will do before you move. Every blow is aimed from where the raider stands, so moving a raider moves its blow.
export const W = 6, H = 8, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const CREW = {
  shields: { name: 'Shield hand', hp: 4, move: 3, act: 'Shove', does: 'Shoves the raider in front of it one tile, for 1 heart.', best: 'Water, rocks and other raiders are all good things to be shoved into.', third: 'Shoves two tiles.' },
  axes:    { name: 'Axe hand', hp: 3, move: 3, act: 'Strike', does: 'Strikes beside it for 2 hearts. Can also fell a tree, for 2 hearts to whoever stands behind it.', best: 'A raider that has gone home strikes nobody.', third: 'Strikes for 3 hearts.' },
  nets:    { name: 'Net hand', hp: 3, move: 3, act: 'Net', does: 'Throws a net up to 3 tiles in a line. The raider can not strike or walk this round.', best: 'Stops the one blow you can not get away from. Nobody falls for it twice in a row.', third: 'Pulls the raider one tile closer, too.' },
  bows:    { name: 'Archer', hp: 2, move: 3, act: 'Shoot', does: 'Shoots 2 to 6 tiles in a line, over trees. 1 heart, and pushes the raider back one tile.', best: 'Stay far away, and aim at raiders near the water.', third: 'Hits for 2 hearts.' },
};
export const FOES = {
  raider:  { name: 'Raider', hp: 2, move: 3, dmg: 1, cost: 2, does: 'Strikes one tile beside it.' },
  slinger: { name: 'Slinger', hp: 1, move: 2, dmg: 1, cost: 2, does: 'Throws a stone 2 to 4 tiles in a line, over everything.' },
  spear:   { name: 'Spear raider', hp: 2, move: 2, dmg: 1, cost: 3, does: 'Strikes two tiles in a line.' },
  breaker: { name: 'Breaker', hp: 4, move: 2, dmg: 2, cost: 4, does: 'Slow, and strikes one tile for 2 hearts.' },
  chief:   { name: 'The chief', hp: 8, move: 2, dmg: 1, cost: 6, does: 'Strikes every tile around it.' },
};
export const copy = f => JSON.parse(JSON.stringify(f));
const rnd = f => { f.seed = (f.seed * 16807) % 2147483647; return (f.seed - 1) / 2147483646; };
export const inside = (c, r) => c >= 0 && r >= 0 && c < W && r < H;
export const ground = (f, c, r) => inside(c, r) ? f.t[r][c] : '#';
export const unit = (f, id) => f.units.find(u => u.id === id);
export const who = (f, c, r) => f.units.find(u => u.c === c && u.r === r);
export const thing = (f, c, r) => f.things.find(q => q.c === c && q.r === r && (q.hp > 0 || q.k !== 'boat'));
export const us = f => f.units.filter(u => u.side === 'us'), them = f => f.units.filter(u => u.side === 'them');
export const free = (f, c, r) => ground(f, c, r) === '.' && !thing(f, c, r) && !who(f, c, r);
const set = (f, c, r, k) => { f.t[r] = f.t[r].slice(0, c) + k + f.t[r].slice(c + 1); };
const say = (f, e) => f.log?.push(e);

// spec: { t, goal: clear|guard|fetch|chief, rounds, crews: [{k, hp, move, rank, c, r}], foes: [{k, c, r}], things: [{k, c, r, hp}], waves: [[k, ...], ...], doors: [[c, r]], home: [[c, r]], seed }
export function start(q) { let id = 1; const f = { t: [...q.t], goal: q.goal, rounds: q.rounds, round: 1, units: [], things: q.things.map(x => ({ ...x, max: x.hp })), waves: q.waves || [], doors: q.doors || [], home: q.home || [], land: [], seed: q.seed || 7, out: [], done: null, log: [] };
  for (const u of q.crews) f.units.push({ id: id++, side: 'us', ...u, max: u.hp }); for (const u of q.foes) f.units.push({ id: id++, side: 'them', hp: FOES[u.k].hp, max: FOES[u.k].hp, move: FOES[u.k].move, ...u });
  plan(f); f.log = []; return f; }

// ---------- where somebody can walk ----------
export function reach(f, u, steps = u.move) { const best = new Map([[u.c + ',' + u.r, null]]), q = [[u.c, u.r, 0]], L = [[u.c, u.r]];
  while (q.length) { const [c, r, n] = q.shift(); if (n >= steps) continue; for (const [a, b] of DIRS) { const x = c + a, y = r + b, k = x + ',' + y; if (best.has(k) || ground(f, x, y) !== '.' || blocks(f, x, y)) continue; const w = who(f, x, y); if (w && w.side !== u.side) continue; best.set(k, [c, r]); if (!w) L.push([x, y]); q.push([x, y, n + 1]); } }
  L.back = best; return L; }
const blocks = (f, c, r) => { const q = thing(f, c, r); return q && q.k !== 'prize'; };
export function route(f, u, c, r) { const back = reach(f, u, 9).back, L = []; let p = [c, r]; while (p) { L.unshift(p); p = back.get(p.join()); } return L; }

// ---------- blows ----------
export function aimed(f, u) { // the tiles a raider is about to strike, from where it stands now
  if (!u.aim || u.stuck) return []; const [a, b] = u.aim.d || [0, 0]; if (u.k === 'chief') return DIRS.map(([x, y]) => [u.c + x, u.r + y]).filter(p => inside(...p)); if (u.k === 'slinger') { const p = [u.c + a * u.aim.n, u.r + b * u.aim.n]; return inside(...p) ? [p] : []; }
  const L = []; for (let i = 1; i <= (u.k === 'spear' ? 2 : 1); i++) { const p = [u.c + a * i, u.r + b * i]; if (!inside(...p)) break; L.push(p); if ('T^'.includes(ground(f, ...p)) || blocks(f, ...p)) break; } return L; }
export const threat = f => { const m = {}; for (const u of them(f)) for (const p of aimed(f, u)) m[p.join()] = (m[p.join()] || 0) + FOES[u.k].dmg; return m; };
function gone(f, u, how) { f.units = f.units.filter(x => x !== u); say(f, { e: how, id: u.id, c: u.c, r: u.r }); if (u.side === 'us') f.out.push(u.k); if (u.load) { const p = f.things.find(q => q.k === 'prize'); p.held = 0; if (how === 'swim') { const [c, r] = f.prizeAt; p.c = c; p.r = r; } else { p.c = u.c; p.r = u.r; } } }
function hurt(f, u, n) { u.hp -= n; say(f, { e: 'hurt', id: u.id, n, c: u.c, r: u.r }); if (u.hp <= 0) gone(f, u, 'flee'); }
const strike = (f, c, r, n) => { const u = who(f, c, r), q = thing(f, c, r); if (u) hurt(f, u, n); else if (q && q.hp > 0 && q.k !== 'prize') { q.hp = Math.max(0, q.hp - n); say(f, { e: 'crack', c, r, n }); } };
function push(f, u, [a, b], n = 1) { while (n-- > 0 && f.units.includes(u)) { const c = u.c + a, r = u.r + b, t = ground(f, c, r), w = who(f, c, r); if (w || t !== '.' && t !== '~' || blocks(f, c, r)) { say(f, { e: 'bump', id: u.id, a, b }); hurt(f, u, 1); if (w) hurt(f, w, 1); return; } const boat = thing(f, c, r); if (boat && boat.k !== 'prize') return; say(f, { e: 'push', id: u.id, from: [u.c, u.r], to: [c, r] }); u.c = c; u.r = r; if (t === '~') { gone(f, u, 'swim'); return; } } }

// ---------- what a crew can do from where it stands ----------
export function targets(f, u) { if (u.side !== 'us' || u.acted || u.load || f.done) return []; const L = []; for (const d of DIRS) { const [a, b] = d;
    if (u.k === 'shields' || u.k === 'axes') { const c = u.c + a, r = u.r + b, w = who(f, c, r); if (w?.side === 'them') L.push({ c, r, d, id: w.id }); else if (u.k === 'axes' && ground(f, c, r) === 'T') L.push({ c, r, d, tree: 1 }); }
    else for (let i = 1; i <= (u.k === 'nets' ? 3 : 6); i++) { const c = u.c + a * i, r = u.r + b * i, t = ground(f, c, r); if (t === '#' || t === '^' || (u.k === 'nets' && t === 'T')) break; const w = who(f, c, r); if (w) { if (w.side === 'them' && (u.k === 'nets' ? !w.wary : i > 1)) L.push({ c, r, d, id: w.id }); break; } if (blocks(f, c, r)) break; } } return L; }
export function walk(f, u, c, r) { if (u.moved || u.acted || f.done || !reach(f, u).some(p => p[0] === c && p[1] === r)) return false; say(f, { e: 'walk', id: u.id, way: route(f, u, c, r) }); u.c = c; u.r = r; u.moved = 1; const p = f.things.find(q => q.k === 'prize' && !q.held); if (p && p.c === c && p.r === r) { p.held = u.id; u.load = 1; say(f, { e: 'take', id: u.id, c, r }); } check(f); return true; }
export function act(f, u, c, r) { const q = targets(f, u).find(x => x.c === c && x.r === r); if (!q) return false; u.acted = 1; u.moved = 1; const top = u.rank > 2, w = q.id && unit(f, q.id); say(f, { e: 'act', id: u.id, k: u.k, c, r });
  if (q.tree) { set(f, c, r, '.'); const x = c + q.d[0], y = r + q.d[1]; say(f, { e: 'fell', c, r, d: q.d }); strike(f, x, y, 2); }
  else if (u.k === 'shields') { w.hp -= 1; say(f, { e: 'hurt', id: w.id, n: 1, c, r }); push(f, w, q.d, top ? 2 : 1); if (w.hp <= 0 && f.units.includes(w)) gone(f, w, 'flee'); }
  else if (u.k === 'axes') hurt(f, w, top ? 3 : 2);
  else if (u.k === 'bows') { w.hp -= top ? 2 : 1; say(f, { e: 'hurt', id: w.id, n: top ? 2 : 1, c, r }); push(f, w, q.d); if (w.hp <= 0 && f.units.includes(w)) gone(f, w, 'flee'); }
  else { w.stuck = 1; w.wary = 2; say(f, { e: 'net', id: w.id }); if (top && Math.abs(w.c - u.c) + Math.abs(w.r - u.r) > 1) push(f, w, [-q.d[0], -q.d[1]]); }
  check(f); return true; }

function check(f) { if (f.done) return; const boats = f.things.filter(q => q.k === 'boat'), mark = f.things.find(q => q.k === 'mark'), foes = them(f); const end = (d, why) => { f.done = d; f.why = why; say(f, { e: 'done', d }); };
  if (!us(f).length) return end('lost', 'crew'); if (f.goal === 'guard' && mark && mark.hp <= 0) return end('lost', 'mark'); if (boats.length && boats.every(q => q.hp <= 0)) return end('lost', 'boats');
  if (f.goal === 'chief' && !foes.some(u => u.k === 'chief')) return end('won'); if (f.goal === 'fetch') { const u = us(f).find(x => x.load); if (u && f.home.some(p => p[0] === u.c && p[1] === u.r)) return end('won'); }
  if (f.goal !== 'chief' && f.goal !== 'fetch' && !foes.length && !f.land.length && !f.waves.length) return end('won'); }

// ---------- the end of a round: blows land, boats come in, and Skarn makes its next plan ----------
export function blows(f) { for (const u of them(f).slice()) { if (!f.units.includes(u)) continue; const L = aimed(f, u); if (L.length) { say(f, { e: 'strike', id: u.id, k: u.k, at: L }); for (const p of L) strike(f, ...p, FOES[u.k].dmg); } if (f.done) return; } }
export function endRound(f) { if (f.done) return f; blows(f); check(f); if (f.done) return f; if (f.round >= f.rounds) { f.done = f.goal === 'guard' ? 'won' : 'lost'; f.why = 'dusk'; say(f, { e: 'done', d: f.done }); return f; }
  for (const q of f.land) { const w = who(f, q.c, q.r); if (w) { say(f, { e: 'bump', id: w.id, a: 0, b: 0 }); hurt(f, w, 1); } else { const u = { id: Math.max(50, ...f.units.map(x => x.id)) + 1, side: 'them', k: q.k, c: q.c, r: q.r, hp: FOES[q.k].hp, max: FOES[q.k].hp, move: FOES[q.k].move }; f.units.push(u); say(f, { e: 'land', id: u.id, k: u.k, c: q.c, r: q.r }); } } f.land = [];
  check(f); if (f.done) return f; f.round++; plan(f); for (const u of us(f)) u.moved = u.acted = 0; return f; }
function plan(f) { const claimed = {}, marks = f.goal === 'guard' ? f.things.filter(q => q.k === 'mark') : [], things = [...marks, ...f.things.filter(q => q.k === 'boat' && q.hp > 0)];
  for (const u of them(f)) { const stuck = u.stuck; u.stuck = 0; if (u.wary) u.wary--; u.aim = null; let best = null; const spots = stuck ? [[u.c, u.r]] : reach(f, u), from = [u.c, u.r], goals = [...us(f), ...things];
    for (const [c, r] of spots) { u.c = c; u.r = r; const near = Math.min(...goals.map(q => Math.abs(q.c - c) + Math.abs(q.r - r) - (q.load ? 2 : 0))), wet = DIRS.filter(([a, b]) => ground(f, c + a, r + b) === '~').length, lair = u.k === 'chief' ? f.things.find(q => q.k === 'mark') : null, base = (lair ? -Math.max(0, Math.abs(lair.c - c) + Math.abs(lair.r - r) - 2) * 9 : 0) - near * .8 - wet * .9 + rnd(f) * .8, aims = u.k === 'chief' ? [{ d: [0, 0] }] : DIRS.flatMap(d => u.k === 'slinger' ? [2, 3, 4].map(n => ({ d, n })) : [{ d }]);
      for (const aim of [null, ...aims]) { u.aim = aim; let s = base, hit = 0; if (aim) for (const [x, y] of aimed(f, u)) { const w = who(f, x, y), q = thing(f, x, y), dmg = FOES[u.k].dmg; if (w?.side === 'us') { hit++; s += 8 + 3 * dmg + (w.hp <= dmg ? 5 : 0) + (w.load ? 8 : 0); } else if (w && w !== u) s -= 14; else if (q && q.hp > 0 && things.includes(q)) { hit++; s += 10 + 3 * dmg + (q.hp <= dmg ? 4 : 0); } if (hit) s -= 3.5 * (claimed[x + ',' + y] || 0); } if (aim && !hit) continue; if (!best || s > best.s) best = { s, c, r, aim }; } }
    u.c = from[0]; u.r = from[1]; if (best && (best.c !== u.c || best.r !== u.r)) say(f, { e: 'walk', id: u.id, way: route(f, u, best.c, best.r) }); if (best) { u.c = best.c; u.r = best.r; u.aim = best.aim; } for (const p of aimed(f, u)) claimed[p.join()] = (claimed[p.join()] || 0) + 1; }
  const w = f.waves.shift(); if (w) { const D = f.doors.filter(p => !f.land.some(q => q.c === p[0] && q.r === p[1])); for (const k of w) { if (!D.length) break; const [c, r] = D.splice(Math.floor(rnd(f) * D.length), 1)[0]; f.land.push({ k, c, r }); } } say(f, { e: 'plan' }); }
// three stars: won, nobody had to be carried home, nothing you guard was touched
export const stars = f => f.done !== 'won' ? 0 : 1 + !f.out.length + f.things.every(q => q.k === 'prize' || q.k === 'mark' && f.goal !== 'guard' || q.hp >= q.max);
