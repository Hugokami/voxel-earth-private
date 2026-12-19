import {readFileSync,writeFileSync} from 'node:fs';
const donor=JSON.parse(readFileSync(new URL('./phantom-wheel-cc0.json',import.meta.url),'utf8'));
const lerp=(a,b,t)=>a+(b-a)*t;
const unit=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const [PAINT,FACET,CARBON,GLASS,VIOLET,LAMP,TIRE,RIM,SEAT,DIAL]=Array.from({length:10},(_,i)=>i);
const materials=[
  ['Phantom_ObsidianBody',[.033,.041,.081],.55,.27],
  ['Phantom_SweptIndigo',[.081,.057,.168],.48,.32],
  ['Phantom_Carbon',[.023,.027,.040],.12,.73],
  ['Phantom_SmokedCanopy',[.15,.22,.33],.02,.21,null,.32],
  ['Phantom_SpectralViolet',[.37,.085,.72],.18,.38,[.42,.057,.78]],
  ['Phantom_MoonLamp',[.67,.71,1],.15,.32,[.52,.46,.89]],
  ['Phantom_Tyre',[.026,.029,.036],.02,.83],
  ['Phantom_TitaniumRim',[.20,.19,.31],.56,.41],
  ['Phantom_OysterUltrasuede',[.29,.24,.44],.03,.77],
  ['Phantom_DashInstruments',[.31,.61,.66],.08,.44,[.08,.25,.27]],
].map(([name,color,metallicFactor,roughnessFactor,emissiveFactor,opacity=1])=>({
  name,pbrMetallicRoughness:{baseColorFactor:[...color,opacity],metallicFactor,roughnessFactor},
  ...(emissiveFactor?{emissiveFactor}:{}),...(opacity<1?{alphaMode:'BLEND',doubleSided:true}:{}),
}));

function sculpture(){
  const groups=new Map();
  function emit(mat,a,b,c,ns){
    const normal=unit(cross(sub(b,a),sub(c,a)));
    if(!Math.hypot(...normal))return;
    if(!groups.has(mat))groups.set(mat,{v:[],n:[],ix:[],keys:new Map()});
    const g=groups.get(mat);
    [a,b,c].forEach((p,i)=>{
      const n=ns?.[i]??normal;
      const key=[...p,...n].map(v=>Math.round(v*100000)).join(',');
      if(!g.keys.has(key)){
        g.keys.set(key,g.v.length/3);g.v.push(...p);g.n.push(...n);
      }
      g.ix.push(g.keys.get(key));
    });
  }
  function quad(mat,a,b,c,d){
    const n=unit(cross(sub(b,a),sub(c,a)));
    emit(mat,a,b,c,[n,n,n]);emit(mat,a,c,d,[n,n,n]);
  }
  function tube(rings,panels,cap){
    const span=rings[0].length;
    for(let j=1;j<rings.length;j++){
      const a=rings[j-1],b=rings[j];
      for(let i=0;i<span;i++){
        const k=(i+1)%span;
        quad(panels[i],a[i],a[k],b[k],b[i]);
      }
    }
    const a=rings[0],b=rings.at(-1);
    for(let i=1;i<span-1;i++){
      emit(cap,a[0],a[i+1],a[i]);
      emit(cap,b[0],b[i],b[i+1]);
    }
  }
  function prism(mat,x,y,z,w,h,d){
    const ring=z=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([a,b])=>[x+a,y+b,z]);
    tube([ring(z-d/2),ring(z+d/2)],[mat,mat,mat,mat],mat);
  }
  return {groups,emit,quad,tube,prism};
}

// Body stations: longitudinal Z, widest shoulder, centre deck, outer fender.
const stations=[
  [-2.48,.62,.47,.49],[-2.35,.81,.52,.55],[-2.11,1.01,.57,.65],[-1.83,1.09,.60,.70],
  [-1.53,1.14,.61,.76],[-1.28,1.09,.64,.73],[-.97,1.04,.68,.69],[-.58,.99,.69,.66],
  [.07,.99,.71,.69],[.57,1.03,.72,.74],[.99,1.12,.73,.82],[1.31,1.17,.73,.87],
  [1.63,1.13,.73,.84],[1.96,1.07,.69,.80],[2.27,.92,.62,.70],[2.44,.73,.53,.60],
];
const axles=[{z:-1.53,r:.348,x:.958},{z:1.31,r:.376,x:.978}];
function at(z){
  const j=stations.findIndex(p=>p[0]>=z);
  const a=stations[Math.max(0,j-1)]??stations.at(-1),b=stations[j]??stations.at(-1);
  const t=a===b?0:(z-a[0])/(b[0]-a[0]);
  const [,w,deck,shoulder]=a.map((v,i)=>lerp(v,b[i],t));
  let sill=.23;
  for(const wheel of axles){
    const d=z-wheel.z,R=wheel.r+.055;
    if(Math.abs(d)<R)sill=Math.max(sill,wheel.r+Math.sqrt(R*R-d*d)+.018);
  }
  return {w,deck,shoulder,sill:Math.min(sill,shoulder-.111)};
}
function ring(z){
  const {w,deck,shoulder,sill}=at(z);
  return [[-.61*w,.22], [.61*w,.22], [.965*w,sill], [w,shoulder-.085],
    [.84*w,shoulder],[.53*w,deck],[0,deck+.024],[-.53*w,deck],
    [-.84*w,shoulder],[-w,shoulder-.085],[-.965*w,sill]].map(([x,y])=>[x,y,z]);
}
const body=sculpture();
const breakpoints=[...new Set(stations.map(p=>p[0]).concat(axles.flatMap(o=>
  Array.from({length:11},(_,i)=>Math.round((o.z+(i/5-1)*(o.r+.057))*10000)/10000))))].sort((a,b)=>a-b);
body.tube(breakpoints.map(ring),[CARBON,CARBON,PAINT,FACET,PAINT,PAINT,PAINT,PAINT,FACET,PAINT,CARBON],PAINT);

function loft(s,shape,side,roof,base=side){
  const rings=shape.map(([x,z,w,lo,hi])=>[
    [-w,lo],[w,lo],[w,lerp(lo,hi,.40)],[.72*w,hi-.036],[0,hi],[-.72*w,hi-.036],[-w,lerp(lo,hi,.40)],
  ].map(([u,v])=>[x+u,v,z]));
  s.tube(rings,[base,side,side,roof,roof,side,side],side);
}
// The glass is one thin analytic skin, split into camera-sortable panes.
// Where it is nearly edge-on, actual seals and a solid roof carry the silhouette.
const cabin=[
  [-.92,.58,.669,.696],[-.73,.647,.674,.829],[-.48,.665,.679,1.004],[-.23,.656,.687,1.152],
  [.01,.650,.698,1.209],[.31,.636,.715,1.226],[.63,.594,.727,1.168],[.92,.536,.736,1.023],
  [1.19,.473,.736,.89],[1.40,.395,.736,.786],
];
function canopy(section,z){
  let i=cabin.findIndex(s=>s[0]>=z);
  if(i<=0)return cabin[i<0?cabin.length-1:0][section];
  const a=cabin[i-1],b=cabin[i],p=cabin[Math.max(0,i-2)],q=cabin[Math.min(cabin.length-1,i+1)];
  const dz=b[0]-a[0],t=(z-a[0])/dz,t2=t*t,t3=t2*t;
  const sa=(b[section]-p[section])/(b[0]-p[0])*dz,sb=(q[section]-a[section])/(q[0]-a[0])*dz;
  return (2*t3-3*t2+1)*a[section]+(t3-2*t2+t)*sa+(-2*t3+3*t2)*b[section]+(t3-t2)*sb;
}
function cabinPoint(z,a){
  const base=canopy(2,z),crown=canopy(3,z);
  return [canopy(1,z)*Math.cos(a),base+(crown-base)*Math.sin(a)**.88,z];
}
function cabinSample(z,a,offset){
  const e=.0008,p=cabinPoint(z,a);
  const along=sub(cabinPoint(z+e,a),cabinPoint(z-e,a));
  const across=sub(cabinPoint(z,a+e),cabinPoint(z,a-e));
  const n=unit(cross(across,along));
  return [p.map((v,i)=>v+n[i]*offset),n];
}
function cabinPatch(s,mat,[za,zb,aa,ab,nz,na],offset=0){
  const rows=Array.from({length:nz+1},(_,i)=>Array.from({length:na+1},(_,j)=>
    cabinSample(lerp(za,zb,i/nz),lerp(aa,ab,j/na),offset)));
  for(let i=0;i<nz;i++)for(let j=0;j<na;j++){
    const [a,an]=rows[i][j],[b,bn]=rows[i][j+1],[c,cn]=rows[i+1][j+1],[d,dn]=rows[i+1][j];
    s.emit(mat,a,b,c,[an,bn,cn]);s.emit(mat,a,c,d,[an,cn,dn]);
  }
}
const half=Math.PI, edge=.16, roof=.82, front=-.22,rear=.69;
const pieces=[
  ['PhantomWindshield',[-.92,front,edge,half-edge,10,16],[0,.92,-.55]],
  ['PhantomSideGlassR',[front,rear,edge,roof,14,5],[.48,.97,.25]],
  ['PhantomSideGlassL',[front,rear,half-roof,half-edge,14,5],[-.48,.97,.25]],
  ['PhantomRearGlass',[rear,1.40,edge,half-edge,9,16],[0,.94,1.05]],
];
const panes=pieces.map(([name,patch,center])=>{
  const pane=sculpture();cabinPatch(pane,GLASS,patch);return {name,pane,center};
});
cabinPatch(body,PAINT,[front,rear,roof,half-roof,13,11],.007);
cabinPatch(body,FACET,[front+.04,rear-.04,1.43,1.71,12,3],.015);
for(const z of [front,rear])cabinPatch(body,CARBON,[z-.017,z+.019,edge,half-edge,1,16],.016);
for(const [a,b] of [[edge-.065,edge+.028],[half-edge-.028,half-edge+.065]]){
  cabinPatch(body,CARBON,[-.91,1.40,a,b,22,1],.012);
}
for(const [a,b] of [[roof-.026,roof+.019],[half-roof-.019,half-roof+.026]]){
  cabinPatch(body,FACET,[front,rear,a,b,13,1],.016);
}
for(const [a,b] of [[edge,roof],[half-roof,half-edge]]){
  cabinPatch(body,CARBON,[.39,.427,a,b,1,5],.015);
}

// Interior is a low, dark tub with a fascia, separate bucket seats and a left
// hand wheel. Light upholstery and restrained gauges read through smoke tint.
loft(body,[[0,-.91,.49,.67,.70],[0,-.71,.53,.67,.783],[0,-.46,.53,.68,.864],
  [0,-.33,.48,.69,.814]],CARBON,FACET);
loft(body,[[0,-.25,.10,.68,.75],[0,.051,.108,.68,.80],[0,.61,.091,.69,.799],
  [0,.85,.087,.70,.774]],CARBON,FACET);
body.prism(DIAL,0,.86,-.438,.216,.025,.071);
for(const side of [-1,1]){
  const x=side*.297;
  loft(body,[[x,-.14,.168,.70,.771],[x,.03,.196,.70,.795],[x,.28,.199,.70,.801],
    [x,.49,.162,.70,.769]],FACET,SEAT);
  loft(body,[[x,.32,.166,.73,.862],[x,.48,.174,.74,1.014],[x,.61,.14,.75,1.119],
    [x,.73,.102,.76,1.106]],FACET,SEAT);
  body.prism(CARBON,x,.999,.52,.117,.029,.013);
  body.prism(DIAL,x*1.30,.842,-.492,.130,.015,.073);
}
const hand=[-.33,.929,-.339];
const spoke=(a,r,d)=>[hand[0]+r*Math.cos(a),hand[1]+r*Math.sin(a),hand[2]+d];
for(let i=0;i<14;i++){
  const a=i*Math.PI/7,b=(i+1)*Math.PI/7;
  body.quad(RIM,spoke(a,.086,.01),spoke(a,.106,.01),spoke(b,.106,.01),spoke(b,.086,.01));
  body.quad(CARBON,spoke(a,.106,.01),spoke(a,.106,-.014),spoke(b,.106,-.014),spoke(b,.106,.01));
}
body.prism(CARBON,hand[0],hand[1]-.009,hand[2]+.009,.156,.017,.028);
body.prism(RIM,hand[0],hand[1]-.029,hand[2]+.012,.031,.079,.027);
body.prism(DIAL,hand[0],hand[1]+.009,hand[2]+.031,.039,.015,.011);
for(const sign of [-1,1]){
  // Narrow swept buttresses and stepped lower diffuser read from behind.
  loft(body,[[sign*.53,.40,.06,.71,.84],[sign*.66,.77,.095,.72,1.045],
    [sign*.77,1.29,.095,.74,1.14],[sign*.83,1.77,.080,.74,1.035],
    [sign*.78,2.18,.050,.68,.775]],FACET,PAINT,CARBON);
  loft(body,[[sign*.60,1.90,.12,.18,.28],[sign*.64,2.23,.13,.14,.33],
    [sign*.59,2.46,.08,.12,.33]],CARBON,FACET);
  body.prism(LAMP,sign*.363,.426,-2.485,.31,.071,.036);
  body.prism(VIOLET,sign*.42,.572,2.437,.352,.064,.049);
  body.prism(VIOLET,sign*.544,.259,2.392,.077,.041,.085);
  // Direct-fit violet edge trim, attached to the side shape, not projected.
  for(let j=1;j<breakpoints.length;j++){
    const a=breakpoints[j-1],b=breakpoints[j],mid=(a+b)/2;
    if(mid< -2.36||mid>2.33||(mid>-.33&&mid<.24))continue;
    function p(z,top){
      const {w,shoulder,sill}=at(z);
      const high=shoulder-.085;
      const y=high-(top?.013:.055);
      const q=Math.max(0,Math.min(1,(y-sill)/Math.max(.001,high-sill)));
      return [sign*(w*(.965+.035*q)+.008),y,z];
    }
    const quad=[p(a,false),p(a,true),p(b,true),p(b,false)];
    body.quad(VIOLET,...(sign===1?quad:[quad[3],quad[2],quad[1],quad[0]]));
  }
}
body.prism(CARBON,0,.285,-2.475,.85,.075,.043);
body.prism(CARBON,0,.392,2.432,.62,.13,.048);
body.prism(VIOLET,0,.345,2.46,.26,.043,.016);

// Preserve the official CC0 wheel's geometry/normal topology, scaled to a
// centered axle. A shared wheel and four named parents keep the file compact.
const wheel=sculpture();
const c=[.725991,.2646555,1.1859235];
const scale=[.295/(.815327-.636655),.696/(.545049+.015738),.696/(1.466317-.90553)];
const wp=donor.positions.map(p=>p.map((v,i)=>(v-c[i])*scale[i]));
const wn=donor.normals.map(n=>unit(n.map((x,i)=>x/scale[i])));
for(const [kind,a,na,b,nb,c,nc] of donor.triangles)wheel.emit(kind?RIM:TIRE,wp[a],wp[b],wp[c],[wn[na],wn[nb],wn[nc]]);

const views=[],accessors=[],buffers=[];
let offset=0;
function accessor(array,type,target){
  const tuple=type==='VEC3'?3:1;
  const span=Buffer.from(array.buffer,array.byteOffset,array.byteLength);
  const view=views.length;
  views.push({buffer:0,byteOffset:offset,byteLength:span.length,target});
  const padding=(-span.length)&3;
  buffers.push(span,Buffer.alloc(padding));offset+=span.length+padding;
  const options={bufferView:view,componentType:array instanceof Uint16Array?5123:5126,count:array.length/tuple,type};
  if(type==='VEC3'&&target===34962){
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<array.length;i++){const c=i%3;min[c]=Math.min(min[c],array[i]);max[c]=Math.max(max[c],array[i]);}
    options.min=min;options.max=max;
  }
  return accessors.push(options)-1;
}
function packed(model,name,center=null){
  const primitives=Array.from(model.groups,([material,g])=>{
    if(g.v.length/3>=65535)throw Error('Phantom primitive index budget exhausted');
    const p=new Float32Array(center?g.v.map((v,i)=>v-center[i%3]):g.v);
    return {attributes:{POSITION:accessor(p,'VEC3',34962),
      NORMAL:accessor(new Float32Array(g.n),'VEC3',34962)},
      indices:accessor(new Uint16Array(g.ix),'SCALAR',34963),material};
  });
  return {name,primitives};
}
const meshes=[packed(body,'Phantom Sculpture'),packed(wheel,'Phantom CC0 donor wheel')];
const nodes=[{name:'Phantom',children:[1,2,4,6,8]},{name:'PhantomBody',mesh:0}];
for(const [i,axle] of axles.entries())for(const [side,sign] of [['L',-1],['R',1]]){
  const j=nodes.length,tag='Wheel'+(i?'Rear':'Front')+side;
  nodes.push({name:tag,translation:[sign*axle.x,axle.r,axle.z],children:[j+1]},
    {name:tag+'Visual',mesh:1,...(sign<0?{rotation:[0,1,0,0]}:{}),...(i?{scale:[1,axle.r/.348,axle.r/.348]}:{})});
}
for(const {name,pane,center} of panes){
  const mesh=meshes.push(packed(pane,name,center))-1;
  nodes[0].children.push(nodes.push({name,mesh,translation:center})-1);
}
const doc={asset:{version:'2.0',generator:'Voxel Earth Phantom sculpt'},
  extras:{model:'Phantom',front:'-Z',up:'+Y',wheelRollAxis:'X',donor:'Quaternius Cars Pack / SportsCar2, CC0 1.0',donorSHA256:donor.sha256},
  scene:0,scenes:[{nodes:[0]}],nodes,meshes,materials,accessors,bufferViews:views,buffers:[{byteLength:offset}]};
const bin=Buffer.concat(buffers),meta=Buffer.from(JSON.stringify(doc));
function chunk(tag,bytes,pad=0){
  const size=(bytes.length+3)&~3,result=Buffer.alloc(size+8,pad);
  result.writeUInt32LE(size,0);result.writeUInt32LE(tag,4);bytes.copy(result,8);return result;
}
const chunks=[chunk(0x4e4f534a,meta,32),chunk(0x004e4942,bin)];
const header=Buffer.alloc(12);
header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(12+chunks[0].length+chunks[1].length,8);
const out=Buffer.concat([header,...chunks]);
const triangles=(s)=>Array.from(s.groups.values()).reduce((n,g)=>n+g.ix.length/3,0);
console.log({bytes:out.length,triangles:triangles(body)+4*triangles(wheel)+panes.reduce((sum,x)=>sum+triangles(x.pane),0),
  draws:body.groups.size+4*wheel.groups.size+panes.length});
writeFileSync(new URL('../assets/models/car_phantom.glb',import.meta.url),out);
