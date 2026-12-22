// Paths nobody orders: each new building wears a track from its door to the rest of the town. Pure function of the state.
import { COLS, ROWS, BRIDGES, riverX } from './map.js';
const key = (i, j) => j * 100 + i, door = b => key(2 * b.c + 1, b.r + 1); // i counts half tiles, j is a line between rows
function steps(i, j) {
  const o = [];
  for (const d of [-1, 1]) { const k = i + d; if (k >= 0 && k <= COLS * 2 && (BRIDGES.includes(j) || Math.abs((i + k) / 4 - riverX(j)) > .62)) o.push([k, j, .5]); }
  if (i % 2 === 0) for (const d of [-1, 1]) { const k = j + d; if (k >= 1 && k <= ROWS && [.1, .3, .5, .7, .9].every(t => Math.abs(i / 2 - riverX(Math.min(j, k) + t)) > .47)) o.push([i, k, 1]); }
  return o;
}
export function paths(s) {
  const nodes = new Set(), edges = new Map(), list = s.b.filter(b => !b.wait).sort((a, b) => a.born - b.born || a.id - b.id);
  list.forEach((b, n) => {
    const from = door(b); if (!n) { nodes.add(from); return; } if (nodes.has(from)) return;
    const dist = new Map([[from, 0]]), prev = new Map(), open = [[0, from]]; let hit = null;
    while (open.length) { open.sort((x, y) => y[0] - x[0]); const [d, k] = open.pop(); if (d > dist.get(k)) continue; if (nodes.has(k)) { hit = k; break; }
      for (const [i, j, w] of steps(k % 100, k / 100 | 0)) { const q = key(i, j), t = d + w; if (t < (dist.get(q) ?? 1e9)) { dist.set(q, t); prev.set(q, k); open.push([t, q]); } } }
    if (hit == null) { nodes.add(from); return; }
    for (let k = hit; k !== undefined; k = prev.get(k)) { nodes.add(k); const p = prev.get(k); if (p !== undefined) edges.set(Math.min(k, p) + ':' + Math.max(k, p), b.born); }
  });
  const E = [...edges].map(([k, born]) => { const [a, b] = k.split(':').map(Number); return { a, b, x1: a % 100 / 2, y1: a / 100 | 0, x2: b % 100 / 2, y2: b / 100 | 0, born }; });
  const link = new Map(); for (const e of E) for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) { if (!link.has(a)) link.set(a, []); link.get(a).push(b); }
  const bridges = [...new Set(E.filter(e => e.y1 === e.y2 && BRIDGES.includes(e.y1) && Math.abs((e.x1 + e.x2) / 2 - riverX(e.y1)) <= .62).map(e => e.y1))];
  return { E, link, bridges, doors: new Map(list.map(b => [b.id, door(b)])) };
}
export function route(P, from, to) { // a walk along existing tracks
  const prev = new Map([[from, null]]), q = [from]; for (const k of q) { if (k === to) break; for (const n of P.link.get(k) || []) if (!prev.has(n)) { prev.set(n, k); q.push(n); } }
  if (!prev.has(to)) return null; const o = []; for (let k = to; k !== null; k = prev.get(k)) o.unshift([k % 100 / 2, k / 100 | 0]); return o;
}
