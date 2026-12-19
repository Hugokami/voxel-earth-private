import * as T from 'three';

const leather=0x293237, palm=0x343e41, rubber=0x171f23;
const slate=0x4b585d, plate=0x596568, edge=0x303e44;
const cloth=0x39494a, fold=0x2c393a, lining=0x203033;
const brass=0xa98a54, tab=0x65a9a1;
const material=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.81});

// A short set of shaped rings instead of spheres for the sleeve and glove.
// All parts share the same vertex-color batch. Clockwise on-screen wrist and
// counterturned support palm deliberately use different finger silhouettes.
function shellBatch(){
  const positions=[],colors=[],indices=[];
  const point=new T.Vector3(),front=new T.Vector3(),cross=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3();
  const paint=new T.Color();
  function vertex(x,y,z,color){
    positions.push(x,y,z);colors.push(color.r,color.g,color.b);
    return positions.length/3-1;
  }
  function shape(rings,sides=8,alternate=false){
    const start=positions.length/3;
    for(let i=0;i<rings.length;i++){
      const [x,y,z,a,b,color]=rings[i];
      const prev=rings[Math.max(i-1,0)],next=rings[Math.min(i+1,rings.length-1)];
      front.set(next[0]-prev[0],next[1]-prev[1],next[2]-prev[2]).normalize();
      cross.set(alternate?0:1,alternate?1:0,0);
      up.crossVectors(front,cross).normalize();
      if(up.lengthSq()<.01)up.crossVectors(front,cross.set(0,0,1)).normalize();
      side.crossVectors(up,front);
      paint.setHex(color);
      for(let j=0;j<sides;j++){
        const angle=j*Math.PI*2/sides;
        point.set(x,y,z).addScaledVector(side,a*Math.cos(angle)).addScaledVector(up,b*Math.sin(angle));
        vertex(point.x,point.y,point.z,paint);
      }
    }
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){
      const a=start+i*sides+j,b=start+i*sides+(j+1)%sides,c=a+sides,d=b+sides;
      indices.push(a,b,c,b,d,c);
    }
    for(let end=0;end<2;end++){
      const ring=end?rings.length-1:0;
      const [x,y,z,,,color]=rings[ring],center=vertex(x,y,z,paint.setHex(color));
      for(let j=0;j<sides;j++){
        const a=start+ring*sides+j,b=start+ring*sides+(j+1)%sides;
        if(end)indices.push(center,a,b);else indices.push(center,b,a);
      }
    }
  }
  return {shape,finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    return g;
  }};
}

function sleeve(shape,support){
  const x=support?-.013:.012;
  // Taper from lower forearm to the soft cinch. Fine geometric shoulders
  // break the silhouette without adding textures or lighting passes.
  shape([
    [x,-.266,.253,.059,.054,fold],
    [x,-.233,.230,.072,.061,cloth],
    [x*.7,-.174,.163,.069,.060,cloth],
    [0,-.108,.106,.061,.053,fold],
    [0,-.073,.069,.054,.049,lining],
  ],9);
  shape([
    [0,-.112,.115,.064,.056,edge],
    [0,-.104,.106,.069,.058,slate],
    [0,-.081,.083,.064,.056,edge],
    [0,-.070,.070,.055,.050,leather],
  ],9);
  // A small woven closure follows the taper, not a ring floating off the arm.
  shape([
    [x+.031,-.072,.127,.011,.006,edge],
    [x+.025,-.058,.113,.019,.008,brass],
    [x+.017,-.043,.096,.019,.007,brass],
    [x+.013,-.041,.091,.010,.004,edge],
  ],6);
}

function hand(shape,support){
  shape([
    [0,-.074,.080,.043,.038,leather],
    [support?-.005:.007,-.044,.047,.050,.039,palm],
    [support?-.005:.009,-.012,-.001,.053,.037,palm],
    [support?-.006:.010,.002,-.035,.047,.029,leather],
    [support?-.007:.011,.000,-.049,.035,.021,rubber],
  ],9);
  // Low padded dorsal panel with a wide tone break instead of many tiny seams.
  shape([
    [0,.008,.053,.025,.006,edge],
    [support?-.008:.012,.022,.030,.036,.010,slate],
    [support?-.009:.014,.029,.004,.037,.011,plate],
    [support?-.007:.013,.025,-.027,.028,.007,edge],
  ],7);
  shape([
    [support?-.021:.025,.027,.034,.004,.003,edge],
    [support?-.024:.027,.035,.037,.006,.004,tab],
    [support?-.025:.029,.039,.026,.005,.003,tab],
    [support?-.028:.033,.035,.015,.003,.002,edge],
  ],5);

  if(support){
    // Four fingers fan across the palm and curve upward around the item.
    for(const [x,width,length] of [[-.041,.010,.039],[-.020,.011,.052],[.002,.011,.049],[.025,.010,.037]]){
      const reach=-.049-length;
      shape([
        [x,-.006,-.035,width*.76,.013,palm],
        [x*1.08,.003,-.060,width,.012,slate],
        [x*1.14,.021,reach+.009,width*.96,.012,leather],
        [x*1.12,.037,reach,width*.80,.010,rubber],
        [x*1.08,.043,reach+.010,width*.56,.007,palm],
      ],6);
    }
    shape([
      [.030,-.031,.023,.014,.015,palm], [.051,-.024,.001,.017,.016,slate],
      [.058,.001,-.025,.014,.012,leather], [.051,.019,-.044,.012,.011,rubber],
      [.041,.023,-.049,.007,.007,palm],
    ],8,true);
  }else{
    // Right hand folds toward the inner palm. Four different lengths leave a
    // readable outer scallop instead of a continuous rounded mitten.
    for(const [y,width,reach] of [[.028,.010,.090],[.007,.011,.095],[-.015,.011,.080],[-.036,.009,.062]]){
      shape([
        [.031,y,-.026,.012,width,palm],
        [.046,y+.006,-reach*.62,.013,width,slate],
        [.041,y+.007,-reach*.91,.012,width,leather],
        [.022,y+.004,-reach,.012,width*.89,rubber],
        [.009,y-.001,-reach+.008,.007,width*.59,palm],
      ],6,true);
    }
    shape([
      [-.027,-.015,.023,.016,.015,palm], [-.046,-.002,.006,.017,.016,slate],
      [-.049,.020,-.012,.015,.012,leather], [-.038,.038,-.032,.013,.010,rubber],
      [-.023,.041,-.034,.007,.007,palm],
    ],7);
  }
}

/** Static Creative cloth/leather sleeve, mounted on the existing cosmetic wrist. */
export function buildCreativeViewGlove(support=false){
  const {shape,finish}=shellBatch();
  sleeve(shape,support);
  hand(shape,support);
  const mesh=new T.Mesh(finish(),material);
  mesh.name=support?'Creative support glove':'Creative trigger glove';
  return mesh;
}
