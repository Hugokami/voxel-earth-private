import {B} from './world.js';

// Keep simulation cells immutable. The topmost ground below vegetation is a
// separate contour field, also sampled by neighbouring worker jobs.
const natural=new Uint8Array(256);
for(const id of [B.GRASS,B.DIRT,B.STONE,B.SAND,B.SNOW])natural[id]=1;
const leaf=id=>id===B.OAK_LEAVES||id===B.SPRUCE_LEAVES;
const wood=id=>id===B.OAK_LOG||id===B.BIRCH_LOG;
const mountain=new Uint8Array(256);
for(const id of [4,40,42,43,45,50,53,55,65])mountain[id]=1;
const organic=(id,alpine)=>natural[id]||alpine&&mountain[id];
function column(data,i){
  for(let y=(data.length>>8)-1;y>=0;y--){
    const id=data[i+256*y];
    if(id&&id!==B.WATER&&!leaf(id)&&!wood(id))return (y+1)*256+id;
  }
  return 0;
}
export function contourBorder(cx,cz,lookup){
  const halo=new Uint32Array(324);
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dz)continue;
    const a=lookup((cx+dx)+','+(cz+dz));
    if(!a)continue;
    for(let z=dz<0?-1:dz?16:0;z<=(dz<0?-1:dz?16:15);z++)
      for(let x=dx<0?-1:dx?16:0;x<=(dx<0?-1:dx?16:15);x++)
        halo[x+1+(z+1)*18]=column(a,(x&15)+(z&15)*16);
  }
  return halo;
}
function rand(x,z){
  let n=Math.imul(x,374761393)+Math.imul(z,668265263)|0;
  n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;
}
export const colours={
  1:[.19,.266,.086],2:[.285,.175,.093],3:[.245,.231,.205],
  4:[.324,.266,.205],5:[.69,.526,.34],7:[.8,.85,.9],
  23:[.39,.105,.047],55:[.24,.197,.153],65:[.39,.36,.32]
};
const pine=[.041,.118,.063],olive=[.115,.196,.049],bark=[.14,.077,.037];
export function landTag(id){return id===23?-7:id===1?-2:id===7?-6:id===3||id===65?-1:-5;}
export function landscape(local,x0,z0,far,region,border,arrays){
  const {pos,norm,uv,surface,ind}=arrays;
  const field=border||new Uint32Array(324), alpine=region==='mountain_offroad',town=region==='cheminecraft';
  const canopy=new Uint16Array(256),trunks=new Uint16Array(256),flat=new Uint8Array(256);
  const index=(x,z)=>x+1+(z+1)*18;
  const contour=id=>organic(id,alpine)||id===B.ROOF;
  for(let i=0;i<256;i++){
    const sample=column(local,i);
    field[index(i&15,i>>4)]=sample;
    for(let y=sample>>8;y<(local.length>>8);y++){
      const id=local[i+y*256];
      if(leaf(id))canopy[i]=y+1;
      if(wood(id))trunks[i]=y+1;
    }
  }
  function height(x,z,h,roof=false){
    const j=index(x,z);
    let sum=0,n=0;
    for(const offset of [0,-1,-18,-19]){
      const cell=field[j+offset],value=cell>>8;
      if(!value)continue;
      if(!contour(cell&255)||((cell&255)===B.ROOF)!==roof)continue;
      if(Math.abs(value-h)<=2){sum+=value;n++;}
    }
    return n?sum/n:h;
  }
  // Negative surface tags select continuous world materials instead of a tile.
  function vert(x,y,z,nx,ny,nz,c,f=1,tag=-1){
    const scale=110/(Math.hypot(nx,ny,nz)||1);
    pos.push(x,y,z);norm.push(Math.round(nx*scale),Math.round(ny*scale),Math.round(nz*scale));
    uv.push(0,0);surface.push(c[0]*f,c[1]*f,c[2]*f,tag);
  }
  function shape(x,y,z,rx,ry,rz,c,seed,tag,tip=.1){
    const count=far?5:8;
    const base=pos.length/3;
    for(let layer=0;layer<3;layer++){
      const r=layer===0?.55:layer===1?1:tip;
      for(let k=0;k<count;k++){
        const a=k*Math.PI*2/count+seed,dx=Math.cos(a),dz=Math.sin(a);
        const noise=.82+.28*rand(k+layer*12,Math.floor(seed*1000));
        const w=tag===-4?1:tag===-3?.58+noise*noise*.43:noise;
        vert(x+dx*rx*r*w,y+ry*(layer===0?-1:layer===1?-.38:1)*w,z+dz*rz*r*w,
          dx,layer-.45,dz,c,(.47+layer*.29)*noise,tag);
        if(layer){
          const p=base+(layer-1)*count+k,q=base+(layer-1)*count+(k+1)%count;
          ind.push(p,p+count,q,q,p+count,q+count);
        }
      }
    }
    for(let k=1;k<count-1;k++)ind.push(base,base+k,base+k+1,base+2*count,base+2*count+k+1,base+2*count+k);
  }
  for(let i=0;i<256;i++){
    const x=i&15,z=i>>4,X=x0+x,Z=z0+z,j=index(x,z),cell=field[j],h=cell>>8,id=cell&255;
    const seed=rand(X,Z);
    if(contour(id)){
      const roof=id===B.ROOF;
      const a=height(x,z,h,roof),b=height(x+1,z,h,roof),c=height(x+1,z+1,h,roof),d=height(x,z+1,h,roof);
      const base=pos.length/3,colour=colours[id]||colours[3],nx=(a+d-b-c)*.5,nz=(a+b-c-d)*.5;
      const tag=landTag(id);
      if(a===h&&b===h&&c===h&&d===h)flat[i]=id;
      else{
      vert(X,a,Z,nx,1,nz,colour,1,tag);vert(X+1,b,Z,nx,1,nz,colour,1,tag);
      vert(X+1,c,Z+1,nx,1,nz,colour,1,tag);vert(X,d,Z+1,nx,1,nz,colour,1,tag);
      ind.push(base,base+3,base+2,base,base+2,base+1);
      }
      // Close steep scarps and the edge of structures without covering interiors.
      function seam(x1,z1,y1,x2,z2,y2,dx,dz){
        const adj=field[j+dx+dz*18],other=adj>>8;
        if(other>0&&contour(adj&255)&&((adj&255)===B.ROOF)===roof&&Math.abs(other-h)<=2){
          const y3=height(x2,z2,other,roof),y4=height(x1,z1,other,roof);
          if(y1===y4&&y2===y3)return;
          if(h<other)return;
          const p=pos.length/3;
          for(const [xx,zz,yy] of [[x1,z1,y1],[x2,z2,y2],[x2,z2,y3],[x1,z1,y4]])
            vert(x0+xx,yy,z0+zz,dx,0,dz,colour,.82);
          ind.push(p,p+1,p+2,p,p+2,p+3,p+2,p+1,p,p+3,p+2,p);
          return;
        }
        if(y1===h&&y2===h)return;
        const p=pos.length/3;
        for(const [xx,zz,yy] of [[x1,z1,y1],[x2,z2,y2],[x2,z2,h],[x1,z1,h]])
          vert(x0+xx,yy,z0+zz,dx,0,dz,colour,.82);
        ind.push(p,p+1,p+2,p,p+2,p+3,p+2,p+1,p,p+3,p+2,p);
      }
      if(!flat[i]||nx||nz||field[j+1]!==cell||field[j-1]!==cell||field[j+18]!==cell||field[j-18]!==cell){
      seam(x,z,a,x+1,z,b,0,-1);seam(x+1,z,b,x+1,z+1,c,1,0);
      seam(x+1,z+1,c,x,z+1,d,0,1);seam(x,z+1,d,x,z,a,-1,0);
      }
      if(!far&&id===1&&seed>(town?.83:.53)){
        const xx=X+.1+seed*.72,zz=Z+.15+rand(Z,X)*.7;
        const ground=a+(b-a)*(xx-X)+(d-a)*(zz-Z)+(a-b+c-d)*(xx-X)*(zz-Z);
        for(let k=0;k<5;k++){
          const angle=k*2.4+seed*6,dx=Math.cos(angle),dz=Math.sin(angle),p=pos.length/3;
          const l=.12+.25*rand(X+k,Z);
          vert(xx+dx*.09,ground-.05,zz+dz*.09,dx,1,dz,olive,.46,-3);
          vert(xx+dx*.09-dz*.05,ground-.05,zz+dz*.09+dx*.05,dx,1,dz,olive,.46,-3);
          vert(xx+dx*.2,ground+l,zz+dz*.2,dx,1,dz,olive,1.9,-3);
          ind.push(p,p+1,p+2,p+2,p+1,p);
        }
      }
      if(!far&&id===3&&seed>.86)shape(X+.5,h-.09,Z+.5,.32,.24,.41,colour,seed,-1,.38);
    }
    // Street planting is anchored to existing pavements, outside the driving lanes.
    if(id===B.SIDEWALK&&!canopy[i]&&!trunks[i]&&seed>.943){
      const cx=X+.5,cz=Z+.5;
      shape(cx,h+.19,cz,.49,.21,.49,[.25,.234,.21],seed,-6,.94);
      shape(cx,h+1.74,cz,.116,1.61,.116,bark,seed,-4,.56);
      shape(cx,h+3.5,cz,1.35,1.36,1.27,town?pine:olive,seed,-3,.35);
      if(!far)for(let k=0;k<4;k++){
        const a=k*Math.PI*.5+seed*5;
        shape(cx+Math.sin(a)*.79,h+3.13+rand(X+k,Z),cz+Math.cos(a)*.79,.93,1,.94,olive,a,-3,.3);
      }
    }
    if(trunks[i]>h&&canopy[i]){
      const length=trunks[i]-h;
      shape(X+.5,h+length*.5,Z+.5,.32,length*.54,.32,bark,seed,-4,.49);
    }
    // Consolidate overlapping crowns in distant dense stands. Keep isolated trees.
    if(far&&region==='oldvale'&&canopy[i]&&!trunks[i]&&x&&z&&x<15&&z<15&&
       (x%2||z%2)&&canopy[i-1]&&canopy[i+1]&&canopy[i-16]&&canopy[i+16]&&
       canopy[i]<=Math.min(canopy[i-1],canopy[i+1],canopy[i-16],canopy[i+16])+1)continue;
    if(canopy[i]&&((x+z)%2===0||trunks[i]||seed>.68)){
      const top=canopy[i],conifer=alpine||local[i+(top-1)*256]===B.SPRUCE_LEAVES;
      const y=top-(conifer?1.4:.88),w=.86+seed*.56;
      // A cut through a tree can leave isolated foliage over the new road.
      if(alpine&&top-h>3&&trunks[i]<top-3){
        if(!trunks[i]&&seed<.83)continue;
        const base=Math.max(0,h-1,trunks[i]-1),length=y-base;
        shape(X+.5,base+length*.5,Z+.5,.19,length*.53,.19,bark,seed,-4,.44);
      }
      shape(X+.5,y,Z+.5,w,conifer?2:1.42,w,conifer?pine:olive,seed,-3,conifer?.02:.42);
      if(!far){
        const k=seed*6.28;
        shape(X+.5+Math.sin(k)*.68,y+.58,Z+.5+Math.cos(k)*.66,.87,conifer?1.9:1.04,.89,conifer?pine:olive,seed+1,-3,conifer?.01:.26);
        if(conifer)shape(X+.5,y-.76,Z+.5,w*1.22,1.67,w*1.22,pine,seed+.42,-3,.015);
      }
    }
  }
  function replaced(x,y,z,id,f,nx,nz){
    const i=x+z*16,j=index(x,z),h=field[j]>>8;
    if(leaf(id))return y>=h;
    if(wood(id)&&canopy[i]&&y>=h)return true;
    if(!contour(field[j]&255))return false;
    if(f===0)return !flat[i]&&y===h-1;
    if(f===1||y>=h)return false;
    const adj=field[j+nx+nz*18],other=adj>>8;
    return other>0&&contour(adj&255)&&((adj&255)===B.ROOF)===((field[j]&255)===B.ROOF)&&y>=other&&h-other<=2;
  }
  return {flat,replaced,field};
}
