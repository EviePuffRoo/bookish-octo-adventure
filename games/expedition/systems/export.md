# Export: Charter Caravans  (owner: /pitch)

## Rules
- At Hall L2 you carve a **charter** into the Hall: Granary, Timberwright or
  Mason. It takes 30s of carving, gives +25% to its resource, and unlocks
  that charter's **refinery**: bread (2 grain), joinery (3 timber) or dressed
  stone (3 stone). Each refinery makes 1 unit every 4s.
- Two **cultures** (river, hills) stand on their own plinths out on the gallery
  sand. Tap a culture, then a stack: a cart carries up to 10 units there and back
  (12s each way). To start you have 1 cart. A Waystation (12 timber, 6 stone) adds
  one more, up to 3.
- Cultures pay in what they make: river in grain or timber, hills in stone. Payment
  over your storage cap becomes surplus.
- **Prices:** 1 per unit, or 3 for refined goods. Each cart of the same cargo to the
  same culture within 3 min cuts its price 10%, to no less than 40%. Prices recover
  10% per minute.
- **Orders:** every 60s each culture's envoy brings an order for 5–15 of one cargo.
  Filling it pays +50%. Orders expire after 3 min with no penalty (Pillar 4).
- **Drift:** cultures change toward what you *ship*, not toward your charter. Each
  culture counts what it receives in three tracks: food, wood and stone. At 25, 50
  and 100 units a track adds a visible stage (food: orchards → bakeries → market
  town; wood: carpenters → shipwrights; stone: towers → walls). Tracks drop by 1
  unit per minute played, so stages can be undone.
- **Reforms:** re-carving the charter takes 60s. The refinery converts in place and
  you keep your stock. Rerouting carts is free.

## State
`charter`, `refinery`, `carts[{id, to, cargo, qty, t}]`,
`cultures[{id, tracks{food, wood, stone}, stage, price{}, order}]`,
`routes` (cart history, so P3 can turn routes into roads).

## Out of scope
More than two cultures, a currency, services or the Apprentices export, conflict
and espionage (P4), and building the Fold itself (P3; only record the charter and
routes).
