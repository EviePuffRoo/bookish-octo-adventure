# Vacancy
Status: building M2

## Concept  (owner: /pitch)
- Hook (one sentence a friend would repeat): You're a moth swinging around a motel's stained-glass sign, lighting every pane before your chess clock runs out, one motel at a time down an endless highway.
- Core verb: tether (hold to latch onto the nearest lead joint and swing, release to fling off)
- Twist: one button only. Every upgrade has to work with press, hold and release.
- Player feeling we're after (3 words): reckless, glowing, homesick
- Drawn constraints: stained glass with lead lines / chess clock / tether / one button / desert motel sign at dusk

## Rules  (owner: /pitch)
- Goal / fail state: One dusk (60–90 s). Your clock ticks while airborne, lit panes and chains win time back, and the run ends when your flag falls.
- Every run varies: a random sign and one condition (dust storm, full moon, monsoon, bats).
- Unlocks, two paths each: a feat unlocks it now, or glow buys it (every run earns glow, failed runs too). Unlockables: moth species that look and play differently (luna: long tether; hawk: fast, short clock), powers, conditions, signs. Lit panes persist, and a full sign opens the next motel.
- Grind payoff: per-moth mastery ranks earn wing colours that only play can earn.
- Paid option (not in v1): glow bundles that only speed unlocks, with nothing exclusive.
- Phone-first: portrait, playable instantly, pauses and resumes cleanly.
- Controls: One button (tap or hold, or Space/click). Hold to tether, release to fling.

## Look & UI  (owner: /style)
- Medium & rendering technique: three.js (human decision, 2026-12-17), loaded from a CDN via an import map, no build step. Full 3D: the sign is a real neon sign on a pole with depth and a camera, glass panes are lit meshes, and the front-desk counter is a 3D object. Play stays on one 2D plane (the sign's face). The leaded-glass rules below carry over to materials and textures. The whole world is one leaded window. The sky is large flat panes in dusk bands with no gradients. Each pane is a polygon with a base fill, an offset radial blob for uneven glass thickness, and 20 faint streaks for seedy texture. Unlit panes are drawn at 35% brightness. Lit panes are redrawn blurred onto a 'lighter' glow layer, so light bleeds past the lead. Lead is a 4px #2B1D2A stroke with round joins and a 1px cream highlight. Joints are solder blobs, and they are the tether points. Moths are small leaded pieces whose wing panes change by species and pattern. The tether is sagging copper-foil wire.
- Palette: #2B1D2A lead and night; #E8892B neon amber, the lit glow; #C8473A motel brick, the lit letters; #7A8C6A creosote sage, the desert and unlit glass; #F3D9A4 sand cream, glow cores and paper.
- Type: Rye (display) for roadside western sign lettering, and Special Elite (body) for the typewritten motel guest register.
- UI home: everything lives on the motel's front-desk counter across the bottom 18%. A walnut chess clock has a MOTH dial (your time) and a SIGN dial. Its plunger clacks and your hand ticks back whenever a pane lights. The chain count is stamped on a brass room-key tag that swings from the clock. Glow pours into a mason jar on the counter. A postcard rack holds the road map, one card per motel. The moth collection is a specimen board on the wall behind the desk.
- Title, pause, end: Title: the sign is dark, VACANCY buzzes on letter by letter, and a moth flutters in. The first tap is the first tether, with no start button. Pause (on app blur): both plungers sit half-down like a real paused chess clock, and the sign dims to standby. End: your flag falls, the moth drifts down onto the counter, and a register card slides out typed with panes lit, glow earned and feat stamps. Tap to file it in the drawer and start the next dusk.
- Motion: wings fold 80 ms before latching (anticipation). The wire overshoots on a damped spring. Wings snap open on release with an ease-out fling. Panes strike like neon, with two quick flickers and then solid light (180 ms). Signature moment: when a sign completes, the NO tube ignites with a heavy clunk, the sign shudders on its pole, light ripples outward through the lead from the moth, and then it spills down onto the counter and lights the clock.
- Sound mood: transformer hum, neon buzz pitched per pane, chess-clock clack, cicadas. v1 has the clack and buzz only, using WebAudio.
- Approved exceptions to banned defaults: three.js, despite the studio's no-frameworks rule (human, 2026-12-17).

## Milestones  (owner: Producer, human approves)
- [x] M1 core verb playable with placeholder art that is already in-medium
- [x] M2 UI home + title/end as in-world moments
- [ ] M3 juice, sound, polish; vendor three.module.js into assets/ so the game runs offline (human-approved CR)

## Change Requests  (anyone appends; only the human resolves)
- [builder] Module scripts are blocked on file://, so game.js is a classic script that does import("three") through the import map. CDN is required (offline will not run) → proposal: vendor three.module.js into assets/ in M3 if offline play matters. **RESOLVED (human, 2026-12-17): approved, folded into M3.**

## Playtest Log  (owner: critic, newest first)
- 
