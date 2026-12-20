import test from 'node:test';
import assert from 'node:assert/strict';
import {B,CHUNK} from './js/world.js';
import {getMetropolisInteriorTerrain,getMetropolisInteriorBlock} from './js/metropolis-building-interiors.js';

test('Lightworks worker and sync terrain agree and require the two independent mode capabilities',async()=>{
  const previous=globalThis.self,replies=[];
  globalThis.self={postMessage:response=>replies.push(response)};
  try{
    await import('./js/chunk-worker.js');
    const send=data=>self.onmessage({data});
    function build(cx=7,cz=2,opts={}){
      send({type:'build',cx,cz,lodFar:false,lodCoarse:false,creativeOpen:true,...opts});
      assert.equal(replies.length,1);
      return replies.pop();
    }
    const span=CHUNK*CHUNK;
    const at=(data,x,y,z)=>data[(x&15)+(z&15)*CHUNK+y*span]??B.AIR;
    const plain=build(),sealed=build(7,2,{creativeLightworks:true});
    const opened=build(7,2,{creativeLightworks:true,creativeLightworksFreight:true});
    assert.notEqual(at(plain.data,125,18,43),B.STEEL);
    for(const y of [18,25,33]){
      assert.equal(at(sealed.data,125,y,43),B.STEEL,'the opt-in site is sealed until freight is ready');
      assert.equal(at(opened.data,125,y,43),B.AIR,'ready opens only the real freight threshold');
      assert.equal(at(sealed.data,127,y,45),B.STEEL);
      assert.equal(at(opened.data,127,y,45),B.STEEL);
    }
    for(const [reply,freight] of [[sealed,false],[opened,true]]){
      const column=(x,z)=>getMetropolisInteriorTerrain(x,z,false,true,freight);
      for(let z=32;z<48;z++)for(let x=112;x<128;x++){
        const info=column(x,z);
        for(let y=10;y<40;y++)assert.equal(at(reply.data,x,y,z),getMetropolisInteriorBlock(x,y,z,info,column));
      }
    }
    const coarse=build(7,2,{creativeLightworks:true,lodFar:true,lodCoarse:true});
    const upgraded=build(7,2,{creativeLightworks:true,creativeOpenResident:true,imported:coarse.data.slice()});
    assert.deepEqual(coarse.data,sealed.data);
    assert.deepEqual(upgraded.data,sealed.data);
    assert.deepEqual(upgraded.geo.pos,sealed.geo.pos,'near promotion uses the same physical stage and rail shape');

    const bytes=(a,b)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength));
    const same=(a,b)=>{assert.ok(bytes(a.data,b.data));assert.ok(bytes(a.geo.pos,b.geo.pos));assert.ok(bytes(a.geo.ind,b.geo.ind));};
    const onlyFreight=build(7,2,{creativeLightworksFreight:true});
    same(onlyFreight,plain);
    same(build(7,2,{creativeOpen:false,creativeLightworks:true}),build(7,2,{creativeOpen:false}));
    same(build(7,2,{template:'Metropolis',seed:33,options:{interiors:1},creativeLightworks:true}),
      build(7,2,{template:'Metropolis',seed:33,options:{interiors:1}}));
    same(build(1,1,{creativeTowerLift:true,creativeLightworks:true}),build(1,1,{creativeTowerLift:true}));
    send({type:'customMap',active:true});
    same(build(7,2,{creativeLightworks:true,imported:plain.data.slice()}),build(7,2,{imported:plain.data.slice()}));
  }finally{globalThis.self=previous;}
});
