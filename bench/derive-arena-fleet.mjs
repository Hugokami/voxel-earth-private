/**
 * Arena-only LODs of the three existing garage assets. Does not write those originals.
 * Install @gltf-transform/{core,extensions,functions}@4.3.0, meshoptimizer@0.24.0,
 * and draco3dgltf@1.5.7 in an external tooling folder; set ARENA_GLTF_TOOLS to it.
 * Run from repo root: node bench/derive-arena-fleet.mjs
 */
import {readFile,mkdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {join as pathJoin,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const locate=createRequire(pathToFileURL(pathJoin(resolve(process.env.ARENA_GLTF_TOOLS||'.'),'package.json')));
const use=async spec=>import(pathToFileURL(locate.resolve(spec)));
const {NodeIO,getBounds}=await use('@gltf-transform/core');
const {ALL_EXTENSIONS}=await use('@gltf-transform/extensions');
const {dequantize,flatten,join,prune,weld,simplifyPrimitive,meshopt}=await use('@gltf-transform/functions');
const {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier}=await use('meshoptimizer');
const {default:draco}=await use('draco3dgltf');
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);

const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'draco3d.decoder':await draco.createDecoderModule(),'meshopt.decoder':MeshoptDecoder,
    'meshopt.encoder':MeshoptEncoder});
const ASSETS=['ferrari','porsche911','mclaren_p1'];
const Palette={
  paint:[0,0.43,.17], dark:[0x343d44,.80,0], tyre:[0x21272c,.90,0],
  glass:[0x3c5160,.36,.11], metal:[0x9aa3a7,.52,.18],
  lamp:[0xd0ecf0,.55,0], tail:[0xc84546,.61,0], trim:[0xa35136,.63,0],
};
const COATS={ferrari:0xb52d36,porsche911:0x9eafbd,mclaren_p1:0xdb872e};
const BUDGET={paint:8700,dark:3250,tyre:2800,glass:1750,metal:2400,lamp:540,tail:600,trim:680};
const toLinear=v=>(v/=255,v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
function factor(hex){return [(hex>>16)&255,(hex>>8)&255,hex&255].map(toLinear).concat(1);}

function category(name,node,mat){
  if(name==='ferrari'){
    if(/steering|^nuts/i.test(node))return null;
    if(mat==='Body_Color')return 'paint';
    if(mat==='Glass_Gray')return 'glass';
    if(mat==='Projector_Glass')return 'lamp';
    if(mat==='Taillight_Glass'||mat==='Turn_Signal_LED')return /brake/i.test(node)?'trim':'tail';
    if(mat==='Tires')return /tire/i.test(node)?'tyre':'dark';
    if(/^metal/i.test(mat))return 'metal';
    if(/Yellow|DodgerBlue/.test(mat))return 'trim';
    return 'dark';
  }
  if(name==='porsche911'){
    // Clearcoat shells and baked decals are overlays of preserved exterior panels.
    if(['coat','logo','license','tex_shiny'].includes(mat))return null;
    if(mat==='paint')return 'paint';
    if(mat==='rubber')return 'tyre';
    if(mat==='window')return 'glass';
    if(mat==='lights')return 'lamp';
    if(mat==='glass')return 'lamp';
    if(mat==='silver')return 'metal';
    if(mat==='Material.001')return 'trim';
    return 'dark';
  }
  if(/_INT_|IN_Cinture/.test(node)||/^INT_/.test(mat))return null;
  if(mat==='PaletteMaterial005')return 'paint';
  if(/Windows|Clear_Glass/.test(mat))return 'glass';
  if(mat==='Tyre')return 'tyre';
  if(mat==='Taillights')return 'tail';
  if(mat==='Headlights')return 'lamp';
  if(/PaletteMaterial001|Chrome|PaletteMaterial004/.test(mat))return 'metal';
  if(mat==='Brake_Caliper')return 'trim';
  return 'dark';
}

function smoothNormals(doc,prim,known,step){
  const position=prim.getAttribute('POSITION'),a=position.getArray(),ix=prim.getIndices().getArray();
  const n=new Float32Array(a.length);
  for(let face=0;face<ix.length;face+=3){
    const i=ix[face]*3,j=ix[face+1]*3,k=ix[face+2]*3;
    const bx=a[j]-a[i],by=a[j+1]-a[i+1],bz=a[j+2]-a[i+2];
    const cx=a[k]-a[i],cy=a[k+1]-a[i+1],cz=a[k+2]-a[i+2];
    const x=by*cz-bz*cy,y=bz*cx-bx*cz,z=bx*cy-by*cx;
    for(const ix of [i,j,k]){n[ix]+=x;n[ix+1]+=y;n[ix+2]+=z;}
  }
  for(let i=0;i<n.length;i+=3){
    const baked=known?.get(vertexKey(a,i,step));
    if(baked){n[i]=baked[0];n[i+1]=baked[1];n[i+2]=baked[2];}
    const len=Math.hypot(n[i],n[i+1],n[i+2]);
    if(len){n[i]/=len;n[i+1]/=len;n[i+2]/=len;}
    else n[i+1]=1;
  }
  prim.setAttribute('NORMAL',doc.createAccessor().setType('VEC3').setArray(n).setBuffer(position.getBuffer()));
}
function vertexKey(a,i,step){
  return Math.round(a[i]/step)+','+Math.round(a[i+1]/step)+','+Math.round(a[i+2]/step);
}
function rememberNormals(prim,positions,step){
  const source=prim.getAttribute('NORMAL'),normals=new Map(),p=[0,0,0];
  if(!source)return null;
  for(let i=0;i<positions.length;i+=3){
    const key=vertexKey(positions,i,step);
    source.getElement(i/3,p);
    const previous=normals.get(key);
    if(!previous)normals.set(key,[...p]);
    else if(previous[0]*p[0]+previous[1]*p[1]+previous[2]*p[2]>.64){
      for(let j=0;j<3;j++)previous[j]+=p[j];
    }
  }
  return normals;
}
function draws(doc){
  return doc.getRoot().listMeshes().flatMap(m=>m.listPrimitives())
    .map(p=>({material:p.getMaterial()?.getName(),triangles:p.getIndices().getCount()/3}));
}
const dest='assets/models/arena';
await mkdir(dest,{recursive:true});
for(const name of ASSETS){
  const source='assets/models/'+name+'.glb';
  const bytes=await readFile(source),doc=await io.readBinary(bytes),root=doc.getRoot();
  const scene=root.getDefaultScene()||root.listScenes()[0];
  const originalBounds=getBounds(scene);
  await doc.transform(dequantize());
  const materials=Object.fromEntries(Object.entries(Palette).map(([role,[hex,rough,metal]])=>[
    role,doc.createMaterial('arena-'+role).setBaseColorFactor(factor(role==='paint'?COATS[name]:hex))
      .setRoughnessFactor(rough).setMetallicFactor(metal),
  ]));
  // GLBs have no required animation for these static rivals. Rematch movement is controller-side.
  for(const anim of root.listAnimations())anim.dispose();
  for(const mesh of root.listMeshes()){
    const node=mesh.listParents().find(parent=>parent.propertyType==='Node');
    for(const prim of [...mesh.listPrimitives()]){
      const role=category(name,node?.getName()||mesh.getName(),prim.getMaterial()?.getName()||'');
      if(!role){prim.dispose();continue;}
      prim.setMaterial(materials[role]);
      for(const key of prim.listSemantics())if(key!=='POSITION'&&(name!=='ferrari'||key!=='NORMAL'))prim.setAttribute(key,null);
    }
    if(!mesh.listPrimitives().length)mesh.dispose();
  }
  for(const ext of root.listExtensionsUsed())ext.dispose();
  await doc.transform(prune(),flatten(),join());
  // Original meshes split vertices for textures and flat groups. Weld coincident
  // positions after removing those unused streams, before reducing triangles.
  const step=Math.max(...originalBounds.max.map((v,i)=>v-originalBounds.min[i]))/20000;
  const knownNormals=new Map();
  for(const mesh of root.listMeshes())for(const prim of mesh.listPrimitives()){
    const positions=prim.getAttribute('POSITION').getArray();
    if(name==='ferrari'){
      knownNormals.set(prim,rememberNormals(prim,positions,step));
      prim.setAttribute('NORMAL',null);
    }
    for(let i=0;i<positions.length;i++)positions[i]=Math.round(positions[i]/step)*step;
  }
  await doc.transform(weld({overwrite:true}));
  for(const mesh of root.listMeshes())for(const prim of mesh.listPrimitives()){
    const count=prim.getIndices().getCount()/3;
    const role=prim.getMaterial().getName().slice(6);
    const budget=name==='ferrari'&&role==='paint'?10500:BUDGET[role];
    if(count>budget){
      simplifyPrimitive(prim,{simplifier:MeshoptSimplifier,ratio:budget/count,error:.033,lockBorder:false});
    }
    smoothNormals(doc,prim,knownNormals.get(prim),step);
  }
  await doc.transform(prune());
  const final=draws(doc),triangles=final.reduce((n,o)=>n+o.triangles,0),bounds=getBounds(scene);
  if(!final.some(p=>p.material==='arena-paint')||triangles>25000||final.length>8){
    throw Error(name+' exceeds Arena target or lost paint: '+JSON.stringify(final));
  }
  root.setExtras({arenaStockSource:source,sourceSha256:createHash('sha256').update(bytes).digest('hex'),triangles,
    primitives:final.length,sourceBounds:originalBounds,derivedBounds:bounds});
  await doc.transform(meshopt({encoder:MeshoptEncoder,level:'medium'}));
  const target=dest+'/'+name+'.glb';
  await io.write(target,doc);
  console.log(name,(await stat(target)).size,triangles,JSON.stringify(final),JSON.stringify(bounds),JSON.stringify(originalBounds));
}
