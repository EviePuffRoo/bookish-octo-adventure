# Relics: Expeditions + Dig Shards  (owner: /pitch)

## Rules
- **Expeditions** (after the first fold): one at a time from the expedition
  yard. Pick a bearing (6 directions) and provisions: 10–40 food (bread
  counts 2) plus 10 goods. Each 10 food is one leg (1–4). Each leg takes
  2 min out and back, and only counts while you play. It always returns. Each
  leg brings 1 shard; the farthest leg sets the best tier (leg 1 common,
  2 uncommon, 3 rare, 4 storied). Each leg also charts one hex of the land
  beyond, shown on the sand.
- **Dig sites:** every 8 min of play, each settlement may grow one mound on a
  rock or forest hex. A villager digs it (30s, 5 stone) for one common or
  uncommon shard. Your charter weights the theme.
- **Relics:** 12 relics, each needing 3 shards of its own:
  - Common: basalt plinth, linen garb, oak cart.
  - Uncommon: marble plinth, dyer's garb, painted cart, moss hexes.
  - Rare: jade drum inlay, lantern dusk.
  - Storied: gilded survey title, night-sky gallery, ancient cart.
- **Dust:** a shard for a relic you've finished becomes dust (1/2/4/8 by tier).
  Buy any missing shard for 3/6/12/24 dust, so bad luck runs out.
- **Wear:** a finished relic changes a look. Swap freely; looks only, no stats.

## UI  (owner: /style)
- **Expedition yard:** a carved gate on the region table's north rim with a
  cart. A ring dial around a compass rose turns to set the bearing. Tap the
  sacks to stack or unstack provisions, then tap SET OUT. The cart rolls off
  the table into the limestone haze while a dashed chalk line traces its legs
  on the sand. It returns with sealed crates. Tap one: the lid lifts and a
  shard tumbles out, carved with its tier mark.
- **Charts:** faint chalk hexes drawn on the sand beyond the table.
- **Digs:** an earth mound with a stake flag; the villager digs with a spade
  and carries the shard away.
- **Vitrine:** a glass case on the gallery sand west of the plinth. Tap and it
  opens toward the camera. Inside are shelves of relic silhouettes: finished
  ones gleam, partial ones show "2/3". A small urn shows the dust count. Tap a
  silhouette to buy a shard; tap a finished relic, then WEAR.

## State
`relics{shards{}, dust, done[], worn{}}`,
`expedition{bearing, prov, legs, t, phase, finds[]}`, `digs[]`, `charts[]`.

## Out of scope
Buying anything, trading relics, relics with stats, folding into the charted
land (a later fold).
