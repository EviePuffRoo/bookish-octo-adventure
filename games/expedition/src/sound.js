// Synthesised sound (WebAudio), no asset files. Starts on the first touch. Quiet by design.
let muted = false, ctx = null, master = null, windGain = null, noiseBuf = null, surfGain = null, surfWant = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // low, slow wind bed
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 140; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    windGain = ctx.createGain(); windGain.gain.value = 0.05; src.connect(f); f.connect(windGain); windGain.connect(master); src.start();
    // surf: slow swells of filtered noise, silent until the sea rises
    const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true; s2.playbackRate.value = .7; const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 700; const l2 = ctx.createOscillator(), lg2 = ctx.createGain(); l2.frequency.value = .09; lg2.gain.value = .03; surfGain = ctx.createGain(); surfGain.gain.value = surfWant; l2.connect(lg2); lg2.connect(surfGain.gain); s2.connect(f2); f2.connect(surfGain); surfGain.connect(master); s2.start(); l2.start();
  } catch (e) { ctx = null; }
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

export function setSurf(v) { surfWant = v ? .05 : 0; if (surfGain) surfGain.gain.setTargetAtTime(surfWant, ctx.currentTime, .8); }
export function setMuted(m, instant = false) {
  muted = m; if (!ctx) return;
  master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, instant ? .01 : m ? .35 : .04);
}
export const sfx = {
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
  dusk() { tone(440, 1.1, 'sine', .1, 0, 220); tone(330, 1.2, 'sine', .07, .1, 165); if (windGain) windGain.gain.setTargetAtTime(0.015, ctx.currentTime, .3); },
  dawn() { tone(262, 1, 'sine', .1, 0, 523); tone(392, 1, 'sine', .07, .1, 784); if (windGain) windGain.gain.setTargetAtTime(0.05, ctx.currentTime, .3); },
  gust() { if (!ctx) return; const t = ctx.currentTime; windGain.gain.cancelScheduledValues(t); windGain.gain.setTargetAtTime(0.16, t, .6); windGain.gain.setTargetAtTime(0.05, t + 2.2, .9); },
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
