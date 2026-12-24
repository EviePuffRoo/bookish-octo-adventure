// The valleys: each a 7 x 13 grid (the two bridge valleys share one of 7 x 14). Every river runs top (upstream) to bottom. Shared by the game and the art baker.
export const COLS = 7; export let ROWS = 13;
export const MARGIN = { L: 2, R: 2, T: 5, B: 5 };                  // extra tiles painted around the grid
// river: which column it fills, per row. bridges: row lines where a path may cross. crags: rock nobody can build on
export const MAPS = {
  home: { river: [4, 4, 3, 3, 3, 2, 2, 2, 3, 3, 4, 4, 4], bridges: [4, 7, 11], crags: [],
    trees: ['5,0', '6,0', '6,1', '0,0', '1,1', '0,1', '6,5', '5,6', '6,6', '0,8', '1,8', '0,9', '6,10', '0,12', '1,12'] },
  // what a great work can turn the first valley into: a second waterway, or a lake behind a dam
  get home_canal() { return { ...MAPS.home, canal: [[4, 3], [5, 3], [5, 4], [5, 5], [5, 6], [5, 7], [5, 8], [5, 9], [5, 10]], cbridges: [6, 9] }; },
  get home_lake() { return { ...MAPS.home, lake: { 5: 1, 6: 1, 7: 1 }, bridges: [4, 9, 11] }; },
  // two small valleys on one river, for the long bridge: rows 0-5 above the falls, 8-13 below. The bridge stands on row 7
  span: { river: [4, 4, 3, 3, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4], bridges: [2, 5, 12], crags: ['6,0', '6,1', '0,3', '0,4', '0,8', '6,8', '0,13'], lake: { 9: 1, 10: 1 }, ledge: [[6, 6, 6, 6, 6, 6, 6]], stairs: [[5, 6]],
    trees: ['0,0', '1,0', '0,1', '3,0', '5,0', '6,3', '6,4', '6,13', '1,13'] },
  // the highland: three terraces. ledge[i][c] is the row where column c is a cliff; lake rows are wider; stairs [x, row] cross a cliff
  pine: { river: [5, 5, 5, 5, 5, 4, 4, 3, 2, 2, 2, 2, 1], bridges: [2, 8, 11], crags: [], lake: { 5: 1, 6: 1 }, ledge: [[2, 2, 3, 3, 3, 3, 3], [9, 9, 9, 9, 8, 8, 8]], stairs: [[1, 2], [4, 3], [1, 9], [6, 8]],
    trees: ['0,0', '2,0', '3,0', '6,0', '0,1', '6,1', '0,3', '0,5', '0,7', '3,4', '6,5', '6,7', '0,10', '0,12', '3,12', '4,9', '6,9', '6,11', '5,12', '6,12'] },
};
export let MAP = 'home', RIVER = MAPS.home.river, BRIDGES = MAPS.home.bridges, CRAGS = MAPS.home.crags, LAKE = {}, LEDGE = [], STAIRS = [], CANAL = [], CBRIDGES = [], FORM = ''; // the valley being looked at or worked out right now
const onCanal = new Set();
export function useMap(id = 'home', form = '') { MAP = id; FORM = form || ''; ({ river: RIVER, bridges: BRIDGES, crags: CRAGS, lake: LAKE = {}, ledge: LEDGE = [], stairs: STAIRS = [], canal: CANAL = [], cbridges: CBRIDGES = [] } = MAPS[form ? id + '_' + form : id]); ROWS = RIVER.length; onCanal.clear(); for (const [c, r] of CANAL) onCanal.add(c + ',' + r); }
export const isCanal = (c, r) => onCanal.has(c + ',' + r), isLake = (c, r) => !!LAKE[r] && Math.abs(RIVER[r] - c) <= LAKE[r];
export const isRiver = (c, r) => Math.abs(RIVER[r] - c) <= (LAKE[r] || 0) || isCanal(c, r), isCliff = (c, r) => LEDGE.some(l => l[c] === r), isCrag = (c, r) => isCliff(c, r) || CRAGS.includes(c + ',' + r);
export const level = (c, r) => LEDGE.filter(l => r < l[c]).length; // 0 is the valley floor; the top terrace is 2
export const inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
// smooth centre line of the river in tile units (y may run past the grid), and how much wider than a stream it is (the lake)
const mid = i => RIVER[Math.max(0, Math.min(ROWS - 1, i))] + .5 + (i < 0 ? -.2 * i : i >= ROWS ? -.3 * (i - ROWS + 1) : 0);
const soft = f => y => { let s = 0; for (let k = -4; k <= 4; k++) { const t = y + k * .14 - .5, i = Math.floor(t); s += f(i) * (1 - t + i) + f(i + 1) * (t - i); } return s / 9; };
export const riverX = soft(mid), wide = soft(i => LAKE[i] || 0);
