# Rivertown (working title)

A cozy river-valley city builder for Android phones. The city itself is your strategy: what you place beside what,
and what you put upstream. No real-time waiting, no ads, no pay walls.

**Eighth test version.** Pinewood is now a town of guests. Travelers come by raft, each with a wish for a home and a talent; please them and
they stay for good, old friends side by side count twice, and Pinewood's ranks count guests instead of people. It replaces the sixth
version's sluices, which were not fun. Festivals are planned next. Kept from the sixth: stores have a limit and the extra
goes into the county's works; one great work, a canal or a lake, changes Rivertown's map for good; unused jobs are saved; Rest skips quiet days.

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
| `game/src/guests.js` | Pinewood's guests: the cast, their wishes, talents and friends. |
| `game/src/channels.js` | Paints the canal out of the valley's own picture. |
| `game/src/map.js` | The valleys: river, lake, forests, cliffs, stairs, bridges. |
| `game/src/county.js` | Everything between towns: settling, caravans, goods, orders, county works, great works, resting. |
| `game/src/paths.js` | Tracks and bridges that appear by themselves. |
| `game/src/view.js`, `main.js`, `sound.js` | Drawing, screens and touch, sound. |
| `game/assets/` | Every picture, font and sound. See `CREDITS.md`. |
| `tools/art/` | Rebuilds the pictures: `node tools/art/bake.mjs sprites` (or `guests`, `pine_set`, `pine_set_winter`, `raider`, `raider_winter`, `winter`, `spring`, `summer`, `autumn`, `pine_spring` and `lake_spring` and so on, `county`, `all`) (needs Playwright and Pillow). |
| `test/` | `npm test` |
