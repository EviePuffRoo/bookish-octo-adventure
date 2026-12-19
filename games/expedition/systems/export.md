# Export: Charter Caravans  (owner: /pitch)

## Rules
- At Hall L2 you carve a **charter** into the Hall: Granary, Timberwright or
  Mason. Carving takes 30s, gives +25% to that resource, and
  unlocks a **refinery**: bread (2 grain), joinery (3 timber) or dressed
  stone (3 stone). It makes 1 unit / 4s.
- Two **cultures** (river, hills) stand on their own plinths out on the gallery
  sand. Tap a culture, then a stack: a cart carries up to 10 units there and back
  (12s each way). Start with 1 cart; each Waystation (12 timber, 6 stone)
  adds one, max 3.
- Cultures pay in what they make: river in grain or timber, hills in stone. Overflow becomes
  surplus.
- **Prices:** 1 per unit, or 3 for refined goods. Each same-cargo cart to one
  culture within 3 min cuts its price 10% (floor 40%). Prices recover
  10% per minute.
- **Orders:** every 60s each culture's envoy brings an order for 5–15 of one cargo.
  Filling it pays +50%.
  Orders lapse after 3 min, no penalty (Pillar 4).
- **Drift:** cultures change toward what you *ship*, not toward your charter. Each culture
  tracks food, wood and stone received; at 25, 50 and 100 a track adds a visible stage (food: orchards → bakeries → market
  town; wood: carpenters → shipwrights; stone: towers → walls). Tracks fall 1 unit
  per minute played, so stages undo.
- **Reforms:** re-carving the charter takes 60s. The refinery converts in place;
  stock is kept. Rerouting carts is free.

## UI  (owner: /style)
- **Charter:** three relief panels (sheaf, log, block), ≥64px, sealed in the
  south rim by the drums. At Hall L2 they grind out. Tap one: it glows ochre,
  a chisel carves its word along the rim band (30s), the others sink. Reform
  planes it first.
- **Refinery:** its own hex, 1.5× Hall height (bake-oven / saw-pit / derrick).
  Each unit is carried out; a fourth rim drum rolls.
- **Cultures (visit view):** at home both plinths sit small at the top edge,
  carts and chalk lines visible. Tap one: the camera glides over the sand
  (1.2s, eased, lifts and settles) until it fills the phone. There (text
  ≥14px, targets ≥64px): four cargo stacks to ship; the envoy with a cargo
  miniature, a carved tablet ("TIMBER 3/10") and a tall 3-min candle (filled:
  bow; lapsed: leaves); a brass balance whose pan dips as price falls, price %
  carved below; drift stages scaffold up, decay sinks them. A carved rim
  arrow glides home.

## State
`charter`, `refinery`, `carts[{id, to, cargo, qty, t}]`,
`cultures[{id, tracks{food, wood, stone}, stage, price{}, order}]`,
`routes` (cart history, so P3 can turn routes into roads).

## Out of scope
More than two cultures, a currency, services or the Apprentices export, conflict
and espionage (P4), and building the Fold itself (P3; only record the charter and
routes).
