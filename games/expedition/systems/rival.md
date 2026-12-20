# Rival: Salt Caravans  (owner: /pitch)

## Rules
- **Arrival:** 10 minutes of play after the first fold, the Salt Caravans camp
  on an empty outer-ring tile. They are a third culture (SALT) with its own
  tracks and stance. Trade pays in whichever raw resource the store holds least.
- **Claims:** every 4 minutes they claim an empty tile next to the camp or a
  claim (max 4). Claimed tiles can't be founded or roaded.
- **Caravans:** every 90s a caravan (strength 3 + claims, max 7) walks your
  roads from the camp toward home. At the first road hex next to a culture with
  a garrison, it fights: garrison vs caravan, each ±2 random.
  - **Win:** it turns back, you get 1 blueprint, and one claim lifts.
  - **Lose:** that road is blocked for 2 minutes (carts wait) and the
    garrison drops 2.
  - **Unopposed:** it reaches home and blocks that road for 2 minutes. It
    takes nothing.
- **Stances toward SALT:** Trade, Teach and Patron work as with other cultures.
  Spy also shows the next caravan's strength and route. No Garrison.
- **Drift:** salt pans → smokehouses → caravanserai. At caravanserai the
  caravans stop raiding and come as traders: each one pays 10 of your lowest
  resource into the store.
- Low stakes: blocks expire, claims lift, and nothing is ever taken.

## UI  (owner: /style)
- **Camp:** striped slate-and-ochre canvas tents on a white salt-crust tile.
  Claims are small striped pennants on tile corners.
- **Caravan:** a mule train carrying white salt blocks, walking the roads with
  easing. The garrison's spearmen march out to meet it.
- **Fight:** a carved tally stone rises between them and turns to show both
  strengths. The loser's banner dips and the winner walks on. No particle
  bursts.
- **Block:** a felled log across the road and a small carved sand-glass that
  empties over the 2 minutes.

## State
`salt{camp, claims[], next, caravans[{path,i,str}], tracks, stance}`,
`blocks[{road,t}]`, `saltT`.

## Out of scope
Taking command of a fight (P4c), more rivals, anything that destroys tiles,
settlements or stock.
