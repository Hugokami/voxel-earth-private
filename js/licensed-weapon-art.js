import * as THREE from 'three';
import {buildDetailedWeaponMesh} from './gunplay-models.js';
import {LICENSED_VISUAL_DATA} from './licensed-weapon-visual-data.js';

const DISPLAY_FINISH=Object.freeze({
  // Preserve the original material roles and triangles. These are alternate
  // looks for the two fictional exterior shells, not recreated hardware.
  m416:Object.freeze({0xa0b5c5:0xc4d9de,0x192838:0x172d37,0x42576d:0x577980,0x38bcca:0x47e3d0}),
  vector:Object.freeze({0xa0b5c5:0xdcccb4,0x192838:0x262634,0x42576d:0x716276,0xf18845:0xffa56f})
});

const geometryCache=new Map();
let finish;
function baselineAttachments(attachments){
  const current=Object.entries(attachments??{}).filter(([,value])=>Boolean(value));
  return current.length===0||(current.length===2&&attachments.scope==='red_dot'&&attachments.grip==='vert_grip');
}
function unpack(data,finishPalette){
  const blob=atob(data.packed),bytes=Uint8Array.from(blob,c=>c.charCodeAt(0));
  const {vertexCount,indexCount}=data;
  if(vertexCount>4096||indexCount>9300||indexCount%3||bytes.length!==10*vertexCount+2*indexCount)
    throw Error('Invalid licensed exterior geometry layout');
  const view=new DataView(bytes.buffer),position=new Float32Array(vertexCount*3),normal=new Int8Array(vertexCount*3);
  const color=new Uint8Array(vertexCount*3),indices=new Uint16Array(indexCount);
  const palette=data.palette.map(hex=>new THREE.Color(finishPalette?.[hex]??hex).toArray().map(n=>Math.round(n*255)));
  for(let axis=0;axis<3;axis++){
    let previous=0;
    for(let i=0;i<vertexCount;i++){
      previous+=view.getInt16((axis*vertexCount+i)*2,true);
      if(previous< -16384||previous>16384)throw Error('Invalid licensed exterior position');
      position[i*3+axis]=previous/16384;
      normal[i*3+axis]=view.getInt8((6+axis)*vertexCount+i);
    }
  }
  for(let i=0;i<vertexCount;i++){
    const paint=palette[view.getUint8(9*vertexCount+i)];
    if(!paint)throw Error('Invalid licensed exterior material index');
    color.set(paint,i*3);
  }
  let n=0;
  for(let i=0;i<indexCount;i++){
    n+=view.getInt16(vertexCount*10+i*2,true);
    if(n<0||n>=vertexCount)throw Error('Invalid licensed exterior vertex index');
    indices[i]=n;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(position,3));
  geometry.setAttribute('normal',new THREE.BufferAttribute(normal,3,true));
  geometry.setAttribute('color',new THREE.BufferAttribute(color,3,true));
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

// Only Creative's player and the Armory opt into these adapted CC0 exteriors.
// Other modes, custom attachment variants and loot use the stock art.
export function buildLicensedDisplayWeapon(weaponId,attachments={}){
  const data=Object.hasOwn(LICENSED_VISUAL_DATA,weaponId)?LICENSED_VISUAL_DATA[weaponId]:null;
  if(!data||!baselineAttachments(attachments))return buildDetailedWeaponMesh(weaponId,attachments);
  if(!geometryCache.has(weaponId)){
    try{geometryCache.set(weaponId,unpack(data,DISPLAY_FINISH[weaponId]));}
    catch{geometryCache.set(weaponId,null);}
  }
  const geometry=geometryCache.get(weaponId);
  if(!geometry)return buildDetailedWeaponMesh(weaponId,attachments);
  finish??=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.17});
  const root=new THREE.Group(),shell=new THREE.Mesh(geometry,finish),muzzle=new THREE.Object3D();
  root.name='Quaternius display exterior';
  root.userData.visualWeaponId=weaponId;
  root.userData.tip=data.legacyTip.slice(); // Preserve the pre-existing fallback anchor independently of the visible shell.
  root.userData.visualMuzzle=data.visualMuzzle.slice();
  shell.name='Licensed exterior shell';
  shell.castShadow=true;
  muzzle.name='VisualMuzzle';
  muzzle.position.fromArray(data.visualMuzzle);
  root.add(shell,muzzle);
  return root;
}
