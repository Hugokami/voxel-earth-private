import * as T from 'three';

export function checkpoint(){
  const arch=new T.Group();
  const path=new T.CatmullRomCurve3([[-11,0],[-11,5],[-10,7],[-7,7.6],[7,7.6],[10,7],[11,5],[11,0]].map(([x,y])=>new T.Vector3(x,y,0)));
  for(const [r,z,color] of [[.28,0,0x10253b],[.105,.26,0x66f4ff]]){
    const tube=new T.Mesh(new T.TubeGeometry(path,42,r,7,false),new T.MeshBasicMaterial({color}));
    tube.position.z=z;arch.add(tube);
  }
  return arch;
}

// Voxel lantern pylons mark the earn lane without adding collision or floating tokens.
export function lanternGates(gates, parent, width){
  const frame=new T.MeshStandardMaterial({color:0x12383a,roughness:.65});
  const lantern=new T.MeshBasicMaterial({color:0xffba68});
  const ink=new T.MeshBasicMaterial({color:0xffce87,polygonOffset:true,polygonOffsetFactor:-2});
  const crest=gates.some(gate=>gate.signatureLane)?new T.MeshBasicMaterial({color:0xb6fff3,polygonOffset:true,polygonOffsetFactor:-3}):null;
  const box=new T.BoxGeometry(1,1,1);
  for(const gate of gates){
    if(!gate.shiftLane)continue;
    const {center,halfWidth}=gate.shiftLane;
    const set=new T.Group();
    set.position.copy(gate.pos);
    set.rotation.set(Math.asin(gate.tan.y),gate.yaw,0,'YXZ');
    const block=(mat,x,y,z,w,h,d)=>{
      const piece=new T.Mesh(box,mat);piece.position.set(x,y,z);piece.scale.set(w,h,d);set.add(piece);return piece;
    };
    for(const side of [-1,1]){
      const x=side*(width/2+.73);
      block(frame,x,1.67,0,.6,3.35,.7);
      block(lantern,x,3.52,0,1.14,.9,1.08);
      block(frame,x,4.04,0,1.45,.22,1.38);
      block(frame,x,3.03,0,1.22,.16,1.15);
    }
    const paint=gate.signatureLane?crest:ink;
    for(const side of [-1,1])block(paint,center+side*halfWidth,.11,0,.16,.045,5.8);
    if(gate.signatureLane){
      set.name='Signature road diamond';
      block(paint,center,.125,0,1.12,.045,1.12).rotation.y=Math.PI/4;
    }else for(let i=-1;i<=1;i++)block(ink,center+i*halfWidth*.53,.12,-.22,.53,.045,.64);
    parent.add(set);
  }
}

export function pixelTrail(parent){
  const selected=typeof getComputedStyle==='function'&&globalThis.document?.body
    ? getComputedStyle(document.body).getPropertyValue('--pixel-trail').trim() : '';
  const color=/^#[0-9a-f]{6}$/i.test(selected)?selected:0xffca89;
  const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({
    color,transparent:true,opacity:.38,depthWrite:false
  }),9);
  mesh.name='Pixel Shift trail';
  mesh.frustumCulled=false;mesh.visible=false;
  parent.add(mesh);
  const matrix=new T.Matrix4();
  return (car, fraction)=>{
    mesh.visible=fraction>0;
    if(!mesh.visible)return;
    mesh.material.opacity=.37*fraction;
    for(let i=0;i<9;i++){
      const depth=2.7+(i%3)*.92,side=(Math.floor(i/3)-1)*.56;
      const size=.25+(2-i%3)*.10;
      matrix.makeScale(size,size,size).setPosition(
        car.pos.x+Math.sin(car.yaw)*depth+Math.cos(car.yaw)*side,
        car.pos.y+.43+(i%3)*.14,
        car.pos.z+Math.cos(car.yaw)*depth-Math.sin(car.yaw)*side
      );
      mesh.setMatrixAt(i,matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

// Short, world-space acceleration art: two open bands next to the road and
// stepped light rails off the car shoulders. The road ahead stays visible.
export function pixelDashFlash(parent){
  const cyan=0x53f5ef,ice=0xdbffff,blue=0x46b3ff,violet=0x8b6aff;
  const streaks=[],bands=[];
  for(let side=-1;side<=1;side+=2){
    streaks.push(
      [side*1.58,.52,-2.52,.22,.15,.63,side*.18,ice],
      [side*1.82,.49,-2.16,.29,.16,1.03,side*.14,cyan],
      [side*2.08,.37,-1.64,.22,.14,1.15,side*.13,blue],
      [side*1.74,.64,.38,.19,.14,3.52,-side*.048,ice],
      [side*1.99,.53,.83,.25,.18,4.41,-side*.082,cyan],
      [side*2.31,.34,1.42,.24,.14,4.47,-side*.105,violet],
      [side*2.08,.50,3.21,.21,.16,1.63,-side*.12,blue],
      [side*2.36,.44,4.12,.26,.17,1.16,-side*.10,cyan],
      [side*2.64,.30,4.72,.28,.20,.48,-side*.17,violet]
    );
    for(let band=0;band<2;band++)for(let i=0;i<5;i++){
      const angle=(i-2)*.44,rx=band===0?2.76:3.64,rz=band===0?3.74:4.32;
      const c=Math.cos(angle),s=Math.sin(angle),width=band===0?.105:.088;
      const taper=i===0||i===4?.78:1;
      bands.push([side*c*rx,band===0?.245:.183,s*rz+.31,
        (band===0?1.18:1.36)*taper,.044,width,Math.atan2(-c*rz,-side*s*rx),
        band===0?(i===2?ice:cyan):(i%2===0?violet:blue)]);
    }
  }
  const cube=new T.BoxGeometry(1,1,1),stamp=new T.Object3D(),tint=new T.Color();
  function build(name,parts){
    const mesh=new T.InstancedMesh(cube,new T.MeshBasicMaterial({
      color:0xffffff,transparent:true,opacity:0,depthWrite:false,toneMapped:false
    }),parts.length);
    mesh.name=name;mesh.visible=false;mesh.frustumCulled=false;
    for(let i=0;i<parts.length;i++){
      const [x,y,z,w,h,d,yaw,color]=parts[i];
      stamp.position.set(x,y,z);
      stamp.rotation.set(0,yaw,0);
      stamp.scale.set(w,h,d);
      stamp.updateMatrix();
      mesh.setMatrixAt(i,stamp.matrix);
      mesh.setColorAt(i,tint.setHex(color));
    }
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor.needsUpdate=true;
    parent.add(mesh);
    return mesh;
  }
  const rails=build('Pixel Dash launch pixels',streaks);
  const halo=build('Pixel Dash ground halo',bands);
  // Energy comes from the existing motion/brake-aware controller. No clock,
  // transient objects, particles, textures or dynamic light sources here.
  return(car,energy)=>{
    energy=Number.isFinite(energy)?Math.min(1,energy):0;
    rails.visible=halo.visible=energy>0;
    if(!rails.visible)return;
    const {x,y,z}=car.pos,spread=1-energy;
    const power=energy*(.63+.37*energy);
    rails.position.set(x,y,z);
    rails.rotation.y=car.yaw;
    rails.scale.set(1+spread*.28,1,.94+spread*.31);
    rails.material.opacity=.95*power;
    halo.position.set(x,y,z);
    halo.rotation.y=car.yaw;
    halo.scale.set(.90+spread*.43,1,.83+spread*.44);
    halo.material.opacity=.86*power;
  };
}
function marketSign(text,caption,color){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
  const c=canvas.getContext('2d');
  c.fillStyle='#122c33';c.fillRect(0,0,512,160);
  c.fillStyle=color;c.fillRect(0,0,512,9);c.fillRect(0,151,512,9);
  c.textAlign='center';c.fillStyle=color;c.font='bold 54px sans-serif';c.fillText(text,256,73);
  c.fillStyle='#f1f5f9';c.font='bold 29px sans-serif';c.fillText(caption,256,119);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(8.3,2.6),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
}

export function marketSet(samples,gates,parent,width,line){
  const {first,last,brake,insideHalf,outsideHalf,offset}=line;
  const steel=new T.MeshStandardMaterial({color:0x24404a,roughness:.76});
  const timber=new T.MeshStandardMaterial({color:0x754b3c,roughness:.85});
  const canvas=new T.MeshStandardMaterial({color:0xa65852,roughness:.92});
  const mint=new T.MeshStandardMaterial({color:0x8aab91,roughness:.85});
  const amber=new T.MeshBasicMaterial({color:0xffbc66});
  const cyan=new T.MeshBasicMaterial({color:0x89dacc});
  const patch=(color)=>new T.MeshBasicMaterial({color,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide});
  const surface=[patch(0x5d482f),patch(0x254b50)],edge=[patch(0xe9b975),patch(0x8baeb0)];
  const box=new T.BoxGeometry(1,1,1),parts=new Map();
  function block(mat,x,y,z,w,h,d){
    const g=parts.get(mat)||[];
    g.push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
    parts.set(mat,g);
  }
  function strip(kind,paint,margin,dashed=false){
    const values=[];
    for(let i=first;i<last;i++){
      if(dashed&&i%3===0)continue;
      const [a,b]=[samples[i],samples[i+1]],ta=offset(i),tb=offset(i+1);
      if(!ta.weight&&!tb.weight)continue;
      const v=(s,lat)=>s.pos.clone().addScaledVector(s.right,lat).add(new T.Vector3(0,dashed?.072:.046,0));
      const [l,r]=margin;
      const al=v(a,ta[kind]+l*ta.weight),ar=v(a,ta[kind]+r*ta.weight);
      const bl=v(b,tb[kind]+l*tb.weight),br=v(b,tb[kind]+r*tb.weight);
      for(const p of [al,bl,ar,ar,bl,br])values.push(p.x,p.y,p.z);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(values,3));
    parent.add(new T.Mesh(geo,paint));
  }
  for(const [i,kind,half] of [[0,'inside',insideHalf],[1,'outside',outsideHalf]]){
    strip(kind,surface[i],[-half,half]);
    strip(kind,edge[i],[-half,-half+.15],true);
    strip(kind,edge[i],[half-.15,half],true);
  }
  const markings=[];
  function mark(i,lateral,vertices){
    const s=samples[i];
    for(const [across,ahead] of vertices){
      const p=s.pos.clone().addScaledVector(s.right,lateral+across).addScaledVector(s.tan,ahead);
      markings.push(p.x,p.y+.09,p.z);
    }
  }
  const quad=(w,h)=>[[-w,-h],[-w,h],[w,-h],[w,-h],[-w,h],[w,h]];
  for(let i=first+7;i<last-4;i+=4){
    if(offset(i).weight<.55)continue;
    mark(i,offset(i).outside,quad(.70,.22));
    mark(i,offset(i).inside,[[-.92,-.64],[-.92,-.28],[0,.64],[-.92,-.64],[0,.64],[0,.27],[0,.27],[0,.64],[.92,-.28],[0,.27],[.92,-.28],[.92,-.64]]);
  }
  for(const [i,w] of [[brake,1.30],[brake+4,1.00],[brake+7,.70]]){
    mark(i,-width/2+2.70,quad(w,.18));
  }
  const ink=new T.BufferGeometry();
  ink.setAttribute('position',new T.Float32BufferAttribute(markings,3));
  parent.add(new T.Mesh(ink,patch(0xe6ddc4)));

  const entry=samples[brake];
  const board=marketSign('BRAKE EARLY','HOLD BRAKE + STEER','#ffd091');
  board.name='Market early brake board';
  board.position.copy(entry.pos);board.position.y+=7.25;board.rotation.y=entry.yaw;
  board.scale.x=1.35;parent.add(board);
  const lintel=new T.Mesh(box,steel);
  lintel.position.copy(entry.pos);lintel.position.y+=5.89;lintel.rotation.y=entry.yaw;
  lintel.scale.set(width+2.2,.31,.47);parent.add(lintel);
  for(const side of [-1,1]){
    const foot=entry.pos.clone().addScaledVector(entry.right,side*(width/2+.96));
    block(steel,foot.x,foot.y+2.9,foot.z,.52,5.8,.64);
  }
  const apex=samples[gates[3].idx+4],canopy=new T.Group();
  canopy.position.copy(apex.pos);canopy.rotation.y=apex.yaw;
  canopy.name='Lantern market canopy';
  parent.add(canopy);
  const beam=(material,x,y,z,w,h,d)=>{
    const part=new T.Mesh(box,material);part.position.set(x,y,z);part.scale.set(w,h,d);canopy.add(part);
  };
  for(const side of [-1,1]){
    const x=side*(width/2+.9);
    beam(steel,x,4.82,0,.9,9.65,1.38);
    beam(timber,x,1.17,0,1.29,2.34,1.76);
    beam(amber,x,4.8,.8,.53,1.35,.40);
  }
  beam(steel,0,9.5,0,width+2.7,.9,1.5);
  beam(timber,0,10.19,0,width+3.5,.29,3.0);
  beam(mint,0,10.51,0,width+3.9,.36,2.65);
  const lanterns=new T.InstancedMesh(box,amber,13),trim=new T.InstancedMesh(box,timber,13);
  for(let i=0;i<13;i++){
    const x=(i-6)*(width-5)/12,y=8.34-Math.cos((i-6)*.19)*.34;
    lanterns.setMatrixAt(i,new T.Matrix4().makeScale(.73,1.02,.78).setPosition(x,y,.11));
    trim.setMatrixAt(i,new T.Matrix4().makeScale(.87,.14,.91).setPosition(x,y-.56,.11));
  }
  canopy.add(lanterns,trim);
  const apexSign=marketSign('MARKET HAIRPIN','WIDE DASHES  /  TIGHT ARROWS','#ffcc82');
  apexSign.position.set(0,11.89,.25);canopy.add(apexSign);

  const exit=gates.find(gate=>gate.shiftLane?.signature);
  if(exit){
    const board=marketSign('LANTERN EXIT','AMBER LINE','#ffbd69');
    board.position.copy(exit.pos).addScaledVector(exit.right,width/2+.7);
    board.position.y+=4.4;board.rotation.y=exit.yaw;parent.add(board);
  }

  // Every stall and paper lamp is outside the race rail, in six batches.
  for(let i=first+8;i<last-5;i+=4){
    const s=samples[i],side=-1,h=(i%3)*.16;
    const origin=s.pos.clone().addScaledVector(s.right,side*(width/2+1.85));
    const color=i%3===0?mint:canvas;
    block(steel,origin.x,origin.y+h+.24,origin.z,2.3,.5,2.3);
    block(timber,origin.x,origin.y+h+1.02,origin.z,2.15,1.24,2.15);
    block(color,origin.x,origin.y+h+2.68,origin.z,2.6,.27,2.6);
    block(color,origin.x,origin.y+h+2.91,origin.z,2.22,.24,2.22);
    block(i%3===0?cyan:amber,origin.x,origin.y+h+2.15,origin.z,.82,.73,.82);
    for(const dx of [-.91,.91])for(const dz of [-.91,.91]){
      block(steel,origin.x+dx,origin.y+h+1.97,origin.z+dz,.15,1.26,.15);
    }
  }
  for(const [mat,matrices] of parts){
    const mesh=new T.InstancedMesh(box,mat,matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));parent.add(mesh);
  }
}
