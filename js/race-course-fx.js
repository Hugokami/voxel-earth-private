import * as T from 'three';

export const RACE_COURSE_FX_CAPACITY = 24;
const MIN_DT = 0;
const MAX_DT = .075;
const MAX_STEP_SQ = 20 * 20;

// Color and silhouette identify the surface. The existing Shift trail is a separate effect.
function profile(colors, size, cruise, drift, life, rise, scatter, minimumSpeed) {
  return Object.freeze({ colors:Object.freeze(colors), size:Object.freeze(size), cruise, drift, life, rise, scatter, minimumSpeed });
}
const profiles = Object.freeze({
  apex_gp: profile([0xb48d62, 0x947350, 0x9d805c], [.30,.15,.31], 8, 14, .45,.52,1.00, 11),
  neon_tokyo: profile([0x758aa2, 0x68738f, 0x8a91a7], [.20,.10,.50], 7, 12, .40,.22,.70, 14),
  harbor_drift: profile([0x669591, 0x879f9b, 0x946e55], [.17,.32,.24], 0, 15, .49,.89,1.55, 10),
  skyline_hyper: profile([0xb5d4dc, 0x89b5c5, 0xa3bdcc], [.35,.10,.26], 8, 13, .58,.37,.86, 16),
  ridge: profile([0xb37653, 0xa67249, 0xb99264], [.29,.13,.34], 7, 13, .41,.42,1.30, 12),
  aurora: profile([0x63a6a0, 0x8198b9, 0x707ec1], [.12,.13,.75], 8, 11, .48,.16,.46, 19),
  lantern_market: profile([0xb59261, 0x958367, 0x799890], [.21,.10,.29], 0, 9, .32,.31,.67, 14),
  caldera_coast: profile([0x81716c,0x6f6460,0xa58c76], [.24,.13,.21], 5, 9, .42,.39,.80,15),
});
export function raceCourseFxProfile(courseId) {
  return typeof courseId === 'string' && Object.hasOwn(profiles,courseId) ? profiles[courseId] : null;
}
function enabled(value) { return typeof value === 'function' ? Boolean(value()) : Boolean(value); }
function emptyFx() { return { update(){}, dispose(){} }; }

/**
 * Optional visual-only wheel effects. Speed is m/s; positive travel only. Yaw is
 * the controller's travel heading; the controller owns registration and disposal.
 * Dynamic graphics and motion preferences can be supplied as getters.
 */
export function makeRaceCourseFx({scene,courseId,lowGraphics=false,reducedMotion=false}={}) {
  const spec=raceCourseFxProfile(courseId);
  if (!spec || !scene?.add) return emptyFx();
  const {colors,size,life,rise,scatter}=spec;
  // Slots and transforms are allocated once, not every tick. Geometry is lazy so
  // Low/reduced-motion sessions spend no renderer resources until enabled.
  const slots=Array.from({length:RACE_COURSE_FX_CAPACITY},()=>({
    age:0, life:0, x:0,y:0,z:0, vx:0,vy:0,vz:0, yaw:0, roll:0, scale:0,tint:0,
  }));
  const transform=new T.Object3D();
  const tints=colors.map(color=>new T.Color(color));
  let mesh=null, disposed=false, head=0, phase=0, nextSide=1;
  let lastX=0,lastY=0,lastZ=0, havePosition=false;
  let seed=0x5bd1e995;
  function random() {
    // Independent of the game's RNG; drawing effects must not change a race.
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function initMesh() {
    if (mesh) return mesh;
    const geometry=new T.BoxGeometry(1,1,1);
    const material=new T.MeshBasicMaterial({
      color:0xffffff, transparent:true, opacity:.64, depthWrite:false, toneMapped:true,
    });
    mesh=new T.InstancedMesh(geometry,material,RACE_COURSE_FX_CAPACITY);
    mesh.name='Race course wheel FX';
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count=0;
    mesh.visible=false;
    mesh.frustumCulled=false; // Instances move in world-space away from scene origin.
    mesh.raycast=()=>{}; // Never intercept a pointer or any gameplay ray.
    // Allocate instance colors before first rendering; every visible slot is tinted.
    mesh.setColorAt(0,tints[0]);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }
  function clear() {
    for (const q of slots) q.life=0;
    phase=0;
    havePosition=false;
    if (mesh) { mesh.count=0; mesh.visible=false; }
  }
  function emit(position,yaw,strength) {
    const q=slots[head];
    head=(head+1)%slots.length;
    const s=Math.sin(yaw), c=Math.cos(yaw);
    const side=nextSide;
    nextSide=-nextSide;
    const lateral=side*(.65+random()*.22);
    const trail=1.20+random()*.38;
    q.x=position.x+s*trail+c*lateral;
    q.y=position.y+.18+random()*.13;
    q.z=position.z+c*trail-s*lateral;
    const sideways=side*scatter*(.32+random()*.78);
    const rear=.25+random()*.66;
    q.vx=s*rear+c*sideways;
    q.vy=rise*(.68+random()*.69);
    q.vz=c*rear-s*sideways;
    q.yaw=yaw+(random()-.5)*.7;
    q.roll=(random()-.5)*.65;
    q.scale=(.74+random()*.36)*(.85+.16*strength);
    q.tint=Math.floor(random()*tints.length);
    q.age=0;
    q.life=life*(.82+random()*.32);
  }
  function update({position,yaw,speed,drift=false,shift=false,braking=false,readabilityZone=false,dt}={}) {
    if (disposed) return;
    if (enabled(lowGraphics)||enabled(reducedMotion)||shift||readabilityZone||(braking&&!drift)) {
      clear();
      return;
    }
    if (!position||!Number.isFinite(position.x)||!Number.isFinite(position.y)||!Number.isFinite(position.z)||
        !Number.isFinite(yaw)||!Number.isFinite(speed)||!Number.isFinite(dt)||dt<=MIN_DT) {
      clear();
      return;
    }
    const x=position.x,y=position.y,z=position.z;
    if (havePosition&&(x-lastX)**2+(y-lastY)**2+(z-lastZ)**2>MAX_STEP_SQ) clear();
    havePosition=true;lastX=x;lastY=y;lastZ=z;
    const step=Math.min(dt,MAX_DT);
    let count=0;
    const rate=drift?spec.drift:spec.cruise;
    const strength=Math.max(0,Math.min(1,(speed-spec.minimumSpeed)/24));
    if (rate>0&&speed>spec.minimumSpeed) {
      phase+=step*rate*(.52+.48*strength);
      if (phase>=1) {
        phase%=1;
        emit(position,yaw,strength);
        initMesh();
      }
    } else phase=0;
    if (!mesh) return;
    for (const q of slots) {
      if (!q.life) continue;
      q.age+=step;
      if (q.age>=q.life) { q.life=0; continue; }
      const u=q.age/q.life;
      const scale=q.scale*(1-.74*u);
      transform.position.set(q.x+q.vx*q.age,q.y+q.vy*q.age,q.z+q.vz*q.age);
      transform.rotation.set(0,q.yaw,q.roll*q.age);
      transform.scale.set(size[0]*scale,size[1]*scale,size[2]*scale);
      transform.updateMatrix();
      mesh.setMatrixAt(count,transform.matrix);
      mesh.setColorAt(count,tints[q.tint]);
      count++;
    }
    mesh.count=count;
    mesh.visible=count>0;
    if (count) {
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
  }
  function dispose() {
    if (disposed) return;
    disposed=true;
    if (!mesh) return;
    mesh.removeFromParent();
    mesh.dispose(); // Frees instance buffers tracked by the renderer.
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh=null;
  }
  return { update, dispose };
}
