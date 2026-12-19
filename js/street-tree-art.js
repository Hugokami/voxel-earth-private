const TAU=2*Math.PI;
const bark=[.218,.119,.063],tipBark=[.273,.164,.089];
// Canopy centres and radii in the planter's local frame. Four styles share a
// green palette and street-scale silhouette, not four unrelated asset packs.
const profiles=[
  // rounded hornbeam, with an intentionally offset lower skirt
  {bloom:[0,3.82,0,1.06,1.16,.98],side:[[-.64,3.56,.17,.77,.81,.70],[.58,3.81,-.23,.70,.74,.68]],
    green:[.128,.273,.105]},
  // upright lime, narrower at the top without a single pointed pyramid
  {bloom:[.04,4.00,0,.79,1.20,.77],side:[[-.40,3.43,-.14,.68,.70,.64],[.46,3.74,.11,.61,.77,.61]],
    green:[.174,.311,.107]},
  // low, wide canopy, with taller growth toward the inner fork
  {bloom:[-.07,3.72,.04,1.16,.96,.97],side:[[-.55,3.52,-.34,.71,.72,.67],[.65,3.65,.32,.71,.80,.64]],
    green:[.105,.241,.115]},
  // coastal wind-shaped tree, most mass on one side but no extra reach
  {bloom:[.20,3.86,.05,1.01,1.11,.93],side:[[-.38,3.46,-.31,.75,.75,.68],[.74,3.69,.19,.62,.87,.60]],
    green:[.194,.288,.122]}
];
const nearLayers=[[-1,.48,-.67,.70],[-.55,.88,-.33,.82],[.03,1,.15,1.00],[.62,.83,.63,1.13],[1,.35,.92,1.17]];
const farLayers=[[-1,.48,-.66,.76],[-.48,.95,-.24,.89],[.26,1,.43,1.08],[1,.40,.91,1.17]];
const tagLeaf=-3,tagWood=-4;

function variation(x,z,stream){
  let n=Math.imul(x+stream*29,0x1e35a7bd)^Math.imul(z-stream*17,0x35a17a4d);
  n=Math.imul(n^n>>>15,0x2c1b3c6d);n=Math.imul(n^n>>>12,0x297a2d39);
  return ((n^n>>>15)>>>0)/4294967296;
}
function rings(indices,first,n,layers){
  for(let j=1;j<layers;j++)for(let i=0;i<n;i++){
    const a=first+(j-1)*n+i,b=first+(j-1)*n+(i+1)%n;
    indices.push(a,a+n,b,b,a+n,b+n);
  }
  const last=first+(layers-1)*n;
  for(let i=1;i<n-1;i++)indices.push(first,first+i,first+i+1,last,last+i+1,last+i);
}

// Emits into the existing chunk batch. No mesh object, material, texture or
// extra shadow pass is created; the exact old planter selection remains outside.
export function streetTreeEmitter(pos,indices,vert,far){
  function canopy(x,y,z,rx,ry,rz,angle,tone,seed,trim){
    const layers=trim?farLayers:nearLayers,count=trim?5:6,first=pos.length/3;
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let j=0;j<layers.length;j++){
      const [dy,r,up,light]=layers[j];
      for(let i=0;i<count;i++){
        const a=i*TAU/count,ac=Math.cos(a),as=Math.sin(a);
        const grain=.88+.24*variation(seed,i,j+1);
        const lx=ac*rx*r*grain,lz=as*rz*r*grain;
        const sy=dy===1?dy:dy+(variation(seed,i,8)-.5)*.14;
        vert(x+c*lx-s*lz,y+ry*sy,z+s*lx+c*lz,c*ac-s*as,up,s*ac+c*as,tone,
          light*(.92+.16*variation(seed,j,i+12)),tagLeaf);
      }
    }
    rings(indices,first,count,layers.length);
  }

  function stem(x,y,z,ex,ey,ez,r0,r1,tone,angle){
    const n=far?4:5,first=pos.length/3;
    const dx=ex-x,dy=ey-y,dz=ez-z,d=Math.hypot(dx,dz),len=Math.hypot(d,dy);
    const ux=d>.001?dz/d:1,uz=d>.001?-dx/d:0;
    const vx=-uz*dy/len,vy=(uz*dx-ux*dz)/len,vz=ux*dy/len;
    for(let j=0;j<2;j++){
      const r=j?r1:r0;
      for(let i=0;i<n;i++){
        const a=i*TAU/n+angle,c=Math.cos(a),s=Math.sin(a);
        const nx=c*ux+s*vx,ny=s*vy,nz=c*uz+s*vz;
        vert((j?ex:x)+nx*r,(j?ey:y)+ny*r,(j?ez:z)+nz*r,nx,ny,nz,tone,.88+j*.12,tagWood);
      }
    }
    rings(indices,first,n,2);
  }

  return (worldX,worldZ,ground)=>{
    const cx=worldX+.5,cz=worldZ+.5;
    const type=profiles[Math.floor(variation(worldX,worldZ,0)*profiles.length)];
    const turn=variation(worldX,worldZ,1)*TAU,c=Math.cos(turn),s=Math.sin(turn);
    const spread=.92+variation(worldX,worldZ,2)*.115,tall=.94+variation(worldX,worldZ,3)*.099;
    const tone=type.green,seed=(worldX^Math.imul(worldZ,31337))|0;
    const wx=(x,z)=>cx+(x*c-z*s)*spread,wz=(x,z)=>cz+(x*s+z*c)*spread;
    const [x,y,z,rx,ry,rz]=type.bloom;
    stem(cx,ground+.23,cz,wx(x*.77,z*.77),ground+(y-.28)*tall,wz(x*.77,z*.77),
      .144,.056,bark,turn);
    if(!far)for(const [k,[bx,by,bz]] of type.side.entries()){
      stem(wx(x*.24,z*.24),ground+(2.03+.185*k)*tall,wz(x*.24,z*.24),
        wx(bx*.82,bz*.82),ground+(by-.20)*tall,wz(bx*.82,bz*.82),
        .092-k*.012,.038,tipBark,turn+.5*k);
    }
    const proxy=far?1.12:1;
    canopy(wx(x,z),ground+y*tall,wz(x,z),rx*spread*proxy,ry*tall,rz*spread*proxy,turn,tone,seed,far);
    if(!far)for(const [j,[bx,by,bz,bw,bh,bd]] of type.side.entries()){
      // Offset, differently sized lobes are visible in the silhouette, not a
      // symmetric four-ball cross. Small lobes reuse the proxy polygon budget.
      canopy(wx(bx,bz),ground+by*tall,wz(bx,bz),bw*spread,bh*tall,bd*spread,
        turn+.59+.91*j,tone,seed+69*(j+1),true);
    }
  };
}
