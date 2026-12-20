import {
  CHUNK, GENERATED_HEIGHT, CITY_HEIGHT, H, B,
  getTerrainInfo, computeBlockWithInfo
} from './world.js';
import { buildChunkGeometry } from './mesher.js';
import {ruralTerrain,ruralBlock,configureRural,selectRealm} from './rural-world.js';
import {terrainFor} from './world-presets.js';
import {creativeApronColumn,creativeApronVoxel,generateCreativeApronChunk} from './creative-expanded-terrain.js';
import {getMetropolisCreativeBlock} from './metropolis-creative-apron.js';
import {getMetropolisInteriorTerrain,getMetropolisInteriorBlock} from './metropolis-building-interiors.js';
import {compactMetroSurface,metroInteriorFaceStyle} from './metropolis-interior-mesh.js';


const facings = new Map();
const editsByChunk = new Map();
let customMapBorder = null,creativeApron=null;
const terrainWithTowerLift=(x,z)=>getMetropolisInteriorTerrain(x,z,true);

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'customMap') {
    customMapBorder = msg.active ? { borderY: msg.borderY ?? 18, borderBlock: msg.borderBlock ?? B.GRASS, waterY: msg.waterY ?? 20 } : null;
    creativeApron=null;
    return;
  }
  if(msg.type==='creativeApron'){
    if(customMapBorder)creativeApron=msg.apron;
    return;
  }
  if (msg.type === 'facings') {
    for (const [key,dir] of msg.entries) {
      if (dir === null) facings.delete(key); else facings.set(key,dir);
    }
    return;
  }
  if (msg.type === 'edits') {
    for (const [k, v] of msg.changes) {
      const [x,,z]=k.split(',').map(Number);
      const key=[Math.floor(x/CHUNK),Math.floor(z/CHUNK)].join(',');
      let edits=editsByChunk.get(key);
      if(v===null){
        edits?.delete(k);
        if(!edits?.size) editsByChunk.delete(key);
      } else {
        if(!edits){edits=new Map();editsByChunk.set(key,edits);}
        edits.set(k,v);
      }
    }
    return;
  }
  if (msg.type === 'clearEdits') {
    editsByChunk.clear(); facings.clear();
    return;
  }
  if (msg.type === 'build') {
    const { cx, cz, lodFar, lodCoarse, rural } = msg;
    if(rural){configureRural(msg.seed??null,msg.villageGeneration);selectRealm(msg.realm);}
    const landscape=msg.template?terrainFor(msg.template,msg.seed,msg.options):null;
    // Quick Metro sends resident collision bytes on a render-LOD promotion.
    // Only an explicit resident from the current Quick scene shares the pilot.
    const metros=msg.creativeOpen===true&&!rural&&!landscape&&!customMapBorder&&
      (!msg.imported||msg.creativeOpenResident===true);
    const lightworks=msg.creativeLightworks===true;
    const metroTerrain=lightworks
      ?(x,z)=>getMetropolisInteriorTerrain(x,z,msg.creativeTowerLift===true,true,msg.creativeLightworksFreight===true)
      :msg.creativeTowerLift===true?terrainWithTowerLift:getMetropolisInteriorTerrain;
    const terrain=rural?ruralTerrain:landscape?.terrain??(metros?metroTerrain:getTerrainInfo);
    const block=rural?ruralBlock:landscape?.block??(metros?getMetropolisInteriorBlock:computeBlockWithInfo);
    // Select once per column: the great majority of Metro voxels never call
    // the pilot's room builder, including coastline and all distant chunks.
    const key = `${cx},${cz}`;
    const x0 = cx * CHUNK, z0 = cz * CHUNK;
    const columns = new Map();
    const colArr = new Array(24 * 24);
    function columnAt(x, z) {
      const dx = x - x0 + 4, dz = z - z0 + 4;
      if (dx >= 0 && dx < 24 && dz >= 0 && dz < 24) {
        const idx = dx + dz * 24;
        let info = colArr[idx];
        if (!info) { info = terrain(x, z); colArr[idx] = info; }
        return info;
      }
      const ck = x + ',' + z;
      let info = columns.get(ck);
      if (!info) { info = terrain(x, z); columns.set(ck, info); }
      return info;
    }

    const imp = msg.imported??generateCreativeApronChunk(creativeApron,cx,cz)?.data;
    let genH = GENERATED_HEIGHT;
    if (!imp && customMapBorder) {
      genH = Math.max(customMapBorder.borderY + 4, (customMapBorder.waterY || 0) + 2, 24);
    } else if (!imp) {
      for (let lz = 0; lz < CHUNK; lz += 5) {
        for (let lx = 0; lx < CHUNK; lx += 5) {
          if (columnAt(x0 + lx, z0 + lz).inCity) { genH = CITY_HEIGHT; break; }
        }
        if (genH === CITY_HEIGHT) break;
      }
    }
    let chunkHeight = imp ? Math.max(1, imp.length / 256) : genH;
    const upper = [];
    const lowerEdits = [];
    const impMods = imp ? [] : null;
    const modifiedBlocks=editsByChunk.get(key);
    if (modifiedBlocks?.size) {
      for (const [mkey, id] of modifiedBlocks) {
        const [x, y, z] = mkey.split(',').map(Number);
        if (y < 0 || y >= H || x < x0 || x >= x0 + CHUNK || z < z0 || z >= z0 + CHUNK) continue;
        if (imp) {
          chunkHeight = Math.max(chunkHeight, y + 1);
          impMods.push([(x - x0) + (z - z0) * CHUNK + y * 256, id]);
          continue;
        }
        if (y < genH) {
          lowerEdits.push([(x - x0) + (z - z0) * CHUNK + y * 256, id]);
          continue;
        }
        if (!id) continue;
        chunkHeight = Math.max(chunkHeight, y + 1);
        upper.push([(x - x0) + (z - z0) * CHUNK + y * 256, id]);
      }
    }
    const local = imp?.length === 256 * chunkHeight ? imp : new Uint8Array(256 * chunkHeight);
    if (imp) {
      if (local !== imp) local.set(imp);
      for (const [index, id] of impMods) local[index] = id;
    } else if (customMapBorder) {
      const by = customMapBorder.borderY;
      const bb = customMapBorder.borderBlock;
      const wy = customMapBorder.waterY;
      for (let lz = 0; lz < CHUNK; lz++) {
        for (let lx = 0; lx < CHUNK; lx++) {
          const baseOff = lx + lz * CHUNK;
          for (let y = 0; y < genH; y++) {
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
          const columnBlock=metros&&!colInfo.metropolisInterior&&!colInfo.metropolisLightworks?getMetropolisCreativeBlock:block;
          const colMaxY = colInfo.inCity ? CITY_HEIGHT : GENERATED_HEIGHT;
          const baseOff = lx + lz * CHUNK;
          for (let y = 0; y < colMaxY; y++) {
            local[baseOff + y * 256] = columnBlock(wx, y, wz, colInfo, columnAt);
          }
        }
      }
      for (const [index, id] of lowerEdits) local[index] = id;
    }

    const edges=msg.edges||[];
    function edge(x,y,z){
      const index=x-x0+1+18*(z-z0+1);
      if(edges[index])return edges[index][y]??B.AIR;
      const apron=creativeApron&&creativeApronColumn(creativeApron,x,z);
      if(apron){
        const col=new Uint8Array(Math.max(apron.height,apron.waterY+1));
        for(let k=0;k<col.length;k++)col[k]=creativeApronVoxel(apron,k);
        edges[index]=col;
        return col[y]??B.AIR;
      }
      if(customMapBorder||imp&&!metros)return B.AIR;
      const info=columnAt(x,z),height=info.inCity?CITY_HEIGHT:GENERATED_HEIGHT;
      const col=new Uint8Array(height),columnBlock=metros&&!info.metropolisInterior&&!info.metropolisLightworks?getMetropolisCreativeBlock:block;
      for(let k=0;k<height;k++)col[k]=columnBlock(x,k,z,info,columnAt);
      edges[index]=col;
      return col[y]??B.AIR;
    }
    const metroFaces=metros?metroInteriorFaceStyle(cx,cz,lodCoarse,lightworks):null;
    const geo = buildChunkGeometry(cx, cz, local, chunkHeight, edge, lodFar, Boolean(lodCoarse), facings,msg.region,msg.border,msg.brFacade,metroFaces,Boolean(msg.brFacade));
    if(metroFaces&&msg.compactMetroSurface===true)compactMetroSurface(geo);
    const transfers = [
      local.buffer, geo.pos.buffer, geo.norm.buffer, geo.uv.buffer, geo.surface.buffer, geo.ind.buffer,
      geo.lPos.buffer, geo.lNorm.buffer, geo.lUv.buffer, geo.lOrigin.buffer, geo.lInd.buffer,
      geo.paneNormals.buffer, geo.panes.buffer
    ];
    self.postMessage({ type: 'built', cx, cz, chunkHeight, lodFar, lodCoarse, data: local, geo }, transfers);
  }
};
