import * as T from 'three';

const palette={
  rubber:0x18191b, rubberLit:0x252628, palm:0x1d1e20,
  finger:0x2b2c2f, fingerFlat:0x313235, tip:0x292a2d, seam:0x17181a,
  edge:0x26363e, shell:0x29424d, bevel:0x38515a,
  ceramicEdge:0xa29785, ceramic:0xd7cdbb
};
const color=new T.Color();
const material=new T.MeshStandardMaterial({
  vertexColors:true,roughness:.78,metalness:.075
});

function sculpt(){
  const xyz=[],rgb=[],tri=[];
  const along=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
  // A swept elliptical cross section. Adjacent ring sizes form real rounded
  // leads, outer bevels and recessed joints instead of stacked primitive blocks.
  function loft(rings,sides=10,ref=[1,0,0],tint=null,dorsalFlat=false){
    const start=xyz.length/3;
    for(let i=0;i<rings.length;i++){
      const [x,y,z,w,d,pigment]=rings[i];
      const a=rings[Math.max(0,i-1)],b=rings[Math.min(i+1,rings.length-1)];
      along.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      u.fromArray(ref).addScaledVector(along,-along.dot(u)).normalize();
      v.crossVectors(along,u);
      for(let j=0;j<sides;j++){
        const a=(j+.5)*Math.PI*2/sides,cs=Math.cos(a),round=Math.sin(a);
        const sn=dorsalFlat?Math.max(-.79,round):round;
        xyz.push(x+u.x*w*cs+v.x*d*sn,y+u.y*w*cs+v.y*d*sn,z+u.z*w*cs+v.z*d*sn);
        color.setHex(palette[tint?.(pigment,cs,sn)??pigment]);
        rgb.push(color.r,color.g,color.b);
      }
      if(i>0)for(let j=0;j<sides;j++){
        const a=start+(i-1)*sides+j,b=start+(i-1)*sides+(j+1)%sides;
        tri.push(a,b,a+sides,b,b+sides,a+sides);
      }
    }
    const end=start+(rings.length-1)*sides;
    for(let j=1;j<sides-1;j++)tri.push(start,start+j+1,start+j,end,end+j,end+j+1);
  }
  function fit(group,name,shadow){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setIndex(tri);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=shadow;
    mesh.userData.coreIndices=tri.length; // No low-detail loss of digit silhouettes.
    group.add(mesh);
    return mesh;
  }
  return {loft,fit};
}

function handed(side){return side===-1?-1:1;}

// Existing 3P ForeArm axes: +Y elbow to wrist; -Z camera/front armor.
// Binding pose remains owned by the existing arm and hand bones.
export function mountBreakwaterForearm(group,length,side,shadow=true){
  const {loft,fit}=sculpt(),s=handed(side);
  const l=Math.max(.14,Math.min(.37,Number.isFinite(length)?length:.22));
  const sleeve=(f,x,z,w,d,c)=>[x*s,l*f,z,w,d,c];
  loft([
    sleeve(-.09,0,0,.030,.030,'rubber'),
    sleeve(.02,0,0,.038,.038,'rubberLit'),
    sleeve(.13,0,0,.037,.039,'rubberLit'),
    sleeve(.73,.003,.003,.023,.027,'rubber'),
    sleeve(.86,.002,0,.023,.023,'rubber'),
    sleeve(.96,0,0,.020,.020,'rubber')
  ],10);
  loft([
    sleeve(.12,.002,-.005,.029,.032,'edge'),
    sleeve(.19,.002,-.011,.044,.040,'edge'),
    sleeve(.30,.002,-.011,.054,.044,'bevel'),
    sleeve(.49,.004,-.011,.047,.043,'shell'),
    sleeve(.69,.004,-.009,.036,.035,'shell'),
    sleeve(.81,.002,-.005,.027,.027,'bevel'),
    sleeve(.85,.002,-.003,.023,.022,'edge')
  ],10,[1,0,0],(pigment,_c,n)=>n>.22&&pigment==='shell'?'bevel':pigment);
  return fit(group,'Breakwater · tapered forearm',shadow);
}

// Existing neutral hand proxy: +Y down the phalanges; +Z dorsal.
export function mountBreakwaterHand(group,side,{grip=false,shadow=true}={}){
  const {loft,fit}=sculpt(),s=handed(side);
  const r=(x,y,z,w,d,c)=>[x*s,y,z,w,d,c];
  // One continuous bellow-to-palm loft: two shallow compression folds.
  // First person inclines the hidden top rings into its existing sleeve axis
  // instead of colliding end-caps from two sharply angled sleeves.
  const inlet=grip?-.027:0, groove=grip?-.014:0;
  loft([
    r(0,-.028,inlet,.020,.019,'rubber'),
    r(0,-.022,inlet*.77,.0235,.022,'rubberLit'),
    r(0,-.016,groove,.0215,.0205,'rubber'),
    r(0,-.010,groove*.60,.0245,.022,'rubberLit'),
    r(0,-.004,groove*.25,.0217,.0204,'rubber'),
    r(0,.003,0,.024,.021,'rubberLit'),
    r(-.001,.014,0,.030,.024,'palm'),
    r(-.002,.031,.001,.039,.0245,'palm'),
    r(-.003,.043,.002,.039,.021,'palm'),
    r(-.004,.050,0,.034,.017,'palm')
  ],12);
  // One raised, genuinely rounded dorsal accent with a dark reveal.
  loft([
    r(.003,-.003,.016,.014,.005,'edge'),
    r(.004,.006,.022,.021,.006,'ceramicEdge'),
    r(.003,.015,.026,.027,.006,'ceramic'),
    r(.001,.026,.026,.027,.006,'ceramic'),
    r(-.002,.035,.023,.024,.004,'ceramicEdge'),
    r(-.004,.040,.021,.014,.003,'edge')
  ],10,[1,0,0],(pigment,_c,n)=>n>.3&&pigment==='ceramic'?'ceramicEdge':pigment);
  // Index, middle, ring, little: different attachment, length, slenderness,
  // spacing and bend. The seam is one continuous recessed central knuckle.
  const digits=[
    [.0265,.043,.001,.0100,.0100,.066,.092,.031,.034],
    [.0070,.047,.003,.0101,.0102,.070,.106,.005,.005],
    [-.0132,.046,.001,.0092,.0098,.067,.100,-.014,-.015],
    [-.0311,.042,-.001,.0081,.0086,.059,.084,-.033,-.036]
  ];
  for(const [base,y,z,w,d,knuckle,tip,end1,end2] of digits){
    const curl=grip?1.38:1.0, shorten=grip?.92:1;
    loft([
      r(base,y,z,w*.93,d*.91,'palm'),
      r(base*.65+end1*.35, y+(knuckle-y)*.47,z-.002,w,d,'finger'),
      r(end1,knuckle,z-.009*curl,w*.93,d*.92,'finger'),
      r(end1,knuckle+.003,z-.012*curl,w*.865,d*.84,'seam'),
      r(end1+(end2-end1)*.27,knuckle+.008,z-.017*curl,w*.90,d*.86,'finger'),
      r(end2,knuckle+(tip-knuckle)*.76*shorten,z-.025*curl,w*.735,d*.71,'tip'),
      r(end2+(end2-base)*.08,knuckle+(tip-knuckle)*shorten+.001,z-.032*curl,w*.33,d*.30,'tip')
    ],8,[1,0,0],(c,_x,z)=>c==='finger'&&z<-.63?'fingerFlat':c,true);
  }
  // Thumb sprouts from the palm side, with visible web, then opposes fingers.
  const curl=grip?1.34:1.0;
  loft([
    r(.021,.010,-.006,.0165,.014,'palm'),
    r(.035,.019,-.009,.013,.013,'palm'),
    r(.045,.028,-.012*curl,.0105,.010,'finger'),
    r(.048,.033,-.015*curl,.0095,.0085,'seam'),
    r(.046,.040,-.021*curl,.0098,.0091,'finger'),
    r(.041,.047,-.026*curl,.0080,.0078,'tip'),
    r(.036,.052,-.030*curl,.0055,.0056,'tip'),
    r(.035,.054,-.031*curl,.0028,.003,'tip')
  ],8,[0,0,1]);
  return fit(group,'Breakwater · articulated hand',shadow);
}

// Public entry used by existing first-person mounts. The return group's local
// origin/orientation stays identity; only new art meshes receive offsets.
export function buildBreakwaterViewHand(support=false){
  const group=new T.Group();
  group.name='Breakwater · View sleeve';
  const s=support?1:-1;
  const palm=mountBreakwaterHand(group,s,{grip:true,shadow:false});
  palm.position.set(0,.004,.042);
  palm.rotation.x=-Math.PI/2;
  palm.scale.set(1.23,1.23,1.24);
  const elbow=new T.Vector3(0,-.216,.188),wrist=new T.Vector3(0,.004,.042);
  const y=new T.Vector3().subVectors(wrist,elbow).normalize();
  const z=new T.Vector3(0,-1,0).addScaledVector(y,y.y).normalize();
  const fore=mountBreakwaterForearm(group,elbow.distanceTo(wrist),s,false);
  fore.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y,z),y,z));
  fore.position.copy(elbow);
  fore.scale.set(1.18,1,1.22);
  group.setDetail=()=>{}; // Same geometry from both cinematic and low settings.
  return group;
}
