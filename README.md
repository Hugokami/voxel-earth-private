# Voxel Earth

## Neighborhood routes

Downtown Loop, Avenue Circuit and North Link are available in both modes. The highlighted route changes at midnight UTC; manually choose any course from the route board. Retry repeats the same route. Course bests are stored locally; existing Downtown Loop and assisted records still count, and the same Wallet achievement cannot pay twice. On a first Courier run, walk to Dispatch, collect parcels, and confirm **Start timer** when ready. Later runs start timing at pickup.

Choose **Classic**, **Fragile** (protect cargo condition), **Express** (shorter, route-specific deadlines), or **Multi-drop** (choose your stop order) before choosing a route. Each job and route keeps separate bests; assisted records are still separate. The Wallet shares the existing Courier medal cap across every job and route, so completing another job cannot repeat a claimed medal reward.

- **Courier Run:** Collect three parcels at City Dispatch, then visit Station Locker, Market Cart and Workshop Drop in order. The 75-second timer starts at pickup and pauses with the game. Finish for a medal and a browser-local best time.
- **Landmark Hunt:** Record Weather Tower, Glasshouse and Clock Shelter in any order. No timer. A stamp card shows what you have found, and the arrow points toward the closest remaining landmark.
- Follow the proximity marker, press the configured Action key (E by default), or tap the on-screen action. Both modes start on foot in Metropolis and leave existing Creative and Survival saves untouched.
- Run `node bench/run.mjs neighborhood desktop` and `node bench/run.mjs neighborhood touch` for full-route checks. The touch profile is emulated, not physical-device testing.

## Island and Circuit update · December 16, 2026

The main launcher opens Battle Royale or Racing. The standard competitive session skips saved sandbox terrain. Legacy world URLs can still load a specific save. Career, vehicle paint and best laps are local to this browser and domain.

- **Battle Royale** starts with 29 AI rivals. Adjust their movement speed in Settings. The full map shows the four outer districts. Look for an underground annex through the east side of the starter mine. Moving freight, festival caches and weather fronts rotate during a match. Drive through festival crates to refill nitro. The results screen offers accelerated map playback and a live map of remaining rivals.
- **Racing** offers eight circuits. Choose an event and vehicle before selecting a course. Touge and Hyperloop use dedicated routes. Time Attack stores a ghost for each car and track. Checkpoint Rush grants nine seconds per gate. Drift King requires 900 points. Elimination drops the last driver every 22 seconds. In Endurance, slow below 75 km/h at the gantry to refresh tires. Championship uses the four original circuits and saves round progress. Reset returns to the last gate.
- **Racing:** Three amber lanes replace the old pickup grid. Drive cleanly through two marked gates, then press **F** or tap **Pixel Shift** for a short, steerable burst. Nitro remains separate. Lantern Market Run’s 33-meter deck has a wider teal outside line and a shorter, narrower amber inside line around the hairpin; the amber exit gate charges Shift. Hold **Space** or the touch **Brake** while steering to drift, then release to bring the car back in line. The results compare your largest sector loss against a prior clean lap in the same car, course, format and start type. **Set a Ghost** starts a clean one-lap Time Attack; **Race My Best** uses its saved replay. Results and ghosts stay in this browser.
- **Cinder Coast Circuit** is a separate island in Grand Prix and Time Attack. The teal dry line avoids the orange lava runoff. Lava steadily drains the car's race-only health; if it breaks down, it returns to the last checkpoint without losing credits, but that run cannot set a clean record. The basalt tunnel is drivable; its clean diamond exit earns **Thermal Draft** in Signature.
- **Signature Racing** is an opt-in rules choice in Grand Prix and Time Attack. Classic remains the default. Choose a car for its handling trade-off and ability, not a tier upgrade. Clean marked gates fill two charges. The diamond lane loads the course ability once each lap; otherwise the same F key or touch ability button uses your car's move. Nitro and active abilities do not stack. Classic records and Signature records are separate.
- **Wallet** is the same browser-local credit balance on the launcher, under Pause in every current mode, and on Racing, Battle Royale and Neighborhood results. It rolls in the earlier workshop balance on first use. Your signal finish changes the racing dash, neighborhood beacon and pause badge, with no gameplay advantage. Courier Run awards up to 115 CR across first medal wins (40 Bronze, 75 Silver, 115 Gold total), and the first full Landmark Hunt awards 85 CR. Existing route bests count; retrying the same achievement does not pay twice. Creative and Survival keep their own gameplay items and do not mint credits. Buy and equip vehicle silhouette kits, Racing trails, or a Meridian Compass for Courier; those wallet items never change vehicle stats. Assisted Courier times are stored separately from standard times.
- **Career** tracks your progress inside the Wallet. It stores results, the vehicles you have driven, trim purchases and badges. Daily and weekly goals reset at UTC day and Monday boundaries. Earn 1,200 XP during a 90-day season to unlock the seasonal trim. Rim and paint customization depends on named parts in the selected car model.
- **Verification** uses `node --test *.test.mjs`, `node bench/run.mjs clean desktop` and `node bench/run.mjs clean touch`. The older smoke routes cover the previous launcher. The race controller tests supply checkpoint positions directly.

## Local setup and legacy worlds
Serve this folder with a static HTTP server and open index.html. For example, run npx serve . from this directory. The assets directory must stay beside index.html.
The current index.html and js modules are the source of truth. The included design spec predates several game modes. See [the implementation plan](IMPLEMENTATION_PLAN.md) for upcoming work.

Creative and Survival world data use separate IndexedDB records on this origin. Existing localStorage worlds are read when no database revision exists. The first successful save commits the migrated world. Earlier localStorage copies remain unchanged. The active revision and up to three predecessors share unmodified edit sections. Loading tries earlier revisions if a section is missing. Preferences, map markers, drift records and challenge progress still use localStorage. Export World Backup in the system menu downloads the current world as JSON. Current exports include world navigation and a SHA-256 checksum. My worlds can import a backup as a separate copy. Keep your original file until you have opened the copy and verified its contents. Workshop progress, controls and player achievements stay in this browser on this origin. Moving a world to another site does not transfer that profile.

## Local build controls

- Open My worlds to create, rename or duplicate a slot. Choose a seed and terrain template for a new Creative world.
- Open Build Tools from Creative inventory. Preview your selection before applying it. Backspace undoes an edit and Shift + Backspace redoes it.
- In Survival, place a bed to set home or use a sleeping bag for one respawn. Approach a lost pack and use R or tap its marker to retrieve it. Hardcore death permanently changes the world to spectator access.
- Choose Tower Defense and switch between Citadel and Frozen Reactor before starting the first wave. Continuing a campaign restores the saved map.
- Under Settings, choose Controls and sound, then Keyboard shortcuts. Select a mode and action, then press a key. Occupied keys swap. Escape cancels. On-screen hints still describe the defaults.
- Open Workshop and select Player profile to see achievements and choose a badge color. Every 100 XP earns a level. The first three level increases unlock additional colors.


For local browser checks and repeatable performance runs see [bench/README.md](bench/README.md).
Production: https://voxel-earth-7c32af.vercel.app
The current release also includes default build mode (B toggles destroy), Grand Hotels, London Bridge, cherry trees, and a two-station bullet train.

## December 13 playtest additions

- In Creative, use **Build Tools → Copy → Preview → Confirm**. Reopen the panel and expand **Blueprint library** to save the clipboard or download its JSON. Importing loads the clipboard. Select a destination and preview before confirming. Select both player-built transit endpoints. Factory windows stay in their original world. Retract extended pistons before exporting. Existing blueprint names are protected from accidental overwrites.
- Use **Photo mode** in an open world. Drag to look, adjust lens, exposure, focus, blur and grade, then save the PNG. Creative supports movement within 64 blocks using WASD and Q/E or the on-screen buttons. Add two or more frames to play a camera path during that session. Photo time and rain changes are temporary. Survival holds the camera in place.
- In **My worlds**, choose **Custom** to set terrain, buildings, forests, cave and ruin density, starting weather, spawn X/Z, day length and creature density. New Metropolis and Custom city towers have furnished floors. Walk along the central aisle to the cyan elevator pad. Press E or tap Action to choose a floor. A blocked arrival pad or blocked aisle cancels travel.
- **Travel map** can save up to 64 named pins, remember eight recent waypoint arrivals, zoom and show explored sectors. Tap the map, enter a name, then save the pin. Creative allows travel to a clear surface. Survival offers navigation only.
- In Survival, natural weather advances during play. After discovering an expedition, spend 8–15 minutes exploring to qualify for a regional offer. Open the Field Journal to track, dismiss or rediscover an offer. Active fights pause the event timer.
- In **Workshop**, select a challenge then **Challenge runs**. Daily runs use the UTC date and standard equipment. Practice selects one stage. Endless reshuffles layouts or repeats the defense campaign on a new map with stronger enemies. These runs keep separate personal scores. Campaign credits and saves stay unchanged.
- In the first Tower Defense campaign briefing, choose **Choose map** to select one of seven arenas. Start a new campaign to change maps after the first wave.

## Survival villages and field stations

New Survival worlds have ten village styles. Head toward Willowbrook's windmill and interact at the well or near a resident. The market opens during the day. Build the mill path and orchard irrigation, trade wood for copper to raise reputation, then finish the glasshouse. Protect the irrigation channel and return after a minute of active play for the first harvest. The glasshouse protects the orchard during winter. The village menu also controls season length and frost penalties. The travel map includes visited districts. Older worlds keep their original village terrain.

Open the crafting screen and choose **Pack**. Select a stack, optionally choose **Split**, then tap its destination. You can drag stacks, search, favorite, sort or equip a catalog item in your selected hotbar slot. Extra items stay available to use and refill the 27 slots when you reopen the pack.

At a placed crafting table, choose **Stations** to build a furnace, advanced furnace or camp stove. After construction, open Stations anywhere to start a batch or collect output. Each station holds one job. Leave the menu to advance the timer. Sand becomes glass, wood becomes coal, scrap becomes iron, and the advanced furnace alloys steel for beams. Bake two apples with one wood to make two meals. Eat them from the Stations panel.

For a grid recipe, tap it to fill the grid, then choose **Craft** or **Craft all**. Filters show recipes that fit the current grid when you choose **Can craft**. Missing materials include gathering hints.

### Equipment, skills and gardening

- Open **Survival → Skills** from the needs display. Every level after the first grants one point, up to 30. Each skill caps at three ranks. Refund a rank with the minus button. Skill points belong to the world. Workshop credits do not purchase supplies.
- At a placed workbench open **Equipment**. Build the smithing table for armor and offhand items, the loom for backpacks and colors, the anvil for repairs and quality, or the altar for a single replaceable gem. Once built, use these tools from Equipment anywhere. Choose a slot, material and item, then equip it. An unequipped piece can be dismantled for one metal.
- Matching helmet, coat, greaves and boots grant an extra 5% guard. Guard caps at 55%. Attacks apply difficulty, the legacy vest, combat ranks and guard multiplicatively, rounding up once. The last point of condition protects you before the piece breaks. Falls, hunger and drowning bypass guard and combat ranks. Removing a backpack preserves overflow. Replacement gear stays equipped when recovering a lost pack.
- Aim at grass or dirt with two clear blocks above it. Open the crafting screen and choose **Garden**. Spend two sticks on a rye bed. Reopen Garden while looking at the plot to harvest or improve it. Water within two blocks boosts growth. Bee boxes pollinate nearby beds within five blocks. Use an apple as fertilizer. After three growth cycles you can spend an emerald to switch to sunberries. Eat berries and honey in Garden, or bake rye at the camp stove.
- Summer extends daylight and winter can turn rain into snow. A glasshouse prevents frost on its bed. Auto harvesters hold up to 24 crops. A full bin leaves the next harvest standing. Distant beds calculate up to ten minutes of active growth on return using current local conditions.

### Field Journal and exploration

Open **Field Journal** (J) in Survival. Expand **First day** for optional guidance. **Travel and settlements** tracks villages, structure entrances, map pins and recent destinations. **Field records** includes discovered supplies, crafted recipes, nearby creature types, owned equipment and device achievements. Notes are saved in the current world. Story fragments through Broken Sky follow your shelter, settlement and expedition progress.

New generation 3 worlds include Whisper Court east of the starter ridge, Lantern Drift west of it and The Marigold northeast of Willowbrook. Explore within 27 blocks to record an entrance. Use the journal to set your waypoint. Each region varies the court gates, mine route and ship layout. Each site has a supply chest with one-time claims. Older world generators retain their layouts.

## Ancient gates in Survival

Open **Field Journal → Ancient gates** while standing on solid ground. The game saves your current location before traveling. Each realm has its own map, saved pins and block changes. Use the journal to return from anywhere or interact with the entry arch.

| Complete | Destination | Shrine reward | Refining one unit gives |
|---|---|---|---|
| Survey Camp | Ember Depths | Starstone | 2 steel |
| Sunken Observatory | Aether Isles | Aether crystal | 1 diamond |
| Frost Watch | Twilight Hollow | Moon spores | 4 slimeballs |
| Copper Relay | Abyssal Ocean | Abyss pearl | 2 emeralds |
| Attune all four shrines | Void Expanse | Voidstone | 4 gold |

Follow the waypoint and interact with the altar to receive three units and 75 XP once. Interact again to challenge its guardian. Stand in the mint squares before each countdown expires. Missing a pulse costs health outside Peaceful. Choose Retreat or leave the arena to start over. The first win awards 150 XP. Reloading ends an active trial and preserves completed trials.

Visiting Aether Isles and overcoming the Void Sovereign unlock the last two chapters of The Lost Civilization once you have completed the earlier chapters.
