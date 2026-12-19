# First Fold: Settler Tiles + Roads  (owner: /pitch)

## Rules
- **Maturity:** Hall L3, a charter carved, and any culture track at stage 2+.
  Then pinch out past the plinth (or tap its fold seal) to **fold**. Never forced.
- **Region:** a 19-hex region (radius 2). Your settlement is the centre tile;
  river and hills become culture tiles 2 hexes out, keeping their drift. Other
  tiles are plains, forest, uplands or riverland.
- **Roads:** each culture's `routes` become a road (hex path home → culture),
  level 1–3 by trips (1, 10, 30). New road: 10 stone per hex. A settlement
  only trades with tiles its roads reach.
- **Region store:** each road-linked settlement sends refinery goods and
  surplus to one shared store.
- **Founding:** 20 goods + 40 timber from the store founds a settlement on an
  empty tile (max 3 more in P3). Its map is seeded by your charter (granary: 2
  farms + mill; timberwright: lumber camp; mason: quarry) and by its terrain
  (forest tile: more forest hexes). Tap a settlement tile to zoom in and play it
  with P1/P2 rules; pinch out to return.
- **Adjacency:** neighbouring settlements with different charters +10% refinery
  rate; same charter +10% raw yield. Culture tiles still drift toward what they
  receive.
- **Time:** every settlement ticks while you play, at any scale. No idle
  progress.
- **Reforms:** a settlement can be re-seeded (60s; its stock goes to the store).
  Roads can be lifted for a full refund.

## UI  (owner: /style)
- **Fold seal:** an ochre wax seal on the plinth's front face, under the title.
  It cracks and glows at maturity. Pinch out or tap it.
- **Fold (2.4s, eased):** the camera rises as the drums sink and the plinth
  lowers into the centre socket of a huge carved region table. Its top becomes
  a live miniature tile. The culture plinths slide into their sockets, and the
  rim reads "SURVEY OF THE FIRST REGION".
- **Region UI home:** store drums on the table's south rim. Empty tiles are the
  dust-sheeted plinths. Roads look like chalk track, then gravel, then flagstone
  as they level up.
- **Found:** tap a sheet and a corner lifts to show the terrain and a tablet
  ("FOUND 20 goods 40 timber"). Tap the tablet: villagers walk the road, pull the
  sheet off, and the seeded plinth rises.
- **Roads:** tap a settlement's road-end peg, then tap hexes. A cost tablet
  rises. Tap a road to get a "LIFT" tablet.
- **Adjacency:** an ochre inlay strip between neighbours, carved "+10%".
- **Settlements:** tap one to dive in (1.2s). Re-seed is a seal beside its
  fold seal. Text ≥14px, targets ≥64px.

## State
`scale` ('tile' | 'region'), `region{tiles[{q,r,kind,sid}], roads[{path,level}],
store{}}`, `settlements[]` (each a P1/P2 state, cultures shared), `active` sid.
Old saves migrate to one settlement.

## Out of scope
The continent fold (next scale), more than two cultures, conflict, research,
layers, region events.
