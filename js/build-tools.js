import {B,H,PISTON_DIRS} from './world.js';

export const maxVolume=120000;
export function bounds(a,b){
  if(![a,b].every(p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isSafeInteger(n)&&Math.abs(n)<=1e6)))
    throw Error('Choose two whole-number coordinates');
  const min=a.map((n,i)=>Math.min(n,b[i])),size=a.map((n,i)=>1+Math.abs(n-b[i]));
  const volume=size.reduce((v,n)=>v*n,1);
  if(min[1]<1||min[1]+size[1]>H-1)throw Error('Build between levels 1 and '+(H-2));
  if(volume>maxVolume)throw Error('Select at most '+maxVolume.toLocaleString()+' cells');
  return {min,size,volume};
}
export function transform(x,z,w,d,turns,mirror){
  if(mirror)x=w-1-x;
  for(let i=0;i<turns;i++)[x,z,w,d]=[d-1-z,x,d,w];
  return [x,z];
}
export function transformFacing(dir,turns,mirror){
  if(!PISTON_DIRS[dir])return null;
  const [x,y,z]=PISTON_DIRS[dir];
  const [u,v]=transform(x,z,1,1,turns,mirror);
  return PISTON_DIRS.findIndex(([a,b,c])=>a===u&&b===y&&c===v);
}
export function* cells(box,shape='Fill',reverse=[]){
  const {min,size:[w,h,d]}=box;
  if(shape==='Line'){
    const steps=Math.max(w,h,d)-1;
    for(let i=0;i<=steps;i++)yield box.size.map((n,k)=>Math.round((n-1)*(reverse[k]?steps-i:i)/(steps||1)));
    return;
  }
  for(let y=0;y<h;y++)for(let z=0;z<d;z++)for(let x=0;x<w;x++){
    if(shape==='Hollow'&&x&&y&&z&&x<w-1&&y<h-1&&z<d-1)continue;
    if(shape==='Sphere'||shape==='Cylinder'){
      const r=((2*x+1-w)/w)**2+((2*z+1-d)/d)**2;
      if(r+(shape==='Sphere'?((2*y+1-h)/h)**2:0)>1)continue;
    }
    yield [x,y,z];
  }
}
export function paste(clip,to,turns=0,mirror=false,includeAir=false){
  const [w,h,d]=clip.size;
  const size=turns%2?[d,h,w]:[w,h,d];
  const box=bounds(to,to.map((n,i)=>n+size[i]-1));
  const output=[];
  for(const [x,y,z,id,dir,meta] of clip.cells){
    if(id===B.AIR&&!includeAir)continue;
    const [u,v]=transform(x,z,w,d,turns,mirror);
    const facing=transformFacing(dir,turns,mirror);
    output.push([[to[0]+u,to[1]+y,to[2]+v].join(','),id,facing,
      meta?{...meta,dirIdx:transformFacing(meta.dirIdx,turns,mirror)}:null]);
  }
  return {box,output};
}
export function history(limit=32*1024*1024){
  const undo=[],redo=[];
  let bytes=0;
  function push(stack,entry){
    // Account for keys and optional machine data, including both stacks.
    const size=entry.edits.reduce((total,[k,,,m])=>total+80+k.length*2+(m?256:0),0)+entry.windows.length*128;
    stack.push({entry,size});bytes+=size;
    while(bytes>limit||undo.length+redo.length>60){
      const oldest=undo.length?undo:redo;
      bytes-=oldest.shift().size;
    }
  }
  return {
    add(entry){for(const e of redo)bytes-=e.size;redo.length=0;push(undo,entry);},
    replay(forward,apply){
      const source=forward?redo:undo;
      if(!source.length)return false;
      const {entry,size}=source.at(-1);
      const inverse=apply(entry);
      function accept(result){
        source.pop();bytes-=size;push(forward?undo:redo,result);
        return true;
      }
      return inverse?.then?inverse.then(accept):accept(inverse);
    },
    clear(){undo.length=redo.length=bytes=0;}
  };
}
