import * as THREE from 'three';
import { beds, factoryWindows } from './archive-world.js';

const growTime = 12000;
const baseFeeds = factoryWindows.map(([x,y,z])=>({x,y,z,angle:0}));
export function freshArchive() {
  return { seeds:[false,false,false], harvested:[false,false,false], growth:[0,0,0], lit:-1, since:0, windows:[] };
}
export function readArchive(data) {
  const state=freshArchive();
  if(!data) return state;
  beds.forEach((_,i)=>{
    state.harvested[i]=data.harvested?.[i]===true;
    state.seeds[i]=data.seeds?.[i]===true;
    state.growth[i]=Math.max(0,Math.min(growTime,Number(data.growth?.[i])||0));
  });
  if(state.seeds[data.lit] && Number.isFinite(data.since)) {
    state.lit=data.lit; state.since=data.since;
  }
  state.windows=(Array.isArray(data.windows)?data.windows:[]).filter(p=>p&&[p.x,p.y,p.z].every(Number.isInteger)&&Number.isFinite(p.angle));
  return state;
}
export function createArchive({scene,renderer,sky,water,B,getBlock,state,save,prompt,award,beetle,remoteChunks}) {
  const group=new THREE.Group();
  scene.add(group);
  const metal=new THREE.MeshStandardMaterial({color:0x94b1c0,metalness:.78,roughness:.28});
  const gold=new THREE.MeshStandardMaterial({color:0xffc16c,emissive:0xdf7923,emissiveIntensity:.42,metalness:.46,roughness:.25});
  const jewel=new THREE.MeshPhysicalMaterial({color:0x69f6ca,roughness:.22,metalness:.25,emissive:0x146f53,clearcoat:1});
  function ring(parent,radius,tube,mat) {
    const mesh=new THREE.Mesh(new THREE.TorusGeometry(radius,tube,8,80),mat);
    parent.add(mesh);return mesh;
  }
  const orrery=new THREE.Group();orrery.position.set(402.5,40,121.5);group.add(orrery);
  const rings=[ring(orrery,7,.19,metal),ring(orrery,5.7,.11,gold),ring(orrery,4.2,.14,metal)];
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(1.8,0),gold);orrery.add(core);
  const crown=new THREE.Group();crown.position.set(375.5,59,117.5);group.add(crown);
  for(let i=0;i<3;i++){
    const rim=ring(crown,5-i*.6,.09,i===1?gold:metal);
    rim.rotation.x=Math.PI/2;rim.position.y=i*.8;
  }
  const prism=new THREE.Mesh(new THREE.OctahedronGeometry(2),jewel);
  prism.scale.y=2.5;prism.position.y=2;crown.add(prism);
  function plaque(title,subtitle,x,y,z,w) {
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=176;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#132a31';ctx.fillRect(0,0,768,176);
    ctx.fillStyle='#76e1c1';ctx.fillRect(0,0,9,176);
    ctx.font='bold 52px sans-serif';ctx.fillText(title,30,74);
    ctx.fillStyle='#cce7df';ctx.font='30px sans-serif';ctx.fillText(subtitle,32,134);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(w,w*176/768),new THREE.MeshBasicMaterial({map:tex}));
    sign.position.set(x,y,z);group.add(sign);
  }
  plaque('SEED ARCHIVE','Vault access · descend the central steps',344.5,31.2,140.02,8);
  plaque('MERIDIAN SPIRE','East promenade · Orbit Hall →',375.5,24.2,124,6);
  plaque('ORBIT HALL','Transit observation gallery',402.5,27,133,6);
  beds.forEach(b=>plaque(b.name.toUpperCase(),'Collect capsule · light bed · harvest',b.x+.5,23.7,114.9,5.3));
  // Thin secondary leaves, folded down the midrib, break up the canopy silhouette.
  for(let i=0;i<7;i++) {
    const blade=new THREE.Shape();
    blade.moveTo(0,0);blade.bezierCurveTo(-2,.8,-2.5,3.3,0,7);
    blade.bezierCurveTo(1.6,4.2,2.2,1.4,0,0);
    const leaf=new THREE.Mesh(new THREE.ExtrudeGeometry(blade,{depth:.10,bevelEnabled:false,curveSegments:8}),jewel);
    const t=i/7;
    leaf.position.set(338+t*11,29+t*15,127+t*6);
    leaf.rotation.set(.22,i*1.5,(i%2?1:-1)*(.56+t*.5));
    const rib=new THREE.Mesh(new THREE.CylinderGeometry(.02,.09,6.6,5),gold);
    rib.position.set(0,3.3,.14);leaf.add(rib);group.add(leaf);
  }
  const growLight=new THREE.PointLight(0xffffff,0,9,2);
  group.add(growLight);
  const lamps=beds.map(b=>{
    const mat=new THREE.MeshStandardMaterial({color:0x799e9b,emissive:b.color,emissiveIntensity:.12});
    const hoop=ring(group,1.65,.08,mat);
    hoop.rotation.x=Math.PI/2;hoop.position.set(b.x+.5,25.7,b.z+.5);
    return hoop;
  });
  const flowers=beds.map((bed,i)=>{
    const plant=new THREE.Group();plant.position.set(bed.x+.5,21,bed.z+.5);group.add(plant);
    const leaf=new THREE.MeshStandardMaterial({color:bed.color,emissive:bed.color,emissiveIntensity:.4,metalness:.25,roughness:.33});
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(.08,.14,2,6),metal);
    stem.position.y=1;plant.add(stem);
    for(let j=0;j<9;j++) {
      const petal=new THREE.Mesh(new THREE.OctahedronGeometry(1),leaf);
      const a=j*2.4;
      petal.scale.set(.24+i*.04,.68-i*.07,.13);
      petal.position.set(Math.cos(a)*.34,.5+j*.17,Math.sin(a)*.34);
      petal.rotation.set(Math.sin(a)*.75,a,Math.cos(a)*.75);plant.add(petal);
    }
    return plant;
  });
  function growth(i,now) {
    const s=state();
    return Math.min(growTime,s.growth[i]+(s.lit===i?Math.max(0,now-s.since):0));
  }
  function pollinate(amount=1600){
    const s=state(), bed=beds[s.lit];
    if(!bed||getBlock(bed.x,20,bed.z)!==B.GROW_BED||growth(s.lit,Date.now())>=growTime)return;
    s.growth[s.lit]=Math.min(growTime,s.growth[s.lit]+amount);
    save();
  }
  function interact(x,y,z,id) {
    const s=state(), now=Date.now();
    if(id===B.SEED_CAPSULE) {
      const i=beds.findIndex(b=>b.x===x && z===114 && y===21);
      if(i<0)return false;
      s.seeds[i]=true;save();
      prompt(beds[i].name+' seed collected · use its grow bed',2.4);return true;
    }
    if(id===B.GROW_BED) {
      const i=beds.findIndex(b=>b.x===x&&b.z===z&&y===20);
      if(i<0)return false;
      const b=beds[i];
      if(!s.seeds[i]) {prompt('Find the '+b.name+' capsule on the north rack',2.4);return true;}
      if(growth(i,now)>=growTime) {
        award(b.yield,3);s.growth[i]=0;if(s.lit===i)s.lit=-1;
        const first=!s.harvested[i];s.harvested[i]=true;
        beetle(b.x+2,b.z+2);
        if(first&&s.harvested.every(Boolean)){
          award('glass',8);award('redstone',4);
          prompt('Seed collection complete · 8 glass and 4 redstone',3);
        }else prompt(b.name+' harvested · +3 '+b.yield+' · '+s.harvested.filter(Boolean).length+'/3 archived',2.4);
      } else {
        if(s.lit>=0)s.growth[s.lit]=growth(s.lit,now);
        s.lit=i;s.since=now;
        prompt(b.name+' under grow light · '+Math.ceil((growTime-s.growth[i])/1000)+'s to harvest',2.3);
      }
      save();return true;
    }
    return false;
  }
  function endpoints(){return [...baseFeeds,...state().windows];}
  function place(x,y,z,yaw){
    const list=state().windows;
    if(baseFeeds.some(p=>p.x===x&&p.y===y&&p.z===z))return;
    let slot=list.findIndex(p=>p.x===x&&p.y===y&&p.z===z);
    if(slot<0)slot=list.findIndex(p=>getBlock(p.x,p.y,p.z)!==B.TRANSIT);
    if(slot<0)slot=list.length;
    list[slot]={x,y,z,angle:Math.round(yaw/(Math.PI/2))*Math.PI/2};
    const mate=list[slot^1];
    save();prompt(!mate||getBlock(mate.x,mate.y,mate.z)!==B.TRANSIT?'Place the second transit window to link the feed':'Transit windows linked',2);
  }
  const target=new THREE.WebGLRenderTarget(160,96,{minFilter:THREE.LinearFilter,generateMipmaps:false});
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:target.texture,toneMapped:false}));
  scene.add(screen);screen.visible=false;
  const lens=new THREE.PerspectiveCamera(68,160/96,.1,85);
  const skyHome=new THREE.Vector3(),waterHome=new THREE.Vector3();
  let nextFrame=0;
  function update(focus,now) {
    group.visible=Math.abs(focus.x-370)<180 && Math.abs(focus.z-122)<180;
    if(group.visible) {
      const t=now/1000;
      rings.forEach((r,i)=>r.rotation.set(.5+i*.65,t*(i%2?.12:-.09),i*.7));
      prism.rotation.y=t*.25;core.rotation.y=t*.3;
      const lit=state().lit;
      growLight.intensity=lit>=0?14:0;
      if(lit>=0){growLight.position.copy(lamps[lit].position);growLight.color.setHex(beds[lit].color);}
      flowers.forEach((plant,i)=>{
        lamps[i].material.emissiveIntensity=i===lit?2.2:.12;
        const amount=growth(i,Date.now())/growTime;
        plant.visible=amount>0&&getBlock(beds[i].x,20,beds[i].z)===B.GROW_BED;
        plant.scale.setScalar(.15+amount*.95);
        plant.rotation.y=Math.sin(t*.8+i)*.06;
      });
    }
    if(now<nextFrame)return;
    nextFrame=now+240;
    let closest=22**2,from,to;
    const all=endpoints();
    for(let i=0;i<all.length;i++) {
      const p=all[i],q=all[i^1];
      const d=(p.x+.5-focus.x)**2+(p.y+.5-focus.y)**2+(p.z+.5-focus.z)**2;
      if(q&&d<closest&&getBlock(p.x,p.y,p.z)===B.TRANSIT&&getBlock(q.x,q.y,q.z)===B.TRANSIT){
        closest=d;from=p;to=q;
      }
    }
    screen.visible=false;
    if(!from){remoteChunks(null);return;}
    const dx=-Math.sin(to.angle),dz=-Math.cos(to.angle);
    lens.position.set(to.x+.5+dx*.65,to.y+.62,to.z+.5+dz*.65);
    lens.lookAt(lens.position.x+dx*20,lens.position.y+1,lens.position.z+dz*20);
    remoteChunks(lens.position,dx,dz);
    screen.rotation.y=from.angle;
    screen.position.set(from.x+.5+Math.sin(from.angle)*.515,from.y+.5,from.z+.5+Math.cos(from.angle)*.515);
    const builtIn=baseFeeds.includes(from);
    screen.scale.set(builtIn?2.7:.94,builtIn?1.55:.72,1);
    const previous=renderer.getRenderTarget(), shadows=renderer.shadowMap.autoUpdate;
    const localVisible=group.visible;
    group.visible=Math.abs(to.x-370)<180&&Math.abs(to.z-122)<180;
    skyHome.copy(sky.position);waterHome.copy(water.position);
    sky.position.copy(lens.position);
    water.position.x=lens.position.x;water.position.z=lens.position.z;
    renderer.shadowMap.autoUpdate=false;
    try { renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,lens); }
    finally {renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=shadows;group.visible=localVisible;sky.position.copy(skyHome);water.position.copy(waterHome);}
    screen.visible=true;
  }
  function hint(x,y,z) {
    const id=getBlock(x,y,z);
    if(id===B.SEED_CAPSULE)return 'Seed capsule · use to collect';
    if(id===B.GROW_BED)return 'Grow bed · use to light or harvest';
    if(id===B.TRANSIT)return 'Transit window · live view from paired panel';
    return '';
  }
  return {interact,place,update,hint,pollinate};
}

