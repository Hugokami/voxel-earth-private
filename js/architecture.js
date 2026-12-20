import {B} from './world.js';
import {WEST_SOFFIT,WEST_FASCIA,WEST_BEVEL,WEST_PORTAL} from './br-west-boulevard-finish.js';
import {HOUSE_FROST_KIND,HOUSE_FROST_TAG} from './meridian-house-finish.js';
import {BR_FACADE_SILL_LIMIT,brFacadeBelt,brFacadeTag,brFacadeTrimTag,openFacadeColumn} from './br-facade.js';

const fixed=new Uint8Array(256);
for(const id of [B.GRASS,B.DIRT,B.STONE,B.SNOW,B.SAND,B.ASPHALT,B.ROAD_WHITE,B.ROAD_YELLOW,B.SIDEWALK,B.CROSSWALK,B.BIKE_LANE,B.WATER,B.OAK_LEAVES,B.SPRUCE_LEAVES])fixed[id]=1;
fixed[B.MERIDIAN_LINTEL]=1; // keep only Shop rear lintel corners on their voxel edge
const types=new Uint8Array(256);
for(const id of [B.OAK_PLANK,B.BRICK,B.CONCRETE,B.LIMESTONE,B.SANDSTONE,B.STEEL,
 B.COPPER,B.GOLD_BLK,B.DIAMOND_BLK,B.CURTAIN_GLASS,B.DARK_GLASS,B.MARBLE_TRIM,
 B.VENT_GRATE,B.PRISMARINE,B.PINK,...Array.from({length:23},(_,i)=>39+i),107,108,109,110,111])types[id]=1;

export function buildingMaterial(id,region){
  if(region==='mountain_offroad'&&[40,42,43,45,50,53,55,65].includes(id))return 0;
  if(id===B.MERIDIAN_FROST)return HOUSE_FROST_KIND;
  if(!types[id])return 0;
  if(id===B.CURTAIN_GLASS||id===B.DARK_GLASS||id>=107&&id<=111)return 2;
  if(id===B.BRICK)return 3;
  if(id===B.VENT_GRATE||id===B.STEEL||id===B.COPPER)return 5;
  if(region==='oldvale'||id===B.OAK_PLANK||id===B.SANDSTONE)return 1;
  return 4;
}

// Only send the outside ring, never duplicate whole neighbouring chunks.
export function edgeColumns(cx,cz,lookup){
  const edge=[];
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dz)continue;
    const data=lookup((cx+dx)+','+(cz+dz));
    if(!data)continue;
    for(let z=dz<0?-1:dz?16:0;z<=(dz<0?-1:dz?16:15);z++)
      for(let x=dx<0?-1:dx?16:0;x<=(dx<0?-1:dx?16:15);x++){
        const col=new Uint8Array(data.length>>8),offset=(x&15)+(z&15)*16;
        for(let y=0;y<col.length;y++)col[y]=data[offset+256*y];
        edge[x+1+18*(z+1)]=col;
      }
  }
  return edge;
}

// One contour per storey. Corners are shared across perpendicular walls,
// soffits and floor slabs. Adjacent steps become diagonal contours.
export function architecture({pos,norm,uv,surface,ind},x0,z0,get,far,region,facadeField=null,facadeDepth=false,west=null){
  const corners=new Map();
  let facadeSills=BR_FACADE_SILL_LIMIT,westReveals=26,westJambs=8;
  function corner(x,y,z){
    const key=(x-x0)+17*(z-z0)+289*y;
    if(corners.has(key))return corners.get(key);
    let dx=0,dz=0,count=0,anchored=false;
    for(let level=y-1;level<=y;level++){
      let sx=0,sz=0,n=0;
      for(let j=-1;j<=0;j++)for(let i=-1;i<=0;i++){
        const id=get(x-x0+i,level,z-z0+j);
        if(id && !fixed[id]){
          sx+=i*2+1;sz+=j*2+1;n++;
        }else if(id&&id!==B.WATER&&id!==B.OAK_LEAVES&&id!==B.SPRUCE_LEAVES)anchored=true;
      }
      if(n===1||n===3){
        const radius=n===1?.29:-.22;
        dx+=radius*sx;dz+=radius*sz;count++;
      }
    }
    const p=anchored?[x,y,z]:[x+dx/(count||1),y,z+dz/(count||1)];
    corners.set(key,p);return p;
  }
  function vertex(p,nx,ny,nz,u,v,shade,tag){
    pos.push(...p);norm.push(Math.round(nx*94),Math.round(ny*94),Math.round(nz*94));
    uv.push(0,0);surface.push(u,v,shade,tag);
  }
  function quad(a,b,c,d,tag,shade,u0,v0,u1,v1){
    const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2];
    const bx=d[0]-a[0],by=d[1]-a[1],bz=d[2]-a[2];
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,length=Math.hypot(x,y,z)||1;
    const base=pos.length/3;
    vertex(a,x/length,y/length,z/length,u0,v0,shade,tag);
    vertex(b,x/length,y/length,z/length,u1,v0,shade,tag);
    vertex(c,x/length,y/length,z/length,u1,v1,shade,tag);
    vertex(d,x/length,y/length,z/length,u0,v1,shade,tag);
    ind.push(base,base+1,base+2,base,base+2,base+3);
  }
  function slab(q,w,h,ny){
    const [x,y,z]=q;
    // Keep large decks compact. Split rows only where the perimeter bends.
    for(let j=0;j<h;j++){
      const b=z-ny*j;
      let a=x;
      for(let end=x+1;end<=x+w;end++){
        const p=corner(end,y,b),r=corner(end,y,b-ny);
        if(end<x+w&&p[0]===end&&p[2]===b&&r[0]===end&&r[2]===b-ny){
          const next=corner(end+1,y,b),next2=corner(end+1,y,b-ny);
          if(next[0]===end+1&&next[2]===b&&next2[0]===end+1&&next2[2]===b-ny&&
             corner(a,y,b)[2]===b&&corner(a,y,b-ny)[2]===b-ny)continue;
        }
        const soffit=west?.soffit(Math.floor((a+end)*.5),y,Math.floor(b-ny*.5),ny);
        quad(corner(a,y,b),p,r,corner(a,y,b-ny),soffit?WEST_SOFFIT:ny>0?-17:-16,soffit?.71:ny>0?.94:.64,a,b,end,b-ny);
        a=end;
      }
    }
  }
  const along=(p,q,f)=>p.map((v,i)=>v+(q[i]-v)*f);
  function wall(q,nx,nz,w,h,kind){
    // Match the ordinary window contour, only replace its surface finish.
    const frosted=kind===HOUSE_FROST_KIND;
    if(frosted)kind=2;
    const [x,y,z]=q;
    const u0=nz*x-nx*z;
    const height=region==='oldvale'?3:region==='cheminecraft'?4:5;
    const period=kind===2?3.3:4.1;
    const plain=kind>=5||h<2||(w<2&&kind!==2);
    const tag=plain?(kind===5?-18:-19):-10-kind;
    const at=(u,v)=>corner(x+nz*u,y+v,z-nx*u);
    const offset=(p,t,v)=>[p[0]+nx*t,p[1]+v,p[2]+nz*t];
    const dressedAt=(i,v)=>openFacadeColumn(facadeField,
      x-x0+nz*i+(nz+nx-1)/2,y+v,z-z0-nx*i+(nz-nx-1)/2);
    // At most four full sills enter the existing chunk batch, only at near
    // quality. Anchor on an entire solid bay above ground, never across gaps.
    function sill(i,bottom,top){
      if(!facadeSills||kind===2)return;
      const base=u0+i,center=(Math.floor(base/period)+.5)*period;
      if(center<base||center>=base+1)return;
      const reach=(kind===1?.32:kind===3?.367:.39)*period;
      const left=center-u0-reach,right=center-u0+reach;
      if(left<=.025||right>=w-.025)return;
      const sillPosition=kind===1?.185:kind===3?.196:.174;
      let bottomY=1+height*(Math.floor((y+bottom-1)/height)+sillPosition);
      if(bottomY<y+bottom+.035)bottomY+=height;
      const high=bottomY+.135;
      if(high>=y+top-.045)return;
      const row=Math.floor(bottomY);
      for(let cell=Math.floor(left);cell<=Math.floor(right);cell++){
        const wx=x-x0+nz*cell+(nz-nx-1)/2,wz=z-z0-nx*cell+(-nx-nz-1)/2;
        const floorTop=facadeField[wx+nx+1+(wz+nz+1)*18]>>>8;
        if(!dressedAt(cell,bottom)||floorTop>bottomY-1.24||buildingMaterial(get(wx,row,wz),region)!==kind)return;
      }
      function sample(u,v){
        const c=Math.floor(u),r=Math.floor(v),s=u-c,t=v-r;
        const a=at(c,r),b=at(c+1,r),d=at(c,r+1),e=at(c+1,r+1);
        return [(a[0]+(b[0]-a[0])*s)*(1-t)+(d[0]+(e[0]-d[0])*s)*t,y+v,
          (a[2]+(b[2]-a[2])*s)*(1-t)+(d[2]+(e[2]-d[2])*s)*t];
      }
      const a=sample(left,bottomY-y),b=sample(right,bottomY-y),c=sample(right,high-y),d=sample(left,high-y);
      const depth=kind===3?.31:kind===1?.28:.23,trim=brFacadeTrimTag(kind);
      const e=offset(a,depth,0),f=offset(b,depth,0),g=offset(c,depth,0),k=offset(d,depth,0);
      quad(e,f,g,k,trim,.83,0,0,1,1);
      quad(d,k,g,c,trim,1,0,0,1,1);
      quad(a,b,f,e,trim,.58,0,0,1,1);
      quad(a,e,k,d,trim,.73,0,0,1,1);
      quad(b,c,g,f,trim,.73,0,0,1,1);
      facadeSills--;
    }
    for(let i=0;i<w;i++){
      let a=at(i,0),b=at(i+1,0),start=0;
      for(let j=1;j<=h;j++){
        const d=at(i,j),c=at(i+1,j);
        const straight=a[0]===d[0]&&a[2]===d[2]&&b[0]===c[0]&&b[2]===c[2];
        const belt=!plain&&(j===h||(y+j)%height===0);
        if(straight&&!belt&&j<h){
          const p=at(i,j+1),r=at(i+1,j+1);
          if(p[0]===a[0]&&p[2]===a[2]&&r[0]===b[0]&&r[2]===b[2])continue;
        }
        const u=(u0+i)/(3*period);
        const lx=x-x0+nz*i+(nz-nx-1)/2,lz=z-z0-nx*i+(-nx-nz-1)/2;
        const dressed=facadeField&&!plain&&dressedAt(i,start);
        const native=west?get(lx,y+start,lz):0;
        const authored=west?.fascia(x0+lx,y+start,z0+lz,nx,nz,native);
        const porch=west?.portal(x0+lx,y+start,z0+lz,native)&&y+j<=28;
        if(authored&&!far&&westReveals>0&&j-start===1){
          // One low chamfer under each visible balcony bay; the new center
          // band projects only .115m and never becomes a collision surface.
          const e=offset(along(a,d,.22),.115,0),f=offset(along(b,c,.22),.115,0);
          const g=offset(along(b,c,.65),.115,0),k=offset(along(a,d,.65),.115,0);
          // Retain the original face behind short runs and at their ends.
          quad(a,b,c,d,WEST_FASCIA,.94,0,0,1,1);
          quad(a,b,f,e,WEST_SOFFIT,.82,0,0,1,1);
          quad(e,f,g,k,WEST_BEVEL,.90,0,0,1,1);
          quad(k,g,c,d,WEST_FASCIA,.94,0,0,1,1);
          westReveals--;
        }else if(porch){
          quad(a,b,c,d,WEST_PORTAL,.92,0,0,1,1);
          // A small angled bronze chamfer follows the public portal's two
          // actual front jambs, not the open passage or any street furniture.
          const x=x0+lx,z=z0+lz;
          if(!far&&nz===-1&&z===-46&&y+start<25&&westJambs>0&&(x===-125||x===-121)){
            const end=x===-125?.16:.84,edge=x===-125?.37:.63;
            const near=along(a,b,end),top=along(d,c,end);
            const outer=along(a,b,edge),rise=along(d,c,edge);
            const e=offset(outer,.108,0),f=offset(rise,.108,0);
            if(end<edge)quad(near,e,f,top,WEST_BEVEL,.92,0,0,1,1);
            else quad(e,near,top,f,WEST_BEVEL,.92,0,0,1,1);
            westJambs--;
          }
        }else{
          quad(a,b,c,d,authored?WEST_FASCIA:frosted?HOUSE_FROST_TAG:dressed?brFacadeTag(kind):tag,
            authored?.94:kind===5?.66:1,u,(y+start-1)/(height*3),u+1/(period*3),(y+j-1)/(height*3));
        }
        // A thin coping follows the roof contour, including single-bay ends.
        const above=get(lx,y+j,lz);
        if(!authored&&!porch&&j===h&&!above&&kind!==6&&w>=2&&h>=2){
          const edge=region==='oldvale'?.29:.18;
          const e=offset(d,edge,-.09),f=offset(c,edge,-.09);
          const g=offset(d,edge,.09),k=offset(c,edge,.09);
          quad(offset(d,0,-.18),offset(c,0,-.18),f,e,-18,.68,0,0,1,1);
          quad(e,f,k,g,-16,1,0,0,1,1);
          quad(g,k,offset(c,-.15,.01),offset(d,-.15,.01),-17,1,0,0,1,1);
        }else if(!authored&&!porch&&belt&&!far){
          const depth=kind===4?.45:kind===2?.19:.24;
          const left=dressed?brFacadeBelt(kind,u*3):depth;
          const right=dressed?brFacadeBelt(kind,u*3+1/period):depth;
          const e=offset(d,left,-.12),f=offset(c,right,-.12);
          const g=offset(d,left,.015),k=offset(c,right,.015);
          quad(offset(d,0,-.24),offset(c,0,-.24),f,e,-18,.67,0,0,1,1);
          quad(e,f,k,g,-16,1,0,0,1,1);
          quad(g,k,c,d,-17,1,0,0,1,1);
        }
        if(!authored&&!porch&&dressed&&facadeDepth&&!far)sill(i,start,j);
        start=j;a=d;b=c;
      }
    }
  }
  return {slab,wall,corner};
}
