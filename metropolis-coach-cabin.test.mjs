import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const vendor=new URL('./assets/three-r160/build/three.module.js',import.meta.url).href;
registerHooks({resolve:(name,context,next)=>name==='three'?{url:vendor,shortCircuit:true}:next(name,context)});
const T=await import(vendor);
const {mergeGeometries}=await import('./assets/three-r160/examples/jsm/utils/BufferGeometryUtils.js');
const {ProfileGeometry}=await import('./js/profile-geometry.js');
const {createMetroCoachCabin,METRO_COACH_DIMENSIONS}=await import('./js/metropolis-coach-cabin.js');
const {LOOP_COACH_PITCH}=await import('./js/metropolis-loop.js');
const source=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');

// Exercise the actual launcher model builder, including the integrated nose
// and opaque batching, without requiring the application renderer or a GPU.
function build(source,articulated=false){
  const construct=name=>{
    const start=source.indexOf('function '+name+'(');
    assert.ok(start>=0,name);
    return source.slice(start,source.indexOf('\n}',start)+2);
  };
  const start=source.indexOf('  function buildExpressArtwork(');
  const end=source.indexOf('  if(!train)car',start);
  assert.ok(start>=0&&end>=0);
  const prelude=['box','cyl','batchFittings','rail','panel'].map(construct).join('\n');
  const run=Function('THREE','ProfileGeometry','mergeGeometries','matChrome','dark','LOOP_COACH_PITCH',
    'createMetroCoachCabin','METRO_COACH_DIMENSIONS','articulated',
    prelude+'\n'+source.slice(start,end)+'\nreturn buildExpressArtwork(new THREE.Group(),articulated);');
  const root=run(T,ProfileGeometry,mergeGeometries,new T.MeshStandardMaterial({color:0xdce4ee}),
    new T.MeshStandardMaterial({color:0x1e242b}),LOOP_COACH_PITCH,
    createMetroCoachCabin,METRO_COACH_DIMENSIONS,articulated);
  if(articulated)root.children.forEach((coach,i)=>{coach.position.x=-i*LOOP_COACH_PITCH;});
  root.updateMatrixWorld(true);
  return root;
}
const meshes=root=>{
  const result=[];
  root.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
};
function stats(root){
  const all=meshes(root);
  return {meshes:all.length,tri:all.reduce((sum,m)=>sum+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0),
    draws:all.reduce((sum,m)=>sum+(m.material.transparent&&m.material.side===T.DoubleSide&&!m.material.forceSinglePass?2:1),0)};
}
const legacy=build(source),curved=build(source,true);
test('real legacy and articulated coaches share fitted bounds and low draw budgets',()=>{
  assert.equal(curved.children.length,4);
  const a=new T.Box3().setFromObject(legacy),b=new T.Box3().setFromObject(curved);
  assert.ok(a.min.distanceTo(b.min)<1e-4&&a.max.distanceTo(b.max)<1e-4);
  assert.ok(a.min.x>=-3*LOOP_COACH_PITCH-7.281&&a.max.x<=7.281);
  assert.ok(a.min.z>=-1.18&&a.max.z<=1.18&&a.max.y<3.02);
  for(const root of [legacy,curved]){
    const all=meshes(root),left=all.filter(m=>m.name==='Metro panoramic port'),right=all.filter(m=>m.name==='Metro panoramic starboard');
    const wind=all.filter(m=>m.name==='Metro forward glazing');
    assert.deepEqual([left.length,right.length,wind.length],[4,4,2]);
    assert.ok([...left,...right,...wind].every(m=>m.material.opacity<=.16&&!m.material.depthWrite&&
      m.material.depthTest&&m.material.forceSinglePass&&!m.castShadow));
    assert.ok(stats(root).tri<25000,'not a geometry-heavy train');
  }
  const baseline=process.env.METRO_ART_BASE_MAIN;
  if(baseline){
    for(const [i,root] of [legacy,curved].entries()){
      const before=stats(build(readFileSync(baseline,'utf8'),i===1)),after=stats(root);
      assert.ok(after.tri<=before.tri&&after.draws<=before.draws);
      console.log(JSON.stringify({articulated:i===1,before,after}));
    }
  }
});

test('rider eye sees forward and outside instead of a dark opaque cockpit block',()=>{
  for(const root of [legacy,curved]){
    const all=meshes(root),opaque=all.filter(m=>!m.material.transparent);
    const camera=new T.Vector3(-.6,1.58,0);
    // Exterior lower wall still occludes the cabin; glazing never renders in
    // front of real solid body panels just because it doesn't write depth.
    for(const sign of [-1,1]){
      const exterior=new T.Raycaster(new T.Vector3(0,.7,sign*2),new T.Vector3(0,0,-sign),0,3);
      const first=exterior.intersectObjects(all,false)[0];
      assert.ok(first&&!first.object.material.transparent&&first.object.material.depthWrite);
    }
    for(const angle of [0,.4,-.4]){
      const vector=new T.Vector3(Math.cos(angle),0,Math.sin(angle));
      const ray=new T.Raycaster(camera,vector,0,8);
      const hit=ray.intersectObjects(all,false).find(h=>h.object.name.startsWith('Metro '));
      assert.ok(hit,angle+' exits through a real windshield or side ribbon');
      assert.equal(ray.intersectObjects(opaque,false).length,0,angle+' stock rider eye unobstructed');
      assert.ok(hit.object.material.opacity<=.16);
    }
    // No opaque fake wall through the reworked inter-coach joint.
    const backwards=new T.Raycaster(new T.Vector3(-2.42,1.25,0),new T.Vector3(-1,0,0),0,1.1);
    assert.equal(backwards.intersectObjects(opaque,false).length,0);
  }
});
