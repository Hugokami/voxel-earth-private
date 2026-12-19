// Opt-in only for the Quick Creative Metropolis map. Land comes from the same
// pure column/block functions for CPU collision and streamed chunk meshes.
import {B,WATER_Y,getTerrainInfo,computeBlockWithInfo} from './world.js';
import {METRO_COASTAL_BED_Y,metroCoastalStraightTrack} from './metropolis-loop.js';

const COAST_JOIN=443;  // Original cardinal highways end at ±442.
const SITE_CENTER=568;
export const METROPOLIS_APRON_OUTER=628; // Exclusive; beyond this is stock sea.
const ROUTE_END=597;

const NORTH=Object.freeze({id:'windward',name:'Windward Commons',x:0,z:-570,level:24,deck:20,
  lawn:B.GRASS,trim:B.LIMESTONE,accent:B.NEON_GOLD});
const EAST=Object.freeze({id:'sunbreak',name:'Sunbreak Quay',x:570,z:-58,level:22,deck:20,
  lawn:B.SANDSTONE,trim:B.LIMESTONE,accent:B.NEON_CYAN});
const SOUTH=Object.freeze({id:'glasswater',name:'Glasswater Terrace',x:0,z:570,level:23,deck:20,
  lawn:B.GRASS,trim:B.CONCRETE,accent:B.NEON_CYAN});
const WEST=Object.freeze({id:'cedar',name:'Cedar Reach',x:-570,z:0,level:24,deck:21,
  lawn:B.GRASS,trim:B.SANDSTONE,accent:B.NEON_GOLD});
export const METROPOLIS_APRON_SITES=Object.freeze([NORTH,EAST,SOUTH,WEST]);

export function metropolisApronRoadCross(site,along) {
  // Curve south of the original eastern palace and its courtyard, which
  // already exist on the far coast even though the baseline map calls it sea.
  if(site.id==='sunbreak')return -Math.max(0,Math.min(58,Math.floor((along-455)*.72)));
  // Join along the low shoulder of the original west dune without cutting it.
  if(site.id==='cedar')return Math.max(0,11-Math.max(0,Math.floor((along-448)/3)));
  return 0;
}

function apronColumn(x,z) {
  const ax=Math.abs(x),az=Math.abs(z),along=Math.max(ax,az);
  if(along<COAST_JOIN||along>=METROPOLIS_APRON_OUTER)return null;
  const ew=ax>az, site=ew?(x>0?EAST:WEST):(z>0?SOUTH:NORTH),cross=ew?z:x;
  const p=Math.abs(cross-(ew?site.z:site.x));
  const axis=Math.abs(cross-metropolisApronRoadCross(site,along));
  // The pads and curves avoid inherited rail corridors (78–95), eastern
  // palace/courtyard (z>=12), and western pagoda (x>-500 and z>=12).
  if(p>62&&axis>10||site===WEST&&cross>=12&&along<=501)return null;
  const turn=Math.min(Math.abs(along-549),Math.abs(along-ROUTE_END));
  const loop=turn<=6&&p<=44||along>=543&&along<=ROUTE_END+6&&Math.abs(p-38)<=6;
  const innerRoad=turn<=5&&p<=43||along>=544&&along<=ROUTE_END+5&&Math.abs(p-38)<=5;
  const arterial=along<=ROUTE_END+6&&axis<=10;
  const circle=Math.hypot(Math.max(0,Math.abs(along-SITE_CENTER)-35),Math.max(0,p-38));
  const rim=circle<=24?site.level-Math.floor(Math.max(0,circle-12)*1.55):0;
  if(!arterial&&!loop&&rim<=5)return null;
  const road=along<=ROUTE_END&&axis<=7||innerRoad;
  const shoulder=!road&&(loop||arterial&&along<=ROUTE_END);
  const roadTop=Math.min(site.level,site.deck+Math.floor((along-COAST_JOIN)/18));
  const bridge=arterial&&along<=ROUTE_END&&rim<roadTop;
  const top=bridge?roadTop:rim;
  // End the bridge rail cleanly before the turn and leave a broad flat island
  // face where players can drive off the main road onto both new build plots.
  const rail=bridge&&axis===10&&along>=453&&along<=523;
  const pier=bridge&&axis>=5&&axis<=6&&along%16<2;
  const marker=along>=539&&along<=541&&p>=12&&p<=13&&rim>=site.level;
  const plot=along>=558&&along<=588&&p>=16&&p<=29;
  const dash=road&&(axis===0&&along<=ROUTE_END&&(along&7)<4||
    axis>10&&((turn===0&&(p&7)<4)||(p===38&&(along&7)<4)));
  return {site,along,top,road,shoulder,bridge,rail,pier,marker,plot,dash};
}

export function getMetropolisCreativeTerrain(x,z) {
  const info=getTerrainInfo(x,z),apron=apronColumn(x,z);
  if(apron)info.metropolisApron=apron;
  return info;
}

export function getMetropolisCreativeBlock(x,y,z,info=getMetropolisCreativeTerrain(x,z),columnAt=getMetropolisCreativeTerrain) {
  const before=computeBlockWithInfo(x,y,z,info,columnAt);
  if(y===METRO_COASTAL_BED_Y||y===METRO_COASTAL_BED_Y-1){
    const track=metroCoastalStraightTrack(x,z);
    if(track){
      // Never fill a station or replace any stock asphalt. The road crossing
      // and the raised track sit at the same grade, with thin passable rails.
      if(y===METRO_COASTAL_BED_Y&&track==='rail'&&before===B.AIR)return B.BOOST_RAIL;
      if(y===METRO_COASTAL_BED_Y-1&&
        (before===B.AIR||before===B.RAIL||before===B.BOOST_RAIL||before===B.BRAKE_RAIL))return B.CONCRETE;
    }
  }
  const a=info.metropolisApron;
  // Preserve all original solid terrain and authored blocks, including the
  // sea bed beneath the bridges. Player edits are imposed above this layer.
  if(!a||before!==B.AIR&&before!==B.WATER)return before;
  const {site,top,road,shoulder,bridge,rail,pier,marker,plot,dash,along}=a;
  if(y===top+1&&rail)return along%16===0?site.accent:B.CONCRETE;
  if(marker&&y>top&&y<=top+4)return y===top+4?site.accent:site.trim;
  if(y>top)return before;
  if(y===top) {
    if(road)return dash?B.ROAD_YELLOW:B.ASPHALT;
    if(shoulder)return B.CONCRETE;
    if(top<=WATER_Y+1)return B.SAND;
    return plot?site.lawn:top===site.level?B.GRASS:site.trim;
  }
  if(bridge) {
    if(y>=top-2)return B.CONCRETE;
    return pier?B.STONE:before;
  }
  return y>=top-2?(top<=WATER_Y+1?B.SANDSTONE:B.DIRT):B.STONE;
}
