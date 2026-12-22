# Rivertown (working title)

A cozy river-valley city builder for Android phones. The city itself is your strategy: what you place beside what,
and what you put upstream. No real-time waiting, no ads, no pay walls.

**Fifth test version.** It answers what the fourth one showed: Pinewood felt like the same town again, there was little reason to
go back to the first one, strategy was thin, and the city looked empty. New here: Pinewood rebuilt as a highland (terraces, cliffs, a
lake, waterfalls, stone houses) with height as its puzzle; stone and cloth, which each town can only get from the other; masterworks;
orders between towns; a choice of three plans every season; far more people, at work; bolder raider quarters and greens; a finder that
fades everything else; hints in the ledger; and caravans that say where they go and warn when a town gives away too much.

## Play it
`npm start`, then open the printed address on a phone on the same Wi-Fi. No install step and no dependencies.

## Rules we hold ourselves to
1. The city is always the main screen. Events come to it.
2. Every day changes something you can see.
3. The player chooses what gets built and what it becomes.
4. If the loop needs hints, simplify the loop.
5. Reward clever play; never punish a miss. No real-world timers. Every ledger entry gives something usable, and none requires making a mistake.

## Where things are
| | |
|---|---|
| `game/src/rules.js` | All rules and numbers, no drawing. Costs and unlocks are at the top. |
| `game/src/map.js` | The valleys: river, lake, forests, cliffs, stairs, bridges. |
| `game/src/county.js` | Everything between towns: settling, caravans, goods, orders, county works. |
| `game/src/paths.js` | Tracks and bridges that appear by themselves. |
| `game/src/view.js`, `main.js`, `sound.js` | Drawing, screens and touch, sound. |
| `game/assets/` | Every picture, font and sound. See `CREDITS.md`. |
| `tools/art/` | Rebuilds the pictures: `node tools/art/bake.mjs sprites` (or `pine_set`, `pine_set_winter`, `raider`, `raider_winter`, `winter`, `spring`, `summer`, `autumn`, `pine_spring` and so on, `county`, `all`) (needs Playwright and Pillow). |
| `test/` | `npm test` |
