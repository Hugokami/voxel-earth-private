# Island and Circuit · December 16, 2026

The current launcher focuses on Battle Royale and Racing. The earlier sandbox roadmap is archived below.

| Phase | Delivered |
|---|---|
| Critical fixes | Shared balance, one-time credit import, paused simulation, corrected island ranks, forward race finish crossings |
| Interface | Original two-panel artwork, revised loading screens, circular speed display, course and vehicle selection, touch controls and results |
| Architecture | Separate career, event, picker and competition modules. Lazy game controllers and legacy campaign loading. Competitive sessions skip world saves |
| Island | Four outer landmarks, underground research annex, rotating freight, festival and weather events, three AI movement styles, crate collisions, live and replay maps |
| Racing | Six circuits, nine formats, handling changes with rain and tire condition, ghost records, saved cup points |
| Career | Shared local statistics, XP, badges, daily and weekly rewards, seasonal trim, garage colors, rim and stripe options |
| Presentation | Starting lights and audio cues, moving grandstand crowds, improved arrow and map contrast, weather and result animations |

Map reviews show positions rather than full video. Live spectating continues the simulation on the results screen. Vehicle cosmetics vary with model material names. Legacy systems still share parts of the main game loop. Automated race checks supply car positions and do not measure balance or every AI route. Physical phone playtesting remains open.

## Archive · December 14, 2026

Revision 734d1e2eca5449caa5d15eca8e81f846cf7df0d478b0fba89d2c4ae3719143e1. This is a partial implementation of the [roadmap](IMPLEMENTATION_PLAN.md). Each row lists representative remaining work. The original acceptance criteria still apply.

| Area | Available locally | Outstanding |
|---|---|---|
| Engine | Browser harness, chunk mesh packing, IndexedDB revisions and recovery, legacy migration, named worlds | Long travel and physical hardware validation, broader engine separation and streaming work |
| Graphics | Five configurable presets, preview and cancel, rig visibility checks, photo mode and seeded weather | Water and vegetation effects, regional accumulation, full creature and vehicle passes |
| Survival | Rural start, difficulty, hunger, stamina, bedding, pack recovery, Hardcore spectator mode and 13 scheduled field offers, village projects, seasons, expandable pack, equipment, timed crafting, ten skills, gardens, seven journal chapters, nine site layouts, five realms and optional guardian trials | Broader settlement simulation, seasonal terrain, additional resource tiers, overworld bosses, individual guardian models and distinct encounter mechanics |
| Creative | Seeded templates, duplication, selection previews, grouped edits, undo and redo, blueprint exchange, generated tower interiors and elevators, named map pins | Sparse height expansion, brushes, traffic, road routing, transport expansion, automation and vehicle construction |
| Highway and Skyfall | Seeded road formations, collision and dodge rules, repeat flight approaches, stage persistence, endless rotations | Larger district and sector sets, additional missions and campaign balancing |
| Express and Defense | Mirrored carriage variants, equipment comparison, seven defense maps, priorities, branches, major wave rewards and endless rotations | Additional encounters, map-specific scenery, campaign balancing and threat previews |
| Controls | Per-mode key swapping, touch preferences, sound mix and diagnostics | Dynamic hint labels, full controller navigation, accessibility and audio review |
| Progression | Offline achievements, badge colors, local records, world backup checksums and import, separate daily, practice and endless records | Optional accounts, conflict handling and moderated sharing |

## Verification

84 Node tests passed. Terrain checks inspect the centerline for each realm over 16 seeds. They check overhead clearance and gap width. The realm browser fixture grants expedition progress, uses Peaceful difficulty, and supplies positions for shrine and seal interactions. It checks a failed preflight save, five round trips, independent edits, guardian wins, waypoint restoration and a reload in Ember Depths. A full unaided playthrough and physical phone verification remain outstanding.

The protected preview matched all 131 staged files. Run node bench/stage.mjs to reproduce a clean temporary static directory.

## Survival playtest

New worlds opt into ten regional village styles. Older terrain remains unchanged. Four scheduled residents are simulated near the player. Markets, reputation, project sites, harvest cooldowns and orchard frost follow the saved world. Seasons affect produce, summer daylight and regional precipitation. Village names can repeat, so visited districts have coordinates on the map.

The pack stores placement and favorites over the existing inventory counts. Stack layout is reconciled against stock when opened. Overflow stays accessible. Equipping creates a hotbar shortcut. Armor, offhand and backpacks have individual identities, a dressed preview and repairable condition for protective pieces. The remaining stack inventory still overlays separate counts. Crafting and timed output use per-item limits. Harvesting can still fill overflow. Each portable station accepts a single job and persists the deadline in active game seconds.

The village browser fixture supplies materials and advances the clock. It checks an occupied site, three project builds, trading, the harvest cooldown, a split and favorited stack, timed work across a reload, repeated collection, Craft All, a second village marker, journal persistence, farm harvests, mine discovery, entrance tracking and one-time loot. This fixture does not simulate an entire playthrough.

The save fixture crafts and wears a copper helmet, allocates a skill, takes damage, dies, reloads, retrieves the gear and verifies its condition and effects after another reload. The clean browser run opened the workshop and equipment screen with desktop mouse and emulated touch events before generation 3 was added. Path tests examine the generated blocks for nine layouts across seeds. Full player traversal, world transition, creature behavior and performance remain separate acceptance checks.

The new site generator is opt-in per save. Generation 3 is the default for fresh worlds. Generations 1 and 2 retain their original terrain. The first five journal fragments use existing expedition and shelter achievements. Aether Realm and Final Awakening require visiting Aether Isles and clearing the Void Sovereign trial respectively. The five guardians share one timed floor puzzle with different sequences. Each has a one-time reward. See README.md for gate requirements. Crop growth is bounded to ten minutes of catch-up under current local conditions. Snow does not yet accumulate.

## Scope of this revision

Blueprint files preserve both endpoints of complete player transit pairs and persistent machine settings. Built-in transit windows cannot move. Large transactions yield between batches and roll back on cancellation. Extracting a large selection and the final IndexedDB commit can still cause short pauses. Blueprint storage is per browser origin.

Photo mode saves individual PNGs and plays session-only camera paths. The Survival view cannot translate. Regional offers are encounters at field sites, including trades, pickups and defenses. Large world-scale effects such as migrating herds, sailing fleets and regional terrain changes remain outstanding. The map samples generator terrain rather than every imported building or player edit. Creative elevators move between validated landing pads. New furnishings apply to newly generated towers, leaving older slots alone.

Daily, Practice and Endless use separate personal scores and standard equipment. Daily uses UTC and a versioned seed. Endless cycles existing stages with capped enemy durability increases. Tower maps share the base fortress and differ in paths, pads, palette, scenery details and wave mechanics. Current lane changes occur at wave boundaries. Tests force stage completion and do not establish gameplay balance.

## Production release · December 14, 2026

Vercel production deployment dpl_81xHhu3JSUyiX4uGpC5TCUbrc3AM serves [Voxel Earth](https://voxel-earth.vercel.app) and [the original domain](https://voxel-earth-7c32af.vercel.app). The previous deployment was dpl_CHWyDc5GzBfPXw69ewaYmT9bTwvX.

Desktop realm and village checks passed locally. The realm fixture passed on the verified preview copy in emulated landscape touch. The public site passed the clean touch check including a disposable legacy save migration. Graphify rebuilt the code graph with 2,531 nodes and 7,431 edges.
