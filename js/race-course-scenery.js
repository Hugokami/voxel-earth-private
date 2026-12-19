import * as T from 'three';

const THEMES={
  apex_gp:{edge:0x4b4033,rail:0x332b24,deck:0x554b3d,reflect:0xf1bc72,gantry:0x332c24,
    sites:[['trestle',.046,-1,23,14],['pines',.082,1,20,13],['pines',.19,-1,22,13],['trestle',.36,1,22,14],['pines',.55,1,20,13],['pines',.79,-1,21,13]]},
  neon_tokyo:{edge:0x39394a,rail:0x30343f,deck:0x4c4e61,reflect:0xadd3fa,gantry:0x302e49,
    sites:[['wind',.043,1,27,16],['relay',.09,-1,23,14],['wind',.25,1,29,16],['relay',.47,-1,23,14],['wind',.63,-1,27,16],['wind',.83,1,27,16]]},
  harbor_drift:{edge:0x4c4337,rail:0x33322b,deck:0x675842,reflect:0xe3a95b,gantry:0x413628,
    sites:[['dredge',.047,-1,25,18],['pool',.087,1,27,18],['pool',.24,-1,27,18],['dredge',.42,1,24,18],['pool',.61,-1,27,18],['dredge',.80,1,25,18]]},
  skyline_hyper:{edge:0x556067,rail:0x34444e,deck:0x687b84,reflect:0xc9e8ee,gantry:0x344854,
    sites:[['glacier',.047,1,25,16],['shelf',.085,1,23,15],['glacier',.20,1,24,16],['shelf',.38,-1,23,15],['glacier',.56,-1,24,16],['shelf',.77,1,23,15]]},
  ridge:{edge:0x654436,rail:0x433430,deck:0x804f3b,reflect:0xf2bd76,gantry:0x542f2a,
    sites:[['arch',.043,1,23,16],['terrace',.088,-1,25,16],['terrace',.22,1,25,16],['arch',.42,-1,23,16],['terrace',.64,1,23,16],['arch',.82,-1,23,16]]},
  aurora:{edge:0x354a50,rail:0x263c44,deck:0x415761,reflect:0x9ae6dc,gantry:0x283e4d,
    sites:[['dome',.046,-1,25,15],['fins',.087,1,21,13],['fins',.22,-1,23,13],['dome',.41,1,24,15],['fins',.59,1,23,13],['dome',.79,-1,24,15]]},
  lantern_market:{edge:0x564d40,rail:0x354240,deck:0x534d40,reflect:0xe1ad72,gantry:0x304740,
    sites:[['traders',.057,1,22,13],['storehouse',.12,-1,22,15],['traders',.46,1,22,13],['storehouse',.64,-1,22,15],['traders',.79,1,22,13],['traders',.91,-1,22,13]]},
  caldera_coast:{edge:0x594339,rail:0x342b2a,deck:0x45362c,reflect:0xf6ba78,gantry:0x402d22,styleId:'cinder-prefab',sites:[]}
};

export function courseTheme(id){return THEMES[id]??THEMES.apex_gp;}

function lineDistance2(x,z,samples){
  let nearest=Infinity;
  for(let i=0;i<samples.length;i++){
    const a=samples[i].pos,b=samples[(i+1)%samples.length].pos;
    const dx=b.x-a.x,dz=b.z-a.z,rx=x-a.x,rz=z-a.z;
    const t=Math.max(0,Math.min(1,(rx*dx+rz*dz)/(dx*dx+dz*dz||1)));
    nearest=Math.min(nearest,(rx-dx*t)**2+(rz-dz*t)**2);
  }
  return nearest;
}

export function planCourseLandmarks(track,samples){
  if(samples.length<12)return [];
  const half=track.width*.5;
  const result=[];
  for(const [kind,fraction,side,offset,radius] of courseTheme(track.id).sites){
    let selected=null;
    for(const extra of [0,4,8,14]){
      for(const adjustment of [0,3,-3,6,-6,10,-10]){
        const index=(Math.round(samples.length*fraction)+adjustment+samples.length)%samples.length;
        const {pos,right,yaw}=samples[index];
        const x=pos.x+right.x*(half+offset+extra)*side,z=pos.z+right.z*(half+offset+extra)*side;
        if(lineDistance2(x,z,samples)<(half+radius+3)**2)continue;
        if(Math.hypot(x-samples[0].pos.x,z-samples[0].pos.z)<radius+30)continue;
        if(result.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+radius+2))continue;
        selected={kind,index,x,z,y:pos.y,yaw,radius};break;
      }
      if(selected)break;
    }
    if(selected)result.push(selected);
  }
  return result;
}

function base(p,w,d,tone,top=tone){
  p('box',0,-1.05,0,w,2.1,d,tone);
  p('box',0,-.08,0,w*.96,.25,d*.96,top);
}
function spruce(p,x,z,h,shade){
  p('box',x,h*.22,z,.55,h*.44,.55,0x624b37);
  for(let k=0;k<3;k++){
    const w=(5.5-k*1.17)*h/9;
    p('cone',x,h*(.46+k*.18),z,w,h*.43,w,k===2?0x5a795e:shade,0,.18*k);
  }
}
const models={
  pines(p){
    base(p,18,13,0x4b4033,0x625b45);
    for(const [x,z,h,c] of [[-7,-2,10,0x304d43],[-3,3,8,0x3b5c45],[2,-3,12,0x304e44],[6,2,9,0x426451],[7,-3,7,0x557455]]){
      spruce(p,x,z,h,c);
    }
    p('rock',-6,.6,4,4,2,3,0x595950);
  },
  trestle(p){
    base(p,23,14,0x47392e,0x695e47);
    for(const x of [-8,-4,0,4,8]){
      for(const z of [-3,3])p('box',x,4.3,z,1.05,8.6,1.08,0x654530);
      p('box',x,6.9,0,1,1.06,8.4,0x945f3b);
      p('box',x,3.3,0,.55,7.7,.61,0x533c30,.73);
      p('box',x,3.3,0,.55,7.7,.61,0x6a4e39,-.73);
      if(x<8)p('box',x+2,3.3,-3,.53,7.1,.58,0x80543a,0,0,-.55);
    }
    p('box',0,8.8,0,22,1.1,8.4,0x745039);
    for(const z of [-2.1,2.1])p('box',0,9.5,z,22,.38,.26,0x89918a);
    for(const x of [-9,9])p('light',x,7.8,-4,.42,.65,.34,0xf5c080);
    spruce(p,-7,4,7,0x466252);spruce(p,8,-5,8,0x355348);
  },
  wind(p){
    base(p,21,17,0x3b4053,0x505765);
    for(const [x,z,h,rot] of [[-6,1,19,.18],[6,-4,14,.5]]){
      p('cyl',x,h*.5,z,1.62,h,1.62,0xa0adb3);
      p('box',x,h,z,2.35,1.75,2.95,0x637b8f);
      p('cyl',x,h,z+1.65,2.2,.6,2.2,0x9ec6c8,Math.PI/2);
      for(let k=0;k<3;k++){
        const a=rot+k*2.094;
        p('box',x-Math.sin(a)*h*.27,h+Math.cos(a)*h*.27,z+2,
          .88,h*.48,.25,0xb3c9c9,0,0,a);
        // Pale static tip markers outline the blades against the black ridge sky.
        p('light',x-Math.sin(a)*h*.483,h+Math.cos(a)*h*.483,z+2,
          .66,.63,.32,0x799eb0,0,0,a);
      }
      p('light',x,h-1.3,z+1.78,.45,.48,.25,0xb895ff);
    }
    p('box',1,.62,4,10,1.24,3.3,0x3a4858);
  },
  relay(p){
    base(p,20,14,0x393a4c,0x55606e);
    p('box',0,2.85,0,13,5.7,7,0x55566a);
    p('box',0,5.95,0,14,.55,8,0x303748);
    for(const x of [-4,-1.3,1.3,4])p('light',x,3.4,-3.51,1.8,1.12,.095,0x86bbcc);
    for(const x of [-5,4]){
      p('cyl',x,7.7,0,.43,3.2,.43,0x8f9cab);
      p('dish',x,9.4,0,4,1.8,4,0x839fa9,-.55,0,.22);
      p('light',x,10.35,0,.35,.46,.35,0xd0a3f5);
    }
    p('rock',7,1.2,3,5,3,5,0x475367);
  },
  pool(p){
    base(p,29,18,0x5a4234,0x7f644b);
    p('box',-1,.12,0,22,.27,12,0x31484c);
    p('box',-1,.25,0,20,.09,10,0x3f7379);
    for(const z of [-3.8,1.6])p('box',-1,.31,z,17,.03,.20,0x5e8c89);
    for(const z of [-6,6])p('box',0,.42,z,24,.55,1.1,0xa38158);
    for(const [x,z] of [[-11,-5],[-10,4],[10,4],[9,-4]])p('rock',x,.93,z,5,2.6,4,0x936a47);
    for(const x of [-6,4])p('box',x,.61,-5.2,2.1,.64,2,0x704d39);
  },
  dredge(p){
    models.pool(p);
    p('box',3,1.03,0,8.6,1.5,6.8,0x42464b);
    p('box',3,2.05,-1,5.3,2,4.6,0xb47a43);
    p('box',3,3.77,-1.4,4.3,2.6,3.4,0xe3aa52);
    p('box',3,4.04,-3.14,3.17,1.54,.21,0x30494e);
    p('box',3,5.25,-1.25,4.8,.4,3.8,0x8c5c34);
    p('box',-.15,5.65,.3,.8,9,.65,0xffbe5d,0,0,-.73);
    p('box',-3.9,6.3,.3,.66,6.4,.58,0xa86c40,0,0,.73);
    p('box',-6.4,2.18,.3,2.35,1.20,2.7,0x534238);
    p('light',4.47,5.63,-1.8,.58,.46,.56,0xffcb72);
  },
  glacier(p){
    base(p,25,17,0x6e8188,0xa5b6ba);
    for(const [x,z,h,w] of [[-8,-3,6,6],[-3,1,9,7],[2,-2,15,8],[7,2,11,5],[9,-3,6,4]]){
      p('rock',x,h*.31,z,w,h,5,x<3?0x86c4d3:0x72aab9,.16,0,.16);
      p('rock',x-.23,h*.65,z,w*.69,h*.42,4,0xc3e4e5,.14);
      p('box',x,.58,z,w,.97,5.65,0xc9d7d8);
    }
    p('box',0,.14,5,21,.22,2.2,0xe2e8e6);
  },
  shelf(p){
    base(p,22,17,0x718791,0xb3c5c8);
    for(let n=0;n<4;n++){
      p('box',0,.8+n*.94,n*.94,21-n*3.25,1.6,13-n*2,0x657683+n*0x030404);
      p('box',0,1.64+n*.94,n*.94,20.7-n*3.25,.23,13-n*2,0xd8e4e3);
    }
    p('box',-3.1,3.9,3.25,5.4,4.8,4.2,0x536679);
    p('box',-3.1,6.1,3.25,5.8,.45,4.7,0xdbebed);
    for(const x of [-4.45,-2])p('light',x,4.7,1.13,1,.77,.12,0xc0e4ed);
  },
  terrace(p){
    base(p,25,18,0x77503b,0x9c6746);
    for(let h=0;h<4;h++){
      const w=23-h*3.9,d=15-h*2.3,z=h*.93;
      p('box',h%2*.65,h*1.62+.82,z,w,1.65,d,[0x855341,0xa5644b,0x95533e,0xba7853][h]);
      p('box',.1,h*1.62+1.60,z,w*.94,.22,d*.98,0xb77d62);
    }
    for(const x of [-9,9])p('rock',x,1.15,-3,4.1,3.4,4.4,0x724539);
  },
  arch(p){
    models.terrace(p);
    for(const x of [-6.9,6.9]){
      p('box',x,7.1,0,4.1,7.2,5.9,x<0?0xa15844:0xb6684e);
      p('box',x*.85,10.2,0,4.6,2.7,5.55,0xc67553);
    }
    p('box',0,11.61,0,12.8,2.5,6,0x9c5039);
    p('box',0,13,0,15.3,.76,5.55,0xc9855f);
    p('box',-.61,13.65,.4,8.3,1,4.4,0xa95a3c);
  },
  fins(p){
    base(p,19,14,0x394d56,0x546b74);
    for(const [x,z,w,h] of [[-7,-2,3,6],[-3.4,2,3,10],[.3,-1,3.3,13],[4,2,2.7,8],[7,-1,2.3,5]]){
      p('rock',x,h*.34,z,w,h,4,0x578795,.12,0,-.24);
      p('box',x+.43,h*.45,z-1.6,.26,h*.66,.26,0x6ea7b4,0,0,-.24);
      p('light',x,.31,z-2,.75,.34,.43,0x79dcd1);
    }
    p('box',0,.04,4,16,.54,2,0x6f9198);
  },
  dome(p){
    base(p,24,17,0x344953,0x526d7b);
    p('cyl',0,2.32,0,12,4.64,12,0x4d6276);
    p('cyl',0,4.64,0,12.7,.44,12.7,0x2f4c59);
    p('dome',0,4.81,0,12,12,12,0x97bac1,0,.18);
    // Keep the ground-facing seam legible from either direction, with no actual lamps.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      p('light',6.20*Math.sin(a),4.76,6.20*Math.cos(a),2.05,.13,.25,0x659795,0,a);
    }
    p('box',0,7.4,-5.26,1.38,5.2,.30,0x476876,.27);
    p('box',0,2.16,-6.17,4.9,3.2,3.6,0x344b58);
    p('box',0,3.93,-6.17,5.3,.42,4,0x688396);
    for(const x of [-2.5,2.5])p('light',x,2.9,-7.98,.34,.5,.24,0x7ee8d0);
    for(const x of [-8,8]){
      p('cyl',x,2.47,2.15,.30,4.95,.30,0x527481);
      p('light',x,5.04,2.15,.62,.37,.55,0x80dacf);
    }
  },
  traders(p){
    base(p,21,14,0x5a4940,0x7b6957);
    const shades=[0x825652,0x4a766e,0x886442];
    for(let k=0;k<3;k++){
      const x=(k-1)*6.3,canopy=shades[k];
      for(const a of [-1,1])for(const z of [-1.5,1.5])p('box',x+a*2.43,1.59,z,.23,3.18,.27,0x674a3b);
      p('box',x,1.04,.3,4.45,.49,2.35,0x9b7354);
      p('box',x,.47,.33,4.21,.76,1.89,0x604a3c);
      for(let v=0;v<4;v++){
        p('box',x,3.15+v*.125,.86-v*.51,5.3,.17,.58,v%2?canopy:0xbfa57c,.25);
      }
      p('light',x-1.24,2.57,-1.52,.41,.49,.42,0xffbd76);
      p('box',x+1.35,1.52,.22,.7,.51,.70,0xb0895e);
    }
    for(const x of [-7.6,5.7])p('box',x,.42,4.5,.86,.84,.95,0x554a3a);
  },
  storehouse(p){
    base(p,23,17,0x615447,0x807465);
    p('box',.1,2.65,1.25,14.5,5.3,8.5,0x9b8270);
    p('box',.1,5.47,1.25,16,.51,9.9,0x3d5c59);
    p('box',.1,6.06,1.19,12.8,.65,7.15,0x69877b);
    for(const x of [-4.8,0,4.8]){
      p('box',x,1.49,-3.02,2.6,2.98,.24,0x654f44);
      p('light',x,3.88,-3.13,1.58,1,.22,0xf4ba82);
    }
    for(const x of [-8.6,8.6])p('box',x,.42,-3,1.43,.84,1.5,0x88684f);
  }
};

export function courseScenery(track,samples,groundY){
  const set=new T.Group();
  set.name='Course scenery: '+track.id;
  const buckets=new Map(),anchors=planCourseLandmarks(track,samples);
  set.userData={courseId:track.id,styleId:courseTheme(track.id).styleId??courseTheme(track.id).sites[0][0],landmarkKinds:anchors.map(p=>p.kind)};
  function add(anchor,kind,x,y,z,w,h,d,color,rx=0,ry=0,rz=0){
    const {yaw}=anchor,si=Math.sin(yaw),co=Math.cos(yaw);
    const parts=buckets.get(kind)??[];
    parts.push({
      x:anchor.x+x*co+z*si,y:anchor.y+y,z:anchor.z-x*si+z*co,w,h,d,rx,ry:ry+yaw,rz,color
    });
    buckets.set(kind,parts);
  }
  for(const anchor of anchors){
    const y=groundY(anchor.x,anchor.z);
    // Only this decorative layer uses the ground probe. Do not change the track bed.
    anchor.y=Number.isFinite(y)&&y>4?Math.max(12,y-.28):anchor.y-2;
    const at=(...parts)=>add(anchor,...parts);
    models[anchor.kind](at);
  }
  const geometry={
    box:()=>new T.BoxGeometry(1,1,1),
    light:()=>new T.BoxGeometry(1,1,1),
    cone:()=>new T.ConeGeometry(.5,1,5),
    cyl:()=>new T.CylinderGeometry(.44,.5,1,8),
    rock:()=>new T.OctahedronGeometry(.5,0),
    dome:()=>new T.SphereGeometry(.5,14,6,0,Math.PI*2,0,Math.PI*.5),
    dish:()=>new T.CylinderGeometry(.5,.29,1,8)
  };
  const opaque=new T.MeshLambertMaterial({color:0xffffff});
  const light=new T.MeshBasicMaterial({color:0xffffff});
  const helper=new T.Object3D(),color=new T.Color();
  for(const [kind,parts] of buckets){
    const mesh=new T.InstancedMesh(geometry[kind](),kind==='light'?light:opaque,parts.length);
    mesh.name='Course scenery '+kind;
    for(let i=0;i<parts.length;i++){
      const p=parts[i];
      helper.position.set(p.x,p.y,p.z);
      helper.rotation.set(p.rx,p.ry,p.rz,'YXZ');
      helper.scale.set(p.w,p.h,p.d);
      helper.updateMatrix();
      mesh.setMatrixAt(i,helper.matrix);mesh.setColorAt(i,color.setHex(p.color));
    }
    mesh.computeBoundingSphere();
    set.add(mesh);
  }
  if(!buckets.has('light'))light.dispose();
  if(!set.children.length)opaque.dispose();
  return set;
}
