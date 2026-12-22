// Paints dug channels and the canal. The water is cut out of the valley's own picture, so it always matches the season.
import { MARGIN } from './map.js';
const PATCH = { home: [2.27, 5.3, .46, 1.5], pine: [3.7, 5.35, 1.5, 1.2] }; // a piece of open water in each picture, in tiles
// cells: { c, r, links: [[dx, dy]…], fall, wet, mud }. o: map, ground, murky, X, Y, tw, th, w (width in tiles), q (pixels per point), W, H, stamp
export function channels(d, cells, o) {
  if (!cells.length) return; const { X, Y, tw, th, w, q, W, H } = o, px = o.ground.width / (7 + MARGIN.L + MARGIN.R);
  const trace = (L, k = 1) => { // a link marked with a third value opens into the river: its bank stops short, its water runs on
    const p = new Path2D(); for (const { c, r, links: K } of L) { const x = c + .5, y = r + .5, E = K.map(([a, b, z]) => { const f = z ? k > 1 ? .66 : .34 : .5; return [x + a * f, y + b * f]; });
    if (!K.length) { p.moveTo(x - .06, y); p.lineTo(x + .06, y); } else if (K.length === 2 && K[0][0] !== K[1][0] && K[0][1] !== K[1][1]) { p.moveTo(...E[0]); p.quadraticCurveTo(x, y, ...E[1]); } else for (const e of E) { p.moveTo(x, y); p.lineTo(...e); } } return p; };
  const stroke = (g, p, wide, style) => { g.save(); g.translate(X(0), Y(0)); g.scale(tw, th); g.lineWidth = wide; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = style; g.stroke(p); g.restore(); };
  const along = (L, f) => { for (const { c, r, links: K } of L) for (const [a, b, z] of K.length ? K : [[0, 0]]) for (let t = 0; t <= (z ? .3 : .5); t += .125) f(c + .5 + a * t, r + .5 + b * t, a, b, K.length); };
  const flat = cells.filter(z => !z.fall), falls = cells.filter(z => z.fall), all = trace(flat);
  along(flat, (x, y) => o.stamp('dirt', x, y, w + .3, .75)); stroke(d, all, w + .1, 'rgba(70,46,28,.8)');
  const cut = (pic, L, a) => { if (!L.length || !pic) return; const [u, v, k, h] = PATCH[o.map], s = pic.width / (7 + MARGIN.L + MARGIN.R), m = document.createElement('canvas'); m.width = W * q; m.height = H * q; const g = m.getContext('2d'); g.scale(q, q); stroke(g, trace(L, 2), w, '#000'); g.globalCompositeOperation = 'source-in';
    const P = document.createElement('canvas'), k2 = k * .7, h2 = h * .7, pw = Math.ceil(k2 * tw * q), ph = Math.ceil(h2 * th * q), u2 = Math.ceil(k * tw * q), v2 = Math.ceil(h * th * q); P.width = pw; P.height = ph; const t = P.getContext('2d');
    // the piece repeats without a seam: what sticks out past one edge fades in over the opposite one
    const ov = document.createElement('canvas'); ov.width = u2; ov.height = v2; const e = ov.getContext('2d'); const put = (x, y, fx, fy) => { e.globalCompositeOperation = 'source-over'; e.clearRect(0, 0, u2, v2); e.drawImage(pic, (u + MARGIN.L) * s, (v + MARGIN.T) * s * .75, k * s, h * s * .75, 0, 0, u2, v2); e.globalCompositeOperation = 'destination-in'; if (fy) { const G = e.createLinearGradient(0, ph, 0, v2); G.addColorStop(0, '#000'); G.addColorStop(1, 'transparent'); e.fillStyle = G; e.fillRect(0, 0, u2, v2); } if (fx) { const G = e.createLinearGradient(pw, 0, u2, 0); G.addColorStop(0, '#000'); G.addColorStop(1, 'transparent'); e.fillStyle = G; e.fillRect(0, 0, u2, v2); } t.drawImage(ov, x, y); };
    put(0, 0); put(0, -ph, 0, 1); put(-pw, 0, 1, 0); put(-pw, -ph, 1, 1);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(P, 'repeat'); g.fillRect(0, 0, m.width, m.height); d.globalAlpha = a; d.drawImage(m, 0, 0, W, H); d.globalAlpha = 1; };
  cut(o.ground, flat.filter(z => z.wet), 1); cut(o.murky, flat.filter(z => z.mud), .95);
  // a fall is the picture's own waterfall, narrowed to the channel
  for (const z of falls) { const cw = w * 1.2; if (!z.wet) { o.stamp('dirt', z.c + .5, z.r + .3, w, .9); o.stamp('dirt', z.c + .5, z.r + .7, w, .9); continue; } for (const [pic, a] of [[o.ground, 1], [z.mud && o.murky, .95]]) if (pic) { const s = pic.width / (7 + MARGIN.L + MARGIN.R); d.globalAlpha = a; d.drawImage(pic, (5.5 - .3 + MARGIN.L) * s, (2.9 + MARGIN.T) * s * .75, .6 * s, 1.25 * s * .75, X(z.c + .5 - cw / 2), Y(z.r - .1), cw * tw, 1.25 * th); d.globalAlpha = 1; } }
  let n = 0; along(flat, (x, y, a, b, k) => { if (k > 2) return; for (const e of [-1, 1]) { n++; const j = Math.sin(n * 7.3) * .02; o.stamp('cobble', x + b * e * (w / 2 + .05) + (a ? j : 0), y + a * e * (w / 2 + .07) + (b ? j : 0), .1 + (n % 3) * .025, 1); } });
}
// which way each channel tile opens: into neighbors that carry water on, never up a cliff
export function openings(cells, joins) { // cells: Map 'c,r' -> { c, r, fall }, joins: extra 'c,r' that count as water too (sluices, the river)
  for (const z of cells.values()) z.links = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([a, b]) => { const k = z.c + a + ',' + (z.r + b), n = cells.get(k) || joins.get(k); return n && !((n.fall || z.fall) && a); }); return [...cells.values()]; }
