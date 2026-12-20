# Command: Tactical Board  (owner: /pitch)

## Rules
- **Offer:** when a caravan fight starts (rival.md), the caravan halts and a
  TAKE COMMAND stone rises beside it for 8s. Ignore it and the fight
  auto-resolves as before. Tap it to fight on the board.
- **Board:** the road hex and its 6 neighbours (7 hexes), enlarged, with their
  real terrain. The road enters on one side and exits toward home on the other.
- **Units:** your garrison splits into squads of up to 3 strength each. The
  caravan splits into mule trains of up to 3 each. Squads start on the home
  side, mule trains at the entry hex.
- **Turn:** each squad either moves 1 hex or braces (+1 this turn). Then each
  mule train moves along the road toward the exit, or pushes at an adjacent
  squad.
- **Clash:** units that end a turn next to each other compare strength. Modifiers:
  +1 on rock, +1 bracing, and mule trains can't enter forest. The lower side
  loses 1 strength (ties: both). A unit at 0 is routed and leaves the board.
  Nobody dies, and routed squads rejoin the garrison after the fight.
- **End:**
  - **Win:** all mule trains are routed, or none reaches the exit within 6
    turns. You get 2 blueprints instead of 1, and one claim lifts.
  - **Lose:** a mule train reaches the exit. This is the normal loss: a
    2-minute road block and garrison −2.
- **Auto:** an AUTO stone resolves the rest of the fight from the current
  strengths at any time.

## UI  (owner: /style)
- **Board:** a carved survey slab rises out of the region table at the fight's
  hex, and the camera dives to it (1.2s, eased). The 7 hexes are full diorama
  prisms with trees and rock.
- **Units:** the same spearmen and mule-train miniatures. Each carries a
  carved strength pip-stone.
- **Moving:** tap a squad and it glows ochre, with chalk rings on the hexes it
  can reach. Tap a ring to move (crouch, step, settle). Tap the squad again to
  brace (shields up).
- **Turns:** a carved MARCH stone ends your turn, and a turn tally (1–6) is
  chiselled on the slab edge. Clashes use the P4b tally stone. A routed unit
  walks off the board's edge.

## State
`command{fight, turn, squads[{q,r,str,brace}], trains[{q,r,str}], log[]}`
(in-fight only; a save mid-fight auto-resolves on load).

## Out of scope
Fights other than caravan fights, unit recruitment, deaths, more than 7 hexes.
