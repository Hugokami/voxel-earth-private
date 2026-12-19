import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {RACE_TRACKS} from './js/racing-mode.js';
import {circuitPoints} from './js/circuit-bed.js';
import {courseScenery,courseTheme,planCourseLandmarks} from './js/race-course-scenery.js';

const legacyTracks=RACE_TRACKS.filter(track=>!track.worldId);
const expected={
  apex_gp:['trestle','pines'],neon_tokyo:['wind','relay'],harbor_drift:['dredge','pool'],
  skyline_hyper:['glacier','shelf'],ridge:['arch','terrace'],aurora:['dome','fins'],
  lantern_market:['traders','storehouse']
};

function samples(track){
  const points=circuitPoints(track,T).slice(0,-1);
  return points.map((pos,i)=>{
    const tan=points[(i+1)%points.length].clone().sub(points[(i+points.length-1)%points.length]).normalize();
    const right=new T.Vector3(-tan.z,0,tan.x).normalize();
    return {pos,tan,right,yaw:Math.atan2(-tan.x,-tan.z)};
  });
}
function nearestRoad(x,z,ring){
  let d=Infinity;
  for(let i=0;i<ring.length;i++){
    const a=ring[i].pos,b=ring[(i+1)%ring.length].pos;
    const dx=b.x-a.x,dz=b.z-a.z;
    const f=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
    d=Math.min(d,Math.hypot(x-a.x-f*dx,z-a.z-f*dz));
  }
  return d;
}

test('seven original themes replace red/white kerbs with unique subdued edging and reflectors',()=>{
  assert.equal(legacyTracks.length,7);
  const edges=new Set();
  for(const track of legacyTracks){
    const theme=courseTheme(track.id);
    edges.add(theme.edge);
    assert.notEqual(theme.edge,0xb7463d);assert.notEqual(theme.edge,0xd8d6c3);
    assert.ok(theme.reflect!==theme.edge);
    assert.deepEqual(new Set(theme.sites.map(site=>site[0])),new Set(expected[track.id]));
  }
  assert.equal(edges.size,7);
});

test('original scenery fits every real circuit off the full racing ribbon and preserves marker coordinates',()=>{
  for(const track of legacyTracks){
    const ring=samples(track);
    const reference=ring.map(s=>s.pos.toArray());
    const anchors=planCourseLandmarks(track,ring);
    assert.deepEqual(anchors,planCourseLandmarks(track,ring),track.id);
    assert.equal(anchors.length,6,track.id);
    assert.ok(anchors.some(a=>a.kind===expected[track.id][0]&&a.index<26),track.id);
    for(const [i,p] of anchors.entries()){
      assert.ok(nearestRoad(p.x,p.z,ring)>=track.width/2+p.radius+3-1e-6,track.id);
      for(const q of anchors.slice(0,i))
        assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=p.radius+q.radius+2,track.id);
    }
    const probes=[];
    const scenery=courseScenery(track,ring,(x,z)=>{probes.push([x,z]);return 32;});
    assert.deepEqual(probes,anchors.map(p=>[p.x,p.z]));
    assert.deepEqual(reference,ring.map(s=>s.pos.toArray()));
    assert.deepEqual([...new Set(scenery.userData.landmarkKinds)].sort(),expected[track.id].slice().sort());
    assert.equal(scenery.userData.courseId,track.id);
    assert.equal(scenery.userData.styleId,expected[track.id][0]);
    assert.ok(scenery.children.length>=2&&scenery.children.length<=7,track.id);
    let triangles=0;
    const transform=new T.Matrix4(),v=new T.Vector3();
    for(const mesh of scenery.children){
      assert.ok(mesh.isInstancedMesh&&mesh.instanceColor&&mesh.boundingSphere,track.id);
      assert.equal(mesh.castShadow,false);
      const g=mesh.geometry;
      triangles+=(g.index?.count??g.getAttribute('position').count)*mesh.count/3;
      g.computeBoundingBox();
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,transform);
        for(const x of [g.boundingBox.min.x,g.boundingBox.max.x])
        for(const y of [g.boundingBox.min.y,g.boundingBox.max.y])
        for(const z of [g.boundingBox.min.z,g.boundingBox.max.z]){
          v.set(x,y,z).applyMatrix4(transform);
          assert.ok(nearestRoad(v.x,v.z,ring)>track.width/2+1,track.id);
        }
      }
    }
    assert.ok(triangles<12000,track.id+' triangles '+triangles);
  }
});

test('Cinder uses original prefab scenery, not reused Alpine landmarks',()=>{
  const track=RACE_TRACKS.find(t=>t.id==='caldera_coast');
  const ring=samples(track),theme=courseTheme(track.id);
  assert.equal(theme.styleId,'cinder-prefab');
  assert.notEqual(theme.edge,courseTheme('apex_gp').edge);
  assert.equal(courseScenery(track,ring,()=>{throw Error('prefab needs no scenery ground probes');}).children.length,0);
});

test('night landmarks add small steady trim to their existing single light batch',()=>{
  for(const [id,tone] of [['neon_tokyo',0x799eb0],['aurora',0x659795]]){
    const track=RACE_TRACKS.find(t=>t.id===id),scene=courseScenery(track,samples(track),()=>32);
    const light=scene.children.filter(m=>m.material.isMeshBasicMaterial);
    assert.equal(light.length,1,id);
    const color=new T.Color();let trim=0;
    for(let i=0;i<light[0].count;i++){
      light[0].getColorAt(i,color);if(color.getHex()===tone)trim++;
    }
    assert.equal(trim,24,id);
    assert.equal(scene.children.length,5,id);
  }
});
