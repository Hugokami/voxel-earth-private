// Original decorative turbine, floor-level marker posts and warm practical
// fixtures for Quick Metropolis's opt-in Meridian Lightworks landmark.
import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

const MATTE=0x253638,STEEL=0x4f6667,RIM=0x172626,MILLED=0x8ea19c;
const BRASS=0xb37943,GOLD=0xdc9c51,WARM=0xffc775,AMBER=0xffad51;
const MAX_RENDER_RANGE=112,SPIN_RANGE=42,TAU=Math.PI*2;
const floorColors=[[0x1e2324,0x303f3c,0x56716b],[0x232928,0x485952,0x748883]];
const defaultHooks=Object.freeze({
  markers:Object.freeze([{x:106.5,y:18,z:29.93},{x:114.5,y:18,z:29.93}]),
  lights:Object.freeze([21.48,28.48].flatMap(y=>[107.5,126.5].flatMap(x=>[
    {x,y,z:34.075,yaw:0},{x,y,z:50.925,yaw:Math.PI}
  ])))
});

const pose=(x=0,y=0,z=0,yaw=0)=>new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z);
export function createMeridianLightworksArt({turbine,switch:consoleAt,markers=defaultHooks.markers,lights=defaultHooks.lights}){
  const group=new T.Group();
  group.name='Meridian Lightworks Art';
  let closed=false,lastPower=null,lensStart=0,lensCount=0;
  const opaque=[],lamps=[],spin=[];
  const dummy=new T.Object3D(),rgb=new T.Color();
  const root=pose(turbine.x,turbine.y,turbine.z,turbine.yaw);
  function part(list,geometry,color,x,y,z,rx=0,ry=0,rz=0,frame=root){
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();
    geometry.applyMatrix4(dummy.matrix);
    if(frame)geometry.applyMatrix4(frame);
    rgb.setHex(color);
    const vertex=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<vertex.length;i+=3)rgb.toArray(vertex,i);
    geometry.setAttribute('color',new T.BufferAttribute(vertex,3));
    // Bake all materials from color-only shapes; indexed form lets the
    // one-time merge accept both extrusion and primitive templates.
    if(!geometry.index)geometry.setIndex(Array.from({length:geometry.attributes.position.count},(_,i)=>i));
    list.push(geometry);
  }
  const box=(list,color,w,h,d,x,y,z,rx=0,rz=0,frame=root)=>
    part(list,new T.BoxGeometry(w,h,d),color,x,y,z,rx,0,rz,frame);
  const cylinder=(list,color,r1,r0,depth,n,x,y,z,open=false,frame=root)=>
    part(list,new T.CylinderGeometry(r1,r0,depth,n,1,open),color,x,y,z,Math.PI/2,0,0,frame);
  const ring=(list,color,r,w,n,x,y,z,frame=root)=>
    part(list,new T.TorusGeometry(r,w,4,n),color,x,y,z,0,0,0,frame);

  // Layered foundation and folded support saddles. Their dark/light facets
  // remain readable in ordinary map lighting, with no new shadow sources.
  box(opaque,MATTE,3.64,.27,5.16,0,.135,-.06);
  box(opaque,STEEL,3.53,.055,4.99,0,.274,-.06);
  for(const side of [-1,1]){
    box(opaque,RIM,.21,.53,3.32,side*1.39,.54,.17);
    box(opaque,STEEL,.39,.83,1.05,side*1.04,.81,-1.08,0,-side*.25);
    box(opaque,STEEL,.39,.83,1.05,side*1.04,.81,1.15,0,-side*.25);
    box(opaque,BRASS,.32,.17,.82,side*1.20,.57,-1.08);
    box(opaque,BRASS,.32,.17,.82,side*1.20,.57,1.15);
    box(lamps,AMBER,.030,.052,.70,side*1.62,.405,-1.32);
  }
  // Drum tapers toward the rear and steps through three heavy-looking bands.
  // Front stays open so the player sees the decorative rotor and deep recess.
  const YC=1.98;
  cylinder(opaque,STEEL,1.30,1.46,2.61,20,0,YC,.23,true);
  cylinder(opaque,MATTE,1.14,1.29,.61,20,0,YC,1.48);
  cylinder(opaque,RIM,.83,1.10,.30,16,0,YC,1.91);
  cylinder(opaque,STEEL,.52,.80,.26,14,0,YC,2.15);
  cylinder(opaque,BRASS,.38,.51,.16,14,0,YC,2.31);
  cylinder(opaque,RIM,1.44,1.43,.28,20,0,YC,-.82,true);
  cylinder(opaque,MATTE,1.355,1.405,.30,20,0,YC,-1.055,true);
  ring(opaque,MILLED,1.445,.091,20,0,YC,-1.205);
  ring(opaque,BRASS,1.292,.071,20,0,YC,-1.235);
  ring(opaque,RIM,1.118,.045,16,0,YC,-.98);
  ring(opaque,MILLED,1.34,.050,16,0,YC,.95);
  cylinder(opaque,RIM,1.243,1.243,.055,16,0,YC,-.72);
  for(let n=0;n<8;n++){
    const a=(n+.5)*TAU/8,x=Math.cos(a),y=Math.sin(a);
    cylinder(opaque,RIM,.105,.094,.073,6,x*1.41,YC+y*1.41,-1.297);
    if(n%2===0)box(lamps,WARM,.094,.052,.025,x*1.196,YC+y*1.196,-1.273,0,a);
  }
  for(const side of [-1,1]){
    box(opaque,MATTE,.24,.34,1.43,side*1.26,2.23,.67,0,side*.16);
    box(opaque,MILLED,.102,.12,1.22,side*1.405,2.26,.67,0,side*.16);
    for(let n=0;n<4;n++)box(opaque,floorColors[n%2][1],.059,.174,.085,side*1.419,2.25,.20+n*.24,0,-side*.3);
  }
  box(opaque,MATTE,.78,.38,.76,0,3.26,.47);
  box(opaque,STEEL,.70,.115,.69,0,3.47,.47);
  box(lamps,AMBER,.36,.025,.092,0,3.535,.40);

  // Nine curved artist-made vanes sit behind the front rim. One simple
  // phase animation spins this entire opaque mesh, not each blade.
  for(let n=0;n<9;n++){
    const blade=new T.Shape();
    blade.moveTo(.27,-.039);blade.lineTo(.62,-.128);
    blade.lineTo(1.096,-.141);blade.lineTo(1.168,-.056);blade.lineTo(.923,.159);
    blade.lineTo(.511,.143);blade.lineTo(.266,.055);blade.closePath();
    const raw=new T.ExtrudeGeometry(blade,{steps:1,depth:.052,bevelEnabled:false,curveSegments:1});
    const g=mergeVertices(raw);raw.dispose();
    part(spin,g,n%3===0?GOLD:BRASS,0,0,-.016,0,0,n*TAU/9,null);
  }
  cylinder(spin,STEEL,.385,.458,.19,14,0,0,-.055,false,null);
  cylinder(spin,GOLD,.284,.332,.096,12,0,0,-.178,false,null);
  cylinder(spin,RIM,.184,.185,.065,12,0,0,-.233,false,null);

  // Narrow amber bars read from the approach without filling the entrance or
  // adding particle overlays, textures, light objects, or shadow draw calls.
  for(const {x,y,z,yaw=0} of markers){
    const m=pose(x,y,z,yaw);
    box(opaque,RIM,.54,2.58,.123,0,1.71,0,0,0,m);
    box(opaque,MILLED,.64,.28,.17,0,3.04,-.013,0,0,m);
    box(opaque,BRASS,.58,.12,.16,0,.395,-.023,0,0,m);
    box(lamps,WARM,.182,1.68,.026,0,1.637,-.076,0,0,m);
    box(lamps,AMBER,.32,.105,.025,0,3.04,-.106,0,0,m);
  }
  for(const {x,y,z,yaw=0} of lights){
    const m=pose(x,y,z,yaw);
    box(opaque,MATTE,.84,.22,.102,0,0,.035,0,0,m);
    box(opaque,BRASS,.63,.118,.072,0,0,.095,0,0,m);
    box(lamps,WARM,.57,.046,.022,0,0,.141,0,0,m);
  }

  // Readable, world-anchored switch marker. Its lamp is part of the same
  // practical-fixture batch; power only updates those retained vertices.
  if(consoleAt&&[consoleAt.x,consoleAt.y,consoleAt.z].every(Number.isFinite)){
    const m=pose(consoleAt.x,consoleAt.y,consoleAt.z,consoleAt.yaw);
    box(opaque,RIM,.62,.12,.49,0,-1.14,0,0,0,m);
    box(opaque,STEEL,.25,1.045,.24,0,-.58,0,0,0,m);
    box(opaque,MATTE,.61,.36,.35,0,-.03,-.017,-.14,0,m);
    box(opaque,MILLED,.64,.073,.38,0,.163,-.012,-.14,0,m);
    box(opaque,RIM,.50,.228,.061,0,-.019,-.205,0,0,m);
    box(opaque,BRASS,.11,.086,.044,0,-.056,-.249,0,0,m);
    lensStart=lamps.reduce((sum,g)=>sum+g.attributes.position.count,0);
    box(lamps,0x72695c,.341,.068,.024,0,.055,-.245,0,0,m);
    lensCount=lamps.at(-1).attributes.position.count;
  }

  function batch(parts,material,name){
    const geometry=mergeGeometries(parts);
    for(const p of parts)p.dispose();
    geometry.computeBoundingSphere();
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=false;
    group.add(mesh);return mesh;
  }
  batch(opaque,new T.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.26}),'Lightworks structure and fixtures');
  const lightBatch=batch(lamps,new T.MeshBasicMaterial({vertexColors:true}),'Lightworks amber lamps');
  const rotor=batch(spin,new T.MeshStandardMaterial({vertexColors:true,
    roughness:.58,metalness:.36,emissive:0x462609,emissiveIntensity:.14}),'Lightworks turbine rotor');
  // A child group describes the fixed world orientation; the rotor itself
  // will only change one local angle, whatever yaw the landmark uses.
  const rotorMount=new T.Group();rotorMount.name='Lightworks turbine spindle';
  rotorMount.position.set(turbine.x,turbine.y+YC,turbine.z);
  rotorMount.rotation.y=turbine.yaw??0;
  rotorMount.translateZ(-1.08);
  group.add(rotorMount);rotorMount.add(rotor);

  function update(dt,enabled=false,viewer=null){
    if(closed)return false;
    const distance=viewer?Math.hypot(viewer.x-turbine.x,viewer.z-turbine.z):0;
    group.visible=distance<MAX_RENDER_RANGE;
    if(!group.visible)return false;
    const active=enabled===true;
    if(lastPower!==active){
      rotor.material.emissiveIntensity=active?.62:.14;lastPower=active;
      if(lensCount){
        const colors=lightBatch.geometry.attributes.color;
        rgb.setHex(active?WARM:0x72695c);
        for(let i=lensStart;i<lensStart+lensCount;i++)colors.setXYZ(i,rgb.r,rgb.g,rgb.b);
        colors.clearUpdateRanges();colors.addUpdateRange(lensStart*3,lensCount*3);colors.needsUpdate=true;
      }
    }
    if(active&&distance<SPIN_RANGE&&Number.isFinite(dt)&&dt>0)
      rotor.rotation.z=(rotor.rotation.z-Math.min(dt,.066)*1.45)%TAU;
    return true;
  }
  return {group,update,dispose(){
    if(closed)return;
    closed=true;
    group.removeFromParent();
    group.traverse(node=>{
      if(node.isMesh){node.geometry.dispose();node.material.dispose();}
    });
    group.clear();
  }};
}
