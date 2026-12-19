export const beds = [
  {x:335,z:121,name:'Glass fern',yield:'glass',color:0x68f4d2},
  {x:344,z:117,name:'Copper orchid',yield:'copper',color:0xff9763},
  {x:353,z:121,name:'Violet reed',yield:'lapis',color:0xb69cff}
];
export const factoryWindows = [[340,29,139],[394,24,134]];
const left=319, north=98, width=182, depth=53, height=68;
let district;

function build(B) {
  const cells=new Uint8Array(width*depth*height);
  function put(x,y,z,id) {
    if(x>=left && x<left+width && z>=north && z<north+depth && y>=0 && y<height)
      cells[(y*depth+z-north)*width+x-left]=id;
  }
  function box(x0,y0,z0,x1,y1,z1,id) {
    for(let y=y0;y<=y1;y++) for(let z=z0;z<=z1;z++) for(let x=x0;x<=x1;x++) put(x,y,z,id);
  }
  // Raised botanical campus, with a terraced archive mound and a sunken central gallery.
  for(let x=left;x<left+width;x++) for(let z=north;z<north+depth;z++) {
    const mound=Math.max(0,Math.min(7,23-Math.abs(x-344),24-Math.abs(z-125)));
    box(x,0,z,x,19+mound,z,B.STONE);
    put(x,20+mound,z,mound ? B.LIMESTONE : (z>=137&&z<=142 ? B.SIDEWALK : B.GRASS));
  }
  box(330,19,113,358,26,133,B.AIR);
  box(330,18,113,358,18,133,B.MARBLE_TRIM);
  for(let x=330;x<=358;x+=4) {
    box(x,19,113,x,25,113,B.COPPER);
    box(x,25,113,x,25,133,B.STEEL);
    put(x,24,114,B.NEON_GOLD);
  }
  for(let z=113;z<=133;z+=5) {
    box(330,19,z,330,25,z,B.BOOKSHELF);
    box(358,19,z,358,25,z,B.BOOKSHELF);
  }
  // Descend one block per tread from the surface promenade.
  for(let z=132;z<=145;z++) {
    const tread=Math.min(27,18+z-132);
    box(342,18,z,346,tread,z,B.LIMESTONE);
    box(342,tread+1,z,346,34,z,B.AIR);
    put(342,tread,z,B.NEON_GOLD);
  }
  // Retaining-wall piers support the wayfinding lintel over the stair.
  for(const x of [340,348]) box(x,27,139,x,31,139,B.COPPER);
  box(340,31,139,348,31,139,B.DARK_GLASS);
  for(let z=146;z<=150;z++) box(342,20,z,346,Math.max(20,27-(z-145)*2),z,B.LIMESTONE);
  for(const b of beds) {
    box(b.x-2,19,b.z-2,b.x+2,19,b.z+2,B.PRISMARINE);
    put(b.x,20,b.z,B.GROW_BED);
    put(b.x,21,114,B.SEED_CAPSULE);
    put(b.x,20,114,B.COPPER);
    box(b.x-1,27,b.z-1,b.x+1,27,b.z+1,B.GLASS);
  }
  // Bronze ribs and glazing bring daylight into the buried vault.
  for(let x=331;x<=357;x+=4){
    if(x>=341&&x<=347)continue;
    for(let z=114;z<=134;z++){
      put(x,27,z,B.COPPER);
      if(z%5!==0)put(x+1,27,z,B.GLASS);
    }
    put(x,28,134,B.NEON_GOLD);
  }
  // Sunken gardens alternate reflecting pools and flowering hedges along the east walk.
  for(let x=361;x<=393;x+=8){
    for(let dx=0;dx<5;dx++)for(let dz=0;dz<4;dz++){
      const edge=dx===0||dx===4||dz===0||dz===3;
      put(x+dx,21,133+dz,edge?B.LIMESTONE:B.PRISMARINE);
      if(!edge){
        put(x+dx,22,133+dz,B.OAK_LEAVES);
        if((dx+dz)%3===0)put(x+dx,23,133+dz,B.PINK);
      }
    }
  }
  // A giant folded leaf breaks through the vault roof. Its midrib climbs in an arc.
  for(let i=0;i<22;i++){
    const x=337+Math.floor(i*.60),y=27+i,z=126+Math.floor(i*.30);
    const span=Math.round(5*Math.sin(Math.PI*i/21));
    for(let d=-span;d<=span;d++) put(x+d,y-Math.floor(Math.abs(d)*.6),z+Math.abs(d),d===0?B.NEON_CYAN:(i+d)%4===0?B.PRISMARINE:B.OAK_LEAVES);
  }
  // Meridian Spire: split tapered pylons carrying a suspended illuminated crown.
  for(let y=21;y<=62;y++){
    const t=(y-21)/41, spread=Math.round(4+4*Math.sin(t*Math.PI)-2*t);
    for(const side of [-1,1]) {
      const x=375+side*spread, half=y<30?3:2;
      box(x-half,y,117-half,x+half,y,117+half,B.DARK_GLASS);
      box(x+side*half,y,117-half,x+side*half,y,117+half,B.LIMESTONE);
      put(x,y,118+half,y%6===0?B.COPPER:B.NEON_CYAN);
    }
    if(y%6===0 && y<58) box(375-spread-3,y,114,375-spread+2,y,120,B.COPPER);
    if(y===32||y===46||y===59) box(375-spread,y,115,375+spread,y,119,B.MARBLE_TRIM);
  }
  // Orbit Hall: a ribbed ellipsoid with a clear axial doorway and an open telescope well.
  for(let x=389;x<=416;x++) for(let z=108;z<=134;z++) for(let y=21;y<=40;y++){
    const radius=((x-402)/13)**2+((z-121)/12)**2+((y-21)/17)**2;
    if(radius>.83&&radius<=1&&!(Math.abs(x-402)<3&&z>121&&y<=26))
      put(x,y,z,x%4===0||y%5===0?B.COPPER:B.CURTAIN_GLASS);
  }
  box(399,21,118,405,21,124,B.MARBLE_TRIM);
  box(401,22,120,403,24,122,B.NEON_GOLD);
  for(const [x,y,z] of factoryWindows){
    box(x-1,21,z,x+1,y+1,z,B.STEEL);
    put(x,y+1,z,B.NEON_CYAN);
    put(x,y,z,B.TRANSIT);
  }
  // Helix Gate: two counterwinding copper and ceramic ribbons enclose a hollow shaft.
  for(let y=21;y<=64;y++){
    const phase=(y-21)*Math.PI/28;
    for(let strand=0;strand<2;strand++){
      const a=phase+strand*Math.PI;
      const x=445+Math.round(8*Math.cos(a)), z=122+Math.round(8*Math.sin(a));
      box(x-2,y,z-2,x+2,y,z+2,strand?B.LIMESTONE:B.COPPER);
      put(x+Math.round(2*Math.cos(a)),y,z+Math.round(2*Math.sin(a)),strand?B.NEON_CYAN:B.NEON_GOLD);
    }
    if(y===31||y===46||y===61){
      for(let dx=-10;dx<=10;dx++)for(let dz=-10;dz<=10;dz++){
        const radius=dx*dx+dz*dz;
        if(radius>=65&&radius<=100)put(445+dx,y,122+dz,B.DARK_GLASS);
      }
    }
  }
  // Aurora Pavilion: five luminous folded sails framing a walk-through nave.
  for(let rib=0;rib<5;rib++){
    const z=110+rib*6, peak=18+4*rib;
    for(let dx=-12;dx<=12;dx++){
      const roof=22+Math.round(peak*(1-Math.abs(dx)/14));
      for(let depth=0;depth<5;depth++){
        const top=roof-depth;
        box(481+dx,top-2,z+depth,481+dx,top,z+depth,
          depth===0?B.LIMESTONE:depth===4?B.NEON_PINK:B.CURTAIN_GLASS);
      }
      if(Math.abs(dx)===12)box(481+dx,21,z,481+dx,roof,z,B.MARBLE_TRIM);
    }
  }
  for(let x=432;x<=495;x++) for(let z=105;z<=142;z++){
    const paved=x<458?Math.hypot(x-445,z-122)<13:Math.abs(x-481)<=13;
    if(paved)put(x,20,z,z%6===2?B.COPPER:B.SIDEWALK);
  }
  return cells;
}
export function districtBlock(B,x,y,z) {
  if(x<left||x>=left+width||z<north||z>=north+depth) return null;
  district??=build(B);
  return y<height?district[(y*depth+z-north)*width+x-left]:B.AIR;
}
