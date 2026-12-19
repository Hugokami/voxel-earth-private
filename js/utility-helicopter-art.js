import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const RED=0xcf342e, RED_SHADOW=0xa32b30, IVORY=0xf5e5c4, INK=0x222d3b, BLUE=0x38546b;
const METAL=0x8998a4, FROST=0xc5d9db, AMBER=0xffb557;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const finish=(extra={})=>new T.MeshStandardMaterial({vertexColors:true,roughness:.54,...extra});

function addTint(g,tint){
  if(!g.index)g.setIndex(new T.BufferAttribute(Uint16Array.from({length:g.attributes.position.count},(_,i)=>i),1));
  const rgb=new T.Color(tint),n=g.attributes.position.count,colors=new Float32Array(n*3);
  for(let i=0;i<n;i++)rgb.toArray(colors,i*3);
  g.setAttribute('color',new T.BufferAttribute(colors,3));g.deleteAttribute('uv');
  return g;
}
function batch(name,parts,material,shadows=true){
  const g=mergeGeometries(parts);
  for(const p of parts)p.dispose();
  const model=new T.Mesh(g,material);
  model.name=name;model.castShadow=shadows;model.receiveShadow=shadows;
  return model;
}
function block(w,h,l,x,y,z){return new T.BoxGeometry(w,h,l).translate(x,y,z);}
function beam(a,b,near,far=near,n=7){
  const A=V(...a),B=V(...b),axis=B.clone().sub(A);
  const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),axis.clone().normalize());
  return new T.CylinderGeometry(far,near,axis.length(),n,1)
    .applyQuaternion(q).translate(...A.lerp(B,.5).toArray());
}
function prism(points,point,depth){
  const area=points.reduce((total,[x,y],i)=>{const [nx,ny]=points[(i+1)%points.length];return total+x*ny-y*nx;},0);
  const outline=area<0?[...points].reverse():points;
  const a=outline.map(p=>point(p,-depth/2)),b=outline.map(p=>point(p,depth/2)),xyz=[],indices=[];
  const face=vertices=>{
    const offset=xyz.length/3;
    for(const p of vertices)xyz.push(...p);
    for(let i=1;i<vertices.length-1;i++)indices.push(offset,offset+i,offset+i+1);
  };
  face([...a].reverse());face(b);
  for(let j=0;j<a.length;j++){const k=(j+1)%a.length;face([a[j],a[k],b[k],b[j]]);}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const xz=([x,z],y)=>[x,y,-z], yz=([y,z],x)=>[x,y,z];
const half=[[0,0],[.62,.035],[.89,.17],[1,.41],[.965,.68],[.77,.88],[.45,.977],[0,1]];
const perimeter=[...half,...half.slice(1,-1).reverse().map(([x,y])=>[-x,y])];
const stations=[
  // z, half width, belly and roof: rounded chin, raked windscreen, wide doors, tapered stern.
  [-2.36,.20,.85,1.29],[-2.17,.67,.67,1.59],[-1.88,.93,.56,1.94],[-1.44,1.075,.49,2.23],
  [-.85,1.135,.47,2.33],[-.23,1.16,.46,2.35],[.43,1.13,.49,2.32],[1.10,1.045,.55,2.23],
  [1.65,.85,.65,2.04],[2.10,.57,.80,1.79],[2.38,.33,1.07,1.61],
];
const perimeterCount=perimeter.length;
function windowId(s,j){
  if(s===1||s===2){if(j>=3&&j<=6)return 1;if(j>=7&&j<=10)return 2;}
  if((j===3||j===4||j===9||j===10)&&s>=3&&s<=6){
    return (s<=4?3:5)+(j<7?0:1);
  }
  return 0;
}
function cabin(){
  const rings=stations.map(([z,w,lo,hi])=>perimeter.map(([x,y])=>[x*w,lo+y*(hi-lo),z]));
  const indexed=[],faces=[],edges=new Map();
  const corner=(s,j)=>s*perimeterCount+(j+perimeterCount)%perimeterCount;
  const split=(ids,tint,glazed=false)=>{
    indexed.push(ids[0],ids[1],ids[2],ids[0],ids[2],ids[3]);
    faces.push({ids:[ids[0],ids[1],ids[2],ids[0],ids[2],ids[3]],tint,glazed});
  };
  for(let s=0;s<stations.length-1;s++)for(let j=0;j<perimeterCount;j++){
    const ids=[corner(s,j),corner(s,j+1),corner(s+1,j+1),corner(s+1,j)];
    const pane=windowId(s,j);
    const stripe=s>=1&&s<=7&&(j===2||j===11);
    const dark=j===0||j===1||j===12||j===13;
    split(ids,pane?0x7cbaca:stripe?IVORY:dark?INK:(j===3||j===10)?RED_SHADOW:RED,!!pane);
    if(pane)ids.forEach((a,i)=>{
      const b=ids[(i+1)%ids.length],key=Math.min(a,b)+'/'+Math.max(a,b),prev=edges.get(key);
      if(prev?.pane===pane)edges.delete(key);
      else if(!prev)edges.set(key,{pane,a,b});
    });
  }
  // Close each end with narrow caps. Their hard creases do not affect the windscreens.
  const position=rings.flat(),last=rings.length-1;
  for(const s of [0,last])for(let j=1;j<perimeterCount-1;j++){
    const ids=s===0?[corner(s,0),corner(s,j+1),corner(s,j)]:[corner(s,0),corner(s,j),corner(s,j+1)];
    indexed.push(...ids);faces.push({ids,tint:s===0?RED_SHADOW:INK,glazed:false});
  }
  const all=new T.BufferGeometry();
  all.setAttribute('position',new T.Float32BufferAttribute(position.flat(),3));
  all.setIndex(indexed);all.computeVertexNormals();
  const normals=all.attributes.normal.array;
  function surface(glazed){
    const xyz=[],nrm=[],rgb=[];
    for(const face of faces){
      if(face.glazed!==glazed)continue;
      const c=new T.Color(face.tint);
      for(const id of face.ids){xyz.push(...position[id]);nrm.push(normals[id*3],normals[id*3+1],normals[id*3+2]);rgb.push(c.r,c.g,c.b);}
    }
    const g=new T.BufferGeometry();
    for(const [name,data] of [['position',xyz],['normal',nrm],['color',rgb]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,3));
    g.setIndex(new T.BufferAttribute(Uint16Array.from({length:xyz.length/3},(_,i)=>i),1));
    return g;
  }
  const pieces={skin:surface(false),glass:surface(true),frames:[...edges.values()].map(({a,b})=>beam(position[a],position[b],.028,.028,6))};
  all.dispose();
  return pieces;
}
function rotorSweep(){
  const size=96,data=new Uint8Array(size*size*4),smooth=T.MathUtils.smoothstep;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(x+.5-size/2)/(size/2),dy=(y+.5-size/2)/(size/2);
    const r=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),i=(y*size+x)*4;
    const tips=smooth(r,.82,.92)*(1-smooth(r,.95,1));
    const sweep=smooth(r,.13,.27)*(1-smooth(r,.91,1));
    const arcs=.085*Math.pow(.5+.5*Math.cos(angle*4-r*2.8),7);
    data[i]=29+169*tips;data[i+1]=49+63*tips;data[i+2]=64+8*tips;
    data[i+3]=Math.round(255*(sweep*(.13+arcs)+.41*tips));
  }
  const map=new T.DataTexture(data,size,size,T.RGBAFormat);
  map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

// Fictional city-response airframe. No lights, animation state, physics, or placement in the art factory.
export function createUtilityHelicopterArt(){
  const body=new T.Group();body.name='Rotor H6 utility airframe';
  const {skin,glass,frames}=cabin(),paint=[skin],graphite=[],hardware=[],markers=[];
  const put=(list,g,color)=>list.push(addTint(g,color));
  frames.forEach(g=>put(graphite,g,INK));
  put(graphite,block(1.38,.13,2.82,0,1.12,-.4),INK);
  put(graphite,block(1.6,.78,.13,0,1.51,.03),0x2c3a47);
  // Interior silhouettes give the glass something to reflect/reveal.
  for(const side of [-1,1]){
    const seatX=side*.42;
    put(graphite,block(.48,.14,.42,seatX,1.05,-1.03),BLUE);
    put(graphite,block(.45,.56,.11,seatX,1.36,-.87).rotateX(-.04),BLUE);
    put(graphite,block(.24,.13,.12,seatX,1.68,-.91),INK);
  }
  put(graphite,block(1.08,.13,.3,0,1.46,-1.67),INK);
  for(const side of [-1,1]){
    const x=side*1.10,runner=[V(x,.27,-2.56),V(x,.13,-2.22),V(x,.13,-1.87),V(x,.13,1.44),V(x,.15,1.84),V(x,.24,2.06)];
    put(hardware,new T.TubeGeometry(new T.CatmullRomCurve3(runner,false,'centripetal'),15,.064,7,false),METAL);
    for(const [z,d] of [[-1.02,-.2],[.92,.16]]){
      put(hardware,beam([side*.66,.64,z],[x,.155,z+d],.065,.058,8),METAL);
      put(graphite,beam([x,.13,z+d-.095],[x,.13,z+d+.095],.078,.078,7),INK);
    }
    put(graphite,beam([side*.99,1.28,-1.06],[side*1.063,1.28,-.49],.023,.023,6),INK);
    const sx=side*.48;
    put(paint,beam([sx,2.18,-.88],[sx,2.30,-.25],.14,.285,10),RED);
    put(paint,beam([sx,2.30,-.25],[sx,2.25,1.32],.285,.205,10),RED);
    put(hardware,beam([sx,2.25,1.29],[sx,2.22,1.71],.205,.158,10),METAL);
    put(graphite,beam([sx,2.22,1.70],[sx,2.22,1.729],.119,.12,10),INK);
    for(let i=0;i<3;i++)put(graphite,beam([side*.697,2.40,.34+i*.15],[side*.697,2.31,.41+i*.15],.029,.029,6),INK);

    // Small H6 rescue placards on both cargo sides. Reversed local Z keeps both upright.
    const zp=.32,sign=-side,spot=(u,v)=>[x+side*.028,1.27+v,zp+u*sign];
    const glyph=(p,q)=>put(hardware,beam(spot(...p),spot(...q),.013,.013,5),IVORY);
    glyph([-.29,0],[-.29,.20]);glyph([-.17,0],[-.17,.20]);glyph([-.29,.1],[-.17,.1]);
    const six=[[.11,.19],[-.04,.19],[-.04,0],[.11,0],[.11,.10],[-.04,.10]];
    for(let i=1;i<six.length;i++)glyph(six[i-1],six[i]);
    put(markers,block(.055,.12,.22,side*1.155,1.23,1.0),side<0?0xff6652:0x74f8b9);
  }
  // Tapered tail, swept horizontal stabilizer, tall swept fin and independent tail rotor.
  put(paint,beam([0,1.47,1.76],[0,1.64,3.14],.405,.287,10),RED);
  put(paint,beam([0,1.64,3.14],[0,1.94,5.59],.287,.151,10),RED);
  put(paint,beam([0,1.84,4.92],[0,1.90,5.18],.189,.18,10),IVORY);
  put(paint,beam([0,1.94,5.59],[0,2.05,5.99],.151,.111,10),IVORY);
  const wing=[[-.96,-4.52],[-.90,-4.19],[-.13,-3.83],[.13,-3.83],[.90,-4.19],[.96,-4.52]];
  put(paint,prism(wing,(p,y)=>xz(p,y+1.80),.085),RED_SHADOW);
  put(paint,prism([[1.66,5.03],[1.73,5.97],[2.71,6.15],[2.91,5.96],[2.70,5.64]],yz,.15),RED);
  put(hardware,prism([[2.61,5.65],[2.70,5.64],[2.91,5.96],[2.84,6.025]],yz,.166),IVORY);
  put(hardware,beam([0,1.75,5.82],[0,1.23,6.01],.05,.036,6),METAL);
  put(markers,block(.12,.072,.15,0,2.875,5.98),0xff6858);
  put(hardware,new T.TorusGeometry(.622,.035,6,24).rotateY(Math.PI/2).translate(.205,2.18,5.72),METAL);
  put(hardware,beam([0,2.18,5.72],[.26,2.18,5.72],.16,.10,8),METAL);

  // Starboard winch and discrete landing lamp, not light emitters.
  put(hardware,beam([.66,2.08,.40],[1.36,2.08,.40],.058,.065),METAL);
  put(paint,beam([1.30,2.08,.22],[1.30,2.08,.61],.102,.10,10),RED_SHADOW);
  put(graphite,beam([1.36,2.02,.44],[1.36,1.50,.44],.014,.014,6),INK);
  put(hardware,new T.TorusGeometry(.064,.023,6,13).translate(1.36,1.47,.44),METAL);
  put(graphite,beam([0,.77,-2.11],[0,.78,-2.41],.168,.124,10),INK);
  put(markers,beam([0,.78,-2.401],[0,.78,-2.429],.110,.107,10),0xffedcc);

  body.add(batch('Rotor H6 painted shell',paint,finish({metalness:.22,roughness:.39})),
    batch('Rotor H6 graphite fittings',graphite,finish({roughness:.70})),
    batch('Rotor H6 skids and metal',hardware,finish({metalness:.42,roughness:.42})),
    batch('Rotor H6 signal markers',markers,new T.MeshBasicMaterial({vertexColors:true}),false));
  const glazing=new T.Mesh(glass,finish({metalness:.21,roughness:.17,opacity:.66,transparent:true,depthWrite:false}));
  glazing.name='Rotor H6 glazing';body.add(glazing);

  const mainRotor=new T.Group();mainRotor.name='Rotor H6 main rotor pivot';mainRotor.position.set(0,2.72,-.05);
  const main=[];
  put(main,beam([0,-.45,0],[0,.11,0],.14,.16,10),METAL);
  put(main,beam([0,.08,0],[0,.205,0],.32,.22,12),INK);
  const blade=(points,y)=>prism(points,(p,h)=>xz(p,h+y),.040);
  for(let i=0;i<4;i++){
    const angle=i*Math.PI/2;
    for(const [span,color] of [
      [[[.33,-.07],[.90,-.07],[.96,.09],[.35,.11]],METAL],
      [[[.71,-.096],[4.12,-.09],[4.16,.115],[.90,.15]],INK],
      [[[4.12,-.09],[4.29,-.095],[4.32,.11],[4.16,.115]],IVORY],
      [[[4.29,-.095],[4.61,-.106],[4.66,.047],[4.55,.105],[4.32,.11]],AMBER]
    ])put(main,blade(span,.070).rotateY(angle),color);
  }
  mainRotor.add(batch('Rotor H6 main blades',main,finish(),false));
  const blurDiscMat=new T.MeshBasicMaterial({map:rotorSweep(),transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const blurDisc=new T.Mesh(new T.PlaneGeometry(9.4,9.4),blurDiscMat);
  blurDisc.name='Rotor H6 rotor sweep';blurDisc.rotation.x=-Math.PI/2;blurDisc.position.y=.093;
  mainRotor.add(blurDisc);body.add(mainRotor);

  const tailRotor=new T.Group();tailRotor.name='Rotor H6 tail rotor pivot';tailRotor.position.set(.24,2.18,5.72);
  const tail=[];
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3;
    put(tail,prism([[.06,-.034],[.47,-.054],[.55,.052],[.115,.08]],yz,.035).rotateX(a),INK);
    put(tail,prism([[.47,-.054],[.565,-.061],[.57,.042],[.55,.052]],yz,.035).rotateX(a),IVORY);
  }
  put(tail,beam([-.043,0,0],[.10,0,0],.11,.084,8),METAL);
  tailRotor.add(batch('Rotor H6 tail blades',tail,finish(),false));body.add(tailRotor);
  return {body,mainRotor,tailRotor,blurDiscMat};
}
