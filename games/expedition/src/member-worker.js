// Web Worker: owns the members between ticks so their settlements never cost a frame on the main thread.
import { tickMember, ctxFor } from './member.js';
let members = [], gen = 0;
self.onmessage = e => { const d = e.data;
  if (d.type === 'init') { members = d.members; gen = d.gen; self.postMessage({ type: 'ready', gen }); }
  else if (d.type === 'tick' && d.gen === gen) { members = members.map(m => tickMember(m, d.dt, ctxFor(m, d.ctx))); self.postMessage({ type: 'members', gen, members }); } };
