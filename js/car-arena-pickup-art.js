import * as T from 'three';

const COLORS=Object.freeze({repair:0x86efd1,guard:0x9cc6ff,charge:0xffca63});
const DORMANT=0x6c7e83;
const OUTLINE=[[-.56,.54],[.56,.54],[.49,-.06],[0,-.57],[-.49,-.06]];
const INNER=[[-.36,.35],[.36,.35],[.31,.03],[0,-.34],[-.31,.03]];
const SPLIT=[[-.22,.56],[.35,.56],[.12,.13],[.48,.13],[-.37,-.56],[-.10,-.07],[-.45,-.07]];
const RIM=[[-.92,-1.23],[.92,-1.23],[1.23,-.92],[1.23,.92],[.92,1.23],[-.92,1.23],[-1.23,.92],[-1.23,-.92]];

const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function ccw(points,tri){
  const [a,b,c]=tri.map(i=>points[i]);return area(a,b,c)>=0?[a,b,c]:[a,c,b];
}
function polygon(points){
  const contour=points.map(([x,y])=>new T.Vector2(x,y));
  return T.ShapeUtils.triangulateShape(contour,[]).map(tri=>ccw(points,tri));
}
function rectangle(x0,y0,x1,y1){
  return [[[x0,y0],[x1,y0],[x1,y1]],[[x0,y0],[x1,y1],[x0,y1]]];
}
const repair=rectangle(-.20,-.58,.20,-.20).concat(rectangle(-.20,-.20,.20,.20),
  rectangle(-.20,.20,.20,.58),rectangle(-.58,-.20,-.20,.20),rectangle(.20,-.20,.58,.20));
const guard=OUTLINE.flatMap((p,i)=>{
  const j=(i+1)%OUTLINE.length,q=OUTLINE[j],a=INNER[i],b=INNER[j];
  return [[p,q,b],[p,b,a]].map(v=>ccw(v,[0,1,2]));
});
const GLYPHS={repair,guard,charge:polygon(SPLIT)};
function outline(triangles){
  const sides=new Map();
  for(const [a,b,c] of triangles)for(const [p,q] of [[a,b],[b,c],[c,a]]){
    const f=p.join(',')+'|'+q.join(','),r=q.join(',')+'|'+p.join(',');
    if(sides.has(r))sides.delete(r);
    else sides.set(f,[p,q]);
  }
  return [...sides.values()];
}
const EDGES=Object.fromEntries(Object.entries(GLYPHS).map(([kind,faces])=>[kind,outline(faces)]));

function buildBatch(){
  const xyz=[],rgb=[],shades=[],color=new T.Color();
  const triangle=(a,b,c,tint,shade=1)=>{
    color.setHex(tint).multiplyScalar(shade);
    for(const p of [a,b,c]){
      xyz.push(...p);rgb.push(color.r,color.g,color.b);shades.push(shade);
    }
  };
  function quad(a,b,c,d,tint,shade=1){
    triangle(a,b,c,tint,shade);triangle(a,c,d,tint,shade);
  }
  function mesh(dynamic,name){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    const attr=new T.Float32BufferAttribute(rgb,3);
    if(dynamic)attr.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('color',attr);
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
    mesh.name=name;
    return mesh;
  }
  return {triangle,quad,mesh,shades,get count(){return xyz.length/3;}};
}

function landingPad(batch,x,z){
  const at=(p,y,s)=>[x+p[0]*s,y,z+p[1]*s];
  for(let i=0;i<RIM.length;i++){
    const a=RIM[i],b=RIM[(i+1)%RIM.length];
    batch.triangle([x,.024,z],at(b,.024,1),at(a,.024,1),0x233446);
    batch.quad(at(a,.025,1),at(a,.025,.88),at(b,.025,.88),at(b,.025,1),0x526375);
  }
}

function sign(batch,x,z,kind,active){
  const tint=active?COLORS[kind]:DORMANT;
  // Two perpendicular solid symbols remain readable on approach from either axis.
  for(const axis of [0,1]){
    const s=.91,height=.87,depth=.056;
    // Normals of the rotated sign are +Z and +X respectively.
    const at=([a,b],d)=>axis?[x+d,height+b*s,z-a*s]:[x+a*s,height+b*s,z+d];
    for(const [a,b,c] of GLYPHS[kind]){
      batch.triangle(at(a,depth),at(b,depth),at(c,depth),tint,1);
      batch.triangle(at(c,-depth),at(b,-depth),at(a,-depth),tint,.86);
    }
    for(const [p,q] of EDGES[kind])batch.quad(at(q,depth),at(p,depth),at(p,-depth),at(q,-depth),tint,.55);
  }
  for(const [a,b,c] of GLYPHS[kind]){
    const at=([u,v])=>[x+u*.68,.031,z-v*.68];
    batch.triangle(at(a),at(b),at(c),tint,.52);
  }
}

export function createArenaPickupArt({pads=[],driveY=0}={}){
  const group=new T.Group();
  group.name='Arena pickup pads';
  group.position.y=driveY;
  const track=buildBatch(),marks=buildBatch(),ranges=new Map();
  for(const p of pads){
    if(!p||!Object.hasOwn(COLORS,p.kind)||typeof p.id!=='string'||ranges.has(p.id)||
      !Number.isFinite(p.x)||!Number.isFinite(p.z))continue;
    landingPad(track,p.x,p.z);
    const active=Boolean(p.active),first=marks.count;
    sign(marks,p.x,p.z,p.kind,active);
    ranges.set(p.id,{kind:p.kind,active,first,last:marks.count});
  }
  const meshes=[
    track.mesh(false,'Arena pickup landing pads'),
    marks.mesh(true,'Arena pickup power symbols'),
  ];
  group.add(...meshes);
  const colors=meshes[1].geometry.getAttribute('color'),tint=new T.Color();
  let disposed=false;
  function sync(snapshot){
    if(disposed)return;
    let updated=false;
    for(const p of snapshot){
      const range=ranges.get(p?.id);
      if(!range||range.active===Boolean(p.active))continue;
      range.active=Boolean(p.active);
      tint.setHex(range.active?COLORS[range.kind]:DORMANT);
      for(let i=range.first;i<range.last;i++){
        const shade=marks.shades[i];
        colors.setXYZ(i,tint.r*shade,tint.g*shade,tint.b*shade);
      }
      colors.addUpdateRange(range.first*3,(range.last-range.first)*3);
      updated=true;
    }
    if(updated)colors.needsUpdate=true;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;group.removeFromParent();
    for(const mesh of meshes){mesh.geometry.dispose();mesh.material.dispose();}
    group.clear();
  }
  return {group,sync,dispose};
}
