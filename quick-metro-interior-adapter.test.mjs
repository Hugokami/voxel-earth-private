import test from 'node:test';
import assert from 'node:assert/strict';
import {B,CHUNK,CITY_HEIGHT} from './js/world.js';
import {getMetropolisCreativeTerrain,getMetropolisCreativeBlock} from './js/metropolis-creative-apron.js';
import {getMetropolisInteriorTerrain,getMetropolisInteriorBlock,metropolisInteriorSiteAt} from './js/metropolis-building-interiors.js';

test('Quick Metropolis pilot keeps original downtown through-roads and new island approach cells',()=>{
  for(const [x,z] of [[12,12],[15,29],[35,29],[26,36],[26,40],[42,30],[61,30],
    [-28,40],[84,84],[570,-58],[0,570],[-570,0],[0,-570]]){
    assert.ok(!metropolisInteriorSiteAt(x,z));
    const before=getMetropolisCreativeTerrain(x,z),after=getMetropolisInteriorTerrain(x,z);
    assert.deepEqual(after,before);
    for(let y=16;y<55;y++)
      assert.equal(getMetropolisInteriorBlock(x,y,z,after),getMetropolisCreativeBlock(x,y,z,before),[x,y,z].join(','));
  }
});

test('shipped worker and direct terrain agree inside the pilot, with ordinary generation isolated',async()=>{
  const previous=globalThis.self,replies=[];
  globalThis.self={postMessage:r=>replies.push(r)};
  try {
    await import('./js/chunk-worker.js');
    const send=data=>globalThis.self.onmessage({data});
    const build=(cx,cz,options={})=>{
      send({type:'build',cx,cz,lodFar:false,lodCoarse:false,...options});
      const result=replies.shift();
      assert.equal(result.type,'built');
      return result;
    };
    const read=(r,x,y,z)=>r.data[(x-r.cx*CHUNK)+(z-r.cz*CHUNK)*CHUNK+y*256]??B.AIR;
    for(const [cx,cz] of [[1,1],[1,3],[3,1]]){
      const on=build(cx,cz,{creativeOpen:true}),off=build(cx,cz);
      assert.equal(on.chunkHeight,CITY_HEIGHT);
      assert.equal(on.chunkHeight,off.chunkHeight);
      assert.notDeepEqual(on.data,off.data,'opt-in geometry differs on its authored lot only');
      const low=build(cx,cz,{creativeOpen:true,lodFar:true,lodCoarse:true});
      assert.deepEqual(low.data,on.data,'geometry LOD never changes physical room/stair cells');
      let interiors=0;
      for(let x=cx*CHUNK;x<(cx+1)*CHUNK;x+=3)for(let z=cz*CHUNK;z<(cz+1)*CHUNK;z+=3){
        const info=getMetropolisInteriorTerrain(x,z),site=metropolisInteriorSiteAt(x,z);
        if(site)interiors++;
        for(let y=18;y<185;y+=2){
          assert.equal(read(on,x,y,z),getMetropolisInteriorBlock(x,y,z,info),[x,y,z].join(','));
          if(!site)assert.equal(read(on,x,y,z),read(off,x,y,z),'roads/neighboring lots remain unchanged');
        }
      }
      assert.ok(interiors>0);
    }
    const ordinary=build(-2,1),ordinaryOpen=build(-2,1,{creativeOpen:true});
    assert.deepEqual(ordinaryOpen.data,ordinary.data);
    for(const key of ['pos','norm','uv','surface','ind','paneNormals','panes','lPos','lNorm','lUv','lOrigin','lInd'])
      assert.deepEqual(ordinaryOpen.geo[key],ordinary.geo[key],'stock mesh transfer bytes: '+key);
    const saved={template:'Metropolis',seed:543,options:{interiors:1}};
    assert.deepEqual(build(1,1,{...saved,creativeOpen:true}).data,build(1,1,saved).data);
    const rural={rural:true,seed:542,villageGeneration:1};
    assert.deepEqual(build(1,1,{...rural,creativeOpen:true}).data,build(1,1,rural).data);
    send({type:'customMap',active:true,borderY:18,borderBlock:B.GRASS,waterY:20});
    const imported=new Uint8Array(24*256);imported.fill(B.BRICK,20*256,21*256);
    assert.deepEqual(build(1,1,{creativeOpen:true,imported:imported.slice()}).data,
      build(1,1,{imported:imported.slice()}).data);
    assert.deepEqual(build(1,1,{creativeOpen:true}).data,build(1,1).data);
    send({type:'customMap',active:false});
    send({type:'edits',changes:[['20,21,20',B.NEON_GOLD]]});
    assert.equal(read(build(1,1,{creativeOpen:true}),20,21,20),B.NEON_GOLD);
    send({type:'clearEdits'});
    assert.deepEqual(build(1,1).data,build(1,1,{creativeOpen:false}).data);
  }finally{globalThis.self=previous;}
});
