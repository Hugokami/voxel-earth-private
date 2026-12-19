import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {createArenaPickupArt} from './js/car-arena-pickup-art.js';

const pads=[
  {id:'repair-ne',kind:'repair',x:46,z:-58},
  {id:'repair-sw',kind:'repair',x:-46,z:58},
  {id:'guard-ne',kind:'guard',x:24,z:-30},
  {id:'guard-sw',kind:'guard',x:-24,z:30},
  {id:'charge-e',kind:'charge',x:40,z:0},
  {id:'charge-w',kind:'charge',x:-40,z:0},
].map(p=>({...p,active:true,remaining:0}));
const driveY=24;
const make=()=>createArenaPickupArt({pads,driveY});
const power=art=>art.group.children[1];
const color=mesh=>mesh.geometry.getAttribute('color');
const aim=new T.Raycaster(),origin=new T.Vector3(),direction=new T.Vector3();
function hit(mesh,x,y,z,dx,dy,dz){
  aim.set(origin.set(x,y,z),direction.set(dx,dy,dz));
  return aim.intersectObject(mesh)[0];
}

test('all six real pad coordinates are visible in two small opaque no-shadow batches',()=>{
  const art=make(); art.group.updateMatrixWorld(true);
  const [tile,fx]=art.group.children;
  assert.equal(art.group.children.length,2);
  for(const m of [tile,fx]){
    assert.equal(m.material.transparent,false);
    assert.equal(m.castShadow,false);
    assert.equal(m.geometry.groups.length,0);
  }
  assert.ok(tile.geometry.attributes.position.count+fx.geometry.attributes.position.count<2500);
  for(const p of pads){
    const h=hit(tile,p.x,driveY+2,p.z,0,-1,0);
    assert.ok(Math.abs(h.point.y-driveY-.024)<.00001,p.id);
    assert.ok(hit(tile,p.x+.10,driveY+2,p.z+1.15,0,-1,0),p.id+' rim');
    assert.ok(!hit(tile,p.x+1.24,driveY+2,p.z,0,-1,0),p.id+' tile bounds');
    assert.ok(hit(fx,p.x,driveY+1.1,p.z+3,0,0,-1),p.id+' front');
    assert.ok(hit(fx,p.x+3,driveY+1.1,p.z,-1,0,0),p.id+' side');
  }
  art.dispose();
});

test('repair, guard, and charge have visibly different outlines on an actual approach ray',()=>{
  const art=make();art.group.updateMatrixWorld(true);
  const markers=power(art);
  function silhouette(p,side){
    const grid=[];
    for(let i=0;i<16;i++)for(let j=0;j<16;j++){
      const t=-.61+i*.08,y=driveY+.31+j*.078;
      grid.push(Boolean(side?hit(markers,p.x+2.5,y,p.z+t,-1,0,0):hit(markers,p.x+t,y,p.z+2.5,0,0,-1)));
    }
    return grid;
  }
  for(const side of [true,false]){
    const silhouettes=[0,2,4].map(i=>silhouette(pads[i],side));
    for(let i=0;i<silhouettes.length;i++)for(let j=0;j<i;j++){
      assert.ok(silhouettes[i].reduce((sum,bit,n)=>sum+Number(bit!==silhouettes[j][n]),0)>20);
    }
  }
  art.dispose();
});

test('availability alone updates one color range while cooldown retains the same visible geometry',()=>{
  const art=make(),markers=power(art),tints=color(markers);
  const initialVersion=tints.version,positions=markers.geometry.getAttribute('position');
  const initial=Array.from(tints.array),snapshot=pads.map(p=>p.id==='guard-sw'?{...p,active:false,remaining:10}:p);
  art.sync(pads);
  assert.equal(tints.version,initialVersion);
  art.sync(snapshot);
  assert.equal(tints.version,initialVersion+1);
  assert.equal(tints.updateRanges.length,1);
  const {start,count}=tints.updateRanges[0];
  const off=Array.from(tints.array);
  assert.deepEqual(off.slice(0,start),initial.slice(0,start));
  assert.deepEqual(off.slice(start+count),initial.slice(start+count));
  assert.notDeepEqual(off.slice(start,start+count),initial.slice(start,start+count));
  assert.equal(positions,markers.geometry.getAttribute('position'));
  assert.equal(markers.visible,true);
  art.sync(snapshot.map(p=>({...p,remaining:5})));
  assert.equal(tints.version,initialVersion+1);
  art.sync(pads);
  assert.deepEqual(Array.from(tints.array),initial);
  art.dispose();
});

test('pickup art disposes owned scene resources once and ignores unsupported data',()=>{
  const art=createArenaPickupArt({pads:[pads[0],pads[0],{...pads[1],kind:'unknown'},null]});
  const world=new T.Group();
  world.add(art.group);
  let disposals=0;
  for(const mesh of art.group.children)for(const r of [mesh.geometry,mesh.material]){
    r.addEventListener('dispose',()=>{disposals++;});
  }
  assert.equal(art.group.children[0].geometry.attributes.position.count,72);
  art.dispose();art.dispose();art.sync(pads);
  assert.equal(world.children.length,0);
  assert.equal(disposals,4);
});
