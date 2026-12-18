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
- **Charter:** at Hall L2, three pegs (sheaf, log, block) stand by the Hall.
  Tap one: a chisel carves the word into the Hall lintel over 30s. A Reform
  first planes the old word smooth.
- **Refinery:** a workshop by the storehouse; goods stack on an ochre-corded
  pallet.
- **Cultures:** tap a plinth, then a stack: a chalk line runs from the Hall,
  the cart loads item by item, rolls out with wheels bobbing, and returns
  carrying payment.
- **Price:** a brass balance with a price tag on each plinth rim. The pan dips
  as price falls, rises slowly as it recovers.
- **Orders:** the envoy holds up a cargo miniature with a count tag; a candle
  beside them burns down over 3 min. Filled: a bow. Lapsed: they walk home.
- **Drift:** stages rise on the plinth with P1's scaffold-settle; decay sinks
  them back into the sand.

## State
`charter`, `refinery`, `carts[{id, to, cargo, qty, t}]`,
`cultures[{id, tracks{food, wood, stone}, stage, price{}, order}]`,
`routes` (cart history, so P3 can turn routes into roads).

## Out of scope
More than two cultures, a currency, services or the Apprentices export, conflict
and espionage (P4), and building the Fold itself (P3; only record the charter and
routes).
