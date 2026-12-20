import {B} from './world.js';

// One surveyed native Meridian annex, not a material change for the city.
// These marks are optical only: authored glass, air, loot and collision are left intact.
export const WEST_ANNEX=Object.freeze({minX:-133,maxX:-113,minZ:-43,maxZ:-35});
export const WEST_POST=-32,WEST_SOFFIT=-33,WEST_FASCIA=-34,WEST_BEVEL=-35;
const isBand=y=>y===25||y===30||y===35;
const isPostX=x=>x===-133||x===-125||x===-121||x===-113;
export function westAnnexFinish(cx,cz,region,brFacade){
  const s=WEST_ANNEX;
  if(region!=='cheminecraft'||!brFacade||cx*16>s.maxX||cx*16+15<s.minX||
      cz*16>s.maxZ||cz*16+15<s.minZ)return null;
  const within=(x,z)=>x>=s.minX&&x<=s.maxX&&z>=s.minZ&&z<=s.maxZ;
  return {
    post:(x,y,z,id)=>id===B.OAK_LOG&&y>=20&&y<=35&&isPostX(x)&&(z===s.minZ||z===s.maxZ),
    fascia:(x,y,z,nx,nz,id)=>id===B.BRICK&&isBand(y)&&within(x,z)&&
      (nx===-1&&x===s.minX||nx===1&&x===s.maxX||nz===-1&&z===s.minZ||nz===1&&z===s.maxZ),
    soffit:(x,y,z,normal)=>normal<0&&isBand(y)&&within(x,z)
  };
}

// Continuously mapped once in the existing chunk draw. Wide seam bands fade
// at distance instead of producing aliasing in the phone view.
export const westAnnexFragment=`if(vLand.w< -31.5&&vLand.w> -35.5){
  bool post=vLand.w> -32.5;
  bool soffit=vLand.w> -33.5&&!post;
  bool bevel=vLand.w< -34.5;
  vec2 ax=abs(vWorldNorm.y)>.6?vWorldPos.xz:vec2(vWorldPos.x+vWorldPos.z,vWorldPos.y);
  float grain=texture2D(uDetail,ax*.153).r;
  vec3 charcoal=vec3(.145,.174,.177);
  vec3 sandstone=vec3(.42,.385,.31);
  vec3 bronze=vec3(.28,.187,.102);
  float edgeAA=max(fwidth(vWorldPos.y),.012);
  float course=abs(fract((vWorldPos.y+.13)*.2)-.5);
  float collar=1.-smoothstep(.036,.066+edgeAA,course);
  float joint=1.-smoothstep(.016,.058+max(fwidth(ax.x),.018),abs(fract(ax.x*.25)-.5));
  vec3 finish=post?mix(sandstone,bronze,collar*.76):soffit?charcoal*.82:bevel?bronze:sandstone;
  finish*=1.-joint*(post?.09:.20);
  diffuseColor.rgb*=finish*(.89+.15*grain)*vLand.z;
}`;
