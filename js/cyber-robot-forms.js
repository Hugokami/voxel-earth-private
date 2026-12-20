// Compact decorative shapes for the ceramic BR operator. Ring contours are
// normalized visual studies and independent of the gameplay avatar shape.
import * as T from 'three';

const contours={
  suit:[[0,.62,.63,0],[.20,.88,.86,-.025],[.66,1,1,0],[1,.76,.78,.035]],
  mask:[[0,.67,.66,-.04],[.23,.9,.95,-.045],[.67,1,.98,.006],[1,.66,.72,.034]],
  crown:[[0,.92,.94,.005],[.35,1,1,0],[.77,.84,.86,.025],[1,.49,.60,.040]],
  chest:[[0,.59,.68,-.01],[.29,.79,.93,-.02],[.72,1,1,0],[1,.81,.70,.023]],
  spine:[[0,.72,.64,-.01],[.35,.92,.90,.025],[.70,1,1,0],[1,.82,.74,-.032]],
  pauldron:[[0,.66,.66,.015],[.22,.93,.91,0],[.51,1,1,-.03],[1,.58,.61,.008]],
  calf:[[0,.81,.78,.018],[.28,1,1,-.015],[.68,.75,.96,.006],[1,.56,.65,.041]],
  forearm:[[0,.89,.79,.007],[.28,1,1,-.01],[.67,.84,.89,-.018],[1,.54,.64,.03]],
  hand:[[0,.69,.74,0],[.24,.93,.88,0],[.75,1,1,0],[1,.78,.77,0]],
  tab:[[0,.85,.76,0],[1,.76,.73,.03]],
  heel:[[0,.89,.98,-.006],[.27,1,1,0],[.56,.94,.93,.005],[1,.67,.78,.038]]
};
function profile(n,w,h,d,kind){
  const rings=contours[kind];
  const pos=[],uv=[],idx=[];
  const exponent=kind==='mask'||kind==='crown'?.67:.66;
  function v(i,y,rx,rz,shift){
    const phase=i*2*Math.PI/n,x=Math.cos(phase),z=Math.sin(phase);
    pos.push(Math.sign(x)*Math.abs(x)**exponent*w*rx*.5,
      (y-.5)*h,Math.sign(z)*Math.abs(z)**exponent*d*rz*.5+d*shift);
    uv.push(i/n,y);
  }
  for(const ring of rings)for(let i=0;i<=n;i++)v(i,...ring);
  for(let r=0;r<rings.length-1;r++)for(let i=0;i<n;i++){
    const a=r*(n+1)+i,b=a+n+1;
    idx.push(a,b,a+1,a+1,b,b+1);
  }
  for(const end of [0,rings.length-1]){
    const [y,,,shift]=rings[end],start=pos.length/3;
    pos.push(0,(y-.5)*h,d*shift);uv.push(.5,.5);
    for(let i=0;i<n;i++)v(i,...rings[end]);
    for(let i=0;i<n;i++){
      const a=start+1+i,b=start+1+(i+1)%n;
      idx.push(start,end?b:a,end?a:b);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  // The endpoints intentionally repeat for UV continuity, not a hard seam.
  const nr=g.attributes.normal,a=new T.Vector3(),b=new T.Vector3();
  for(let r=0;r<rings.length;r++){
    const first=r*(n+1),last=first+n;
    a.fromBufferAttribute(nr,first).add(b.fromBufferAttribute(nr,last)).normalize();
    nr.setXYZ(first,a.x,a.y,a.z);nr.setXYZ(last,a.x,a.y,a.z);
  }
  return g;
}

// Curved face shield and ribbon. Depth folds the edges toward the helmet or
// chest; center droops slightly, not a flat rectangle placed on the surface.
function band(w,h,d,swept){
  const pos=[],uv=[],idx=[];
  for(let i=0;i<=6;i++){
    const q=i/3-1,t=Math.abs(q),lift=h*(swept?t*.48:t*.24);
    const cut=(i===0||i===6)?.66:1;
    pos.push(q*w*.5,lift-h*.5*cut,d*t*t,q*w*.5,lift+h*.5*cut,d*t*t);
    uv.push(i/6,0,i/6,1);
    if(i<6){const a=i*2;idx.push(a,a+1,a+2,a+2,a+1,a+3);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

// Dark metal socket with a real bevel, depth, and dark recessed back.
// Polygon faces are intentionally colored by level so the aperture reads
// as volume even without shadow maps.
function recess(w,h,d){
  const edge=[[-.5,-.26],[-.32,-.5],[.32,-.5],[.5,-.26],[.5,.26],[.32,.5],[-.32,.5],[-.5,.26]];
  const verts=[],uv=[],indices=[],dim=[];
  for(const [scale,z,shade] of [[1,d*.50,.80],[.97,-d*.50,.98],[.69,-d*.49,.54],[.58,d*.25,.24]])
    for(const [x,y] of edge){verts.push(x*w*scale,y*h*scale,z);uv.push(x+.5,y+.5);dim.push(shade);}
  for(let k=0;k<3;k++)for(let i=0;i<8;i++){
    const n=(i+1)%8,a=k*8+i,b=k*8+n,c=a+8,e=b+8;
    indices.push(a,c,b,b,c,e);
  }
  for(let i=1;i<7;i++){indices.push(0,i,i+1);indices.push(24,24+i+1,24+i);}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  g.userData.shades=dim;g.computeVertexNormals();return g;
}

function stencil(w,h){
  // Small original glyphs built from 2D strokes in the same opaque batch.
  const glyphs=[
    [[.09,.82,.39,.11],[.39,.11,.70,.82]],
    [[.11,.14,.11,.81],[.11,.81,.62,.81],[.11,.51,.53,.51],[.11,.14,.62,.14]],
    [[.12,.15,.12,.80],[.12,.80,.63,.80],[.63,.80,.63,.15],[.63,.15,.12,.15]],
    [[.10,.81,.66,.81],[.66,.81,.33,.13]]
  ];
  const vertices=[],uv=[],idx=[];
  for(let g=0;g<glyphs.length;g++)for(const [x1,y1,x2,y2] of glyphs[g]){
    const a=(g+x1)/4*w-w*.5,b=(y1-.5)*h,c=(g+x2)/4*w-w*.5,d=(y2-.5)*h;
    const norm=Math.hypot(c-a,d-b)||1,o=.045*h,nx=(d-b)/norm*o,ny=-(c-a)/norm*o,k=vertices.length/3;
    vertices.push(a+nx,b+ny,0,a-nx,b-ny,0,c+nx,d+ny,0,c-nx,d-ny,0);
    uv.push(0,0,0,1,1,0,1,1);idx.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  return g;
}

// One soft closed finger bank, not four little rigid claws. Shallow grooves
// turn down over the curled face and taper towards the connected dorsal palm.
function fingers(w,h,d){
  const sections=[
    [-.50,.43,1],[-.33,1,1],[-.26,.89,.91],[-.19,1,1],
    [-.07,1,1],[0,.89,.91],[.07,1,1],[.19,.99,1],
    [.26,.87,.91],[.33,.95,1],[.50,.41,1]
  ];
  const pos=[],uv=[],idx=[],shades=[],n=8;
  function ringVertex(x,r,shade,i){
    const phase=i/n*2*Math.PI,c=Math.cos(phase),s=Math.sin(phase);
    const curl=.075*h*(1-4*x*x);
    const y=Math.sign(c)*Math.abs(c)**.78,z=Math.sign(s)*Math.abs(s)**.76;
    pos.push(x*w,y*h*r*.5-curl,z*d*(r*.65+.35)*.5);
    uv.push(x+.5,i/n);
    shades.push(c<-.12||s<-.55?shade:1);
  }
  for(const [x,r,shade] of sections)for(let i=0;i<=n;i++)ringVertex(x,r,shade,i);
  for(let j=0;j<sections.length-1;j++)for(let i=0;i<n;i++){
    const a=j*(n+1)+i,b=a+n+1;
    idx.push(a,a+1,b,b,a+1,b+1);
  }
  for(const end of [0,sections.length-1]){
    const [x,r,shade]=sections[end],center=pos.length/3;
    pos.push(x*w,0,0);uv.push(x+.5,.5);shades.push(1);
    for(let i=0;i<n;i++)ringVertex(x,r,shade,i);
    for(let i=0;i<n;i++){
      const a=center+1+i,b=center+1+(i+1)%n;
      idx.push(center,end?a:b,end?b:a);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  const normal=g.attributes.normal,a=new T.Vector3(),b=new T.Vector3();
  for(let j=0;j<sections.length;j++){
    const first=j*(n+1),last=first+n;
    a.fromBufferAttribute(normal,first).add(b.fromBufferAttribute(normal,last)).normalize();
    normal.setXYZ(first,a.x,a.y,a.z);normal.setXYZ(last,a.x,a.y,a.z);
  }
  g.userData.shades=shades;
  return g;
}

export function cyberArmorShape(shape,w,h,d){
  if(shape==='fingers')return fingers(w,h,d);
  if(shape==='recess')return recess(w,h,d);
  if(shape==='stencil')return stencil(w,h);
  if(shape==='arc'||shape==='rail')return band(w,h,d,shape==='rail');
  if(shape==='round'||shape==='pin')return new T.CylinderGeometry(w/2,w/2,h,shape==='pin'?6:8,1);
  if(shape==='grip')return new T.BoxGeometry(w,h,d);
  const profileName=Object.hasOwn(contours,shape)?shape:'suit';
  return profile(profileName==='mask'||profileName==='crown'?12:profileName==='tab'?6:8,w,h,d,profileName);
}
