# Rivertown (working title)

A cozy river-valley city builder for Android phones. The city itself is your strategy: what you place beside what,
and what you put upstream. No real-time waiting, no ads, no pay walls.

**Fifteenth test version: the coast, the first fights, and orders for the towns.** Pinch out from the bay and there is a coast with seven places Skarn took. Each gives the
harbor something for as long as you hold it. You land with three people on a field of six by eight tiles, and see what every raider is about to do before you move. Blows belong to
raiders, not tiles, so shoving one aside can turn its blow on its own friends. Moves can be taken back until the round ends, and nothing is left to chance. Losing costs the supplies
of that trip and a few days of rest, never anything you built. Skarn comes back for places, with five days' warning. The four fighters get better through what you build in
Rivertown, Pinewood and the harbor. Once a season you give the towns their orders (which goods to send, or to drill a fighter), and then it runs by itself.

**From version 14: a fair rival, a year on the bay, and towns that feed the harbor.** Skarn's strength answers only to how you do: up after your wins, down after your
losses. Races never run out: what Skarn holds can be won back, next to colors and shiploads. There are at least twelve days before each race, or you start it early. Gold ground
shows where a new quarter would have all it needs in reach, quarters can be moved, and gold arrows show what can be improved. Boats take goods out of the towns' own stores, and
ships that are not racing can bring stone and cloth back for masterworks. Each season looks different on the bay and favors one kind of work.

**From version 13: the bay, Skarn and the handbook.** The first step of a map that opens outward: town, then harbor, later the river and the country. Once
Rivertown is a market town (and no bridge is being built) the map opens out to a bay several screens large. You lay out whole quarters there, and what counts is not who stands
next door but who is in reach, by cart or by boat. Ships start the races: something only one harbor can have goes to whoever brings the most of one good in eight days.
Mostly two prizes come at once, and the rival harbor of Skarn takes the one you leave. Losing costs the prize and nothing else. A handbook explains what everything does and
what goes well together; its claims about neighbors are tested against the rules.

Next, after feedback: more districts and the river.

**Kept from version 12: the cave, copper and the schoolhouse.** Once Rivertown is a village a crack opens in the ground. Two torches a day light up a cave, one
place at a time, and you choose which glint, smell or sound to follow. Down there is copper, which nobody understands. A schoolhouse studies it, and what the school
stands beside (a smithy, homes, workshops) decides what the children can work out: copper tools, warm floors or lamps. Each costs copper to use in town, and each opens
one more way down. Every new thing has to come from exploring, be useful in town, and lead somewhere new. No deadline, no grade, nothing is ever used up.

Kept from version 10, the long bridge: Below Rivertown two small empty valleys share one river and one goal: feed a great bridge
with stone, food and cloth, every day, before it opens on day 18. Each valley is given a purpose before anything is built, buildings cost only jobs and grow when
they stand beside what they want, and the upper valley sends logs and mud over the falls to the lower. The bridge is always finished: modest, fine or magnificent,
and brings home one, two or three inventions. Any number that stops short shows a "?" that says why and where.

Tried and taken out: digging a tunnel under the hill (version 11). It was a lot to learn at once and a jarring change of pace. Its three inventions (lamps, warm floors,
cellars) stay in the towns of anyone who won them.

Kept from before: each season a town may host a festival, and its stars earn traditions; Pinewood is a town of guests; stores have a limit and the extra goes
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
| `game/src/festivals.js` | Festivals, what they judge, and the traditions they leave behind. |
| `game/src/crossing.js` | The two bridge valleys: needs, what each building wants, growth, grades, carts, inventions. Rules only. |
| `game/src/bridge.js` | The screens for the bridge valleys. |
| `game/src/cave.js` | The cave, copper and the schoolhouse: places, doors, studies. Rules only. |
| `game/src/below.js` | The cave on screen: one lit picture, kept dark except where somebody has been. |
| `game/src/bay.js` | The bay: land, quarters, supply lines, ships, races with Skarn, great works. Rules only. |
| `game/src/bayview.js`, `bayui.js` | The bay on screen (drag, pinch, zoom) and its screens. |
| `game/src/handbook.js` | The handbook. Facts come from the rules; which neighbors help whom is listed at the top. |
| `game/src/channels.js` | Paints the canal out of the valley's own picture. |
| `game/src/map.js` | The valleys: river, lake, forests, cliffs, stairs, bridges. |
| `game/src/county.js` | Everything between towns: settling, caravans, goods, orders, county works, great works, resting. |
| `game/src/paths.js` | Tracks and bridges that appear by themselves. |
| `game/src/view.js`, `main.js`, `sound.js` | Drawing, screens and touch, sound. |
| `game/assets/` | Every picture, font and sound. See `CREDITS.md`. |
| `tools/art/` | Rebuilds the pictures: `node tools/art/bake.mjs sprites` (or `harbor`, `bay_ground`, `bay_spring`, `bay_autumn`, `bay_winter`, `guests`, `pine_set`, `pine_set_winter`, `raider`, `raider_winter`, `winter`, `spring`, `summer`, `autumn`, `pine_spring` and `lake_spring` and so on, `county`, `span`, `span_ground`, `all`) (needs Playwright and Pillow). |
| `test/` | `npm test` |
