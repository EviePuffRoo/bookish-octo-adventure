# Layers: Strata Drawers  (owner: /pitch)
Built a layer at a time: P6a Underground, then P6b Sea. Air and space come after
the next fold (out of scope here).

## Rules: Underground (P6a)
- **Unlock:** any settlement at Hall L2 gets a strata drawer. Its under-map is a
  37-hex map beneath that settlement. A shaft under the Hall is the only lit hex.
- **Tunnels:** a villager tunnels a dark hex next to a lit one (8s) and reveals
  it: soil, rock, **vein** (ore), **cavern** (open) or seep (impassable). The
  map is seeded per settlement; villagers are shared with the surface.
- **Building below:**
  - mine on a vein (ore, like a quarry, 10 timber);
  - mushroom farm in a cavern (grain, 8 timber);
  - cavern store in a cavern (+50 storage, 15 stone).
- **Ore:** a new raw resource, shippable (value 2), and the store accepts it.
  It feeds a fourth charter, **Smith**: tools from 3 ore, value 3. Smith gets
  its own Teach list: bellows (refine 3s), lamps (tunnels 2× faster), rails
  (+1 cart).
- **Drift:** cultures gain a metal track: smithies (25), foundries (50).
- Low stakes: nothing collapses or is lost.

## Rules: Sea (P6b)
- **Unlock:** when any settlement has explored 10 hexes below. The gallery
  floods and a ring of 24 sea hexes surrounds the region table. Outer tiles
  touching it become coastal.
- **Harbour:** on a coastal settlement tile, 30 timber and 20 stone from the
  store; max 2. Each harbour adds a ship (25 units, 30s each way).
- **Isle folk:** a fourth culture on two islands in the ring, with drift and
  stances. It pays in **pearls**; 5 pearls buy 1 blueprint.
- **Fishery:** on a sea hex next to a harbour; adds grain to the store.

## UI  (owner: /style)
- **Drawer:** the plinth's strata band carries a brass handle. Tap it and the
  layer slides out toward the camera like a museum specimen drawer (1.2s,
  eased), with the under-map as a relief tray. Lanterns cast warm pools; the
  rest is slate dark. Unexplored hexes are rough stone, tunnels are cut
  smooth, and veins glint ochre. Villagers ride a rope lift down the shaft. Tap
  the handle to slide it home.
- **Flood (2.4s, once):** the sand darkens and slate-blue water rises with a
  gentle swell. Coastal tiles get stone quays. Ships are small sail models;
  islands are mini plinths in the water; fisheries are wicker weirs.

## State
`settlements[].below{hexes[], lit[]}`, `stock.ore`, `ore` in the store,
`sea{on, harbours[], ships[], isles}`, a fourth culture, `pearls`.

## Out of scope
Air and space layers, sea raids, deeper strata, folding a layer.
