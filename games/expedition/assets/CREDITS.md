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
- tools/pack_models.py, pack_chars.py and pack_heads.py rebuild all of the above from the original downloads.

## Library
- three.js r187 (MIT), lib/three/
