# Seed Wireless
Status: playtested

## Concept  (owner: /pitch, ≤120 words)
- Hook (one sentence a friend would repeat): You tune a crystal radio to the frequency each seed hums at, and if you hit the note a ballpoint vine sprouts across the graph paper.
- Core verb: tune
- Twist: one button only (hold to sweep the needle, release to lock)
- Player feeling we're after (3 words): patient, listening, green-fingered
- Drawn constraints: ballpoint pen on graph paper / a receipt that prints as you play / tune / one button only / a Victorian seed catalogue

## Rules  (owner: /pitch, ≤150 words)
- Goal / fail state / what changes over a run: Each season brings a seed order (a catalogue page of varieties). Every seed hums at a hidden frequency on the dial, and the wobble in the ink line and the hum grow stronger as the needle gets close. Lock on pitch and the seed sprouts a vine in a graph-paper plot. Lock off pitch and a weed takes the plot. The receipt prints one line per seed: variety, Hz, and "vigorous / middling / weeds". A season ends when the order is filled. You lose the run when weeds take half the plots or the frost line (the season clock) reaches the bottom of the page. Later seasons narrow the tolerance and add drifting seeds whose note slides, plus heirloom seeds that need two locks for a harmonic.
- Controls: a single button (Space, click or tap). Hold it and the needle sweeps up the dial, speeding up as it goes. Release it and the needle locks, then springs back with easing. Nothing else.

## Look & UI  (owner: /style)
- **Medium, how it's rendered (Canvas 2D, landscape 16:10, scales to fit):**
  - Graph paper: fill paper colour, then 1px grid every 12px in grid colour at 45% alpha, every 5th line at 90%. Add 400 random 1–3px paper flecks (grid colour, 8% alpha) once, cached to an offscreen canvas. Slight 0.4° page rotation so it reads as a sheet on a desk.
  - Ballpoint ink: every line is a polyline with ±0.6px perpendicular jitter, width 1.1–1.8px driven by slow noise (pen pressure), a 2.5px ink "gloop" dot where a stroke starts or stops, and a 1-in-40 chance of a 2–4px skip gap. No solid fills: shapes are filled with 45° hatching clipped to the path (spacing 3px, dense = darker). Strokes are revealed over time (draw by arc length), never popped in.
  - Receipt: a carbon-copy slip, paper colour with a 6% white wash, torn edge at the top as a zigzag path; text in blue ink at 85% alpha with 1px offset ghosting (carbon smudge). Its shadow is 3 hatched lines along one edge, never a blur.
- **Palette (mood: Victorian seed catalogue):**
  - `#EFE8D6` aged cream: graph paper and receipt
  - `#A9C3B6` faded sage: grid lines, frost hatching, flecks
  - `#23408E` ballpoint blue: dial, needle, text, receipt print, seed drawings
  - `#3D6B35` green ballpoint: vines, leaves, "vigorous"
  - `#A8432A` madder red (chromolithograph ink): weeds, frost line, rubber stamps, warnings
- **Fonts (Google Fonts, fallbacks `serif` / `cursive` / `monospace` only):**
  - *IM Fell English*: catalogue headings and variety names; it's a revival of 17th-c. Fell types that Victorian printers still used, so it reads as a real catalogue plate.
  - *Reenie Beanie*: handwritten margin notes; it looks like quick ballpoint scrawl, matching the medium.
  - *Cutive Mono*: receipt lines; a typewriter face that suits a shop's duplicate slip.
- **UI home (everything is on the page; nothing floats over it):**
  - Title: top margin of the page, "Seed Wireless" in IM Fell with "— Season I" handwritten after it; a pen underline draws itself left→right (600ms, ease-out) at season start.
  - Seed order: top-left, a catalogue plate (hatched engraving of the seed packet + variety name in IM Fell). The next seed slides in from the left like a page turned under (ease-in-out, 400ms); locked seeds get a pen tick.
  - Dial (the only control): bottom-centre, a semicircular crystal-radio dial sketched in blue, hand-drawn tick marks with Hz numbers in Reenie Beanie. The needle is a pen line; its wobble amplitude grows as it nears the hidden pitch.
  - Plots / health: centre-right, a 4×3 block of graph-paper plots ruled in double lines. Weeds are madder scribbles (tight random loops). A madder pencil tick in the right margin marks the halfway count; weeds are tallied beside it in gate-tally marks.
  - Timer: the frost line, a madder dashed line that crawls down from the top edge; everything above it gets sage hatching (frosted). Each frost hatch line draws itself as it advances.
  - Score: the receipt, feeding up out of a slot drawn at the page's right edge. Each lock prints one line (variety · Hz · vigorous/middling/weeds) in 6 stepped jerks with a 1px curl at the top; a "vigour" subtotal is reprinted under each line.
  - Start: no prompt screen. The needle trembles at rest; a handwritten note "hold to listen →" with a drawn arrow points at the dial knob.
  - Pause (Esc or window blur): a drawn ballpoint pen rolls in and lies across the dial (ease-out roll, 500ms) with "— resting —" scrawled under it. Holding the button rolls it off.
  - Run end: the receipt tears along a zigzag, drops and slides to page centre (gravity, then friction), and a rubber stamp thuds onto it at −8° in madder: "FROSTED" or "WEEDED", with the season reached. It squashes 6% on impact and settles. Under it is handwritten "hold to sow again"; holding turns to a fresh sheet (page-curl wipe, 700ms).
- **Feel:** the needle dips back 3° before each sweep (anticipation), the sweep eases in (quadratic), and on release it springs back with an overshoot (easeOutBack) and a 2-cycle settle. Plots ink in with stroke reveal. Never instant.
- **Signature moment: the sprout.** On a correct lock, the vine leaves the dial as one continuous green ballpoint stroke. It runs along graph-paper lines and snaps to grid intersections with a small wobble, crossing the page into its plot over ~1.2s (accelerate, then slow). There it curls into a spiral tendril, ends in a gloop, and two hatched leaves unfurl (scale 0→1.1→1). The receipt chatters out the same seed's line at the same moment.
- **Banned-default check:** no vignette, particles, emoji, plain shapes, glow or box-shadow. Leaves and gloops replace bursts, and the stamp replaces any modal.

## Milestones  (owner: Producer, human approves)
- [x] M1 core verb playable: hold to sweep the needle, release to lock, hidden pitch, lock/weed outcomes; placeholder art already ballpoint-on-graph-paper
- [x] M2 UI home: catalogue plate, dial, plots, frost line, receipt; start note, pause pen and end stamp as in-world moments
- [x] M3 juice, sound, polish: the sprout signature moment, needle easing, stroke reveals, sound
- [x] M4 playtest fixes: (1) the vine routes along grid lines without crossing the dial or other plots, and ends in real hatched leaves; fix the receipt clipping, its Hz/outcome columns ("100 weeds") and its placement (feeds up from the right-edge slot); (2) measure lock success rate and fix tolerance or proximity cue so a listening player sprouts most locks; (3) margin-notes ledger, per the 2026-12-15 Change Request
- [x] M5 playtest fixes: (1) raise the lock success rate or strengthen the proximity cue so sprouts outnumber weeds; (2) spread the margin notes across the right side and the space between the plots and the dial, and make them larger; (3) print the receipt in blue ink per Look & UI, with red only for the outcome word
- [x] M6 playtest fixes: (1) find why receipts print 100 Hz (the lock reading the dial minimum, or a display bug) and fix it; (2) keep margin notes off the vine route and the dial ticks, spreading them into the empty lower-left and right areas; (3) route the vine so it never crosses neighbouring plots or the dial
- [x] M7 playtest fixes: (1) shorten the vine: it leaves the dial and goes straight to its plot, with no detour between plots or down past the dial; (2) add more margin notes in the empty lower-left and right areas; (3) a "middling" lock grows a plant, and a "vigorous" sprout is far more visually impressive than a middling one, to signal that it is rare (per the 2026-12-15 Change Request)
- [x] M8 season variety: build drifting seeds (the hidden pitch slides during the lock) and heirloom seeds (two locks for a harmonic), as Rules describes. Each season brings in at least one new kind of seed to listen for
- [x] M9 playtest fixes: (1) the sprout vine starts at the needle tip on the dial rim, not the dial centre; it runs left to the outside of the plot grid, up its outer edge, then turns in along the nearest clear edge or row gap to its plot (~1.5s), never crossing plots or dial ticks, per the vine Change Request; (2) each season opens with 2–3 margin notes from earlier seasons already on the page, and more appear as seeds are sown; (3) add a `?season=N` URL switch that starts the run at season N, so playtests can see drifting and heirloom seeds
- [x] M9b playtest fixes: (1) when a lock sprouts, a small ballpoint ink knot stays on the dial rim where the needle locked, and the vine grows from that knot. The knot stays after the needle springs back. (2) The vine's path around the dial runs fully outside the tick numbers, with no ink over any tick or number, then follows the M9 route to its plot. (3) Season I also opens with 2–3 margin notes. (4) Margin notes pile up instead of replacing earlier ones, and new note spots near the dial's lower-left and lower-right corners fill the empty page. Notes still never cover plots, dial, vine route or receipt.
- [ ] M10 reasons to return: (1) the margin-notes ledger tells one continuing story across seasons and runs, saved in localStorage; (2) vigorous sprouts save seed, which unlocks rarer catalogue varieties for later runs; (3) keep the best season and best receipt between runs, shown in-world on the page

## Change Requests  (anyone appends; only the human resolves)
- 2026-12-15 RESOLVED (human): mark the vine's start with an ink knot on the dial rim where the needle locked, so it reads in still frames after the needle springs back. Route the vine outside the tick numbers. (Scheduled as M9b.)
- 2026-12-15 RESOLVED (human): the vine rule conflicted ("never cross plots" vs "go straight") because the dial sits under the plot grid, so the vine ran up a gutter and over the 500 tick. New route: start at the needle tip, run around the outside of the plot grid, turn in to the plot. Longer is fine.
- 2026-12-15 RESOLVED (human): each season opens with 2–3 margin notes from earlier seasons already on the page.
- 2026-12-15 RESOLVED (human): add a `?season=N` test switch; the playtest shot script captures a Season III frame after several locks.
- 2026-12-15 RESOLVED (human): the gameplay loop needs more pull. Add all four fixes: drifting and heirloom seeds, a ledger story that continues across seasons and runs, saved seed from vigorous sprouts that unlocks rarer varieties, and a best season and receipt kept between runs. (Scheduled as M8 and M10.)
- 2026-12-15 RESOLVED (human): the petals of the vigorous bloom stay green.
- 2026-12-15 RESOLVED (human): a "middling" lock grows a plant. A "vigorous" sprout must look far more impressive than a middling one, to signal that it is rare.
- 2026-12-15 RESOLVED (human): the receipt ink is blue as the spec says. Red is only for the outcome word.
- 2026-12-15 RESOLVED (human): fill the empty right and middle page space with handwritten margin notes (Reenie Beanie, ballpoint, stroke-revealed) about the seeds: thoughts, factoids, memories. The pages become a living ledger of one person's history with these seeds and the wireless. Notes must stay on the page, never cover the plots, dial or receipt, and may appear as seeds are sown.
- 2026-12-14 RESOLVED (human): keep the builder's frost timing (100s season, −8s each season, 55s floor) and weeds clearing each season. May revisit.

## Playtest Log  (owner: critic, newest first, ≤80 words each)
- 2026-12-15 (M9b): Fidelity 4, UI home 4, Distinctness 4, Feel 3, Hook 3. The vine now sprouts from a rim knot, but in Season III it still crosses the 200 tick and the "I" mark. The needle dip (3°) and easeOutBack spring are in the code but barely visible. Drift has no visible cue. Season III shows 2 weeds and 1 vigorous plant; heirloom reads 2/2. Fixes: make the dip and spring bigger; add a sliding ghost tick for drift; route the vine off the tick numbers.
- 2026-12-15 (M9): Fidelity 4, UI home 4, Distinctness 4, Feel 3, Hook 3. Heirloom and leaves work. The vine starts near 200 Hz, not the needle tip, and crosses dial ticks; it is thin, angular, unwobbling. No needle dip or settle, and no visible drift cue. Receipt text is still tiny. Fixes: start the vine at the needle tip and route it outside the plots; add a drift mark and needle spring.
- 2026-12-15 (M8): Fidelity 4, UI home 4, Distinctness 4, Feel 3, Hook 3. Shots show start, a hold and one vigorous sprout; no drifting or heirloom seed seen, so M8 is unverified. Receipt text is tiny; plots are empty boxes. The vine regressed to a straight vertical line through the plots and over the 500 tick. No visible dip or spring. Fixes: route the vine off plots and ticks; add a visible cue for the new seed kinds; human to decide on more margin notes.
- 2026-12-15 (M6): Fidelity 4, UI home 4, Distinctness 4, Feel 3, Hook 3. The receipt now prints 192 Hz, so the 100 Hz bug is fixed. The needle barely moves on lock and has no tick at rest. Only 1 margin note; the lower-left and right areas are still empty. The vine detours between plots and down past the dial. Fixes: shorter, direct vine; more margin notes; human to decide whether "middling" grows a plant.
- 2026-12-15 (M5): Fidelity 4, UI home 4, Distinctness 4, Feel 3, Hook 3. The receipt is now blue with a red outcome word. 2 of 3 locks sprouted. Two receipts show 100 Hz, which looks like a bug. The vine route cuts through plots and the dial. One note overlaps the vine and the 700 tick. Fixes: check the 100 Hz value; move notes off the vine and ticks; route the vine around plots.
- 2026-12-15 (M4): Fidelity 4, UI home 4, Distinctness 4, Feel 3, Hook 3. The vine now follows the grid and ends in a leafed spiral. The receipt feeds from the right slot but is cramped and red, where the spec says blue. Only 1 of 3 locks sprouted. The margin notes leave the right side and dial area empty. Fixes: raise the lock success rate or the proximity cue; spread out and enlarge the notes; decide the receipt ink.
- 2026-12-14 (M3): Fidelity 4, UI home 4, Distinctness 4, Feel 3, Hook 3. Frost hatching and dashed line now work. The sprout is weak: a straight vertical vine crosses the dial and plot grid, and its leaves are sticks. 3 of 3 locks grew weeds. The receipt clips ("middl"), sits low under the slot, and prints "100 weeds" in the Hz column. The right half of the page is empty. Fixes: route the vine along the grid with real leaves; fix the receipt; check the lock tolerance.
- 2026-12-14: Fidelity 4, UI home 4, Distinctness 4, Feel 2, Hook 2. Paper, ink and type match the spec. The frost line and hatching are missing, and the margin note is clipped. The needle never animates, the dial overlaps plot 9, and the receipt sits bottom-left, not at the right edge. Both locks grew weeds, so no sprout was seen. Fixes: needle sweep, wobble and spring; check that a lock can succeed; sprout vine (M3); frost line; layout fixes.
- 
