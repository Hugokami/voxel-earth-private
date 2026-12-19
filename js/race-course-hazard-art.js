const PALE=0xffebaa,AMBER=0xf5b440,INK=0x262928;
const TAU=2*Math.PI;

// Original shapes, each confined to the authored row. Body dimensions use the
// same local cross-road/forward frame as contact. No decals, textures or lights.
const rubble={
  dredge:{base:0x68554a,tones:[0x8a6646,0xa0774c,0x535652],crest:0x567775},
  snow:{base:0xa0b9cb,tones:[0xe3ebef,0xb8d0e1,0xe5f0ed],crest:0x8399b8},
  sandstone:{base:0x8d593e,tones:[0xa25a37,0xd59153,0x713f33],crest:0xe4aa70},
  frost:{base:0x51757b,tones:[0x9ee2e6,0x699eac,0x7fbbb9],crest:0xbee9e5},
  basalt:{base:0x48454e,tones:[0x69616b,0x3e3743,0x74666a],crest:0x86808b}
};
const model={
  timber(p,w,h,d){
    p('body',0,.16,0,w*.96,.32,d*.72,0x493628);
    p('body',-.04*w,h*.40,-d*.18,w*.86,h*.59,d*.42,0x78543a,0,.022);
    p('body',.055*w,h*.51,d*.2,w*.84,h*.57,d*.43,0x634534,0,-.032);
    for(const [side,color] of [[-1,0xc5864f],[1,0xaf764d]]){
      p('body',side*w*.433,h*.44,side*d*.15,w*.085,h*.49,d*.34,color,0,side*.035);
      p('body',-side*w*.22,h*.63,side*d*.31,w*.2,h*.13,d*.12,0x956746);
    }
    p('form',-.19*w,h*.72,0,w*.16,h*.46,d*.68,0x795139,.12,-.26);
  },
  service(p,w,h,d){
    for(const x of [-.39,-.13,.13,.39]){
      p('body',x*w,h*.115,0,w*.2,h*.23,d*.89,0x434750);
      p('body',x*w,h*.5,0,.19,h*.82,d*.31,0x596673);
    }
    p('body',0,h*.43,-d*.12,w*.98,h*.12,d*.46,0x7c818d);
    p('body',0,h*.69,0,w*.96,h*.38,d*.32,0xb28142);
    for(let i=0;i<6;i++)p('body',(i-2.5)*w*.145,h*.69,-d*.18,w*.084,h*.32,.12,
      i%2===0?0xdbe5de:0x5c5960,0,-.21);
  },
  freight(p,w,h,d){
    for(let i=0;i<5;i++){
      const x=(i-2)*w*.185,boxH=h*[.53,.75,.92,.66,.57][i],forward=(i%2?.16:-.18)*d;
      const color=[0x885d48,0xa97143,0x785239,0x5a6b53,0xa67e52][i];
      p('body',x,boxH/2,forward,w*.183,boxH,d*.54,color,0,i===2?-.10:0);
      for(const r of [-1,1])p('body',x+r*w*.073,boxH*.48,forward-d*.28,w*.022,boxH*.82,.095,0xc19669);
      p('body',x,boxH*.70,forward-d*.30,w*.145,h*.09,.068,0xdbc093);
    }
  }
};
function pile(kind,p,w,h,d){
  const {base,tones,crest}=rubble[kind];
  const fin=kind==='frost',snow=kind==='snow';
  for(let i=0;i<5;i++){
    const x=(i-2)*w*.171,forward=d*(i%2?.12:-.17);
    // Low overlapping apron blocks close visible gaps at wheel height.
    p('form',x,h*.245,0,w*.34,h*.63,d*.88,base,i*.25);
    const tall=h*(i%2===0?.71:.93);
    p('form',x,tall*.49,forward,w*(snow?.31:.255),tall,d*(fin?.47:.68),tones[i%3],
      (i+.2)*.6,fin?(i-2)*.15:(i-2)*.038);
    if(i%2) p('form',x-w*.055,h*.39,forward-d*.285,w*.15,h*.42,d*.35,crest,i*.7);
    if(fin&&i%2) p('body',x,h*.66,forward-.03,w*.079,h*.55,d*.22,tones[0],.12,i===1?.24:-.26);
  }
}

// Three small static batches: lit structural bodies, faceted pile silhouettes,
// and self-contained readable sign/paint marks. Low setting uses same art.
export function buildCourseHazardArt(sections,parent,T){
  if(!sections.length)return null;
  const group=new T.Group();group.name='Racing course hazards';
  const parts={body:[],form:[],mark:[]},pose=new T.Object3D();
  const color=new T.Color();
  function stamp(batch,s,a,y,f,w,h,d,tone,turn=0,roll=0,follow=false){
    const pitch=follow?Math.atan2(s.tan.y,Math.hypot(s.tan.x,s.tan.z)):0;
    pose.position.copy(s.pos).addScaledVector(s.right,a).addScaledVector(s.tan,f);
    pose.position.y+=y;
    pose.rotation.set(pitch,s.yaw,0,'YXZ');
    pose.rotateY(turn%TAU);pose.rotateZ(roll);
    pose.scale.set(w,h,d);pose.updateMatrix();
    parts[batch].push([pose.matrix.clone(),tone]);
  }
  function apronArrow(s,a,side,height=.052){
    const line=(ax,af,bx,bf,tone=PALE,thickness=.22)=>{
      stamp('mark',s,a+(ax+bx)/2,height,(af+bf)/2,Math.hypot(bx-ax,bf-af),.026,thickness,tone,
        Math.atan2(bf-af,bx-ax),0,true);
    };
    stamp('mark',s,a,height-.019,0,4.75,.018,2.66,INK,0,0,true);
    stamp('mark',s,a,height-.003,0,4.41,.022,2.34,AMBER,0,0,true);
    line(side*1.42,0,-side*1.48,0,INK,.31);
    for(const f of [-.62,.62])line(-side*.67,f,-side*1.49,0,INK,.29);
  }
  function postSign(h){
    const s=h.stripe,across=h.signAcross;
    stamp('mark',s,across,1.35,0,.23,2.70,.23,INK);
    stamp('mark',s,across,3.24,0,2.68,1.47,.25,AMBER);
    stamp('mark',s,across,3.24,-.135,2.42,1.20,.064,INK);
    const line=(ax,ay,bx,by)=>{
      stamp('mark',s,across+(ax+bx)/2,3.24+(ay+by)/2,-.178,
        Math.hypot(ax-bx,ay-by),.149,.04,PALE,0,Math.atan2(by-ay,bx-ax));
    };
    const d=h.side;
    line(d*.78,0,-d*.71,0);
    for(const up of [-.37,.37])line(-d*.18,up,-d*.74,0);
  }
  for(const section of sections){
    const {sample,halfAcross,halfDepth,height,middle,side,kind}=section;
    const w=2*halfAcross,d=2*halfDepth;
    const body=(type,a,y,f,wx,hy,dz,c,turn=0,roll=0)=>
      stamp(type,sample,middle+a,y,f,wx,hy,dz,c,turn,roll,true);
    if(Object.hasOwn(model,kind))model[kind](body,w,height,d);
    else if(Object.hasOwn(rubble,kind))pile(kind,body,w,height,d);
    else continue;
    // Low double edge: marks the contact row, not the clear corridor.
    for(let i=0;i<6;i++){
      const x=middle+(i-2.5)*w/6;
      stamp('mark',sample,x,.049,-halfDepth-.32,w*.147,.025,.29,AMBER,side*.24,0,true);
    }
    // Permanent steer-around cues, neither lighting nor flashing tied to motion.
    const laneCue=side*Math.max(3,middle*side*.54);
    apronArrow(section.stripe,laneCue,side);
    apronArrow(section.post,laneCue,side);
    postSign(section);
  }

  let triangles=0;
  for(const [key,list] of Object.entries(parts)){
    if(!list.length)continue;
    const geometry=key==='form'?new T.DodecahedronGeometry(.54,0):new T.BoxGeometry(1,1,1);
    // Normalized dimensions keep the poly silhouettes in the same metric bounds as boxes.
    if(key==='form'){
      geometry.computeBoundingBox();
      const size=geometry.boundingBox.getSize(new T.Vector3());
      geometry.scale(1/size.x,1/size.y,1/size.z);
    }
    const material=key==='mark'?new T.MeshBasicMaterial():new T.MeshLambertMaterial();
    const mesh=new T.InstancedMesh(geometry,material,list.length);
    mesh.name='Course hazards '+({body:'structures',form:'rubble silhouettes',mark:'warning signs and arrows'})[key];
    for(const [i,[matrix,tone]] of list.entries()){
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(tone));
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
    triangles+=(geometry.index?.count??geometry.getAttribute('position').count)/3*mesh.count;
    group.add(mesh);
  }
  group.userData.courseId=sections[0].courseId;
  group.userData.sections=sections.map(({id,kind,label,index,side,safeLane})=>({id,kind,label,index,side,safeLane}));
  group.userData.triangles=triangles;
  parent.add(group);return group;
}
