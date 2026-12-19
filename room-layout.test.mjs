import test from 'node:test';
import assert from 'node:assert/strict';
import {B,getTerrainInfo,computeBlockWithInfo} from './js/world.js';
import {roomTile} from './js/room-layout.js';

test('interiors require headroom, floor support and a ceiling',()=>{
  const read=(x,y,z)=>y===0&&x!==3?B.CONCRETE:y===5&&x!==4?B.STEEL:z===0&&x!==5?B.BRICK:0;
  const cells=roomTile(0,1,0,read,null);
  assert.ok(cells.every(c=>c.x!==3&&c.x!==4));
  assert.ok(cells.find(c=>c.x===5&&c.z===1).walls.length===0);
  assert.ok(cells.find(c=>c.x===2&&c.z===1).walls[0].clear);
});
test('generated Metropolis has usable furnished bays',()=>{
  const read=(x,y,z)=>computeBlockWithInfo(x,y,z,getTerrainInfo(x,z));
  let total=0;
  for(let x=-80;x<80;x+=8)for(let z=-80;z<80;z+=8)
    total+=roomTile(x,21,z,read,null).filter(c=>c.walls.some(w=>w.clear)).length;
  assert.ok(total>0,'no furnished city rooms');
});

import * as T from 'three';
import {interiorPhysics} from './js/interior-physics.js';
import {doorway} from './js/room-layout.js';
test('walkable openings require jambs, continuous floor and overhead support',()=>{
 const read=(x,y,z)=>y===0||y===4||z===0&&(x<0||x>=3)?B.CONCRETE:0;
 assert.equal(doorway(0,1,0,1,0,read).width,3);
 assert.equal(doorway(0,1,0,1,0,(x,y,z)=>y===0&&x===1?0:read(x,y,z)),null);
 assert.equal(doorway(0,1,0,1,0,(x,y,z)=>y===4?0:read(x,y,z)),null);
});
for(const ax of [0,1])test('door axis '+ax+' prevents shooting through, opens and protects occupants',()=>{
 const p=interiorPhysics(new T.Scene()),d={x:0,y:5,z:0,ax,az:1-ax,width:3,h:4,id:'D'};
 const eye=new T.Vector3(2*d.az,6,2*d.ax),dir=new T.Vector3(-d.az,0,-d.ax);
 const pos={x:eye.x,y:5,z:eye.z};
 p.rebuild([d]);assert.equal(p.tick(pos,true,.1),'Open door');
 assert.ok(p.blocked(0,5,0,.28,1.72));
 assert.ok(p.trace(eye,dir,3).dist<2);
 assert.equal(p.trace(eye,dir,1),null);
 p.toggle(pos);p.tick(pos,true,.5);
 assert.equal(p.trace(eye,dir,3),null);
 assert.equal(p.blocked(0,5,0,.28,1.72),false);
 assert.equal(typeof p.toggle({x:0,y:5,z:0}),'string');
 p.toggle(pos);p.tick(pos,true,.2,[{alive:true,pos:{x:0,y:5,z:0}}]);
 assert.equal(p.blocked(0,5,0,.28,1.72),false);
 p.toggle(pos);p.tick(pos,true,.5);
 assert.equal(p.blocked(0,5,0,.28,1.72),true);
});
test('furniture supports landing, allows shots over it and clears on reset',()=>{
 const p=interiorPhysics(new T.Scene());
 p.tick({x:0,y:0,z:0},true,.1);
 p.add(0,5,0,1,.83,.5);
 assert.equal(p.support(0,6,0,-.2),5.83);
 assert.equal(p.support(1,6,0,-.2),null);
 assert.equal(p.trace(new T.Vector3(0,6,1),new T.Vector3(0,0,-1),2),null);
 assert.ok(p.blocked(0,5,0,.28,1.7));
 p.reset();assert.equal(p.blocked(0,5,0,.28,1.7),false);
});

test('industrial door styling stays in its instance budget at maximum nearby doors',()=>{
 const scene=new T.Scene(),physics=interiorPhysics(scene);
 const doors=Array.from({length:30},(_,i)=>({x:i*8,y:5,z:0,ax:1,az:0,width:3,h:7,id:'industrial'+i}));
 physics.rebuild(doors);
 physics.tick({x:0,y:5,z:2},true,.1);
 const mesh=scene.getObjectByName('Sliding entry doors');
 assert.ok(mesh.count>30 && mesh.count<=mesh.instanceMatrix.count);
 assert.equal(physics.blocked(0,5,0,.28,1.72),true);
 physics.toggle({x:0,y:5,z:2});physics.tick({x:0,y:5,z:2},true,.5);
 assert.equal(physics.blocked(0,5,0,.28,1.72),false);
});
