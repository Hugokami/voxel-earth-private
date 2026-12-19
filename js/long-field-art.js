// Original, non-functional ceramic shell studies for the fictional game.
// These are dimensionless cross-sections, not references to real mechanisms.
import {BufferGeometry,Float32BufferAttribute,Color} from 'three';

const piece=(name,colors,silhouette,mark)=>({name,colors,silhouette,mark});
export const LONG_FIELD_ART=Object.freeze({
  m416:piece('Glacier',[0x3e6073,0x7dabb9,0xb8d8dc,0x71eaf7],[[.70,.90,.80],[.86,1.01,.90],[.11,-.05,.05],.64,.67],1),
  akm:piece('Cinder',[0x753f30,0xb86c48,0xf0af73,0xffb66d],[[.60,.97,.94],[.66,1,.72],[.15,.02,-.10],.79,.52],2),
  scar_l:piece('Dune',[0x7e684a,0xbfa47b,0xf1ddaa,0xffda84],[[.91,1,.67],[.70,.87,.96],[-.09,.02,.11],.76,.71],3),
  awp:piece('Boreal',[0x3b6758,0x5f9680,0x9bdbc3,0xa6fac3],[[.99,.87,.54],[.90,.84,.54],[-.12,.01,.12],.63,.49],4),
  kar98:piece('Amberwood',[0x5c493a,0x976d56,0xc7a57c,0xffcc87],[[.65,.88,.95],[.65,1,.69],[.14,-.015,-.08],.71,.58],5),
  mini14:piece('Mercury',[0x586384,0x879eba,0xbfcde1,0x97deff],[[.87,.96,.62],[.70,.82,.91],[-.09,0,.08],.66,.76],6),
  m870:piece('Coral',[0x793e43,0xa86160,0xef9890,0xffb9a3],[[.66,.96,.84],[.60,.95,.77],[.08,-.06,-.01],.80,.53],7),
  s12k:piece('Iris',[0x50406c,0x8e609e,0xcca6d2,0xf9a6ff],[[.68,.94,.96],[.64,.92,.72],[.12,.025,-.10],.58,.76],8),
  m249:piece('Foundry',[0x625b42,0x9d8b5a,0xe4ca84,0xffc45e],[[.77,.94,.72],[.77,1,.86],[.05,-.05,.01],.77,.64],9)
});

// Flat decorative ceramic appliqués, cut to different silhouettes. Matching
// vertex/index budgets let these replace the old identically cut badge.
export const LONG_FIELD_MARKS=Object.freeze([
  null,
  [-.50,-.12,-.31,-.50,.31,-.50,.50,-.12,.25,.48,-.50,.32],
  [-.50,-.33,-.33,-.50,.48,-.50,.50,.17,.29,.50,-.29,.50],
  [-.50,-.15,-.23,-.50,.39,-.50,.50,.06,.31,.50,-.38,.46],
  [-.50,-.32,-.30,-.50,.35,-.27,.50,.17,.32,.50,-.34,.50],
  [-.49,-.33,-.37,-.50,.28,-.38,.50,.13,.37,.40,-.50,.50],
  [-.50,-.38,-.18,-.50,.29,-.33,.50,.09,.09,.50,-.42,.38],
  [-.50,-.18,-.28,-.50,.40,-.42,.50,.08,.19,.48,-.40,.50],
  [-.50,-.38,-.26,-.50,.35,-.50,.50,-.04,.37,.50,-.30,.37],
  [-.50,-.44,-.26,-.50,.32,-.42,.50,.10,.14,.50,-.37,.42]
]);

// Instead of stacked rectangles, loft one six-sided chamfered shell through
// three different sections. This replaces both old core boxes in 32 triangles.
export function sculptLongFieldShell({colors,silhouette},swept=false){
  const [width,rise,lift,upper,lower]=silhouette;
  const cross=[[-.5,-.05],[-lower*.5,-.5],[lower*.5,-.5],[.5,-.05],[upper*.5,.5],[-upper*.5,.5]];
  const [under,side,top]=colors.map(c=>new Color(c));
  const position=[],uv=[],indices=[],color=[];
  // Darker lower edge and brighter upper bevel make the changing planes
  // read in plain daylight without a new texture, light, or material.
  const paint=[side.clone().lerp(under,.66),under,side.clone().lerp(under,.66),
    side.clone().lerp(top,.37),top,side.clone().lerp(top,.37)];
  function v(r,i,p){
    const [x,y]=cross[i], shade=.72+r*.14;
    const taper=swept?.76+r*.10:1;
    position.push(x*width[r]*taper,y*rise[r]+lift[r]*(swept?.5:1),r*.5-.5);
    uv.push((i%6)/5,r/2);
    color.push(p.r*shade,p.g*shade,p.b*shade);
  }
  for(let face=0;face<6;face++){
    const start=position.length/3,end=(face+1)%6;
    for(let r=0;r<3;r++){v(r,face,paint[face]);v(r,end,paint[face]);}
    for(let r=0;r<4;r+=2)indices.push(start+r,start+r+1,start+r+2,start+r+1,start+r+3,start+r+2);
  }
  for(const r of [0,2]){
    const start=position.length/3;
    for(let i=0;i<6;i++)v(r,i,r===0?under:side);
    for(let i=1;i<=4;i++)
      indices.push(start,r===0?start+i+1:start+i,r===0?start+i:start+i+1);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(position,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setAttribute('color',new Float32BufferAttribute(color,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
