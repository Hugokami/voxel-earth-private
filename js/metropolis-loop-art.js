import * as THREE from 'three';
import {METRO_LOOP_HALF_WIDTH,metroLoopCurves} from './metropolis-loop.js';

function ribbon(strip,offset,half,y,depth,mat,name){
  const points=[];
  const edge=(p,t,height)=>[p.x-p.dz*t,height,p.z+p.dx*t];
  const quad=(a,b,c,d)=>points.push(...a,...b,...c,...a,...c,...d);
  for(const {a,b} of strip){
    const l=offset-half,r=offset+half;
    const al=edge(a,l,y),ar=edge(a,r,y),bl=edge(b,l,y),br=edge(b,r,y);
    quad(ar,br,bl,al);
    quad(al,bl,edge(b,l,y-depth),edge(a,l,y-depth));
    quad(br,ar,edge(a,r,y-depth),edge(b,r,y-depth));
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,mat);mesh.name=name;mesh.receiveShadow=true;
  return mesh;
}

export function makeMetropolisLoopArt(floor){
  const scene=new THREE.Group();scene.name='Metropolis coastal loop structures';
  const concrete=new THREE.MeshStandardMaterial({color:0x475461,roughness:.91,side:THREE.DoubleSide});
  const sleepers=new THREE.MeshStandardMaterial({color:0x65594c,roughness:.91});
  const steel=new THREE.MeshStandardMaterial({color:0xb7d0db,roughness:.43,metalness:.53,side:THREE.DoubleSide});
  const pierMaterial=new THREE.MeshStandardMaterial({color:0x66757a,roughness:.84});
  const unit=new THREE.BoxGeometry(1,1,1),d=new THREE.Object3D();
  for(const [terminal,strip] of metroLoopCurves()){
    const bridge=new THREE.Group();bridge.name=terminal+' turnaround';
    bridge.add(ribbon(strip,0,METRO_LOOP_HALF_WIDTH,19.97,.56,concrete,'Continuous ballast deck'));
    for(const gauge of [-1,1])bridge.add(ribbon(strip,gauge,.075,20.09,.1,steel,'Continuous rail'));
    const ties=new THREE.InstancedMesh(unit,sleepers,strip.length);ties.name='Turnaround sleepers';
    const pillars=new THREE.InstancedMesh(unit,pierMaterial,Math.ceil(strip.length/6));pillars.name='Grounded support piers';
    let count=0;
    strip.forEach(({mid:p},i)=>{
      d.rotation.set(0,p.yaw,0);d.position.set(p.x,20.015,p.z);d.scale.set(.22,.09,2.68);d.updateMatrix();
      ties.setMatrixAt(i,d.matrix);
      if(i%6)return;
      const ground=floor(p.x,p.z);
      if(!Number.isFinite(ground)||ground>=19.35)return;
      const h=19.55-ground+.16;
      d.position.set(p.x,19.55-h/2,p.z);d.scale.set(1.7,h,2.05);d.updateMatrix();
      pillars.setMatrixAt(count++,d.matrix);
    });
    pillars.count=count;ties.instanceMatrix.needsUpdate=true;pillars.instanceMatrix.needsUpdate=true;
    ties.computeBoundingSphere();if(count)pillars.computeBoundingSphere();
    bridge.add(ties);if(count)bridge.add(pillars);
    scene.add(bridge);
  }
  scene.visible=false;
  return scene;
}
