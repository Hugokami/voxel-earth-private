// The contour field stores the tallest non-vegetation solid in the adjacent
// column. Only a known, open-to-sky column exposes a facade; rooms and unknown
// chunk borders keep their previous finish. This never edits world voxels.
export function openFacadeColumn(field,x,y,z){
  const top=field?.[x+1+(z+1)*18]>>>8;
  return top>0&&top<=y;
}

export const brFacadeTag=kind=>-20-kind;
export const brFacadeTrimTag=kind=>-24-kind;
export const BR_FACADE_SILL_LIMIT=4;

// Re-sculpt the existing floor-band quads. Inboard piers stay flat; the
// silhouette projects under the center of a window bay, never beyond the old lip.
export function brFacadeBelt(kind,bay){
  const phase=bay-Math.floor(bay);
  const depth=kind===1?.24:kind===2?.19:kind===3?.24:.28;
  return depth*(.68+.32*Math.min(1,Math.min(phase,1-phase)*7));
}

// Near and far share a stable bay grid. The signed edge profiles are shaded
// rather than cut out: every window remains the original solid wall.
export const brFacadeShader=`
float brFacadeRect(vec2 p, vec2 extent, float aa) {
  vec2 d=abs(p)-extent;
  return 1.0-smoothstep(-aa,aa,max(d.x,d.y));
}

vec3 brFacadeSurface(float kind, vec2 grid, vec2 footprint, float grain, float night, out float litPane) {
  bool old=kind<1.5;
  bool curtain=kind>1.5 && kind<2.5;
  bool brick=kind>2.5 && kind<3.5;
  float mip=max(footprint.x,footprint.y);
  float aa=clamp(mip*.58,.012,.105);
  float detail=1.0-smoothstep(.07,.25,mip);
  vec2 tile=fract(grid);
  vec2 p=tile-vec2(.5,.52);
  vec2 span=curtain?vec2(.407,.388):brick?vec2(.316,.31):old?vec2(.275,.329):vec2(.338,.33);

  // Squared arch/stone reveal on warehouse bays, sharper cuts on city blocks.
  vec2 reveal=p;
  if(brick)reveal.y+=max(0.,abs(p.x)-.108)*.55*smoothstep(.02,.23,p.y);
  float recess=brFacadeRect(reveal,span,aa);
  float aperture=brFacadeRect(reveal-vec2(.013,-.012),span-vec2(.064,.077),aa);
  float apertureShadow=brFacadeRect(reveal+vec2(-.021,.032),span+vec2(.012,.026),aa);
  vec3 body=old?vec3(.49,.349,.205):curtain?vec3(.174,.234,.27):brick?vec3(.34,.097,.054):vec3(.467,.456,.39);
  vec3 bevel=old?vec3(.81,.657,.435):curtain?vec3(.397,.528,.55):brick?vec3(.65,.47,.31):vec3(.759,.689,.55);
  vec3 gasket=curtain?vec3(.066,.116,.145):vec3(.063,.051,.039);
  vec2 item=floor(grid);
  float cellTone=fract(dot(item,vec2(.618,.382)));

  float course=abs(fract(grid.y*4.)-.5);
  float joint=abs(fract(grid.x*(brick?2.:1.)+.5*mod(floor(grid.y*4.),2.))-.5);
  float masonry=smoothstep(.434,.491,max(course,.965*joint))*detail;
  body*=.91+grain*.18+cellTone*.078;
  body=mix(body,body*.73,masonry*(old?.24:.12));
  if(brick){
    float row=floor(grid.y*10.);
    float run=grid.x*4.4+.5*mod(row,2.);
    vec2 courseCell=vec2(fract(run),fract(grid.y*10.));
    float minEdge=min(min(courseCell.x,1.-courseCell.x),min(courseCell.y,1.-courseCell.y));
    float mortar=(1.-smoothstep(.043,.118,minEdge))*detail;
    float blockTone=fract(dot(vec2(floor(run),row),vec2(.697,.533)));
    body*=.79+.28*blockTone+.18*smoothstep(.15,.54,courseCell.y)*detail;
    body=mix(body,vec3(.32,.225,.149),mortar*.83);
  }

  // A dark reveal sits behind the illuminated sill and a slimmer header.
  vec3 outside=mix(body,body*.51,apertureShadow*.69);
  vec3 face=mix(outside,bevel,recess);
  float lower=smoothstep(.025,.30,-reveal.y)*.24;
  vec3 inside=mix(gasket,bevel*.54,lower);
  if(old||brick){
    float sideLight=smoothstep(.11,.30,-reveal.x);
    float overhead=smoothstep(.045,.25,reveal.y);
    inside=mix(inside,bevel*.59,sideLight*.66);
    inside=mix(inside,gasket*.27,overhead*.74);
    face=mix(face,bevel*.80,smoothstep(.12,.29,-reveal.x)*recess*detail*.34);
  }
  // A sealed backing, not a lit room. Broad sky tint stays stable across
  // bays; dark edges reinforce the existing reveal without claiming depth.
  float skyTint=smoothstep(-.25,.30,p.y);
  vec3 sealed=mix(vec3(.037,.052,.055),vec3(.127,.157,.161),skyTint);
  if(curtain)sealed=mix(sealed,vec3(.115,.159,.178),.35);
  if(old)sealed=mix(sealed,vec3(.089,.080,.061),.41);
  sealed*=.93+cellTone*.12;
  float panelEdge=smoothstep(.68,1.,max(abs(p.x)/span.x,abs(p.y)/span.y));
  sealed=mix(sealed,gasket*.72,panelEdge*.54);
  if(brick){
    // Coated steel relief behind the masonry. Remove the repeated slats
    // before their projected period becomes too small to resolve.
    float slatFade=1.0-smoothstep(.012,.045,footprint.y);
    float seam=fract((p.y+.42)*11.0);
    float relief=smoothstep(.08,.26,seam)*(1.-smoothstep(.26,.68,seam));
    float slatShadow=1.-smoothstep(.02,.21,seam);
    vec3 coated=mix(vec3(.082,.082,.073),vec3(.155,.150,.131),skyTint);
    sealed=coated*(.89+slatFade*(.15*relief-.14*slatShadow));
    float track=smoothstep(.68,.94,abs(p.x)/span.x);
    sealed=mix(sealed,gasket*.59,track*.64);
  }else{
    vec2 edge=vec2(.017,.39);
    float mullion=brFacadeRect(p,edge,aa);
    float transom=brFacadeRect(p-vec2(0.,.13),vec2(.39,.013),aa);
    sealed=mix(sealed,gasket*.86,max(mullion,transom*.77)*detail);
  }
  sealed=mix(sealed,sealed*.59,night*.65);
  float inner=brFacadeRect(reveal,span-vec2(.027,.035),aa);
  face=mix(face,mix(inside,sealed,aperture),inner);
  float sill=brFacadeRect(p+vec2(0.,span.y+.007),vec2(span.x+.051,.036),aa);
  float undertow=brFacadeRect(p+vec2(0.,span.y+.063),vec2(span.x+.044,.033),aa);
  face=mix(face,body*.47,undertow*.64*detail);
  face=mix(face,bevel*.90,sill*detail);
  float header=brFacadeRect(p-vec2(0.,span.y+.03),vec2(span.x+.027,.025),aa);
  face=mix(face,bevel*.70,header*detail*(curtain?.36:1.));
  litPane=0.0;
  return face;
}
`;
