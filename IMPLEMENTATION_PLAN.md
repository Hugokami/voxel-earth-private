# Voxel Earth implementation plan

12 December 2026 · Planning only · Six modes · Desktop and landscape touch

**First release goal** — Preserve every existing world, make top-speed travel measurable, and improve frame pacing without reducing visual quality. Then ship one complete playable example of each large system before multiplying content. Creative and Survival are the flagship worlds. All four challenge campaigns keep independent rules, scenery and progression.

## Decision record

| Interview | Decision and location |
|---|---|
| Q1–12 | Eight batches, incremental Three.js refactoring, local-first play, optional accounts, shared cosmetic progression, multiplayer readiness, licensed assets and preview-first releases. See delivery order, B1 and B8. |
| Q13–27 | Performance targets, renderer, visual identity, atmosphere, texture packs, cameras and benchmarking. See B1 and B2. |
| Q28–47 | Creative worlds, cities, building, transport and sharing. See B4 and B8. |
| Q48–72 | Survival settings, settlement simulation, inventory, progression and endgame. See B3. |
| Rounds 5–6 | Creature movement, AI, pets and vehicle handling. See B2, B3 and B4. |
| Rounds 7–10 | Campaign mechanics, replayability, readability and fair upgrades. See B5 and B6. |
| Rounds 11–12 | Interface, audio, accessibility, verification, infrastructure and release. See B7, B8 and release procedure. |

Rounds 1–4 were accepted explicitly. The user delegated the remaining recommendations. New counts, thresholds, schemas and ordering below are implementation defaults to validate in playtests. This plan does not authorize paid services, publishing player data or operating multiplayer servers.

## Delivery order and dependencies

Each row is a workstream. Each numbered subsection or separately listed expansion is an independently testable increment. Apply the release procedure to each completed batch. Keep incomplete features behind local or preview flags. Do not wait for all eight batches to deliver fixes.

| Batch | First playable result | Requires | Later increments |
|---|---|---|---|
| B1 Engine and saves | Reproducible travel benchmarks, reliable legacy imports, stable travel | Current client | Profiling, streaming, world slots and recovery |
| B2 Rendering, creatures and vehicles | One benchmarked city, forest, creature and vehicle pass | B1 metrics | Atmosphere, photo mode, model coverage and vehicle polish |
| B3 Survival | Spawn, gather, craft, eat, sleep, die, recover and reload | B1 saves, B2 creature interfaces | Villages, caves, events, story and realms |
| B4 Creative | Duplicate a world, edit a selection, ride to an enterable district | B1 saves and generation, B2 rendering | City library, landmarks, automation, vehicle builder |
| B5 Road and flight | One remixable road and one repeatable rescue approach | B1 metrics, B2 cameras | Three road districts and three flight sectors, then endless variants |
| B6 Train and defense | One varied carriage and one alternate map | B1 saves, B2 actor rendering | Full campaigns, alternate maps and endless play |
| B7 Experience | Remappable controls, consistent HUD and sound across all modes | Shared input actions begin in B1 | Full accessibility, controller and audio pass |
| B8 Progression and sharing | Profile, achievements, export and restore while offline | B1 storage and stable mode IDs | Optional sync, daily runs, gallery readiness |

Start shared input, accessibility, asset review and tests with the first feature that needs them. B3 and B4 can proceed independently after their prerequisites. B5 and B6 need no dependency on finished city or realm libraries. Build vertical sections before expanding the world height or content count. Estimate delivery dates after measuring B1 and one representative content increment. No calendar promises depend on unmeasured hardware or unlicensed assets.

## B1 — Measure, protect and optimize

### 1.1 Establish a trustworthy baseline

1. Inventory tracked and untracked runtime files, asset hashes, import maps, worker URLs and enabled flags. Preserve local work. Create a reproducible runtime manifest for both the local server and Vercel preview. Keep the static entry point and current module imports working during extraction.
2. Serve the repository with `npx serve .`. Run `node --test challenge-rules.test.mjs chunk-streaming.test.mjs survival-rules.test.mjs`. All 17 tests passed during planning. These cover selected rules, not rendering, physical touch or end-to-end saves.
3. Add a development-only browser runner under `bench/`, fixed seeds, route fixtures and JSON reports. Extend the existing `window.voxelMetrics` sampling in `js/main.js` beyond flight. Count presented frames, simulation time, worker queue age, finished and discarded jobs, GPU uploads, draw calls, triangles, active meshes, texture counts, stalled frames, missing chunks, first interactive frame and memory where supported. Record unavailable metrics explicitly. No per-frame console output.
4. Record browser, build hash, CPU/GPU, device, viewport, device pixel ratio, preset, view distance, refresh rate, thermal state, cache condition, route and seed. Verify hardware acceleration. Separate emulation from real Android and iOS devices. Use equivalent inputs and camera paths before and after each change.
5. Replay the old 18-second High runs at 1280×720 DPR 1 and 812×375 DPR 1.25 for comparison. Earlier Intel UHD desktop results were 19.6 FPS driving and 36.6 flying. Landscape emulation produced 25.3 driving and roughly 37–50 flying. These are historical observations only. No physical-phone baseline exists.

### 1.2 Performance contracts

| Hardware class | Target average FPS | Minimum sustained FPS |
|---|---:|---:|
| Gaming desktop with sufficient refresh rate | 120+ | 60 |
| Integrated laptop | 60 | 45 |
| Flagship phone | 60 | 45 |
| Mid-range phone | 60 | 30 |
| Entry phone | 30 | 24 |

Use a cold run plus three warm runs per route, 15 seconds of warmup and 90 seconds measured per warm run. Repeat the worst route for 15 minutes on phones and run a 30-minute mixed session for leaks. Record cold travel separately. Compute FPS from frames over elapsed time, 1% low from the mean slowest 1% of frame intervals, p50/p95/p99 in ms and worst rolling five-second FPS. Publish each run and the median. A 60 Hz display cannot certify 120 FPS.

- Test maximum Hyper Concept X speed with boost, turns, reversals and fresh terrain. Fly through generated and imported cities at low altitude, cross region boundaries, teleport, then return. Include first-load downloads, a failed request and retry.
- Stress dense Survival encounters, late Tower Defense, stormy night travel, repeated world switching and large edits. Capture screenshots at the same camera, seed and simulated time. Check the road, shadows, silhouettes, vehicle materials, vegetation and far skyline.
- Require no missing collision terrain under the player, no visible holes at speed and no missing chunks in the next six on a steady corridor after warmup. Track sudden turns separately. Target p95 ≤20 ms for a 60 FPS run and ≤40 ms at 30. Report all frames over 50 and 100 ms. Investigate repeatable stalls, input drops or continuously growing retained memory.
- Hold visual expansion on a tier below its minimum. Permit a measured improvement to an already slow baseline as a clearly labeled remediation release if correctness and visual checks pass. Never present it as meeting target. Block regressions over 5% in median FPS or p95 frame time pending repeat measurement and diagnosis. Mark untested device classes unverified.

### 1.3 Extract boundaries without a rewrite

Keep `js/main.js` as boot and orchestration while moving one responsibility per change into proposed modules under `js/engine/`, `js/storage/`, `js/input/` and `js/vehicles/`. Keep pure generation, game rules and render objects separate. Give each mode explicit enter, pause, resume, save and dispose operations. Remove event listeners, timers, workers, audio nodes and mode-owned GPU resources on exit. Reference-count shared resources. Exercise 20 mode switches and compare retained resources after warmup.

Use stable entity IDs, seeded random streams per subsystem, fixed simulation ticks with interpolation and bounded catch-up, and serializable player actions. Keep rendering independent of frame-dependent gameplay. Replay the same inputs at 30, 60 and 120 Hz. Compare position, objective, health and rewards within documented tolerances. This prepares for possible multiplayer without adding a server.

### 1.4 Save safety before new content

- Add an asynchronous IndexedDB repository. Store world ID, mode, seed, generator version, schema version, revision, thumbnail, timestamps and settings in a manifest. Separate chunk edit deltas by world, dimension and section. Keep player state, placed objects, inventory, chest claims, villagers, event clocks, discoveries and navigation scoped to their world. Keep profile, preferences and challenge progress separate.
- Migrate `voxel_earth_save_v1`, `voxel_earth_rural_v1`, `ve_navigation_v1`, `ve_rural_navigation_v1`, `ve_challenges_v1`, `ve_drift_records_v1`, view and sensitivity preferences. Back up raw legacy payloads. Normalize missing fields, map numeric catalog entries to stable IDs and preserve unknown entries in a recovery record. Never merge Creative resources into Survival.
- Import into a staging revision, validate counts and representative edited blocks, read it back and atomically mark active. Retain originals. Restart interrupted migrations idempotently. Pin old worlds to their generator and city pack versions. Offer a cloned upgrade preview with a difference report instead of regenerating a live world.
- Save dirty sections incrementally. Commit important inventory, crafting, death, reward and checkpoint transactions immediately. Periodically persist movement, HP, hunger, stamina, time, effects, home and selected slot. Flush on pause or visibility loss as a best effort. Do not depend on page close. Remove unconditional full healing on Survival entry. Default missing legacy HP to full only once.
- Keep three rotating verified snapshots plus explicit backups, subject to storage availability. Show saving, failed, last successful save, retry and export states. Detect concurrent writers through revision checks. In storage denial or quota failure keep the playable session, warn clearly, offer export and never overwrite a good revision with empty state.
- Test fresh, malformed, interrupted, large, old and future-version saves, duplicate migration, two tabs and quota failure. Verify piston directions, edited imported cities, item totals, looted chests, paired windows, world-specific pins, achievements and checkpoint rewards after round trips.

### 1.5 Optimize the measured bottleneck

1. Profile CPU simulation, generation, meshing, transfers, draw submission, shadows, bloom, fill rate and GPU time where available. Use temporary pass isolation to identify costs, then restore identical settings for comparison.
2. Extend `js/chunk-streaming.js`, `js/chunk-worker.js`, `js/mesher.js` and `js/world.js`. Preserve the existing velocity corridor and worker pacing. Prioritize current collision neighbors, predicted path, visible near surfaces, then distant detail. Size lookahead from speed and observed high-percentile latency. Cap queued bytes and uploads per frame. Invalidate stale results by world, edits, pack revision and detail level.
3. Keep current geometry visible until replacement is ready. Cache bounded recent geometry, reuse typed buffers, batch border edits and mesh dirty sections only. Prefer transferable buffers. Test instant direction changes, teleport during a download, worker failure and edits while meshes are in flight.
4. Split the four current compressed city packs into spatial tiles with versioned checksums and a compatibility reader. Prefetch corridor tiles, deduplicate requests, retry failures, keep manual retry and protect edits on arrival. Preserve whole-pack loading until tile parity is proven.
5. Instance repeated opaque props by material and spatial cell. Pool effects and actors. Cull only proven hidden groups, preserve transparent sorting and dynamic parts. Cache static shadows with invalidation on edits and light changes. Recheck the already batched Concept X before modifying it. Keep close geometry, glass, paint, wheels and reflections intact.
6. Compare queue, upload and render timings after each optimization. Reject lower draw distance, reduced resolution, removed detail or speed caps disguised as gains. End B1 with a baseline report, a safe migrated world and a repeatable top-speed route.

## B2 — Visual quality, animation and motion

### 2.1 Renderer and quality settings

Keep the existing Three.js WebGL renderer as the compatibility path. The current High path runs bloom, half-float targets and 2× multisampling. Identify the budget of each pass before adding another. Introduce a renderer interface for scene setup, material variants, shadows, resize, capture and disposal. Prototype optional WebGPU only after WebGL baselines stabilize. Verify equivalent output and automatic WebGL fallback on unsupported browsers or device loss.

- Migrate Low, Med and High selections by matching effective settings. Keep view distance independent. Preserve existing defaults where no settings exist. Offer Performance, Balanced, High, Ultra and Cinematic plus individual shadow, reflection, bloom, ambient occlusion, foliage, cloud, water, anti-aliasing, resolution, particle and FPS controls. Save changes and provide reset and preview. Never auto-downgrade during play.
- Build a shared material library with Classic 16, Enhanced 32, Premium 64 and Futuristic packs. Use Enhanced for new worlds after comparison. Retain legacy appearance for old worlds until selected. Keep pixel edges sharp at close range, use mipmaps and padded atlas borders. Test seams at diagonal angles, pack changes, memory release and missing textures.
- Full detail nearby, merged surfaces at medium distances and silhouettes for remote cities, peaks and named landmarks. Use stable switch thresholds and a short overlap, preserving the previous mesh through the transition. Avoid processing hidden interiors. Verify labels, doors and collision still correspond to visible objects.
- Lighting pass in order of cost and impact: sun and moon gradients, indoor transitions, lit windows and emissive accents, cached directional shadows, contact shadows, ambient occlusion, haze, light shafts and lightning. Compare screenshots in daylight, interiors, dusk, night and bad weather. Reserve expensive additional passes for presets that pass B1.

| Mode | Visual direction | Readability test |
|---|---|---|
| Creative | Green terraces, glass transit hubs and layered skylines | Road exits remain visible against bright buildings |
| Survival | Warm timber, natural terrain, ancient stone | Village visible at spawn and paths readable at night |
| Dead Highway | Broken elevated roads and amber sunsets | Red hazards identifiable against red scenery without color alone |
| Last Express | Brass, fabric, glass and moving industrial light | Low crawlers visible under seats and during tunnel transitions |
| Skyfall Rescue | Bright clouds, crystal islands and distant horizons | Reticle, flight gates and effects distinct from plane |
| Tower Defense | Ancient masonry, luminous circuitry and reactor core | Routes, enemies and forecasts visible through towers |

### 2.2 Atmosphere, environment and photography

- Simulate world time and weather from a saved seeded clock. Start with clear, overcast, rain and thunder, then snow accumulation, fog, sandstorms, aurora and meteor showers. Use regional transitions. Synchronize visuals, ambience, wet surfaces, crop watering and regional creatures. Clamp flashing when reduced effects are enabled.
- Creative can set time and weather and separately enable driving and wind effects. Survival uses natural cycles and shelter checks. Challenges use authored, previewed weather windows. Never let random fog hide required warnings or invalidate a route.
- Build water in passes: depth color and transparency, wind waves and shoreline foam, wake and spray emitters, underwater light and caustics, bubbles, kelp, coral and waterfall mist. Use cached environment reflections first. Budget additional reflections independently. Test waterline transitions from shore, boat and underwater.
- Instance grass, flowers, mushrooms, branches and stones. Animate wind in shaders. Pool leaves, dust, birds, butterflies, fireflies, footprints and tracks with bounded lifetimes. Check for persistent decals after teleport and runaway particle counts in storms.
- Add interpolated chase, cockpit and first-person cameras, banking, suspension and landing feedback. Limit speed-based FOV and offer a fixed option. Motion blur defaults off. Respect reduced motion in entrances, transitions and underwater effects.
- Photo mode pauses eligible solo sessions, hides UI and exposes free camera, focal length, depth of field, exposure, grading, saved shots and camera paths. Creative can adjust time and weather. Limit captures to safe memory sizes or tile them. Restore every setting on exit. Disable free scouting in active challenges and prevent survival reconnaissance through solid terrain.

### 2.3 Creature pipeline and behavior · Round 5

**Starting point.** Survival has 19 procedural types. The shared loader in `js/creatures.js` has 15 animated GLBs credited locally to Gobkit and Quaternius. Existing rigs use differing clip names. Keep the procedural path in `js/mobs.js` until visual parity is verified. Reuse original or properly licensed assets.

1. Extend `assets/creatures/CREDITS.md` into an asset manifest with ID, author, source, license evidence, checksum, mesh cost, texture sizes, scale, facing axis, foot offset, hit bounds, rig and clip aliases. Check redistribution terms before integration. Validate GLB parsing, finite bounds, textures and required actions automatically.
2. Separate simulation from presentation. A creature instance owns health, intent, target, navigation and action times. Its visual adapter accepts idle, walk, run, turn, windup, action, hurt, recover and death states. Map clips explicitly. Blend actions and match stride to travel speed. Use procedural gait when a locomotion clip is missing. Keep head tracking, breathing and slope foot alignment bounded.
3. Build a rotating inspection scene and screenshot each type from front, side and rear at near and medium distances. Include floor contact, slopes, obstacles, shadow, daylight, low light, delayed loading and failed asset requests. Keep a correctly sized visible fallback until the real rig is ready. Recheck Vent Crawler on every carriage floor. Never allow an invisible damaging actor.
4. Cache shared geometry and textures, clone skeletons per actor, pool transient effects and release mixers on removal. Update visible nearby motion smoothly. Stagger distant animation and AI without delaying collision or feedback. Verify that two instances can perform different actions simultaneously.
5. Add local navigation with obstacle checks, replanning on terrain edits, stuck recovery, home ranges, line of sight, memory and retreat. Separate passive grazing, flocking, nocturnal hunting, guardian and companion behavior. Budget per-region populations by habitat and time. Keep named, tamed and quest actors out of ambient despawn pools.
6. Introduce Mossback, Crystal Beetle, Ember Hound, Frost Wisp, Marsh Stalker, Stone Sentinel, Burrower, Sky Ray and Cave Monarch by biome. Start with three different movement types. Give each a distinct silhouette, cue, habitat, ecological role and reward. Use the Ancient Colossus as the first major guardian in B3.
7. Add pet bonding, naming, follow, wait and return-home commands, gentle catch-up out of view, safe water handling and a recovery location. Persist owner, name, health, command and home. Prevent duplicate pets after save, teleport or realm change. Creative receives a spawn and inspect panel. Keep companions out of scored challenges.

**Exit test.** Run 10-minute mixed crowds, compare CPU and draw counts, inspect foot sliding and clipping, then reload and travel away and back. Demand visible actors and cues, no through-wall damage and no duplicated persistent companions.

### 2.4 Vehicle physics and presentation · Round 6

- Move the five cars, five aircraft, helicopter and boat definitions out of the main loop into data profiles. Keep open-world performance independent of challenge tuning. The Concept X cap is 78 simulation units/s and the current Creative gauge scales by four. Benchmark actual displacement and log the gauge separately. Keep existing boost, handling and top speed during optimization.
- At fixed ticks sweep moving bounds against terrain, resolve slopes, wheel contact, steps, rail crossings and water edges. Preserve drift heading, braking and recovery. Tune steering response by speed with predictable analog input. Test 30/60/120 Hz, low-speed parking, boost turns, tunnel roofs, bridge seams and exiting next to walls.
- Animate wheel steering, suspension, steering wheel, brake and reverse lights, exhaust, skid marks, engine load and damage states. Keep cosmetic damage independent of collision bounds. Offer body paint, wheels, interior colors, underglow and saved garage presets with a rotating preview.
- Aircraft get horizon cues, controlled banking and optional cockpit view. Helicopters get rotor acceleration, hover and landing feedback. Boats get buoyancy, wake, spray and bank response. Retain fast travel speeds and add optional wind and surface effects. Ensure no motion cue obscures manual aim.
- Preserve separate open-world and Dead Highway control layouts. Put vehicle HP in the bottom bar with a numeric value, use a recognizable nitro canister icon and separate boost, brake, exit and camera controls. Confirm simultaneous steering and boost on touch, no accidental exit and a clear camera after resize.

## B3 — Survival from first morning to endgame

### 3.1 First day and recovery

Use `js/rural-world.js`, `js/survival-rules.js`, `js/survival-world.js`, `js/crafting.js`, `js/field-life.js` and `js/field-season.js`. Inventory existing field systems before adding new timers or rewards. Preserve the independent rural loader. No Creative city packs or imported Creative inventory in this mode.

- Offer Peaceful, Easy, Normal (default), Hard, Hardcore and Custom. Peaceful removes hostile spawns. Easy reduces penalties. Hard increases danger and scarcity. Hardcore records death atomically and reopens in spectator mode. Custom exposes survival needs, difficulty, season length, keep inventory and world rules. Existing worlds retain their inventory policy until changed.
- New seeds start in morning 80–140 blocks from Willowbrook, with a clear view from eye height, accessible wood, stone, food and water, nine empty hotbar slots and no resources, equipment or hidden starter grants. Reject steep, submerged or blocked spawn points. Delay nearby hostile spawns until safe. Validate at least 100 deterministic seeds and a bounded fallback terrain layout.
- Add hunger, stamina, oxygen, falling, drowning and hazard damage. Limit temperature effects to extreme regions by default. Thirst and sleep deprivation are opt-in. Make sprint, recovery, food and shelter rules visible. Stop simulation while paused. Use game time for effects and save it. A damage log records cause, amount and recent source for player feedback and debugging.
- Beds set spawn and skip the night when safe. Sleeping bags act as temporary expedition checkpoints. Replace unrestricted home assignment in standard Survival. Revalidate clearance at respawn and fall back to the last safe position or village approach.
- On Normal death create a persistent grave and marker with carried inventory and equipped items. Retain learned recipes, discoveries, skills and most XP. Start tuning with a 10% loss of unspent XP. Commit grave creation and inventory removal together. Multiple graves persist. Move unsafe graves to reachable ground. Retrieve only what fits and never duplicate through double taps or reload. Keep Inventory bypasses the transfer.
- First playable test: spawn, gather wood, make a workbench, craft a tool, collect food, place and use a bed, take damage, reload without healing, die, recover the grave and reopen again. Repeat with Keep Inventory, Hardcore and obstructed beds.

### 3.2 Inventory, crafting and gear

1. Replace separate resource counts, survival items, apples and dressings with stable item definitions and stack instances. Audit old counts for aliases before conversion. Provide nine hotbar, 27 pack, four armor, offhand and backpack slots. Preserve overflow in a recoverable container. Support sorting, search, favorites, quick transfer, splitting, drag and tap placement, durability, comparison and a dressed character preview.
2. Keep 2×2 personal and 3×3 bench grids. Use one recipe evaluator for manual and autofill paths. Draw ingredient icons and quantities, missing materials, final item and count, station requirement and ingredient sources. Craft one or all with an atomic capacity check. Cancel returns reserved ingredients. Touch must work without hovering or dragging. Test wrong station, full bag, repeated submit and interruption during crafting.
3. Introduce furnace, advanced furnace and cooking station with input, fuel, visible progress and output. Add anvil, smithing table, loom, stonecutter, alchemy station, enchanting altar, engineering bench, cartography table and ancient forge as their resources arrive. Persist elapsed game time and queued work across unload. Block output duplication under full storage.
4. Progress through wood, stone and fibers → copper, hide and bone → iron, silver and refined leather → gold, steel and gems → diamond, obsidian and crystal → starstone and ancient alloys → aether crystal and voidstone. Give each tier a new traversal, processing or exploration use. Keep basic recipes obtainable without rare random drops.
5. Add repair, material properties, quality, set bonuses, sockets, enchantments, cosmetics and specialized exploration gear. Make upgrades previewable and deterministic. Preserve existing three-tier Trail Boots, Prospector Kit, Stormweave Vest and Field Medic Kit benefits without double counting converted gear.
6. Give earned levels limited respecializable points across mining, exploration, construction, farming, survival, crafting, trading, combat, alchemy and engineering. Define caps and stacking order. Test every branch at zero and max, refunds, save migration and no use of shared profile credits to buy Survival materials.

### 3.3 Settlements, food and seasons

- Replace the single five-building template with seeded lots, paths, wells, houses, farms, workshops, inns, markets and a local landmark. Keep Willowbrook in the plains. Add Pinehaven in forests, Stonecrest in mountains, Sunspire in deserts, Frostvale in snow, Coral Bay on coasts, Blossom Hollow in cherry forests, Mosswater in swamps, Emberfall in volcanic regions and Highwind on cliffs. Check entrances, paths and water access before populating.
- Seed homes, jobs and schedules for farmers, blacksmiths, merchants, fishermen, miners, librarians, builders, healers, bakers, guards, shepherds, cartographers, alchemists and traveling traders. Model work, trade, social time and rest. Distant villages use aggregate events. Reserve player-modified cells from development. Keep prices bounded and prevent profitable infinite trade loops.
- Reputation unlocks construction projects, farm improvements, roads, festivals, residents and rare merchants. Allow founding, naming and styling multiple settlements with a foundation, homes, job assignments, farms, infrastructure and trade routes. Preview land claims before spending supplies. Simulate one village first, then verify persistent identities across travel.
- Implement prepared soil, irrigation, growth stages, fertilizers, greenhouses, orchards, pollination, beekeeping, fishing, breeding, pens, meals, rare seeds and automated harvest. Calculate elapsed growth on reload from saved simulation time with bounded catch-up. Never simulate every plant per frame.
- Spring rain and growth, long summer days, autumn harvest and winter snow or ice use configurable season lengths. Warn before frost, support greenhouses and disable penalties independently of visuals. Never bury or overwrite builds with permanent seasonal edits.

### 3.4 Exploration and progression

- Layer caves by depth with rivers, crystal halls, abandoned mines, lakes, lava, mushroom rooms, fossils, ancient cities, underground settlements, treasure and rare resources. Use spatial indexes for deterministic entrances and reachable exits. Keep old seed versions unchanged.
- Start with three layout variants each for a ruin, a mine and a shipwreck. Extend to castles, temples, underground fortresses, haunted mansions, jungle ruins, observatories, frozen forts, desert pyramids, crystal labyrinths, abandoned villages, lighthouses, libraries, vaults, floating ruins and tree sanctuaries. Validate entrance-to-reward connectivity, puzzle resets and one-time chest claims.
- Preserve Survey Camp, Copper Relay, Frost Watch and Sunken Observatory and their blueprint flags. Replace the current 65-second event cycle with a regional scheduler. Begin playtesting at 8–15 minutes of active exploration between major offers, one tracked at a time, longer repeat cooldowns and no interruption during dialogs, sleep or a boss. Allow dismiss and rediscovery.
- Rotate meteor showers, caravans, eclipses, festivals, ancient awakenings, crystal blooms, migrations, thunderfronts, stranded explorers, treasure fleets, auroras and settlement emergencies. Migrate Fallen Star, Wayfarer Exchange and Signal Breach safely, including remaining event time. Never penalize players for ignoring optional alerts.
- The optional journal tracks first-day suggestions, recipes, resources, creatures, villages, routes, gear, expeditions, structures, achievements, story fragments, notes and markers. Dismiss guidance permanently. The Lost Civilization chapters are First Shelter, Forgotten Paths, Beneath the Earth, Sleeping Guardians, Broken Sky, Aether Realm and Final Awakening. All core sandbox activities remain available without story completion.
- Build a realm transition protocol with destination ID, seeded entry, safe return anchor, preflight save and recovery on failed load. Ship Ember Depths then Aether Isles after the Overworld works. Add Twilight Hollow, Abyssal Ocean and Void Expanse separately. Require a distinct resource, traversal mechanic, landmark and return route for each.
- Major encounters pair Ancient Colossus with mountain ruins, Crystal Matriarch with caves, Ember Titan with Ember Depths, Leviathan with the ocean, Frost Monarch with frozen peaks, Sky Serpent with Aether Isles, Hollow Guardian with Twilight and Void Sovereign with the finale. Prototype one first. Define readable cues, phase transitions, retreat, rematch and one-time progression rewards. Test death, reload and leaving the arena during each phase.
- Earn mechanical lifts, powered stations, farming automation, transport belts, minecart lines, electric light, gliders, boats, exploration vehicles and ancient portals through discoveries and crafting. Preserve the rural skyline.

**Completion check.** Run a fresh no-cheats playthrough to a village project, first dungeon and first realm return. Run an existing expedition save through the same release. Verify no lost recipes, repeated rewards, missing return anchors or village changes inside player construction.

## B4 — Creative worlds, tools and civilization

### 4.1 World selection and terrain

- Provide named slots, seed entry, thumbnails, duplicate, rename, backup, restore and import. Keep Voxel Earth as default. Add Superflat, Wilderness, Metropolis, Archipelago, Skylands, Alien Planet and Custom. Preview terrain before committing. Expose height, mountain frequency, oceans, island size, cities, building height, forests, caves, structures, weather, spawn, day length and creature density.
- Replace assumptions about the current 322-cell array height and 1–320 build range with sparse vertical sections. Prototype 16-block-high sections and 1,024 usable levels for new worlds. Version section addressing across generation, meshing, lighting, physics, raycasts, maps, edits, workers, imports and saves. Allocate only occupied data. Test boundaries 15/16, 319/320/321 and top and bottom, negative horizontal coordinates and empty-sky memory. Preserve old height rules in legacy generation.
- Expand in groups. Forests include cherry blossom, redwood, rainforest, bamboo, autumn, luminous and giant mushroom. Highlands include alpine, volcanic, canyon and floating. Wetlands and coasts include mangrove, coral, Mediterranean and frozen ocean. Include crystal caverns. Blend biome edges and test waterfalls, coastlines and cave continuity across chunk borders.

### 4.2 Builder workflow

1. Extend the current 60-entry undo path and batch edit API. Use a transaction with bounds, old and new block states, orientations, attached metadata, links and affected sections. Preview the selection and cost. Group an operation into one undo. Support redo, invalidate redo after a new edit and cap history by bytes. Snapshot before large operations.
2. Implement two-corner selection, copy, paste, cut, move, rotate, mirror, fill, replace, hollow, spheres, cylinders, lines, terrain brushes, symmetry and reusable blueprints. Rotate directional parts and paired links consistently. Apply in time-bounded chunks with progress and cancellation. On cancellation or crash restore the previous committed revision.
3. Supply touch handles, axis locks, numeric size, transparent preview, confirm and cancel. Test overlapping moves, clipping at world limits, edits across city pack boundaries, and undo after a 100,000-block fill. Confirm exact before/after hashes and responsive input.
4. Build a searchable library of about 150 original furnishings, starting with one furnished apartment and one working storefront. Cover seating, kitchens, bathrooms, shelving, curtains, carpets, paintings, plants, computers, gaming, laboratories, holograms, street furniture, playgrounds, gardens, signs, aquariums and lighting. Share materials and store functional state by stable object ID.
5. Extend `js/redstone.js` with bounded event propagation for logic, timers, sensors, wireless links, conveyors, doors, lights, solar generation, batteries, cables, pumps, lifts, rotating platforms, bridges, farms and configurable machines. Show connections visually. Suspend idle networks, cap cyclical updates and reconcile edges after chunk reload.
6. After B2 vehicle tests, convert a selected block assembly into a rigid moving object with seat, chassis, propulsion and controls. Validate connectivity, dimensions, collision and occupied volume. Begin with wheels and steering, add buoyancy and propellers, then wings. Snapshot before conversion. Restore blocks only into clear space. Test save during travel, disassembly, invalid designs and collision with buildings.

### 4.3 Cities and people

Start with one varied block around a station. Generate parcels, roads and building footprints before facades. Define a style kit with materials, roof shapes, windows, street scale, signage, skyline and signature landmark. Compare silhouettes from foot, vehicle and flight heights. Preserve the four imported regions and avoid repetitive roadside lamp stands.

| District family | City identities |
|---|---|
| Vertical urban | Neo Tokyo with neon elevated lines, Meridian finance towers, Eclipse cyberpunk streets |
| Green | Solaris terraces, Verdantia tree architecture, Arcadia low-rise homes |
| Water and sky | Atlantis glass domes, Nova Harbor marinas, Aether City skybridges |
| Extreme terrain | Ember Heights industry, Frostholm alpine roofs, Helios solar courtyards |

- Make all floors in new generated buildings reachable. Generate deterministic floor plans on demand with resident stair or elevator shafts. Persist changes independently of unloaded furniture. Use curated entrances and compatible floor retrofits for imported buildings. Validate all floors via connectivity tests, including rooftops, basements and safe exits.
- Furnish apartments, penthouses, offices, meeting rooms, cafés, shops, malls, hotels, hospitals, labs, parking, observation decks and gardens. Add working elevators, automatic doors, switches, seats, beds, garages, pools, displays, vending, cameras, escalators, rotating platforms, lighting and apartment decoration. Start with elevator, door and seating interactions. Test safe evacuation when a destination changes or is unloaded.
- Populate sidewalks, shop hours, work and home trips, station queues, tourists and festivals. Use local route graphs plus aggregate distant schedules. Add adjustable cars, buses, taxis, parking, signals, crossings, roundabouts, emergency traffic and rush hour. Offer off and collision-free traffic. Bound spawns and recover blocked paths. Test player edits through a street and a station entrance.

### 4.4 Travel and landmarks

- Introduce curved highways, mountain passes, tunnels, multi-level junctions, suspension bridges, coastal routes, wide and elevated expressways, countryside, circuits, service stations and airport roads. Retain a long uninterrupted maximum-speed test corridor. Generate continuous lane and clearance data. Check bridge undersides, train width and camera clearance.
- Upgrade the existing two six-stop express lines first. Sweep the full carriage envelope through bends and platforms. Add transfers, doors, interior ride mode, manual and automatic controls, station boards, announcements and route maps. Then add metro, monorail, trams, buses, ferries, cable cars, airport shuttles, scheduled aircraft and maglev. Validate boarding, transfers, exits, edited tracks and unload during a trip.
- Extend `js/travel.js` with zoom, terrain, multiple named pins, favorites, recent visits, districts, landmarks, vehicle positions, road routing, rail transfers, optional fog and custom Creative teleport points. Only one selected destination drives minimap turns. Replan after a missed junction or blocked road. Verify readability on small landscape screens.
- Make each landmark interactive. First ship the Floating Botanical Ark with specimen collection, rare seeds, greenhouse rooms, growth experiments, holograms and an encyclopedia through the Seed Archive. Extend Transit Windows to named, colored and resizable pairs, selectable feeds and optional walk-through travel. Render one prioritized live feed by default, cache others and prevent recursive cameras or immediate portal loops.
- Next connect a Magnetic Railway Hub, Cloud Harbor, Quantum Gateway and Orbital Elevator. Validate lift travel with the new height system. Use a linked high-altitude scene if needed. Then add the Oceanic Research Dome, Celestial Aquarium, Vertical City and Underground Metropolis with accessible circulation and water boundaries.
- Finish with the Dyson Observatory orrery, Gravity Spire low-gravity chamber, Atmospheric Generator weather controls, Holographic Museum discovery displays, Lunar Simulation Facility, musical Crystal Cathedral and animated Artificial Sun Reactor. Give each an entrance, view, interaction, saved discovery and reliable exit.
- Optional activities include vaults, hidden labs, photography, scenic drives, deliveries, taxi trips, landing, rail operation, builds, creature discovery and artifact collecting. Check the existing harbor save flags against actual interactions before exposing a repair job. Award cosmetics and records while all Creative materials remain free.

**Completion check.** Build and restore a skyline, travel through it at maximum speed, transfer by rail, visit a furnished top floor, use a portal and return to a saved blueprint. Repeat on desktop and landscape touch with one city download failing and recovering.

## Shared challenge contract for B5 and B6

Extract campaign definitions from `js/challenges.js` in stages. Keep `js/challenge-rules.js` responsible for profile and objective policy, `js/challenge-worlds.js` and `js/challenge-scenery.js` for presentation. Separate campaign, daily, endless and practice records. Store campaign version, run ID, seed, difficulty, stage, selected vehicle, committed upgrades, objective flags, score and banked reward IDs. Add resumable stage-boundary checkpoints. Retry restores the checkpoint and resets temporary actors and effects. Prevent double payouts across refresh, repeated completion, retry or device conflict. Preserve old track indices via named migration.

Display the optional objective and the actual qualifying rule before a stage. Show objective count, score breakdown, health, medal criteria and next upgrade after it. Keep Silver at one qualifying stage and 50% integrity, Gold at two and 80%. Count at most one qualifying objective per stage. Flight uses the lower of hull and convoy ratios. Preserve legacy medals and first-time bonus history. Test threshold boundaries and replay.

## B5 — Road and flight

### 5.1 Dead Highway · Round 7

**Core rule.** Choose a car before entering. Start seated and moving. Forward motion never stops during live play. No guns, fire input, ammunition, attack stick or gun upgrades in this mode. Steering, ramming, avoiding hazards and timing Brace drive the score.

- Keep Neon Market, Blacksteel Foundry and Stormbreak Causeway as three recognizable 1,080-unit campaign routes. In `js/dead-highway.js` define authored entry, fork, narrowing, roadblock, safe recovery and finale segments with compatible entry and exit lanes. Start with three variants per district. Seed the sequence and formations, prevent adjacent repeats and preview fork reward and risk before the last safe lane change.
- Teach normal impact, red avoidance, supplies and exits in sequence. Mix runners, chargers, splitters, bulwarks, elites and jammers only after their cues are introduced. Add a tunnel, bridge failure and detour with an always-reachable escape lane. Validate lane reachability at the slowest steering response and highest allowed travel speed over 1,000 seeds per difficulty.
- Use swept contact, stable actor IDs and rearm after separation. A red outline plus hazard glyph and sound always means positive HP damage and immediate combo reset, including with Brace, armor and Reinforced Bumper. Describe the bumper’s current 30% reduction on red impacts accurately. Keep red distinct from health pickups and sunsets. A normal target builds combo once per valid impact.
- Award near misses once after safe separation. Add perfect dodge cues, drift chains and temporary overdrive. Keep scoring independent of cosmetic time effects. Preserve bottom HP, shield, supplies, route distance and readable combo timer. Include optional damage feedback, rival ghosts, daily seeded scores and endless districts.
- Keep the seven existing tracks for chassis, shield capacity, pickups, steering, ram plating, shield regeneration and impact armor. Preview old and new stats. Offer between-stage repair, longer Brace or stronger ram plus later alternatives for drift stability, pickup reach and near-miss energy. Cap stacking to keep hazards meaningful.
- **Tests** — At low and high frame rates cross a red actor during full protection, confirm one damage transaction and combo zero, separate and re-enter. Check no reward on a miss that becomes a collision. Verify road boundaries, branch payouts, input cancellation, upgrade migration and no stop or firing action on any device.

### 5.2 Skyfall Rescue · Round 8

- Keep Cloud Gardens with two required rescues and an optional third, Storm Foundry with three relays, and the Rift with two anchors and the Drake. Replace stationary objective holds in `js/skyfall-rescue.js` with a visible curved return approach. Separate flight distance from mission progress. A missed required gate stays pending. Retrying never repeats convoy rewards, enemy packs or completed objectives.
- Replace the old hold-specific regression test with tests for continued travel, reachability and required-objective completion. Keep optional misses optional. Limit incoming threats while looping. Provide a clear approach arrow, altitude delta, distance and opportunity to retry without a forced stall.
- Keep manual aim. Use a camera-space reticle independent of aircraft banking and a camera offset that leaves the aim point visible above the silhouette. Render visible pulse trails against sky, cloud and night backgrounds. Indicate gravity cooldown and projected action area. Check full bank, pitch extremes, wide and narrow landscape screens and simultaneous steering and aiming.
- Mix authored route splines through collapsing islands, storm cells, rescue runs, volcanic escape, narrow convoy canyons, crystal caves, night cities and a creature chase. Add optional shortcuts, air brakes, barrel rolls, wind zones, vapor trails, cloud transitions and cockpit view. Keep a horizon reference and reduced-motion equivalent.
- Use six existing regular enemy profiles plus the Drake. Add a telegraphed decoy, a gate disruptor and a slow convoy blocker only after single-type teaching sections. Make threats identifiable by movement, icon and audio. Preserve the seven hull, energy, convoy, response, pulse, recharge and gravity tracks. Add mutually exclusive rescue radius, maneuver recovery and convoy repair choices between stages.
- **Tests** — Miss every required objective once, circle back and finish all three sectors. Verify zero duplicate rewards, no offscreen required target, no blocked reticle, clear hull versus convoy loss, stable performance during cloud crossings and no false medal on low convoy integrity.

## B6 — Train and defense

### 6.1 Last Express · Round 9

- Preserve a pure combat campaign. Begin with only a weak short sword. No chores, timers draining health or required interactions beyond clearing the carriage and moving on. Later marked racks offer stronger equipment, starting in the second carriage. Show pickup comparison and keep the previous selection on checkpoint retry.
- Keep the five existing lounge, passenger, dining, cargo and command stages. Introduce seeded seating and enemy placements using `js/train-carriages.js`. Guarantee a connected walking corridor from entry to exit, space to sidestep, fair first sightlines and no spawn inside seats or behind the player at entry. Promote the first lounge as a deterministic tutorial fixture.
- Add panoramic lounge, double-decker, glass observation, industrial cargo, sleeper, greenhouse, flooded maintenance and futuristic engine variants. Use shared structural kits, animated exterior scenery, tunnel lighting, restrained suspension and optional third-person camera. Keep movement on a stable interior coordinate system.
- Give every attacker a visible approach and windup. Verify range, obstruction and actor life again at impact. Cancel pending damage on death, stage clear, pause and disposal. Explain HP loss with directional cues and a recent-source indicator. Run a 60-second cleared-carriage test with no HP loss.
- Check crawler, armored variant and standing enemies from all seating lanes. Keep readable floor shadows, silhouette contrast and an immediate fallback on GLB failure. Improve pickup icons and held model consistency using original or licensed game assets. Keep vitality, recovery and movement upgrades. Add mobility and recovery perk choices and show exact changes.
- **Tests** — Clear stage one using only the starter, take a rack pickup in stage two, retry, complete all five, then run an endless shuffle with no repeated adjacent layout. Check blocked paths, invisible enemies, lingering damage, pickup persistence and stage disposal.

### 6.2 Tower Defense · Round 10

- Preserve the current three routes, 15 pads, nine towers, 11 enemy types and ten-wave campaign in `js/tower-defense.js` as a fixed reference. Move map paths, pad positions, build restrictions and wave schedules into validated data. Keep the final siege encounter recognizable.
- Add a tactical overhead view, selectable pads through occluding scenery, range previews, projected coverage, target priorities, upgrade comparisons and a clearly stated 65% between-wave sell refund. Fade only geometry between the camera and relevant player, enemy or build pad. Restore opacity reliably after camera changes. Avoid altering shared materials globally.
- Extend Arc, Frost, Pulse, Gravity, Repair, Rail, Flak, Barrier and Tesla with two final upgrade branches each. Prototype Arc range versus chain and Frost duration versus area first. Add workshop perks for support, slow, aerial coverage, economy and reactor resilience so Arc is no longer the only supported family. Distinguish permanent perks from run-only choices.
- Forecast gates, enemy icons, resistances and next major threat. Vary compositions within a seeded wave budget. Introduce split, shield, air, disruption and boss mechanics individually. Offer a choice of three rewards between major waves. Add difficulty and endless modifiers with caps on simultaneous entities and explicit warning before lane changes.
- Map order: Frozen Reactor with timed freezes, Sky Citadel with aerial routes, Volcanic Foundry with closing lanes, Neon Crossing with rerouting, Ancient Temple with revealed paths, Ocean Platform with landing points. Validate a route to the core at every transition and preserve progress for enemies already moving.
- **Tests** — Complete the base ten waves with at least two viable build strategies. Check every map for stranded actors, unavailable counters, invalid pads, refund exploits, boss transitions and camera obstruction. Show per-tower impact, support, costs, leaks by lane and wave statistics. Benchmark late waves on mobile.

## B7 — Interface, accessibility and audio · Round 11

1. Consolidate styles across `index.html`, `launcher.css`, `challenge.css`, `survival.css` and `travel.css`. Define spacing, title/body sizes, safe-area insets, focus, contrast and semantic colors. Keep six distinct illustrated launch cards, last played world, readable progress and quick resume. Use original artwork, consistent button states and restrained transitions.
2. Show loading steps for world data, assets, terrain and ready state from actual progress. Provide cancel, retry and meaningful error details. Never fake a percentage when size is unknown. Prevent double launches and release resources on cancel. Keep menu navigation usable with slow or unavailable assets.
3. Build shared action mappings for keyboard, mouse, gamepad and touch. Preserve per-mode overrides. Use smooth radial dead zones and independent pointer capture. Release movement and aiming on pointer cancel, loss of focus, pause and device rotation. Provide configurable size, position, opacity, left-handed layout, separate aim and camera sensitivity, invert axes, controller dead zones and reset.
4. Keep movement and aiming independent. Manual aim moves the crosshair and the game action follows it. Use contextual controls only. Keep car HP in the bottom HUD and a single active route on the minimap. Provide non-color warning shapes, large text, subtitles, optional vibration, reduced flashes, camera shake and motion controls. Respect system motion preference on first launch.
5. Standardize dialogs with focus entry, keyboard navigation, Escape/back, focus restoration, accessible names and meaningful announcements. Aim for 44 CSS pixel touch targets. Check 667×375, 812×375, tablet, 1280×720, 1920×1080 and ultrawide. Test safe areas, browser bars, resize, touch plus mouse, gamepad disconnect and text scaling.
6. Route `js/audio.js` and custom music through common mute and independently saved master, music, ambient, engine, effects and UI controls. Handle browser audio unlock, backgrounding and return. Blend biome ambience, indoor sound, train rhythm and engine load. Limit concurrent sounds and prevent repeated playback on retries. Keep critical cues visual too.
7. Record post-run stats, personal bests, objective progress, precise upgrade changes, route choices and cause of failure. Present retry and next stage first. Keep achievements dismissible. Add an optional local diagnostics overlay showing FPS, frame time, pending chunks and memory when available.

**Exit test.** Launch and finish the first stage of all four challenges and save both worlds with keyboard, touch and controller paths. Test reduced motion and muted custom music. No lost pointer, overlapping controls, hidden primary action, locked dialog or unintended action after resume.

## B8 — Profile, backups and optional online features · Round 12

### 8.1 Offline first

- Add a profile ID, XP ledger, level, achievements, cosmetics, credits and mode-specific track IDs. Preserve existing Workshop levels, unlocks, equipped perks, best scores, wins, medals and objectives. Keep Survival currency, gear, levels, skill points and resources local to each save. Creative has no material paywall.
- Award profile XP for first discoveries, milestones, clean runs and creative accomplishments. Define one-time event IDs, caps for repeated actions and cosmetic choices. Prevent repeated credit grants on reload. Show the source of each unlock. Offer a daily seed derived from UTC date, mode and rules version with consistent loadout rules. Offline records remain personal until validation exists.
- Give worlds and blueprints versioned file exports containing manifest, dimensions, seed, generator version, object data, deltas, dependencies and checksums. Keep private account data out. Validate types, ID references, dimensions and expanded size before importing. Reject unsupported content safely. Preview and import as a new slot. Missing optional assets use labeled fallbacks.
- Round-trip a large city edit, directional mechanisms, a farm, a paired window, a grave, multiple dimensions and an old profile through a clean browser. Compare normalized state hashes and player-visible results. Provide a clear recovery path when changing site origins because browser storage is origin-specific.

### 8.2 Optional accounts and sync

- Keep guest play and manual backups permanent. Before enabling online services, choose provider, costs, privacy terms, retention and regional availability. Keep provider configuration replaceable. No paid dependency for basic offline progression. Separate static assets from authenticated world storage.
- Offer explicit sign-in and a preview of local versus remote worlds. Upload immutable revisions and changed sections, verify the remote manifest, then update its revision pointer. Queue offline changes. On divergent saves preserve both branches and show a chooser. Never silently merge inventories or overwrite newer worlds.
- Distinguish local, pending, synced, conflict and failed states. Provide sign-out with device-data options, account export and deletion. Test guest upgrade, offline edits, two devices, interrupted sync, quota, auth expiry, permission isolation and recovery. Keep personal worlds private by default.
- Enable file sharing first. A community gallery requires explicit publish, unpublish, asset provenance, attribution, reporting and moderation before launch. No public uploads by default. Multiplayer remains architecture preparation only. Future private co-op requires a separate design for authoritative state, ownership, synchronization, abuse handling and server cost.

## Verification and release procedure

### Test layers

| Layer | Cases | Evidence required |
|---|---|---|
| Pure Node rules | Existing 17 plus inventory conservation, XP, objective order, timers, movement and save conversions | Command, revision, results and failing seed |
| Generator and workers | 100 starter seeds, section edges, city tile arrival, stale jobs, edits, paths and migration | Deterministic hashes, coordinates and queue traces |
| Asset checks | GLB bounds, clip coverage, texture references, license registry and fallback | Inventory and screenshots for each failing asset |
| Browser integration | All six launch paths, touch and keyboard, pause/resume, checkpoint, recovery and menu exit | Browser, viewport, console errors and screenshots |
| Hardware | Desktop GPU, integrated laptop, real Android and iOS phones, landscape touch and controller | Matched reports, thermal run and explicitly untested tiers |
| Visual review | City flight, village spawn, weather, late waves, crawler, cockpit, portal and building edits | Approved same-camera before and after pairs |
| Persistence | Legacy import, interrupted save, quota, offline, corrupt file, multiple tabs and restore | Data comparison, duplicate checks and rollback rehearsal |

Add tests alongside each change. Keep seeded fixtures independent of private saves. Run all pure tests on each change, browser smoke tests on preview, and full affected hardware routes before promotion. Run the full suite after shared rendering, input, save or simulation changes. Replace obsolete tests only when new behavior has explicit coverage. Never treat a passing rule test as an FPS measurement.

### Release checklist

- [ ] Record scope, changes, enabled flags, asset licenses, current production deployment and rollback candidate. Update README, game specification and controls to match the actual build. Refresh the project knowledge graph after material module moves.
- [ ] Verify every runtime file is covered by the release manifest. Existing workspace includes modified and untracked modules, styles and assets. Review the file list before relying on a Git checkout. Exclude secrets, local environment files, project metadata, benchmarks, test fixtures, graph output and planning documents from public files.
- [ ] Build a clean static staging directory from the runtime allowlist. Verify the existing Vercel project link separately. Run a local HTTP smoke test of the staged files, including workers, nested modules, model decoders, fonts and city packs.
- [ ] Deploy a Vercel preview to the linked Voxel Earth project. Test the exact preview revision with disposable saves and imported legacy fixtures. Verify mobile and desktop routes, error recovery, visual comparisons, performance reports and version hashes.
- [ ] Block release on save loss, critical crashes, invisible damaging actors, missing player terrain, broken controls, duplicate rewards or unexplained performance regressions. Document remaining target gaps by device. Hold risky features behind disabled flags.
- [ ] For an authorized implementation release, promote the tested artifact. Verify the production alias at [voxel-earth.vercel.app](https://voxel-earth.vercel.app), critical file hashes, menu, both save modes, challenge launch, city load and a short top-speed route. Repeat affected sustained benchmarks live. Record the deployment ID and results.
- [ ] If a blocker appears, disable the affected feature or restore the previous verified deployment. Check schema compatibility before rollback. Preserve newer revisions in read-only recovery if the older client cannot safely write them. Never delete player data as part of rollback. Retest the failed scenario.

## First implementation queue

| Order | Deliverable | Ready to close when |
|---|---|---|
| 01 | Runtime manifest, current fixtures and test runner | Clean staging loads all six modes and existing tests pass |
| 02 | Fixed-route performance runner | Same seed and settings produce comparable cold, warm and sustained reports |
| 03 | Save repository, legacy import and backups | Old saves reopen twice without duplication, quota and recovery pass |
| 04 | Immediate correctness fixes | Reload preserves HP, red-impact copy matches behavior, mute includes music, cleared train stays safe |
| 05 | Stream and renderer profiling | Separate CPU, worker, upload and GPU costs for driving and flight |
| 06 | First measured optimization | Identical route and screenshots, fewer stalls, no newly missing terrain |
| 07 | Preview and recovery rehearsal | Full B1 evidence attached and rollback tested |
| 08 | B2 representative scene | One district, one forest, one animated creature and one vehicle pass visual and frame checks |
| 09 | First playable B3 and B4 sections | Complete first-day recovery and construction round trip |
| 10 | B5–B8 sections | Each campaign, shared control path and offline profile meets its own exit test |

**Definition of complete.** A feature is complete when its player loop works end to end, survives save and reload where relevant, passes desktop and touch checks, has a measured performance impact and a tested recovery path. Report implementation, preview verification, production verification and unmet targets separately.
