import * as THREE from 'three';

const SLOTS=4,PARTS=48;
const fire=[0xfff2a8,0xffab43,0xff762a,0xf3511d].map(c=>new THREE.Color(c));
const smoke=[0x50474a,0x686168,0x796c64].map(c=>new THREE.Color(c));
const soft=new THREE.Color(0xbc7346);
const phase=(i,k)=>((i*137+k*73)%997)/997;

export function createCreativeBlastFx(scene){
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial({
    color:0xffffff,toneMapped:false
  }),SLOTS*PARTS);
  mesh.name='Creative blast effects';mesh.visible=false;mesh.frustumCulled=false;mesh.count=0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0,soft);mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  const effects=Array.from({length:SLOTS},()=>({time:Infinity}));
  const dummy=new THREE.Object3D();
  let next=0;
  function show(x,y,z,r,{reduced=false,low=false}={}){
    if(![x,y,z,r].every(Number.isFinite)||r<=0)return;
    Object.assign(effects[next++%SLOTS],{x,y,z,r:Math.min(r,8),time:0,reduced,low});
  }
  function reset(){
    if(!next)return;
    for(const e of effects)e.time=Infinity;
    mesh.count=0;mesh.visible=false;next=0;
  }
  function tick(dt){
    if(effects.every(e=>e.time>=1.3)){if(mesh.visible){mesh.count=0;mesh.visible=false;}return;}
    let n=0;
    const part=(e,x,y,z,size,angle,color)=>{
      if(size<=.03)return;
      dummy.position.set(e.x+x,e.y+y,e.z+z);
      dummy.rotation.set(0,angle,0);dummy.scale.setScalar(size);dummy.updateMatrix();
      mesh.setMatrixAt(n,dummy.matrix);mesh.setColorAt(n++,color);
    };
    for(const e of effects){
      const t=e.time;
      if(t>=1.3)continue;
      e.time+=dt;
      const r=e.r;
      if(e.reduced){
        // A short, stationary warm outline; no expanding particles or flash.
        if(t<.48)for(let i=0;i<12;i++){
          const a=i*Math.PI/6;
          part(e,Math.cos(a)*r*.61,.38,Math.sin(a)*r*.61,.21*r,a,soft);
        }
        continue;
      }
      if(t<.43){
        const u=t/.43,rad=r*(.2+.84*u);
        const ring=e.low?10:16;
        for(let i=0;i<ring;i++){
          const a=i*2*Math.PI/ring;
          part(e,Math.cos(a)*rad,.22,Math.sin(a)*rad,r*.20*(1-u),a,fire[2]);
        }
      }
      const flames=e.low?8:18;
      if(t<.61){
        const u=t/.61;
        for(let i=0;i<flames;i++){
          const a=i*2.39996,s=.23+phase(i,1)*.68;
          const rad=r*s*(.16+.98*u),y=r*(.11+phase(i,2)*.76)*(u+.14);
          part(e,Math.cos(a)*rad,y,Math.sin(a)*rad,r*(.28+.23*phase(i,4))*(1-u),a+t,fire[(i+Math.floor(u*3))%4]);
        }
      }
      if(t>=.1){
        const u=(t-.1)/1.2,cloud=e.low?7:12;
        for(let i=0;i<cloud;i++){
          const a=i*2.39996,s=.14+phase(i,2)*.58;
          const rad=r*s*(.45+.58*u),y=r*(.17+phase(i,3)*.77)*(.35+u);
          part(e,Math.cos(a)*rad,y,Math.sin(a)*rad,r*(.27+.26*phase(i,4))*(1-u),a,smoke[i%3]);
        }
      }
    }
    mesh.count=n;mesh.visible=n>0;
    if(n){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
  }
  return {show,tick,reset};
}
