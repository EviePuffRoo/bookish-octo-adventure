# Paths: Stances  (owner: /pitch)

## Rules
- After the first fold, each culture holds one **stance**: Trade (default),
  Teach, Spy, Patron or Garrison. Carts and orders work as now; the stance
  changes what a delivery earns. Changing stance is a Reform: 60s, nothing lost.
- **Trade:** pays as in P2.
- **Teach** (research): no payment. Every 30 value delivered earns a
  **blueprint**. Spend blueprints on upgrades from your home charter's list
  (3 each, 2 blueprints apiece, plus Surveyor: +1 settlement cap, 3 blueprints):
  granary: seed drill (+15% grain), twin ovens (refine 3s), vaults (+50 storage);
  timberwright: wheelwright (carts 9s each way), saw-mill (+15% timber),
  scaffolds (builds 2× faster); mason: winch (+15% stone), paving (new roads start
  at level 2), cutting yard (refine 3s). A charter Reform keeps bought upgrades.
- **Spy** (espionage): half payment. The envoy shows the next 2 orders and the
  price trend. Every 5th cart steals one of that culture's own blueprints
  (river: water mill, +1 cart; hills: terraces, +10% yield on rock and meadow).
- **Patron** (culture): half payment, drift ×2. When a track reaches its top
  stage, the culture grants a perk (market town: orders +25%; shipwrights:
  carts 2s faster; walls: garrison +2).
- **Garrison** (units, power): pays in nothing. Food (grain, bread) delivered
  in the last 5 minutes sets strength (1 per 10 units, max 10). It is shown now
  and used when the rival arrives (P4b).
- Low stakes: no stance can lose stock, tiles or settlements.

## UI  (owner: /style)
- **Stance stone:** a five-faced carved drum on each culture plinth's near
  rim (visit view, ≥64px). Faces: scales (Trade), quill (Teach), keyhole
  (Spy), laurel (Patron), spear (Garrison). Tap it and it turns face by face,
  easing. Pick a face and it grinds there over the 60s Reform while the old
  face sinks. Its glyph is carved on the culture's region tile.
- **Blueprints:** rolled scrolls in a rack beside the ledger. Tap the rack and
  it tilts up to show four relief tiles (charter upgrades + Surveyor), with
  the cost in scrolls. Buying chisels the tile ochre and changes the map
  (a second oven chimney, paved roads).
- **Spy:** a cloaked figure behind the envoy; the next orders wait as chalk
  envoys; a chalk arrow on the balance beam shows the trend. A stolen scroll
  rides home sealed in the culture's colour.
- **Patron:** a laurel band on the plinth rim; each perk adds a medallion.
- **Garrison:** one spearman per strength point around the plinth rim, plus
  a shield plaque with the number.

## State
`cultures[].stance`, `cultures[].reform{to,t}`, `blueprints`,
`upgrades[]`, `cultures[].garrison`, `cultures[].stolen`, `spyCount`.

## Out of scope
P4b: the rival power (a third culture that contests tiles and stalls roads,
fights auto-resolved against garrisons, loss = a 2-minute road block).
P4c: taking command on a tactical hex board. More cultures, layers (P6).
