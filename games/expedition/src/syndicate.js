// Main-thread side of the member engine: feeds play time to the worker (ticks only while you play) and hands the members back to the state.
// Off screen the members tick at 1 Hz; on screen (setOnScreen) every frame. Falls back to running inline when a module worker is unavailable.
import { tickMember, ctxFor } from './member.js';
export function createSyndicate(getMembers, apply, getCtx = () => null, ack = () => {}) {
  let worker = null, busy = false, acc = 0, gen = 0, onScreen = false, inline = false;
  const clone = o => JSON.parse(JSON.stringify(o));
  function boot() {
    gen++; busy = false; acc = 0;
    if (!inline) { try {
      if (!worker) { worker = new Worker(new URL('./member-worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = e => { const d = e.data; if (d.gen !== gen || d.type !== 'members') return; busy = false; apply(d.members); };
        worker.onerror = () => { inline = true; worker = null; busy = false; }; }
      worker.postMessage({ type: 'init', gen, members: clone(getMembers()) }); return; } catch (e) { inline = true; worker = null; } }
  }
  boot();
  return {
    // call every frame with the frame's dt; paused = the sundial is down, so nothing advances
    frame(dt, paused) {
      if (paused || !getMembers().length) return; acc += dt;
      if (acc < (onScreen ? .03 : 1) || busy) return;
      const d = acc; acc = 0;
      const ctx = getCtx(); ack();
      if (inline) { apply(getMembers().map(m => tickMember(clone(m), d, ctxFor(m, ctx)))); return; }
      busy = true; worker.postMessage({ type: 'tick', gen, dt: d, ctx }); },
    reset() { boot(); },
    setOnScreen(v) { onScreen = !!v; },
    get inline() { return inline; },
  };
}
