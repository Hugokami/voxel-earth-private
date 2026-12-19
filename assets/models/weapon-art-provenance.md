# Licensed weapon appearance pilots

m416 and vector have two optional fictional exterior display meshes for the Creative player and Garage Armory. They do not change gameplay, equip origins, avatar controls or other modes.

| Display identity | Original exterior | Creator profile download page | Original GLB SHA-256 |
| --- | --- | --- | --- |
| m416 | AR_1 | [Quaternius – Scifi Assault Rifle](https://poly.pizza/m/jEw0ArUz9R) | 0370edb381d2f298efbc9ac7dd4ec11d22d3b0137bb135df1b89a2a284af9125 |
| vector | SMG_2 | [Quaternius – Scifi Smg](https://poly.pizza/m/NHYaHnTNIM) | 066a677cf1a4d053eefcd94830151cdbb18374a575288c5d972c098b79d7b295 |

Creator: **Quaternius**. Both are part of the [Sci-Fi Modular Gun Pack](https://quaternius.com/packs/scifimodularguns.html), also [listed under the creator's profile](https://poly.pizza/bundle/Sci-Fi-Modular-Gun-Pack-TbRddR9Fsu). License: [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Sources were publicly downloadable from the creator-profile model pages.

The game uses only the static surface triangles from the two examples. Voxel Earth adapted the palette, fit each to the existing held model envelope, packed geometry, and added the local cosmetic muzzle marker. No original scene hierarchy or additional files ship. See bench/pack-licensed-weapon-visuals.mjs to recreate the packed data from the exact source files, named Rifle-A.glb and Compact.glb. Attachment variants use the bundled exterior so the selected parts stay visible.

At render time the two display finishes use a cool glacier-ceramic palette and a warmer ivory/copper palette respectively; the original source shapes, packed triangles and credited files remain unchanged.
