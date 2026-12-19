# Voxel Earth · Game and agent specification

The December 7, 2026 production build serves `index.html` at [Voxel Earth](https://voxel-earth-7c32af.vercel.app). It contains the client, procedurally generated world, vehicle geometry, shaders, audio and interface. Three.js r160 and its addons load through the pinned jsDelivr import map. The Ferrari, Soldier and Parrot models and the Draco decoder also use the network. The car and character have local procedural fallbacks.

## Playing

Start on foot, in the Ferrari, in the jet at the Drift Circuit or at Harbor Repair. Vehicles can be selected from the bottom dock. The Blocks menu contains the 27-material palette, landmark travel, harbor job and world tools. Desktop and landscape touch layouts share one world.

| Input | Action |
| --- | --- |
| WASD or arrow keys | Walk, steer or adjust aircraft thrust |
| Space / double-tap Space / G | Jump / toggle creative flight / toggle creative flight directly |
| Double-tap W or Ctrl / Shift on foot | Sprint / sneak at edges |
| Left / right mouse, B | Mine / place / place from keyboard |
| Middle mouse or C / numbers 1–9 / wheel | Pick aimed block / select slot / change slot |
| I / Escape | Open inventory / close inventory |
| E / U / V | Enter or exit vehicle / summon / switch camera |
| Space / Shift in aircraft | Pitch up or down in the jet, climb or descend in the helicopter |
| X in vehicles | Brake or hover stop |
| Z / Backspace | Ignite placed TNT / undo the last edit transaction |
| K / R | Set home / return home or reset the current vehicle |
| T / Y / M | Cycle four daylight presets / rain / audio |
| J in the Ferrari | Toggle drift. Accelerate above 6 world units per second and steer to slide. X or Space applies the handbrake and ends the slide. |
| H | Toggle the HUD |

Touch players can use the on-screen joystick, look area, mine/build buttons and vehicle dock. Opening inventory releases held controls. Movement resumes after closing the inventory and pressing a fresh input.

## Optional harbor job

Start with **Harbor Repair** on the welcome screen or the harbor job button in Blocks. The job positions the player on the pier looking toward the damage. The four marked cells are at x = 93, y = 17, z = 18 through 21. Entering the job opens the gap only in cells without an existing player override. Each solid replacement counts, so the player chooses the material. Opening the job again resumes it.

1. Fill all four outlines. The HUD shows the number repaired.
2. Board the Mariner at the pier. Sail east to the orange buoy at x = 116, z = 20. Enter the 3.5-block arrival radius while controlling the boat.
3. Completion persists on save. Before completion, removing a repaired block reopens the repair step. Free exploration is available at every stage.

## World and rendering

- One unit is one block. North is −Z, east is +X. Chunks contain 16 × 16 × 68 bytes of voxel IDs in a Uint8Array. Sea level is 16, with the water surface drawn at 16.72 before wave displacement.
- At the origin, the airport lies to the west, the village to the northeast, downtown to the southeast and the harbor farther east. A highway grid repeats every 256 blocks. Cities, forests, desert features and outlying watchtowers derive from integer hashes and terrain noise.
- `getTerrainInfo` provides terrain, biome and structure metadata. During `buildChunkNow`, `columnAt` memoizes each distinct coordinate requested by the chunk, including tree and landmark anchors outside the chunk. Keep the generation rules stable to preserve saved worlds.
- `getBlock` reads loaded voxel arrays first, then resolves saved edits or generates an unloaded cell. `getFloorUnder` scans down from the local reference height plus two blocks. `boxCollidesWorld` performs axis-aligned voxel collision for movement.
- A spawn chunk is built after loading saves. The streamer fills the surrounding radius incrementally. The circular loading radius is 10 chunks on desktop and 6 on mobile (160 and 96 blocks between chunk centers). Each streaming update builds at most one queued chunk. Resident chunks are released beyond one additional chunk of distance. Crossing a chunk boundary or changing flight heading sector rebuilds the pending list around the current focus. The current chunk has first priority and fast jet travel biases the list ahead of the aircraft.
- Terrain uses culled quads, face-dependent brightness, diagonal-aware per-vertex occlusion, a guttered pixel-art atlas and a separate emissive glowstone batch. Water is a camera-following plane with sinusoidal displacement and Fresnel shading. Weather, daylight, clouds and lights update in the simulation loop.
- The renderer uses ACES filmic tone mapping, a studio environment, a half-float composer, bloom and an output pass. Quality selection controls pixel ratio and render-target multisampling. Use the HUD measurements to evaluate performance on each target device.

Walk through building entrances on foot. In buildings with stairwells, follow the stairs between floors. Walls, floors and openings use the same voxel grid as mining and placement.

## Vehicles

| Vehicle | Geometry and motion | Integration points |
| --- | --- | --- |
| Ferrari 458 | Original Ferrari model, paint and wheels with optional drift handling | `createCar`, Ferrari loader, `updateCar` |
| Viper-X2 jet | Lathed fuselage, swept wings, framed canopy, diagonal livery, fan blades, intake collars and exhaust rims. Trailing-edge surfaces deflect with pitch and roll. Tricycle gear retracts with speed and clearance and extends near the ground. | `createPlane`, `updatePlane` |
| Rotor-H6 helicopter | Glazed cabin panels, window frames, door handles, reinforced skids, rescue hoist, tapered boom, rotor-head fittings and animated main/tail rotors | `createHeli`, `updateHeli` |
| Mariner-X yacht | Seven hull sections define the stem, chines, waterline stripe, sheer and transom. Segmented glazing, bow rails, helm, seating, radar arch, outboards and a stern boarding platform complete the deck. | `createBoat`, `updateBoat` |

Choose **Drift Circuit** on the welcome screen or in Blocks to start in the Ferrari at (80, 21.02, −105) with drift enabled. The car also has an on-screen drift toggle.

Vehicle geometry uses −Z as forward. Keep the group origin, spawn, collision dimensions and seat aligned when changing a silhouette. `batchFittings` merges fixed opaque components by material. Keep moving components under their own pivots and glazing outside opaque batches. Aircraft, yacht and harbor additions need no external models.

## Targeting, editing and saves

- `traceVoxels` performs voxel DDA traversal. `raycastVoxel` casts through the center of the active camera and enforces 7.5-block reach. In third person it tests the line from the player's eye to the visible target. The outline, mining, placement and pick-block use this common query.
- `applyEdits` stages a group of coordinate/value changes, updates overrides and resident voxel arrays, then rebuilds each affected resident chunk once. Border and corner neighbors participate in face and occlusion updates.
- Undo stores up to 60 transactions for the current session. A blast collects the union of affected cells and records one transaction even for overlapping charges. Undo restores the previous overrides, including procedurally generated cells.
- The existing localStorage key is `voxel_earth_save_v1`. Its payload contains `edits`, `home` and optional `harborJob`. Older saves default to an idle harbor job. Edits queue a debounced save. Pending writes also flush on page hide or when the document becomes hidden. A failed write displays a retry message. Saves are specific to browser and origin.
- The four time presets are selected by index. Keyboard auto-repeat cannot retrigger a toggle. Inventory consumes gameplay shortcuts while open.

## Performance measurements

The coordinates panel and `window.voxelMetrics` expose three values in milliseconds. **Ready** is elapsed navigation time through the first rendered frame with the handlers installed. **Flight p95** measures frame intervals in a rolling window of up to 180 samples during active jet travel above speed 12. **Max edit** is the longest synchronous voxel transaction measured in this session, including resident remeshing. These values depend on hardware, resolution, network and scene. Record those conditions when comparing builds.

## Maintenance checks

Four regression chunks retained the same block checksums as the original. Terrain metadata calls changed from 322 to 257 at (0, 0), 630 to 258 at (3, 9), 1,279 to 256 at (9, 9), and 916 to 260 at (7, 5). These counts measure lookup work only. Chromium checks covered warp prioritization, TNT undo and reload, the four time presets, inventory shortcuts, all 27 palette items, standing and crouched aim, third-person aim and the repair-to-buoy job.

- After modifying the inline module, extract it and run `node --check`. Verify that literal DOM IDs resolve and that the inventory opens with all 27 entries.
- Test a long teleport while old chunks are queued. The destination chunk should build on the first streaming update.
- Load an old save, detonate two adjacent TNT blocks, undo once, detonate again and reload. Check both the blast and a later repair after reload.
- Test targeting in first and third person while standing and sneaking. Put an obstruction between the avatar and the target in third person.
- Run the harbor route on keyboard and landscape touch. Check model silhouettes, gear deployment, control surfaces, rotor animation, cockpit visibility and the selectable materials in the pier repair.

- Stand still on level ground and check that the camera and Y coordinate settle. Walk through an entrance, climb a staircase and descend again.
- Approach a parked vehicle, board it and check that the entry prompt clears. Taxi the jet into an obstacle and verify that steering or reversing allows recovery. Drive the circuit with drift enabled and disabled.

