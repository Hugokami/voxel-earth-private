import {B,hash2} from './world.js';

// Each destination owns a separate coordinate range so its edits, gardens,
// graves and chest claims can share the world's existing revision transaction.
export const realms=[
  {id:'ember',name:'Ember Depths',site:'cache',landmark:'Cinder Foundry',material:'starstone',color:0xf96f32,base:B.NETHERRACK,trim:B.BRICK,glow:B.GLOWSTONE,tip:'The dark paths are cool. Jump from magma to ride a thermal.'},
  {id:'aether',name:'Aether Isles',site:'ruins',landmark:'Cloud Harp',material:'aether',color:0x87dfff,base:B.LIMESTONE,trim:B.PRISMARINE,glow:B.SEA_LANTERN,tip:'Hold jump while falling to glide between islands.'},
  {id:'hollow',name:'Twilight Hollow',site:'watch',landmark:'Lantern Tree',material:'spore',color:0xc689fa,base:B.GRASS,trim:B.OAK_LOG,glow:B.PINK,tip:'Spring from the green pads to clear the giant roots.'},
  {id:'ocean',name:'Abyssal Ocean',site:'relay',landmark:'Pearl Choir',material:'pearl',color:0x149bac,base:B.PRISMARINE,trim:B.CORAL,glow:B.SEA_LANTERN,tip:'Follow the glowing seabed. Swim upward to surface. Air lasts four times longer.'},
  {id:'void',name:'Void Expanse',landmark:'Eclipse Ring',material:'voidstone',color:0x7659ba,base:B.DARK_GLASS,trim:B.STEEL,glow:B.NEON_PINK,tip:'Gravity is weaker. Take long jumps between the steel causeways.'}
];
export const realmById=id=>realms.find(r=>r.id===id);
export function destination(id,seed){
  const spec=realmById(id);
  if(!spec)return null;
  const i=realms.indexOf(spec),x=24576+i*3072,z=2048+Math.floor(hash2(seed,i+8)*12)*16;
  const y=[26,43,26,19,37][i],side=hash2(seed,81+i)<.5?-1:1;
  return {...spec,x,y,z,entry:[x+.5,y+1.02,z+.5],side};
}
export function unlocked(p,r){
  return r.site?p.completed.includes(r.site):realms.slice(0,4).every(a=>p.attuned.includes(a.id));
}
export function restoreJourney(raw){
  const ids=list=>Array.from(new Set(Array.isArray(list)?list.filter(realmById):[]));
  const a=raw?.anchor;
  const anchor=Array.isArray(a)&&a.length===5&&a.every(Number.isFinite)&&a[1]>=1&&a[1]<320?[...a]:null;
  return {realm:anchor&&realmById(raw?.realm)?raw.realm:null,anchor,realms:ids(raw?.realms),attuned:ids(raw?.attuned),guardians:ids(raw?.guardians),finale:raw?.finale===true};
}
export function regionTerrain(r,x,z){
  const a=x-r.x,b=z-r.z,d=Math.hypot(a,b),end=Math.hypot(a,b+72);
  const path=Math.abs(a-7*r.side*Math.sin(b*Math.PI/36));
  const wave=Math.cos(a*.24)+Math.sin(b*.18);
  let h=r.y+Math.floor(wave*2),island=false;
  const lane=path<=3&&b<=0&&b>=-72;
  if(r.id==='ember')h=lane?r.y:r.y+Math.floor(wave*3);
  if(r.id==='hollow')h=lane?r.y:r.y+Math.floor(wave);
  if(r.id==='ocean')h=8+Math.floor(wave);
  if(r.id==='aether'||r.id==='void'){
    const u=a-Math.round(a/20)*20,v=b-Math.round(b/20)*20;
    island=true;
    const span=r.id==='aether'?12:9;
    h=Math.hypot(u,v)<6? r.y+Math.round(wave*2):0;
    if(lane)h=Math.abs(b%span)<=span-4?r.y:0;
  }
  if(d<=8||end<=9)h=r.y;
  if(r.id==='ocean'&&Math.min(d,end)<16)h=Math.max(h,r.y-Math.max(0,Math.floor(Math.min(d,end)-8)));
  return {r,a,b,h,d,end,island,lane,biome:r.name.toUpperCase(),inCity:false};
}
export function regionBlock(y,t){
  const {r,a,b,h,d,end,island,lane}=t;
  const l=y-r.y,z=b+72,x=Math.abs(a);
  if(y===0)return B.STONE;
  if(d<=8){
    if(b===4&&((l>=1&&l<=6&&x===3)||(l===7&&x<=3)))return l===4||x===0?r.glow:r.trim;
    if(y===h&&Math.floor(d)===6)return r.glow;
  }
  if(end<=9){
    if(y===h&&(Math.floor(end)===7||x===0&&z>0))return r.glow;
    if(l>0){
      if(r.id==='ember'){
        if(x===5&&Math.abs(z)===4&&l<=14)return l%4?r.trim:r.glow;
        if(l>=9&&l<=11&&Math.max(x,Math.abs(z))===5)return l===10?r.glow:B.STEEL;
      }else if(r.id==='aether'){
        if(z===-3&&x<=7&&l<=15-x&&l>=14-x)return r.trim;
        if(z===-3&&x%2===0&&l<=15-x)return l%4?B.GLASS:r.glow;
      }else if(r.id==='hollow'){
        const crown=Math.hypot(x,z+3);
        if(crown<2&&l<=13)return B.OAK_LOG;
        if(crown+Math.abs(l-12)*1.6<8)return (x+z+l)%5?B.OAK_LEAVES:r.glow;
        if(l>5&&l<11&&crown<7&&x%3===0&&z%3===0)return l===6?B.GLOWSTONE:B.OAK_LEAVES;
      }else if(r.id==='ocean'){
        if(z===-3&&x%2===0&&x<=6&&l<=x+5)return l===x+5?r.glow:r.trim;
        if(Math.floor(Math.hypot(x,z,l-8))===3)return B.GLASS;
      }else if(Math.abs(z+3)<=1){
        const ring=Math.floor(Math.hypot(x,l-8));
        if(ring===7||ring===8)return ring===7?r.glow:r.trim;
      }
      if(x===0&&z===0&&l<=2)return l===1?r.trim:B.GLOWSTONE;
    }
  }
  if(!h||island&&y<h-5)return B.AIR;
  if(y<h)return y===h-1?r.trim:B.STONE;
  if(y===h){
    if(d<=8||end<=9)return r.base;
    if(r.id==='ember'&&(lane?b%13===0:(a+2*b)%7===0))return B.MAGMA;
    if(r.id==='hollow'&&lane&&b%14===0)return B.SLIME;
    if(lane)return b%6===0?r.glow:r.trim;
    return r.base;
  }
  if(d>9&&end>10&&!lane){
    const k=hash2(r.x+a,r.z+b);
    if(k>.979&&y-h<=3+Math.floor(k*571)%9)return y-h===3?r.glow:r.trim;
    if(r.id==='hollow'&&k<.04&&y-h<=3)return y-h===3?B.PINK:B.OAK_LOG;
  }
  if(r.id==='ocean'&&y<=16){
    if(lane&&h===15&&Math.min(d,end)<13)return B.LADDER;
    return B.WATER;
  }
  return B.AIR;
}
