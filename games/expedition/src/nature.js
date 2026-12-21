// P9 M2: nature dressing for the hexes from the Stylized Nature MegaKit: trees (bark + leaves, two draws a hex), and one merged
// "dress" mesh per hex (grass tufts, flowers, plants, mushrooms, rocks, pebbles) on a shared atlas material with wind in the shader.
import * as THREE from 'three';
import { bakeS } from './prefabs.js';

const TAU = Math.PI * 2;
// hex ring helper: a point between radii a and b (a hex is ~1 across, the building stands in the middle)
const ring = (rnd, a, b) => { const th = rnd() * TAU, r = a + rnd() * (b - a); return [Math.cos(th) * r, Math.sin(th) * r * .92]; };
const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
const TUFT = ['Grass_Common_Short', 'Grass_Common_Tall', 'Grass_Wispy_Short', 'Clover_1', 'Grass_Common_Short'];
const FLOWER = ['Flower_3_Single', 'Flower_3_Single', 'Flower_3_Group', 'Flower_4_Single'];

export function trees(rnd, n = 2) { // one hex of woodland: all pines or all broadleaf, so it's two draws
  const pines = rnd() < .5, kinds = pines ? ['Pine_5', 'Pine_5', 'Pine_4'] : ['CommonTree_5', 'CommonTree_5', 'CommonTree_3'], P = [];
  for (let i = 0; i < n; i++) { const [x, z] = ring(rnd, .3, .78); P.push([pick(rnd, kinds), x, 0, z, rnd() * TAU, .105 + rnd() * .04]); }
  return bakeS(P, 1);
}
export function dress(terrain, rnd, forestless = false) {
  const P = [];
  const tuft = (n, a, b, s = .22) => { for (let i = 0; i < n; i++) { const [x, z] = ring(rnd, a, b); P.push([pick(rnd, TUFT), x, 0, z, rnd() * TAU, s * (.8 + rnd() * .6)]); } };
  const flo = (n, a, b, s = .17) => { for (let i = 0; i < n; i++) { const [x, z] = ring(rnd, a, b); P.push([pick(rnd, FLOWER), x, 0, z, rnd() * TAU, s * (.8 + rnd() * .5)]); } };
  const peb = (n, a, b, s = 1) => { for (let i = 0; i < n; i++) { const [x, z] = ring(rnd, a, b); P.push([pick(rnd, ['Pebble_Round_1', 'Pebble_Round_3', 'Pebble_Square_2', 'Pebble_Square_4']), x, 0, z, rnd() * TAU, s * (.45 + rnd() * .35)]); } };
  if (terrain === 'meadow') { tuft(9, .35, .92); flo(4, .45, .9); if (rnd() < .5) { const [x, z] = ring(rnd, .5, .85); P.push(['Mushroom_Common', x, 0, z, rnd() * TAU, .3]); } peb(2, .5, .9, .8); }
  else if (terrain === 'forest') { tuft(6, .3, .92, .2); for (let i = 0; i < 2; i++) { const [x, z] = ring(rnd, .35, .85); P.push(['Mushroom_Common', x, 0, z, rnd() * TAU, .32]); } { const [fx, fz] = ring(rnd, .5, .8); P.push(['Fern_1', fx, 0, fz, rnd() * TAU, .06]); } flo(1, .5, .9, .14); }
  else if (terrain === 'rock') { for (let i = 0; i < 3; i++) { const [x, z] = ring(rnd, .25, .75); P.push([pick(rnd, ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3']), x, 0, z, rnd() * TAU, .13 + rnd() * .08]); } peb(5, .35, .95, .9); tuft(3, .6, .95, .16); }
  else { peb(4, .4, .95, .9); tuft(5, .45, .95, .2); flo(1, .6, .9, .14); }
  return bakeS(P, 1);
}
