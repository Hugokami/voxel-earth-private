// Authored harbor landmark, opt-in Quick Metropolis only. Existing city, rails,
// stilt village, and all persisted worlds keep their original terrain.
import {B} from './world.js';

const freeze=Object.freeze;
export const LIGHTWORKS_SITE=freeze({
  id:'meridian-lightworks',name:'MERIDIAN LIGHTWORKS',x:110.5,z:28.5,
  minX:102,maxX:130,minZ:30,maxZ:55,
  approach:freeze([[85.5,21,19.5],[94.5,18,19.5],[100.5,18,19.5],[100.5,18,27.5],[110.5,18,28.5]]),
  entry:freeze({x:110.5,y:18,z:30.5,yaw:Math.PI}),
  switch:freeze({x:114.5,y:19.2,z:35.15}),
  turbine:freeze({x:116.5,y:18,z:42.5,yaw:0}),
  floors:freeze([18,25,33]),
  freight:freeze({minX:124,maxX:127,minZ:44,maxZ:47,thresholdZ:43,
    center:freeze({x:125.5,z:45.5}),access:freeze({x:125.5,z:42.5,yaw:Math.PI})})
});

const isHouse=(x,z)=>x>=102&&x<=130&&z>=30&&z<=55;
const court=(x,z)=>x>=99&&x<=130&&z>=25&&z<=29;
const pier=(x,z)=>x>=97&&x<=101&&z>=18&&z<=21;
const walk=(x,z)=>x>=98&&x<=102&&z>=22&&z<=24;
export function lightworksColumn(x,z,freightReady=false){
  if(x>=87&&x<=88&&z>=19&&z<=20)return 4;
  if(x<97||x>130||z<18||z>55)return null;
  if(isHouse(x,z))return freightReady?2:1;
  return court(x,z)||pier(x,z)||walk(x,z)?3:null;
}

// The ordinary room fitter must not improvise immersive bays in the two
// circulation lanes or slam a synthetic door across the intended open entry.
export function lightworksClearBay({x,y,z}){
  return y>=18&&y<=32&&isHouse(x,z);
}

export function lightworksOpenPortal({x,y,z,ax,width}){
  return ax===1&&y===18&&z===30.5&&x===110.5&&width===5;
}

const groundStep=(x,z)=>x>=104&&x<=106&&z>=34&&z<=40?18+z-34:null;
const roofStep=(x,z)=>x>=119&&x<=121&&z>=44&&z<=51?25+51-z:null;
const catwalk=(x,z)=>x<=109||x>=122||z<=33||z>=51;
const roofWell=(x,z)=>x>=119&&x<=121&&z>=45&&z<=51;
const steel=B.STEEL,light=B.GLOWSTONE;
function porch(x,y,z){
  if(y<17){
    if(y>=11&&(x===100||x===129)&&z%5===0)return steel;
    return null;
  }
  if(y===17)return (x===99||x===130||z===18)?steel:B.SIDEWALK;
  if(y===18){
    const rail=(pier(x,z)&&(z===18||z===21&&x===97))||
      (walk(x,z)&&(x===98||x===102))||
      (court(x,z)&&(x===130||z===25&&x>=104));
    if(rail)return B.IRON_BARS;
    if(z===29&&(x===106||x===114))return light;
  }
  return y<=21?B.AIR:null;
}
function wallFinish(x,y,z){
  if(y===18||y===24||y===29||y===30||y===31)return steel;
  const xFace=x===102||x===130;
  const corner=xFace&&(z===30||z===55);
  if(corner||(xFace?(z===33||z===41||z===47||z===53):(x===106||x===114||x===122||x===127)))return steel;
  const daylight=(xFace?(z>=34&&z<=37||z>=49&&z<=52):(x>=106&&x<=111||x>=118&&x<=121));
  if(daylight&&(y===22||y===23||xFace&&(y===27||y===28)))return B.GLASS;
  if(y===19&&(z===30||z===55)&&(x===105||x===113))return light;
  return y===20||y===25?B.CONCRETE:B.LIMESTONE;
}
function freight(x,y,z,open){
  const s=LIGHTWORKS_SITE.freight;
  if(x<s.minX-1||x>s.maxX||z<s.thresholdZ||z>s.maxZ||y<18||y>36)return null;
  const shell=x===s.minX-1||x===s.maxX||z===s.maxZ;
  if(y===36)return steel;
  if(shell||z===s.thresholdZ){
    const opening=z===s.thresholdZ&&x>=124&&x<=126&&LIGHTWORKS_SITE.floors.some(feet=>y>=feet&&y<feet+3);
    return open&&opening?B.AIR:steel;
  }
  if(open)return B.AIR; // Car/doors supply collision only once the lift is ready.
  return y===24||y===32?steel:B.AIR;
}

// Return null to preserve the stock voxel. No terrain outside the surveyed
// footprint or below unaffected foundations is touched.
export function lightworksBlock(x,y,z,tag){
  if(!tag)return null;
  if(tag===4)return y===18||x===87&&y===19?B.OAK_PLANK:null;
  if(tag===3)return porch(x,y,z);
  if(y<17){
    const pierLine=x===103||x===129;
    return y>=10&&pierLine&&(z===32||z===44||z===53)?steel:null;
  }
  if(y===17){
    if(z===31&&x>=108&&x<=112||x===110&&z<=36)return B.SIDEWALK;
    return x===102||x===130||z===30||z===55?steel:B.CONCRETE;
  }
  const shaft=freight(x,y,z,tag===2);
  if(shaft!==null)return shaft;
  const exterior=x===102||x===130||z===30||z===55;
  if(y<=31&&exterior){
    const door=z===30&&x>=108&&x<=112;
    if(door&&y<=21)return B.AIR;
    if(door&&(y===22||y===23))return steel;
    return wallFinish(x,y,z);
  }
  if(y>32){
    if(y===33&&(exterior||roofWell(x+1,z)||roofWell(x-1,z)||z===52&&x>=119&&x<=121)
       &&!roofWell(x,z))return B.IRON_BARS;
    if(y===33&&(z===34||z===50)&&x>=108&&x<=115)return steel;
    if(y<=35&&x>=104&&x<=107&&z>=48&&z<=52)return y===35?B.COPPER:steel;
    return y<=39?B.AIR:null;
  }
  const step=groundStep(x,z),upper=roofStep(x,z);
  if(step!==null&&y<=step)return y===step?B.SIDEWALK:steel;
  if(upper!==null&&y>=24&&y<=upper)return y===upper?B.SIDEWALK:steel;
  if(y===32)return roofWell(x,z)?B.AIR:steel;
  if(y===24&&catwalk(x,z)&&(step===null||step>=24))return steel;
  if(y===25){
    // Inner rail has space at the stair joins and at the three freight approaches.
    if(x===109&&(z>=35&&z<=49)||x===122&&(z>=35&&z<=47)&&z!==42&&z!==43||
        z===34&&(x>=110&&x<=121)||z===51&&(x>=110&&x<=118))return B.IRON_BARS;
  }
  if(y===21&&(z===33||z===51)&&(x===107||x===126))return light;
  if(y===28&&(z===33||z===51)&&(x===107||x===126))return light;
  return B.AIR;
}

// Keep authored industrial panels flat/greedy instead of stamping the stock
// detailed building relief into every horizontal and vertical row. Cache the
// site mask once per chunk; material IDs, pane geometry and physics stay exact.
export function lightworksFaceStyle(cx,cz,lodCoarse=false){
  if(lodCoarse||!(cx===5&&cz===1||cx>=6&&cx<=8&&cz>=1&&cz<=3))return null;
  const x0=cx*16,z0=cz*16,tag=new Uint8Array(256);
  for(let z=0;z<16;z++)for(let x=0;x<16;x++)tag[x+16*z]=lightworksColumn(x0+x,z0+z)??0;
  const authored=(x,y,z)=>tag[x+16*z]&&y>=10&&y<=36
    ?lightworksBlock(x0+x,y,z0+z,tag[x+16*z]):null;
  const plain=(x,y,z)=>{const value=authored(x,y,z);return value!==null&&value!==B.AIR;};
  plain.compactRail=(x,y,z)=>authored(x,y,z)===B.IRON_BARS;
  return plain;
}
