// Screens, touch and sound. Rules live in rules.js, drawing in view.js.
import * as G from './rules.js';
import * as C from './county.js';
import { ROWS, riverX, useMap } from './map.js';
import { loadArt, loadSeason, makeView, look, pic } from './view.js';
import { sound, toggleMute, muted } from './sound.js';
const $ = i => document.getElementById(i), KEY = 'rivertown-1', app = $('app'), cv = $('c');
let W, s, V, mode = null, busy = false, seen = 0, album = [], queue = []; // W is the whole county; s is the town on screen
const ic = (k, h, map = W?.cur) => { const q = pic(k, map); if (!q) return ''; const [file, m] = q, f = h / Math.max(m[2], m[3]); return `<i class="ic ${file}" style="width:${m[2] * f}px;height:${m[3] * f}px;background-size:${1400 * f}px auto;background-position:${-m[0] * f}px ${-m[1] * f}px"></i>`; };
const costs = c => `<span class="cost">${Object.entries(c).map(([k, v]) => `<span class="${s[k] < v ? 'no' : ''}">${ic('i_' + k, 21)}${v}</span>`).join('')}</span>`;
const short = c => { const m = Object.keys(c).filter(k => s[k] < c[k]).map(k => `${c[k] - s[k]} more ${k}`); return m.length ? 'Needs ' + m.join(' and ') : s.jobs < 1 ? 'No jobs left today' : ''; };
const pack = () => { W.seen = seen; return W; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch { /* private browsing: play on without saving */ } };
const why = o => o.why.some(q => q[2] !== 'time') ? `<div class="why">${o.why.filter(q => q[2] !== 'time').map(([k, n, t]) => `<span class="${n < 0 ? 'no' : ''}">${k === 'grow' ? '' : ic('i_' + k, 21)}<b>${n > 0 ? '+' : '−'}${Math.abs(n)}${k === 'grow' ? ' growth' : ''}</b> ${t}</span>`).join('')}</div>` : '';

function hud() {
  const t = G.total(s), n = G.people(s), nx = G.rankAt(s, s.rank + 1) && [G.rankAt(s, s.rank + 1)], fl = C.flow(W, W.cur); for (const k in fl) t[k] += fl[k]; // the number beside each store already counts the caravans
  $('res').innerHTML = ['food', 'wood', 'coin'].map(k => `<div data-k="${k}">${ic('i_' + k, 30)}<span>${s[k] > 9999 ? (Math.floor(s[k] / 100) / 10).toFixed(1) + 'k' : s[k]}</span><small>${t[k] < 0 ? '−' : '+'}${Math.abs(t[k])}</small></div>`).join('');
  $('goaltext').textContent = nx ? `${W.towns.pine ? '' : G.rankName(s) + ': '}${n} of ${nx[0]} people for ${G.rankName(s, s.rank + 1)}` : `${G.rankName(s)}: ${n} people`; $('bar').firstChild.style.width = nx ? Math.max(0, Math.min(100, n / nx[0] * 100)) + '%' : '100%';
  { const g = G.NEEDS[W.cur], o = C.other(W, W.cur), r = o && C.there(W, o, G.total)[g]; $('goods').hidden = !o; if (o) $('goods').innerHTML = `${ic('i_' + g, 20)}<b>${s[g]}</b> +${r}`; }
  $('jobs').textContent = (s.jobs > 9 ? '' : `Day ${s.day}, `) + (s.jobs ? `${s.jobs} job${s.jobs > 1 ? 's' : ''} left` : 'all jobs done');
  const fresh = s.found.length - seen; $('new').hidden = fresh < 1; $('new').textContent = fresh; tip();
  const S = G.season(s), d = G.daysLeft(s), left = s.raid && s.raid.day - s.day; $('bSeason').innerHTML = `${G.SEASONS[S].name}, ${d} day${d > 1 ? 's' : ''} left${s.offer && !s.plan ? '<small class="bad">Choose a season plan</small>' : s.goal ? `<small>${G.goalOf(s).name}: ${s.goal.done ? 'won' : `${Math.min(G.goalCount(s), s.goal.n)} of ${s.goal.n}`}</small>` : ''}`;
  const op = !!C.open(W); $('bCounty').hidden = !op; $('dock').classList.toggle('four', op); $('bZoom').hidden = s.b.length < 8 || (!!mode && mode.k !== 'find'); $('bFind').hidden = s.b.length < 16 || !!mode; const h = W.towns.home.s, o = W.towns[C.other(W, W.cur)]?.s, call = W.cur !== 'home' && h.raid ? 'Raiders near Rivertown' : ''; $('need').hidden = !(call || (o?.offer && !o.plan)); $('need').textContent = '!'; $('bZoom').textContent = V?.z > 1.05 ? '−' : '+'; $('bZoom').setAttribute('aria-label', V?.z > 1.05 ? 'See the whole valley' : 'Look closer');
  $('bRaid').hidden = !s.raid; if (s.raid) $('bRaid').textContent = s.raid.here ? 'Raiders are here' : `Raiders in ${left} day${left > 1 ? 's' : ''}`;
}
function tip(t) { // one line, and only when there is something worth doing
  const ripe = s.b.find(G.ready), low = C.drain(W, W.cur); $('tip').textContent = mode || busy ? '' : t || (low ? `${C.PLACES[W.cur].name} is sending away nearly all its ${low}. Tap County` : '') || (s.raid?.here ? 'Tap the red sign to meet the raiders' : !s.b.length ? 'Tap Build and put up your first cottage' : G.movingDay(s) && V?.hurt?.length ? 'Moving is free today. Tap a red mark' : ripe && s.jobs ? `A ${G.TYPES[ripe.t].name.toLowerCase()} is ready to grow. Tap it` : s.finds.length && s.day < 9 ? 'Something is floating by. Tap it' : s.jobs ? '' : 'All jobs done. End the day'); }
const changed = () => { V.sync(s); hud(); save(); };
let cam = null;
function close() { V.only = null; const p = mode?.k === 'place' || mode?.k === 'find'; mode = null; V.ghost = V.focus = null; V.liftTo = 0; $('sheet').hidden = true; if (p) { resize(); if (cam) { [V.z, V.tx, V.ty] = cam; cam = null; } } hud(); }
function sheet(html) { const e = $('sheet'); e.innerHTML = html; e.hidden = false; $('tip').textContent = ''; e.querySelector('.x')?.addEventListener('click', () => { sound('page1'); close(); }); return e; }

const ICON = { hall: 'hall_4', grove: 'forest_0' }, hallName = () => s.map === 'pine' ? 'Mountain Hall' : 'River Hall', nameOf = t => t === 'hall' ? hallName() : G.TYPES[t].name;
function tray() {
  close(); mode = { k: 'tray' };
  const e = sheet(`<div class="head"><h2>${s.jobs ? 'What shall we build?' : 'No jobs left today'}</h2><button class="x" aria-label="Close">×</button></div><div class="tray">${Object.entries(G.TYPES).filter(([t]) => G.offered(s, t)).map(([t, d]) => { const own = d.one && s.b.some(b => b.t === t), ok = G.unlocked(s, t) && !own; return `<button data-t="${t}" class="${ok ? '' : 'locked'}" ${ok ? '' : 'disabled'}><span class="art">${ic(ICON[t] || t, 78)}</span>${ok || own ? nameOf(t) : 'Locked'}${ok ? costs(G.cost(s, t)) : own ? '<span class="soft">Built</span>' : `<span class="soft">${d.gift ? 'From raiders' : d.people + ' people'}</span>`}</button>`; }).join('')}</div>`);
  e.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { sound('wood1'); place(b.dataset.t); });
}
function place(t, id) { if (!id && !G.unlocked(s, t)) return; mode = { k: 'place', t, id }; const b = id && s.b.find(q => q.id === id); V.focus = null; V.ghost = { t, id, look: b ? look(b, s) : ICON[t] || t, size: V.size1(b || { t, grow: 0, lvl: 1 }), c: null, r: null }; V.liftTo = V.lift = 0; cam = V.z > 1 ? [V.z, V.tx, V.ty] : null; V.z = 1; V.tx = V.ty = 0; resize(); aim(null); }
function aim(at) { // show what this spot would change, before anything is spent
  const { t, id } = mode, gh = V.ghost, d = G.TYPES[t]; let body = `<p>${d.does}</p><p class="soft">${id ? 'Drag it around to compare spots.' : d.likes}</p>`, bad = 'Tap a spot in the valley';
  if (at) { [gh.c, gh.r] = at; bad = G.blocked(s, t, gh.c, gh.r, id); gh.bad = !!bad; gh.deltas = [];
    if (!bad) { const q = structuredClone(s); let n; if (id) { n = q.b.find(b => b.id === id); n.c = gh.c; n.r = gh.r; } else { n = { id: -1, t, c: gh.c, r: gh.r, wait: 0, lvl: 1, grow: 0, born: 0, paid: {} }; if (t !== 'grove') q.b.push(n); }
      q.trees = q.trees.filter(k => k !== gh.c + ',' + gh.r); if (t === 'grove') q.trees.push(gh.c + ',' + gh.r); const A = G.rates(s), B = G.rates(q), me = B.get(n.id) || { why: [] }; let i = 0;
      for (const k of ['food', 'wood', 'coin', 'stone', 'cloth']) if (me[k]) gh.deltas.push({ c: gh.c, r: gh.r, k, n: me[k], i: i++ });
      for (const b of s.b) if (b.id !== id) { let j = 0; for (const k of [...['food', 'wood', 'coin', 'stone', 'cloth'], 'grow']) { const v = B.get(b.id)[k] - A.get(b.id)[k]; if (v) gh.deltas.push({ id: b.id, c: b.c, r: b.r, k, n: v, i: j++ }); } }
      const f = s.trees.includes(gh.c + ',' + gh.r), wet = t === 'springhouse' ? G.watered(q, n).length : 0; const pa = G.raidPower(s), pb = G.raidPower(q), up = Object.keys(G.WAYS).filter(k => pb[k] !== pa[k]).map(k => `<span class="${pb[k] < pa[k] ? 'no' : ''}"><b>${pb[k] > pa[k] ? '+' : '−'}${Math.abs(pb[k] - pa[k])}</b> ${RAID[k]}</span>`).join('');
      body = `${t === 'springhouse' ? `<p><b>Waters ${wet || 'nothing'} below${wet ? '' : ' yet'}.</b></p>` : ''}${why(me) || (up ? '' : `<p>${d.does}</p>`)}${up ? `<div class="why">${up}</div>` : ''}<p class="soft">${f ? 'Clears this forest for 3 wood. ' : ''}${d.days > 1 && !id ? 'Takes 2 days to build. ' : ''}${me.why.length ? '' : d.likes}</p>`; bad = id ? (G.moveFree(s) || s.jobs ? '' : 'No jobs left today') : short(G.cost(s, t)); } }
  const e = sheet(`<div class="head"><h2>${id ? 'Move the ' + d.name.toLowerCase() : d.name}</h2>${id ? '' : costs(G.cost(s, t))}</div><div class="body">${body}</div><div class="row"><button id="no">Back</button><button id="yes" class="go" ${bad ? 'disabled' : ''}>${bad || (id ? G.moveFree(s) ? 'Move here, free' : 'Move here, 1 job' : 'Build here')}</button></div>`);
  $('no').onclick = () => { sound('page1'); id ? info(id) : tray(); };
  $('yes').onclick = () => { let n = id; if (id) { if (!G.move(s, id, gh.c, gh.r)) return; } else { const b = G.build(s, t, gh.c, gh.r); if (!b) return; n = b.id; } sound(id ? 'timber1' : 'hammer1'); close(); V.pop(n); changed(); };
}
function info(id) {
  const b = s.b.find(q => q.id === id); if (!b) return close(); close(); mode = { k: 'info', id }; V.focus = id;
  const d = G.TYPES[b.t], o = G.rates(s).get(id), home = G.isHome(b), need = G.need(b), opts = G.choices(s, b), up = b.t === 'hall' ? opts.length : G.ready(b), here = o => { const q = Object.entries(o); return q.length ? `<small class="here">Here: ${q.map(([k, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)} ${k}`).join(', ')} a day</small>` : '<small>Adds nothing in this spot yet</small>'; };
  const name = b.form ? (b.lvl > 1 ? G.GRAND[b.form] : G.HOMES[b.form]).name : b.t === 'hall' ? hallName() : b.craft ? G.CRAFTS[b.t][b.craft][0] : (b.lvl > 1 ? 'Grand ' + d.name.toLowerCase() : d.name);
  const mast = G.canMaster(s, b), mc = mast && G.masterCost(s), mno = mast && short(mc), art = f => home && !b.form ? { row: 'rowhouse', garden: 'gardenhouse', long: 'longhouse' }[f] : b.form ? { row: 'terrace', garden: 'manor' }[b.form] : `${b.t}_${b.lvl + 1}`;
  let grow = '';
  if (b.wait) grow = `<p>Being built. Ready in ${b.wait} day${b.wait > 1 ? 's' : ''}.</p>`;
  else if (up) grow = `<p><b>${b.t === 'hall' ? `Stage ${b.lvl + 1} of 4` : opts.length > 1 ? 'Ready to grow. What should it become?' : 'Ready to grow'}</b></p><div class="pick" style="--n:${opts.length}">${opts.map(([f, n, does]) => { const c = G.growCost(s, b, f), no = short(c); return `<button data-f="${f}" ${no ? 'disabled' : ''}>${ic(art(f), opts.length > 2 ? 66 : 80)}<span>${n}<small>${does}</small>${b.t !== 'hall' && (opts.length > 1) ? here(G.preview(s, id, f)) : ''}${costs(c)}${no ? `<small class="bad">${no}</small>` : ''}</span></button>`; }).join('')}</div>`;
  else if (!G.done(b)) { const left = Math.ceil((need - b.grow) / Math.max(1, o.grow)); grow = `<div class="meter"><i style="width:${Math.min(100, b.grow / need * 100)}%"></i></div><p class="soft">Ready to grow in ${left} day${left > 1 ? 's' : ''}. ${home && !b.form && o.grow < 3 ? d.likes : ''}</p>`; }
  if (mast) grow += `<div class="goal"><b>Masterwork</b><p>${G.masterGain(b)}</p><div class="row"><button id="mast" class="go" ${mno ? 'disabled' : ''}>${mno || 'Build the masterwork'}</button></div><p>${costs(mc)}</p></div>`;
  const ppl = G.peopleIn(b), better = up || ['hall', 'green', 'runestone'].includes(b.t) ? 0 : G.betterBy(s, id), free = G.moveFree(s), sty = s.gifts.includes('style') && G.canStyle(b);
  const e = sheet(`<div class="head"><h2>${name}</h2><button class="x" aria-label="Close">×</button></div>${b.wait ? '' : `<p>${ppl ? `Home for ${ppl}. ` : ''}${b.master ? '<b>A masterwork.</b> ' : ''}${b.form === 'long' ? 'The clan eats 2 food a day. Counts double against raiders.' : home ? '' : b.craft ? G.CRAFTS[b.t][b.craft][1] + '.' : b.t === 'hall' ? G.HALL.slice(0, b.lvl).map(h => h.perk).join('. ') + '.' : b.t === 'green' ? `Every home and workplace beside it makes ${G.greenPower(s)} more. ${s.ribbons < 7 ? `Win ${s.ribbons < 3 ? 3 : 7} season goals and every green becomes grander (${s.ribbons} so far).` : ''}` : d.does}</p>${why(o)}`}${grow}${better > 1 ? `<p class="better">Somewhere else it could add ${better} more a day.</p>` : ''}
  <div class="row wrap"><button id="mv" ${free || s.jobs ? '' : 'disabled'}>Move${free ? ', free' : ', 1 job'}</button>${sty ? `<button id="sty">${b.style ? 'Usual colors' : 'Raider colors'}</button><button id="blk">${b.style ? 'Usual, whole block' : 'Raider, whole block'}</button>` : ''}${b.craft ? `<button id="alt" ${s.jobs ? '' : 'disabled'}>Become ${G.CRAFTS[b.t][G.other(b)][0]}, 1 job</button>` : ''}<button id="rm">Take down</button></div>`);
  const paintIt = all => () => { const n = G.restyle(s, id, all); if (n) { sound('hammer2'); close(); V.pop(id); changed(); const q = G.quarter(s).size; tip(q ? `Your raider quarter has ${q} buildings` : 'Four that touch become a raider quarter'); } };
  if (sty) { $('sty').onclick = paintIt(false); $('blk').onclick = paintIt(true); }
  if (mast) $('mast').onclick = () => { if (!G.master(s, id)) return; sound('hammer2'); sound('gem2', .4); close(); V.pop(id); changed(); if (s.fresh) { const f = G.FINDS.find(q => q.id === s.fresh); delete s.fresh; busy = true; queue.push({ kind: 'Discovery', name: f.name, text: f.text, gain: gift(f), art: 'gilt', snd: 'gem2' }); C.share(W); setTimeout(next, 700); } };
  if (b.craft) $('alt').onclick = () => { if (G.retrain(s, id)) { sound('hammer2'); close(); V.pop(id); changed(); } };
  e.querySelectorAll('[data-f]').forEach(q => q.onclick = () => { if (G.grow(s, id, q.dataset.f)) { sound('hammer2'); sound('gem2', .3); close(); V.pop(id); changed(); if (b.t === 'hall') { busy = true; hallCard(b.lvl); setTimeout(next, 900); } } });
  $('mv').onclick = () => { sound('wood1'); place(b.t, id); };
  $('rm').onclick = q => { if (!q.target.dataset.sure) { q.target.dataset.sure = 1; q.target.textContent = 'Sure? Full refund'; return; } G.remove(s, id); sound('timber1'); close(); changed(); };
  reveal(b);
}

const RAID = { fight: 'guards against raiders', block: 'logs against raiders', friend: 'welcome for raiders' };
let want = 'food';
function tradeSheet(k) { // tap a resource: where it comes from, and what the boats will swap for it
  if (k) want = k; close(); mode = { k: 'trade' }; const open = G.tradeOpen(s), rate = G.tradeRate(s), left = G.tradeLeft(s), n = Math.min(10, left);
  const fl = C.flow(W, W.cur)[want], tt = G.total(s)[want];
  const e = sheet(`<div class="head"><h2>${want[0].toUpperCase() + want.slice(1)}</h2><button class="x" aria-label="Close">×</button></div>
  <p>The town makes ${sg(tt)} a day.${fl ? ` Caravans ${fl > 0 ? 'bring' : 'take away'} <b class="${fl > 0 ? 'gain' : 'bad'}">${Math.abs(fl)}</b>, so the store changes by <b>${sg(tt + fl)}</b>.` : ''}</p><p><b>River trade</b></p>
  ${!open ? '<p>Trading boats start to stop here when your town is a Hamlet.</p>' : `<p>Swap what you have too much of for <b>${want}</b>. The boats take ${rate} for 1${rate > 2 ? ', or 2 for 1 once you have a market' : ''}.</p>
  ${n < 1 ? '<p class="soft">The boats are full. More come tomorrow.</p>' : `<div class="pick">${['food', 'wood', 'coin'].filter(q => q !== want).map(q => `<button data-s="${q}" ${s[q] < n * rate ? 'disabled' : ''}>${ic('i_' + q, 54)}<span>Give ${n * rate} ${q}<small>Get ${n} ${want}</small></span></button>`).join('')}</div><p class="soft">Room for ${left} more today. Trading does not use a job.</p>`}`}`);
  e.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { if (G.trade(s, b.dataset.s, want, n)) { sound('gem2', .5); hud(); save(); tradeSheet(); } });
}
const sg = n => (n < 0 ? '−' : '+') + Math.abs(n), gains = q => { const L = Object.entries(q); return L.length ? L.map(([k, v]) => `<span class="${v < 0 ? 'no' : ''}">${ic('i_' + k, 20)}<b>${sg(v)}</b></span>`).join('') : ''; };
// one choice of three each season. The numbers are what it would do to the town exactly as it stands
function planSheet() {
  if (!s.offer || s.plan) return seasonSheet(); close(); mode = { k: 'plan' };
  const e = sheet(`<div class="head"><h2>A plan for ${G.SEASONS[G.season(s)].name.toLowerCase()}</h2><button class="x" aria-label="Close">×</button></div><p class="soft">Pick one. It lasts until the season ends. ${G.movingDay(s) ? 'Moving is free today, so you can rearrange the town to suit it.' : ''}</p>${s.offer.map(id => { const p = G.PLANS.find(q => q.id === id); return `<button class="plan" data-p="${id}"><b>${p.name}</b><span class="gain">${p.up}.</span><span class="bad">${p.down}.</span><span class="why">${(q => q ? q + '<em>a day, as things stand</em>' : '<em>No change to the town as it stands</em>')(gains(G.planGain(s, id)))}</span></button>`; }).join('')}`);
  e.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { if (G.pickPlan(s, b.dataset.p)) { sound('bell2', .6); close(); changed(); tip(`${G.planOf(s).name} begins`); } });
}
// find one kind of building in a crowded town: everything else fades
function findSheet(k) {
  close(); mode = { k: 'find' }; const kinds = [...new Set(s.b.filter(b => !b.wait && !G.isHome(b)).map(b => b.t))].sort((a, b) => G.TYPES[a].name < G.TYPES[b].name ? -1 : 1), L = [['ready', 'Ready to grow', 'i_build', s.b.filter(G.ready).length], ...(s.linked ? [['master', 'Can be a masterwork', 'gilt', s.b.filter(b => G.canMaster(s, b)).length]] : []), ['home', 'Homes', 'cottage', s.b.filter(b => G.isHome(b) && !b.wait).length], ...kinds.map(t => [t, nameOf(t), ICON[t] || t, s.b.filter(b => b.t === t && !b.wait).length])].filter(q => q[3]);
  V.only = k || null; const e = sheet(`<div class="head"><h2>Find a building</h2><button class="x" aria-label="Close">×</button></div><div class="tray find">${L.map(([t, n, a, c]) => `<button data-t="${t}" aria-pressed="${t === k}"><span class="art">${ic(a, 44)}</span>${n}<small>${c}</small></button>`).join('')}</div>`);
  const tr = e.querySelector('.tray'), on = tr.querySelector('[aria-pressed=true]'); if (on) tr.scrollLeft = on.offsetLeft - 120;
  e.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { sound('wood1', .5); findSheet(b.dataset.t === k ? null : b.dataset.t); }); resize(); hud();
}
function askBox(id) { // what this town has asked the other one for
  const q = W.asks?.[id]; if (!q) return ''; const o = C.other(W, id); return `<div class="goal"><b>${C.PLACES[id].name} asks for ${q.n} ${q.k}</b> <em>${q.done ? 'Filled' : `${q.got} of ${q.n}`}</em><i class="meter"><i style="width:${Math.min(100, q.got / q.n * 100)}%"></i></i><p class="soft">${C.PLACES[o].name} makes ${C.there(W, o, G.total)[q.k]} a day, sent every evening. ${q.done ? 'A new order comes next season.' : `Fill it this season and ${C.PLACES[o].name} earns ${costs2(C.askPrize(W, id))}, with a ribbon for both.`}</p></div>`; }
function seasonSheet() {
  close(); mode = { k: 'season' }; const S = G.season(s), n = G.SEASONS[(S + 1) % 4], d = G.daysLeft(s), li = q => q.up.map(t => `<li>${t}</li>`).join('') + q.down.map(t => `<li class="no">${t}</li>`).join('');
  const g = s.goal && G.goalOf(s), have = g && G.goalCount(s);
  const pl = G.planOf(s); const e = sheet(`<div class="head"><h2>${G.SEASONS[S].name}</h2><button class="x" aria-label="Close">×</button></div>${pl ? `<div class="goal"><b>${pl.name}</b> <em>Your plan</em><p class="gain">${pl.up}.</p><p class="bad">${pl.down}.</p></div>` : s.offer ? '<div class="row"><button class="go" id="toplan">Choose a season plan</button></div>' : ''}${g ? `<div class="goal"><b>${g.name}</b> <em>${s.goal.done ? 'Won' : `${Math.min(have, s.goal.n)} of ${s.goal.n}`}</em><i class="meter"><i style="width:${s.goal.done ? 100 : Math.min(100, have / s.goal.n * 100)}%"></i></i><p>${g.text(s.goal.n)} ${s.goal.done ? '' : 'Checked at the end of each day.'}</p><p class="soft">Wins ${costs2(G.goalPrize(s))} and a ribbon. You have ${s.ribbons}. ${s.ribbons < 7 ? `At ${s.ribbons < 3 ? 3 : 7}, village greens grow grander.` : ''}</p></div>` : ''}<ul>${li(G.SEASONS[S])}</ul><p><b>${n.name} comes in ${d} day${d > 1 ? 's' : ''}</b></p><ul class="soft">${li(n)}</ul>`); if ($('toplan')) $('toplan').onclick = () => { sound('page1'); planSheet(); };
}
const PLANS = { pass: 'Let them pass', ready: 'Get ready', dare: 'Dare them' };
function raidSheet() { // before they land: choose how far to go, and see how the town measures up. Once here: choose how to meet them
  if (!s.raid) return; close(); mode = { k: 'raid' }; const here = s.raid.here, p = G.raidPower(s), need = G.raidNeed(s), n = s.raid.day - s.day, plan = s.raid.plan, crew = G.crewOf(s), gift = G.nextDare(s), T = { fight: 'watchtower', block: 'sawmill', friend: 'tavern' };
  const about = { pass: 'They row by. Nothing is lost and nothing is won.', ready: `Reach ${need} in any one of these before they land. Fall short and you still get a third of the prize.`, dare: `Harder: reach ${need}. Double the prize${gift ? `, and winning brings something of theirs: <b>${gift[1]}</b>.` : C.open(W) ? ', and winning makes friends: your caravans carry 3 more each day, for good.' : '.'}` }[plan];
  const e = sheet(`<div class="head"><h2>${here ? 'How will you meet them?' : `Raiders in ${n} day${n > 1 ? 's' : ''}`}</h2>${here ? '' : '<button class="x" aria-label="Close">×</button>'}</div>
  ${crew ? `<p><b>${crew.name}.</b> ${crew.text}</p>` : ''}${here ? `<p class="soft">Pick one. They never take anything.${plan === 'dare' && gift ? ` Win to get: <b>${gift[1]}</b>.` : ''}</p>` : `<div class="plans">${Object.entries(PLANS).map(([k, v]) => `<button data-p="${k}" aria-pressed="${k === plan}">${v}</button>`).join('')}</div><p class="soft">${about}</p>`}
  ${plan === 'pass' ? '' : Object.entries(G.WAYS).map(([k, w]) => { const ok = p[k] >= need, fresh = !s.found.includes(w.find), can = !here && !ok && s.jobs && G.unlocked(s, T[k]); return `<${here ? 'button' : 'div'} class="way" data-w="${k}"><span class="art">${ic(T[k], 50)}</span><span><b>${w.name}</b> <em class="${ok ? 'gain' : 'bad'}">${ok ? 'Strong enough' : `${need - p[k]} short`} (${p[k]} of ${need})</em><i class="meter"><i style="width:${Math.min(100, p[k] / need * 100)}%"></i></i>
    <small class="win">${here && !ok ? 'You get' : 'Win'} ${costs2(G.raidPrize(s, k, ok || !here))}${fresh && (ok || !here) ? ' and a discovery' : ''}</small>${here ? '' : `<small>${w.how}.</small>`}</span>${can ? `<button data-b="${T[k]}">Build</button>` : ''}</${here ? 'button' : 'div'}>`; }).join('')}`);
  e.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { G.planRaid(s, b.dataset.p); sound('wood1'); save(); raidSheet(); });
  e.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { sound('wood1'); place(b.dataset.b); });
  if (here) e.querySelectorAll('[data-w]').forEach(b => b.onclick = () => meet(b.dataset.w));
}
const costs2 = c => `<span class="cost">${Object.entries(c).map(([k, v]) => `<span>${ic('i_' + k, 21)}${v}</span>`).join('')}</span>`;
const TOLD = { fight: ['The guards held', 'The raiders saw the tower, heard the bell, and rowed home. They left in such a hurry that they dropped things.'], block: ['The river is shut', 'Logs from bank to bank. The raiders turned around, and you kept the timber.'], friend: ['Supper is served', 'They came for treasure and stayed for the stew. They paid, too.'] };
const MISS = { fight: 'They were not impressed, but they liked the town. ', block: 'They pushed the logs aside with an oar. ', friend: 'There was no room at the table, so they sang and rowed on. ' };
async function meet(way) {
  const o = G.meetRaid(s, way); if (!o) return; close(); busy = true; V.calm = false; hud(); sound(o.ok ? 'bell2' : 'splash2');
  if (o.ok && way === 'block') { V.jamY = 4; V.jam = 3.5; sound('timber1'); } if (o.ok && way === 'friend') { const t = s.b.find(b => b.t === 'tavern' && !b.wait && [1, -1].some(d => Math.abs(b.c + d + .5 - riverX(b.r + .5)) < .6)); if (V.raid) V.raid.to = t ? t.r + .5 : 6; } else if (V.raid) V.raid.to = o.ok ? -7 : 20;
  V.sync(s); await wait(1500); const f = o.found && G.FINDS.find(q => q.id === o.found);
  queue.push({ kind: o.ok ? `${o.have} of ${o.need}, well done` : `${o.have} of ${o.need}, not quite`, name: o.ok ? TOLD[way][0] : 'They rowed on by', text: o.ok ? TOLD[way][1] : `${MISS[way]}Next time: ${G.WAYS[way].how[0].toLowerCase() + G.WAYS[way].how.slice(1)}.`, extra: costs2(o.prize), gain: o.friend && C.open(W) ? 'New friends: your caravans carry 3 more.' : '', art: 'raiders', snd: o.ok ? 'gem2' : 'page2' });
  if (f) queue.push({ kind: 'Discovery', name: f.name, text: f.text, gain: gift(f), art: ART[f.id], snd: 'gem2' });
  if (o.gift) queue.push({ kind: 'A gift from the raiders', name: o.gift[1], text: o.gift[2], gain: 'You dared, and won.', art: { market: 'market', long: 'longhouse', style: 'raiders', runestone: 'runestone' }[o.gift[0]], snd: 'bell2' });
  C.share(W); save(); next();
}

const hallCard = n => queue.push({ kind: `The ${hallName()}, stage ${n} of 4`, name: G.HALL[n - 1].name, text: n > 3 ? 'The great work is finished. People will row for days just to see it.' : 'The whole town came to watch.', gain: G.HALL[n - 1].perk, art: 'hall_' + n, snd: 'bell2' });
const ART = { wind: 'windmill', runoff: 'springhouse', bolt: 'weaver', master2: 'gilt', green: 'green_2', grove: 'sapling', renown: 'smithy_3', quarter: 'longhouse', caravan: 'raft', forage: 'herbalist', crag: 'quarry', mason: 'quarry_2', shelter: 'farm', ice: 'fishery', cider: 'orchard', tools: 'smithy', master: 'bakery_3', kin: 'longhouse', soil: 'farm', edge: 'woodcutter', bread: 'bakery', smell: 'cottage_b', banks: 'bridge', tables: 'tavern_2', welcome: 'tavern', sawdust: 'sawmill', logrun: 'floatlog', garden: 'gardenhouse', bark: 'tannery', watch: 'watchtower', thaw: 'floatlog', drought: 'farm_2', harvest: 'bakery_2', hearth: 'rowhouse', guards: 'watchtower_2', jam: 'sawmill_2', friends: 'raiders' };
const gift = f => f.perk ? f.perk : 'A gift of ' + Object.entries(f.gift).map(([k, v]) => `${v} ${k}`).join(' and ') + '.';
function nameLine() { // what this town is known for, and how close it is to a name
  const r = G.renown(s), L = Object.entries(r.n).filter(q => q[1]); if (!L.length) return ''; const WORDS = { food: 'food', wood: 'timber', coin: 'crafts', stone: 'stone', cloth: 'cloth' };
  return `<h3>What the town is known for</h3><p>${r.k ? `Known up and down the river for ${G.KNOWN[r.k]}. Every ${WORDS[r.k]} specialty makes 3 more${['stone', 'cloth'].includes(r.k) ? '' : `, and caravans carry half again as much ${r.k}`}.` : `Not known for anything yet. ${G.NAME_AT} specialties of the same kind will change that.`}</p><p class="soft">Specialties so far: ${L.map(([k, n]) => `${n} ${WORDS[k]}`).join(', ')}. Only the largest kind counts.</p>`;
}
// stuck? Ask for a nudge first, then for the whole answer. Nobody has to
const hint = f => { const n = W.hints?.[f.id] || 0, [needs, how] = HOW[f.id]; return `${n > 0 ? `<p><b>You will need:</b> ${needs}.</p>` : ''}${n > 1 ? `<p><b>How:</b> ${how}</p>` : `<button class="nudge" data-h="${f.id}">${n ? 'Just tell me' : 'Give me a hint'}</button>`}`; };
const HOW = {
  soil: ['a farm and clean water', 'Build a farm touching the river, away from any tannery upstream.'], edge: ['a woodcutter', 'Build a woodcutter touching two forest tiles.'], bread: ['a bakery and a farm', 'Put them side by side.'], smell: ['a bakery and a home', 'Put them side by side.'], banks: ['buildings on both sides of the river', 'Build something on each bank.'],
  tables: ['a tavern and homes', 'Put a tavern where it touches two homes.'], welcome: ['a tavern', 'Build it touching the river.'], sawdust: ['a sawmill and a woodcutter', 'Put them side by side.'], logrun: ['a woodcutter and a sawmill, both on the river', 'Put the sawmill further down the river than the woodcutter.'], garden: ['a garden house', 'Grow a cottage into a garden house touching two other buildings.'],
  bark: ['a tannery', 'Put it beside a woodcutter or a farm.'], watch: ['a watchtower and a bakery', 'Put them side by side.'], thaw: ['a woodcutter and a sawmill on the river, in spring', 'Have logs floating to a sawmill when a spring day ends.'], drought: ['two farms, in summer', 'Have two farms touching clean water when a summer day ends.'], harvest: ['a bakery and two farms, in autumn', 'Have a bakery touching two farms when an autumn day ends.'],
  hearth: ['a home and a bakery or tavern, in winter', 'Have them side by side when a winter day ends.'], shelter: ['a farm, in winter', 'Have it beside a home or a bakery when a winter day ends.'], ice: ['a fishery, in winter', 'Have a fishery when a winter day ends.'], cider: ['an orchard and a tavern', 'Put them side by side.'], tools: ['a smithy', 'Surround it with three farms, woodcutters, sawmills, orchards or fisheries.'],
  master: ['any workplace', 'Grow it twice, then choose its specialty.'], kin: ['a longhouse, which the raiders give you', 'Put it beside another home.'], green: ['a village green', 'Put it where it touches three buildings.'], grove: ['a grove', 'Plant one and wait 2 days.'], renown: ['four specialties that make the same thing', 'For example, four that all make food. The ledger counts them at the top.'],
  quarter: ['four buildings in raider colors', 'Tap a home, then Raider, whole block. Four must touch, in Rivertown.'], caravan: ['two towns', 'Open County and choose something to send.'], forage: ['a herbalist, in Pinewood', 'Put it beside a forest, with two empty tiles beside it too.'], crag: ['a quarry, in Pinewood', 'Put it where the cliff turns a corner, so it touches two cliff tiles.'], mason: ['a quarry, in Pinewood', 'Grow it once.'],
  wind: ['a windmill, in Pinewood', 'Build it on the top terrace with nothing touching it.'], runoff: ['a spring house and a farm, orchard or herbalist, in Pinewood', 'Put the spring house beside the water on a higher terrace, in the same column as the farm or the next one.'], bolt: ['a weaver and a farm, in Rivertown', 'Put them side by side.'], master2: ['a building at its last stage, and goods from the other valley', 'Tap a terrace, a manor or any specialty and build its masterwork.'],
  guards: ['a strong watchtower, when raiders come', 'Meet them with Stand guard, and be strong enough.'], jam: ['a strong sawmill, when raiders come', 'Meet them with Jam the river, and be strong enough.'], friends: ['a strong riverside tavern, when raiders come', 'Meet them with Welcome them, and be strong enough.'],
};
function ledger(keep) {
  close(); mode = { k: 'ledger' }; seen = s.found.length; const e = $('ledger'); if (!keep) sound('page2');
  e.innerHTML = `<div class="head"><h2>${C.PLACES[W.cur].name}</h2><button class="x" aria-label="Close">×</button></div><p class="soft">${G.SEASONS[G.season(s)].name}, day ${s.day}. ${G.people(s)} people, ${s.b.length} buildings.</p>${nameLine()}
  ${album.length ? `<h3>The town over time</h3><div class="album">${album.map(a => `<figure><img alt="The town on day ${+a.d}" src="${a.u}"><figcaption>Day ${+a.d}</figcaption></figure>`).join('')}</div>` : ''}
  ${s.raids || s.gifts.length ? `<h3>Gifts from the raiders, ${s.gifts.length} of ${G.DARES.length}</h3>${G.DARES.map(d => { const got = s.gifts.includes(d[0]); return `<div class="entry ${got ? '' : 'un'}"><span class="art">${ic({ market: 'market', long: 'longhouse', style: 'raiders', runestone: 'runestone' }[d[0]], 56)}</span><div><b>${got ? d[1] : 'Not won yet'}</b><p class="${got ? '' : 'soft'}">${got ? d[2] : 'Win a dare against the raiders.'}</p></div></div>`; }).join('')}` : ''}
  <h3>Discoveries, ${s.found.length} of ${G.FINDS.length}</h3>${G.FINDS.map(f => s.found.includes(f.id) ? `<div class="entry"><span class="art">${ic(ART[f.id], 56)}</span><div><b>${f.name}</b><p>${f.text}</p><p class="gain">${gift(f)}</p></div></div>` : `<div class="entry un"><span class="art">${ic(ART[f.id], 56)}</span><div><b>Not found yet</b><p class="soft">${f.clue}</p>${hint(f)}</div></div>`).join('')}
  <div class="row"><button id="mute">${muted() ? 'Turn sound on' : 'Turn sound off'}</button><button id="over">Start over</button></div>`;
  e.hidden = false; e.scrollTop = keep || 0; e.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { (W.hints ||= {})[b.dataset.h] = (W.hints[b.dataset.h] || 0) + 1; save(); ledger(e.scrollTop); }); const shut = () => { e.hidden = true; sound('page1'); mode = null; hud(); save(); };
  e.querySelector('.x').onclick = shut; $('mute').onclick = q => { q.target.textContent = toggleMute() ? 'Turn sound on' : 'Turn sound off'; };
  $('over').onclick = q => { if (!q.target.dataset.sure) { q.target.dataset.sure = 1; q.target.textContent = 'Sure? Every town goes'; return; } fresh(); V.reset(); shut(); changed(); };
}
const rankCard = n => queue.push({ kind: `${C.PLACES[W.cur].name} is now a`, name: G.rankName(s, n), text: G.RANK_GIFTS[n].perk, extra: costs2(G.RANK_GIFTS[n].gift), art: ['', 'raft', 'rowhouse', 'lamp', 'planter', 'pennant'][n], snd: 'bell2' });
const goalCard = g => queue.push({ kind: `Ribbon number ${g.ribbons}`, name: g.name, text: [3, 7].includes(g.ribbons) ? 'Every village green in town has grown grander, and does more.' : 'The whole town turned out for it.', extra: costs2(g.prize), art: g.ribbons >= 7 ? 'green_3' : g.ribbons >= 3 ? 'green_2' : 'green', snd: 'bell2', show: [3, 4, 7, 8].includes(g.ribbons) && s.b.find(b => b.t === 'green' && !b.wait)?.id });
const countyCard = () => queue.push({ kind: 'The river goes on', name: 'A second valley', text: 'With a hall to call their own, some of your people want to settle upriver. Your town stays yours and keeps working. The two can send each other goods.', gain: 'Tap County to see the map.', art: 'raft', snd: 'bell2' });

// ---------- the county: a painted map, your towns on it, and what they send each other ----------
let spot = null;
function county(id) {
  if (s.raid?.here) return raidSheet(); close(); mode = { k: 'county' }; spot = id || spot || W.cur; if (!W.towns[spot] && spot !== 'pine') spot = W.cur;
  const e = $('county'), all = Object.entries(W.towns), ppl = all.reduce((n, [, t]) => n + G.people(t.s), 0), at = { pine: [78, 25], home: [43, 69] };
  const pin = k => { const t = W.towns[k]; const L = t ? [...t.s.b].filter(b => !b.wait && b.t !== 'green' && b.t !== 'grove').sort((a, b) => (b.t === 'hall') - (a.t === 'hall') || b.lvl - a.lvl).filter((b, i, A) => A.findIndex(x => look(x) === look(b)) === i).slice(0, 5) : []; return `<button class="pin ${t ? '' : 'un'}" data-k="${k}" aria-pressed="${k === spot}" style="left:${at[k][0]}%;top:${at[k][1]}%"><span class="art">${L.length ? L.map(b => ic(look(b, t.s).replace(/^r_/, ''), b.t === 'hall' ? 62 : 46, k)).join('') : ic(t ? 'cottage' : 'sapling', 46)}</span><b>${C.PLACES[k].name}</b></button>`; };
  const t = W.towns[spot]?.s, P = C.PLACES[spot]; let body;
  if (!t) { const h = W.towns.home.s, no = Object.entries(C.SETTLE).filter(([k, v]) => h[k] < v).map(([k, v]) => `${v - h[k]} more ${k}`); body = `<p>${P.about} The land works differently there:</p><ul>${P.rules.map((r, i) => `<li class="${i > 2 ? 'no' : ''}">${r}</li>`).join('')}</ul><p class="soft">What you have discovered comes along. Rivertown pays for the journey.</p><div class="row"><button class="go" id="settle" ${no.length ? 'disabled' : ''}>${no.length ? 'Needs ' + no.join(' and ') : 'Settle Pinewood'} ${no.length ? '' : `<span class="cost">${Object.entries(C.SETTLE).map(([k, v]) => `<span>${ic('i_' + k, 21)}${v}</span>`).join('')}</span>`}</button></div>`; }
  else { const T = C.there(W, spot, G.total), fl = C.flow(W, spot), ripe = t.b.filter(G.ready).length, load = C.there(W, spot, q => ({ n: Object.fromEntries([null, 'food', 'wood', 'coin'].map(k => [k, G.cargo({ ...q, send: k })])), k: G.renown(q).k })), to = spot === 'home' ? 'pine' : 'home';
    body = `<p>${G.rankName(t)}, ${G.people(t)} people${load.k ? `, known for ${G.KNOWN[load.k]}` : ''}</p><div class="why">${['food', 'wood', 'coin'].map(k => `<span>${ic('i_' + k, 22)}<b>${t[k]}</b> ${sg(T[k] + (fl[k] || 0))}</span>`).join('')}</div>
    ${W.towns[to] ? `<p class="route"><b>${P.name}</b><i></i><b>${C.PLACES[to].name}</b><span>every day</span></p><div class="plans send">${[[null, 'Nothing'], ['food', 'Food'], ['wood', 'Wood'], ['coin', 'Coin']].map(([k, n]) => `<button data-send="${k || ''}" aria-pressed="${(t.send || null) === k}">${n}${k ? `<small>${load.n[k]}</small>` : ''}</button>`).join('')}</div>${C.drain(W, spot) ? `<p class="bad">${P.name} makes ${Math.max(0, T[t.send])} ${t.send} a day and sends up to ${load.n[t.send]}, so it can keep almost none for itself.</p>` : ''}${askBox(to)}` : ''}
    <div class="row"><button class="go" id="visit">${spot === W.cur ? 'Back to town' : `Go to ${P.name}`}${spot !== W.cur && t.jobs ? `<small>${t.jobs} job${t.jobs > 1 ? 's' : ''} saved up${ripe ? `, ${ripe} ready to grow` : ''}${t.offer && !t.plan ? ', needs a season plan' : ''}${t.raid ? ', raiders on the way' : ''}</small>` : ''}</button></div>`; }
  const w = C.work(W), sp = C.spare(W), built = C.WORKS.slice(0, W.towns.home.s.works);
  if (t && w) body += `<div class="goal"><b>${w.name}</b> <em>County work ${built.length + 1} of ${C.WORKS.length}</em><p>${w.perk}</p>${Object.entries(w.cost).map(([k, v]) => `<div class="part">${ic('i_' + k, 20)}<i class="meter"><i style="width:${Math.min(100, (W.given?.[k] || 0) / v * 100)}%"></i></i><small>${W.given?.[k] || 0} of ${v}</small></div>`).join('')}<div class="row"><button id="give" ${Object.values(sp).some(n => n > 0) ? '' : 'disabled'}>Give what both towns can spare</button></div></div>`;
  e.innerHTML = `<div class="land">${built.map(q => `<span class="work" style="left:${q.at[0]}%;top:${q.at[1]}%">${ic(q.art, 58)}</span>`).join('')}${pin('pine')}${pin('home')}</div><header><h2>The county</h2><span>${all.length} town${all.length > 1 ? 's' : ''}, ${ppl} people</span><button class="x" aria-label="Close">×</button></header><section><div class="tabs">${['home', 'pine'].map(k => `<button data-k="${k}" aria-pressed="${k === spot}">${C.PLACES[k].name}</button>`).join('')}</div>${body}</section>`; e.hidden = false;
  const box = app.getBoundingClientRect(), k = Math.max(box.width / 720, box.height / 1404); Object.assign(e.querySelector('.land').style, { width: 720 * k + 'px', height: 1404 * k + 'px', top: -Math.max(0, at[spot][1] / 100 * 1404 * k + 44 - (box.height - e.querySelector('section').offsetHeight)) + 'px' }); // slide the map so the chosen town stays above the panel
  const shut = () => { e.hidden = true; mode = null; hud(); };
  e.querySelector('.x').onclick = () => { sound('page1'); shut(); };
  e.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { sound('wood1'); county(b.dataset.k); });
  e.querySelectorAll('[data-send]').forEach(b => b.onclick = () => { t.send = b.dataset.send || null; sound('sack1', .5); save(); county(spot); });
  if ($('give')) $('give').onclick = () => { const r = C.give(W); if (!r) return; sound('sack1'); save(); if (r === true) return county(spot); shut(); busy = true; queue.push({ kind: `County work ${W.towns.home.s.works} of ${C.WORKS.length}`, name: r.name, text: 'Both towns built it together. Look for it on the county map.', gain: r.perk, art: r.art, snd: 'bell2' }); next(); };
  if ($('settle')) $('settle').onclick = () => { if (C.settle(W)) { sound('bell2'); save(); shut(); visit('pine', true); } };
  if ($('visit')) $('visit').onclick = () => { shut(); if (spot !== W.cur) visit(spot); else sound('page1'); };
}
async function visit(id, first) {
  busy = true; V.calm = false; hud(); sound('splash2'); await fade(1, 260); W.seen = seen; C.go(W, id); enter(); V.reset(); resize(); await Promise.race([V.sync(s), wait(6000)]); hud(); save(); await wait(80); fade(0, 500); await wait(300);
  if (first) queue.push({ kind: 'A new valley', name: 'Pinewood', text: 'Three terraces with cliffs between them, a lake and two waterfalls. Wind blows hardest at the top, and water runs down to whatever grows below.', gain: 'Quarries here send stone to Rivertown. Weavers there send cloth back.', art: 'springhouse', snd: 'bell2' });
  if (s.rebuilt) landCard();
  planNews = asks();
  for (const [k, v] of s.news.splice(0)) if (k === 'rank') rankCard(v); else if (k === 'goal') goalCard(v); else { const f = G.FINDS.find(q => q.id === v); queue.push({ kind: 'Discovery', name: f.name, text: f.text, gain: gift(f), art: ART[f.id], snd: 'gem2' }); }
  next();
}
let raidNews = false, planNews = false; const asks = () => !!s.offer && !s.plan && s.b.length > 5; // a nearly empty town is not pressed for a plan
function next() { // discoveries and new ranks, one card at a time
  const q = queue.shift(), e = $('card'); if (!q) { e.hidden = true; busy = false; V.calm = true; hud(); if (raidNews) { raidNews = false; raidSheet(); } else if (planNews) { planNews = false; planSheet(); } return; }
  e.innerHTML = `<div><span class="art">${ic(q.art, 112)}</span><p class="soft">${q.kind}</p><h2>${q.name}</h2>${q.text ? `<p>${q.text}</p>` : ''}${q.list ? `<ul>${q.list}</ul>` : ''}${q.extra || ''}${q.gain ? `<p class="gain">${q.gain}</p>` : ''}${q.show ? '<button id="show">Show me</button>' : ''}<button class="go">Lovely</button></div>`;
  e.hidden = false; sound(q.snd); const ok = e.querySelector('.go'); ok.onclick = next; ok.focus({ preventScroll: true }); if (q.show) $('show').onclick = () => { e.hidden = true; V.show(q.show); setTimeout(() => { V.focus = null; next(); hud(); }, queue.length ? 2600 : 1200); };
}
const landCard = () => { queue.push({ kind: 'Pinewood has new land', name: 'The highland', text: `Terraces, cliffs, a lake and waterfalls. Your ${s.rebuilt} old buildings did not fit, so everything you ever paid for them is back in the stores.`, gain: `You have ${s.jobs} jobs saved to rebuild with, and until they run out everything goes up at once.`, art: 'springhouse', snd: 'bell2' }); delete s.rebuilt; };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function fade(to, ms) { const from = V.night, t0 = performance.now(); for (let k = 0; k < 1;) { await new Promise(requestAnimationFrame); k = Math.min(1, (performance.now() - t0) / ms); V.night = from + (to - from) * k; } }
async function endDay() {
  if (busy) return; if (s.raid?.here) return raidSheet(); close(); if (V.raid?.to > 0) V.raid = null; busy = true; V.calm = false; hud(); sound('wood3'); await fade(1, 380);
  const ev = C.endDay(W); await Promise.race([V.sync(s), wait(2500)]); await wait(140); sound('bell2', .5); fade(0, 600); await wait(220);
  for (const id of [...ev.opened, ...ev.grew]) V.pop(id); if (ev.opened.length) sound('hammer2');
  for (const m of ev.made) { let i = 0; for (const k of ['food', 'wood', 'coin', 'stone', 'cloth']) if (m[k] > 0) { V.float(m.id, k, m[k]); V.floats.at(-1).i = i++; } } if (ev.made.some(m => m.coin)) sound('coin2', .5);
  hud(); await wait(560); if (ev.find) sound('splash2', .4);
  for (const l of ev.cargo) if (l.to === W.cur) { const up = W.cur === 'home'; V.caravan = { y: up ? -4 : ROWS + 4, to: up ? 3 : 10.8 }; V.floats.push({ x: riverX(up ? 3 : 10.8), y: up ? 2.6 : 10.4, k: l.k, n: l.n, t: -.5 }); sound('sack1', .5); }
  if (ev.raid === 'here') { V.raid = { y: -4, to: 2.4 }; sound('splash2'); await wait(900); } if (ev.raid === 'passed') V.raid = { y: -4, to: 20 }; raidNews = ev.raid === 'here' || ev.raid === 'spotted';
  if (ev.album) { album.push({ d: s.day - 1, u: V.photo() }); if (album.length > 12) album.splice(1, 1); }
  if (ev.season != null) { const q = G.SEASONS[ev.season]; queue.push({ kind: 'A new season', name: q.name, text: s.goal ? `<b>${G.goalOf(s).name}.</b> ${G.goalOf(s).text(s.goal.n)}` : '', list: q.up.map(t => `<li>${t}</li>`).join('') + q.down.map(t => `<li class="no">${t}</li>`).join(''), gain: 'Moving buildings is free all day.' + (V.hurt?.length ? ` ${V.hurt.length} marked in red would be happier elsewhere.` : ''), art: ['gardenhouse', 'raft', 'farm_2', 'cottage_b'][ev.season], snd: 'bell2' }); }
  for (const id of ev.opened) if (s.b.find(b => b.id === id)?.t === 'hall') hallCard(1);
  for (const a of ev.asks) queue.push({ kind: 'An order filled', name: `${a.n} ${a.k} for ${C.PLACES[a.from].name}`, text: `${C.PLACES[a.maker].name} made it and the caravans carried it. Both towns win a ribbon.`, extra: costs2(a.prize), gain: `Paid to ${C.PLACES[a.maker].name}.`, art: 'i_' + a.k, snd: 'bell2' });
  if (ev.season != null) planNews = asks();
  if (ev.goal) goalCard(ev.goal); if (ev.rank) rankCard(ev.rank); if (ev.learned) queue.push({ kind: 'Learned in Pinewood', name: G.TYPES[ev.learned].name, text: 'Your herbalist has written it all down. You can now build one in any valley.', art: 'herbalist_2', snd: 'bell2' });
  if (C.open(W) && !W.told) { W.told = 1; if (!W.towns.pine) countyCard(); }
  for (const t of ev.unlocked) queue.push({ kind: 'New building', name: G.TYPES[t].name, text: G.TYPES[t].does, gain: G.TYPES[t].likes, art: t, snd: 'page2' });
  for (const id of ev.found) { const f = G.FINDS.find(q => q.id === id); queue.push({ kind: 'Discovery', name: f.name, text: f.text, gain: gift(f), art: ART[id], snd: 'gem2' }); }
  save(); next();
}
function tap(px, py) {
  const [c, r] = V.tileAt(px, py); if (s.raid?.here) return raidSheet(); if (mode?.k === 'place') { sound('wood1', .4); return aim([c, r]); }
  const [mx, my] = V.toMap(px, py), f = s.finds.find(f => Math.hypot(mx - V.X(riverX(f.r + .5) + .1), my - V.Y(f.r + .35)) < Math.max(26, V.tw * .5)); if (f) { G.collect(s, f.id); sound('splash2', .6); sound('sack1', .6); close(); V.floats.push({ x: riverX(f.r + .5), y: f.r, k: f.k, n: f.n, t: 0 }); return changed(); }
  let b = V.hit(px, py) || G.at(s, c, r); if (V.only) { const [x, y] = V.toMap(px, py), L = V.matches().map(q => [Math.hypot(x - V.X(q.c + .5), y - V.Y(q.r + .35)), q]).sort((p, q) => p[0] - q[0]); b = L[0]?.[0] < V.tw ? L[0][1] : null; if (!b) return; } if (b) { sound('wood1', .5); return info(b.id); } close();
}
const fresh = () => { W = C.wrap(G.newGame()); enter(); };
const enter = () => { const t = C.town(W); useMap(W.cur); s = t.s; album = t.album; seen = W.seen || 0; };
// while placing, the whole valley shrinks a little so no tile hides behind the panel
function resize() { const r = app.getBoundingClientRect(); V.size(r.width, r.height, $('top').offsetHeight + 30, mode?.k === 'place' ? 186 : mode?.k === 'find' ? $('sheet').offsetHeight - 8 : $('dock').offsetHeight); }
function reveal(b) { V.liftTo = Math.max(0, V.toScreen(0, b.r + 1)[1] + 12 - (V.h - $('sheet').offsetHeight)); } // slide up to keep the chosen building in sight
async function start(kept) {
  let o = kept?.towns || kept?.s ? kept : null; if (!o) try { o = JSON.parse(localStorage.getItem(KEY)); } catch { /* none */ }
  if (o?.towns) { W = o; for (const [k, t] of Object.entries(W.towns)) { useMap(k); t.s = G.upgrade(t.s); } C.tie(W); enter(); } else if (o?.s?.v === 1) { useMap('home'); W = C.wrap(G.upgrade(o.s), o.album || []); W.seen = Math.min(o.seen || 0, W.towns.home.s.found.length); enter(); } else fresh();
  await Promise.all([loadArt(G.season(s)), document.fonts.load('700 20px Alegreya').catch(() => {}), document.fonts.load('24px Fell').catch(() => {})]);
  V = makeView(cv); $('bBuild').firstChild.innerHTML = ic('i_build', 28); $('bLedger').firstChild.innerHTML = ic('i_ledger', 28); hud(); resize(); await V.sync(s); if (s.raid?.here) V.raid = { y: 2.4, to: 2.4 }; addEventListener('resize', resize); $('load').remove();
  $('res').onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k && !busy && !s.raid?.here) { sound('page1'); tradeSheet(k); } };
  $('bBuild').onclick = () => { if (!busy) { sound('page1'); tray(); } }; $('bLedger').onclick = () => busy || ledger(); $('bCounty').firstChild.innerHTML = ic('raft', 30); $('bCounty').onclick = () => { if (!busy) { sound('page2'); county(W.cur); } }; $('bFind').onclick = () => { if (!busy) { sound('page1'); findSheet(); } }; $('bZoom').onclick = () => { if (busy) return; if (V.z > 1.05) V.zoom(1); else { const L = s.b, x = L.reduce((n, b) => n + b.c + .5, 0) / L.length, y = L.reduce((n, b) => n + b.r + .5, 0) / L.length; V.zoom(1.7, ...V.toScreen(x, y)); } sound('page1'); hud(); }; $('bEnd').onclick = endDay; $('bSeason').onclick = () => { if (!busy) { sound('page1'); seasonSheet(); } }; $('bRaid').onclick = () => { if (!busy) { sound('page1'); raidSheet(); } };
  // one finger taps, or drags the map when it is zoomed in; two fingers zoom; while placing, a finger drags the building
  const F = new Map(); let gap0 = 0, moved = 0; cv.onpointerdown = e => { if (busy) return; F.set(e.pointerId, [e.offsetX, e.offsetY]); if (F.size === 1) moved = 0; cv.setPointerCapture(e.pointerId); if (F.size > 1) { gap0 = 0; moved = 99; } else if (mode?.k === 'place') tap(e.offsetX, e.offsetY); };
  cv.onpointermove = e => { const p = F.get(e.pointerId); if (!p) return; const dx = e.offsetX - p[0], dy = e.offsetY - p[1];
    if (mode?.k === 'place') { if (F.size > 1) return; const [c, r] = V.tileAt(e.offsetX, e.offsetY); if (c !== V.ghost.c || r !== V.ghost.r) aim([c, r]); return; }
    F.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.hypot(dx, dy); if (F.size > 1) { const [a, b] = [...F.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap0) V.zoom(V.z * d / gap0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); V.pan(dx / 2, dy / 2); gap0 = d; } else if (moved > 8 && V.z > 1) V.pan(dx, dy); };
  cv.onpointerup = cv.onpointercancel = e => { F.delete(e.pointerId); gap0 = 0; if (moved > 8) hud(); };
  cv.addEventListener('wheel', e => { e.preventDefault(); if (!busy && mode?.k !== 'place') { V.zoom(V.z * (e.deltaY < 0 ? 1.12 : .89), e.offsetX, e.offsetY); hud(); } }, { passive: false });
  cv.onclick = e => { if (!busy && mode?.k !== 'place' && moved <= 8) tap(e.offsetX, e.offsetY); }; // on click, not pointerup: a panel opened any sooner would catch the same tap
  let last = 0; const loop = t => { requestAnimationFrame(loop); const gap = busy || mode?.k === 'place' || F.size || V.pops.size || V.floats.length || V.raid || V.caravan || Math.abs(V.lift - V.liftTo) > 1 ? 0 : 30; if (t - last < gap || !$('ledger').hidden || !$('county').hidden) return; V.draw(Math.min(.1, (t - last) / 1000)); last = t; }; requestAnimationFrame(loop); // calm moments run at ~30 fps to spare the battery
  const tell = C.open(W) && !W.told; planNews = asks() && !s.raid?.here;
  if (tell || s.rebuilt || planNews) { busy = true; V.calm = false; if (tell) { W.told = 1; countyCard(); } if (s.rebuilt) landCard(); next(); save(); }
}
globalThis.claude?.hot?.snapshot(() => W && pack()); globalThis.rivertown = { get s() { return s; }, get V() { return V; }, get W() { return W; }, G, C, sync: () => changed() };
const go = d => start(d).catch(e => { $('load').textContent = 'The valley would not open. Please reload.'; console.error(e); }); globalThis.claude?.hot?.ready ? globalThis.claude.hot.ready(go) : go(globalThis.claude?.hot?.data);
