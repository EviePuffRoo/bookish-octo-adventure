# Live From Station 7
Status: building M4

## Concept  (owner: /pitch, ≤120 words)
- Hook (one sentence a friend would repeat): You're a botanist sledging across the Arctic on live TV, and every plant you grab makes you worse at staying upright.
- Core verb: balance
- Twist: every specimen collected adds lopsided weight plus its species' affliction (lichen pulls left, moss frosts the screen edge, seed pods slow braking).
- Player feeling we're after (3 words): greedy, wobbling, triumphant
- Drawn constraints: antique botanical illustration plate / TV broadcast lower-third + station bug / balance / everything you collect makes you worse at something / Arctic research station
- Extra loops: producer requests, forecast route.

## Rules  (owner: /pitch, ≤150 words)
- Goal / fail state / what changes over a run: Each run is one ~3-min broadcast segment. Sledge out, collect specimens, return to the station before the slot ends. Tipping over cuts to "technical difficulties": keep one specimen plus sympathy ratings. Ratings become funding for gear (outriggers, goggles, runners). Completing a herbarium family page permanently weakens that family's affliction. Producer requests (an icon in the station bug, e.g. "something red") pay bonus ratings. Before each run, pick a route from the weather-bug forecast (risk vs reward). Season progression: zones open outward (moraine → sea ice → nunatak → polar night); segments shorten as daylight fades. Final goal: a live shot of the Arctic poppy in polar night.
- Controls: ←/→ lean to counter tilt, and leaning also steers between lanes (human, 2026-12-16); Space brake. Collect by sledging over a specimen. Forecast route picked with mouse or arrow keys plus Enter.

## Look & UI  (owner: /style)
- **Medium: a hand-coloured copperplate botanical plate that is also the live TV picture (Three.js WebGL, 16:10, scales to fit; changed from Canvas 2D by the human, 2026-12-16). The engraving, hatching and washes below are still the look: make them in Three.js (e.g. hatching shaders or line geometry), never smooth-shaded 3D.**
  - Paper: cold rag white, faint vertical chain lines every 26px (ink 5% alpha), 14 pale foxing spots, all cached offscreen. A platemark (a pressed rectangle inset 18px, 1px ink line plus a 1px paper-white highlight offset by 1px) frames the picture: the plate edge is the TV edge.
  - Engraving: every tone is parallel hatching, never a fill. Snow is mostly bare paper with sparse lines that follow the slope. Ice and sky get closer lines (darker = tighter, 2–6px). Every line swells and tapers (width 0.5→1.6→0.5px along its length) and has ±0.4px jitter. Shadows are cross-hatched at 45° over the base hatch.
  - Hand-colouring: only specimens, the sledge, the sun and the broadcast lamp get a watercolour wash. The wash is a blotchy noise-edged fill at 55% alpha, misregistered 2px from the linework, with a 2px darker pooled edge (same hue, 80% alpha).
- **Palette (mood: an 1850s hand-tinted Arctic flora plate):**
  - `#F1EFE8` cold rag paper: snow, paper, highlights
  - `#2A2420` sepia engraver's ink: all lines, all text
  - `#557287` Prussian wash: sea ice, sky, frost
  - `#717F3B` sap green: moss, lichen, saxifrage leaves, ratings going up
  - `#D49A22` gamboge: Arctic poppy, the sun, the ON AIR lamp, producer requests
- **Fonts (Google Fonts, fallback `serif` only, min 16px at 1×):**
  - *Old Standard TT* (roman, italic, small caps): captions, Latin names and numerals. It is a revival of the modern-face type used in 19th-c. scientific folios, so plate captions read as real ones.
  - *Pinyon Script*: the engraver's copperplate hand, used only for titles and the producer's notes. It is the script lettered at the foot of old plates.
- **UI home (all inside the platemark, as parts of the plate):**
  - Station bug, top-right: an engraved oval cartouche reading "Pl. VII", which is both the plate number and the station ident. Inside it sit the gamboge ON AIR lamp (it pulses 0.9→1.0 every 2s), the forecast glyph, and the producer request: a tiny tinted specimen with "wanted" in Pinyon. The cartouche breathes at a 3s scale of 0.98→1.0.
  - Lower-third, bottom: an engraved scroll ribbon (the plate's caption ribbon). On the left is the name super, swapped on each collect for a caption such as "Fig. 3. *Saxifraga oppositifolia*". On the right are ratings, "Viewers 41 200", whose digits roll like odometer drums (ease-out, 40ms stagger).
  - Timer: the sun, a gamboge-washed engraved disc with ruled rays, arcs low across the sky. As it sinks, the sky hatching tightens and the plate darkens. At 20s left, the ribbon's far end curls to show "Back to the studio" in Pinyon.
  - Balance (health): a plumb-bob hangs from the sledge's mast in front of an engraved arc scale. Its last 15° on each side is cross-hatched solid. The horizon and platemark counter-tilt 30% of the sledge's tilt (the cameraman fighting it). Specimens visibly pile on the sledge's left or right rail, so the lopsided load can be seen.
  - Afflictions show on the plate: moss grows engraved frost-ferns inward from the platemark, lichen shows as a sap-green crust creeping along the left rail, and seed pods rattle loose on the runners.
- **Title / pause / end:**
  - Title: the opening plate. "LIVE FROM STATION 7" sits in small caps at the top margin, "A Botanical Broadcast" in Pinyon below, and the sledge is parked by the hut. An engraved floor-manager's hand reaches in from the platemark corner and counts down 3-2-1 on its fingers, then points. The first lean rocks the sledge free. There is no prompt text.
  - Pause (Esc or window blur): the plate is turned like a folio leaf (page-curl, 600ms) to a "Please Stand By" test card. Its centre is engraved concentric rings around a pressed poppy.
  - Tip-over: the picture freezes, slips vertically three times (each smaller and slower), then turns to the test card, now captioned "Technical Difficulties" in Pinyon. The kept specimen is pressed at its centre, and sympathy viewers roll up in the ribbon.
  - Return: the plate becomes a herbarium sheet. Each specimen settles into place as "Fig. n" with its caption writing itself. Gear and route choice happen on a two-page folio spread: the herbarium on the left, and the engraved forecast map with inked route lines on the right.
- **Feel:** The sledge rides a spring-damper, and the mast and plumb-bob lag it with follow-through (2-cycle settle). Leaning has a 60ms wind-up dip. Brake squashes the sledge 4% and kicks up hatched snow spray (engraved curls, never dots). Easing everywhere; nothing moves linearly.
- **Signature moment: "pressed live."** On a collect, the plant is plucked with a 1-frame stretch and arcs up toward the ribbon. In flight it turns from a tinted living plant to a flat engraving: its wash drains away as hatching draws along its outline. It lands in the ribbon with a squash (1.15→0.95→1), and its Latin caption writes itself in. At that moment, its weight thumps onto one sledge rail, and the whole plate lurches with the sledge.
- **Sound mood:** wind hiss, runner scrape pitched to speed, a muffled studio brass sting on collect, a 1kHz line-up tone for technical difficulties, and distant applause on return.
- **Approved exceptions:** (human, 2026-12-16) Three.js instead of vanilla Canvas, loaded from a CDN via an import map, with still no build step. Banned-default check: no particles (spray is engraved curls), no vignette (darkening is hatching), no modals (test card and folio), no hearts or Score text.

## Milestones  (owner: Producer, human approves)
- [x] M1 core verb playable: sledge on a spring-damper with lean/steer/brake, plumb-bob balance and tip-over; specimens add lopsided weight plus their affliction; placeholder art already engraved hatching on rag paper
- [x] M1b fixes (human, 2026-12-16): (1) redraw the sledge rear-on (camera behind it, looking down the track) so lean tips it left/right and specimens pile on visible left/right rails, per the view Change Request; (2) mobile controls per the mobile Change Request
- [x] M1r rebuild in Three.js (human, 2026-12-16): replace the Canvas 2D code with Three.js and rebuild M1 + M1b scope: camera rides behind the rear-on sledge, the track runs into the distance with specimens coming from the horizon, ↑/↓ steer between lanes; spring-damper lean/brake, plumb-bob, tip-over, lopsided weight and afflictions; mobile tilt controls; engraved hatching on rag paper kept
- [x] M1s lean steers lanes (human, 2026-12-16): leaning (keys or phone tilt) drifts the sledge across lanes, so the balance input is also the steering; remove ↑/↓ and swipe steering; keep the platemark fixed
- [x] M1t balance tuning + cues (human, 2026-12-16): (1) tune so a new player reaches the first specimens: the sledge tips more slowly and lean can recover anywhere short of the cross-hatched danger zone; calm wind and bumps for the opening stretch; first specimen sooner; lane drift adds no torque of its own; phone tilt needs a bigger, smoother movement for full lean; keep tilt as the phone control, edge zones as fallback. (2) every force that tips the sledge is readable before or as it hits: gusts show as engraved wind streaks and spindrift curls sweeping across from the side they push, plus a pennant on the mast streaming with them; bumps (sastrugi) are clearly engraved ridges seen coming, with a jolt; a basic sound cue for each (wind hiss swelling with gusts, a thud on bumps)
- [x] M1u wind streaks visible (human, 2026-12-16): gust streaks and spindrift curls must read at a glance at 1× on desktop and phone: bolder, longer engraved strokes sweeping across the snow and sky in the push direction, swelling with the gust, still ink linework (no particles, no fills)
- [x] M2 UI home: Pl. VII station bug, caption ribbon with odometer ratings, sun timer; title, pause, tip-over and return as in-world plate moments; plus playtest fix (human, 2026-12-16): the feel trace (shot.mjs / 5-feel-trace.json) records real needle data, and the lean, dip and release spring visibly read in the screenshot strip
- [x] M3 juice, sound, polish: the "pressed live" signature moment, feel (spring follow-through, wind-up, brake squash, snow curls), sound; plus playtest fixes (human, 2026-12-16): (1) the wind-up dip registers in the feel trace and the strip, with a visible 2-cycle plumb-bob settle; (2) odometer digits roll cleanly, never stuck mid-digit; (3) a gentler tip-over for new players: slower fall past the danger zone, with a beat of warning before Technical Difficulties
- [x] M4 meta loops: ratings → gear, herbarium family pages weaken afflictions, producer requests, forecast route choice, zone/season progression

## Change Requests  (anyone appends; only the human resolves)
- 2026-12-16 view: draw the sledge rear-on, not side-on, so ←/→ lean reads as a sideways tip. RESOLVED (human): rear-on → M1b.
- 2026-12-16 mobile: phones need controls. Tilt the phone to lean (device orientation; one tap to grant motion permission on iOS, touch zones as fallback), swipe up/down to steer, hold a thumb anywhere to brake. No floating on-screen buttons. RESOLVED (human): tilt → M1b.

- [builder] M1b: sledge is now rear-on but the world still scrolls sideways past it, so travel direction reads oddly → proposal: have the track run toward the camera (specimens grow from the horizon, ←/→ also slides across lanes) in a later milestone. RESOLVED (human): approved, track runs into the distance → M1r.
- [builder] M1b: tilt axis in landscape phones is untested on real hardware (beta used, auto-zeroed at first reading) → proposal: human tests on a phone and report sign or feel.
- [builder] M1r: ↑/↓ now slide the sledge between lanes (↑ left, ↓ right, swipe up/down likewise), which duplicates what leaning suggests → proposal: human confirms the mapping or swaps it.
- [builder] M1r: the platemark stays fixed while only the picture counter-tilts 30% (scissored 3D view inside a static frame) → proposal: accept, or rotate the frame in M3 with a render-to-texture pass. RESOLVED (human, 2026-12-16): static frame accepted.
- [builder] M1t: GAME.md says wind streaks sweep "from the side they push"; I made them sweep in the direction of the push (a gust pushing right blows left to right, pennant streams right), which is the physical reading → proposal: confirm, or flip if you meant they enter from the pushed edge. RESOLVED (human, 2026-12-16): direction is right; make the streaks more visible → M1u.
- [builder] M2: the page-curl turns the leaf about the platemark's left edge and ends edge-on (the back of the leaf has no room inside the frame) → proposal: accept, or give the leaf a visible back in M3. RESOLVED (human, 2026-12-16): accepted.
- [builder] M2: producer request in the bug is a static poppy "wanted" and the forecast glyph is a fixed cloud until M4 wires them; the return sheet shows herbarium Figs only (gear/route folio is M4) → proposal: none, flagging scope.
- [builder] M2: studio/shot.mjs now waits for `G` and uses `window.FEEL_KEY` as the hold key (this game leans with ArrowRight, not Space); the game exposes `G` and `needlePos()` → proposal: keep that convention for other games. RESOLVED (human, 2026-12-16): keep the convention.

- [builder] M4: first pass of numbers (gear 8000/6000/7000 ratings x level, 4 specimens fill a family page, request pays 2500, zones open after 2 returns, segments shrink 12% per zone, one Arctic poppy at 560 units in the polar night ends the season) is untuned guesswork → proposal: tune after a playtest. Progress saves in localStorage; ?zone=0-3 jumps zones for testing.
- [builder] M4: the producer request is by species (a tinted specimen) since "something red" has no matching plants → proposal: accept, or add coloured varieties later.
- [builder] M4: tip-over BRINK_T raised to 1.0s and the danger-zone slowdown strengthened, per the coordinator's "tip over gentler" → proposal: confirm feel.

## Playtest Log  (owner: critic, newest first, ≤80 words each)
- 2026-12-16 (M2): Fidelity 4, UI home 4, Distinct 4, Feel 2, Hook 3. Paper, hatching, type and washes all show; foxing is faint and wash edges are not pooled. Cartouche, ribbon odometer and sun are in-world, but the odometer rolls mid-digit. Wind-up and brake squash are in code but not visible; settle takes ~1.5s and the tip slams fast. Fixes: show the dip and a 2-cycle plumb-bob settle; fix the odometer digits; human decides on a gentler tip.
- 2026-12-16 (M1u): Fidelity 3, UI home 2, Distinct 4, Feel 2, Hook 3. Hatching, rag paper and platemark are right; wash, foxing, chain lines and sun disc are missing. Only UI is the Latin caption; the plumb-bob is in-world. Feel trace JSON was empty; strip shows no visible lean or settle. Wind streaks read well. Fixes: fix the trace and show the lean; build M2 (ribbon, Pl. VII bug, sun timer, title hand); human rules on the static frame.
- [builder] M3: the feel trace reads `needlePos()` as plumb-bob angle relative to the sledge, 0 at rest and negative during the wind-up dip (it is no longer a 0..1 dial), so shot.mjs counts the dip as "below 0" → proposal: none, flagging the convention. Also: a plucked plant only lands (adds its weight, caption, ratings) when its 0.9s flight ends, and the tip-over now has a 0.7s recoverable teeter ("brink") with a flickering lamp and warning beeps before the fall. RESOLVED (human, 2026-12-16): keep both conventions.
- [builder] M4 (meta loops) not built in this pass: only M3 was in the brief → proposal: Producer assigns M4 as its own build.
