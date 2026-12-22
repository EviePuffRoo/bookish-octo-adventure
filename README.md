# Rivertown (working title)

A cozy river-valley city builder for Android phones. The city itself is your strategy: what you place beside what,
and what you put upstream. No real-time waiting, no ads, no pay walls.

**Fourth test version.** It answers what the third one showed: wood was always short, specialties and raiders stopped mattering, late
towns were hard to tap, and there was nothing left to want after about day 80. New here: a county map with a second valley (Pinewood),
caravans between the two towns, four shared county works, season goals, rank gifts, stronger specialties that show what they are worth
in their spot, raider crews and quarters, village greens, replanted groves, zoom, and streets.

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
| `game/src/map.js` | The valleys: river, forests, crags, bridges. |
| `game/src/county.js` | Everything between towns: settling, caravans, county works. |
| `game/src/paths.js` | Tracks and bridges that appear by themselves. |
| `game/src/view.js`, `main.js`, `sound.js` | Drawing, screens and touch, sound. |
| `game/assets/` | Every picture, font and sound. See `CREDITS.md`. |
| `tools/art/` | Rebuilds the pictures: `node tools/art/bake.mjs sprites` (or `raider`, `raider_winter`, `winter`, `spring`, `summer`, `autumn`, `pine_spring` and so on, `county`, `all`) (needs Playwright and Pillow). |
| `test/` | `npm test` |
