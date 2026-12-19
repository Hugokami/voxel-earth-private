import {BufferGeometry,Float32BufferAttribute} from 'three';

// Indexed cross sections. Six UV islands preserve existing face materials,
// including the portrait on the front of a creature's head.
export class ProfileGeometry extends BufferGeometry {
  constructor(width=1,height=1,depth=1,roundness=.22){
    super();
    this.parameters={width,height,depth,roundness};
    const p=[],n=[],uv=[],idx=[];
    const half=[width/2,height/2,depth/2];
    const radius=Math.min(...half)*roundness;
    for(let face=0;face<6;face++){
      const axis=face>>1,sign=face%2?-1:1;
      const u=axis===0?2:0,v=axis===1?2:1;
      const su=axis===0?-sign:axis===2?sign:1,sv=axis===1?-sign:1;
      const start=idx.length,base=p.length/3;
      for(let j=0;j<4;j++)for(let i=0;i<4;i++){
        const q=[0,0,0],normal=[0,0,0];
        normal[axis]=sign;
        normal[u]=i===0?-su:i===3?su:0;
        normal[v]=j===0?-sv:j===3?sv:0;
        const length=Math.hypot(...normal);
        q[axis]=sign;q[u]=(i<2?-1:1)*su;q[v]=(j<2?-1:1)*sv;
        for(let k=0;k<3;k++){
          normal[k]/=length;
          q[k]=q[k]*(half[k]-radius)+normal[k]*radius;
        }
        p.push(...q);n.push(...normal);
        uv.push(.5+su*q[u]/(2*half[u]||1),.5+sv*q[v]/(2*half[v]||1));
        if(i&&j){
          const b=base+j*4+i;
          idx.push(b-5,b-4,b,b-5,b,b-1);
        }
      }
      this.addGroup(start,idx.length-start,face);
    }
    this.setAttribute('position',new Float32BufferAttribute(p,3));
    this.setAttribute('normal',new Float32BufferAttribute(n,3));
    this.setAttribute('uv',new Float32BufferAttribute(uv,2));
    this.setIndex(idx);
  }
}

// Low-cost, octagonal cross section for instanced trim and repeating rails.
// Separate cap vertices prevent specular highlights bleeding across the ends.
export class Extrusion extends BufferGeometry {
  constructor(w=1,h=1,d=1){
    super();
    const size=[w,h,d],axis=size.indexOf(Math.max(...size));
    const u=(axis+1)%3,v=(axis+2)%3;
    const xyz=[],normals=[],uv=[],indices=[];
    const section=[[-.36,-.5],[.36,-.5],[.5,-.36],[.5,.36],[.36,.5],[-.36,.5],[-.5,.36],[-.5,-.36]];
    for(let cap=0;cap<2;cap++)for(let end=0;end<2;end++){
      for(let i=0;i<8;i++){
        const p=[0,0,0],n=[0,0,0],angle=(i-2.5)*Math.PI/4;
        p[axis]=(end-.5)*size[axis];
        p[u]=size[u]*section[i][0];p[v]=size[v]*section[i][1];
        if(cap)n[axis]=end?1:-1;
        else{n[u]=Math.cos(angle);n[v]=Math.sin(angle);}
        xyz.push(...p);normals.push(...n);
        if(cap)uv.push(section[i][0]+.5,section[i][1]+.5);
        else uv.push(i%2,end);
      }
    }
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      indices.push(i,j,j+8,i,j+8,i+8);
    }
    for(let i=1;i<7;i++)indices.push(16,17+i,16+i,24,24+i,25+i);
    this.setAttribute('position',new Float32BufferAttribute(xyz,3));
    this.setAttribute('normal',new Float32BufferAttribute(normals,3));
    this.setAttribute('uv',new Float32BufferAttribute(uv,2));
    this.setIndex(indices);
  }
}
