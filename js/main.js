import {stepBrJetpack} from './br-jetpack.js';
import {createCreativeBlastFx} from './creative-blast-fx.js';
import {renderedMuzzle} from './rendered-muzzle.js';
import {furnish} from './room-details.js';
import {ProfileGeometry,Extrusion} from './profile-geometry.js';
import {destination,unlocked} from './realms.js';
import {safeLanding} from './gateway.js';
import {selectRealm} from './rural-world.js';
import {remember} from './field-log.js';
import {season} from './settlements.js';
import {garden} from './garden.js';
import {equipmentPanel} from './equipment-panel.js';
import {wear} from './equipment.js';
import {skillsPanel} from './skills.js';
import {showPack} from './pack-panel.js';
import {showStations} from './station-panel.js';
import {villageLife} from './village-life.js';
import {floorName,landing,liftAt} from './city-interiors.js';
import {restoreClimate,skies,advanceClimate} from './climate.js';
import {installPhoto} from './photo.js';
import {award} from './profile.js';
import {mappedCode,keyLabel,onKeymapChange} from './keymap.js';

import {createWuWaMinimap} from './minimap-wuwa.js';
import { BR_MAPS, RACING_WORLD } from './custom-maps.js';
import {racePicker} from './race-picker.js';
import {supportsSignatureRacing} from './race-pace.js';
import {syncRaceDashboardInstruments} from './race-hud-dashboard.js';
import {TRACK_SIGNATURES} from './race-signatures.js';
import {createGarageShowroom,getSavedPaintHex,applyVehicleAppearance} from './garage-showroom.js';
import {appearancePaintHex,equippedVehicleAppearance,stockAppearance} from './vehicle-appearance.js';
import {BR_WEAPONS} from './gunplay-models.js';
import {buildArchitecturalPbrAtlas} from './pbr-atlas.js';
import {createCreativeSandboxController} from './creative-sandbox.js';
import {metroStations,safeMetroPlatform,atMetroPlatform,nearestMetroStation,stoppedMetroTrain,nextMetroStation} from './metropolis-rail.js';
import {LOOP_COACH_PITCH,metroLoopDistance,metroLoopPose,metroLoopState,metroLoopStops,metroLoopArticulates,stepMetroLoop} from './metropolis-loop.js';
import {makeMetropolisLoopArt} from './metropolis-loop-art.js';
import {createMetroCoachCabin,METRO_COACH_DIMENSIONS} from './metropolis-coach-cabin.js';
import {METROPOLIS_TWIN_LIFT,twinSpireClearBay,twinSpireOpenLanding} from './metropolis-building-interiors.js';
import {createCreativeTowerLift,towerLandingClear} from './creative-tower-lift.js';
import {LIGHTWORKS_SITE,lightworksClearBay,lightworksOpenPortal} from './metropolis-lightworks.js';
import {createMeridianLightworksControls,lightworksFreightDefinition} from './meridian-lightworks-controls.js';
import {createMeridianLightworksArt} from './meridian-lightworks-art.js';
import {createEnvFx,advanceEnvFx} from './env-fx.js';
import {bakeOutdoorReflections,OUTDOOR_COLOR_OUTPUT} from './outdoor-visuals.js';
import {slotKey,installLibrary,readBackup,exportWorld} from './world-library.js';
import {planWorldEdit,protectsRealmLandmark} from './world-authoring.js';
import {terrainFor} from './world-presets.js';
import {preferences,installPreferences} from './preferences.js';
import {history as buildHistory} from './build-tools.js';
import {installBuilder} from './build-panel.js';
import {createSpectator} from './spectator.js';
import {difficulties,damageRate,needsState,tickNeeds,leaveGrave,recoverGrave} from './survival-needs.js';
import {loadGraphics,graphicsPanel,preset,levels,sceneSampleCount} from './graphics.js';
import {iceCamp} from './field-season.js';
import {worldStore,validateBackup} from './world-store.js';
import { createDriftRun } from './drift-run.js';
import {raceSlideIntent,raceCoastDrag,steerRaceCar} from './race-drift.js';
import { createFieldLife, readFieldData } from './field-life.js';
import {initLauncher,showLoader,hideLoader,stripRetiredModeLinks} from './launcher.js';
import { reticle, getAimSensitivity, setAimSensitivity } from './reticle.js';
import { createBrFrameBudget, createBrPressBuffer } from './br-frame-pacing.js';
import { stick } from './challenge-rules.js';
import {installCareer,savedKit,savedCarOwnership,tuneFleet} from './career.js';
import {soloVehicleSpec,ownsVehicle,vehicleCatalog,equippedVehicleId,canSelectFleetVehicle,fleetVehicleLabel,vehiclePrice,formatCredits} from './economy-rules.js';
import {creativeCarOffers,creativeCarSpec,garageCreativeTrialRoute} from './creative-test-cars.js';
import {creativeDryPose,creativeCarWet,findCreativeRecoveryPose,createCreativeStuckCue} from './creative-car-recovery.js';
import {createTankRecoveryControls} from './tank-recovery-controls.js';
import {creativeApronCarStepY} from './creative-apron-car-step.js';
import {createControlTap,isControlCode} from './desktop-cursor.js';
import {LEGACY_PLAY_BOUNDS,METROPOLIS_CREATIVE_BOUNDS,creativePlayBounds,clampPlayAxis,insidePlayBounds,allowPlayChunk} from './creative-expanded-bounds.js';
import {creativeExpandedConfig} from './creative-expanded-terrain.js';
import {METROPOLIS_APRON_SITES,getMetropolisCreativeTerrain} from './metropolis-creative-apron.js';
import {getMetropolisInteriorTerrain,getMetropolisInteriorBlock} from './metropolis-building-interiors.js';
import {metroInteriorFaceStyle,metroInteriorMeshChunk} from './metropolis-interior-mesh.js';
import {PHANTOM_SPEC} from './phantom-spec.js';
import {createPhantomPhase,phantomMayPhase,PHANTOM_PHASE} from './phantom-phase.js';
import {setVehicleStyle} from './wallet-models.js';
import {blocked as competitionBlocked} from './competition.js';
import {canOfferBrVehicle,createBrVehicleEntry} from './br-vehicle-entry.js';
import { createRoadCombat } from './road-combat.js';
import { createArchive, freshArchive, readArchive } from './archive.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {createUtilityHelicopterArt} from './utility-helicopter-art.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from '/assets/three-r160/examples/jsm/libs/meshopt_decoder.module.js';

import {
  PISTON_DIRS, CHUNK, GENERATED_HEIGHT, CITY_HEIGHT, H, FLIGHT_CEILING, WATER_Y,
  B, districtBlocks, districtColors, BUILD_CATALOG,
  hash2, hash3, smooth, noise2, fbm,
  TILE, PAD, CELL, ATLAS_COLS, ATLAS_ROWS, getBlockTile,
  mod256, getCityTheme, isCityHubAt, getBiome as creativeBiome, hotelSites, raceCourses,
  RAIL_STATIONS, NS_RAIL_STATIONS, getNextExpressStation,
  getTerrainInfo as creativeTerrain, computeBlockWithInfo as creativeBlock
} from './world.js';
import {ruralTerrain,ruralBlock,ruralBiome,survivalSpawn,starterVillage,configureRural,townAt,localSpoils} from './rural-world.js';
import {forwardChunks,chunkDetail as defaultChunkDetail,streamPriority} from './chunk-streaming.js';
import { createTravelMap } from './travel.js';
import {readSurvival,survivalBonuses,ores,restoredHealth} from './survival-rules.js';
import {createSurvivalWorld} from './survival-world.js';
import {AudioEngine,installGameplayAudioUnlock} from './audio.js';
import {createFootstepCadence,footstepSurface} from './footstep-foley.js';
import { buildChunkGeometry } from './mesher.js';
import { brFacadeShader } from './br-facade.js';
import {westAnnexFragment} from './br-west-boulevard-finish.js';
import { WEAPON_SPECS, buildWeaponMesh, WeaponSystem } from './weapons.js';
import { MobSystem,prepareMobFaces } from './mobs.js';
import { RedstoneEngine } from './redstone.js';
import { RESOURCE_DEFS, CRAFT_RECIPES, CraftingAndLoot, recipeGrid, gridMatches } from './crafting.js';
const IS_MOBILE = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints > 0 && window.innerWidth <= 920);
const worldUrl = new URL(location.href);
if(stripRetiredModeLinks(worldUrl))history.replaceState(null,'',worldUrl);
const ruralWorld = worldUrl.searchParams.get('world') === 'survival';
const sandboxSession=['launch','world','slot','legacy'].some(key=>worldUrl.searchParams.has(key));
const slotId=worldUrl.searchParams.get('slot');
if(slotId!==null&&!/^[a-f0-9]{32}$/.test(slotId)){location.replace(location.pathname);throw Error('Invalid world slot');}
let villageGeneration=1,worldSeed=null,landscape=null,worldTemplate,terrainOptions,savedNavigation;
let standardEarth=!ruralWorld;
let creativeTowerLift=null,creativeTowerLiftTerrain=false;
let creativeLightworks=null,creativeLightworksTerrain=false,creativeLightworksFreight=false;
const towerShaft=METROPOLIS_TWIN_LIFT.shaft;
const lightworksRiding=()=>creativeLightworksFreight&&creativeLightworks?.riding;
function allowLightworksTravel(){
  if(!lightworksRiding())return true;
  showPrompt('Exit the Lightworks lift at a floor first.',2);
  return false;
}
let activeCustomMap = null;
import {fleetSites} from './fleet-sites.js';
import {parking,roadSampler} from './parking.js';
let activeBrMap = BR_MAPS[0];
let getTerrainInfo = ruralWorld ? ruralTerrain : creativeTerrain;
let computeBlockWithInfo = ruralWorld ? ruralBlock : creativeBlock;
let getBiome = (...args) => activeCustomMap ? activeCustomMap.name : (ruralWorld ? ruralBiome : creativeBiome)(...args);
document.body.classList.toggle('rural-world',ruralWorld);
document.body.classList.toggle('world-authoring',sandboxSession);
const RENDER_PRESETS = [
  { label: 'LOW', foot: 8, flight: 12, train: 14, fog: 0.0026, upload: 5, inFlight: 12 },
  { label: 'NORMAL', foot: 14, flight: 24, train: 30, fog: 0.0014, upload: 8, inFlight: 24 },
  { label: 'HIGH', foot: 22, flight: 38, train: 44, fog: 0.0008, upload: 12, inFlight: 36 },
  { label: 'EXTREME', foot: 34, flight: 56, train: 64, fog: 0.00038, upload: 18, inFlight: 56 }
];
const compactDevice = IS_MOBILE || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
function savedDistance(){try{return localStorage.getItem('ve_render_dist');}catch{return null;}}
let renderPreset = Math.max(0, Math.min(3, Number(savedDistance() ?? (compactDevice ? 0 : 1))));
const getRenderRadii = () => RENDER_PRESETS[renderPreset] || RENDER_PRESETS[1];
const audio = new AudioEngine();
/* ============================================================
   2. 4X SUPERSAMPLED ARCHITECTURAL PBR TEXTURE ATLAS
   ============================================================ */
let rawTileCanvas = null;
let rawTilePx = TILE;

function buildMinecraftAtlas() {
  const { map, rawTileCanvas: rawCvs, tilePx } = buildArchitecturalPbrAtlas({ TILE, PAD, CELL, ATLAS_COLS, ATLAS_ROWS, THREE });
  rawTileCanvas = rawCvs;
  rawTilePx = tilePx;
  return map;
}

/* ============================================================
   3. 68x FASTER COLUMN-BASED INFINITE WORLD GENERATOR + O(1) CACHE
   ============================================================ */
const overworldEdits = new Map(),realmEdits=new Map();
let modifiedBlocks=overworldEdits,activeRealm=null,crossing=false;
function activateLayer(id){
  activeRealm=selectRealm(id);
  if(activeRealm&&!realmEdits.has(id))realmEdits.set(id,new Map());
  modifiedBlocks=activeRealm?realmEdits.get(id):overworldEdits;
  placedTNTs.clear();
  for(const [k,block] of modifiedBlocks)if(block===B.TNT)placedTNTs.add(k);
  postAllWorkers({type:'clearEdits'});
  postAllWorkers({type:'facings',entries:[...pistonFacings]});
  postAllWorkers({type:'edits',changes:[...modifiedBlocks]});
}
const placedTNTs = new Set();
const loadedChunks = new Map(); // "cx,cz" -> { cx, cz, data: Uint8Array, mesh, lampMesh }
const pistonFacings = new Map();
const importedChunks = new Map(); // "cx,cz" -> { height, data: Uint8Array }
let activeCreativeApron=null,creativeOpenTerrain=false;
import {createCreativeApron,creativeApronContains,creativeApronColumn,creativeApronVoxel,generateCreativeApronChunk,
  creativeApronCarStepArea} from './creative-expanded-terrain.js';
function creativePackedSupport(x,z){
  return creativeApronContains(activeCreativeApron,x,z)||importedChunks.has(Math.floor(x/CHUNK)+','+Math.floor(z/CHUNK));
}

const PACK_DEFS = {
  midtown: { url: 'assets/midtown.bin.gz', x0: 1024, x1: 1600, z0: 1024, z1: 1600, promise: null },
  futurecity: { url: 'assets/future_city.bin.gz', x0: 1024, x1: 1600, z0: 1792, z1: 2368, promise: null },
  shibuya: { url: 'assets/shibuya.bin.gz', x0: -1536, x1: -960, z0: -1536, z1: -960, promise: null },
  worldofworlds: { url: 'assets/world_of_worlds.bin.gz', x0: 2048, x1: 2624, z0: 256, z1: 832, promise: null }
};

import {reshapeCompounds} from './footprints.js';
import {fitCircuit} from './circuit-bed.js';
import {volcanicRaceUsesPrefab,volcanicTunnelAt} from './volcanic-racing-world.js';
import {raceWorldFor,raceCourseSupportsFormat,raceWorldMatches,cinderChaseFraction} from './cinder-racing.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from './br-service-road.js';
import {withMeridianEast,prepareMeridianEast,clampBrArea,brMapContains} from './br-meridian-east.js';
import {createHeavyVehicleDrive} from './heavy-vehicle-drive.js';
import {isOutsideZone} from './br-zone.js';
import {withBrEntryways,prepareBrEntryways} from './br-entryways.js';
import {prepareMeridianDoors} from './meridian-doors.js';
import {applyOldvaleCompoundRefit} from './oldvale-compound-refit.js';
import {withCreativeMeridianShop,applyCreativeMeridianShop,sameCreativeMeridianShop} from './meridian-shop-world.js';
import {BR_MERIDIAN_ROWHOUSE_PILOT,withBrMeridianRowhouse,applyBrMeridianRowhouse,sameBrMeridianRowhouse} from './meridian-br-rowhouse.js';
import {withMeridianCityRoads,applyMeridianCityRoads,sameMeridianCityRoads} from './meridian-br-city-roads.js';
import {activateBehindLoader,createBrLaunchGate,eastQuayWarmTargets,optionalWarmModel,quayWarmCarIndex,warmEastQuayFrame} from './br-render-warmup.js';
const brLaunchGate=createBrLaunchGate();
const blocked=()=>brLaunchGate.pending||competitionBlocked();
let brVehicleEntry=null;
import {packedCarFloor,brCarSupport,brCarLeadClear,brChaseFraction} from './br-car-support.js';
async function loadImportedPack(url) {
  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const buf = await new Response(resp.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x5856434D) throw new Error('Invalid city pack');
    const cx0 = dv.getInt32(4, true), cz0 = dv.getInt32(8, true);
    const cw = dv.getUint32(12, true), cd = dv.getUint32(16, true);
    let off = 24;
    const u8 = new Uint8Array(buf);
    const decoded = new Map();
    for (let dz = 0; dz < cd; dz++) {
      for (let dx = 0; dx < cw; dx++) {
        const chH = dv.getUint16(off, true); off += 2;
        const len = chH * 256;
        const key = `${cx0 + dx},${cz0 + dz}`;
        if (off + len > buf.byteLength) throw new Error('Incomplete city pack');
        decoded.set(key, { height: chH, data: u8.subarray(off, off + len) });
        off += len;

      }
    }
    if(activeCustomMap?.packUrl===url){
      reshapeCompounds(decoded,activeCustomMap,B);
      prepareBrServiceRoad(decoded,activeCustomMap,B);
      prepareBrDrivingRoads(decoded,activeCustomMap,B);
      if(activeCustomMap.eastDistrict&&!prepareMeridianEast(decoded,activeCustomMap,B))throw Error('East Quay would overwrite imported terrain');
      if(activeCustomMap.brEntrywaysRevision)activeCustomMap.brOpenEntries=prepareBrEntryways(decoded,activeCustomMap,B);
      prepareMeridianDoors(decoded,activeCustomMap);
      if(activeCustomMap.circuit){
        if(activeCustomMap.raceBed){
          if(!volcanicRaceUsesPrefab(activeCustomMap,activeCustomMap.circuit))throw Error('Invalid prefit Racing terrain');
        }else await fitCircuit(decoded,activeCustomMap.circuit,THREE,()=>new Promise(done=>setTimeout(done,0)));
      }
    }
    if(activeCustomMap?.packUrl===url&&activeCustomMap.creativeApron){
      activeCreativeApron=createCreativeApron(activeCustomMap,decoded);
      postAllWorkers({type:'creativeApron',apron:activeCreativeApron});
    }
    const prepared=activeCustomMap?.packUrl===url?
      applyOldvaleCompoundRefit(applyMeridianCityRoads(applyBrMeridianRowhouse(applyCreativeMeridianShop(decoded,activeCustomMap),activeCustomMap),activeCustomMap,B),activeCustomMap):decoded;
    for (const [key, chunk] of prepared) importedChunks.set(key, chunk);
    for (const key of prepared.keys()) {
      pendingMeshUploads.delete(key);
      if (workerInFlight.has(key)) invalidChunkBuilds.add(key);
      const resident = loadedChunks.get(key);
      if (resident) stalePackChunks.add(key);
    }

    lastCenterCX = Infinity;
    return true;
  } catch (err) {
    console.warn('Failed to load imported pack:', err);
    return false;
  }
}
async function activateCustomWorldPack(mapCfg,{creativeMetropolis=null}={}) {
  roomDetails.reset();
  const openTerrain=(!mapCfg&&!sandboxSession&&!ruralWorld&&!landscape&&
    typeof creativeMetropolis?.terrain==='function'&&typeof creativeMetropolis?.block==='function');
  const liftWasOpen=creativeTowerLiftTerrain;
  creativeTowerLiftTerrain=false;
  if(openTerrain&&creativeMetropolis.liftShaft===true){
    // Never cut the shaft until its cabin and all collision gates exist.
    // Missing lift UI should leave the full staircase route playable.
    try{creativeTowerLiftTerrain=prepareCreativeTowerLift()===true;}
    catch(error){console.warn('Twin Spires lift unavailable; shaft stays sealed.',error);}
  }
  if(liftWasOpen&&!creativeTowerLiftTerrain)creativeTowerLift?.resetSession();
  if(creativeLightworksTerrain)creativeLightworks?.resetSession();
  creativeLightworksTerrain=Boolean(openTerrain&&creativeMetropolis.lightworks===true);
  creativeLightworksFreight=false;
  if(creativeLightworksTerrain){
    try{creativeLightworksFreight=prepareCreativeLightworks()===true;}
    catch(error){console.warn('Lightworks freight lift unavailable; use the stairs.',error);}
  }
  if(openTerrain){
    getTerrainInfo=creativeLightworksTerrain
      ?(x,z)=>creativeMetropolis.terrain(x,z,creativeTowerLiftTerrain,true,creativeLightworksFreight)
      :creativeTowerLiftTerrain?(x,z)=>creativeMetropolis.terrain(x,z,true):creativeMetropolis.terrain;
    computeBlockWithInfo=creativeMetropolis.block;
  }else if(creativeOpenTerrain){getTerrainInfo=creativeTerrain;computeBlockWithInfo=creativeBlock;}
  creativeOpenTerrain=openTerrain;
  if (!mapCfg) {
    activeCustomMap = null;
    activeCreativeApron=null;
    importedChunks.clear();
    for (const key of [...loadedChunks.keys()]) disposeChunk(key);
    pendingMeshUploads.clear();
    for (const key of workerInFlight) invalidChunkBuilds.add(key);
    stalePackChunks.clear();
    postAllWorkers({ type: 'customMap', active: false });
    wuwaMinimap?.resetDefaultMap?.();
    lastCenterCX = Infinity;
    return true;
  }
  if (activeCustomMap?.id === mapCfg.id && activeCustomMap.packUrl===mapCfg.packUrl &&
      activeCustomMap.circuit?.id===mapCfg.circuit?.id && activeCustomMap.raceBed===mapCfg.raceBed &&
      activeCustomMap.brEntrywaysRevision===mapCfg.brEntrywaysRevision &&
      activeCustomMap.circuit?.mechanicsRevision===mapCfg.circuit?.mechanicsRevision &&
      activeCustomMap.eastDistrict===mapCfg.eastDistrict && activeCustomMap.brFacade===mapCfg.brFacade &&
      activeCustomMap.creativeApron?.revision===mapCfg.creativeApron?.revision &&
      sameCreativeMeridianShop(activeCustomMap,mapCfg)&&importedChunks.size > 0&&
      sameMeridianCityRoads(activeCustomMap,mapCfg)&&sameBrMeridianRowhouse(activeCustomMap,mapCfg)) {
    await wuwaMinimap?.bakeFromImported(importedChunks, mapCfg,activeCreativeApron);
    return true;
  }
  activeCustomMap = mapCfg;
  activeCreativeApron=null;
  importedChunks.clear();
  for (const key of [...loadedChunks.keys()]) disposeChunk(key);
  pendingMeshUploads.clear();
  for (const key of workerInFlight) invalidChunkBuilds.add(key);
  stalePackChunks.clear();
  postAllWorkers({
    type: 'customMap', active: true,
    borderY: mapCfg.borderY ?? 18,
    borderBlock: mapCfg.borderBlock ?? B.GRASS,
    waterY: mapCfg.waterY ?? 20
  });
  const ok = await loadImportedPack(mapCfg.packUrl);
  if (!ok) throw Error(`Failed to load world pack: ${mapCfg.packUrl}`);
  await wuwaMinimap?.bakeFromImported(importedChunks, mapCfg,activeCreativeApron);
  lastCenterCX = Infinity;
  return true;
}
function ensureCityPack(key) {
  if(!standardEarth || activeCustomMap)return Promise.resolve(false);
  const def = PACK_DEFS[key];
  if (!def) return Promise.resolve();
  if (!def.promise) def.promise = loadImportedPack(def.url).then(ok => {
    if (!ok) {
      def.retryAfter = performance.now() + 10000;
      def.promise = null;
    }
    return ok;
  });
  return def.promise;
}
function checkProximityPacks(px, pz, heading = null, speed = 0) {
  if(!standardEarth || activeCustomMap)return;
  const lookAhead = heading === null ? 0 : Math.abs(speed) * 3;
  const nextX = px - Math.sin(heading ?? 0) * lookAhead;
  const nextZ = pz - Math.cos(heading ?? 0) * lookAhead;
  for (const key in PACK_DEFS) {
    const d = PACK_DEFS[key];
    if (d.promise || performance.now() < (d.retryAfter || 0)) continue;
    if (Math.max(px,nextX) >= d.x0 - 550 && Math.min(px,nextX) <= d.x1 + 550 &&
        Math.max(pz,nextZ) >= d.z0 - 550 && Math.min(pz,nextZ) <= d.z1 + 550) ensureCityPack(key);
  }
}

function getBlock(x, y, z, terrain = null) {
  x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
  if (y < 0 || y >= H) return B.AIR;
  const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
  const chunkKey = `${cx},${cz}`;
  const ch = loadedChunks.get(chunkKey);
  if (ch && ch.data && y*CHUNK*CHUNK<ch.data.length) {
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    return ch.data[lx + lz * CHUNK + y * CHUNK * CHUNK] ?? B.AIR;
  }
  const k = `${x},${y},${z}`;
  if (modifiedBlocks.has(k)) return modifiedBlocks.get(k);
  return baseBlock(x,y,z,cx,cz,terrain);
}
function baseBlock(x,y,z,cx,cz,terrain){
  const imp = importedChunks.get(cx + "," + cz);
  if (imp) {
    if (y >= imp.height) return B.AIR;
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    return imp.data[lx + lz * CHUNK + y * 256] ?? B.AIR;
  }
  if (activeCustomMap) {
    const apron=activeCreativeApron&&creativeApronColumn(activeCreativeApron,x,z);
    if(apron)return creativeApronVoxel(apron,y);
    const by = activeCustomMap.borderY ?? 18, bb = activeCustomMap.borderBlock ?? B.GRASS, wy = activeCustomMap.waterY ?? 20;
    return y < by - 1 ? B.STONE : (y === by - 1 ? bb : (wy > by && y <= wy ? B.WATER : B.AIR));
  }
  if (y >= CITY_HEIGHT) return B.AIR;
  const ti = terrain ?? getTerrainInfo(x, z);
  return y >= (ti.inCity ? CITY_HEIGHT : GENERATED_HEIGHT) ? B.AIR : computeBlockWithInfo(x, y, z, ti);
}
function isStaticVoxelSolid(x, y, z) { const b = getBlock(x, y, z); return b!==B.OAK_LEAVES && b!==B.SPRUCE_LEAVES && b !== B.AIR && b !== B.WATER && b !== B.RAIL && b !== B.BOOST_RAIL && b !== B.BRAKE_RAIL && b !== B.REDSTONE && b !== B.TORCH && b !== B.REDSTONE_TORCH && b !== B.PRESSURE_PLATE; }

function towerDoorRange(x,z){return creativeTowerLiftTerrain&&x>=towerShaft.minX&&x<towerShaft.maxX&&
  z>=towerShaft.thresholdZ&&z<towerShaft.thresholdZ+1;}
function isSolid(x,y,z){
  return (towerDoorRange(x,z)&&creativeTowerLift?.doorVoxel(Math.floor(x),Math.floor(y),Math.floor(z)))||
    (creativeLightworksFreight&&creativeLightworks?.doorVoxel(Math.floor(x),Math.floor(y),Math.floor(z)))||
    isStaticVoxelSolid(x,y,z);
}

// Overhang-safe ground height finder: starts from refY+2 and scans DOWN so streetlamps/bridges/trees overhead NEVER block cars!
function getFloorUnder(x, z, refY) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const cx = Math.floor(xi / CHUNK), cz = Math.floor(zi / CHUNK);
  const key = cx + ',' + cz;
  const cells = loadedChunks.get(key)?.data ?? (modifiedBlocks.size ? null : importedChunks.get(key)?.data);
  if (cells) {
    const column = xi - cx * CHUNK + (zi - cz * CHUNK) * CHUNK;
    const stride = CHUNK * CHUNK;
    const top = Math.min(cells.length / stride - 1, Math.floor(refY) + 2);
    for (let y = top; y >= 0; y--) {
      const id = cells[column + y * stride];
      if (id !== B.AIR && id !== B.WATER && id!==B.OAK_LEAVES && id!==B.SPRUCE_LEAVES) return y + 1;
    }
    return WATER_Y;
  }
  const imported = importedChunks.get(cx + ',' + cz);
  const apron=activeCreativeApron&&creativeApronColumn(activeCreativeApron,xi,zi);
  if(apron&&!modifiedBlocks.size&&refY>=0)return Math.min(apron.height,Math.floor(refY)+3);
  const terrain = (imported || activeCustomMap) ? null : getTerrainInfo(xi, zi);
  const height = modifiedBlocks.size ? H : imported?.height ?? (activeCustomMap ? Math.max((activeCustomMap.maxY || 80) + 8, 32) : (terrain.inCity ? CITY_HEIGHT : GENERATED_HEIGHT));
  const startY = Math.min(height - 1, Math.floor(refY) + 2);
  for (let y = startY; y >= 0; y--) {
    const id = getBlock(xi, y, zi, terrain);
    if (id !== B.AIR && id !== B.WATER && id!==B.OAK_LEAVES && id!==B.SPRUCE_LEAVES) return y + 1;
  }
  return activeCustomMap ? (activeCustomMap.borderY ?? WATER_Y) : WATER_Y;
}
function getTopGroundY(x, z) { return getFloorUnder(x, z, H - 1); }
function brPackedFloor(x,z,refY){
  const xi=Math.floor(x),zi=Math.floor(z),key=(xi>>4)+','+(zi>>4),pack=importedChunks.get(key);
  if(!pack)return null;
  const resident=!stalePackChunks.has(key)&&loadedChunks.get(key)?.data;
  return packedCarFloor(resident||pack.data,(xi&15)+(zi&15)*16,refY,B);
}

/* ============================================================
   4. RENDERER, 4x MSAA HDR COMPOSER, PMREM & LIGHTING
   ============================================================ */
const wrap = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.reuseVehiclePass=true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const creativeBlastFx=createCreativeBlastFx(scene);
const roomDetails=furnish(scene,(x,y,z)=>{
  // Never let the procedural dresser fit a second swinging gate in this shaft.
  if(towerDoorRange(x,z)&&creativeTowerLift?.isDoorwayVoxel(x,y,z)||
     creativeLightworksFreight&&creativeLightworks?.isDoorwayVoxel(x,y,z))return B.STEEL;
  const id=(x>>4)+','+(z>>4);
  return (loadedChunks.get(id)??importedChunks.get(id))?.data?.[(x&15)+(z&15)*16+y*256]??0;
},traceVoxels,cell=>creativeTowerLiftTerrain&&creativeTowerLift?.reservesBay(cell)||
  creativeLightworksFreight&&creativeLightworks?.reservesBay(cell),{
  reservesFurniture:cell=>creativeOpenTerrain&&twinSpireClearBay(cell)||creativeLightworksTerrain&&lightworksClearBay(cell),
  leaveOpen:door=>creativeOpenTerrain&&twinSpireOpenLanding(door)||creativeLightworksTerrain&&lightworksOpenPortal(door),
  exteriorReady:(x,z,width,span,axis)=>{
    // Do not render floating leaves before both jamb depths have terrain.
    for(const a of [-1,width])for(const n of [0,span-1]){
      const cx=(x+axis*a+(1-axis)*n)>>4,cz=(z+(1-axis)*a+axis*n)>>4;
      if(!loadedChunks.get(cx+','+cz)?.mesh)return false;
    }
    return true;
  }
});
scene.fog = new THREE.FogExp2(0x9bc7ef, 0.0019);
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.12, 2600);

const outdoorReflections = bakeOutdoorReflections(renderer);
scene.environment = outdoorReflections.texture;

let graphics=loadGraphics(compactDevice);
let qualityLevel=graphics.level;
const brFrameBudget=createBrFrameBudget();
const scenePixelRatio=()=>Math.min(window.devicePixelRatio||1,graphics.limit)*brFrameBudget.scale;
function resizeBrPlayfield(){
  const dpr=scenePixelRatio();
  renderer.setPixelRatio(dpr);
  composer?.setPixelRatio(dpr);
}

function createComposer() {
  const w = window.innerWidth, h = window.innerHeight;
  const dpr = scenePixelRatio();
  renderer.setPixelRatio(dpr); renderer.setSize(w, h);
  const samples=sceneSampleCount(graphics.samples,renderer.capabilities.maxSamples);
  if (graphics.bloom==='Off'&&!samples) return {comp:null};
  const rt = new THREE.WebGLRenderTarget(
    Math.floor(w * dpr), Math.floor(h * dpr),
    { type: THREE.HalfFloatType, samples }
  );
  const comp = new EffectComposer(renderer, rt);
  comp.readBuffer.vehicleScene=true;
  comp.setPixelRatio(dpr); comp.setSize(w, h);
  comp.addPass(new RenderPass(scene, camera));
  if(graphics.bloom==='Off'){
    const pass=new OutputPass();
    pass.needsSwap=false;
    comp.addPass(pass);
    return {comp};
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), graphics.bloom==='Bright'?.4:.28, 0.50, 0.90);
  const output = new OutputPass();
  // The blur passes only draw fullscreen triangles. Keep HDR, all five mips,
  // and MSAA on the scene but avoid a second full-size MSAA resolve for bloom.
  for(const target of [bloom.renderTargetBright,...bloom.renderTargetsHorizontal,...bloom.renderTargetsVertical]){
    target.depthBuffer=false;
  }
  const sample='gl_FragColor = texture2D( tDiffuse, vUv );';
  if('compositeOnly' in bloom && output.material.fragmentShader.includes(sample)){
    bloom.compositeOnly=true;
    output.uniforms.tBloom={value:bloom.renderTargetsHorizontal[0].texture};
    output.material.fragmentShader=output.material.fragmentShader
      .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse, tBloom;')
      .replace(sample, sample+' vec4 glow = texture2D(tBloom, vUv); gl_FragColor += glow * glow.a;');
  }
  // Output is always the final screen pass. No need to alternate HDR targets.
  output.needsSwap=false;
  comp.addPass(bloom);
  comp.addPass(output);
  return { comp, bloom };
}
let { comp: composer, bloom: bloomPass } = createComposer();

const hemiLight = new THREE.HemisphereLight(0xb5dcff, 0x4c4538, 0.78);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff4df, 2.45);
sunLight.castShadow = true;
const shRes = compactDevice ? 768 : 1536;
renderer.shadowMap.autoUpdate=false;
let lastShadowUpdate=-Infinity;
sunLight.shadow.mapSize.set(shRes, shRes);
sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 260;
const shS = 68;
sunLight.shadow.camera.left = -shS; sunLight.shadow.camera.right = shS;
sunLight.shadow.camera.top = shS; sunLight.shadow.camera.bottom = -shS;
sunLight.shadow.bias = -0.0009;
sunLight.shadow.normalBias = 0.055;
scene.add(sunLight); scene.add(sunLight.target);

/* ============================================================
   5. SKY, SQUARE SUN/MOON, CLOUDS & GERSTNER OCEAN
   ============================================================ */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: {
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
    uTopColor: { value: new THREE.Color(0x2869c7) },
    uHorizonColor: { value: new THREE.Color(0xa6d2f7) },
    uNightFactor: { value: 0.0 }
  },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform vec3 uSunDir; uniform vec3 uTopColor; uniform vec3 uHorizonColor; uniform float uNightFactor;
    varying vec3 vDir;
    float hash31(vec3 p){ p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
    void main(){
      vec3 d = normalize(vDir);
      vec3 sky = mix(uHorizonColor, uTopColor, pow(clamp(d.y, 0.0, 1.0), 0.55));
      float sd = max(dot(d, normalize(uSunDir)), 0.0);
      sky += vec3(1.0, 0.90, 0.68) * pow(sd, 24.0) * 0.32 * (1.0 - uNightFactor);
      float dusk = (1.0-smoothstep(0.0,0.36,abs(uSunDir.y)))*(1.0-smoothstep(0.0,0.48,abs(d.y)));
      sky += vec3(0.36,0.095,0.028)*dusk*(0.25+0.75*sd);
      if (uNightFactor > 0.15 && d.y > 0.02) {
        float s = hash31(floor(d * 180.0));
        if (s > 0.994) sky += vec3(0.9, 0.95, 1.0) * ((s - 0.994) / 0.006) * uNightFactor;
      }
      gl_FragColor = vec4(sky, 1.0);
      ${OUTDOOR_COLOR_OUTPUT}
    }
  `
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2350, 24, 16), skyMat);
scene.add(skyDome);

function makeCelestialDiscTex(isSun) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, isSun ? 6 : 12, 64, 64, 62);
  if (isSun) {
    g.addColorStop(0, 'rgba(255,253,242,1)');
    g.addColorStop(0.24, 'rgba(255,244,204,0.92)');
    g.addColorStop(0.55, 'rgba(255,204,120,0.28)');
    g.addColorStop(1, 'rgba(255,180,80,0)');
  } else {
    g.addColorStop(0, 'rgba(232,240,255,0.96)');
    g.addColorStop(0.52, 'rgba(205,220,245,0.88)');
    g.addColorStop(0.68, 'rgba(180,205,240,0.22)');
    g.addColorStop(1, 'rgba(150,180,230,0)');
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const mcSun = new THREE.Mesh(
  new THREE.CircleGeometry(56, 28),
  new THREE.MeshBasicMaterial({ map: makeCelestialDiscTex(true), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
);
const mcMoon = new THREE.Mesh(
  new THREE.CircleGeometry(34, 24),
  new THREE.MeshBasicMaterial({ map: makeCelestialDiscTex(false), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })
);
scene.add(mcSun, mcMoon);

const cloudCount = 64;
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0, metalness: 0.0, transparent: true, opacity: 0.72, fog: false });
const cloudMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 10, 7), cloudMat, cloudCount);
const cloudData = Array.from({ length: cloudCount }, (_, i) => ({
  ox: (hash2(i, 11) - 0.5) * 420, y: 344 + (hash2(i, 22) * 20 | 0), oz: (hash2(i, 33) - 0.5) * 420,
  sx: 24 + (hash2(i, 44) * 32 | 0), sz: 18 + (hash2(i, 55) * 26 | 0)
}));
cloudMesh.frustumCulled=false; scene.add(cloudMesh);

const envFx = createEnvFx();
const waterUniforms = { uWaves:{value:1},uReflection:{value:1}, uTime: { value: 0.0 }, uSnowCover: { value: 0.0 }, uWetness: { value: 0.0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() }, uSkyColor: { value: new THREE.Color(0x9bc7ef) }, uFogDensity: { value: 0.0019 } };
const waterMat = new THREE.ShaderMaterial({
  transparent: true, uniforms: waterUniforms,
  vertexShader: `
    uniform float uWaves; uniform float uTime; varying vec3 vWP; varying float vW;
    void main(){
      vec4 wp = modelMatrix * vec4(position, 1.0);
      float w = sin(wp.x * 0.42 + uTime * 1.7) * cos(wp.z * 0.36 + uTime * 1.3) * 0.12;
      w *= uWaves; wp.y += w; vW = w; vWP = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uReflection; uniform float uWaves; uniform float uTime; uniform float uSnowCover; uniform float uWetness; uniform vec3 uSunDir; uniform vec3 uSkyColor; uniform float uFogDensity;
    varying vec3 vWP; varying float vW;
    void main(){
      vec3 V = normalize(cameraPosition - vWP);
      float chop = 1.0 + uWetness * 0.45;
      float nx = (-cos(vWP.x * 0.14 + uTime * 1.1) * 0.08 - cos(vWP.x * 0.27 - uTime * 0.8) * 0.04) * chop;
      float nz = (-sin(vWP.z * 0.13 + uTime * 0.9) * 0.08 - sin(vWP.z * 0.25 + uTime * 0.7) * 0.04) * chop;
      vec3 N = normalize(vec3(nx*uWaves, 1.0, nz*uWaves));
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 baseCol = mix(vec3(0.11, 0.54, 0.68), vec3(0.05, 0.25, 0.46), clamp(0.45 - vW * 1.8, 0.0, 1.0));
      baseCol = mix(baseCol, vec3(0.09, 0.22, 0.33), uWetness * 0.35);
      baseCol = mix(baseCol, vec3(0.55, 0.76, 0.88), uSnowCover * 0.38);
      float caustic = sin(dot(vWP.xz,vec2(.59,.92))+uTime*1.4+sin(vWP.z*.26)) * cos(vWP.z*.49-vWP.x*.37-uTime*1.1);
      float crestFoam = smoothstep(.88,1.,caustic) * uWaves * .08;
      baseCol += vec3(0.10, 0.24, 0.28) * max(caustic, 0.0) * 0.12 * uWaves + vec3(0.86, 0.94, 0.98) * crestFoam;
      vec3 col = mix(baseCol, uSkyColor * 0.92, clamp(uReflection * fresnel * 0.8, 0.0, 0.88));
      vec3 H = normalize(normalize(uSunDir) + V);
      col += vec3(1.0, 0.96, 0.86) * pow(max(dot(N, H), 0.0), 90.0) * 0.75 * clamp(uSunDir.y * 2.2, 0.0, 1.0);
      float sunHeight = smoothstep(-0.12, 0.35, uSunDir.y);
      col *= mix(vec3(0.30,0.43,0.64),vec3(1.0),sunHeight);
      float fogF = 1.0 - exp(-dot(cameraPosition-vWP,cameraPosition-vWP)*uFogDensity*uFogDensity);
      gl_FragColor = vec4(mix(col, uSkyColor, clamp(fogF, 0.0, 1.0)), 0.82 + fresnel * 0.15);
      ${OUTDOOR_COLOR_OUTPUT}
    }
  `
});
const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 56, 56), waterMat);
waterMesh.rotation.x = -Math.PI / 2; waterMesh.position.y = WATER_Y + 0.72;
scene.add(waterMesh);

/* ============================================================
   6. ULTRA-FAST CACHED CHUNK MESHER (ZERO FRAME STUTTERS!)
   ============================================================ */
// Seamless multi-scale detail, shared by every terrain draw.
function makeDetail(){
  const n=256,bytes=new Uint8Array(n*n);
  let seed=735;
  for(let i=0;i<bytes.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    bytes[i]=seed>>>24;
  }
  const noise=new THREE.DataTexture(bytes,n,n,THREE.RedFormat);
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  noise.magFilter=THREE.LinearFilter;noise.minFilter=THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps=true;noise.needsUpdate=true;
  return noise;
}
const detailNoise=makeDetail();
const facadeAtlas=new THREE.TextureLoader().load('assets/facades.jpg');
facadeAtlas.colorSpace=THREE.SRGBColorSpace;
facadeAtlas.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
const landAtlas=new THREE.TextureLoader().load('assets/landscape.jpg');
landAtlas.colorSpace=THREE.SRGBColorSpace;
landAtlas.flipY=false;
landAtlas.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
const atlasMap = buildMinecraftAtlas();
atlasMap.anisotropy = renderer.capabilities.getMaxAnisotropy();

const skyUniforms = { uNightGlow: { value: 0.0 }, uSnowCover: { value: 0.0 }, uWetness: { value: 0.0 }, uWindTime: { value: 0.0 }, uWindStrength: { value: 0.24 } };
function applyGreedyAtlasShader(mat, withNightWin) {
  const span = new THREE.Vector2((TILE-.2)/(CELL*ATLAS_COLS),(TILE-.2)/(CELL*ATLAS_ROWS));
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTileSpan = {value:span};
    if (withNightWin) {
      shader.uniforms.uDetail={value:detailNoise};
      shader.uniforms.uFacade={value:facadeAtlas};
      shader.uniforms.uLandAtlas={value:landAtlas};
      shader.uniforms.uNightGlow = skyUniforms.uNightGlow;
      shader.uniforms.uSnowCover = skyUniforms.uSnowCover;
      shader.uniforms.uWetness = skyUniforms.uWetness;
      shader.uniforms.uWindTime = skyUniforms.uWindTime;
      shader.uniforms.uWindStrength = skyUniforms.uWindStrength;
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute ${withNightWin?'vec4':'vec2'} aSurface;
        uniform vec2 uTileSpan;
        varying vec4 vTileRect;
        varying vec2 vGreedyUv;
        ${withNightWin?'uniform float uWindTime; uniform float uWindStrength; varying vec4 vLand; varying float vNightWin; varying vec3 vWorldNorm; varying vec3 vWorldPos;':''}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vTileRect = vec4(aSurface.xy, uTileSpan);
        vGreedyUv = uv;
        ${withNightWin?'vNightWin = max(aSurface.w,0.0); vLand=aSurface;':''}`);
    if(withNightWin){
      shader.vertexShader=shader.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 _wp0 = modelMatrix * vec4(transformed, 1.0);
          float _isOakLeaf = step(abs(aSurface.x - 0.57318), 0.012) * step(abs(aSurface.y - 0.91708), 0.012);
          float _isSpruceLeaf = step(abs(aSurface.x - 0.82318), 0.012) * step(abs(aSurface.y - 0.81708), 0.012);
          float _leafMask = abs(aSurface.w+3.0)<.1 ? 1.0 : min(1.0, _isOakLeaf + _isSpruceLeaf);
          if (_leafMask > 0.5 && uWindStrength > 0.01) {
            float _sway = sin(_wp0.x * 0.45 + _wp0.z * 0.35 + uWindTime) * 0.045 * uWindStrength;
            transformed.x += _sway;
            transformed.z += cos(_wp0.z * 0.52 - uWindTime * 0.85) * 0.032 * uWindStrength;
          }
          vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vWorldNorm = normalize(mat3(modelMatrix) * normal);`)
        .replace('#include <color_vertex>',`
          vColor = aSurface.w<0.0 ? vec3(1.0) : vec3(aSurface.z);
          #ifdef USE_INSTANCING_COLOR
            vColor *= instanceColor.xyz;
          #endif
        `);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vTileRect;\nvarying vec2 vGreedyUv;${withNightWin ? '\nuniform sampler2D uDetail; uniform sampler2D uLandAtlas; uniform sampler2D uFacade; varying vec4 vLand;\nuniform float uNightGlow;\nuniform float uSnowCover;\nuniform float uWetness;\nvarying float vNightWin;\nvarying vec3 vWorldNorm;\nvarying vec3 vWorldPos;\n'+brFacadeShader : ''}`)
      .replace('#include <map_fragment>', withNightWin
        ? `float brLitPane=0.;\n#ifdef USE_MAP\n${westAnnexFragment}else ${meridianHouseFrostFragment}else if(vLand.w< -24.5){
  vec2 finishUv=vec2(vWorldPos.x+vWorldPos.z,vWorldPos.y);
  float stoneGrain=texture2D(uDetail,finishUv*.15).r;
  vec3 stoneTint=vLand.w< -27.5?vec3(.63,.64,.57):vec3(.65,.48,.31);
  diffuseColor.rgb*=stoneTint*vLand.z*(.89+.16*stoneGrain);
}else if(vLand.w< -20.5){
  vec2 grid=vLand.xy*3.;
  vec2 footprint=max(abs(dFdx(grid)),abs(dFdy(grid)));
  vec2 coordinate=vec2(vWorldPos.x+vWorldPos.z,vWorldPos.y);
  float grain=texture2D(uDetail,coordinate*.091).r;
  diffuseColor.rgb*=brFacadeSurface(-vLand.w-20.,grid,footprint,grain,uNightGlow,brLitPane)*vLand.z;
}else if(vLand.w< -15.5){
  vec2 coord=abs(vWorldNorm.y)>.6?vWorldPos.xz:vec2(vWorldPos.x+vWorldPos.z,vWorldPos.y);
  vec3 finish=vLand.w< -18.5?vec3(.46,.422,.35):vLand.w< -17.5?vec3(.078,.103,.134):vLand.w< -16.5?vec3(.36,.368,.38):vec3(.23,.25,.28);
  float grain=texture2D(uDetail,coord*.11).r;
  float mottling=texture2D(uDetail,coord*.002).r;
  diffuseColor.rgb*=finish*vLand.z*(.77+.22*grain+.24*mottling);
}else if(vLand.w< -10.5){
  float style=-vLand.w-11.;
  vec2 base=.5*vec2(mod(floor(style+.5),2.),1.-floor((style+.5)*.5));
  vec2 panel=fract(vLand.xy);
  vec3 texel=textureGrad(uFacade,base+.006+.488*panel,.488*dFdx(vLand.xy),.488*dFdy(vLand.xy)).rgb;
  vec3 viewDir=normalize(vWorldPos-cameraPosition);
  float reflection=pow(1.-clamp(abs(dot(viewDir,normalize(vWorldNorm))),0.,1.),3.);
  // Use continuous world coordinates so finish never jumps at a chunk seam.
  float patina=texture2D(uDetail,vec2(vWorldPos.x+vWorldPos.z,vWorldPos.y)*.017).r;
  bool glazed=abs(style-1.)<.1;
  vec3 material=texel*mix(.91,1.07,patina);
  vec3 reflectionTint=glazed?mix(vec3(.26,.42,.57),vec3(.43,.49,.51),uNightGlow):vec3(.44,.46,.47);
  diffuseColor.rgb*=mix(material,reflectionTint,reflection*(glazed?.40:.045))*vLand.z;
}else if(vLand.w<0.0){
  bool canopy=abs(vLand.w+3.)<.1;
  bool turf=abs(vLand.w+2.)<.1;
  bool stone=abs(vLand.w+1.)<.1;
  vec2 landUv=vWorldPos.xz+(canopy?vec2(.61,.93):vec2(.09,.16))*vWorldPos.y;
  if(!canopy&&abs(vWorldNorm.y)<.45)landUv=vec2(vWorldPos.x+vWorldPos.z,vWorldPos.y);
  vec2 origin=turf?vec2(0.):canopy?vec2(.5):stone?vec2(.5,0.):vec2(0.,.5);
  vec2 coord=mat2(.93,.36,-.36,.93)*landUv*(canopy?.48:turf?.3:.178);
  vec2 mirrorUv=1.-abs(mod(coord,2.)-1.);
  vec3 layer=textureGrad(uLandAtlas,origin+.009+.482*mirrorUv,dFdx(coord)*.482,dFdy(coord)*.482).rgb;
  float grain=texture2D(uDetail,landUv*.19).r;
  float variation=texture2D(uDetail,landUv*.004).r;
  float stain=texture2D(uDetail,landUv*.00046).r;
  vec3 tint=vLand.rgb;
  if(abs(vLand.w+3.)<.1){
    float leaf=texture2D(uDetail,landUv*.061).r;
    float branch=texture2D(uDetail,landUv*.016).r;
    tint*=.35+leaf*.9+branch*.45;
    if(branch+grain<.5||distance(cameraPosition,vWorldPos)<.82)discard;
  }
  if(abs(vLand.w+2.)<.1)tint=mix(tint,vec3(.32,.26,.12),smoothstep(.42,.79,stain)*.68);
  float weight=canopy?.74:turf?.72:stone?.68:.52;
  if(vLand.w< -5.5)weight=.14;
  if(vLand.w< -6.5){
    float rib=.82+.18*cos(vWorldPos.x*29.);
    float lap=smoothstep(.01,.17,fract(vWorldPos.z*3.+vWorldPos.y*.65));
    tint*=rib*(.73+.27*lap);
    weight=.06;
  }
  vec3 textured=canopy?layer*vec3(.84,1.,.81)*(.35+vLand.g*3.2):layer;
  diffuseColor.rgb*=mix(tint,textured,weight)*(.54+grain*.26+variation*.33+stain*.28);
}else{
vec2 _cellUv = fract(vGreedyUv);\nvec4 sampledDiffuseColor = textureGrad(map, vTileRect.xy + _cellUv * vTileRect.zw, dFdx(vGreedyUv) * vTileRect.zw, dFdy(vGreedyUv) * vTileRect.zw);\ndiffuseColor *= sampledDiffuseColor;\nfloat _camDist = length(cameraPosition - vWorldPos);\nfloat _macro = sin(vWorldPos.x * 0.075 + vWorldPos.z * 0.06) * cos(vWorldPos.z * 0.085 - vWorldPos.y * 0.05);\nfloat _micro = fract(sin(dot(floor(vWorldPos * 6.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.5;\nfloat _microFade = 1.0 - smoothstep(14.0, 56.0, _camDist);\ndiffuseColor.rgb *= (1.0 + _macro * 0.055 + _micro * 0.032 * _microFade);\nvec3 _hemiTint = mix(vec3(0.92, 0.94, 0.98), vec3(1.03, 1.01, 0.97), clamp(vWorldNorm.y * 0.5 + 0.5, 0.0, 1.0));\ndiffuseColor.rgb *= _hemiTint;
vec2 planeCoord=abs(vWorldNorm.y)>.6?vWorldPos.xz:vec2(abs(vWorldNorm.x)>.6?vWorldPos.z:vWorldPos.x,vWorldPos.y);
float patina=texture2D(uDetail,planeCoord*.0026).r;
diffuseColor.rgb*=.84+.27*patina;
if(abs(vWorldNorm.y)<.1){
  float grime=texture2D(uDetail,planeCoord*vec2(.032,.003)).r;
  diffuseColor.rgb*=.9+.18*grime;
}
if(vNightWin>.5){
  vec3 dir=normalize(vWorldPos-cameraPosition);
  float glint=pow(clamp(1.0-abs(dot(dir,normalize(vWorldNorm))),0.,1.),3.);
  vec3 eyeRay=reflect(dir,normalize(vWorldNorm));
  float horizon=smoothstep(-.02,.18,eyeRay.y+.05*sin(eyeRay.x*20.));
  vec2 panels=fract(planeCoord*vec2(.5,.25));
  float bevel=smoothstep(.003,.018,min(min(panels.x,panels.y),min(1.-panels.x,1.-panels.y)));
  vec3 glass=mix(vec3(.022,.05,.073),vec3(.32,.52,.68),horizon);
  diffuseColor.rgb=mix(vec3(.032,.051,.065),mix(diffuseColor.rgb,glass,.6),bevel);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.49,.66),.24+glint*.46);
}
}
\n#endif\nfloat _upFace = smoothstep(0.62, 0.92, vWorldNorm.y) * (1.0 - vNightWin);\nif (uSnowCover > 0.005) {\n  float _drift = 0.78 + 0.22 * sin(vWorldPos.x * 0.28) * cos(vWorldPos.z * 0.28);\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.96, 1.0), clamp(uSnowCover * _upFace * _drift * 0.88, 0.0, 0.92));\n}\nif (uWetness > 0.005) {\n  diffuseColor.rgb *= mix(1.0, 0.84, uWetness * _upFace);\n}`
        : `#ifdef USE_MAP\nvec4 sampledDiffuseColor = textureGrad(map, vTileRect.xy + fract(vGreedyUv) * vTileRect.zw, dFdx(vGreedyUv) * vTileRect.zw, dFdy(vGreedyUv) * vTileRect.zw);\ndiffuseColor *= sampledDiffuseColor;\n#endif`)
      .replace('#include <roughnessmap_fragment>', withNightWin
        ? `#include <roughnessmap_fragment>\nfloat _lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));\nroughnessFactor = abs(vLand.w+3.)<.1?.94:(abs(vLand.w+12.)<.1||abs(vLand.w+22.)<.1)?.25:clamp(mix(0.42, 0.88, _lum), 0.34, 0.92);\nroughnessFactor = mix(roughnessFactor, 0.24, uWetness * smoothstep(0.62, 0.92, vWorldNorm.y) * (1.0 - vNightWin));`
        : `#include <roughnessmap_fragment>`)
      .replace('#include <emissivemap_fragment>', withNightWin
        ? `#include <emissivemap_fragment>\nif(vLand.w < -10.5 && vLand.w > -14.5){
  float lit=step(.58,fract(sin(dot(floor(vLand.xy*3.),vec2(37.,119.)))*462.5));
  totalEmissiveRadiance+=lit*diffuseColor.rgb*vec3(1.,.68,.32)*uNightGlow;
}
if(vWorldNorm.y<-.8 && vLand.w< -15.5 && vLand.w> -20.5)totalEmissiveRadiance+=diffuseColor.rgb*.32;\ntotalEmissiveRadiance+=brLitPane*vec3(.13,.075,.036)*uNightGlow;
totalEmissiveRadiance += diffuseColor.rgb * (vNightWin * uNightGlow * 1.15);`
        : `#ifdef USE_EMISSIVEMAP\nvec4 emissiveColor = textureGrad(emissiveMap, vTileRect.xy + fract(vGreedyUv) * vTileRect.zw, dFdx(vGreedyUv) * vTileRect.zw, dFdy(vGreedyUv) * vTileRect.zw);\ntotalEmissiveRadiance *= emissiveColor.rgb;\n#endif`);
  };
  mat.customProgramCacheKey = () => withNightWin ? 'district_contours_v9' : 'greedy_lamp';
}

const voxelMat = new THREE.MeshStandardMaterial({ map: atlasMap, roughness: 0.88, metalness: 0.04, vertexColors: true });
applyGreedyAtlasShader(voxelMat, true);
const paneMat=new THREE.MeshStandardMaterial({color:0x73b0d1,transparent:true,opacity:.54,metalness:.55,roughness:.14,side:THREE.DoubleSide,depthWrite:false});
// A neutral lightly tinted sheet leaves the actual room lit and visible.
// It is one draw per pane chunk, not a second glass or transmission pass.
const brPaneMat=new THREE.MeshBasicMaterial({color:0x94aeb0,transparent:true,opacity:.27,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true});
const lampMat = new THREE.MeshStandardMaterial({ map: atlasMap, emissive: new THREE.Color(0xffffff), emissiveMap: atlasMap, emissiveIntensity: 1.35, roughness: 0.35 });
applyGreedyAtlasShader(lampMat, false);

const windowChunks = new Set();
const chunkBuildQueue = [];
const workerInFlight = new Set();
const invalidChunkBuilds = new Set();
const stalePackChunks = new Set();
const chunkWorkers = [];
const pendingMeshUploads = new Map();
let forwardStream = null;
let streamFocus = null;

function postAllWorkers(msg) {
  for (const worker of chunkWorkers) worker.postMessage(msg);
}

import {edgeColumns} from './architecture.js';
import {meridianHouseFrostFragment} from './meridian-house-finish.js';
function readContour(key){
  return loadedChunks.get(key)?.data??importedChunks.get(key)?.data;
}
const brFacadeDetail=()=>activeCustomMap?.brFacade?(graphics.level===0?1:2):0;
// Only use the verified r160 WebGL 2 binding, with the native half-float
// typed array. The local kill switch is solely for matched QA, not saved.
const compactMetroUpload=renderer.capabilities.isWebGL2===true&&THREE.REVISION==='160'&&
  typeof THREE.Float16BufferAttribute==='function'&&typeof Float16Array==='function'&&
  renderer.getContext().HALF_FLOAT===0x140b&&
  !(location.hostname==='127.0.0.1'&&worldUrl.searchParams.get('metro-compact-surface')==='0');
function requestChunkBuild(cx, cz, lodFar, lodCoarse = false) {
  const key = `${cx},${cz}`;
  const resident = stalePackChunks.has(key) ? null : loadedChunks.get(key);
  // Transfer a private copy. Detail upgrades can reuse the exact edited terrain.
  const imported = (resident?.data ?? importedChunks.get(key)?.data)?.slice();
  const worker = chunkWorkers.reduce((a, b) => b.pending.size < a.pending.size ? b : a);
  worker.pending.add(key);
  worker.postMessage({ type: 'build', cx, cz, lodFar, lodCoarse, imported, edges:edgeColumns(cx,cz,readContour),region:activeCustomMap?.id,border:contourBorder(cx,cz,readContour),brFacade:brFacadeDetail(), creativeOpen:creativeOpenTerrain, creativeOpenResident:creativeOpenTerrain&&!!resident, creativeTowerLift:creativeOpenTerrain&&creativeTowerLiftTerrain, creativeLightworks:creativeOpenTerrain&&creativeLightworksTerrain, creativeLightworksFreight:creativeOpenTerrain&&creativeLightworksTerrain&&creativeLightworksFreight, compactMetroSurface:creativeOpenTerrain&&compactMetroUpload, realm:activeRealm?.id, rural:ruralWorld,villageGeneration,seed:worldSeed,template:landscape?worldTemplate:null,options:terrainOptions },
    imported ? [imported.buffer] : []);
}

function flushPendingMeshUploads(pcx, pcz, limit, heading) {
  if (pendingMeshUploads.size === 0) return;
  const items = Array.from(pendingMeshUploads.values());
  const forwardX = heading === null ? 0 : -Math.sin(heading);
  const forwardZ = heading === null ? 0 : -Math.cos(heading);
  function priority(chunk) {
    const key=chunk.cx+','+chunk.cz;
    const forward = forwardStream?.get(key);
    const dx = chunk.cx - pcx, dz = chunk.cz - pcz;
    if (!dx && !dz) return -2000;
    if(forward)return streamPriority(forward,loadedChunks.has(key)&&!stalePackChunks.has(key),dx*dx+dz*dz);
    return dx * dx + dz * dz - 3 * (dx * forwardX + dz * forwardZ);
  }
  items.sort((a, b) => priority(a) - priority(b));
  const count = Math.min(limit, items.length);
  const deadline = performance.now() + (state.loading ? 4 : 1.5);
  const vertexBudget = state.loading ? Infinity : compactDevice ? 28000 : 48000;
  let vertices = 0;
  for (let i = 0; i < count; i++) {
    if (i && performance.now() >= deadline) break;
    const item = items[i];
    const cost = (item.geo.pos.length + item.geo.lPos.length + item.geo.panes.length) / 3;
    if (i && vertices + cost > vertexBudget) break;
    vertices += cost;
    pendingMeshUploads.delete(`${item.cx},${item.cz}`);
    applyBuiltChunk(item.cx, item.cz, item.data, item.geo, item.lodFar, item.lodCoarse);
    // The focus can cross a detail boundary while a worker is busy. If the
    // old result hid the authored Metro interior, let the existing queue
    // reconsider it even when the player is now stationary.
    if(creativeOpenTerrain&&streamFocus&&(item.lodFar||item.lodCoarse)&&metroInteriorMeshChunk(item.cx,item.cz)){
      const detail=chunkDetail((item.cx-pcx)**2+(item.cz-pcz)**2,streamFocus.airborne);
      if(item.lodFar&&!detail.lodFar||item.lodCoarse&&!detail.lodCoarse)lastCenterCX=Infinity;
    }
  }
}

try {
  const workerCount = IS_MOBILE ? 2 : Math.min(4, Math.max(2, navigator.hardwareConcurrency || 2));
  for (let i = 0; i < workerCount; i++) {
    const w = new Worker('./js/chunk-worker.js', { type: 'module' });
    w.pending = new Set();
    w.onmessage = (e) => {
      const { cx, cz, lodFar, lodCoarse, data, geo } = e.data;
      const key = `${cx},${cz}`;
      w.pending.delete(key);
      workerInFlight.delete(key);
      if (invalidChunkBuilds.delete(key)) { lastCenterCX = Infinity; return; }
      const onTrain = Boolean(typeof riding !== 'undefined' && riding && riding.train);
      const airborne = state.mode === 'plane' || state.mode === 'heli' || (state.mode === 'foot' && (state.flyMode||brMatch?.phase==='plane'||brMatch?.phase==='skydive'));
      const rp = getRenderRadii();
      const fastCar = state.mode === 'car' && Math.abs(vehicles.car.speed) > 22;
      const rad = onTrain ? rp.train : (airborne ? rp.flight : fastCar ? Math.max(rp.foot, rp.flight) : rp.foot);
      const pcx = Math.floor((state.mode === 'foot' ? state.px : currentVehicle().pos.x) / CHUNK);
      const pcz = Math.floor((state.mode === 'foot' ? state.pz : currentVehicle().pos.z) / CHUNK);
      const isPinnedRail = standardEarth&&!activeCustomMap&&((cz >= 4 && cz <= 6) || (cx >= 4 && cx <= 6));
      const keepRad = isPinnedRail ? rad + 14 : rad + 2;
      if (!windowChunks.has(key) && !forwardStream?.has(key) && (cx - pcx) ** 2 + (cz - pcz) ** 2 > keepRad ** 2) return;
      pendingMeshUploads.set(key, { cx, cz, lodFar, lodCoarse, data, geo });
      // Keep a short supply of ready meshes even when the animation frame stalls.
      if (streamFocus?.movingFast) dispatchChunkJobs();
    };
    w.onerror = (event) => {
      console.warn('Chunk worker failed:', event.message);
      for (const key of w.pending) {
        workerInFlight.delete(key);
        invalidChunkBuilds.delete(key);
      }
      const index = chunkWorkers.indexOf(w);
      if (index >= 0) chunkWorkers.splice(index, 1);
      w.terminate();
      lastCenterCX = Infinity;
    };
    chunkWorkers.push(w);
  }
} catch (err) {
  console.warn('Chunk worker unavailable, using main-thread fallback:', err);
  chunkWorkers.length = 0;
}

function disposeChunk(key) {
  const e = loadedChunks.get(key);
  if (!e) return;
  if (e.mesh) { scene.remove(e.mesh); e.mesh.geometry.dispose(); }
  if(e.paneMesh){scene.remove(e.paneMesh);e.paneMesh.geometry.dispose();}
  if (e.lampMesh) { scene.remove(e.lampMesh); e.lampMesh.geometry.dispose(); }
  loadedChunks.delete(key);
  stalePackChunks.delete(key);
}

function chunkGeometry(bounds) {
  const geo = new THREE.BufferGeometry();
  const min = new THREE.Vector3().fromArray(bounds);
  const max = new THREE.Vector3().fromArray(bounds, 3);
  geo.boundingBox = new THREE.Box3(min, max).expandByScalar(0.001);
  geo.boundingSphere = geo.boundingBox.getBoundingSphere(new THREE.Sphere());
  return geo;
}

function applyBuiltChunk(cx, cz, local, g, lodFar = false, lodCoarse = false) {
  const key = `${cx},${cz}`;
  const prev = loadedChunks.get(key);
  if (prev) {
    if (prev.mesh) { scene.remove(prev.mesh); prev.mesh.geometry.dispose(); }
    if (prev.paneMesh) { scene.remove(prev.paneMesh); prev.paneMesh.geometry.dispose(); }
    if (prev.lampMesh) { scene.remove(prev.lampMesh); prev.lampMesh.geometry.dispose(); }
  }
  let mesh = null, lampMesh = null, paneMesh = null;
  if (g.pos.length > 0) {
    const geo = chunkGeometry(g.solidBounds);
    geo.setAttribute('position', new THREE.BufferAttribute(g.pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(g.norm, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2));
    geo.setAttribute('aSurface', g.surfaceHalf===true?new THREE.Float16BufferAttribute(g.surface,4):new THREE.BufferAttribute(g.surface,4));
    geo.setIndex(new THREE.BufferAttribute(g.ind, 1));
    mesh = new THREE.Mesh(geo, voxelMat);
    mesh.castShadow = !lodFar; mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    scene.add(mesh);
  }
  if (g.lPos.length > 0) {
    const geo = chunkGeometry(g.lampBounds);
    geo.setAttribute('position', new THREE.BufferAttribute(g.lPos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(g.lNorm, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(g.lUv, 2));
    geo.setAttribute('aSurface', new THREE.BufferAttribute(g.lOrigin, 2));
    geo.setIndex(new THREE.BufferAttribute(g.lInd, 1));
    lampMesh = new THREE.Mesh(geo, lampMat);
    lampMesh.matrixAutoUpdate = false; lampMesh.updateMatrix();
    scene.add(lampMesh);
  }
  if (g.panes.length > 0) {
    const geo = chunkGeometry(g.paneBounds);
    geo.setAttribute('position', new THREE.BufferAttribute(g.panes, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(g.paneNormals, 3));
    paneMesh = new THREE.Mesh(geo, activeCustomMap?.brFacade?brPaneMat:paneMat);
    if(activeCustomMap?.brFacade)paneMesh.name='Battle Royale window glass';
    paneMesh.matrixAutoUpdate = false; paneMesh.updateMatrix();
    scene.add(paneMesh);
  }
  loadedChunks.set(key, { cx, cz, data: local, mesh, lampMesh, paneMesh, lodFar, lodCoarse });
  if(!activeCustomMap||(!importedChunks.has(key)&&!creativeApronContains(activeCreativeApron,cx*CHUNK,cz*CHUNK))||modifiedBlocks.size)roomDetails.changed(cx,cz);
  stalePackChunks.delete(key);
}

function buildChunkNow(cx, cz, lodFar = false, lodCoarse = false) {
  const key = `${cx},${cz}`;
  const x0 = cx * CHUNK, z0 = cz * CHUNK;
  const columns = new Map();
  function columnAt(x, z) {
    const ck = x + ',' + z;
    let info = columns.get(ck);
    if (!info) { info = getTerrainInfo(x, z); columns.set(ck, info); }
    return info;
  }
  const imp = importedChunks.get(key)??generateCreativeApronChunk(activeCreativeApron,cx,cz);
  let genH = GENERATED_HEIGHT;
  if (!imp && activeCustomMap) {
    genH = Math.max((activeCustomMap.borderY ?? 18) + 4, (activeCustomMap.waterY ?? 20) + 2, 24);
  } else if (!imp) {
    for (let lz = 0; lz < CHUNK; lz += 5) {
      for (let lx = 0; lx < CHUNK; lx += 5) {
        if (columnAt(x0 + lx, z0 + lz).inCity) { genH = CITY_HEIGHT; break; }
      }
      if (genH === CITY_HEIGHT) break;
    }
  }
  let chunkHeight = imp ? Math.max(1, imp.height) : genH;
  const upper = [];
  const lowerEdits = [];
  const impMods = imp ? [] : null;
  if (modifiedBlocks.size > 0) {
    for (const [mkey, id] of modifiedBlocks) {
      const [x, y, z] = mkey.split(',').map(Number);
      if (y < 0 || y >= H || x < x0 || x >= x0 + CHUNK || z < z0 || z >= z0 + CHUNK) continue;
      if (imp) {
        chunkHeight = Math.max(chunkHeight, y + 1);
        impMods.push([(x - x0) + (z - z0) * CHUNK + y * 256, id]);
        continue;
      }
      if (y < genH) { lowerEdits.push([(x - x0) + (z - z0) * CHUNK + y * 256, id]); continue; }
      if (!id) continue;
      chunkHeight = Math.max(chunkHeight, y + 1);
      upper.push([(x - x0) + (z - z0) * CHUNK + y * 256, id]);
    }
  }
  const local = new Uint8Array(256 * chunkHeight);
  if (imp) {
    local.set(imp.data);
    for (const [index, id] of impMods) local[index] = id;
  } else if (activeCustomMap) {
    const by = activeCustomMap.borderY ?? 18, bb = activeCustomMap.borderBlock ?? B.GRASS, wy = activeCustomMap.waterY ?? 20;
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const baseOff = lx + lz * CHUNK;
        for (let y = 0; y < chunkHeight; y++) {
          local[baseOff + y * 256] = y < by - 1 ? B.STONE : (y === by - 1 ? bb : (wy > by && y <= wy ? B.WATER : B.AIR));
        }
      }
    }
    for (const [index, id] of lowerEdits) local[index] = id;
  } else {
    for (const [index, id] of upper) local[index] = id;
    for (let lz = 0; lz < CHUNK; lz++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const wx = x0 + lx, wz = z0 + lz;
        const colInfo = columnAt(wx, wz);
        const colMaxY = colInfo.inCity ? CITY_HEIGHT : GENERATED_HEIGHT;
        const baseOff = lx + lz * CHUNK;
        for (let y = 0; y < colMaxY; y++) {
          local[baseOff + y * 256] = computeBlockWithInfo(wx, y, wz, colInfo, columnAt);
        }
      }
    }
    for (const [index, id] of lowerEdits) local[index] = id;
  }

  const apronNeighbors=new Map();
  function getNeighbor(wx, y, wz) {
    const ncx = Math.floor(wx / CHUNK), ncz = Math.floor(wz / CHUNK);
    const nch = loadedChunks.get(`${ncx},${ncz}`)??importedChunks.get(`${ncx},${ncz}`);
    if (nch && nch.data) return nch.data[(wx - ncx * CHUNK) + (wz - ncz * CHUNK) * CHUNK + y * 256] ?? B.AIR;
    if(!activeCreativeApron)return B.AIR;
    const columnKey=wx+','+wz;
    if(!apronNeighbors.has(columnKey))apronNeighbors.set(columnKey,creativeApronColumn(activeCreativeApron,wx,wz));
    const apron=apronNeighbors.get(columnKey);
    return apron?creativeApronVoxel(apron,y):B.AIR;
  }
  const g = buildChunkGeometry(cx, cz, local, chunkHeight, getNeighbor, lodFar, lodCoarse, pistonFacings,activeCustomMap?.id,contourBorder(cx,cz,readContour),brFacadeDetail(),
    creativeOpenTerrain?metroInteriorFaceStyle(cx,cz,lodCoarse,creativeLightworksTerrain):null,Boolean(activeCustomMap?.brFacade));
  applyBuiltChunk(cx, cz, local, g, lodFar, lodCoarse);
}

let buildPending=false;
async function commitBuild(changes,nextWindows,progress,replay=false){
  if(buildPending)throw Error('Another edit is in progress.');
  const before={edits:[],windows:structuredClone(archiveState.windows)};
  const dirty=new Set();
  buildPending=true;
  const frame=()=>new Promise(requestAnimationFrame);
  async function write(rows,rollback){
    let start=performance.now();
    for(let i=0;i<rows.length;i+=512){
      if(!rollback&&!progress(i,rows.length))throw Error('Edit cancelled. Previous selection restored.');
      const batch=rows.slice(i,i+512);
      if(!rollback&&!replay&&batch.some(([key,id])=>{
        if(id===B.AIR||id===B.WATER)return false;
        const [x,y,z]=key.split(',').map(Number);
        return Math.abs(x+.5-state.px)<.78&&Math.abs(z+.5-state.pz)<.78&&y<state.py+1.72&&y+1>state.py;
      }))throw Error('Move outside the destination before building.');
      const inverse=applyEdits(batch,false,rollback||replay,dirty);
      if(!rollback)before.edits.push(...inverse.edits);
      if(performance.now()-start>6&&i+512<rows.length){
        if(rollback)progress(i,rows.length,true);
        await frame();start=performance.now();
      }
    }
  }
  try{
    await write(changes,false);
    archiveState.windows=nextWindows;
    progress(changes.length,changes.length);
    if(!await saveWorldNow(true,true))throw Error('Save failed. Previous blocks restored.');
    if(replay)return before;
    editHistory.add(before);
    award('builder');
    if(changes.length>=1000)award('architect');
  }catch(error){
    archiveState.windows=before.windows;
    await write(before.edits,true);
    throw error;
  }finally{
    buildPending=false;
    refreshEditedChunks(dirty);
  }
}
function applyEdits(changes, remember = true, replay=false, deferred=null) {
  const snapshot={edits:[],windows:remember||(replay&&!deferred)?structuredClone(archiveState.windows):[]};
  const orientations=[];
  const inverse = snapshot.edits, dirty = deferred??new Set();
  const startedAt = performance.now();
  for (const change of changes) {
    const [key,next,facing,meta]=change;
    const [x, y, z] = key.split(',').map(Number);
    if (y < 1 || y >= H - 1) continue;
    const old = getBlock(x, y, z), previousOverride = modifiedBlocks.get(key);
    if (!replay&&change.length===2&&next !== null && old === next) continue;
    const prior=redstoneSys?.blockMeta.get(key);
    inverse.push([key,previousOverride??null,pistonFacings.get(key)??null,prior?{...prior}:null]);
    if(change.length>2){
      if(facing!=null||pistonFacings.has(key)){
        if(facing==null)pistonFacings.delete(key);else pistonFacings.set(key,facing);
        orientations.push([key,facing??null]);
      }
      if(prior||meta||redstoneSys.trackedPlates.has(key)||next===B.PRESSURE_PLATE){
        redstoneSys.powerMap.delete(key);redstoneSys.activeTimed.delete(key);
        if(next===B.PRESSURE_PLATE)redstoneSys.trackedPlates.add(key);else redstoneSys.trackedPlates.delete(key);
        if(meta)redstoneSys.blockMeta.set(key,{...meta});else redstoneSys.blockMeta.delete(key);
        redstoneSys.markDirty(x,y,z);
      }
    }
    if (next === null) modifiedBlocks.delete(key);
    else modifiedBlocks.set(key, next);
    roomDetails.reset();
    if(!activeRealm)repository?.edit(key,next);
    if (pistonFacings.has(key) && next !== B.PISTON && next !== B.STICKY_PISTON) {
      pistonFacings.delete(key);
      orientations.push([key,null]);
    }
    const id = next ?? baseBlock(x,y,z,Math.floor(x/CHUNK),Math.floor(z/CHUNK));
    if (id === B.TNT) placedTNTs.add(key); else placedTNTs.delete(key);

    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    const resident = loadedChunks.get(cx + ',' + cz);
    if (resident) resident.data[lx + lz * CHUNK + y * CHUNK * CHUNK] = id;
    // Corner edits affect diagonal ambient occlusion as well as shared faces.
    const xs = lx === 0 ? [cx, cx-1] : lx === CHUNK-1 ? [cx, cx+1] : [cx];
    const zs = lz === 0 ? [cz, cz-1] : lz === CHUNK-1 ? [cz, cz+1] : [cz];
    for (const ax of xs) for (const az of zs) dirty.add(ax + ',' + az);
  }
  if(!inverse.length)return snapshot;
  if(remember&&!ruralWorld)editHistory.add(snapshot);
  if(orientations.length)postAllWorkers({type:'facings',entries:orientations});
  if(!deferred)refreshEditedChunks(dirty);
  if (chunkWorkers.length > 0) postAllWorkers({ type: 'edits', changes: Array.from(changes,([k,v])=>[k,v]) });
  if(!deferred)queueAutoSave();
  metrics.longestEditMs = Math.max(metrics.longestEditMs, performance.now() - startedAt);
  return snapshot;
}

function refreshEditedChunks(dirty){
  for (const key of dirty) {
    pendingMeshUploads.delete(key);
    if (workerInFlight.has(key)) invalidChunkBuilds.add(key);
    const chunk = loadedChunks.get(key);
    if(chunk&&dirty.size>9&&chunkWorkers.length){
      stalePackChunks.add(key);lastCenterCX=Infinity;
    }else if(chunk)buildChunkNow(chunk.cx,chunk.cz);
  }
}
function streamWindowView(pos,dx,dz) {
  if (!pos && !windowChunks.size) return;
  const needed = new Set();
  if (pos) {
    checkProximityPacks(pos.x,pos.z);
    const cx = Math.floor(pos.x/CHUNK), cz = Math.floor(pos.z/CHUNK);
    for (let depth=0;depth<=3;depth++) for(let side=-1;side<=1;side++)
      needed.add([cx+Math.round(dx*depth-dz*side),cz+Math.round(dz*depth+dx*side)].join(','));
  }
  for (const key of windowChunks) if (!needed.has(key)) {
    windowChunks.delete(key);
    lastCenterCX=Infinity;
  }
  let budget=2;
  for (const key of needed) {
    windowChunks.add(key);
    if (!budget || loadedChunks.has(key)||pendingMeshUploads.has(key)||workerInFlight.has(key)) continue;
    const [cx,cz]=key.split(',').map(Number);
    if(chunkWorkers.length){
      if(workerInFlight.size >= chunkWorkers.length * 2)continue;
      workerInFlight.add(key);
      requestChunkBuild(cx, cz, true);
    } else buildChunkNow(cx,cz,true);
    budget--;
  }
}
let lastCenterCX = Infinity, lastCenterCZ = Infinity, lastSector = -2, lastRadius = -1, lastSpeedBand = -1;
function chunkDetail(distanceSq,airborne){
  const detail=defaultChunkDetail(distanceSq,airborne);
  // Oldvale has dense, multi-layer forest and thousands of individual window frames.
  // Keep the same streaming horizon, but promote fine trim only near the player.
  if(activeCustomMap?.id==='oldvale'&&brMatch?.active)
    detail.lodFar=distanceSq>(airborne?16:25);
  return detail;
}
function needsChunkBuild(key, distanceSq, airborne) {
  const resident = loadedChunks.get(key);
  if (!resident || stalePackChunks.has(key)) return true;
  const detail = chunkDetail(distanceSq, airborne);
  return (resident.lodFar && !detail.lodFar) || (resident.lodCoarse && !detail.lodCoarse);
}

function dispatchChunkJobs() {
  const {cx,cz,movingFast,airborne} = streamFocus;
  // Keep speculative work shallow so a turn can redirect the next worker.
  const maxInFlight = chunkWorkers.length * (movingFast ? 1 : state.loading ? 3 : 2);
  const uploadLimit = state.loading ? 24 : maxInFlight + 4;
  while (chunkBuildQueue.length) {
    // Supply one extra wave of urgent work so workers keep building through a slow frame.
    const urgent=movingFast&&chunkBuildQueue[0].score<=-500;
    if(workerInFlight.size>=maxInFlight*(urgent?2:1)||pendingMeshUploads.size>=uploadLimit+(urgent?4:0))break;
    const next = chunkBuildQueue.shift();
    const key = `${next.cx},${next.cz}`;
    const distSq = (next.cx - cx) ** 2 + (next.cz - cz) ** 2;
    if (!needsChunkBuild(key, distSq, airborne) || pendingMeshUploads.has(key) || workerInFlight.has(key)) continue;
    workerInFlight.add(key);
    const {lodFar,lodCoarse} = chunkDetail(distSq, airborne);
    requestChunkBuild(next.cx, next.cz, lodFar, lodCoarse);
  }
}

// Save-backed Creative is a separate world policy. The four quick Creative
// worlds can expand without changing authored save coordinates or competition.
function activePlayBounds(){
  return !sandboxSession&&!ruralWorld&&creativeSandbox?.active&&!brMatch?.active&&
    !racingCtrl?.active&&!carArena?.active&&(activeCustomMap?activeCustomMap.creativeApron:creativeOpenTerrain)
    ? creativePlayBounds(activeCustomMap):LEGACY_PLAY_BOUNDS;
}

function updateInfiniteChunks(focusX, focusZ, heading = null, speed = 0) {
  const onTrain = Boolean(typeof riding !== 'undefined' && riding && riding.train);
  const airborne = state.mode === 'plane' || state.mode === 'heli' || (state.mode === 'foot' && (state.flyMode||brMatch?.phase==='plane'||brMatch?.phase==='skydive'));
  const fastCar = state.mode === 'car' && Math.abs(vehicles.car.speed) > 22;
  const rp = getRenderRadii();
  const rad = onTrain ? rp.train : (airborne ? rp.flight : (fastCar ? Math.max(rp.foot, rp.flight) : rp.foot));
  const bounds=activePlayBounds();
  const cx = Math.floor(focusX / CHUNK), cz = Math.floor(focusZ / CHUNK);
  const movingFast = (fastCar || airborne) && heading !== null;
  streamFocus = {cx,cz,movingFast,airborne};
  const sector = heading === null ? -1 : (Math.round(heading / (Math.PI / 16)) % 32 + 32) % 32;
  const speedBand = movingFast ? Math.floor(Math.abs(speed) / 8) : -1;
  if (cx !== lastCenterCX || cz !== lastCenterCZ || sector !== lastSector || rad !== lastRadius || speedBand !== lastSpeedBand) {
    lastCenterCX = cx; lastCenterCZ = cz; lastSector = sector; lastRadius = rad; lastSpeedBand = speedBand;
    const forward = forwardStream = movingFast ? forwardChunks(focusX, focusZ, heading, Math.abs(speed), rad) : null;
    for (const [key, ch] of loadedChunks) {
      const isPinnedRail = standardEarth&&!activeCustomMap&&((ch.cz >= 4 && ch.cz <= 6) || (ch.cx >= 4 && ch.cx <= 6));
      const keepRad = isPinnedRail ? rad + 14 : rad + 2;
      if (!windowChunks.has(key) && !forward?.has(key) && (ch.cx-cx)**2 + (ch.cz-cz)**2 > keepRad**2) {
        disposeChunk(key);
        pendingMeshUploads.delete(key);
      }
    }
    for (const [key, item] of pendingMeshUploads) {
      if (windowChunks.has(key) || forward?.has(key)) continue;
      const rail = standardEarth&&!activeCustomMap&&((item.cz >= 4 && item.cz <= 6) || (item.cx >= 4 && item.cx <= 6));
      if ((item.cx-cx)**2 + (item.cz-cz)**2 > (rad + (rail ? 14 : 2))**2)
        pendingMeshUploads.delete(key);
    }
    chunkBuildQueue.length = 0;
    const seen = new Set();
    const aheadWeight = onTrain ? 3.2 : (airborne ? 2.9 : (fastCar ? 2.8 : 0.95));
    if (forward) {
      for (const [key, chunk] of forward) {
        if(bounds!==LEGACY_PLAY_BOUNDS&&!allowPlayChunk(bounds,chunk.cx,chunk.cz,rad,CHUNK))continue;
        const distanceSq = (chunk.cx-cx)**2 + (chunk.cz-cz)**2;
        if (!needsChunkBuild(key,distanceSq,airborne)) continue;
        seen.add(key);
        const score=streamPriority(chunk,loadedChunks.has(key)&&!stalePackChunks.has(key),distanceSq);
        chunkBuildQueue.push({ ...chunk, score });
      }
    }
    if (onTrain) {
      const step = riding.dir > 0 ? 1 : -1;
      for (let i = 0; i <= 40; i++) {
        for (let lane = 4; lane <= 6; lane++) {
          const rcx = riding.axis === 'z' ? lane : cx + step * i;
          const rcz = riding.axis === 'z' ? cz + step * i : lane;
          const rkey = `${rcx},${rcz}`;
          if (loadedChunks.has(rkey) || pendingMeshUploads.has(rkey) || seen.has(rkey)) continue;
          seen.add(rkey);
          chunkBuildQueue.push({ cx: rcx, cz: rcz, score: -1000 + i * 2 + Math.abs(lane - 5) });
        }
      }
    }
    if(ruralWorld&&worldLoadCfg?.arrival){
      for(const [x,z] of worldLoadCfg.arrival){
        const key=x+','+z;
        if(loadedChunks.has(key)||pendingMeshUploads.has(key)||seen.has(key))continue;
        seen.add(key);chunkBuildQueue.push({cx:x,cz:z,score:-900+Math.abs(z-cz)+Math.abs(x)});
      }
    }
    const dirX = heading === null ? 0 : -Math.sin(heading);
    const dirZ = heading === null ? 0 : -Math.cos(heading);
    for (let dz = -rad; dz <= rad; dz++) {
      for (let dx = -rad; dx <= rad; dx++) {
        if (dx*dx + dz*dz > rad*rad) continue;
        const ncx = cx + dx, ncz = cz + dz;
        if (standardEarth&&!allowPlayChunk(bounds,ncx,ncz,rad,CHUNK))continue;
        const nkey = ncx + ',' + ncz;
        if (!needsChunkBuild(nkey, dx*dx + dz*dz, airborne) || seen.has(nkey)) continue;
        seen.add(nkey);
        const ahead = dx * dirX + dz * dirZ;
        chunkBuildQueue.push({cx: ncx, cz: ncz, score: dx === 0 && dz === 0 ? -2000 : dx*dx + dz*dz - aheadWeight*ahead});
      }
    }
    chunkBuildQueue.sort((a,b) => a.score - b.score);
  }
  if (chunkWorkers.length > 0) {
    dispatchChunkJobs();
    return;
  }
  const maxPerFrame = IS_MOBILE ? (airborne ? 3 : 2) : (airborne ? 8 : 3);
  const budgetMs = airborne ? 11.0 : 6.0;
  const t0 = performance.now();
  for (let i = 0; i < maxPerFrame && chunkBuildQueue.length > 0; i++) {
    const next = chunkBuildQueue.shift();
    const {lodFar,lodCoarse} = chunkDetail((next.cx - cx) ** 2 + (next.cz - cz) ** 2, airborne);
    buildChunkNow(next.cx, next.cz, lodFar, lodCoarse);
    if (performance.now() - t0 >= budgetMs) break;
  }
}

/* ============================================================
   7. VERIFIED GLB ASSETS + SLEEK SWEPT-WING VIPER JET + HIGH-RPM HELI
   ============================================================ */
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new ProfileGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; m.receiveShadow = true; return m;
}

const matCarPaint = new THREE.MeshPhysicalMaterial({ color: 0xcc1818, metalness: 0.72, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.08 });
const matCarbon   = new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.35, roughness: 0.45 });
const matChrome   = new THREE.MeshStandardMaterial({ color: 0xdce4ee, metalness: 0.94, roughness: 0.12 });
const matGlass    = new THREE.MeshPhysicalMaterial({ color: 0x13283a, metalness: 0.25, roughness: 0.06, transparent: true, opacity: 0.78 });
const matTire     = new THREE.MeshStandardMaterial({ color: 0x15171b, metalness: 0.05, roughness: 0.92 });
const matJetWhite = new THREE.MeshPhysicalMaterial({ color: 0xeef3f8, metalness: 0.62, roughness: 0.18, clearcoat: 0.9 });
const matJetSlate = new THREE.MeshPhysicalMaterial({ color: 0x263140, metalness: 0.68, roughness: 0.26, clearcoat: 0.6 });
const matAccentOrg= new THREE.MeshPhysicalMaterial({ color: 0xff4d1c, metalness: 0.45, roughness: 0.26, clearcoat: 0.7 });
const matHeliNavy = new THREE.MeshPhysicalMaterial({ color: 0x1e334a, metalness: 0.55, roughness: 0.25, clearcoat: 0.7 });
const matBoatHull = new THREE.MeshPhysicalMaterial({ color: 0xf7f9fc, metalness: 0.25, roughness: 0.14, clearcoat: 0.9 });
const matBoatDeck = new THREE.MeshStandardMaterial({ color: 0xa26d3a, metalness: 0.05, roughness: 0.68 });
const matHeadLt   = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff5d6, emissiveIntensity: 1.8 });
const matAfterburn= new THREE.MeshBasicMaterial({ color: 0x55c8ff, transparent: true, opacity: 0.85 });

const BR_CAR_FLEET = [
  { id: 'ferrari458', rank: 'C', name: 'FERRARI 458 ITALIA', url: 'assets/models/ferrari.glb', yawOffset: 0, topSpeed: 58, accel: 27, steerRate: 2.35, nitroCap: 1.15, nitroBoost: 64, nitroBurn: 0.25, statSpd: 78, statAcc: 78, statHan: 80, statNit: 76 },
  { id: 'porsche911', rank: 'B', name: 'PORSCHE 911 GT3', url: 'assets/models/porsche911.glb', yawOffset: Math.PI, topSpeed: 60, accel: 28.5, steerRate: 2.50, nitroCap: 1.22, nitroBoost: 67, nitroBurn: 0.24, statSpd: 83, statAcc: 83, statHan: 84, statNit: 82 },
  { id: 'mclaren', rank: 'A', name: 'MCLAREN P1', url: 'assets/models/mclaren_p1.glb', yawOffset: Math.PI, topSpeed: 62, accel: 30, steerRate: 2.65, nitroCap: 1.30, nitroBoost: 70, nitroBurn: 0.23, statSpd: 88, statAcc: 88, statHan: 89, statNit: 88 },
  { id: 'aventador', rank: 'S', name: 'LAMBORGHINI AVENTADOR', url: 'assets/models/aventador.glb', yawOffset: Math.PI, targetLen: 5.35, topSpeed: 64, accel: 31.5, steerRate: 2.80, nitroCap: 1.38, nitroBoost: 73, nitroBurn: 0.22, statSpd: 94, statAcc: 94, statHan: 94, statNit: 94 },
  { id: 'conceptx', rank: 'S+', name: 'HYPER CONCEPT X', url: 'assets/models/car_concept.glb', yawOffset: Math.PI, topSpeed: 66, accel: 33, steerRate: 2.95, nitroCap: 1.45, nitroBoost: 76, nitroBurn: 0.21, statSpd: 100, statAcc: 100, statHan: 100, statNit: 100 }
];
const CAR_FLEET=[...BR_CAR_FLEET,PHANTOM_SPEC];
const visibleFleetCar=spec=>canSelectFleetVehicle(spec,savedCarOwnership());
const driverFleet=()=>{
  const kit=savedCarOwnership();
  return CAR_FLEET.map(spec=>{const name=fleetVehicleLabel(spec,kit);return name===spec.name?spec:{...spec,name};});
};
const CREATIVE_CAR_FLEET=creativeCarOffers(CAR_FLEET);
const currentPersonalCarAllowed=()=>creativeTrialOffer ? liveCreativeTrial() : visibleFleetCar(CAR_FLEET[activeCarIdx]);
const PLANE_FLEET = [
  { id: 'viper', rank: 'C', name: 'VIPER-X2 TWIN JET', url: null, targetLen: 11.4, topSpeed: 38, accel: 1.8, turnRate: 0.95, rollRate: 2.4, afterburner: 1.05, statSpd: 50, statAcc: 54, statHan: 60, statNit: 45 },
  { id: 'a10', rank: 'B', name: 'A-10 THUNDERBOLT', url: 'assets/models/a10.glb', yawOffset: Math.PI / 2, targetLen: 12.4, topSpeed: 44, accel: 2.1, turnRate: 1.12, rollRate: 2.7, afterburner: 1.12, statSpd: 62, statAcc: 66, statHan: 70, statNit: 60 },
  { id: 'f16', rank: 'A', name: 'F-16 FIGHTING FALCON', url: 'assets/models/f16.glb', targetLen: 12.2, topSpeed: 50, accel: 2.4, turnRate: 1.32, rollRate: 3.1, afterburner: 1.18, statSpd: 75, statAcc: 78, statHan: 82, statNit: 75 },
  { id: 'f22', rank: 'S', name: 'F-22 RAPTOR', url: 'assets/models/f22.glb', targetLen: 13.0, topSpeed: 56, accel: 2.8, turnRate: 1.55, rollRate: 3.5, afterburner: 1.24, statSpd: 89, statAcc: 90, statHan: 92, statNit: 88 },
  { id: 'su57', rank: 'S+', name: 'SU-57 FELON', url: 'assets/models/su57.glb', targetLen: 13.6, topSpeed: 64, accel: 3.2, turnRate: 1.85, rollRate: 4.0, afterburner: 1.30, statSpd: 100, statAcc: 100, statHan: 100, statNit: 100 }
];
let activeCarIdx = 0, activePlaneIdx = 0;

// --- 7A. SUPERCAR (RANKED FLEET) ---
function createCar() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const fallback = new THREE.Group();
  fallback.add(box(2.1, 0.5, 4.4, matCarPaint, 0, 0.58, 0), box(1.7, 0.55, 1.9, matGlass, 0, 1.15, 0.05));
  body.add(fallback);
  const nitroFlames = new THREE.Group();
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const sx of [-0.34, 0.34]) {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.15, 10), flameMat);
    outer.rotation.x = Math.PI / 2; outer.position.set(sx, 0.36, 2.55);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.72, 8), flameCoreMat);
    inner.rotation.x = Math.PI / 2; inner.position.set(sx, 0.36, 2.38);
    nitroFlames.add(outer, inner);
  }
  nitroFlames.visible = false;
  body.add(nitroFlames);
  const nitroLight = new THREE.PointLight(0x22d3ee, 0, 10);
  nitroLight.position.set(0, 0.45, 2.7);
  body.add(nitroLight);
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e, transparent: true, opacity: 0.22 });
  for (const sx of [-0.68, 0.68]) {
    const tailBar = new THREE.Mesh(new ProfileGeometry(0.42, 0.11, 0.06), brakeMat);
    tailBar.position.set(sx, 0.72, 2.22);
    fallback.add(tailBar);
  }
  const headSpot = new THREE.SpotLight(0xfff4d6, 0, 60, Math.PI * 0.28, 0.45, 1.2);
  headSpot.position.set(0, 0.9, -2.2); headSpot.target.position.set(0, 0.1, -22);
  g.add(headSpot, headSpot.target);
  g.position.set(2.5, 21.02, -4);
  scene.add(g);
  return { type: 'car', name: CAR_FLEET[0].name, spec: CAR_FLEET[0], mesh: g, body, fallback, modelNode: null, wheels: [], headSpot, nitroFlames, nitroLight, brakeMat, boosting: false, braking: false, pos: g.position, yaw: 0, speed: 0, steer: 0, nitro: CAR_FLEET[0].nitroCap, spawn: new THREE.Vector3(2.5, 21.02, -4), spawnYaw: 0 };
}

// Bake fixed opaque fittings by material. Animated pivots and glazing stay separate.
function batchFittings(group) {
  const buckets = new Map();
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh || mesh.material.transparent) continue;
    mesh.updateMatrix();
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    g.applyMatrix4(mesh.matrix);
    for (const attr of Object.keys(g.attributes)) if (attr !== 'position' && attr !== 'normal') g.deleteAttribute(attr);
    if (!buckets.has(mesh.material)) buckets.set(mesh.material, []);
    buckets.get(mesh.material).push(g);
    group.remove(mesh);
  }
  for (const [mat, geometries] of buckets) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    geometries.forEach(g => g.dispose());
  }
}
function rail(a, b, radius, material) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const axis = end.clone().sub(start);
  const mesh = cyl(radius, radius, axis.length(), 8, material);
  mesh.position.copy(start).lerp(end, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), axis.normalize());
  return mesh;
}
function panel(points, material) {
  const positions = [];
  for (let i=1; i<points.length-1; i++) positions.push(...points[0], ...points[i], ...points[i+1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo,material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
const cabinGlass = matGlass.clone();
cabinGlass.color.setHex(0x78a9b2); cabinGlass.opacity = 0.70;
cabinGlass.side = THREE.DoubleSide; cabinGlass.depthWrite = false;
const satin = new THREE.MeshStandardMaterial({color:0x566575,metalness:0.72,roughness:0.34});
const creme = new THREE.MeshStandardMaterial({color:0xf2dfbb,roughness:0.79});
const signal = new THREE.MeshStandardMaterial({color:0xef5127,roughness:0.36});
const stripePaint = signal.clone(); stripePaint.side = THREE.DoubleSide;
function ring(radius, thickness, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius,thickness,6,24),material);
  mesh.position.set(x,y,z);return mesh;
}
// --- 7B. SLEEK SWEPT-WING TWIN-AFTERBURNER VIPER JET (Lathe + ExtrudeGeometry!) ---
function createPlane() {
  const g = new THREE.Group();
  // 1. Smooth aerodynamic LatheGeometry fuselage (needle radome -> cockpit swell -> tapered tail!)
  const fusePts = [
    new THREE.Vector2(0.01, -4.6), new THREE.Vector2(0.24, -3.9), new THREE.Vector2(0.48, -2.9),
    new THREE.Vector2(0.68, -1.6), new THREE.Vector2(0.74, 0.0),  new THREE.Vector2(0.70, 1.8),
    new THREE.Vector2(0.56, 3.2),  new THREE.Vector2(0.36, 4.2),  new THREE.Vector2(0.01, 4.5)
  ];
  const fuseGeo = new THREE.LatheGeometry(fusePts, 24);
  fuseGeo.rotateX(Math.PI / 2);
  const fuse = new THREE.Mesh(fuseGeo, matJetWhite);
  fuse.scale.set(1.06, 0.86, 1.0); fuse.position.set(0, 1.22, 0); fuse.castShadow = true; fuse.receiveShadow = true;
  g.add(fuse);

  // Dark radar nose cone & dorsal spine fairing
  const nose = cyl(0.01, 0.28, 1.05, 18, matJetSlate, 0, 1.22, -4.25, -Math.PI / 2);
  g.add(nose);
  g.add(box(0.44, 0.34, 3.6, matJetSlate, 0, 1.66, 1.4));

  // Flush Teardrop Tinted Glass Canopy + Cockpit Seat & HUD
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), matGlass);
  canopy.scale.set(0.92, 0.88, 2.85); canopy.position.set(0, 1.56, -1.15); canopy.castShadow = true;
  g.add(canopy);
  g.add(box(0.46, 0.36, 0.48, matCarbon, 0, 1.52, -0.85));

  // 2. Swept Tapered Main Wings (ExtrudeGeometry with smooth bevels!)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.45, -1.55);
  wingShape.lineTo(5.65, 1.35);
  wingShape.lineTo(5.65, 2.15);
  wingShape.lineTo(0.45, 1.45);
  wingShape.closePath();
  const wingExtrude = new THREE.ExtrudeGeometry(wingShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.05, bevelSegments: 2 });
  wingExtrude.rotateX(Math.PI / 2);
  const wingR = new THREE.Mesh(wingExtrude, matJetWhite); wingR.position.set(0, 1.18, 0); wingR.castShadow = true;
  const wingL = wingR.clone(); wingL.scale.x = -1;
  g.add(wingR, wingL);

  // Orange Racing Wingtip Winglets + Navigation Strobes
  const wlR = box(0.10, 0.88, 0.92, matAccentOrg, 5.72, 1.54, 1.72); wlR.rotation.set(-0.28, 0, -0.22);
  const wlL = box(0.10, 0.88, 0.92, matAccentOrg, -5.72, 1.54, 1.72); wlL.rotation.set(-0.28, 0, 0.22);
  g.add(wlR, wlL);
  g.add(box(0.20, 0.20, 0.20, new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1515, emissiveIntensity: 2.2 }), -5.82, 1.94, 1.8));
  g.add(box(0.20, 0.20, 0.20, new THREE.MeshStandardMaterial({ color: 0x20ff50, emissive: 0x15ff40, emissiveIntensity: 2.2 }),  5.82, 1.94, 1.8));

  // 3. Swept Horizontal Tailplanes + Cantilevered Twin Vertical Stabilizers (Fighter/Bizjet style!)
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0.25, 2.75); tailShape.lineTo(2.45, 4.05); tailShape.lineTo(2.45, 4.55); tailShape.lineTo(0.25, 4.15); tailShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  tailGeo.rotateX(Math.PI / 2);
  const hTailR = new THREE.Mesh(tailGeo, matJetSlate); hTailR.position.set(0, 1.32, 0); hTailR.castShadow = true;
  const hTailL = hTailR.clone(); hTailL.scale.x = -1;
  g.add(hTailR, hTailL);

  const vFinShape = new THREE.Shape();
  vFinShape.moveTo(0, 0); vFinShape.lineTo(1.55, 0); vFinShape.lineTo(2.15, 1.65); vFinShape.lineTo(1.45, 1.65); vFinShape.closePath();
  const vFinGeo = new THREE.ExtrudeGeometry(vFinShape, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
  vFinGeo.rotateY(Math.PI / 2);
  const vFinR = new THREE.Mesh(vFinGeo, matAccentOrg); vFinR.position.set(0.55, 1.42, 4.15); vFinR.rotation.z = -0.24; vFinR.castShadow = true;
  const vFinL = new THREE.Mesh(vFinGeo, matAccentOrg); vFinL.position.set(-0.65, 1.42, 4.15); vFinL.rotation.z = 0.24; vFinL.castShadow = true;
  g.add(vFinR, vFinL);

  // 4. Twin Rear Turbofan Jet Engine Nacelles + Glowing Afterburner Cones!
  const afterburners = [];
  for (const sx of [-0.95, 0.95]) {
    g.add(cyl(0.34, 0.36, 2.3, 18, matJetSlate, sx, 1.36, 2.15, Math.PI / 2));
    g.add(cyl(0.35, 0.35, 0.18, 18, matChrome, sx, 1.36, 1.02, Math.PI / 2)); // Intake lip
    g.add(cyl(0.28, 0.32, 0.35, 16, matCarbon, sx, 1.36, 3.35, Math.PI / 2)); // Exhaust nozzle
    const ab = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.5, 14), matAfterburn.clone());
    ab.rotation.x = Math.PI / 2; ab.position.set(sx, 1.36, 4.2); ab.scale.set(1, 0.01, 1);
    g.add(ab); afterburners.push(ab);
  }

  const fittings = new THREE.Group(), surfaces = [];
  for (const side of [-1,1]) {
    // Conformal diagonal racing stripe above the wing and a hinged trailing edge.
    const wingPoint = (x,z) => [side*x,1.232,z];
    fittings.add(panel([wingPoint(2.75,-0.16),wingPoint(3.08,0.03),wingPoint(5.45,1.86),wingPoint(5.45,2.00)],stripePaint));
    const flap = new THREE.Group();
    flap.position.set(side*2.9,1.11,1.85); flap.rotation.y = -side*0.12;
    flap.add(box(2.55,0.075,0.32,satin,0,0,0.12));
    g.add(flap); surfaces.push(flap);
    const x = side*0.95;
    fittings.add(cyl(0.30,0.30,0.06,24,matCarbon,x,1.36,0.905,Math.PI/2));
    fittings.add(ring(0.31,0.035,matChrome,x,1.36,0.88));
    for (let i=0;i<10;i++) {
      const a=i*Math.PI/5;
      fittings.add(rail([x+0.07*Math.cos(a),1.36+0.07*Math.sin(a),0.858],
                        [x+0.25*Math.cos(a+0.33),1.36+0.25*Math.sin(a+0.33),0.87],0.025,satin));
    }
    fittings.add(ring(0.275,0.042,satin,x,1.36,3.55));
  }
  for (const z of [-2.05,-0.48]) {
    const radius = 0.5*Math.sqrt(1-Math.pow((z+1.15)/1.6,2));
    let prev;
    for (let i=0;i<=10;i++) {
      const a=i*Math.PI/10, p=[Math.cos(a)*radius,1.565+Math.sin(a)*radius*0.95,z];
      if (prev) fittings.add(rail(prev,p,0.025,satin));
      prev=p;
    }
  }
  batchFittings(fittings); g.add(fittings);
  const gear = new THREE.Group(); g.add(gear);
  // Tricycle landing gear folds into the belly after lift-off.
  for (const sx of [-1.4, 1.4]) {
    gear.add(cyl(0.055, 0.055, 0.78, 8, matChrome, sx, 0.62, 0.35));
    gear.add(cyl(0.28, 0.28, 0.20, 14, matTire, sx, 0.24, 0.35, 0, Math.PI / 2));
  }
  gear.add(cyl(0.05, 0.05, 0.72, 8, matChrome, 0, 0.56, -2.7));
  gear.add(cyl(0.22, 0.22, 0.16, 12, matTire, 0, 0.20, -2.7, 0, Math.PI / 2));

  batchFittings(gear);
  g.position.set(-28, 21.02, 46);
  scene.add(g);
  return {
    type: 'plane', name: PLANE_FLEET[0].name, spec: PLANE_FLEET[0], mesh: g, afterburners, gear, gearExtension: 1, surfaces,
    modelNode: null,
    pos: g.position, yaw: 0, pitch: 0, roll: 0, speed: 0, throttle: 0,
    spawn: new THREE.Vector3(-28, 21.02, 46), spawnYaw: 0
  };
}

// --- 7C. HIGH-RPM TWIN-TURBINE HELICOPTER WITH MOTION-BLUR ROTOR DISC ---
function createHeli() {
  const g=new THREE.Group(),{body,mainRotor,tailRotor,blurDiscMat}=createUtilityHelicopterArt();
  g.add(body);

  g.position.set(-15, 21.02, 0);
  scene.add(g);
  return {
    type: 'heli', name: 'ROTOR-H6 TWIN-TURBINE', mesh: g, body, mainRotor, tailRotor, blurDiscMat,
    pos: g.position, yaw: -Math.PI * 0.5, vx: 0, vy: 0, vz: 0, rotorRpm: 0.55,
    spawn: new THREE.Vector3(-15, 21.02, 0), spawnYaw: -Math.PI * 0.5
  };
}

// --- 7D. SPORT YACHT ---
function createBoat() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  // Hull stations run from the raked stem to a broad transom. Separate
  // panels hold a crisp chine and an unbroken navy sheer stripe.
  const stations = [
    [-4.08,0.045,0.84,1.12],[-3.45,0.57,0.12,1.08],
    [-2.30,1.05,-0.32,0.94],[-0.85,1.25,-0.49,0.86],
    [0.8,1.28,-0.46,0.82],[2.15,1.21,-0.33,0.78],[2.72,1.12,-0.23,0.77]
  ];
  const rings = stations.map(([z,w,k,d]) => [[0,k,z],[w*0.83,k+0.35,z],[w,d-0.19,z],
    [w,d-0.08,z],[w*0.98,d,z],[-w*0.98,d,z],[-w,d-0.08,z],[-w,d-0.19,z],[-w*0.83,k+0.35,z]]);
  const fittings = new THREE.Group();
  for (let s=0;s<rings.length-1;s++) {
    const a=rings[s], b=rings[s+1];
    for (let i=0;i<a.length;i++) {
      const j=(i+1)%a.length, m=i===4 ? matBoatDeck : (i===2 || i===6 ? matHeliNavy : matBoatHull);
      fittings.add(panel([a[i],a[j],b[j],b[i]],m));
    }
  }
  fittings.add(panel([...rings[0]].reverse(),matBoatHull),panel(rings.at(-1),matBoatHull));
  for (const side of [-1,1]) {
    let prev;
    for (const [z,w,,d] of stations.slice(0,5)) {
      const foot=[side*w*0.94,d,z], top=[foot[0],d+0.42,z];
      fittings.add(rail(foot,top,0.027,matChrome));
      if (prev) fittings.add(rail(prev,top,0.033,matChrome));
      prev=top;
    }
    for (let i=0;i<3;i++) {
      const z=-1.65+i*0.55;
      const m=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),matGlass);
      const w=THREE.MathUtils.lerp(1.05,1.25,Math.min(1,(z+2.30)/1.45));
      m.scale.set(0.05,0.10,0.18);m.position.set(side*(w-0.013),0.58,z);body.add(m);
    }
    const sideGlass=[[side*1.04,0.95,-1.46],[side*0.85,1.65,-0.91],[side*0.86,1.58,0.24],[side*1.04,0.92,0.67]];
    body.add(panel(sideGlass,cabinGlass));
    fittings.add(rail(sideGlass[1],sideGlass[2],0.029,matChrome));
    fittings.add(rail([side*1.03,0.90,0.9],[side*0.88,2.15,0.6],0.055,satin));
    fittings.add(rail([side*1.02,0.86,1.45],[side*0.88,2.15,0.60],0.045,satin));
    fittings.add(box(0.70,0.15,0.60,creme,side*0.54,1.03,0.12));
    const back=box(0.70,0.47,0.13,creme,side*0.54,1.24,0.42);
    back.rotation.x=0.15; fittings.add(back);
    fittings.add(box(0.50,0.71,0.49,matJetSlate,side*0.55,0.69,3.02));
    fittings.add(cyl(0.23,0.25,0.32,12,matBoatHull,side*0.55,1.08,3.02));
  }
  const wind=[[-1.04,0.95,-1.46],[1.04,0.95,-1.46],[0.85,1.65,-0.91],[-0.85,1.65,-0.91]];
  body.add(panel(wind,cabinGlass));
  wind.forEach((a,i)=>fittings.add(rail(a,wind[(i+1)%4],0.033,matChrome)));
  fittings.add(box(1.76,0.13,0.32,matBoatHull,0,2.15,0.6));
  fittings.add(cyl(0.18,0.22,0.17,18,matBoatHull,0.45,2.27,0.6));
  fittings.add(rail([-0.5,2.2,0.6],[-0.52,2.77,0.66],0.018,satin));
  fittings.add(box(1.94,0.17,0.61,creme,0,0.99,1.83),box(1.95,0.32,0.16,creme,0,1.16,2.08));
  fittings.add(box(0.69,0.45,0.41,matBoatHull,0.50,1.08,-0.63));
  const wheel=ring(0.16,0.026,matCarbon,0.5,1.32,-0.40);wheel.rotation.x=-0.26;
  fittings.add(wheel,box(1.84,0.13,0.34,matBoatDeck,0,0.60,2.81));
  batchFittings(fittings);body.add(fittings);
  g.position.set(100, WATER_Y + 0.65, 20);
  scene.add(g);
  return { type: 'boat', name: 'MARINER-X SPORT YACHT', mesh: g, body, pos: g.position, yaw: -Math.PI * 0.5, speed: 0, spawn: new THREE.Vector3(100, WATER_Y + 0.65, 20), spawnYaw: -Math.PI * 0.5 };
}

const vehicles = { car: createCar(), plane: createPlane(), heli: createHeli(), boat: createBoat() };
const vehicleList = [vehicles.car, vehicles.plane, vehicles.heli, vehicles.boat];
audio.setVehicleProvider(() => vehicles);

// 3rd-Person Articulated Tactical Operator (replaces Minecraft Steve)
import {contourBorder} from './landscape-mesh.js';
import {performer} from './performer.js';
import {buildCyberViewHand} from './cyber-robot.js';
import {buildCreativeViewGlove} from './creative-view-gloves.js';
import {createWearableJetpack} from './jetpack-art.js';
function buildTacticalOperator(){
  const rig=performer(0,true),{torso}=rig;
  const heldBlock=new THREE.Mesh(new THREE.SphereGeometry(.08,8,6),new THREE.MeshStandardMaterial());
  heldBlock.visible=false;rig.elbowR.add(heldBlock);
  const {jetpack,jetFlames}=createWearableJetpack();
  torso.add(jetpack);

  return {...rig,heldBlock,jetpack,jetFlames};
}
const steve = buildTacticalOperator();
const avatar = steve.root; avatar.visible = false; scene.add(avatar);

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/assets/three-r160/examples/jsm/libs/draco/gltf/');
dracoLoader.preload();
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);
gltfLoader.setMeshoptDecoder(MeshoptDecoder);

const modelCache = new Map();
const birdMixers = [], birds = [];

function normalizeGLBModel(root, targetLen, yawOffset = 0) {
  root.traverse(o => {
    if (o.name === 'WheelFrontL' || o.name === 'WheelFrontR') {
      const e = new THREE.Euler().setFromQuaternion(o.quaternion, 'ZYX');
      e.z = 0;
      o.quaternion.setFromEuler(e);
    }
  });
  const pivot = new THREE.Group();
  pivot.add(root);
  pivot.updateMatrixWorld(true);
  const b0 = new THREE.Box3().setFromObject(pivot);
  const s0 = new THREE.Vector3(); b0.getSize(s0);
  if (s0.x > s0.z * 1.15) root.rotation.y = Math.PI / 2;
  if (yawOffset) root.rotation.y += yawOffset;
  pivot.updateMatrixWorld(true);
  const b1 = new THREE.Box3().setFromObject(pivot);
  const s1 = new THREE.Vector3(); b1.getSize(s1);
  const maxSpan = Math.max(0.001, s1.x, s1.z);
  const sc = targetLen / maxSpan;
  pivot.scale.multiplyScalar(sc);
  pivot.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(pivot);
  const c2 = new THREE.Vector3(); b2.getCenter(c2);
  // The P1's rotated decorative boxes reach far below their real vertices.
  // Measure its authored merged tread mesh, keeping the existing silhouette,
  // scale, center, carrier position and wheel/collision coordinate contracts.
  const treads=root.getObjectByName('Tyre_RF_2_Tyre_0');
  const treadY=treads?new THREE.Box3().setFromObject(treads,true).min.y:NaN;
  const contactY=Number.isFinite(treadY)&&treadY>=b2.min.y-.001&&
    treadY-b2.min.y<=targetLen*.35?treadY:b2.min.y;
  pivot.position.set(-c2.x, -contactY + 0.02, -c2.z);
  pivot.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const wrap = new THREE.Group();
  wrap.add(pivot);
  return wrap;
}
function disposeObject3D(obj) {
  obj?.traverse?.(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) m[k]?.dispose?.();
        m.dispose?.();
      }
    }
  });
}
function loadCachedGLB(url, targetLen, yawOffset = 0, needed = null) {
  if (!url) return Promise.resolve(null);
  if (!modelCache.has(url)) {
    if (IS_MOBILE && modelCache.size >= 4) {
      const activeUrl=vehicles.car.spec?.url;
      for (const k of modelCache.keys()) {
        if (k === activeUrl || k.includes('transport_a380') || k.includes('tank_bastion')) continue;
        const oldPromise = modelCache.get(k);
        modelCache.delete(k);
        oldPromise?.then(disposeObject3D).catch(() => {});
        break;
      }
    }
    modelCache.set(url, gltfLoader.loadAsync(url).then(gltf => gltf.scene));
  }
  return modelCache.get(url).then(rawScene => !needed||needed()?normalizeGLBModel(rawScene.clone(true),targetLen,yawOffset):null);
}

function batchConceptBody(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const groups = new Map();
  root.traverseVisible(mesh => {
    const {geometry,material} = mesh;
    if (!mesh.isMesh || mesh.children.length || mesh.isSkinnedMesh || Array.isArray(material) || material.transparent ||
        material.transmission > 0 || mesh.matrixWorld.determinant() <= 0 || mesh.morphTargetInfluences) return;
    if (geometry.drawRange.start || geometry.drawRange.count !== Infinity ||
        Object.values(geometry.attributes).some(attribute => attribute.isInterleavedBufferAttribute)) return;
    const attributes = Object.entries(geometry.attributes).sort(([a],[b]) => a.localeCompare(b))
      .map(([name,attribute]) => [name,attribute.array.constructor.name,attribute.itemSize,attribute.normalized].join(':'));
    const key = [material.id,Boolean(geometry.index),mesh.renderOrder,mesh.layers.mask,attributes.join('|')].join(';');
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(mesh);
  });
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map(mesh => mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld)));
    const geometry = mergeGeometries(parts);
    parts.forEach(part => part.dispose());
    if (!geometry) continue;
    const first = meshes[0], combined = new THREE.Mesh(geometry,first.material);
    combined.castShadow = combined.receiveShadow = true;
    combined.renderOrder = first.renderOrder;
    combined.layers.mask = first.layers.mask;
    combined.userData.conceptBatch = true;
    for (const mesh of meshes) mesh.removeFromParent();
    root.add(combined);
  }
}

let brMatch = null, racingCtrl = null, creativeSandbox = null, wuwaMinimap = null, garageShowroom = null, activeTank = null;
let carArena=null,carArenaUi=null,arenaLaunching=false,lastArenaSetup=null;
const phantomPhase=createPhantomPhase();
let creativeTrialOffer=null, carFitSerial=0, creativeFitGeneration=0;
function canTestDriveCars(){
  return state.started&&!state.loading&&!ruralWorld&&state.gameMode==='creative'&&
    (creativeSandbox?.active||savedWorldPlaying())&&!brLaunchGate.pending&&!brMatch?.active&&
    !racingCtrl?.active&&!raceLaunching&&!carArena?.active&&!arenaLaunching&&!challenges.active&&!driftRun.active;
}
function liveCreativeTrial(){
  return Boolean(creativeTrialOffer&&vehicles.car.spec?.id===creativeTrialOffer.stock.id&&canTestDriveCars());
}
function clearCarModel(c){
  if(!c.modelNode)return;
  c.modelNode.traverse(mesh=>{if(mesh.userData.conceptBatch)mesh.geometry.dispose();});
  c.body.remove(c.modelNode);
  c.modelNode=null;
  c.wheels=[];
}
function installCarModel(c,m,id,paint,appearance=stockAppearance){
  clearCarModel(c);
  c.fallback.visible=false;
  c.wheels=[];
  if(id==='ferrari458'){
    const bp=m.getObjectByName('body');if(bp)bp.material=matCarPaint;
    const gp=m.getObjectByName('glass');if(gp)gp.material=matGlass;
    for(const wn of ['wheel_fl','wheel_fr','wheel_rl','wheel_rr']){
      const wheel=m.getObjectByName(wn);if(wheel)c.wheels.push(wheel);
    }
  }
  if(id==='phantom'){
    for(const wn of ['WheelFrontL','WheelFrontR','WheelRearL','WheelRearR']){
      const wheel=m.getObjectByName(wn);if(wheel)c.wheels.push(wheel);
    }
  }else applyVehicleAppearance(m,paint,appearance);
  if(id==='conceptx'){
    batchConceptBody(m);
    m.traverse(mesh=>{
      if(mesh.isMesh&&mesh.material?.transmission>0)mesh.userData.thinVehicleGlass=true;
    });
  }
  c.modelNode=m;c.body.add(m);
}
function finishCarPhase(){
  if(phantomPhase.busy&&state.started&&!state.loading&&!phantomPhase.stop(vehicles.car.pos,phantomWorld)){
    showPrompt('Phantom is backing out. Change cars when clear.',2);return false;
  }
  phantomPhase.interrupt();
  return true;
}
async function equipCarSpec(idx, paintHex = null,allowSoloTune=true,readOnly=false) {
  if(!Number.isInteger(idx)||!CAR_FLEET[idx])return false;
  const index=idx;
  const stock=CAR_FLEET[index],kit=readOnly?savedCarOwnership():savedKit();
  if(!canSelectFleetVehicle(stock,kit))return false;
  if(!finishCarPhase())return false;
  const fit=++carFitSerial;
  brMatch?.releaseDriverCar();
  activeCarIdx=index;
  const spec=allowSoloTune&&stock.id!=='phantom'&&sandboxSession&&!ruralWorld&&!activeCustomMap?soloVehicleSpec(stock,kit):stock;
  const selectedOffer=equippedVehicleId(stock,kit)??stock.id;
  const c=vehicles.car;
  if(creativeTrialOffer){creativeTrialOffer=null;clearCarModel(c);c.fallback.visible=true;}
  c.spec=spec;c.name=fleetVehicleLabel(stock,kit);c.nitro=spec.nitroCap;
  const current=()=>fit===carFitSerial&&!c.brVisual;
  try{
    const m=await loadCachedGLB(spec.url,spec.targetLen||4.65,spec.yawOffset||0,current);
    if(!m||!current())return false;
    const appearance=equippedVehicleAppearance(kit,selectedOffer);
    installCarModel(c,m,spec.id,vehicleCatalog[selectedOffer]?.paint??paintHex??appearancePaintHex(appearance),appearance);
  }catch(error){
    console.warn('Car GLB fallback:',error);
    if(!current())return false;
    c.fallback.visible=true;
  }
  if(state.mode==='car')updateModeUI();
  return true;
}
function safeGarageCreativeFoot(allowLanding=false){
  if(state.mode!=='foot'||state.flyMode||riding||creativeSandbox?.jetpack?.active||
    creativeTowerLiftTerrain&&creativeTowerLift?.riding||getBlock(state.px,state.py+.12,state.pz)===B.WATER)return false;
  if(state.onGround)return true;
  if(!allowLanding||state.vy>0.05)return false;
  const floor=getFloorUnder(state.px,state.pz,state.py);
  return Number.isFinite(floor)&&state.py>=floor-.05&&state.py-floor<=.35&&
    isSolid(state.px,floor-.10,state.pz)&&getBlock(state.px,floor+.1,state.pz)!==B.WATER;
}
async function equipCreativeTrial(index,{stockOnly=false}={}){
  const offer=CREATIVE_CAR_FLEET[index];
  const originX=state.px,originY=state.py,originZ=state.pz;
  const canFit=()=>canTestDriveCars()&&(!stockOnly||safeGarageCreativeFoot(true)&&
    Math.hypot(state.px-originX,state.pz-originZ)<=1.8&&Math.abs(state.py-originY)<=.75);
  if(!Number.isInteger(index)||!offer||!canFit())return false;
  const fit=++carFitSerial,generation=creativeFitGeneration,c=vehicles.car;
  const current=()=>fit===carFitSerial&&generation===creativeFitGeneration&&!c.brVisual&&canFit();
  const ownership=savedCarOwnership();
  const spec=creativeCarSpec(offer,ownership,!stockOnly&&sandboxSession&&!activeCustomMap);
  let model;
  try{
    model=await loadCachedGLB(spec.url,spec.targetLen||4.65,spec.yawOffset||0,current);
  }catch(error){
    console.warn('Creative test drive model unavailable:',error);
    if(current())showPrompt('Could not load this car. Try again.',2);
    return false;
  }
  if(!model||!current()||!finishCarPhase())return false;
  // A free trial gets stock looks until its exact vehicle is actually owned.
  const appearance=stockOnly?stockAppearance:equippedVehicleAppearance(ownership,offer.id);
  installCarModel(c,model,spec.id,offer.paint??appearancePaintHex(appearance),appearance);
  c.spec=spec;c.name=offer.name;c.nitro=spec.nitroCap;
  creativeTrialOffer=offer;
  return true;
}
async function restorePersonalCarAfterTrial(){
  // Invalidate an in-flight Creative model even if it had not reached the driver yet.
  ++creativeFitGeneration;
  if(!creativeTrialOffer)return;
  if(state.mode==='car')enterMode('foot');
  const kit=savedCarOwnership();
  phantomPhase.interrupt();
  document.body.classList.remove('creative-test-drive');
  await equipCarSpec(Math.max(0,CAR_FLEET.findIndex(x=>x.id===kit.fleet?.car&&canSelectFleetVehicle(x,kit))),null,false,true);
}
async function equipPlaneSpec(idx,allowSoloTune=true) {
  activePlaneIdx = ((idx % PLANE_FLEET.length) + PLANE_FLEET.length) % PLANE_FLEET.length;
  const stock=PLANE_FLEET[activePlaneIdx];
  const spec=allowSoloTune&&sandboxSession&&!ruralWorld&&!activeCustomMap?{...stock}:stock;
  if(spec!==stock)tuneFleet([spec],savedKit());
  const p = vehicles.plane;
  p.spec = spec; p.name = spec.name;
  setVehicleStyle(p.mesh,'plane',spec.id==='viper'?savedKit().walletStyles?.plane:null);
  p.wingtips = [new THREE.Vector3(5.7, 1.9, 1.8), new THREE.Vector3(-5.7, 1.9, 1.8)];
  const showBuiltIn = !spec.url;
  p.mesh.children.forEach(ch => { if (ch !== p.modelNode) ch.visible = showBuiltIn; });
  if (p.modelNode) { p.mesh.remove(p.modelNode); p.modelNode = null; }
  if (spec.url) {
    try {
      const m = await loadCachedGLB(spec.url, spec.targetLen || 12.2, spec.yawOffset || 0);
      m.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m);
      const wy = box.min.y + (box.max.y - box.min.y) * 0.42;
      const wz = box.max.z * 0.35;
      p.wingtips = [new THREE.Vector3(box.max.x * 0.94, wy, wz), new THREE.Vector3(box.min.x * 0.94, wy, wz)];
      p.modelNode = m; p.mesh.add(m);
    } catch (err) {
      console.warn('Plane GLB fallback:', err);
      p.mesh.children.forEach(ch => { ch.visible = true; });
    }
  }
  if (state.mode === 'plane') updateModeUI();
}
const initialKit=savedKit();
equipCarSpec(Math.max(0,CAR_FLEET.findIndex(x=>x.id===initialKit.fleet?.car&&canSelectFleetVehicle(x,initialKit))),getSavedPaintHex());
const savedJet=PLANE_FLEET.findIndex(x=>x.id===initialKit.fleet?.plane);
if(savedJet>0)equipPlaneSpec(savedJet);

gltfLoader.load('https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Parrot.glb', (gltf) => {
  for (let i = 0; i < 6; i++) {
    const b = gltf.scene.clone(true); b.scale.setScalar(0.035); scene.add(b);
    const mx = new THREE.AnimationMixer(b); if (gltf.animations[0]) mx.clipAction(gltf.animations[0]).play();
    birdMixers.push(mx); birds.push({ mesh: b, ang: i * 1.05, rad: 34 + i * 9, y: 38 + i * 3, spd: 0.28 + i * 0.04 });
  }
},undefined,()=>{
  const bodyMat=new THREE.MeshStandardMaterial({color:0x4baac0,roughness:.82});
  const wingMat=new THREE.MeshStandardMaterial({color:0xe8aaa0,roughness:.86});
  for(let i=0;i<6;i++){
    const mesh=new THREE.Group();
    mesh.add(box(.31,.28,.65,bodyMat,0,0,0),box(.23,.23,.24,bodyMat,0,.08,-.35));
    const wings=[-1,1].map(side=>{
      const wing=new THREE.Group();wing.position.x=side*.15;
      wing.add(box(.61,.07,.31,wingMat,side*.31,0,0));mesh.add(wing);return wing;
    });
    scene.add(mesh);
    let phase=i;
    birdMixers.push({update(dt){
      phase+=dt*15;
      wings[0].rotation.z=Math.sin(phase)*.7;
      wings[1].rotation.z=-wings[0].rotation.z;
    }});
    birds.push({mesh,ang:i*1.05,rad:34+i*9,y:38+i*3,spd:.28+i*.04});
  }
});

// Roaming Sheep & Pigs
const mobs = [];
const matWool = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.92 }), matSheepFace = new THREE.MeshStandardMaterial({ color: 0xd8b89a, roughness: 0.85 }), matPig = new THREE.MeshStandardMaterial({ color: 0xf29cb0, roughness: 0.82 }), matBlack = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.9 });
for (let i = 0; i < 12; i++) {
  const isSheep = i % 2 === 0, g = new THREE.Group();
  if (isSheep) g.add(box(0.85,0.72,1.25,matWool,0,0.82,0), box(0.54,0.52,0.56,matSheepFace,0,1.04,-0.78), box(0.1,0.1,0.04,matBlack,-0.14,1.1,-1.07), box(0.1,0.1,0.04,matBlack,0.14,1.1,-1.07));
  else g.add(box(0.78,0.65,1.15,matPig,0,0.72,0), box(0.54,0.5,0.54,matPig,0,0.88,-0.74), box(0.28,0.18,0.12,matPig,0,0.78,-1.04));
  const lm = isSheep ? matSheepFace : matPig;
  const legs = [box(0.22,0.48,0.22,lm,-0.24,0.24,-0.42), box(0.22,0.48,0.22,lm,0.24,0.24,-0.42), box(0.22,0.48,0.22,lm,-0.24,0.24,0.42), box(0.22,0.48,0.22,lm,0.24,0.24,0.42)];
  legs.forEach(l => g.add(l));
  const mx = 16 + (hash2(i * 11, 3) - 0.5) * 32, mz = -22 + (hash2(i * 17, 9) - 0.5) * 24;
  g.position.set(mx, getTopGroundY(mx, mz), mz); scene.add(g);
  mobs.push({ mesh: g, legs, yaw: hash2(i, 7) * Math.PI * 2, timer: 1 + hash2(i, 4) * 3, moving: true, phase: i });
}

const handGroup = new THREE.Group();
const handMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(.17,1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
handMesh.position.set(0.42, -0.34, -0.62); handMesh.rotation.set(0.25, 0.55, 0.1);
const handWeaponSlot = new THREE.Group();
const sleeves=new THREE.Group();
const wrist=new THREE.Group(),supportHand=new THREE.Group(),sleeveSkins=[];
for(const hand of [wrist,supportHand]){
  const standard=buildCreativeViewGlove(hand===supportHand);
  const explorer=buildCyberViewHand(hand===supportHand);explorer.visible=false;
  hand.add(standard,explorer);sleeves.add(hand);
  sleeveSkins.push({standard,explorer});
}
function showBattleRoyaleAvatar(on){
  if(steve.cyberActive()===on||!steve.setCyber(on))return;
  for(const {standard,explorer} of sleeveSkins){
    standard.visible=!on;explorer.visible=on;
  }
}
handGroup.add(sleeves);
handWeaponSlot.position.set(0.36, -0.28, -0.64);
handGroup.add(handMesh, handWeaponSlot); camera.add(handGroup); scene.add(camera);

const selBox = new THREE.LineSegments(new THREE.EdgesGeometry(new ProfileGeometry(1.006, 1.006, 1.006)), new THREE.LineBasicMaterial({ color: 0x111111 }));
selBox.visible = false; scene.add(selBox);

const MAX_PART = 180;
const partMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.14,0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 }), MAX_PART);
partMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const parts = Array.from({ length: MAX_PART }, () => ({ life: 0, max: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, s: 1 }));
partMesh.frustumCulled = false;
let partCursor = 0; scene.add(partMesh);

// OptiFine-style Dynamic Handheld Light (glows warmly when holding Glowstone!)
const handLight = new THREE.PointLight(0xffcb74, 0, 18, 1.5);
scene.add(handLight);

// Real Minecraft Weather: GPU Instanced Rain Streaks
const RAIN_COUNT = IS_MOBILE ? 220 : 420;
const rainMesh = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(.004,.012,1.25,4),
  new THREE.MeshBasicMaterial({ color: 0xaed4ff, transparent: true, opacity: 0.45 }),
  RAIN_COUNT
);
rainMesh.visible = false;
const rainDrops = Array.from({ length: RAIN_COUNT }, (_, i) => ({
  ox: (hash2(i, 91) - 0.5) * 44, y: hash2(i, 92) * 28, oz: (hash2(i, 93) - 0.5) * 44, spd: 22 + hash2(i, 94) * 8
}));
scene.add(rainMesh);
function spawnParticle(x, y, z, vx, vy, vz, life = 0.6, s = 1.0) {
  if(graphics.particles==='Low'&&Math.random()<.5)return;
  const p = parts[partCursor]; partCursor = (partCursor + 1) % MAX_PART;
  p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.max = life; p.s = s;
}

const fuses = new Map();
const FUSE_SECONDS = 1.25;
function detonateAllTNT() {
  for (const key of placedTNTs) if (!fuses.has(key)) fuses.set(key,FUSE_SECONDS);
}
function tickFuses(dt) {
  const targets = [];
  for (const [key,time] of fuses) {
    if (!placedTNTs.has(key)) { fuses.delete(key); continue; }
    const next = time-dt;
    if (next <= 0) { targets.push(key); fuses.delete(key); continue; }
    fuses.set(key,next);
    if (Math.floor(time*10)!==Math.floor(next*10)) {
      const [x,y,z]=key.split(',').map(Number);
      spawnParticle(x+.5,y+1,z+.5,0,1.6,0,.25,.65);
    }
  }
  if (targets.length) blastTNT(targets);
}
function showCreativeBlast(x,y,z,radius){
  if(state.gameMode==='creative'&&!ruralWorld&&(creativeSandbox?.active||savedWorldPlaying())&&
    !brMatch?.active&&!racingCtrl?.active&&!carArena?.active){
    creativeBlastFx.show(x,y,z,radius,{reduced:preferences.reduced,low:qualityLevel===0});
  }
}
function blastTNT(targets) {
  if (placedTNTs.size === 0) return;
  const changes = new Map(); audio.playExplosion();
  for (const k of targets) {
    const [tx, ty, tz] = k.split(',').map(Number);
    showCreativeBlast(tx+.5,ty+.5,tz+.5,3.2);
    for (let dy = -3; dy <= 3; dy++)
      for (let dz = -3; dz <= 3; dz++)
        for (let dx = -3; dx <= 3; dx++)
          if (dx * dx + dy * dy + dz * dz <= 10 && ty + dy > 1 && ty + dy < H - 1) changes.set(`${tx + dx},${ty + dy},${tz + dz}`, B.AIR);
    for (let i = 0; i < 28; i++) spawnParticle(tx + 0.5, ty + 0.5, tz + 0.5, (Math.random() - 0.5) * 14, 3 + Math.random() * 10, (Math.random() - 0.5) * 14, 0.9, 1.3);
  }
  applyEdits(changes);
}

/* ============================================================
   9. UNIVERSAL 3D SOLID-BLOCK AABB COLLISION ENGINE
   ============================================================ */
function boxCollidesWorld(cx, yMin, cz, hw, height, hd = hw) {
  if(creativeTowerLiftTerrain&&creativeTowerLift?.cabinBlocks(cx,yMin,cz,hw,height,hd)||
     creativeLightworksFreight&&creativeLightworks?.cabinBlocks(cx,yMin,cz,hw,height,hd))return true;
  if(height>0&&roomDetails.physics.blocked(cx,yMin,cz,hw,height,hd))return true;
  const minX = Math.floor(cx - hw), maxX = Math.floor(cx + hw);
  const minY = Math.floor(yMin),    maxY = Math.floor(yMin + height);
  const minZ = Math.floor(cz - hd), maxZ = Math.floor(cz + hd);
  for (let y = minY; y <= maxY; y++)
    for (let z = minZ; z <= maxZ; z++)
      for (let x = minX; x <= maxX; x++)
        if (isSolid(x, y, z)) return true;
  return false;
}

const metrics = { firstPlayableMs: 0, flightP95Ms: 0, longestEditMs: 0 };
window.voxelMetrics = metrics;
const flightIntervals = [];
let previousFrame = 0, previousFlight = false;
const findCat = (name, fb = 0) => { const i = BUILD_CATALOG.findIndex(b => b.name === name); return i >= 0 ? i : fb; };
const defaultHotbar = [
  findCat('DIAMOND SWORD', 0),
  findCat('M4A1 ASSAULT RIFLE', 1),
  findCat('AWP SNIPER (8X SCOPE)', 2),
  findCat('TACTICAL SHOTGUN', 3),
  findCat('GRASS BLOCK', 0),
  findCat('REDSTONE DUST', 4),
  findCat('STICKY PISTON', 5),
  findCat('LEVER (R-CLICK TOGGLE)', 6),
  findCat('TNT (Z TO IGNITE)', 6)
];
const emptyHand = {id:B.AIR,name:'Empty hand'};
const state = {
  harborJob: 'idle', started: false, loading: false, mode: 'foot', gameMode: 'creative',
  hp: 100, maxHp: 100, lastHitTime: 0,
  camFirstPerson: true, flyMode: false, sneaking: false, sprinting: false, raining: false,
  invOpen: false, hotbarSlots: [...defaultHotbar], selectedSlot: sandboxSession&&!ruralWorld?4:0, timeOfDay: 0.34,
  px: 8.5, py: 21.1, pz: 4.5, vx: 0, vy: 0, vz: 0, yaw: -2.4, pitch: -0.05,
  homeX: 8.5, homeY: 21.1, homeZ: 4.5,
  onGround: false, walkCycle: 0, handSwing: 0, lastSpaceTime: -Infinity, lastWTime: -Infinity,
  slideTimer: 0, slideDirX: 0, slideDirZ: 0, eyeOffset: 0,
  orbitYaw: 0, orbitPitch: 0.24, orbitDist: 10.5, activeAnim: 'idle', bumpCd: 0,
  holdBtn: -1, holdTimer: 0
};
const editHistory=buildHistory();
const SAVE_KEY=slotKey(state.gameMode==='survival'||ruralWorld?'survival':'creative',slotId);
const survivalItems = new Map();
let packLayout=null;
let needs=needsState(),lastSafe=null,spectate=null;
const peaceful=()=>ruralWorld&&needs.difficulty==='Peaceful';
if(ruralWorld){
  const {x,y,z,yaw,pitch}=survivalSpawn;
  Object.assign(state,{gameMode:'survival',px:x,py:y,pz:z,yaw,pitch,homeX:x,homeY:y,homeZ:z,hotbarSlots:Array(9).fill(null)});
}

let climate=restoreClimate(null,ruralWorld);
let archiveState=freshArchive(),savedMachines=null;
let savedResources=null,savedClaims=null;
let survivalData=readSurvival(),survivalStats=survivalBonuses(survivalData);
let fieldData=readFieldData();
let repository=null,saveBlocked=false;
async function loadSavedWorld() {
  try {
    repository=await worldStore(SAVE_KEY,CHUNK);
    const d=repository.data;
    if(ruralWorld){
      worldSeed=d?d.seed??null:crypto.getRandomValues(new Uint32Array(1))[0];
      villageGeneration=!d?3:[2,3].includes(d.villageGeneration)?d.villageGeneration:1;
      const {x,y,z,yaw,pitch}=configureRural(worldSeed,villageGeneration);
      Object.assign(state,{px:x,py:y,pz:z,yaw,pitch,homeX:x,homeY:y,homeZ:z});
    }
    if(!d)return;
    if(d.mode&&d.mode!==state.gameMode)throw Error('World mode mismatch');
    savedNavigation=d.navigation;
    if(!ruralWorld&&d.template&&d.template!=='Voxel Earth'){
      standardEarth=false;
      worldTemplate=d.template;terrainOptions=d.options;worldSeed=d.seed;
      landscape=terrainFor(worldTemplate,worldSeed,terrainOptions);
      getTerrainInfo=landscape.terrain;computeBlockWithInfo=landscape.block;getBiome=landscape.biome;
      [state.px,state.py,state.pz]=landscape.spawn;
      [state.homeX,state.homeY,state.homeZ]=landscape.spawn;
      if(Array.isArray(d.position)&&d.position.length===5&&d.position.every(Number.isFinite)){
        [state.px,state.py,state.pz,state.yaw,state.pitch]=d.position;
      }
    }
    if(Number.isFinite(d.time)&&d.time>=0&&d.time<1)state.timeOfDay=d.time;
    climate=restoreClimate(d,ruralWorld);state.raining=d.raining===true;
    if(Number.isInteger(d.slot)&&d.slot>=0&&d.slot<9)state.selectedSlot=d.slot;
    if(repository.recovered)document.getElementById('save-status').textContent='Recovered a backup of your world.';
    archiveState=readArchive(d.archive);
    savedMachines=d.machines;
    fieldData=readFieldData(d.fieldLife);
    savedResources=d.resources;savedClaims=d.chests;
    if(ruralWorld){
      packLayout=d.packLayout;
      needs=needsState(d.needs,true);
      state.hp=needs.ended?0:restoredHealth(d.hp,state.maxHp);
      if(state.hp<state.maxHp)state.lastHitTime=performance.now();
      for(const [key,value] of Object.entries(d.items??{})){
        const index=Number(key);
        if(BUILD_CATALOG[index]&&Number.isSafeInteger(value)&&value>0)survivalItems.set(index,value);
      }
      if(Array.isArray(d.hotbar))state.hotbarSlots=state.hotbarSlots.map((_,i)=>survivalItems.has(d.hotbar[i])?d.hotbar[i]:null);
      if(Array.isArray(d.position)&&d.position.length===5&&d.position.every(Number.isFinite)&&d.position[1]>0&&d.position[1]<H){
        [state.px,state.py,state.pz,state.yaw,state.pitch]=d.position;
      }
    }
    survivalData=readSurvival(d.survival);
    if(needs.bed||needs.camp)survivalData.log.shelter=true;
    survivalStats=survivalBonuses(survivalData);
    for (const [key, dir] of Object.entries(d.pistonFacings || {})) {
      if (Number.isInteger(dir) && PISTON_DIRS[dir]) pistonFacings.set(key,dir);
    }
    postAllWorkers({type:'facings', entries:[...pistonFacings]});
    if (Array.isArray(d.edits)) {
      for (const item of d.edits) {
        if (!Array.isArray(item)) continue;
        const [k, id] = item;
        if (!/^-?\d+,\d+,-?\d+$/.test(k) || !Number.isInteger(id) || id < 0 || id > B.BEDROLL) throw Error('Unknown block in save');
        modifiedBlocks.set(k, id);roomDetails.reset();
        if (id === B.TNT) placedTNTs.add(k);
      }
      if (chunkWorkers.length > 0 && modifiedBlocks.size > 0) postAllWorkers({ type: 'edits', changes: [...modifiedBlocks.entries()] });
    }
    if (['repair','sail','complete'].includes(d.harborJob)) state.harborJob = d.harborJob;
    if (Array.isArray(d.home) && d.home.length === 3 && d.home.every(Number.isFinite)) { state.homeX = d.home[0]; state.homeY = d.home[1]; state.homeZ = d.home[2]; }
    if(ruralWorld){
      for(const [id,entries] of Object.entries(d.realmEdits??{})){
        if(!destination(id,worldSeed)||!Array.isArray(entries))throw Error('Unknown realm layer');
        const changes=new Map();
        for(const [key,block] of entries){
          if(!/^-?\d+,\d+,-?\d+$/.test(key)||!Number.isInteger(block)||block<0||block>B.BEDROLL)throw Error('Invalid realm edit');
          changes.set(key,block);
        }
        realmEdits.set(id,changes);
      }
      if(survivalData.realm)activateLayer(survivalData.realm);
    }
    repository.data=null;
  } catch (error) {
    saveBlocked=true;
    console.warn('World load failed',error);
    document.getElementById('save-status').textContent='Unable to read world storage. Saving disabled to protect existing data. Export this session before leaving.';
  }
}
let saveDebounce = null, savePending = false,saveSequence=0;
const syncLabel=document.getElementById('world-sync');
function worldSnapshot(){
  const payload={machines:redstoneSys?.exportMeta(),archive:archiveState,fieldLife:fieldData,survival:survivalData,chests:craftSys?Object.fromEntries(craftSys.claims):savedClaims,resources:craftSys?.bag,pistonFacings:Object.fromEntries(pistonFacings),harborJob:state.harborJob,home:[state.homeX,state.homeY,state.homeZ]};
  if(ruralWorld)Object.assign(payload,{realmEdits:Object.fromEntries([...realmEdits].map(([id,map])=>[id,[...map]])),packLayout,villageGeneration,needs,hp:state.hp,items:Object.fromEntries(survivalItems),hotbar:state.hotbarSlots,position:[state.px,state.py,state.pz,state.yaw,state.pitch]});
  if(landscape)payload.position=[state.px,state.py,state.pz,state.yaw,state.pitch];
  return {...payload,template:worldTemplate,options:terrainOptions,navigation:savedNavigation,schema:1,mode:state.gameMode,seed:worldSeed,generator:worldSeed===null?1:2,time:state.timeOfDay,climate:{...climate},raining:state.raining,slot:state.selectedSlot};
}
async function saveWorldNow(silent = false,commit=false) {
  if(crossing||buildPending&&!commit)return false;
  if(saveBlocked||!repository)return false;
  const seq=++saveSequence;
  syncLabel.textContent='Saving…';
  clearTimeout(saveDebounce);
  savePending=false;
  try {
    await repository.save(worldSnapshot(),overworldEdits.size);
    if(seq===saveSequence){
      document.getElementById('save-status').textContent = '';
      syncLabel.textContent='Saved at '+new Date().toLocaleTimeString();
    }
    if (!silent) showPrompt(`WORLD SAVED (${modifiedBlocks.size} EDITS)`, 1.8);
    return true;
  } catch (error) {
    savePending = true;
    syncLabel.textContent='Save failed';
    document.getElementById('save-status').textContent = error.message.includes('another tab')
      ? 'World changed in another tab. Export your session before reloading.'
      : 'Save failed. Export your session, check storage and retry Save World.';
    return false;
  }
}
function queueAutoSave() {
  if(!sandboxSession)return;
  savePending = true;
  clearTimeout(saveDebounce);
  saveDebounce = setTimeout(() => saveWorldNow(true), 1200);
}
if(sandboxSession)await loadSavedWorld();
setInterval(()=>{
  if(state.started&&!document.hidden&&(savePending||ruralWorld&&!needs.ended))saveWorldNow(true);
},15000);
window.addEventListener('pagehide', () => { if (savePending||ruralWorld&&state.started) saveWorldNow(true); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (savePending||ruralWorld&&state.started)) saveWorldNow(true);
});
buildChunkNow(Math.floor(state.px / CHUNK), Math.floor(state.pz / CHUNK));
const keys = {};
const touchState = { joyX: 0, joyY: 0, lookId: null, lastLX: 0, lastLY: 0, up: false, down: false, brake: false, jetpack: false, touchHoldMine: false, touchMineTimer: 0, screenHoldTimer: 0, screenDragDist: 0, screenDestroying: false, screenMineTick: 0 };

const hotbarEl = document.getElementById('hotbar');
// Source rectangles account for the different silhouettes in the illustrated sheet.
const itemFrames = {
  sword_diamond:[104,1,351,336], rifle_m4:[549,19,430,305],
  sniper_awp:[1059,10,464,315], shotgun_tac:[31,343,460,323],
  rpg_launcher:[535,346,465,317], redstone_wrench:[1090,338,402,336],
  pickaxe_diamond:[91,677,359,340], bow_minecraft:[552,681,428,340],
  golden_apple:[1132,678,294,333]
};
const itemSheet = new Image();
itemSheet.src = new URL('../assets/item-art.png', import.meta.url).href;

function drawGearIcon(c, id) {
  c.className = 'gear-art';
  c.width = c.height = 128;
  const ctx=c.getContext('2d');
  if (id === 'ender_pearl') {
    const fill=ctx.createRadialGradient(41,31,3,65,66,58);
    ['#d3fff9','#26ebd6','#11657d','#08213d'].forEach((col,i)=>fill.addColorStop(i/3,col));
    ctx.translate(64,64);
    for(const [radius,color] of [[58,'#050b23'],[53,fill],[40,'#093249'],[34,'#39e6dc'],[27,'#092939'],[16,'#7bffef']]){
      ctx.beginPath();
      for(let i=0;i<12;i++) ctx.lineTo(radius*Math.cos(i*Math.PI/6),radius*Math.sin(i*Math.PI/6));
      ctx.closePath(); ctx.fillStyle=color; ctx.fill();
    }
    ctx.fillStyle='#f1ffff'; ctx.fillRect(-32,-35,13,13);
    return;
  }
  const frame=itemFrames[id];
  const paint=()=>{
    const scale=124/Math.max(frame[2],frame[3]);
    const w=frame[2]*scale,h=frame[3]*scale;
    ctx.clearRect(0,0,128,128);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(itemSheet,...frame,(128-w)/2,(128-h)/2,w,h);
  };
  if(itemSheet.naturalWidth) paint();
  else {
    ctx.fillStyle='#e2f2ff'; ctx.font='bold 36px sans-serif'; ctx.textAlign='center';
    ctx.fillText(id.split('_')[0].slice(0,3).toUpperCase(),64,78);
    itemSheet.addEventListener('load',paint,{once:true});
  }
}

function drawCatalogIcon(c, item) {
  if (item.weaponId && (itemFrames[item.weaponId] || item.weaponId === 'ender_pearl')) {
    drawGearIcon(c, item.weaponId);
    return;
  }
  c.width = 32; c.height = 32;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 32, 32);
  if (item.id === B.TORCH) {
    ctx.fillStyle = '#78350f'; ctx.fillRect(14, 12, 4, 16);
    ctx.fillStyle = '#f97316'; ctx.fillRect(12, 6, 8, 7);
    ctx.fillStyle = '#fef08a'; ctx.fillRect(14, 7, 4, 4);
    return;
  }
  if (item.id === B.FENCE) {
    ctx.fillStyle = '#92400e'; ctx.fillRect(6, 6, 5, 22); ctx.fillRect(21, 6, 5, 22);
    ctx.fillStyle = '#b45309'; ctx.fillRect(4, 11, 24, 4); ctx.fillRect(4, 20, 24, 4);
    return;
  }
  if (item.id === B.LADDER) {
    ctx.fillStyle = '#78350f'; ctx.fillRect(7, 3, 4, 26); ctx.fillRect(21, 3, 4, 26);
    ctx.fillStyle = '#b45309';
    for (const ry of [6, 13, 20, 25]) ctx.fillRect(11, ry, 10, 3);
    return;
  }
  if (item.id === B.REDSTONE_DUST) {
    ctx.fillStyle = '#dc2626';
    for (const [dx, dy, r] of [[16,16,5],[9,12,3],[23,13,3],[12,23,3],[21,22,2.5],[16,7,2]]) {
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fca5a5'; ctx.fillRect(14, 14, 3, 3);
    return;
  }
  if (item.id === B.REDSTONE_TORCH) {
    ctx.fillStyle = '#78350f'; ctx.fillRect(14, 12, 4, 16);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(12, 6, 8, 7);
    ctx.fillStyle = '#fef08a'; ctx.fillRect(14, 7, 4, 4);
    return;
  }
  if (item.id === B.LEVER_OFF) {
    ctx.fillStyle = '#64748b'; ctx.fillRect(9, 21, 14, 7);
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(16, 22); ctx.lineTo(24, 8); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.fillRect(22, 6, 4, 4);
    return;
  }
  if (item.id === B.BUTTON_OFF) {
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(8, 12, 16, 10);
    ctx.fillStyle = '#475569'; ctx.fillRect(8, 20, 16, 3);
    return;
  }
  if (item.id === B.PRESSURE_PLATE) {
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(4, 18, 24, 6);
    ctx.fillStyle = '#64748b'; ctx.fillRect(4, 24, 24, 2);
    return;
  }
  if (item.id === B.REPEATER_OFF) {
    ctx.fillStyle = '#64748b'; ctx.fillRect(4, 20, 24, 6);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(9, 13, 3, 7); ctx.fillRect(20, 13, 3, 7);
    ctx.fillStyle = '#991b1b'; ctx.fillRect(12, 20, 8, 2);
    return;
  }
  ctx.drawImage(rawTileCanvas, (item.tile % ATLAS_COLS) * rawTilePx, Math.floor(item.tile / ATLAS_COLS) * rawTilePx, rawTilePx, rawTilePx, 0, 0, 32, 32);
}
function renderHotbar() {
  hotbarEl.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const index=state.hotbarSlots[i];
    const item = BUILD_CATALOG[index];
    const s = document.createElement('div'); s.className = 'slot' + (i === state.selectedSlot ? ' active' : '');
    const c = document.createElement('canvas');
    if(item)drawCatalogIcon(c, item);
    const num = document.createElement('span'); num.className = 'slot-num'; num.textContent = String(i + 1);
    s.appendChild(num); if(item)s.appendChild(c);
    if(ruralWorld&&survivalItems.get(index)>1){
      const count=document.createElement('span');count.className='slot-count';count.textContent=survivalItems.get(index);s.append(count);
    }
    s.addEventListener('click', (e) => { e.stopPropagation(); selectHotbar(i); });
    hotbarEl.appendChild(s);
  }
  const moreBtn = document.createElement('button');
  moreBtn.id = 'hotbar-more'; moreBtn.className = 'slot-more'; moreBtn.title = ruralWorld ? 'Open Workshop' : 'Open Creative inventory';
  moreBtn.textContent = ruralWorld ? 'Craft' : 'Blocks';
  moreBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleInventory(true); });
  hotbarEl.appendChild(moreBtn);
  updateSelectedBlockPreview();
}
let invCategory = 'all';
function buildInventoryGrid(filter = '') {
  const grid = document.getElementById('inv-grid');
  grid.innerHTML = '';
  const q = filter.trim().toLowerCase();
  BUILD_CATALOG.forEach((item, idx) => {
    const icat = item.cat || 'block';
    if (invCategory !== 'all' && icat !== invCategory) return;
    if (q && !item.name.toLowerCase().includes(q)) return;
    const el = document.createElement('div'); el.className = 'inv-item';
    const c = document.createElement('canvas');
    drawCatalogIcon(c, item);
    const lbl = document.createElement('span'); lbl.textContent = item.name;
    el.appendChild(c); el.appendChild(lbl);
    el.addEventListener('click', () => {
      state.hotbarSlots[state.selectedSlot] = idx;
      renderHotbar();
      toggleInventory(false);
    });
    grid.appendChild(el);
  });
}
const invSearchEl = document.getElementById('inv-search');
if (invSearchEl) invSearchEl.addEventListener('input', (e) => buildInventoryGrid(e.target.value));
document.querySelectorAll('.inv-tab[data-inv-cat]').forEach(btn => {
  btn.addEventListener('click', () => {
    invCategory = btn.dataset.invCat;
    document.querySelectorAll('.inv-tab[data-inv-cat]').forEach(b => b.classList.toggle('active', b === btn));
    buildInventoryGrid(invSearchEl ? invSearchEl.value : '');
  });
});
function updateSurvivalHpUI() {
  const wrap = document.getElementById('surv-hp-wrap');
  if (wrap) wrap.style.display = state.gameMode === 'survival' ? 'flex' : 'none';
  const fill = document.getElementById('surv-hp-fill');
  if (fill) fill.style.width = `${Math.max(0, Math.min(100, Math.round((state.hp / state.maxHp) * 100)))}%`;
  const txt = document.getElementById('surv-hp-txt');
  if (txt) txt.textContent = String(Math.ceil(state.hp));
}
function setGameMode(gm, resetHotbar = false) {
  if((gm==='survival')!==ruralWorld){
    const next=new URL(location.href);
    next.searchParams.delete('slot');
    if(gm==='survival')next.searchParams.set('world','survival');
    else next.searchParams.delete('world');
    next.searchParams.set('launch',gm);
    if(state.started)saveWorldNow(true).then(ok=>{if(ok)location.assign(next);});
    else location.assign(next);
    return false;
  }
  state.gameMode = gm === 'survival' ? 'survival' : 'creative';
  const isSurv = state.gameMode === 'survival';
  if (isSurv) {
    state.flyMode = false;
    document.getElementById('btn-fly')?.classList.remove('active');
  } else if (resetHotbar) {
    state.hotbarSlots = [...defaultHotbar]; renderHotbar();
  }
  if(craftSys){craftSys.survival=isSurv;craftSys.freeCraft=!isSurv;}
  if(isSurv){playerXp=survivalData.xp;playerLevel=survivalData.level;updateExperienceHud();}
  const gmBtn = document.getElementById('btn-gamemode');
  if (gmBtn) gmBtn.textContent = `GAMEMODE: ${state.gameMode.toUpperCase()}`;
  updateSurvivalHpUI();
  updateModeUI();
  return true;
}

function toggleInventory(force) {
  if (force!==false && !savedWorldPlaying()) return;
  if (state.gameMode === 'survival' && force !== false) {
    openCraftingTable();
    return;
  }
  state.invOpen = force !== undefined ? force : !state.invOpen;
  document.getElementById('inv-modal').classList.toggle('open', state.invOpen);
  if (state.invOpen) {
    buildInventoryGrid(invSearchEl?.value||'');
    releaseControls();
    if (document.pointerLockElement) document.exitPointerLock();
  }
}
function pickBlockUnderCrosshair() {
  if(!canEditWorld()||ruralWorld)return;
  const target=authoringHit();
  if(!target)return;
  const index=BUILD_CATALOG.findIndex(item=>item.id===getBlock(...target.hit));
  if(index<0)return;
  state.hotbarSlots[state.selectedSlot]=index;renderHotbar();
}
async function undoLastBlock(redo=false) {
  if(ruralWorld||buildPending)return;
  let ok;
  try{
    ok=await editHistory.replay(redo,entry=>{
    if(entry.edits.length>4096){
      releaseControls();
      if(document.pointerLockElement)document.exitPointerLock();
      const panel=document.createElement('dialog');
      panel.className='settings-sheet';
      panel.innerHTML='<p role="status"></p><button class="btn">Cancel</button>';
      const label=panel.querySelector('p'),cancel=panel.querySelector('button');
      let aborted=false;
      cancel.onclick=()=>{aborted=true;};
      panel.oncancel=e=>{e.preventDefault();if(!cancel.disabled)aborted=true;};
      document.body.append(panel);panel.showModal();
      return commitBuild(entry.edits,entry.windows,(done,total,rollback)=>{
        cancel.disabled=rollback||done===total;
        label.textContent=done===total?'Saving…':(rollback?'Restoring':redo?'Redo':'Undo')+' · '+Math.floor(100*done/total)+'%';
        return !aborted;
      },true).finally(()=>{panel.close();panel.remove();});
    }
    const inverse=applyEdits(entry.edits,false,true);
    archiveState.windows=entry.windows;
    return inverse;
    });
  }catch(error){showPrompt(error.message,3);return false;}
  if(ok)audio.playBlockSfx(true);
  showPrompt(ok?(redo?'Edit restored':'Edit undone'):(redo?'Nothing to redo':'Nothing to undo'),1.2);
}
function getSelectedBlock() { return BUILD_CATALOG[state.hotbarSlots[state.selectedSlot]] || (ruralWorld?emptyHand:BUILD_CATALOG[0]); }
let craftSys = null, mobSys = null, redstoneSys = null, weaponSys = null;
function updateScopeBtnUI() {
  const scopeBtn = document.getElementById('t-scope');
  if (scopeBtn) {
    if (brMatch?.active) {
      scopeBtn.style.display = '';
      scopeBtn.classList.toggle('down', Boolean(brMatch.scoped));
    } else if (creativeSandbox?.active) {
      scopeBtn.style.display = '';
      scopeBtn.classList.toggle('down', Boolean(creativeSandbox.scoped));
    } else {
      scopeBtn.style.display = 'none';
    }
  }
  const atkBtn = document.getElementById('t-atk');
  if (atkBtn) {
    const lbl = atkBtn.querySelector('.t-lbl');
    if (lbl) lbl.textContent = (brMatch?.active || creativeSandbox?.active) ? 'FIRE' : 'ATK';
  }
}
function buildHeldNonBlockMesh(id) {
  const g = new THREE.Group();
  const mk = (w, h, d, col, x, y, z, em = 0) => {
    const m = new THREE.Mesh(
      new ProfileGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.65, metalness: 0.15, emissive: em, emissiveIntensity: em ? 1.2 : 0 })
    );
    m.position.set(x, y, z);
    return m;
  };
  if (id === B.REDSTONE_TORCH || id === B.TORCH) {
    const isRs = id === B.REDSTONE_TORCH;
    g.add(mk(0.06, 0.36, 0.06, 0x78350f, 0, -0.02, 0), mk(0.085, 0.09, 0.085, isRs ? 0xef4444 : 0xfacc15, 0, 0.19, 0, isRs ? 0xdc2626 : 0xf97316));
    g.rotation.set(0.25, 0.2, -0.15);
    return g;
  }
  if (id === B.REDSTONE_DUST) {
    g.add(
      mk(0.20, 0.03, 0.20, 0xdc2626, 0, -0.04, 0, 0x991b1b),
      mk(0.08, 0.035, 0.08, 0xef4444, -0.09, -0.03, 0.06, 0xdc2626),
      mk(0.07, 0.035, 0.07, 0xf87171, 0.09, -0.03, -0.05, 0xdc2626)
    );
    g.rotation.set(0.45, 0.3, 0);
    return g;
  }
  if (id === B.LEVER_OFF) {
    g.add(mk(0.16, 0.07, 0.22, 0x64748b, 0, -0.10, 0), mk(0.05, 0.26, 0.05, 0x78350f, 0, 0.02, -0.04), mk(0.07, 0.07, 0.07, 0xef4444, 0, 0.15, -0.04, 0x991b1b));
    g.children[1].rotation.x = -0.45; g.children[2].rotation.x = -0.45;
    return g;
  }
  if (id === B.BUTTON_OFF) {
    g.add(mk(0.16, 0.08, 0.12, 0x94a3b8, 0, -0.02, 0));
    g.rotation.set(0.35, 0.3, 0);
    return g;
  }
  if (id === B.PRESSURE_PLATE) {
    g.add(mk(0.28, 0.035, 0.28, 0x94a3b8, 0, -0.04, 0));
    g.rotation.set(0.42, 0.35, 0);
    return g;
  }
  if (id === B.REPEATER_OFF) {
    g.add(
      mk(0.28, 0.04, 0.28, 0x64748b, 0, -0.05, 0),
      mk(0.04, 0.12, 0.04, 0xef4444, 0, 0.02, -0.07, 0x991b1b),
      mk(0.04, 0.12, 0.04, 0xef4444, 0, 0.02, 0.07, 0x991b1b)
    );
    g.rotation.set(0.4, 0.3, 0);
    return g;
  }
  if (id === B.RAIL || id === B.BOOST_RAIL || id === B.BRAKE_RAIL) {
    const rCol = id === B.BOOST_RAIL ? 0xfacc15 : (id === B.BRAKE_RAIL ? 0xef4444 : 0x94a3b8);
    g.add(
      mk(0.26, 0.02, 0.04, 0x78350f, 0, -0.04, -0.08),
      mk(0.26, 0.02, 0.04, 0x78350f, 0, -0.04, 0.08),
      mk(0.03, 0.03, 0.28, rCol, -0.08, -0.02, 0),
      mk(0.03, 0.03, 0.28, rCol, 0.08, -0.02, 0)
    );
    g.rotation.set(0.45, 0.25, 0);
    return g;
  }
  if (id === B.FENCE) {
    g.add(mk(0.06, 0.30, 0.06, 0x92400e, -0.08, 0, 0), mk(0.06, 0.30, 0.06, 0x92400e, 0.08, 0, 0), mk(0.24, 0.04, 0.04, 0xb45309, 0, 0.07, 0), mk(0.24, 0.04, 0.04, 0xb45309, 0, -0.04, 0));
    g.rotation.set(0.15, 0.35, 0);
    return g;
  }
  if (id === B.LADDER) {
    g.add(mk(0.035, 0.34, 0.035, 0x78350f, -0.08, 0, 0), mk(0.035, 0.34, 0.035, 0x78350f, 0.08, 0, 0), mk(0.16, 0.03, 0.03, 0xb45309, 0, 0.09, 0), mk(0.16, 0.03, 0.03, 0xb45309, 0, 0, 0), mk(0.16, 0.03, 0.03, 0xb45309, 0, -0.09, 0));
    g.rotation.set(0.2, 0.3, 0);
    return g;
  }
  if (id === B.IRON_BARS) {
    g.add(mk(0.03, 0.32, 0.03, 0x94a3b8, -0.07, 0, 0), mk(0.03, 0.32, 0.03, 0x94a3b8, 0.07, 0, 0), mk(0.22, 0.03, 0.03, 0xcbd5e1, 0, 0.06, 0), mk(0.22, 0.03, 0.03, 0xcbd5e1, 0, -0.06, 0));
    g.rotation.set(0.15, 0.35, 0);
    return g;
  }
  return null;
}
function updateSelectedBlockPreview() {
  const item = getSelectedBlock();
  if (weaponSys && item.weaponId !== 'sniper_awp') weaponSys.setScoped(false);
  updateScopeBtnUI();
  const wSpec = item.weaponId ? WEAPON_SPECS[item.weaponId] : null;
  const lblEl = document.getElementById('block-label');
  lblEl.textContent = wSpec
    ? `${wSpec.name} (${wSpec.hint} · 1-9 SWITCH)`
    : `${item.name} (I=INVENTORY · MID-CLICK/C=PICK BLOCK)`;
  lblEl.classList.remove('fade-out');
  clearTimeout(lblEl._fadeT);
  lblEl._fadeT = setTimeout(() => lblEl.classList.add('fade-out'), 2600);

  while (handWeaponSlot.children.length) handWeaponSlot.remove(handWeaponSlot.children[0]);
  if (typeof steve !== 'undefined' && steve.weaponSlot) {
    while (steve.weaponSlot.children.length) steve.weaponSlot.remove(steve.weaponSlot.children[0]);
  }
  if(item===emptyHand){
    lblEl.textContent='Empty hand · mine wood to start';
    handMesh.visible=handWeaponSlot.visible=false;
    if(typeof steve!=='undefined')steve.heldBlock.visible=steve.weaponSlot.visible=false;
    return;
  }
  const nonBlockMesh = !item.weaponId ? buildHeldNonBlockMesh(item.id) : null;
  if (item.weaponId || nonBlockMesh) {
    handMesh.visible = false;
    handWeaponSlot.visible = true;
    handWeaponSlot.add(item.weaponId ? buildWeaponMesh(item.weaponId) : nonBlockMesh);
    if (typeof steve !== 'undefined') {
      steve.heldBlock.visible = false;
      steve.weaponSlot.visible = true;
      const w3 = item.weaponId ? buildWeaponMesh(item.weaponId) : buildHeldNonBlockMesh(item.id);
      w3.scale.setScalar(0.95);
      steve.weaponSlot.add(w3);
    }
    return;
  }
  handMesh.visible = true;
  handWeaponSlot.visible = false;
  if (typeof steve !== 'undefined') { steve.heldBlock.visible = true; steve.weaponSlot.visible = false; }
  const c = document.createElement('canvas'); c.width = 32; c.height = 32;
  c.getContext('2d').drawImage(rawTileCanvas, (item.tile % ATLAS_COLS) * rawTilePx, Math.floor(item.tile / ATLAS_COLS) * rawTilePx, rawTilePx, rawTilePx, 0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
  handMesh.material.map?.dispose();
  handMesh.material.map = tex; handMesh.material.needsUpdate = true;
  if (typeof steve !== 'undefined' && steve.heldBlock) {
    steve.heldBlock.material.map = tex; steve.heldBlock.material.needsUpdate = true;
  }
}
function selectHotbar(i) {
  state.selectedSlot = ((i % 9) + 9) % 9;
  [...hotbarEl.children].forEach((el, idx) => el.classList.toggle('active', idx === state.selectedSlot));
  updateSelectedBlockPreview();
}
renderHotbar();
buildInventoryGrid();

function updateModeUI() {
  showBattleRoyaleAvatar(Boolean(brMatch?.active));
  const onTrain = Boolean(riding && riding.train);
  document.body.classList.toggle('in-vehicle', state.mode !== 'foot' || Boolean(riding));
  document.body.classList.toggle('in-car', state.mode === 'car');
  if(!IS_MOBILE)paintDesktopCursor();
  if(state.mode!=='car'){clearCreativeRecoveryCue();creativeRecoverPause.hidden=true;}
  document.body.classList.toggle('creative-test-drive',state.mode==='car'&&liveCreativeTrial());
  document.body.classList.toggle('in-tank', state.mode === 'tank');
  document.body.classList.toggle('piloting',state.mode==='plane');
  const airborne=state.mode==='plane'||state.mode==='heli';
  for(const [id,label] of [['t-up',airborne?'Climb':'Jump'],['t-down',airborne?'Dive':'Down'],['t-brake',state.mode==='heli'?'Hover':airborne?'Cut':'Stop']]){
    const button=document.getElementById(id);
    button.querySelector('.t-lbl').textContent=label;
    button.setAttribute('aria-label',label);
  }
  document.body.classList.toggle('in-air', state.mode === 'plane' || state.mode === 'heli');
  document.body.classList.toggle('in-boat', state.mode === 'boat');
  if (state.mode !== 'car') {
    document.body.classList.remove('nitro-active');
    document.getElementById('car-nitro')?.classList.remove('active');
    document.getElementById('car-handbrake')?.classList.remove('active');
  }
  const names = { foot: 'ON FOOT', car: vehicles.car.name || 'FERRARI 458', tank: 'M1X TITAN TANK', plane: vehicles.plane.name || 'VIPER-X2 JET', heli: 'ROTOR-H6', boat: 'MARINER-X' };
  const modeLabel = onTrain ? 'BULLET TRAIN' : (riding ? 'MINECART' : (names[state.mode] || state.mode.toUpperCase()));
  const vehicleLabel=state.mode==='car'&&liveCreativeTrial()?modeLabel+' · TEST DRIVE':modeLabel;
  document.getElementById('hud-mode').textContent = vehicleLabel;
  document.getElementById('hint-mode').textContent = vehicleLabel;
  document.querySelectorAll('#bottom-bar [data-veh]').forEach(b => b.classList.toggle('active', !riding && b.dataset.veh === state.mode));
  document.getElementById('btn-veh-train')?.classList.toggle('active', onTrain);
  const gTrBtn = document.getElementById('gauge-trains-btn');
  if (gTrBtn) gTrBtn.style.display = onTrain ? 'inline-block' : 'none';
  document.getElementById('drift-mode').style.display = state.mode === 'car' ? '' : 'none';
  const isFoot = state.mode === 'foot' && !riding;
  document.getElementById('mc-hud').style.display = sandboxSession&&isFoot?'':'none';
  document.getElementById('veh-gauge').style.display = (isFoot && !riding) ? 'none' : 'flex';
  document.getElementById('crosshair').style.display = (isFoot || state.mode === 'tank') ? 'block' : 'none';
  avatar.visible = isFoot && !state.camFirstPerson && !riding;
  handGroup.visible = isFoot && state.camFirstPerson && !riding;
  const km = state.gameMode === 'survival' ? 'survival' : 'creative';
  const kl = a => keyLabel(a, km);
  document.getElementById('btn-cam').innerHTML = `CAM: ${state.camFirstPerson ? '1ST' : '3RD'} <span class="key">${kl('KeyV')}</span>`;
  const muteBtn = document.getElementById('btn-mute');
  if (muteBtn) muteBtn.innerHTML = `${audio.muted ? 'MUTED' : 'AUDIO'} <span class="key">${kl('KeyM')}</span>`;
  document.getElementById('edit-mode').hidden=true;
  const hudToggle = document.getElementById('btn-hud-toggle');
  if (hudToggle) { const ks = hudToggle.querySelector('.key'); if (ks) ks.textContent = kl('KeyH'); }

  const hb = document.getElementById('hint-body');
  const moveKeys = `${kl('KeyW')}${kl('KeyA')}${kl('KeyS')}${kl('KeyD')}`;
  if (isFoot) hb.innerHTML = `<b>CLICK</b> Lock Mouse &middot; <b>ESC</b> Unlock<br><b>${moveKeys}</b> Walk &middot; <b>2x${kl('KeyW')}/CTRL</b> Sprint &middot; <b>${kl('ShiftLeft')}</b> Sneak<br><b>${kl('Space')}</b> Jump / 2x Fly &middot; <b>${kl('KeyV')}</b> 3rd-Person<br><b>L/R-CLICK</b> Hold Mine/Build &middot; <b>MID/${kl('KeyC')}</b> Pick<br><b>${kl('KeyI')}</b> Inventory &middot; <b>${kl('KeyN')}</b> Map &middot; <b>${kl('KeyE')}</b> Action &middot; <b>${kl('KeyJ')}</b> Journal`;
  else if (state.mode === 'car') hb.innerHTML = `<b>${kl('KeyW')}</b> Accelerate &middot; <b>${kl('KeyS')}</b> Brake / Reverse<br><b>${kl('Space')}</b> Hold handbrake + steer · <b>X</b> Stop<br><b>${kl('KeyA')} / ${kl('KeyD')}</b> Steer &middot; <b>${kl('ShiftLeft')}</b> Hold nitro<br><b>${kl('KeyV')}</b> Cockpit / Chase &middot; <b>${kl('KeyE')}</b> Exit`;
  else if (state.mode === 'plane') hb.innerHTML = `<b>${kl('KeyW')}</b> Throttle Up &middot; <b>${kl('KeyS')}</b> Brake / hold for ground pushback<br><b>X</b> Full Engine Cut &amp; Stop (0 KTS)<br><b>${kl('Space')}</b> Climb &middot; <b>${kl('ShiftLeft')}</b> Dive<br><b>${kl('KeyA')} / ${kl('KeyD')}</b> Bank &amp; Turn &middot; <b>${kl('KeyE')}</b> Exit`;
  else if (state.mode === 'heli') hb.innerHTML = `<b>${kl('Space')}</b> Ascend &middot; <b>${kl('ShiftLeft')}</b> Descend<br><b>${kl('KeyW')} / ${kl('KeyS')}</b> Forward / Back<br><b>${kl('KeyA')} / ${kl('KeyD')}</b> Rotate &middot; <b>X</b> Hover Stop<br><b>${kl('KeyV')}</b> Cockpit / Chase &middot; <b>${kl('KeyE')}</b> Exit`;
  else hb.innerHTML = `<b>${kl('KeyW')}</b> Throttle &middot; <b>${kl('KeyS')}</b> Reverse<br><b>X</b> Full Stop &middot; <b>${kl('KeyA')} / ${kl('KeyD')}</b> Steer<br><b>${kl('ShiftLeft')}</b> Boost &middot; <b>${kl('KeyE')}</b> Exit`;
}

let brCarSafe=null;
function enterMode(newMode, vehObj = null, exitPose=null) {
  if(newMode!=='foot'&&!allowLightworksTravel())return false;
  if((ruralWorld&&newMode!=='foot')||(carArena?.active&&newMode!=='car'))return;
  if(newMode==='car'&&!brMatch?.active&&!currentPersonalCarAllowed())return false;
  riding=null;footAim.reset();brPressBuffer.clear();brCarSafe=null;if(newMode!=='car')driftRun.stop();
  audio.init();
  if (newMode === 'foot' && state.mode !== 'foot') {
    const v = currentVehicle();
    if (v) {
      state.px=exitPose?.x??v.pos.x+2.8;state.pz=exitPose?.z??v.pos.z+.5;
      state.py=exitPose?.y??Math.max(v.pos.y+.5,getFloorUnder(state.px,state.pz,v.pos.y+2));
    }
    activeTank = null;
    state.vx = state.vy = state.vz = 0; state.camFirstPerson = true;
  } else if (newMode === 'tank' && vehObj) {
    activeTank = vehObj;
    heavyTankDrive.reset(vehObj);
    if (document.pointerLockElement) document.exitPointerLock();
    state.camFirstPerson = false;
    state.orbitYaw = vehObj.yaw;
    state.orbitDist = 11.5;
    state.orbitPitch = .24;
  } else if (newMode !== 'foot') {
    if (vehObj && vehObj!==vehicles.car && newMode === 'car' && brMatch?.active) {
      if(!brMatch.takeParkedCar(vehicles.car,vehObj))return;
    }
    if (document.pointerLockElement) document.exitPointerLock();
    state.camFirstPerson = false;
    state.orbitYaw = vehicles[newMode].yaw;
    state.orbitDist = newMode === 'plane' ? 15.5 : (newMode === 'heli' ? 14 : 9.5);
  }
  if(newMode!=='foot'&&(creativeSandbox?.active||brMatch?.active||newMode==='car'&&liveCreativeTrial())){
    const v=newMode==='tank'?activeTank:vehicles[newMode];
    if(v){v.spawn=v.pos.clone();v.spawnYaw=v.yaw;}
  }
  if(newMode!=='car'){phantomPhase.interrupt();updatePhantomHud(false);}
  brVehicleEntry?.clear();
  state.mode = newMode; updateModeUI();updateScopeBtnUI();
}

let promptTimer = 0;
function showPrompt(txt, dur = 2.0) {
  const el = document.getElementById('prompt-banner'); el.textContent = txt; el.classList.add('show'); promptTimer = dur;
}
function summonVehicleNearPlayer() {
  if (ruralWorld||state.mode !== 'foot') return;
  const sx = state.px - Math.sin(state.yaw) * 6, sz = state.pz - Math.cos(state.yaw) * 6;
  const sy = getFloorUnder(sx, sz, state.py + 2);
  const target = sy <= WATER_Y ? vehicles.boat : vehicles.car;
  if(target===vehicles.car&&!brMatch?.active&&!currentPersonalCarAllowed()){showPrompt('Buy this car in the Garage first.',2);return false;}
  target.pos.set(sx, Math.max(WATER_Y + 0.65, sy + 0.04), sz); target.yaw = state.yaw; target.speed = 0;
  showPrompt(`SUMMONED ${target.name} — PRESS E TO ENTER`);
}
function nearestLift(){
  if(activeCustomMap||!landscape||state.mode!=='foot'||state.invOpen||riding)return null;
  return liftAt(getTerrainInfo,getBlock,state.px,state.py,state.pz);
}
function openLift(){
  const lift=nearestLift();
  if(!lift)return false;
  releaseControls();if(document.pointerLockElement)document.exitPointerLock();
  const dialog=document.createElement('dialog');
  dialog.className='settings-sheet';dialog.id='city-lift';
  dialog.innerHTML='<form method="dialog"><button class="btn">Exit</button></form><h2>Elevator</h2><output aria-live="polite"></output>';
  const status=dialog.querySelector('output');
  function label(n){return (n||'G')+' · '+floorName(n,lift.top,lift.lot);}
  status.textContent='Current floor '+label(lift.floor);
  for(let i=0;i<=lift.top;i++){
    const b=document.createElement('button');
    b.className='btn';b.textContent=label(i);b.disabled=i===lift.floor;
    b.style.display='block';b.style.width='100%';
    b.onclick=()=>{
      const dest=landing(lift,i,getBlock);
      if(!dest){status.textContent='Landing blocked. Clear the cyan pad and its aisle.';dialog.scrollTop=0;return;}
      [state.px,state.py,state.pz]=dest;
      state.vx=state.vy=state.vz=0;
      state.yaw=0;state.pitch=-.08;
      dialog.close();queueAutoSave();showPrompt(label(i),2);
    };
    dialog.append(b);
  }
  dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
  return true;
}
const tankWorld={
  contains(x,z,inset){
    if(brMatch?.active&&activeCustomMap)return brMapContains(activeCustomMap,x,z,inset);
    return insidePlayBounds(activePlayBounds(),x,z,inset)&&creativeTerrainCovers(x,z);
  },
  floor(x,z,reference){
    const y=brMatch?.active&&activeCustomMap?brPackedFloor(x,z,reference):getFloorUnder(x,z,reference);
    if(!Number.isFinite(y)||y<(activeCustomMap?.waterY??WATER_Y)+.5)return null;
    return isStaticVoxelSolid(Math.floor(x),y-1,Math.floor(z))&&getBlock(x,y,z)!==B.WATER?y:null;
  },
  blocked(x,y,z,width,height){return boxCollidesWorld(x,y,z,width,height);},
  recoveryOccupied(p){
    const nearby=(v,width)=>v!==activeTank&&!v.destroyed&&v.mesh?.visible&&v.pos&&
      Math.abs(v.pos.y-p.y)<2.8&&Math.hypot(v.pos.x-p.x,v.pos.z-p.z)<3+width;
    if(brMatch?.active)return brMatch.vehicles.some(v=>nearby(v,1.05))||
      brMatch.bots.some(b=>b.alive&&b.pos&&Math.abs(b.pos.y-p.y)<2.4&&Math.hypot(b.pos.x-p.x,b.pos.z-p.z)<2.8);
    return vehicleList.some(v=>nearby(v,1.05))||
      creativeSandbox?.bots.some(b=>b.alive&&Math.abs(b.pos.y-p.y)<2.4&&Math.hypot(b.pos.x-p.x,b.pos.z-p.z)<2.8);
  },
  zoneAllowed(from,to){
    const zone=brMatch?.active?brMatch.zone:null;
    return !zone||isOutsideZone(zone,from.x,from.z)===isOutsideZone(zone,to.x,to.z);
  }
};
const heavyTankDrive=createHeavyVehicleDrive(tankWorld,{onRecovered(t){
  state.px=t.pos.x;state.py=t.pos.y;state.pz=t.pos.z;
  lastCenterCX=lastCenterCZ=Infinity;
  updateCamera(1);
  showPrompt('Tank recovered to nearby solid ground',1.75);
}});
function canRecoverActiveTank(){
  return state.mode==='tank'&&activeTank&&!activeTank.destroyed&&
    (brMatch?.active?brMatch.phase==='combat':creativeSandbox?.active)&&state.started&&!state.loading;
}
function tankRecoveryCue(){return canRecoverActiveTank()?heavyTankDrive.cue(activeTank):'';}
function recoverActiveTank(){
  if(!canRecoverActiveTank()||blocked()||state.invOpen||fieldLife.paused()||survivalWorld.paused())return false;
  if(!heavyTankDrive.cue(activeTank))return false;
  if(heavyTankDrive.recover(activeTank))return true;
  showPrompt('No clear ground nearby. Try reversing or turning toward open ground.',2);
  return false;
}
function driveActiveTank(tank,dt,accel,steer){
  if(tank===activeTank&&canRecoverActiveTank()&&!blocked())heavyTankDrive.drive(tank,dt,accel,steer,keys.KeyX||touchState.brake);
}
function currentVehicle(){
  return state.mode==='tank'?activeTank:vehicles[state.mode];
}
function findNearestVehicle() {
  if(ruralWorld)return null;
  if(brMatch?.active){
    const bv = brMatch.findNearestEnterable(state.px, state.pz);
    if(bv) return bv;
  }
  const sTank = creativeSandbox?.active ? creativeSandbox.getActiveTank() : null;
  let best = null, bestD = 7.5;
  const candidates = sTank ? [...vehicleList, sTank] : vehicleList;
  for (const v of candidates) {
    if(!v || v.destroyed || !v.mesh?.visible) continue;
    const d = Math.hypot(v.pos.x - state.px, v.pos.z - state.pz);
    if(d<bestD&&Math.abs(v.pos.y-state.py)<5.5){
      if(v===vehicles.car&&!brMatch?.active&&!currentPersonalCarAllowed())continue;
      bestD=d;best=v;
    }
  }
  return best;
}

function traceVoxels(orig, dir, maxDist, solid=isSolid) {
  let x = Math.floor(orig.x), y = Math.floor(orig.y), z = Math.floor(orig.z);
  const stepX = dir.x >= 0 ? 1 : -1, stepY = dir.y >= 0 ? 1 : -1, stepZ = dir.z >= 0 ? 1 : -1;
  const tDX = dir.x === 0 ? 1e9 : Math.abs(1 / dir.x), tDY = dir.y === 0 ? 1e9 : Math.abs(1 / dir.y), tDZ = dir.z === 0 ? 1e9 : Math.abs(1 / dir.z);
  let tMX = dir.x === 0 ? 1e9 : ((stepX > 0 ? (x + 1 - orig.x) : (orig.x - x)) * tDX);
  let tMY = dir.y === 0 ? 1e9 : ((stepY > 0 ? (y + 1 - orig.y) : (orig.y - y)) * tDY);
  let tMZ = dir.z === 0 ? 1e9 : ((stepZ > 0 ? (z + 1 - orig.z) : (orig.z - z)) * tDZ);
  let nx = 0, ny = 0, nz = 0, dist = 0;
  for (let i = 0; i < Math.ceil(maxDist*1.74)+3 && dist <= maxDist; i++) {
    if (solid(x, y, z)) return { hit: [x, y, z], place: i === 0 ? null : [x + nx, y + ny, z + nz], distance: dist };
    if (tMX < tMY && tMX < tMZ) { dist = tMX; tMX += tDX; x += stepX; nx = -stepX; ny = 0; nz = 0; }
    else if (tMY < tMZ) { dist = tMY; tMY += tDY; y += stepY; nx = 0; ny = -stepY; nz = 0; }
    else { dist = tMZ; tMZ += tDZ; z += stepZ; nx = 0; ny = 0; nz = -stepZ; }
  }
  return null;
}

function raycastVoxel(maxDist = 7.5,solid=isSolid) {
  const eye = new THREE.Vector3(state.px, state.py + (state.sneaking ? 1.32 : 1.62), state.pz);
  const dir = footAim.ray(camera).direction.clone();
  const viewHit = traceVoxels(camera.position, dir, camera.position.distanceTo(eye) + maxDist,solid);
  if (!viewHit || !viewHit.place) return null;
  if (state.camFirstPerson) return viewHit.distance <= maxDist ? viewHit : null;
  const target = camera.position.clone().addScaledVector(dir, viewHit.distance + 0.0001);
  const fromEye = target.sub(eye), reach = fromEye.length();
  if (reach > maxDist || reach < 0.0001) return null;
  const visible = traceVoxels(eye, fromEye.normalize(), reach + 0.001,solid);
  return visible && visible.hit.every((n,i) => n === viewHit.hit[i]) ? viewHit : null;
}
function raycastDir(origin, dir, maxDist = 120) {
  const hit = traceVoxels(origin, dir, maxDist);
  const prop=roomDetails.physics.trace(origin,dir,hit?.distance??maxDist);
  if(prop)return prop;
  return hit ? { hit: hit.hit, place: hit.place, point: origin.clone().addScaledVector(dir,hit.distance), dist: hit.distance } : null;
}

function safeGround([x,y,z]){
  return y>1&&y<H-2&&isSolid(x,y-.12,z)&&getBlock(x,y-.12,z)!==B.MAGMA&&
    getBlock(x,y,z)!==B.WATER&&!boxCollidesWorld(x,y,z,.28,1.72);
}
function besideBed(anchor,id){
  if(!anchor||getBlock(...anchor)!==id)return null;
  const [x,y,z]=anchor;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
    const spot=[x+dx+.5,y,z+dz+.5];
    if(safeGround(spot))return spot;
  }
  return null;
}
function restAt(anchor,id){
  if(activeRealm){showPrompt('Realm gates serve as checkpoints here',2);return;}
  const spot=besideBed(anchor,id);
  if(!spot){showPrompt('Clear a standing space beside the bed',2);return;}
  if(mobSys.mobs.some(m=>m.alive&&m.hostile&&Math.hypot(m.pos.x-anchor[0],m.pos.y-anchor[1],m.pos.z-anchor[2])<10)){
    showPrompt('Hostiles nearby · clear the area before resting',2);return;
  }
  survivalData.log.shelter=true;
  award('shelter');
  const camp=id===B.BEDROLL;
  if(camp)needs.camp=anchor;
  else{
    needs.bed=anchor;needs.camp=null;
    [state.homeX,state.homeY,state.homeZ]=spot;
  }
  const night=state.timeOfDay<.25||state.timeOfDay>=.75;
  if(night){state.timeOfDay=.29;needs.energy=100;needs.exhausted=false;}
  saveWorldNow(true);
  showPrompt((camp?'One-use checkpoint set':'Home set')+(night?' · Rested until dawn':''),2);
}
function respawnSpot(afterDeath=false){
  if(activeRealm)return safeLanding(activeRealm.entry,safeGround)??activeRealm.entry;
  if(afterDeath&&needs.camp){
    const camp=besideBed(needs.camp,B.BEDROLL);
    needs.camp=null;
    if(camp)return camp;
  }
  const bed=besideBed(needs.bed,B.BED);
  if(bed)return bed;
  const home=[state.homeX,state.homeY,state.homeZ];
  home[1]=Math.floor(home[1]+.01);
  for(const base of [needs.bed?null:home,lastSafe,[survivalSpawn.x,survivalSpawn.y,survivalSpawn.z]]){
    if(!base)continue;
    for(const [dx,dz] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[2,0],[0,2]]){
      const spot=[base[0]+dx,base[1],base[2]+dz];
      if(safeGround(spot))return spot;
    }
  }
  return [survivalSpawn.x,getTopGroundY(survivalSpawn.x,survivalSpawn.z),survivalSpawn.z];
}
let nearestGrave=null;
const graveAction=document.getElementById('grave-action');
const needsButton=document.getElementById('survival-needs');
const graveMarker=new THREE.Group();
if(ruralWorld){
  const stone=new THREE.Mesh(new ProfileGeometry(.75,.92,.32),new THREE.MeshStandardMaterial({color:0x697986}));
  stone.position.y=.46;
  const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.22),new THREE.MeshBasicMaterial({color:0x82ffdc}));
  gem.position.y=1.35;
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,16,8),new THREE.MeshBasicMaterial({color:0x82ffdc,transparent:true,opacity:.48,depthWrite:false}));
  beam.position.y=8;
  graveMarker.add(stone,gem,beam);graveMarker.visible=false;scene.add(graveMarker);
}
function graveDistance(g){return Math.hypot(state.px-g.at[0],state.py-g.at[1],state.pz-g.at[2]);}
function needsText(){
  return 'Food '+Math.ceil(needs.food)+(needs.energy<99?' · Stamina '+Math.ceil(needs.energy):'')+
    (needs.air<99?' · Air '+Math.ceil(needs.air):'');
}
function updateNeedsHud(){
  const text=needsText();
  if(needsButton.textContent!==text)needsButton.textContent=text;
  nearestGrave=null;
  for(const g of needs.graves)if(!nearestGrave||graveDistance(g)<graveDistance(nearestGrave))nearestGrave=g;
  graveAction.hidden=!nearestGrave;
  graveMarker.visible=!!nearestGrave;
  if(!nearestGrave)return;
  graveMarker.position.set(...nearestGrave.at);
  graveMarker.children[1].rotation.y=needs.elapsed;
  const d=graveDistance(nearestGrave);
  const label=d<=3?'Recover pack (R)':'Pack · '+Math.ceil(d)+' m';
  if(graveAction.textContent!==label)graveAction.textContent=label;
}
const difficulty=document.getElementById('survival-difficulty');
const hardcore=document.getElementById('confirm-hardcore');
const keepItems=document.getElementById('keep-items');
const customInputs={'damage-rate':'damage','breath-rule':'breathing','hunger-rule':'hunger'};
for(const name of difficulties)difficulty.add(new Option(name,name));
function displayDifficulty(){
  const locked=needs.difficulty==='Hardcore';
  difficulty.disabled=locked;
  keepItems.disabled=locked;
  keepItems.checked=needs.keep;
  hardcore.hidden=locked||difficulty.value!=='Hardcore';
  document.getElementById('custom-rules').hidden=difficulty.value!=='Custom';
  document.getElementById('difficulty-info').textContent={
    Peaceful:'No hostile spawns or hunger. Activate beacons without combat.',
    Easy:'Reduced damage and hunger drain. Lose 3% of current XP on death.',
    Normal:'Standard damage and hunger drain.',
    Hard:'35% more incoming damage and faster hunger drain.',
    Hardcore:'Hard rules. Once locked, death permanently changes this world to spectator mode.',
    Custom:'Set damage and survival needs independently.'
  }[difficulty.value];
  for(const [id,key] of Object.entries(customInputs)){
    const input=document.getElementById(id);
    if(key==='damage')input.value=String(needs.damage);else input.checked=needs[key];
  }
}
for(const [id,key] of Object.entries(customInputs)){
  document.getElementById(id).onchange=e=>{
    needs[key]=key==='damage'?Number(e.target.value):e.target.checked;
    saveWorldNow(true);
  };
}
difficulty.onchange=()=>{
  if(difficulty.value!=='Hardcore'){
    needs.difficulty=difficulty.value;
    if(peaceful()){
      for(const mob of mobSys.mobs)if(mob.hostile)mobSys.despawn(mob);
      mobSys.mobs=mobSys.mobs.filter(m=>!m.hostile);
      mobSys.projectiles=mobSys.projectiles.filter(p=>{
        if(p.fromHostile)p.mesh.removeFromParent();
        return !p.fromHostile;
      });
    }
    saveWorldNow(true);
  }
  displayDifficulty();
};
hardcore.onclick=()=>{
  needs.difficulty='Hardcore';needs.keep=false;displayDifficulty();saveWorldNow(true);
};
needsButton.onclick=()=>{
  difficulty.value=needs.difficulty;displayDifficulty();
  skillsPanel(survivalData,()=>craftSys.onResourcesChanged());
  releaseControls();
  if(document.pointerLockElement)document.exitPointerLock();
  document.getElementById('keep-items').checked=needs.keep;
  document.getElementById('needs-stats').textContent=needsText();
  document.getElementById('grave-list').textContent=needs.graves.map(g=>g.at.map(Math.floor).join(', ')).join(' · ')||'None';
  document.getElementById('damage-log').textContent=needs.log.slice().reverse().join(' · ')||'None';
  document.getElementById('needs-panel').showModal();
};
document.getElementById('keep-items').onchange=e=>{needs.keep=e.target.checked;saveWorldNow(true);};
graveAction.onclick=()=>{
  const g=nearestGrave;
  if(!g)return;
  if(graveDistance(g)>3){showPrompt('Lost pack · '+g.at.map(Math.floor).join(', '),3);return;}
  if(!recoverGrave(needs,g,survivalItems,craftSys.bag,survivalData,BUILD_CATALOG))return;
  survivalStats=survivalBonuses(survivalData);
  award('rescue');
  for(const id of survivalItems.keys()){
    const slot=state.hotbarSlots.indexOf(null);
    if(slot<0)break;
    if(!state.hotbarSlots.includes(id))state.hotbarSlots[slot]=id;
  }
  renderHotbar();updateNeedsHud();saveWorldNow(true);
  showPrompt(needs.graves.includes(g)?'Some supplies remain. Make room and return.':'Pack recovered',2);
};
let hitFlashTimer = 0;
function triggerPlayerHit(kx, kz, label, explicitDamage) {
  if(roadCombat.active){roadCombat.hurt(label.includes('CREEPER')?35:12);return;}
  if (state.mode !== 'foot'||needs.ended) return;
  if(state.gameMode==='survival'&&performance.now()-state.lastHitTime<420)return;
  if(!['DROWNING','HUNGER','FALL'].includes(label)){state.vx += kx; state.vz += kz; state.vy = Math.max(state.vy, 4.2);}
  hitFlashTimer = 0.25;
  state.lastHitTime = performance.now();
  document.getElementById('hit-vignette')?.classList.add('flash');
  audio.playBump();
  if (state.gameMode === 'survival') {
    const base=explicitDamage??(label.includes('CREEPER')?45:label.includes('ARROW')?12:14);
    const attack=!['FALL','DROWNING','HUNGER'].includes(label);
    const guard=attack?(1-.04*survivalData.skills.combat)*(1-survivalStats.kit.guard/100):1;
    const dmg=Math.ceil(base*survivalStats.damage*damageRate(needs)*guard);
    if(attack&&dmg>0){
      const broken=wear(survivalData.outfit);
      if(broken.length){
        survivalStats=survivalBonuses(survivalData);
        needs.log.push('Needs repair · '+broken.join(', '));
      }
    }
    if(label==='FROSTLING')state.chillUntil=performance.now()+2900;
    needs.log.push(label+' −'+Math.min(dmg,Math.ceil(state.hp))+' HP');
    if(needs.log.length>6)needs.log.shift();
    state.hp = Math.max(0, state.hp - dmg);
    queueAutoSave();
    updateSurvivalHpUI();
    if (state.hp <= 0) {
      if(needs.difficulty==='Hardcore'){
        needs.ended=true;
        releaseControls();
        if(document.pointerLockElement)document.exitPointerLock();
        weaponSys.setScoped(false);
        saveWorldNow(true);
        return;
      }
      const spawn=respawnSpot(true);
      const here=[state.px,state.py,state.pz];
      const at=safeGround(here)?here:lastSafe&&safeGround(lastSafe)?lastSafe:spawn;
      const grave=leaveGrave(needs,at,survivalItems,craftSys.bag,survivalData);
      if(grave){survivalStats=survivalBonuses(survivalData);state.hotbarSlots.fill(null);renderHotbar();weaponSys.setScoped(false);}
      playerXp=survivalData.xp;updateExperienceHud();
      state.hp=state.maxHp;
      [state.px,state.py,state.pz]=spawn;
      state.vx=state.vy=state.vz=0;state.chillUntil=0;
      updateSurvivalHpUI();updateNeedsHud();saveWorldNow(true);
      showPrompt(grave?'Recover your pack at '+at.map(Math.floor).join(', '):'Respawned · '+label,3);
      return;
    }
    showPrompt(`-${dmg} HP (${label})`, 1.1);
  } else {
    showPrompt(`HIT BY ${label}!`, 1.1);
  }
}

function explodeAt(cx, cy, cz, radius = 3.4, mobDmg = 90) {
  audio.playExplosion();
  showCreativeBlast(cx+.5,cy+.5,cz+.5,radius);
  const edits = [];
  const rCeil = Math.ceil(radius), rSq = radius * radius;
  for (let dy = -rCeil; dy <= rCeil; dy++) {
    for (let dz = -rCeil; dz <= rCeil; dz++) {
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        if (dx * dx + dy * dy + dz * dz > rSq) continue;
        const bx = cx + dx, by = cy + dy, bz = cz + dz;
        if (by <= 1 || by >= H - 1) continue;
        const bid = getBlock(bx, by, bz);
        if (bid === B.AIR || bid === B.WATER || bid === 49) continue;
        edits.push([`${bx},${by},${bz}`, B.AIR]);
      }
    }
  }
  if (edits.length > 0) applyEdits(edits, false);
  for (let i = 0; i < 18; i++) {
    spawnParticle(cx + 0.5, cy + 0.5, cz + 0.5, (Math.random() - 0.5) * 14, 3 + Math.random() * 8, (Math.random() - 0.5) * 14, 0.75, 0.9);
  }
  if (mobSys) {
    const radSq = (radius + 2.5) ** 2;
    for (const m of mobSys.mobs) {
      if (!m.alive) continue;
      const dx = m.pos.x - cx, dy = m.pos.y - cy, dz = m.pos.z - cz;
      if (dx * dx + dy * dy + dz * dz <= radSq) {
        mobSys.damageMob(m, mobDmg, dx * 2.5, 6.5, dz * 2.5, 'EXPLOSION');
      }
    }
  }
}

craftSys = new CraftingAndLoot((catIdx,count) => {
  receiveItem(catIdx,count);
},showPrompt,()=>{
  if(ruralWorld)for(const [key,n] of Object.entries(craftSys.bag))if(n>0)remember(survivalData.log,'resources',key);
  survivalStats=survivalBonuses(survivalData);queueAutoSave();
},()=>survivalData);
craftSys.survival=ruralWorld;
craftSys.freeCraft=!ruralWorld;
const starterOrder=['CRAFTING TABLE','Cut Sticks','Sleeping Bag','Stone Pickaxe','TORCH','Cedar Bed','Oak Planks','Cobblestone'];
if(ruralWorld)craftSys.selectedRecipeIdx=CRAFT_RECIPES.findIndex(r=>r.name===starterOrder[0]);
craftSys.siteLoot=localSpoils;
craftSys.itemCount=index=>survivalItems.get(index)||0;
craftSys.loadClaims(savedClaims);
for (const key of Object.keys(craftSys.bag)) {
  if (Number.isSafeInteger(savedResources?.[key]) && savedResources[key]>=0) craftSys.bag[key]=savedResources[key];
  else if(ruralWorld)craftSys.bag[key]=0;
}

function receiveItem(index,quantity=1){
  if(ruralWorld){
    survivalItems.set(index,(survivalItems.get(index)||0)+quantity);
    if(!state.hotbarSlots.includes(index)){
      const free=state.hotbarSlots.indexOf(null);
      if(free>=0)state.hotbarSlots[free]=index;
    }
    queueAutoSave();
  }else state.hotbarSlots[state.selectedSlot]=index;
  renderHotbar();
}

let playerXp = survivalData.xp, playerLevel = survivalData.level, killStreak = 0, lastKillMs = 0;
function awardXp(amount, reason = '') {
  playerXp += amount;
  let need = 40 + (playerLevel - 1) * 25;
  let leveled = false;
  while (playerXp >= need) {
    playerXp -= need;
    playerLevel++;
    leveled = true;
    need = 40 + (playerLevel - 1) * 25;
  }
  if(state.gameMode==='survival'){survivalData.xp=playerXp;survivalData.level=playerLevel;queueAutoSave();}
  updateExperienceHud();
  if (leveled) {
    audio.playBlockSfx(true);
    showPrompt(`LEVEL UP! REACHED LEVEL ${playerLevel}`, 2.0);
  } else if (reason) {
    showPrompt(reason, 1.6);
  }
}
function updateExperienceHud(){
  const need=40+(playerLevel-1)*25,pct=Math.min(100,Math.round(playerXp/need*100));
  document.getElementById('mc-xp-fill').style.width=pct+'%';
  document.getElementById('mc-xp-lvl').textContent='LV '+playerLevel;
}
function healSurvival(amount){
  const healed=Math.min(amount,state.maxHp-state.hp);
  if(healed>0){state.hp+=healed;updateSurvivalHpUI();}
  return healed;
}
function useFieldDressing(){
  if(state.gameMode!=='survival'||state.mode!=='foot')return false;
  if(survivalData.dressings<=0){showPrompt('Craft a Field Dressing in the Workshop',1.7);return false;}
  const healed=healSurvival(survivalStats.dressing);
  if(!healed){showPrompt('Health is full',1.4);return false;}
  survivalData.dressings--;queueAutoSave();audio.playBlockSfx(true);
  showPrompt('Field dressing · +'+Math.ceil(healed)+' HP',2);return true;
}
function eatGoldenApple() {
  if(state.gameMode==='survival'){
    if(!survivalData.apples){showPrompt('Craft a Golden Apple in the Workshop',1.7);return;}
    if(state.hp>=state.maxHp&&needs.food>=100){showPrompt('Health and food are full',1.4);return;}
    needs.food=Math.min(100,needs.food+50);
    survivalData.apples--;queueAutoSave();
  }
  state.hp = Math.min(state.maxHp, state.hp + 50);
  updateSurvivalHpUI();
  audio.playBlockSfx(true);
  for (let i = 0; i < 10; i++) {
    spawnParticle(state.px + (Math.random() - 0.5) * 0.8, state.py + 1.2, state.pz + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 2.5, 2 + Math.random() * 2, (Math.random() - 0.5) * 2.5, 0.5, 0.3);
  }
  showPrompt(`GOLDEN APPLE EATEN (+50 HP · ${Math.ceil(state.hp)}/${state.maxHp})`, 1.6);
}

mobSys = new MobSystem({
  peaceful,sheltered:()=>ruralWorld&&needs.elapsed<45,
  scene, audio, isMobile: IS_MOBILE,density:terrainOptions?.version===2?terrainOptions.density:100,
  getFloorUnder, boxCollidesWorld, spawnParticle, isSolid, getBiome,
  onPlayerHit: triggerPlayerHit,
  warn:message=>showPrompt(message,1.1),
  onMobKilled: (mob, kills, src, isPlayerKill) => {
    if (!isPlayerKill) return;
    for(const rk of mob.loot)craftSys.addResource(rk,1);
    if(state.gameMode==='survival'&&['scuttler','ridgeguard','reedstalker'].includes(mob.type))craftSys.addResource('scrap',mob.type==='ridgeguard'?3:1);
    if(fieldLife.haul&&mob.hostile&&mob.loot[0])craftSys.addResource(mob.loot[0],1);
    const lootTxt = mob.loot.length ? ` (+${mob.loot.map(k => RESOURCE_DEFS[k]?.name || k).join(', ')})` : '';
    const now = performance.now();
    killStreak = (now - lastKillMs < 5500) ? killStreak + 1 : 1;
    lastKillMs = now;
    const streakTxt = killStreak >= 4 ? ` · ${killStreak}X RAMPAGE!` : killStreak === 3 ? ' · TRIPLE KILL!' : killStreak === 2 ? ' · DOUBLE KILL!' : '';
    const xpGain = (mob.hostile ? 18 : 5) + (killStreak > 1 ? killStreak * 5 : 0);
    awardXp(xpGain, `${mob.name} DEFEATED${lootTxt} +${xpGain}XP${streakTxt}`);
  },
  explodeAt,
  onTargetBlockHit: (x, y, z) => { if (redstoneSys) redstoneSys.pulseTarget(x, y, z); },
  getPlayerPos: () => (state.mode === 'foot' ? _focusVec.set(state.px, state.py, state.pz) : currentVehicle().pos),
  getNightFactor: () => skyMat.uniforms.uNightFactor.value,
  getGameMode: () => state.gameMode
});

redstoneSys = new RedstoneEngine({
  setPistonFacing(x,y,z,dir) {
    const key = [x,y,z].join(',');
    pistonFacings.set(key,dir);
    postAllWorkers({type:'facings', entries:[[key,dir]]});
    const cx = Math.floor(x/CHUNK), cz = Math.floor(z/CHUNK), chunkKey = [cx,cz].join(',');
    pendingMeshUploads.delete(chunkKey);
    if (workerInFlight.has(chunkKey)) invalidChunkBuilds.add(chunkKey);
    if (loadedChunks.has(chunkKey)) buildChunkNow(cx,cz);
    queueAutoSave();
  },
  getBlock, isSolid, applyEdits, audio, showPrompt,
  igniteTNT: (x, y, z) => { placedTNTs.add(`${x},${y},${z}`); detonateAllTNT(); },
  fireDispenser: (x, y, z, dx, dy, dz) => {
    mobSys.fireProjectile(new THREE.Vector3(x, y, z), new THREE.Vector3(dx, dy, dz), 30, 'fireball', false);
    audio.playGunshot('rpg');
  },
  getEntities: () => {
    const list = [{ x: state.px, y: state.py, z: state.pz }];
    for (let i = 0; i < mobSys.mobs.length; i++) {
      const m = mobSys.mobs[i];
      if (m.alive) list.push({ x: m.pos.x, y: m.pos.y, z: m.pos.z });
    }
    return list;
  }
});

redstoneSys.importMeta(savedMachines);
for(const [key,id] of modifiedBlocks)if(id===B.PRESSURE_PLATE)redstoneSys.trackedPlates.add(key);
// Older saves contain the extended head voxel but no facing metadata.
for (const [key,id] of modifiedBlocks) {
  if (id !== B.PISTON && id !== B.STICKY_PISTON) continue;
  const [x,y,z] = key.split(',').map(Number);
  const head = id === B.PISTON ? B.HEAD : B.STICKY_HEAD;
  const inferred = PISTON_DIRS.findIndex(([dx,dy,dz]) => getBlock(x+dx,y+dy,z+dz) === head);
  const dir = pistonFacings.get(key) ?? (inferred < 0 ? 2 : inferred);
  pistonFacings.set(key,dir);
  const meta = redstoneSys.getMeta(x,y,z);
  meta.dirIdx = dir;
  const [dx,dy,dz] = PISTON_DIRS[dir];
  meta.extended = getBlock(x+dx,y+dy,z+dz) === head;
}
if (pistonFacings.size) postAllWorkers({type:'facings',entries:[...pistonFacings]});
const brPressBuffer=createBrPressBuffer();
const footAim=reticle(document.getElementById('crosshair'),document.getElementById('t-atk'),()=>{},false,cancelled=>{
  if(!brMatch?.active||state.mode==='tank')return false;
  if(cancelled)brPressBuffer.clear();
  else if(state.mode==='foot')tryBrFirePress();
  return true;
});
let nextTouchPulse=0;
weaponSys = new WeaponSystem({
  cursorDirection:()=>footAim.ray(camera).direction.clone(),
  scene, camera, audio, spawnParticle, raycastDir, isSolid, explodeAt,
  getMobs: () => fieldLife.mobs(mobSys.mobs),
  damageMob: (m, dmg, kx, ky, kz, src) => {
    if(!fieldLife.hit(m,dmg))mobSys.damageMob(m,dmg,kx,ky,kz,src);
  },
  onBlockShot: (x, y, z) => {
    redstoneSys.pulseTarget(x, y, z);
    if (getBlock(x, y, z) === B.TNT) { placedTNTs.add(`${x},${y},${z}`); detonateAllTNT(); }
  },
  fireArrow: (pos, dir) => mobSys.fireProjectile(pos, dir, 36, 'arrow', false),
  onPearlTeleport: (x, y, z) => {
    state.px = x; state.py = Math.max(1, y); state.pz = z;
    state.vx = state.vy = state.vz = 0;
    for (let i = 0; i < 12; i++) spawnParticle(x, y + 1, z, (Math.random() - 0.5) * 4, 1 + Math.random() * 3, (Math.random() - 0.5) * 4, 0.5, 0.35);
    showPrompt('ENDER PEARL TELEPORT!', 1.2);
  },
  checkExtraHit: (origin, dir, maxDist, dmg) => {
    const bossHit = typeof survivalWorld !== 'undefined' && survivalWorld?.hitBoss?.(origin, dir, maxDist, dmg);
    if (bossHit) {
      audio.playMobSfx('hit');
      for (let k = 0; k < 10; k++) spawnParticle(bossHit.x, bossHit.y, bossHit.z, (Math.random() - 0.5) * 6, 1.5 + Math.random() * 4, (Math.random() - 0.5) * 6, 0.55, 0.45);
      return true;
    }
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      if (!b.mesh.visible) continue;
      const vx = b.mesh.position.x - origin.x, vy = b.mesh.position.y - origin.y, vz = b.mesh.position.z - origin.z;
      const proj = vx * dir.x + vy * dir.y + vz * dir.z;
      if (proj < 0.5 || proj > maxDist) continue;
      const dx = origin.x + dir.x * proj - b.mesh.position.x, dy = origin.y + dir.y * proj - b.mesh.position.y, dz = origin.z + dir.z * proj - b.mesh.position.z;
      if (dx * dx + dy * dy + dz * dz < 2.25) {
        audio.playMobSfx('hit');
        for (let k = 0; k < 8; k++) spawnParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, (Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.5, 0.35);
        b.mesh.visible = false;
        setTimeout(() => { b.mesh.visible = true; }, 8000);
        awardXp(10, 'PARROT HIT! +10XP');
        return true;
      }
    }
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (!m.mesh.visible) continue;
      const vx = m.mesh.position.x - origin.x, vy = (m.mesh.position.y + 0.7) - origin.y, vz = m.mesh.position.z - origin.z;
      const proj = vx * dir.x + vy * dir.y + vz * dir.z;
      if (proj < 0.4 || proj > maxDist) continue;
      const dx = origin.x + dir.x * proj - m.mesh.position.x, dy = origin.y + dir.y * proj - (m.mesh.position.y + 0.7), dz = origin.z + dir.z * proj - m.mesh.position.z;
      if (dx * dx + dy * dy + dz * dz < 1.35) {
        audio.playMobSfx('hit');
        for (let k = 0; k < 8; k++) spawnParticle(m.mesh.position.x, m.mesh.position.y + 0.7, m.mesh.position.z, (Math.random() - 0.5) * 4, 2 + Math.random() * 2, (Math.random() - 0.5) * 4, 0.5, 0.4);
        m.mesh.visible = false;
        m.hiddenUntil=performance.now()+10000;
        awardXp(8, 'ANIMAL HUNTED! +8XP');
        return true;
      }
    }
    return false;
  },
  onHit: () => {
    const ch = document.getElementById('crosshair');
    if (ch) { ch.classList.add('hit'); clearTimeout(ch._hitT); ch._hitT = setTimeout(() => ch.classList.remove('hit'), 110); }
  },
  getState: () => state
});

// Crafting Table & Loot Chest Modals
let craftSize=2,craftSlots=Array(4).fill(null),craftIngredient=null;
const materialTiles={wood:B.OAK_PLANK,stick:B.OAK_LOG,cobble:B.COBBLE,coal:B.COAL_ORE,iron:B.IRON_ORE,
  copper:B.COPPER,gold:B.GOLD_BLK,diamond:B.DIAMOND_BLK,redstone:B.REDSTONE_DUST,lapis:B.LAPIS_ORE,
  emerald:B.EMERALD_ORE,gunpowder:B.TNT,glass:B.GLASS,slime:B.SLIME,scrap:B.STEEL,sand:B.SAND,honey:B.GOLD_BLK,berry:B.PINK,grain:B.HAY_BALE,starstone:B.MAGMA,aether:B.SEA_LANTERN,spore:B.PINK,pearl:B.PRISMARINE,voidstone:B.DARK_GLASS,steel:B.STEEL,meals:B.BRICK};
function craftIcon(item,count=1){
  const root=document.createElement('span'),icon=document.createElement('canvas');
  root.className='craft-icon';
  drawCatalogIcon(icon,item);
  root.append(icon);
  if(count>1){const badge=document.createElement('small');badge.textContent=count;root.append(badge);}
  return root;
}
function ingredientIcon(code){
  const [key,count]=code.split(':');
  return craftIcon({tile:getBlockTile(materialTiles[key],0)},Number(count||1));
}
function putIngredient(slot,key){
  if(!key){craftSlots[slot]=null;renderCraftingModal();return;}
  const [old,count='1']=craftSlots[slot]?.split(':')??[];
  const reserved=craftSlots.reduce((n,value,i)=>{
    const [material,qty='1']=value?.split(':')??[];
    return n+(i!==slot&&material===key?Number(qty):0);
  },0);
  const quantity=old===key?Number(count)+1:1;
  if(reserved+quantity>craftSys.bag[key])return;
  craftSlots[slot]=quantity===1?key:key+':'+quantity;
  renderCraftingModal();
}
function outputIcon(recipe){
  if(recipe.out)return ingredientIcon(recipe.out.join(':'));
  if(recipe.catIdx>=0)return craftIcon(BUILD_CATALOG[recipe.catIdx],recipe.quantity);
  return ingredientIcon(recipe.kind==='dressing'?'wood':'iron');
}
const ingredientSources={
  wood:'Harvest oak or birch logs',stick:'Cut sticks from two planks',cobble:'Mine stone',
  iron:'Mine iron ore or refine scrap',gold:'Mine gold ore',diamond:'Mine diamond ore',
  coal:'Mine coal ore or fire wood in the furnace',copper:'Mine copper ore or trade wood at the market',
  redstone:'Mine redstone ore',lapis:'Mine lapis ore',emerald:'Mine emerald ore',
  glass:'Fire sand in a furnace',slime:'Harvest slime blocks',scrap:'Collect enemy drops',
  starstone:'Attune Cinder Foundry in Ember Depths',aether:'Attune Cloud Harp in Aether Isles',
  spore:'Attune Lantern Tree in Twilight Hollow',pearl:'Attune Pearl Choir in Abyssal Ocean',
  voidstone:'Attune Eclipse Ring in Void Expanse',
  steel:'Alloy iron and coal in an advanced furnace'
};
function renderCraftingModal(){
  const list=document.getElementById('craft-recipes'), ingredients=document.getElementById('craft-ingredients');
  const search=document.getElementById('craft-search').value.trim().toLowerCase();
  const filter=document.getElementById('craft-filter').value;
  const mode=document.getElementById('craft-mode-btn');
  document.getElementById('open-garden').hidden=!ruralWorld;
  document.getElementById('open-equipment').hidden=!ruralWorld;
  document.getElementById('open-pack').hidden=!ruralWorld;
  mode.hidden=false;
  mode.textContent=craftSys.survival?'Stations':'Free craft '+(craftSys.freeCraft?'on':'off');
  const available=CRAFT_RECIPES.map((_,i)=>({i,recipe:craftSys.recipe(i)})).filter(({recipe})=>recipe);
  if(ruralWorld){
    const order=r=>{const i=starterOrder.indexOf(r.recipe.name);return i<0?starterOrder.length:i;};
    available.sort((a,b)=>order(a)-order(b));
  }
  const recipes=available.filter(({recipe})=>
    recipe&&recipe.name.toLowerCase().includes(search)&&(filter==='all'||filter==='ready'&&craftSys.craftLimit(recipe)>0&&(!ruralWorld||recipeGrid(recipe,craftSize))||recipe.cat===filter));
  if(!recipes.some(({i})=>i===craftSys.selectedRecipeIdx))craftSys.selectedRecipeIdx=recipes[0]?.i??-1;
  list.replaceChildren();
  for(const {i,recipe} of recipes){
    const row=document.createElement('button');row.type='button';row.className='craft-rec';
    if(i===craftSys.selectedRecipeIdx)row.classList.add('active');
    const name=document.createElement('span');name.textContent=recipe.name;
    const status=document.createElement('span');
    const layout=recipeGrid(recipe,craftSize);
    status.textContent=recipe.status?(recipe.limit?'Max tier':recipe.locked?'Blueprint':'Unavailable'):
      ruralWorld&&!layout?'Workbench':!craftSys.canAfford(recipe.cost)?'Materials needed':craftSys.craftLimit(recipe)?'Ready':'Full';
    row.append(outputIcon(recipe),name,status);
    row.onclick=()=>{
      craftSys.selectedRecipeIdx=i;
      if(ruralWorld)craftSlots=layout&&craftSys.canAfford(recipe.cost)?layout:Array(craftSize**2).fill(null);
      renderCraftingModal();
    };
    list.append(row);
  }
  let selected=craftSys.recipe(craftSys.selectedRecipeIdx);
  const hasInput=craftSlots.some(Boolean);
  if(ruralWorld&&hasInput&&!gridMatches(selected,craftSlots,craftSize)){
    const match=recipes.find(({recipe})=>!recipe.status&&gridMatches(recipe,craftSlots,craftSize));
    if(match){craftSys.selectedRecipeIdx=match.i;selected=match.recipe;}
  }
  const matches=gridMatches(selected,craftSlots,craftSize);
  const layout=recipeGrid(selected,craftSize);
  const grid=document.getElementById('craft-grid-ui'),slots=document.getElementById('craft-slots');
  const preview=document.getElementById('craft-preview');
  grid.hidden=!ruralWorld;
  if(ruralWorld){
    document.getElementById('craft-grid-label').textContent=craftSize===2?'2 × 2 Inventory':'3 × 3 Workbench';
    document.getElementById('craft-grid-hint').textContent=!layout&&selected?'Use a placed workbench for this recipe.':
      hasInput&&!matches?'No matching recipe. Clear the grid to start again.':'Choose a material and tap a slot, or tap a recipe to fill the grid.';
    slots.style.setProperty('--grid-size',craftSize);
    slots.replaceChildren();
    craftSlots.forEach((value,i)=>{
      const cell=document.createElement('button'),ghost=!hasInput?layout?.[i]:null;
      cell.type='button';cell.className='craft-cell'+(ghost?' ghost':'');
      const code=value||ghost;
      if(code)cell.append(ingredientIcon(code));
      cell.setAttribute('aria-label',code?RESOURCE_DEFS[code.split(':')[0]].name:'Empty crafting slot '+(i+1));
      cell.onclick=()=>putIngredient(i,craftIngredient);
      cell.oncontextmenu=e=>{e.preventDefault();putIngredient(i,null);};
      cell.ondragover=e=>e.preventDefault();
      cell.ondrop=e=>{e.preventDefault();const key=e.dataTransfer.getData('text/plain');if(RESOURCE_DEFS[key])putIngredient(i,key);};
      slots.append(cell);
    });
    preview.replaceChildren();
    preview.title=selected?.name??'Crafting result';
    if(selected&&(!hasInput||matches)){
      preview.classList.toggle('ghost',!matches);
      preview.append(outputIcon(selected));
    }
  }
  document.getElementById('craft-sel-name').textContent=selected?.name??'No matching recipes';
  document.getElementById('craft-description').textContent=selected?.description??'';
  document.getElementById('craft-cost').textContent=selected?.status??'';
  const button=document.getElementById('craft-do-btn');
  button.textContent=selected?.kind==='upgrade'?'Install upgrade':selected?.kind||ruralWorld?'Craft':'Craft & equip';
  button.disabled=!selected||Boolean(selected.status)||!craftSys.canAfford(selected.cost)||ruralWorld&&!matches;
  const limit=craftSys.craftLimit(selected);
  if(!button.disabled&&!limit){
    button.disabled=true;
    document.getElementById('craft-cost').textContent='Make room for the output first.';
  }
  const batch=document.getElementById('craft-all');
  batch.hidden=!ruralWorld||button.disabled||limit<2;
  batch.textContent='Craft all · '+limit+' batches';
  ingredients.replaceChildren();
  for(const [key,need] of Object.entries(selected?.cost??{})){
    const line=document.createElement('span'),name=document.createElement('b'),owned=document.createElement('output');
    const amount=craftSys.bag[key]||0;
    name.textContent=RESOURCE_DEFS[key].name;owned.textContent=amount+' / '+need;
    line.classList.toggle('missing',amount<need&&!craftSys.canAfford(selected.cost));
    if(ruralWorld&&amount<need&&ingredientSources[key]){
      const hint=document.createElement('small');hint.textContent=ingredientSources[key];name.append(hint);
    }
    line.append(name,owned);ingredients.append(line);
  }
  const bag=document.getElementById('craft-bag');bag.replaceChildren();
  for(const [key,def] of Object.entries(RESOURCE_DEFS)){
    const quantity=craftSys.bag[key]||0;
    if(ruralWorld&&!quantity)continue;
    const chip=document.createElement(ruralWorld?'button':'span');chip.className='bag-chip';
    if(ruralWorld){
      chip.type='button';chip.draggable=true;
      chip.setAttribute('aria-pressed',String(craftIngredient===key));
      chip.onclick=()=>{craftIngredient=craftIngredient===key?null:key;renderCraftingModal();};
      chip.ondragstart=e=>e.dataTransfer.setData('text/plain',key);
      chip.append(ingredientIcon(key+':'+quantity));
    }
    chip.append(document.createTextNode(ruralWorld?def.name:def.name+' '+quantity));bag.append(chip);
  }
  if(ruralWorld&&!bag.childElementCount)bag.textContent='No materials yet';
  const inventory=document.getElementById('craft-items');inventory.hidden=!ruralWorld;
  inventory.replaceChildren();
  if(ruralWorld)for(const [index,count] of survivalItems){
    const item=BUILD_CATALOG[index],chip=document.createElement('button');
    chip.type='button';chip.className='bag-chip';chip.append(craftIcon(item,count),document.createTextNode(item.name));
    chip.title='Equip to selected hotbar slot';
    chip.onclick=()=>{state.hotbarSlots[state.selectedSlot]=index;renderHotbar();queueAutoSave();};
    inventory.append(chip);
  }
}
function openCraftingTable(size=2) {
  releaseControls(); if (document.pointerLockElement) document.exitPointerLock();
  craftSize=size===3?3:2;
  craftSlots=Array(craftSize**2).fill(null);craftIngredient=null;
  renderCraftingModal();
  document.getElementById('craft-modal')?.classList.add('open');
}
let activeChestCoords = null;
function openLootChest(x, y, z) {
  releaseControls(); if (document.pointerLockElement) document.exitPointerLock();
  activeChestCoords = [x, y, z];
  const items = craftSys.getChestLoot(x, y, z);
  const el = document.getElementById('chest-items');
  el.innerHTML = '';
  items.forEach((it,index) => {
    const row = document.createElement('div');
    row.className = 'craft-rec' + (it.taken ? '' : ' active');
    const lbl = it.res ? `${it.qty}× ${RESOURCE_DEFS[it.res]?.name || it.res}` : `${it.catalogName}`;
    row.innerHTML = `<span>${lbl}</span><span style="color:${it.taken ? '#64748b' : '#4ade80'};">${it.taken ? 'LOOTED' : 'TAKE'}</span>`;
    if (!it.taken) {
      row.onclick = () => {
        if(!craftSys.takeChestItem(x,y,z,index))return;
        if (it.res) craftSys.addResource(it.res, it.qty);
        else { const ci = BUILD_CATALOG.findIndex(b => b.name === it.catalogName); if (ci >= 0) receiveItem(ci); }
        audio.playRedstoneClick();
        openLootChest(x, y, z);
      };
    }
    el.appendChild(row);
  });
  document.getElementById('chest-modal')?.classList.add('open');
}
document.getElementById('craft-close')?.addEventListener('click', () => document.getElementById('craft-modal')?.classList.remove('open'));
document.getElementById('open-garden').onclick=()=>{
  if(gardenSystem)gardenSystem.open(raycastVoxel(6)?.hit,{x:state.px,z:state.pz});
};
document.getElementById('open-equipment').onclick=()=>{
  if(ruralWorld)equipmentPanel(survivalData,craftSys,craftSize===3,renderCraftingModal);
};
document.getElementById('open-pack').onclick=()=>{
  if(!ruralWorld)return;
  const entries=[];
  for(const [key,def] of Object.entries(RESOURCE_DEFS)){
    entries.push({key,qty:craftSys.bag[key],name:def.name,icon:n=>ingredientIcon(key+':'+n)});
  }
  for(const [key,name,glyph] of [['apples','Apples','🍎'],['dressings','Dressings','✚']]){
    entries.push({key,name,qty:survivalData[key],icon:n=>glyph+' '+n});
  }
  for(const [index,qty] of survivalItems){
    const item=BUILD_CATALOG[index];
    entries.push({key:'catalog/'+index,qty,name:item.name,index,icon:n=>craftIcon(item,n)});
  }
  showPack(entries,packLayout,next=>{packLayout=next;queueAutoSave();},index=>{
    state.hotbarSlots[state.selectedSlot]=index;renderHotbar();queueAutoSave();
  },survivalStats.kit.extra);
};
document.getElementById('craft-mode-btn').onclick=()=>{if(craftSys.survival){showStations(survivalData,craftSys,climate,craftSize===3,needs,updateNeedsHud,renderCraftingModal);return;}else{craftSys.freeCraft=!craftSys.freeCraft;renderCraftingModal();}};
function filterCrafting(){
  craftSlots.fill(null);craftIngredient=null;renderCraftingModal();
}
document.getElementById('craft-filter').onchange=filterCrafting;
document.getElementById('craft-search').oninput=filterCrafting;
document.getElementById('craft-clear').onclick=()=>{craftSlots.fill(null);craftIngredient=null;renderCraftingModal();};
function submitCraft(all){
  const index=craftSys.selectedRecipeIdx,recipe=craftSys.recipe(index);
  if(ruralWorld&&!gridMatches(recipe,craftSlots,craftSize))return;
  if(craftSys.craft(index,all?craftSys.craftLimit(recipe):1)){
    craftSlots.fill(null);renderCraftingModal();
  }
}
document.getElementById('craft-do-btn').onclick=()=>submitCraft(false);
document.getElementById('craft-all').onclick=()=>submitCraft(true);
document.getElementById('chest-close')?.addEventListener('click', () => document.getElementById('chest-modal')?.classList.remove('open'));
document.getElementById('chest-loot-all')?.addEventListener('click', () => {
  if (!activeChestCoords) return;
  const items = craftSys.getChestLoot(...activeChestCoords);
  let count = 0;
  for(const [index,it] of items.entries()){
    if(!craftSys.takeChestItem(...activeChestCoords,index))continue;
    count++;
    if (it.res) craftSys.addResource(it.res, it.qty);
    else { const ci = BUILD_CATALOG.findIndex(b => b.name === it.catalogName); if (ci >= 0) receiveItem(ci); }
  }
  audio.playRedstoneClick();
  document.getElementById('chest-modal')?.classList.remove('open');
  showPrompt(count > 0 ? `LOOTED ${count} CHEST ITEMS!` : 'CHEST EMPTY', 1.6);
});
document.getElementById('btn-craft-open')?.addEventListener('click', () => { document.body.classList.remove('menu-open'); openCraftingTable(); });
document.getElementById('btn-spawn-wave')?.addEventListener('click', () => { document.body.classList.remove('menu-open'); mobSys.spawnWave(); showPrompt('MONSTER WAVE SPAWNED!', 1.8); });
document.getElementById('btn-spawn-villagers')?.addEventListener('click', () => { document.body.classList.remove('menu-open'); mobSys.spawnVillagers(); showPrompt('VILLAGERS & IRON GOLEM SPAWNED!', 1.8); });
document.getElementById('btn-wildlife').onclick = () => {
  const type = document.getElementById('wildlife-type').value;
  const count = mobSys.spawnAround(type,1,6,13);
  showPrompt(count ? type.toUpperCase() + ' SPAWNED' : 'NO FREE SPAWN NEARBY',1.5);
};
document.getElementById('btn-clear-mobs')?.addEventListener('click', () => { document.body.classList.remove('menu-open'); mobSys.clearAll(); showPrompt('MOBS CLEARED', 1.4); });

let building=true;
function sandboxParking(x,z,yaw,kind){
  if(kind==='boat'){
    const sea=activeCustomMap?.waterY??WATER_Y;
    if(!sea)return null;
    const deep=(a,b)=>getBlock(a,sea-2,b)===B.WATER&&getTopGroundY(a,b)<sea;
    for(let r=0;r<=160;r+=6)for(let dz=-r;dz<=r;dz+=6)for(let dx=-r;dx<=r;dx+=6){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue;
      const a=Math.floor(x)+dx,b=Math.floor(z)+dz;
      if(deep(a,b)&&deep(a-4,b)&&deep(a+4,b)&&deep(a,b-4)&&deep(a,b+4))
        return {x:a+.5,z:b+.5,yaw};
    }
    return null;
  }
  const read=roadSampler(activeCustomMap,(a,b)=>{
    const h=getTopGroundY(a,b);
    return [h,getBlock(a,h-1,b)];
  });
  return parking(x,z,yaw,kind,read,[],activeCustomMap?52:24);
}
function tankViewDirection(tank){
  const dir=camera.getWorldDirection(new THREE.Vector3());
  const hit=raycastDir(camera.position,dir,180);
  return camera.position.clone().addScaledVector(dir,hit?.dist??180).sub(tank.pos).sub(new THREE.Vector3(0,2,0)).normalize();
}
const visualMuzzlePoint=new THREE.Vector3();
function visualTracerOrigin(weaponId){
  const slot=state.camFirstPerson?handWeaponSlot:steve.weaponSlot;
  return renderedMuzzle(slot.children[0],visualMuzzlePoint,weaponId);
}
function tracerOrigin(){
  const model=(state.camFirstPerson?handWeaponSlot:steve.weaponSlot).children[0];
  if(!model?.userData.tip)return new THREE.Vector3(state.px,state.py+1.42,state.pz);
  return model.localToWorld(new THREE.Vector3(...model.userData.tip));
}
function getBRAimRay() {
  return footAim.ray(camera);
}
const canBrFire=()=>brMatch?.active&&brMatch.phase==='combat'&&state.started&&!state.loading&&!state.invOpen&&!blocked();
const brActiveWeapon=()=>brMatch.loadout.slots[brMatch.loadout.activeSlot];
function tryBrFirePress(){
  if(!canBrFire())return;
  brPressBuffer.press(performance.now(),brActiveWeapon(),brMatch.fireDelay,primaryAction);
}
function primaryAction(){
  if(creativeTowerLiftTerrain&&creativeTowerLift?.riding||lightworksRiding())return false;
  if (brMatch?.active) {
    if(!canBrFire())return false;
    if (state.mode === 'tank' && activeTank) {
      const aimDir = tankViewDirection(activeTank);
      const mPos = activeTank.pos.clone().add(new THREE.Vector3(0, 2.0, 0));
      brMatch.fireTankCannon(activeTank, mPos, aimDir, (v) => { if (state.mode === 'tank' && activeTank === v) { enterMode('foot'); return true; } return false; });
      return;
    }
    if(!Number.isFinite(brMatch.fireDelay)||brMatch.fireDelay>0)return false;
    if(state.mode==='foot')updateCamera(0);
    return brMatch.fireActiveWeapon([vehicles.car, vehicles.plane, vehicles.heli].filter(v => v && v.mesh?.visible), (v) => {
      if ((state.mode === 'car' && vehicles.car === v) || (state.mode === 'plane' && vehicles.plane === v) || (state.mode === 'heli' && vehicles.heli === v) || (state.mode === 'tank' && activeTank === v)) {
        enterMode('foot'); return true;
      }
      return false;
    });
  }
  if (creativeSandbox?.active) {
    if(riding?.train&&metroRailEnabled())return false;
    creativeSandbox.fireActiveWeapon();
    return;
  }
  if (racingCtrl?.active) return;
  if(canEditWorld())return mineBlock();
}
function savedWorldPlaying(){
  return sandboxSession&&state.started&&!state.loading&&!crossing&&!needs.ended&&!activeCustomMap&&
    !brMatch?.active&&!racingCtrl?.active&&!creativeSandbox?.active&&!carArena?.active&&!challenges.active;
}
function canEditWorld(){
  return savedWorldPlaying()&&state.mode==='foot'&&!riding&&!saveBlocked&&Boolean(repository)&&!buildPending&&
    !document.hidden&&!state.invOpen&&!blocked()&&!document.querySelector('dialog[open],#craft-modal.open,#chest-modal.open,#cmd-bar.open')&&
    !document.body.classList.contains('menu-open');
}
function authoringHit(){
  return raycastVoxel(ruralWorld?5.5:7.5,(x,y,z)=>{const id=getBlock(x,y,z);return id!==B.AIR&&id!==B.WATER;});
}
function protectedAuthoring(cell){
  if(!ruralWorld)return false;
  if(activeRealm)return protectsRealmLandmark(activeRealm,cell);
  const [x,y,z]=cell,{x:sx,y:sy,z:sz}=survivalSpawn;
  return y>=Math.floor(sy)-2&&y<Math.floor(sy)&&Math.hypot(x+.5-sx,z+.5-sz)<=1.5;
}
function useWorldBlock(target){
  if(!canEditWorld()||!target)return false;
  const {hit}=target,id=getBlock(...hit);
  if(id===B.CRAFT_TABLE)openCraftingTable(3);
  else if(id===B.CHEST)openLootChest(...hit);
  else if(ruralWorld&&(id===B.BED||id===B.BEDROLL))restAt(hit,id);
  else return false;
  return true;
}
function editWorld(action,{interact=false}={}){
  if(!canEditWorld())return false;
  updateCamera(0);
  const target=authoringHit();
  if(interact&&!state.sneaking&&useWorldBlock(target))return true;
  const index=state.hotbarSlots[state.selectedSlot];
  const intent=planWorldEdit(action,target,{read:getBlock,protectedAt:protectedAuthoring,
    resident:(x,z)=>loadedChunks.has(Math.floor(x/CHUNK)+','+Math.floor(z/CHUNK)),
    occupied:([x,y,z])=>roomDetails.physics.blocked(x+.5,y,z+.5,.48,1,.48),supported:isSolid,
    selected:BUILD_CATALOG[index]?.id,owned:survivalItems.get(index),survival:ruralWorld,
    player:{x:state.px,y:state.py,z:state.pz}});
  if(!intent.row){showPrompt(intent.error,1.4);return false;}
  const crafted=action==='mine'&&ruralWorld&&modifiedBlocks.get(intent.row[0])===intent.block&&
    [B.CRAFT_TABLE,B.BED,B.BEDROLL].includes(intent.block);
  if(!applyEdits([intent.row],!ruralWorld).edits.length)return false;
  if(ruralWorld){
    if(action==='place'){
      const left=survivalItems.get(index)-1;
      if(left>0)survivalItems.set(index,left);
      else{survivalItems.delete(index);state.hotbarSlots=state.hotbarSlots.map(slot=>slot===index?null:slot);}
      renderHotbar();
    }else if(crafted)receiveItem(BUILD_CATALOG.findIndex(item=>item.id===intent.block));
    else{const drop=craftSys.harvestBlock(intent.block);if(drop)showPrompt('+'+drop.qty+' '+drop.name,1.25);}
  }
  audio.playBlockSfx(action==='place');
  state.handSwing=1;
  return true;
}
function mineBlock(){return editWorld('mine');}
function placeBlock(options){return editWorld('place',options);}

/* ============================================================
   10. BUTTER-SMOOTH PHYSICS WITH SOLID 3D COLLISIONS FOR ALL VEHICLES
   ============================================================ */
let stairOffset = 0;
function triggerSlide() {
  if (state.mode !== 'foot' || riding || state.flyMode || !state.onGround || state.slideTimer > 0) return false;
  const sp = Math.hypot(state.vx, state.vz);
  if (sp < 2.2) return false;
  state.slideDirX = state.vx / sp;
  state.slideDirZ = state.vz / sp;
  state.slideTimer = 0.55;
  state.sprinting = false;
  for (let i = 0; i < 6; i++) spawnParticle(state.px, state.py + 0.12, state.pz, (Math.random() - 0.5) * 2.5, 0.8 + Math.random() * 1.4, (Math.random() - 0.5) * 2.5, 0.38, 0.55);
  return true;
}
const swimMeter=document.getElementById('swim-meter');
let stroke=0;
const footstepCadence=createFootstepCadence();
function updateFoot(dt) {
  const fromX=state.px,fromZ=state.pz,groundedAtStart=state.onGround;
  stairOffset *= Math.exp(-14*dt);
  const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touchState.joyY;
  const str = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touchState.joyX;
  if (state.slideTimer > 0) {
    state.slideTimer = Math.max(0, state.slideTimer - dt);
  }
  state.sneaking = !state.flyMode && (keys.ShiftLeft || keys.ShiftRight || keys.KeyC || state.slideTimer > 0);
  if (fwd <= 0.1) state.sprinting = false;
  const sprinting = (!ruralWorld||(!needs.exhausted&&needs.food>0))&&!state.sneaking && (keys.ControlLeft || keys.ControlRight || state.sprinting);
  const brOnFoot = brMatch?.active && brMatch.phase === 'combat';
  const jp = brOnFoot ? brMatch.loadout?.jetpack : (creativeSandbox?.active ? creativeSandbox.jetpack : null);
  const explorer=state.gameMode==='survival'?survivalStats.speed*(performance.now()<(state.chillUntil||0)?.68:1):1;
  const spd=(state.sneaking?2.8:sprinting?9.8:5.8)*(state.flyMode?2.2:fieldLife.speed)*explorer*(jp?.active ? 1.55 : 1);
  if(brOnFoot&&jp)jp.active=false;
  const badge = document.getElementById('mc-state-badge');
  if (badge) {
    if (state.flyMode) { badge.style.display = 'inline'; badge.textContent = 'FLIGHT'; badge.style.color = '#e5a93c'; }
    else if (state.slideTimer > 0) { badge.style.display = 'inline'; badge.textContent = 'SLIDING'; badge.style.color = '#5bc0eb'; }
    else if (sprinting) { badge.style.display = 'inline'; badge.textContent = 'SPRINT'; badge.style.color = '#5bc0eb'; }
    else badge.style.display = 'none';
  }
  const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
  const mx = (-sinY * fwd + cosY * str), mz = (-cosY * fwd - sinY * str), len = Math.hypot(mx, mz);
  const sea=activeCustomMap?.waterY??WATER_Y;
  const swimming=Boolean((brMatch?.active||creativeSandbox?.active)&&sea>0&&!state.flyMode&&state.py<sea+.48&&
    (getBlock(Math.floor(state.px),sea,Math.floor(state.pz))===B.WATER||getFloorUnder(state.px,state.pz,sea)<sea+.48));
  swimMeter.hidden=!swimming;
  if(swimming){
    if(!state.swimming)audio.foley('splash');
    state.slideTimer=0;state.sneaking=false;state.sprinting=false;
    if(jp)jp.active=false;
    if(len>.08&&(stroke-=dt)<=0){audio.foley('stroke');stroke=.72;}
  }
  state.swimming=swimming;
  state.swimEnergy=Math.max(0,Math.min(100,(state.swimEnergy??100)+dt*(swimming&&len>.08?-7:13)));
  if(swimming)swimMeter.textContent='SWIM  '+Math.ceil(state.swimEnergy)+'%';
  const smoothK = 1 - Math.exp(-18 * dt);
  let tvx = len > 0.01 ? (mx / len) * spd * Math.min(1, len) : 0;
  let tvz = len > 0.01 ? (mz / len) * spd * Math.min(1, len) : 0;
  if (state.slideTimer > 0) {
    const slideSpd = 6.2 + (state.slideTimer / 0.55) * 6.5;
    tvx = state.slideDirX * slideSpd;
    tvz = state.slideDirZ * slideSpd;
  }
  state.vx += (tvx - state.vx) * smoothK;
  state.vz += (tvz - state.vz) * smoothK;
  const targetEyeOff = state.slideTimer > 0 ? -0.58 : (state.sneaking ? -0.32 : 0);
  state.eyeOffset += (targetEyeOff - (state.eyeOffset || 0)) * (1 - Math.exp(-14 * dt));
  if(swimming){
    const v=(1.4+2.6*Math.min(1,state.swimEnergy/25))/Math.max(1,len);
    state.vx=mx*v;state.vz=mz*v;
  }
  if(len>.01&&state.slideTimer<=0)state.walkCycle+=dt*spd*1.45;

  const pxF = Math.floor(state.px), pyF = Math.floor(state.py), pzF = Math.floor(state.pz);
  const inWater = sea>0&&state.py<sea+.45&&(getBlock(pxF,pyF,pzF)===B.WATER||getBlock(pxF,sea,pzF)===B.WATER);
  const underBlk = getBlock(pxF, Math.floor(state.py - 0.12), pzF);
  if(underBlk===B.MAGMA&&activeRealm?.id==='ember'){
    if(state.onGround&&(keys.Space||touchState.up)){state.vy=15;state.onGround=false;}
  }else if (underBlk === B.SLIME && state.onGround && !state.flyMode) {
    state.vy = activeRealm?.id==='hollow'?14:18.5; state.onGround = false; audio.playBlockSfx(true);
    for (let i = 0; i < 6; i++) spawnParticle(state.px, state.py + 0.1, state.pz, (Math.random() - 0.5) * 3, 2, (Math.random() - 0.5) * 3, 0.35, 0.35);
  } else if (underBlk === B.MAGMA && state.gameMode === 'survival' && !state.sneaking && Math.random() < 0.04) {
    triggerPlayerHit(0, 0, 'MAGMA HEAT');
  }
  const onLadder = getBlock(Math.floor(state.px), Math.floor(state.py + 0.4), Math.floor(state.pz)) === B.LADDER;
  const creativeJet=!brMatch?.active&&creativeSandbox?.active&&jp===creativeSandbox.jetpack;
  if(creativeJet)creativeSandbox.thrustJetpack(keys.KeyQ||touchState.jetpack,
    !swimming&&!inWater&&!onLadder&&state.py<(activeCustomMap?.maxY??90)+38);
  if (state.flyMode) state.vy = ((keys.Space || touchState.up ? 1 : 0) - (keys.ShiftLeft || keys.ShiftRight || touchState.down ? 1 : 0)) * 13.5;
  else if(swimming){
    state.vy=Math.min(8,Math.max(-2,(sea-.38-state.py)*9));
    if(keys.Space||touchState.up)state.vy=5;
  }
  else if (onLadder) state.vy = (keys.Space || touchState.up || fwd > 0.2) ? 6.5 : ((keys.ShiftLeft || keys.ShiftRight) ? -5.0 : 0);
  else if (inWater) {
    const swimUp=keys.Space||touchState.up;
    state.vy=swimUp?(fieldLife.diving?6:4.8):-2.2;
  }
  else {
    state.vy -= (activeRealm?.id==='void'?12:26) * dt;
    if ((keys.Space || touchState.up) && state.onGround) { state.vy = getBlock(state.px,state.py-.1,state.pz)===B.SLIME?14:8.6; state.onGround = false; }
    if (creativeJet) {
      if(jp.active){
        state.vy=Math.min(10.5,Math.max(state.vy+42*dt,4.5));
        state.onGround=false;
        if(Math.random()<.6)spawnParticle(state.px,state.py+.85,state.pz,(Math.random()-.5)*2.2,-3.5,(Math.random()-.5)*2.2,.35,.35);
      }else if(jp.equipped&&state.vy<-9.5)state.vy=-9.5;
    } else if (jp?.equipped) {
      const dedicatedJet=Boolean(keys.KeyQ||touchState.jetpack);
      const wantJet=(dedicatedJet||(!state.onGround&&(keys.Space||touchState.up)))&&jp.fuel>1;
      const ceilY = (activeCustomMap?.maxY ?? 90) + 38;
      const firing=brOnFoot?stepBrJetpack(jp,{dt,requested:dedicatedJet,grounded:state.onGround,canLift:state.py<ceilY}):wantJet&&state.py<ceilY;
      if (firing) {
        jp.active = true;
        if(!brOnFoot){jp.fuel=Math.max(0,jp.fuel-24*dt);jp.regenDelay=.65;}
        state.vy = Math.min(10.5, Math.max(state.vy + 42 * dt, 4.5));
        state.onGround = false;
        if (Math.random() < 0.6) spawnParticle(state.px, state.py + 0.85, state.pz, (Math.random() - 0.5) * 2.2, -3.5, (Math.random() - 0.5) * 2.2, 0.35, 0.35);
      } else {
        jp.active = false;
        if(!brOnFoot){
          jp.regenDelay = Math.max(0, (jp.regenDelay || 0) - dt);
          if (jp.regenDelay <= 0) jp.fuel = Math.min(jp.maxFuel || 100, jp.fuel + (state.onGround ? 28 : 12) * dt);
        }
        if (state.vy < -9.5) state.vy = -9.5;
      }
      if(brOnFoot){
        if(badge && (jp.active||jp.exhausted)){
          badge.style.display='inline';
          badge.textContent=jp.active?'JETPACK IN FLIGHT':state.onGround?(dedicatedJet?'RELEASE JET TO RECHARGE':'JETPACK RECHARGING'):'LOW FUEL · LAND TO RECHARGE';
          badge.style.color=jp.exhausted?'#ffd687':'#f7f1e6';
        }
      }else if(badge){
        badge.style.display = 'inline';
        badge.textContent = jp.active ? `JETPACK ${Math.round(jp.fuel)}%` : `JETPACK READY (${Math.round(jp.fuel)}%)`;
        badge.style.color = '#22d3ee';
      }
    }
  }

  if(activeRealm?.id==='aether'&&(keys.Space||touchState.up))state.vy=Math.max(-2.2,state.vy);
  const nx = state.px + state.vx * dt;
  const safeX = !state.sneaking || !state.onGround || boxCollidesWorld(nx, state.py - 0.5, state.pz, 0.25, 0.4);
  if (safeX && !boxCollidesWorld(nx, state.py + 0.05, state.pz, 0.28, 1.72)) state.px = nx;
  else if (!state.sneaking && (state.onGround||swimming) && !roomDetails.physics.blocked(nx,state.py+.05,state.pz,.28,1.72) && !boxCollidesWorld(nx, state.py + 1.06, state.pz, 0.28, 1.72)) { state.px = nx; state.py += 1.02; stairOffset = Math.min(1.02,stairOffset+1.02); }

  const nz = state.pz + state.vz * dt;
  const safeZ = !state.sneaking || !state.onGround || boxCollidesWorld(state.px, state.py - 0.5, nz, 0.25, 0.4);
  if (safeZ && !boxCollidesWorld(state.px, state.py + 0.05, nz, 0.28, 1.72)) state.pz = nz;
  else if (!state.sneaking && (state.onGround||swimming) && !roomDetails.physics.blocked(state.px,state.py+.05,nz,.28,1.72) && !boxCollidesWorld(state.px, state.py + 1.06, nz, 0.28, 1.72)) { state.pz = nz; state.py += 1.02; stairOffset = Math.min(1.02,stairOffset+1.02); }

  const walked=Math.hypot(state.px-fromX,state.pz-fromZ);
  const returnedToGate=!!(activeRealm&&(state.py<4||Math.hypot(state.px-activeRealm.x,state.pz-activeRealm.z)>145));
  if(returnedToGate){
    [state.px,state.py,state.pz]=respawnSpot();
    state.vx=state.vy=state.vz=0;
    showPrompt('Returned to the gate',2);
  }
  const fallSpeed=-state.vy;
  moveFootVertically(dt);
  const dryFoot=!returnedToGate&&!swimming&&!inWater&&!state.flyMode&&!onLadder&&!creativeTowerLift?.riding&&!lightworksRiding();
  const gait=state.sneaking?'crouch':sprinting?'sprint':'walk';
  const step=footstepCadence(walked,dt,dryFoot&&groundedAtStart&&state.onGround&&len>.025&&state.slideTimer<=0,gait);
  const landed=dryFoot&&!groundedAtStart&&state.onGround&&fallSpeed>5.5;
  if(step||landed){
    const surface=footstepSurface(getBlock(state.px,state.py-.12,state.pz));
    audio.playStep(surface,landed?.92:state.sneaking?.56:sprinting?.86:.72);
  }
  if(ruralWorld){
    const below=getBlock(state.px,state.py-.12,state.pz);
    if(state.onGround&&below!==B.MAGMA&&!inWater)lastSafe=[state.px,state.py,state.pz];
    const harm=tickNeeds(needs,dt,sprinting&&len>.1,getBlock(state.px,state.py+1.55,state.pz)===B.WATER,survivalData.skills.survival,survivalStats.kit.air*(activeRealm?.id==='ocean'?.25:1));
    if(harm)triggerPlayerHit(0,0,harm,harm==='DROWNING'?8:3);
    else if(state.onGround&&!inWater&&below!==B.SLIME&&fallSpeed>15&&!(activeRealm?.id==='ember'&&fallSpeed<17))
      triggerPlayerHit(0,0,'FALL',Math.ceil((fallSpeed-15)*2.2));
    updateNeedsHud();
  }
  if (state.py < 2) { state.py = getTopGroundY(state.px, state.pz) + 1; state.vy = 0; }

  avatar.position.set(state.px,state.py+(swimming?.91:0),state.pz);
  avatar.rotation.x=swimming?-1.22:0;
  avatar.rotation.y = state.yaw;
  steve.jetpack.visible = Boolean(jp?.equipped);
  if (steve.jetFlames) for (const fl of steve.jetFlames) fl.visible = Boolean(jp?.active);
  if(state.handSwing>0)state.handSwing=Math.max(0,state.handSwing-dt*5.2);
  const swingArc=Math.sin(state.handSwing*Math.PI);
  const action=brMatch?.loadout?.reloading||brMatch?.loadout?.healing;
  if(avatar.visible)steve.pose(state.walkCycle,Math.min(1,len)*(sprinting?1:.62),steve.weaponSlot.children.length>0,
    Math.min(1,(brMatch?.recoil||creativeSandbox?.recoil||0)*16),
    action?1-action.left/action.total:0,swimming,0,false,
    swimming?'swim':
    brMatch?.loadout?.healing?'heal':state.slideTimer>0?'slide':state.sneaking?'crouch':'');
  handMesh.position.set(0.42 - swingArc * 0.14, -0.34 - swingArc * 0.16 + Math.sin(state.walkCycle) * 0.015, -0.62 - swingArc * 0.18);
  handMesh.rotation.set(0.25 - swingArc * 1.15, 0.55 + swingArc * 0.35, 0.1 - swingArc * 0.25);

  return Math.hypot(state.vx, state.vz);
}

// Sweep the leading face of the player across voxel layers. Resting feet
// stay exactly on the supporting face, even when gravity moves less than 1 cm.
function moveFootVertically(dt) {
  const delta = state.vy * dt;
  const liftY=(creativeTowerLiftTerrain?creativeTowerLift?.floorSupport(state.px,state.py,state.pz,delta):null)??
    (creativeLightworksFreight?creativeLightworks?.floorSupport(state.px,state.py,state.pz,delta):null);
  if(typeof liftY==='number'){state.py=liftY;state.vy=0;state.onGround=true;return;}
  const liftCeiling=delta>0?((creativeTowerLiftTerrain?creativeTowerLift?.ceilingStop(state.px,state.py,state.pz,delta):null)??
    (creativeLightworksFreight?creativeLightworks?.ceilingStop(state.px,state.py,state.pz,delta):null)):null;
  if(typeof liftCeiling==='number'){state.py=liftCeiling;state.vy=0;state.onGround=false;return;}
  const landingY=roomDetails.physics.support(state.px,state.py,state.pz,delta);
  if(landingY!==null){state.py=landingY;state.vy=0;state.onGround=true;return;}
  const rising = delta > 0;
  const face = state.py + (rising ? 1.72 : 0);
  const direction = rising ? 1 : -1;
  const first = Math.floor(face + direction * 1e-8);
  const last = Math.floor(face + delta + direction * 1e-8);
  state.onGround = false;
  for (let y = first; rising ? y <= last : y >= last; y += direction) {
    if (boxCollidesWorld(state.px, y + 0.5, state.pz, 0.28, 0)) {
      state.py = rising ? y - 1.72 : y + 1;
      state.vy = 0;
      state.onGround = !rising;
      return;
    }
  }
  state.py += delta;
}

// Smooth Overhang-Safe & Wall-Sliding Ferrari Physics!
// Recover only when terrain already intersects the vehicle (e.g. after a block edit).
function clearVehicleOverlap(pos, bottom, radius, height, vertical = true) {
  if (!boxCollidesWorld(pos.x,bottom,pos.z,radius,height)) return;
  const axes = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]];
  if (vertical) axes.push([0,1,0]);
  for (let step=1; step<=20; step++) {
    for (const [ax,ay,az] of axes) {
      const d=step*0.25, dx=ax*d, dy=ay*d, dz=az*d;
      if (!boxCollidesWorld(pos.x+dx,bottom+dy,pos.z+dz,radius,height)) {
        pos.x+=dx; pos.y+=dy; pos.z+=dz; return;
      }
    }
  }
}
function loadedCreativeApronCarStep(x,z,floor){
  for(const dx of [-1.05,0,1.05])for(const dz of [-1.05,0,1.05]){
    const bx=Math.floor(x+dx),bz=Math.floor(z+dz);
    if(!loadedChunks.get(Math.floor(bx/CHUNK)+','+Math.floor(bz/CHUNK))?.data)continue;
    if(activeCreativeApron){
      if(!creativeApronCarStepArea(activeCreativeApron,bx,bz))continue;
    }else{
      const apron=getMetropolisCreativeTerrain(bx,bz).metropolisApron;
      if(!apron?.road||apron.top+1!==floor)continue;
    }
    if(getFloorUnder(bx,bz,floor-1)===floor)return true;
  }
  return false;
}
function setDrift(enabled) {
  const car = vehicles.car;
  car.drift = enabled; car.travelYaw = car.yaw;
  const button = document.getElementById('drift-mode');
  button.textContent = enabled ? 'DRIFT ON (J)' : 'DRIFT OFF (J)';
  button.setAttribute('aria-pressed',String(enabled));
}
function startDrift(course=0) {
  if(!allowLightworksTravel())return false;
  if(creativeTrialOffer){showPrompt('Timed drift uses your own car, not a Creative test drive.',2);return false;}
  document.body.classList.remove('menu-open');
  toggleInventory(false);
  const car=vehicles.car;
  driftRun.start(course,car);
  startExp('car');
  state.orbitYaw=car.yaw;
  setDrift(true);showPrompt('DRIFT CIRCUIT · FOLLOW THE GOLD CHECKPOINTS',3);
}
const _sd=document.getElementById('start-drift');if(_sd)_sd.onclick=()=>startDrift(0);
raceCourses.forEach((_,i)=>{const el=document.getElementById('extra-'+i);if(el)el.onclick=()=>startDrift(i);});
if(document.getElementById('extra-2'))document.getElementById('extra-2').onclick=()=>teleportLandmark('court');
if(document.getElementById('extra-3'))document.getElementById('extra-3').onclick=()=>teleportLandmark('pagoda');
if(document.getElementById('hotel-stop'))document.getElementById('hotel-stop').onclick=()=>teleportLandmark('hotels');
if(document.getElementById('bridge-stop'))document.getElementById('bridge-stop').onclick=()=>teleportLandmark('bridge');
let gear=0;
if(document.getElementById('extra-4'))document.getElementById('extra-4').onclick=e=>{
  gear=(gear+1)%3;e.target.textContent='GEAR: '+['MINING','CRYSTAL SWORD','ARC WAND'][gear];
};
if(document.getElementById('warp-reef'))document.getElementById('warp-reef').onclick=()=>teleportLandmark('reef');
if(document.getElementById('warp-drift'))document.getElementById('warp-drift').onclick=()=>startDrift();
document.getElementById('drift-mode').onclick=()=>setDrift(!vehicles.car.drift);
function recoverBrCar(car,map,sample){
  const last=brCarSafe?.map===map.id?brCarSafe:null,spawn=car.spawn;
  const tries=[last,spawn&&{x:spawn.x,y:spawn.y,z:spawn.z,yaw:car.spawnYaw}];
  if(Number.isFinite(car.pos.x)&&Number.isFinite(car.pos.z)){
    const [x,z]=map.eastDistrict?clampBrArea(map,car.pos.x,car.pos.z,3):[
      Math.max(3-map.halfX,Math.min(map.halfX-3,car.pos.x)),Math.max(3-map.halfZ,Math.min(map.halfZ-3,car.pos.z))
    ];
    const y=Math.max(car.pos.y||0,(map.borderY??18)+3,(map.waterY??0)+3);
    for(const r of [0,2,4,8,12]){
      for(const [x2,z2] of r?[[x+r,z],[x-r,z],[x,z+r],[x,z-r],[x+r,z+r],[x+r,z-r],[x-r,z+r],[x-r,z-r]]:[[x,z]])
        tries.push({x:x2,z:z2,y,yaw:car.yaw});
    }
  }
  for(const pose of tries){
    if(!pose)continue;
    const s=sample(pose.x,pose.z,pose.y);
    if(!s||boxCollidesWorld(pose.x,s.height+.37,pose.z,1.05,1.35))continue;
    car.pos.set(pose.x,s.height+.02,pose.z);
    car.yaw=car.travelYaw=Number.isFinite(pose.yaw)?pose.yaw:0;
    car.speed=car.steer=0;
    brCarSafe={map:map.id,x:pose.x,y:car.pos.y,z:pose.z,yaw:car.yaw};
    showPrompt('Car returned to solid ground',1.3);
    return true;
  }
  return false;
}
const creativeRecoverButton=document.getElementById('creative-recover-car');
const creativeRecoverPause=document.getElementById('qp-recover-car');
const creativeRecoverCue=document.getElementById('creative-recovery-cue');
const creativeRecoverMessage=document.getElementById('creative-recovery-message');
const creativeRecoverDetail=document.getElementById('creative-recovery-detail');
const creativeRecoverStatus=document.getElementById('creative-recovery-status');
const creativeStuckCue=createCreativeStuckCue();
let monitoringCreativeStuck=false;
const creativeCarBreadcrumbs=[];
let creativeRecoveryMap,creativeRecoveryEntry=null,creativeSampleAt=0,creativeWetSince=-1,creativeRecoverAt=0;
const creativeCarPose=c=>({x:c.pos.x,y:c.pos.y,z:c.pos.z,yaw:c.yaw});
const recoveryCueDetail={water:'Car in water',stuck:'Car stuck',exit:'No safe place to exit'};
function showCreativeRecoveryCue(reason=''){
  if(creativeRecoverCue.dataset.reason===reason)return;
  creativeRecoverCue.dataset.reason=reason;
  creativeRecoverCue.hidden=!reason;
  creativeRecoverButton.hidden=!reason;
  const action=IS_MOBILE?'Tap Recover car':'Press R to recover';
  creativeRecoverMessage.textContent=reason?action:'';
  creativeRecoverDetail.textContent=reason?recoveryCueDetail[reason]:'';
  creativeRecoverStatus.textContent=reason?recoveryCueDetail[reason]+'. '+action+'.':'';
}
function clearCreativeRecoveryCue(){
  monitoringCreativeStuck=false;creativeStuckCue.reset();creativeWetSince=-1;showCreativeRecoveryCue();
}
const canRecoverCreativeCar=()=>state.mode==='car'&&canTestDriveCars()&&
  !vehicles.car.brVisual&&currentPersonalCarAllowed();
function creativeTerrainCovers(x,z){
  if(!activeCustomMap)return true;
  if(activeCustomMap.creativeApron)return creativePackedSupport(x,z);
  return importedChunks.has(Math.floor(x/CHUNK)+','+Math.floor(z/CHUNK));
}
const creativeRecoveryWorld={
  contains(x,z){
    const bounds=activePlayBounds();
    if(bounds!==LEGACY_PLAY_BOUNDS&&!insidePlayBounds(bounds,x,z,1.1))return false;
    if(activeCustomMap){
      if(!activeCustomMap.creativeApron&&(Math.abs(x)>=activeCustomMap.halfX-1||Math.abs(z)>=activeCustomMap.halfZ-1))return false;
      return creativeTerrainCovers(x,z);
    }
    // The Overworld can sample actual procedural/saved blocks before their mesh streams in.
    return Number.isFinite(x)&&Number.isFinite(z);
  },
  dryFloor(x,z,ref){
    if(!this.contains(x,z))return null;
    const sea=activeCustomMap?.waterY??WATER_Y;
    const y=getFloorUnder(x,z,ref),gx=Math.floor(x),gz=Math.floor(z);
    return y>=sea+.5&&isSolid(gx,y-1,gz)&&getBlock(gx,y,gz)!==B.WATER?y:null;
  },
  wetAt(x,y,z){
    const sea=activeCustomMap?.waterY??WATER_Y;
    if(sea<=0||y>sea+.76)return false;
    const gx=Math.floor(x),gz=Math.floor(z);
    return getBlock(gx,sea,gz)===B.WATER||getBlock(gx,Math.floor(y),gz)===B.WATER;
  },
  occupied(x,y,z,w,d){
    if(boxCollidesWorld(x,y,z,w,1.50,d))return true;
    const close=(p,r)=>p&&Math.abs(p.y-y)<2.2&&Math.abs(p.x-x)<w+r&&Math.abs(p.z-z)<d+r;
    if(vehicleList.some(v=>v!==vehicles.car&&v.mesh.visible&&close(v.pos,1.8)))return true;
    return !!creativeSandbox?.bots.some(b=>b.alive&&close(b.pos,.65))||
      mobSys.mobs.some(m=>m.alive&&close(m.pos,.65));
  }
};
function resetCreativeRecovery(entry=null){
  creativeRecoveryMap=activeCustomMap;creativeRecoveryEntry=entry;
  creativeCarBreadcrumbs.length=0;creativeSampleAt=0;creativeRecoverAt=0;
  clearCreativeRecoveryCue();
}
function sampleCreativeRecoveryCar(now=performance.now(),dryStuck=false){
  if(now<creativeSampleAt)return;
  if(creativeRecoveryMap!==activeCustomMap)resetCreativeRecovery();
  creativeSampleAt=now+180;
  const car=vehicles.car,p=creativeCarPose(car),len=car.spec?.targetLen;
  const wet=creativeCarWet(p,len,creativeRecoveryWorld)&&Math.abs(car.speed)<5;
  if(wet&&creativeWetSince!==-2)creativeWetSince=creativeWetSince<0?now:creativeWetSince;
  else if(creativeWetSince!==-2)creativeWetSince=-1;
  const pose=!phantomPhase.busy&&creativeDryPose(p,len,creativeRecoveryWorld);
  if(pose){
    creativeWetSince=-1;
    const previous=creativeCarBreadcrumbs[0];
    if(!previous||Math.hypot(previous.x-pose.x,previous.z-pose.z)>=3)creativeCarBreadcrumbs.unshift(pose);
    if(creativeCarBreadcrumbs.length>5)creativeCarBreadcrumbs.length=5;
  }
  const reason=creativeWetSince===-2?'exit':creativeWetSince>=0&&now-creativeWetSince>=340?'water':dryStuck?'stuck':'';
  showCreativeRecoveryCue(reason);
}
function recoverCreativeCar(){
  if(!canRecoverCreativeCar()||blocked()||state.invOpen||
     document.getElementById('travel-map').open||fieldLife.paused()||survivalWorld.paused())return false;
  const now=performance.now(),car=vehicles.car;
  if(now<creativeRecoverAt)return false;
  if(creativeRecoveryMap!==activeCustomMap)resetCreativeRecovery();
  creativeRecoverAt=now+1250;
  const spawn=car.spawn&&{x:car.spawn.x,y:car.spawn.y,z:car.spawn.z,yaw:car.spawnYaw};
  const entry=creativeRecoveryEntry??{x:state.homeX,y:state.homeY,z:state.homeZ,yaw:0};
  const pose=findCreativeRecoveryPose({
    recent:creativeCarBreadcrumbs,spawn,here:creativeCarPose(car),entry,length:car.spec?.targetLen,
    minShift:creativeRecoverCue.dataset.reason==='stuck'?1.25:0,
    world:creativeRecoveryWorld,parking:p=>sandboxParking(p.x,p.z,p.yaw,'car')
  });
  if(!pose){showPrompt('No clear dry spot nearby. Try another shore or choose a new car from Vehicles.',3);return false;}
  phantomPhase.interrupt();
  releaseControls();
  car.pos.set(pose.x,pose.y,pose.z);
  Object.assign(car,{yaw:pose.yaw,travelYaw:pose.yaw,speed:0,steer:0,drift:false,boosting:false,braking:false});
  car.mesh.rotation.y=pose.yaw;
  car.body.rotation.x=car.body.rotation.z=0;
  car.nitroFlames.visible=false;car.nitroLight.intensity=0;car.brakeMat.opacity=.22;
  state.orbitYaw=pose.yaw;state.orbitPitch=.24;state.bumpCd=0;
  lastCenterCX=lastCenterCZ=Infinity;
  document.body.classList.remove('nitro-active');
  clearCreativeRecoveryCue();
  updatePhantomHud(phantomDrive());
  updateCamera(1);
  showPrompt('Car recovered to dry ground',2);
  return true;
}
creativeRecoverButton.addEventListener('pointerdown',event=>event.stopPropagation());
creativeRecoverButton.addEventListener('click',event=>{event.stopPropagation();recoverCreativeCar();});
const tankRecoveryPauseMenu=document.getElementById('quick-pause-modal');
const tankRecoveryControls=createTankRecoveryControls({
  cue:document.getElementById('tank-recovery-cue'),
  detail:document.getElementById('tank-recovery-detail'),
  hint:document.getElementById('tank-recovery-hint'),
  button:document.getElementById('tank-recover'),
  pauseButton:document.getElementById('qp-recover-tank'),
  status:document.getElementById('tank-recovery-status'),
  pauseMenu:tankRecoveryPauseMenu
},{
  mobile:IS_MOBILE,
  reason:()=>{
    if(!state.started||state.loading||state.mode!=='tank'||state.invOpen||!activeTank||activeTank.destroyed||
      !(brMatch?.active?brMatch.phase==='combat':creativeSandbox?.active)||
      document.getElementById('travel-map').open||fieldLife.paused()||survivalWorld.paused()||
      (!tankRecoveryPauseMenu.classList.contains('open')&&blocked()))return '';
    return tankRecoveryCue();
  },
  recover:()=>!blocked()&&recoverActiveTank()
});
const phaseButton=document.getElementById('car-phase');
const phaseText=phaseButton.querySelector('.phase-state');
const phantomWorld={
  contains(x,z){
    return insidePlayBounds(activePlayBounds(),x,z,1.1)&&creativeTerrainCovers(x,z);
  },
  overlaps:pos=>boxCollidesWorld(pos.x,pos.y+.35,pos.z,1.05,1.35),
  floor(x,z,reference){
    const gx=Math.floor(x),gz=Math.floor(z),base=Math.floor(reference-.06);
    const wet=(activeCustomMap?.waterY??WATER_Y)+.5;
    const upper=base+2;
    // Step onto an ordinary one-block curb, but never climb the face of a wall.
    if(upper>=wet&&upper-reference<=1.10&&isSolid(gx,base+1,gz)&&
       !boxCollidesWorld(x,upper+.35,z,1.05,1.35))return upper+.02;
    for(let y=base;y>=base-1;y--)if(y+1>=wet&&isSolid(gx,y,gz))return y+1+.02;
    return null;
  }
};
function phantomDrive(){
  return phantomMayPhase({id:vehicles.car.spec?.id,driving:state.mode==='car',creative:state.gameMode==='creative'&&(!creativeTrialOffer||liveCreativeTrial()),
    otherMode:ruralWorld||brMatch?.active||racingCtrl?.active||raceLaunching||carArena?.active||arenaLaunching||
      challenges.active||driftRun.active});
}
function updatePhantomHud(available){
  if(phaseButton.hidden===available)phaseButton.hidden=!available;
  if(!available)return;
  const {mode,seconds}=phantomPhase.state,disabled=String(mode!=='ready');
  if(phaseButton.dataset.phase!==mode)phaseButton.dataset.phase=mode;
  if(phaseButton.getAttribute('aria-disabled')!==disabled)phaseButton.setAttribute('aria-disabled',disabled);
  const number=Math.ceil(seconds*10)/10;
  const copy=mode==='returning'?'BACKING OUT':mode==='ready'?'READY':number.toFixed(1)+' s';
  if(phaseText.textContent!==copy)phaseText.textContent=copy;
  const fill=mode==='ready'||mode==='returning'?1:mode==='active'?number/PHANTOM_PHASE.duration:1-number/PHANTOM_PHASE.cooldown;
  const meter=Math.max(0,Math.min(1,fill)).toFixed(3);
  if(phaseButton.style.getPropertyValue('--phase-meter')!==meter)phaseButton.style.setProperty('--phase-meter',meter);
}
function activatePhantomPhase(){
  if(!state.started||state.loading||state.invOpen||blocked()||document.getElementById('travel-map').open||
     fieldLife.paused()||survivalWorld.paused()||!phantomDrive()||!(creativeTrialOffer?liveCreativeTrial():visibleFleetCar(vehicles.car.spec)))return false;
  if(!phantomPhase.start(vehicles.car.pos,phantomWorld))return false;
  audio.init();audio.playNoteBlock?.(12);
  updatePhantomHud(true);
  return true;
}
function requestVehicleExit(){
  if(state.mode==='tank'&&activeTank&&!activeTank.destroyed){
    const p=heavyTankDrive.exit(activeTank);
    if(p){enterMode('foot',null,p);return;}
    showPrompt(tankRecoveryCue()?'No clear place to exit. Try Recover tank.':'No clear place to exit. Turn toward open ground.',2);
    return;
  }
  if(!phantomDrive()){enterMode('foot');return;}
  const {pos,yaw}=vehicles.car;
  if(!phantomPhase.stop(pos,phantomWorld)){
    if(canRecoverCreativeCar()){creativeWetSince=-2;showCreativeRecoveryCue('exit');}
    showPrompt('Phantom is backing out. Recover the car if it stays stuck.',2.5);return;
  }
  for(const angle of [yaw+Math.PI/2,yaw-Math.PI/2,yaw+Math.PI,yaw]){
    const x=pos.x+2.85*Math.sin(angle),z=pos.z+2.85*Math.cos(angle);
    if(!phantomWorld.contains(x,z))continue;
    const y=phantomWorld.floor(x,z,pos.y);
    if(y!=null&&!boxCollidesWorld(x,y+.04,z,.30,1.75)){
      enterMode('foot',null,{x,y:y+.05,z});return;
    }
  }
  if(canRecoverCreativeCar()){
    creativeWetSince=-2;showCreativeRecoveryCue('exit');
    showPrompt('No safe place to exit. Use Recover car.',2.5);
  }else showPrompt('Move to a clear spot to exit the Phantom.',2);
}

function updateCar(dt) {
  const arena=carArena?.active;
  if(racingCtrl?.locked||(arena&&carArena.locked))return 0;
  if(!racingCtrl?.active&&!brMatch?.active&&!arena)roadCombat.beforeMove();
  const c = vehicles.car;
  const race=racingCtrl?.active;
  const phaseDrive=c.spec?.id==='phantom'&&phantomDrive();
  const activeCreativePhase=phaseDrive&&phantomPhase.busy;
  if(!phaseDrive&&phantomPhase.busy)phantomPhase.interrupt();
  const backingOut=phaseDrive&&phantomPhase.state.mode==='returning';
  if(backingOut)c.speed=c.steer=0;
  const cs=(race?racingCtrl.driveSpec:arena?carArena.driveSpec:null)||c.spec||CAR_FLEET[0];
  const arenaMomentum=arena?carArena.momentumScale:1;
  const power=race?racingCtrl.signaturePower:null;
  const brMap=brMatch?.active?activeCustomMap:null;
  const brSupport=brMap?(x,z,y)=>brCarSupport(brMap,x,z,y,brPackedFloor):null;
  if(brSupport){
    const current=brSupport(c.pos.x,c.pos.z,c.pos.y);
    const sameMap=brCarSafe?.map===brMap.id;
    const trapped=current&&sameMap&&c.pos.y<brCarSafe.y-2.8&&boxCollidesWorld(c.pos.x,c.pos.y+.35,c.pos.z,1.05,1.35);
    if(!current||trapped){
      if(!recoverBrCar(c,brMap,brSupport)){c.speed=0;return 0;}
    }else if(current.samples>=6&&Math.abs(c.pos.y-current.height)<.7&&!boxCollidesWorld(c.pos.x,current.height+.37,c.pos.z,1.05,1.35)){
      brCarSafe={map:brMap.id,x:c.pos.x,y:current.height+.02,z:c.pos.z,yaw:c.yaw};
    }
  }else if(!race&&!arena&&!(phaseDrive&&phantomPhase.busy))clearVehicleOverlap(c.pos,c.pos.y+.35,1.05,1.35);
  const stickX=(race||arena)?Math.sign(touchState.joyX)*Math.max(0,(Math.abs(touchState.joyX)-.075)/.925):touchState.joyX;
  const stickY=(race||arena)?Math.max(-1,Math.min(1,touchState.joyY*1.24)):touchState.joyY;
  const accel=Math.max(-1,Math.min(1,(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-stickY));
  const steerIn=(keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0)-stickX;
  const handbrake = keys.Space || touchState.handbrake;
  const stop = backingOut || keys.KeyX || touchState.brake || (!race && touchState.handbrake && Math.abs(steerIn)<.15);
  const raceSlide=race&&raceSlideIntent(c.speed,steerIn,handbrake,c.drift,stop,c.raceSlide);
  c.raceSlide=Boolean(raceSlide);
  const requested = !arena&&!backingOut&&Boolean(keys.ShiftLeft || keys.ShiftRight || touchState.nitro);
  c.nitro ??= cs.nitroCap;
  if(!requested)c.emptyTank=false;
  const boosting = Boolean(requested && !power && !c.emptyTank && !stop && !handbrake && accel >= 0 && c.speed > 1.5);
  c.nitro=Math.max(0,Math.min(cs.nitroCap,c.nitro+(boosting?-cs.nitroBurn:requested&&!power?0:.18+(power?.reserve??0))*dt));
  if(c.nitro===0)c.emptyTank=true;
  if(stop)c.speed*=Math.exp(-9*(power?.brake??1)*dt);
  else {
    const braking=race&&accel*c.speed<0;
    const throttle=race&&handbrake&&!raceSlide?Math.min(accel,0):accel;
    const burst=power&&accel>0&&!handbrake?(power.accel??0)+((c.roadPitch??0)<-.015?(power.downhill??0):0):0;
    const forwardMomentum=throttle>0&&c.speed>=0&&!handbrake?arenaMomentum:1;
    c.speed+=((boosting?cs.nitroBoost:throttle*cs.accel*forwardMomentum*(braking?2.3*(power?.brake??1):1))+burst)*dt;
    const drag=race?raceCoastDrag(handbrake,raceSlide,boosting)*(raceSlide?(power?.slideDrag??1):Math.abs(accel)<.15?(power?.coast??1):1):boosting?.72:handbrake?1.55:.95;
    c.speed*=Math.exp(-drag*dt);
  }
  if(stop && Math.abs(c.speed)<.25)c.speed=0;
  c.speed=Math.max(arena?-9:-16,Math.min(cs.topSpeed*(arena?carArena.gripLimit*arenaMomentum:racingCtrl?.speedLimit||1),c.speed));
  c.travelYaw ??= c.yaw;

  c.steer += (Math.max(-1,Math.min(1,steerIn)) * (0.49-0.13*Math.min(1,Math.abs(c.speed)/40)) - c.steer) * (1 - Math.exp(-12 * dt));
  if (Math.abs(c.speed) > 0.2) c.yaw += c.steer * Math.min(1, Math.abs(c.speed) / 7) * Math.sign(c.speed) * cs.steerRate * (power?.turn??1) * dt;

  // Let the chassis turn ahead of its travel direction. Countersteering
  // closes this angle, while braking or low speed restores normal grip.
  const grip=race?racingCtrl.grip*(state.raining&&!racingCtrl.isVolcanic ? .72 : 1)*((power?.grip??1)+(c.speed>=31?(power?.highGrip??0):0)):1;
  const sliding = race?raceSlide:(handbrake || c.drift) && c.speed > 6 && !stop;
  if(race)steerRaceCar(c,sliding,handbrake,grip,dt);
  else if (sliding) {
    c.yaw += c.steer * (handbrake?2.7:1.65) * dt;
    const gap = Math.atan2(Math.sin(c.yaw-c.travelYaw),Math.cos(c.yaw-c.travelYaw));
    c.travelYaw = c.yaw - Math.max(-0.98,Math.min(0.98,gap*Math.exp(-1.65*driftRun.grip*grip*dt)));
  } else {
    const gap=Math.atan2(Math.sin(c.yaw-c.travelYaw),Math.cos(c.yaw-c.travelYaw));
    c.travelYaw=c.yaw-gap*Math.exp(-12*grip*dt);
  }
  const dx = -Math.sin(c.travelYaw) * c.speed * dt;
  const dz = -Math.cos(c.travelYaw) * c.speed * dt;
  const phased=phaseDrive?phantomPhase.step(c.pos,dx,dz,dt,phantomWorld):null;
  let hitWall=false,hitBoundary=false;

  if (racingCtrl?.active) {
    racingCtrl.applyTrackPhysics(c, dt, dx, dz, boosting);
  } else if(arena){
    carArena.movePlayer(dx,dz);
  } else if(phased?.handled){
    if(phased.returning){c.speed=0;c.steer=0;}
    else if(phased.blocked)c.speed*=.62;
  } else {
    // 4-corner step-up sampling so 1-block road curbs & railway beds never trap cars!
    const stepFloor = (px, pz, curY) => {
      let best = -999;
      for (const ox of [-1.05, 0, 1.05]) {
        for (const oz of [-1.05, 0, 1.05]) {
          const f = getFloorUnder(px + ox, pz + oz, curY);
          if (f <= curY + 1.45 && f > best) best = f;
        }
      }
      return best > -900 ? best : getFloorUnder(px, pz, curY);
    };

    let wheelFloor=null;
    const reach=(cs.targetLen??4.65)*.5+.15;
    const nx = c.pos.x + dx;
    const floorX=brSupport?brSupport(nx,c.pos.z,c.pos.y)?.height:stepFloor(nx,c.pos.z,c.pos.y);
    if(brSupport&&(floorX==null||!brCarLeadClear(brMap,nx,c.pos.z,c.pos.y,dx,0,reach,brPackedFloor)))hitBoundary=true;
    else if(floorX>=(activeCustomMap?.waterY??WATER_Y)+.5&&floorX<=c.pos.y+1.45&&
      !boxCollidesWorld(nx,Math.max(c.pos.y,floorX)+.35,c.pos.z,1.05,1.35)){
      c.pos.x=nx;wheelFloor=floorX;
    }
    else hitWall=true;

    const nz = c.pos.z + dz;
    const floorZ=brSupport?brSupport(c.pos.x,nz,c.pos.y)?.height:stepFloor(c.pos.x,nz,c.pos.y);
    if(brSupport&&(floorZ==null||!brCarLeadClear(brMap,c.pos.x,nz,c.pos.y,0,dz,reach,brPackedFloor)))hitBoundary=true;
    else if(floorZ>=(activeCustomMap?.waterY??WATER_Y)+.5&&floorZ<=c.pos.y+1.45&&
      !boxCollidesWorld(c.pos.x,Math.max(c.pos.y,floorZ)+.35,nz,1.05,1.35)){
      c.pos.z=nz;wheelFloor=floorZ;
    }
    else hitWall=true;

    if(hitWall||hitBoundary){
      if (hitWall && brMatch?.active && Math.abs(c.speed) > 15 && state.bumpCd <= 0) {
        brMatch.damageVehicleById(c, Math.round(Math.abs(c.speed) * 2.2), (v) => { if (state.mode === 'car' && vehicles.car === v) { enterMode('foot'); return true; } return false; });
      }
      c.travelYaw = c.yaw;
      c.speed *= 0.62;
      if (hitWall && state.bumpCd <= 0 && Math.abs(c.speed) > 4) { audio.playBump(); state.bumpCd = 0.35; }
    }

    driftRun.tick(c,dt,c.drift,hitWall);
    let settled=brSupport?brSupport(c.pos.x,c.pos.z,c.pos.y)?.height:getFloorUnder(c.pos.x,c.pos.z,c.pos.y);
    if(!brMap&&wheelFloor===settled+1&&(activeCreativeApron||creativeOpenTerrain)&&
      state.gameMode==='creative'&&creativeSandbox?.active){
      const step=creativeApronCarStepY(c.pos.y,settled,wheelFloor,
        y=>boxCollidesWorld(c.pos.x,y+.35,c.pos.z,1.05,1.35),
        y=>loadedCreativeApronCarStep(c.pos.x,c.pos.z,y));
      if(step!==null){c.pos.y=Math.max(c.pos.y,step+.02);settled=step;}
    }
    if(settled!=null)c.pos.y+=(settled+.02-c.pos.y)*(1-Math.exp(-18*dt));
    else if(brMap)recoverBrCar(c,brMap,brSupport);
  }

  c.mesh.rotation.y = c.yaw;
  c.body.rotation.z = -c.steer * Math.min(1, Math.abs(c.speed) / 22) * 0.065;
  c.body.rotation.x = handbrake ? -0.04 : accel * 0.028;
  c.wheels.forEach(w => { w.rotation.x -= c.speed * dt * 2.4; });

  c.boosting = boosting;
  c.braking = Boolean(handbrake || stop || accel < -0.1);
  c.nitroFlames.visible = boosting === true;
  if (boosting) {
    c.nitroFlames.scale.set(1, 1, 0.85 + Math.random() * 0.55);
    c.nitroLight.intensity = 6 + Math.random() * 4;
    if (Math.random() < 0.65) {
      const ex = c.pos.x + Math.sin(c.yaw) * 2.45, ez = c.pos.z + Math.cos(c.yaw) * 2.45;
      spawnParticle(ex, c.pos.y + 0.36, ez, Math.sin(c.yaw) * 2.5, 0.8, Math.cos(c.yaw) * 2.5, 0.24, 0.28);
    }
  } else {
    c.nitroLight.intensity = 0;
  }
  c.brakeMat.opacity = c.braking ? 0.95 : 0.22;

  updatePhantomHud(phaseDrive);
  if(!race&&!arena&&!brMap&&canRecoverCreativeCar()){
    const dryStuck=creativeStuckCue.update(c.pos,c.speed,accel,
      stop||handbrake||accel*c.speed<-.15||blocked(),activeCreativePhase||phaseDrive&&phantomPhase.busy,dt);
    sampleCreativeRecoveryCar(performance.now(),dryStuck);
    monitoringCreativeStuck=true;
  }else if(monitoringCreativeStuck||creativeRecoverCue.dataset.reason)clearCreativeRecoveryCue();
  document.body.classList.toggle('nitro-active', boosting);
  document.getElementById('car-nitro')?.classList.toggle('active', boosting);
  document.getElementById('car-handbrake')?.classList.toggle('active', handbrake);
  const nPct = Math.round((c.nitro / Math.max(1, (c.spec || CAR_FLEET[0]).nitroCap)) * 100);
  const nbFill = document.getElementById('nitro-bar-fill'); if (nbFill) nbFill.style.width = `${nPct}%`;
  const btnFill = document.getElementById('nitro-btn-fill'); if (btnFill) btnFill.style.height = `${nPct}%`;

  if(racingCtrl?.active){
    const dial=document.getElementById('race-dial');
    const slip=Math.sin(c.yaw-c.travelYaw),shown=sliding&&Math.abs(slip)>.09;
    const hairpin=shown&&racingCtrl.coachesMarketTurn(c);
    dial.dataset.sliding=String(shown);
    const driftLabel=document.getElementById('race-drift-state');
    driftLabel.hidden=!shown;
    const driftCopy=hairpin?'DRIFT · RELEASE TO GRIP':'DRIFT';
    if(driftLabel.textContent!==driftCopy)driftLabel.textContent=driftCopy;
    if(hairpin&&!racingCtrl.reducedMotion)c.body.rotation.z-=slip*.115;
    dial.style.setProperty('--arc',Math.min(300,Math.abs(c.speed)/cs.topSpeed*300)+'deg');
    const speedEl=document.getElementById('race-speed'),reading=String(Math.round(Math.abs(c.speed)*3.6));
    if(speedEl.textContent!==reading)speedEl.textContent=reading;
    document.getElementById('race-boost').style.width=nPct+'%';
    syncRaceDashboardInstruments(document,{pace:Math.abs(c.speed)/cs.topSpeed*100,nitro:nPct});
    c.body.rotation.x+=(c.roadPitch||0)+Math.max(-.16,Math.min(.16,(c.airVy||0)*.009));
    for(const w of c.wheels)if(w.name.includes('wheel_f'))w.rotation.y=c.steer;
    return Math.abs(c.speed);
  }else if(!arena)driftEffects(c,dt,sliding);
  if(!arena)updateGauge(boosting ? 'NITRO' : sliding ? 'DRIFT' : c.name, Math.min(1, Math.abs(c.speed) / ((c.spec || CAR_FLEET[0]).topSpeed || 54)), `${Math.round(Math.abs(c.speed) * 3.6)} KM/H`, brMatch?.active ? `HP ${c.hp ?? 380}/${c.maxHp ?? 380} · N₂O ${nPct}%` : `N₂O ${nPct}% · ${IS_MOBILE?'HOLD BRAKE':'SPC=BRAKE'}`);
  return Math.abs(c.speed);
}

// Solid 3D Collision Swept-Wing & Fighter Jet Physics!
function updatePlane(dt) {
  const p = vehicles.plane;
  const ps = p.spec || PLANE_FLEET[0];
  clearVehicleOverlap(p.pos,p.pos.y+0.15,2.2,1.8);
  const thrUp = (touchState.powerUp || keys.KeyW || keys.ArrowUp || touchState.joyY < -0.2) ? 1 : 0;
  const thrDn = (touchState.powerDown || keys.KeyS || keys.ArrowDown || touchState.joyY > 0.2) ? 1 : 0;
  const fullStop = keys.KeyX || touchState.brake;
  const pitchUp = (keys.Space || touchState.up) ? 1 : 0;
  const pitchDn = (keys.ShiftLeft || keys.ShiftRight || touchState.down) ? 1 : 0;
  const turnIn = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) - touchState.joyX;

  if (fullStop) { p.throttle = 0; p.speed *= Math.exp(-6.0 * dt); if (p.speed < 0.25) p.speed = 0; }
  else {
    if (thrUp) p.throttle = Math.min(1, p.throttle + 0.85 * dt);
    if (thrDn) p.throttle = Math.max(0, p.throttle - 1.0 * dt);
    const maxCruise = ps.topSpeed * (p.throttle > 0.88 ? ps.afterburner : 1.0);
    p.speed += (p.throttle * maxCruise - p.speed) * (1 - Math.exp(-(thrDn ? 3.5 : ps.accel) * dt));
    if (thrDn && p.throttle < 0.05) { p.speed *= Math.exp(-4.5 * dt); if (p.speed < 0.2) p.speed = 0; }
  }

  const floorY = Math.max((activeCustomMap?.waterY??WATER_Y) + 0.85, getFloorUnder(p.pos.x, p.pos.z, p.pos.y));
  const onGround = p.pos.y <= floorY + 0.28;
  if (onGround) {
    p.roll *= Math.exp(-8 * dt);
    p.yaw += turnIn * (0.85 + 0.55 * Math.min(1, p.speed / 6)) * dt;
    if (pitchUp && p.speed >= 12) p.pitch = Math.min(0.45, p.pitch + 1.2 * dt);
    else p.pitch *= Math.exp(-8 * dt);
  } else {
    const pitchCmd = pitchUp - pitchDn;
    if (pitchCmd !== 0) p.pitch = Math.max(-0.65, Math.min(0.65, p.pitch + pitchCmd * (1.1 + ps.turnRate * 0.25) * dt));
    else p.pitch *= Math.exp(-1.2 * dt);
    if (Math.abs(turnIn) > 0.05) p.roll = Math.max(-0.88, Math.min(0.88, p.roll + turnIn * ps.rollRate * dt));
    else p.roll *= Math.exp(-2.8 * dt);
    p.yaw += (turnIn * ps.turnRate + p.roll * 0.72) * dt;
  }

  const cosP = Math.cos(p.pitch), sinP = Math.sin(p.pitch);
  const lift = Math.min(1, p.speed / 13.0);
  const pushback = onGround && thrDn && !fullStop && p.speed < 0.5 && p.throttle < 0.05;
  const taxiSpeed = pushback ? -3 : p.speed;
  const dx = -Math.sin(p.yaw) * cosP * taxiSpeed * dt;
  const dz = -Math.cos(p.yaw) * cosP * taxiSpeed * dt;
  const dy = (sinP * p.speed - (onGround ? 0 : (1 - lift) * 7.5)) * dt;

  // REAL 3D VOXEL COLLISION FOR PLANE (Cannot fly through skyscrapers, mountains, or trees!)
  let hit = false;
  const nx = p.pos.x + dx;
  if (!boxCollidesWorld(nx, p.pos.y + 0.15, p.pos.z, 2.2, 1.8)) p.pos.x = nx; else hit = true;
  const nz = p.pos.z + dz;
  if (!boxCollidesWorld(p.pos.x, p.pos.y + 0.15, nz, 2.2, 1.8)) p.pos.z = nz; else hit = true;
  const ny = Math.min(FLIGHT_CEILING, p.pos.y + dy);
  if (!boxCollidesWorld(p.pos.x, ny + 0.15, p.pos.z, 2.2, 1.8)) {
    p.pos.y = ny;
  } else {
    if (dy < 0) { if (p.pitch < 0) p.pitch = 0; }
    else hit = true;
  }
  if (p.pos.y < (activeCustomMap?.waterY??WATER_Y) + 0.85) { p.pos.y = (activeCustomMap?.waterY??WATER_Y) + 0.85; if (p.pitch < 0) p.pitch = 0; }

  if (hit) {
    if (!p.touchingObstacle) p.speed *= 0.45;
    if (state.bumpCd <= 0) {
      audio.playBump(); state.bumpCd = 0.4;
      for (let i = 0; i < 10; i++) spawnParticle(p.pos.x, p.pos.y + 1.2, p.pos.z, (Math.random() - 0.5) * 9, 2 + Math.random() * 5, (Math.random() - 0.5) * 9, 0.5, 0.9);
    }
  }

  p.touchingObstacle = hit;
  p.mesh.rotation.order = 'YXZ'; p.mesh.rotation.set(p.pitch, p.yaw, p.roll);
  const clearance = p.pos.y - floorY;
  p.gearExtension = THREE.MathUtils.damp(p.gearExtension, clearance > 3 && p.speed > 14 ? 0 : 1, 3, dt);
  p.gear.visible = p.gearExtension > 0.025;
  p.gear.position.y = 0.87 * (1-p.gearExtension);
  p.surfaces.forEach((flap,i) => { flap.rotation.x = (i ? -1 : 1)*p.roll*0.45 - p.pitch*0.25; });
  // Dynamic glowing jet afterburners scaled by throttle!
  const abScale = p.throttle > 0.05 ? (0.4 + p.throttle * 1.4 + Math.random() * 0.25) : 0.01;
  p.afterburners.forEach(ab => {
    ab.scale.set(0.85 + p.throttle * 0.3, abScale, 0.85 + p.throttle * 0.3);
    ab.material.color.setHex(p.throttle > 0.72 ? 0xff9b38 : 0x4cc6ff);
  });

  if (p.speed > 26 && !onGround && Math.random() < 0.55) {
    const tips = p.wingtips || [new THREE.Vector3(5.7, 1.9, 1.8), new THREE.Vector3(-5.7, 1.9, 1.8)];
    for (const tip of tips) {
      _tmpWing.copy(tip).applyEuler(p.mesh.rotation);
      spawnParticle(p.pos.x + _tmpWing.x, p.pos.y + _tmpWing.y, p.pos.z + _tmpWing.z, 0, 0, 0, 0.7, 0.75);
    }
  }
  updateGauge(p.name || 'THROTTLE', p.throttle, `${Math.round(p.throttle * 100)}%`, IS_MOBILE ? (onGround ? (p.speed>=12?'HOLD CLIMB':'HOLD + FOR TAKEOFF'):'BANK WITH STICK') : onGround ? (p.speed >= 12 ? 'PRESS SPACE TO TAKE OFF!' : 'W=THROTTLE · S=BRAKE / PUSHBACK') : 'SPACE/SHIFT=CLIMB/DIVE · S/X=SLOW');
  return p.speed;
}

// Solid 3D Collision & High-RPM Rotor Helicopter Physics!
function updateHeli(dt) {
  const h = vehicles.heli;
  clearVehicleOverlap(h.pos,h.pos.y+0.35,1.55,2.2);
  const upIn = (keys.Space || touchState.up ? 1 : 0) - (keys.ShiftLeft || keys.ShiftRight || touchState.down ? 1 : 0);
  const fwdIn = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touchState.joyY;
  const yawIn = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) - touchState.joyX;
  const hoverStop = keys.KeyX || touchState.brake;

  h.rotorRpm = Math.min(1.0, h.rotorRpm + dt * 1.2);
  h.yaw += yawIn * 1.85 * dt;

  if (hoverStop) {
    const dmp = Math.exp(-8.0 * dt); h.vx *= dmp; h.vy *= dmp; h.vz *= dmp;
  } else {
    h.vx += (-Math.sin(h.yaw) * fwdIn) * 48.0 * dt;
    h.vz += (-Math.cos(h.yaw) * fwdIn) * 48.0 * dt;
    const hDmp = Math.exp(-1.75 * dt); h.vx *= hDmp; h.vz *= hDmp;
    h.vy += (upIn * 28.0 - h.vy * 2.8) * dt;
  }

  // REAL 3D VOXEL COLLISION FOR HELICOPTER (Axis-separated so you can land on rooftops & never clip walls!)
  let hit = false;
  const nx = h.pos.x + h.vx * dt;
  if (!boxCollidesWorld(nx, h.pos.y + 0.35, h.pos.z, 1.55, 2.2)) h.pos.x = nx; else { h.vx = 0; hit = true; }
  const nz = h.pos.z + h.vz * dt;
  if (!boxCollidesWorld(h.pos.x, h.pos.y + 0.35, nz, 1.55, 2.2)) h.pos.z = nz; else { h.vz = 0; hit = true; }
  const ny = Math.min(FLIGHT_CEILING, h.pos.y + h.vy * dt);
  if (!boxCollidesWorld(h.pos.x, ny + 0.08, h.pos.z, 1.35, 2.35)) {
    h.pos.y = ny;
  } else {
    if (h.vy < 0) h.pos.y = Math.floor(ny) + 1.02;
    h.vy = 0;
  }
  if (h.pos.y < (activeCustomMap?.waterY??WATER_Y) + 0.9) { h.pos.y = (activeCustomMap?.waterY??WATER_Y) + 0.9; h.vy = Math.max(0, h.vy); }
  if (hit && state.bumpCd <= 0) { audio.playBump(); state.bumpCd = 0.35; }

  h.mesh.rotation.y = h.yaw;
  h.body.rotation.x += (-fwdIn * 0.22 - h.body.rotation.x) * (1 - Math.exp(-8 * dt));
  h.body.rotation.z += (-yawIn * 0.14 - h.body.rotation.z) * (1 - Math.exp(-8 * dt));
  // Non-aliasing high-RPM rotor spin + radial blur disc!
  h.mainRotor.rotation.y += (28 + h.rotorRpm * 27) * dt;
  h.tailRotor.rotation.x += 52 * dt;
  h.blurDiscMat.opacity = 0.35 + h.rotorRpm * 0.52;

  const spd = Math.hypot(h.vx, h.vy, h.vz);
  updateGauge('COLLECTIVE', Math.min(1, spd / 28), `${Math.round(spd * 3.5)} KTS`, IS_MOBILE?'HOLD HOVER TO STOP':'SPACE/SHIFT=ALT · X=HOVER STOP');
  return spd;
}

function updateBoat(dt, t) {
  const b = vehicles.boat;
  const sea=activeCustomMap?.waterY??WATER_Y;
  clearVehicleOverlap(b.pos,sea+0.5,1.25,1.5,false);
  const thr = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touchState.joyY;
  const turn = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) - touchState.joyX;
  const stop = keys.KeyX || touchState.brake, boost = (keys.ShiftLeft || keys.ShiftRight || touchState.up) ? 1.45 : 1.0;
  if (stop) { b.speed *= Math.exp(-7 * dt); if (Math.abs(b.speed) < 0.2) b.speed = 0; }
  else { b.speed += thr * 28.0 * boost * dt; b.speed *= Math.exp(-1.4 * dt); }
  b.speed = Math.max(-8, Math.min(28 * boost, b.speed));
  b.yaw += turn * (0.7 + Math.min(1, Math.abs(b.speed) / 8) * 1.1) * dt;
  const nx = b.pos.x - Math.sin(b.yaw) * b.speed * dt, nz = b.pos.z - Math.cos(b.yaw) * b.speed * dt;
  if (!boxCollidesWorld(nx, sea + 0.5, b.pos.z, 1.25, 1.5)) b.pos.x = nx; else b.speed *= 0.4;
  if (!boxCollidesWorld(b.pos.x, sea + 0.5, nz, 1.25, 1.5)) b.pos.z = nz; else b.speed *= 0.4;
  b.pos.y = sea + 0.62 + Math.sin(b.pos.x * 0.42 + t * 1.7) * 0.12;
  b.mesh.rotation.y = b.yaw; b.body.rotation.x = Math.min(0.15, Math.abs(b.speed) * 0.006); b.body.rotation.z = -turn * Math.min(1, Math.abs(b.speed) / 14) * 0.16;
  if (Math.abs(b.speed) > 4 && Math.random() < 0.65) spawnParticle(b.pos.x + Math.sin(b.yaw) * 2.7, sea + 0.8, b.pos.z + Math.cos(b.yaw) * 2.7, (Math.random() - 0.5) * 1.5, 0.5, (Math.random() - 0.5) * 1.5, 0.55, 1.0);
  updateGauge('THROTTLE', Math.min(1, Math.abs(b.speed) / 30), `${Math.round(Math.abs(b.speed) * 3)} KTS`, IS_MOBILE?'PULL BACK TO REVERSE':'S=REVERSE · X=FULL STOP');
  return Math.abs(b.speed);
}

function updateGauge(lbl, frac, valTxt, hintTxt) {
  const set=(id,text)=>{const el=document.getElementById(id);if(el.textContent!==text)el.textContent=text;};
  set('gauge-lbl',lbl);
  document.getElementById('gauge-fill').style.width = `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`;
  set('gauge-val',valTxt);
  set('gauge-hint',hintTxt);
}

/* ============================================================
   11. INPUT HANDLERS & CAMERA
   ============================================================ */
const cmdBar = document.getElementById('cmd-bar'), cmdInput = document.getElementById('cmd-input');
function runSlashCommand(raw) {
  const parts = raw.trim().replace(/^\//, '').toLowerCase().split(/\s+/);
  const cmd = parts[0], arg = parts[1];
  if(ruralWorld&&['time','weather'].includes(cmd)){showPrompt('Survival follows natural cycles',2);return;}
  if (cmd === 'tp' && arg) teleportLandmark(arg);
  else if (cmd === 'time') {
    if (arg === 'day') state.timeOfDay = 0.27;
    else if (arg === 'sunset') state.timeOfDay = 0.48;
    else if (arg === 'night') state.timeOfDay = 0.74;
    else cycleTimeOfDay();
  } else if (cmd === 'weather') {
    const mode=skies.find(s=>s.toLowerCase()===arg);
    if(mode)climate.mode=mode;else toggleRain();
  } else if (cmd === 'fly') {
    if(!allowLightworksTravel())return;
    if (state.gameMode === 'survival') { showPrompt('FLIGHT DISABLED IN SURVIVAL MODE', 1.6); return; }
    state.flyMode = !state.flyMode; document.getElementById('btn-fly').classList.toggle('active', state.flyMode);
  } else if ((cmd === 'gamemode' || cmd === 'gm') && arg) {
    const target = (arg === 's' || arg === 'survival' || arg === '0') ? 'survival' : 'creative';
    setGameMode(target);
    showPrompt(`GAMEMODE: ${target.toUpperCase()}`, 1.6);
  } else if (cmd === 'spawn' && arg) {
    const n = mobSys.spawnAround(arg, 3, 10, 22);
    showPrompt(n > 0 ? `SPAWNED ${n}× ${arg.toUpperCase()}` : 'USE: /spawn <zombie|villager|creeper|skeleton|spider|golem|slime|snowman|fox|hare|beetle>', 2.0);
  } else if (cmd === 'clearmobs') {
    mobSys.clearAll(); showPrompt('ALL MOBS CLEARED', 1.4);
  } else {
    showPrompt('CMDS: /tp <city|midtown|shibuya|futurecity|worldofworlds|mineshaft> · /spawn <zombie|villager|creeper|skeleton|golem> · /time <day|night> · /fly', 3.4);
  }
}
if (cmdInput) {
  cmdInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.code === 'Enter') { runSlashCommand(cmdInput.value); cmdBar.classList.remove('open'); cmdInput.value = ''; }
    else if (e.code === 'Escape') { cmdBar.classList.remove('open'); cmdInput.value = ''; }
  });
}

phaseButton.addEventListener('pointerdown',event=>event.stopPropagation());
phaseButton.addEventListener('click',event=>{event.stopPropagation();activatePhantomPhase();});
for(const type of ['keydown','keyup'])phaseButton.addEventListener(type,event=>{
  if(event.key===' '||event.key==='Enter')event.stopPropagation();
});
document.getElementById('race-shift').addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')e.preventDefault();});
document.getElementById('race-shift').addEventListener('click',()=>{
  if(!blocked()&&!document.getElementById('travel-map').open)racingCtrl?.activateShift(vehicles.car);
});

const desktopCursorStatus=document.getElementById('desktop-cursor-status');
let desktopCursorFree=false,desktopMouseHeld=false,desktopLockPending=0,desktopLockEpoch=0;
const desktopDrivingKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
const desktopTyping=target=>Boolean(target?.closest?.('input,select,textarea,[contenteditable]:not([contenteditable="false"])'));
function desktopPointerMode(){
  if(IS_MOBILE||!state.started||state.loading||carArena?.active||arenaLaunching||racingCtrl?.active||raceLaunching||
    challenges.active||riding||crossing||needs.ended)return false;
  if(brMatch?.active)return brMatch.phase==='combat'&&state.mode==='foot';
  return ['foot','car','plane','boat','heli'].includes(state.mode);
}
function desktopPointerAvailable(event){
  return desktopPointerMode()&&!state.invOpen&&!document.hidden&&!desktopTyping(event?.target)&&
    !desktopTyping(document.activeElement)&&!blocked()&&!fieldLife.paused()&&!survivalWorld.paused()&&
    !document.body.classList.contains('menu-open')&&
    !document.querySelector('dialog[open],#cmd-bar.open,#craft-modal.open,#chest-modal.open,#sandbox-dock.open,#creative-map-modal.open,#tactical-map-modal.open,#train-list-modal.open');
}
function paintDesktopCursor(){
  const locked=document.pointerLockElement===renderer.domElement,usable=desktopPointerMode();
  document.body.classList.toggle('desktop-cursor-free',usable&&desktopCursorFree);
  const copy=!usable?'':desktopCursorFree?'Cursor free · Tap Ctrl or click the game to look':locked?'Tap Ctrl for a free cursor':'';
  if(desktopCursorStatus.textContent!==copy)desktopCursorStatus.textContent=copy;
  desktopCursorStatus.hidden=!copy;
}
function desktopPointerFailed(epoch){
  if(desktopLockPending!==epoch)return;
  desktopLockPending=0;paintDesktopCursor();
}
function requestDesktopCursorLock(event){
  if(!desktopPointerAvailable(event))return;
  const canvas=renderer.domElement,epoch=++desktopLockEpoch;
  desktopCursorFree=true;desktopLockPending=epoch;
  paintDesktopCursor();
  if(!canvas.isConnected||!canvas.requestPointerLock){desktopPointerFailed(epoch);return;}
  try{canvas.requestPointerLock()?.catch(()=>desktopPointerFailed(epoch));}
  catch{desktopPointerFailed(epoch);}
}
function toggleDesktopCursor(){
  if(!desktopPointerAvailable())return;
  releaseControls();
  if(document.pointerLockElement===renderer.domElement){
    desktopLockPending=0;desktopCursorFree=true;paintDesktopCursor();
    document.exitPointerLock?.();
  }else requestDesktopCursorLock();
}
const desktopControlTap=createControlTap({available:e=>!desktopMouseHeld&&desktopPointerAvailable(e),toggle:toggleDesktopCursor});
if(!IS_MOBILE){
  window.addEventListener('keydown',desktopControlTap.keydown,true);
  window.addEventListener('keyup',desktopControlTap.keyup,true);
  window.addEventListener('pointerdown',e=>{
    desktopControlTap.cancel();
    if(e.isTrusted&&e.pointerType==='mouse')desktopMouseHeld=true;
  },true);
  const releaseDesktopMouse=e=>{if(e.pointerType==='mouse'&&!e.buttons)desktopMouseHeld=false;};
  window.addEventListener('pointerup',releaseDesktopMouse,true);
  window.addEventListener('pointercancel',releaseDesktopMouse,true);
  window.addEventListener('blur',()=>{desktopMouseHeld=false;desktopControlTap.reset();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)desktopControlTap.reset();});
  document.addEventListener('pointerlockerror',()=>{if(desktopLockPending)desktopPointerFailed(desktopLockPending);});
}

window.addEventListener('keydown', (e) => {
  if(e.code==='Escape'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&document.getElementById('quick-pause-modal')?.classList.contains('open')){
    e.preventDefault();document.getElementById('qp-resume').click();return;
  }
  if(needs.ended||document.querySelector('.settings-sheet[open],#creative-test-drive-dialog[open]')||((brMatch?.active||racingCtrl?.active||creativeSandbox?.active)&&blocked()))return;
  const k = mappedCode(e.code,state.gameMode);
  if(!IS_MOBILE&&(e.altKey||e.metaKey||e.ctrlKey&&!isControlCode(e.code))){
    // Keep native Ctrl/Meta browser commands native; directional Ctrl+keys may still sprint,
    // but we never prevent the default of a browser shortcut.
    if(e.ctrlKey&&!e.altKey&&!e.metaKey&&desktopDrivingKeys.has(k)&&!desktopCursorFree&&desktopPointerAvailable(e))keys[k]=true;
    return;
  }
  if(!IS_MOBILE&&desktopCursorFree&&desktopPointerMode()&&k!=='Escape')return;
  if(carArena?.active){
    if(!state.started||state.loading||e.repeat||carArena.ended||document.hidden||e.target.closest?.('input,select,textarea,a'))return;
    if(k==='Escape'){e.preventDefault();carArena.paused?resumeCarArena():pauseCarArena();return;}
    if(carArena.paused||competitionBlocked())return;
    if(k==='KeyM'){toggleMute();return;}
    if(carArena.locked)return;
    if(e.code==='KeyF'){e.preventDefault();audio.init();carArena.setFireHeld(true,'keyboard');return;}
    if(k==='KeyV'){state.camFirstPerson=!state.camFirstPerson;updateModeUI();return;}
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyX'].includes(k)&&
      !(k==='Space'&&e.target.closest?.('button'))){e.preventDefault();keys[k]=true;}
    return;
  }
  if(document.getElementById('travel-map').open||fieldLife.paused()||survivalWorld.paused()||!state.started||e.repeat)return;
  const workshop=document.querySelector('#craft-modal.open,#chest-modal.open');
  if(!workshop&&ruralWorld&&k==='KeyR'&&nearestGrave&&graveDistance(nearestGrave)<=3){graveAction.click();return;}
  if(workshop){if(k==='Escape'){e.preventDefault();workshop.classList.remove('open');}return;}
  if(sandboxSession&&state.invOpen&&k==='Escape'){e.preventDefault();toggleInventory(false);return;}
  if(brMatch?.active||racingCtrl?.active||creativeSandbox?.active){
    if(k==='Escape'){document.getElementById('btn-quick-pause').click();return;}
    if(creativeSandbox?.active && e.code === 'Tab'){ e.preventDefault(); creativeSandbox.toggleDock(); return; }
    if(['Slash','KeyI','KeyK','KeyU','KeyY','KeyZ','KeyB','KeyH','Backspace'].includes(k))return;
  }
  if(savedWorldPlaying()&&!e.target.closest?.('input,select,textarea,a,button')&&!document.querySelector('dialog[open],#cmd-bar.open')){
    if(k==='KeyI'){e.preventDefault();toggleInventory();return;}
    if(k==='KeyJ'&&ruralWorld&&!state.invOpen){e.preventDefault();document.getElementById('journal-open').click();return;}
    if(k==='Backspace'&&!ruralWorld&&canEditWorld()){e.preventDefault();void undoLastBlock(e.shiftKey);return;}
    if(/^Digit[1-9]$/.test(k)&&!state.invOpen){e.preventDefault();selectHotbar(Number(k.at(-1))-1);return;}
  }
  if (k === 'Slash' && !state.invOpen) {
    e.preventDefault(); releaseControls(); if (document.pointerLockElement) document.exitPointerLock();
    cmdBar.classList.add('open'); cmdInput.focus(); return;
  }
  if (cmdBar.classList.contains('open')) return;
  if (k === 'KeyN' && !state.invOpen) {
    e.preventDefault();
    if (brMatch?.active || racingCtrl?.active || creativeSandbox?.active) wuwaMinimap?.toggleFullMap();
    return;
  }
  if (brMatch?.active && brMatch.phase === 'plane' && (k === 'Space' || k === 'KeyF' || k === 'KeyE' || k === 'Enter')) {
    e.preventDefault(); brMatch.ejectFromPlane(false); return;
  }
  if (brMatch?.active && brMatch.phase === 'skydive' && (k === 'Space' || k === 'KeyE' || k === 'KeyF')) {
    e.preventDefault(); brMatch.deployChuteNow(); return;
  }
  if (brMatch?.active && state.mode === 'foot') {
    if (k === 'Digit1') { brMatch.selectSlot('primary1'); return; }
    if (k === 'Digit2') { brMatch.selectSlot('primary2'); return; }
    if (k === 'Digit3') { brMatch.selectSlot('sidearm'); return; }
    if (k === 'Digit4') { brMatch.selectSlot('melee'); return; }
    if (k === 'KeyR') { brMatch.startReload(); return; }
    if (k === 'KeyG') { brMatch.throwActiveGrenade(); return; }
    if (k === 'KeyF') { brMatch.startHeal('first_aid'); return; }
  }
  if (creativeSandbox?.active && state.mode === 'foot' && k.startsWith('Digit') && k.length === 6) {
    const sbWeaps = ['m416', 'akm', 'scar_l', 'vector', 'kar98', 'awp', 's12k', 'rpg', 'katana'];
    const num = parseInt(k[5], 10);
    if (num >= 1 && num <= sbWeaps.length) { creativeSandbox.equipWeapon(sbWeaps[num - 1]); return; }
  }
  if(e.code==='KeyQ'&&state.mode==='car'&&vehicles.car.spec?.id==='phantom'&&phantomDrive()&&
     !e.target.closest?.('input,select,textarea,a')){e.preventDefault();activatePhantomPhase();return;}
  if (racingCtrl?.active && e.code === 'KeyF') { e.preventDefault(); if(!e.repeat)racingCtrl.activateShift(vehicles.car); return; }
  if (racingCtrl?.active && k === 'KeyR') { racingCtrl.resetToCheckpoint(vehicles.car); return; }
  if(k==='KeyR'&&canRecoverCreativeCar()){
    if(!e.repeat&&!e.target.closest?.('input,select,textarea,a')){e.preventDefault();recoverCreativeCar();}
    return;
  }
  if(k==='KeyR'&&tankRecoveryControls.key(e))return;
  if (k === 'Backspace' || k === 'Space' || k.startsWith('Arrow')) e.preventDefault();
  keys[k] = true;
  if (k === 'Space' && state.gameMode==='creative' && state.mode === 'foot' && !brMatch?.active && !racingCtrl?.active&&!lightworksRiding()) {
    const now = performance.now();
    if (now - state.lastSpaceTime < 280) {
      state.flyMode = !state.flyMode;
      document.getElementById('btn-fly')?.classList.toggle('active', state.flyMode);
    }
    state.lastSpaceTime = now;
  }
  if (k === 'KeyW' && state.mode === 'foot' && !e.repeat) {
    const now = performance.now();
    if (now - state.lastWTime < 280) state.sprinting = true;
    state.lastWTime = now;
  }
  if (k === 'KeyC' && state.mode === 'foot' && !e.repeat) { triggerSlide(); }
  if(k==='KeyJ'&&state.mode==='car')setDrift(!vehicles.car.drift);
  if (k === 'KeyT' && !brMatch?.active && !racingCtrl?.active) cycleTimeOfDay();
  if(k==='KeyE'&&!e.repeat&&creativeLightworksFreight&&creativeLightworks?.action())return;
  if(k==='KeyE'&&(creativeTowerLiftTerrain&&creativeTowerLift?.action()||useMetroTrainAction()))return;
  if (k === 'KeyE' && !racingCtrl?.active) { if(!doorAction.hidden){if(!e.repeat)useDoor();return;} if(creativeSandbox?.active&&openLift())return; if(!brMatch?.active&&!creativeSandbox?.active&&(openLift()||state.mode==='foot'&&survivalWorld.interact()||fieldLife.interact()||leaveRail()||boardExpress()||canEditWorld()&&useWorldBlock(authoringHit())))return; if (state.mode === 'foot') { const nv = findNearestVehicle(); if (nv) enterMode(nv.type, nv); } else requestVehicleExit(); }
  if (k === 'KeyV') { state.camFirstPerson = !state.camFirstPerson; updateModeUI(); }
  if (k === 'KeyM') toggleMute();
  if (k === 'KeyG' && state.gameMode==='creative' && !brMatch?.active && !racingCtrl?.active&&!lightworksRiding()) { state.flyMode = !state.flyMode; document.getElementById('btn-fly')?.classList.toggle('active', state.flyMode); }
});
window.addEventListener('keyup', (e) => {
  keys[mappedCode(e.code,state.gameMode)] = false;
  if(e.code==='KeyF')carArena?.setFireHeld(false,'keyboard');
});

function releaseControls() {
  carArena?.setFireHeld(false);
  if(creativeSandbox?.active)creativeSandbox.suspendJetpack();
  if(monitoringCreativeStuck)creativeStuckCue.cancelAttempt();
  brVehicleEntry?.clear();
  for (const k of Object.keys(keys)) keys[k] = false;
  Object.assign(touchState, {joyX:0, joyY:0, lookId:null, powerUp:false, powerDown:false, up:false, down:false, brake:false, jetpack:false, nitro:false, handbrake:false, screenHoldTimer:0, screenDragDist:0, screenDestroying:false, screenMineTick:0});
  releaseJoy();footAim.release();brPressBuffer.clear();
  document.querySelectorAll('.t-btn.down, .v-ctrl.down').forEach(b => b.classList.remove('down'));
  state.holdBtn = -1; state.sprinting = false; state.lastSpaceTime = state.lastWTime = -Infinity;
  dragging = false;clearBrMousePress();
}
window.addEventListener('blur', releaseControls);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(brMatch?.active||carArena?.active||creativeSandbox?.active))releaseControls();});
window.addEventListener('pointercancel', e => { if (e.pointerId === touchState.lookId) { touchState.lookId = null; touchState.screenDestroying = false; touchState.screenHoldTimer = 0; touchState.screenDragDist = 0; } });
let dragging = false, dragDist = 0, lastMX = 0, lastMY = 0;
let brMousePending=false,brMouseFired=false,brMouseTimer=0;
function clearBrMousePress(){
  clearTimeout(brMouseTimer);
  brMousePending=brMouseFired=false;
}
function landBrMousePress(){
  if(!brMousePending||brMouseFired||dragDist>=6||!canBrFire()||state.mode!=='foot')return;
  brMouseFired=true;
  tryBrFirePress();
}
function requestPointerLook(){
  const canvas=renderer.domElement;
  if(IS_MOBILE||document.hidden||riding?.train&&metroRailEnabled()||!canvas.isConnected||!canvas.requestPointerLock)return;
  try{canvas.requestPointerLock()?.catch(()=>{});}catch{}
}
document.addEventListener('pointerlockchange',()=>{
  if(!IS_MOBILE){
    if(document.pointerLockElement===renderer.domElement&&desktopCursorFree){
      desktopLockPending=0;releaseControls();
      if(!desktopPointerAvailable()){
        // The browser may grant a queued request after a menu opens or the player boards.
        document.exitPointerLock?.();paintDesktopCursor();return;
      }
      desktopCursorFree=false;paintDesktopCursor();
      return; // Explicit relock consumes all mouse intent; it is not a shot or build action.
    }
    paintDesktopCursor();
  }
  if(document.pointerLockElement!==renderer.domElement){
    state.holdBtn=-1;
    brPressBuffer.clear();
    return;
  }
  if(!brMousePending||!dragging||!canBrFire()||state.mode!=='foot')return;
  landBrMousePress();
  clearTimeout(brMouseTimer);
  dragging=false;state.holdBtn=dragDist<6?0:-1;
});
renderer.domElement.addEventListener('mousedown', (e) => {
  if(!IS_MOBILE&&desktopCursorFree&&desktopPointerMode()&&!e.sourceCapabilities?.firesTouchEvents){
    if(e.isTrusted&&e.button===0&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&desktopPointerAvailable(e)){
      e.preventDefault();releaseControls();requestDesktopCursorLock(e);
    }
    return;
  }
  if (e.sourceCapabilities?.firesTouchEvents || !state.started || (roadCombat.active && e.button===0)) return; audio.init();
  if (state.invOpen) return;
  if(riding?.train&&metroRailEnabled()){
    // Keep camera drag on board without arming a click, build, ADS or mouse capture.
    if(e.button===0||e.button===2){dragging=true;dragDist=0;lastMX=e.clientX;lastMY=e.clientY;}
    return;
  }
  if (state.mode === 'foot' && e.button === 1) { e.preventDefault(); pickBlockUnderCrosshair(); return; }
  if ((brMatch?.active || creativeSandbox?.active) && state.mode === 'tank' && e.button === 0) {
    state.holdBtn = 0; primaryAction();
  }
  if (state.mode === 'foot' && document.pointerLockElement === renderer.domElement) {
    state.holdBtn = e.button; state.holdTimer = 0.24;
    if (e.button === 0) { if(brMatch?.active)tryBrFirePress();else primaryAction(); }
    else if (e.button === 2) {
      if (brMatch?.active) brMatch.toggleADS();
      else if (creativeSandbox?.active) creativeSandbox.toggleADS();
      else if(canEditWorld())placeBlock({interact:true});
    }
    return;
  }
  dragging = true; dragDist = 0; lastMX = e.clientX; lastMY = e.clientY;
  if(e.button===0&&state.mode==='foot'&&canBrFire()&&!IS_MOBILE){
    clearBrMousePress();brMousePending=true;
    requestPointerLook();
    // In embedded browsers, pointer lock may be denied. A short grace period
    // distinguishes a stationary fire press from dragging to aim in that fallback.
    brMouseTimer=setTimeout(landBrMousePress,55);
  }
});
window.addEventListener('mousemove', (e) => {
  if (!state.started||!IS_MOBILE&&desktopCursorFree&&desktopPointerMode()) return;
  if (document.pointerLockElement === renderer.domElement) { applyLookDelta(e.movementX, e.movementY); return; }
  if (!dragging) return;
  const dx = e.clientX - lastMX, dy = e.clientY - lastMY; dragDist += Math.hypot(dx, dy); lastMX = e.clientX; lastMY = e.clientY;
  applyLookDelta(dx, dy);
});
window.addEventListener('mouseup', (e) => {
  if(riding?.train&&metroRailEnabled()){dragging=false;state.holdBtn=-1;clearBrMousePress();return;}
  if(!IS_MOBILE&&desktopCursorFree&&desktopPointerMode()){dragging=false;state.holdBtn=-1;clearBrMousePress();return;}
  if (dragging && dragDist < 6 && state.started && state.mode === 'foot') {
    if (e.button === 0) {
      if(brMatch?.active){if(!brMouseFired)tryBrFirePress();}else{
        primaryAction();
        requestPointerLook();
      }
    }
    else if (e.button === 2) {
      if (brMatch?.active) brMatch.toggleADS();
      else if (creativeSandbox?.active) creativeSandbox.toggleADS();
      else if(canEditWorld())placeBlock({interact:true});
    }
  }
  dragging = false; clearBrMousePress(); state.holdBtn = -1;
});
renderer.domElement.addEventListener('contextmenu', (e) => {if(IS_MOBILE||!desktopCursorFree||!desktopPointerMode())e.preventDefault();});
renderer.domElement.addEventListener('wheel', (e) => {
  if (!state.started||!IS_MOBILE&&desktopCursorFree&&desktopPointerMode()) return;
  if (state.mode === 'foot') selectHotbar(state.selectedSlot + (e.deltaY > 0 ? 1 : -1));
  else state.orbitDist = Math.max(5.5, Math.min(28, state.orbitDist + e.deltaY * 0.01));
}, { passive: true });

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || !state.started) return;
  e.preventDefault(); // Suppress compatibility mouse events after touch look.
  audio.init();
  if (touchState.lookId === null) {
    touchState.lookId = e.pointerId; touchState.lastLX = e.clientX; touchState.lastLY = e.clientY;
    touchState.screenHoldTimer = 0.42; touchState.screenDragDist = 0; touchState.screenDestroying = false; touchState.screenMineTick = 0;
  }
});
window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && e.pointerId === touchState.lookId) {
    const dx = e.clientX - touchState.lastLX, dy = e.clientY - touchState.lastLY;
    touchState.screenDragDist += Math.hypot(dx, dy);
    applyLookDelta(dx, dy);
    touchState.lastLX = e.clientX; touchState.lastLY = e.clientY;
  }
});
window.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && e.pointerId === touchState.lookId) { touchState.lookId = null; touchState.screenDestroying = false; touchState.screenHoldTimer = 0; touchState.screenDragDist = 0; } });

let trainCamManual = false;
let aimSwayX = 0, aimSwayY = 0;
function applyLookDelta(dx, dy) {
  const s=((brMatch?.scoped||creativeSandbox?.scoped||weaponSys?.scoped)?.0008:.0036)*preferences.camera/100*(brMatch?.active||creativeSandbox?.active?getAimSensitivity()/.35:1);
  if(preferences.invert)dy=-dy;
  if (state.mode === 'foot' && !(riding && riding.train && !state.camFirstPerson)) {
    state.yaw -= dx * s; state.pitch = Math.max(-1.45, Math.min(1.45, state.pitch - dy * s));
    aimSwayX = Math.max(-0.08, Math.min(0.08, aimSwayX - dx * 0.0008));
    aimSwayY = Math.max(-0.08, Math.min(0.08, aimSwayY + dy * 0.0008));
  } else {
    if (riding && riding.train) trainCamManual = true;
    state.orbitYaw -= dx * s; state.orbitPitch = Math.max(0.05, Math.min(1.15, state.orbitPitch + dy * s));
  }
}

const releaseJoy=stick(document.getElementById('touch-joy'),(x,y)=>{
  touchState.joyX=x;touchState.joyY=y;
},()=>preferences.deadZone/100);
function bindHold(id, prop) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if(el.hasPointerCapture(e.pointerId)===false&&e.isTrusted)el.setPointerCapture(e.pointerId); touchState[prop] = true; el.classList.add('down'); });
  const off = () => { touchState[prop] = false; el.classList.remove('down'); };
  el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off); el.addEventListener('pointerleave', off);
}
bindHold('car-nitro','nitro'); bindHold('car-handbrake','handbrake');
bindHold('race-brake','brake');
const raceBrakeButton=document.getElementById('race-brake');
let raceBrakeTap=0;
// Native activation from a keyboard or assistive technology is a short tap;
// a pointer press still uses the ordinary held brake and cancellation path.
raceBrakeButton.addEventListener('click',event=>{
  if(event.detail!==0||event.pointerType||!racingCtrl?.active||racingCtrl.locked||blocked())return;
  touchState.brake=true;
  clearTimeout(raceBrakeTap);
  raceBrakeTap=setTimeout(()=>{
    if(racingCtrl?.active&&!raceBrakeButton.classList.contains('down'))touchState.brake=false;
  },200);
});
for(const type of ['keydown','keyup'])raceBrakeButton.addEventListener(type,event=>{
  if(event.key===' '||event.key==='Enter')event.stopPropagation();
});
document.getElementById('veh-exit').addEventListener('click', () => { if (racingCtrl?.active||carArena?.active||leaveRail()) return; requestVehicleExit(); });
document.getElementById('menu-drift').addEventListener('click', startDrift);
window.addEventListener('blur',()=>{touchState.nitro=touchState.handbrake=false;});
bindHold('power-plus','powerUp'); bindHold('power-minus','powerDown');
bindHold('t-up', 'up'); bindHold('t-down', 'down'); bindHold('t-brake', 'brake'); bindHold('t-jetpack', 'jetpack');
let lastJumpTapMs = 0;
document.getElementById('t-up')?.addEventListener('pointerdown', (e) => {
  if (brMatch?.active) {
    if (brMatch.phase === 'plane') { e.stopPropagation(); brMatch.ejectFromPlane(false); }
    else if (brMatch.phase === 'skydive') { e.stopPropagation(); brMatch.deployChuteNow(); }
    return;
  }
  if (state.mode !== 'foot' || state.gameMode !== 'creative'||lightworksRiding()) return;
  const now = performance.now();
  if (now - lastJumpTapMs < 320) {
    lastJumpTapMs = 0;
    state.flyMode = !state.flyMode;
    document.getElementById('btn-fly')?.classList.toggle('active', state.flyMode);
    if(!creativeSandbox?.active)showPrompt(`CREATIVE FLY: ${state.flyMode ? 'ON' : 'OFF'}`, 1.2);
  } else {
    lastJumpTapMs = now;
  }
});
const doorAction=document.createElement('button'),doorTacticalMap=document.getElementById('tactical-map-modal');
doorAction.id='door-action';doorAction.hidden=true;
function useDoor(){
  if(blocked()||!state.started||state.mode!=='foot'||doorAction.hidden)return;
  const result=roomDetails.physics.toggle({x:state.px,y:state.py,z:state.pz});
  if(typeof result==='string')showPrompt(result,1);
  else if(result)audio.playRedstoneClick?.();
}
doorAction.onpointerdown=e=>e.stopPropagation();
doorAction.onclick=useDoor;document.body.append(doorAction);
const vehicleEntryButton=document.getElementById('br-vehicle-entry');
brVehicleEntry=createBrVehicleEntry({
  button:vehicleEntryButton,label:vehicleEntryButton.querySelector('span'),key:vehicleEntryButton.querySelector('kbd'),
  available:()=>canOfferBrVehicle(brMatch,state)&&!riding&&!blocked()&&!document.body.classList.contains('menu-open')&&
    !document.querySelector('#tactical-map-modal.open,dialog[open]'),
  nearest:findNearestVehicle,
  enter:vehicle=>{releaseControls();enterMode(vehicle.type,vehicle);},
  readKey:()=>IS_MOBILE||!doorAction.hidden?'':keyLabel('KeyE','creative')
});
document.getElementById('t-act').addEventListener('click', () => {
  if(creativeLightworksFreight&&creativeLightworks?.action())return;
  if(creativeTowerLiftTerrain&&creativeTowerLift?.action()||useMetroTrainAction())return;
  if(!doorAction.hidden){useDoor();return;}
  if (brMatch?.active) {
    if (brMatch.phase === 'plane') { brMatch.ejectFromPlane(false); return; }
    if (brMatch.phase === 'skydive') { brMatch.deployChuteNow(); return; }
  }
  if(creativeSandbox?.active&&state.mode==='foot'&&openLift())return;
  if(creativeSandbox?.active||brMatch?.active) { if (state.mode === 'foot') { const nv = findNearestVehicle(); if (nv) enterMode(nv.type, nv); } else requestVehicleExit(); return; }
  if(openLift()||state.mode==='foot'&&survivalWorld.interact()||fieldLife.interact()||leaveRail()||boardExpress()||canEditWorld()&&useWorldBlock(authoringHit()))return;
  if (state.mode === 'foot') { const nv = findNearestVehicle(); if (nv) enterMode(nv.type, nv); } else requestVehicleExit();
});
document.getElementById('t-mine').addEventListener('click',()=>mineBlock());
document.getElementById('t-build').addEventListener('click',()=>placeBlock());

document.getElementById('t-scope')?.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  if (brMatch?.active) brMatch.toggleADS();
  else if (creativeSandbox?.active) creativeSandbox.toggleADS();
  else weaponSys.toggleScope('sniper_awp');
  updateScopeBtnUI();
});
document.getElementById('t-slide')?.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  triggerSlide();
});
document.getElementById('scope-exit-btn')?.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  if (brMatch?.active) brMatch.setScopedUI(false);
  else if (creativeSandbox?.active) creativeSandbox.setScopedUI(false);
  else weaponSys.setScoped(false);
  updateScopeBtnUI();
});
document.getElementById('t-reload')?.addEventListener('pointerdown', (e) => {
  e.stopPropagation(); brMatch?.startReload();
});


const timePresets = [0.27, 0.48, 0.74, 0.04];
let timePresetIndex = 0;
function cycleTimeOfDay() {
  if(ruralWorld){showPrompt("Rest at night to reach dawn",2);return;}
  timePresetIndex = (timePresetIndex + 1) % timePresets.length;
  state.timeOfDay = timePresets[timePresetIndex];
}
function toggleMute() {
  const muted = audio.toggleMute();
  customAudio.muted = muted;
  document.getElementById('btn-mute').innerHTML = `${muted ? 'MUTED' : 'AUDIO'} <span class="key">M</span>`;
}
function resetCurrent() {
  if(!allowLightworksTravel())return false;
  if(state.mode==='tank')return recoverActiveTank();
  if(canRecoverCreativeCar())return recoverCreativeCar();
  if(ruralWorld){
    [state.px,state.py,state.pz]=respawnSpot();
    state.vx=state.vy=state.vz=0;
    return;
  }
  if (state.mode === 'foot') { state.px = state.homeX; state.py = state.homeY; state.pz = state.homeZ; state.vx = state.vy = state.vz = 0; showPrompt('TELEPORTED TO HOME SPAWN', 1.4); }
  else {
    const v = currentVehicle(); v.pos.copy(v.spawn); v.yaw = v.spawnYaw;
    if (v.speed !== undefined) v.speed = 0; if (v.throttle !== undefined) v.throttle = 0;
    if (v.pitch !== undefined) v.pitch = 0; if (v.roll !== undefined) v.roll = 0;
    if (v.vx !== undefined) { v.vx = 0; v.vy = 0; v.vz = 0; }
  }
}

document.getElementById('btn-cam').addEventListener('click', () => { state.camFirstPerson = !state.camFirstPerson; updateModeUI(); });
function toggleRain() {
  if(ruralWorld){showPrompt('Weather follows the local climate',2);return;}
  climate.mode=skies[(skies.indexOf(climate.mode)+1)%skies.length];
  queueAutoSave();
}
let shelterTimer=0,underRoof=false,flash=0;
const realmTint=new THREE.Color();
const sandColor=new THREE.Color(0xb79060);
const cinderHaze=new THREE.Color(0xd7a584);
const cinderWeather=Object.freeze({kind:'Clear',wet:false,particles:false,thunder:false});
function weatherStep(dt,focus){
  const {x,y,z}=focus;
  const curSeason=ruralWorld?season(climate.seconds,survivalData.seasonDays):null;
  const cinder=racingCtrl?.isVolcanic;
  const sky=brMatch?.active?brMatch.sky:null;
  const originalMode=climate.mode;
  if(sky)climate.mode=sky;
  const arena=Boolean(carArena?.active||arenaLaunching);
  const weather=(cinder||arena)?cinderWeather:advanceClimate(climate,worldSeed,dt,x,z,getBiome(x,z),curSeason);
  climate.mode=originalMode;
  advanceEnvFx(envFx,weather,curSeason,dt,Boolean(preferences.reduced));
  skyUniforms.uSnowCover.value=activeRealm?0:envFx.snow;
  skyUniforms.uWetness.value=activeRealm?0:envFx.wetness;
  skyUniforms.uWindTime.value=envFx.windTime;
  skyUniforms.uWindStrength.value=envFx.windStrength;
  waterUniforms.uSnowCover.value=skyUniforms.uSnowCover.value;
  waterUniforms.uWetness.value=skyUniforms.uWetness.value;
  state.raining=weather.wet;
  const label=arena?'CLEAR':cinder?'COASTAL HAZE':climate.mode==='Natural'?'AUTO / '+weather.kind.toUpperCase():weather.kind.toUpperCase();
  const button=document.getElementById('btn-rain');
  if(button.dataset.sky!==label){
    button.dataset.sky=label;button.textContent=label+(ruralWorld?'':' (Y)');
    button.classList.toggle('active',weather.particles);
  }
  shelterTimer-=dt;
  if(shelterTimer<=0){
    shelterTimer=.18;
    underRoof=weather.particles&&getTopGroundY(x,z)>y+2.15;
  }
  rainMesh.visible=weather.particles&&!underRoof;
  if(weather.thunder){audio.thunder(underRoof);if(!preferences.reduced&&!underRoof)flash=.3;}
  flash=cinder||arena?0:Math.max(0,flash-dt);
  return weather;
}
function setHomeSpawn() {
  if(!allowLightworksTravel())return;
  if(ruralWorld){showPrompt('Use a Cedar Bed to set home or a Sleeping Bag for one respawn',2.5);return;}
  const f = state.mode === 'foot' ? new THREE.Vector3(state.px, state.py, state.pz) : currentVehicle().pos;
  state.homeX = f.x; state.homeY = f.y + 0.2; state.homeZ = f.z;
  saveWorldNow(true);
  showPrompt(`HOME SET (${Math.floor(f.x)}, ${Math.floor(f.y)}, ${Math.floor(f.z)})`, 2.0);
}
const travelSpots = {
    helix:[445.5,21.05,140.5], aurora:[481.5,21.05,143.5], archive:[344.5,28.05,142.5], meridian:[375.5,21.05,139.5], orbit:[402.5,21.05,137.5],
    city: [12.5, 21.05, 12.5], midtown: [1263.5, 24.05, 1466.5],
    futurecity: [1326.5, 25.05, 2083.5], shibuya: [-1344.5, 22.05, -1312.5], worldofworlds: [2336.5, 24.05, 544.5],
    tokyo: [12.5, 21.05, 524.5], ecocity: [12.5, 21.05, -499.5],
    riviera: [524.5, 21.05, 524.5], pyramid: [-492.5, 21.05, -424.5],
    runway: [-28, 22, 40], village: [20, 22, -20], mineshaft: [19.5, 19.05, -2.5],
    hotels:[1505.5,21.02,124],bridge:[1405,21.02,144],court:[549.5,21.05,57.5],pagoda:[-474.5,21.05,57.5],reef: [155.5,19.02,39.5], harbor: [86, 18.5, 19.5]
  };

async function teleportLandmark(tag) {
  if(!allowLightworksTravel())return;
  riding=null;
  if(ruralWorld&&tag==='home'){resetCurrent();return;}
  if(!standardEarth&&tag!=='home'){showPrompt('City travel is available in Creative',2);return;}
  if (PACK_DEFS[tag]) { showPrompt(`LOADING ${tag.toUpperCase()}...`, 2.0); if (!await ensureCityPack(tag)) { showPrompt("CITY DOWNLOAD FAILED · SELECT CITY TO RETRY", 3); return; } }
  if(!allowLightworksTravel())return;
  const s = tag === 'home' ? [state.homeX, state.homeY, state.homeZ] : travelSpots[tag]; if (!s) return;
  if (state.mode !== 'foot') enterMode('foot');
  if (['archive','meridian','orbit','helix','aurora'].includes(tag)) {state.yaw=0;state.pitch=tag==='archive'?-.14:.20;}
  else if (tag === 'city' || tag === 'tokyo' || tag === 'ecocity' || tag === 'riviera') { state.yaw = -Math.PI * 0.78; state.pitch = 0.14; }
  else if (tag === 'midtown' || tag === 'futurecity' || tag === 'shibuya' || tag === 'worldofworlds' || tag === 'pyramid') { state.yaw = 0; state.pitch = 0.08; }
  const importedSnap = tag === 'midtown' || tag === 'futurecity' || tag === 'shibuya' || tag === 'worldofworlds';
  state.px = s[0]; state.py = importedSnap ? getFloorUnder(s[0], s[2], 42) + 0.05 : s[1]; state.pz = s[2]; state.vx = state.vy = state.vz = 0;
  toggleInventory(false);
  showPrompt(`WARPED TO ${tag.toUpperCase()}`, 1.6);
}
const harborCells = [18,19,20,21].map(z => [93,17,z]);
const buoy = new THREE.Group();
buoy.add(cyl(0.42,0.66,0.5,16,signal,0,0.3,0),cyl(0.24,0.37,0.52,16,creme,0,0.79,0),
  cyl(0.105,0.22,0.84,12,signal,0,1.44,0),cyl(0.16,0.16,0.19,12,matHeadLt,0,1.94,0));
batchFittings(buoy); buoy.position.set(116,WATER_Y+0.68,20); scene.add(buoy);
const markers = harborCells.map(([x,y,z]) => {
  const marker = new THREE.LineSegments(selBox.geometry,new THREE.LineBasicMaterial({color:0xffad49}));
  marker.position.set(x+0.5,y+0.5,z+0.5); scene.add(marker); return marker;
});
document.getElementById('btn-rain').addEventListener('click', toggleRain);
document.getElementById('btn-inv').addEventListener('click', () => toggleInventory());
document.getElementById('inv-close').addEventListener('click', () => toggleInventory(false));
document.getElementById('btn-home').addEventListener('click', setHomeSpawn);
document.getElementById('btn-undo').addEventListener('click', () => { undoLastBlock(); });
if(!ruralWorld){
  const selection=new THREE.Box3Helper(new THREE.Box3(),0x6dffcd);
  selection.material.depthTest=false;
  selection.material.transparent=true;
  selection.material.opacity=.85;
  selection.renderOrder=900;
  selection.visible=false;
  scene.add(selection);
  installBuilder({
    closeInventory:()=>{toggleInventory(false);releaseControls();},
    target:()=>raycastVoxel(64),
    read:point=>{
      const key=point.join(',');
      return [getBlock(...point),pistonFacings.get(key),redstoneSys.blockMeta.get(key)];
    },
    save:()=>saveWorldNow(true),
    windows:()=>archiveState.windows,
    commit:commitBuild,
    undo:undoLastBlock,
    preview:box=>{
      selection.visible=!!box;
      if(!box)return;
      selection.box.min.fromArray(box.min);
      selection.box.max.fromArray(box.size).add(selection.box.min);
    }
  });
}
document.getElementById('btn-save-now').addEventListener('click', () => saveWorldNow(false));
document.getElementById('btn-clear-save').addEventListener('click', () => {
  if (!window.confirm('Reset all block edits and harbor job progress?')) return;
  clearTimeout(saveDebounce); savePending = false;
  state.harborJob = 'idle';
  archiveState=freshArchive();
  pistonFacings.clear(); redstoneSys.blockMeta.clear();
  redstoneSys.trackedPlates.clear();redstoneSys.activeTimed.clear();redstoneSys.powerMap.clear();
  roomDetails.reset();modifiedBlocks.clear(); repository?.clear(); fuses.clear(); placedTNTs.clear(); editHistory.clear();
  pendingMeshUploads.clear();
  for (const key of workerInFlight) invalidChunkBuilds.add(key);
  if (chunkWorkers.length > 0) postAllWorkers({ type: 'clearEdits' });
  saveWorldNow(true);
  for (const ch of loadedChunks.values()) buildChunkNow(ch.cx, ch.cz);
  toggleInventory(false); showPrompt('WORLD EDITS RESET', 1.8);
});
document.querySelectorAll('[data-tp]').forEach(b => b.addEventListener('click', () => teleportLandmark(b.dataset.tp)));
document.getElementById('btn-time').addEventListener('click', cycleTimeOfDay);
let lastMenuToggleMs = 0;
function toggleAllMenus(e) {
  if (e) e.stopPropagation();
  const now = performance.now();
  if (now - lastMenuToggleMs < 140) return;
  lastMenuToggleMs = now;
  const open = document.body.classList.toggle('menu-open');
  document.getElementById('btn-hud-toggle').setAttribute('aria-expanded', String(open));
  if (open && document.pointerLockElement) document.exitPointerLock();
}
async function enterLandscapeFullscreen() {
  const el = document.documentElement;
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } else {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
  } catch (_) {}
  try {
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape');
    }
  } catch (_) {
    showPrompt('ROTATE DEVICE TO LANDSCAPE FOR BEST VIEW', 2.4);
  }
  setTimeout(onResize, 180);
}
const menuDock = document.getElementById('bottom-bar');
menuDock.querySelectorAll('.menu-tab[data-mpane]').forEach(tab => {
  tab.addEventListener('click', (e) => {
    e.stopPropagation();
    menuDock.querySelectorAll('.menu-tab').forEach(t => t.classList.toggle('active', t === tab));
    menuDock.querySelectorAll('.menu-pane').forEach(p => p.classList.toggle('active', p.id === `mpane-${tab.dataset.mpane}`));
  });
});
document.getElementById('btn-menu-close')?.addEventListener('click', (e) => { e.stopPropagation(); document.body.classList.remove('menu-open'); });
menuDock.addEventListener('click', event => {
  if (event.target.closest('.menu-tab')) return;
  if (event.target.closest('button') && document.body.classList.contains('menu-open')) toggleAllMenus();
});
const hudToggleBtn = document.getElementById('btn-hud-toggle');
hudToggleBtn.addEventListener('pointerup', toggleAllMenus);
hudToggleBtn.addEventListener('click', toggleAllMenus);
const aimSensSlider = document.getElementById('aim-sens-slider');
const aimSensVal = document.getElementById('aim-sens-val');
if (aimSensSlider && aimSensVal) {
  const curS = getAimSensitivity();
  aimSensSlider.value = String(curS);
  aimSensVal.textContent = `${curS.toFixed(2)}×`;
  aimSensSlider.addEventListener('input', (e) => {
    const v = setAimSensitivity(e.target.value);
    aimSensVal.textContent = `${v.toFixed(2)}×`;
  });
}
document.getElementById('btn-top-collapse').addEventListener('click', () => document.body.classList.add('top-collapsed'));
document.getElementById('top-restore').addEventListener('click', () => document.body.classList.remove('top-collapsed'));
document.getElementById('btn-land').addEventListener('click', enterLandscapeFullscreen);
document.getElementById('btn-start-land').addEventListener('click', () => { enterLandscapeFullscreen(); });
document.getElementById('coords-hdr').addEventListener('click', () => {
  const box = document.getElementById('coords-box');
  box.classList.toggle('is-collapsed');
  document.getElementById('coords-chev').textContent = box.classList.contains('is-collapsed') ? '▸' : '▾';
});
document.getElementById('minimap-hdr').addEventListener('click', () => {
  const box = document.getElementById('minimap-box');
  box.classList.toggle('is-collapsed');
  document.getElementById('minimap-chev').textContent = box.classList.contains('is-collapsed') ? '▸' : '▾';
});
document.getElementById('hint-hdr').addEventListener('click', () => {
  const box = document.getElementById('controls-hint');
  box.classList.toggle('is-collapsed');
  document.getElementById('hint-chev').textContent = box.classList.contains('is-collapsed') ? '▸' : '▾';
});
if (IS_MOBILE) {
  document.getElementById('controls-hint').classList.add('is-collapsed');
  document.getElementById('hint-chev').textContent = '▸';

}
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => {releaseControls();setTimeout(onResize,200);});
document.getElementById('btn-mute').addEventListener('click', toggleMute);
document.getElementById('btn-summon').addEventListener('click', summonVehicleNearPlayer);
document.getElementById('btn-tnt').addEventListener('click', detonateAllTNT);
document.getElementById('btn-fly').addEventListener('click', () => {
  if(!allowLightworksTravel())return;
  if (state.gameMode === 'survival') { showPrompt('FLIGHT DISABLED IN SURVIVAL MODE', 1.4); return; }
  state.flyMode = !state.flyMode; document.getElementById('btn-fly').classList.toggle('active', state.flyMode);
});
document.getElementById('btn-gamemode')?.addEventListener('click', () => {
  setGameMode(state.gameMode === 'creative' ? 'survival' : 'creative');
  showPrompt(`SWITCHED TO ${state.gameMode.toUpperCase()} MODE`, 1.8);
});
document.getElementById('btn-respawn').addEventListener('click', resetCurrent);
function applyRenderPreset(idx) {
  renderPreset = ((idx % RENDER_PRESETS.length) + RENDER_PRESETS.length) % RENDER_PRESETS.length;
  localStorage.setItem('ve_render_dist', String(renderPreset));
  const btn = document.getElementById('btn-render-dist');
  if (btn) btn.textContent = `VIEW: ${RENDER_PRESETS[renderPreset].label}`;
  lastRadius = -1;
}
applyRenderPreset(renderPreset);
document.getElementById('btn-render-dist')?.addEventListener('click', () => {
  applyRenderPreset(renderPreset + 1);
  showPrompt(`RENDER DISTANCE: ${RENDER_PRESETS[renderPreset].label}`, 1.6);
});
function syncGraphics(){
  const suitDetail=graphics.level!==0;
  steve.setCyberDetail(suitDetail);
  for(const {explorer} of sleeveSkins)explorer.setDetail(suitDetail);
  const shadow=graphics.shadows;
  renderer.shadowMap.enabled=shadow!=='Off';
  const size=Math.min(renderer.capabilities.maxTextureSize,shadow==='Very fine'?4096:shadow==='Fine'?2048:shRes);
  if(sunLight.shadow.mapSize.x!==size){
    sunLight.shadow.map?.dispose();
    sunLight.shadow.map=null;
    sunLight.shadow.mapSize.set(size,size);
  }
  lastShadowUpdate=-Infinity;
  cloudMesh.count=graphics.clouds==='Off'?0:graphics.clouds==='Sparse'?32:64;
  rainMesh.count=graphics.particles==='Low'?RAIN_COUNT/2:RAIN_COUNT;
  waterUniforms.uWaves.value=graphics.waves==='Still'?0:graphics.waves==='Gentle'?.4:1;
  waterUniforms.uReflection.value=Number(graphics.reflections==='On');
  document.getElementById('btn-qual').textContent='Graphics · '+levels[qualityLevel];
}
syncGraphics();
graphicsPanel(compactDevice,()=>graphics,applyQuality);
function applyQuality(config,force=false) {
  const next=typeof config==='number'?preset(config,compactDevice):config;
  const rebuild=force||['limit','samples','bloom'].some(k=>graphics[k]!==next[k]);
  const refreshFacade=activeCustomMap?.brFacade&&(graphics.level===0)!==(next.level===0);
  graphics=next;
  brMatch?.driverLights.setEnabled(graphics.level!==0);
  if(refreshFacade){
    for(const [key,chunk] of loadedChunks)if(!chunk.lodFar)stalePackChunks.add(key);
    pendingMeshUploads.clear();
    for(const key of workerInFlight)invalidChunkBuilds.add(key);
    lastCenterCX=Infinity;
  }
  qualityLevel=next.level;
  syncGraphics();
  if(!rebuild)return;
  for (const pass of composer?.passes || []) pass.dispose?.();
  composer?.dispose();
  ({ comp: composer, bloom: bloomPass } = createComposer());
}
document.querySelectorAll('#bottom-bar [data-veh]').forEach(btn => btn.addEventListener('click', () => enterMode(btn.dataset.veh)));

let worldLoadCfg = null;
let preparingGate=false;
async function crossRealm(id){
  if(!ruralWorld||!state.started||state.loading||crossing||preparingGate||needs.ended)return false;
  const p=survivalData,old=activeRealm,next=destination(id,worldSeed);
  if(next?(old||!unlocked(p,next)):(!old||id!==null||!p.anchor))return false;
  const here=[state.px,state.py,state.pz,state.yaw,state.pitch];
  if(!old&&!safeGround(here)){
    showPrompt('Stand on solid ground before opening a gate',3);return false;
  }
  const dialog=document.getElementById('survival-journal');
  preparingGate=true;releaseControls();
  const ok=await saveWorldNow(true);
  preparingGate=false;
  if(!ok){showPrompt('Could not save. Travel canceled.',3);return false;}
  if(dialog.open)dialog.close();
  crossing=true;
  const target=next?[...next.entry,0,-.06]:p.anchor;
  const move=at=>{
    [state.px,state.py,state.pz,state.yaw,state.pitch]=at;
    state.vx=state.vy=state.vz=0;lastSafe=null;
  };
  let timeout;
  const recover=()=>{
    clearTimeout(timeout);
    state.loading=false;worldLoadCfg=null;
    activateLayer(old?.id);move(here);
    lastCenterCX=Infinity;state.started=true;crossing=false;
    document.getElementById('intro-overlay').classList.add('hidden');
    showPrompt('Gate unavailable. Returned to your last safe position.',4);
  };
  try{
    activateLayer(id);
    const landing=safeLanding(target,safeGround);
    if(!landing){recover();return false;}
    move([...landing,target[3],target[4]]);
    releaseControls();mobSys.clearAll();
    state.started=false;
    timeout=setTimeout(recover,30000);
    startExp('foot',()=>{
      if(!safeGround(landing)){recover();return;}
      clearTimeout(timeout);
      p.realm=id;p.anchor=next?here:null;
      if(next&&!p.realms.includes(id))p.realms.push(id);
      crossing=false;
      travel.switchMap();
      if(next)travel.track({name:next.landmark,x:next.x,z:next.z-70});
      queueAutoSave();
      showPrompt(next?next.name+' · '+next.tip:'Back in the Overworld',5);
    });
    return true;
  }catch(error){console.warn('Gate travel failed',error);recover();return false;}
}
function startExp(mode, onReady = null, warmRender = null, onReveal = null) {
  if(state.loading){onReveal?.();return;}
  if(ruralWorld)mode='foot';
  if (state.started&&!crossing) {
    const reveal=()=>{
      const intro=document.getElementById('intro-overlay');
      if(onReveal)intro.classList.remove('is-loading');
      intro.classList.add('hidden');onReveal?.();
    };
    if(warmRender||onReveal){
      enterMode(mode);
      activateBehindLoader(onReady,warmRender,reveal,reportBrWarmup);
    }else{
      reveal();enterMode(mode);onReady?.();
    }
    return;
  }
  enterMode(mode);
  const intro = document.getElementById('intro-overlay');
  showLoader(arenaLaunching?'arena':document.body.classList.contains('mode-race')?'racing':document.body.classList.contains('mode-br')?'br':'creative','Building terrain',true);
  state.loading = true;
  const focus = mode === 'foot' ? { x: state.px, z: state.pz } : vehicles[mode].pos;
  const pcx = Math.floor(focus.x / CHUNK), pcz = Math.floor(focus.z / CHUNK);
  const rad = arenaLaunching||ruralWorld ? 5 : mode === 'plane' ? 8 : 7;
  const targets = [];
  for (let dz = -rad; dz <= rad; dz++) {
    for (let dx = -rad; dx <= rad; dx++) {
      if (dx * dx + dz * dz <= rad * rad) targets.push([pcx + dx, pcz + dz, dx + rad, dz + rad]);
    }
  }
  const arrival=[];
  if(ruralWorld&&Math.abs(focus.x)<8&&Math.abs(focus.z-survivalSpawn.z)<7){
    for(let z=-2;z<=pcz;z++)for(let x=-2;x<=1;x++){
      if(z>1&&(x===-2||x===1))continue;
      arrival.push([x,z]);
      if(!targets.some(p=>p[0]===x&&p[1]===z))targets.push([x,z,x-pcx+rad,z-pcz+rad]);
    }
  }
  worldLoadCfg = {
    pcx, pcz, rad, targets,arrival,
    startMs: performance.now(),
    onReady,warmRender,onReveal
  };
  lastCenterCX = Infinity;
}

function tickWorldLoader(now) {
  if (!state.loading || !worldLoadCfg) return;
  const { targets, rad, startMs, onReady, warmRender, onReveal } = worldLoadCfg;
  if(arenaLaunching&&now-startMs>30000){
    worldLoadCfg=null;state.loading=false;arenaLaunching=false;
    carArena?.stop();carArenaUi?.hide();
    loadFailed(new Error('Car Arena terrain timed out'));
    return;
  }
  if(onReveal&&now-startMs>60000){
    // The BR launch gate may outlive the async pack request while chunks stream.
    worldLoadCfg=null;state.loading=false;brMatch?.driverLights.release();onReveal();
    loadFailed(new Error("Battle Royale spawn terrain timed out"));
    return;
  }
  let done = 0;
  const cvs = document.getElementById('loader-grid');
  const ctx = cvs ? cvs.getContext('2d') : null;
  if (ctx) {
    const dim = rad * 2 + 1;
    if (cvs.width !== dim || cvs.height !== dim) { cvs.width = dim; cvs.height = dim; }
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, dim, dim);
  }
  for (let i = 0; i < targets.length; i++) {
    const [cx, cz, gx, gz] = targets[i];
    const key = `${cx},${cz}`;
    const isLoaded = loadedChunks.has(key);
    if (isLoaded) done++;
    if (ctx) {
      ctx.fillStyle = isLoaded ? '#4ade80' : (pendingMeshUploads.has(key) ? '#38bdf8' : (workerInFlight.has(key) ? '#f59e0b' : '#1e293b'));
      ctx.fillRect(gx, gz, 1, 1);
    }
  }
  const pct = Math.min(100, Math.round((done / Math.max(1, targets.length)) * 100));
  const pctEl = document.getElementById('loader-pct');
  const barEl = document.getElementById('loader-bar-fill');
  const subEl = document.getElementById('loader-sub');
  if (pctEl) pctEl.textContent = `${pct}%`;
  if (barEl) barEl.style.width = `${pct}%`;
  if (subEl) subEl.textContent = `Terrain ${done} / ${targets.length}`;
  const spawnReady=loadedChunks.has(worldLoadCfg.pcx+','+worldLoadCfg.pcz)&&worldLoadCfg.arrival.every(([x,z])=>loadedChunks.has(x+','+z));
  if (spawnReady&&(done >= targets.length || (now - startMs > 7500 && done >= Math.floor(targets.length * 0.6)))) {
    if (subEl) subEl.textContent = 'Lighting the world…';
    try{prepareMobFaces(renderer,scene);renderer.compile(scene,camera);}
    catch(error){if(!onReveal)throw error;reportBrWarmup(error);}
    const reveal=()=>{
      state.loading=false;state.started=true;worldLoadCfg=null;
      const intro=document.getElementById('intro-overlay');
      intro.classList.remove('is-loading');intro.classList.add('hidden');onReveal?.();
    };
    if(warmRender||onReveal)activateBehindLoader(onReady,warmRender,reveal,reportBrWarmup);
    else{reveal();onReady?.();}
  }
}
import {dropRoute,dropCameraSeconds,dropCameraMix} from './drop-route.js';
const reportBrWarmup=error=>console.warn('East Quay render warmup skipped',error);
async function launchBattleRoyale(mapCfg = activeBrMap) {
  if(sandboxSession){location.assign(location.pathname+'?event=island');return;}
  if(state.loading)return;
  const release=brLaunchGate.acquire();
  if(!release)return;
  let waitingForTerrain=false,driverLightsPrepared=false;
  try{
    document.getElementById('br-result-modal')?.classList.remove('open');
    document.getElementById('br-map-modal')?.classList.remove('open');
    releaseControls();
    activeBrMap=withBrEntryways(withMeridianEast({...(mapCfg||BR_MAPS[0]),...fleetSites[(mapCfg||BR_MAPS[0]).id],brFacade:true}));
    // The housing capability is tied to the final map object, not its fields.
    activeBrMap=withBrMeridianRowhouse(withMeridianCityRoads(activeBrMap),BR_MERIDIAN_ROWHOUSE_PILOT);
    creativeSandbox?.stop();
    showLoader('br','Loading '+activeBrMap.name);
    await restorePersonalCarAfterTrial();
    const warmCarIndex=quayWarmCarIndex(activeBrMap),meridian=!!activeBrMap.eastDistrict;
    const warmCarRequest=warmCarIndex>=0?optionalWarmModel(()=>_loadBrCarGLB(warmCarIndex),1200,
      ()=>console.info('East Quay parked-car preload timed out')):null;
    await prepareIsland();
    if(!await steve.ready||!steve.cyberReady())throw new Error('Character model unavailable. Reload to retry.');
    const {preparePassengers}=await import('./br-bots.js');
    const [,,warmCar]=await Promise.all([activateCustomWorldPack(activeBrMap),preparePassengers(),warmCarRequest]);
    document.body.classList.add('mode-br');document.body.classList.remove('mode-race','mode-creative');
    racingCtrl?.stopRace();
    brMatch?.stopMatch();
    if(state.mode!=='foot')enterMode('foot');
    const seed=1+Math.floor(Math.random()*99999);
    [state.px,state.py,state.pz]=dropRoute(seed,activeBrMap).entry;
    setGameMode('creative',true);
    building=false;
    playModeSoundtrack('br');
    brMatch.driverLights.prepare(graphics.level!==0);driverLightsPrepared=true;
    startExp('foot',()=>{brMatch?.startMatch(seed,activeBrMap);updateModeUI();updateScopeBtnUI();},meridian?()=>{
      const label=document.getElementById('loader-sub');
      if(label)label.textContent='Preparing East Quay graphics';
      const car=warmCar?brMatch.warmParkedDetail(warmCarIndex,warmCar):null;
      const targets=eastQuayWarmTargets(brMatch.bots.map(b=>b.rig.root),car,roomDetails.renderWarmupSample);
      warmEastQuayFrame({renderer,scene,camera,composer,targets});
    }:null,release);
    waitingForTerrain=worldLoadCfg?.onReveal===release;
  }catch(error){
    loadFailed(error);
  }finally{
    if(!waitingForTerrain){if(driverLightsPrepared)brMatch.driverLights.release();release();}
  }
}
const mapHints = {
  oldvale: 'Fortified streets and warehouse courtyards',
  cheminecraft: 'City compounds and the new East Quay through-road',
  mountain_offroad: 'Alpine trails through pine canyons',
  open_world: 'Coastal highways, harbor and airport'
};
function openBrMapSelector() {
  if (sandboxSession) { location.assign(location.pathname + '?event=island'); return; }
  const modal = document.getElementById('br-map-modal');
  const list = document.getElementById('br-map-list');
  if (!modal || !list) return launchBattleRoyale(BR_MAPS[0]);
  list.replaceChildren();
  BR_MAPS.forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'race-track-btn';
    btn.id = 'br-map-' + m.id;
    const t = document.createElement('strong'), sub = document.createElement('small');
    t.textContent = m.name;
    sub.textContent = mapHints[m.id] || m.subtitle;
    btn.append(t, sub);
    btn.onclick = () => launchBattleRoyale(m);
    list.append(btn);
  });
  modal.classList.add('open');
}
const CREATIVE_MAPS = [
  ...BR_MAPS.map(creativeExpandedConfig),
  creativeExpandedConfig({...RACING_WORLD,subtitle:'High-altitude alpine rally trails, mud basins & pine canyons'}),
  {
    id: 'open_world', name: 'METROPOLIS OPEN WORLD',
    subtitle: 'Full procedural cityscape, coastal expressways, airport runway & marine harbor',
    packUrl: null,
    pois: [
      { name: 'DOWNTOWN CITY', x: 12, z: 12 },
      { name: 'AIRPORT RUNWAY', x: -28, z: 40 },
      { name: 'HARBOR BAY', x: 86, z: 19.5 },
      { name:LIGHTWORKS_SITE.name,x:LIGHTWORKS_SITE.x,z:LIGHTWORKS_SITE.z,c:'#ffc77e' },
      { name: 'MILITARY DEPOT', x: -180, z: 180 },
      { name: 'CYBER TOKYO', x: 12, z: 524 },
      { name: 'GREAT PYRAMID', x: -492, z: -424 },
      { name: 'RIVIERA BAY', x: 524, z: 524 },
      ...METROPOLIS_APRON_SITES.map(({name,x,z})=>({name,x,z}))
    ]
  }
];
let garageTrialMapPending=false,garageTrialSeatPending=false,creativeMapPickerEpoch=0;
function getGarageCreativeTrialRoute(id,allowLanding=false){
  const transitioning=state.loading||garageTrialMapPending||garageTrialSeatPending||crossing||brLaunchGate.pending||
    brMatch?.active||racingCtrl?.active||raceLaunching||carArena?.active||arenaLaunching||challenges.active||driftRun.active||
    document.getElementById('intro-overlay')?.classList.contains('is-loading');
  const creativeFoot=canTestDriveCars()&&typeof creativeSandbox?.spawnAndEnterVehicle==='function'&&safeGarageCreativeFoot(allowLanding);
  return garageCreativeTrialRoute(CREATIVE_CAR_FLEET,id,savedCarOwnership(),
    {started:state.started,savedSession:sandboxSession||ruralWorld,creativeFoot,transitioning});
}
async function seatGarageCreativeTrial(id,allowLanding=false){
  const route=getGarageCreativeTrialRoute(id,allowLanding);
  if(route?.kind!=='world')return false;
  garageTrialSeatPending=true;
  try{return (await creativeSandbox.spawnAndEnterVehicle('car',route.index,{stockOnly:true}))===true;}
  catch{showPrompt('Could not start the Creative test drive. Try again nearby.',2);return false;}
  finally{garageTrialSeatPending=false;}
}
function requestGarageCreativeTrial(id){
  const route=getGarageCreativeTrialRoute(id);
  if(route?.kind==='picker')return openCreativeMapSelector(id)===true;
  if(route?.kind!=='world')return false;
  void seatGarageCreativeTrial(id);
  return true;
}
function closeCreativeMapSelector(){
  creativeMapPickerEpoch++;
  const modal=document.getElementById('creative-map-modal');
  modal?.classList.remove('open');
  if(modal)delete modal.dataset.vehicleTrial;
}
async function launchCreativeSandbox(mapSpec,trialId=null) {
  if(trialId&&getGarageCreativeTrialRoute(trialId)?.kind!=='picker')return false;
  if (sandboxSession) { location.assign(location.pathname); return; }
  if(trialId)garageTrialMapPending=true;
  const picked = mapSpec || CREATIVE_MAPS[0];
  const cfg=CREATIVE_MAPS.includes(picked)?withCreativeMeridianShop(picked):picked;
  closeCreativeMapSelector();
  brMatch?.stopMatch();
  racingCtrl?.stopRace();
  creativeSandbox?.stop();
  showLoader('creative', 'Preparing ' + cfg.name);
  try {
    await restorePersonalCarAfterTrial();
    const metro=cfg.id==='open_world';
    await activateCustomWorldPack(metro?null:cfg,metro?{creativeMetropolis:{
      terrain:getMetropolisInteriorTerrain,block:getMetropolisInteriorBlock,liftShaft:true,lightworks:true
    }}:undefined);
    if(metro)await wuwaMinimap?.bakeMetropolisCreative(
      METROPOLIS_CREATIVE_BOUNDS.halfX,cfg.pois,getMetropolisCreativeTerrain);
  } catch (error) { if(trialId)garageTrialMapPending=false;return loadFailed(error); }
  document.body.classList.add('mode-creative');
  document.body.classList.remove('mode-br', 'mode-race');
  const sx = cfg.id === 'open_world' ? 12.5 : (cfg.id === 'mountain_offroad' ? -80 : 0);
  const sz = cfg.id === 'open_world' ? 12.5 : (cfg.id === 'mountain_offroad' ? -250 : 0);
  const sy = getFloorUnder(sx, sz, cfg.maxY ? cfg.maxY + 12 : 60) + 0.18;
  Object.assign(state, { px: sx, py: sy, pz: sz, vx: 0, vy: 0, vz: 0, camFirstPerson: true, flyMode: false });
  if (state.mode !== 'foot') enterMode('foot');
  setGameMode('creative', true);
  building = false;
  playModeSoundtrack('creative');
  startExp('foot', () => {
    for(const v of vehicleList)v.mesh.visible=!cfg.packUrl;
    creativeSandbox?.start(cfg.packUrl ? cfg : null);
    if(cfg.id==='open_world')readyMetroRail();
    resetCreativeRecovery({x:sx,y:sy,z:sz,yaw:state.yaw});
    updateModeUI();
    updateScopeBtnUI();
    if(trialId){garageTrialMapPending=false;void seatGarageCreativeTrial(trialId,true);}
  });
}
function openCreativeMapSelector(request) {
  const trialId=typeof request==='string'?request:null,trial=trialId?getGarageCreativeTrialRoute(trialId):null;
  if(trialId&&trial?.kind!=='picker')return false;
  if (sandboxSession) { location.assign(location.pathname); return; }
  const modal = document.getElementById('creative-map-modal');
  const list = document.getElementById('creative-map-list');
  if (!modal || !list) return trialId?false:launchCreativeSandbox(CREATIVE_MAPS[0]);
  const epoch=++creativeMapPickerEpoch;
  if(trial)modal.dataset.vehicleTrial=trialId;else delete modal.dataset.vehicleTrial;
  const title=document.getElementById('creative-map-title');
  if(title)title.textContent=trial?'Try '+trial.offer.name+' in Creative':'Choose your world';
  list.replaceChildren();
  CREATIVE_MAPS.forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'race-track-btn';
    btn.id = 'creative-map-' + m.id;
    const t = document.createElement('strong'), sub = document.createElement('small');
    t.textContent = m.name;
    const terrainSize=m.creativeApron?2*m.halfX+' × '+2*m.halfZ+' expanded terrain':'1,280 × 1,280 exploration area';
    sub.textContent = (mapHints[m.id] || m.subtitle)+' · '+terrainSize;
    btn.append(t, sub);
    btn.onclick = () => {
      if(epoch!==creativeMapPickerEpoch||!modal.classList.contains('open'))return;
      if(trialId&&getGarageCreativeTrialRoute(trialId)?.kind!=='picker'){closeCreativeMapSelector();return;}
      void launchCreativeSandbox(m,trialId);
    };
    list.append(btn);
  });
  modal.classList.add('open');
  return true;
}
function loadFailed(error){
  console.warn('Could not load event',error);
  hideLoader();document.getElementById('play-summary').textContent='Event unavailable. Check your connection and try again.';
}

// Arena templates are arena-owned, not entries in the shared player-car LRU.
const arenaRivalSources=[
  ['ferrari458','assets/models/arena/ferrari.glb'],
  ['porsche911','assets/models/arena/porsche911.glb'],
  ['mclaren','assets/models/arena/mclaren_p1.glb']
];
let arenaRivalTemplates=[],arenaRivalLoad=null;
const arenaRivalPaint=new WeakMap();
async function prepareArenaRivalFleet(){
  if(arenaRivalTemplates.length)return;
  if(!arenaRivalLoad)arenaRivalLoad=(async()=>{
    const loaded=await Promise.allSettled(arenaRivalSources.map(async([id,url])=>{
      const spec=CAR_FLEET.find(entry=>entry.id===id);
      if(!spec)throw Error('Arena fleet source has no stock car '+id);
      const data=await gltfLoader.loadAsync(url);
      const model=normalizeGLBModel(data.scene,4.1,spec.yawOffset||0);
      let detail=0;
      model.traverse(mesh=>{
        if(mesh.isMesh&&mesh.geometry?.attributes?.position?.count){mesh.castShadow=false;detail++;}
      });
      if(!detail)throw Error('Empty Arena model '+id);
      return {id,model};
    }));
    arenaRivalTemplates=loaded.filter(item=>item.status==='fulfilled').map(item=>item.value);
    if(!arenaRivalTemplates.length)throw Error('The detailed Arena fleet could not be loaded.');
  })().finally(()=>{arenaRivalLoad=null;});
  await arenaRivalLoad;
}
function makeArenaRival({index,kit,color}){
  const item=arenaRivalTemplates[index%arenaRivalTemplates.length];
  if(!item)throw Error('Arena rival model not prepared');
  const clone=item.model.clone(true),paint=new Map(),tint=new THREE.Color(color);
  const paintPart=material=>{
    if(!material?.color||!/^arena-paint(?:$|[-_ ])/i.test(material.name))return material;
    if(!paint.has(material)){
      const owned=material.clone();
      owned.color.lerp(tint,.64);
      paint.set(material,owned);
    }
    return paint.get(material);
  };
  clone.traverse(mesh=>{
    if(mesh.isMesh)mesh.material=Array.isArray(mesh.material)?mesh.material.map(paintPart):paintPart(mesh.material);
  });
  clone.userData.arenaVehicle={model:item.id,number:index+1,kit};
  arenaRivalPaint.set(clone,[...paint.values()]);
  return clone;
}
function releaseArenaRival(model){
  for(const material of arenaRivalPaint.get(model)??[])material.dispose();
  arenaRivalPaint.delete(model);
}
function disposeArenaRivalFleet(){
  const geometries=new Set(),materials=new Set(),textures=new Set();
  for(const {model} of arenaRivalTemplates)model.traverse(mesh=>{
    if(mesh.geometry)geometries.add(mesh.geometry);
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      if(!material||materials.has(material))continue;
      materials.add(material);
      for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
    }
  });
  arenaRivalTemplates=[];
  for(const texture of textures)texture.dispose();
  for(const material of materials)material.dispose();
  for(const geometry of geometries)geometry.dispose();
}

function openCarArena(){
  if(sandboxSession){location.assign(location.pathname+'?event=arena');return;}
  if(!arenaLaunching&&!state.loading&&!carArena?.active){
    carArenaUi.openPicker({cars:driverFleet(),activeCar:activeCarIdx,kit:lastArenaSetup?.kit??'pulse',canSelect:visibleFleetCar});
  }
}
function pauseCarArena(){
  if(!carArena?.active||carArena.ended||carArena.paused)return;
  releaseControls();
  if(document.pointerLockElement)document.exitPointerLock();
  carArena.setPaused(true);carArenaUi.showPause();
}
function resumeCarArena(){
  if(!carArena?.paused||carArena.ended)return;
  releaseControls();
  carArenaUi.showHud();carArena.setPaused(false);
}
function leaveCarArena(){
  if(!carArena?.active){carArenaUi.hide();return;}
  releaseControls();carArena.stop();disposeArenaRivalFleet();carArenaUi.hide();
  if(document.pointerLockElement)document.exitPointerLock();
  location.assign(location.pathname);
}
import {arenaKitSelectable} from './arena-loadouts.js';
async function launchCarArena(setup){
  const {carIndex}=setup??{},kit=setup?.kit==='arc'?'pulse':setup?.kit;
  if(arenaLaunching||state.loading||!Number.isInteger(carIndex)||!CAR_FLEET[carIndex]||!visibleFleetCar(CAR_FLEET[carIndex])||!arenaKitSelectable(kit))return false;
  arenaLaunching=true;
  const wasArena=carArena?.active;
  releaseControls();
  if(document.pointerLockElement)document.exitPointerLock();
  carArena?.stop();carArenaUi.hide();
  brMatch?.stopMatch();racingCtrl?.stopRace();creativeSandbox?.stop();
  document.body.classList.remove('mode-br','mode-race','mode-creative');
  state.started=false;
  showLoader('arena','Preparing Afterglow Foundry');
  const fail=error=>{
    carArena?.stop();carArenaUi.hide();arenaLaunching=false;state.started=false;
    loadFailed(error);
  };
  try{
    if(!carArena){
      const [rules,{createCarArenaMap},{createCarArenaController}]=await Promise.all([
        import('./arena-rules.js'),import('./car-arena-map.js'),import('./car-arena-mode.js')
      ]);
      const arenaMotionQuery=matchMedia('(prefers-reduced-motion: reduce)');
      carArena=createCarArenaController({scene,rules,map:createCarArenaMap(),reducedMotion:()=>preferences.reduced||arenaMotionQuery.matches,
        lowGraphics:()=>graphics.particles==='Low',createRival:makeArenaRival,releaseRival:releaseArenaRival,
        playSound:({kind,kit})=>{
          if(kind==='blocked')audio.playRedstoneClick?.();
          else audio.playNoteBlock?.(kind==='incoming'?-7:kind==='confirmed'?14:kind==='charge'?-3:
            kit==='foam'?1:kit==='scatter'?4:kit==='lance'?11:8);
        },
        onUpdate:info=>carArenaUi.update(info),
        onPlayerDown:releaseControls,onPlayerSpawn:p=>{state.orbitYaw=p.yaw;},
        onFinish:result=>{
          releaseControls();
          if(document.pointerLockElement)document.exitPointerLock();
          carArenaUi.showResults({...result,...lastArenaSetup});
        }
      });
    }
    const map=carArena.map,cfg=map.world,spawn=map.spawnSlots[0];
    const reuse=activeCustomMap?.id===cfg.id&&activeCustomMap.packUrl===cfg.packUrl&&importedChunks.size>0;
    const arenaPaint=getSavedPaintHex();
    const [,equipped]=await Promise.all([reuse?null:activateCustomWorldPack(cfg),equipCarSpec(carIndex,arenaPaint),prepareArenaRivalFleet()]);
    if(equipped!==true)throw Error('Could not equip this car. Check its ownership in the Garage.');
    const c=vehicles.car;
    let fittedCarIndex=carIndex;
    if(!c.modelNode||c.fallback.visible){
      fittedCarIndex=0;
      await equipCarSpec(fittedCarIndex,arenaPaint);
      if(!c.modelNode||c.fallback.visible)throw Error('A detailed player car could not be loaded.');
    }
    Object.assign(c,{speed:0,steer:0,yaw:spawn.yaw,travelYaw:spawn.yaw,drift:false,boosting:false,destroyed:false});
    c.pos.set(spawn.x,map.driveY+.025,spawn.z);
    setGameMode('creative',true);building=false;
    state.timeOfDay=.29;state.orbitPitch=.24;
    for(const v of vehicleList)v.mesh.visible=v===c;
    lastArenaSetup={carIndex:fittedCarIndex,kit};
    if(!wasArena)playModeSoundtrack('creative');
    const cx=Math.floor(spawn.x/CHUNK),cz=Math.floor(spawn.z/CHUNK);
    const ready=wasArena&&reuse&&[-1,0,1].every(dx=>[-1,0,1].every(dz=>loadedChunks.has((cx+dx)+','+(cz+dz))));
    if(ready){hideLoader();state.started=true;}
    startExp('car',()=>{
      try{
        arenaLaunching=false;
        carArenaUi.showHud();
        if(!carArena.start(c,kit))throw Error('Could not start Car Arena');
        updateModeUI();
        showPrompt('AFTERGLOW FOUNDRY · FIRST TO SIX POINTS',2.6);
      }catch(error){fail(error);}
    });
  }catch(error){fail(error);}
}

let lastRace=null,raceLaunching=false;
async function openRaceSelector(previousRules='classic') {
  if(sandboxSession){location.assign(location.pathname+'?event=circuits');return;}
  let tracks;
  try{tracks=await prepareRacing();}catch(error){return loadFailed(error);}
  racePicker(tracks,driverFleet(),activeCarIdx,launchRace,previousRules,{canSelect:visibleFleetCar});
}
async function launchRace(tr,idx,car,format,requestedRules='classic'){
  if(raceLaunching||!Number.isInteger(car)||!CAR_FLEET[car]||!visibleFleetCar(CAR_FLEET[car]))return false;
  const world=raceWorldFor(tr);
  if(!world||!raceCourseSupportsFormat(tr,format))return loadFailed(Error('Course unavailable for this race'));
  raceLaunching=true;
  const rules=requestedRules==='signature'&&supportsSignatureRacing(format)&&TRACK_SIGNATURES[tr.id]?'signature':'classic';
  try{
      // Reuse the same course pack and minimap on replay, but still wait
      // for terrain at the grid if the previous race ended farther away.
      const reuse=racingCtrl.active&&raceWorldMatches(activeCustomMap,world,tr)&&importedChunks.size>0;
      releaseControls();
      state.started=false;
      racingCtrl.stopRace();
      showLoader('racing','Preparing ' + world.name + ' · ' + tr.name);
      try {
        const [,equipped]=await Promise.all([reuse?null:activateCustomWorldPack({...world,circuit:tr}),equipCarSpec(car,getSavedPaintHex()),
          racingCtrl.prepareRivals(tr,format)]);
        if(equipped!==true)throw Error('Could not equip this car. Check its ownership in the Garage.');
      } catch(error) { return loadFailed(error); }
      document.body.classList.add('mode-race'); document.body.classList.remove('mode-br', 'mode-creative');
      brMatch?.stopMatch();
      creativeSandbox?.stop();
      setGameMode('creative', true);
      for(const v of vehicleList)v.mesh.visible=v===vehicles.car;
      vehicles.car.destroyed = false;
      state.timeOfDay = world.raceBed ? .36 : tr.night ? 0.04 : 0.27;
      const [sx, sz, sy] = tr.points[0];
      vehicles.car.pos.set(sx, sy ?? (getFloorUnder(sx, sz, world.maxY + 12) + 0.12), sz);
      playModeSoundtrack('racing');
      lastRace={tr,idx,car,format,rules};
      startExp('car', () => {
        racingCtrl?.startRace(idx, vehicles.car, format, rules);
        state.orbitYaw = vehicles.car.yaw;
        state.orbitPitch = 0.24;
        camera.position.set(
          vehicles.car.pos.x + Math.sin(state.orbitYaw) * 9.5,
          vehicles.car.pos.y + 4.4,
          vehicles.car.pos.z + Math.cos(state.orbitYaw) * 9.5
        );
        camera.lookAt(vehicles.car.pos.x, vehicles.car.pos.y + 1.5, vehicles.car.pos.z);
        updateModeUI();
      });
  }finally{raceLaunching=false;}
}
document.getElementById('btn-start')?.addEventListener('click', openBrMapSelector);
document.getElementById('br-map-close')?.addEventListener('click', () => document.getElementById('br-map-modal')?.classList.remove('open'));
document.getElementById('btn-start-creative')?.addEventListener('click', openCreativeMapSelector);
document.getElementById('creative-map-close')?.addEventListener('click',closeCreativeMapSelector);
document.getElementById('btn-start-racing')?.addEventListener('click', openRaceSelector);
document.getElementById('race-select-close')?.addEventListener('click', () => {
  document.getElementById('race-select-modal')?.classList.remove('open');
  if(racingCtrl?.locked)document.getElementById('race-result-modal').classList.add('open');
});
document.getElementById('btn-start-music')?.addEventListener('click', () => { document.getElementById('btn-music')?.click(); });


document.getElementById('btn-choose-car')?.addEventListener('click', () => { document.body.classList.remove('menu-open'); openGarage('car'); });
document.getElementById('btn-choose-plane')?.addEventListener('click', () => { document.body.classList.remove('menu-open'); openGarage('plane'); });

function onResize() {
  const w = window.innerWidth, h = window.innerHeight, aspect = w / h;
  camera.aspect = aspect; camera.fov = aspect < 1 ? Math.min(76, 56 / Math.max(aspect, 0.70)) : 68;
  camera.updateProjectionMatrix();
  const dpr = scenePixelRatio();
  renderer.setPixelRatio(dpr); renderer.setSize(w, h); composer?.setPixelRatio(dpr); composer?.setSize(w, h);
}
window.addEventListener('resize', onResize); onResize();

/* ============================================================
   12. MAIN RENDER LOOP
   ============================================================ */
const _sunDir = new THREE.Vector3();
const _colNightHor = new THREE.Color(0x101829), _colDayHor = new THREE.Color(0xa6d2f7), _colSunHor = new THREE.Color(0xf28b4c), _hor = new THREE.Color();
const _colNightTop = new THREE.Color(0x060b18), _colDayTop = new THREE.Color(0x2869c7);
const _colNightCld = new THREE.Color(0x3a4868), _colDayCld = new THREE.Color(0xffffff), _colSunCld = new THREE.Color(0xffc79e);
const _colDaySun = new THREE.Color(0xfff4df), _colSunSet = new THREE.Color(0xff9b54), _colNightSun = new THREE.Color(0x6e8ec4);
const _eyeVec = new THREE.Vector3(), _offVec = new THREE.Vector3(), _seatVec = new THREE.Vector3(), _lookVec = new THREE.Vector3(), _goalVec = new THREE.Vector3(), _focusVec = new THREE.Vector3();
const _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const hudEls = {
  time: document.getElementById('hud-time'),
  dir: document.getElementById('hud-dir'),
  spd: document.getElementById('hud-spd'),
  alt: document.getElementById('hud-alt'),
  xyz: document.getElementById('f3-xyz'),
  biome: document.getElementById('f3-biome'),
  chunks: document.getElementById('f3-chunks'),
  perf: document.getElementById('perf-readout')
};
const hudCache = {};
function setHudText(k, val) {
  if (hudCache[k] !== val) { hudCache[k] = val; hudEls[k].textContent = val; }
}
let lastShadowR = 68;

function syncOutdoorHorizon(){
  skyMat.uniforms.uHorizonColor.value.copy(scene.fog.color);
  waterUniforms.uSkyColor.value.copy(scene.fog.color);
}

function updateAtmosphere(dt, focus) {
  const summer=ruralWorld&&season(climate.seconds,survivalData.seasonDays)==='Summer';
  const dayRate=summer?(state.timeOfDay>=.25&&state.timeOfDay<.75?1/1.2:1/.8):1;
  state.timeOfDay = (state.timeOfDay + dt*dayRate / (terrainOptions?.version===2?terrainOptions.day*60:500)) % 1.0;
  const ang = (state.timeOfDay - 0.25) * Math.PI * 2;
  _sunDir.set(Math.cos(ang) * 0.85, Math.sin(ang), 0.35).normalize();
  const dayF = Math.max(0, Math.min(1, _sunDir.y * 3.2 + 0.15)), sunsetF = Math.max(0, 1 - Math.abs(_sunDir.y) * 4.5), nightF = 1 - dayF;
  skyDome.position.copy(focus);
  mcSun.position.copy(focus).addScaledVector(_sunDir, 820); mcSun.lookAt(focus);
  mcMoon.position.copy(focus).addScaledVector(_sunDir, -820); mcMoon.lookAt(focus);
  skyMat.uniforms.uSunDir.value.copy(_sunDir); skyMat.uniforms.uNightFactor.value = nightF;
  skyUniforms.uNightGlow.value = Math.max(0, nightF - 0.15) * 1.18;
  _hor.copy(_colNightHor).lerp(_colDayHor, dayF).lerp(_colSunHor, sunsetF * 0.75);
  skyMat.uniforms.uTopColor.value.copy(_colNightTop).lerp(_colDayTop, dayF);
  cloudMat.color.copy(_colNightCld).lerp(_colDayCld, dayF).lerp(_colSunCld, sunsetF * 0.55);
  const onTrainFog = Boolean(typeof riding !== 'undefined' && riding && riding.train);
  const airborne = state.mode === 'plane' || state.mode === 'heli' || focus.y > 42;
  const baseFog = getRenderRadii().fog;
  const alpine=activeCustomMap?.id==='mountain_offroad';
  const cinder=racingCtrl?.isVolcanic;
  const haze=cinder?.0031:alpine?.0038:activeCustomMap?.id==='oldvale'?.0029:.0024;
  if(cinder){
    _hor.lerp(cinderHaze,.27);
    skyMat.uniforms.uTopColor.value.lerp(cinderHaze,.10);
  }
  const airborneFog=onTrainFog?Math.min(baseFog,.001):Math.max(baseFog,airborne?haze*.76:haze);
  if(alpine)_hor.lerp(_colDayHor,dayF*.18);
  if(activeCustomMap?.id==='oldvale')_hor.lerp(_colSunHor,dayF*.13);
  scene.fog.density += (airborneFog - scene.fog.density) * (1 - Math.exp(-3 * dt));
  waterUniforms.uFogDensity.value = scene.fog.density;
  if(activeRealm)_hor.lerp(realmTint.setHex(activeRealm.color),.52);
  scene.fog.color.copy(_hor); waterUniforms.uSunDir.value.copy(_sunDir);
  syncOutdoorHorizon();

  // Altitude-aware shadow frustum (wider while flying so shadows don't pop in)
  const targetShR = airborne ? 135 : 68;
  if (Math.abs(targetShR - lastShadowR) > 1) {
    lastShadowR = targetShR;
    sunLight.shadow.camera.left = -targetShR; sunLight.shadow.camera.right = targetShR;
    sunLight.shadow.camera.top = targetShR; sunLight.shadow.camera.bottom = -targetShR;
    sunLight.shadow.camera.far = airborne ? 420 : 260;
    sunLight.shadow.camera.updateProjectionMatrix();
  }
  sunLight.position.copy(focus).addScaledVector(_sunDir, airborne ? 180 : 110); sunLight.target.position.copy(focus);
  sunLight.intensity = Math.max(0.22, dayF * 2.55);
  sunLight.color.copy(_colDaySun).lerp(_colSunSet, sunsetF * 0.6).lerp(_colNightSun, nightF * 0.8);
  hemiLight.intensity = 0.28 + dayF * 0.56; lampMat.emissiveIntensity = 0.85 + nightF * 1.45;
  const headlamp=nightF>.25?28:cinder&&volcanicTunnelAt(focus.x,focus.z)?13:0;
  vehicles.car.headSpot.intensity=cinder?THREE.MathUtils.damp(vehicles.car.headSpot.intensity,headlamp,8,dt):headlamp;
  const tm = Math.floor(state.timeOfDay * 1440);
  setHudText('time', `${String(Math.floor(tm / 60)).padStart(2, '0')}:${String(tm % 60).padStart(2, '0')}`);
}

let dropViewStage='',dropViewAge=0,dropViewLength=0;
const dropViewStart=new THREE.Vector3(),dropViewFrom=new THREE.Quaternion(),dropViewTo=new THREE.Quaternion();

function updateCamera(dt) {
  const dropView=brMatch?.active&&state.mode==='foot'?
    brMatch.phase==='skydive'?(brMatch.chuteOpen?'chute':'dive'):brMatch.phase:'';
  if(dropViewStage!==dropView){
    dropViewLength=dropCameraSeconds(dropViewStage,dropView,preferences.reduced);
    if(dropViewLength){
      dropViewStart.copy(camera.position);
      dropViewFrom.copy(camera.quaternion);
      dropViewAge=0;
    }
    dropViewStage=dropView;
  }
  if (riding && riding.train) {
    selBox.visible = false;
    const tp = riding.group.position;
    const rot = riding.group.rotation.y;
    if (!state.camFirstPerson) {
      const targetOrbit = rot - Math.PI / 2 + 0.24;
      if (!dragging && touchState.lookId === null && !trainCamManual) {
        const diff = Math.atan2(Math.sin(targetOrbit - state.orbitYaw), Math.cos(targetOrbit - state.orbitYaw));
        state.orbitYaw += diff * (1 - Math.exp(-5.0 * dt));
      }
      const tx = tp.x + Math.cos(rot) * 2.5, ty = tp.y + 1.8, tz = tp.z - Math.sin(rot) * 2.5;
      const d = 15.5;
      _goalVec.set(tx + Math.sin(state.orbitYaw) * Math.cos(state.orbitPitch) * d, ty + Math.sin(state.orbitPitch) * d + 2.4, tz + Math.cos(state.orbitYaw) * Math.cos(state.orbitPitch) * d);
      camera.position.lerp(_goalVec, 1 - Math.exp(-12 * dt));
      camera.lookAt(tx, ty, tz);
      return;
    }
    if(metroRailEnabled())camera.position.set(tp.x-.6*Math.cos(rot),tp.y+1.58,tp.z+.6*Math.sin(rot));
    else camera.position.set(tp.x + Math.cos(rot) * 6.4, tp.y + 1.85, tp.z - Math.sin(rot) * 6.4);
    _camEuler.set(state.pitch, state.yaw, state.slideTimer > 0 ? 0.055 : 0, 'YXZ');
    camera.quaternion.setFromEuler(_camEuler);
    return;
  }
  if (state.mode === 'foot') {
    if (brMatch?.active && brMatch.phase === 'plane') {
      selBox.visible = false; avatar.visible = false; handGroup.visible = false;
      const dist = 36;
      const pPitch = Math.max(0.12, Math.min(1.05, state.orbitPitch));
      camera.position.set(
        state.px + Math.sin(state.orbitYaw) * Math.cos(pPitch) * dist,
        state.py + Math.sin(pPitch) * dist + 7,
        state.pz + Math.cos(state.orbitYaw) * Math.cos(pPitch) * dist
      );
      camera.lookAt(state.px, state.py - 4, state.pz);
      return;
    }
    const bob = (state.onGround && !state.flyMode && state.slideTimer <= 0 && Math.hypot(state.vx, state.vz) > 0.6) ? Math.sin(state.walkCycle * 2) * 0.045 : 0;
    _eyeVec.set(state.px, state.py - stairOffset + 1.62 + (state.eyeOffset || 0) + bob, state.pz);
    const isSky = Boolean(brMatch?.active && brMatch.phase === 'skydive');
    const isScoped = Boolean(brMatch?.active ? brMatch.scoped : (creativeSandbox?.active ? creativeSandbox.scoped : (weaponSys && weaponSys.scoped)));
    if (!isSky && (state.camFirstPerson || isScoped)) {
      camera.position.copy(_eyeVec);
      _camEuler.set(state.pitch, state.yaw, state.slideTimer > 0 ? 0.055 : 0, 'YXZ');
      camera.quaternion.setFromEuler(_camEuler);
      avatar.visible = false;
    } else {
      avatar.visible = !riding;
      if(isSky){
        const open=brMatch.chuteOpen;
        const tilt=THREE.MathUtils.damp(avatar.rotation.x,open?-.06:-1.38,12,dt);
        avatar.rotation.set(tilt,state.yaw,0,'YXZ');
        avatar.position.set(state.px,state.py+(open?0:.9),state.pz);
        steve.heldBlock.visible=steve.jetpack.visible=false;
        steve.pose(performance.now()/1000,0,false,0,0,true,0,false,open?'chute':'dive');
        steve.weaponSlot.visible=false;
        _eyeVec.set(state.px,state.py+1.2,state.pz);
      }
      const dist = isSky?(brMatch.chuteOpen?6:4.1):4.8;
      const rx=isSky?0:Math.cos(state.yaw)*.95,rz=isSky?0:-Math.sin(state.yaw)*.95;
      _offVec.set(
        Math.sin(state.yaw) * Math.cos(state.pitch) * dist + rx,
        -Math.sin(state.pitch) * dist + 0.75,
        Math.cos(state.yaw) * Math.cos(state.pitch) * dist + rz
      );
      camera.position.copy(_eyeVec).add(_offVec);
      camera.lookAt(
        _eyeVec.x + rx - Math.sin(state.yaw) * Math.cos(state.pitch) * 16,
        _eyeVec.y + Math.sin(state.pitch) * 16 + 0.25,
        _eyeVec.z + rz - Math.cos(state.yaw) * Math.cos(state.pitch) * 16
      );
      if(isSky&&dropViewLength>0){
        dropViewAge+=dt;
        const mix=dropCameraMix(dropViewAge,dropViewLength);
        camera.position.lerp(dropViewStart,1-mix);
        dropViewTo.copy(camera.quaternion);
        camera.quaternion.copy(dropViewFrom).slerp(dropViewTo,mix);
        if(mix===1)dropViewLength=0;
      }
    }
    lastLookHit=sandboxSession&&canEditWorld()?authoringHit():null;
    selBox.visible=Boolean(lastLookHit);
    if(lastLookHit)selBox.position.set(...lastLookHit.hit.map(v=>v+.5));
    return;
  }
  selBox.visible = false;
  const v = currentVehicle();
  if (!v) return;
  if (state.mode!=='tank' && !dragging && touchState.lookId === null) {
    const diff = Math.atan2(Math.sin(v.yaw - state.orbitYaw), Math.cos(v.yaw - state.orbitYaw));
    state.orbitYaw += diff * (1 - Math.exp(-5.5 * dt));
  }
  if (state.camFirstPerson) {
    if (state.mode === 'plane') _seatVec.set(0, 1.65, -3.60);
    else if (state.mode === 'heli') _seatVec.set(0, 1.45, -2.85);
    else if (state.mode === 'boat') _seatVec.set(0, 1.65, -2.40);
    else _seatVec.set(0, 1.38, -2.35);
    _seatVec.applyEuler(v.mesh.rotation); camera.position.copy(v.pos).add(_seatVec);
    _lookVec.set(0, 0, -24).applyEuler(v.mesh.rotation).add(camera.position);
    camera.lookAt(_lookVec);
  } else {
    const d = state.orbitDist;
    _goalVec.set(v.pos.x + Math.sin(state.orbitYaw) * Math.cos(state.orbitPitch) * d, v.pos.y + Math.sin(state.orbitPitch) * d + 2.2, v.pos.z + Math.cos(state.orbitYaw) * Math.cos(state.orbitPitch) * d);
    if (state.mode === 'car') _goalVec.y = Math.max(_goalVec.y, v.pos.y + 2.4);
    const cinderClip=state.mode==='car'&&racingCtrl?.isVolcanic&&(
      volcanicTunnelAt(v.pos.x,v.pos.z)||volcanicTunnelAt(_goalVec.x,_goalVec.z)||volcanicTunnelAt(camera.position.x,camera.position.z));
    const damp=1-Math.exp(-14*dt);
    if(cinderClip){
      _eyeVec.set(v.pos.x,v.pos.y+1.5,v.pos.z);
      const clearance=cinderChaseFraction(_eyeVec,_goalVec,isSolid);
      if(clearance<1)_goalVec.lerp(_eyeVec,1-clearance);
      if(camera.position.distanceToSquared(_eyeVec)>32*32)camera.position.copy(_goalVec);
      else camera.position.lerp(_goalVec,damp);
      // Check the eased pose too: a fast heading change can cut through a corner.
      const eased=cinderChaseFraction(_eyeVec,camera.position,isSolid);
      if(eased<1)camera.position.lerp(_eyeVec,1-eased);
    }else camera.position.lerp(_goalVec,damp);
    if(state.mode==='car'&&(brMatch?.active||carArena?.active)){
      _eyeVec.set(v.pos.x,v.pos.y+1.5,v.pos.z);
      const room=brChaseFraction(_eyeVec,camera.position,isSolid);
      if(room<1)camera.position.lerp(_eyeVec,1-room);
    }
    if(state.mode==='tank'){
      camera.position.copy(_goalVec);
      camera.position.y=v.pos.y+4.45+Math.sin(state.orbitPitch)*d;
      camera.lookAt(v.pos.x,v.pos.y+5.5,v.pos.z);
    }else camera.lookAt(v.pos.x, v.pos.y + 1.5, v.pos.z);
  }
}

const clock = new THREE.Clock(), dummy = new THREE.Object3D();
// Reef fish circle in schools. Gulls bank over the docks and flap independently.
const bayLife = new THREE.Group();
scene.add(bayLife);
const animalCube = new THREE.SphereGeometry(.5,10,7);
function animalPart(parent,color,x,y,z,w,h,d) {
  const mesh = new THREE.Mesh(animalCube,new THREE.MeshLambertMaterial({color}));
  mesh.position.set(x,y,z); mesh.scale.set(w,h,d); parent.add(mesh); return mesh;
}
for (let i=0;i<(IS_MOBILE?8:14);i++) {
  const animal=new THREE.Group(), bird=i<3;
  animalPart(animal,bird?0xf3f1df:(i%2?0xff9755:0x41b9aa),0,0,0,.33,.34,.85);
  if (bird) {
    animalPart(animal,0xeebc53,0,.07,.5,.15,.12,.24);
    for (const sign of [-1,1]) {
      const pivot=new THREE.Group(); animal.add(pivot);
      animalPart(pivot,0xb5c1c9,sign*.48,0,0,.96,.08,.32);
    }
  } else animalPart(animal,0xeac056,0,0,-.49,.1,.38,.26);
  bayLife.add(animal);
}
function updateBayLife(t) {
  bayLife.visible = !activeCustomMap && Math.hypot(camera.position.x-171,camera.position.z-50)<125;
  if (!bayLife.visible) return;
  bayLife.children.forEach((a,i)=>{
    const bird=i<3, phase=t*(bird?.29:.52)+i*.85, radius=bird?13:4;
    a.position.set(166+Math.cos(phase)*radius+(i%3)*4,
      (bird?26+i:14+i%2)+Math.sin(t*2+i)*.22,50+Math.sin(phase)*radius);
    a.rotation.y=-phase;
    if (bird) { a.children[2].rotation.z=Math.sin(t*5+i)*.42; a.children[3].rotation.z=-a.children[2].rotation.z; }
    else a.children[1].rotation.y=Math.sin(t*9+i)*.55;
  });
}
const skid=new THREE.InstancedMesh(new Extrusion(.16,.012,1),new THREE.MeshBasicMaterial({color:0x282729}),240);
skid.count=0; skid.frustumCulled=false;scene.add(skid);
let skidIndex=0,skidDelay=0;
function driftEffects(c,dt,active){
  skidDelay-=dt;
  if(!active||skidDelay>0||Math.abs(Math.sin(c.yaw-c.travelYaw))<.18)return;
  skidDelay=.055;
  for(const side of [-.78,.78]){
    const x=c.pos.x+Math.sin(c.yaw)*1.35+side*Math.cos(c.yaw),z=c.pos.z+Math.cos(c.yaw)*1.35-side*Math.sin(c.yaw);
    dummy.position.set(x,getFloorUnder(x,z,c.pos.y)+.035,z);
    dummy.rotation.set(0,c.travelYaw,0);dummy.scale.set(1,1,Math.min(2,c.speed*.065));dummy.updateMatrix();
    skid.setMatrixAt(skidIndex,dummy.matrix);skidIndex=(skidIndex+1)%240;skid.count=Math.min(240,skid.count+1);
    spawnParticle(x,c.pos.y+.18,z,side*.3,1.9,0,.32,.6);
  }
  dummy.rotation.set(0,0,0);skid.instanceMatrix.needsUpdate=true;
}
const rollingStock=[];
let riding=null;
const metroStopList=metroStations(RAIL_STATIONS,NS_RAIL_STATIONS);
const metroStatusEl=document.getElementById('metro-train-status');
const metroActionButton=document.getElementById('metro-train-action');
const metroStatusText=document.getElementById('metro-train-label');
let metroPrepared=false,lastMetroLabel='',metroSurfaceCheck=null;
const metroLineStops=metroLoopStops(metroStopList);
let buildMetroCoachArt=null,metroLoopArt=null;
const metroCoastalFleet=[];

function metroRailEnabled(){
  return standardEarth&&!activeCustomMap&&creativeSandbox?.active&&state.gameMode==='creative'&&
    !brMatch?.active&&!racingCtrl?.active&&!carArena?.active;
}
function metroRailAvailable(){
  return metroRailEnabled()&&state.started&&!state.loading&&!state.invOpen&&!blocked()&&
    !document.getElementById('sandbox-dock').classList.contains('open')&&
    !document.body.classList.contains('menu-open')&&
    !document.querySelector('dialog[open],#tactical-map-modal.open,#train-list-modal.open');
}
function metroPlatform(station){
  return safeMetroPlatform(station,isSolid,(x,y,z)=>getBlock(x,y,z)===B.AIR);
}
const metroPlayerPose=()=>({x:state.px,y:state.py,z:state.pz});
function standingMetroStation(){
  if(state.mode!=='foot'||state.flyMode||riding)return null;
  const pose=metroPlayerPose();
  return metroStopList.find(s=>atMetroPlatform(s,pose))??null;
}
function stoppedMetroService(station){
  return rollingStock.find(train=>stoppedMetroTrain(train,station))??null;
}
function readyMetroRail(){
  if(metroPrepared)return;
  metroPrepared=true;
  const articulated=buildMetroCoachArt();
  for(const [i,train] of rollingStock.filter(r=>r.train&&r.axis==='x').entries()){
    train.loop=metroLoopState(train.metroHome.x,train.metroHome.dir,metroLineStops,
      i===0?{dwell:12}:{speed:14});
    metroCoastalFleet.push(train.loop);
    train.loopVisual=i===0?articulated:articulated.clone();
    train.loopVisual.visible=false;
    train.group.add(train.loopVisual);
    setMetroLoopStockActive(train,true);
  }
  // Keep the useful north/south service, including its raised stations.
  const elevated=rollingStock.find(r=>r.train&&r.axis==='z'&&r.dir===1);
  if(elevated){
    elevated.group.position.z=0;elevated.nextSt=getNextExpressStation('z',0,1);
    elevated.wait=12;elevated.speed=0;
  }
  metroLoopArt=makeMetropolisLoopArt((x,z)=>getFloorUnder(x,z,18));scene.add(metroLoopArt);
}
function placeMetroLoopStock(stock) {
  const p=metroLoopPose(stock.loop.distance);
  const before=stock.group.rotation.y;
  stock.group.position.set(p.x,p.y,p.z);stock.group.rotation.y=p.yaw;
  if(riding===stock){
    const change=p.yaw-before;
    state.yaw+=Math.atan2(Math.sin(change),Math.cos(change));
  }
  // Keep the cars, bogies, seats and gangways together per coach, not per
  // train. Every pivot is sampled by physical distance on the same rail.
  const articulated=metroLoopArticulates(stock.loop.distance);
  showMetroArticulation(stock,articulated);
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  if(articulated)stock.loopVisual.children.forEach((coach,i)=>{
    const q=metroLoopPose(stock.loop.distance-i*LOOP_COACH_PITCH);
    const dx=q.x-p.x,dz=q.z-p.z;
    coach.position.set(c*dx-s*dz,q.y-p.y,s*dx+c*dz);
    coach.rotation.y=q.yaw-p.yaw;
  });
  const next=metroLineStops[stock.loop.next];
  stock.wait=stock.loop.wait;stock.speed=stock.loop.speed;
  stock.dir=Math.abs(p.dx)>.25?Math.sign(p.dx):stock.dir;
  stock.nextSt={name:next.name,pos:next.along};
}
function showMetroArticulation(stock,on){
  if(stock.loopVisual.visible===on)return;
  stock.loopVisual.visible=on;
  for(const child of stock.group.children)if(child!==stock.loopVisual)child.visible=!on;
}
function setMetroLoopStockActive(stock,active){
  if(Boolean(stock.loopActive)===active)return;
  stock.loopActive=active;
  if(active){
    stock.legacyRail={position:stock.group.position.clone(),yaw:stock.group.rotation.y,
      dir:stock.dir,wait:stock.wait,speed:stock.speed,nextSt:stock.nextSt};
    placeMetroLoopStock(stock);
  }else{
    const restore=stock.legacyRail;
    showMetroArticulation(stock,false);
    stock.group.position.copy(restore.position);stock.group.rotation.y=restore.yaw;
    stock.dir=restore.dir;stock.wait=restore.wait;stock.speed=restore.speed;stock.nextSt=restore.nextSt;
    stock.legacyRail=null;
  }
}
function railDistanceToNext(stock){
  return stock.loopActive?
    metroLoopDistance(stock.loop.distance,metroLineStops[stock.loop.next].distance):
    Math.abs(stock.nextSt.pos-stock.group.position[stock.axis]);
}

function placeMetroPassenger(pose){
  releaseControls();
  state.flyMode=false;state.camFirstPerson=true;
  Object.assign(state,{px:pose.x,py:pose.y,pz:pose.z,yaw:pose.yaw,pitch:0,vx:0,vy:0,vz:0});
  stairOffset=0;state.onGround=true;
  updateModeUI();updateScopeBtnUI();
}
function warpToMetroStation(axis='x'){
  if(!allowLightworksTravel())return false;
  if(!metroRailEnabled()||!state.started||state.loading||blocked())return false;
  if(riding?.train){showPrompt('Stay aboard until the next station.',2);return false;}
  const station=nearestMetroStation(metroStopList.filter(s=>s.axis===axis),metroPlayerPose());
  // Do not kick the player out of their vehicle if the platform is obstructed.
  const pose=station&&metroPlatform(station);
  if(!pose){showPrompt('This platform is obstructed.',2);return false;}
  if(state.mode!=='foot')enterMode('foot');
  if(state.mode!=='foot')return false;
  riding=null;placeMetroPassenger(pose);
  showPrompt(station.name+' - wait on the platform to board.',2.6);
  return true;
}
function useMetroTrainAction(){
  if(!metroRailAvailable())return false;
  if(riding?.train){
    const station=metroStopList.find(s=>stoppedMetroTrain(riding,s));
    const pose=station&&metroPlatform(station);
    if(!pose){showPrompt(station?'This exit is blocked. Try the next stop.':'Exit when the train stops at a station.',2);return true;}
    riding=null;placeMetroPassenger(pose);updateMetroTrainHud();
    showPrompt('Arrived at '+station.name,2);
    return true;
  }
  const station=standingMetroStation(), train=station&&stoppedMetroService(station);
  if(!train||!metroPlatform(station))return false;
  releaseControls();
  if(document.pointerLockElement)document.exitPointerLock();
  creativeSandbox?.clearADS?.();
  riding=train;
  trainCamManual=false;
  state.camFirstPerson=true;state.orbitYaw=train.group.rotation.y-Math.PI/2+.24;
  state.yaw=train.group.rotation.y-Math.PI/2+.4;state.pitch=0;
  state.vx=state.vy=state.vz=0;
  updateModeUI();updateMetroTrainHud();
  showPrompt('On board - use V to change view.',2);
  return true;
}
function updateMetroTrainHud(){
  let station=null,phase='',label='',action='';
  if(metroRailAvailable()){
    if(riding?.train){
      station=metroStopList.find(s=>stoppedMetroTrain(riding,s))??null;
      if(station){
        phase='exit';label=station.name;
        // Revalidate again at click; the display test is only a convenience.
        if(cachedMetroPlatform(station))action='Exit train';
        else label+=' - exit obstructed';
      }else{
        station=nextMetroStation(riding,metroStopList);
        phase='riding';label=station?'Next: '+station.name:'On board';
      }
    }else if((station=standingMetroStation())){
      const train=stoppedMetroService(station);
      phase=train?'boarding':'waiting';
      label=station.name;
      if(cachedMetroPlatform(station)){
        if(train)action='Board train';
        else label+=' - waiting for train';
      }else label+=' - platform obstructed';
    }
  }
  if(metroStatusEl.dataset.phase!==phase){
    metroStatusEl.dataset.phase=phase;metroStatusEl.hidden=!phase;
  }
  const stationId=station?.id??'';
  if(metroStatusEl.dataset.station!==stationId)metroStatusEl.dataset.station=stationId;
  if(lastMetroLabel!==label){lastMetroLabel=label;metroStatusText.textContent=label;}
  if(metroActionButton.hidden===!!action)metroActionButton.hidden=!action;
  if(action&&metroActionButton.textContent!==action)metroActionButton.textContent=action;
}
function cachedMetroPlatform(station){
  const now=performance.now();
  if(metroSurfaceCheck?.station!==station||now-metroSurfaceCheck.at>180){
    metroSurfaceCheck={station,at:now,pose:metroPlatform(station)};
  }
  return metroSurfaceCheck.pose;
}
metroActionButton.addEventListener('pointerdown',event=>event.stopPropagation());
metroActionButton.addEventListener('click',event=>{event.stopPropagation();useMetroTrainAction();});
for(const train of standardEarth?[false,true]:[]){
  const group=new THREE.Group(), mat=new THREE.MeshStandardMaterial({color:train?0x0f766e:0x777e83,metalness:0.35,roughness:0.25});
  const dark=new THREE.MeshStandardMaterial({color:0x1e242b,metalness:0.4,roughness:0.55});
  function car(offset,loco){
    const len=1.6;
    group.add(box(len,.22,1.05,dark,offset,.31,0));
    for(const z of [-.49,.49])group.add(box(len,.55,.12,mat,offset,.66,z));
    for(const end of [-1,1]){
      group.add(box(.12,.55,1,mat,offset+end*(len/2-.06),.66,0));
      for(const z of [-.52,.52])group.add(box(.38,.38,.13,dark,offset+end*len*.32,.2,z));
    }
    if(loco){group.add(box(1.05,.9,1,mat,offset-.62,1,0),box(1.3,.15,1.2,dark,offset-.62,1.54,0),box(.32,.65,.32,dark,offset+.78,1,0));}
  }
  function buildExpressArtwork(root,articulated=false){
    const coachParts=[];
    function coachSpace(i){
      if(!articulated)return root;
      if(coachParts[i])return coachParts[i];
      const pivot=new THREE.Group(), fittings=new THREE.Group();
      pivot.name='Metro coach '+(i+1);
      fittings.position.x=i*LOOP_COACH_PITCH;
      root.add(pivot);pivot.add(fittings);coachParts[i]=fittings;
      return fittings;
    }
    const pearl = new THREE.MeshPhysicalMaterial({ color: 0xf4f6f9, metalness: 0.25, roughness: 0.16, clearcoat: 0.85, clearcoatRoughness: 0.1 });
    const teal = new THREE.MeshPhysicalMaterial({ color: 0x0d7a6f, metalness: 0.35, roughness: 0.2, clearcoat: 0.7 });
    const crimson = new THREE.MeshBasicMaterial({ color: 0xe11d48 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x285b6b, roughness: 0.86 });
    const aisleMat = new THREE.MeshStandardMaterial({ color: 0x263f46, roughness: 0.93 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1 });
    const headGlow = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    const tailGlow = new THREE.MeshBasicMaterial({ color: 0xff2233 });
    const trainGlass = new THREE.MeshBasicMaterial({color:0x7aa9ac,transparent:true,opacity:.16,
      side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true});
    const cockpitGlass = new THREE.MeshBasicMaterial({color:0x3d7784,transparent:true,opacity:.23,
      depthWrite:false});

    const {length:carLen,halfWidth:hw}=METRO_COACH_DIMENSIONS, pitch=LOOP_COACH_PITCH;
    const cabin=createMetroCoachCabin({pearl,teal,dark,seat:seatMat,aisle:aisleMat,led:ledMat,glass:trainGlass});
    for (let j = 0; j < 4; j++) {
      const group=coachSpace(j),cx=-j*pitch;
      // Underbody chassis, side skirts & twin bogies with steel wheels
      group.add(box(carLen, 0.24, hw * 1.92, dark, cx, 0.24, 0));
      for (const sz of [-hw, hw]) group.add(box(carLen, 0.22, 0.06, dark, cx, 0.34, sz * 0.96));
      for (const bx of [-1.75, 1.75]) {
        group.add(box(1.1, 0.18, 1.5, dark, cx + bx, 0.14, 0));
        for (const wz of [-0.82, 0.82]) for (const wx of [-0.36, 0.36]) {
          group.add(cyl(0.18, 0.18, 0.12, 12, matChrome, cx + bx + wx, 0.16, wz, Math.PI / 2));
        }
      }
      // Walk-in cabin floor & dark carpeted center aisle
      group.add(box(carLen, 0.08, hw * 1.88, pearl, cx, 0.38, 0));
      cabin.fit(group,cx,carLen,hw);

      // Lower side walls, crimson livery stripe, and upper eaves
      for (const sz of [-hw, hw]) {
        group.add(box(carLen, 0.48, 0.08, pearl, cx, 0.66, sz));
        group.add(box(carLen, 0.08, 0.09, crimson, cx, 0.86, sz * 1.005));
        group.add(box(carLen, 0.32, 0.08, pearl, cx, 1.84, sz));
        // Existing outer pillars remain aligned with the interior ribbon.
        for (let p = 0; p <= 4; p++) {
          group.add(box(0.16, 0.82, 0.09, pearl, cx - carLen / 2 + 0.12 + p * ((carLen - 0.24) / 4), 1.30, sz));
        }
      }

      // Sculpted aerodynamic roof + warm interior ceiling LED strip + AC pods
      group.add(box(carLen, 0.12, hw * 1.84, pearl, cx, 2.04, 0));
      group.add(box(carLen * 0.96, 0.10, hw * 1.36, teal, cx, 2.13, 0));
      group.add(box(1.5, 0.12, 0.9, dark, cx, 2.22, 0));

      // Bulkhead end-walls (with central doorway arch) & flexible gangway bellows between cars
      for (const end of [-1, 1]) {
        if ((j === 0 && end === 1) || (j === 3 && end === -1)) continue;
        for (const sz of [-0.68, 0.68]) group.add(box(0.10, 1.56, 0.74, pearl, cx + end * (carLen / 2 - 0.05), 1.18, sz));
        group.add(box(0.10, 0.32, 0.64, pearl, cx + end * (carLen / 2 - 0.05), 1.80, 0));
      }
      if (j < 3) cabin.gangway(group,cx-pitch/2);

      // Roof diamond pantograph on Coach 2
      if (j === 1) {
        const px = cx;
        group.add(box(0.85, 0.06, 0.85, dark, px, 2.28, 0));
        group.add(rail([px - 0.3, 2.30, -0.3], [px + 0.15, 2.66, -0.25], 0.028, matChrome));
        group.add(rail([px - 0.3, 2.30, 0.3], [px + 0.15, 2.66, 0.25], 0.028, matChrome));
        group.add(rail([px + 0.15, 2.66, -0.25], [px - 0.18, 2.96, -0.25], 0.026, matChrome));
        group.add(rail([px + 0.15, 2.66, 0.25], [px - 0.18, 2.96, 0.25], 0.026, matChrome));
        group.add(box(0.14, 0.05, 1.15, matChrome, px - 0.18, 2.98, 0));
      }
    }

    // Sculpted Shinkansen duckbill nose cones at both ends (+X front & -X tail)
    for (const [baseX, dir] of [[carLen / 2, 1], [-3 * pitch - carLen / 2, -1]]) {
      const group=coachSpace(dir>0?0:3);
      const stations = [
        [0.0, 1.12, 2.08, 0.20],
        [0.9, 1.06, 1.88, 0.22],
        [1.9, 0.92, 1.48, 0.24],
        [2.9, 0.70, 1.02, 0.25],
        [3.8, 0.44, 0.64, 0.27],
        [4.4, 0.18, 0.42, 0.29]
      ];
      for (let s = 0; s < stations.length - 1; s++) {
        const [x0, w0, t0, b0] = stations[s], [x1, w1, t1, b1] = stations[s + 1];
        const cx0 = baseX + dir * x0, cx1 = baseX + dir * x1;
        // Left & right tapered hull cheeks + top deck + underbelly
        const ptsTop = [[cx0, t0, -w0 * 0.72], [cx0, t0, w0 * 0.72], [cx1, t1, w1 * 0.72], [cx1, t1, -w1 * 0.72]];
        group.add(panel(dir > 0 ? ptsTop : [...ptsTop].reverse(), s < 2 ? teal : pearl));
        for (const side of [-1, 1]) {
          const ptsSide = [[cx0, b0, side * w0], [cx0, t0 * 0.78, side * w0 * 0.92], [cx1, t1 * 0.78, side * w1 * 0.92], [cx1, b1, side * w1]];
          group.add(panel(dir * side > 0 ? [...ptsSide].reverse() : ptsSide, pearl));
          const ptsShoulder = [[cx0, t0 * 0.78, side * w0 * 0.92], [cx0, t0, side * w0 * 0.72], [cx1, t1, side * w1 * 0.72], [cx1, t1 * 0.78, side * w1 * 0.92]];
          group.add(panel(dir * side > 0 ? [...ptsShoulder].reverse() : ptsShoulder, s < 2 ? cockpitGlass : pearl));
        }
      }
      // Real framed windshield in the nose opening; no floating canopy prism.
      group.add(box(0.32, 0.18, 0.34, pearl, baseX + dir * 4.42, 0.35, 0));
      cabin.windshield(group,baseX,dir);
      const ltMat = dir > 0 ? headGlow : tailGlow;
      for (const lz of [-0.56, 0.56]) {
        group.add(box(0.28, 0.12, 0.22, ltMat, baseX + dir * 3.15, 0.86, lz));
      }
    }
    // Legacy service stays batched as a single consist; only the Metropolis
    // loop needs independent batches per coach to align with the hand-laid rails.
    if(articulated)coachParts.forEach(part=>batchFittings(part));else batchFittings(root);
    return root;
  }
  if(!train)car(0,false);
  if (train) {
    buildExpressArtwork(group);
    buildMetroCoachArt=()=>buildExpressArtwork(new THREE.Group(),true);
    const fleet = [
      { axis: 'x', dir: 1, coord: 34, lane: 81.5, y: 20.12 },
      { axis: 'x', dir: 1, coord: -260, lane: 81.5, y: 20.12 },
      { axis: 'x', dir: -1, coord: 280, lane: 88.5, y: 20.12 },
      { axis: 'x', dir: -1, coord: -80, lane: 88.5, y: 20.12 },
      { axis: 'z', dir: 1, coord: 0, lane: 81.5, y: 27.12 },
      { axis: 'z', dir: 1, coord: -240, lane: 81.5, y: 27.12 },
      { axis: 'z', dir: -1, coord: 260, lane: 88.5, y: 27.12 },
      { axis: 'z', dir: -1, coord: 80, lane: 88.5, y: 27.12 }
    ];
    fleet.forEach((cfg, idx) => {
      const g = idx === 0 ? group : group.clone();
      g.position.set(cfg.axis === 'x' ? cfg.coord : cfg.lane, cfg.y, cfg.axis === 'x' ? cfg.lane : cfg.coord);
      g.rotation.y = cfg.axis === 'x' ? (cfg.dir > 0 ? 0 : Math.PI) : (cfg.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
      scene.add(g);
      rollingStock.push({
        group:g,train:true,axis:cfg.axis,dir:cfg.dir,metroHome:{x:cfg.coord,dir:cfg.dir},
        speed:14,wait:0,
        nextSt: getNextExpressStation(cfg.axis, cfg.coord, cfg.dir)
      });
    });
    function boardTrainObj(chosen) {
      if (!chosen) return;
      startExp('foot'); toggleInventory(false);
      riding = chosen;
      trainCamManual = false;
      state.camFirstPerson = false;
      state.orbitYaw = chosen.group.rotation.y - Math.PI / 2 + 0.24;
      state.yaw = chosen.axis === 'z' ? (chosen.dir > 0 ? Math.PI : 0) : (chosen.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
      state.pitch = 0.04;
      updateModeUI();
      const lineTag = `${chosen.axis === 'x' ? 'E-W' : 'N-S'} ${chosen.dir > 0 ? (chosen.axis === 'x' ? 'EASTBOUND' : 'SOUTHBOUND') : (chosen.axis === 'x' ? 'WESTBOUND' : 'NORTHBOUND')}`;
      showPrompt(`SHINKANSEN (${lineTag}) · V=CAM · E=EXIT`, 3);
    }
    const boardTrain = () => {
      if(metroRailEnabled()){warpToMetroStation();return;}
      const trains = rollingStock.filter(r => r.train);
      let chosen = trains[0];
      if (riding && riding.train) {
        chosen = trains[(trains.indexOf(riding) + 1) % trains.length];
      } else {
        let bestD = Infinity;
        for (const t of trains) {
          const d = Math.hypot(t.group.position.x - state.px, t.group.position.z - state.pz);
          if (d < bestD) { bestD = d; chosen = t; }
        }
      }
      boardTrainObj(chosen);
    };
    const renderTrainList = () => {
      const grid = document.getElementById('train-list-grid');
      if (!grid) return;
      const trains = rollingStock.filter(r => r.train);
      grid.innerHTML = '';
      trains.forEach((tr, idx) => {
        const p = tr.group.position;
        const axis = tr.axis || 'x';
        const dirName = axis === 'x' ? (tr.dir > 0 ? 'EASTBOUND →' : 'WESTBOUND ←') : (tr.dir > 0 ? 'SOUTHBOUND ↓' : 'NORTHBOUND ↑');
        const nextSt = tr.nextSt || getNextExpressStation(axis, p[axis], tr.dir);
        const distM=Math.max(0,Math.round(railDistanceToNext(tr)));
        const spdKmh = Math.round(Math.abs(tr.speed) * 3.6);
        const isRiding = riding === tr;
        const row = document.createElement('div');
        row.className = 'train-row' + (isRiding ? ' active' : '');
        row.innerHTML = `
          <div class="train-meta">
            <div class="train-name">SHINKANSEN #${idx + 1} · ${axis === 'x' ? 'E–W' : 'N–S'} ${dirName}</div>
            <div class="train-sub">POS: (${Math.round(p.x)}, ${Math.round(p.y)}, ${Math.round(p.z)}) · NEXT: ${nextSt.name} (${distM}M) · ${spdKmh} KM/H</div>
          </div>
          <span class="train-badge">${isRiding ? 'RIDING' : metroRailEnabled()?'GO TO PLATFORM':'BOARD'}</span>
        `;
        row.onclick = () => {
          document.getElementById('train-list-modal').classList.remove('open');
          if(metroRailEnabled())warpToMetroStation(tr.axis);
          else boardTrainObj(tr);
        };
        grid.appendChild(row);
      });
    };
    const toggleTrainList = (force) => {
      const modal = document.getElementById('train-list-modal');
      if (!modal) return;
      const next = typeof force === 'boolean' ? force : !modal.classList.contains('open');
      if(next){
        releaseControls();
        if(document.pointerLockElement)document.exitPointerLock();
        renderTrainList();
      }
      modal.classList.toggle('open',next);
    };
    document.getElementById('btn-train-list')?.addEventListener('click', () => { document.body.classList.remove('menu-open'); toggleTrainList(true); });
    document.getElementById('gauge-trains-btn')?.addEventListener('click', () => toggleTrainList(true));
    document.getElementById('train-list-close')?.addEventListener('click', () => toggleTrainList(false));
    document.getElementById('ride-train').onclick = boardTrain;
    document.getElementById('btn-veh-train').onclick = boardTrain;
  } else {
    group.position.set(16, 21, 81.5); scene.add(group);
    const stock = { group, train: false, dir: 1, speed: 2 }; rollingStock.push(stock);
    document.getElementById('ride-cart').onclick = () => {
      startExp('foot'); toggleInventory(false); riding = stock;
      updateModeUI();
      showPrompt('RIDING MINECART · E OR EXIT TO LEAVE', 3);
    };
  }
}
function boardExpress(){
  if(state.mode!=='foot')return false;
  let best = null, bestD = 24;
  for (const r of rollingStock) {
    if (!r.train) continue;
    const p = r.group.position;
    if (Math.abs(state.py - p.y) > 6) continue;
    const d = Math.hypot(state.px - p.x, state.pz - p.z);
    if (d < bestD) { bestD = d; best = r; }
  }
  if (!best) return false;
  riding = best; state.camFirstPerson = false; updateModeUI(); showPrompt('INSIDE SHINKANSEN · V=CAM · E=EXIT', 2.5); return true;
}
function leaveRail(){
  if(!riding)return false;
  if(riding.train&&metroRailEnabled())return useMetroTrainAction();
  state.pz=riding.group.position.z+1.8;state.vy=0;riding=null;updateModeUI();return true;
}
function tickRail(dt){
  const metro=metroRailEnabled();
  if(metroLoopArt)metroLoopArt.visible=metro;
  for(const r of rollingStock){
    const p=r.group.position;
    if(!r.train && riding!==r && Math.abs(camera.position.x-p.x)+Math.abs(camera.position.z-p.z)>125)continue;
    if(r.train){
      if(r.loop){
        setMetroLoopStockActive(r,metro);
        if(metro){stepMetroLoop(r.loop,metroLineStops,dt,metroCoastalFleet);placeMetroLoopStock(r);continue;}
      }
      if(r.wait>0){r.wait-=dt;continue;}
      const axis = r.axis || 'x';
      const curPos = p[axis];
      if (!r.nextSt) r.nextSt = getNextExpressStation(axis, curPos, r.dir);
      const remain = Math.abs(r.nextSt.pos - curPos);
      r.speed = Math.min(56, Math.sqrt(36 * remain) + 2, r.speed + 18 * dt);
      const advance = Math.min(remain, dt * r.speed);
      p[axis] += r.dir * advance;
      if (advance >= remain) {
        if ((r.dir > 0 && p[axis] >= 404) || (r.dir < 0 && p[axis] <= -404)) {
          r.dir *= -1;
          const lane = r.dir > 0 ? 81.5 : 88.5;
          if (axis === 'x') p.z = lane; else p.x = lane;
          r.group.rotation.y = axis === 'x' ? (r.dir > 0 ? 0 : Math.PI) : (r.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        }
        r.nextSt = getNextExpressStation(axis, p[axis], r.dir);
        r.wait = 2.5;
        r.speed = 0;
      }
      continue;
    }
    const rail=x=>{const id=getBlock(x,20,p.z);return id>=B.RAIL&&id<=B.BRAKE_RAIL?id:0;};
    if(!rail(p.x))continue;
    const speed=rail(p.x)===B.BOOST_RAIL?10:rail(p.x)===B.BRAKE_RAIL?1.5:r.train?5:3;
    r.speed+=(speed-r.speed)*(1-Math.exp(-3*dt));
    const next=p.x+r.dir*r.speed*dt;
    if(!rail(next+(r.dir>0?1:-1)*(r.dir<0&&r.train?4.5:1)))r.dir*=-1;
    else p.x=next;
  }
  if(riding){
    const p=riding.group.position;
    if(riding.train){
      const rot = riding.group.rotation.y;
      state.px = p.x - 0.6 * Math.cos(rot) + 0.36 * Math.sin(rot);
      state.py = p.y + 0.08;
      state.pz = p.z + 0.6 * Math.sin(rot) + 0.36 * Math.cos(rot);
      state.vy = 0;
      const spdKmh = Math.round(Math.abs(riding.speed) * 3.6);
      const axis = riding.axis || 'x';
      const targetSt = riding.nextSt || getNextExpressStation(axis, p[axis], riding.dir);
      const distM=Math.max(0,Math.round(railDistanceToNext(riding)));
      const arrow = axis === 'x' ? (riding.dir > 0 ? '→' : '←') : (riding.dir > 0 ? '↓' : '↑');
      const nextSt = riding.wait > 0
        ? `BOARDING · DEPARTING IN ${Math.ceil(riding.wait)}S`
        : `${targetSt.name} (${distM}M) ${arrow}`;
      updateGauge(riding.loopActive?'COASTAL LOOP':`SHINKANSEN ${axis === 'x' ? 'E-W' : 'N-S'}`, Math.min(1, Math.abs(riding.speed) / 56), `${spdKmh} KM/H`, `NEXT: ${nextSt} · V=CAM · E=EXIT`);
    }else{
      state.px=p.x; state.py=p.y+.6; state.pz=p.z; state.vy=0;
    }
  }
}
const plazaMobs=[];
for(let i=0;i<(standardEarth?12:0);i++){
  const mob=new THREE.Group(), kind=i%3;
  const color=[0x81c64c,0xac87e4,0xf1dbc0][kind];
  animalPart(mob,color,0,.65,0,1,kind===0?.72:1,.9);
  for(const side of [-1,1]){
    animalPart(mob,0x302735,side*.22,.8,.46,.12,.13,.06);
    if(kind===1)animalPart(mob,color,side*.25,1.38,0,.16,.6,.18);
    if(kind===2)animalPart(mob,0x865738,side*.46,1.15,0,.18,.35,.22);
  }
  mob.userData.wake=0;scene.add(mob);plazaMobs.push(mob);
}
function updatePlazaMobs(t){
  plazaMobs.forEach((m,i)=>{
    const center=i<6?549:-475;
    m.visible=t>=m.userData.wake && Math.abs(camera.position.x-center)<100 && Math.abs(camera.position.z-37)<100;
    if(!m.visible)return;
    const angle=t*(.14+.01*(i%3))+i*1.7;
    m.position.set(center+21*Math.cos(angle),21+Math.abs(Math.sin(t*3+i))*.35,37+21*Math.sin(angle));
    m.rotation.y=-angle;
  });
}
const _tmpWing = new THREE.Vector3();
let stockedVillage=false;
let lastLookHit = null;
const radarCvs = document.getElementById('minimap-cvs');
const radarCtx = radarCvs ? radarCvs.getContext('2d') : null;
const minimapBoxEl = document.getElementById('minimap-box');
const radarPoiEl = document.getElementById('radar-poi');
const radarThreatsEl = document.getElementById('radar-threats');
const promptBannerEl = document.getElementById('prompt-banner');
const redstoneTipEl = document.getElementById('redstone-tip');
const hitVignetteEl = document.getElementById('hit-vignette');
let lastInspectKey = '';
const RADAR_SCALES = [0.055, 0.11, 0.028];
const RADAR_LABELS = ['1X', '2X', '0.5X'];
let radarZoomIdx = 0, radarHeadingUp = true;
document.getElementById('radar-zoom')?.addEventListener('click', (e) => {
  e.stopPropagation();
  radarZoomIdx = (radarZoomIdx + 1) % RADAR_SCALES.length;
  e.currentTarget.textContent = RADAR_LABELS[radarZoomIdx];
});
document.getElementById('radar-rot')?.addEventListener('click', (e) => {
  e.stopPropagation();
  radarHeadingUp = !radarHeadingUp;
  e.currentTarget.textContent = radarHeadingUp ? 'HDG' : 'N-UP';
});
const RADAR_POIS = landscape?[]:ruralWorld?[{...starterVillage,c:'#86e9ad',l:starterVillage.name}]:[
  { x: 12, z: 12, c: '#FF4D1C', l: 'DT' },
  { x: 1263, z: 1466, c: '#38bdf8', l: 'NY' },
  { x: 1326, z: 2083, c: '#a78bfa', l: 'FC' },
  { x: -1344, z: -1312, c: '#f472b6', l: 'SB' },
  { x: 2336, z: 544, c: '#34d399', l: 'WW' },
  { x: 12, z: 524, c: '#22d3ee', l: 'TK' },
  { x: 12, z: -499, c: '#4ade80', l: 'EC' },
  { x: 524, z: 524, c: '#fb923c', l: 'RV' },
  { x: -492, z: -424, c: '#fbbf24', l: 'PY' },
  { x: 100, z: 20, c: '#60a5fa', l: 'HB' }
];
async function warpPoint(point,active){
  if(lightworksRiding())throw Error('Exit the Lightworks lift at a floor first.');
  if(ruralWorld||state.gameMode!=='creative')throw Error('Travel is available in Creative.');
  const x=Math.floor(point.x),z=Math.floor(point.z);
  const bounds=activePlayBounds();
  if(!Number.isSafeInteger(x)||!Number.isSafeInteger(z)||Math.max(Math.abs(x),Math.abs(z))>1e6||
    bounds!==LEGACY_PLAY_BOUNDS&&!insidePlayBounds(bounds,x+.5,z+.5,1.1))
    throw Error('Destination outside world bounds.');
  if(standardEarth)for(const [id,d] of Object.entries(PACK_DEFS)){
    if(x>=d.x0&&x<d.x1&&z>=d.z0&&z<d.z1&&!await ensureCityPack(id))throw Error('City unavailable. Tap Travel here to retry.');
  }
  if(!active())return;
  if(lightworksRiding())throw Error('Exit the Lightworks lift at a floor first.');
  const y=getTopGroundY(x,z);
  if(y<=WATER_Y||y>=H-1||!isSolid(x,y-1,z)||boxCollidesWorld(x+.5,y+.02,z+.5,.32,1.75))
    throw Error('No safe landing. Choose a clear spot on land.');
  riding=null;
  if(state.mode!=='foot')enterMode('foot');
  Object.assign(state,{px:x+.5,py:y+.02,pz:z+.5,vx:0,vy:0,vz:0});
  buildChunkNow(Math.floor(x/CHUNK),Math.floor(z/CHUNK));
  queueAutoSave();showPrompt(point.name,2);
}
const travel = createTravelMap({
  realm:()=>activeRealm,
  terrain:getTerrainInfo,
  fleet:()=>standardEarth?vehicleList.map(v=>({x:v.pos.x,z:v.pos.z,name:v.name||v.type})):[],
  warp:ruralWorld?null:warpPoint,
  villages:()=>ruralWorld&&villageGeneration>=2?Object.keys(survivalData.towns).filter(id=>id!=='0,0').map(id=>{
    const [a,b]=id.split(',').map(Number);
    const {x,z,name}=townAt(a*272,b*272);
    return {x,z,name:name+' ('+x+', '+z+')'};
  }):[],
  landmarks: landscape?[]:ruralWorld?[starterVillage]:Object.entries(travelSpots).map(([key, [x,,z]]) => {
    const names = {helix:'Helix Gate',aurora:'Aurora Pavilion',archive:'Seed Archive',meridian:'Meridian Spire',orbit:'Orbit Hall',city:'Downtown', midtown:'Midtown', futurecity:'Future City', shibuya:'Shibuya',
      worldofworlds:'World of Worlds', tokyo:'Cyber Tokyo', ecocity:'Eco City', hotels:'Grand Hotels'};
    return {x, z, name: names[key] || key[0].toUpperCase() + key.slice(1)};
  }),
  stops: !standardEarth?[]:[...RAIL_STATIONS.map(p => ({...p,z:93})), ...NS_RAIL_STATIONS.map(p => ({...p,x:93}))],
  storageKey:slotId?SAVE_KEY+'-navigation':ruralWorld?'ve_rural_navigation_v1':undefined,
  initial:savedNavigation,onChange:value=>{savedNavigation=value;if(state.started)queueAutoSave();},
  releaseControls
});
let lastRadarMs = 0;
function updateRadar(fx, fz, yaw, now) {
  if (!radarCtx || now - lastRadarMs < 95 || !minimapBoxEl) return;
  lastRadarMs = now;
  const target=travel.update(fx,fz,yaw,state.harborJob,state.gameMode==='survival'?survivalWorld.eventPoint():null);
  if (minimapBoxEl.classList.contains('is-collapsed')) return;
  const W = radarCvs.width || 164, half = W * 0.5, scale = RADAR_SCALES[radarZoomIdx];
  const rotAng = radarHeadingUp ? yaw : 0;
  const cosR = Math.cos(rotAng), sinR = Math.sin(rotAng);
  const toScreen = (wx, wz) => {
    const dx = (wx - fx) * scale, dz = (wz - fz) * scale;
    return [half + dx * cosR - dz * sinR, half + dx * sinR + dz * cosR];
  };

  radarCtx.clearRect(0, 0, W, W);
  // Circular clip & range rings
  radarCtx.save();
  radarCtx.beginPath(); radarCtx.arc(half, half, half - 1, 0, Math.PI * 2); radarCtx.clip();

  // Animated radar sweep sector
  const sweep = (now * 0.0022) % (Math.PI * 2);
  radarCtx.fillStyle = 'rgba(56, 189, 248, 0.09)';
  radarCtx.beginPath();
  radarCtx.moveTo(half, half);
  radarCtx.arc(half, half, half - 2, sweep, sweep + 0.45);
  radarCtx.closePath();
  radarCtx.fill();

  // Range rings + crosshairs
  radarCtx.strokeStyle = 'rgba(148,163,184,0.14)';
  radarCtx.lineWidth = 1;
  radarCtx.beginPath();
  radarCtx.arc(half, half, half * 0.35, 0, Math.PI * 2);
  radarCtx.arc(half, half, half * 0.68, 0, Math.PI * 2);
  radarCtx.moveTo(half, 0); radarCtx.lineTo(half, W);
  radarCtx.moveTo(0, half); radarCtx.lineTo(W, half);
  radarCtx.stroke();

  if(!ruralWorld){
  radarCtx.save();
  radarCtx.translate(half, half);
  radarCtx.rotate(rotAng);
  const hwY = (0 - fz) * scale, hwX = (0 - fx) * scale;
  radarCtx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  radarCtx.lineWidth = 2;
  radarCtx.beginPath();
  radarCtx.moveTo(-W, hwY); radarCtx.lineTo(W, hwY);
  radarCtx.moveTo(hwX, -W); radarCtx.lineTo(hwX, W);
  radarCtx.stroke();
  radarCtx.lineWidth = 1.5;
  radarCtx.strokeStyle = 'rgba(20, 184, 166, 0.72)';
  const ry = (84.5 - fz) * scale;
  radarCtx.beginPath(); radarCtx.moveTo(-W, ry); radarCtx.lineTo(W, ry); radarCtx.stroke();
  radarCtx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
  const rxLine = (84.5 - fx) * scale;
  radarCtx.beginPath(); radarCtx.moveTo(rxLine, -W); radarCtx.lineTo(rxLine, W); radarCtx.stroke();
  radarCtx.restore();
  }

  // Shinkansen trains
  for (const r of rollingStock) {
    if (!r.train) continue;
    const [tx, tz] = toScreen(r.group.position.x, r.group.position.z);
    if (tx >= 2 && tx <= W - 2 && tz >= 2 && tz <= W - 2) {
      radarCtx.fillStyle = r === riding ? '#ffffff' : '#2dd4bf';
      radarCtx.fillRect(tx - 2, tz - 2, 4, 4);
    }
  }

  // Live Mob Blips (red = hostile, green = villager, cyan = iron golem)
  let hostileCount = 0;
  if (mobSys) {
    for (let i = 0; i < mobSys.mobs.length; i++) {
      const m = mobSys.mobs[i];
      if (!m.alive) continue;
      if (m.hostile) hostileCount++;
      const [mx, mz] = toScreen(m.pos.x, m.pos.z);
      const d = Math.hypot(mx - half, mz - half);
      if (d > half - 4) continue;
      radarCtx.fillStyle = m.hostile ? '#ef4444' : (m.defender ? '#22d3ee' : '#4ade80');
      radarCtx.beginPath();
      radarCtx.arc(mx, mz, m.hostile ? 2.6 : 2.1, 0, Math.PI * 2);
      radarCtx.fill();
    }
  }

  for (const v of ruralWorld?[]:vehicleList) {
    const [vx, vy] = toScreen(v.pos.x, v.pos.z);
    if (Math.hypot(vx - half, vy - half) <= half - 4) {
      radarCtx.fillStyle = '#fde047';
      radarCtx.fillRect(vx - 2, vy - 2, 4, 4);
    }
  }

  // Landmarks & Cities + nearest POI readout
  radarCtx.font = 'bold 8px monospace';
  let nearPoi = RADAR_POIS[0], nearDist = Infinity;
  for (const p of RADAR_POIS) {
    const distM = Math.hypot(p.x - fx, p.z - fz);
    if (distM < nearDist) { nearDist = distM; nearPoi = p; }
    const [px, py] = toScreen(p.x, p.z);
    const cl = Math.hypot(px - half, py - half);
    const maxR = half - 10;
    const sx = cl > maxR ? half + (px - half) * (maxR / cl) : px;
    const sy = cl > maxR ? half + (py - half) * (maxR / cl) : py;
    radarCtx.fillStyle = p.c;
    radarCtx.fillRect(sx - 2.5, sy - 2.5, 5, 5);
    radarCtx.fillText(p.l, sx + 4, sy + 3);
  }

  // Compass labels (N / E / S / W)
  radarCtx.font = 'bold 9px monospace';
  radarCtx.textAlign = 'center'; radarCtx.textBaseline = 'middle';
  const cR = half - 8;
  for (const [lbl, ang, col] of [['N', -Math.PI / 2, '#f97316'], ['E', 0, '#94a3b8'], ['S', Math.PI / 2, '#94a3b8'], ['W', Math.PI, '#94a3b8']]) {
    const a = ang + rotAng;
    radarCtx.fillStyle = col;
    radarCtx.fillText(lbl, half + Math.cos(a) * cR, half + Math.sin(a) * cR);
  }
  radarCtx.textAlign = 'start'; radarCtx.textBaseline = 'alphabetic';

  // Player directional arrow
  radarCtx.save();
  radarCtx.translate(half, half);
  if (target) {
    const [tx,tz] = toScreen(target.x,target.z);
    const dx = tx-half, dz = tz-half;
    const k = Math.min(1,(half-10)/Math.max(1,Math.hypot(dx,dz)));
    radarCtx.fillStyle = '#ffd77a';
    radarCtx.beginPath();
    radarCtx.arc(dx*k,dz*k,4,0,Math.PI*2);
    radarCtx.fill();
  }
  radarCtx.rotate(radarHeadingUp ? 0 : -yaw);
  radarCtx.fillStyle = '#ffffff';
  radarCtx.beginPath();
  radarCtx.moveTo(0, -6); radarCtx.lineTo(4, 4); radarCtx.lineTo(0, 2); radarCtx.lineTo(-4, 4);
  radarCtx.closePath(); radarCtx.fill();
  radarCtx.restore();
  radarCtx.restore();

  if (radarPoiEl) radarPoiEl.textContent = `${nearPoi.l} ${Math.round(nearDist)}m`;
  if (radarThreatsEl) radarThreatsEl.textContent = `${hostileCount} HOSTILE`;
}

const photoTick=installPhoto({
  renderer,scene,camera,state,release:releaseControls,hide:[handGroup,selBox],
  allowed:()=>state.started&&!state.loading&&!state.invOpen&&!needs.ended&&!challenges.active&&!buildPending&&!document.querySelector('dialog[open]'),
  creative:()=>state.gameMode==='creative',
  lighting:(position,time,wet)=>{
    const original=state.timeOfDay;
    const focus=position??(state.mode==='foot'?_focusVec.set(state.px,state.py,state.pz):currentVehicle().pos);
    try{
      state.timeOfDay=time??original;
      updateAtmosphere(0,focus);
      rainMesh.visible=wet??state.raining;
      if(wet){rainMesh.material.color.setHex(0xaed4ff);rainMesh.material.opacity=.45;}
      if(rainMesh.visible){
        sunLight.intensity*=.55;scene.fog.color.multiplyScalar(.72);
        for(let i=0;i<RAIN_COUNT;i++){
          const drop=rainDrops[i];
          dummy.position.set(focus.x+drop.ox,focus.y+drop.y,focus.z+drop.oz);
          dummy.scale.set(1,1,1);dummy.updateMatrix();rainMesh.setMatrixAt(i,dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate=true;
      }
    }finally{state.timeOfDay=original;}
  }
});
function animate() {
  requestAnimationFrame(animate);
  diagnostics(performance.now(),workerInFlight.size+pendingMeshUploads.size+chunkBuildQueue.length);
  const elapsed=clock.getDelta(),dt=Math.min(.04,elapsed),t=clock.elapsedTime;
  const brPlay=state.started&&!state.loading&&brMatch?.active&&brMatch.phase==='combat';
  if(!brPlay){if(brFrameBudget.reset())resizeBrPlayfield();}
  else if(!blocked()&&brFrameBudget.observe(elapsed*1000))resizeBrPlayfield();
  if(preparingGate)return;
  if(state.started&&!state.loading&&((carArena?.active&&(carArena.paused||carArena.ended||blocked()))||
    (brMatch?.active||racingCtrl?.active||creativeSandbox?.active)&&blocked())){
    brVehicleEntry?.clear();
    if(brMatch?.active)brPressBuffer.clear();
    audio.updateEngine('foot',0);
    if(brMatch?.phase==='ended'&&!document.hidden)brMatch.watch(dt,t);
    clock.elapsedTime-=elapsed;return;
  }
  if(photoTick(dt)){brVehicleEntry?.clear();clock.elapsedTime-=elapsed;return;}
  if(challenges.active){challenges.tick(dt);return;}
  if(!state.started&&!state.loading){brVehicleEntry?.clear();return;}
  if(ruralWorld&&needs.ended&&state.started&&!state.loading){
    if(!spectate){
      releaseControls();
      avatar.visible=handGroup.visible=selBox.visible=false;
      spectate=createSpectator({camera,position:new THREE.Vector3(state.px,state.py,state.pz),
        menu:()=>location.assign(location.pathname),backup:()=>document.getElementById('world-export').click()});
    }
    spectate(dt);
    const p=camera.position;
    flushPendingMeshUploads(Math.floor(p.x/CHUNK),Math.floor(p.z/CHUNK),4,null);
    updateInfiniteChunks(p.x,p.z,null,0);
    updateAtmosphere(0,p);
    if(composer)composer.render();else renderer.render(scene,camera);
    return;
  }
  if(state.started&&!state.loading&&(document.querySelector('.settings-sheet[open]')||
    ruralWorld&&(document.hidden||state.invOpen||survivalWorld.paused()||
    document.querySelector('#travel-map[open],#craft-modal.open,#chest-modal.open')))){
    if(composer)composer.render();else renderer.render(scene,camera);
    return;
  }
  if(standardEarth&&!activeCustomMap&&!brMatch?.active&&!racingCtrl?.active)updatePlazaMobs(t);
  else for(const m of plazaMobs)m.visible=false;
  if(activeCustomMap){bayLife.visible=false;buoy.visible=false;}
  tickFuses(dt);
  if(state.gameMode==='creative')creativeBlastFx.tick(dt);else creativeBlastFx.reset();
  if(standardEarth&&!brMatch?.active&&!racingCtrl?.active)updateBayLife(t);
  waterUniforms.uTime.value = t;
  if (state.bumpCd > 0) state.bumpCd -= dt;
  promptTimer = Math.max(0, promptTimer - dt);
  const canBoard=state.started&&state.mode==='foot'&&!state.invOpen&&!brMatch?.active;
  const lift=canBoard&&nearestLift();
  const nearby=canBoard&&findNearestVehicle();
  if(creativeSandbox?.active)document.body.classList.toggle('sb-nearby',Boolean(nearby||lift));
  if (promptTimer === 0 && promptBannerEl) {

    promptBannerEl.classList.toggle('show', Boolean(lift||nearby)&&!(creativeSandbox?.active&&IS_MOBILE));
    const hint = lift?(IS_MOBILE?'TAP ACTION':'PRESS E')+' FOR ELEVATOR':nearby ? `${IS_MOBILE?'TAP ENTER':'PRESS E TO ENTER'} ${nearby.name}` : '';
    if (promptBannerEl.textContent !== hint) promptBannerEl.textContent = hint;
  }

  tankRecoveryControls.sync();
  tickRail(dt);
  updateMetroTrainHud();
  if(creativeTowerLift&&(creativeTowerLift.activeNearby||creativeTowerLift.riding||creativeTowerLiftTerrain&&
      Math.abs(state.px-towerShaft.x)<32&&Math.abs(state.pz-towerShaft.z)<32))creativeTowerLift.tick(dt);
  if(creativeLightworksFreight)creativeLightworks?.tick(dt);
  let curSpeed = 0;
  if(state.started&&state.mode==='foot'&&phantomPhase.state.mode==='cooldown'&&!state.invOpen&&!blocked())phantomPhase.tickCooldown(dt);
  if (state.started && !state.invOpen && !fieldLife.paused()) {
    if (brMatch?.active && (brMatch.phase === 'plane' || brMatch.phase === 'skydive')) {
      curSpeed = brMatch.phase === 'plane' ? 28 : 16;
      // Pose after the flight simulation updates the camera target.
    } else if (state.mode === 'foot' && !riding) {
      if (avatar.rotation.x !== 0) avatar.rotation.x = 0;
      footAim.advance(dt);
      if(brMatch?.active){
        if(canBrFire())brPressBuffer.tick(performance.now(),brActiveWeapon(),brMatch.fireDelay,primaryAction);
        else brPressBuffer.clear();
        if(footAim.pressed())primaryAction();
      }else if(creativeSandbox?.active&&footAim.pressed())primaryAction();
      if((!creativeTowerLiftTerrain||!creativeTowerLift?.riding)&&!lightworksRiding())curSpeed=updateFoot(dt);
    }
    else if (state.mode === 'car') curSpeed = updateCar(dt);
    else if (state.mode === 'tank' && activeTank) {
      footAim.advance(dt);
      const acc = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touchState.joyY;
      const stIn = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) - touchState.joyX;
      (brMatch?.active ? brMatch : creativeSandbox)?.updateTank?.(activeTank, dt, acc, stIn, state.orbitYaw, state.orbitPitch, driveActiveTank);
      if (footAim.pressed() || keys.Space || state.holdBtn === 0) primaryAction();
      curSpeed = Math.abs(activeTank.speed);
      updateGauge('M1X TITAN TANK', Math.min(1, curSpeed / 15.5), `${Math.round(curSpeed * 3.6)} KM/H`, `HP ${activeTank.hp}/${activeTank.maxHp} · FIRE CANNON`);
    }
    else if (state.mode === 'plane') curSpeed = updatePlane(dt);
    else if (state.mode === 'heli') curSpeed = updateHeli(dt);
    else if (state.mode === 'boat') curSpeed = updateBoat(dt, t);
  }

  const playable=activePlayBounds();
  state.px=clampPlayAxis(state.px,playable.halfX);
  state.pz=clampPlayAxis(state.pz,playable.halfZ);
  const curVeh=currentVehicle();
  if(curVeh&&state.mode!=='foot'){
    curVeh.pos.x=clampPlayAxis(curVeh.pos.x,playable.halfX);
    curVeh.pos.z=clampPlayAxis(curVeh.pos.z,playable.halfZ);
  }
  const focus = state.mode === 'foot' ? _focusVec.set(state.px, state.py, state.pz) : curVeh.pos;
  // The zone, loot and opponents must follow the occupied vehicle.
  if(curVeh && state.mode!=='foot' && (brMatch?.active||creativeSandbox?.active)){
    state.px=focus.x;state.py=focus.y;state.pz=focus.z;
    state.yaw=state.mode==='tank'?state.orbitYaw:curVeh.yaw;
  }
  const chunkHeading = riding && riding.train
    ? riding.group.rotation.y-Math.PI/2
    : brMatch?.phase==='plane'?brMatch.dropHeading
    : state.mode==='foot'&&(brMatch?.phase==='skydive'||state.flyMode)&&curSpeed>4?state.yaw
    : (state.mode !== 'foot' && curSpeed > 4 ? (state.mode === 'car'
      ? vehicles.car.travelYaw + (vehicles.car.speed < 0 ? Math.PI : 0)
      : curVeh.yaw) : null);
  const indoors=state.started&&!state.loading&&state.mode==='foot'&&!riding&&!racingCtrl?.active&&(!brMatch?.active||brMatch.phase==='combat')&&
    !(creativeTowerLiftTerrain&&creativeTowerLift?.moving)&&!(creativeLightworksFreight&&creativeLightworks?.moving);
  roomDetails.update(focus,activeCustomMap,indoors,dt,state.started&&!state.loading&&brMatch?.active&&brMatch.phase==="combat");
  const automaticDoors=brPlay&&!state.invOpen&&!doorTacticalMap?.classList.contains('open');
  const actionText=roomDetails.physics.tick(focus,indoors,dt,brMatch?.active?brMatch.bots:creativeSandbox?.bots,automaticDoors);
  doorAction.hidden=!actionText;
  if(actionText){
    const label=(IS_MOBILE?'':keyLabel('KeyE',state.gameMode==='survival'?'survival':'creative')+' · ')+actionText;
    if(doorAction.textContent!==label)doorAction.textContent=label;
  }
  checkProximityPacks(focus.x, focus.z, chunkHeading, curSpeed);
  const rpNow = getRenderRadii();
  const fastMoveNow = (state.mode === 'car' && curSpeed > 22) || state.mode === 'plane' || state.mode === 'heli';
  const baseLimit = state.loading ? 24 : ((riding && riding.train) || fastMoveNow ? Math.max(6, rpNow.upload) : rpNow.upload);
  // GPU buffer uploads occur later, during render. Avoid stacking a large batch on a slow frame.
  const uploadLimit = state.loading ? baseLimit : Math.min(baseLimit, dt > 0.023 ? 2 : 5);
  flushPendingMeshUploads(Math.floor(focus.x / CHUNK), Math.floor(focus.z / CHUNK), uploadLimit, chunkHeading);
  updateInfiniteChunks(focus.x, focus.z, chunkHeading, curSpeed);
  tickWorldLoader(performance.now());
  if(state.loading)return;

  waterMesh.position.y=(activeCustomMap?.waterY??WATER_Y)+.72;
  waterMesh.position.x = Math.floor(focus.x / 8) * 8;
  waterMesh.position.z = Math.floor(focus.z / 8) * 8;
  waterMesh.visible = (!activeCustomMap || (activeCustomMap.waterY ?? 0) > 0) && (!activeRealm||activeRealm.id==='ocean')&&worldTemplate!=='Skylands'&&!(camera.position.y < (activeCustomMap?.waterY??WATER_Y) + 0.65 && getBlock(Math.floor(camera.position.x), activeCustomMap?.waterY??WATER_Y, Math.floor(camera.position.z)) !== B.WATER);
  for (let i = 0; i < cloudCount; i++) {
    const c = cloudData[i];
    const span=960, windX=c.ox*2.25+t*1.1, worldZ=c.oz*2.25;
    dummy.position.set(windX+span*Math.round((focus.x-windX)/span),c.y,
      worldZ+span*Math.round((focus.z-worldZ)/span));
    dummy.scale.set(c.sx * 1.35, 5.2, c.sz * 1.35); dummy.updateMatrix(); cloudMesh.setMatrixAt(i, dummy.matrix);
  }
  cloudMesh.instanceMatrix.needsUpdate = true;

  if (focus.y < 140) {
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i]; b.ang += dt * b.spd;
      b.mesh.position.set(focus.x + Math.cos(b.ang) * b.rad, b.y + Math.sin(t * 1.4 + i) * 2.5, focus.z + Math.sin(b.ang) * b.rad);
      b.mesh.rotation.y = -b.ang; birdMixers[i].update(dt);
    }
  }

  const farmActive = !activeCustomMap && !brMatch?.active && !racingCtrl?.active && !ruralWorld;
  for(const m of mobs)m.mesh.visible=farmActive&&!(m.hiddenUntil>performance.now());
  const nearFarm = farmActive && (focus.x - 16) * (focus.x - 16) + (focus.z + 22) * (focus.z + 22) < 5625;
  if (nearFarm) {
    for (const m of mobs) {
      m.timer -= dt;
      if (m.timer <= 0) { m.timer = 1.5 + Math.random() * 3; m.moving = Math.random() > 0.35; m.yaw += (Math.random() - 0.5) * 2.2; }
      if (m.moving) {
        const nx = m.mesh.position.x - Math.sin(m.yaw) * 1.4 * dt, nz = m.mesh.position.z - Math.cos(m.yaw) * 1.4 * dt;
        const gy = getFloorUnder(nx, nz, m.mesh.position.y);
        if (gy > WATER_Y + 0.5 && Math.abs(gy - m.mesh.position.y) <= 1.2) { m.mesh.position.x = nx; m.mesh.position.z = nz; m.mesh.position.y = gy; }
        else m.yaw += Math.PI * 0.7;
        const sw = Math.sin(t * 7 + m.phase) * 0.45;
        m.legs[0].rotation.x = sw; m.legs[3].rotation.x = sw; m.legs[1].rotation.x = -sw; m.legs[2].rotation.x = -sw;
      }
      m.mesh.rotation.y = m.yaw;
    }
  }

  // Fast idle spin for helicopter so it never looks sluggish even while parked!
  if (state.mode !== 'heli') {
    vehicles.heli.mainRotor.rotation.y += 22 * dt;
    vehicles.heli.tailRotor.rotation.x += 34 * dt;
    vehicles.heli.blurDiscMat.opacity = 0.42;
  }
  if (state.mode !== 'boat') vehicles.boat.pos.y = (activeCustomMap?.waterY??WATER_Y) + 0.62 + Math.sin(t * 1.7) * 0.12;
  if (state.mode !== 'plane') {
    const p = vehicles.plane;
    const fy = Math.max((activeCustomMap?.waterY??WATER_Y) + 0.85, getFloorUnder(p.pos.x, p.pos.z, p.pos.y));
    if (p.pos.y > fy + 0.06) {
      p.speed *= Math.exp(-0.85 * dt);
      p.fallVy = (p.fallVy || 0) - 18 * dt;
      p.pitch = THREE.MathUtils.damp(p.pitch, -0.22, 2.5, dt);
      p.roll *= Math.exp(-3.0 * dt);
      const nx = p.pos.x - Math.sin(p.yaw) * p.speed * dt;
      const nz = p.pos.z - Math.cos(p.yaw) * p.speed * dt;
      if (!boxCollidesWorld(nx, p.pos.y + 0.15, p.pos.z, 2.2, 1.8)) p.pos.x = nx;
      if (!boxCollidesWorld(p.pos.x, p.pos.y + 0.15, nz, 2.2, 1.8)) p.pos.z = nz;
      p.pos.y = Math.max(fy + 0.02, p.pos.y + p.fallVy * dt);
      p.gearExtension = THREE.MathUtils.damp(p.gearExtension, 1, 3, dt);
      p.gear.visible = true; p.gear.position.y = 0.87 * (1 - p.gearExtension);
      p.mesh.rotation.order = 'YXZ'; p.mesh.rotation.set(p.pitch, p.yaw, p.roll);
    } else {
      p.fallVy = 0; p.pitch *= Math.exp(-6 * dt); p.roll *= Math.exp(-6 * dt);
      p.mesh.rotation.set(p.pitch, p.yaw, p.roll);
    }
  }

  let partsDirty = false;
  for (let i = 0; i < MAX_PART; i++) {
    const p = parts[i];
    if (p.life > 0) {
      p.vy -= 9.8 * dt; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.life > 0) {
        const sc = Math.max(0.01, (p.life / p.max) * p.s);
        dummy.position.set(p.x, p.y, p.z); dummy.scale.set(sc, sc, sc);
      } else {
        dummy.position.set(0, -999, 0); dummy.scale.set(0.001, 0.001, 0.001);
      }
      dummy.updateMatrix(); partMesh.setMatrixAt(i, dummy.matrix);
      partsDirty = true;
    }
  }
  if (partsDirty) partMesh.instanceMatrix.needsUpdate = true;

  // Tactical weapon hold-to-fire & crouch-slide
  if (state.mode === 'foot' && state.holdBtn === 0 && document.pointerLockElement === renderer.domElement && !state.invOpen) {
    if (brMatch?.active) {
      const aw = brMatch.loadout?.slots?.[brMatch.loadout.activeSlot];
      const wSp = aw ? BR_WEAPONS[aw.id] : null;
      if (wSp?.auto || wSp?.kind === 'melee') primaryAction();
    } else if (creativeSandbox?.active) {
      const wSp = BR_WEAPONS[creativeSandbox.weaponId];
      if (wSp?.auto || wSp?.kind === 'melee') primaryAction();
    }
  }
  const fieldPaused=fieldLife.paused()||survivalWorld.paused()||document.getElementById('travel-map').open||Boolean(document.querySelector('#craft-modal.open,#chest-modal.open'));
  if(standardEarth&&!brMatch?.active&&!racingCtrl?.active&&!creativeSandbox?.active&&state.started&&!state.loading&&!fieldPaused)fieldLife.update(focus,dt,t);
  survivalWorld.update(focus,fieldPaused?0:dt,t,state.started&&!state.loading&&state.gameMode==='survival',state.mode==='foot');
  if (state.started && !state.loading && !fieldPaused) {
    gardenSystem?.update(focus);
    if(ruralWorld&&!villageSystem&&!stockedVillage&&Math.hypot(focus.x,focus.z)<65){
      for(const [x,z] of [[4.5,5.5],[-4.5,8.5],[3.5,-12.5],[-4.5,-5.5]])mobSys.spawnMob('villager',x,z,26);
      stockedVillage=true;
    }
    if (brMatch?.active) {
      const mFwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touchState.joyY;
      const mStr = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touchState.joyX;
      brMatch.update(dt, t, state.mode, currentVehicle(), (v) => {
        if ((state.mode === 'car' && vehicles.car === v) || (state.mode === 'plane' && vehicles.plane === v) || (state.mode === 'heli' && vehicles.heli === v) || (state.mode === 'tank' && activeTank === v)) { enterMode('foot'); return true; }
        return false;
      }, (x, z) => ({ x: Math.max(-496, Math.min(496, x)), z: Math.max(-496, Math.min(496, z)) }), { fwd: mFwd, str: mStr });
    } else if(carArena?.active){
      carArena.tick(dt);
    } else if (racingCtrl?.active) {
      const thrHeld = Boolean(keys.KeyW || keys.ArrowUp || touchState.joyY < -0.2);
      const rc = racingCtrl.update(dt, t, vehicles.car, thrHeld);
      if (rc.locked) { vehicles.car.speed = 0; }
      else if(!vehicles.car.braking){
        const thrust=thrHeld?rc.boostBonus:0;
        if(thrust>0)vehicles.car.speed=Math.min((racingCtrl.driveSpec??vehicles.car.spec).topSpeed*racingCtrl.speedLimit,vehicles.car.speed+thrust*dt);
      }
    } else if (creativeSandbox?.active) {
      creativeSandbox.update(dt, t);
    } else {
      roadCombat.update(dt);
      mobSys.update(dt, t);
    }
    if(!carArena?.active){weaponSys.update(dt);redstoneSys.tick(dt);}
    if (state.gameMode==='survival'&&needs.food>20&&state.hp<state.maxHp&&performance.now()-state.lastHitTime>6800) {
      state.hp=Math.min(state.maxHp,state.hp+1.4*dt);
      updateSurvivalHpUI();
    }
    if (hitFlashTimer > 0) {
      hitFlashTimer -= dt;
      if (hitFlashTimer <= 0 && hitVignetteEl) hitVignetteEl.classList.remove('flash');
    }
    if (redstoneTipEl) redstoneTipEl.style.display = 'none';
    aimSwayX *= Math.exp(-10 * dt); aimSwayY *= Math.exp(-10 * dt);
    const activeCtrl = brMatch?.active ? brMatch : (creativeSandbox?.active ? creativeSandbox : null);
    const aimingHeld = activeCtrl ? Boolean(activeCtrl.scoped || footAim.held() || state.holdBtn === 0) : false;
    const isScopedAds = Boolean(activeCtrl && activeCtrl.scoped);
    const walkSpd = state.onGround && !state.flyMode ? Math.min(1, Math.hypot(state.vx, state.vz) / 9) : 0;
    const wBobX = Math.sin(state.walkCycle) * 0.012 * walkSpd * (isScopedAds ? 0.12 : 1);
    const wBobY = Math.abs(Math.cos(state.walkCycle)) * 0.014 * walkSpd * (isScopedAds ? 0.12 : 1);
    const adsPull = isScopedAds ? 0.36 : (aimingHeld ? 0.11 : 0);
    const wRec = activeCtrl ? (activeCtrl.recoil || 0) : (weaponSys.recoil || 0);
    handWeaponSlot.position.set(0.36 - adsPull + aimSwayX * (isScopedAds ? 0.15 : 0.5) + wBobX, -0.28 + (isScopedAds ? 0.19 : adsPull * 0.35) + aimSwayY * (isScopedAds ? 0.15 : 0.45) - wBobY, -0.64 + wRec * 0.65);
    const gesture=activeCtrl?.loadout?.reloading||activeCtrl?.loadout?.healing;
    const reach=gesture?Math.sin(Math.PI*gesture.left/gesture.total):0;
    sleeves.visible=Boolean(activeCtrl&&handWeaponSlot.visible);
    wrist.position.copy(handWeaponSlot.position);
    wrist.position.y-=.08+reach*.13;wrist.position.z+=.09;
    supportHand.position.copy(handWeaponSlot.position);
    supportHand.position.x-=.045+reach*.19;
    supportHand.position.y-=.076+reach*.23;
    supportHand.position.z-=.155-reach*.26;
    supportHand.rotation.y=-.8;
    handWeaponSlot.rotation.z=-.65*reach;
    handWeaponSlot.position.y-=reach*.16;
    handWeaponSlot.position.x-=reach*.11;
    handWeaponSlot.rotation.y = aimSwayX * 1.8 + (aimingHeld ? 0.06 : 0);
    handWeaponSlot.rotation.x = state.pitch * 0.16 + aimSwayY * 1.3 + wRec * 1.2 - Math.sin(state.handSwing * Math.PI) * (creativeSandbox?.weaponId === 'katana' ? 1.15 : 0.08);
    if (brMatch?.active) {
      handGroup.visible = state.mode === 'foot' && state.camFirstPerson && !riding && !(brMatch.phase !== 'combat' || (brMatch.scoped && (brMatch.loadout?.slots?.[brMatch.loadout.activeSlot]?.attachments?.scope === 'scope_8x' || brMatch.loadout?.slots?.[brMatch.loadout.activeSlot]?.attachments?.scope === 'scope_4x')));
    } else if (creativeSandbox?.active) {
      
      handGroup.visible = state.mode === 'foot' && state.camFirstPerson && !riding && !(creativeSandbox.scoped && document.body.classList.contains('sniper-scoped'));
    } else {
      handGroup.visible = false;
    }
  }

  brVehicleEntry?.update();

  // OptiFine-style Dynamic Handheld Light when holding Glowstone, Torches, or Neon LEDs
  const heldId = getSelectedBlock().id;
  if (state.mode === 'foot' && (heldId === B.GLOWSTONE || heldId === B.TORCH || heldId === B.REDSTONE_TORCH || (heldId >= B.NEON_CYAN && heldId <= B.TRAFFIC_RED))) {
    handLight.position.set(state.px, state.py + 1.5, state.pz);
    handLight.intensity = 18;
  } else {
    handLight.intensity = 0;
  }

  const weather=weatherStep(dt,focus);
  if (rainMesh.visible) {
    const snow=weather.kind==='Snow',dust=weather.kind==='Sandstorm';
    rainMesh.material.color.setHex(snow?0xffffff:dust?0xf1ba73:0xaed4ff);
    rainMesh.material.opacity=climate.cover*(snow?.9:.45);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rd = rainDrops[i];
      rd.y -= rd.spd * dt*(snow?.095:dust?.24:1);
      if (rd.y < -4) rd.y = 24;
      dummy.position.set(focus.x+rd.ox+(snow?Math.sin(t+i):dust?Math.sin(t*2+i)*7:0),focus.y+rd.y,focus.z+rd.oz);
      dummy.scale.set(snow?2.8:dust?6:1,snow?.07:dust?.03:1,snow?2.8:1); dummy.updateMatrix();
      rainMesh.setMatrixAt(i, dummy.matrix);
    }
    rainMesh.instanceMatrix.needsUpdate = true;
  }

  // Compass Direction (N, NE, E, SE, S, SW, W, NW)
  const hVeh = currentVehicle();
  const headingYaw = state.mode === 'foot' ? state.yaw : hVeh.yaw;
  const deg = (((-headingYaw * 180) / Math.PI) % 360 + 360) % 360;
  const dirs = ['N','NE','E','SE','S','SW','W','NW'];
  setHudText('dir', dirs[Math.round(deg / 45) % 8]);

  const baseFov = camera.aspect < 1 ? Math.min(76, 56 / Math.max(camera.aspect, 0.70)) : 68;
  const bonus=preferences.reduced||graphics.fov==='Fixed view'?0:
    riding?.train?Math.min(7,Math.abs(riding.speed)*.12):
    state.mode==='foot'&&state.sprinting?8:
    state.mode==='car'&&vehicles.car.boosting?10:
    state.mode==='plane'&&vehicles.plane.throttle>.85?9:0;
  const targetFov = brMatch?.active
    ? brMatch.getTargetFov(baseFov, state.sprinting, vehicles.car.boosting ? 1 : 0, vehicles.plane.throttle > 0.85 ? 1 : 0)
    : (creativeSandbox?.active ? creativeSandbox.getTargetFov(baseFov, state.sprinting, vehicles.car.boosting ? 1 : 0, vehicles.plane.throttle > 0.85 ? 1 : 0) : (weaponSys.scoped ? 14 : baseFov + bonus));
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-10 * dt));
    camera.updateProjectionMatrix();
  }

  updateAtmosphere(dt, focus);
  const cover=racingCtrl?.isVolcanic||carArena?.active?0:climate.cover;
  sunLight.intensity*=1-.45*cover+flash;
  skyMat.uniforms.uTopColor.value.multiplyScalar(1-.5*cover+flash);
  cloudMat.color.multiplyScalar(1-.46*cover+flash);
  scene.fog.color.multiplyScalar(1-.28*cover+flash);
  if(weather.kind==='Sandstorm')scene.fog.color.lerp(sandColor,.7*cover);
  if(cover||flash)syncOutdoorHorizon();
  if(weather.kind==='Fog'||weather.kind==='Sandstorm'){
    scene.fog.density=Math.min(.009,scene.fog.density+.022*dt*cover);
    waterUniforms.uFogDensity.value=scene.fog.density;
  }
  if(state.mode!=='foot'||!(brMatch?.active||creativeSandbox?.active)||brMatch?.active&&brMatch.phase!=='combat')swimMeter.hidden=true;
  updateCamera(dt);
  audio.setWeather(weather.wet&&!underRoof);
  audio.updateEngine(state.mode, Math.min(1, curSpeed / 36));

  const unit = (state.mode === 'plane' || state.mode === 'boat') ? 'KTS' : 'KM/H';
  const dispSpd = riding && riding.train ? Math.round(Math.abs(riding.speed) * 3.6) : Math.round(curSpeed * (unit === 'KTS' ? 3.2 : 4.0));
  const dispUnit = riding && riding.train ? 'KM/H' : unit;
  setHudText('spd', `${dispSpd} ${dispUnit}`);
  setHudText('alt', `${Math.round(focus.y)} M`);
  setHudText('xyz', `${Math.floor(focus.x)} / ${Math.floor(focus.y)} / ${Math.floor(focus.z)}`);
  setHudText('biome', getBiome(focus.x, focus.z));
  setHudText('chunks', String(loadedChunks.size));
  if (brMatch?.active || racingCtrl?.active || creativeSandbox?.active) wuwaMinimap?.update(focus.x, focus.z, headingYaw, performance.now(), racingCtrl?.active?racingCtrl.track.name:brMatch?.district||getBiome(focus.x, focus.z));
  // Arena hides the Overworld radar; its update also writes exploration and awards.
  else if(!carArena?.active)updateRadar(focus.x, focus.z, headingYaw, performance.now());
  if (creativeSandbox?.active) {
    const sbKey = creativeSandbox.weaponId || 'm416';
    if (sbKey !== window._lastSandboxWKey) {
      window._lastSandboxWKey = sbKey;
      while (handWeaponSlot.children.length) handWeaponSlot.remove(handWeaponSlot.children[0]);
      handMesh.visible = false;
      handWeaponSlot.visible = true;
      handWeaponSlot.add(creativeSandbox.buildActiveWeaponMesh());
      if (steve?.weaponSlot) {
        while (steve.weaponSlot.children.length) steve.weaponSlot.remove(steve.weaponSlot.children[0]);
        steve.heldBlock.visible = false; steve.weaponSlot.visible = true;
        const w3 = creativeSandbox.buildActiveWeaponMesh(); w3.scale.setScalar(0.95); steve.weaponSlot.add(w3);
      }
    }
  }
  if (brMatch?.active) {
    const aw = brMatch.loadout?.slots?.[brMatch.loadout.activeSlot];
    const wKey = aw ? `${aw.id}|${aw.attachments?.scope}|${aw.attachments?.muzzle}|${aw.attachments?.mag}|${aw.attachments?.grip}` : 'empty';
    if (wKey !== window._lastBRWKey) {
      window._lastBRWKey = wKey;
      while (handWeaponSlot.children.length) handWeaponSlot.remove(handWeaponSlot.children[0]);
      handMesh.visible = false;
      handWeaponSlot.visible = true;
      handWeaponSlot.add(brMatch.buildActiveWeaponMesh());
      if (steve?.weaponSlot) {
        while (steve.weaponSlot.children.length) steve.weaponSlot.remove(steve.weaponSlot.children[0]);
        steve.heldBlock.visible = false; steve.weaponSlot.visible = true;
        const w3 = brMatch.buildActiveWeaponMesh(); w3.scale.setScalar(0.95); steve.weaponSlot.add(w3);
      }
    }
    const dmgLayer = document.getElementById('br-dmg-layer');
    if (dmgLayer) {
      const dfs = brMatch.dmgFloats;
      let count=0;
      for(const d of dfs){
        const p=d.pos.clone().project(camera);
        if(p.z>1||p.z< -1)continue;
        const el=dmgLayer.children[count++]||dmgLayer.appendChild(document.createElement('div'));
        el.className='br-dmg-pop'+(d.isHead?' head':'');
        el.style.left=(p.x*.5+.5)*100+'%';
        el.style.top=(-p.y*.5+.5)*100+'%';
        el.style.opacity=String(Math.min(1,d.life*2));
        const text=d.isHead?d.dmg+' CRIT':String(d.dmg);
        if(el.textContent!==text)el.textContent=text;
      }
      while(dmgLayer.childElementCount>count)dmgLayer.lastChild.remove();
    }
    const hitDirEl = document.getElementById('br-hit-dir');
    if (hitDirEl) {
      hitDirEl.style.opacity = brMatch.hitDirTime > 0 ? String(Math.min(1, brMatch.hitDirTime)) : '0';
      if (brMatch.hitDirTime > 0) {
        const relDeg = ((brMatch.hitDirYaw - state.yaw) * 180) / Math.PI + 180;
        hitDirEl.style.transform = `rotate(${relDeg}deg)`;
      }
    }
  }

  for (const stock of rollingStock) if (stock.train) stock.group.visible = !activeCustomMap;
  if(standardEarth&&!activeCustomMap&&!brMatch?.active&&!racingCtrl?.active)archive.update(focus,performance.now());
  // Distant consists can extend past the streamed rail bed. Cull only for the main view.
  const trainRange = ((riding?.train ? rpNow.train : fastMoveNow ? rpNow.flight : rpNow.foot) + 3) * CHUNK;
  for (const stock of rollingStock) {
    if (stock.train) stock.group.visible = !activeCustomMap && (stock === riding || stock.group.position.distanceToSquared(camera.position) < trainRange * trainRange);
  }
  if (renderer.shadowMap.enabled && performance.now()-lastShadowUpdate >= (compactDevice ? 100 : brMatch?.active ? 80 : 50)) {
    renderer.shadowMap.needsUpdate=true;
    lastShadowUpdate=performance.now();
  }
  if(brMatch?.active)brMatch.driverLights.sync();
  if (composer) composer.render(); else renderer.render(scene, camera);
  const now = performance.now();
  if (!metrics.firstPlayableMs) metrics.firstPlayableMs = now;
  const flying = state.started && !state.invOpen && state.mode === 'plane' && curSpeed > 12 && !document.hidden;
  if (flying && previousFlight && previousFrame) {
    flightIntervals.push(now - previousFrame);
    if (flightIntervals.length > 180) flightIntervals.shift();
    if (flightIntervals.length < 12 || Math.floor(t * 2) !== Math.floor((t-dt) * 2)) {
      const times = [...flightIntervals].sort((a,b) => a-b);
      metrics.flightP95Ms = times[Math.ceil(times.length * 0.95)-1];
    }
  }
  if (!previousFrame || Math.floor(t) !== Math.floor(t-dt)) {
    setHudText('perf', 'Ready '+Math.round(metrics.firstPlayableMs)+' ms · Flight p95 '+
      (metrics.flightP95Ms ? Math.round(metrics.flightP95Ms)+' ms' : '—')+' · Max edit '+Math.round(metrics.longestEditMs)+' ms');
  }
  previousFrame = now; previousFlight = flying;
}
// ============================================================
// 13. 3D RACING GARAGE & FIGHTER JET SHOWROOM
// ============================================================
let garRenderer = null, garScene = null, garCam = null, garStage = null, garTurntable = null;
let garTab = 'car', garIdx = 0, garYaw = 0.55, garPitch = 0.24, garDrag = false, garLastX = 0, garLastY = 0, garRaf = 0, garLoadSeq = 0;

function initGarageShowroom() {
  if (garRenderer) return;
  const cvs = document.getElementById('garage-canvas');
  garRenderer = new THREE.WebGLRenderer({ canvas: cvs, antialias: !IS_MOBILE, alpha: true, powerPreference: 'low-power' });
  garRenderer.setPixelRatio(IS_MOBILE ? 0.85 : 1.5);
  garRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  garRenderer.toneMappingExposure = 1.18;
  garScene = new THREE.Scene();
  const garPmrem = new THREE.PMREMGenerator(garRenderer);
  garScene.environment = garPmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  garScene.environmentIntensity = 0.9;
  garCam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);

  garScene.add(new THREE.AmbientLight(0x94a3b8, 0.6));
  const keySpot = new THREE.SpotLight(0xfff1d6, 48, 30, Math.PI * 0.35, 0.4, 1.2);
  keySpot.position.set(5, 8, 6); garScene.add(keySpot);
  const rimLight = new THREE.PointLight(0x22d3ee, 28, 22);
  rimLight.position.set(-5, 3, -5); garScene.add(rimLight);
  const warmRim = new THREE.PointLight(0xf97316, 18, 20);
  warmRim.position.set(5, 2.5, -4); garScene.add(warmRim);

  garTurntable = new THREE.Group();
  const baseDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 4.1, 0.22, 48),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.78, roughness: 0.22 })
  );
  baseDisc.position.y = -0.11; garTurntable.add(baseDisc);
  const neonRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.82, 0.045, 12, 64),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee })
  );
  neonRing.rotation.x = Math.PI / 2; neonRing.position.y = 0.01;
  garTurntable.add(neonRing);
  garStage = new THREE.Group();
  garTurntable.add(garStage);
  garScene.add(garTurntable);

  cvs.addEventListener('pointerdown', (e) => { garDrag = true; garLastX = e.clientX; garLastY = e.clientY; });
  window.addEventListener('pointermove', (e) => {
    if (!garDrag) return;
    garYaw -= (e.clientX - garLastX) * 0.01;
    garPitch = Math.max(0.06, Math.min(0.85, garPitch + (e.clientY - garLastY) * 0.008));
    garLastX = e.clientX; garLastY = e.clientY;
  });
  window.addEventListener('pointerup', () => { garDrag = false; });
}

async function previewGarageModel() {
  if (!garStage) return;
  const seq = ++garLoadSeq;
  while (garStage.children.length) garStage.remove(garStage.children[0]);
  const list = garTab === 'car' ? CAR_FLEET : PLANE_FLEET;
  const spec = list[garIdx] || list[0];
  document.getElementById('gar-title').textContent = spec.name;
  const badge = document.getElementById('gar-rank-badge');
  badge.textContent = spec.rank;
  badge.className = `gar-rank rank-${spec.rank === 'S+' ? 'SP' : spec.rank}`;
  document.getElementById('gar-v-spd').textContent = garTab === 'car' ? `${Math.round(spec.topSpeed * 3.6)} KM/H` : `${Math.round(spec.topSpeed * 1.944)} KTS`;
  document.getElementById('gar-b-spd').style.width = `${spec.statSpd}%`;
  document.getElementById('gar-v-acc').textContent = String(spec.statAcc);
  document.getElementById('gar-b-acc').style.width = `${spec.statAcc}%`;
  document.getElementById('gar-v-han').textContent = String(spec.statHan);
  document.getElementById('gar-b-han').style.width = `${spec.statHan}%`;
  document.getElementById('gar-v-nit').textContent = garTab === 'car' ? `${Math.round(spec.nitroCap * 100)}%` : `${Math.round(spec.afterburner * 100)}%`;
  document.getElementById('gar-b-nit').style.width = `${spec.statNit}%`;
  const goBtn = document.getElementById('gar-select-btn');
  const allowed=garTab!=='car'||visibleFleetCar(spec);
  goBtn.disabled=!allowed;
  const alreadyEquipped = (garTab === 'car' && garIdx === activeCarIdx) || (garTab === 'plane' && garIdx === activePlaneIdx);
  goBtn.textContent = garTab === 'car' ? (alreadyEquipped ? 'DRIVE EQUIPPED CAR' : 'EQUIP & DRIVE CAR') : (alreadyEquipped ? 'FLY EQUIPPED JET' : 'EQUIP & FLY JET');

  if(challengePicker){
    goBtn.textContent = garTab==='car'?'START DEAD HIGHWAY':'START SKYFALL RESCUE';
    document.getElementById('gar-sub').textContent = garTab==='car'?'BASE HEALTH  '+(100+Math.round((80-spec.topSpeed)*.75)):'SKYFALL RESCUE  /  ESCORT';
  }
  if(!allowed)goBtn.textContent='LOCKED · '+formatCredits(vehiclePrice(spec.id))+' IN GARAGE';
  if (garTab === 'plane' && !spec.url) {
    const clone = vehicles.plane.mesh.clone(true);
    clone.position.set(0, 0.4, 0); clone.rotation.set(0, 0, 0); clone.scale.setScalar(0.62);
    clone.children.forEach(c => { if (c !== vehicles.plane.modelNode) c.visible = true; });
    garStage.add(clone);
    return;
  }
  try {
    const m = await loadCachedGLB(spec.url, garTab === 'car' ? (spec.targetLen ? spec.targetLen * 0.96 : 4.6) : 5.4, spec.yawOffset || 0);
    if (seq !== garLoadSeq) return;
    while (garStage.children.length) garStage.remove(garStage.children[0]);
    if (garTab === 'plane') m.position.y += 0.85;
    garStage.add(m);
  } catch (err) {
    console.warn('Garage preview fallback:', err);
  }
}

function renderGarageList() {
  const listEl = document.getElementById('gar-list');
  const list = garTab === 'car' ? CAR_FLEET : PLANE_FLEET;
  listEl.innerHTML = '';
  list.forEach((spec, idx) => {
    const card = document.createElement('div');
    card.className = 'gar-card' + (idx === garIdx ? ' active' : '');
    const spdStr = garTab === 'car' ? `${Math.round(spec.topSpeed * 3.6)} KM/H` : `${Math.round(spec.topSpeed * 1.944)} KTS`;
    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;">
        <div class="gar-rank rank-${spec.rank === 'S+' ? 'SP' : spec.rank}">${spec.rank}</div>
        <div>
          <div style="font-size:11px;font-weight:800;color:#f8fafc;">${spec.name}</div>
          <div style="font-size:9px;color:#94a3b8;">${spdStr} · HND ${spec.statHan} · N₂O ${spec.statNit}</div>
        </div>
      </div>
    `;
    card.onclick = () => { garIdx = idx; renderGarageList(); previewGarageModel(); };
    listEl.appendChild(card);
  });
}

function renderGarageLoop() {
  const modal = document.getElementById('garage-modal');
  if (!modal.classList.contains('open')) return;
  const cvs = document.getElementById('garage-canvas');
  const w = cvs.clientWidth || 640, h = cvs.clientHeight || 400;
  if (cvs.width !== w || cvs.height !== h) {
    garRenderer.setSize(w, h, false);
    garCam.aspect = w / h; garCam.updateProjectionMatrix();
  }
  if (!garDrag) garYaw += 0.008;
  const dist = garTab === 'plane' ? 9.6 : 7.8;
  garCam.position.set(Math.sin(garYaw) * Math.cos(garPitch) * dist, Math.sin(garPitch) * dist + 0.9, Math.cos(garYaw) * Math.cos(garPitch) * dist);
  garCam.lookAt(0, 0.75, 0);
  garRenderer.render(garScene, garCam);
  garRaf = requestAnimationFrame(renderGarageLoop);
}

let garPreloaded = false;
function preloadAllFleetModels() {
  if (garPreloaded || IS_MOBILE) return;
  garPreloaded = true;
  const urls = [...new Set([...CAR_FLEET, ...PLANE_FLEET].map(v => v.url).filter(Boolean))];
  let done = 0;
  const sub = document.getElementById('gar-sub');
  if (sub) sub.textContent = `PRELOADING FLEET MODELS (0/${urls.length})...`;
  setTimeout(() => {
    urls.forEach(url => {
      loadCachedGLB(url, 4.6, 0).catch(() => null).finally(() => {
        done++;
        if (sub) sub.textContent = done < urls.length ? `PRELOADING FLEET MODELS (${done}/${urls.length})...` : 'ALL MODELS READY · DRAG TO ORBIT 360°';
      });
    });
  }, 150);
}

let challengePicker=false;
function openGarage(tab = 'car',challenge=false) {
  challengePicker=challenge;
  const modal=document.getElementById('garage-modal');
  modal.dataset.garageSurface='legacy';
  modal.classList.toggle('challenge-picker',challenge);
  document.getElementById('gar-select-btn').disabled=false;
  document.getElementById('gar-shop').replaceChildren();
  initGarageShowroom();
  if(!challenge)preloadAllFleetModels();
  garTab = tab;
  garIdx = tab === 'car' ? activeCarIdx : activePlaneIdx;
  document.getElementById('gar-tab-car').classList.toggle('active', tab === 'car');
  document.getElementById('gar-tab-plane').classList.toggle('active', tab === 'plane');
  document.getElementById('garage-modal').classList.add('open');
  document.body.classList.remove('menu-open');
  releaseControls();
  if (document.pointerLockElement) document.exitPointerLock();
  renderGarageList();
  previewGarageModel();
  cancelAnimationFrame(garRaf);
  garRaf = requestAnimationFrame(renderGarageLoop);
}

// Handled by createGarageShowroom

renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  showPrompt('Graphics interrupted. Waiting for recovery…', 2.5);
});
renderer.domElement.addEventListener('webglcontextrestored',()=>{
  renderer.shadowMap.autoUpdate=false;
  applyQuality(graphics,true);
  showPrompt('Graphics restored',2);
});


document.getElementById('gar-select-btn')?.addEventListener('click', async () => {
  if(document.getElementById('garage-modal').dataset.garageSurface!=='legacy'||garTab==='car'&&!visibleFleetCar(CAR_FLEET[garIdx]))return;
  document.getElementById('garage-modal').classList.remove('open');
  cancelAnimationFrame(garRaf);
  if(challengePicker){
    const tab=garTab,idx=garIdx;
    challengePicker=false;
    const intro=document.getElementById('intro-overlay');
    showLoader(tab,tab==='car'?'Preparing your car':'Preparing your plane');
    if(tab==='car'){if(await equipCarSpec(idx,null,false)===false){hideLoader();return;}}
    else await equipPlaneSpec(idx,false);
    hideLoader();
    challenges.start(tab,vehicles[tab].spec,vehicles[tab].mesh);
    return;
  }
  if (garTab === 'car') {
    if(await equipCarSpec(garIdx)!==false)startExp('car');
  } else {
    await equipPlaneSpec(garIdx);
    startExp('plane');
  }
});

// ============================================================
// 14. DARK SYNTHWAVE SOUNDTRACK + CUSTOM USER MUSIC PLAYER
// ============================================================
const customAudio = new Audio();
audio.connectMusic(customAudio,.7);
if(audio.muted)document.getElementById('btn-mute').textContent='MUTED (M)';
const diagnostics=installPreferences(audio,customAudio,releaseControls);
const BUNDLED_SYNTH_TRACKS = [
  { name: 'Sentient Beings · Dark Ambient Synth (Menu/Sandbox)', url: 'assets/audio/synth_sentient.mp3', bundled: true, mode: 'menu' },
  { name: 'Retro Genetics · Cyberpunk Arps (Battle Royale)', url: 'assets/audio/synth_genetics.mp3', bundled: true, mode: 'br' },
  { name: 'Epic Cinematic Synthwave (Racing)', url: 'assets/audio/synth_cinema.mp3', bundled: true, mode: 'racing' },
  { name: 'Neon 80s Drive (Synthwave)', url: 'assets/audio/synth_neon.mp3', bundled: true, mode: 'creative' }
];
const musicTracks = BUNDLED_SYNTH_TRACKS.map(t => ({ ...t }));
let musicIdx = 0, musicShuffle = false, musicRepeat = 'all', userPickedMusic = false;
customAudio.src = musicTracks[0].url;

function playModeSoundtrack(modeKey) {
  if (userPickedMusic || audio.muted) return;
  const idx = musicTracks.findIndex(t => t.bundled && t.mode === modeKey);
  if (idx >= 0 && (idx !== musicIdx || customAudio.paused)) {
    playMusicTrack(idx, false);
  } else if (customAudio.paused && musicTracks.length) {
    customAudio.play().catch(() => {});
  }
}

const _autoStartSynth = () => {
  audio.init();
  if (!audio.muted && customAudio.paused && musicTracks.length) {
    if (musicIdx < 0) musicIdx = 0;
    if (!customAudio.src) customAudio.src = musicTracks[musicIdx].url;
    customAudio.play().catch(() => {});
    renderMusicUI();
  }
};
installGameplayAudioUnlock(audio,window,document);
window.addEventListener('pointerdown', _autoStartSynth, { once: true });
window.addEventListener('keydown', _autoStartSynth, { once: true });

function fmtMusicTime(sec) {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function renderMusicUI() {
  const listEl = document.getElementById('music-list');
  const nowEl = document.getElementById('music-now');
  const playBtn = document.getElementById('music-play');
  if (!listEl || !nowEl || !playBtn) return;
  const cur = musicTracks[musicIdx];
  nowEl.textContent = cur ? `NOW PLAYING: ${cur.name}` : 'DARK SYNTHWAVE RADIO READY';
  playBtn.textContent = customAudio.paused ? 'PLAY' : 'PAUSE';
  listEl.innerHTML = '';
  musicTracks.forEach((tr, i) => {
    const row = document.createElement('div');
    row.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:4px;cursor:pointer;border:1px solid ${i === musicIdx ? '#e5a93c' : 'rgba(255,255,255,0.08)'};background:${i === musicIdx ? 'rgba(229,169,60,0.12)' : '#12161c'};`;
    const title = document.createElement('span');
    title.style.cssText = 'font-size:10px;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;';
    title.textContent = `${i + 1}. ${tr.name}`;
    title.onclick = () => playMusicTrack(i, true);
    const del = document.createElement('button');
    del.className = 'inv-act';
    del.style.cssText = 'padding:2px 6px;font-size:9px;';
    del.textContent = '✕';
    del.onclick = (e) => {
      e.stopPropagation();
      if (!tr.bundled) URL.revokeObjectURL(tr.url);
      musicTracks.splice(i, 1);
      if (musicTracks.length === 0) {
        customAudio.pause(); customAudio.src = ''; musicIdx = -1;
      } else if (i < musicIdx) {
        musicIdx--;
      } else if (i === musicIdx) {
        playMusicTrack(Math.min(musicIdx, musicTracks.length - 1), true);
        return;
      }
      renderMusicUI();
    };
    row.append(title, del);
    listEl.appendChild(row);
  });
}
function playMusicTrack(idx, manual = true) {
  if (!musicTracks.length) return;
  if (manual) userPickedMusic = true;
  musicIdx = ((idx % musicTracks.length) + musicTracks.length) % musicTracks.length;
  customAudio.src = musicTracks[musicIdx].url;
  customAudio.load();
  customAudio.play().catch(() => {});
  renderMusicUI();
}
function nextMusicTrack() {
  if (!musicTracks.length) return;
  if (musicRepeat === 'one') { customAudio.currentTime = 0; customAudio.play().catch(() => {}); return; }
  if (musicShuffle && musicTracks.length > 1) {
    let nxt = musicIdx;
    while (nxt === musicIdx) nxt = Math.floor(Math.random() * musicTracks.length);
    playMusicTrack(nxt, false);
  } else {
    playMusicTrack(musicIdx + 1, false);
  }
}
customAudio.addEventListener('ended', nextMusicTrack);
customAudio.addEventListener('timeupdate', () => {
  const seek = document.getElementById('music-seek');
  const tcur = document.getElementById('music-tcur');
  const tdur = document.getElementById('music-tdur');
  if (tcur) tcur.textContent = fmtMusicTime(customAudio.currentTime);
  if (tdur) tdur.textContent = fmtMusicTime(customAudio.duration);
  if (seek && isFinite(customAudio.duration) && customAudio.duration > 0) {
    seek.value = String(Math.round((customAudio.currentTime / customAudio.duration) * 100));
  }
});

document.getElementById('btn-music')?.addEventListener('click', () => {
  document.body.classList.remove('menu-open');
  const m = document.getElementById('music-modal');
  if (m) m.style.display = 'flex';
  releaseControls();
  if (document.pointerLockElement) document.exitPointerLock();
  renderMusicUI();
});
document.getElementById('music-close')?.addEventListener('click', () => {
  const m = document.getElementById('music-modal');
  if (m) m.style.display = 'none';
});
document.getElementById('music-add-btn')?.addEventListener('click', () => {
  document.getElementById('music-file-input')?.click();
});
document.getElementById('music-file-input')?.addEventListener('change', (e) => {
  const files = [...(e.target.files || [])];
  if (!files.length) return;
  const firstCustomIdx = musicTracks.length;
  for (const f of files) {
    musicTracks.push({ name: f.name.replace(/\.[^/.]+$/, ''), url: URL.createObjectURL(f), bundled: false });
  }
  e.target.value = '';
  userPickedMusic = true;
  playMusicTrack(firstCustomIdx, true);
  showPrompt(`ADDED ${files.length} TRACK(S) TO MY MUSIC`, 1.8);
});
document.getElementById('music-play')?.addEventListener('click', () => {
  if (!musicTracks.length) return;
  if (customAudio.paused) customAudio.play().catch(() => {});
  else customAudio.pause();
  renderMusicUI();
});
document.getElementById('music-prev')?.addEventListener('click', () => { if (musicTracks.length) playMusicTrack(musicIdx - 1, true); });
document.getElementById('music-next')?.addEventListener('click', () => nextMusicTrack());
document.getElementById('music-shuf')?.addEventListener('click', (e) => {
  musicShuffle = !musicShuffle;
  e.currentTarget.textContent = `SHUFFLE: ${musicShuffle ? 'ON' : 'OFF'}`;
});
document.getElementById('music-rep')?.addEventListener('click', (e) => {
  musicRepeat = musicRepeat === 'all' ? 'one' : 'all';
  e.currentTarget.textContent = `REPEAT: ${musicRepeat.toUpperCase()}`;
});
document.getElementById('music-vol')?.addEventListener('input', (e) => {
  const v = Number(e.target.value) / 100;
  audio.trackLevel=v;audio.applyMix();
  const vt = document.getElementById('music-vol-txt');
  if (vt) vt.textContent = `${e.target.value}%`;
});
document.getElementById('music-seek')?.addEventListener('input', (e) => {
  if (isFinite(customAudio.duration) && customAudio.duration > 0) {
    customAudio.currentTime = (Number(e.target.value) / 100) * customAudio.duration;
  }
});
document.getElementById('music-clear')?.addEventListener('click', () => {
  for (const t of musicTracks) { if (!t.bundled) URL.revokeObjectURL(t.url); }
  musicTracks.length = 0;
  musicTracks.push(...BUNDLED_SYNTH_TRACKS.map(t => ({ ...t })));
  userPickedMusic = false;
  playMusicTrack(0, false);
  showPrompt('RESTORED BUNDLED DARK SYNTHWAVE SOUNDTRACK', 1.6);
});

updateModeUI();
const archive=createArchive({
  scene, renderer, sky:skyDome, water:waterMesh, B, getBlock, state:()=>archiveState, save:queueAutoSave, prompt:showPrompt,
  award:(resource,count)=>craftSys.addResource(resource,count),
  beetle:(x,z)=>mobSys.spawnMob('beetle',x,z,19), remoteChunks:streamWindowView
});
const driftRun=createDriftRun(scene,raceCourses,getFloorUnder,showPrompt);
const fieldLife=createFieldLife({
  scene,state,mobile:IS_MOBILE,data:()=>fieldData,inventory:()=>craftSys,save:queueAutoSave,
  ground:getFloorUnder,
  isWater:(x,y,z)=>getBlock(x,y,z)===B.WATER,
  refresh:()=>craftSys.onResourcesChanged(),release:releaseControls,pollinate:amount=>archive.pollinate(amount),
  damage:(x,z,label='REEF STALKER')=>triggerPlayerHit(x,z,label),prompt:showPrompt
});
function visitField(x,y,z){
  if(ruralWorld)return;
  document.body.classList.remove('menu-open');
  if(state.mode!=='foot')enterMode('foot');
  Object.assign(state,{px:x,py:y,pz:z,vx:0,vy:0,vz:0});
}
document.getElementById('field-visit-ice').onclick=()=>visitField(iceCamp.x, getFloorUnder(iceCamp.x,iceCamp.z,36)+.05,iceCamp.z+1);
document.getElementById('field-visit-reef').onclick=()=>visitField(155.5,19.05,39.5);
document.getElementById('field-visit-archive').onclick=()=>visitField(345.5,19.05,130.5);
function eatFood(amount){
  if(needs.food>=100)return false;
  needs.food=Math.min(100,needs.food+amount);updateNeedsHud();return true;
}
const gardenSystem=ruralWorld?garden({scene,profile:()=>survivalData,inventory:craftSys,read:getBlock,
  clock:()=>climate.seconds,wet:()=>state.raining,refresh:renderCraftingModal,feed:eatFood,experience:awardXp}):null;
const villageSystem=ruralWorld&&villageGeneration>=2?villageLife({
  profile:()=>survivalData,seed:worldSeed,clock:()=>climate,day:()=>state.timeOfDay,inventory:craftSys,
  read:getBlock,edited:key=>modifiedBlocks.has(key),write:rows=>applyEdits(rows,false),mobs:mobSys,
  xp:awardXp,save:queueAutoSave,release:releaseControls,prompt:showPrompt,
  hungry:()=>needs.food<100,feed:eatFood
}):null;
const survivalWorld=createSurvivalWorld({pulse:(name,dmg)=>triggerPlayerHit(0,0,name||'SHRINE PULSE',dmg||12),mobile:IS_MOBILE,realm:()=>activeRealm,go:crossRealm,villageSystem,navigation:()=>activeRealm?savedNavigation?.maps?.[activeRealm.id]:savedNavigation,mobs:()=>mobSys.mobs,scene,seed:()=>worldSeed,peaceful,data:()=>survivalData,ground:(x,z)=>getFloorUnder(x,z,39),
  inventory:()=>craftSys,spawn:(...args)=>mobSys.spawnMob(...args),despawn:mob=>mobSys.despawn(mob),
  save:queueAutoSave,prompt:showPrompt,xp:awardXp,track:point=>travel.track(point),release:releaseControls,
  heal:healSurvival,useDressing:useFieldDressing,workshop:openCraftingTable});
const roadCombat=createRoadCombat({state,car:vehicles.car,camera,mobSys,scene,canvas:renderer.domElement,
  mobile:IS_MOBILE,audio,enterMode,showPrompt,boxCollidesWorld,getFloorUnder,WATER_Y});
onKeymapChange(() => updateModeUI());
document.addEventListener('voxel-wallet-styles',event=>{
  const {car,plane}=event.detail;
  setVehicleStyle(vehicles.car.body,'car',car);
  setVehicleStyle(vehicles.plane.mesh,'plane',vehicles.plane.spec?.id==='viper'?plane:null);
});
const awardModesCredits=installCareer();
garageShowroom = createGarageShowroom({
  gltfLoader, normalizeGLBModel, loadCachedGLB, carFleet: CAR_FLEET, planeFleet: PLANE_FLEET,
  vehicles, equipCarSpec, equipPlaneSpec, isMobile: IS_MOBILE, releaseControls,
  creativeTrialRoute:getGarageCreativeTrialRoute,onTryInCreative:requestGarageCreativeTrial,
  onLaunchMode: (m) => { if (m === 'racing') openRaceSelector(); else launchBattleRoyale(); }
});
window.openGarage = (tab = 'car') => garageShowroom.open(tab);
const _loadBrCarGLB = (idx,needed) => { const sp = BR_CAR_FLEET[idx % BR_CAR_FLEET.length]; return loadCachedGLB(sp.url, sp.targetLen || 4.6, sp.yawOffset || 0,needed); };
async function prepareIsland(){
  const {createBattleRoyaleController}=await import('./br-match.js');
  brMatch ??= createBattleRoyaleController({
  scene, camera, audio, state, vehicles, carFleet: BR_CAR_FLEET,
  loadCarGLB: _loadBrCarGLB,
  loadTransportGLB: () => loadCachedGLB('assets/models/transport_a380.glb', 34, -Math.PI / 2),
  loadTankGLB: () => loadCachedGLB('assets/models/tank_bastion.glb', 7.4, 0),
  groundY: (x, z, floor) => getFloorUnder(x,z,floor??(activeCustomMap?activeCustomMap.maxY+12:60)),
  packedGround:brPackedFloor,interior:roomDetails.physics,raycastDir, isSolid, explodeAt, spawnParticle, awardCredits: awardModesCredits,
  pace:()=>preferences.rivals/100,
  train:()=>rollingStock.find(s=>s.train)?.group.position,
  showPrompt, getAimRay: getBRAimRay, tracerOrigin, visualTracerOrigin, releaseControls
});
  return brMatch;
}
async function prepareRacing(){
  const {createRacingController,RACE_TRACKS}=await import('./racing-mode.js');
  racingCtrl ??= createRacingController({
  scene, groundY: (x, z) => getFloorUnder(x, z, activeCustomMap ? activeCustomMap.maxY + 12 : 60), audio, spawnParticle,
  awardCredits: awardModesCredits, showPrompt, releaseControls,
  lowGraphics:()=>graphics.particles==='Low',
  reduceMotion:()=>preferences.reduced,
  lowRivalGraphics:()=>graphics.level===0,
  loadRivalModel:async({url,yawOffset})=>normalizeGLBModel((await gltfLoader.loadAsync(url)).scene,4.6,yawOffset)
});

  return RACE_TRACKS;
}
if(!sandboxSession&&worldUrl.searchParams.get('event')==='island')launchBattleRoyale();
if(!sandboxSession&&worldUrl.searchParams.get('event')==='circuits')openRaceSelector();

document.getElementById('track-reset').onclick=()=>{if(!blocked())racingCtrl?.resetToCheckpoint(vehicles.car);};
const _qpModal = document.getElementById('quick-pause-modal');
document.getElementById('btn-quick-pause')?.addEventListener('click', (e) => {
  e.stopPropagation();
  if(carArena?.active){pauseCarArena();return;}
  releaseControls();
  if (document.pointerLockElement) document.exitPointerLock();
  _qpModal?.classList.toggle('open');
  creativeRecoverPause.hidden=!canRecoverCreativeCar();
  tankRecoveryControls.sync();
});
document.getElementById('qp-resume')?.addEventListener('click',()=>{_qpModal?.classList.remove('open');tankRecoveryControls.sync();});
creativeRecoverPause.onclick=()=>{
  if(!canRecoverCreativeCar())return;
  _qpModal?.classList.remove('open');
  recoverCreativeCar();
};
document.getElementById('qp-garage')?.addEventListener('click', () => { _qpModal?.classList.remove('open'); garageShowroom.open(state.mode === 'plane' ? 'plane' : state.mode === 'tank' ? 'tank' : 'car'); });
document.getElementById('qp-settings')?.addEventListener('click', () => { _qpModal?.classList.remove('open'); document.getElementById('btn-preferences')?.click(); });
document.getElementById('qp-music')?.addEventListener('click', () => { _qpModal?.classList.remove('open'); document.getElementById('btn-music')?.click(); });
const worldInventoryPause=document.getElementById('qp-world-inventory');
worldInventoryPause.hidden=!sandboxSession;
worldInventoryPause.textContent=ruralWorld?'Workshop':'Creative inventory';
worldInventoryPause.onclick=()=>{_qpModal.classList.remove('open');toggleInventory(true);};
const testDrivePause=document.getElementById('qp-test-drive');
testDrivePause.hidden=!sandboxSession||ruralWorld;
testDrivePause.onclick=()=>{if(canTestDriveCars()){_qpModal.classList.remove('open');creativeSandbox.openCarTrials();}};
document.getElementById('qp-menu')?.addEventListener('click',async()=>{
  if(sandboxSession&&!saveBlocked&&!needs.ended&&state.started&&!await saveWorldNow(true))return;
  location.assign(location.pathname);
});

function prepareCreativeLightworks(){
  if(creativeLightworks){creativeLightworks.resetSession();return true;}
  const byId=id=>document.getElementById('lightworks-'+id);
  const liftUi={hud:byId('lift-hud'),action:byId('lift-action'),floors:byId('lift-floors'),panel:byId('lift-panel'),
    close:byId('lift-close'),list:byId('lift-floor-list'),label:byId('lift-label'),status:byId('lift-status')};
  const switchUi={hud:byId('switch-hud'),button:byId('switch'),label:byId('switch-label')};
  if(!Object.values(liftUi).every(Boolean)||!Object.values(switchUi).every(Boolean))return false;
  const definition=lightworksFreightDefinition(LIGHTWORKS_SITE);
  const terrain=(x,z)=>getMetropolisInteriorTerrain(x,z,creativeTowerLiftTerrain,true,true);
  const stable=(x,y,z)=>{
    const cell=getMetropolisInteriorBlock(x,y,z,terrain(x,z),terrain);
    return cell!==B.AIR&&cell!==B.WATER;
  };
  // Check the open variant before publishing any shaft holes to either
  // chunk path. The same native interlock checks it again on each ride.
  if(!definition.stops.every(stop=>towerLandingClear(definition,stop,stable)))return false;
  const art=createMeridianLightworksArt(LIGHTWORKS_SITE);
  try{
    creativeLightworks=createMeridianLightworksControls({
      site:LIGHTWORKS_SITE,createLift:createCreativeTowerLift,liftUi,switchUi,art,
      enabled:()=>creativeLightworksFreight&&creativeLightworksTerrain&&creativeOpenTerrain&&creativeSandbox?.active&&
        !sandboxSession&&!ruralWorld&&!activeCustomMap&&!brMatch?.active&&!racingCtrl?.active&&!carArena?.active,
      available:()=>state.started&&!state.loading&&state.mode==='foot'&&!riding&&!state.invOpen&&!blocked()&&
        !state.flyMode&&!document.hidden&&!document.body.classList.contains('menu-open')&&
        !document.querySelector('#sandbox-dock.open,#tactical-map-modal.open,dialog[open]'),
      actor:()=>({x:state.px,y:state.py,z:state.pz,onGround:state.onGround,fly:state.flyMode}),
      clearSwitch:(p,mount)=>{
        const eye=new THREE.Vector3(p.x,p.y+1.50,p.z);
        const direction=new THREE.Vector3(mount.x-eye.x,mount.y-eye.y,mount.z-eye.z);
        const distance=direction.length();
        if(distance<.10)return true;
        direction.multiplyScalar(1/distance);
        const limit=distance-.045; // The authored console face is the endpoint, not an obstruction.
        return !traceVoxels(eye,direction,limit,isStaticVoxelSolid)&&!roomDetails.physics.trace(eye,direction,limit);
      },
      liftOptions:{
        scene,coarse:IS_MOBILE,solid:isStaticVoxelSolid,
        roomBlocked:(x,y,z,w,h)=>roomDetails.physics.blocked(x,y,z,w,h),
        prompt:text=>showPrompt(text,2),
        onAttach:attached=>{
          releaseControls();
          if(document.pointerLockElement)document.exitPointerLock();
          if(attached){
            creativeSandbox?.clearADS();
            state.flyMode=false;state.slideTimer=0;state.onGround=true;stairOffset=0;
            if(creativeSandbox?.jetpack)creativeSandbox.jetpack.active=false;
          }
        },
        onCarry:y=>{
          state.py=y;state.vx=state.vy=state.vz=0;state.flyMode=false;state.onGround=true;stairOffset=0;
          if(avatar.visible){avatar.position.set(state.px,y,state.pz);avatar.rotation.y=state.yaw;}
        },
        onExit:p=>{
          releaseControls();
          Object.assign(state,{px:p.x,py:p.y+.04,pz:p.z,yaw:p.yaw??state.yaw,pitch:0,
            vx:0,vy:0,vz:0,onGround:true,flyMode:false});
          stairOffset=0;
        }
      }
    });
    scene.add(art.group);
    return true;
  }catch(error){
    creativeLightworks=null;
    art.dispose?.();
    throw error;
  }
}

function prepareCreativeTowerLift(){
  if(creativeTowerLift){creativeTowerLift.resetSession();return true;}
  const get=id=>document.getElementById('tower-lift-'+id);
  creativeTowerLift=createCreativeTowerLift({
    definition:METROPOLIS_TWIN_LIFT,scene,coarse:IS_MOBILE,
    ui:{hud:get('hud'),action:get('action'),floors:get('floors'),panel:get('panel'),
      close:get('close'),list:get('floor-list'),label:get('label'),status:get('status')},
    enabled:()=>creativeTowerLiftTerrain&&creativeOpenTerrain&&creativeSandbox?.active&&!sandboxSession&&
      !ruralWorld&&!activeCustomMap&&!brMatch?.active&&!racingCtrl?.active&&!carArena?.active,
    available:()=>state.started&&!state.loading&&state.mode==='foot'&&!riding&&!state.invOpen&&!blocked()&&
      !document.body.classList.contains('menu-open')&&
      !document.querySelector('#sandbox-dock.open,#tactical-map-modal.open,dialog[open]'),
    actor:()=>({x:state.px,y:state.py,z:state.pz,onGround:state.onGround,fly:state.flyMode}),
    solid:isStaticVoxelSolid,
    roomBlocked:(x,y,z,w,h)=>roomDetails.physics.blocked(x,y,z,w,h),
    prompt:text=>showPrompt(text,2),
    onAttach:attached=>{
      releaseControls();
      if(document.pointerLockElement)document.exitPointerLock();
      if(attached){
        creativeSandbox?.clearADS();
        state.flyMode=false;state.slideTimer=0;state.onGround=true;stairOffset=0;
      }
    },
    onCarry:y=>{
      state.py=y;state.vx=state.vy=state.vz=0;state.flyMode=false;state.onGround=true;stairOffset=0;
      if(creativeSandbox?.jetpack)creativeSandbox.jetpack.active=false;
      if(avatar.visible){avatar.position.set(state.px,y,state.pz);avatar.rotation.y=state.yaw;}
    },
    onExit:pose=>{
      releaseControls();
      Object.assign(state,{px:pose.x,py:pose.y+.04,pz:pose.z,yaw:pose.yaw??state.yaw,pitch:0,
        vx:0,vy:0,vz:0,onGround:true,flyMode:false});
      stairOffset=0;
    }
  });
  return true;
}

creativeSandbox = createCreativeSandboxController({
  scene, audio, state, vehicles, carFleet: CREATIVE_CAR_FLEET, planeFleet: PLANE_FLEET,
  canTestDriveCars,equipCarSpec:equipCreativeTrial,equipPlaneSpec,
  botGround:{read:getBlock,solid:isStaticVoxelSolid,blocked:boxCollidesWorld,bounds:activePlayBounds},
  loadTankGLB: () => loadCachedGLB('assets/models/tank_bastion.glb', 7.4, 0),
  groundY: (x,z,floor) => getFloorUnder(x,z,floor??(activeCustomMap ? activeCustomMap.maxY + 12 : 60)),
  interior:roomDetails.physics,raycastDir, explodeAt, spawnParticle, enterMode, showPrompt,
  getAimRay: getBRAimRay, tracerOrigin, visualTracerOrigin, tankViewDirection, sandboxParking, releaseControls,
  openGarage: (tab = 'car') => garageShowroom.open(tab),
  metroRailEnabled,warpToMetroStation,
  canSpawnVehicles:()=>!(riding?.train&&metroRailEnabled())&&!(creativeTowerLiftTerrain&&creativeTowerLift?.riding)&&!lightworksRiding(),
  canUseJetpack:()=>!riding&&!creativeTowerLift?.riding&&!lightworksRiding()&&!document.hidden&&!document.body.classList.contains('menu-open'),
  canUseFlight:allowLightworksTravel,
  setTimeOfDay: (v) => { state.timeOfDay = v; },
  setWeatherMode: (mode) => { climate.mode = mode; showPrompt(`WEATHER: ${mode.toUpperCase()}`, 1.4); },
  onWarpPoint: (x, z, label) => {
    if(creativeTowerLiftTerrain&&creativeTowerLift?.riding||lightworksRiding()){showPrompt('Exit the lift at a floor first.',2);return;}
    if (state.mode !== 'foot') enterMode('foot');
    const y = getFloorUnder(x, z, activeCustomMap ? activeCustomMap.maxY + 12 : 60) + 0.18;
    Object.assign(state, { px: x, py: y, pz: z, vx: 0, vy: 0, vz: 0 });
    showPrompt(`WARPED TO ${label}`, 1.4);
  },
  openWorldPois: CREATIVE_MAPS[3].pois
});
wuwaMinimap = createWuWaMinimap({
  getTerrainInfo, getBr: () => brMatch, getRacing: () => racingCtrl, vehicles, showPrompt, releaseControls
});
document.getElementById('btn-start-garage')?.addEventListener('click', () => garageShowroom.open('car'));
document.getElementById('btn-garage')?.addEventListener('click', () => garageShowroom.open(state.mode === 'plane' ? 'plane' : state.mode === 'tank' ? 'tank' : 'car'));
let _lastEjectAt = 0;
function triggerBrDropAction(quick = false) {
  const now = performance.now();
  if (now - _lastEjectAt < 250) return;
  _lastEjectAt = now;
  if (!brMatch?.active) return;
  if (brMatch.phase === 'plane') brMatch.ejectFromPlane(quick);
  else if (brMatch.phase === 'skydive' && !quick) brMatch.deployChuteNow();
}
const _ejectBtnEl = document.getElementById('br-eject-btn');
const _quickBtnEl = document.getElementById('br-quickdrop-btn');
// A single deliberate click covers mouse, touch, and keyboard activation.
// Firing on both pointer-down and click could also deploy the chute on the eject gesture.
_ejectBtnEl?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); triggerBrDropAction(false); });
_quickBtnEl?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); triggerBrDropAction(true); });
document.getElementById('br-throw-btn')?.addEventListener('click', () => brMatch?.throwActiveGrenade());
for (const sk of ['primary1', 'primary2', 'sidearm', 'melee']) document.getElementById('br-slot-' + sk)?.addEventListener('click', () => brMatch?.selectSlot(sk));
for (const mid of ['first_aid', 'bandage', 'energy_drink']) document.getElementById('br-med-' + mid)?.addEventListener('click', () => brMatch?.startHeal(mid));
document.getElementById('br-play-again')?.addEventListener('click', () => launchBattleRoyale(activeBrMap));
document.getElementById('br-back-menu')?.addEventListener('click', () => location.assign(location.pathname));
const hideRaceResults=()=>document.getElementById('race-result-modal')?.classList.remove('open');
document.getElementById('race-play-again')?.addEventListener('click', () => {
  hideRaceResults();
  if(!lastRace||lastRace.format==='Championship')return openRaceSelector();
  return launchRace(lastRace.tr,lastRace.idx,lastRace.car,lastRace.format,lastRace.rules);
});
document.getElementById('race-best-ghost')?.addEventListener('click',()=>{
  if(!lastRace||raceLaunching||document.getElementById('race-best-ghost').hidden)return;
  hideRaceResults();return launchRace(lastRace.tr,lastRace.idx,lastRace.car,'Time Attack',lastRace.rules);
});
document.getElementById('race-change-track')?.addEventListener('click',()=>{hideRaceResults();openRaceSelector(lastRace?.rules);});
document.getElementById('race-back-menu')?.addEventListener('click', () => location.assign(location.pathname));
if(document.getElementById('car-arena-launch')){
  const {createCarArenaUi}=await import('./car-arena-ui.js');
  carArenaUi=createCarArenaUi({onOpen:openCarArena,onStart:launchCarArena,onPower:()=>{
    if(state.started&&!state.loading&&!blocked()&&carArena?.active){audio.init();carArena.fire();}
  },onPowerHeld:held=>{
    if(!held)carArena?.setFireHeld(false,'pointer');
    else if(state.started&&!state.loading&&!blocked()&&carArena?.active){audio.init();carArena.setFireHeld(true,'pointer');}
  },onPause:pauseCarArena,onResume:resumeCarArena,onRetry:()=>launchCarArena(lastArenaSetup),onMenu:leaveCarArena});
}
initLauncher();installLibrary();
if(carArenaUi&&!sandboxSession&&worldUrl.searchParams.get('event')==='arena')openCarArena();
let challenges={active:false};
if(new URLSearchParams(location.search).has('legacy')){
const {createChallenges}=await import('./challenges.js');
challenges=createChallenges({renderer,audio,mobile:IS_MOBILE,environment:scene.environment,art:{voxelMat,lampMat,skyMat,mobile:IS_MOBILE},
  restoreVehicle:async(id,key)=>{
    const index=(id==='car'?CAR_FLEET:PLANE_FLEET).findIndex(spec=>spec.id===key);
    if(index<0)throw Error('Unknown vehicle');
    if(id==='car'){
      const selected=visibleFleetCar(CAR_FLEET[index])?index:0;
      if(await equipCarSpec(selected,null,false)!==true)throw Error('Could not equip a saved car');
    }else await equipPlaneSpec(index);
    return vehicles[id];
  },
  density:()=>Math.min(qualityLevel,2),restoreResolution:onResize,
  garage:tab=>openGarage(tab,true),release:releaseControls});
} else document.getElementById('ch-settings').onclick=()=>document.getElementById('btn-preferences').click();
document.getElementById('world-home').onclick=async()=>{if(await saveWorldNow(true))location.assign(location.pathname);};
{
  const panel=document.getElementById('backup-panel'),list=document.getElementById('backup-list');
  const file=document.getElementById('backup-file'),detail=document.getElementById('backup-detail');
  const apply=document.getElementById('backup-apply');
  let candidate,versions,request=0;
  async function preview(fromFile){
    const id=++request;
    candidate=null;apply.disabled=true;
    try{
      if(fromFile)list.value='';else file.value='';
      if(!file.files.length&&!list.value){detail.textContent='Choose a save for this '+state.gameMode+' world.';return;}
      const data=fromFile?await readBackup(file.files[0]):await versions[Number(list.value)].load();
      if(id!==request)return;
      if(!fromFile){data.schema??=1;data.mode??=state.gameMode;}
      candidate=validateBackup(data,state.gameMode);
      detail.textContent=state.gameMode+' · '+data.edits.length+' edited blocks. Restoring replaces this world. Your current progress will be saved first.';
      apply.disabled=false;
    }catch(error){if(id===request)detail.textContent=error.message;}
  }
  list.onchange=()=>preview(false);
  file.onchange=()=>preview(true);
  document.getElementById('world-recover').onclick=async()=>{
    panel.showModal();
    list.replaceChildren(new Option('Choose a revision',''));
    preview(false);
    try{
      if(saveBlocked||!repository)throw Error('Storage unavailable. Export your progress before reloading.');
      versions=await repository.versions();
      versions.forEach((v,i)=>list.add(new Option('#'+v.revision+' · '+new Date(v.savedAt).toLocaleString(),String(i))));
    }catch(error){detail.textContent=error.message;}
  };
  apply.onclick=async()=>{
    const selected=candidate;
    if(!selected||saveBlocked)return;
    apply.disabled=list.disabled=file.disabled=true;
    try{
      if(!await saveWorldNow(true))throw Error('Could not save current progress. Restore cancelled.');
      saveBlocked=true;
      await repository.restore(selected,state.gameMode);
      location.reload();
    }catch(error){
      saveBlocked=false;
      detail.textContent=error.message;
      apply.disabled=list.disabled=file.disabled=false;
    }
  };
}
document.getElementById('world-export').onclick=async()=>{
  const data={schema:1,mode:state.gameMode,...worldSnapshot(),edits:[...overworldEdits]};
  const backup=crypto.subtle?await exportWorld(data):data;
  const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='voxel-earth-'+state.gameMode+'-'+Date.now()+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
};
if(ruralWorld){
  setGameMode('survival');
  for(const vehicle of vehicleList)vehicle.mesh.visible=false;
  buoy.visible=false;bayLife.visible=false;
  document.querySelector('#t-build .t-lbl').textContent='Place';
  document.querySelector('#t-mine .t-lbl').textContent='Mine';
  document.getElementById('btn-inv').textContent='Inventory (I)';
  document.getElementById('btn-craft-open').textContent='Inventory crafting';
}
if(landscape){
  buoy.visible=bayLife.visible=false;
  for(const vehicle of vehicleList){
    const x=vehicle.spawn.x,z=vehicle.spawn.z;
    vehicle.spawn.y=getTopGroundY(x,z)+.1;
    vehicle.pos.copy(vehicle.spawn);
  }
}
if(worldUrl.searchParams.has('launch')){
  worldUrl.searchParams.delete('launch');
  history.replaceState(null,'',worldUrl);
  startExp('foot');
}
animate();
