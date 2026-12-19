import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,PerspectiveCamera,Quaternion,Vector3} from 'three';
import {garageVehicleFrame,garageVehicleOrbitDistance} from './js/garage-showroom.js';

// Source geometry accessor bounds, with actual authored node transforms and Garage horizontal normalization.
function packedEnvelope(name,target,yaw=0){
  const data=readFileSync(new URL('./assets/models/'+name+'.glb',import.meta.url));
  const g=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
  const b=new Box3(),v=a=>new Vector3().fromArray(a);
  const walk=(id,parent)=>{
    const n=g.nodes[id],m=new Matrix4();
    if(n.matrix)m.fromArray(n.matrix);
    else m.compose(v(n.translation??[0,0,0]),new Quaternion().fromArray(n.rotation??[0,0,0,1]),v(n.scale??[1,1,1]));
    m.premultiply(parent);
    for(const mesh of g.meshes[n.mesh]?.primitives??[]){
      const a=g.accessors[mesh.attributes.POSITION];
      if(a?.min&&a?.max)b.union(new Box3(v(a.min),v(a.max)).applyMatrix4(m));
    }
    for(const child of n.children??[])walk(child,m);
  };
  for(const root of g.scenes[g.scene??0].nodes)walk(root,new Matrix4());
  const dim=b.getSize(new Vector3());
  if(dim.x>dim.z*1.15)yaw+=Math.PI*.5;
  if(yaw)b.applyMatrix4(new Matrix4().makeRotationY(yaw));
  b.getSize(dim).multiplyScalar(target/Math.max(dim.x,dim.z));
  assert.ok(dim.x>0&&dim.y>0&&dim.z>0,name);
  return new Box3(new Vector3(-dim.x/2,.02,-dim.z/2),new Vector3(dim.x/2,dim.y+.02,dim.z/2));
}

test('Garage fits real Phantom, collector, plane and Tank GLB envelopes through narrow and wide drags',()=>{
  const subject=[
    ['phantom',packedEnvelope('car_phantom',4.9),'car'],
    ['concept/collector paint',packedEnvelope('car_concept',4.6),'car'],
    ['ferrari',packedEnvelope('ferrari',4.6),'car'],
    ['Gold Edition McLaren',packedEnvelope('mclaren_p1',4.6,Math.PI),'car'],
    ['large plane',packedEnvelope('transport_a380',5.4),'plane'],
    ['tank',packedEnvelope('tank_bastion',6.8),'tank']
  ];
  for(const [label,b,kind] of subject){
    const frame=garageVehicleFrame(b,kind);
    const corners=[b.min.x,b.max.x].flatMap(x=>[b.min.y,b.max.y].flatMap(y=>
      [b.min.z,b.max.z].map(z=>new Vector3(x,y,z))));
    for(const aspect of [.40,.55,.91,1.50,2.30])for(const pitch of [.06,.20,.55,.85]){
      const cam=new PerspectiveCamera(42,aspect,.08,240),distance=garageVehicleOrbitDistance(frame,42,aspect,pitch);
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        cam.position.copy(frame.center).addScaledVector(new Vector3(Math.sin(a)*Math.cos(pitch),Math.sin(pitch),Math.cos(a)*Math.cos(pitch)),distance);
        cam.lookAt(frame.center);cam.updateMatrixWorld();
        let right=0;
        for(const point of corners){
          const q=point.clone().project(cam);
          right=Math.max(Math.abs(q.x),right);
          assert.ok(Math.abs(q.x)<.84&&Math.abs(q.y)<.84&&Math.abs(q.z)<1,[label,aspect,pitch,q.toArray()]);
        }
        if(aspect===.55&&pitch===.20&&i===4&&kind==='car')assert.ok(right>.52,[label,right,'too small']);
      }
    }
  }
});
test('the neutral studio has one cheap sweep, one-time lighting bake, no live probes and DPR-safe resize',()=>{
  const source=readFileSync(new URL('./js/garage-showroom.js',import.meta.url),'utf8');
  const init=source.split('function initShowroom()')[1].split('function loadGLBWithProgress')[0];
  const loop=source.split('function loop(time)')[1].split('function open(tab')[0];
  assert.equal(source.match(/new THREE\.PlaneGeometry\(140,140\)/g)?.length,1);
  assert.equal(init.match(/pmrem\.fromEquirectangular\(env\)/g)?.length,1);
  assert.match(init,/if \(garRenderer\) return/);
  assert.doesNotMatch(source,/TorusGeometry|neonRing|shadowMap\.enabled|CubeCamera|Reflector/);
  assert.match(loop,/if\(w!==viewW\|\|h!==viewH\)/);
  assert.match(loop,/!garDrag&&!reducedMotion\.matches/);
  assert.doesNotMatch(loop,/\.setFromObject\(|PMREMGenerator|cvs\.width\s*!==/);
  assert.match(source,/studioBounds\.makeEmpty\(\);[\s\S]+garStage\.traverseVisible/);
});
test('loading placeholder continues to use a defined studio material',()=>{
  const sceneText=readFileSync(new URL('./js/garage-showroom.js',import.meta.url),'utf8');
  const placeholder=sceneText.slice(sceneText.indexOf('function makeHoloPlaceholder('),sceneText.indexOf('function initShowroom('));
  assert.match(placeholder,/const wireMat = new THREE\.MeshBasicMaterial/);
  assert.equal([...placeholder.matchAll(/ProfileGeometry\([^)]*\), wireMat\)/g)].length,4);
  assert.doesNotMatch(placeholder,/glowMat/);
});

