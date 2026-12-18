// Pure logic: step(state, action) -> state. One versioned JSON object.
export const VERSION = 1;
export const RADIUS = 3;
const MAP = { // rows r=-3..3; m meadow, f forest, r rock, p plain
  '-3': [0, 'ffrr'], '-2': [-1, 'ffmmr'], '-1': [-2, 'fmmpfr'], '0': [-3, 'rfmpmff'],
  '1': [-3, 'rmmpff'], '2': [-3, 'mmpfr'], '3': [-3, 'mmff'] };
const TERRAIN = { m: 'meadow', f: 'forest', r: 'rock', p: 'plain' };
export const RES_OF = { meadow: 'grain', forest: 'timber', rock: 'stone' };
export const COSTS = { farm: { timber: 5 } };
export const HALL = { 1: { cap: 3, storage: 50, radius: 1 } };
export const WALK = 0.8, PRE = 0.25, UPKEEP = 30;

export const dist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
export const key = (q, r) => q + ',' + r;
export const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

export function newState() {
  const hexes = [];
  for (const r of Object.keys(MAP).map(Number)) {
    const [q0, row] = MAP[r];
    [...row].forEach((c, i) => hexes.push({ q: q0 + i, r, terrain: TERRAIN[c], building: null, level: 0 }));
  }
  const villagers = [0, 1, 2].map(id => ({ id, at: { q: 0, r: 0 }, next: null, target: null, task: 'idle',
    t: 0, pre: 0, work: 0, carry: null, carryT: 0 }));
  return { version: VERSION, time: 0, upk: 0, hall: { q: 0, r: 0, level: 1 }, hexes, villagers,
    stock: { grain: 10, timber: 12, stone: 0 }, surplus: { grain: 0, timber: 0, stone: 0 } };
}
export const hexAt = (s, q, r) => s.hexes.find(h => h.q === q && h.r === r);
export const caps = s => HALL[s.hall.level];
export const canAfford = (s, kind) => Object.entries(COSTS[kind]).every(([k, v]) => s.stock[k] >= v);
export function canBuild(s, q, r, kind) {
  const h = hexAt(s, q, r);
  return !!h && kind === 'farm' && h.terrain === 'meadow' && !h.building && dist(h, s.hall) <= caps(s).radius && dist(h, s.hall) > 0;
}
export const isWorkable = h => !!h && !!RES_OF[h.terrain];
export function neighboursSame(s, h) {
  if (!h.building) return 0;
  return DIRS.filter(([dq, dr]) => { const n = hexAt(s, h.q + dq, h.r + dr); return n && n.building === h.building; }).length;
}
export function yieldTime(s, h) {
  const base = h.building === 'farm' && h.terrain === 'meadow' ? 3 : 5;
  return base / (1 + Math.min(0.5, 0.25 * neighboursSame(s, h)));
}
const stepToward = (a, b) => {
  let best = null, bd = 1e9;
  for (const [dq, dr] of DIRS) { const n = { q: a.q + dq, r: a.r + dr }; const d = dist(n, b); if (d < bd) { bd = d; best = n; } }
  return best;
};

export function step(state, action) {
  const s = JSON.parse(JSON.stringify(state));
  if (action.type === 'assign') {
    const h = hexAt(s, action.q, action.r), v = s.villagers.find(v => v.id === action.id);
    if (!v || !isWorkable(h)) return s;
    v.target = { q: h.q, r: h.r }; v.carry = null;
    if (v.next) { v.task = 'walk'; return s; } // finish the current hex step, then re-route
    v.task = 'crouch'; v.pre = PRE; v.work = 0;
  } else if (action.type === 'build') {
    if (!canBuild(s, action.q, action.r, action.kind) || !canAfford(s, action.kind)) return s;
    for (const [k, c] of Object.entries(COSTS[action.kind])) s.stock[k] -= c;
    const h = hexAt(s, action.q, action.r); h.building = action.kind; h.level = 1; h.builtAt = s.time;
  } else if (action.type === 'tick') {
    const dt = Math.min(action.dt, 0.25);
    s.time += dt;
    const slow = s.stock.grain <= 0 ? 0.5 : 1;
    s.upk += dt;
    if (s.upk >= UPKEEP) { s.upk -= UPKEEP; s.stock.grain = Math.max(0, s.stock.grain - s.villagers.length); }
    for (const v of s.villagers) {
      if (v.carry) { v.carryT -= dt; if (v.carryT <= 0) v.carry = null; }
      if (v.task === 'crouch') { v.pre -= dt * slow; if (v.pre <= 0) { v.task = 'walk'; } }
      if (v.task === 'walk') {
        if (!v.next) {
          if (v.at.q === v.target.q && v.at.r === v.target.r) { v.task = 'work'; v.work = 0; continue; }
          v.next = stepToward(v.at, v.target); v.t = 0;
        }
        v.t += dt * slow / WALK;
        if (v.t >= 1) { v.at = v.next; v.next = null; v.t = 0;
          if (v.at.q === v.target.q && v.at.r === v.target.r) { v.task = 'work'; v.work = 0; } }
      } else if (v.task === 'work') {
        const h = hexAt(s, v.at.q, v.at.r);
        v.work += dt * slow;
        const need = yieldTime(s, h);
        if (v.work >= need) {
          v.work -= need;
          const res = RES_OF[h.terrain];
          if (s.stock[res] < caps(s).storage) s.stock[res]++; else s.surplus[res]++;
          v.carry = res; v.carryT = 1.2;
        }
      }
    }
  }
  return s;
}
