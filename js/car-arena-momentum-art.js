import * as T from 'three';
import {ARENA_MOMENTUM_GATES} from './car-arena-momentum.js';

const DARK=0x29334c,MARK=0xb799f3,NEXT=0xf0deff;

// Flat, paint-like shapes in a single static batch. Mark the gate span
// without building an arch that looks like a collider or blocks visibility.
export function createArenaMomentumArt(group,driveY){
  const geometry=new T.BoxGeometry();
  const material=new T.MeshBasicMaterial({toneMapped:false});
  const marks=new T.InstancedMesh(geometry,material,9*ARENA_MOMENTUM_GATES.length);
  marks.name='Arena Momentum gates';
  const color=new T.Color(),part=new T.Object3D(),ranges=new Map();
  let index=0,pointing=null;
  function add(g,x,z,w,d,angle=0){
    part.position.set(g.x+x,driveY+.045,g.z+z);part.rotation.set(0,angle,0);
    part.scale.set(w,.028,d);part.updateMatrix();
    marks.setMatrixAt(index,part.matrix);marks.setColorAt(index++,color.setHex(DARK));
  }
  for(const gate of ARENA_MOMENTUM_GATES){
    add(gate,0,0,gate.halfWidth*2,gate.halfDepth*1.84);
    const begin=index;
    for(const sign of [-1,1]){
      add(gate,sign*(gate.halfWidth-.22),0,.22,1.36);
      for(const [offset,angle] of [[0,.95],[.58,-.95],[1.16,.95]])add(gate,sign*(.29+offset),0,.15,.68,sign*angle);
    }
    ranges.set(gate.id,[begin,index]);
  }
  marks.count=index;marks.instanceMatrix.needsUpdate=true;marks.computeBoundingSphere();
  group.add(marks);
  function sync(next=null){
    if(next===pointing)return;
    for(const [id,[begin,end]] of ranges){
      if(id!==next&&id!==pointing)continue;
      const tint=color.setHex(id===next?NEXT:MARK);
      for(let i=begin;i<end;i++)marks.setColorAt(i,tint);
    }
    marks.instanceColor.needsUpdate=true;
    pointing=next;
  }
  for(const [begin,end] of ranges.values()){
    const tint=color.setHex(MARK);
    for(let i=begin;i<end;i++)marks.setColorAt(i,tint);
  }
  marks.instanceColor.needsUpdate=true;
  return {sync,dispose(){group.remove(marks);marks.dispose();geometry.dispose();material.dispose();}};
}
