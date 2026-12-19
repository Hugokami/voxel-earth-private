// Battle Royale finishes for the already furnished Meridian rooms. Color
// changes reuse existing instanced geometry and never define a physical prop.
const palette=(floor,trim,accent,lamp)=>Object.freeze([floor,trim,accent,lamp]);
const finishes=Object.freeze({
  turbine:palette(0x5c696e,0xa4adb0,0xe0a23c,0xffe1a8),
  freight:palette(0x586a67,0xa2b6ad,0x509a88,0xe5fff3),
  relay:palette(0x5d6271,0xb1b4c6,0xa281bd,0xf3e6ff),
  signal:palette(0x8d6e55,0xe3cab0,0xad6248,0xffddb6),
  glass:palette(0x7d7966,0xdbd7bb,0x4b837a,0xe0fff1),
  plaza:palette(0x918377,0xd8cabe,0xa56448,0xffddae),
  quartz:palette(0x76868e,0xd2dde1,0x4d8d9b,0xdff5ff),
  campus:palette(0x7d897f,0xdce4d6,0x608961,0xeaffdd),
  west:palette(0x81798a,0xd8d2df,0x89719b,0xf4e8ff),
  quay:palette(0x657d80,0xb3c5c2,0x308f87,0xdbfffa),
  rowhouse:palette(0x987452,0xe4ceb0,0x995947,0xffdbab),
  courtyard:palette(0xa0876b,0xe9d6b5,0x72904f,0xffecc3),
  corner:palette(0x846d63,0xe0cfbd,0x537c86,0xe6fcff),
  shop:palette(0x80776a,0xdfd2ad,0xaa763e,0xffe0a3)
});
const compoundFinish=Object.freeze({
  'TURBINE HALL':'turbine','EASTERN FREIGHT':'freight','RELAY STATION':'relay',
  'SIGNAL HOUSE':'signal','GLASS QUARTER':'glass'
});
const blocks=[
  // Five repeated blocks north of Parkway and five south of the central road.
  ...[-69,-33,2,38,74].map((x,i)=>[x,-64,x+25,-39,21,38,i<2?'plaza':i===4?'campus':'quartz']),
  ...[-66,-30,5,41,77].map((x,i)=>[x,1,x+25,26,21,38,i<2?'plaza':i===4?'campus':'quartz']),
  // Actual western tower and the central East Quay warehouse group.
  [-131,-25,-104,-5,21,43,'west'],
  [245,97,262,144,20,36,'quay']
];
const chunkKey=(x,z)=>x*65536+z;
const none=()=>null;
const scoped=map=>map?.id==='cheminecraft'&&map.packUrl==='assets/br_cheminecraft.bin.gz'&&
  map.brFacade===true&&map.brEntrywaysRevision>0&&!map.circuit&&!map.creativeApron;

// Native room floors on these four BR-only parcels mostly use plain stone;
// they intentionally do not get auto-furniture. Add a small physical-looking
// two-piece ceiling fixture per inhabited level, with no collision or lights.
const authoredFixtures=Object.freeze({
  rowhouse:[187,74,2,.64],courtyard:[167,79,2,.77],
  corner:[202,90,3,.58],shop:[187,93,3,.86]
});

export function meridianBrCeilingFixtures(map,plots=[]){
  if(!scoped(map))return [];
  const out=[];
  for(const {kit,x0,x1,z0,z1,floor} of plots){
    const source=authoredFixtures[kit];
    if(!source)continue;
    const [x,z,levels,width]=source;
    if(x<x0||x>=x1||z<z0||z>=z1||floor!==20)continue;
    const [,trim,,lamp]=finishes[kit];
    for(let level=0;level<levels;level++)out.push({
      x,z,feet:floor+level*5,y:floor+level*5+4,width,trim,lamp
    });
  }
  return out;
}


export function meridianBrRoomPaint(map,sites=[],plots=[]){
  if(!scoped(map))return none;
  const bins=new Map();
  function add(x0,z0,x1,z1,y0,y1,finish){
    const p=finishes[finish];
    if(!p)return;
    const range={x0,z0,x1,z1,y0,y1,p};
    for(let x=x0>>4;x<=(x1>>4);x++)for(let z=z0>>4;z<=(z1>>4);z++){
      const k=chunkKey(x,z);
      if(!bins.has(k))bins.set(k,[range]);
      else bins.get(k).push(range);
    }
  }
  for(const {kit,x0,z0,x1,z1,floor} of plots)
    if(['rowhouse','courtyard','corner','shop'].includes(kit))
      add(x0,z0,x1-1,z1-1,floor,floor+14,kit);
  for(const {cx,cz,hx,hz,floor,name} of sites)
    add(cx-hx,cz-hz,cx+hx,cz+hz,floor+1,floor+10,compoundFinish[name]);
  for(const block of blocks)add(...block);
  return ({x,y,z})=>{
    const ranges=bins.get(chunkKey(x>>4,z>>4));
    if(ranges)for(const {x0,z0,x1,z1,y0,y1,p} of ranges)
      if(x>=x0&&x<=x1&&z>=z0&&z<=z1&&y>=y0&&y<=y1)return p;
    return null;
  };
}
