import {B} from './world.js';

// One surveyed native Meridian annex, not a material change for the city.
// These marks are optical only: authored glass, air, loot and collision are left intact.
export const WEST_ANNEX=Object.freeze({minX:-133,maxX:-113,minZ:-46,maxZ:-35});
export const WEST_POST=-32,WEST_SOFFIT=-33,WEST_FASCIA=-34,WEST_BEVEL=-35,WEST_PORTAL=-36;
const isBand=y=>y===25||y===30||y===35;
const isPostX=x=>x===-133||x===-125||x===-121||x===-113;
export function westAnnexFinish(cx,cz,region,brFacade){
  const s=WEST_ANNEX;
  if(region!=='cheminecraft'||!brFacade||cx*16>s.maxX||cx*16+15<s.minX||
      cz*16>s.maxZ||cz*16+15<s.minZ)return null;
  const within=(x,z)=>x>=s.minX&&x<=s.maxX&&z>=s.minZ&&z<=s.maxZ;
  return {
    post:(x,y,z,id)=>id===B.OAK_LOG&&y>=20&&y<=35&&isPostX(x)&&(z===-43||z===s.maxZ),
    fascia:(x,y,z,nx,nz,id)=>id===B.BRICK&&isBand(y)&&within(x,z)&&z>=-43&&
      (nx===-1&&x===s.minX||nx===1&&x===s.maxX||nz===-1&&z===-43||nz===1&&z===s.maxZ),
    portal:(x,y,z,id)=>id===B.BRICK&&x>=-125&&x<=-121&&z>=-46&&z<=-44&&y>=21&&y<=27,
    soffit:(x,y,z,normal)=>normal<0&&isBand(y)&&within(x,z)
  };
}

// Continuously mapped once in the existing chunk draw. Wide seam bands fade
// at distance instead of producing aliasing in the phone view.
export const westAnnexFragment=`if(vLand.w< -31.5&&vLand.w> -36.5){
  bool post=vLand.w> -32.5;
  bool soffit=vLand.w> -33.5&&!post;
  bool portal=vLand.w< -35.5;
  bool bevel=vLand.w< -34.5&&!portal;
  vec2 ax=abs(vWorldNorm.y)>.6?vWorldPos.xz:vec2(vWorldPos.x+vWorldPos.z,vWorldPos.y);
  float grain=texture2D(uDetail,ax*.153).r;
  vec3 graphite=vec3(.122,.161,.181);
  vec3 limestone=vec3(.42,.38,.30);
  vec3 bronze=vec3(.325,.218,.111);
  float edge=abs(fract(ax.x)-.5)*2.;
  float fade=1.-smoothstep(.03,.18,fwidth(ax.x));
  float seam=smoothstep(.84,.98,edge)*fade;
  vec3 finish=post?mix(graphite,bronze*.58,seam*.54):soffit?graphite*.78:
    portal?mix(graphite,limestone*.59,seam*.50):bevel?bronze:limestone;
  diffuseColor.rgb*=finish*(.87+.17*grain)*vLand.z;
}`;
