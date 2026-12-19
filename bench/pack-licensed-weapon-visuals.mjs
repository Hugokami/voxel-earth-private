/* Offline packer for two CC0 Quaternius fictional game exteriors. Usage:
   node bench/pack-licensed-weapon-visuals.mjs <original GLB directory>
   See assets/models/weapon-art-provenance.md for the exact original bytes. */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

globalThis.ProgressEvent??=class ProgressEvent{constructor(_,fields){Object.assign(this,fields);}};
const directory=process.argv[2];
if(!directory)throw Error('Supply verified original GLB directory');
const models=[
  {id:'m416',file:'Rifle-A.glb',sha256:'0370edb381d2f298efbc9ac7dd4ec11d22d3b0137bb135df1b89a2a284af9125',
    gripX:.08,gripZ:.068,frontZ:-.6096,backZ:.349,muzzleY:.228,scaleY:.54,scaleX:.70,accent:0x38bcca,legacyTip:[0,.032,-.6146]},
  {id:'vector',file:'Compact.glb',sha256:'066a677cf1a4d053eefcd94830151cdbb18374a575288c5d972c098b79d7b295',
    gripX:-.11,gripZ:.068,frontZ:-.4224,backZ:.270,muzzleY:.397,scaleY:.40,scaleX:.53,accent:0xf18845,legacyTip:[0,.032,-.4274]}
];
const loader=new GLTFLoader(),paletteBase={White:0xa0b5c5,Black:0x192838,Grey:0x42576d};
// Shape only the tall upper body of the rifle: the same visual is shown in
// every view. Keep the lower hand contact zones and all fore/aft distances.
const crownPivot=.030;
function rifleCrown(z){
  const u=(z+.07)/.5,t=Math.min(1,Math.abs(u));
  return [.27-.17*t*t*(3-2*t),t<1?-.17*6*t*(1-t)*Math.sign(u)/.5:0];
}
const output={};
for(const model of models){
  const raw=readFileSync(join(directory,model.file));
  if(createHash('sha256').update(raw).digest('hex')!==model.sha256)throw Error('Unverified source: '+model.file);
  const {scene,animations}=await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
  if(animations.length)throw Error('Expected a static game exterior');
  scene.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(scene,true);
  const frontSlope=(model.gripZ-model.frontZ)/(bounds.max.x-model.gripX);
  const rearSlope=(model.backZ-model.gripZ)/(model.gripX-bounds.min.x);
  const palette=[],ordered=[],vertexByData=new Map(),indices=[];
  const position=new T.Vector3(),normal=new T.Vector3();
  scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(mesh.isSkinnedMesh||mesh.material.map||Array.isArray(mesh.material))throw Error('Expected an untextured exterior primitive');
    const color=mesh.material.name==='Main'?model.accent:paletteBase[mesh.material.name];
    if(color==null)throw Error('Unknown source material');
    let colorSlot=palette.indexOf(color);
    if(colorSlot<0){colorSlot=palette.length;palette.push(color);}
    const source=mesh.geometry;
    const normalMatrix=new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const vtx=source.getAttribute('position'),norm=source.getAttribute('normal'),ix=source.index?.array;
    for(let i=0;i<(ix?.length??vtx.count);i++){
      const offset=ix?.[i]??i;
      position.fromBufferAttribute(vtx,offset).applyMatrix4(mesh.matrixWorld);
      normal.fromBufferAttribute(norm,offset).applyNormalMatrix(normalMatrix);
      const slope=position.x>model.gripX?frontSlope:rearSlope;
      const x=position.z*model.scaleX,z=model.gripZ-(position.x-model.gripX)*slope;
      let y=(position.y-model.muzzleY)*model.scaleY+.032;
      normal.set(normal.z/model.scaleX,normal.y/model.scaleY,-normal.x/slope);
      if(model.id==='m416'&&y>crownPivot){
        const [gain,gradient]=rifleCrown(z),height=y-crownPivot;
        y=crownPivot+gain*height;
        normal.y/=gain;
        normal.z-=gradient*height*normal.y;
      }
      normal.normalize();
      const q=[x,y,z].map(n=>Math.round(n*16384)).concat(normal.toArray().map(n=>Math.round(n*127)),colorSlot);
      const key=q.join();
      let v=vertexByData.get(key);
      if(v===undefined){v=ordered.length;ordered.push(q);vertexByData.set(key,v);}
      indices.push(v);
    }
  });
  if(indices.length%3||ordered.length>4096||indices.length>9300)throw Error('Packed visual exceeds hero display budget');
  const vertices=Buffer.alloc(ordered.length*10),faces=Buffer.alloc(indices.length*2);
  // Keep Cartesian streams adjacent for HTTP compression. The offline fit is
  // unchanged: integer deltas are decoded back to the same quantized vertices.
  for(let axis=0;axis<3;axis++){
    let previous=0;
    for(let i=0;i<ordered.length;i++){
      const n=ordered[i][axis];
      vertices.writeInt16LE(n-previous,(axis*ordered.length+i)*2);
      vertices.writeInt8(ordered[i][axis+3],(6+axis)*ordered.length+i);
      previous=n;
    }
  }
  for(let i=0;i<ordered.length;i++)vertices.writeUInt8(ordered[i][6],9*ordered.length+i);
  let previousIndex=0;
  indices.forEach((n,i)=>{faces.writeInt16LE(n-previousIndex,i*2);previousIndex=n;});
  const capY=model.id==='m416'?crownPivot+(.032-crownPivot)*rifleCrown(model.frontZ)[0]:.032;
  output[model.id]={vertexCount:ordered.length,indexCount:indices.length,palette,
    legacyTip:model.legacyTip,visualMuzzle:[0,capY,model.frontZ-.003],
    packed:Buffer.concat([vertices,faces]).toString('base64')};
  console.log(model.id,{vertices:ordered.length,triangles:indices.length/3,bytes:vertices.length+faces.length});
}
writeFileSync(new URL('../js/licensed-weapon-visual-data.js',import.meta.url),
  '// CC0 Quaternius game exteriors. See assets/models/weapon-art-provenance.md.\n'+
  '// Generated by bench/pack-licensed-weapon-visuals.mjs; do not hand edit.\n'+
  'export const LICENSED_VISUAL_DATA = '+JSON.stringify(output,null,2)+';\n');