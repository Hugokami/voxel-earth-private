import * as T from 'three';
import {VOLCANIC_LAVA,VOLCANIC_TUNNEL} from './volcanic-racing-world.js';

function roadAt(spline,z){
  for(let i=0;i<spline.length;i++){
    const a=spline[i],b=spline[(i+1)%spline.length];
    if(a.pos.x<150||b.pos.x<150||z<a.pos.z||z>b.pos.z||b.pos.z-a.pos.z<.001)continue;
    const t=(z-a.pos.z)/(b.pos.z-a.pos.z);
    return {x:a.pos.x+(b.pos.x-a.pos.x)*t,y:a.pos.y+(b.pos.y-a.pos.y)*t,
      right:a.right.x+(b.right.x-a.right.x)*t};
  }
  return null;
}

// Thin road paint and lava are sampled against the actual rendered road; no
// blocks protrude into the car's path and no water/health logic lives here.
export function addCinderRouteArt(spline,parent,width){
  const group=new T.Group();group.name='Cinder Isle race markings';
  const choices=VOLCANIC_LAVA;
  function ribbon(name,transparent=false){
    const geometry=new T.BufferGeometry(),positions=[],colors=[],indices=[];
    const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
      transparent,opacity:transparent ? .89 : 1,depthWrite:!transparent,color:0xffffff,polygonOffset:true,polygonOffsetFactor:-2});
    const mesh=new T.Mesh(geometry,material);mesh.name=name;
    function tile(x0,x1,z0,z1,color,dy){
      const a=roadAt(spline,z0),b=roadAt(spline,z1);
      if(!a||!b)return;
      const hiA=a.x+Math.abs(a.right)*width/2-.045,hiB=b.x+Math.abs(b.right)*width/2-.045;
      if(x0>=Math.min(hiA,hiB))return;
      const k=positions.length/3,c=new T.Color(color);
      positions.push(x0,a.y+dy,z0,Math.min(hiA,x1),a.y+dy,z0,
        x0,b.y+dy,z1,Math.min(hiB,x1),b.y+dy,z1);
      for(let i=0;i<4;i++)colors.push(c.r,c.g,c.b);
      indices.push(k,k+2,k+1,k+1,k+2,k+3);
    }
    return {tile,finish(){
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);group.add(mesh);
    }};
  }
  const lava=ribbon('Cinder lava runoff',true),paint=ribbon('Cinder dry route');
  const warm=[0xd24825,0xf37838,0xb93922,0xffa143,0xe85a2c];
  for(let z=choices.minZ;z<choices.maxZ;z+=1){
    for(let x=choices.minX;x<choices.maxX;x++){
      const hue=warm[(x*13+(z-choices.minZ)*11+(z*z%7))%warm.length];
      lava.tile(x,x+1,z,Math.min(z+1,choices.maxZ),hue,.055);
    }
    paint.tile(choices.minX-.16,choices.minX,z,z+1,0xffdfac,.075);
  }
  // Repeated DRY LINE cue in the same asphalt lane ahead of the heat.
  for(let z=choices.minZ-10;z<choices.maxZ+5;z+=3.2){
    paint.tile(choices.escapeX-.43,choices.escapeX+.43,z,z+1,0x8dede0,.065);
    paint.tile(choices.escapeX-.72,choices.escapeX-.4,z+.36,z+.8,0xbdfaf0,.065);
    paint.tile(choices.escapeX+.40,choices.escapeX+.72,z+.36,z+.8,0xbdfaf0,.065);
  }
  lava.finish();paint.finish();

  const signZ=choices.minZ-2.4,signRoad=roadAt(spline,signZ);
  if(signRoad&&typeof document!=='undefined'){
    const frame=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial({color:0x473732}),3);
    frame.name='Cinder lookout gantry';
    const basis=new T.Matrix4();
    const part=(index,x,y,w,h)=>frame.setMatrixAt(index,basis.makeScale(w,h,.42).setPosition(x,y,signZ+.21));
    part(0,144.8,signRoad.y+2.9,.44,6.6);
    part(1,167.2,signRoad.y+2.9,.44,6.6);
    part(2,156,signRoad.y+6.05,22.8,.38);
    group.add(frame);
    for(const [x,text,base,ink] of [[152.6,'DRY LINE','#163b37','#b7ffed'],[163.15,'LAVA','#632d25','#ffe1a8']]){
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=80;
      const ctx=canvas.getContext('2d');
      if(!ctx?.fillText)continue;
      ctx.fillStyle=base;ctx.fillRect(0,0,256,80);
      ctx.fillStyle=ink;ctx.fillRect(0,0,256,4);ctx.fillRect(0,76,256,4);
      ctx.font='bold 39px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(text,128,42);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
      const sign=new T.Mesh(new T.PlaneGeometry(3.9,1.2),new T.MeshBasicMaterial({map}));
      sign.name='Cinder '+text.toLowerCase()+' approach sign';
      sign.position.set(x,signRoad.y+5.3,signZ);sign.rotation.y=Math.PI;
      group.add(sign);
    }
  }

  const tunnel=VOLCANIC_TUNNEL,lamps=new T.InstancedMesh(new T.BoxGeometry(.68,.43,.42),
    new T.MeshBasicMaterial({color:0xffbd7c}),16);
  lamps.name='Cinder basalt tunnel lamps';
  const m=new T.Matrix4();
  let j=0;
  for(let x=-42;x<=42;x+=12)for(const side of [-1,1])lamps.setMatrixAt(j++,m.makeTranslation(x,tunnel.deckY+2.15,tunnel.centerZ+side*10.9));
  lamps.count=j;
  group.add(lamps);parent.add(group);
  return group;
}
