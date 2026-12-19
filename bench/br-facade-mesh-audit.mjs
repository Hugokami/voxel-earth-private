import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BR_MAPS} from '../js/custom-maps.js';
import {B} from '../js/world.js';
import {BR_FACADE_SILL_LIMIT} from '../js/br-facade.js';
import {buildChunkGeometry} from '../js/mesher.js';
import {contourBorder} from '../js/landscape-mesh.js';
import {reshapeCompounds} from '../js/footprints.js';
import {prepareBrServiceRoad,prepareBrDrivingRoads} from '../js/br-service-road.js';
import {withMeridianEast,prepareMeridianEast} from '../js/br-meridian-east.js';
for(const raw of BR_MAPS){
  const map=withMeridianEast(raw);
  const data=gunzipSync(readFileSync(new URL('../'+map.packUrl,import.meta.url))),pack=new Map();
  const cx0=data.readInt32LE(4),cz0=data.readInt32LE(8),cw=data.readUInt32LE(12),cd=data.readUInt32LE(16);
  let offset=24;
  for(let z=0;z<cd;z++)for(let x=0;x<cw;x++){
    const height=data.readUInt16LE(offset);offset+=2;
    pack.set([cx0+x,cz0+z].join(','),{height,data:data.subarray(offset,offset+256*height)});
    offset+=256*height;
  }
  reshapeCompounds(pack,map,B);prepareBrServiceRoad(pack,map,B);prepareBrDrivingRoads(pack,map,B);
  if(map.eastDistrict)prepareMeridianEast(pack,map,B);
  const cell=(x,y,z)=>y>=0?pack.get([x>>4,z>>4].join(','))?.data[(x&15)+(z&15)*16+y*256]??0:0;
  const ground=(x,z)=>{for(let y=map.maxY+15;y>=0;y--)if(cell(x,y,z))return y+1;return 0;};
  const points=[];
  const candidates=new Map();
  for(const mark of map.pois){
    const x=mark.x>>4,z=mark.z>>4;
    for(const [dx,dz] of [[0,0],[1,0],[-1,0],[0,-1],[0,1]])candidates.set([x+dx,z+dz].join(','),mark.name);
  }
  let count=0,vertices=0,triangles=0,styled=0,sills=0,maxSills=0,maxGrowth=0;
  for(const [key,name] of candidates){
    const [cx,cz]=key.split(',').map(Number),chunk=pack.get(key);
    if(!chunk?.height)continue;
    const make=br=>buildChunkGeometry(cx,cz,chunk.data,chunk.height,cell,false,false,new Map(),map.id,contourBorder(cx,cz,k=>pack.get(k)?.data),br);
    const a=make(0),b=make(2),low=make(1);
    if(a.pos.length!==low.pos.length||a.ind.length!==low.ind.length)throw Error('Performance budget changed at '+key);
    const added=(b.ind.length-low.ind.length)/3;
    if(added<0||added>10*BR_FACADE_SILL_LIMIT||added%10||b.pos.length-low.pos.length!==added*6)
      throw Error('Invalid near sill budget at '+key);
    sills+=added/10;maxSills=Math.max(maxSills,added/10);
    maxGrowth=Math.max(maxGrowth,added/Math.max(1,low.ind.length/3));
    count++;vertices+=b.pos.length/3;triangles+=b.ind.length/3;
    const tagged=new Map();
    for(let i=0;i<b.pos.length/3;i++){
      const tag=b.surface[i*4+3];
      if(tag> -21||tag< -24)continue;
      styled++;
      const [x,y,z]=b.pos.slice(i*3,i*3+3),[nx,,nz]=b.norm.slice(i*3,i*3+3).map(n=>Math.round(n/94));
      if(Math.abs(nx)+Math.abs(nz)!==1)continue;
      const wall=Math.round(nx?x:z),variation=tagged.get([tag,nx,nz,wall].join(','))??[];
      variation.push([x,y,z,nx,nz,tag]);tagged.set([tag,nx,nz,wall].join(','),variation);
    }
    for(const wall of tagged.values()){
      if(wall.length<24)continue;
      const [x,y,z,nx,nz,tag]=wall[0], mid=(o)=>wall.reduce((sum,v)=>sum+v[o],0)/wall.length;
      const mx=mid(0),mz=mid(2), ahead=8+.3*wall.length**.5;
      const px=mx+nx*ahead-nz*3.4,pz=mz+nz*ahead+nx*3.4;
      const floor=ground(Math.floor(px),Math.floor(pz)),py=floor+1.75;
      const y0=Math.min(...wall.map(v=>v[1])),y1=Math.max(...wall.map(v=>v[1]));
      if(floor<y0-5||py>y1+2)continue;
      let clear=true;
      for(let i=1;i<=6;i++)if(cell(Math.floor(px+(mx-px)*i/8),Math.floor(py),Math.floor(pz+(mz-pz)*i/8)))clear=false;
      if(!clear)continue;
      const rounded=a=>a.map(n=>+n.toFixed(2));
      points.push({name,key,tag,styled:wall.length,camera:rounded([px,py,pz]),target:rounded([mx,y0+(y1-y0)*.39,mz]),wall:[y0,y1]});
    }
  }
  console.log(JSON.stringify({map:map.id,count,vertices,triangles,styled,sills,maxSills,maxGrowth,points:points.sort((a,b)=>b.styled-a.styled).slice(0,8)},null,2));
}
