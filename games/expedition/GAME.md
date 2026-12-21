# Expedition (working title, the human picks the real name)
Status: building P9 M4 (guidance: Founding Book + Chalk Marks, style approved).

## Concept  (owner: /pitch, ≤120 words)
- Hook: "Every time you win, your whole world folds into one tile of a bigger
  one, and what you sell decides what that bigger world becomes."
- Core verb: **supply**. You grow by deciding what you make and who gets it.
- Twist (two halves):
  1. **The Fold** (zoom-out ascension): a matured map folds into a single living
     tile of the next scale. Settlement → region → continent → world → orbit →
     star system. Nothing resets, and you can always zoom back in.
  2. **Export identity**: you aren't a fixed civ. You are your main export, and
     the cultures you supply turn into what you feed them.
- Player feeling: curious, unhurried, clever.

## Pillars  (owner: human. Every system must pass all five.)
1. Easy to start, deep if you want it. The obvious move is fine, and there's a
   better move for players who look harder.
2. Nothing locks. Choices matter but can be undone with Reforms. A Reform costs
   time, never progress.
3. Everything can be earned by playing. Cosmetics can be gacha-style, but they
   are only ever earned in-game. No pay walls.
4. Low stakes. There's no game over. Setbacks slow you down; they never wipe you.
5. Phone first, desktop welcome. Sessions are short, and the UI lives in the world.

## Rules  (owner: /pitch, ≤150 words)
- Goal: grow your settlement by gathering and controlling resources, upgrading,
  researching and expanding. Choose your main export (goods or services) and
  your stance toward the cultures you meet: trade, power, economy, espionage,
  culture or science, in any mix. When a map matures, **fold** it and play the
  next scale with the old map running inside one tile.
- Fail state: none. Raids, famine and bad deals cost you time and resources,
  never your save.
- What changes over time: the scale of the map; which layers you can reach
  (underground → sea → air → space); how neighbouring cultures change in
  response to your exports.
- Controls: tap to select or act, drag to pan, pinch to zoom (zooming out far
  enough at full maturity is how you fold). Desktop uses click, drag and the
  mouse wheel. No hover-only actions.

## Systems  (owner: /pitch. Each system is pitched with `/pitch <system>`.)
Each system gets its own `systems/<name>.md` (≤300 words). Builders read only
the one they need.
- **first-tile** (P1): Hands. Villagers placed on hexes gather grain, timber and stone; adjacency bonuses; surplus stacks. → `systems/first-tile.md`
- **export** (P2): Charter Caravans. A Hall charter and a refinery; carts take goods to two culture plinths; cultures drift toward what you ship. → `systems/export.md`
- **first-fold** (P3): Settler Tiles + Roads. A matured settlement folds into the centre of a 19-hex region; routes become roads; found charter-seeded settlements on new tiles and zoom in to play them. → `systems/first-fold.md`
- **stances** (P4a): Stances. Each culture holds a stance (Trade, Teach, Spy, Patron, Garrison) that changes what deliveries earn: blueprints, foresight and stolen tech, faster drift and perks, garrison strength. → `systems/stances.md`
- **rival** (P4b): Salt Caravans. A third culture camps on the region edge, claims tiles and sends caravans down your roads; garrisons fight them; drift them to caravanserai and they trade instead. → `systems/rival.md`
- **command** (P4c): Tactical board. Take command of a caravan fight on a 7-hex board: move or brace squads for up to 6 turns. → `systems/command.md`
- **relics** (P5): Expeditions + dig shards. Provisioned carts explore beyond the region; digs and expeditions yield shards; 3 shards make a relic (a look); dust stops bad luck. → `systems/relics.md`
- **layers** (P6): Strata Drawers. An under-map drawer per settlement (ore, Smith charter), then a flooded sea ring with harbours and the Isle folk. → `systems/layers.md`
- **syndicates** (P7): Great Works + Grand Exhibition. Simulated members play the real rules beside you (offline); build staged Great Works together; rival syndicates compete in hour-long seasons. → `systems/syndicates.md`
- **guidance** (P9 M4): Founding Book + Chalk Marks. A pop-up storybook on the rim with three wax-seal goals per chapter (each with a why), closed by a clasp; chalk rings and arrows mark the current seal's target, one carved hint on first tap, a goal pennant on the Hall. → `systems/guidance.md`

## Look & UI  (owner: /style, ≤300 words. Global rules only; per-system UI goes in its systems doc.)
- **Medium: a storybook village on a museum plinth**.
  The limestone plinth, strata and carved rim stay. Everything standing on it is
  real CC0 glTF from Quaternius: Medieval Village, Stylized Nature and Fantasy
  Props MegaKits, Universal Base Characters with the Universal Animation Library.
  Buildings are assembled from kit pieces into one merged prefab per building and
  stage, each with three or more storybook touches (ivy, crooked chimney, flower box, lantern).
  Hexes stay instanced prisms with Poly Haven ground, dressed with instanced nature-kit
  grass tufts, flowers, mushrooms, rocks and trees. No code primitives.
- **Light:** low warm sun (35°) with the only shadows, soft sky fill, ACES, limestone fog.
  Lit windows and lanterns glow (emissive, no post-processing).
- **Whimsy:** every view has something alive: chimney smoke curls, washing and banners
  flutter, birds hop and scatter, fireflies at dusk. Villagers and squads are animated
  characters (walk, idle, carry, wave, cheer), never bobbing shapes.
- **Palette** (UI and light; models keep their painted textures):
  `#D9CBB0` limestone (plinth, carved UI) · `#5B4632` loam (text ink) · `#C8963E`
  ochre (selection, accents) · `#7E8B5E` lichen (growth, positive) · `#4F5F6B` slate
  (shadow fill, disabled).
- **Fonts:** unchanged (IM Fell English SC, Alegreya). No text under 16 CSS px on a 412px phone.
- **UI home:** the plinth rim as before. Labels on buildings and cultures become hanging wooden
  signboards from the props kit that swing when tapped.
- **Feel:** everything eases. Characters wind up before acting and settle after;
  new buildings rise inside scaffolding and land with a small squash.
- **Signature moment:** unchanged: the camera glides home along the last chalk line at
  sunrise over the title, past cart ruts and dust-sheeted plinths (cloth, never silo-like).
- **Budget:** kit textures cut to ≤1024px; ≤350 draw calls (human, 2026-12-21) (merge per material); the
  region shows a merged low-detail village.

## Tech  (owner: Producer)
- Real 3D in **three.js r187** (vendored in `lib/three/`, with GLTFLoader).
  ES modules in `src/*.js`, one per system, loaded with an import map. No build step.
  Run with `node studio/serve.mjs games/expedition` (it prints a LAN URL for the phone).
- Camera: tilted perspective over the hex map (a 2.5D feel in real 3D). Pinch and
  wheel zoom the camera, and the Fold is one continuous pull-out to the next scale.
- Phone budget: mid-range Android at 60 fps. Pixel ratio capped at 2, instanced
  hex tiles, ≤ 350 draw calls (human, 2026-12-21), models ≤ 5k triangles at low LOD, textures ≤ 1024px.
  Shadows only from one directional light.
- Assets: CC0 only for now (fonts may be OFL, human-approved) (e.g. Poly Haven, ambientCG, Quaternius, Kenney), each
  logged in `assets/CREDITS.md`. Terrain is generated in code with realistic
  textures; buildings and units are glTF (.glb) models, easy to swap later.
- State is one versioned plain-JSON object. Logic is pure
  `step(state, action) → state`, so a server can replay it later for Syndicates
  (guilds). Saved in localStorage for now, with export/import as a text string.
- Portrait phone (412×915) is the reference screen. Tap targets ≥ 44px.

## Roadmap  (owner: Producer, human approves. Each phase: /pitch system → /style → /build Ms → /playtest)
- **P1 First Tile** (closed 2026-12-18): one settlement, 3 resources, gather → build → upgrade, save/load.
  - [x] M1 map + settlement drawn in-medium, tap to gather and to build one building
  - [x] M2 three resources, upgrade chain, UI home in place, save/load; vendor IM Fell English SC + Alegreya woff2 (Fontsource via npm/jsdelivr) in assets/fonts/ with @font-face; replace canvas terrain textures with CC0 1K PBR sets from Poly Haven / ambientCG (both reachable), listed in assets/CREDITS.md. Keep code-built models. Plus M1 playtest fixes: stock counters and labels ≥44px, legible, unclipped; frame the map to fill portrait (no empty sky band, whole plinth visible); plinth strata + bevels; a visible response to every gather and build tap.
  - [x] M3 juice, sound, first-session onboarding (no tutorial pop-ups); forest regrowth (first-tile.md). Plus M2 playtest fixes: frame the map to fill more of portrait; small labels (REST, /50 caps, Hall) and sundial/book tap targets ≥44px; visible gather and build feedback; idle life (villagers moving, wind).
  - [x] M4 mute: a small hand bell on the plinth NE corner (pairs with sundial SE, ledger SW); tap muffles all sound with an eased swing, tap again rings it; tap target ≥44px; muted state saved. Regrowth is now 75s (done). Plus M3 playtest fixes: idle life and feedback that shows in still frames (villagers walking, wind in grass, carried items, a response to every tap); ledger buttons and REST label ≥44px; move the Hall label so it doesn't cover the Hall.
- **P2 Export** (closed 2026-12-19): choose an export, meet 1–2 cultures, trade, and watch them change. Reforms.
  - [x] M1 charter pegs + carving at Hall L2 (30s, +25%); refinery workshop + pallet; save/load for the new state.
  - [x] M1b P2 M1 playtest fixes: (1) charter pegs, carving and refinery pallet clearly visible and framed, each with a visible tap response; (2) move the Hall label off the Hall, ledger buttons ≥44px, shrink BELL/REST labels; (3) tighten framing so the map fills more of portrait.
  - [x] M1c P2 M1b playtest fixes: (1) charter and refinery as distinct, readable objects, each with a labelled tap response; move the Hall label off the Hall roof; (2) map fills more of portrait; BELL, REST and ledger labels carved into the stone, not sticker-like; (3) the opening frame shows the full stock counters, uncropped.
  - [x] M1d P2 M1c playtest fixes: (1) charter and refinery as distinct, labelled objects, each with a visible tap response; (2) move the Hall label off the Hall roof; enlarge the tiny cost text ("30t 20s 20g"); (3) visible idle motion in the opening and early frames (villagers walking, wind in grass).
  - [x] M1e rebuild charter + refinery per export.md UI (redesign): three relief panels ≥64px sealed in the south rim by the drums, carved "Hall II", grind out at Hall L2, tap glows ochre and chisels the word along the rim band (30s), others sink; Reform planes it first. Refinery on its own hex, 1.5× Hall height (bake-oven chimney with smoke / saw-pit A-frame / mason's derrick); each unit carried out by a villager and a fourth rim drum rolls. Remove the old pegs, lintel carving and pallet.
  - [x] M1f P2 M1e playtest fixes: (1) refinery as a tall, distinct object on its own hex per export.md (1.5× Hall height), with a visible tap response; (2) the three charter panels each show their own export glyph and name (bake-oven, saw-pit, derrick), not "Hall II" on all three.
  - [x] M2 two culture plinths; chalk line + cart run (12s each way, ≤10 units), payment back; Waystations (max 3 carts); `routes` history.
  - [x] M3 prices (brass balance), envoy orders (3-min candle), drift tracks with rising/sinking stages, Reforms (60s re-carve).
  - [x] M4 M3 playtest fixes; juice and sound for the new pieces. M3 playtest fixes: (1) the P2 loop shows in still frames: a visible cart on the chalk line, the envoy order tag and candle, the price balance and drift stages; culture plinths larger with labels ≥14px; refinery tall and readable; (2) idle motion and tap feedback that show in stills (wind in grass, walking villagers, carried items). Plus (human): (3) tighten the opening crane shot so it starts with less empty sand and sky; (4) carve the Hall cost plaque ("Hall II" cost) into the plinth stone instead of stuck-on text.
  - [x] M4b P2 M4 playtest fixes: (1) reframe the opening shot so the stock counters are uncropped; culture plinths and their labels larger; (2) envoy order tag and candle, price balance and drift stages readable in-world; a visible tap response; (3) carve LEDGER, BELL and REST into the stone, give the ledger an icon, move the bell clear of the SURVEY banner.
  - [x] M5 cultures visit view per export.md UI (redesign): tap a culture plinth and the camera glides over the sand (1.2s, eased, lifts and settles) until it fills the phone; there four cargo stacks to ship, the envoy with cargo miniature, carved order tablet and tall 3-min candle, a brass balance with price % carved below, drift stages scaffolding up; text ≥14px, targets ≥64px; a carved rim arrow glides home. Update playtest/midgame.mjs if needed so the playtest frames include a visit.
  - [x] M6 opening shot per Look & UI signature moment (redesign): start at the last-visited culture, glide home along its chalk line, crest the plinth over the title; cart ruts in the sand from `routes`, deepening with trips; dust-sheeted plinths in the far sand. Plus (human): a parked cart must not cover the RIVER (or HILLS) label.
  - [x] M6b M6 playtest fixes: (1) cart ruts run along each cart road (under the chalk line, out to the culture), not off the plinth sides; (2) tap toast clear of the order header, and each tap gets a physical response (a cart departing, a stack lifting); (3) declutter the visit view: separate envoy, candle and balance; PRICE stone not overlapping; (4) (human) carve or inlay the cargo tags, tap toast, title banner and LEDGER/BELL/REST into the stone instead of flat cards; BELL/REST larger.
  - [x] M6c M6b playtest fixes: (1) declutter the visit view: shrink the foreground cart and villager so they stop covering the cargo stacks and tags; no cart over the Waystation; envoy, balance and candle each get their own space; PRICE stone uncramped; (2) the tap toast smaller and placed clear of the stacks; (3) (human) the opening shot starts further back so the map shows sooner (not low and tilted with grain silos filling the sky).
- **P3 First Fold** (closed 2026-12-19): maturity → zoom-out to region scale; old settlement runs as one tile.
  - [x] M1 maturity check + fold seal; pinch-out fold transition; 19-hex region with home tile, culture tiles and roads from `routes`; zoom back in; save migration.
  - [x] M1b P3 M1 playtest fixes: (1) a second fold seal on the top rim beside the sundial, visible and tappable (≥44px) at the default camera; (2) the region view fills portrait, tiles tap-sized (≥64px), idle motion (wind, smoke, walkers on roads); (3) visit view: cargo tags not clipped by the plinth edge, HOME arrow clear of the BAKE-OVEN label. Keep the opening shot as designed (starts at the last culture).
  - [x] M2 region store; founding settlements (charter + terrain seeds); tap a tile to zoom in and play it; every settlement ticks while you play. Plus M1b playtest fixes: store drums in the three south-rim sockets; a carved charter mark (sheaf/log/block) on each settlement tile so export identity shows at region scale; region camera closer so the hexes fill more of portrait; visit toast clear of the HOME arrow, BAKE-OVEN label uncut.
  - [x] M3 road building and lifting; adjacency bonuses; re-seed Reform. Plus: founding and store links need a road (per first-fold.md); one shared culture state across all settlements; a dissolve for the centre-tile swap when folding out of a founded settlement. M2 playtest fixes: (1) RIVER/HILLS region labels not cut off by tiles; visible idle motion (wind, walkers on roads); region fills more of portrait; roads read thicker; a visible response when a tile is founded; (2) carve the toast and GRANARY plaque into the stone; enlarge BELL, cost text and WAYSTATION in the settlement view.
  - [x] M4 playtest fixes; juice and sound for the fold and region. Plus: stone trickle (each road-linked settlement sends 1 stone from its stock to the store every 10s). M3 playtest fixes: (1) region fills more of portrait, thicker roads, a founding response visible ~0.4s after the tap (frame 8a-founding); (2) visit view: the toast clear of HOME and the cargo tags; WAYSTATION, BELL and cost text larger; (3) RIVER/HILLS plaques and the store drum labels (GOODS/TIMBER/STONE) larger and readable. Real fold and region sounds; dissolve polish.
  - [x] M4b P3 M4 playtest fixes: (1) settlement view: RIVER/HILLS plaques clear of the WAYSTATION sign; grain counter uncut; (2) visit view: WAYSTATION card not clipped at the right edge; PRICE text clear of the cart; (3) region: camera so the hexes fill more of portrait; a visible stone-trickle pulse along the roads to the store.
- **P4 Paths**: research, units, conflict, espionage, culture, all fed by the export. Split into sub-phases:
- **P4a Stances**: a stance per culture; Teach blueprints, Spy, Patron perks, Garrison strength (stances.md).
  - [x] M1 stance stones per culture; stance Reform (60s); Trade and Patron (drift ×2, top-stage perks); save migration. Plus P3 carry-overs: WAYSTATION inside the frame in the opening shot and clear of RIVER in the visit view; visit tap shows the stack lift, not just a toast.
  - [x] M1b P4a M1 playtest fixes: (1) the stance stone large (≥64px), readable and tappable in the visit view, its current face and the Patron laurel band visible in the 4-midgame frame; a visible response to a stance change (stone turns, Reform ring); (2) WAYSTATION card off the RIVER plaque and the cargo tags; PRICE readable. Region sand bands and drums accepted as is (human).
  - [x] M2 Teach: blueprints and the charter upgrade list (+ Surveyor); Spy: foresight, price trend, stolen culture blueprints. Plus M1b playtest fixes: (1) a carved plaque under the stance stone naming the stance (TRADE, TEACH, SPY, PATRON) with one carved effect line (e.g. "HALF PAY · DRIFT ×2") (human); (2) give the stone its own space in the visit view, clear of PRICE and TIMBER; (3) WAYSTATION clear of the road in the visit view and of the RIVER label in frame 1.
  - [x] M3 Garrison strength from food in the last 5 minutes, shown in-world. Plus M2 playtest fixes: (1) the Foresight board becomes a carved limestone tablet inside the frame (no dark slate panel); (2) WAYSTATION fully inside frame 1; (3) a visible stance-change response in stills (stone sinks, turns and glows ochre); (4) (human) dust sheets read as cloth, not silos: draped folds, a visible hem and slack corners, on the far sand and region tiles.
  - [x] M4 playtest fixes; juice and sound for stances.
- **P4b Rival**: Salt Caravans contest tiles and stall roads; fights auto-resolve against garrisons (rival.md).
  - [x] M1 arrival after 10 min post-fold; camp on an outer tile; claims every 4 min (max 4) with pennants, blocking found/road; SALT as a third culture with tracks and Trade/Teach/Spy/Patron stances; save migration.
  - [x] M2 caravans every 90s along roads; fights against garrisons with the tally stone; road blocks with log and sand-glass; Spy shows the next caravan; caravanserai turns them into traders. Plus: spearmen read clearly (P4a M3 note).
  - [x] M3 juice and sound for the rival.
- **P4c Command**: take command of a caravan fight on a 7-hex tactical board (command.md).
  - [x] M1 TAKE COMMAND stone (8s); the board slab rises, camera dives; squads and mule trains placed; move and brace with chalk rings; MARCH stone and turn tally.
  - [x] M2 clashes with the tally stone, terrain and brace modifiers, routing, win/lose at 6 turns, AUTO stone; a mid-fight save auto-resolves on load.
  - [x] M3 juice and sound for the board.
- **P5 Relics**: dig sites and exploration finds unlock earned cosmetic looks (relics.md).
  - [x] M1 expedition yard on the region's north rim; bearing dial, provisions, legs (2 min each, play time only); returns with sealed crates; charts drawn on the sand.
  - [x] M2 dig mounds in settlements; shards, 12 relics, dust and buy-a-shard; the vitrine west of the plinth.
  - [x] M3 the 12 looks themselves, WEAR and free swapping; juice and sound. Plus: cue the off-screen vitrine (a carved arrow tablet on the plinth's west rim reading VITRINE, which glows when a shard arrives; tap it to glide there).
- **P6 Layers**: underground, sea, air and space as new map layers and folds. Strata Drawers (layers.md); air and space after the next fold.
- **P6a Underground**
  - [x] M1 strata drawer at Hall L2 (brass handle, specimen-drawer slide); 37-hex under-map, shaft, tunnelling and reveal; rope lift.
  - [x] M2 mine, mushroom farm, cavern store; ore; Smith charter with tools and its Teach list; metal drift track.
  - [x] M3 juice and sound for the underground. Plus: a fifth ORE stock drum on the slab and an ORE drum in the region store.
- **P6b Sea**
  - [x] M1 the flood (once, after 10 hexes explored below); 24 sea hexes, coastal tiles, harbours and ships.
  - [x] M2 Isle folk culture on two islands (drift, stances, pearls → blueprints); fisheries.
  - [x] M3 juice and sound for the sea. Plus: isle labels readable at the default region zoom; the isle tablet's bottom lines clear of the slab edge. Plus: the board's clash plaques must not overlap on a phone.
- **P7 Syndicates**: optional co-op guilds for bigger content. Offline, with simulated members (syndicates.md).
- **P7a Member AI**
  - [x] M1 member engine: a full settlement on `step()` in a Web Worker; utility-AI hand with personality traits, 4–12s cadence and breaks; seeded, saved, ticks only while you play.
  - [x] M2 one ally: their hall reached by swiping from the region; live miniature plinth; note-stones; needs board and favour both ways.
- **P7b Syndicate + Great Works**
  - [x] M1 four members; the Works plinth with Span, Lighthouse, Observatory in 4 stages; contributions from anyone; scaffolding rises. Plus P7a M2 notes: a clearer cue to the hall from the region (not a tiny arrow); larger note-stones and toast; tune the hall swipe for real phones so it never fights region panning (a deliberate edge swipe or the cue, not any 200px drag).
  - [x] M2 finished-work perks and relics; member favour shaping who helps whom.
- **P7c Grand Exhibition**
  - [x] M1 two rival syndicates (1 Hz) building works and trading with the same cultures; rival halls through arches; Spy on a rival.
  - [x] M2 60-min seasons, scoring, the Grand Hall dais, bell and carved ranks; look and dust rewards. Plus M1 notes: raise the rival-hall camera so arch crowns don't hide the miniatures; rival tablet text ≥ 16px on a phone.
- **P7d Co-op**
  - [x] M1 allies lend and command squads on the tactical board.
  - [x] M2 import a friend's ledger code as a member (snapshot + AI hand).
- **P8 Full-game polish** (from the 2026-12-20 full playtest)
  - [x] M1 (1) opening frame: plinth and title framed sooner, WAYSTATION plaque clear of the RIVER plinth; (2) phone width: the region store's ORE drum and the SET OUT card inside 412px; (3) idle life in the settlement and on desktop (villagers, smoke, sun drift); (4) the Isle Folk panel and friend banners as carved plaques, not cards.
- **P9 Second pass** (from the human's own phone test, 2026-12-20: sounds poor, text unreadable, taps off-target, overlapping options, no new-player direction, art sterile and code-made; wants real 3D models with detail, fantasy and whimsy)
  - [x] M1 playability: taps land where touched on a real Android phone (canvas is 100vh but input and camera use innerHeight; size and map from the canvas's real rect, use dvh, handle URL-bar resize); a minimum text size readable at arm's length on a phone; no overlapping tap targets or option boxes anywhere.
  - [x] M2 art direction (after /style): real CC0 3D models with detail, fantasy and whimsy.
  - [x] M2b finish the re-skin: waystation, carts, cargo, refinery, balance and candle, sea, under-map, hall pages and board scenery as kit models; birds, banner flutter, building signboards; wire wave, cheer and carry clips; fix the squeezed BREAD and ORE drums; friendly and enemy squads clearly different in colour; a closer default settlement camera that shows model detail (human-approved); performance pass to the Tech budget: low-detail models and character LOD, merged draw calls, shadow casters trimmed.
  - [x] M3 sound: recorded CC0 samples replace the synthesised voices.
  - [ ] M4 new-player guidance: Founding Book + Chalk Marks (systems/guidance.md, UI approved): what you do, why, how, and the goal.

## Open Questions  (only the human resolves)
- Real title (human is still deciding).
- ~~Guild name?~~ **Decided (human): Syndicates.**
- ~~Idle progress?~~ **Decided (human): no. The game only advances while you play.**
- ~~Map shape?~~ **Decided (human): hex-based.**
- ~~Look & engine?~~ **Decided (human): realistic look, real 3D in three.js with a
  tilted camera.** /style works within this.
- ~~Conflict style?~~ **Decided (human): hybrid. Fights resolve automatically by default; the player can choose to take command and fight any battle on a tactical hex board.**
- Support phone landscape? Today it reframes on rotation but is untested; in-world UI
  (drums, pegs, sundial) may drop below 44px on a ~412px-tall screen. If yes, /playtest
  screenshots both orientations.

## Change Requests  (anyone appends; only the human resolves)
- [builder] IM Fell English SC / Alegreya woff2 could not be downloaded (sandbox network) so canvas text falls back to Georgia/serif → human or Producer to drop the woff2 files in assets/fonts/ and add @font-face (names are already in src/style.js). **Resolved (human): fonts go into M2.**
- [builder] P7d M2: the spec has no name, slot or UI for a friend. Built: ledger book gets a fourth button ADD FRIEND (paste prompt, like LOAD SAVE); the friend becomes a fifth member (id 5, fifth hall tab), named from a hash of the code; a second import replaces the first. Traits from stats: thrift = how full their stores are, boldness = settlements/charts/folded, generosity = what they gave their own syndicate, focus = how lopsided their buildings are. Snapshot = their home settlement (map, buildings, hall level, charter, stock), villagers and hand fresh. Codes are length-bounded, base64-checked, JSON-parsed only and rebuilt through a whitelist. → confirm the slot/UI (or ask /style for a carved ADD FRIEND stone in the hall), and whether several friends should be allowed. **Resolved (human): approved as built; one friend only.**
- [builder] No CC0 PBR textures or .glb models fetched (offline); terrain textures are canvas-generated and buildings/villagers are code-built low-poly meshes → swap for Poly Haven/ambientCG textures and Quaternius/Kenney glb in a later milestone. **Resolved (human): real textures go into M2; models stay code-built for now.**
- [builder] first-tile.md gives no starting stock; M1 starts with 10 grain, 12 timber, 0 stone so the first farm is reachable → confirm or give numbers. **Resolved (human): keep 10 grain, 12 timber, 0 stone.**
- [builder] Portrait width caps the plinth at ~412px, so the 37-hex map fills only ~55% of screen height; the rest is gallery floor (PBR gravel, no sky) → consider a taller map or a tighter plinth in a later phase. **Resolved (human): accepted.**
- [builder] first-tile.md forest regrowth is not built (cleared forest stays plain) and demolish takes a flat 3s → confirm or schedule for M3. **Resolved (human): flat 3s raze accepted; forest regrowth goes into M3.**
- [critic] M2 floor is flat ochre sand and the top band is empty → acceptable? **Resolved (human): sand is fine.**
- [builder] first-tile.md gives no regrowth time or condition detail; M3 regrows a cleared forest after 90s if the hex has no building and no villager standing on it → confirm or give a number. No mute control exists (UI home has no spot for one); sound is quiet synthesised WebAudio → decide whether a mute is wanted. **Resolved (human): regrowth 75s; add a mute: a small hand bell on the plinth NE corner, tap to muffle/ring, tap target ≥44px, state saved.**
- [Producer] M1e charter panels measure ~110px wide at 412px but only ~15px tall: the low camera foreshortens them flat on the rim, so they read small (widening clips the outer two off-screen). → tilt the three panels up toward the camera like the sloped stock-counter slab, keeping width and spacing. **Resolved (human): build now as an M1e fix.**
- [builder] P2 M2: the UI doc says "tap plinth, then stack"; there is no stack object to tap, so tapping a culture opens four cargo tags (grain, timber, stone, goods x10) beside its plinth and tapping a tag sends the cart. Cultures stand on freestanding plinths past a forecourt extension of the main plinth (plank bridges across the sand) so the phone frame can show them; the camera is ~17% further out and the map is correspondingly smaller. River pays whichever of grain/timber you hold less of. Waystation is one tappable pad on the forecourt (12 timber, 6 stone, 2 sheds, max 3 carts). Drift tracks already count shipped units but have no stages yet (M3). → confirm or redirect. **Resolved (human): approved as built.**
- [builder] P2 M3: orders of 5-15 can exceed one 10-unit cart, so an order fills cumulatively across carts of that cargo (progress shown as got/qty on the envoy's tag); the +50% bonus is paid with the cart that completes it. Price is a per-cargo multiplier per culture (-10% per cart sent, floor 40%, +10 points/min); the balance pan shows the lowest. Wood and stone tracks have 2 stages (25, 50); only food uses 100. Reform (60s re-carve) was already built in M1e; refinery pauses while carving, stock kept. → confirm or redirect. **Resolved (human): approved as built.**
- [builder] P3 M1: the fold seal sits on the plinth's front face, which is below the bottom of the phone frame at the default tilted camera, so its crack and glow only show in the opening crane shot (tap radius is 50px but nothing visible to tap). Pinch-out and mouse wheel past full zoom-out also fold, so the move still works. → confirm, or give the seal a second home on the top rim (e.g. beside the sundial). Also: `settlements[]` and `active` are not split out yet (state keeps one settlement at the top level plus `scale`, `region{tiles,roads,store}`, `active:0`); the split lands with M2 when a second settlement exists. Region store drums are M2. Region view tap on an empty tile only hops its sheet and says UNFOUNDED. **Resolved (human): second seal on the top rim (M1b); settlements[] and empty-tile tap wait for M2.**
- [builder] P3 M3: roads: tap an empty tile beside a road for a tablet with FOUND and ROAD (10 stone from the store); tap a built road for LIFT (full refund). Founding needs a tile next to a road; a settlement only sends goods and surplus to the store while its tile touches a road linked to home (spurs are drawn). Store stone only comes from settlement surplus (stock at cap), so roads are slow to afford early; consider a stone trickle or a lower cost. Adjacency is a flat +10% (not per neighbour): different charters = refinery rate, same charter = raw yield, shown as an ochre "+10%" strip. Re-seed: a lichen seal beside the fold seal inside a founded settlement, tap twice; it folds out, empties stock into the store and re-seeds from the home charter for 60s (tile is sheeted meanwhile). The centre-tile swap is hidden behind a limestone dust haze. Cultures are now one shared top-level state (save v10). → confirm or redirect. **Resolved (human): approved, plus a stone trickle: every road-linked settlement sends 1 stone from its own stock to the store every 10s (goes into M4). Flat adjacency and home-charter re-seed approved.**
- [builder] P3 M4: the stone trickle includes the home settlement (every road-linked settlement, home counts) and takes 1 stone from its own stock every 10s, independent of the 10s surplus sweep. The Waystation plaque now leans upright toward the camera (the flat one was hidden by the plinth rim). Region camera pitch is 62 (was 74) so the map fills more of portrait. Store drum labels show the count only (no /need) so the letters could grow. → confirm or redirect. **Resolved (human): approved as built.**
- [builder] P4b M1: SALT sits on its own plinth north of RIVER and HILLS on the forecourt (appears at arrival; tap the camp tile in the region to fold in and visit it). Trade pays the raw stock (grain, timber or stone) you hold least in the settlement's own stock (the region store has no grain). Salt drift is one track over all deliveries (25 / 50 / 100 units: salt pans, smokehouses, caravanserai); Garrison is refused for SALT, though its glyph still shows on the stance stone. Claims may fall on inner ring tiles next to the camp. The visit view is crowded by the neighbouring plinths. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P4b M2: caravans walk camp -> nearest road hex (cross-country, round home) -> home over linked roads, 3s per hex; a fight happens once, at the first road hex within 1 of a culture in Garrison stance (a culture on Trade/Teach/Spy/Patron lets them pass). Ties go to the garrison. Win: it walks back, +1 blueprint, the newest claim lifts. Lose: that hex is blocked 120s (a cart to a culture whose road runs through it waits; blocks on built roads only show) and the garrison dents 2 for 5 min. Unopposed: blocks the hex before home. Caravanserai (SALT stage 3) caravans never fight or block and pay 10 into whichever of timber/stone the store holds less. Spy on SALT shows the route as ochre dots and a NEXT plaque (strength, seconds). Visit-view spearmen are 60% larger with ochre shields. Save v15. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P4c M1: the 8s offer holds the fight (the caravan halts and the fight clock waits), so every Garrison fight now takes up to 8s longer even if you ignore the stone; the stone only shows in the region view. The board is 7 hexes on a slab that rises 3.4 units above the table (so dust sheets don't poke through) with a front apron holding the TURN tally and the MARCH stone. M1 has no clashes: mule trains step 1 road hex a turn (entry, centre, exit) and stop in front of a squad; a train reaching the exit is a loss, surviving 6 turns is a win (2 scrolls, claim lifts; loss = block + garrison dent as before). A garrison of 0 still gets one 1-strength squad. Squads cannot share a hex or step onto a train. A save mid-fight drops the command and the fight auto-resolves. Save v16. -> confirm or redirect. **Resolved (human): approved as built.**

- [builder] P5 M1: provisions come from the home settlement: grain first, then bread (counts 2, granary charter only); the 10 goods come from the region store, then the home refinery. One crate per leg (leg 1 common to leg 4 storied) arrives when the whole trip ends; a chart hex appears as each leg completes. The cart goes down a ramp off the gate (the table is 2.8 units tall). Charts sit on the sand just beyond the table, so only north-ish bearings show in the default region camera (others need a pan). Slab sub-lines are ~10-12px on a phone (the rim is narrow). Opening a crate already adds shards, dust and `done[]` (M2 adds the vitrine). Save v17. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P5 M2: mounds spawn after 8 min of play per settlement (only once folded) on a free rock hex, or a forest hex when no rock is free (trees hid the mound on forest); one mound at a time; the dig takes the nearest idle villager, costs 5 stone once (kept if you reassign), 30s, and the shard flies west to the vitrine. Shard odds: all 7 common and uncommon relics, weight 3 for the charter's theme (granary: garb and moss, timberwright: carts, mason: plinths). The vitrine stands on the gallery floor at x -9.3, off screen at the default camera; drag pans west (limit widened) and its sliver shows at the left edge, and nothing cues it yet, so consider a rim arrow or a first-shard hint. Tapping a silhouette buys a shard at once (3/6/12/24 dust); finished relics only say FINISHED (WEAR is M3). Save v18. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P6a M1: the plinth's front face is below the phone frame at the default camera, so besides the brass pulls on the drawer front (the plinth's own strata layers, flush with the face, carrying two brass handles) a brass STRATA pull sits on the top rim above the Hall II plaque (appears at Hall L2, breathes until the first hex is explored); tap it to slide the drawer out, tap it, a brass handle or the HOME arrow to slide it home. The under-map is at 0.8 hex scale inside a wood tray with a carved EXPLORED n OF 36 rim. Unexplored hexes are slate-dark rough stone with rubble; revealed hexes are cut lower (soil, rock, vein with ochre crystals, cavern deeper with stalagmites, seep as slate-blue water); chalk rings mark hexes you can tunnel. Tunnelling takes the nearest idle villager (else a worker, like digging), who walks to the Hall, rides the rope lift down, cuts the hex (8s total) and rides back; one tunnel at a time. Ring 1 is never seep, and a vein and a cavern always lie within 2 hexes. Lanterns and warm pools are instanced decals (no real lights). Seeded per settlement (home 7013, founded from tile coords); `below` lives in each settlement's own state (save v19); `lit[]` and a `dig{}` job. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P6a M2: mines and mushroom farms work on their own (1 ore per 5s, 1 grain per 6s; the Smith charter makes ore +25%) rather than needing a villager, because the under-map has no walking workers beyond the tunnel lift; they feed the settlement stock (storage cap applies, surplus sweeps to the store). Tap a lit vein or cavern for carved option plaques (build, or LIFT for a full refund). The SMITH panel (ANVIL) is a fourth relief panel on the rim, sealed ("A MINE") until the first mine stands; its refinery is a forge making TOOLS (3 ore, value 3). ORE has no stock drum yet (the slab has four): it shows on the drawer's front rim and as a fifth cargo stack (value 2) in visits once a mine exists; the region store counts ore in state but has no drum. Smith upgrades (bellows, lamps, rails) change numbers only (lamps halve tunnel time) and have no map prop. Metal drift (smithies 25, foundries 50) stands on the plinth's near arc. Save v20. -> confirm or redirect: a fifth stock drum and a store ore drum? **Resolved (human): approved; add a fifth ore drum to the stock slab and an ore drum to the region store in P6a M3.**
- [builder] P6b M1: the flood fires once when any settlement has 10 hexes explored below (state `sea`, save v21); the water is a shallow slate-blue film over the whole gallery floor (visible at every scale) that rises in 2.4s while the sand darkens. The 24 sea hexes are a ring of pale swell patches round the region table (the table is wider than the 19-hex region, so a lattice ring does not fit). Coastal = an outer tile with an open east or west edge and not RIVER/HILLS (8 tiles; the two centre tiles of the north and south rows stay inland because the rim there holds the yard and drums); each gets a stone causeway over the table margin and steps down to the water. A harbour (30 timber, 20 stone from the store, max 2) is built by tapping a founded coastal tile's quay, then the tablet; it adds a dressed quay (warehouse, crane, sign) and a ship. Ships only bob and make a short cosmetic sail every 2 min: the 25-unit, 30s cargo runs wait for the Isle folk (M2), as nothing is out there yet. Once flooded the region camera sits 1.6x further back (tiles ~65px) so the quays fit; east and west quays need a pan on a phone. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P6b M2: the Isle folk are a fourth culture (added at the flood, save v22) on two islands at sea hexes 6 and 18 (the south and north centres of the ring), tapped in the region view; there is no visit plinth, so everything sits on one carved tablet: PEARLS (5 buy a blueprint), five cargo buttons (ship up to 25 units from the REGION STORE, 30s out and 30s back, any idle harbour ship), four stances (Trade, Teach, Spy, Patron; Garrison refused like SALT; each a 60s Reform), drift line and the current order. Pearls pay a tenth of cart coin (25 timber at full price is 2 pearls; Teach pays none but earns scrolls as usual). Drift is one track over all deliveries like SALT (25 / 50 / 100: rope walks, pearl beds, lantern pier props on the isle). The store gains a GRAIN count (no drum) that only fisheries fill, so grain is shippable from there. Fishery: 20 timber from the store, on a free sea hex beside a harbour's mooring (ochre rings mark them), max 4, 1 grain per 6s into the store (cap 60), tap to LIFT for a full refund; costs, rates and the tablet size (~30 units wide so buttons are >=44px) are my numbers. The old cosmetic 2-minute sail is gone. Save v22. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P7a M2: the hall stands on the gallery floor 56 units east of the region; swipe left in the region (a flick, or any horizontal drag over 200px) to walk there, swipe right or tap the HOME arrow to return. A small carved HALL arrow sits on the region table's south-east rim by the survey plaque as a cue (it is tiny, the region's south band is crowded; the swipe is the main way). The ally WREN shows a live miniature of its settlement (hexes, trees, buildings, walkers, charter flag) on a plinth, a carved plaque with name, charter, Hall level and two regard tracks (THEIR REGARD = favour.player, YOUR REGARD = what you have received), and two hanging slate need tablets with chalk. A need is the scarcest of grain, timber, stone against 30/30/20; tapping WREN's tablet sends one gift cart (up to 10, 12s along a chalk road, one at a time, no player Waystation cart used), +1 their regard per 10 units. WREN gives to you in turn (every ~80-375s, 10 or 20 units from stock beyond a thrift reserve, only while you are below the comfortable level; sooner with regard and generosity), +1 your regard per 10 units received. Note-stones (3 slots, sink after 30s, tap to sink) report gifts and WREN's builds, ships, stances and so on. Members merge keeps favour and tallies on the main thread; the worker owns the member settlement and receives parcels with each tick. Save v24. -> confirm or redirect: where the region cue should live, and whether a gift should use a real Waystation cart. **Resolved (human): approved as built (gift stays a separate parcel; cue is being improved in P7b M1).**
- [builder] P6a M3: the slab now has five equal columns (GRAIN, TIMBER, STONE, goods, ORE; ORE reads SEALED until a mine is built; digits shrink a little so three-digit stocks fit). The region store has a fourth drum, ORE, so the four drums are narrower (spacing 3.9, drums at 0.88 scale) and bump when they gain. Underground sound is synthesised: drawer rumble and thud with a small overshoot settle, pick strikes on each swing, rope-lift creak, a reveal chord by hex kind, ore clink and mushroom pop. Each new unit of ore arcs from the drawer to the slab's ORE drum. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P9 M1: touch fixed at the root (canvas sized 100dvh/fixed, renderer and camera from the canvas's real rect, pointers mapped through getBoundingClientRect, visualViewport resize); playtest/touch.mjs and playtest/audit.mjs added. Text floor reached in the default view of settlement, visit, region, board, hall pages, drawer, vitrine, but needed wording cuts the designer may want back: sealed charter panels show names only (the A MINE / HALL II reason now lives in the tap toast); flavour plates dropped (SURVEY OF THE FIRST TILE/REGION, ROADS REMEMBER EVERY CART, blueprint footer hint, EXPEDITION YARD lintel is now YARD, hall tab is HALL only); hall plaque dropped its sent/received and others-regard lines; harbour/fishery tablets show costs only; labels renamed FARM, STORE, STAR GALLERY, GILDED TITLE, GRAND. Still under 16px: the zoomed-out sea view (yard dial, harbour tablet text 9-11px), transient floaters/toasts, region store labels (15px), and the Hall tab (14.7px). Proposal: fold these into the M2 art pass so the new models get text planes sized from the start, and let M4 guidance own the dropped hint text. **Resolved (human): text cuts and renames approved.**

- [builder] P9 M2 (art, partly built): real Quaternius CC0 models now dress the settlement. Built: Hall (I, wing at II, tower at III), farm, lumber camp, quarry, house, mill (turning sails), scaffolds, peg miniatures (granary, timberwright, mason, smith, clear, raze, upgrade), nature dressing on every hex (trees, grass, flowers, mushrooms, rocks; one merged mesh per hex with wind in the shader), the three culture villages (visit and region view), founded-tile hamlets, drift-stage buildings, hanging signboards for the culture labels (they swing when a culture is tapped), chimney smoke and dusk fireflies, and lit windows. Characters: every villager (settlement, region walkers, envoys, cart drivers, tunnel workers) is now a Quaternius Peasant (man or woman, four heads and hair styles) animated with Universal Animation Library clips (idle, walk, interact when working; walk speed follows the real movement), and tactical-board squads are Quaternius Rangers (friends and the caravan look alike, the halo tells them apart; tinting a skinned clone rendered black so it was dropped). Wave, cheer and carry-pose clips are packed but not wired: carrying still shows the small cargo block above the head. NOT built: the refinery builds, waystation, carts, cargo stacks, balance, candle, sea, under-map, hall-page and board scenery (still code-built), birds, banner flutter, and building-label signboards (only culture labels). Guesses: the kit has no signboard, so the board is a kit plank with painted text hung by short ropes and leaned toward the camera so the text keeps its size; banners and the Hall pennant are still the old flag. Budget: characters are 15k (peasant with head) and 26k (ranger) triangles each, which is heavy on the board (9 men) and a decimation pass is wanted; models are 8-13k triangles a building (the kit's props are heavy), a scene is 300-500k triangles, and draw calls are still above 150 (about 400-600 per frame with the shadow pass, down from 737; each building is 7-12 draws because the kit has 9 separate trim textures). A later pass could build a texture atlas with a custom tiling shader, or an LOD for far buildings. -> proposal: accept for M2, then M2b does the refinery/waystation/cart/board-scenery re-skin, wires the wave/cheer/carry clips, and the draw-call and triangle passes. **Resolved (human): M2b approved with the closer camera.**

## Playtest Log  (owner: critic, newest first, ≤80 words each)
- 2026-12-20 (Full Roadmap P1–P7d): Fid 4, UI 4, Dist 5, Feel 3, Hook 4, Phone 3. All dev scripts ran clean with no console errors. Grand Hall, friend rail, board and isle read as carved world UI. Title frame is mostly sand and WAYSTATION crowds RIVER. Board and SET OUT clip at the right. Idle motion is low (phone 2.6% mid, 4.6% region; desktop mid 1.2%). Isle panel and friend banners read as overlays.
- 2026-12-19 (P4a M2): Fid 4, UI 4, Dist 4, Feel 3, Hook 3, Phone 3. Stance stone, plaque,
  drums and BLUEPRINTS stone sit in the world; Patron, Spy and Teach reachable. Foresight card
  is a dark slate overlay clipped at the top. Stances still hard to tell apart. Little visible
  tap response; motion 2.7% mid, 4.7% region. Frame 1 mostly sand and "silos" (the sheeted
  plinths), WAYSTATION clipped right; PRICE/TIMBER cramped at the visit edges.
- 2026-12-19 (P4a M1b): Fid 4, UI 4, Dist 4, Feel 3, Hook 3, Phone 3. Plaques, stance stone
  and cargo tags read inlaid; stone changes glyph on a stance change. Stance choice and perk hard
  to read: glyphs small, nothing says what Trade or Patron does. Visit view crowded: stone under
  PRICE and TIMBER, WAYSTATION over the road; frame 1 WAYSTATION covers RIVER. Idle motion small
  (2.5% mid, 3.9% region).
- 2026-12-19 (P4a M1): Fid 4, UI 4, Dist 4, Feel 3, Hook 3, Phone 3. Supply, carts, prices and
  region read; toast and stack lift show; region motion 4.4%, settlement 2.5%. The stance
  choice, the point of this milestone, does not read: no stance stone or Reform seen (Producer:
  the stone is there, a ~60px drum above RIVER, unreadable). WAYSTATION card large, crowds RIVER
  and cargo tags; PRICE tiny. Region sand bands and near-empty drums.
- 2026-12-19 (P3 M4b, region camera at 80° then): Fid 4, UI 4, Dist 4, Feel 3, Hook 4, Phone 3.
  Region reads as a survey map; supply, roads, charter marks and fold show. Stone-trickle pulse
  shows on the hills road; region motion 4.2%. Visit tap only a small toast. WAYSTATION clipped
  at the right in frame 1 and overlaps RIVER in the visit view; WAYSTATION/PRICE tags read as
  cards. ~80px empty sand above/below the region; store drums read empty.
- 2026-12-19 (P3 M4): Fid 4, UI 4, Dist 4, Feel 3, Hook 3, Phone 3. Region plaques, store
  drums and labels carved and readable; roads, charter marks and store counts read. Founding
  frame shows carts and walkers; region motion 3.7% of pixels; stone trickle not visible.
  Region still has empty plinth above and below. Settlement view: RIVER/HILLS plaques clipped
  by WAYSTATION, grain counter cut off. Visit: WAYSTATION card clipped right, PRICE overlaps cart.
- 2026-12-19 (P3 M3): Fid 4, UI 4, Dist 4, Feel 3, Hook 4, Phone 3. Fold, roads and
  charter-seeded tiles show supply at region scale; road/found tablets in-world. Region frames
  look static; founding response not visible in stills. Region ~65% of height with sand bands;
  RIVER/HILLS plaques small; three store drums read unlabelled. Visit toast crowds HOME and
  cargo tags; WAYSTATION, BELL and cost text still small.
- 2026-12-19 (P3 M2): Fid 4, UI 4, Dist 4, Feel 3, Hook 4, Phone 3. Store drums in the rim
  sockets; founded tiles show a charter mark and a small settlement, so export identity reads
  at region scale. Roads thin. No idle motion in stills; founding shows no visible response.
  Region ~65% of height, tiles ~80px; RIVER/HILLS labels cut off by tiles. Toast and GRANARY
  plaque read flat; BELL, cost text and WAYSTATION tiny in the settlement view.
- 2026-12-19 (P3 M1b): Fid 4, UI 4, Dist 4, Feel 3, Hook 4, Phone 3. Second fold seal shows
  on the top rim by the sundial; region shows roads and the home tile; dust-sheeted domes a
  strong look. No motion visible in stills; region static. Region fills ~60% of height with
  empty bands, tiles ~80px; three empty round pads unexplained. Supply/export identity not
  shown at region scale. Toast and cargo tags still read as flat cards.
- 2026-12-19 (P3 M1): Fid 4, UI 4, Dist 4, Feel 3, Hook 4, Phone 3. Fold reads as a real
  pull-out; 19-hex region, carved banner and roads from routes show; dust-sheeted domes a
  strong look. Fold seal not visible in any phone frame. Region has no idle motion, fills
  ~60% of height, tiles not tap-sized; supply/export identity not shown at region scale.
  Frame 1 opens on sand with silos; visit cargo tags clipped, HOME crowds BAKE-OVEN.
- 2026-12-19 (P2 M6b): Fid 4, UI 4, Dist 4, Feel 3, Hook 4, Phone 3. Drums, tags and toast now
  read inlaid; opening and visit camera ease; carts, balance, order tag and candle show
  supply. Visit view overcrowded: big carts and villagers cover the TIMBER/BREAD tags, a cart
  sits over the Waystation, the toast covers the stacks, PRICE cramped. Frame 1 opens low and
  tilted on RIVER; grain silos fill the sky, map not yet visible.
- 2026-12-19 (P2 M6): Fid 4, UI 4, Dist 4, Feel 3, Hook 4, Phone 3. Opening now starts at
  RIVER; crane shot a good start. Visit view shows prices, order tag, balance and carts, but
  envoy, candle and balance crowd, PRICE label overlaps. Tap response is a translucent toast
  over the TIMBER 0/10 header; frames 4-5 hold still. Cargo tags, toast, title banner and
  LEDGER/BELL/REST read as flat cards; BELL/REST small.
- 2026-12-19 (P2 M4b): Fid 4, UI 4, Dist 4, Feel 3, Hook 3, Phone 3. Opening frame shows the
  counters whole but is half empty sand; title banner plain. TIMBER/GOODS 0/10 tags readable.
  Carts on chalk lines and refinery smoke show supply. Envoy, candle, balance and drift stages
  still too small; RIVER/HILLS labels cropped by plinths. BELL/REST tiny, carved labels faintly
  stuck-on. Tap gives only a small READY tag.
- 2026-12-19 (P2 M4, re-run with mid-game save): Fid 4, UI 4, Dist 4, Feel 3, Hook 3, Phone 3.
  Carts, chalk routes, culture plinths and refinery now visible; carts move between frames.
  Envoy tag, candle, price balance and drift stages not readable; cargo tags only "0/10 TI".
  No visible tap response. Frame 1 crops the drums; RIVER/HILLS labels tiny, overlap plinths;
  BELL collides with SURVEY banner. LEDGER blank; LEDGER/BELL/REST plain text.
- 2026-12-18 (P2 M4): Fid 4, UI 4, Dist 4, Feel 3, Hook 2, Phone 4. Tighter opening with
  carved title. Hall plaque recessed but low-contrast; LEDGER/REST/BELL still plain text,
  ledger a blank rectangle. Frames 2-3 near-identical, no tap response. No cart, envoy,
  candle, balance or drift in stills; SEALED drum empty; refinery tiny at left edge. SEALED
  drum cropped in frame 1; RIVER/HILLS labels ~10px, overlapping plinths.
- 2026-12-18 (P2 M3): Fid 4, UI 4, Dist 4, Feel 3, Hook 2, Phone 4. SHEAF/LOG/BLOCK panels
  readable, but no cart, envoy order, price balance or drift shows in stills. RIVER/HILLS
  plinths ~70px, labels ~10px; refinery small, tag unreadable; SEALED drum empty. Frames 2-3
  near-identical: no wind, carried items or tap response. Hall cost plaque and LEDGER/REST/BELL
  read stuck-on. Opening frame half sand/sky.
- 2026-12-18 (P2 M1e): Fid 4, UI 4, Dist 4, Feel 3, Hook 2, Phone 4. Hall II panels now
  readable but all three identical, so still no export choice. Refinery is a tiny edge hex;
  1.5x-Hall chimney not visible; no supply/export shown, 4th SEALED drum empty. No wind or
  tap response. LEDGER/REST/BELL plain text. Opening frame half sand/sky, 12px cost text,
  bare strip below panels.
- 2026-12-18 (P2 M1d): Fid 4, UI 4, Dist 4, Feel 3, Hook 2, Phone 4. Hall label off the
  roof, cost text larger but still small. Charter and refinery still unreadable as distinct
  objects (4th round); only sign of P2 is the pegged ring. No export choice, no visible supply.
  LEDGER/REST/BELL still plain text. Slight villager shift; no wind or tap response visible.
  Opening shot still mostly sand, dead band below counters.
- 2026-12-18 (P2 M1c): Fid 4, UI 4, Dist 4, Feel 3, Hook 2, Phone 4. Frame 1 now shows
  counters; map ~55% of screen. Opening shot mostly empty sand; frames 2–3 near-identical,
  no tap response. Charter pegs ring the Hall, but charter and refinery still unreadable;
  no export choice. Hall label still on roof; LEDGER/REST/BELL plain text, not carved.
  Cost text "30t 20s 20g" tiny.
- 2026-12-18 (P2 M1b): Fid 4, UI 4, Dist 4, Feel 3, Hook 2, Phone 3. Look & UI matched;
  no banned defaults. Villagers now move between frames, but no tap response or idle
  motion. Stone ring may be charter pegs; refinery pallet and export choice still
  unreadable. Hall label on roof; BELL/REST plaques sticker-like; ledger label tiny.
  Map ~45% of screen. Frame 1 crops counters.
- 2026-12-18 (P2 M1): Fid 4, UI 4, Dist 4, Feel 3, Hook 2, Phone 3. Plinth, counters,
  sundial, bell, ledger match Look & UI; no banned defaults. Charter pegs and refinery
  pallet not visible, so no supply decision on screen; no tap response. Hall label
  covers Hall; ledger buttons <44px; BELL/REST labels oversized, sticker-like. Map
  ~40% of screen.
- 2026-12-18 (M3): Fid 4, UI 4, Dist 4, Feel 3, Hook 2, Phone 3. Plinth, hexes,
  palette, fonts match Look & UI; no banned defaults. "Hall II" label overlaps Hall;
  map small, much sand. Ledger buttons tiny, read as overlay; sundial ~45px. No idle
  motion, villager movement or tap response in frames; crane-up shot mostly sand/sky.
  No supply/export decision yet. Fixes: visible life + tap feedback, ledger ≥44px,
  move Hall label; human: close P1? (Hook arrives with P2 Export).
- 2026-12-18 (M2): Fid 4, UI 4, Dist 4, Feel 3, Hook 2, Phone 3. Carved plinth,
  sundial, ledger and fonts match Look & UI; no banned defaults. Strata thin; flat
  sand floor, empty sky band. No idle motion or tap response in frames. Map fills
  ~40% of portrait; labels <14px, sundial/book ~40px. Fixes: bigger map framing,
  44px+ labels and targets; M3 needs visible gather/build feedback and idle life.
- 2026-12-18 (M1): Fid 3, UI 4, Dist 4, Feel 3, Hook 2, Phone 2. Warm palette and
  plinth-carved counters work; no banned defaults. Plinth thin, no strata/bevels;
  serif fallback font. Counters ~20px, labels clipped. ~300px empty sky, plinth cut
  off at bottom. No visible gather/build response. Fixes: 44px+ legible counters;
  frame map to fill portrait; strata, bevels, PBR (M2) and visible action feedback.
- 
- [builder] P3 M2: founding needs no road yet (roads arrive in M3) and every settlement counts as store-linked; inactive settlements keep their own culture copy (the live one is carried with you) → confirm, or share one culture state in M3. Folding out of a founded tile swaps the centre tile back to home with a visible pop; a dissolve could be added in M4. **Resolved (human): in M3 founding and store links need roads, one shared culture state, and a dissolve for the centre-tile swap.**
- [builder] P4a M2: "builds 2x faster" (scaffolds) has nothing to speed up because buildings are instant, so it halves forest-clearing and razing time instead. Twin ovens adds a second oven chimney and paving lifts road level to 2; the other upgrades change numbers only (no new map prop). Spy steals the culture it is delivering to, every 5th Spy cart overall; the Surveyor, water mill (+1 cart) and terraces (+10%) are live. -> confirm, or name a better target for scaffolds and more map changes. **Resolved (human): approved as built.**
- [builder] P4c M2: clashes resolve at the end of each MARCH, after the trains step, for every adjacent squad/train pair from a snapshot of strengths (+1 brace, +1 standing on rock); each pair costs the loser 1 (ties both), so a unit touching two enemies can lose 2 in a turn. A train that reaches the exit but is routed in that same clash does not count as a loss. Clashes show on a carved plaque over the pair (loser struck through); routed units walk off the slab edge. AUTO plays the rest from current strengths: free squads step toward the nearest train and brace every turn. The MARCH and turn tally stones were narrowed to fit the AUTO stone on the apron. Mid-fight saves were already dropped on load, so the fight auto-resolves as before. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P5 M3: the 8 look slots are plinth (basalt/marble tint the plinth cap), garb (villager clothes), cart (3 carts; ancient adds a sun-disc post), hexes (moss greens rock and plain tops), drum (jade counters), lamps (lantern dusk: lamps glow by day with halos), title (gilded EXPEDITION), gallery (night sky: darker sand with stars, grey-slate far fog). Looks start unworn; tap a finished relic, then the WEAR plaque on the vitrine ledge (TAKE OFF if already worn). Colours ease, the slot flashes warm. The VITRINE arrow tablet sits on the west rim near the rack and glows until the vitrine is opened after a shard lands; tapping it opens (glides to) the vitrine. No state version bump (worn existed; added relics.seen). -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P7a M1: one member (WREN, timberwright, seed 7101) is created with every new or migrated save (v23, `syndicate{members,works,needs}`); there is no on-screen sign of it until M2. Its settlement is a full `step()` state run in a module Web Worker (inline fallback), advancing in fixed 0.25s steps only while you play and not paused, results handed back about once a second (1 Hz off screen; `setOnScreen` is ready for M2). The hand scores assign, build, upgrade (Hall, charter, fold, blueprints), ship, stance, found/road and expeditions by thrift, boldness, generosity and focus, acts every 4-12s and rests 20-60s now and then. A headless hour of play reached Hall III, a fold and 89 trips, and is identical whatever the tick size. It only manages its home tile (founded tiles tick on their own, no villager hand); the save grows ~30KB per member. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P7b M1: four members (WREN, ASH, BRAM, IVY; save v25, older saves gain the three new ones and the three works). The hall shows ONE member's live miniature at a time: four carved name tabs on the dais front pick whose plinth, plaque and need tablets you see (the spec's row of four live miniatures did not fit a ~9-unit portrait view); a WORKS stone beside them (or any left swipe inside the hall) slides the camera to the Works page, where Span, Lighthouse and Observatory each stand on a stone band with a carved progress panel (4 stages, cargo bars, last giver). Stage cost = base x1.5 per stage: Span 60 timber/40 stone/20 tools, Lighthouse 40/70/20, Observatory 40/50/30 (the last two are my guesses; tools = the refinery's goods). Tap a band to give up to 10 of the first needed cargo you hold; members hand stock beyond a thrift reserve to a work every 50-90s (a simulated hour finished the Span and got the other two to stages III and I). Scaffolding rises with progress and the finished part stands. Perks and relics are M2, so finished works only light their lamp. The region cue is now a tall carved HALL slab with marching chevrons in the free east strip of the south band (the camera is near top-down, so a standing banner foreshortened to nothing, and the strip is only ~40px wide); the hall opens only from a drag that begins in the right 20% of the screen and goes sideways 110px+ (no time limit), or from the slab; every other drag pans. In the hall, swipe left/right moves between pages and right on the members page returns. Note-stones are now three wide stacked slabs (6.4 x 1.3) with larger lettering, and the toast is bigger and rises from the sand behind the beam. -> confirm or redirect: one member shown at a time, and the guessed Lighthouse/Observatory costs. **Resolved (human): approved as built.**
- [builder] P7b M2: a finished work gives its perk to you and to every member (Span: carts and gift carts 20% faster; Lighthouse: ships carry 35, expeditions up to 5 legs with a fifth provision sack in the yard; Observatory: Spy foresight shows a third order, LATER) and one relic look to you: span = ANCIENT CART, lighthouse = LANTERN DUSK, observatory = NIGHT-SKY GALLERY (my mapping onto the existing 12; dust if already owned). "Every member gets its relic" is read as you only, since members have no vitrine; the Observatory's "hints at space" is only the third order for now. Favour: each member keeps a regard for every other member (`favour[id]`); a member's gift now goes to whoever it holds in the highest regard among those running low (you get a +1 edge), so it can help another member (note-stone "WREN SENT 10 TIMBER TO ASH"); the receiver's regard for the giver rises by n/10 and the giver's for the receiver by n/40; any work gift raises others' regard for the giver by n/20 and your gifts to a work raise every member's regard for you. Regard for the other members shows as a line on the plaque. Save v26. -> confirm or redirect. **Resolved (human): approved as built.**
- [builder] P7c M1: two rival syndicates, KILN (OTTO, LARK, FERN) and TIDE (SABLE, MOSS, PIKE), are three full member settlements each in a second worker that always ticks at 1 Hz (`exhibition{season,t,rivals[],ranks[]}`, save v27); each has its own three Great Works fed only by its own members, they give you and take nothing. Their shipments cut your culture prices 1.5% a cart (0.05 pinned prices to the floor; a simulated hour gives ~300 carts each), and the tablet counts them. Rival halls are a third hall page east of the Works page (a RIVALS stone beside MEMBERS, a WORKS stone back, or swipe): two stone arches with madder (KILN) and verdigris (TIDE) banners, which are two new colours outside the five-colour palette, each framing a floor with the three works in miniature rising stage by stage. A carved tablet in front shows stages and price cuts; Spy needs any culture on the Spy stance (nothing else costs) and for 90s reveals each work's next stage with what it still lacks and each member's scarcest stock. Season, scoring, ranks and rewards are M2. Step now shares the member settlements by reference instead of cloning them every frame. -> confirm or redirect: the banner colours, the 1.5% cut, and Spy needing a Spy stance. **Resolved (human): approved as built.**
- [builder] P7c M2: seasons run 60 min of play (`exhibition.t`, save v28) and end with a brass bell, a camera crane and the rank chiselled on the Grand Hall tablet (a fifth page: swipe past TIDE, or the GRAND HALL stone). Scoring deviates from the spec in two ways, both to keep seasons replayable and rivals scoreable: (1) stages and cargo types count only what was built or given THIS season (works persist, so a lifetime total would freeze the ranks), culture favour is the current sum of all drift stages; (2) rivals have no culture favour, so they score 1 point per 30 carts they sent this season. Ties favour you. Rewards: dust 12/6/3 for 1st/2nd/3rd, plus a shard of JADE DRUM INLAY (1st) or MARBLE PLINTH (2nd); an owned look turns the shard to dust. The rivals page is now two pages (KILN, TIDE) with the camera at a steeper pitch, and rival tablet text is 52px+ on canvas (about 18px on a phone), wrapping at the dots instead of shrinking. -> confirm or redirect: the per-season scoring, the rival favour stand-in, and the two look rewards. **Resolved (human): approved as built.**
- [builder] P7d M1: an ally with regard for you of 1+ lends one squad to a board fight (at most 2 allies, highest regard first), strength 1 + 1 per 4 regard (max 3), so a fresh save lends nothing until gifts raise regard. Lent squads carry the ally's name on a lichen pip-stone and halo, stand on a free non-road hex (rock first), and act for themselves at MARCH, after you and before the mule trains step (bold allies close in, careful ones favour rock, all brace). They cannot be selected. Afterwards each lender's regard for you rises 1 on a win, 0.25 on a loss; the result plaque names them. Lent squads are not taken from the ally's settlement (it is never touched). No save bump (a mid-fight save is dropped anyway). -> confirm or redirect: the regard threshold and strengths, and whether lending should cost the ally something. **Resolved (human): approved as built; lending stays free for allies.**
- [builder] P9 M2b: re-skin finished (waystation, carts, cargo, refinery, balance/candle stand, sea, under-map, hall works, board scenery, birds, banner flutter, signboards, wave/cheer/carry clips, even drums, closer camera CLOSE .85 pitch 63, green ally vs cream/gold foe rangers). Draw calls / triangles (before → after, phone): visit 597/713k → ~210/530k; settlement 859/952k → ~265-320/560k; region 717/888k → ~290-315/640k; board 990/1256k → ~350-380/860-910k; sea 1082/1132k → ~510/1315k; harbour ~570/1380k; under 506/690k → ~260. Auto static-merge (src/merge.js) + char LOD + one kit material. **Resolved (human): approved as built.**
- [builder] P9 M2b: ≤150 draw calls NOT reached (settlement ~265-320, board ~350, sea ~500+); sea and board still cost 1.3M/0.9M tris (kit trees, stone ruins, sea tiles) → proposal: instance the sea hexes and decimate kit trees/ruins harder, or relax the budget to ≤350 calls on phone. **Resolved (human): budget raised to ≤350 draw calls on phone.**
- [builder] P9 M2b: the Quaternius pack has no wave/cheer/carry clips → substitutes used (Idle_Talking_Loop = wave, Dance_Loop = cheer, PickUp_Table + Walk_Formal_Loop = carry); the bird is approximated from kit pieces; the kit wagon is fixed-colour so the drift tint on carts is gone; Hall III wing/tower composition is cluttered → proposal: re-pose those pieces; ally/foe rangers are only emissive-tinted (base ranger sheet is dark brown), unverified on a fresh board screenshot. **Resolved (human): substitute animations approved.**
- [builder] P9 M3: every sound event now plays CC0 recordings (84 mono OGG files, 1.3 MB, fetched after first paint, decoded on the first touch; the synth voices remain as fallback per event while samples load or if one fails). Substitutions and gaps, none heard by a human yet: no church or hand-bell recording was found, so bells come from "Bell dings/chimes" and are pitched down for the dusk, horn and flood notes; there is no horn recording, so the horn and salt camp are a low bell plus cloth; "sail", "dust" and "regrow" use cloth rustling, crowd murmur is the shouting ambience low-passed to 900 Hz (may still read as a hiss, tune BEDS.crowd in sound.js), footsteps are one sand/stone set. Ambient beds: birds + wind on land (birds hush at dusk), surf in the sea region, drips underground, a faint murmur in the region view. Mute still silences everything and is saved. Safari lacks OGG so it falls back to synth. -> listen on the phone and redirect levels (BEDS and per-recipe gains in src/sound.js).
