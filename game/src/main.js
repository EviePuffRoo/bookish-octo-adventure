// Screens, touch and sound. Rules live in rules.js, drawing in view.js.
import * as G from './rules.js';
import { riverX } from './map.js';
import { loadArt, loadSeason, makeView, look, pic } from './view.js';
import { sound, toggleMute, muted } from './sound.js';
const $ = i => document.getElementById(i), KEY = 'rivertown-1', app = $('app'), cv = $('c');
let s, V, mode = null, busy = false, seen = 0, album = [], queue = [];
const ic = (k, h) => { const m = pic(k); if (!m) return ''; const f = h / Math.max(m[2], m[3]); return `<i class="ic" style="width:${m[2] * f}px;height:${m[3] * f}px;background-size:${1400 * f}px auto;background-position:${-m[0] * f}px ${-m[1] * f}px"></i>`; };
const costs = c => `<span class="cost">${Object.entries(c).map(([k, v]) => `<span class="${s[k] < v ? 'no' : ''}">${ic('i_' + k, 21)}${v}</span>`).join('')}</span>`;
const short = c => { const m = Object.keys(c).filter(k => s[k] < c[k]).map(k => `${c[k] - s[k]} more ${k}`); return m.length ? 'Needs ' + m.join(' and ') : s.jobs < 1 ? 'No jobs left today' : ''; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ s, album, seen })); } catch { /* private browsing: play on without saving */ } };
const why = o => o.why.some(q => q[2] !== 'time') ? `<div class="why">${o.why.filter(q => q[2] !== 'time').map(([k, n, t]) => `<span class="${n < 0 ? 'no' : ''}">${k === 'grow' ? '' : ic('i_' + k, 21)}<b>${n > 0 ? '+' : '−'}${Math.abs(n)}${k === 'grow' ? ' growth' : ''}</b> ${t}</span>`).join('')}</div>` : '';

function hud() {
  const t = G.total(s), n = G.people(s), nx = G.RANKS[s.rank + 1];
  $('res').innerHTML = ['food', 'wood', 'coin'].map(k => `<div>${ic('i_' + k, 30)}<span>${s[k]}</span><small>${t[k] < 0 ? '−' : '+'}${Math.abs(t[k])}</small></div>`).join('');
  $('goaltext').textContent = nx ? `${G.RANKS[s.rank][1]}: ${n} of ${nx[0]} people for ${nx[1]}` : `${G.RANKS[s.rank][1]}: ${n} people`; $('bar').firstChild.style.width = nx ? Math.max(0, Math.min(100, n / nx[0] * 100)) + '%' : '100%';
  $('jobs').textContent = `Day ${s.day}, ` + (s.jobs ? `${s.jobs} job${s.jobs > 1 ? 's' : ''} left` : 'all jobs done');
  const fresh = s.found.length - seen; $('new').hidden = fresh < 1; $('new').textContent = fresh; tip();
  const S = G.season(s), d = G.daysLeft(s), left = s.raid && s.raid.day - s.day; $('bSeason').textContent = `${G.SEASONS[S].name}, ${d} day${d > 1 ? 's' : ''} left`;
  $('bRaid').hidden = !s.raid; if (s.raid) $('bRaid').textContent = s.raid.here ? 'Raiders are here' : `Raiders in ${left} day${left > 1 ? 's' : ''}`;
}
function tip(t) { // one line, and only when there is something worth doing
  const ripe = s.b.find(G.ready); $('tip').textContent = mode || busy ? '' : t || (s.raid?.here ? 'Tap the red sign to meet the raiders' : !s.b.length ? 'Tap Build and put up your first cottage' : ripe && s.jobs ? `A ${G.TYPES[ripe.t].name.toLowerCase()} is ready to grow. Tap it` : s.finds.length && s.day < 9 ? 'Something is floating by. Tap it' : s.jobs ? '' : 'All jobs done. End the day'); }
const changed = () => { V.sync(s); hud(); save(); };
function close() { const p = mode?.k === 'place'; mode = null; V.ghost = V.focus = null; V.liftTo = 0; $('sheet').hidden = true; if (p) resize(); hud(); }
function sheet(html) { const e = $('sheet'); e.innerHTML = html; e.hidden = false; $('tip').textContent = ''; e.querySelector('.x')?.addEventListener('click', () => { sound('page1'); close(); }); return e; }

function tray() {
  close(); mode = { k: 'tray' };
  const e = sheet(`<div class="head"><h2>${s.jobs ? 'What shall we build?' : 'No jobs left today'}</h2><button class="x" aria-label="Close">×</button></div><div class="tray">${Object.entries(G.TYPES).map(([t, d]) => { const ok = G.unlocked(s, t); return `<button data-t="${t}" class="${ok ? '' : 'locked'}" ${ok ? '' : 'disabled'}><span class="art">${ic(t, 78)}</span>${ok ? d.name : 'Locked'}${ok ? costs(G.cost(s, t)) : `<span class="soft">${d.blueprint ? 'Win a dare' : d.people + ' people'}</span>`}</button>`; }).join('')}</div>`);
  e.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { sound('wood1'); place(b.dataset.t); });
}
function place(t, id) { if (!id && !G.unlocked(s, t)) return; mode = { k: 'place', t, id }; const b = id && s.b.find(q => q.id === id); V.focus = null; V.ghost = { t, id, look: b ? look(b) : t, size: V.size1(b || { t, grow: 0, lvl: 1 }), c: null, r: null }; V.liftTo = V.lift = 0; resize(); aim(null); }
function aim(at) { // show what this spot would change, before anything is spent
  const { t, id } = mode, gh = V.ghost, d = G.TYPES[t]; let body = `<p>${d.does}</p><p class="soft">${d.likes}</p>`, bad = 'Tap a spot in the valley';
  if (at) { [gh.c, gh.r] = at; bad = G.blocked(s, t, gh.c, gh.r, id); gh.bad = !!bad; gh.deltas = [];
    if (!bad) { const q = structuredClone(s); let n; if (id) { n = q.b.find(b => b.id === id); n.c = gh.c; n.r = gh.r; } else { n = { id: -1, t, c: gh.c, r: gh.r, wait: 0, lvl: 1, grow: 0, born: 0, paid: {} }; q.b.push(n); }
      q.trees = q.trees.filter(k => k !== gh.c + ',' + gh.r); const A = G.rates(s), B = G.rates(q), me = B.get(n.id); let i = 0;
      for (const k of ['food', 'wood', 'coin']) if (me[k]) gh.deltas.push({ c: gh.c, r: gh.r, k, n: me[k], i: i++ });
      for (const b of s.b) if (b.id !== id) { let j = 0; for (const k of ['food', 'wood', 'coin', 'grow']) { const v = B.get(b.id)[k] - A.get(b.id)[k]; if (v) gh.deltas.push({ id: b.id, c: b.c, r: b.r, k, n: v, i: j++ }); } }
      const f = s.trees.includes(gh.c + ',' + gh.r); const pa = G.raidPower(s), pb = G.raidPower(q), up = Object.keys(G.WAYS).filter(k => pb[k] !== pa[k]).map(k => `<span class="${pb[k] < pa[k] ? 'no' : ''}"><b>${pb[k] > pa[k] ? '+' : '−'}${Math.abs(pb[k] - pa[k])}</b> ${RAID[k]}</span>`).join('');
      body = `${why(me) || (up ? '' : `<p>${d.does}</p>`)}${up ? `<div class="why">${up}</div>` : ''}<p class="soft">${f ? 'Clears this forest for 3 wood. ' : ''}${d.days > 1 && !id ? 'Takes 2 days to build. ' : ''}${me.why.length ? '' : d.likes}</p>`; bad = id ? (s.jobs ? '' : 'No jobs left today') : short(G.cost(s, t)); } }
  const e = sheet(`<div class="head"><h2>${id ? 'Move the ' + d.name.toLowerCase() : d.name}</h2>${id ? '' : costs(G.cost(s, t))}</div><div class="body">${body}</div><div class="row"><button id="no">Back</button><button id="yes" class="go" ${bad ? 'disabled' : ''}>${bad || (id ? 'Move here' : 'Build here')}</button></div>`);
  $('no').onclick = () => { sound('page1'); id ? info(id) : tray(); };
  $('yes').onclick = () => { let n = id; if (id) { if (!G.move(s, id, gh.c, gh.r)) return; } else { const b = G.build(s, t, gh.c, gh.r); if (!b) return; n = b.id; } sound(id ? 'timber1' : 'hammer1'); close(); V.pop(n); changed(); };
}
function info(id) {
  const b = s.b.find(q => q.id === id); if (!b) return close(); close(); mode = { k: 'info', id }; V.focus = id;
  const d = G.TYPES[b.t], o = G.rates(s).get(id), home = G.isHome(b), need = home ? G.HOME_READY : G.WORK_READY, name = b.form ? G.HOMES[b.form].name : (b.lvl > 1 ? 'Grand ' + d.name.toLowerCase() : d.name);
  let grow = '';
  if (b.wait) grow = `<p>Being built. Ready in ${b.wait} day${b.wait > 1 ? 's' : ''}.</p>`;
  else if (G.ready(b)) grow = home ? `<p><b>Ready to grow. What should it become?</b></p><div class="pick">${Object.entries(G.HOMES).map(([f, h]) => { const c = G.growCost(s, b, f); return `<button data-f="${f}" ${short(c) ? 'disabled' : ''}>${ic(f === 'row' ? 'rowhouse' : 'gardenhouse', 84)}${h.name}<small>${h.does}</small>${costs(c)}</button>`; }).join('')}</div>`
    : `<div class="row"><button class="go" data-f="up" ${short(G.growCost(s, b)) ? 'disabled' : ''}>${short(G.growCost(s, b)) || 'Make it bigger'} ${costs(G.growCost(s, b))}</button></div>`;
  else if (!G.done(b)) { const left = Math.ceil((need - b.grow) / Math.max(1, o.grow)); grow = `<div class="meter"><i style="width:${Math.min(100, b.grow / need * 100)}%"></i></div><p class="soft">Ready to grow in ${left} day${left > 1 ? 's' : ''}. ${home && o.grow < 3 ? d.likes : ''}</p>`; }
  const ppl = G.peopleIn(b);
  const e = sheet(`<div class="head"><h2>${name}</h2><button class="x" aria-label="Close">×</button></div>${b.wait ? '' : `<p>${ppl ? `Home for ${ppl}. ` : ''}${home ? '' : d.does}</p>${why(o)}`}${grow}<div class="row"><button id="mv" ${s.jobs ? '' : 'disabled'}>Move</button><button id="rm">Take down</button></div>`);
  e.querySelectorAll('[data-f]').forEach(q => q.onclick = () => { if (G.grow(s, id, q.dataset.f)) { sound('hammer2'); sound('gem2', .3); close(); V.pop(id); changed(); } });
  $('mv').onclick = () => { sound('wood1'); place(b.t, id); };
  $('rm').onclick = q => { if (!q.target.dataset.sure) { q.target.dataset.sure = 1; q.target.textContent = 'Sure? Full refund'; return; } G.remove(s, id); sound('timber1'); close(); changed(); };
  reveal(b);
}

const RAID = { fight: 'guards against raiders', block: 'logs against raiders', friend: 'welcome for raiders' };
function seasonSheet() {
  close(); mode = { k: 'season' }; const S = G.season(s), n = G.SEASONS[(S + 1) % 4], d = G.daysLeft(s), li = q => q.up.map(t => `<li>${t}</li>`).join('') + q.down.map(t => `<li class="no">${t}</li>`).join('');
  sheet(`<div class="head"><h2>${G.SEASONS[S].name}</h2><button class="x" aria-label="Close">×</button></div><ul>${li(G.SEASONS[S])}</ul><p><b>${n.name} comes in ${d} day${d > 1 ? 's' : ''}</b></p><ul class="soft">${li(n)}</ul>`);
}
const PLANS = { pass: ['Let them pass', 'They row by. Nothing is lost.'], ready: ['Get ready', 'A good prize if you are strong enough, a small one if not.'], dare: ['Dare them', 'Harder, for double the prize. Your first win brings the market blueprint.'] };
function raidSheet() { // before they land: choose how far to go, and see how the town measures up. Once here: choose how to meet them
  if (!s.raid) return; close(); mode = { k: 'raid' }; const here = s.raid.here, p = G.raidPower(s), need = G.raidNeed(s), n = s.raid.day - s.day, plan = s.raid.plan, prize = k => costs2(G.raidPrize(s, k, true));
  const e = sheet(`<div class="head"><h2>${here ? 'How will you meet them?' : `Raiders in ${n} day${n > 1 ? 's' : ''}`}</h2>${here ? '' : '<button class="x" aria-label="Close">×</button>'}</div>
  ${here ? '<p class="soft">Whatever happens, they take nothing.</p>' : `<div class="plans">${Object.entries(PLANS).map(([k, v]) => `<button data-p="${k}" aria-pressed="${k === plan}">${v[0]}</button>`).join('')}</div><p class="soft">${PLANS[plan][plan === 'dare' && s.market ? 0 : 1].replace('Dare them', 'Harder, for double the prize.')}</p>`}
  ${plan === 'pass' ? '' : Object.entries(G.WAYS).map(([k, w]) => `<${here ? 'button' : 'div'} class="way" data-w="${k}"><span class="art">${ic({ fight: 'watchtower', block: 'sawmill', friend: 'tavern' }[k], 50)}</span><span><b>${w.name}</b> <em class="${p[k] >= need ? 'gain' : ''}">${p[k]} of ${need}</em><i class="meter"><i style="width:${Math.min(100, p[k] / need * 100)}%"></i></i><small>${here ? '' : w.how}</small></span>${prize(k)}</${here ? 'button' : 'div'}>`).join('')}`);
  e.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { G.planRaid(s, b.dataset.p); sound('wood1'); save(); raidSheet(); });
  if (here) e.querySelectorAll('[data-w]').forEach(b => b.onclick = () => meet(b.dataset.w));
}
const costs2 = c => `<span class="cost">${Object.entries(c).map(([k, v]) => `<span>${ic('i_' + k, 21)}${v}</span>`).join('')}</span>`;
const TOLD = { fight: ['The guards held', 'The raiders saw the tower, heard the bell, and rowed home. They left in such a hurry that they dropped things.'], block: ['The river is shut', 'Logs from bank to bank. The raiders turned around, and you kept the timber.'], friend: ['Supper is served', 'They came for treasure and stayed for the stew. They paid, too.'] };
const MISS = { fight: 'They were not impressed, but they liked the town. ', block: 'They pushed the logs aside with an oar. ', friend: 'There was no room at the table, so they sang and rowed on. ' };
async function meet(way) {
  const o = G.meetRaid(s, way); if (!o) return; close(); busy = true; V.calm = false; hud(); sound(o.ok ? 'bell2' : 'splash2');
  if (o.ok && way === 'block') { V.jamY = 4; V.jam = 3.5; sound('timber1'); } if (o.ok && way === 'friend') { const t = s.b.find(b => b.t === 'tavern' && !b.wait && [1, -1].some(d => Math.abs(b.c + d + .5 - riverX(b.r + .5)) < .6)); if (V.raid) V.raid.to = t ? t.r + .5 : 6; } else if (V.raid) V.raid.to = o.ok ? -7 : 20;
  V.sync(s); await wait(1500); const f = o.found && G.FINDS.find(q => q.id === o.found);
  queue.push({ kind: o.ok ? `${o.have} of ${o.need}, well done` : `${o.have} of ${o.need}, not quite`, name: o.ok ? TOLD[way][0] : 'They rowed on by', text: o.ok ? TOLD[way][1] : `${MISS[way]}Next time: ${G.WAYS[way].how[0].toLowerCase() + G.WAYS[way].how.slice(1)}.`, extra: costs2(o.prize), art: 'raiders', snd: o.ok ? 'gem2' : 'page2' });
  if (f) queue.push({ kind: 'Discovery', name: f.name, text: f.text, gain: gift(f), art: ART[f.id], snd: 'gem2' });
  if (o.blueprint) queue.push({ kind: 'Blueprint', name: 'Market', text: G.TYPES.market.does, gain: 'You dared, and won. Now you can build one.', art: 'market', snd: 'bell2' });
  save(); next();
}

const ART = { soil: 'farm', edge: 'woodcutter', bread: 'bakery', smell: 'cottage_b', banks: 'bridge', tables: 'tavern_2', welcome: 'tavern', sawdust: 'sawmill', logrun: 'floatlog', garden: 'gardenhouse', bark: 'tannery', watch: 'watchtower', thaw: 'floatlog', drought: 'farm_2', harvest: 'bakery_2', hearth: 'rowhouse', guards: 'watchtower_2', jam: 'sawmill_2', friends: 'raiders' };
const gift = f => f.perk ? f.perk : 'A gift of ' + Object.entries(f.gift).map(([k, v]) => `${v} ${k}`).join(' and ') + '.';
function ledger() {
  close(); mode = { k: 'ledger' }; seen = s.found.length; const e = $('ledger'); sound('page2');
  e.innerHTML = `<div class="head"><h2>The town ledger</h2><button class="x" aria-label="Close">×</button></div><p class="soft">${G.SEASONS[G.season(s)].name}, day ${s.day}. ${G.people(s)} people, ${s.b.length} buildings.</p>
  ${album.length ? `<h3>The town over time</h3><div class="album">${album.map(a => `<figure><img alt="The town on day ${+a.d}" src="${a.u}"><figcaption>Day ${+a.d}</figcaption></figure>`).join('')}</div>` : ''}
  <h3>Discoveries, ${s.found.length} of ${G.FINDS.length}</h3>${G.FINDS.map(f => s.found.includes(f.id) ? `<div class="entry"><span class="art">${ic(ART[f.id], 56)}</span><div><b>${f.name}</b><p>${f.text}</p><p class="gain">${gift(f)}</p></div></div>` : `<div class="entry un"><span class="art">${ic(ART[f.id], 56)}</span><div><b>Not found yet</b><p class="soft">${f.clue}</p></div></div>`).join('')}
  <div class="row"><button id="mute">${muted() ? 'Turn sound on' : 'Turn sound off'}</button><button id="over">Start a new town</button></div>`;
  e.hidden = false; e.scrollTop = 0; const shut = () => { e.hidden = true; sound('page1'); mode = null; hud(); save(); };
  e.querySelector('.x').onclick = shut; $('mute').onclick = q => { q.target.textContent = toggleMute() ? 'Turn sound on' : 'Turn sound off'; };
  $('over').onclick = q => { if (!q.target.dataset.sure) { q.target.dataset.sure = 1; q.target.textContent = 'Sure? This town goes'; return; } s = fresh(); album = []; seen = 0; shut(); changed(); };
}
let raidNews = false;
function next() { // discoveries and new ranks, one card at a time
  const q = queue.shift(), e = $('card'); if (!q) { e.hidden = true; busy = false; V.calm = true; hud(); if (raidNews) { raidNews = false; raidSheet(); } return; }
  e.innerHTML = `<div><span class="art">${ic(q.art, 112)}</span><p class="soft">${q.kind}</p><h2>${q.name}</h2><p>${q.text}</p>${q.list ? `<ul>${q.list}</ul>` : ''}${q.extra || ''}${q.gain ? `<p class="gain">${q.gain}</p>` : ''}<button class="go">Lovely</button></div>`;
  e.hidden = false; sound(q.snd); e.querySelector('button').onclick = next; e.querySelector('button').focus({ preventScroll: true });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function fade(to, ms) { const from = V.night, t0 = performance.now(); for (let k = 0; k < 1;) { await new Promise(requestAnimationFrame); k = Math.min(1, (performance.now() - t0) / ms); V.night = from + (to - from) * k; } }
async function endDay() {
  if (busy) return; if (s.raid?.here) return raidSheet(); close(); if (V.raid?.to > 0) V.raid = null; busy = true; V.calm = false; hud(); sound('wood3'); await fade(1, 380);
  const ev = G.endDay(s); await Promise.race([V.sync(s), wait(2500)]); await wait(140); sound('bell2', .5); fade(0, 600); await wait(220);
  for (const id of [...ev.opened, ...ev.grew]) V.pop(id); if (ev.opened.length) sound('hammer2');
  for (const m of ev.made) { let i = 0; for (const k of ['food', 'wood', 'coin']) if (m[k] > 0) { V.float(m.id, k, m[k]); V.floats.at(-1).i = i++; } } if (ev.made.some(m => m.coin)) sound('coin2', .5);
  hud(); await wait(560); if (ev.find) sound('splash2', .4);
  if (ev.raid === 'here') { V.raid = { y: -4, to: 2.4 }; sound('splash2'); await wait(900); } if (ev.raid === 'passed') V.raid = { y: -4, to: 20 }; raidNews = ev.raid === 'here' || ev.raid === 'spotted';
  if (ev.album) { album.push({ d: s.day - 1, u: V.photo() }); if (album.length > 12) album.splice(1, 1); }
  if (ev.season != null) { const q = G.SEASONS[ev.season]; queue.push({ kind: 'A new season', name: q.name, text: '', list: q.up.map(t => `<li>${t}</li>`).join('') + q.down.map(t => `<li class="no">${t}</li>`).join(''), art: ['gardenhouse', 'raft', 'farm_2', 'cottage_b'][ev.season], snd: 'bell2' }); }
  if (ev.rank) queue.push({ kind: 'Your town is now a', name: G.RANKS[ev.rank][1], text: `${G.people(s)} people call it home.`, art: 'rowhouse', snd: 'bell2' });
  for (const t of ev.unlocked) queue.push({ kind: 'New building', name: G.TYPES[t].name, text: G.TYPES[t].does, gain: G.TYPES[t].likes, art: t, snd: 'page2' });
  for (const id of ev.found) { const f = G.FINDS.find(q => q.id === id); queue.push({ kind: 'Discovery', name: f.name, text: f.text, gain: gift(f), art: ART[id], snd: 'gem2' }); }
  save(); next();
}
function tap(px, py) {
  const [c, r] = V.tileAt(px, py); py += V.lift; if (s.raid?.here) return raidSheet(); if (mode?.k === 'place') { sound('wood1', .4); return aim([c, r]); }
  const f = s.finds.find(f => Math.hypot(px - V.X(riverX(f.r + .5) + .1), py - V.Y(f.r + .35)) < Math.max(26, V.tw * .5)); if (f) { G.collect(s, f.id); sound('splash2', .6); sound('sack1', .6); close(); V.floats.push({ x: riverX(f.r + .5), y: f.r, k: f.k, n: f.n, t: 0 }); return changed(); }
  // buildings stand taller than their tile, so a tap on a roof counts for the building below it
  const b = G.at(s, c, r) || (py - V.Y(r) > V.th * .35 && G.at(s, c, r + 1)); if (b) { sound('wood1', .5); return info(b.id); } close();
}
const fresh = () => G.newGame();
// while placing, the whole valley shrinks a little so no tile hides behind the panel
function resize() { const r = app.getBoundingClientRect(); V.size(r.width, r.height, $('top').offsetHeight + 30, mode?.k === 'place' ? 186 : $('dock').offsetHeight); }
function reveal(b) { V.liftTo = Math.max(0, V.Y(b.r + 1) + 12 - (V.h - $('sheet').offsetHeight)); } // slide up to keep the chosen building in sight
async function start(kept) {
  let o = kept?.s ? kept : null; if (!o) try { o = JSON.parse(localStorage.getItem(KEY)); } catch { /* none */ } if (o?.s?.v === 1) { s = G.upgrade(o.s); album = o.album || []; seen = Math.min(o.seen || 0, s.found.length); } else s = fresh();
  await Promise.all([loadArt(G.season(s)), document.fonts.load('700 20px Alegreya').catch(() => {}), document.fonts.load('24px Fell').catch(() => {})]);
  V = makeView(cv); $('bBuild').firstChild.innerHTML = ic('i_build', 28); $('bLedger').firstChild.innerHTML = ic('i_ledger', 28); hud(); resize(); await V.sync(s); if (s.raid?.here) V.raid = { y: 2.4, to: 2.4 }; addEventListener('resize', resize); $('load').remove();
  $('bBuild').onclick = () => { if (!busy) { sound('page1'); tray(); } }; $('bLedger').onclick = () => busy || ledger(); $('bEnd').onclick = endDay; $('bSeason').onclick = () => { if (!busy) { sound('page1'); seasonSheet(); } }; $('bRaid').onclick = () => { if (!busy) { sound('page1'); raidSheet(); } };
  let down = null; cv.onpointerdown = e => { if (busy) return; down = [e.offsetX, e.offsetY]; cv.setPointerCapture(e.pointerId); if (mode?.k === 'place') tap(...down); };
  cv.onpointermove = e => { if (!down || mode?.k !== 'place') return; const [c, r] = V.tileAt(e.offsetX, e.offsetY); if (c !== V.ghost.c || r !== V.ghost.r) aim([c, r]); }; cv.onpointerup = () => { down = null; };
  cv.onclick = e => { if (!busy && mode?.k !== 'place') tap(e.offsetX, e.offsetY); }; // on click, not pointerup: a panel opened any sooner would catch the same tap cv.onpointercancel = () => { down = null; };
  let last = 0; const loop = t => { requestAnimationFrame(loop); const gap = busy || mode?.k === 'place' || V.pops.size || V.floats.length || V.raid || Math.abs(V.lift - V.liftTo) > 1 ? 0 : 30; if (t - last < gap || !$('ledger').hidden) return; V.draw(Math.min(.1, (t - last) / 1000)); last = t; }; requestAnimationFrame(loop); // calm moments run at ~30 fps to spare the battery
}
globalThis.claude?.hot?.snapshot(() => ({ s, album, seen })); globalThis.rivertown = { get s() { return s; }, get V() { return V; }, G, sync: () => changed() };
const go = d => start(d).catch(e => { $('load').textContent = 'The valley would not open. Please reload.'; console.error(e); }); globalThis.claude?.hot?.ready ? globalThis.claude.hot.ready(go) : go(globalThis.claude?.hot?.data);
