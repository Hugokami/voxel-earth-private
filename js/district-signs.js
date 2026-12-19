import * as T from 'three';
import {compounds} from './footprints.js';

// One atlas and one indexed draw for every rooftop and entry marker.
export function districtSigns(scene){
  let mesh,region;
  return map=>{
    if(mesh)mesh.visible=false;
    if(!map)return;
    if(region===map.id&&mesh){mesh.visible=true;return;}
    if(mesh){
      mesh.removeFromParent();mesh.material.map.dispose();
      mesh.geometry.dispose();mesh.material.dispose();mesh=null;
    }
    const sites=compounds(map);
    if(!sites.length||typeof document==='undefined')return;
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=sites.length*128;
    const ctx=canvas.getContext('2d');
    const verts=[],uv=[],indices=[];
    for(const [i,{cx,cz,hall,hz,floor,name,color}] of sites.entries()){
      const code=(map.id==='oldvale'?'O':'C')+'0'+(i+1);
      ctx.save();ctx.translate(0,i*128);
      ctx.fillStyle='#111d27';ctx.fillRect(0,0,1024,128);
      ctx.fillStyle=color;ctx.fillRect(6,6,201,116);ctx.fillRect(222,106,794,6);
      ctx.fillStyle='#101820';ctx.font='900 79px sans-serif';ctx.fillText(code,26,92,165);
      ctx.fillStyle='#fff7eb';ctx.font='900 75px sans-serif';ctx.fillText(name,225,86,776);
      ctx.restore();
      function quad(a,b,c,d){
        const k=verts.length/3,t=1-(128*i+2)/canvas.height,l=1-(128*i+126)/canvas.height;
        verts.push(...a,...b,...c,...d);uv.push(0,l,1,l,1,t,0,t);
        indices.push(k,k+1,k+2,k,k+2,k+3);
      }
      const x=cx+.5,z=cz+.5;
      for(const side of [-1,1]){
        const w=z+side*(hz+.565),y=floor+(hall?6.13:5.1),span=side*3.1;
        quad([x-span,y,w],[x+span,y,w],[x+span,y+.78,w],[x-span,y+.78,w]);
      }
      const roof=floor+(hall?10:11)+.035;
      quad([x-5,roof,z+.63],[x+5,roof,z+.63],[x+5,roof,z-.63],[x-5,roof,z-.63]);
    }
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=4;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
    mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map:texture,toneMapped:false}));
    mesh.name='District wayfinding';scene.add(mesh);region=map.id;
  };
}
