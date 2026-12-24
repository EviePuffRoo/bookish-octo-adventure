# Rivertown (working title)

A cozy river-valley city builder for Android phones. The city itself is your strategy: what you place beside what,
and what you put upstream. No real-time waiting, no ads, no pay walls.

**Eleventh test version: under the hill.** Once the bridge is open, the road runs into a mountain, and you dig a tunnel through it, seen from the side.
You dig plain rooms; daylight, warmth and water decide which of eight kinds each one becomes, so what you dig at the top changes everything below. Three questions
are on the wall from day one, each with the invention that answers it: lamps (a workplace works nights), warm floors (a home holds more), cellars (two buildings
across a gap share neighbors). Each has its own goal, and plain, fine or magnificent answers make the invention itself better, up to a new building.
It always opens on day 18, and it can be dug again: only better answers count. The question this version asks: did you choose which invention you wanted before you dug your first room?

Kept from before: the long bridge (two linked valleys feed it, and it brings home one to three inventions); each season a town may host a festival, and its stars earn traditions; Pinewood is a town of guests; stores have a limit and the extra goes
into the county's works; a canal or a lake changes Rivertown's map for good; unused jobs are saved; Rest skips quiet days.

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
| `game/src/under.js` | Under the hill: light, warmth and water, the three questions and their marks. |
| `game/src/hill.js` | The cutaway drawing of the hill, and its panels. |
| `game/src/festivals.js` | Festivals, what they judge, and the traditions they leave behind. |
| `game/src/crossing.js` | The two bridge valleys: needs, what each building wants, growth, grades, carts, inventions. Rules only. |
| `game/src/bridge.js` | The screens for the bridge valleys. |
| `game/src/channels.js` | Paints the canal out of the valley's own picture. |
| `game/src/map.js` | The valleys: river, lake, forests, cliffs, stairs, bridges. |
| `game/src/county.js` | Everything between towns: settling, caravans, goods, orders, county works, great works, resting. |
| `game/src/paths.js` | Tracks and bridges that appear by themselves. |
| `game/src/view.js`, `main.js`, `sound.js` | Drawing, screens and touch, sound. |
| `game/assets/` | Every picture, font and sound. See `CREDITS.md`. |
| `tools/art/` | Rebuilds the pictures: `node tools/art/bake.mjs sprites` (or `guests`, `pine_set`, `pine_set_winter`, `raider`, `raider_winter`, `winter`, `spring`, `summer`, `autumn`, `pine_spring` and `lake_spring` and so on, `county`, `span`, `span_ground`, `all`) (needs Playwright and Pillow). |
| `test/` | `npm test` |
