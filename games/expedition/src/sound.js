// Sound: recorded CC0 samples (assets/sound, see assets/CREDITS.md) over WebAudio. Starts on the first touch; samples
// are fetched lazily after first paint. The old synthesised voices below stay as the fallback for any sample that fails to load.
let muted = false, ctx = null, master = null, windGain = null, noiseBuf = null, surfGain = null;
const SND = 'assets/sound/';
const BANKS = { wood: 4, timber: 4, thud: 4, stone: 4, rock: 4, coin: 4, gem: 4, clang: 4, hammer: 4, chain: 3, lock: 3, break: 3, book: 4, page: 3, squeak: 2, bell: 4, door: 1, sack: 1, anvil: 1, fall: 1, splash: 3, step: 4, cloth: 4, hoof: 3, creak: 2, wave: 1 };
const BEDS = { birds: .34, wind: .26, surf: .4, drip: .45, crowd: .12 }; // sample bed levels
const raw = {}, buf = {}, bedNode = {}, last = {};
let fetchStarted = false, view = { under: false, sea: false, region: false }, dusk = false, gust = 0, bedKey = '';

function names() { const n = []; for (const b in BANKS) for (let i = 1; i <= BANKS[b]; i++) n.push(b + i); return n; }
async function fetchAll() {
  if (fetchStarted) return; fetchStarted = true;
  const order = [...Object.keys(BEDS).slice(0, 2).map(k => 'bed_' + k), ...names(), ...Object.keys(BEDS).slice(2).map(k => 'bed_' + k)];
  let i = 0;
  const worker = async () => { while (i < order.length) { const n = order[i++]; try { const r = await fetch(SND + n + '.ogg'); if (!r.ok) throw 0; raw[n] = await r.arrayBuffer(); decodeRaw(); } catch (e) { /* synth fallback */ } } };
  await Promise.all([worker(), worker(), worker()]);
}
function decodeRaw() {
  if (!ctx) return;
  for (const n of Object.keys(raw)) { const ab = raw[n]; delete raw[n];
    ctx.decodeAudioData(ab).then(b => { const m = /^(.*?)(\d+)$/.exec(n); if (n.startsWith('bed_')) { buf[n] = b; applyBeds(); } else (buf[m[1]] || (buf[m[1]] = []))[m[2] - 1] = b; }).catch(() => {}); }
}
// schedule the download once the first frame has painted
(window.requestIdleCallback || (f => setTimeout(f, 1200)))(() => setTimeout(fetchAll, 600));

let miss = false;
function P(b, vol = 1, rate = 1, when = 0, v, rv = .05) {
  const l = buf[b]; if (!ctx || !l || !l.length) { miss = true; return; }
  let i = v !== undefined && l[v] ? v : Math.floor(Math.random() * l.length);
  if (v === undefined && l.length > 1) { if (i === last[b]) i = (i + 1) % l.length; last[b] = i; }
  if (!l[i]) { miss = true; return; }
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = l[i]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * rv);
  g.gain.value = vol * (1 - Math.random() * .15); s.connect(g); g.connect(master); s.start(ctx.currentTime + when);
}
const arp = (b, rs, vol, step, when = 0, v = 0) => rs.forEach((r, i) => P(b, vol, r, when + i * step, v, .005));
const CH = [1, 1.26, 1.5, 2];

function startBed(k) {
  const b = buf['bed_' + k]; if (!b || bedNode[k] || !ctx) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(master); s.start(0, Math.random() * b.duration * .9); bedNode[k] = g;
}
function applyBeds() {
  if (!ctx) return; const t = ctx.currentTime, v = view;
  const want = { birds: v.under || dusk ? 0 : v.sea ? .35 : 1, wind: v.under ? .2 : dusk ? .5 : 1, surf: v.sea && v.region ? 1 : 0, drip: v.under ? 1 : 0, crowd: v.region && !v.under && !dusk ? 1 : 0 };
  const gw = 1 + gust * 1.6;
  for (const k in BEDS) { startBed(k); if (bedNode[k]) bedNode[k].gain.setTargetAtTime(want[k] * BEDS[k] * (k === 'wind' ? gw : 1), t, k === 'wind' && gust ? .5 : 1.1); }
  if (windGain) windGain.gain.setTargetAtTime(bedNode.wind ? 0 : .05 * want.wind * (1 + gust * 2.2) * (v.under ? 0 : 1), t, .6);
  if (surfGain) surfGain.gain.setTargetAtTime(bedNode.surf ? 0 : want.surf * .05, t, .8);
}
// which ambient bed is wanted: called every frame, cheap when nothing changed
export function setBeds(under, sea, region) {
  const k = (under ? 1 : 0) + '' + (sea ? 1 : 0) + (region ? 1 : 0); if (k === bedKey) return; bedKey = k; view = { under: !!under, sea: !!sea, region: !!region }; applyBeds();
}

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // synth beds (fallback while the recorded beds load or if they fail): low wind, and surf that swells once the sea rises
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 140; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    windGain = ctx.createGain(); windGain.gain.value = 0.05; src.connect(f); f.connect(windGain); windGain.connect(master); src.start();
    const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true; s2.playbackRate.value = .7; const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 700; const l2 = ctx.createOscillator(), lg2 = ctx.createGain(); l2.frequency.value = .09; lg2.gain.value = .03; surfGain = ctx.createGain(); surfGain.gain.value = 0; l2.connect(lg2); lg2.connect(surfGain.gain); s2.connect(f2); f2.connect(surfGain); surfGain.connect(master); s2.start(); l2.start();
  } catch (e) { ctx = null; return; }
  fetchAll(); decodeRaw(); applyBeds();
}

function tone(freq, dur, type = 'sine', vol = 0.2, when = 0, slideTo = null) {
  if (!ctx) return; const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, freq, q, vol, when = 0, type = 'bandpass') {
  if (!ctx) return; const t = ctx.currentTime + when;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

export function setMuted(m, instant = false) {
  muted = m; if (!ctx) return;
  master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, instant ? .01 : m ? .35 : .04);
}
const synth = {
  ring() { [[880, 1.6, .2], [1318, 1.2, .1], [2217, .8, .05]].forEach(([f, d, v]) => tone(f, d, 'sine', v)); noise(.04, 3500, 2, .1); },
  muffle() { tone(220, .25, 'triangle', .14, 0, 150); noise(.12, 600, .8, .08); },
  select() { tone(520, .12, 'sine', .12, 0, 400); },
  crouch() { tone(260, .1, 'triangle', .1, 0, 200); },
  deny() { tone(150, .18, 'square', .06, 0, 110); },
  gather(res) {
    if (res === 'timber') { tone(210, .09, 'triangle', .22, 0, 120); noise(.05, 1800, 1, .08); }
    else if (res === 'stone') { tone(1250, .14, 'sine', .12); tone(1880, .1, 'sine', .06, .01); noise(.03, 4000, 2, .08); }
    else { noise(.16, 3000, .8, .1); tone(700, .08, 'sine', .05); }
  },
  land() { tone(880, .06, 'sine', .07, 0, 1100); }, // item reaches its counter drum
  build() { tone(110, .25, 'triangle', .35, 0, 60); noise(.1, 700, .8, .2); tone(330, .22, 'sine', .12, .5, 440); tone(495, .3, 'sine', .1, .62); },
  raze() { noise(.35, 500, .6, .25); tone(90, .3, 'triangle', .25, 0, 50); },
  upgrade() { [262, 330, 392, 523].forEach((f, i) => tone(f, .7, 'sine', .14, i * .11)); tone(65, 1, 'triangle', .2); },
  regrow() { tone(392, .5, 'sine', .06, 0, 440); noise(.4, 2600, .6, .04); },
  dusk() { tone(440, 1.1, 'sine', .1, 0, 220); tone(330, 1.2, 'sine', .07, .1, 165); },
  dawn() { tone(262, 1, 'sine', .1, 0, 523); tone(392, 1, 'sine', .07, .1, 784); },
  gust() { },
  grind() { noise(1.1, 260, .7, .22); noise(.9, 900, 1.2, .08, .1); tone(70, 1, 'triangle', .2, 0, 48); },
  chisel() { noise(.03, 3800, 3, .09); tone(1500, .05, 'sine', .05, 0, 1100); },
  cartgo() { noise(.25, 300, .8, .12); tone(180, .2, 'triangle', .12, .05, 140); tone(150, .12, 'triangle', .08, .35); },
  coin() { [1568, 2093, 2637].forEach((f, i) => tone(f, .35, 'sine', .08, i * .07)); noise(.03, 5000, 3, .06); },
  order() { tone(660, .9, 'sine', .1); tone(990, .7, 'sine', .05, .02); tone(660, .5, 'sine', .06, .35); },
  filled() { [392, 494, 587, 784].forEach((f, i) => tone(f, .6, 'sine', .11, i * .1)); noise(.1, 3000, 1, .05, .3); },
  lapse() { tone(330, .7, 'sine', .07, 0, 220); noise(.3, 900, .6, .04); },
  stage() { tone(196, .4, 'triangle', .2, 0, 120); noise(.12, 800, .8, .14); [440, 554, 659].forEach((f, i) => tone(f, .5, 'sine', .08, .25 + i * .09)); },
  sink() { tone(260, .5, 'triangle', .1, 0, 130); noise(.3, 500, .6, .1); },
  made() { tone(140, .12, 'triangle', .16, 0, 90); noise(.05, 1400, 1, .06); },
  // P3 M4: the fold and the region. Stone drums sink, the plinth settles into its socket; a long grind with a rising hum, then a deep thud and a chord.
  foldOut() { noise(2.2, 200, .7, .2); noise(1.8, 700, 1.4, .07, .3); tone(55, 2.2, 'triangle', .22, 0, 90); tone(165, 2, 'sine', .06, .2, 330);
    tone(70, .5, 'triangle', .38, 2.15, 38); noise(.25, 400, .8, .2, 2.15); [262, 392, 523, 659].forEach((f, i) => tone(f, 1.4, 'sine', .08, 2.25 + i * .08)); },
  foldIn() { noise(1.5, 260, .7, .16); tone(90, 1.5, 'triangle', .2, 0, 45); tone(330, 1.2, 'sine', .06, .1, 165); tone(60, .4, 'triangle', .3, 1.45, 38); },
  dust() { noise(.5, 1500, .4, .12); noise(.7, 500, .5, .1, .1); },
  found() { tone(120, .2, 'triangle', .3, 0, 65); noise(.12, 900, .8, .2); noise(.5, 1600, .5, .08, .1); [330, 392, 523].forEach((f, i) => tone(f, .9, 'sine', .1, .2 + i * .1)); },
  road() { noise(.3, 1100, .6, .14); noise(.25, 700, .8, .1, .18); tone(180, .12, 'triangle', .14, .06, 120); tone(240, .1, 'triangle', .1, .22, 160); },
  lift() { noise(.25, 650, .7, .12); tone(300, .2, 'triangle', .1, 0, 200); },
  tablet() { tone(190, .22, 'triangle', .12, 0, 260); noise(.15, 500, .8, .08); },
  stone() { noise(.22, 380, .8, .16); tone(110, .22, 'triangle', .14, 0, 80); noise(.06, 2400, 2, .06, .2); },
  trickle() { tone(1500, .12, 'sine', .04); tone(1000, .1, 'sine', .03, .06); },
  dial() { tone(330, .07, 'square', .05, 0, 300); noise(.04, 2600, 2, .08); tone(660, .1, 'sine', .05, .05); },
  crate(tier = 0) { noise(.12, 500, .8, .16); tone(140, .12, 'triangle', .14, 0, 90); noise(.2, 1500, .6, .08, .1); [660, 880, 1109, 1319].slice(0, 2 + tier).forEach((f, i) => tone(f, .5, 'sine', .08, .35 + i * .09)); },
  // P5 M3: wearing a look (tier brightens it); taking one off (-1) is a soft muffled thunk; a shard arriving rings the vitrine tablet
  wear(tier = 0) { if (tier < 0) { tone(300, .18, 'triangle', .1, 0, 180); noise(.1, 700, .8, .07); return; } noise(.14, 2600, .6, .08); tone(180, .14, 'triangle', .12, 0, 120);
    [523, 659, 784, 988].slice(0, 2 + tier).forEach((f, i) => tone(f, .8, 'sine', .08, .08 + i * .08)); if (tier >= 2) tone(1568, 1, 'sine', .04, .3); },
  vtab() { tone(1175, .9, 'sine', .07); tone(1760, .7, 'sine', .035, .03); noise(.03, 4500, 3, .05); },
  // P6b: the flood is a slow swell of water under a low hum; a harbour is mallet thuds and a ship's bell
  flood() { noise(2.6, 360, .5, .1); noise(2.2, 1200, .6, .05, .4); tone(70, 2.4, 'triangle', .16, 0, 110); [262, 330, 392].forEach((f, i) => tone(f, 1.6, 'sine', .06, 1.1 + i * .2)); },
  harbour() { tone(120, .16, 'triangle', .28, 0, 70); noise(.1, 800, .8, .16); tone(140, .16, 'triangle', .22, .22, 80); tone(988, 1.1, 'sine', .08, .55); tone(1480, .8, 'sine', .04, .57); },
  // P7c M2: the season bell is brass (a strike with inharmonic partials, ringing out); the chisel is a short stone tick
  bell() { [[196, .26, 3.6], [392, .12, 3.0], [523, .07, 2.4], [587, .05, 1.8], [884, .03, 1.2]].forEach(([f, v, d]) => tone(f, d, 'sine', v)); noise(.08, 3200, 1.5, .1); tone(98, 2.6, 'sine', .1); },
  // P4a M4: stances. Each face has its own voice; grind begins the Reform; settle is the stone landing in its new face
  face(k) { ({ trade: () => { tone(1568, .3, 'sine', .07); tone(2093, .25, 'sine', .05, .06); }, teach: () => { noise(.12, 3200, 2, .08); noise(.1, 4200, 2, .06, .1); tone(880, .2, 'sine', .04, .05); },
    spy: () => { tone(180, .35, 'sine', .08, 0, 120); noise(.25, 900, 1.5, .05); }, patron: () => { [392, 494, 587].forEach((f, i) => tone(f, .6, 'sine', .07, i * .06)); },
    garrison: () => { tone(110, .18, 'triangle', .22, 0, 70); noise(.06, 1800, 1.5, .1); tone(220, .12, 'square', .04, .02) } }[k] || (() => {}))(); },
  grind2() { noise(1.4, 240, .7, .16); tone(62, 1.3, 'triangle', .16, 0, 44); },
  settle(k) { tone(75, .45, 'triangle', .34, 0, 42); noise(.2, 500, .8, .16); this.face(k); [330, 440].forEach((f, i) => tone(f, .8, 'sine', .06, .15 + i * .1)); },
  chisel() { noise(.05, 2800, 2, .09); tone(520, .06, 'triangle', .05, 0, 300); },
  // P4b M3: the rival. Horn and bells for the camp, a pennant snap for claims, hooves, the tally stone clash, a log thud for blocks
  saltCamp() { tone(98, 1.6, 'sawtooth', .07, 0, 90); tone(147, 1.4, 'triangle', .08, .05, 140); [784, 988, 1175].forEach((f, i) => tone(f, .9, 'sine', .05, .5 + i * .18)); noise(.5, 1800, .5, .05, .1); },
  saltClaim() { noise(.07, 2600, 1.2, .12); tone(160, .14, 'triangle', .22, .05, 90); noise(.18, 3400, .8, .05, .1); },
  horn() { tone(110, .7, 'sawtooth', .06, 0, 100); tone(165, .6, 'triangle', .07, .02, 150); },
  hoof() { tone(190, .05, 'triangle', .07, 0, 120); noise(.03, 900, 1.2, .06); tone(160, .05, 'triangle', .05, .11, 110); },
  clash() { tone(95, .22, 'triangle', .3, 0, 55); noise(.1, 1500, 1.2, .16); tone(120, .2, 'triangle', .26, .16, 60); noise(.14, 2400, 1.5, .1, .17); noise(.4, 700, .8, .06, .3); },
  held() { tone(196, .3, 'triangle', .16, 0, 160); [392, 523, 659, 784].forEach((f, i) => tone(f, .7, 'sine', .09, .12 + i * .1)); },
  broke() { tone(130, .5, 'triangle', .22, 0, 70); noise(.3, 500, .7, .14); tone(247, .7, 'sine', .07, .15, 165); },
  logdrop() { tone(80, .25, 'triangle', .38, 0, 45); noise(.16, 450, .7, .22); tone(70, .2, 'triangle', .18, .22, 48); noise(.08, 1200, 1, .08, .22); },
  traders() { [1175, 1568, 1760].forEach((f, i) => tone(f, .5, 'sine', .06, i * .1)); tone(180, .3, 'triangle', .08); noise(.04, 4500, 3, .05, .05); },
  page() { noise(.18, 2200, .5, .1); tone(300, .1, 'triangle', .06); },
  // P9 M4 guidance: the book opens with a page riffle, a wax seal cracks (with a bright chip), chalk scratches the stone, a signboard drops on its rope
  bookopen() { noise(.3, 1800, .5, .1); tone(220, .16, 'triangle', .06); },
  sealbreak() { noise(.05, 3200, 2, .16); tone(900, .1, 'triangle', .1, .02, 500); noise(.2, 1400, .6, .08, .08); tone(1320, .3, 'sine', .08, .14); },
  chalk() { noise(.4, 5200, 1.5, .05); noise(.25, 3600, 2, .035, .1); },
  hint() { noise(.1, 500, .8, .12); tone(160, .2, 'triangle', .08, .05, 110); },
  // P4c M3: the tactical board. The slab grinds up and settles; units drop and step on stone; a clash is a stone knock; a rout is a falling pair of notes
  slabUp() { noise(1.0, 230, .7, .18); tone(60, 1.0, 'triangle', .16, 0, 44); tone(70, .4, 'triangle', .3, 1.0, 38); noise(.2, 420, .8, .16, 1.0); },
  slabDown() { noise(.9, 260, .7, .14); tone(88, .9, 'triangle', .14, 0, 46); },
  offer() { tone(147, .5, 'triangle', .09, 0, 130); tone(196, .4, 'triangle', .07, .02, 180); tone(880, .8, 'sine', .05, .25); },
  drop() { tone(120, .12, 'triangle', .16, 0, 70); noise(.07, 700, .8, .1); },
  ally() { [523, 659, 784].forEach((f, i) => tone(f, .6, 'sine', .07, .05 + i * .08)); tone(140, .15, 'triangle', .1, 0, 90); },
  step() { tone(150, .07, 'triangle', .1, 0, 100); noise(.05, 900, 1, .07); },
  shield() { noise(.06, 2200, 1.4, .1); tone(260, .16, 'triangle', .13, 0, 200); tone(520, .2, 'sine', .05, .03, 600); },
  knock(hard = 1) { tone(100, .2, 'triangle', .26 * hard, 0, 55); noise(.09, 1300, 1.2, .14 * hard); noise(.2, 600, .8, .05, .08); },
  rout() { tone(392, .25, 'sine', .07, 0, 330); tone(294, .35, 'sine', .07, .14, 220); noise(.2, 1100, .8, .04, .1); },
  // P6a M3: the underground. The drawer is a wooden rumble with a soft thud; picks ring on rock; the rope lift creaks; a reveal opens like a cave breath
  drawer() { noise(1.1, 340, .6, .14); noise(.8, 1100, 1.2, .05, .15); tone(95, 1.0, 'triangle', .12, 0, 62); },
  drawerThud() { tone(80, .3, 'triangle', .3, 0, 44); noise(.12, 500, .8, .14); },
  pick() { noise(.04, 3200, 3, .1); tone(1250, .12, 'sine', .07, 0, 900); tone(190, .1, 'triangle', .1, 0, 120); },
  ride() { noise(.7, 420, 2, .07); tone(150, .7, 'triangle', .06, 0, 110); tone(110, .5, 'triangle', .05, .25, 90); },
  reveal(k) { noise(.5, 700, .5, .12); tone(140, .5, 'triangle', .2, 0, 80); const n = k === 'vein' ? [988, 1319, 1760] : k === 'cavern' ? [330, 440, 587] : k === 'seep' ? [880, 740] : [392, 523];
    n.forEach((f, i) => tone(f, k === 'cavern' ? 1.6 : .9, 'sine', .07, .12 + i * .09)); if (k === 'vein') noise(.05, 5000, 3, .06, .15); },
  oreClink() { tone(1560, .16, 'sine', .08, 0, 1300); tone(2350, .1, 'sine', .04, .02); noise(.03, 4200, 3, .06); },
  mushPop() { tone(380, .12, 'sine', .08, 0, 620); tone(520, .08, 'sine', .05, .06, 700); },
  // P6b M3: the sea. A sail snaps and the hull creaks away; the pearl-laden ship splashes and bumps the isle; a quay dock is a wooden knock and a bell; a fish is a small plop
  sail() { noise(.18, 2200, .8, .09); tone(130, .5, 'triangle', .12, .05, 175); noise(.7, 600, .6, .07, .1); },
  splash() { noise(.45, 900, .5, .13); noise(.3, 2600, .8, .06, .05); tone(220, .3, 'sine', .06, 0, 120); },
  dock() { tone(100, .16, 'triangle', .26, 0, 60); noise(.12, 600, .8, .16); tone(1175, .9, 'sine', .06, .12); tone(1760, .6, 'sine', .03, .14); },
  fish() { tone(520, .1, 'sine', .07, 0, 820); noise(.12, 2000, .7, .06, .02); },
  pip() { tone(700, .08, 'sine', .06, 0, 520); },
};

// Recorded voices. Each recipe layers banked samples with a little pitch/volume jitter; a recipe that finds a bank missing
// falls through to the synthesised voice of the same name. Tonal layers pin variant 0 so chords stay in tune.
const R = {
  ring() { P('bell', .7, 1, 0, 0); P('bell', .22, 2, .02, 0); },
  muffle() { P('cloth', .7, .7); P('wood', .35, .6, .02); },
  select() { P('wood', .3, 1.5); },
  crouch() { P('step', .5, .9); },
  deny() { P('wood', .4, .6); P('lock', .3, .8, .03); },
  gather(res) { if (res === 'timber') { P('timber', .8, 1); P('hammer', .25, 1.3, .06); } else if (res === 'stone') { P('stone', .8, 1); P('rock', .25, 1.4, .02); } else { P('cloth', .55, 1.4); P('step', .2, 1.2, .08); } },
  land() { P('gem', .3, 1.7); },
  build() { P('hammer', .8, 1); P('hammer', .7, .9, .22); P('thud', .6, .85, .45); arp('gem', [1.26, 1.5], .35, .12, .6); },
  raze() { P('break', .8, 1); P('rock', .4, .8, .1); },
  upgrade() { P('thud', .5, .8); arp('bell', [1, 1.26, 1.5, 2], .38, .12, .05); },
  regrow() { P('cloth', .45, 1.3); P('gem', .25, 1.4, .1); },
  dusk() { P('bell', .3, .6, 0, 1); P('bell', .15, .75, .12, 1); },
  dawn() { P('bell', .3, 1.2, 0, 1); P('gem', .2, 1.5, .15, 1); },
  grind() { P('door', .8, .75); P('rock', .4, .7, .1); },
  chisel() { P('stone', .55, 1.5); P('hammer', .15, 1.8); },
  cartgo() { P('squeak', .5, 1); P('thud', .3, 1.1, .05); P('hoof', .4, 1, .3); },
  coin() { P('coin', .8, 1); P('coin', .4, 1.2, .08); },
  order() { P('bell', .45, 1.3, 0, 2); P('page', .3, 1, .05); },
  filled() { arp('gem', CH, .55, .1); P('coin', .4, 1, .3); },
  lapse() { P('bell', .25, .6, 0, 2); P('cloth', .3, .7, .05); },
  stage() { P('thud', .7, .9); arp('gem', [1, 1.26, 1.5], .4, .09, .25); },
  sink() { P('thud', .55, .7); P('rock', .3, .8, .05); },
  made() { P('hammer', .45, 1.1); },
  foldOut() { P('door', .9, .55); P('rock', .5, .6, .3); P('thud', 1, .6, 2.15); arp('bell', [.8, 1, 1.2, 1.5], .22, .08, 2.25); },
  foldIn() { P('door', .8, .7); P('rock', .4, .7, .2); P('thud', .8, .6, 1.2); },
  dust() { P('cloth', .6, .6); P('cloth', .4, .5, .12); },
  found() { P('thud', .8, .9); P('hammer', .6, 1, .1); arp('gem', [1, 1.26, 1.5], .4, .1, .25); },
  road() { P('rock', .7, 1); P('rock', .5, .85, .18); P('timber', .3, .8, .08); },
  lift() { P('squeak', .4, 1.1); P('rock', .5, .9, .05); },
  tablet() { P('rock', .55, .8); P('book', .3, .8, .05); },
  stone() { P('rock', .8, .75); P('stone', .35, 1.2, .2); },
  trickle() { P('coin', .22, 1.9); },
  dial() { P('wood', .35, 1.6); P('clang', .15, 2, .02); },
  crate(tier = 0) { P('thud', .5, 1.1); P('wood', .4, .9, .1); arp('gem', CH.slice(0, 2 + tier), .35, .09, .35); },
  wear(tier = 0) { if (tier < 0) { P('cloth', .5, .7); P('wood', .25, .7, .05); return; } P('cloth', .6, 1.1); arp('gem', CH.slice(0, 2 + tier), .4, .08, .1); if (tier >= 2) P('gem', .25, 3, .3, 0); },
  vtab() { P('bell', .3, 1.6, 0, 3); P('gem', .3, 2, .03, 0); },
  flood() { P('wave', .9, .6); P('wave', .6, .8, .5); P('splash', .5, .7, .4); arp('bell', [.6, .75, .9], .18, .2, 1.1); },
  harbour() { P('hammer', .7, .9); P('hammer', .6, .85, .22); P('bell', .35, 1.4, .55, 1); },
  bell() { P('bell', .9, .85, 0, 2); P('bell', .3, .5, .02, 2); },
  face(k) { ({ trade: () => { P('coin', .5, 1.4); }, teach: () => { P('book', .6, 1.1); P('page', .3, 1, .1); },
    spy: () => { P('creak', .45, 1.2); P('cloth', .3, .8, .05); }, patron: () => { arp('gem', [1, 1.26, 1.5], .35, .07, 0); },
    garrison: () => { P('clang', .5, .8); P('thud', .3, 1, .02); } }[k] || (() => {}))(); },
  grind2() { P('door', .7, .85); P('rock', .3, .7, .1); },
  settle(k) { P('thud', .9, .7); P('rock', .4, .8, .02); sfx.face(k); arp('gem', [1, 1.33], .3, .1, .15); },
  saltCamp() { P('bell', .5, .55, 0, 3); P('cloth', .6, .9, .1); P('hoof', .3, .9, .4); },
  saltClaim() { P('cloth', .7, 1.2); P('thud', .5, 1, .06); },
  horn() { P('bell', .45, .5, 0, 3); P('cloth', .3, .8, .02); },
  hoof() { P('hoof', .6, 1); },
  clash() { P('clang', .8, .9); P('clang', .6, 1.1, .16); P('thud', .5, .8, .05); },
  held() { P('clang', .4, 1.1); arp('bell', [1, 1.26, 1.5, 2], .3, .1, .12); },
  broke() { P('break', .7, 1); P('bell', .3, .55, .15, 2); },
  logdrop() { P('thud', 1, .75); P('thud', .6, 1, .22); P('timber', .4, .8, .22); },
  traders() { P('coin', .5, 1.2); P('gem', .3, 1.7, .1, 0); P('cloth', .3, 1.2, .05); },
  page() { P('page', .7, 1); },
  bookopen() { P('book', .6, 1); P('page', .4, 1.1, .08); },
  sealbreak() { P('break', .55, 1.7); P('gem', .45, 1.3, .1, 0); P('lock', .3, 1.4, .02); },
  chalk() { P('rock', .14, 3.2, 0, undefined, .2); P('stone', .1, 3.6, .09, undefined, .2); },
  hint() { P('wood', .5, .7); P('creak', .35, 1.1, .08); P('wood', .3, .55, .34); },
  slabUp() { P('door', .9, .7); P('thud', .8, .7, 1.0); },
  slabDown() { P('door', .75, .85); },
  offer() { P('bell', .4, .7, 0, 2); P('gem', .3, 1.5, .25, 0); },
  drop() { P('thud', .6, 1.1); },
  ally() { arp('gem', [1, 1.26, 1.5], .4, .08, .05); P('wood', .3, .9); },
  step() { P('step', .7, 1); },
  shield() { P('clang', .5, 1.3); P('wood', .4, 1.1, .02); },
  knock(hard = 1) { P('wood', .7 * hard, .7); P('rock', .4 * hard, 1, .02); },
  rout() { P('cloth', .5, 1.3); P('bell', .25, .6, .08, 2); },
  drawer() { P('door', .75, .8); P('squeak', .4, .9, .1); },
  drawerThud() { P('thud', .85, .9); },
  pick() { P('clang', .45, 1.6); P('stone', .55, 1.1, .01); },
  ride() { P('creak', .6, 1); P('chain', .5, .9, .1); },
  reveal(k) { P('rock', .6, .8); const r = k === 'vein' ? [1.5, 1.9, 2.5] : k === 'cavern' ? [.8, 1, 1.26] : k === 'seep' ? [1.5, 1.2] : [1, 1.26]; arp(k === 'cavern' ? 'bell' : 'gem', r, k === 'cavern' ? .25 : .4, .09, .12, 0); if (k === 'seep') P('splash', .4, 1.3, .1); },
  oreClink() { P('clang', .3, 2.2); P('gem', .35, 2, .02, 0); },
  mushPop() { P('wood', .35, 2.1); P('splash', .2, 1.8, .03); },
  sail() { P('cloth', .7, 1); P('creak', .45, .9, .1); },
  splash() { P('splash', .8, 1); P('wave', .25, 1.1, .05); },
  dock() { P('thud', .6, 1); P('wood', .4, .8, .05); P('bell', .3, 1.4, .12, 1); },
  fish() { P('splash', .55, 1.7); },
  pip() { P('gem', .3, 2, 0, 0); },
};
// dusk, dawn and gust also move the ambient beds, whether or not their samples loaded
const BED_EVENTS = { dusk() { dusk = true; applyBeds(); }, dawn() { dusk = false; applyBeds(); }, gust() { if (!ctx) return; gust = 1; applyBeds(); setTimeout(() => { gust = 0; applyBeds(); }, 2200); } };
export const sfx = {};
for (const k of Object.keys(synth)) sfx[k] = (...a) => {
  if (!ctx) return; if (BED_EVENTS[k]) BED_EVENTS[k]();
  miss = false; if (R[k]) { R[k](...a); if (!miss) return; }
  synth[k](...a);
};
