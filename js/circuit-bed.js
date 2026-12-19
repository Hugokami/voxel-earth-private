// Both terrain preparation and rendering must sample the exact same curve.
export function circuitPoints(track,T){
  const points=track.points.map(([x,z,y])=>new T.Vector3(x,y??36,z));
  return new T.CatmullRomCurve3(points,true,'catmullrom',.45).getSpacedPoints(360);
}

// Fit the selected course to its own bed. Other routes cross at different
// elevations, so this operates only on freshly decoded racing chunks.
export async function fitCircuit(chunks,track,T,yieldTask){
  const points=circuitPoints(track,T),radius=track.width/2+3;
  const beds=new Map();
  let deadline=performance.now()+6;
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z;
    const len2=dx*dx+dz*dz;
    for(let z=Math.floor(Math.min(a.z,b.z)-radius);z<=Math.max(a.z,b.z)+radius;z++)
    for(let x=Math.floor(Math.min(a.x,b.x)-radius);x<=Math.max(a.x,b.x)+radius;x++){
      const u=x+.5-a.x,v=z+.5-a.z;
      const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(len2||1)));
      if((u-dx*t)**2+(v-dz*t)**2>radius*radius)continue;
      const key=(x>>4)+','+(z>>4);
      let bed=beds.get(key);
      if(!bed){bed=new Uint16Array(256);beds.set(key,bed);}
      const col=(x&15)+16*(z&15);
      const h=Math.floor(a.y+(b.y-a.y)*t-.55);
      bed[col]=bed[col]?Math.min(bed[col],h):h;
    }
    if(yieldTask&&performance.now()>deadline){await yieldTask();deadline=performance.now()+6;}
  }
  // Clear a level apron behind the start rails for both grandstands.
  const origin=points[0],dir=points[1].clone().sub(points[359]);
  dir.y=0;dir.normalize();
  const ox=Math.floor(origin.x),oz=Math.floor(origin.z);
  for(let x=ox-30;x<=ox+30;x++)for(let z=oz-30;z<=oz+30;z++){
    const u=x+.5-origin.x,v=z+.5-origin.z;
    const across=Math.abs(v*dir.x-u*dir.z);
    if(across<track.width/2+1||across>track.width/2+10||Math.abs(u*dir.x+v*dir.z)>16)continue;
    const key=(x>>4)+','+(z>>4);
    let bed=beds.get(key);
    if(!bed){bed=new Uint16Array(256);beds.set(key,bed);}
    const col=(x&15)+16*(z&15);
    const h=Math.floor(origin.y-.55);
    bed[col]=bed[col]?Math.min(bed[col],h):h;
  }
  for(const [key,bed] of beds){
    const chunk=chunks.get(key);
    if(!chunk)continue;
    const height=Math.max(chunk.height,...bed);
    if(height>chunk.height){
      const data=new Uint8Array(256*height);
      data.set(chunk.data);chunk.data=data;chunk.height=height;
    }
    const data=chunk.data;
    for(let col=0;col<256;col++){
      const h=bed[col];if(!h)continue;
      for(let y=h;y<height;y++)data[col+y*256]=0;
      data[col+(h-1)*256]=55;
      for(let y=h-2;y>=0;y--){
        const k=col+y*256;
        if(!data[k]||[8,9,25,26,29].includes(data[k]))data[k]=3;
      }
    }
    if(yieldTask&&performance.now()>deadline){await yieldTask();deadline=performance.now()+6;}
  }
}
