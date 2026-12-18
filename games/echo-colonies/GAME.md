# Echo Colonies  (working title)
Status: building M1.1
Playtest link: https://claude.ai/artifact/TAfFEAUBq3LwN383Jjob64 (slug d3e6de5b-d161-4dc6-88dd-95a1a70f915d)

## Concept  (owner: /pitch)
- Hook (one sentence a friend would repeat): You found colonies in a new land, and what you choose to export reshapes the civilizations you meet. When a colony peaks you set sail again, and the old one stays in the world as a neighbour you can trade with.
- Core verb: export (choose a good, ship it to a neighbour, and watch the neighbour change)
- Twist: Prestige that keeps everything. Resetting leaves your old colony in the world as a permanent trade partner, so nothing is ever locked away.
- Player feeling we're after (3 words): curious, influential, unhurried
- Drawn constraints: not used. The human replaced the draw with their own seed: city builder / 4X / incremental hybrid, single player first, guilds later.
- Genre blend: resource sim, city builder, exploration, strategy, light RPG. Vibes: SimCity, Civilization, Total War, Catan.
- Platform: mobile first (tested on Android), also playable on desktop.

## Rules  (owner: /pitch)
- Goal / fail state / what changes over a run:
  - Goal: grow a tiny landing camp into a thriving colony by gathering and controlling resources, then upgrading buildings and opening research, units and routes. Players lean into whichever focus they like: trade, power, economy, espionage, culture or science.
  - Export loop: pick a main export. Each neighbour civilization changes with what it buys from you (books make scholars who trade research, steel makes armed powers who become allies or threats). Influence comes from goods, not only from conquest.
  - No hard fail state; the stakes are low. A setback (lost route, raid, famine) slows you down but never wipes you out, and something useful is always earned.
  - Echo reset: when a colony reaches a milestone, you can launch a new expedition. The old colony becomes an "echo": a neighbour with its own export and personality, shaped by how you played it. Each run adds an echo, and the world fills with your own history.
  - Expansion frontiers opened over the long game: land, then underground, then sea, then sky/other continents, then space settlements.
  - Choices matter but nothing is permanently locked. A path you skipped can be taken by a later expedition.
  - Cosmetic collection (gacha-style looks for buildings, units, ships) is earned only through play. No paid gates.
  - Guilds (name TBD), later and async: players swap echo colonies to trade with and take on bigger shared goals. Out of scope until single player is fun.
- Controls: tap or click to select and build, drag to pan, pinch or scroll to zoom. Panels open from menus. Everything must be reachable with one thumb on a phone.

## Look & UI  (owner: /style)
- **Medium: a screen-printed board-game map (Canvas 2D, portrait-first, scales to any phone; landscape on desktop).**
  - Map: pointy-top hex tiles on oat stock. Each tile is printed in 2–3 flat spot-colour layers, never gradients. Each layer is drawn with `globalCompositeOperation = 'multiply'` and offset 1.5px from the one below (misregistration), so overprints make new colours (mustard over spruce = olive).
  - Shading is halftone, never alpha: a 5px dot grid clipped to the shape, dot radius set by tone (0.4–2.2px). Hills, shadows and graph fills all use it.
  - Grain: one cached offscreen noise layer (1px specks, spruce at 6% alpha, plus 30 larger 3–6px ink voids where the layer "missed" the stock) laid over everything.
  - Buildings, units and ships are chunky 2-layer silhouettes (a mustard or brick body, then a spruce key-line layer), like printed counters. No emoji, no plain circles/squares.
  - Sea: spruce halftone getting denser away from the coast. Routes are dashed spruce lines (6px dash, 4px gap) that crawl slowly when goods are moving.
- **Zoom levels (3 bands; cross-fade 250ms between bands, never pop):**
  - *Far (whole map):* board-game read. Flat regions per terrain, coastlines, rivers, mountain ridgelines as a spruce zigzag, routes, colony names in Alfa Slab. Buildings collapse into one colony counter per settlement.
  - *Mid (a region):* halftone contour lines on hills; forest as clusters of 3–7 tree silhouettes; farmland as striped plots in moss; resource markers (ore seam, fish shoal, quarry, clay pit) as small 2-layer counters on their hex. Every building shows as its own counter.
  - *Near (your colony):* each hex is a small illustrated scene. Buildings show roofs, chimneys, windows, docks and scaffolding, and each upgrade tier adds visible parts (tier 2 adds a storey or wing, tier 3 a flag, crane or tower). Worker and cart counters walk the paths between buildings.
  - Detail per tile is cached to an offscreen canvas per zoom band and redrawn only when the tile changes, so phones stay smooth.
- **Geography rules:**
  - Hexes are the logic grid only. Coasts, rivers and cliffs are drawn as smooth curves (noise-offset paths through hex edges), not straight hex edges.
  - Elevation (0–4 per hex) drives contour count (one line per level) and halftone density on slopes. Mountains are level 4 with a ridgeline and a darker key line.
  - Rivers run downhill from high hexes to the sea, widening 1px per hex joined. Fords and bridges are drawn where routes cross.
  - Terrain shows under buildings: a mine sits on a hillside with contours running behind it, a dock sits on a curve of coast, a farm takes the stripe pattern of its field.
  - Resources sit where geography says: ore in hills, fish off coasts and river mouths, timber in forest, clay at riverbanks.
- **Asset scope:** buildings are drawn as code paths (or hand-made SVG in `assets/` if the human supplies them). Aim for 20–30 building types across the early milestones. M1 needs only the landing camp, 3–4 buildings and one or two neighbours, at all three zoom bands.
- **Palette (mood: 1950s Danish school wall maps, reprinted on a riso):**
  - `#EDE4CC` oat stock: paper, map ground, panel ground
  - `#2E5E5A` spruce ink: sea, key lines, all text (6.4:1 on oat)
  - `#D99A2B` mustard: your colony, your land, selection, "yours" in graphs
  - `#B5452F` brick: neighbour civilizations, goods in transit, setbacks
  - `#7D8F4E` moss: forest, farmland, growth lines in graphs
- **Fonts (Google Fonts, fallback `serif` only):**
  - *Alfa Slab One*: title, colony names on the map, panel headers. Chunky poster slab like the lettering on mid-century wall maps, and it survives misregistration.
  - *Atkinson Hyperlegible*: all panel text and numbers, min 16px. Panels are dense and read on a phone, so it was built for legibility at small sizes.
- **UI home (the map sheet and its printed margins; panels are fold-out inserts of the same stock):**
  - Resources: a top "legend band" printed in the map margin: each resource is a printed swatch plus a number. Read-only, so it can sit at the top of a phone. Changes count up over 400ms (ease-out) and the swatch re-inks (flashes to full layer, then settles).
  - Actions: a bottom tab strip of printed tabs (Build, Export, Research, Codex, Ledger), all within thumb reach, 48px min tap target. New tabs are earned: a new tab is stamped in (drops 4px, squashes 10%, settles with overshoot). The strip grows as the game does.
  - Panels: fold-out inserts that slide up from the tab strip and unfold along 2 printed crease lines (each fold 180ms, easeOutCubic, staggered). Their shadow is a halftone dot band offset 6px down-right, never a box-shadow or blur. Graphs are printed in halftone bars and overprinted moss/mustard/brick lines.
  - Score: no score. Prosperity is the colony's name on the map, set larger in Alfa Slab as it grows, plus the legend band totals.
  - Season clock: a printed compass rose in the top-right map margin whose needle turns once per season. Tapping it pauses.
  - Setbacks (raid, famine, lost route): the hit tiles get a brick 45° halftone hatch that fades as they recover. No hearts, no health bar.
- **Title, pause, end:**
  - Title: the whole map sheet seen zoomed out, with "Echo Colonies" in a printed cartouche in the bottom-left margin. Tap anywhere: the camera dives (700ms, easeInOutCubic) to the landing hex and a ship counter slides ashore. No "Start Game" button.
  - Pause: tap the compass. The map folds shut along its centre crease (300ms) to show its printed back: Resume / Settings / Codex as lines of type, plus a small inset of the world.
  - No game-over (no fail state). The end of a run is the Echo reset, which uses the signature moment below.
- **Motion:** all easing (easeOutCubic for UI, easeOutBack for things landing). Anticipation: buildings dip 8% before they rise to 110% and settle (follow-through). Ships ease out of port, bob ±1.5px on a 2s sine, and ease into the dock. Pan and zoom have inertia.
  - **Signature moment, "the reprint":** when a neighbour changes because of what you export, a printed squeegee line sweeps across its territory (900ms). Behind it the tiles re-ink in their new layer colours, misregistration settles from 6px down to 1.5px, and the new silhouettes (scholars' towers, armed walls) pop up with overshoot. The Echo reset uses the same sweep in mustard over your old colony, which then reads as a neighbour.
- **Sound mood (silent v1):** wooden counters on a table, paper being unfolded, a harbour bell, soft marimba that adds a voice per echo colony.
- **Approved exceptions to banned defaults:** traditional city-builder / 4X panels and menus over the map (human direction, Change Requests). They still follow the rules here: same stock and inks, fold-out motion, halftone shadows, no glassmorphism or box-shadow cards.

## Milestones  (owner: Producer, human approves)
- [x] M1 core verb playable with placeholder art that is already in-medium
- [x] M1.1 playtest fixes: (a) an export visibly changes a neighbour within ~10s (reprint sweep, re-ink, new silhouettes); (b) layout: remove/use the blank left strip, keep open panels off the selected colony, load Atkinson for legend numbers, make neighbour labels legible
- [ ] M2 UI home + title/end as in-world moments
- [ ] M3 juice, sound, polish

## Change Requests  (anyone appends; only the human resolves)
- [Human direction, for /style] Visually it should look like a traditional city builder / 4X / RTS game, with menus and system panels that open up and grow as you build: graphs, a codex, info screens and so on. This is a human-approved departure from the studio rule that "UI lives inside the game's world"; /style should record it under Approved exceptions.
- [Producer, scope] The project is big. M1 must be the export verb alone (tiny colony, one or two neighbours, visible change) and be fun before any echo reset, frontiers, cosmetics or guilds are added.
- [Human, from M1 playtest] Goals and stakes. M1 gives no reason to play: no goal to strive for, no stakes, nothing to do once everything is upgraded, no units to explore with, and a neighbour's change doesn't affect anything. Needs a design decision on (a) a visible goal per run, (b) what a changed neighbour gives back or threatens (e.g. scholars trade research, armed powers become allies or threats), (c) a resource sink once buildings max out.
  - Resolved (a), human 2026-12-18: the run's goal is reaching a prosperity milestone, which unlocks launching an expedition (the echo reset). (b) and (c) still open.

## Playtest Log  (owner: critic, newest first)
- 2026-12-18, M1. Fidelity 3/4 · UI home 2/3 · Distinct 2/4 (gap) · Feel 2/2 · Hook 2/3 (H/C).
  Agree: neighbour change doesn't land; top-band + bottom-tabs shell is genre-standard.
  Differ: (human) no goal or stakes, nothing to do once upgraded, no units/exploration; buildings, resources, territory hard to tell apart. (critic) look matches spec; Feel = no visible motion in shots; Hook unverified (its run never exported).
  Fixes: [builder] make an export visibly change a neighbour within ~10s; [builder] fix blank left strip, panel covering colony, Atkinson fallback, brick-on-brick label; [human] compass/title timing (M2 per milestones).
