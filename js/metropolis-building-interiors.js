// Opt-in Downtown interiors. No global generator edits, save mutation, props
// scene, or custom chunk format: both collision and the worker use these cells.
import {B} from './world.js';
import {lotPlan} from './footprints.js';
import {getMetropolisCreativeTerrain,getMetropolisCreativeBlock} from './metropolis-creative-apron.js';

const TWIN_FEET=Object.freeze([21,26,32,38,44,50,56,62,68,74,80,86,92,98,103,109,115,121,127,133,139,145,151,157,163,169,175]);
const SMALL_FEET=Object.freeze([21,26,31,36]);
const BRIDGE_Y=108;
const RESERVE=Object.freeze({x:21,z:31,minX:20,maxX:22,minZ:30,maxZ:32,
  call:Object.freeze({x:21,z:28.5}),exit:Object.freeze({x:21,z:28.5,yaw:0}),thresholdZ:29});

function site(id,name,x,z,style,feet){
  const decks=[],steps=[];
  for(let i=0;i<feet.length;i++){
    const y=feet[i]-1;
    const last=i>0?i-1:null;
    decks[y]={index:i,previous:last};
    if(i>=feet.length-1)continue;
    for(let n=0;n<feet[i+1]-feet[i];n++)steps[feet[i]+n]={flight:i,z:i%2===0?5+n:10-n};
  }
  return Object.freeze({id,name,x,z,style,feet,roof:style===3?177:35,decks,steps,mask:lotPlan(style)});
}

const TWIN=site('twin-spires','Twin Spires',17,17,3,TWIN_FEET);
const MARKET=site('market-house','Market House',17,43,6,SMALL_FEET);
const WORKSHOP=site('workshop-house','Workshop House',43,17,6,SMALL_FEET);
export const METROPOLIS_INTERIOR_SITES=Object.freeze([TWIN,MARKET,WORKSHOP]);
export const METROPOLIS_TWIN_LIFT=Object.freeze({
  status:'reserved',shaft:RESERVE,initialFloor:'g',
  stops:Object.freeze(TWIN_FEET.map((y,index)=>Object.freeze({
    id:index===0?'g':y===BRIDGE_Y+1?'skybridge':String(index),
    label:index===0?'Ground':y===BRIDGE_Y+1?'Skybridge':index===TWIN_FEET.length-1?'Crown':String(index),
    y,call:RESERVE.call,exit:RESERVE.exit
  })))
});

export function metropolisInteriorSiteAt(x,z){
  if(x>=17&&x<35){
    if(z>=17&&z<35)return TWIN;
    if(z>=43&&z<61)return MARKET;
  }
  return x>=43&&x<61&&z>=17&&z<35?WORKSHOP:null;
}

export function getMetropolisInteriorTerrain(x,z,liftShaft=false){
  const info=getMetropolisCreativeTerrain(x,z);
  const s=metropolisInteriorSiteAt(x,z);
  if(s){
    const tx=x-s.x,tz=z-s.z;
    info.metropolisInterior={site:s,tx,tz,mask:s.mask[tx+tz*18],liftShaft:liftShaft===true&&s===TWIN};
  }
  return info;
}

function stairLane(s,x,z){
  if(z<5||z>10)return -1;
  if(s===TWIN){
    // Twin wings are only four usable voxels across. A flight against each
    // wall preserves a permanent two-wide corridor between the stairs.
    if(x===5||x===12)return 0;
    if(x===2||x===15)return 1;
  }else if(x>=2&&x<=5)return x<=3?0:1;
  return -1;
}

function hasStairOpening(s,index,lane,z){
  if(index===null||lane!==index%2)return false;
  const rise=s.feet[index+1]-s.feet[index];
  return index%2===0?z>=5&&z<5+rise:z<=10&&z>10-rise;
}

function deckMaterial(s,x,z,index) {
  // Keep all tile heights identical. Lighting and trim replace the slab
  // material, never become separate meshes or block an aisle.
  if(s===TWIN){
    if(x===4&&z===12)return index===0||index===15?B.NEON_CYAN:B.MARBLE_TRIM;
    if((z===4||z===11)&&(x===3||x===14)&&index%3===0)return B.SEA_LANTERN;
    return z===4||z===11?B.MARBLE_TRIM:B.CONCRETE;
  }
  return (x===7||x===11)&&(z===4||z===12)?B.SEA_LANTERN:B.CONCRETE;
}

function tinyFurnishing(s,x,y,z){
  if(s!==TWIN)return null;
  // One repeated tall-wing nook, well away from all treads, landing, and
  // future lift pads. Low block count and no generated emissive mesh props.
  const floor=s.decks[y-1]??s.decks[y-2];
  if(!floor||floor.index===0||floor.index===s.feet.length-1||floor.index%3!==0)return null;
  const bottom=s.feet[floor.index];
  if(x===3&&z===2)return floor.index%2===0?B.BOOKSHELF:(y===bottom?B.MARBLE_TRIM:null);
  return null;
}

function liftShaftVoxel(s,x,y,z,mask){
  if(mask!==1||y>=s.roof)return null;
  if(x>=3&&x<=4){
    if(z>=13&&z<=14)return B.AIR;
    if(z===15)return B.DARK_GLASS;
    if(z===12&&!s.decks[y])return s.decks[y-1]||s.decks[y-2]||s.decks[y-3]?B.AIR:B.STEEL;
  }
  return (x===2||x===5)&&(z===13||z===14)?B.DARK_GLASS:null;
}

function pilotVoxel(q,y){
  const {site:s,tx:x,tz:z,mask}=q;
  if(y<=20||y>s.roof)return null;
  const deck=s.decks[y],step=s.steps[y],lane=stairLane(s,x,z);
  if(s===TWIN){
    // The original bridge was sealed with solid core and glass end walls.
    // Keep its real floor, roof, and both outside façades completely intact.
    if(y>BRIDGE_Y&&y<BRIDGE_Y+5&&z>=7&&z<=10&&x>=6&&x<=11)return B.AIR;
    if(y===s.roof||mask!==1)return null;
    if(q.liftShaft){
      const shaft=liftShaftVoxel(s,x,y,z,mask);
      if(shaft!==null)return shaft;
    }
    if(step&&lane===step.flight%2&&z===step.z)return B.OAK_PLANK;
    if(deck)return hasStairOpening(s,deck.previous,lane,z)?B.AIR:deckMaterial(s,x,z,deck.index);
    return tinyFurnishing(s,x,y,z)??B.AIR;
  }
  if(mask!==1)return null;
  // Replace only the broken stock well; refill its excess slot on each
  // deck, then cut headroom only where the new two-wide flights actually run.
  if(x>=2&&x<=5&&z>=3&&z<=14){
    if(step&&lane===step.flight%2&&z===step.z)return B.OAK_PLANK;
    if(deck)return hasStairOpening(s,deck.previous,lane,z)?B.AIR:deckMaterial(s,x,z,deck.index);
    return B.AIR;
  }
  if(deck&&y!==s.roof&&(x===7||x===11)&&(z===4||z===12))return B.SEA_LANTERN;
  const shelf=(s===MARKET&&x===10&&(z===3||z===4)||s===WORKSHOP&&x===11&&(z===4||z===5));
  if(shelf&&y<35){
    const offset=(y-20)%5;
    if(s===MARKET&&offset>=1&&offset<=2)return B.BOOKSHELF;
    if(s===WORKSHOP&&offset===1)return B.STEEL;
  }
  return null;
}

export function getMetropolisInteriorBlock(x,y,z,info=getMetropolisInteriorTerrain(x,z),columnAt=getMetropolisInteriorTerrain){
  const q=info.metropolisInterior;
  const voxel=q?pilotVoxel(q,y):null;
  return voxel===null?getMetropolisCreativeBlock(x,y,z,info,columnAt):voxel;
}
