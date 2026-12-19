import * as T from 'three';

// Two fixed endpoints in world space, never a speed-linked ribbon.
export function pixelBlinkArt(parent,light=()=>false){
  const count=32,mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false});
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,count);
  mesh.name='Pixel Blink departure and arrival';mesh.visible=false;mesh.frustumCulled=false;
  parent.add(mesh);
  const dummy=new T.Object3D(),colors=[0x6dfaff,0xcfb1ff,0x9b58ff,0xeafcff].map(v=>new T.Color(v));
  let trip=null,yaw=0;
  function trigger(plan,angle){trip=plan;yaw=angle;}
  function update(energy){
    if(!trip||!(energy>0)){mesh.visible=false;if(!(energy>0))trip=null;return;}
    let n=0;
    const per=light()?8:16,t=1-energy;
    for(const [i,p] of [trip.from,trip.to].entries())for(let j=0;j<per;j++){
      const a=j*Math.PI*2/per+(.4+i*.3)*t,rad=(i?1.2:1.7)+(i?-.28:1.8)*t;
      const sx=Math.cos(a)*rad,sz=Math.sin(a)*rad;
      dummy.position.set(p.x+sx,p.y+.42+(j%4)*.24*(i?1-t:.5+t),p.z+sz);
      dummy.rotation.set(t*.4,yaw+a,t*.3);
      dummy.scale.set(.17+.09*(j%3),.18+(1-t)*.46*(1+j%3)*.34,.17);
      dummy.updateMatrix();mesh.setMatrixAt(n,dummy.matrix);mesh.setColorAt(n++,colors[(j+i)%4]);
    }
    mat.opacity=energy*.88;mesh.count=n;mesh.visible=true;
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
  }
  return {trigger,update};
}
