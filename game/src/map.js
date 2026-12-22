// The home valley: a 7 x 13 grid. The river runs top (upstream) to bottom. Shared by the game and the art baker.
export const COLS = 7, ROWS = 13;
export const RIVER = [4, 4, 3, 3, 3, 2, 2, 2, 3, 3, 4, 4, 4];      // which column the river fills, per row
export const BRIDGES = [4, 7, 11];                                 // row lines where a path may cross
export const TREES = ['5,0', '6,0', '6,1', '0,0', '1,1', '0,1', '6,5', '5,6', '6,6', '0,8', '1,8', '0,9', '6,10', '0,12', '1,12'];
export const MARGIN = { L: 2, R: 2, T: 5, B: 5 };                  // extra tiles painted around the grid
export const isRiver = (c, r) => RIVER[r] === c;
export const inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
// smooth centre line of the river in tile units (y may run past the grid)
const mid = i => RIVER[Math.max(0, Math.min(ROWS - 1, i))] + .5 + (i < 0 ? -.2 * i : i >= ROWS ? -.3 * (i - ROWS + 1) : 0);
const raw = y => { const t = y - .5, i = Math.floor(t), f = t - i; return mid(i) * (1 - f) + mid(i + 1) * f; };
export function riverX(y) { let s = 0; for (let k = -4; k <= 4; k++) s += raw(y + k * .14); return s / 9; }
