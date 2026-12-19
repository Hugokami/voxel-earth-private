import assert from 'node:assert/strict';
import test from 'node:test';
import {B,CHUNK} from './js/world.js';
import {buildChunkGeometry} from './js/mesher.js';
import {MERIDIAN_HOUSE_KITS as kits,meridianHouseVoxel,orientMeridianHouse,auditMeridianHouseLot} from './js/meridian-house-kit.js';

const nonSolid=new Set([B.AIR,B.WATER,B.TORCH,B.OAK_LEAVES,B.SPRUCE_LEAVES]);
function reachable(plan,start){
  const {x:ox,z:oz,width,depth,y:ground}=plan;
  const get=(x,y,z)=>{
    const voxel=plan.voxel(x,y,z);
    return voxel===null?(y===ground?B.STONE:B.AIR):voxel;
  };
  const clear=(x,y,z)=>nonSolid.has(get(x,y,z));
  const standing=(x,y,z)=>!clear(x,y-1,z)&&clear(x,y,z)&&clear(x,y+1,z);
  assert.ok(standing(...start));
  const positions=[start],seen=new Set([start.join(',')]);
  for(let i=0;i<positions.length;i++){
    const [x,y,z]=positions[i];
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])for(const dy of [0,1,-1]){
      const a=x+dx,b=y+dy,c=z+dz,key=[a,b,c].join(',');
      if(a<ox-1||a>ox+width||c<oz-1||c>oz+depth||b<ground+1||b>ground+19)continue;
      if(dy===1&&!clear(x,y+2,z)||dy===-1&&!clear(a,b+2,c))continue;
      if(!seen.has(key)&&standing(a,b,c)){seen.add(key);positions.push([a,b,c]);}
    }
  }
  return seen;
}

test('all four unplaced homes connect each true two-wide entry to every storey in every rotation',()=>{
  assert.equal(kits.length,4);
  assert.deepEqual(kits.map(k=>k.stories),[2,2,3,3]);
  for(const kit of kits)for(let turns=0;turns<4;turns++){
    const plan=orientMeridianHouse(kit,40,22,-60,turns);
    for(const port of plan.openings){
      assert.equal(port.cells.length,2);
      assert.equal(port.clearHeight,3);
      for(const [x,y,z] of port.cells){
        for(let dy=0;dy<port.clearHeight;dy++)assert.equal(plan.voxel(x,y+dy,z),B.AIR);
        const room=reachable(plan,[x+port.dx,y,z+port.dz]);
        for(const foot of kit.feet){
          const target=plan.toWorld(Math.floor(kit.width/2),foot,3);
          assert.ok(room.has(target.join(',')),[kit.id,turns,port.dx,port.dz,foot]);
        }
      }
    }
    for(const stair of kit.stairs)for(let i=0;i<stair.to-stair.from;i++)for(let width=0;width<2;width++){
      const p=[stair.laneX+width,stair.from+i,stair.z0+stair.dz*i];
      assert.equal(meridianHouseVoxel(kit,...p),B.COBBLE);
      assert.equal(meridianHouseVoxel(kit,p[0],p[1]+1,p[2]),B.AIR);
      assert.equal(meridianHouseVoxel(kit,p[0],p[1]+2,p[2]),B.AIR);
    }
  }
});

test('each kit has actual distinct roof/shell geometry, and the courtyard remains open to the sky',()=>{
  const signatures=new Set();
  for(const k of kits){
    const a=[];
    for(let x=0;x<k.width;x++)for(let z=0;z<k.depth;z++){
      let y=20;
      while(y&&nonSolid.has(meridianHouseVoxel(k,x,y,z)??B.AIR))y--;
      a.push(y);
    }
    assert.ok(new Set(a).size>1,k.id+' has a shape, not a single uniform roof plane');
    signatures.add(k.width+'×'+k.depth+':'+a.join(','));
    assert.equal(meridianHouseVoxel(k,-1,0,0),null);
    assert.equal(meridianHouseVoxel(k,k.width,4,0),null);
  }
  assert.equal(signatures.size,4);
  const courtyard=kits.find(k=>k.id==='courtyard');
  assert.equal(meridianHouseVoxel(courtyard,7,0,7),B.GRASS);
  for(let y=1;y<13;y++)assert.equal(meridianHouseVoxel(courtyard,7,y,7)??B.AIR,B.AIR);
  assert.equal(meridianHouseVoxel(courtyard,5,6,7),B.COBBLE);
});

test('every room has real furniture and the Shop recess is a display, not a secondary break in the street wall',()=>{
  for(const k of kits){
    const counts=Array(k.stories).fill(0);
    for(const [x,z,floor,item,dy=1] of k.items){
      assert.equal(meridianHouseVoxel(k,x,floor*5+dy,z),item,[k.id,x,z,floor]);
      counts[floor]++;
    }
    assert.ok(counts.every(n=>n>=3&&n<=6),k.id+' sparse recognizable groups on each level');
  }
  const shop=kits.find(k=>k.id==='shop');
  for(const x of [3,10]){
    assert.equal(meridianHouseVoxel(shop,x,1,0),B.SANDSTONE,'solid display plinth');
    assert.equal(meridianHouseVoxel(shop,x,2,0),B.AIR,'real inset in the front wall');
    assert.equal(meridianHouseVoxel(shop,x,2,1),B.MERIDIAN_FROST,'opaque house frost at actual back of bay');
    assert.equal(meridianHouseVoxel(shop,x,4,0),B.ROOF,'continuous terracotta awning');
  }
  assert.equal(meridianHouseVoxel(shop,6,5,0),B.SAND,'high sign band is clear of the street portal');
});

test('placement audit is opt-in, refuses uneven ground, original cells, blocked doors and player/loot protections',()=>{
  const plan=orientMeridianHouse(kits[2],-148,20,109,3);
  const flat={groundAt:()=>20,waterY:16,protectedAt:()=>false,blockAt:()=>B.AIR};
  assert.deepEqual(auditMeridianHouseLot(plan),{ok:false,reason:'unverified probes'});
  assert.deepEqual(auditMeridianHouseLot(plan,flat),{ok:true});
  assert.equal(auditMeridianHouseLot(plan,{...flat,waterY:20}).reason,'wet foundation');
  assert.equal(auditMeridianHouseLot(plan,{...flat,groundAt:()=>19}).reason,'uneven or unsupported lot');
  const [x,y,z]=plan.toWorld(5,3,4),cell=(a,b,c)=>a===x&&b===y&&c===z;
  const occupied={...flat,blockAt:(a,b,c)=>cell(a,b,c)?B.BRICK:B.AIR};
  assert.equal(auditMeridianHouseLot(plan,occupied).reason,'occupied lot');
  assert.equal(auditMeridianHouseLot(plan,{...occupied,protectedAt:cell,replaceAt:()=>true}).reason,'protected cell');
  assert.deepEqual(auditMeridianHouseLot(plan,{...occupied,replaceAt:cell}),{ok:true});
  const p=plan.openings[0],[px,py,pz]=p.cells[0];
  assert.equal(auditMeridianHouseLot(plan,{...flat,
    blockAt:(a,b,c)=>a===px+p.dx&&b===py&&c===pz+p.dz?B.STONE:B.AIR}).reason,'blocked public entry');
});

test('real near and coarse voxel mesh fits each unplaced house in one small chunk without pane passes',t=>{
  const initialNear={rowhouse:2446,courtyard:4050,corner:4500,shop:3860};
  const counts=[];
  for(const k of kits){
    const h=24,local=new Uint8Array(CHUNK*CHUNK*h);
    for(let y=0;y<h;y++)for(let z=0;z<k.depth;z++)for(let x=0;x<k.width;x++)
      local[x+z*CHUNK+y*256]=meridianHouseVoxel(k,x,y,z)??B.AIR;
    const near=buildChunkGeometry(0,0,local,h,()=>B.AIR,false,false,new Map(),'cheminecraft');
    const far=buildChunkGeometry(0,0,local,h,()=>B.AIR,true,true,new Map(),'cheminecraft');
    const triangles=near.ind.length/3;
    assert.ok(near.pos.length/3<10000&&triangles>100&&triangles<5000,k.id+' '+triangles);
    assert.ok(triangles<initialNear[k.id]*1.20,k.id+' stays within 20% of measured initial near mesh');
    assert.equal(near.ind.BYTES_PER_ELEMENT,2);
    assert.equal(near.panes.length,0);
    assert.equal(near.lInd.length,0);
    assert.ok(far.ind.length<near.ind.length);
    counts.push([k.id,triangles,far.ind.length/3]);
  }
  assert.equal(counts.length,4);
  t.diagnostic(JSON.stringify(counts));
});
