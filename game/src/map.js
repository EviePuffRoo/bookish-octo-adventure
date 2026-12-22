// The valleys: each a 7 x 13 grid. Every river runs top (upstream) to bottom. Shared by the game and the art baker.
export const COLS = 7, ROWS = 13;
export const MARGIN = { L: 2, R: 2, T: 5, B: 5 };                  // extra tiles painted around the grid
// river: which column it fills, per row. bridges: row lines where a path may cross. crags: rock nobody can build on
export const MAPS = {
  home: { river: [4, 4, 3, 3, 3, 2, 2, 2, 3, 3, 4, 4, 4], bridges: [4, 7, 11], crags: [],
    trees: ['5,0', '6,0', '6,1', '0,0', '1,1', '0,1', '6,5', '5,6', '6,6', '0,8', '1,8', '0,9', '6,10', '0,12', '1,12'] },
  pine: { river: [1, 1, 2, 2, 2, 3, 4, 4, 5, 5, 5, 4, 4], bridges: [3, 7, 10], crags: ['4,1', '5,1', '6,4', '0,6', '1,7', '2,11', '6,11'],
    trees: ['0,0', '2,0', '3,0', '6,0', '0,1', '3,1', '6,1', '0,2', '1,2', '6,2', '0,3', '6,3', '0,4', '6,5', '0,8', '0,9', '1,9', '0,10', '0,11', '0,12', '1,12', '6,7', '6,8', '3,12', '2,12', '6,10', '5,12', '6,12'] },
};
export let MAP = 'home', RIVER = MAPS.home.river, BRIDGES = MAPS.home.bridges, CRAGS = MAPS.home.crags; // the valley being looked at or worked out right now
export function useMap(id = 'home') { MAP = id; ({ river: RIVER, bridges: BRIDGES, crags: CRAGS } = MAPS[id]); }
export const isRiver = (c, r) => RIVER[r] === c, isCrag = (c, r) => CRAGS.includes(c + ',' + r);
export const inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
// smooth centre line of the river in tile units (y may run past the grid)
const mid = i => RIVER[Math.max(0, Math.min(ROWS - 1, i))] + .5 + (i < 0 ? -.2 * i : i >= ROWS ? -.3 * (i - ROWS + 1) : 0);
const raw = y => { const t = y - .5, i = Math.floor(t), f = t - i; return mid(i) * (1 - f) + mid(i + 1) * f; };
export function riverX(y) { let s = 0; for (let k = -4; k <= 4; k++) s += raw(y + k * .14); return s / 9; }
