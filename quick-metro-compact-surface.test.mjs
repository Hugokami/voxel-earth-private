import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {Float16BufferAttribute} from './assets/three-r160/build/three.module.js';
import {B,CHUNK} from './js/world.js';

test('production uses the verified native WebGL2 path by default and only localhost may opt out',()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const guard=main.match(/const compactMetroUpload=[^;]*;/)?.[0];
  assert.ok(guard);
  function evaluate({hostname='voxel-earth.vercel.app',search='',isWebGL2=true,
    native=Float16Array,revision='160',attribute=Float16BufferAttribute,half=0x140b}={}){
    return runInNewContext(guard+'\ncompactMetroUpload;',
      {location:{hostname},worldUrl:{searchParams:new URLSearchParams(search)},
        renderer:{capabilities:{isWebGL2},getContext:()=>({HALF_FLOAT:half})},
        THREE:{REVISION:revision,Float16BufferAttribute:attribute},Float16Array:native});
  }
  assert.equal(evaluate(),true);
  assert.equal(evaluate({search:'metro-compact-surface=0'}),true,'external URLs cannot override the capability gate');
  assert.equal(evaluate({hostname:'127.0.0.1',search:'metro-compact-surface=0'}),false);
  assert.equal(evaluate({hostname:'127.0.0.1'}),true);
  for(const missing of [{isWebGL2:false},{native:null},{revision:'161'},{attribute:null},{half:null}]){
    assert.equal(evaluate(missing),false);
    assert.equal(evaluate({...missing,hostname:'127.0.0.1',search:'metro-compact-surface=1'}),false);
  }
  assert.match(main,/compactMetroSurface:creativeOpenTerrain&&compactMetroUpload/);
  assert.match(main,/new THREE\.Float16BufferAttribute\(g\.surface,4\)/);
  const vendor=readFileSync(new URL('./assets/three-r160/build/three.module.js',import.meta.url),'utf8');
  assert.match(vendor,/attribute\.isFloat16BufferAttribute[\s\S]{0,125}if \( isWebGL2 \)[\s\S]{0,85}type = gl\.HALF_FLOAT;/);
});

test('real hot near mesh halves only its surface payload with bounded decode error and lossless shader tags',async()=>{
  assert.equal(typeof Float16Array,'function','test runtime needs native half-float support');
  const original=globalThis.self,native=globalThis.Float16Array,replies=[];
  globalThis.self={postMessage:reply=>replies.push(reply)};
  try{
    await import('./js/chunk-worker.js');
    const build=(cx,cz,opts={})=>{
      self.onmessage({data:{type:'build',cx,cz,lodFar:false,lodCoarse:false,creativeOpen:true,...opts}});
      return replies.shift();
    };
    const lift={creativeTowerLift:true};
    const reference=build(1,1,lift),trial=build(1,1,{...lift,compactMetroSurface:true});
    const shaftCell=(20-CHUNK)+(30-CHUNK)*CHUNK+25*256;
    assert.equal(reference.data[shaftCell],B.AIR,'experiment exercises the actual opened shaft');
    assert.notEqual(build(1,1).data[shaftCell],B.AIR,'the inert bare request remains sealed');
    assert.deepEqual(trial.data,reference.data);
    assert.equal(trial.geo.surfaceHalf,true);
    assert.ok(trial.geo.surface instanceof Uint16Array);
    assert.ok(reference.geo.surface instanceof Float32Array);
    assert.equal(trial.geo.surface.byteLength*2,reference.geo.surface.byteLength);
    for(const key of Object.keys(reference.geo))
      if(key!=='surface')assert.deepEqual(trial.geo[key],reference.geo[key],key+' intact');
    const attr=new Float16BufferAttribute(trial.geo.surface,4);
    assert.equal(attr.isFloat16BufferAttribute,true);
    assert.deepEqual(attr.array,trial.geo.surface);
    const decoded=new native(attr.array.buffer);
    assert.equal(attr.getW(100),decoded[403]);
    let maxAtlasError=0,maxOtherError=0;
    for(let i=0;i<reference.geo.surface.length;i+=4){
      const a=reference.geo.surface;
      assert.equal(decoded[i+3],a[i+3],'negative material tags and night flags stay exact');
      for(let n=0;n<3;n++){
        if(Number.isInteger(a[i+n]))assert.equal(decoded[i+n],a[i+n],'integer geometry/lighting parameter');
        const err=Math.abs(decoded[i+n]-a[i+n]);
        if(a[i+3]>=0&&n<2)maxAtlasError=Math.max(maxAtlasError,err);
        else maxOtherError=Math.max(maxOtherError,err);
      }
    }
    assert.ok(maxAtlasError<=1/4096,'atlas origin less than .094px on a 384px atlas');
    assert.ok(maxOtherError<=.032,'bounded procedural surface coordinates and shades');
    const outside=build(-2,-2,{compactMetroSurface:true});
    assert.equal(outside.geo.surfaceHalf,undefined);
    assert.ok(outside.geo.surface instanceof Float32Array);
    const coarse=build(1,1,{...lift,lodFar:true,lodCoarse:true,compactMetroSurface:true});
    const upgraded=build(1,1,{...lift,creativeOpenResident:true,imported:coarse.data.slice(),compactMetroSurface:true});
    assert.deepEqual(upgraded.data,reference.data);
    assert.deepEqual(upgraded.geo.surface,trial.geo.surface,'real near upgrades retain compact bits without changing collision');
    assert.deepEqual(upgraded.geo.pos,trial.geo.pos);
    const notQuick=build(1,1,{creativeOpen:false,compactMetroSurface:true});
    assert.equal(notQuick.geo.surfaceHalf,undefined);
    const named=build(1,1,{...lift,compactMetroSurface:true,template:'Metropolis',seed:33,options:{interiors:1}});
    assert.ok(named.geo.surface instanceof Float32Array);
    assert.equal(named.geo.surfaceHalf,undefined);
    self.onmessage({data:{type:'customMap',active:true}});
    const packed=build(1,1,{compactMetroSurface:true,imported:new Uint8Array(256*24)});
    assert.ok(packed.geo.surface instanceof Float32Array);
    assert.equal(packed.geo.surfaceHalf,undefined);
    self.onmessage({data:{type:'customMap',active:false}});
    globalThis.Float16Array=undefined;
    const old=build(1,1,{...lift,compactMetroSurface:true});
    assert.equal(old.geo.surfaceHalf,undefined);
    assert.deepEqual(old.geo.surface,reference.geo.surface);
  }finally{globalThis.self=original;globalThis.Float16Array=native;}
});
