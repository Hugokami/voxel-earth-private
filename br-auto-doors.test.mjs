import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {interiorPhysics} from './js/interior-physics.js';
import {furnish} from './js/room-details.js';
import {compounds,reshapeCompounds} from './js/footprints.js';
import {doorway} from './js/room-layout.js';
import {BR_MAPS} from './js/custom-maps.js';
import {B} from './js/world.js';

const lead={x:0,y:5,z:0,ax:1,az:0,width:3,h:4,id:'ordinary',autoOpen:true};
const near={x:0,y:5,z:1.5},away={x:0,y:5,z:2.7};
const panel=physics=>physics.blocked(0,5,0,.28,1.72);
function fixture(door=lead){
  let occluded=false;
  const views=[];
  const p=interiorPhysics(new T.Scene(),(origin,dir,limit)=>{
    views.push({x:origin.x,y:origin.y,z:origin.z,sign:Math.sign(dir.z),limit});
    return occluded;
  });
  p.rebuild([door]);
  return {p,views,wall(v){occluded=v;}};
}
function tick(p,where,automatic=true,dt=.1){
  return p.tick(where,true,dt,[],automatic);
}
function settle(p,where,automatic=true){
  let label;
  for(let i=0;i<12;i++)label=tick(p,where,automatic,.04);
  return label;
}

for(const axis of [0,1])for(const side of [-1,1]){
  test('clear doorway opens once from either walkable side: axis '+axis+', side '+side,()=>{
    const d={...lead,ax:axis,az:1-axis};
    const {p,views}=fixture(d);
    const pos={x:d.az*side*1.5,y:5,z:d.ax*side*1.5};
    assert.equal(tick(p,{...pos,y:7}), '');
    assert.equal(tick(p,pos),'Close door');
    assert.ok(panel(p),'must still use the normal sliding animation');
    assert.equal(settle(p,pos),'Close door');
    assert.equal(panel(p),false);
    assert.equal(views.length,1,'no duplicate auto-open or visibility calls while held');
    assert.ok(views[0].limit<1.5,'same-side ray must not hit its own panels');
  });
}

test('manual close is respected during a continuous visit, even when room data rebuilds',()=>{
  const {p,views}=fixture();
  assert.equal(settle(p,near),'Close door');
  assert.equal(p.toggle({x:0,y:5,z:0}),'Move clear of the doorway');
  assert.equal(p.toggle(near),true);
  p.rebuild([{...lead}]); // New list instance, same authoritative door state.
  assert.equal(settle(p,near),'Open door');
  assert.ok(panel(p));
  assert.equal(views.length,1);
  assert.equal(tick(p,{x:0,y:5,z:2}),'Open door');
  assert.equal(tick(p,near),'Open door','does not chatter around entry radius');
  assert.equal(tick(p,away),'');
  assert.equal(tick(p,near),'Close door');
  assert.equal(views.length,2);
  assert.equal(settle(p,near),'Close door');
});

test('standard BR approach uses a short, throttled ray and excludes blocked or misaligned sides',()=>{
  const {p,views,wall}=fixture();
  wall(true);
  assert.equal(tick(p,near),'Open door');
  for(let i=0;i<4;i++)assert.equal(tick(p,near,true,.012),'Open door');
  assert.equal(views.length,1);
  assert.equal(tick(p,near,true,.04),'Open door');
  assert.equal(views.length,2);
  wall(false);
  assert.equal(tick(p,{x:1.56,y:5,z:.9}),'Open door','do not open from the other side of the jamb');
  assert.equal(tick(p,{x:0,y:5.92,z:1.2}),'Open door','do not open across a different level');
  assert.equal(views.length,2);
  p.add(0,5,.95,.65,1.3,.3);
  assert.equal(tick(p,near),'Open door','furniture blocks access like voxel walls');
  p.clear();
  assert.equal(tick(p,near),'Close door');
});

test('disabled, locked, scripted and unclassified doors are not automatic; manual remains unchanged',()=>{
  for(const flags of [{autoOpen:false},{locked:true},{scripted:true}]){
    const {p,views}=fixture({...lead,...flags});
    assert.equal(settle(p,near),'Open door');
    assert.equal(views.length,0);
  }
  const {p,views}=fixture();
  assert.equal(settle(p,near,false),'Open door');
  assert.ok(panel(p));assert.equal(views.length,0);
  assert.equal(p.toggle(near),true);
  assert.equal(settle(p,near,false),'Close door');
  assert.ok(!panel(p));
});

test('real Oldvale depot refresh discovers the ordinary doorway and opens it from the paved approach',()=>{
  const map=BR_MAPS.find(m=>m.id==='oldvale');
  const data=gunzipSync(readFileSync(new URL(map.packUrl,import.meta.url))),chunks=new Map();
  const x0=data.readInt32LE(4),z0=data.readInt32LE(8),w=data.readUInt32LE(12),h=data.readUInt32LE(16);
  let from=24;
  for(let z=0;z<h;z++)for(let x=0;x<w;x++){
    const height=data.readUInt16LE(from);from+=2;
    chunks.set((x+x0)+','+(z+z0),{height,data:data.subarray(from,from+height*256)});
    from+=height*256;
  }
  reshapeCompounds(chunks,map,B);
  const read=(x,y,z)=>chunks.get((x>>4)+','+(z>>4))?.data[(x&15)+(z&15)*16+y*256]??0;
  let worldRays=0;
  const rooms=furnish(new T.Scene(),read,(origin,dir,dist)=>{
    worldRays++;
    for(let t=0;t<=dist;t+=.08){
      const id=read(Math.floor(origin.x+dir.x*t),Math.floor(origin.y+dir.y*t),Math.floor(origin.z+dir.z*t));
      if(id&&id!==B.WATER&&id!==B.OAK_LEAVES&&id!==B.SPRUCE_LEAVES)return true;
    }
    return false;
  });
  const {cx,cz,hz,floor}=compounds(map)[0];
  const d=doorway(cx-2,floor+1,cz+hz,1,0,read);
  assert.ok(d?.autoOpen&&d.width===5);
  const outside={x:d.x,y:d.y,z:d.z+2.7},pos={...outside,z:d.z+1.35};
  for(const p of [outside,pos,{...pos,z:d.z-1.35}]){
    const x=Math.floor(p.x),z=Math.floor(p.z);
    assert.ok(read(x,d.y-1,z)&&!read(x,d.y,z)&&!read(x,d.y+1,z));
  }
  for(let i=0;i<6;i++)rooms.update(outside,map,true,.06);
  assert.equal(tick(rooms.physics,outside),'');
  assert.ok(rooms.physics.blocked(d.x,d.y,d.z,.27,1.72));
  assert.equal(tick(rooms.physics,pos),'Close door');
  assert.equal(settle(rooms.physics,pos),'Close door');
  assert.equal(worldRays,1);
  assert.equal(rooms.physics.blocked(d.x,d.y,d.z,.27,1.72),false);
});
