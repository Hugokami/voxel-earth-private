import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {bakeOutdoorReflections,makeOutdoorReflectionTexture,OUTDOOR_COLOR_OUTPUT} from './js/outdoor-visuals.js';

test('outdoor reflections use a small, deterministic linear sky-and-ground texture',()=>{
  const texture=makeOutdoorReflectionTexture(),second=makeOutdoorReflectionTexture();
  try{
    const {width,height,data}=texture.image;
    assert.deepEqual([width,height,data.length],[128,64,32768]);
    assert.equal(texture.mapping,T.EquirectangularReflectionMapping);
    assert.equal(texture.colorSpace,T.LinearSRGBColorSpace);
    assert.equal(texture.wrapS,T.RepeatWrapping);
    assert.equal(texture.magFilter,T.LinearFilter);
    assert.deepEqual(data,second.image.data);
    const at=(x,y)=>[...data.subarray((y*width+x)*4,(y*width+x)*4+4)];
    const sky=at(0,height-1),ground=at(0,0);
    assert.ok(sky[2]>sky[1]&&sky[1]>sky[0]&&ground[0]>ground[1]&&ground[1]>ground[2]);
    assert.ok(sky[1]>2*ground[1]);
    assert.ok(at(40,43)[0]-at(104,43)[0]>20,'broad warm bank adds shape rather than a hard spot');
    for(let y=0;y<height;y++){
      for(let c=0;c<3;c++)assert.ok(Math.abs(at(0,y)[c]-at(width-1,y)[c])<=3,'wrap seam');
      assert.equal(at(0,y)[3],255);
    }
    assert.ok(Math.max(...data.filter((_,i)=>i%4!==3))<220,'no clipped square highlights');
  }finally{
    texture.dispose();
    second.dispose();
  }
});

test('vendored r160 PMREM allocates a low-resolution target and restores the prior target',()=>{
  const previous={};
  let target=previous,renders=0,inputDisposals=0,scratchDisposals=0;
  const targets=new Set();
  const renderer={
    autoClear:true,
    compile(){},
    getRenderTarget:()=>target,
    getActiveCubeFace:()=>0,
    getActiveMipmapLevel:()=>0,
    setRenderTarget(value){
      target=value;
      if(value!==previous&&!targets.has(value)){
        targets.add(value);
        value.addEventListener('dispose',()=>{scratchDisposals++;});
      }
    },
    render(mesh){
      renders++;
      const input=mesh.material.uniforms.envMap?.value;
      if(input?.isDataTexture)input.addEventListener('dispose',()=>{inputDisposals++;});
    },
  };
  const result=bakeOutdoorReflections(renderer);
  assert.deepEqual([result.width,result.height],[336,128]);
  assert.equal(result.texture.mapping,T.CubeUVReflectionMapping);
  assert.equal(result.texture.colorSpace,T.LinearSRGBColorSpace);
  assert.ok(renders>1);
  assert.equal(target,previous);
  assert.equal(renderer.autoClear,true);
  assert.equal(targets.size,2);
  assert.equal(inputDisposals,1);
  assert.equal(scratchDisposals,1);
  result.dispose();
  assert.equal(scratchDisposals,2);
});

test('both outdoor shaders use the vendored direct/HDR color chunks, and Garage keeps its studio probe',()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const chunks=[...OUTDOOR_COLOR_OUTPUT.matchAll(/#include <(\w+)>/g)].map(m=>m[1]);
  assert.deepEqual(chunks,['tonemapping_fragment','colorspace_fragment']);
  assert.match(T.ShaderChunk[chunks[0]],/TONE_MAPPING/);
  assert.match(T.ShaderChunk[chunks[1]],/linearToOutputTexel/);
  for(const shader of ['skyMat','waterMat']){
    const fragment=main.split('const '+shader+' = new THREE.ShaderMaterial(')[1].split('fragmentShader:')[1].split(String.fromCharCode(96))[1];
    assert.match(fragment,/gl_FragColor = vec4\(.*\);\s+\$\{OUTDOOR_COLOR_OUTPUT\}/);
  }
  assert.match(main,/const outdoorReflections = bakeOutdoorReflections\(renderer\);\s+scene\.environment = outdoorReflections\.texture;/);
  assert.match(main,/garScene\.environment = garPmrem\.fromScene\(new RoomEnvironment\(\), 0\.04\)\.texture;/);
  assert.equal((main.match(/bakeOutdoorReflections\(renderer\)/g)||[]).length,1);
});

test('outdoor weather tint uses the actual rendered fog for the sky and water horizon',()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  assert.match(main,/function syncOutdoorHorizon\(\)\{\s+skyMat\.uniforms\.uHorizonColor\.value\.copy\(scene\.fog\.color\);\s+waterUniforms\.uSkyColor\.value\.copy\(scene\.fog\.color\);/);
  assert.match(main,/if\(activeRealm\)_hor\.lerp\(realmTint\.setHex\(activeRealm\.color\),\.52\);\s+scene\.fog\.color\.copy\(_hor\);[^\n]*\s+syncOutdoorHorizon\(\);/);
  assert.match(main,/scene\.fog\.color\.lerp\(sandColor,\.7\*cover\);\s+if\(cover\|\|flash\)syncOutdoorHorizon\(\);/);
});
