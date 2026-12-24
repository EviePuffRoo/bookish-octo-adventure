// Short recorded sounds, loaded after the first touch. Any failure just means silence.
let ctx, bed, want = ['bed_birds', .16], off = false; const bank = new Map(); try { off = localStorage.getItem('rivertown-mute') === '1'; } catch { /* fine */ }
const get = n => { if (!bank.has(n)) bank.set(n, fetch(`assets/sound/${n}.mp3`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b))); return bank.get(n); };
async function play(n, vol, loop) { const b = await get(n), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = !!loop; if (!loop) s.playbackRate.value = .95 + Math.random() * .1; g.gain.value = vol; s.connect(g).connect(ctx.destination); s.start(); return g; }
export const muted = () => off;
export function sound(n, vol = .7) { if (off) return; try { ctx ||= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); play(n, vol * .6).catch(() => {}); if (!bed) { bed = true; background(); } } catch { /* no audio here */ } }
// the sound of the place you are in: birds above, dripping water below
let now = null; async function background() { const w = want; try { const g = await play(w[0], .001, true); if (w !== want) { g.disconnect(); return; } const old = now, t = ctx.currentTime; now = g; g.gain.setTargetAtTime(w[1], t, .4); if (old) { old.gain.setTargetAtTime(0, t, .3); setTimeout(() => old.disconnect(), 1800); } } catch { /* silence is fine */ } }
export function ambience(n, vol) { want = [n, vol]; if (bed) background(); }
export function toggleMute() { off = !off; try { localStorage.setItem('rivertown-mute', off ? '1' : '0'); } catch { /* fine */ } if (ctx) off ? ctx.suspend() : ctx.resume(); return off; }
document.addEventListener('visibilitychange', () => { if (ctx && !off) document.hidden ? ctx.suspend() : ctx.resume(); });
