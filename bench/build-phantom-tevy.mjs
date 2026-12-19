import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import * as T from '../assets/three-r160/build/three.module.js';
import {MeshoptDecoder} from '../assets/three-r160/examples/jsm/libs/meshopt_decoder.module.js';

const upstream='https://tevy.dev/models/supercar/v2/lod1.glb';
const sha='7c43eb11cbd921c9c23b6767c0b0d94f7084dff76680479bec94c7cb0bde5dd9';
if(!process.argv[2])throw Error('Pass the pinned Tevy LOD1 GLB: '+upstream);
const source=readFileSync(process.argv[2]);
if(createHash('sha256').update(source).digest('hex')!==sha)throw Error('Phantom Tevy source hash mismatch');
registerHooks({resolve(specifier,context,next){
  if(specifier==='three')return {url:new URL('../assets/three-r160/build/three.module.js',import.meta.url).href,shortCircuit:true};
  return next(specifier,context);
}});
const {GLTFLoader}=await import('../assets/three-r160/examples/jsm/loaders/GLTFLoader.js');
const origSize=source.readUInt32LE(12),sourceDoc=JSON.parse(source.toString('utf8',20,20+origSize));
const mobileDoc=structuredClone(sourceDoc);
delete mobileDoc.images;delete mobileDoc.textures;delete mobileDoc.samplers;delete mobileDoc.animations;
const exclude=new Set(['KHR_texture_basisu','KHR_texture_transform','KHR_materials_transmission']);
for(const k of ['extensionsRequired','extensionsUsed'])mobileDoc[k]=(mobileDoc[k]??[]).filter(e=>!exclude.has(e));
function removeTextures(o){
  if(!o||typeof o!=='object')return;
  for(const key of Object.keys(o))if(key.endsWith('Texture'))delete o[key];else removeTextures(o[key]);
}
for(const m of mobileDoc.materials){
  removeTextures(m);delete m.extensions?.KHR_materials_transmission;
}
function chunk(tag,bytes,pad=0){
  const len=(bytes.length+3)&~3,result=Buffer.alloc(len+8,pad);
  result.writeUInt32LE(len,0);result.writeUInt32LE(tag,4);bytes.copy(result,8);
  return result;
}
function glb(chunks){
  const header=Buffer.alloc(12);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);
  header.writeUInt32LE(12+chunks.reduce((a,b)=>a+b.length,0),8);
  return Buffer.concat([header,...chunks]);
}
const decode=glb([chunk(0x4e4f534a,Buffer.from(JSON.stringify(mobileDoc)),32),source.subarray(20+origSize)]);
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
  decode.buffer.slice(decode.byteOffset,decode.byteOffset+decode.byteLength),'');
scene.rotation.y=Math.PI;scene.updateMatrixWorld(true);

function finish(name,rgb,metal,rough,{alpha=1,emissive,coat,doubleSided}={}){
  return {name,pbrMetallicRoughness:{baseColorFactor:[...rgb,alpha],metallicFactor:metal,roughnessFactor:rough},
    ...(alpha<1?{alphaMode:'BLEND'}:{}),...(emissive?{emissiveFactor:emissive}:{}),
    ...(doubleSided?{doubleSided:true}:{}),
    ...(coat?{extensions:{KHR_materials_clearcoat:{clearcoatFactor:coat,clearcoatRoughnessFactor:.44}}}:{})};
}
const palette={
  paint:finish('Phantom_ObsidianSatin',[.027,.052,.117],.40,.44,{coat:.40}),
  trim:finish('Phantom_CarbonAndTrim',[.015,.021,.030],.11,.57),
  underbody:finish('Phantom_WheelWellLiners',[.015,.021,.030],.11,.57,{doubleSided:true}),
  dash:finish('Phantom_MatteDash',[.019,.028,.043],.02,.81),
  seats:finish('Phantom_CockpitUpholstery',[.09,.116,.176],.04,.76),
  silver:finish('Phantom_MachinedTrim',[.28,.30,.36],.61,.39),
  caliper:finish('Phantom_VioletCalipers',[.24,.065,.48],.37,.43),
  lamp:finish('Phantom_IceLamps',[.76,.83,.99],.04,.28,{emissive:[.66,.77,.96]}),
  tail:finish('Phantom_WarmVioletTail',[.36,.026,.14],.06,.38,{emissive:[.50,.024,.17]}),
  amber:finish('Phantom_MarkerAmber',[.45,.142,.021],.05,.37,{emissive:[.42,.113,.008]}),
  canopy:finish('Phantom_SmokedGlass',[.135,.19,.30],.03,.22,{alpha:.30}),
  lens:finish('Phantom_LampLenses',[.47,.54,.65],.03,.23,{alpha:.21}),
  redLens:finish('Phantom_RedLampLens',[.46,.055,.20],.04,.24,{alpha:.25}),
  rubber:finish('Phantom_Tyres',[.021,.026,.037],.03,.79),
  rim:finish('Phantom_SatinAlloyRims',[.20,.22,.28],.57,.39),
  rotor:finish('Phantom_RotorHardware',[.32,.34,.40],.58,.45),
};
const materialKeys=Object.keys(palette);
const axleRoles={FL:'WheelFrontL',FR:'WheelFrontR',RL:'WheelRearL',RR:'WheelRearR'};
const wheels=new Map(Object.entries(axleRoles).map(([code,name])=>{
  const wheel=scene.getObjectByName('wheel_'+code);
  if(!wheel)throw Error('No source pivot: '+name);
  return [wheel,{name,center:wheel.getWorldPosition(new T.Vector3()).toArray(),parts:new Map()}];
}));
function materialKind(name,isWheel){
  if(isWheel)return name==='tire'?'rubber':name==='rim_paint'?'rim':'rotor';
  if(name==='paint')return 'paint';
  // The source underbody is double-sided: the wheel-facing liners also
  // depth-occlude the far wheel from the cabin through the real glass.
  if(name==='underbody')return 'underbody';
  if(name==='glass'||name==='glass_clear')return 'canopy';
  if(name==='lens_clear')return 'lens';
  if(name==='lens_red')return 'redLens';
  if(['leather','leather_quilted'].includes(name))return 'seats';
  if(['interior','suede','screen'].includes(name))return 'dash';
  if(['brushed_metal','exhaust','chrome','mirror_glass'].includes(name))return 'silver';
  if(name==='caliper')return 'caliper';
  if(name==='light_front'||name==='light_drl')return 'lamp';
  if(name==='light_amber')return 'amber';
  if(name==='light_rear'||name==='reflector_red')return 'tail';
  return 'trim';
}
const body=new Map(),glazing=new Map();
const vector=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix3();
const vecs=(a)=>Array.from({length:3},(_,i)=>a[i]);
let sourceTriangles=0;
scene.traverse(o=>{
  if(!o.isMesh)return;
  let wheel=null,glassParent=null;
  for(let obj=o;obj;obj=obj.parent){
    if(wheels.has(obj))wheel=wheels.get(obj);
    if(!glassParent&&/^glass(?:_door_[LR]|_deck)?$/.test(obj.name))glassParent=obj.name;
  }
  const shader=materialKind(o.material.name,!!wheel);
  const transparent=palette[shader].alphaMode==='BLEND';
  let group=wheel?.parts??body,base=wheel?.center??[0,0,0];
  const g=o.geometry,p=g.attributes.position,n=g.attributes.normal,ix=g.index;
  if(!p||!n||!ix||o.material.name===undefined)throw Error('Unexpected source mesh '+o.name);
  // One sort position per glass panel or lamp assembly; opaque trim batches
  // independently so a transparent pane never shares its render object.
  if(transparent){
    const center=new T.Box3().setFromObject(o,true).getCenter(new T.Vector3());
    const label=glassParent??(shader+'_'+(center.z>0?'rear':'front'));
    if(!glazing.has(label))glazing.set(label,{name:'PhantomGlass_'+label,center:center.toArray(),parts:new Map()});
    const pane=glazing.get(label);
    group=pane.parts;base=pane.center;
  }
  if(!group.has(shader))group.set(shader,{p:[],n:[],ix:[]});
  const batch=group.get(shader),offset=batch.p.length/3;
  matrix.getNormalMatrix(o.matrixWorld);
  for(let i=0;i<p.count;i++){
    vector.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
    batch.p.push(vector.x-base[0],vector.y-base[1],vector.z-base[2]);
    normal.fromBufferAttribute(n,i).applyNormalMatrix(matrix);
    batch.n.push(normal.x,normal.y,normal.z);
  }
  sourceTriangles+=ix.count/3;
  if(o.matrixWorld.determinant()<0){
    for(let i=0;i<ix.count;i+=3)batch.ix.push(offset+ix.getX(i),offset+ix.getX(i+2),offset+ix.getX(i+1));
  }else for(let i=0;i<ix.count;i++)batch.ix.push(offset+ix.getX(i));
});
if(sourceTriangles!==44632||wheels.size!==4)throw Error('Source geometry budget differs');

const bufferViews=[],accessors=[],parts=[],meshes=[],nodes=[{name:'Phantom',children:[]}];
let cursor=0,draws=0;
function attr(array,type,target){
  const slice=Buffer.from(array.buffer,array.byteOffset,array.byteLength),pad=(-slice.length)&3;
  const bufferView=bufferViews.push({buffer:0,byteOffset:cursor,byteLength:slice.length,target})-1;
  parts.push(slice,Buffer.alloc(pad));cursor+=slice.length+pad;
  const vertex=type==='VEC3',value={bufferView,type,componentType:vertex?5126:array instanceof Uint16Array?5123:5125,
    count:array.length/(vertex?3:1)};
  if(vertex){
    value.min=[Infinity,Infinity,Infinity];value.max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<array.length;i++){
      const k=i%3;value.min[k]=Math.min(value.min[k],array[i]);value.max[k]=Math.max(value.max[k],array[i]);
    }
  }
  return accessors.push(value)-1;
}
function normalsAttr(values){
  // Quantize only normals. Preserve source positions; 4-byte alignment
  // yields a codec-free, mobile-sized buffer with negligible direction error.
  const count=values.length/3,bytes=new Int8Array(count*4);
  for(let i=0;i<count;i++)for(let k=0;k<3;k++){
    bytes[i*4+k]=Math.round(127*Math.max(-1,Math.min(1,values[i*3+k])));
  }
  const bufferView=bufferViews.push({buffer:0,byteOffset:cursor,byteLength:bytes.byteLength,byteStride:4,target:34962})-1;
  parts.push(Buffer.from(bytes.buffer));cursor+=bytes.byteLength;
  return accessors.push({bufferView,type:'VEC3',componentType:5120,normalized:true,count})-1;
}
function pack(name,batches,center){
  const primitives=Array.from(batches,([key,b])=>{
    const Index=b.p.length/3<=65536?Uint16Array:Uint32Array;
    return {attributes:{POSITION:attr(new Float32Array(b.p),'VEC3',34962),
      NORMAL:normalsAttr(b.n)},
    indices:attr(new Index(b.ix),'SCALAR',34963),material:materialKeys.indexOf(key)};
  });
  draws+=primitives.length;
  const mesh=meshes.push({name,primitives})-1;
  nodes[0].children.push(nodes.push({name,mesh,...(center?{translation:center}:{})})-1);
}
pack('PhantomBody',body);
for(const {name,center,parts} of glazing.values())pack(name,parts,vecs(center));
for(const {name,center,parts} of wheels.values())pack(name,parts,vecs(center));
const doc={asset:{version:'2.0',generator:'Voxel Earth Tevy LOD1 adaptation',copyright:'Original Mid-Engine Supercar: Tevy, CC0 1.0'},
  extras:{source:upstream,sourcePage:'https://tevy.dev/models/supercar',sourceSHA256:sha,front:'-Z',up:'+Y',wheelRollAxis:'X'},
  scene:0,scenes:[{nodes:[0]}],nodes,meshes,materials:Object.values(palette),extensionsUsed:['KHR_materials_clearcoat','KHR_mesh_quantization'],extensionsRequired:['KHR_mesh_quantization'],
  accessors,bufferViews,buffers:[{byteLength:cursor}]};
const out=glb([chunk(0x4e4f534a,Buffer.from(JSON.stringify(doc)),32),chunk(0x004e4942,Buffer.concat(parts))]);
if(out.length>1000000||draws>35)throw Error(JSON.stringify({bytes:out.length,draws}));
writeFileSync(new URL('../assets/models/car_phantom.glb',import.meta.url),out);
console.log({bytes:out.length,draws,triangles:sourceTriangles,panes:glazing.size,sha256:createHash('sha256').update(out).digest('hex')});
