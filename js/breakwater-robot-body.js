import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Original Breakwater shell, based on the project concept sheet. Figurine
// surfaces only: these meshes do not supply physics, aim, or animation bones.
const colorway={
  ivory:0xe3d9c8, edge:0xeee3d2, petrol:0x33464f, bright:0x415962,
  slate:0x3d4c50, charcoal:0x3a3a3b, seal:0x272a2b, dark:0x14181b, soleRim:0x3e4445,
  steel:0x737676, bronze:0x916b4b, optic:0xf0d9b8
};
const armor=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.13});
const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});

// Closed lofts use smooth indexed skin normals and split caps. Explicit
// rings shape the shell; not a stack of individual boxes, decals or lights.
function loft(rings,n,paint,coord){
  const p=[],uv=[],colors=[],ix=[],c=new T.Color();
  function vertex(i,j){
    const a=(i%n)*Math.PI*2/n;
    p.push(...coord(rings[j],a,i%n,j));
    const [kind,shade=1]=paint(a,i%n,j);
    c.setHex(colorway[kind]);colors.push(c.r*shade,c.g*shade,c.b*shade);
    uv.push(i/n,j/(rings.length-1));
  }
  for(let j=0;j<rings.length;j++)for(let i=0;i<=n;i++)vertex(i,j);
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
    const a=j*(n+1)+i,b=a+n+1;
    ix.push(a,b,a+1,a+1,b,b+1);
  }
  for(const end of [0,rings.length-1]){
    const base=p.length/3;
    for(let i=0;i<n;i++)vertex(i,end);
    for(let i=1;i<n-1;i++)ix.push(base,base+(end?i+1:i),base+(end?i:i+1));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix);g.computeVertexNormals();
  const nr=g.attributes.normal,a=new T.Vector3(),b=new T.Vector3();
  for(let j=0;j<rings.length;j++){
    const first=j*(n+1),last=first+n;
    a.fromBufferAttribute(nr,first).add(b.fromBufferAttribute(nr,last)).normalize();
    nr.setXYZ(first,a.x,a.y,a.z);nr.setXYZ(last,a.x,a.y,a.z);
  }
  return g;
}
const superarc=(x,e)=>Math.sign(x)*Math.abs(x)**e;
const same=(kind,shade=1)=>()=>[kind,shade];

function ellipses(rings,paint,n=12,exponent=.77){
  return loft(rings,n,paint,([y,w,d,x=0,z=0],a)=>
    [x+w*superarc(Math.cos(a),exponent),y,z+d*superarc(Math.sin(a),exponent)]);
}

function bellows(y0,y1,w,d,z=.006,x=0,n=5){
  const rings=[];
  for(let i=0;i<=n;i++){
    const t=i/n,y=y0+(y1-y0)*t;
    const taper=.86+.14*Math.sin(Math.PI*t);
    rings.push([y,w*taper*.79,d*taper*.79,x,z]);
    if(i<n)rings.push([y+(y1-y0)*.43/n,w*taper,d*taper,x,z]);
  }
  return ellipses(rings,(_a,_i,j)=>j%2?['charcoal',.87]:['seal',.86],8,1);
}

function hinge(x,y,z,r,t,side,kind='charcoal'){
  const g=ellipses([
    [-t*.5,r*.82,r*.82],[-t*.33,r,r],[t*.27,r,r],[t*.50,r*.84,r*.84]
  ],(_a,_i,j)=>[kind,j===1||j===2?1:.90],10,1);
  g.rotateZ(-side*Math.PI*.5);g.translate(x,y,z);return g;
}

function palette(kind,b,c=1){return [kind,T.MathUtils.lerp(b,c,.58)];}

// Bevel the perimeter into one shallow curved skin, rather than gluing a flat
// rectangle on top. XY path is clockwise as seen in local coordinates.
function facePlate(path,cx,cy,depth,rings,dir=-1){
  const p=[],uv=[],colors=[],ix=[],n=path.length,c=new T.Color();
  function vertex(scale,sink,kind,shade,x,y){
    const a=cx+(x-cx)*scale,b=cy+(y-cy)*scale;
    p.push(a,b,depth(a,b)+sink*dir);uv.push(.5+a,.5+b);
    c.setHex(colorway[kind]);colors.push(c.r*shade,c.g*shade,c.b*shade);
  }
  for(const [scale,sink,kind,shade] of rings)for(const [x,y] of path)vertex(scale,sink,kind,shade,x,y);
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
    const a=j*n+i,b=j*n+(i+1)%n,d=a+n,e=b+n;
    if(dir<0)ix.push(a,b,d,b,e,d);else ix.push(a,d,b,b,d,e);
  }
  const center=p.length/3,last=(rings.length-1)*n,[scale,sink,kind,shade]=rings.at(-1);
  vertex(scale,sink,kind,shade,cx,cy);
  for(let i=0;i<n;i++){
    const a=last+i,b=last+(i+1)%n;
    if(dir<0)ix.push(a,b,center);else ix.push(a,center,b);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix);g.computeVertexNormals();return g;
}

function hips(out){
  out.push(ellipses([
    [-.153,.083,.074,0,-.002],[-.128,.106,.088,0,-.006],
    [-.074,.130,.094,0,-.003],[-.029,.121,.090,0,.006],
    [.017,.105,.086,0,.008],[.038,.094,.077,0,.002]
  ],(_a,_i,j)=>['slate',[.73,.94,1,.94,.83,.76][j]]));
  out.push(bellows(-.020,.102,.101,.077,.011,0,4));
  for(const side of [-1,1]){
    out.push(hinge(side*.104,-.103,.014,.065,.058,side));
    out.push(hinge(side*.133,-.103,.014,.052,.031,side,'slate'));
    out.push(hinge(side*.151,-.103,.014,.034,.009,side,'steel'));
  }
  const shield=[[-.107,-.064],[-.080,-.034],[.081,-.035],[.105,-.061],[.078,-.119],[.042,-.154],[-.043,-.154],[-.076,-.123]];
  out.push(facePlate(shield,0,-.087,(x,y)=>-.101+.21*Math.abs(x)+.12*Math.abs(y+.080),
    [[1,0,'seal',.90],[.89,.011,'slate',1],[.75,.014,'slate',.96]]));
}

function torso(out,fine){
  const chassis=[
    [-.265,.096,.073,0,-.022],[-.201,.108,.086,0,-.017],
    [-.132,.127,.116,0,-.006],[-.068,.155,.128,0,.010],
    [.016,.180,.134,0,.017],[.095,.192,.119,0,.017],
    [.153,.160,.095,0,.009],[.187,.093,.073,0,-.016]
  ];
  const chassisExponent=.77;
  out.push(ellipses(chassis,(a,_i,j)=>[Math.sin(a)<-.45?'charcoal':'slate',.86+.12*Math.sin(j*.43)],12,chassisExponent));
  out.push(bellows(-.268,-.114,.098,.077,-.004,0,4));
  // A deeper shirt-collar profile surrounds the independently moving
  // bellows. The neck and head both retain their original mount poses.
  out.push(ellipses([[.150,.087,.074,0,-.020],[.176,.081,.068,0,-.021],
    [.204,.068,.057,0,-.022],[.245,.055,.048,0,-.024],
    [.262,.053,.046,0,-.024]],(_a,_i,j)=>[j<3?'charcoal':'seal',j===2?1.07:1],12,1));
  const front=[[-.185,.046],[-.154,.133],[-.096,.174],[-.044,.172],[.102,.134],
    [.158,.113],[.184,.074],[.145,-.061],[.097,-.088],[-.124,-.052],[-.161,-.018]];
  out.push(facePlate(front,0,.032,(x,y)=>
    -.129+.112*Math.abs(x)+.10*Math.max(0,.050-y),
  [[1,-.010,'charcoal',1],[.965,-.004,'ivory',.78],[.892,.022,'edge',.98],
    [.77,.027,'ivory',1],[.43,.034,'ivory',1]]));
  // The ready pose conceals most of the breastplate behind the hands. Turn
  // its ceramic down both true side surfaces, broadest opposite the ivory
  // shoulder. Align to the existing shell so the turn closes behind the
  // front seam instead of becoming a hovering badge in profile.
  function flankSkin(z,y){
    const i=chassis.findIndex(r=>r[0]>=y),b=chassis[i],a=chassis[i-1];
    const t=(y-a[0])/(b[0]-a[0]);
    const w=T.MathUtils.lerp(a[1],b[1],t),d=T.MathUtils.lerp(a[2],b[2],t);
    const center=T.MathUtils.lerp(a[4],b[4],t);
    const u=T.MathUtils.clamp(Math.abs(z-center)/d,0,1)**(1/chassisExponent);
    return -w*(1-u*u)**(chassisExponent*.5);
  }
  for(const side of [-1,1]){
    const extent=side>0?1:.83;
    const outline=[[-.114,.051],[-.105,.089],[-.077,.121],[.000,.125],
      [.069,.106],[.096,.084],[.079,.027],[.024,-.035],[-.055,-.049],[-.101,-.010]]
      .map(([z,y])=>[side*(z*extent-.01),side>0?y:.84*y+.013]);
    if(side<0)outline.reverse();
    const panel=facePlate(outline,side*-.018,.038,(x,y)=>flankSkin(side*x,y),
      [[1,.003,'charcoal',.96],[.932,.011,'edge',.94],[.72,.019,'ivory',1],[.46,.021,'ivory',1]]);
    panel.rotateY(-side*Math.PI/2);
    out.push(panel);
  }
  // Seat the whole diagonal rear panel to the actual chassis cross
  // section instead of guessing a flat rear plane (or exposing clipped
  // corners). One continuous ivory sweep under a dark perimeter gasket.
  function rearSkin(x,y){
    const i=chassis.findIndex(r=>r[0]>=y),b=chassis[i],a=chassis[i-1];
    const t=(y-a[0])/(b[0]-a[0]);
    const w=T.MathUtils.lerp(a[1],b[1],t),d=T.MathUtils.lerp(a[2],b[2],t);
    const u=T.MathUtils.clamp(Math.abs(x)/w,0,1)**(1/chassisExponent);
    return T.MathUtils.lerp(a[4],b[4],t)+d*(1-u*u)**(chassisExponent*.5);
  }
  const back=[[-.140,.067],[-.117,.104],[.064,.155],[.107,.145],[.150,.096],
    [.130,.023],[.102,-.035],[-.086,-.076],[-.128,-.053]];
  out.push(facePlate(back,.010,.039,rearSkin,
    [[1,.004,'seal',1],[.896,.019,'edge',.91],[.69,.027,'ivory',.97],[.35,.028,'ivory',1]],1));
  // The rear lower shell stays organic; one slim inset seam catches raking light.
  const spine=[[-.051,-.087],[-.045,-.041],[.039,-.042],[.050,-.092],[.034,-.184],[-.035,-.182]];
  out.push(facePlate(spine,0,-.116,(x,y)=>.114+.37*(y+.1)-.18*Math.abs(x),
    [[1,0,'seal',1],[.90,.012,'slate',.90],[.52,.016,'slate',.89]],1));
  const mark=[[.096,.011],[.099,.023],[.120,.030],[.121,.024],[.112,.015],[.111,-.001],[.105,-.003],[.105,.013]];
  fine.push(facePlate(mark,.109,.014,(x,y)=>-.145+.16*Math.abs(x)+.08*Math.max(0,.052-y),
    [[1,.002,'bronze',1],[.79,.003,'bronze',1]]));
}

function helmet(out,fine,glow){
  out.push(bellows(-.067,.111,.058,.054,-.007,0,6));
  // Ten asymmetric-in-depth planes form the low brow. Pointed side sweep,
  // bevelled rear cap and a single ivory slit rather than circular eyes.
  const crown=[[-.119,-.114],[-.092,-.167],[.090,-.167],[.121,-.114],[.148,-.033],
    [.160,.092],[.090,.143],[-.085,.147],[-.158,.095],[-.146,-.031]];
  const sections=[
    [.064,.63,.77,.013],[.075,.73,.86,.012],[.108,.87,.90,.002],
    [.147,1,1,-.001],[.166,.975,.988,.002],[.206,.62,.76,.027]
  ];
  const outline=([h,w,d,o],_a,i)=>{
    const [x,z]=crown[i];
    return [x*w,h+(z+.017)*(.115+(h-.07)*.85)+x*.029,z*d+o];
  };
  const finish=(a,i,j)=>{
    if(j<=1)return ['seal',.98];
    if(j===2)return [i<=3?'charcoal':'petrol',.94];
    if(j===3)return ['petrol',i===1||i===2?.77:.93];
    return palette(j>=4?'bright':'petrol',.88+.029*(i%3),1);
  };
  // Separate hidden cap rings create one clean upper edge; leave the
  // taper smooth across the main jaw. No bolt-on antennae or tiny LEDs.
  out.push(loft(sections.slice(0,4),crown.length,finish,outline));
  out.push(loft(sections.slice(3),crown.length,(a,i,j)=>finish(a,i,j+3),outline));
  const slot=[[-.087,.084],[-.075,.111],[.073,.111],[.090,.103],[.075,.078],[-.063,.077]];
  const zAt=x=>-.147+.165*Math.abs(x);
  out.push(facePlate(slot,0,.094,zAt,[
    [1,-.002,'seal',.98],[.94,.012,'charcoal',.80],[.77,.016,'dark',1],
    [.57,.009,'dark',1]
  ]));
  glow.push(facePlate(slot,0,.094,zAt,[[.66,.012,'optic',.90],[.56,.015,'optic',1],[.38,.015,'optic',.99]]));
  for(const side of [-1,1]){
    out.push(hinge(side*.130,.126,.029,.041,.037,side,'slate'));
    out.push(hinge(side*.148,.126,.029,.031,.014,side,'charcoal'));
  }
  fine.push(hinge(-.155,.126,.029,.015,.005,-1,'steel'));
}

function upperArm(out,l,side){
  const collar=side<0?'ivory':'petrol',heel=side<0?'edge':'bright';
  out.push(bellows(-.043,l*.171,.051,.049,.009,0,4));
  out.push(ellipses([
    [l*.052,.047,.045,0,.007],[l*.177,.060,.054,0,.006],
    [l*.410,.057,.053,0,.005],[l*.655,.044,.047,0,.006],
    [l*.806,.037,.038,0,.009],[l*.870,.034,.033,0,.008]
  ],(a)=>[Math.sin(a)<-.33?'petrol':'slate',.91]));
  out.push(ellipses([[l*.733,.036,.037,0,.007],[l*.854,.040,.041,0,.007],
    [l*.970,.037,.038,0,.007],[l+.021,.034,.034,0,.007]],same('seal'),10,1));
  const w=side<0?.081:.059,d=side<0?.070:.056;
  out.push(ellipses([
    [-.060,w*.53,d*.63,side*.031,-.013],[-.043,w*.86,d*.85,side*.034,-.029],
    [.002,w,d,side*.034,-.024],[l*.177,w*.93,d*.98,side*.036,-.022],
    [l*.350,w*.70,d*.74,side*.041,-.022],[l*(side<0?.52:.36),w*.34,d*.41,side*.022,-.008]
  ],(a,i,j)=>[j===0||j===5&&Math.sin(a)>.35?'slate':i===9||i===10?heel:collar,.90+.025*(j%3)]));
}

function thigh(out,l,side){
  out.push(bellows(-.040,l*.17,.053,.054,.007,0,4));
  const rings=[
    [l*.01,.052,.052,side*.001,-.006],[l*.085,.069,.069,side*.005,-.006],
    [l*.225,.076,.071,side*.009,-.012],[l*.452,.071,.071,side*.003,-.014],
    [l*.657,.059,.060,-side*.006,-.010],[l*.771,.048,.046,-side*.008,-.005],
    [l*.818,.040,.037,-side*.005,.003]
  ];
  out.push(ellipses(rings,(a,i,j)=>{
    const outer=Math.cos(a)*side,front=Math.sin(a)<.30;
    if(side<0&&outer>.52&&front&&j>=1&&j<=4)return [outer>.83?'ivory':'edge',.95];
    return [front?'petrol':'slate',.88+.12*Math.abs(Math.cos(a))];
  }));
  out.push(ellipses([[l*.758,.040,.044,0,.004],[l*.848,.044,.045,0,.004],
    [l*.930,.043,.043,0,.004],[l+.026,.038,.038,0,.004]],same('seal'),10,1));
}

function shin(out,fine,l,side){
  // A single swept shell from knee to ankle; use silhouette, not surface
  // stripes, to differentiate calf, ankle and bridge into the toe.
  out.push(bellows(-.054,l*.219,.047,.047,.003,0,5));
  out.push(hinge(side*.043,.023,.005,.035,.018,side,'slate'));
  fine.push(hinge(side*.054,.023,.005,.022,.007,side,'charcoal'));
  out.push(ellipses([
    [l*.146,.044,.045,-side*.008,-.013],[l*.201,.054,.055,side*.001,-.015],
    [l*.279,.060,.060,side*.005,-.017],[l*.479,.053,.054,side*.002,-.013],
    [l*.671,.046,.045,-side*.004,-.005],[l*.831,.041,.041,-side*.004,-.001],
    [l*.927,.046,.042,-side*.005,.002],[l*.971,.038,.039,-side*.003,.006]
  ],(a,i,j)=>{
    const outer=Math.cos(a)*side,front=Math.sin(a)<.25;
    const ivory=side<0&&outer>.77&&j>=1&&j<=3;
    if(ivory)return ['ivory',.92];
    return [front?i===8||i===9?'bright':'petrol':'slate',.94-.035*(j===5)];
  }));
  out.push(bellows(l*.840,l+.024,.039,.039,.003,0,3));
}

function boot(out,l,side){
  out.push(ellipses([
    [-.085,.067,.128,0,-.046],[-.076,.073,.133,0,-.047],
    [-.059,.071,.131,0,-.047],[-.050,.065,.118,0,-.044]
  ],(_a,_i,j)=>[j===2?'soleRim':'seal',j===2?.89:1],12,.64));
  out.push(ellipses([
    [-.057,.066,.122,0,-.045],[-.043,.067,.121,0,-.043],
    [-.017,.064,.104,0,-.034],[.006,.052,.083,0,-.015],
    [.034,.042,.058,0,.006],[.055,.035,.041,0,.007]
  ],(a,_i,j)=>[Math.sin(a)<-.28?'petrol':'slate',j<=1?.87:.97],12,.71));
  out.push(hinge(side*.043,.013,.010,.033,.018,side,'charcoal'));
}

const finish={
  Hips:(o)=>hips(o), Spine2:(o,f)=>torso(o,f), Head:(o,f,g)=>helmet(o,f,g),
  Arm:(o,_f,_g,l,s)=>upperArm(o,l,s), UpLeg:(o,_f,_g,l,s)=>thigh(o,l,s),
  Leg:(o,f,_g,l,s)=>shin(o,f,l,s), Foot:(o,_f,_g,l,s)=>boot(o,l,s),
};

/** Append visual-only body parts to the existing rest-space armor group. */
export function mountBreakwaterBody(group,part,length=.22,side=0){
  const make=finish[part];
  if(!make)return false;
  const base=[],fine=[],optic=[];
  make(base,fine,optic,length,side);
  for(const [core,detail,mat,name,shadow] of [
    [base,fine,armor,'Cyber Breakwater shell',true],
    [optic,[],light,'Cyber Breakwater optic',false]
  ]){
    if(!core.length)continue;
    const coreIndices=core.reduce((sum,g)=>sum+g.index.count,0);
    const source=core.concat(detail);
    const g=source.length===1?source[0]:mergeGeometries(source);
    if(source.length>1)for(const item of source)item.dispose();
    const mesh=new T.Mesh(g,mat);mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=shadow;
    mesh.userData.coreIndices=coreIndices;
    group.add(mesh);
  }
  return true;
}
