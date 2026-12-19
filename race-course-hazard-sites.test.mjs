import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from './assets/three-r160/build/three.module.js';
import {MOUNTAIN_TRACKS} from './js/custom-maps.js';
import {MARKET_TRACK,marketLine} from './js/market-racing.js';
import {VOLCANIC_TRACK,volcanicHazardAt,volcanicTunnelAt} from './js/volcanic-racing-world.js';
import {circuitPoints} from './js/circuit-bed.js';
import {planObstacles,obstacleCrossing} from './js/race-obstacles.js';
import {planCourseHazards} from './js/race-course-hazard-sites.js';
import {buildCourseHazardArt} from './js/race-course-hazard-art.js';

const tracks=[...MOUNTAIN_TRACKS.slice(0,6),MARKET_TRACK,VOLCANIC_TRACK];
export function actualSamples(track){
  const points=circuitPoints(track,T).slice(0,-1);
  return points.map((pos,i)=>{
    const tan=points[(i+1)%points.length].clone().sub(points[(i+points.length-1)%points.length]).normalize();
    return {idx:i,pos,tan,right:new T.Vector3(-tan.z,0,tan.x).normalize(),yaw:Math.atan2(-tan.x,-tan.z)};
  });
}
const offset=(s,x)=>s.pos.clone().addScaledVector(s.right,x);
const gateIndices=(track,ring)=>track.points.map(([x,z])=>ring.reduce((a,b)=>
  Math.hypot(b.pos.x-x,b.pos.z-z)<Math.hypot(a.pos.x-x,a.pos.z-z)?b:a));
const arc=(s,a,b)=>s.slice(a,b).reduce((d,here,i)=>d+here.pos.distanceTo(s[a+i+1].pos),0);

test('all eight native circuits have two deterministic, opposite-facing sections with advance and repeat warnings',()=>{
  assert.equal(tracks.length,8);
  const kinds=new Set();
  for(const track of tracks){
    const s=actualSamples(track),before=s.map(a=>a.pos.toArray()),course=planCourseHazards(track,s);
    assert.equal(course.length,2,track.id);
    assert.deepEqual(planCourseHazards(track,s),course,track.id);
    assert.deepEqual(s.map(a=>a.pos.toArray()),before,track.id);
    assert.equal(course[0].side,-course[1].side,track.id);
    assert.ok(arc(s,course[0].index,course[1].warning)>130,track.id);
    assert.ok(arc(s,0,course[0].warning)>42,track.id+' warn before grid has cleared');
    assert.ok(arc(s,course[1].index,s.length-1)>70,track.id+' too near the finish');
    for(const [i,h] of course.entries()){
      kinds.add(h.kind);
      assert.equal(h.id,i,track.id);
      assert.ok(h.noticeDistance>=73&&h.noticeDistance<=80,track.id+' advance '+h.noticeDistance);
      assert.ok(h.reminderDistance>=15&&h.reminderDistance<=27,track.id+' reminder '+h.reminderDistance);
      assert.equal(h.stripe,s[h.warning]);
      assert.equal(h.post,s[h.reminder]);
      assert.ok(Math.abs(h.signAcross)>track.width/2);
      const guard=gateIndices(track,s);
      const gateDistance=j=>Math.min(...guard.map(g=>Math.hypot(s[j].pos.x-g.pos.x,s[j].pos.z-g.pos.z)));
      assert.ok(gateDistance(h.index)>=19,track.id+' overlaps a gate/reset');
      assert.ok(gateDistance(h.reminder)>=6,track.id+' reminder at gate');
      assert.ok(gateDistance(h.warning)>=6,track.id+' advance sign at gate');
      const curve=(a,b)=>Math.abs(Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw)));
      assert.ok(s.slice(h.index-3,h.index+4).every(a=>curve(h.sample,a)<.13&&Math.abs(a.tan.y)<.18),
        track.id+' row not on gentle approach');
      // A chassis-height line from first visible ground cue cannot be hidden
      // by the sampled road crest along the approach to the obstruction.
      const chord=h.sample.pos.clone().sub(h.stripe.pos),den=chord.x**2+chord.z**2;
      for(const a of s.slice(h.warning,h.index+1)){
        const dx=a.pos.x-h.stripe.pos.x,dz=a.pos.z-h.stripe.pos.z;
        const projection=(dx*chord.x+dz*chord.z)/den;
        assert.ok(a.pos.y-(h.stripe.pos.y+chord.y*projection)<1.25,track.id+' warning over blind crest');
      }
    }
  }
  assert.equal(kinds.size,8);
});

test('real swept rectangle leaves a six-metre full-car corridor on the same paved deck',()=>{
  for(const track of tracks){
    const s=actualSamples(track);
    for(const h of planCourseHazards(track,s)){
      const before=s[h.index-3],after=s[h.index+3];
      const rushFrom=offset(before,h.middle),rushTo=offset(after,h.middle);
      assert.ok(obstacleCrossing(h,rushFrom.x,rushFrom.z,rushTo.x,rushTo.z),
        track.id+' cannot hit the rendered row even if driving through its middle');
      assert.ok(h.safeWidth>=6&&Math.sign(h.safeLane)===-h.side,track.id);
      assert.ok(Math.abs(h.middle)+h.halfAcross+1.3>track.width/2-1.45,track.id+' sliver beside rail');
      const padded={...h,halfAcross:h.halfAcross+.2,halfDepth:h.halfDepth+1.1};
      for(const across of [-3,0,3]){
        const layer=h.safeLane+across;
        assert.ok(Math.abs(layer)<=track.width/2-2,track.id+' rail margin');
        const clearFrom=offset(before,layer),clearTo=offset(after,layer);
        assert.ok(!obstacleCrossing(padded,clearFrom.x,clearFrom.z,clearTo.x,clearTo.z),track.id+' line clipping');
        for(let j=h.index-3;j<h.index+3;j++){
          const a=offset(s[j],layer),b=offset(s[j+1],layer);
          assert.ok(!obstacleCrossing(padded,a.x,a.z,b.x,b.z),track.id+' local curve narrows bypass');
        }
      }
    }
  }
});

test('Market preserves the brake/exit cue and standalone route; Cinder stays dry; Ridge works before Touge finish',()=>{
  const market=actualSamples(MARKET_TRACK),layout=marketLine(gateIndices(MARKET_TRACK,market));
  assert.deepEqual(planObstacles(MARKET_TRACK,market).map(s=>s.index),[35,182,315]);
  assert.ok(planCourseHazards(MARKET_TRACK,market).every(s=>s.index<layout.brake-3||s.warning>layout.last+3));
  const cinder=actualSamples(VOLCANIC_TRACK);
  for(const row of planCourseHazards(VOLCANIC_TRACK,cinder)){
    for(const s of cinder.slice(row.warning,row.index+4))for(const side of [-1,0,1]){
      const p=offset(s,side*10);
      assert.equal(volcanicHazardAt(p.x,p.z),null);
      assert.equal(volcanicTunnelAt(p.x,p.z),null);
    }
  }
  const ridge=tracks.find(t=>t.id==='ridge'),rail=actualSamples(ridge),last=gateIndices(ridge,rail)[9];
  assert.ok(planCourseHazards(ridge,rail).every(h=>h.index+3<last.idx));
});

test('unknown courses and out-of-date paths do not silently get mismatched hazards',()=>{
  const t=tracks[0],s=actualSamples(t);
  assert.deepEqual(planCourseHazards({id:'constructor',width:24},s),[]);
  assert.deepEqual(planCourseHazards({...t,width:28},s),[]);
  assert.deepEqual(planCourseHazards(t,s.slice(0,-1)),[]);
  const moved={...t,points:t.points.map(([x,z,y])=>[x+6,z,y])};
  assert.deepEqual(planCourseHazards(moved,actualSamples(moved)),[]);
});
test('rendered obstacles mirror collision rows and use at most three opaque instanced batches',()=>{
  const mat=new T.Matrix4(),v=new T.Vector3();
  for(const track of tracks){
    const s=actualSamples(track),sites=planCourseHazards(track,s),scene=new T.Group();
    const art=buildCourseHazardArt(sites,scene,T);
    assert.equal(scene.children.length,1);
    assert.equal(art.name,'Racing course hazards');
    assert.equal(art.userData.courseId,track.id);
    assert.deepEqual(art.userData.sections.map(s=>s.kind),sites.map(s=>s.kind));
    assert.ok(art.children.length<=3&&art.children.length>=2,track.id);
    assert.ok(art.userData.triangles<=1650,track.id+' triangles '+art.userData.triangles);
    assert.ok(art.userData.triangles>=400,track.id+' missing geometry');
    const solid=art.children.filter(mesh=>!mesh.material.isMeshBasicMaterial);
    const mark=art.children.find(mesh=>mesh.material.isMeshBasicMaterial);
    for(const mesh of art.children){
      assert.ok(mesh.isInstancedMesh&&mesh.boundingSphere&&mesh.instanceColor,track.id);
      assert.ok(!mesh.material.transparent&&!mesh.castShadow&&!mesh.receiveShadow,track.id);
    }
    for(const h of sites){
      const marks=[0,0];
      for(let i=0;i<mark.count;i++){
        mark.getMatrixAt(i,mat);v.setFromMatrixPosition(mat);
        if(Math.hypot(v.x-h.stripe.pos.x,v.z-h.stripe.pos.z)<h.width)marks[0]++;
        if(Math.hypot(v.x-h.post.pos.x,v.z-h.post.pos.z)<h.width)marks[1]++;
      }
      assert.ok(marks.every(m=>m>=5),track.id+' advance and repeat must visibly render');
      const coverage=new Array(10).fill(false);
      for(const mesh of solid)for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,mat);v.setFromMatrixPosition(mat);
        if(Math.hypot(v.x-h.x,v.z-h.z)>18)continue;
        const pos=mesh.geometry.getAttribute('position');
        let min=Infinity,max=-Infinity;
        const len=Math.hypot(h.sample.tan.x,h.sample.tan.z);
        for(let j=0;j<pos.count;j++){
          v.fromBufferAttribute(pos,j).applyMatrix4(mat);
          const dx=v.x-h.x,dz=v.z-h.z;
          const a=dx*h.sample.right.x+dz*h.sample.right.z;
          const f=(dx*h.sample.tan.x+dz*h.sample.tan.z)/len;
          const y=v.y-h.sample.pos.y-f*h.sample.tan.y/len;
          assert.ok(Math.abs(a)<=h.halfAcross+.29,track.id+' art overhangs open lane '+a);
          assert.ok(Math.abs(f)<=h.halfDepth+.42,track.id+' part floats outside depth '+f);
          assert.ok(y<=h.height+.15,track.id+' taller than contact bound '+y);
          min=Math.min(min,a);max=Math.max(max,a);
        }
        for(let k=0;k<coverage.length;k++){
          const across=((k+.5)/coverage.length*2-1)*h.halfAcross;
          coverage[k] ||= across>=min&&across<=max;
        }
      }
      assert.ok(coverage.filter(Boolean).length>=9,track.id+' contact width visually unmatched');
    }
    for(const mesh of art.children){mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();}
  }
});
