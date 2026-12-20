import { PISTON_DIRS, CHUNK, H, B, TILE, PAD, CELL, ATLAS_COLS, ATLAS_ROWS, getBlockTile } from './world.js';

import {architecture,buildingMaterial} from './architecture.js';
import {westAnnexFinish,WEST_POST} from './br-west-boulevard-finish.js';
import {HOUSE_FROST_KIND} from './meridian-house-finish.js';
import {brClearGlazing} from './br-clear-glass.js';
import {landscape,colours,landTag} from './landscape-mesh.js';
const SHADES = [1.00, 0.58, 0.84, 0.76, 0.88, 0.72];
const DIRS = [
  [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]
];
const AO_VALS = [1.0, 0.79, 0.58, 0.37];

function isNonCube(id) {
  return (
    id===B.BED || id===B.BEDROLL || id===B.CHEST || id===B.CRAFT_TABLE || id===B.CACTUS || id===B.HAY_BALE ||
    id === B.REDSTONE_DUST || id === B.REDSTONE_DUST_ON ||
    id === B.REDSTONE_TORCH || id === B.REDSTONE_TORCH_OFF ||
    id === B.LEVER_OFF || id === B.LEVER_ON ||
    id === B.BUTTON_OFF || id === B.BUTTON_ON ||
    id === B.PRESSURE_PLATE || id === B.PRESSURE_PLATE_ON ||
    id === B.REPEATER_OFF || id === B.REPEATER_ON ||
    id === B.RAIL || id === B.BOOST_RAIL || id === B.BRAKE_RAIL ||
    id === B.IRON_BARS || id === B.TORCH || id === B.FENCE || id === B.LADDER ||
    id === B.HEAD || id === B.STICKY_HEAD || id === B.PISTON || id === B.STICKY_PISTON
  );
}
const nonCube = Uint8Array.from({ length: 256 }, (_, id) => isNonCube(id));
const occludes = Uint8Array.from(nonCube, (nonSolid, id) =>
  id !== B.AIR && id !== B.WATER && id !== B.GLASS && id!==B.OAK_LEAVES && id!==B.SPRUCE_LEAVES && !nonSolid);
const faceTiles = Array.from({length:6}, (_, face) =>
  Uint8Array.from({length:256}, (_,id) => getBlockTile(id, face)));
const glowing = Uint8Array.from({length:256}, (_,id) =>
  id === B.GLOWSTONE || id >= B.NEON_CYAN && id <= B.TRAFFIC_RED ||
  id === B.REDSTONE_DUST_ON || id === B.REDSTONE_TORCH || id === B.REDSTONE_BLOCK ||
  id === B.REDSTONE_LAMP_ON || id === B.REPEATER_ON || id === B.OBSERVER_ON);

export function buildChunkGeometry(cx, cz, local, chunkHeight, getNeighbor, lodFar = false, lodCoarse = false, facings = new Map(), region='', border=null, brFacade=false, flatInteriorFace=null, brClearPanes=false) {
  const x0 = cx * CHUNK, z0 = cz * CHUNK;
  const atlasW = CELL * ATLAS_COLS, atlasH = CELL * ATLAS_ROWS;

  function getLoc(lx, y, lz) {
    if (y < 0 || y >= H) return B.AIR;
    if (lx >= 0 && lx < CHUNK && lz >= 0 && lz < CHUNK) {
      return y < chunkHeight ? (local[lx + lz * CHUNK + y * 256] ?? B.AIR) : B.AIR;
    }
    return getNeighbor ? getNeighbor(x0 + lx, y, z0 + lz) : B.AIR;
  }



  function isRedstoneConnectable(id) {
    return (
      id === B.REDSTONE_DUST || id === B.REDSTONE_DUST_ON ||
      id === B.REDSTONE_TORCH || id === B.REDSTONE_TORCH_OFF ||
      id === B.REDSTONE_BLOCK || id === B.LEVER_OFF || id === B.LEVER_ON ||
      id === B.BUTTON_OFF || id === B.BUTTON_ON ||
      id === B.PRESSURE_PLATE || id === B.PRESSURE_PLATE_ON ||
      id === B.REPEATER_OFF || id === B.REPEATER_ON ||
      id === B.OBSERVER || id === B.OBSERVER_ON ||
      id === B.REDSTONE_LAMP || id === B.REDSTONE_LAMP_ON ||
      id === B.PISTON || id === B.STICKY_PISTON ||
      id === B.DISPENSER || id === B.NOTE_BLOCK || id === B.TARGET_BLOCK
    );
  }

  function isRail(id) {
    return id === B.RAIL || id === B.BOOST_RAIL || id === B.BRAKE_RAIL;
  }

  function isSol(lx, y, lz) {
    return occludes[getLoc(lx, y, lz)];
  }

  function aoCorner(lx, y, lz, nx, ny, nz, vx, vy, vz) {
    const sx = vx === 0 ? -1 : 1, sy = vy === 0 ? -1 : 1, sz = vz === 0 ? -1 : 1;
    let s1 = 0, s2 = 0, c = 0;
    if (ny !== 0) {
      s1 = isSol(lx + sx, y + ny, lz) ? 1 : 0;
      s2 = isSol(lx, y + ny, lz + sz) ? 1 : 0;
      c = isSol(lx + sx, y + ny, lz + sz) ? 1 : 0;
    } else if (nx !== 0) {
      s1 = isSol(lx + nx, y + sy, lz) ? 1 : 0;
      s2 = isSol(lx + nx, y, lz + sz) ? 1 : 0;
      c = isSol(lx + nx, y + sy, lz + sz) ? 1 : 0;
    } else {
      s1 = isSol(lx + sx, y, lz + nz) ? 1 : 0;
      s2 = isSol(lx, y + sy, lz + nz) ? 1 : 0;
      c = isSol(lx + sx, y + sy, lz + nz) ? 1 : 0;
    }
    return (s1 && s2) ? 3 : (s1 + s2 + c);
  }

  // Surface data is the atlas origin, one grayscale shade and the night flag.
  // Emissive surfaces only need the origin. Tile spans are constant per atlas.
  const pos = [], norm = [], uv = [], surface = [], ind = [];
  const lPos = [], lNorm = [], lUv = [], lOrigin = [], lInd = [];
  const panes = [], paneNormals = [];
  // Skip empty sky in all eight passes, retaining the original voxel storage for edits.
  let last = Math.min(local.length, chunkHeight * 256) - 1;
  while (last >= 0 && local[last] === B.AIR) last--;
  chunkHeight = Math.ceil((last + 1) / 256);

  // Only audited BR apertures change render classification. A disposable
  // meshing view keeps the worker/resident collision bytes exactly intact.
  const clearGlazing=brClearPanes&&!lodFar&&!lodCoarse?brClearGlazing(cx,cz,region,getLoc):null;
  if(clearGlazing){
    local=new Uint8Array(local);
    for(const index of clearGlazing.keys())local[index]=B.GLASS;
  }

  // Glass panes pass (non-greedy thin panes, skipped on coarse horizon LOD)
  if (!lodCoarse) {
    for (let y = 0; y < chunkHeight; y++) {
      const yOff = y * 256;
      for (let lz = 0; lz < CHUNK; lz++) {
        const rowOff = yOff + lz * CHUNK;
        for (let lx = 0; lx < CHUNK; lx++) {
          if (local[rowOff + lx] !== B.GLASS) continue;
          const wx = x0 + lx, wz = z0 + lz;
          const alongX = clearGlazing?.get(rowOff+lx) ??
            ((lx > 0 ? local[rowOff + lx - 1] : getLoc(lx - 1, y, lz)) !== B.AIR ||
             (lx < 15 ? local[rowOff + lx + 1] : getLoc(lx + 1, y, lz)) !== B.AIR);
          for (let vertex=0; vertex<6; vertex++) paneNormals.push(alongX ? 0 : -1, 0, alongX ? 1 : 0);
          if (alongX) {
            panes.push(wx, y, wz + 0.5, wx + 1, y, wz + 0.5, wx + 1, y + 1, wz + 0.5, wx, y, wz + 0.5, wx + 1, y + 1, wz + 0.5, wx, y + 1, wz + 0.5);
          } else {
            panes.push(wx + 0.5, y, wz, wx + 0.5, y, wz + 1, wx + 0.5, y + 1, wz + 1, wx + 0.5, y, wz, wx + 0.5, y + 1, wz + 1, wx + 0.5, y + 1, wz);
          }
        }
      }
    }
  }

  // Non-cube Minecraft blocks pass (redstone dust powder, levers, torches, buttons, plates, repeaters, rails)
  if (!lodCoarse) {
    const pushSubBox = (wx, wy, wz, xA, yA, zA, xB, yB, zB, tile, emissive = false, tiltZ = 0, pivX = 0.5, pivY = 0.14, tiltX = 0, pivZ = 0.5) => {
      const colIdx = tile % ATLAS_COLS, rowIdx = Math.floor(tile / ATLAS_COLS);
      const u0 = (colIdx * CELL + PAD + 0.1) / atlasW;
      const v0 = 1.0 - ((rowIdx * CELL + PAD + TILE - 0.1) / atlasH);
      const cosZ = tiltZ ? Math.cos(tiltZ) : 1, sinZ = tiltZ ? Math.sin(tiltZ) : 0;
      const cosX = tiltX ? Math.cos(tiltX) : 1, sinX = tiltX ? Math.sin(tiltX) : 0;
      const xf = (lx, ly, lz) => {
        let px = lx, py = ly, pz = lz;
        if (tiltZ) {
          const dx = px - pivX, dy = py - pivY;
          px = pivX + dx * cosZ - dy * sinZ;
          py = pivY + dx * sinZ + dy * cosZ;
        }
        if (tiltX) {
          const dy = py - pivY, dz = pz - pivZ;
          py = pivY + dy * cosX - dz * sinX;
          pz = pivZ + dy * sinX + dz * cosX;
        }
        return [wx + px, wy + py, wz + pz];
      };
      // Extrude an eight-sided section along the longest dimension. The
      // end caps and side normals follow the same transform as the section.
      const low=[xA,yA,zA],high=[xB,yB,zB],size=[xB-xA,yB-yA,zB-zA];
      const axis=size.indexOf(Math.max(...size)),a=(axis+1)%3,b=(axis+2)%3;
      const cut=Math.min(size[a],size[b])*.24;
      const output=emissive?lPos:pos,normals=emissive?lNorm:norm;
      const coords=emissive?lUv:uv,attrs=emissive?lOrigin:surface,indices=emissive?lInd:ind;
      const base=output.length/3;
      const section=[[cut,0],[size[a]-cut,0],[size[a],cut],[size[a],size[b]-cut],
        [size[a]-cut,size[b]],[cut,size[b]],[0,size[b]-cut],[0,cut]];
      for(let cap=0;cap<2;cap++){
        for(let k=0;k<8;k++){
          const p=low.slice(),n=[0,0,0];
          p[axis]=cap?high[axis]:low[axis];
          p[a]+=section[k][0];p[b]+=section[k][1];
          const angle=(k-2.5)*Math.PI/4;
          n[a]=Math.cos(angle);n[b]=Math.sin(angle);
          const rx=n[0]*cosZ-n[1]*sinZ,ry=n[0]*sinZ+n[1]*cosZ;
          const ny=ry*cosX-n[2]*sinX,nz=ry*sinX+n[2]*cosX;
          output.push(...xf(...p));
          normals.push(Math.round(rx*100),Math.round(ny*100),Math.round(nz*100));
          coords.push(k%2,cap);attrs.push(u0,v0);
          if(!emissive)attrs.push(.86+ny*.12,0);
        }
      }
      for(let k=0;k<8;k++){
        const i=base+k,j=base+(k+1)%8;
        indices.push(i,j,j+8,i,j+8,i+8);
      }
      // Separate cap normals keep the flat ends from interpolating through zero.
      for(let cap=0;cap<2;cap++){
        const first=output.length/3;
        const n=[0,0,0];n[axis]=cap?1:-1;
        const rx=n[0]*cosZ-n[1]*sinZ,ry=n[0]*sinZ+n[1]*cosZ;
        for(let k=0;k<8;k++){
          const start=3*(base+8*cap+k);
          output.push(output[start],output[start+1],output[start+2]);
          normals.push(Math.round(rx*100),Math.round((ry*cosX-n[2]*sinX)*100),Math.round((ry*sinX+n[2]*cosX)*100));
          coords.push(k>=2&&k<=5?1:0,k>=4?1:0);attrs.push(u0,v0);
          if(!emissive)attrs.push(.9,0);
        }
        for(let k=1;k<7;k++)indices.push(first,first+k+(1-cap),first+k+cap);
      }
    };

    for (let y = 0; y < chunkHeight; y++) {
      const yOff = y * 256;
      for (let lz = 0; lz < CHUNK; lz++) {
        const rowOff = yOff + lz * CHUNK;
        for (let lx = 0; lx < CHUNK; lx++) {
          const id = local[rowOff + lx];
          // Draw window reveals and trim as part of the chunk, never separate scene nodes.
          if(!lodFar && id===B.GLASS&&!clearGlazing?.has(rowOff+lx)){
            const x=x0+lx,z=z0+lz,old=region==='oldvale';
            const ex=getLoc(lx+1,y,lz),west=getLoc(lx-1,y,lz);
            const along=ex!==B.AIR||west!==B.AIR;
            const below=getLoc(lx,y-1,lz)!==id,above=getLoc(lx,y+1,lz)!==id;
            const frame=old?8:30;
            const strip=(a,b,c,d,e,f,t)=>along?pushSubBox(x,y,z,a,b,c,d,e,f,t):pushSubBox(x,y,z,c,b,a,f,e,d,t);
            if(below)strip(-.03,-.03,.33,1.03,.094,.67,old?67:30);
              if(above)strip(0,.92,.4,1,1,.6,frame);
              if(getLoc(lx-(along?1:0),y,lz-(along?0:1))!==id)
                strip(-.01,0,.42,.075,1,.58,frame);
              if(getLoc(lx+(along?1:0),y,lz+(along?0:1))!==id)
                strip(.925,0,.42,1.01,1,.58,frame);
              if(above&&old){
                strip(-.06,.92,-.13,1.06,1.06,1.13,23);
                strip(.08,.66,.43,.14,.94,.57,frame);
              }
          }
          if(!lodFar&&id===B.ROOF&&getLoc(lx,y+1,lz)===B.AIR&&getLoc(lx,y-1,lz)===B.AIR){
            const x=x0+lx,z=z0+lz;
            if(getLoc(lx,y,lz+1)===B.AIR)pushSubBox(x,y,z,0,.82,.92,1,1.03,1.24,8);
            if(getLoc(lx,y,lz-1)===B.AIR)pushSubBox(x,y,z,0,.82,-.24,1,1.03,.08,8);
            if(getLoc(lx+1,y,lz)===B.AIR)pushSubBox(x,y,z,.92,.82,0,1.24,1.03,1,8);
            if(getLoc(lx-1,y,lz)===B.AIR)pushSubBox(x,y,z,-.24,.82,0,.08,1.03,1,8);
          }
          if (!nonCube[id]) continue;
          const wx = x0 + lx, wz = z0 + lz;
          if(id===B.CHEST||id===B.CRAFT_TABLE||id===B.CACTUS||id===B.HAY_BALE){
            const trim=(a,b,c,d,e,f,t)=>pushSubBox(wx,y,wz,a,b,c,d,e,f,t);
            if(id===B.CHEST){
              trim(.06,.04,.13,.94,.62,.87,8);
              trim(.03,.62,.1,.97,.78,.9,10);
              trim(.09,.78,.16,.91,.89,.84,10);
              for(const side of [.17,.74])trim(side,.02,.09,side+.09,.9,.91,30);
              trim(.43,.49,.06,.57,.71,.13,31);
            }else if(id===B.CRAFT_TABLE){
              for(const x of [.11,.76])for(const z of [.14,.73])trim(x,0,z,x+.13,.84,z+.13,30);
              trim(.03,.82,.03,.97,.99,.97,10);
              trim(.12,.29,.14,.88,.36,.86,8);
            }else if(id===B.HAY_BALE){
              trim(.12,0,.12,.88,1,.88,getBlockTile(id,2));
              for(const v of [.17,.77])trim(.09,v,.09,.91,v+.05,.91,8);
            }else{
              trim(.29,0,.29,.71,1,.71,24);
              if(!getLoc(lx,y+1,lz)){
                trim(.03,.26,.39,.5,.46,.61,24);
                trim(.03,.39,.39,.23,.78,.61,24);
                trim(.46,.49,.39,.96,.69,.61,24);
                trim(.76,.6,.39,.96,.92,.61,24);
              }
            }
          }else if(id===B.BED||id===B.BEDROLL){
            const framed=id===B.BED;
            const box=(...args)=>pushSubBox(wx,y,wz,...args);
            if(framed){
              for(const x of [.06,.77])for(const z of [.04,.79])box(x,0,z,x+.17,.35,z+.17,8);
              box(.03,.24,.01,.97,.39,.99,10);
              box(.03,.35,.01,.97,.83,.1,10);
            }
            const base=framed?.39:.01;
            box(.09,base,.1,.91,base+.13,.97,7);
            box(.06,base,.37,.94,base+.2,.99,framed?91:86);
            box(.14,base+.13,.11,.86,base+.25,.34,7);
            box(.06,base+.2,.4,.94,base+.22,.47,framed?77:85);
          }else if (id === B.REDSTONE_DUST || id === B.REDSTONE_DUST_ON) {
            const on = id === B.REDSTONE_DUST_ON;
            const tile = getBlockTile(id, 0);
            const cPX = isRedstoneConnectable(getLoc(lx + 1, y, lz)), cPXu = isRedstoneConnectable(getLoc(lx + 1, y + 1, lz)), cPXd = getLoc(lx + 1, y, lz) === B.AIR && isRedstoneConnectable(getLoc(lx + 1, y - 1, lz));
            const cNX = isRedstoneConnectable(getLoc(lx - 1, y, lz)), cNXu = isRedstoneConnectable(getLoc(lx - 1, y + 1, lz)), cNXd = getLoc(lx - 1, y, lz) === B.AIR && isRedstoneConnectable(getLoc(lx - 1, y - 1, lz));
            const cPZ = isRedstoneConnectable(getLoc(lx, y, lz + 1)), cPZu = isRedstoneConnectable(getLoc(lx, y + 1, lz + 1)), cPZd = getLoc(lx, y, lz + 1) === B.AIR && isRedstoneConnectable(getLoc(lx, y - 1, lz + 1));
            const cNZ = isRedstoneConnectable(getLoc(lx, y, lz - 1)), cNZu = isRedstoneConnectable(getLoc(lx, y + 1, lz - 1)), cNZd = getLoc(lx, y, lz - 1) === B.AIR && isRedstoneConnectable(getLoc(lx, y - 1, lz - 1));
            pushSubBox(wx, y, wz, 0.34, 0.005, 0.34, 0.66, 0.038, 0.66, tile, on);
            if (cPX || cPXu || cPXd) pushSubBox(wx, y, wz, 0.66, 0.005, 0.38, 1.0, 0.036, 0.62, tile, on);
            if (cPXu) pushSubBox(wx, y, wz, 0.96, 0.036, 0.38, 0.995, 1.005, 0.62, tile, on);
            if (cNX || cNXu || cNXd) pushSubBox(wx, y, wz, 0.0, 0.005, 0.38, 0.34, 0.036, 0.62, tile, on);
            if (cNXu) pushSubBox(wx, y, wz, 0.005, 0.036, 0.38, 0.04, 1.005, 0.62, tile, on);
            if (cPZ || cPZu || cPZd) pushSubBox(wx, y, wz, 0.38, 0.005, 0.66, 0.62, 0.036, 1.0, tile, on);
            if (cPZu) pushSubBox(wx, y, wz, 0.38, 0.036, 0.96, 0.62, 1.005, 0.995, tile, on);
            if (cNZ || cNZu || cNZd) pushSubBox(wx, y, wz, 0.38, 0.005, 0.0, 0.62, 0.036, 0.34, tile, on);
            if (cNZu) pushSubBox(wx, y, wz, 0.38, 0.036, 0.005, 0.62, 1.005, 0.04, tile, on);
          } else if (id === B.LEVER_OFF || id === B.LEVER_ON) {
            const on = id === B.LEVER_ON;
            pushSubBox(wx, y, wz, 0.31, 0, 0.25, 0.69, 0.18, 0.75, getBlockTile(B.COBBLE, 0), false);
            pushSubBox(wx, y, wz, 0.43, 0.14, 0.43, 0.57, 0.66, 0.57, getBlockTile(B.OAK_LOG, 2), false, on ? 0.62 : -0.62, 0.5, 0.14);
            pushSubBox(wx, y, wz, 0.41, 0.62, 0.41, 0.59, 0.72, 0.59, getBlockTile(on ? B.REDSTONE_DUST_ON : B.REDSTONE_DUST, 0), on, on ? 0.62 : -0.62, 0.5, 0.14);
          } else if (id === B.REDSTONE_TORCH || id === B.REDSTONE_TORCH_OFF) {
            const on = id === B.REDSTONE_TORCH;
            pushSubBox(wx, y, wz, 0.43, 0, 0.43, 0.57, 0.58, 0.57, getBlockTile(B.OAK_PLANK, 2), false);
            pushSubBox(wx, y, wz, 0.40, 0.56, 0.40, 0.60, 0.72, 0.60, getBlockTile(on ? B.REDSTONE_DUST_ON : B.REDSTONE_DUST, 0), on);
          } else if (id === B.BUTTON_OFF || id === B.BUTTON_ON) {
            const hTop = id === B.BUTTON_ON ? 0.09 : 0.18;
            pushSubBox(wx, y, wz, 0.33, 0, 0.37, 0.67, hTop, 0.63, getBlockTile(B.STONE, 0), false);
          } else if (id === B.PRESSURE_PLATE || id === B.PRESSURE_PLATE_ON) {
            const hTop = id === B.PRESSURE_PLATE_ON ? 0.04 : 0.08;
            pushSubBox(wx, y, wz, 0.06, 0, 0.06, 0.94, hTop, 0.94, getBlockTile(id, 0), false);
          } else if (id === B.REPEATER_OFF || id === B.REPEATER_ON) {
            const on = id === B.REPEATER_ON;
            pushSubBox(wx, y, wz, 0.0, 0, 0.0, 1.0, 0.14, 1.0, getBlockTile(id, 0), false);
            pushSubBox(wx, y, wz, 0.44, 0.14, 0.22, 0.56, 0.36, 0.34, getBlockTile(on ? B.REDSTONE_DUST_ON : B.REDSTONE_DUST, 0), on);
            pushSubBox(wx, y, wz, 0.44, 0.14, 0.66, 0.56, 0.36, 0.78, getBlockTile(on ? B.REDSTONE_DUST_ON : B.REDSTONE_DUST, 0), on);
          } else if (id === B.RAIL || id === B.BOOST_RAIL || id === B.BRAKE_RAIL) {
            const rTile = getBlockTile(id, 0);
            const across = y === 20 ? wz : wx;
            if (id === B.BOOST_RAIL && (y === 20 || y === 27) && [80,82,87,89].includes(across)) {
              const mid = across === 80 || across === 87 ? 0.68 : 0.32;
              const metal = getBlockTile(B.STEEL, 0);
              if (y === 20) pushSubBox(wx,y,wz,0,0,mid-.07,1,.10,mid+.07,metal,false);
              else pushSubBox(wx,y,wz,mid-.07,0,0,mid+.07,.10,1,metal,false);
            } else {
              const tieTile = getBlockTile(B.OAK_PLANK, 0);
              const railTile = id === B.RAIL ? getBlockTile(B.STEEL, 0) : rTile;
              const upPX = isRail(getLoc(lx + 1, y + 1, lz));
              const upNX = isRail(getLoc(lx - 1, y + 1, lz));
              const upPZ = isRail(getLoc(lx, y + 1, lz + 1));
              const upNZ = isRail(getLoc(lx, y + 1, lz - 1));
              const pushRail3D = (xDir, tZ = 0, pX = 0.5, pY = 0.04, tX = 0, pZ = 0.5) => {
                const sloped = tZ !== 0 || tX !== 0;
                const s0 = sloped ? -0.2 : 0.0, s1 = sloped ? 1.2 : 1.0;
                const ties = sloped ? [-0.05, 0.41, 0.87] : [0.08, 0.42, 0.76];
                for (const t of ties) {
                  if (xDir) pushSubBox(wx, y, wz, t, 0.0, 0.06, t + 0.16, 0.045, 0.94, tieTile, false, tZ, pX, pY, tX, pZ);
                  else pushSubBox(wx, y, wz, 0.06, 0.0, t, 0.94, 0.045, t + 0.16, tieTile, false, tZ, pX, pY, tX, pZ);
                }
                if (xDir) {
                  pushSubBox(wx, y, wz, s0, 0.045, 0.14, s1, 0.10, 0.24, railTile, false, tZ, pX, pY, tX, pZ);
                  pushSubBox(wx, y, wz, s0, 0.045, 0.76, s1, 0.10, 0.86, railTile, false, tZ, pX, pY, tX, pZ);
                } else {
                  pushSubBox(wx, y, wz, 0.14, 0.045, s0, 0.24, 0.10, s1, railTile, false, tZ, pX, pY, tX, pZ);
                  pushSubBox(wx, y, wz, 0.76, 0.045, s0, 0.86, 0.10, s1, railTile, false, tZ, pX, pY, tX, pZ);
                }
              };
              if (upPX) pushRail3D(true, 0.7854, 0.0, 0.04);
              else if (upNX) pushRail3D(true, -0.7854, 1.0, 0.04);
              else if (upPZ) pushRail3D(false, 0, 0.5, 0.04, -0.7854, 0.0);
              else if (upNZ) pushRail3D(false, 0, 0.5, 0.04, 0.7854, 1.0);
              else {
                const alongX = isRail(getLoc(lx + 1, y, lz)) || isRail(getLoc(lx - 1, y, lz)) || isRail(getLoc(lx + 1, y - 1, lz)) || isRail(getLoc(lx - 1, y - 1, lz));
                const alongZ = isRail(getLoc(lx, y, lz + 1)) || isRail(getLoc(lx, y, lz - 1)) || isRail(getLoc(lx, y - 1, lz + 1)) || isRail(getLoc(lx, y - 1, lz - 1));
                pushRail3D(alongX && !alongZ);
              }
            }
          } else if (id === B.IRON_BARS) {
            const barTile = getBlockTile(id, 2);
            const cPX = isSol(lx + 1, y, lz) || getLoc(lx + 1, y, lz) === B.IRON_BARS;
            const cNX = isSol(lx - 1, y, lz) || getLoc(lx - 1, y, lz) === B.IRON_BARS;
            const cPZ = isSol(lx, y, lz + 1) || getLoc(lx, y, lz + 1) === B.IRON_BARS;
            const cNZ = isSol(lx, y, lz - 1) || getLoc(lx, y, lz - 1) === B.IRON_BARS;
            if((lodFar&&region==='oldvale')||flatInteriorFace?.compactRail?.(lx,y,lz)){
              // Retain the fence silhouette without extruding each tiny fastening.
              pushSubBox(wx,y,wz,.44,0,.44,.56,1,.56,barTile);
              if(cPX||cNX)pushSubBox(wx,y,wz,cNX?0:.5,.65,.45,cPX?1:.5,.77,.55,barTile);
              if(cPZ||cNZ)pushSubBox(wx,y,wz,.45,.65,cNZ?0:.5,.55,.77,cPZ?1:.5,barTile);
              continue;
            }
            pushSubBox(wx, y, wz, 0.45, 0.0, 0.45, 0.55, 1.0, 0.55, barTile, false);
            if (cPX) {
              pushSubBox(wx, y, wz, 0.78, 0.0, 0.45, 0.88, 1.0, 0.55, barTile, false);
              for (const cy of [0.12, 0.46, 0.80]) pushSubBox(wx, y, wz, 0.55, cy, 0.46, 1.0, cy + 0.08, 0.54, barTile, false);
            }
            if (cNX) {
              pushSubBox(wx, y, wz, 0.12, 0.0, 0.45, 0.22, 1.0, 0.55, barTile, false);
              for (const cy of [0.12, 0.46, 0.80]) pushSubBox(wx, y, wz, 0.0, cy, 0.46, 0.45, cy + 0.08, 0.54, barTile, false);
            }
            if (cPZ) {
              pushSubBox(wx, y, wz, 0.45, 0.0, 0.78, 0.55, 1.0, 0.88, barTile, false);
              for (const cy of [0.12, 0.46, 0.80]) pushSubBox(wx, y, wz, 0.46, cy, 0.55, 0.54, cy + 0.08, 1.0, barTile, false);
            }
            if (cNZ) {
              pushSubBox(wx, y, wz, 0.45, 0.0, 0.12, 0.55, 1.0, 0.22, barTile, false);
              for (const cy of [0.12, 0.46, 0.80]) pushSubBox(wx, y, wz, 0.46, cy, 0.0, 0.54, cy + 0.08, 0.45, barTile, false);
            }
            if (!cPX && !cNX && !cPZ && !cNZ) {
              pushSubBox(wx, y, wz, 0.18, 0.0, 0.45, 0.28, 1.0, 0.55, barTile, false);
              pushSubBox(wx, y, wz, 0.72, 0.0, 0.45, 0.82, 1.0, 0.55, barTile, false);
              for (const cy of [0.14, 0.78]) pushSubBox(wx, y, wz, 0.18, cy, 0.46, 0.82, cy + 0.08, 0.54, barTile, false);
            }
          } else if (id === B.TORCH) {
            pushSubBox(wx, y, wz, 0.43, 0, 0.43, 0.57, 0.58, 0.57, getBlockTile(B.OAK_PLANK, 2), false);
            pushSubBox(wx, y, wz, 0.40, 0.56, 0.40, 0.60, 0.72, 0.60, getBlockTile(B.GLOWSTONE, 0), true);
          } else if (id === B.FENCE) {
            const pTile = getBlockTile(B.OAK_PLANK, 0);
            pushSubBox(wx, y, wz, 0.38, 0, 0.38, 0.62, 1.0, 0.62, pTile, false);
            if (isSol(lx + 1, y, lz) || getLoc(lx + 1, y, lz) === B.FENCE) {
              pushSubBox(wx, y, wz, 0.62, 0.72, 0.44, 1.0, 0.88, 0.56, pTile, false);
              pushSubBox(wx, y, wz, 0.62, 0.36, 0.44, 1.0, 0.52, 0.56, pTile, false);
            }
            if (isSol(lx - 1, y, lz) || getLoc(lx - 1, y, lz) === B.FENCE) {
              pushSubBox(wx, y, wz, 0.0, 0.72, 0.44, 0.38, 0.88, 0.56, pTile, false);
              pushSubBox(wx, y, wz, 0.0, 0.36, 0.44, 0.38, 0.52, 0.56, pTile, false);
            }
            if (isSol(lx, y, lz + 1) || getLoc(lx, y, lz + 1) === B.FENCE) {
              pushSubBox(wx, y, wz, 0.44, 0.72, 0.62, 0.56, 0.88, 1.0, pTile, false);
              pushSubBox(wx, y, wz, 0.44, 0.36, 0.62, 0.56, 0.52, 1.0, pTile, false);
            }
            if (isSol(lx, y, lz - 1) || getLoc(lx, y, lz - 1) === B.FENCE) {
              pushSubBox(wx, y, wz, 0.44, 0.72, 0.0, 0.56, 0.88, 0.38, pTile, false);
              pushSubBox(wx, y, wz, 0.44, 0.36, 0.0, 0.56, 0.52, 0.38, pTile, false);
            }
          } else if (id === B.HEAD || id === B.STICKY_HEAD) {
            const sticky = id === B.STICKY_HEAD;
            const headTile = sticky ? getBlockTile(B.SLIME, 0) : getBlockTile(B.OAK_PLANK, 0);
            const rodTile = getBlockTile(B.OAK_LOG, 2);
            const direction = PISTON_DIRS.findIndex(([dx,dy,dz],i) =>
              facings.get([wx-dx,y-dy,wz-dz].join(',')) === i);
            const isBase = b => b === B.PISTON || b === B.STICKY_PISTON;
            if (direction === 0 || (direction === -1 && isBase(getLoc(lx - 1, y, lz)))) {
              pushSubBox(wx, y, wz, 0.72, 0.0, 0.0, 1.0, 1.0, 1.0, headTile, false);
              pushSubBox(wx, y, wz, 0.0, 0.36, 0.36, 0.72, 0.64, 0.64, rodTile, false);
            } else if (direction === 1 || (direction === -1 && isBase(getLoc(lx + 1, y, lz)))) {
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.0, 0.28, 1.0, 1.0, headTile, false);
              pushSubBox(wx, y, wz, 0.28, 0.36, 0.36, 1.0, 0.64, 0.64, rodTile, false);
            } else if (direction === 4 || (direction === -1 && isBase(getLoc(lx, y, lz - 1)))) {
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.72, 1.0, 1.0, 1.0, headTile, false);
              pushSubBox(wx, y, wz, 0.36, 0.36, 0.0, 0.64, 0.64, 0.72, rodTile, false);
            } else if (direction === 5 || (direction === -1 && isBase(getLoc(lx, y, lz + 1)))) {
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.0, 1.0, 1.0, 0.28, headTile, false);
              pushSubBox(wx, y, wz, 0.36, 0.36, 0.28, 0.64, 0.64, 1.0, rodTile, false);
            } else if (direction === 3 || (direction === -1 && isBase(getLoc(lx, y + 1, lz)))) {
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.0, 1.0, 0.28, 1.0, headTile, false);
              pushSubBox(wx, y, wz, 0.36, 0.28, 0.36, 0.64, 1.0, 0.64, rodTile, false);
            } else {
              pushSubBox(wx, y, wz, 0.0, 0.72, 0.0, 1.0, 1.0, 1.0, headTile, false);
              pushSubBox(wx, y, wz, 0.36, 0.0, 0.36, 0.64, 0.72, 0.64, rodTile, false);
            }
          } else if (id === B.PISTON || id === B.STICKY_PISTON) {
            const sticky = id === B.STICKY_PISTON;
            const bodyTile = getBlockTile(B.COBBLE, 0);
            const faceTile = sticky ? getBlockTile(B.SLIME, 0) : getBlockTile(B.OAK_PLANK, 0);
            const facing = facings.get([wx,y,wz].join(','));
            const isHead = b => b === B.HEAD || b === B.STICKY_HEAD;
            if (facing === 0 || (facing === undefined && isHead(getLoc(lx + 1, y, lz)))) {
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.0, 0.76, 1.0, 1.0, bodyTile, false);
              pushSubBox(wx, y, wz, 0.76, 0.0, 0.0, 1.0, 1.0, 1.0, faceTile, false);
            } else if (facing === 1 || (facing === undefined && isHead(getLoc(lx - 1, y, lz)))) {
              pushSubBox(wx, y, wz, 0.24, 0.0, 0.0, 1.0, 1.0, 1.0, bodyTile, false);
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.0, 0.24, 1.0, 1.0, faceTile, false);
            } else if (facing === 4 || (facing === undefined && isHead(getLoc(lx, y, lz + 1)))) {
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.0, 1.0, 1.0, 0.76, bodyTile, false);
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.76, 1.0, 1.0, 1.0, faceTile, false);
            } else if (facing === 5 || (facing === undefined && isHead(getLoc(lx, y, lz - 1)))) {
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.24, 1.0, 1.0, 1.0, bodyTile, false);
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.0, 1.0, 1.0, 0.24, faceTile, false);
            } else if (facing === 3 || (facing === undefined && isHead(getLoc(lx, y - 1, lz)))) {
              pushSubBox(wx, y, wz, 0.0, 0.24, 0.0, 1.0, 1.0, 1.0, bodyTile, false);
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.0, 1.0, 0.24, 1.0, faceTile, false);
            } else {
              pushSubBox(wx, y, wz, 0.0, 0.0, 0.0, 1.0, 0.76, 1.0, bodyTile, false);
              pushSubBox(wx, y, wz, 0.0, 0.76, 0.0, 1.0, 1.0, 1.0, faceTile, false);
            }
          } else if (id === B.LADDER) {
            const lTile = getBlockTile(B.OAK_PLANK, 2);
            pushSubBox(wx, y, wz, 0.14, 0, 0.02, 0.24, 1.0, 0.12, lTile, false);
            pushSubBox(wx, y, wz, 0.76, 0, 0.02, 0.86, 1.0, 0.12, lTile, false);
            for (const ry of [0.15, 0.40, 0.65, 0.88]) {
              pushSubBox(wx, y, wz, 0.24, ry, 0.02, 0.76, ry + 0.08, 0.12, lTile, false);
            }
          }
        }
      }
    }
  }

  const {flat,replaced,field}=landscape(local,x0,z0,lodFar,region,border,{pos,norm,uv,surface,ind});
  const west=westAnnexFinish(cx,cz,region,brFacade);
  const shell=architecture({pos,norm,uv,surface,ind},x0,z0,getLoc,lodFar,region,brFacade?field:null,brFacade===2,west);
  const materials=Uint8Array.from({length:256},(_,id)=>buildingMaterial(id,region));
  const maxMask = Math.max(CHUNK * CHUNK, CHUNK * chunkHeight);
  const mask = new Int32Array(maxMask);

  for (let f = 0; f < 6; f++) {
    const dir = DIRS[f], shade = SHADES[f];
    const [nx, ny, nz] = dir;
    const isY = f < 2;
    const uSize = CHUNK;
    const vSize = isY ? CHUNK : chunkHeight;
    const sliceCount = isY ? chunkHeight : CHUNK;
    const tiles = faceTiles[f];
    const uStride = f === 2 || f === 3 ? CHUNK : 1;
    const vStride = isY ? CHUNK : CHUNK * CHUNK;
    const sStride = isY ? CHUNK * CHUNK : f < 4 ? 1 : CHUNK;
    const adjacent = nx + nz * CHUNK + ny * CHUNK * CHUNK;

    const startS = (lodCoarse && isY) ? Math.min(10, sliceCount) : 0;
    const startV = (lodCoarse && !isY) ? Math.min(10, vSize) : 0;
    for (let s = startS; s < sliceCount; s++) {
      mask.fill(0, 0, uSize * vSize);

      const hasAdjacentSlice = (f % 2 ? s > 0 : s + 1 < sliceCount);
      for (let v = startV; v < vSize; v++) {
        const row = s * sStride + v * vStride;
        for (let u = 0, index = row; u < uSize; u++, index += uStride) {
          const id = local[index];
          if (!occludes[id]) continue;
          const flatTop=f===0&&flat[u+v*16]===id&&s+1===(field[u+1+(v+1)*18]>>8);
          if(!flatTop&&hasAdjacentSlice&&occludes[local[index+adjacent]])continue;
          const lx = f === 2 || f === 3 ? s : u;
          const y = isY ? s : v;
          const lz = isY ? v : f < 4 ? u : s;
          if (!hasAdjacentSlice && getNeighbor && occludes[getLoc(lx + nx, y + ny, lz + nz)]) continue;

          if(flatTop){
            mask[u+v*uSize]=(1<<20)|(id<<21);
            continue;
          }
          if(replaced(lx,y,lz,id,f,nx,nz))continue;
          let skin=materials[id];
          const inside=flatInteriorFace?.(lx,y,lz,nx,ny,nz);
          // Horizon only: keep the actual outer shell and its visible ground
          // lobby; upper room faces return on the regular near LOD promotion.
          if(lodCoarse&&inside&&y+ny>=27)continue;
          const plain=Boolean(skin&&inside);
          if(skin&&!plain){
            if(!isY&&skin!==2&&skin!==HOUSE_FROST_KIND&&(field[lx+1+nx+(lz+1+nz)*18]>>8)>y+1)skin=6;
            mask[u+v*uSize]=(1<<20)|(skin<<21)|(1<<19);
            continue;
          }
          if(!isY&&(id===B.GRASS||id===B.DIRT||id===B.STONE||id===B.SAND||id===B.SNOW||(region==='mountain_offroad'&&id===B.COBBLE))){
            mask[u+v*uSize]=(1<<20)|(1<<18)|(id<<21);
            continue;
          }
          const tile = tiles[id];
          const isLamp = lodCoarse ? 0 : glowing[id];
          const isWin = (id === B.CURTAIN_GLASS || id === B.DARK_GLASS || (id >= 107 && id <= 111)) ? 1 : 0;

          let aoKey = 0;
          if (!plain && !lodFar && !isLamp) {
            let a0, a1, a2, a3;
            if (f === 0) {
              a0 = aoCorner(lx, y, lz, 0, 1, 0, 0, 1, 1);
              a1 = aoCorner(lx, y, lz, 0, 1, 0, 1, 1, 1);
              a2 = aoCorner(lx, y, lz, 0, 1, 0, 1, 1, 0);
              a3 = aoCorner(lx, y, lz, 0, 1, 0, 0, 1, 0);
            } else if (f === 1) {
              a0 = aoCorner(lx, y, lz, 0, -1, 0, 0, 0, 0);
              a1 = aoCorner(lx, y, lz, 0, -1, 0, 1, 0, 0);
              a2 = aoCorner(lx, y, lz, 0, -1, 0, 1, 0, 1);
              a3 = aoCorner(lx, y, lz, 0, -1, 0, 0, 0, 1);
            } else if (f === 2) {
              a0 = aoCorner(lx, y, lz, 1, 0, 0, 1, 0, 1);
              a1 = aoCorner(lx, y, lz, 1, 0, 0, 1, 0, 0);
              a2 = aoCorner(lx, y, lz, 1, 0, 0, 1, 1, 0);
              a3 = aoCorner(lx, y, lz, 1, 0, 0, 1, 1, 1);
            } else if (f === 3) {
              a0 = aoCorner(lx, y, lz, -1, 0, 0, 0, 0, 0);
              a1 = aoCorner(lx, y, lz, -1, 0, 0, 0, 0, 1);
              a2 = aoCorner(lx, y, lz, -1, 0, 0, 0, 1, 1);
              a3 = aoCorner(lx, y, lz, -1, 0, 0, 0, 1, 0);
            } else if (f === 4) {
              a0 = aoCorner(lx, y, lz, 0, 0, 1, 0, 0, 1);
              a1 = aoCorner(lx, y, lz, 0, 0, 1, 1, 0, 1);
              a2 = aoCorner(lx, y, lz, 0, 0, 1, 1, 1, 1);
              a3 = aoCorner(lx, y, lz, 0, 0, 1, 0, 1, 1);
            } else {
              a0 = aoCorner(lx, y, lz, 0, 0, -1, 1, 0, 0);
              a1 = aoCorner(lx, y, lz, 0, 0, -1, 0, 0, 0);
              a2 = aoCorner(lx, y, lz, 0, 0, -1, 0, 1, 0);
              a3 = aoCorner(lx, y, lz, 0, 0, -1, 1, 1, 0);
            }
            aoKey = (a0 << 6) | (a1 << 4) | (a2 << 2) | a3;
          }
          // Non-zero sentinel bit (1<<20) so tile 0 with aoKey 0 is never treated as empty
          const post=west?.post(x0+lx,y,z0+lz,id);
          mask[u + v * uSize] = (plain?1<<30:0)|(post?1<<29:0) | (1 << 20) | (tile << 10) | (isLamp << 9) | (isWin << 8) | aoKey;
        }
      }

      // Greedy 2D merge
      for (let v = 0; v < vSize; v++) {
        for (let u = 0; u < uSize; u++) {
          const k = mask[u + v * uSize];
          if (k === 0) continue;

          let w = 1;
          while (u + w < uSize && mask[u + w + v * uSize] === k) w++;

          let h = 1;
          outer: while (v + h < vSize) {
            for (let i = 0; i < w; i++) {
              if (mask[u + i + (v + h) * uSize] !== k) break outer;
            }
            h++;
          }

          for (let dv = 0; dv < h; dv++) {
            for (let du = 0; du < w; du++) mask[u + du + (v + dv) * uSize] = 0;
          }

          const structural=(k&(1<<19))!==0;
          const plain=(k&(1<<30))!==0;
          const post=(k&(1<<29))!==0&&!structural;
          const ground=isY&&!structural&&!plain&&!post?k>>>21:0;
          const tile = (k >> 10) & 0x3FF;
          const isLamp = (k >> 9) & 1;
          const isWin = (k >> 8) & 1;
          const colIdx = tile % ATLAS_COLS, rowIdx = Math.floor(tile / ATLAS_COLS);
          const u0 = (colIdx * CELL + PAD + 0.1) / atlasW;
          const v0 = 1.0 - ((rowIdx * CELL + PAD + TILE - 0.1) / atlasH);

          let q0, q1, q2, q3;
          if (f === 0) {
            const py = s + 1;
            q0 = [x0 + u, py, z0 + v + h]; q1 = [x0 + u + w, py, z0 + v + h];
            q2 = [x0 + u + w, py, z0 + v]; q3 = [x0 + u, py, z0 + v];
          } else if (f === 1) {
            const py = s;
            q0 = [x0 + u, py, z0 + v]; q1 = [x0 + u + w, py, z0 + v];
            q2 = [x0 + u + w, py, z0 + v + h]; q3 = [x0 + u, py, z0 + v + h];
          } else if (f === 2) {
            const px = x0 + s + 1;
            q0 = [px, v, z0 + u + w]; q1 = [px, v, z0 + u];
            q2 = [px, v + h, z0 + u]; q3 = [px, v + h, z0 + u + w];
          } else if (f === 3) {
            const px = x0 + s;
            q0 = [px, v, z0 + u]; q1 = [px, v, z0 + u + w];
            q2 = [px, v + h, z0 + u + w]; q3 = [px, v + h, z0 + u];
          } else if (f === 4) {
            const pz = z0 + s + 1;
            q0 = [x0 + u, v, pz]; q1 = [x0 + u + w, v, pz];
            q2 = [x0 + u + w, v + h, pz]; q3 = [x0 + u, v + h, pz];
          } else {
            const pz = z0 + s;
            q0 = [x0 + u + w, v, pz]; q1 = [x0 + u, v, pz];
            q2 = [x0 + u, v + h, pz]; q3 = [x0 + u + w, v + h, pz];
          }

          if(k&(1<<18)){
            const material=k>>>21;
            const colour=colours[material]||colours[3];
            const divisions=lodFar?1:Math.min(6,Math.ceil(w/2));
            const bands=lodFar?1:Math.min(8,Math.ceil(h/2));
            const base=pos.length/3;
            for(let row=0;row<=bands;row++)for(let col=0;col<=divisions;col++){
              const x=q0[0]+nz*w*col/divisions,y=v+h*row/bands,z=q0[2]-nx*w*col/divisions;
              const variation=Math.sin(x*3.8+z*2.5+y*1.3);
              const relief=row&&col&&row<bands&&col<divisions?.16+.11*variation:0;
              pos.push(x+nx*relief,y,z+nz*relief);
              norm.push(nx*90,Math.round(variation*21),nz*90);uv.push(0,0);
              surface.push(...colour,material===B.SAND||material===B.DIRT?-5:-1);
              if(row&&col){
                const b=base+row*(divisions+1)+col;
                ind.push(b-divisions-2,b-divisions-1,b,b-divisions-2,b,b-1);
              }
            }
            continue;
          }
          if(structural){
            if(isY)shell.slab(q0,w,h,ny);
            else shell.wall(q0,nx,nz,w,h,k>>>21);
            continue;
          }
          const verts = (ground||plain)?[q0,q1,q2,q3]:[q0,q1,q2,q3].map(p=>shell.corner(...p));
          const uvs = [[0, 0], [w, 0], [w, h], [0, h]];

          if (isLamp) {
            const base = lPos.length / 3;
            for (let i = 0; i < 4; i++) {
              lPos.push(verts[i][0], verts[i][1], verts[i][2]);
              lNorm.push(nx, ny, nz);
              lUv.push(uvs[i][0], uvs[i][1]);
              lOrigin.push(u0, v0);
            }
            lInd.push(base, base + 1, base + 2, base, base + 2, base + 3);
          } else {
            const base = pos.length / 3;
            const aos = [
              AO_VALS[(k >> 6) & 3],
              AO_VALS[(k >> 4) & 3],
              AO_VALS[(k >> 2) & 3],
              AO_VALS[k & 3]
            ];
            for (let i = 0; i < 4; i++) {
              const sCol = aos[i] * shade;
              pos.push(verts[i][0], verts[i][1], verts[i][2]);
              norm.push(nx, ny, nz);
              uv.push(uvs[i][0], uvs[i][1]);
              if(ground){
                const c=colours[ground]||colours[3];
                surface.push(c[0],c[1],c[2],landTag(ground));
              }else surface.push(u0, v0, sCol, post?WEST_POST:isWin);
            }
            if (aos[0] + aos[2] > aos[1] + aos[3]) ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
            else ind.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
          }
        }
      }
    }
  }

  // Axis normals and integer UV repeat counts are exactly representable as integers.
  // Resolve tight bounds here so the renderer never scans new vertex buffers on upload.
  function bounds(vertices) {
    if (!vertices.length) return null;
    let x0=Infinity, y0=Infinity, z0=Infinity, x1=-Infinity, y1=-Infinity, z1=-Infinity;
    for (let i=0; i<vertices.length; i+=3) {
      const x=vertices[i], y=vertices[i+1], z=vertices[i+2];
      x0=Math.min(x0,x); y0=Math.min(y0,y); z0=Math.min(z0,z);
      x1=Math.max(x1,x); y1=Math.max(y1,y); z1=Math.max(z1,z);
    }
    return [x0,y0,z0,x1,y1,z1];
  }
  return {
    solidBounds: bounds(pos), lampBounds: bounds(lPos), paneBounds: bounds(panes),
    paneNormals: new Int8Array(paneNormals),
    pos: new Float32Array(pos),
    norm: new Int8Array(norm),
    uv: new Uint16Array(uv),
    surface: new Float32Array(surface),
    ind: pos.length / 3 < 65536 ? new Uint16Array(ind) : new Uint32Array(ind),
    lPos: new Float32Array(lPos),
    lNorm: new Int8Array(lNorm),
    lUv: new Uint16Array(lUv),
    lOrigin: new Float32Array(lOrigin),
    lInd: lPos.length / 3 < 65536 ? new Uint16Array(lInd) : new Uint32Array(lInd),
    panes: new Float32Array(panes)
  };
}
