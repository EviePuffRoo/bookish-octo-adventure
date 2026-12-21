// P9 M4 guidance: the Founding Book (wax-seal goals) and Chalk Marks. Pure logic over `state.guide`; no DOM, no three.js, and no imports,
// so state.js can call it from step() and migrate() without a cycle. Nothing here gates play (Pillars 1 and 4): seals only record and reward.
// state.guide = { v, broken: [seal ids, in order], seen: [ids whose page-turn has played], notes: [margin note ids], hints: { id: 1 },
//                 did: { key: n } (goal evidence), chalk: { key: n } (the chalk stops at 2; the ? stone clears it), seq }
export const GUIDE_V = 1, SEAL_DUST = 2, NOTE_DUST = 1, CHALK_STOP = 2;
const cnt = (a, f) => (a || []).reduce((c, x) => c + (f(x) ? 1 : 0), 0);
const sum = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
const D = (s, k) => (s.guide && s.guide.did[k]) || 0;
const stagesOf = c => Object.values(c.stages || {});
const youStagesOf = s => s.syndicate ? s.syndicate.works.reduce((n, w) => n + w.stage, 0) : 0;
const belowN = s => s.below ? s.below.lit.length - 1 + cnt(s.below.hexes, h => h.b) : 0;
const founded = s => cnt(s.region && s.region.tiles, t => t.sid != null && t.sid > 0);
const stanceN = s => cnt(s.cultures, c => (c.stance && c.stance !== 'trade') || c.reform);
const shipsOut = s => cnt(s.sea && s.sea.ships, x => x.ph && x.ph !== 'idle');
const cartsOut = s => cnt(s.carts, c => c.ph !== 'idle');

// goal: <=6 words. why: <=12 words. pen: the Hall pennant. key: the chalk counter. target: where the chalk goes (resolved by the view).
const S = (id, goal, why, pen, key, target, glyph, met) => ({ id, goal, why, pen, key, target, glyph, met });
export const CHAPTERS = [
  { id: 'I', title: 'THE FIRST TILE', seals: [
      S('hands', 'Put 3 hands to work', 'Hands gather grain, timber and stone for the Hall.', '3 HANDS', 'assign', 'hex', 'hand', s => cnt(s.villagers, v => v.target) >= 3),
      S('hall2', 'Raise Hall II', 'A bigger Hall stores more and opens the charters.', 'HALL II', 'upgrade', 'hall', 'roof', s => s.hall.level >= 2),
      S('cart', 'Send your first charter cart', 'Cultures pay for goods, and drift toward what you send.', 'SEND A CART', 'ship', 'cult:river', 'cart', s => D(s, 'ship') > 0 || cartsOut(s) > 0 || (s.routes || []).length > 0)],
    clasp: S('fold', 'Fold the settlement', 'A grown tile folds into one tile of a bigger world.', 'FOLD IT', 'fold', 'seal', 'seal', s => !!s.folded) },
  { id: 'II', title: 'THE REGION', seals: [
      S('found', 'Found a second settlement', 'New tiles beside roads share one store.', 'FOUND', 'found', 'seal', 'tent', s => founded(s) >= 1),
      S('stance', 'Set a stance', 'A stance decides how a culture pays: trade, teach, spy.', 'A STANCE', 'stance', 'cult:river', 'scale', s => stanceN(s) > 0),
      S('salt', 'Win or drift the salt camp', 'Hold the road against salt caravans, or feed them till they trade.', 'SALT CAMP', 'visit:salt', 'cult:salt', 'salt', s => D(s, 'saltwin') > 0 || cnt(s.cultures, c => c.id === 'salt' && stagesOf(c).some(v => v >= 1)) > 0)],
    clasp: S('drift', 'One culture reaches a drift stage', 'What you ship slowly turns neighbours into what you feed them.', 'A DRIFT', 'ship', 'cult:river', 'wheat', s => cnt(s.cultures, c => stagesOf(c).some(v => v >= 1)) > 0) },
  { id: 'III', title: 'BELOW AND BEYOND', seals: [
      S('dig', 'Dig a shard', 'Mounds hide shards; three shards make a relic.', 'A SHARD', 'dig', 'mound', 'shard', s => (s.relics && (s.relics.seq || 0) > 0) || D(s, 'dig') > 0),
      S('drawer', 'Open a drawer or mine', 'Ore lies under the Hall; tunnel down and build a mine.', 'THE DRAWER', 'tunnel', 'drawer', 'pick', s => belowN(s) > 0),
      S('sail', 'Launch a ship', 'The sea rises; harbours send ships to far isles.', 'A SHIP', 'sail', 'seal', 'sail', s => D(s, 'sail') > 0 || shipsOut(s) > 0 || (s.sea && (s.sea.pearls > 0 || !!s.sea.last)))],
    clasp: S('relic', 'Assemble a relic', 'Relics change how you look, and dust stops bad luck.', 'A RELIC', 'vit', 'vtab', 'gem', s => !!s.relics && s.relics.done.length > 0) },
  { id: 'IV', title: 'THE SYNDICATE', seals: [
      S('give', 'Give to a Great Work', 'Great Works are built together with your syndicate.', 'GIVE A HAND', 'contribute', 'seal', 'arch', s => D(s, 'contribute') > 0 || (s.syndicate && s.syndicate.works.some(w => w.by && (w.by.YOU || 0) > 0))),
      S('stage', 'Finish a stage', 'Each finished stage scores toward the Grand Hall.', 'A STAGE', 'contribute', 'seal', 'brick', s => youStagesOf(s) > 0),
      S('season', 'End a season', 'Seasons last an hour; rival syndicates race in them.', 'A SEASON', 'season', 'seal', 'bell', s => !!s.exhibition && (s.exhibition.season > 1 || s.exhibition.ranks.length > 0))],
    clasp: S('rank', 'Rank in the Grand Hall', 'Your rank is carved when the season bell rings.', 'A RANK', 'season', 'seal', 'crown', s => !!s.exhibition && s.exhibition.ranks.some(r => r.seen)) },
];
CHAPTERS.forEach((c, i) => { c.i = i; c.items = [...c.seals, c.clasp]; c.items.forEach((x, j) => { x.ch = i; x.n = j; x.clasp = j === 3; }); });
export const SEALS = CHAPTERS.flatMap(c => c.items);
export const sealById = id => SEALS.find(x => x.id === id);

// hidden margin notes for clever play (never required, 1 dust each)
export const NOTES = [
  { id: 'match', text: 'A stance with a perk: the culture pays you back.', met: s => cnt(s.cultures, c => c.perks && c.perks.length) > 0 },
  { id: 'drift', text: 'A full drift: a culture grew all the way.', met: s => cnt(s.cultures, c => stagesOf(c).some(v => v >= 3)) > 0 },
  { id: 'board', text: 'A board won and no squad lost.', met: s => D(s, 'boardwin') > 0 },
];

// first-tap hints: what it does and why. One carved line each (two lines of signboard), shown once.
export const HINTS = {
  hex: 'Tap a hand, then a hex: hands gather what the hex holds.',
  villager: 'A hand works the hex you pick. Goods fill the Hall.',
  pegs: 'Pegs show what this hex can hold. Tap one to build it.',
  hall: 'The Hall sets storage and hands. Raise it to open charters.',
  culture: 'A culture buys your goods and drifts toward them. Tap a stack to send a cart.',
  charter: 'A charter makes the refinery cut one good. It needs Hall II; Smith needs a mine.',
  refinery: 'The refinery turns raw stock into goods the carts can sell.',
  waystation: 'A waystation adds a cart, so more goods travel at once.',
  seal: 'The fold seal cracks when your tile has grown. Tap it to fold.',
  ledger: 'The ledger saves, copies and loads your world.',
  bell: 'The bell hushes every sound. Tap it again to ring.',
  sundial: 'The sundial rests the world. Nothing grows at dusk.',
  rack: 'Scrolls buy blueprints: lasting boosts for your charter.',
  vitrine: 'Shards from digs and expeditions build relics. Dust stops bad luck.',
  drawer: 'The drawer opens the strata below: ore and mushroom grain.',
  mound: 'Mounds hide shards. A hand digs one for a little stone.',
  stance: 'A stance sets how a culture pays: trade, teach, spy or patron.',
  stack: 'Each stack is a cart load. Tap it to send a cart for coin.',
  tile: 'A tile beside a road can be founded as a new settlement.',
  yard: 'The yard sends carts beyond the region to dig up shards.',
  quay: 'A quay can become a harbour: timber and stone buy ships that sail to isles.',
  member: 'Members play these same rules beside you. Gifts earn their regard.',
  work: 'A Great Work is built by everyone. Give the goods it lacks.',
  gift: 'A cart of food or stock warms a member, and they give in turn.',
  grand: 'The Grand Hall ranks every syndicate when the season bell rings.',
  rival: 'Rival syndicates build the same works. A Spy stance reads them.',
};

export const freshGuide = () => ({ v: GUIDE_V, broken: [], seen: [], notes: [], hints: {}, did: {}, chalk: {}, seq: 0 });
export const isBroken = (s, id) => !!s.guide && s.guide.broken.includes(id);
export const currentSeal = s => SEALS.find(x => !isBroken(s, x.id)) || null; // the first unbroken seal: where chalk and the pennant point
export const currentChapter = s => { const c = currentSeal(s); return c ? c.ch : CHAPTERS.length - 1; };
export const unseenBreaks = s => s.guide ? s.guide.broken.filter(id => !s.guide.seen.includes(id)) : [];
export const chalkOn = (s, seal) => !!seal && !!s.guide && (s.guide.chalk[seal.key] || 0) < CHALK_STOP;
export const hintSeen = (s, id) => !s.guide || !!s.guide.hints[id];
export const chapterDone = (s, c) => c.items.every(x => isBroken(s, x.id));

// Old saves: start at the first unbroken seal. Goals already met break silently (no reward, no animation).
export function guideMigrate(s) {
  const g = s.guide = freshGuide();
  for (let pass = 0; pass < 2; pass++) for (const sl of SEALS) if (!g.broken.includes(sl.id) && sl.met(s)) { g.broken.push(sl.id); g.did[sl.key] = Math.max(g.did[sl.key] || 0, CHALK_STOP); g.chalk[sl.key] = CHALK_STOP; }
  g.seen = g.broken.slice(); for (const n of NOTES) if (n.met(s)) g.notes.push(n.id);
}

// Which actions count as "doing" a thing, and the effect that proves it (an invalid action does nothing and does not count).
const DID = {
  assign: (b, a) => cnt(a.villagers, v => v.target) > cnt(b.villagers, v => v.target),
  upgrade: (b, a) => a.hall.level > b.hall.level,
  ship: (b, a) => cartsOut(a) > cartsOut(b),
  fold: (b, a) => b.scale !== 'region' && a.scale === 'region',
  found: (b, a) => founded(a) > founded(b),
  stance: (b, a) => cnt(a.cultures, c => c.reform) > cnt(b.cultures, c => c.reform),
  tunnel: (b, a) => belowN(a) > belowN(b), bbuild: (b, a) => belowN(a) > belowN(b),
  sail: (b, a) => shipsOut(a) > shipsOut(b),
  contribute: (b, a) => sum(a.exhibition && a.exhibition.gave) > sum(b.exhibition && b.exhibition.gave) || youStagesOf(a) > youStagesOf(b) || JSON.stringify(a.syndicate.works) !== JSON.stringify(b.syndicate.works),
};
const DID_KEY = { bbuild: 'tunnel' };
const bump = (g, k) => { g.did[k] = Math.min(9, (g.did[k] || 0) + 1); g.chalk[k] = Math.min(9, (g.chalk[k] || 0) + 1); };

// Called by state.step() after every action with the state before, the state after (a fresh clone, mutated here) and hooks { shard() }.
export function guideNote(before, s, action, hooks) {
  const g = s.guide; if (!g) return;
  const t = action.type;
  if (t === 'guidehint') { if (action.id) g.hints[action.id] = 1; return; }
  if (t === 'guidehints') { g.hints = {}; g.chalk = {}; return; }
  if (t === 'guideseen') { if (action.id && !g.seen.includes(action.id)) g.seen.push(action.id); return; }
  if (t === 'guidedid') { if (action.key) bump(g, action.key); return; }
  if (t !== 'tick') {
    if (DID[t] && before && DID[t](before, s)) bump(g, DID_KEY[t] || t);
    if (t === 'dig' && (s.relics.seq || 0) > (before.relics.seq || 0)) bump(g, 'dig');
  }
  if (t === 'tick' || t === 'dig' || t === 'cmdmarch' || t === 'cmdauto') {
    // events that happen inside ticks: a salt caravan beaten, a board won with every squad standing
    if (!g.did.saltwin && s.salt && s.salt.caravans.some(c => c.fight && c.fight.res === 'win')) g.did.saltwin = 1;
    if (!g.did.boardwin && s.command && s.command.over === 'win' && s.command.squads.every(q => q.str > 0)) g.did.boardwin = 1;
  }
  for (const sl of SEALS) if (!g.broken.includes(sl.id) && sl.met(s)) {
    g.broken.push(sl.id); g.seq++; g.last = { id: sl.id, seq: g.seq };
    if (sl.clasp) hooks && hooks.shard && hooks.shard(); else s.relics.dust += SEAL_DUST;
  }
  for (const n of NOTES) if (!g.notes.includes(n.id) && n.met(s)) { g.notes.push(n.id); s.relics.dust += NOTE_DUST; g.seq++; g.last = { id: 'note:' + n.id, seq: g.seq }; }
}
