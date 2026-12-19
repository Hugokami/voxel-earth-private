import {lotPlan} from './footprints.js';
import { districtBlock } from './archive-world.js';
// Pure world constants, block palette, atlas tile mapping, and deterministic terrain/city generator.
/* ============================================================
   1. INFINITE WORLD CONSTANTS, BLOCKS & DETERMINISTIC HASH
   ============================================================ */
export const PISTON_DIRS = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
export const CHUNK = 16;
export const GENERATED_HEIGHT = 68;
export const CITY_HEIGHT = 232;
export const H = 322;
export const FLIGHT_CEILING = 512;
export const WATER_Y = 16;

export const B = {
  BED:159, BEDROLL:160, MERIDIAN_FROST:161, MERIDIAN_LINTEL:162,
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, COBBLE: 4, SAND: 5,
  SANDSTONE: 6, SNOW: 7, OAK_LOG: 8, OAK_LEAVES: 9, OAK_PLANK: 10,
  BRICK: 11, GLASS: 12, GLOWSTONE: 13, TNT: 14, DIAMOND_ORE: 15,
  DIAMOND_BLK: 16, CRAFT_TABLE: 17, BOOKSHELF: 18, ASPHALT: 19,
  ROAD_YELLOW: 20, ROAD_WHITE: 21, CONCRETE: 22, ROOF: 23,
  CACTUS: 24, BIRCH_LOG: 25, SPRUCE_LEAVES: 26, STEEL: 27,
  GOLD_BLK: 28, WATER: 29, PRISMARINE: 30, CORAL: 31, COPPER: 32, PISTON: 33, HEAD: 34, RAIL:35, BOOST_RAIL:36, BRAKE_RAIL:37, SLIME:38, PINK:62,
  CURTAIN_GLASS: 63, DARK_GLASS: 64, LIMESTONE: 65, SIDEWALK: 66, CROSSWALK: 67, BIKE_LANE: 68,
  NEON_CYAN: 69, NEON_PINK: 70, NEON_GOLD: 71, TRAFFIC_RED: 72, MARBLE_TRIM: 73, VENT_GRATE: 74,
  REDSTONE_DUST: 116, REDSTONE_DUST_ON: 117, REDSTONE_TORCH: 118, REDSTONE_TORCH_OFF: 119,
  REDSTONE_BLOCK: 120, LEVER_OFF: 121, LEVER_ON: 122, BUTTON_OFF: 123, BUTTON_ON: 124,
  PRESSURE_PLATE: 125, PRESSURE_PLATE_ON: 126, REPEATER_OFF: 127, REPEATER_ON: 128,
  OBSERVER: 129, OBSERVER_ON: 130, REDSTONE_LAMP: 131, REDSTONE_LAMP_ON: 132,
  STICKY_PISTON: 133, STICKY_HEAD: 134, DISPENSER: 135, NOTE_BLOCK: 136, TARGET_BLOCK: 137,
  REDSTONE_ORE: 138, IRON_BARS: 139, HONEY_BLOCK: 140,
  COAL_ORE: 141, IRON_ORE: 142, COPPER_ORE: 143, GOLD_ORE: 144, LAPIS_ORE: 145, EMERALD_ORE: 146, CHEST: 147,
  TORCH: 148, FENCE: 149, LADDER: 150, NETHERRACK: 151, SEA_LANTERN: 152, MAGMA: 153, HAY_BALE: 154, JACK_O_LANTERN: 155, SEED_CAPSULE: 156, GROW_BED: 157, TRANSIT: 158
};

export const districtBlocks=["AMETHYST","DEEPSLATE","BLACKSTONE","QUARTZ","MOSS","MOSS BRICKS","RED SAND","RED SANDSTONE","LAPIS","EMERALD","OBSIDIAN","TUFF","CALCITE","BASALT","POLISHED GRANITE","END STONE","MUD BRICK","BLUE ICE","WARPED PLANK","CRIMSON PLANK","HONEYCOMB","PURPUR","DARK PRISMARINE"];
export const districtColors=[0x9e79d7,0x464951,0x302e39,0xe6e0d5,0x708c43,0x626f46,0xb85e35,0xad6948,0x315997,0x36b978,0x38274e,0x68736c,0xd9ddd1,0x53545a,0xb47d71,0xcece94,0x91705b,0x77bce4,0x448c80,0x95435f,0xd59937,0xac83a9,0x375e55];
export const BUILD_CATALOG = [
  { id: B.GRASS, name: 'GRASS BLOCK', tile: 0 },
  { id: B.COBBLE, name: 'COBBLESTONE', tile: 4 },
  { id: B.OAK_PLANK, name: 'OAK PLANKS', tile: 10 },
  { id: B.BRICK, name: 'BRICKS', tile: 11 },
  { id: B.GLASS, name: 'GLASS', tile: 12 },
  { id: B.GLOWSTONE, name: 'GLOWSTONE', tile: 13 },
  { id: B.TNT, name: 'TNT (Z TO IGNITE)', tile: 14 },
  { id: B.DIAMOND_BLK, name: 'DIAMOND BLOCK', tile: 16 },
  { id: B.ASPHALT, name: 'ROAD ASPHALT', tile: 19 },
  { id: B.OAK_LOG, name: 'OAK LOG', tile: 8 },
  { id: B.BIRCH_LOG, name: 'BIRCH LOG', tile: 28 },
  { id: B.OAK_LEAVES, name: 'OAK LEAVES', tile: 9 },
  { id: B.STEEL, name: 'SKYSCRAPER STEEL', tile: 30 },
  { id: B.GOLD_BLK, name: 'GOLD BLOCK', tile: 31 },
  { id: B.CRAFT_TABLE, name: 'CRAFTING TABLE', tile: 17 },
  { id: B.BOOKSHELF, name: 'BOOKSHELF', tile: 18 },
  { id: B.CONCRETE, name: 'CONCRETE', tile: 22 },
  { id: B.ROOF, name: 'TERRACOTTA ROOF', tile: 23 },
  { id: B.STONE, name: 'STONE', tile: 3 },
  { id: B.DIRT, name: 'DIRT', tile: 2 },
  { id: B.SAND, name: 'SAND', tile: 5 },
  { id: B.SANDSTONE, name: 'SANDSTONE', tile: 6 },
  { id: B.SNOW, name: 'SNOW BLOCK', tile: 7 },
  { id: B.DIAMOND_ORE, name: 'DIAMOND ORE', tile: 15 },
  { id: B.SPRUCE_LEAVES, name: 'SPRUCE LEAVES', tile: 29 },
  { id: B.CACTUS, name: 'CACTUS', tile: 24 },
  { id: B.ROAD_YELLOW, name: 'YELLOW LINE', tile: 20 },
  ...['PRISMARINE','FIRE CORAL','CUT COPPER','LIFT PISTON (USE TO PULSE)'].map((name,i)=>({name,id:30+i,tile:32+i})),
  ...['RAIL (EAST–WEST)','POWERED RAIL','BRAKE RAIL','BOUNCE BLOCK'].map((name,i)=>({name,id:35+i,tile:37+i})),
  ...districtBlocks.map((name,i)=>({name,id:39+i,tile:41+i})),
  { id: B.CURTAIN_GLASS, name: 'CURTAIN GLASS', tile: 65 },
  { id: B.DARK_GLASS, name: 'SMOKED GLASS', tile: 66 },
  { id: B.LIMESTONE, name: 'ART-DECO LIMESTONE', tile: 67 },
  { id: B.SIDEWALK, name: 'SIDEWALK SLAB', tile: 68 },
  { id: B.CROSSWALK, name: 'ZEBRA CROSSWALK', tile: 69 },
  { id: B.BIKE_LANE, name: 'BIKE LANE', tile: 70 },
  { id: B.NEON_CYAN, name: 'NEON CYAN LED', tile: 71 },
  { id: B.NEON_PINK, name: 'NEON PINK LED', tile: 72 },
  { id: B.NEON_GOLD, name: 'NEON GOLD LED', tile: 73 },
  { id: B.TRAFFIC_RED, name: 'BEACON RED LED', tile: 74 },
  { id: B.MARBLE_TRIM, name: 'FLUTED MARBLE', tile: 75 },
  { id: B.VENT_GRATE, name: 'HVAC LOUVER', tile: 76 },
  // Weapons & Tools (equipped on default hotbar slots 1..4 + selectable in I inventory)
  { id: -1, weaponId: 'sword_diamond', cat: 'weapon', name: 'DIAMOND SWORD', tile: 150 },
  { id: -2, weaponId: 'rifle_m4', cat: 'weapon', name: 'M4A1 ASSAULT RIFLE', tile: 151 },
  { id: -3, weaponId: 'sniper_awp', cat: 'weapon', name: 'AWP SNIPER (8X SCOPE)', tile: 152 },
  { id: -4, weaponId: 'shotgun_tac', cat: 'weapon', name: 'TACTICAL SHOTGUN', tile: 153 },
  { id: -5, weaponId: 'rpg_launcher', cat: 'weapon', name: 'RPG ROCKET LAUNCHER', tile: 154 },
  { id: -6, weaponId: 'redstone_wrench', cat: 'redstone', name: 'REDSTONE WRENCH', tile: 155 },
  { id: -7, weaponId: 'pickaxe_diamond', cat: 'weapon', name: 'DIAMOND PICKAXE (2X ORE)', tile: 156 },
  { id: -8, weaponId: 'bow_minecraft', cat: 'weapon', name: 'MINECRAFT BOW', tile: 157 },
  { id: -9, weaponId: 'golden_apple', cat: 'weapon', name: 'GOLDEN APPLE (+50 HP)', tile: 31 },
  { id: -10, weaponId: 'ender_pearl', cat: 'weapon', name: 'ENDER PEARL (TELEPORT)', tile: 16 },
  // True 15-Level Redstone & Mechanisms
  { id: B.REDSTONE_DUST, cat: 'redstone', name: 'REDSTONE DUST', tile: 118 },
  { id: B.REDSTONE_TORCH, cat: 'redstone', name: 'REDSTONE TORCH', tile: 120 },
  { id: B.REDSTONE_BLOCK, cat: 'redstone', name: 'REDSTONE BLOCK', tile: 122 },
  { id: B.LEVER_OFF, cat: 'redstone', name: 'LEVER (R-CLICK TOGGLE)', tile: 123 },
  { id: B.BUTTON_OFF, cat: 'redstone', name: 'STONE BUTTON', tile: 125 },
  { id: B.PRESSURE_PLATE, cat: 'redstone', name: 'PRESSURE PLATE', tile: 127 },
  { id: B.REPEATER_OFF, cat: 'redstone', name: 'REDSTONE REPEATER', tile: 129 },
  { id: B.OBSERVER, cat: 'redstone', name: 'OBSERVER', tile: 131 },
  { id: B.REDSTONE_LAMP, cat: 'redstone', name: 'REDSTONE LAMP', tile: 133 },
  { id: B.STICKY_PISTON, cat: 'redstone', name: 'STICKY PISTON', tile: 135 },
  { id: B.DISPENSER, cat: 'redstone', name: 'DISPENSER', tile: 137 },
  { id: B.NOTE_BLOCK, cat: 'redstone', name: 'NOTE BLOCK (R-CLICK TUNE)', tile: 138 },
  { id: B.TARGET_BLOCK, cat: 'redstone', name: 'TARGET BLOCK', tile: 139 },
  { id: B.HONEY_BLOCK, cat: 'redstone', name: 'HONEY BLOCK', tile: 142 },
  // Ores, Chest & Extra Blocks
  { id: B.CHEST, cat: 'block', name: 'LOOT CHEST', tile: 149 },
  { id: B.REDSTONE_ORE, cat: 'block', name: 'REDSTONE ORE', tile: 140 },
  { id: B.IRON_BARS, cat: 'block', name: 'IRON BARS', tile: 141 },
  { id: B.COAL_ORE, cat: 'block', name: 'COAL ORE', tile: 143 },
  { id: B.IRON_ORE, cat: 'block', name: 'IRON ORE', tile: 144 },
  { id: B.COPPER_ORE, cat: 'block', name: 'COPPER ORE', tile: 145 },
  { id: B.GOLD_ORE, cat: 'block', name: 'GOLD ORE', tile: 146 },
  { id: B.LAPIS_ORE, cat: 'block', name: 'LAPIS ORE', tile: 147 },
  { id: B.EMERALD_ORE, cat: 'block', name: 'EMERALD ORE', tile: 148 },
  { id: B.TORCH, cat: 'block', name: 'TORCH (WARM LIGHT)', tile: 13 },
  { id: B.FENCE, cat: 'block', name: 'OAK FENCE', tile: 10 },
  { id: B.LADDER, cat: 'block', name: 'CLIMBABLE LADDER', tile: 8 },
  { id: B.NETHERRACK, cat: 'block', name: 'NETHERRACK', tile: 11 },
  { id: B.SEA_LANTERN, cat: 'block', name: 'SEA LANTERN (SET HOME)', tile: 71 },
  { id: B.MAGMA, cat: 'block', name: 'MAGMA BLOCK', tile: 74 },
  { id: B.HAY_BALE, cat: 'block', name: 'HAY BALE (USE FOR RATIONS)', tile: 73 },
  { id: B.TRANSIT, cat: 'block', name: 'TRANSIT WINDOW (PLACE A PAIR)', tile: 68 },
  { id: B.JACK_O_LANTERN, cat: 'block', name: 'JACK O LANTERN', tile: 13 },
  { id:-13,weaponId:'sword_wood',cat:'weapon',name:'WOODEN SWORD',tile:150 },
  { id:-14,weaponId:'pickaxe_stone',cat:'weapon',name:'STONE PICKAXE',tile:156 },
  { id:B.BED,cat:'block',name:'CEDAR BED',tile:91 },
  { id:B.BEDROLL,cat:'block',name:'SLEEPING BAG',tile:86 }
];

export function hash2(x, z) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function hash3(x, y, z) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 1442695041) + Math.imul(z | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function smooth(t) { return t * t * (3 - 2 * t); }
export function noise2(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = smooth(x - xi), zf = smooth(z - zi);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return (a + (b - a) * xf) + ((c + (d - c) * xf) - (a + (b - a) * xf)) * zf;
}
export function fbm(x, z, oct = 4) {
  let v = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < oct; i++) {
    v += noise2(x * freq, z * freq) * amp;
    freq *= 2.03; amp *= 0.5;
  }
  return v;
}

export const TILE = 16, PAD = 4, CELL = TILE + PAD * 2, ATLAS_COLS = 16, ATLAS_ROWS = 10;
export function getBlockTile(id, face) { if(id===B.SEED_CAPSULE)return 13;
  if(id===B.BED)return 91;
  if(id===B.BEDROLL)return 86;
  if(id===B.MERIDIAN_LINTEL)return 4; // authored Shop rear lintel uses the original cobble
  if(id===B.MERIDIAN_FROST)return 66; // fallback atlas when not in the packed structural batch
  if(id===B.GROW_BED)return 32;
  if(id===B.TRANSIT)return 68;
  if(id===B.PINK)return 64;
  if (id === B.TORCH || id === B.JACK_O_LANTERN) return 13;
  if (id === B.FENCE) return 10;
  if (id === B.LADDER) return 8;
  if (id === B.NETHERRACK) return 11;
  if (id === B.SEA_LANTERN) return 71;
  if (id === B.MAGMA) return 74;
  if (id === B.HAY_BALE) return 73;
  if (id >= 116 && id <= 147) return id + 2;
  if (id >= 75 && id <= 115) return id + 2;
  if (id >= B.CURTAIN_GLASS && id <= B.VENT_GRATE) return id === B.CROSSWALK && face !== 0 ? 19 : id + 2;
  if (id >= B.PRISMARINE && id < 39+districtBlocks.length) return id + 2;
  switch (id) {
    case B.GRASS: return face === 0 ? 0 : (face === 1 ? 2 : 1);
    case B.DIRT: return 2; case B.STONE: return 3; case B.COBBLE: return 4;
    case B.SAND: return 5; case B.SANDSTONE: return 6; case B.SNOW: return 7;
    case B.OAK_LOG: return (face === 0 || face === 1) ? 25 : 8;
    case B.OAK_LEAVES: return 9; case B.OAK_PLANK: return 10; case B.BRICK: return 11;
    case B.GLASS: return 12; case B.GLOWSTONE: return 13;
    case B.TNT: return (face === 0 || face === 1) ? 26 : 14;
    case B.DIAMOND_ORE: return 15; case B.DIAMOND_BLK: return 16;
    case B.CRAFT_TABLE: return face === 0 ? 17 : 27;
    case B.BOOKSHELF: return (face === 0 || face === 1) ? 10 : 18;
    case B.ASPHALT: return 19;
    case B.ROAD_YELLOW: return face === 0 ? 20 : 19;
    case B.ROAD_WHITE: return face === 0 ? 21 : 19;
    case B.CONCRETE: return 22; case B.ROOF: return 23; case B.CACTUS: return 24;
    case B.BIRCH_LOG: return (face === 0 || face === 1) ? 25 : 28;
    case B.SPRUCE_LEAVES: return 29; case B.STEEL: return 30; case B.GOLD_BLK: return 31;
    default: return 3;
  }
}

export function mod256(n) {
  let r = n % 256;
  if (r > 128) r -= 256;
  if (r < -128) r += 256;
  return r;
}

export const CITY_THEMES = [
  { name: 'METROPOLIS CITY', lane: B.BIKE_LANE, center: B.ROAD_YELLOW, plaza: B.CONCRETE, log: B.OAK_LOG, leaf: B.OAK_LEAVES, lamp1: B.TRAFFIC_RED, lamp2: B.GLOWSTONE, frame: B.STEEL, trim: B.MARBLE_TRIM, glass: B.CURTAIN_GLASS, roof: B.STEEL, accent: B.NEON_CYAN, hScale: 1.08 },
  { name: 'CYBER TOKYO', lane: B.BIKE_LANE, center: B.NEON_CYAN, plaza: B.CONCRETE, log: B.OAK_LOG, leaf: B.PINK, lamp1: B.NEON_PINK, lamp2: B.NEON_CYAN, frame: 49, trim: 41, glass: B.DARK_GLASS, roof: 49, accent: B.NEON_PINK, hScale: 1.15 },
  { name: 'RIVIERA CITY', lane: B.BIKE_LANE, center: B.ROAD_YELLOW, plaza: B.LIMESTONE, log: B.BIRCH_LOG, leaf: B.OAK_LEAVES, lamp1: B.TRAFFIC_RED, lamp2: B.GLOWSTONE, frame: B.ROOF, trim: B.LIMESTONE, glass: 107, roof: B.ROOF, accent: B.SANDSTONE, hScale: 0.72 },
  { name: 'SOLARPUNK ECO-CITY', lane: 43, center: B.ROAD_YELLOW, plaza: B.CONCRETE, log: B.OAK_LOG, leaf: B.OAK_LEAVES, lamp1: B.TRAFFIC_RED, lamp2: B.GLOWSTONE, frame: B.MARBLE_TRIM, trim: 43, glass: B.CURTAIN_GLASS, roof: 43, accent: B.NEON_CYAN, hScale: 0.96 },
  { name: 'NORDIC FROST CITADEL', lane: 58, center: B.NEON_CYAN, plaza: 51, log: B.OAK_LOG, leaf: B.SPRUCE_LEAVES, lamp1: B.NEON_CYAN, lamp2: B.GLOWSTONE, frame: 51, trim: 58, glass: 107, roof: B.SNOW, accent: B.NEON_CYAN, hScale: 0.92 },
  { name: 'DESERT OASIS METROPOLIS', lane: B.SANDSTONE, center: B.GOLD_BLK, plaza: 113, log: B.BIRCH_LOG, leaf: B.OAK_LEAVES, lamp1: B.NEON_GOLD, lamp2: B.GLOWSTONE, frame: 113, trim: B.COPPER, glass: 111, roof: B.GOLD_BLK, accent: B.NEON_GOLD, hScale: 0.85 },
  { name: 'INDUSTRIAL STEAMPUNK', lane: B.VENT_GRATE, center: B.ROAD_YELLOW, plaza: 54, log: B.OAK_LOG, leaf: B.SPRUCE_LEAVES, lamp1: B.NEON_GOLD, lamp2: B.GLOWSTONE, frame: B.BRICK, trim: B.COPPER, glass: B.DARK_GLASS, roof: B.STEEL, accent: B.NEON_GOLD, hScale: 0.94 },
  { name: 'ART-DECO EMERALD', lane: 48, center: B.GOLD_BLK, plaza: 41, log: B.OAK_LOG, leaf: B.OAK_LEAVES, lamp1: B.NEON_GOLD, lamp2: B.NEON_CYAN, frame: 41, trim: B.GOLD_BLK, glass: B.DARK_GLASS, roof: 48, accent: B.NEON_GOLD, hScale: 1.18 }
];

export function getCityTheme(gx, gz) {
  if (gx === 0 && gz === 0) return 0; // Downtown Manhattan
  if (gx === 0 && gz === 2) return 1; // Cyber Tokyo
  if (gx === 0 && gz === -2) return 3; // Solarpunk Eco-City
  if (gx === 2 && gz === 2) return 2; // Mediterranean Riviera
  return Math.floor(hash2(gx * 53 + 19, gz * 71 + 29) * CITY_THEMES.length) % CITY_THEMES.length;
}
export function isCityHubAt(gx, gz) {
  if (gx === -2 && gz === -2) return false; // Reserved for Great Pyramid & Oasis
  if ((gx === 0 && gz === 0) || (gx === 0 && gz === 2) || (gx === 0 && gz === -2) || (gx === 2 && gz === 2)) return true;
  return hash2(gx * 31 + 7, gz * 47 + 13) > 0.28;
}
export function getBiome(x, z) {
  if (x >= 1024 && x < 1600 && z >= 1024 && z < 1600) return 'MIDTOWN MANHATTAN';
  if (x >= 1024 && x < 1600 && z >= 1792 && z < 2368) return 'FUTURE CITY 5.5';
  if (x >= -1536 && x < -960 && z >= -1536 && z < -960) return 'SHIBUYA TOKYO';
  if (x >= 2048 && x < 2624 && z >= 256 && z < 832) return 'WORLD OF WORLDS';
  const rx = mod256(x), rz = mod256(z);
  const gx = Math.round(x / 256), gz = Math.round(z / 256);
  if (gx === -2 && gz === -2 && rx >= 10 && rx <= 96 && rz >= 10 && rz <= 96) return 'GREAT PYRAMID & OASIS';
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 452) return edgeDist > 466 ? 'DEEP OCEAN' : 'COASTAL BEACH';
  if (x >= -215 && x <= -145 && z >= 145 && z <= 215) return 'MILITARY DEPOT';
  const isCityHub = edgeDist <= 430 && !(x >= 96 && z >= -70 && z <= 190) && isCityHubAt(gx, gz);
  const isOrigin = gx === 0 && gz === 0;
  const inCityArea = isOrigin
    ? (rx >= 9 && rx <= 86 && rz >= 9 && rz <= 60)
    : (Math.abs(rx) >= 9 && Math.abs(rx) <= 112 && Math.abs(rz) >= 9 && Math.abs(rz) <= 112);
  if (isCityHub && inCityArea) {
    return CITY_THEMES[getCityTheme(gx, gz)].name;
  }
  const temp = fbm(x / 180 + 11.4, z / 180 + 5.2, 3);
  const humid = fbm(x / 180 - 7.1, z / 180 + 19.3, 3);
  if (temp > 0.63) return 'DESERT';
  if (temp < 0.34) return 'SNOWY TAIGA';
  if (humid > 0.55) return 'BIRCH & OAK FOREST';
  return 'PLAINS';
}

export const MAP_HALF = 512;
export const MAP_MIN = -512;
export const MAP_MAX = 512;
export const ISLAND_COAST = 468;
export const RAIL_MIN_X = -440;
export const RAIL_MAX_X = 440;
export const RAIL_STATION_STEP = 200;
export const RAIL_STATIONS = [
  { name: 'WEST HARBOR', x: -410 },
  { name: 'WEST VILLAGE', x: -190 },
  { name: 'DOWNTOWN CENTRAL', x: 34 },
  { name: 'EAST PIER', x: 240 },
  { name: 'SUNRISE COAST', x: 410 }
];
export const NS_RAIL_STATIONS = [
  { name: 'NORTH ECO GATE', z: -410 },
  { name: 'NORTH PLAZA', z: -180 },
  { name: 'DOWNTOWN SKYHUB', z: 0 },
  { name: 'SOUTH HARBOR', z: 210 },
  { name: 'CYBER COAST', z: 410 }
];
export function getNextExpressStation(axis, pos, dir) {
  const list = axis === 'x' ? RAIL_STATIONS : NS_RAIL_STATIONS;
  const key = axis === 'x' ? 'x' : 'z';
  let best = null;
  for (let i = 0; i < list.length; i++) {
    const s = list[i][key];
    if (dir > 0 ? s > pos + 4 : s < pos - 4) {
      if (!best || (dir > 0 ? s < best.pos : s > best.pos)) best = { name: list[i].name, pos: s };
    }
  }
  if (best) return best;
  const idx = dir > 0 ? list.length - 1 : 0;
  return { name: list[idx].name, pos: list[idx][key] };
}
export const hotelSites=[[1505,151,28,20,66],[1584,146,20,23,61],[1551,194,29,16,56]];
export const raceCourses=[[1400,-1350,580,180,54],[-1500,1450,860,285,66]];
export const IMPORTED_BOUNDS = [
  [1024, 1600, 1024, 1600],
  [1024, 1600, 1792, 2368],
  [-1536, -960, -1536, -960],
  [2048, 2624, 256, 832]
];
export function getTerrainInfo(x, z) {
  const nx = x / 66, nz = z / 66;
  const cont = fbm(nx + 1.7, nz + 3.1, 4);
  const mtn = Math.pow(Math.max(0, fbm(nx * 1.3 + 9.2, nz * 1.3 - 4.4, 3) - 0.40), 1.72) * 44;
  let h = Math.round(11 + cont * 16 + mtn);

  const bayD = Math.hypot((x - 105) / 36, (z - 22) / 36);
  if (bayD < 1.0) h -= Math.round((1 - bayD) * 15);
  // Open Deep Ocean beside the Harbor Pier & Sport Yacht (x >= 106, z = -70..190)
  if (x >= 96 && z >= -70 && z <= 190) {
    const edgeIn = Math.min(1, (x - 96) / 14);
    const zIn = Math.min(1, Math.min(z + 70, 190 - z) / 18);
    const oceanBlend = edgeIn * zIn;
    if (oceanBlend > 0) h = Math.round(h * (1 - oceanBlend) + 6 * oceanBlend);
  }

  if (x >= -48 && x <= -12 && z >= -74 && z <= 74) {
    const b = Math.min(1, Math.min(x + 48, -12 - x, z + 74, 74 - z) / 6);
    h = Math.round(h * (1 - b) + 20 * b);
  }

  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  // Military Armored Depot plateau (-215..-145, 145..215) & Downtown Helipad Plaza (16..34, 16..34)
  if (x >= -215 && x <= -145 && z >= 145 && z <= 215) {
    const b = Math.min(1, Math.min(x + 215, -145 - x, z - 145, 215 - z) / 5);
    h = Math.round(h * (1 - b) + 20 * b);
  }
  if (x >= 16 && x <= 34 && z >= 16 && z <= 34) {
    const b = Math.min(1, Math.min(x - 16, 34 - x, z - 16, 34 - z) / 4);
    h = Math.round(h * (1 - b) + 20 * b);
  }
  const rx = mod256(x), rz = mod256(z);
  const gx = Math.round(x / 256), gz = Math.round(z / 256);
  const isCityHub = edgeDist <= 430 && !(x >= 96 && z >= -70 && z <= 190) && isCityHubAt(gx, gz);
  const isOrigin = gx === 0 && gz === 0;
  const inCity = isCityHub && (isOrigin
    ? (rx >= 9 && rx <= 86 && rz >= 9 && rz <= 60)
    : (Math.abs(rx) >= 9 && Math.abs(rx) <= 112 && Math.abs(rz) >= 9 && Math.abs(rz) <= 112));

  if (inCity) {
    const edgeX = isOrigin ? Math.min(rx - 9, 86 - rx) : Math.min(Math.abs(rx) - 9, 112 - Math.abs(rx));
    const edgeZ = isOrigin ? Math.min(rz - 9, 60 - rz) : Math.min(Math.abs(rz) - 9, 112 - Math.abs(rz));
    const b = Math.min(1, Math.min(edgeX, edgeZ) / 5);
    h = Math.round(h * (1 - b) + 20 * b);
  } else if (gx === -2 && gz === -2 && rx >= 8 && rx <= 98 && rz >= 8 && rz <= 98) {
    const b = Math.min(1, Math.min(rx - 8, 98 - rx, rz - 8, 98 - rz) / 5);
    h = Math.round(h * (1 - b) + 20 * b);
  }
  if (x >= 8 && x <= 42 && z >= -42 && z <= -8) {
    const b = Math.min(1, Math.min(x - 8, 42 - x, z + 42, -8 - z) / 5);
    h = Math.round(h * (1 - b) + 20 * b);
  }
  for (const [x0, x1, z0, z1] of IMPORTED_BOUNDS) {
    const dx = x < x0 ? x0 - x : (x >= x1 ? x - (x1 - 1) : 0);
    const dz = z < z0 ? z0 - z : (z >= z1 ? z - (z1 - 1) : 0);
    const d = Math.max(dx, dz);
    if (d > 0 && d <= 20) {
      const b = 1 - d / 20;
      h = Math.round(h * (1 - b) + 20 * b);
    }
  }

  const onNS = edgeDist <= 442 && Math.abs(rx) <= 10, onEW = edgeDist <= 442 && Math.abs(rz) <= 10;
  const isHighway = onNS || onEW, roadY = 20;
  const distRoad = Math.min(Math.abs(rx), Math.abs(rz));
  if (edgeDist <= 442 && distRoad > 9 && distRoad <= 13) {
    const blend = 1 - (distRoad - 9) / 4;
    h = Math.round(h * (1 - blend * 0.72) + (roadY - 1) * (blend * 0.72));
  }
  if (edgeDist > 438) {
    const coastT = Math.min(1, (edgeDist - 438) / 38);
    h = Math.round(h * (1 - coastT) + 5 * coastT);
  }
  h = Math.max(4, Math.min(GENERATED_HEIGHT - 10, h));
  let trackSurface = null;
  if (x >= 52 && x <= 148 && z >= -113 && z <= -57) {
    const offset = Math.min(Math.abs(Math.hypot(x-80,z+85)-20),Math.abs(Math.hypot(x-120,z+85)-20));
    trackSurface = offset > 7 ? B.GRASS : offset > 6 ? ((x+z)&2 ? B.ROAD_WHITE : B.BRICK) : B.ASPHALT;
    if (z === -105 && x >= 79 && x <= 81) trackSurface = (x&1) ? B.ROAD_WHITE : B.ASPHALT;
  }
  if (isHighway) trackSurface=null;
  if (Math.abs(x-100)<=5 && z >= -85 && z < -5) trackSurface = B.ASPHALT;
  // Stadium centerlines have two tangent straights joined by semicircles.
  for(const [cx,cz,half,r,width] of raceCourses){
    if(Math.abs(z-cz)>r+width+3 || Math.abs(x-cx)>half+r+width+3)continue;
    const lateral=Math.hypot(Math.max(0,Math.abs(x-cx)-half),z-cz)-r;
    if(Math.abs(lateral)<=width+2){
      trackSurface=Math.abs(lateral)>width?((Math.floor(x/5)+Math.floor(z/5))%2?B.BRICK:B.ROAD_WHITE):
        Math.abs(x-cx)<2 && z<cz?((Math.floor(z/3)&1)?B.ROAD_WHITE:B.ASPHALT):
        Math.abs(lateral)%16<.8 && ((x+z)&15)<8?B.ROAD_WHITE:B.ASPHALT;
    }
  }
  return { h, trackSurface, biome: getBiome(x, z), isHighway, onNS, onEW, rx, rz, gx, gz, inCity, roadY };
}

// Underground caves, mine shaft entrance, and layered mineable ores (y = 1..17)
export function computeUnderground(x, y, z, column) {
  if (y <= 0) return B.STONE;
  // Walkable Mine Shaft staircase right near Spawn (x=18..20, z=-13..-1) descending from y=20 down to y=6
  if (x >= 18 && x <= 20 && z >= -13 && z <= -1) {
    const stepY = 20 - (-1 - z);
    if (y >= stepY && y <= stepY + 3) {
      if (y === stepY + 3 && (x === 18 || x === 20) && ((-z) % 3 === 0)) return B.GLOWSTONE;
      return B.AIR;
    }
    if (y === stepY - 1) return B.COBBLE;
  }
  // Open cavern chamber at bottom of Spawn Mine Shaft (x=13..25, z=-21..-12, y=6..11)
  if (x >= 13 && x <= 25 && z >= -21 && z <= -12 && y >= 6 && y <= 11) {
    if (y === 6 && x === 19 && z === -18) return B.CHEST;
    if (y === 6 && x === 21 && z === -18) return B.CRAFT_TABLE;
    if (y === 11 && (x === 15 || x === 23) && (z === -14 || z === -20)) return B.GLOWSTONE;
    return B.AIR;
  }
  // Natural 3D cave tunnels at y = 3..15 (never breaking y>=18 surface foundations!)
  if (y >= 3 && y <= 15) {
    let cavePhase = column?.cavePhase;
    if (cavePhase === undefined) {
      cavePhase = noise2(x * 0.068 + 13.7, z * 0.068 - 4.2) > 0.63
        ? noise2(x * 0.068 - 9.1, z * 0.068 + 17.5) * 6.28 : null;
      if (column) column.cavePhase = cavePhase;
    }
    if (cavePhase !== null && Math.sin(y * 0.42 + cavePhase) > 0.22) {
      // Occasional glowing cave crystal on cave ceilings & loot chests on cave floors
      if (y === 14 && hash3(x, y, z) > 0.985) return B.GLOWSTONE;
      if (y === 4 && hash3(x, y, z) > 0.996) return B.CHEST;
      return B.AIR;
    }
  }
  // Layered mineable ores
  const r = hash3(x * 3 + 11, y * 5 + 7, z * 3 + 19);
  if (y <= 8 && r > 0.982) return B.DIAMOND_ORE;
  if (y <= 10 && r > 0.962 && r <= 0.982) return B.REDSTONE_ORE;
  if (y <= 10 && r > 0.950 && r <= 0.962) return B.EMERALD_ORE;
  if (y <= 12 && r > 0.928 && r <= 0.950) return B.GOLD_ORE;
  if (y <= 12 && r > 0.912 && r <= 0.928) return B.LAPIS_ORE;
  if (y <= 16 && r > 0.875 && r <= 0.912) return B.IRON_ORE;
  if (y <= 17 && r > 0.840 && r <= 0.875) return B.COPPER_ORE;
  if (y <= 17 && r > 0.790 && r <= 0.840) return B.COAL_ORE;
  return y <= 6 ? 40 : B.STONE; // Deepslate below y=6, Stone above
}

const spawnHouses = [
  { x0: 12, z0: -28, w: 7, d: 7, bh: 4, wall: B.OAK_PLANK, roof: B.ROOF },
  { x0: 23, z0: -28, w: 8, d: 7, bh: 5, wall: B.BRICK, roof: B.COBBLE },
  { x0: 12, z0: -18, w: 7, d: 6, bh: 4, wall: B.COBBLE, roof: B.ROOF }
];

function hasImportedCurb(x, z) {
  return IMPORTED_BOUNDS.some(([x0, x1, z0, z1]) => {
    const dx = x < x0 ? x0 - x : x >= x1 ? x - x1 + 1 : 0;
    const dz = z < z0 ? z0 - z : z >= z1 ? z - z1 + 1 : 0;
    const d = Math.max(dx, dz);
    return d > 0 && d <= 2;
  });
}

// Compute block using PRECOMPUTED column terrain info (68x faster than recomputing per Y!)
export function computeBlockWithInfo(x, y, z, info, columnAt = getTerrainInfo) {
  if (y < 0 || y >= H) return B.AIR;
  // Research annex off the east wall of the starter mine, with a lit connecting hall.
  if(x>=25&&x<=48&&z>=-24&&z<=-10&&y>=5&&y<=12){
    const hall=x<=32&&z>=-18&&z<=-16;
    if(hall&&y>=6&&y<=9)return y===9&&x%3===0?B.SEA_LANTERN:B.AIR;
    if(x>=32||hall){
      if(y===5||y===12)return (x+z)%6===0?B.SEA_LANTERN:B.STEEL;
      if(x===32||x===48||z===-24||z===-10)return y===8?B.DARK_GLASS:B.STEEL;
      if((x===36||x===44)&&(z===-21||z===-13))return y%3?B.GLASS:B.SEA_LANTERN;
      if(y===6&&z===-23&&x%3!==0)return B.PRISMARINE;
      return B.AIR;
    }
  }
  const campus = districtBlock(B,x,y,z);
  if (campus !== null) return campus;
  const maxGenY = info.inCity ? CITY_HEIGHT : GENERATED_HEIGHT;
  if (y >= maxGenY) return B.AIR; if (y === 0) return B.STONE;
  const { h, biome, isHighway, onNS, onEW, rx, rz, gx, gz, inCity, roadY } = info;
  if (y >= 1 && y <= 17 && y < h - 2) return computeUnderground(x, y, z, info);
  if (x >= 18 && x <= 20 && z >= -13 && z <= -1 && y >= 18 && y <= 23) {
    const stepY = 20 - (-1 - z);
    if (y >= stepY && y <= stepY + 3) return B.AIR;
    if (y === stepY - 1) return B.COBBLE;
  }

  // The sky line crosses above the ground line. Reserve each loading gauge independently.
  if ((x >= 78 && x <= 95) || (z >= 78 && z <= 95)) for (let elevated = 0; elevated <= 1; elevated++) {
    const across = elevated ? x : z;
    if (across < 78 || across > 95) continue;
    const along = elevated ? z : x;
    const railY = elevated ? 27 : 20;
    const stations = elevated ? NS_RAIL_STATIONS : RAIL_STATIONS;
    const platform = across >= 92;
    if (platform && !stations.some(s => Math.abs(along - (elevated ? s.z : s.x)) <= 22)
        && Math.abs(along) % RAIL_STATION_STEP > 22 && Math.abs(along) % RAIL_STATION_STEP < RAIL_STATION_STEP - 22) continue;
    const modA = Math.abs(along) % 256;
    const isCross = !elevated && (modA <= 10 || modA >= 246);
    if (y === railY - 1) return B.CONCRETE;
    if (y === railY) {
      if (isCross) return [80,82,87,89].includes(across) ? B.BOOST_RAIL : B.ASPHALT;
      return platform ? B.CONCRETE : [80,82,87,89].includes(across) ? B.BOOST_RAIL : B.AIR;
    }
    if (y > railY && y <= railY + 5) {
      if (platform && y === railY + 5) return B.COPPER;
      if (across === 95 && along % 8 === 0) return B.STEEL;
      return B.AIR;
    }
    if (!elevated && y < railY - 1 && y > h && (across === 78 || across === 91) && along % 16 === 0) return B.COBBLE;
    if (elevated && y < railY - 1 && (across === 78 || across === 91) &&
        along % 16 === 0 && (z < 78 || z > 95)) return B.STEEL;
  }
  if(info.trackSurface!=null)return y>20?B.AIR:y===20?info.trackSurface:B.STONE;
  // Slim 2-block sidewalk curb around imported Minecraft cities
  if (y >= 19 && (info.importedCurb ??= hasImportedCurb(x, z))) {
    if (y > 20) return B.AIR;
    if (y === 20) return B.SIDEWALK;
    return B.STONE;
  }
  // Granite multi-span London Bridge over a lowered riverbed.
  if(x>=1350&&x<=1460&&z>=102&&z<=190){
    const deck=z>=138&&z<=150, pier=(x-1350)%22;
    if(y<=10)return B.SANDSTONE;
    if(deck&&y===20)return z===138||z===150?42:B.ASPHALT;
    if(deck&&y===21&&(z===138||z===150))return 42;
    if(deck&&y<20&&(pier<=2||y>=14+Math.round(5*Math.sin(Math.PI*pier/22))))return B.STONE;
    return B.AIR;
  }
  if(x>=1470&&x<=1630&&z>=91&&z<=220){
    if(y<=20)return y===20?42:B.STONE;
    for(const [cx,cz,w,d,top] of hotelSites){
      const dx=x-cx,dz=z-cz, ax=Math.abs(dx),az=Math.abs(dz),level=y-21;
      if(ax>w||az>d||y>top)continue;
      const row=level%5;
      if(y===top)return ax===w||az===d?B.COPPER:42;
      if(ax===w||az===d){
        if(level<4&&ax<4&&dz===-d)return B.AIR;
        if(row===4||ax===w&&az===d)return B.COPPER;
        return (ax===w?dz:dx)%7===0?42:B.GLASS;
      }
      if(dx>=-2&&dx<=-1&&dz>=1&&dz<=5)return row===(dz-1)%5?B.OAK_PLANK:B.AIR;
      if(row===4)return 42;
      if(level<5){
        if(ax===w-4&&az%d===3)return 42;
        if(dz===8&&ax<6&&row===0)return B.COPPER;
      }else{
        if(az===4 && (dx+w)%9!==3 && (dx+w)%9!==4)return 42;
        if(az>4&&(dx+w)%9===0)return B.OAK_PLANK;
        if(az===d-2&&row===0&&(dx+w)%9<4)return B.SNOW;
        if(az===d-3&&row===0&&(dx+w)%9===5)return B.BOOKSHELF;
      }
      return B.AIR;
    }
    if(z>=96&&z<=109){
      const dx=((x-1470)%13)-6,dz=z-102;
      if(dx===0&&dz===0&&y<=26)return B.OAK_LOG;
      if(y>=25&&y<=29&&dx*dx+dz*dz<=20-(y-27)**2*3)return B.PINK;
    }
    return B.AIR;
  }
  // Regional civic buildings occupy separate plazas beside the highway.
  const palace=gx===2&&gz===0, pagoda=gx===-2&&gz===0;
  if((palace||pagoda)&&rx>=12&&rx<=62&&rz>=12&&rz<=62){
    const dx=Math.abs(rx-37),dz=Math.abs(rz-37),d=Math.max(dx,dz),v=y-20;
    if(v<=0)return v===0?43:B.STONE;
    if(d>18)return B.AIR;
    if(palace){
      if(v===1)return 42;
      if(v<=12 && (dx===15||dz===15) && (dx%5===0&&dz%5===0))return 42;
      if(v===13&&d<=17)return 42;
      const dome=Math.round(Math.sqrt(Math.max(0,196-dx*dx-dz*dz)));
      if(v>=14&&v===14+dome&&dx*dx+dz*dz<=196)return B.COPPER;
    }else{
      const tier=Math.floor((v-1)/5),span=16-tier*3;
      if(tier<=4&&d<=span){
        if(v%5===0)return 57;
        if(d===span-2 && !(dx<=2&&dz>=span-2))return v%5===3?B.GLASS:58;
        if(v%5===1&&d<span-2)return B.OAK_PLANK;
      }
    }
    return B.AIR;
  }
  // Courtyard arcades and timber market halls surround the two civic squares.
  if((palace||pagoda)&&rx>=12&&rx<109&&rz>=12&&rz<104&&(rx>62||rz>62)){
    const width=palace?22:16, depth=palace?18:24;
    const ax=(rx-12)%width, az=(rz-12)%depth, v=y-20;
    const lane=ax<3||az<4, wall=ax===4||az===5||ax===width-2||az===depth-2;
    if(v<0)return B.STONE;
    if(v===0)return lane?B.ASPHALT:palace?42:B.OAK_PLANK;
    if(lane||ax<4||az<5||ax>width-2||az>depth-2)return B.AIR;
    if(v<5&&wall){
      if(az===5&&ax>=7&&ax<=9)return B.AIR;
      return v===3&&ax%4!==0?B.GLASS:palace?42:B.OAK_LOG;
    }
    const roof=palace?6:6+Math.floor(Math.min(ax-4,width-2-ax)/2);
    if(v===roof)return palace?B.COPPER:58;
    if(palace&&v===7&&wall&&ax%2===0)return 42;
    return B.AIR;
  }
  // Continuous wide-avenue entrances across the city setback.
  const isOrigin = gx === 0 && gz === 0;
  const cityMin = isOrigin ? 8 : -114, cityMax = isOrigin ? 78 : 114;
  const aveLane = v => v >= cityMin && v <= cityMax && (((v - cityMin) % 26) >= 1 && ((v - cityMin) % 26) <= 6);
  if (inCity && isOrigin && ((rx <= 8 && aveLane(rz)) || (rz <= 8 && aveLane(rx))))
    return y > 20 ? B.AIR : y === 20 ? B.ASPHALT : B.STONE;
  if(x>=10 && x<=84 && z>=79 && z<=86){
    if(y>20)return B.AIR;
    if(y<20)return B.STONE;
    if(z===81||z===84)return x%19===0?B.BOOST_RAIL:x===12||x===82?B.BRAKE_RAIL:B.RAIL;
    return B.CONCRETE;
  }
  // A sheltered inlet east of the harbor, with two walk-in stilt houses.
  if (x >= 136 && x <= 208 && z >= 10 && z <= 75) {
    const edge = Math.min(x-136,208-x,z-10,75-z);
    const bed = Math.round(h + (10-h)*Math.min(1,edge/8));
    const hx = x < 170 ? 155 : 184;
    const dx = Math.abs(x-hx), dz = z-33;
    if (dx <= 4 && Math.abs(dz) <= 4) {
      if (y > bed && y < 18 && dx === 4 && Math.abs(dz) === 4) return B.OAK_LOG;
      if (y === 18) return B.OAK_PLANK;
      if (y >= 19 && y <= 21 && (dx === 4 || Math.abs(dz) === 4)) {
        if (dz === 4 && dx <= 1) return B.AIR;
        return y === 20 && dx !== 4 ? B.GLASS : B.OAK_PLANK;
      }
      if (y === 22) return B.COPPER;
    }
    if (y === 18 && x >= 151 && x <= 188 && z >= 38 && z <= 40) return B.OAK_PLANK;
    if (y <= bed) return y === bed ? B.SAND : B.SANDSTONE;
    if (bed < 14 && y === bed+1 && hash2(x,z)>.90) return B.CORAL;
    return y <= WATER_Y ? B.WATER : B.AIR;
  }
  if (info.trackSurface != null) return y > 20 ? B.AIR : y === 20 ? info.trackSurface : B.STONE;
  // 1. Coastal Runway
  if (x >= -36 && x <= -20 && z >= -64 && z <= 64) {
    if (y > 20) return (y === 21 && (x === -36 || x === -20) && Math.abs(z) % 12 === 0) ? B.GLOWSTONE : B.AIR;
    if (y === 20) {
      if (x === -28 && ((z + 1000) % 6 < 3) && Math.abs(z) < 58) return B.ROAD_WHITE;
      if ((Math.abs(z) === 61 || Math.abs(z) === 62) && (x % 2 === 0)) return B.ROAD_WHITE;
      if (x === -35 || x === -21) return B.CONCRETE;
      return B.ASPHALT;
    }
    return B.CONCRETE;
  }

  // Military Armored Depot Compound (-215..-145, 145..215): 2 Open Hangars, 2 Sniper Watchtowers & Cover
  if (x >= -214 && x <= -146 && z >= 146 && z <= 214 && y >= 20 && y <= 34) {
    if (y === 20) {
      if (x === -214 || x === -146 || z === 146 || z === 214) return B.ROAD_YELLOW;
      return ((Math.abs(x) + Math.abs(z)) % 6 === 0) ? B.STEEL : B.CONCRETE;
    }
    // Perimeter tactical waist cover with wide tank/vehicle drive-through gates
    const perim = (x === -213 || x === -147 || z === 147 || z === 213);
    const gate = Math.abs(x + 180) <= 6 || Math.abs(z - 180) <= 6;
    if (perim && !gate && y <= 22) return y === 22 ? B.DARK_STEEL : B.COBBLE;
    // Two Drive-Through Steel Hangars
    for (const [hx0, hx1, hz0, hz1] of [[-207, -189, 154, 174], [-171, -153, 186, 206]]) {
      if (x >= hx0 && x <= hx1 && z >= hz0 && z <= hz1) {
        const onSide = x === hx0 || x === hx1;
        const relY = y - 20;
        if (relY === 6 && x >= hx0 && x <= hx1) return (onSide || z === hz0 || z === hz1) ? B.DARK_STEEL : B.STEEL;
        if (relY < 6 && onSide) return (relY === 3 && Math.abs(z - (hz0 + hz1) / 2) <= 3) ? B.AIR : B.STEEL;
        if (relY === 1 && (x === hx0 + 3 || x === hx1 - 3) && (z === hz0 + 3 || z === hz1 - 3)) return B.CHEST;
        if (relY === 5 && x === ((hx0 + hx1) >> 1) && z % 5 === 0) return B.GLOWSTONE;
        return B.AIR;
      }
    }
    // Two Corner Sniper Watchtowers with climbable staircase & parapet
    for (const [tx0, tz0] of [[-209, 197], [-159, 153]]) {
      if (x >= tx0 && x <= tx0 + 7 && z >= tz0 && z <= tz0 + 7) {
        const lx = x - tx0, lz = z - tz0, vy = y - 20;
        const onE = lx === 0 || lx === 7 || lz === 0 || lz === 7;
        if (vy <= 12) {
          if (vy <= 3 && lx >= 3 && lx <= 4 && (lz === 0 || lz === 7)) return B.AIR;
          if (vy === 11) return B.CONCRETE;
          if (vy === 12) return onE && ((lx + lz) % 2 === 0) ? B.STEEL : B.AIR;
          if (onE) return (vy % 4 === 2 && (lx === 3 || lx === 4 || lz === 3 || lz === 4)) ? B.AIR : B.DARK_STEEL;
          // Walkable interior staircase ascending along inner rim
          const stepH = 1 + ((lx + lz) % 10);
          if (vy <= stepH && vy >= stepH - 1 && (lx === 1 || lx === 6 || lz === 1 || lz === 6)) return B.OAK_PLANK;
        }
        return B.AIR;
      }
    }
  }

  // Helipad & Control Tower
  if (x >= -19 && x <= -11 && z >= -12 && z <= 12) {
    if (y === 20) {
      const isH = (z >= -3 && z <= 3 && (x === -17 || x === -13)) || (z === 0 && x >= -17 && x <= -13);
      return isH ? B.ROAD_WHITE : B.CONCRETE;
    }
    if (y < 20) return B.CONCRETE;
    if (x >= -18 && x <= -14 && z >= -11 && z <= -7) {
      const edge = x === -18 || x === -14 || z === -11 || z === -7;
      if (y >= 21 && y <= 27 && x >= -17 && x <= -15 && z >= -10 && z <= -8) return B.CONCRETE;
      if ((y === 28 || y === 29) && edge) return B.GLASS;
      if (y === 30) return B.STEEL;
      if (y === 31 && x === -16 && z === -9) return B.GLOWSTONE;
    }
    return B.AIR;
  }

  // 2. Broad 6-Lane Highway Grid (21-block width, 1-block curbs & bike shoulders)
  if (isHighway) {
    if (y > roadY) {
      return B.AIR;
    }
    if (y === roadY) {
      if ((onNS && Math.abs(rx) === 10 && !onEW) || (onEW && Math.abs(rz) === 10 && !onNS)) return B.SIDEWALK;
      if ((onNS && Math.abs(rx) === 9 && !onEW) || (onEW && Math.abs(rz) === 9 && !onNS)) return B.BIKE_LANE;
      if (onNS && onEW) return B.ASPHALT;
      if ((onNS && rx === 0) || (onEW && rz === 0)) return B.ROAD_YELLOW;
      if ((onNS && (Math.abs(rx) === 3 || Math.abs(rx) === 6) && ((z + 10000) % 6 < 3)) ||
          (onEW && (Math.abs(rz) === 3 || Math.abs(rz) === 6) && ((x + 10000) % 6 < 3))) return B.ROAD_WHITE;
      return B.ASPHALT;
    }
    if (y === roadY - 1) return B.CONCRETE;
    if (y < roadY - 1 && y > h) {
      const isPillar = (onNS && Math.abs(rx) === 7 && Math.abs(z) % 12 === 0) || (onEW && Math.abs(rz) === 7 && Math.abs(x) % 12 === 0);
      return isPillar ? B.COBBLE : B.AIR;
    }
  }

  // Great Pyramid & Oasis Landmark (gx === -2, gz === -2 -> x ~ -498, z ~ -498)
  if (gx === -2 && gz === -2 && rx >= 10 && rx <= 96 && rz >= 10 && rz <= 96) {
    const dx = Math.abs(rx - 53), dz = Math.abs(rz - 53), d = Math.max(dx, dz), v = y - 20;
    if (v < 0) return B.SANDSTONE;
    if (v === 0) {
      if (rx >= 14 && rx <= 26 && rz >= 36 && rz <= 70) return (rx >= 16 && rx <= 24 && rz >= 38 && rz <= 68) ? B.WATER : B.GRASS;
      return d <= 36 ? B.SANDSTONE : B.SAND;
    }
    if (v >= 1 && v <= 4 && rx >= 14 && rx <= 26 && rz >= 36 && rz <= 70) {
      if ((rx === 14 || rx === 26) && (rz === 36 || rz === 70)) return v < 4 ? B.OAK_LOG : B.OAK_LEAVES;
      return B.AIR;
    }
    if (d <= 34 && v >= 1 && v <= 35 - d) {
      if (v === 35 - d && d <= 2) return B.GOLD_BLK;
      if (v <= 4 && dx <= 2 && rz === 53 + 34) return B.AIR;
      if (d <= 4 && v <= 8 && v >= 1) return v === 8 ? B.GLOWSTONE : B.AIR;
      return (v % 6 === 0) ? B.LIMESTONE : B.SANDSTONE;
    }
    return B.AIR;
  }

  // 3. Varied Regional Metropolis Cities (Exact 26x26 Superblocks — Zero Sliced or Hollow Buildings)
  if (inCity) {
    const theme = getCityTheme(gx, gz);
    const tc = CITY_THEMES[theme];
    const quadX = rx >= 0 ? 1 : -1, quadZ = rz >= 0 ? 1 : -1;
    const lx = Math.abs(rx) - 9, lz = Math.abs(rz) - 9; // Exact 0..103 (4x26) or 0..77/0..51 at origin
    const STRIDE = 26;
    const blockX = Math.floor(lx / STRIDE) * quadX, blockZ = Math.floor(lz / STRIDE) * quadZ;
    const bx = lx % STRIDE, bz = lz % STRIDE;
    const isAveX = bx < 8, isAveZ = bz < 8, isStreet = isAveX || isAveZ;
    if (y < 20) return B.STONE;
    if (y === 20) {
      if (isStreet) {
        if (isAveX && isAveZ) {
          if ((bx === 0 || bx === 7) && (bz === 0 || bz === 7)) return B.SIDEWALK;
          return B.ASPHALT;
        }
        if (isAveX) {
          if (bx === 0 || bx === 7) return B.SIDEWALK;
          if ((bz >= 8 && bz <= 10) || (bz >= 23 && bz <= 25)) return B.CROSSWALK;
          if (bx === 1 || bx === 6) return tc.lane;
          if (bx === 4) return tc.center;
          if ((bx === 2 || bx === 5) && (lz % 6 < 3)) return B.ROAD_WHITE;
          return B.ASPHALT;
        }
        if (bz === 0 || bz === 7) return B.SIDEWALK;
        if ((bx >= 8 && bx <= 10) || (bx >= 23 && bx <= 25)) return B.CROSSWALK;
        if (bz === 1 || bz === 6) return tc.lane;
        if (bz === 4) return tc.center;
        if ((bz === 2 || bz === 5) && (lx % 6 < 3)) return B.ROAD_WHITE;
        return B.ASPHALT;
      }
      const tx = bx - 8, tz = bz - 8;
      const lotX0 = x - tx, lotX1 = lotX0 + 17;
      const lotZ0 = z - tz, lotZ1 = lotZ0 + 17;
      const touchesRail = (lotZ0 <= 96 && lotZ1 >= 76) || (lotX0 <= 96 && lotX1 >= 76);
      const isPark = touchesRail || (Math.abs(blockX) === 2 && Math.abs(blockZ) === 2) || hash2(gx * 19 + blockX * 5, gz * 23 + blockZ * 7) > 0.88;
      if (isPark) {
        if (tx === 0 || tx === 17 || tz === 0 || tz === 17) return B.SIDEWALK;
        if (!touchesRail && Math.hypot(tx - 8.5, tz - 8.5) < 3.6) return B.WATER;
        if (tx === 8 || tx === 9 || tz === 8 || tz === 9) return B.MARBLE_TRIM;
        return theme === 5 ? B.SAND : (theme === 4 ? B.SNOW : B.GRASS);
      }
      if (tx === 0 || tx === 17 || tz === 0 || tz === 17) return B.SIDEWALK;
      return tc.plaza;
    }

    // Street furniture: open clean streets without bare trunk clutter
    if (isStreet) {
      return B.AIR;
    }

    // Central Urban Parks & Rail-Buffer Promenades inside cities
    const tx = bx - 8, tz = bz - 8;
    const lotX0 = x - tx, lotX1 = lotX0 + 17;
    const lotZ0 = z - tz, lotZ1 = lotZ0 + 17;
    const touchesRail = (lotZ0 <= 98 && lotZ1 >= 74) || (lotX0 <= 98 && lotX1 >= 74);
    if (touchesRail) {
      return B.AIR;
    }
    const isPark = (Math.abs(blockX) === 2 && Math.abs(blockZ) === 2) || hash2(gx * 19 + blockX * 5, gz * 23 + blockZ * 7) > 0.88;
    if (isPark) {
      if (y === 21 && Math.hypot(tx - 8.5, tz - 8.5) >= 3.6 && Math.hypot(tx - 8.5, tz - 8.5) <= 4.7) return B.MARBLE_TRIM;
      for (const cx of [3, 14]) {
        for (const cz of [3, 14]) {
          if (tx === cx && tz === cz && y >= 21 && y <= 24) return tc.log;
          if (Math.abs(tx - cx) <= 1 && Math.abs(tz - cz) <= 1 && y >= 25 && y <= 27) {
            if (y === 27 && Math.abs(tx - cx) === 1 && Math.abs(tz - cz) === 1) continue;
            return tc.leaf;
          }
        }
      }
      return B.AIR;
    }

    // 18x18 City Lots: Mix 3-Story Walkable BR Tactical Combat Buildings (archetype 6) + Skyscrapers (0..5)
    if (!info.tower) {
      const seed = hash2(gx * 73 + blockX * 19 + 3, gz * 97 + blockZ * 29 + 11);
      const seed2 = hash2(gx * 41 + blockX * 37 + 7, gz * 53 + blockZ * 17 + 5);
      const isTactical = seed2 < 0.48;
      const archetype = isTactical ? 6 : (seed < 0.35 ? Math.floor(hash2(gx * 17 + 3, gz * 43 + 7) * 6) : Math.floor(seed * 6));
      const cityScale = tc.hScale * (0.85 + hash2(gx * 11 + 5, gz * 23 + 9) * 0.42);
      const rawH = archetype === 6 ? 16
        : archetype === 0 ? 105 + ((seed2 * 74) | 0)
        : archetype === 1 ? 88 + ((seed2 * 62) | 0)
        : archetype === 3 ? 94 + ((seed2 * 56) | 0)
        : archetype === 4 ? 82 + ((seed2 * 48) | 0)
        : archetype === 5 ? 98 + ((seed2 * 58) | 0)
        : 66 + ((seed2 * 52) | 0);
      const towerH = archetype === 6 ? 16 : Math.max(26, Math.round(rawH * cityScale));
      info.tower = { archetype, towerH, topY: Math.min(CITY_HEIGHT - 24, 20 + towerH) };
    }
    const {archetype,towerH,topY} = info.tower;
    const frac = (y - 20) / Math.max(1, topY - 20);

    // 3-Story Walkable PUBG Tactical Building (Wide 5-block doors, wide 3-block stairs, shooting windows, rooftop)
    if (archetype === 6) {
      const inB=lotPlan(6)[tx+18*tz];
      if (!inB || y > 37) return B.AIR;
      const onE=inB>1;
      const vy = y - 20; // 1..17
      const fl = vy % 5; // 1..4 inside floor, 0 is ceiling slab (vy=5, 10, 15)
      // Rooftop sniper parapet (vy=16..17)
      if (vy >= 16) {
        if (vy === 16 && onE) return ((tx + tz) % 2 === 0) ? B.STEEL : tc.trim;
        if (vy === 17 && (tx === 1 || tx === 16) && (tz === 1 || tz === 16)) return B.GLOWSTONE;
        return B.AIR;
      }
      // Wide 3-block interior staircase shaft along tx=2..4 climbing vy=1..15
      if (tx >= 2 && tx <= 4 && tz >= 3 && tz <= 14) {
        const seg = Math.floor((vy - 1) / 5);
        const targetZ = seg % 2 === 0 ? 3 + ((vy - 1) % 5) * 2 : 13 - ((vy - 1) % 5) * 2;
        if (fl === 0) {
          if (tz >= 3 && tz <= 13) return B.AIR; // wide stairwell opening through floor slabs
        }
        if (Math.abs(tz - targetZ) <= 1) return B.OAK_PLANK;
        return B.AIR;
      }
      // Floor / Roof Slabs (vy = 5, 10, 15)
      if (fl === 0) return onE ? tc.trim : ((tx % 5 === 0 && tz % 5 === 0) ? B.GLOWSTONE : B.CONCRETE);
      // Exterior Walls with wide 6-block ground entrances & wide panoramic shooting windows!
      if (onE) {
        if (vy <= 4 && ((tx >= 6 && tx <= 11 && (tz === 1 || tz === 16)) || (tz >= 6 && tz <= 11 && (tx === 1 || tx === 16)))) return B.AIR;
        if ((fl === 2 || fl === 3) && (tx % 3 !== 0 && tz % 3 !== 0) && !(tx === 1 && tz === 1) && !(tx === 16 && tz === 16) && !(tx === 1 && tz === 16) && !(tx === 16 && tz === 1)) {
          return B.AIR; // wide waist-high panoramic sniper/combat windows
        }
        if (onE && ((tx === 1 || tx === 16) && (tz === 1 || tz === 16))) return tc.frame;
        return theme === 2 ? B.SANDSTONE : B.BRICK;
      }
      // Interior cover blocks (spacious floor plan, zero cramped clutter)
      if (fl === 1 && ((tx === 13 && tz === 4) || (tx === 13 && tz === 13))) return B.COPPER;
      return B.AIR;
    }

    // Twin-Tower Skybridge Silhouette (Archetype 3)
    if (archetype === 3) {
      const wing=lotPlan(3)[tx+18*tz];
      const inLeft=wing&&tx<9,inRight=wing&&tx>=9;
      const bridgeMid = Math.round(20 + towerH * 0.56);
      const inBridge = y >= bridgeMid && y <= bridgeMid + 5 && tx >= 6 && tx <= 11 && tz >= 6 && tz <= 11;
      if ((inLeft || inRight || inBridge) && y <= topY) {
        if (y <= 25 && ((tz >= 7 && tz <= 10) && (tx === 1 || tx === 16))) return B.AIR;
        const onL=inLeft&&wing>1;
        const onR=inRight&&wing>1;
        const onB = inBridge && (y === bridgeMid || y === bridgeMid + 5 || tz === 6 || tz === 11);
        if (y === topY) return tc.roof;
        if (onL || onR || onB) {
          if (y === topY - 1 || (inBridge && y === bridgeMid + 2)) return tc.accent;
          if ((y - 20) % 5 === 0) return tc.trim;
          return tc.glass;
        }
        return y <= 26 ? B.AIR : B.CONCRETE;
      }
      return B.AIR;
    }

    let inset = 1;
    if (archetype === 0) {
      if (frac > 0.84) inset = 4;
      else if (frac > 0.62) inset = 2;
    } else if (archetype === 1) {
      if (frac > 0.86) inset = 5;
      else if (frac > 0.68) inset = 3;
      else if (frac > 0.48) inset = 2;
    } else if (archetype === 4) {
      // Terraced Sky-Garden Tower (steps inward every 14 floors with glowing green balconies)
      const tier = Math.floor((y - 20) / 14);
      inset = Math.min(4, 1 + Math.floor(tier / 2));
    } else if (archetype === 5) {
      // Neon Observatory Dome Tower
      if (frac > 0.88) inset = 4;
      else if (frac > 0.76) inset = 3;
      else if (frac > 0.64) inset = 2;
    } else {
      if (frac > 0.78) inset = 2;
    }
    const minB = inset, maxB = 17 - inset;
    const inTower=lotPlan(archetype,inset)[tx+18*tz];
    if (inTower && y <= topY) {
      const onX=Boolean(inTower&2),onZ=Boolean(inTower&4);
      const relY = (y - 20) % 5;

      if (y <= 26 && ((tx >= 7 && tx <= 10 && onZ) || (tz >= 7 && tz <= 10 && onX))) return B.AIR;
      if (y === 27 && ((tx >= 6 && tx <= 11 && (tz === 1 || tz === 16)) || (tz >= 6 && tz <= 11 && (tx === 1 || tx === 16)))) return tc.trim;

      if (y === topY) {
        if (theme === 3) return (onX || onZ) ? B.MARBLE_TRIM : 43;
        if (archetype === 2) {
          const isH = (tx >= 6 && tx <= 11 && (tz === 6 || tz === 11)) || (tx === 8 && tz >= 6 && tz <= 11) || (tx === 9 && tz >= 6 && tz <= 11);
          if (isH) return B.ROAD_WHITE;
          if ((tx === minB + 1 || tx === maxB - 1) && (tz === minB + 1 || tz === maxB - 1)) return B.GLOWSTONE;
        }
        return (onX || onZ) ? tc.roof : B.CONCRETE;
      }

      if (onX || onZ) {
        if (y === topY - 1) return tc.accent;
        if (archetype === 4 && (y - 20) % 14 === 1 && ((tx + tz) % 3 !== 0)) return B.OAK_LEAVES;
        if (archetype === 4 && (y - 20) % 14 === 2 && ((tx === minB + 2 || tx === maxB - 2) || (tz === minB + 2 || tz === maxB - 2))) return B.GLOWSTONE;
        if (archetype === 5 && ((y - 20) % 9 === 0)) return tc.accent;
        if (theme >= 4) {
          if ((onX && onZ) || relY === 0) return tc.frame;
          if (relY === 4 || (onX && tz % 4 === 0) || (onZ && tx % 4 === 0)) return tc.trim;
          return tc.glass;
        }
        if (theme === 1) {
          if (tx === 8 || tz === 8) return (blockX + blockZ) % 2 === 0 ? B.NEON_CYAN : B.NEON_PINK;
          if ((onX && onZ) || relY === 0) return 49;
          return B.DARK_GLASS;
        }
        if (theme === 2) {
          if ((onX && onZ) || relY === 0) return B.ROOF;
          if (relY === 4) return B.LIMESTONE;
          return (tx + tz) % 3 === 0 ? 107 : B.SANDSTONE;
        }
        if (theme === 3) {
          if (relY === 0) return (frac > 0.45 && (tx % 2 === 0 || tz % 2 === 0)) ? 43 : B.MARBLE_TRIM;
          if (onX && onZ) return B.MARBLE_TRIM;
          return B.CURTAIN_GLASS;
        }
        if (archetype === 0) {
          if (relY === 0) return B.STEEL;
          if ((onX && tz % 4 === 0) || (onZ && tx % 4 === 0)) return B.STEEL;
          return B.CURTAIN_GLASS;
        }
        if (archetype === 1) {
          if (relY === 0) return B.MARBLE_TRIM;
          if ((onX && tz % 3 === 0) || (onZ && tx % 3 === 0)) return B.LIMESTONE;
          return relY === 4 ? B.LIMESTONE : B.DARK_GLASS;
        }
        if (y >= 28 && y <= 50 && ((tx >= 3 && tx <= 14) || (tz >= 3 && tz <= 14))) {
          if (y === 28 || y === 50) return B.STEEL;
          if(relY!==0)return B.DARK_GLASS;
          const band = Math.floor((y - 29) / 7) % 3;
          return band === 0 ? B.NEON_CYAN : (band === 1 ? B.NEON_PINK : B.NEON_GOLD);
        }
        if ((onX && onZ) || relY === 0) return 41;
        return B.DARK_GLASS;
      }

      // Open walk-in lobby (y=21..27) with lootable chests & crafting tables, solid upper core (y>=28)!
      if (y === 28) return (tx % 5 === 0 && tz % 5 === 0) ? B.GLOWSTONE : B.MARBLE_TRIM;
      if (y === 21) {
        if ((tx === 5 && tz === 5) || (tx === 11 && tz === 12)) return B.CHEST;
        if (tx === 11 && tz === 5 && ((blockX + blockZ) & 1) === 0) return B.CRAFT_TABLE;
        if ((tx === 6 || tx === 11) && (tz === 2 || tz === 15)) return B.TORCH;
      }
      if (y < 28) return B.AIR;
      return B.CONCRETE;
    }

    if (y > topY) {
      if (archetype === 2 && y === topY + 1 && inTower>1 && !((tx === 8 || tx === 9) && (tz === minB || tz === maxB))) {
        return B.IRON_BARS;
      }
      if (archetype !== 2 && y <= topY + 5 && tx >= 6 && tx <= 11 && tz >= 6 && tz <= 11) {
        const pEdge = tx === 6 || tx === 11 || tz === 6 || tz === 11;
        return (y === topY + 5 || pEdge) ? B.VENT_GRATE : B.CONCRETE;
      }
      if (archetype !== 2 && tx >= 8 && tx <= 9 && tz >= 8 && tz <= 9) {
        const spireTop = Math.min(CITY_HEIGHT - 1, topY + (archetype === 0 ? 22 : 18));
        if (y < spireTop) return B.STEEL;
        if (y === spireTop) return theme === 1 ? B.NEON_CYAN : B.TRAFFIC_RED;
      }
    }
    return B.AIR;
  }

  // 4. Spawn Village
  if (y >= 20 && x >= 12 && x < 31 && z >= -28 && z < -12) for (const hs of spawnHouses) {
    if (x >= hs.x0 && x < hs.x0 + hs.w && z >= hs.z0 && z < hs.z0 + hs.d) {
      const by = 20;
      if (y === by) return B.COBBLE;
      if (y > by && y <= by + hs.bh) {
        const onX = x === hs.x0 || x === hs.x0 + hs.w - 1, onZ = z === hs.z0 || z === hs.z0 + hs.d - 1;
        if (!onX && !onZ) {
          if (y === by + 1 && x === hs.x0 + 1 && z === hs.z0 + 1) return B.CRAFT_TABLE;
          if (y === by + 1 && x === hs.x0 + 2 && z === hs.z0 + 1) return B.BOOKSHELF;
          if (y === by + 1 && x === hs.x0 + hs.w - 2 && z === hs.z0 + 1) return B.CHEST;
          if (y === by + 2 && x === hs.x0 + 1 && z === hs.z0 + hs.d - 2) return B.TORCH;
          return B.AIR;
        }
        if (z === hs.z0 + hs.d - 1 && x === hs.x0 + Math.floor(hs.w / 2) && y <= by + 2) return B.AIR;
        return (onX && onZ) ? B.OAK_LOG : (y === by + 2 && ((x - hs.x0) % 2 === 1 || (z - hs.z0) % 2 === 1) ? B.GLASS : hs.wall);
      }
      const layer = y - (by + hs.bh + 1);
      if (layer >= 0 && layer <= 3 && x >= hs.x0 + layer && x < hs.x0 + hs.w - layer && z >= hs.z0 + layer && z < hs.z0 + hs.d - layer) return hs.roof;
      if (y > by) return B.AIR;
    }
  }

  // Harbor Pier
  if (x >= 78 && x <= 96 && z >= 18 && z <= 21) {
    if (y === WATER_Y + 1) return B.OAK_PLANK;
    if (y === WATER_Y + 2 && x === 96 && (z === 18 || z === 21)) return B.GLOWSTONE;
    if (y <= WATER_Y && y > h && (x % 6 === 0) && (z === 18 || z === 21)) return B.OAK_LOG;
  }

  // 5. Desert Pyramids & Watchtowers
  const regX = Math.floor(x / 96), regZ = Math.floor(z / 96);
  const lmRoll = hash2(regX * 41 + 17, regZ * 59 + 23);
  if (lmRoll > 0.45 && !inCity) {
    const lcx = regX * 96 + 48, lcz = regZ * 96 + 48;
    const dx = Math.abs(x - lcx), dz = Math.abs(z - lcz);
    if (dx <= 10 && dz <= 10) {
      const ci = columnAt(lcx, lcz);
      if (Math.min(Math.abs(ci.rx), Math.abs(ci.rz)) > 16 && ci.h > WATER_Y + 1 && !ci.inCity) {
        if (ci.biome === 'DESERT') {
          const py = y - ci.h;
          if (py >= 0 && py <= 9) {
            const rad = 9 - py;
            if (dx <= rad && dz <= rad) return py === 9 ? B.GOLD_BLK : ((dx === rad || dz === rad) ? B.SANDSTONE : (py === 1 && dx <= 1 && dz <= 1 ? B.DIAMOND_BLK : B.AIR));
          }
        } else if (lmRoll > 0.76 && dx <= 3 && dz <= 3) {
          const ty = y - ci.h;
          if (ty >= 0 && ty <= 14) {
            const edge = dx === 3 || dz === 3;
            if (ty === 14) return (edge && ((x + z) % 2 === 0)) ? B.COBBLE : (dx === 0 && dz === 0 ? B.GLOWSTONE : B.AIR);
            if (ty === 13) return B.OAK_PLANK;
            return edge ? ((ty % 4 === 2 && (dx === 0 || dz === 0)) ? B.GLASS : B.COBBLE) : B.AIR;
          }
        }
      }
    }
  }

  // 6. Base Terrain
  if (y <= h) {
    if (y === h) return h <= WATER_Y + 1 || biome === 'DESERT' ? B.SAND : (biome === 'SNOWY TAIGA' || h >= 36 ? B.SNOW : (h >= 31 ? B.STONE : B.GRASS));
    if (y >= h - 2) return (biome === 'DESERT' || h <= WATER_Y + 1) ? B.SANDSTONE : B.DIRT;
    if (y < 24 && hash3(x, y, z) > 0.986) return B.DIAMOND_ORE;
    return B.STONE;
  }

  // 7. Trees (Oak, Birch, Spruce, Cactus)
  if (y <= h + 11) {
    const cellX = Math.floor(x / 7), cellZ = Math.floor(z / 7);
    const treeChance = hash2(cellX * 19 + 7, cellZ * 23 + 13);
    if (treeChance > 0.40) {
      const tx = cellX * 7 + 2 + ((hash2(cellX, cellZ * 5) * 3) | 0);
      const tz = cellZ * 7 + 2 + ((hash2(cellX * 5, cellZ) * 3) | 0);
      const dx = x - tx, dz = z - tz;
      if (Math.abs(dx) <= 2 && Math.abs(dz) <= 2) {
        const ti = (dx === 0 && dz === 0) ? info : columnAt(tx, tz);
        const nearRoad = Math.min(Math.abs(ti.rx), Math.abs(ti.rz)) <= 12;
        const nearRail = (tz >= 74 && tz <= 98) || (tx >= 74 && tx <= 98);
        const inHub = (tx >= -48 && tx <= -9 && tz >= -74 && tz <= 74) || (tx >= 8 && tx <= 42 && tz >= -42 && tz <= -8);
        if (!nearRoad && !nearRail && !inHub && !ti.inCity && ti.h > WATER_Y + 1 && ti.h < 34) {
          if (ti.biome === 'DESERT') {
            if (dx === 0 && dz === 0 && y > ti.h && y <= ti.h + 3) return B.CACTUS;
          } else if (ti.biome === 'SNOWY TAIGA') {
            const th = 6 + ((hash2(tx, tz) * 3) | 0);
            if (dx === 0 && dz === 0 && y > ti.h && y <= ti.h + th) return B.OAK_LOG;
            const ly = y - (ti.h + th - 3);
            if (ly >= 0 && ly <= 5) {
              const rad = ly >= 4 ? 0 : (ly >= 2 ? 1 : 2);
              if (Math.abs(dx) <= rad && Math.abs(dz) <= rad && Math.abs(dx) + Math.abs(dz) <= rad + 1) return B.SPRUCE_LEAVES;
            }
          } else if (ti.biome === 'BIRCH & OAK FOREST' || treeChance > 0.66) {
            const isBirch = hash2(tx * 3, tz * 7) > 0.55;
            const th = (isBirch ? 5 : 4) + ((hash2(tx, tz) * 3) | 0);
            if (dx === 0 && dz === 0 && y > ti.h && y <= ti.h + th) return isBirch ? B.BIRCH_LOG : B.OAK_LOG;
            const ly = y - (ti.h + th);
            if (ly >= -1 && ly <= 2) {
              const rad = ly === 2 ? 1 : 2;
              if (Math.abs(dx) <= rad && Math.abs(dz) <= rad && !(Math.abs(dx) === rad && Math.abs(dz) === rad && ly >= 1)) return B.OAK_LEAVES;
            }
          }
        }
      }
    }
  }
  return B.AIR;
}

// O(1) Cached Block Lookup! Checks loaded chunk Uint8Array first (ZERO FBM noise during physics!)
