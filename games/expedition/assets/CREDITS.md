# Credits

## Fonts (SIL Open Font License 1.1, via Fontsource / jsDelivr, latin subset woff2)
- IM Fell English SC (Igino Marini) - assets/fonts/im-fell-english-sc-latin-400-normal.woff2
- Alegreya 400 and 700 (Juan Pablo del Peral) - assets/fonts/alegreya-latin-*.woff2

## Textures (CC0, Poly Haven, 1K JPG: diffuse, GL normal, roughness) - assets/tex/
- aerial_grass_rock - meadow hexes. https://polyhaven.com/a/aerial_grass_rock
- forrest_ground_01 - forest hexes. https://polyhaven.com/a/forrest_ground_01
- rocky_terrain_02 - rock hexes. https://polyhaven.com/a/rocky_terrain_02
- sandy_gravel_02 - plain hexes and the gallery floor. https://polyhaven.com/a/sandy_gravel_02
- rock_wall_08 - plinth limestone and strata. https://polyhaven.com/a/rock_wall_08

## 3D models (CC0, Quaternius, https://quaternius.com) - assets/models/*.glb
Packed from the original glTF by tools/pack_models.py (base-colour textures only, downscaled to 1024px / 512px for nature; one .glb per kit).
- Medieval Village MegaKit [Standard] (Quaternius, CC0) - village.glb: walls, roofs, doors, windows, chimneys, vines, wagon, fences.
- Stylized Nature MegaKit (Quaternius, CC0) - nature.glb: trees, bushes, grass, flowers, mushrooms, rocks, pebbles.
- Fantasy Props MegaKit (Quaternius, CC0) - props.glb: barrels, crates, banners, lanterns, tools, stalls, benches.
- Modular Character Outfits - Fantasy (Quaternius, CC0, https://quaternius.com) - Male_Peasant.glb, Female_Peasant.glb, Male_Ranger.glb (base-colour texture only, 1024px): villagers (Peasants) and squads (Rangers).
- Universal Base Characters (Quaternius, CC0, https://quaternius.com) - heads, eyes, eyebrows and hairstyles only (heads.json, heads.bin, heads.png): triangles of the base body below the neck are dropped; hair tinted brown and auburn.
- Universal Animation Library (Quaternius, CC0, https://quaternius.com) - anims.glb: Idle_Loop, Walk_Loop, Jog_Fwd_Loop, Interact, Dance_Loop, Idle_Talking_Loop, PickUp_Table, Sword_Idle, Sword_Attack, Hit_Chest, Death01, Push_Loop.
- Colour variants (P9 M2b), same pack and licence: Ranger_3.jpg (the cream-and-gold caravan guard, from T_Ranger_3_BaseColor) and Peasant_3.jpg (blue-and-cream tunics, from T_Peasant_3_BaseColor), 1024px JPG, in assets/models/.
- Derived data (P9 M2b, no new source): lod.json/lod.bin (two decimated triangle sets per character and head) and kitlod.json/kitlod.bin (lighter triangle sets for the kit pieces), written by tools/pack_lod.mjs and tools/pack_kitlod.mjs with meshoptimizer (MIT; dev tool only, not shipped). anims.glb also gained Walk_Formal_Loop. The clips used for the new behaviour are all from the Universal Animation Library: Dance_Loop (cheer), Idle_Talking_Loop (wave), PickUp_Table (lift) and Walk_Formal_Loop (walking with a load).
- tools/pack_models.py, pack_chars.py, pack_heads.py, pack_lod.mjs and pack_kitlod.mjs rebuild all of the above from the original downloads.

## Sound (CC0, OpenGameArt; licence read on each source page) - assets/sound/*.ogg
Packed to mono Vorbis (64 kbps one-shots, 40-56 kbps loops; 1.3 MB total) by tools/pack_sounds.py. Banks of 1-4 variants, pitched and gained per event in src/sound.js.
- 80 CC0 RPG SFX (rubberduck) - https://opengameart.org/content/80-cc0-rpg-sfx - CC0 - wood, stone, stones, coin, gem, chain, lock, book banks.
- 100 CC0 metal and wood SFX (rubberduck) - https://opengameart.org/content/100-cc0-metal-and-wood-sfx - CC0 - timber, thud, clang, hammer, break, squeak banks.
- Bell dings/chimes - https://opengameart.org/content/bell-dingschimes - CC0 - bell bank.
- 10 Book Page Flips (starninjas) - https://opengameart.org/content/10-book-page-flips - CC0 - page bank.
- Fantozzi's Footsteps (Grass/Sand & Stone) - https://opengameart.org/content/fantozzis-footsteps-grasssand-stone - CC0 - step bank.
- 6 Short water splashes (cut by qubodup, from pdsounds.org public domain) - https://opengameart.org/content/6-short-water-splashes - CC0 - splash bank.
- Fabric Rustling - https://opengameart.org/content/fabric-rustling - CC0 - cloth bank (4 cut windows).
- Horse Trotting - https://opengameart.org/content/horse-trotting - CC0 - hoof bank (3 cut windows).
- Tree Creaking - https://opengameart.org/content/tree-creaking - CC0 - creak bank.
- Stone Door - https://opengameart.org/content/stone-door - CC0 - door (grinds: fold, drawer, slab).
- Sack of Gold - https://opengameart.org/content/sack-of-gold - CC0 - sack.
- Hammer on Anvil - https://opengameart.org/content/hammer-on-anvil - CC0 - anvil.
- tree chop fall thud - https://opengameart.org/content/tree-chop-fall-thud - CC0 - fall.
- Beach Ocean Waves (jasinski, freesound 18363) - https://opengameart.org/content/beach-ocean-waves - CC0 - wave bank and bed_surf.
- Park ambiences - https://opengameart.org/content/park-ambiences - CC0 - bed_birds, bed_wind (looped, wind low-passed).
- Dripping water loop - https://opengameart.org/content/dripping-water-loop - CC0 - bed_drip.
- Crowd Shouting/Speaking Ambience - https://opengameart.org/content/crowd-shoutingspeaking-ambience - CC0 - bed_crowd (low-passed to a murmur).

## Library
- three.js r187 (MIT), lib/three/
- P9 M4 guide.glb (Fantasy Props MegaKit, Quaternius, CC0; same source as props.glb, packed with tools/pack_models.py): BookStand (the lectern) and Book_7 (the closed Founding Book, clasp and all).
