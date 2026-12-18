# First Tile: Hands (worker placement)  (owner: /pitch)

## Rules
- Hex map of radius 3 (37 hexes). Terrain: meadow (grain), forest (timber),
  rock (stone), plain (build only). The Hall sits at the centre.
- Villagers are figures on the map. Tap a hex, then tap a villager: they walk
  there and work it. The game only advances while it is open (`tick` actions).
- Working a hex produces its resource. Building is possible on hexes within the
  Hall's build radius.
- A forest hex can be cleared for a one-off timber payout and turns to plain. It
  regrows if left empty and unworked.
- Demolishing refunds 100% but takes time (Pillar 2).
- Villagers eat. With no grain they work at half speed. Nothing dies (Pillar 4).
- Anything held at its storage cap piles up as a visible **surplus stack** on
  the map and is recorded in the state as an export candidate for P2.

## Starting numbers
| Thing | Value |
|---|---|
| Villagers | 3 at start |
| Walk | 0.8 s per hex |
| Work yield | 1 unit / 3 s (5 s on unimproved hexes) |
| Upkeep | 1 grain per villager / 30 s |
| Clear forest | 6 s, +5 timber |
| Farm (on meadow) | 5 timber |
| Lumber camp (forest) | 8 timber |
| Quarry (rock) | 10 timber |
| House (+1 villager) | 10 timber, 5 stone |
| Mill | 15 timber, 10 stone; +50% to adjacent farms |

| Hall | Villager cap | Storage | Build radius | Cost |
|---|---|---|---|---|
| L1 | 3 | 50 each | 1 | – |
| L2 | 5 | 100 | 2 | 30 timber, 20 stone, 20 grain |
| L3 | 7 | 200 | 3 | 60 timber, 50 stone, 40 grain |

Adjacency is the depth. Each building gets +25% for every neighbour of the same
kind, up to +50%.

## State
Hexes `{q, r, terrain, building, level}`, villagers `{id, at, target, task}`,
stock, caps, `surplus`. Everything stays inside the versioned JSON state and goes
through `step()`.

## Out of scope (later phases)
Choosing an export, cultures, trade, Reforms UI (P2). The Fold and maturity
(P3). Research, units, conflict (P4). Underground, sea, air (P6). Onboarding and
sound come in M3 of this phase.

## UI  (owner: /style)
- **Select a hex:** it lifts 0.12 units (ease-out-back, 220ms); only its bevel
  glows ochre. Idle villagers turn their heads to it; tap one and they crouch,
  then walk with a tool on the shoulder.
- **Build/act menu = pegs.** Options stand on the neighbouring hexes as 40%-scale
  miniatures (farm, house, axe for "clear", "raze") with a wooden stake tag
  carved with cost and adjacency %. Unaffordable pegs are pale limestone. Tap a
  peg: scaffold rises, then the building settles with a small bounce. Same-kind
  neighbours nod when the bonus applies.
- **Hall:** its foundation stone shows the next level's cost. Upgrading rolls the
  dry-stone boundary wall outward one ring to the new build radius.
- **Surplus stacks:** overflow piles on the hex beside the storehouse, tied with
  ochre cord, growing in visible steps.
- **Hunger:** no icon. Granary pile empties; villagers slump and walk at half
  speed.
