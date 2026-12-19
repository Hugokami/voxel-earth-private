import {ProfileGeometry} from './profile-geometry.js';
import * as THREE from 'three';
import { getBiome } from './world.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const regionalWildlife={
  'SNOWY TAIGA':['fox','hare','snowman','amberback'],
  DESERT:['hare','beetle','amberback'],
  'BIRCH & OAK FOREST':['fox','hare','beetle']
};
const commonWildlife=['hare','beetle','cow','chicken','amberback'];
const regionalThreats={'SNOWY TAIGA':['frostling','frostling','spider','enderman'],DESERT:['scuttler','scuttler','ridgeguard','creeper'],'BIRCH & OAK FOREST':['spider','reedstalker','reedstalker','creeper'],PLAINS:['zombie','ridgeguard','slime','reedstalker']};
const commonHostiles=['slime','zombie','skeleton','creeper','spider'];
const nightHostiles=[...commonHostiles,'enderman'];

const _mobV1 = new THREE.Vector3();
const _mobV2 = new THREE.Vector3();

const unitBox=new ProfileGeometry(1,1,1,.68);
function makeBox(w,h,d,mat,x,y,z){
  const mesh=new THREE.Mesh(unitBox,mat);
  mesh.scale.set(w,h,d);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;
  return mesh;
}
// Only five fixed face palettes. The textures are immutable and belong to the
// game, while each mob keeps a separate material for its own hit flash.
const faceTextures=new Map();
function makeMobFace(bg,eyeCol,pupilCol,mouthCol,extra=null){
  const key=[bg,eyeCol,pupilCol,mouthCol,extra].join('/');
  if(faceTextures.has(key))return faceTextures.get(key);
  const c=document.createElement('canvas');c.width=c.height=256;
  const cx=c.getContext('2d');
  cx.scale(8,8);
  const fill=cx.createRadialGradient(16,12,3,16,16,22);
  fill.addColorStop(0,bg);fill.addColorStop(1,'#25323c');
  cx.fillStyle=fill;cx.fillRect(0,0,32,32);
  function oval(x,y,w,h,c){
    cx.fillStyle=c;cx.beginPath();cx.ellipse(x,y,w,h,0,0,Math.PI*2);cx.fill();
  }
  for(const x of [10,22]){
    const sign=x<16?1:-1;
    oval(x,14,4.5,3.6,'#0a10195e');
    oval(x,14,3.6,2.35,extra==='creeper'?'#b3ffc2':eyeCol);
    oval(x,14,1.46,2.1,pupilCol||'#121825');
    oval(x-.6,13,.54,.54,'#f7ffffbf');
    cx.lineWidth=1.2;cx.strokeStyle='#142127ab';cx.lineCap='round';
    cx.beginPath();cx.moveTo(x-4*sign,10);cx.quadraticCurveTo(x,8.5,x+3*sign,11);cx.stroke();
  }
  if(extra==='creeper'){
    oval(16,22,6,4.5,'#153929');
    for(let x=13;x<=19;x+=2)oval(x,22,.52,2.6,'#7ff4aa');
  }else{
    oval(16,18,1.9,1.17,'#21170e49');
    cx.strokeStyle=mouthCol||'#613d36';cx.lineWidth=1.15;
    cx.beginPath();cx.moveTo(12,23);cx.quadraticCurveTo(16,extra==='villager'?25:21,20,23);cx.stroke();
  }
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.LinearFilter;
  faceTextures.set(key,texture);
  return texture;
}
// Keep the textured character program alive between groups. Otherwise the
// last despawn can evict the shader while driving through empty terrain.
const palettes={
  villager:['#dca984','#ffffff','#15803d',null,'villager'],
  golem:['#d6d3d1','#ef4444','#7f1d1d','#78716c'],
  zombie:['#558b2f','#14532d','#052e16','#365314'],
  skeleton:['#e5e7eb','#111827',null,'#374151'],
  creeper:['#22c55e','#111827',null,null,'creeper']
};
let faceSample;
export function prepareMobFaces(renderer,scene){
  if(!faceSample){
    faceSample=makeBox(1,1,1,new THREE.MeshStandardMaterial({map:makeMobFace(...palettes.villager)}),0,0,0);
    // compile() alone can prepare the screen variant while the game actually
    // renders into an HDR buffer. Submit one fully clipped box to that pass.
    faceSample.position.y=-10000;
    faceSample.castShadow=false;
    faceSample.frustumCulled=false;
    faceSample.onAfterRender=()=>{faceSample.visible=false;};
    scene.add(faceSample);
  }
  for(const palette of Object.values(palettes))renderer.initTexture(makeMobFace(...palette));
  faceSample.visible=true;
}
function mergeRigidParts(root){
  root.traverse(group=>{
    if(!group.isGroup)return;
    const sets=new Map();
    for(const mesh of group.children){
      if(!mesh.isMesh||mesh.geometry!==unitBox||mesh.children.length)continue;
      const key=mesh.material;
      if(!sets.has(key))sets.set(key,[]);
      sets.get(key).push(mesh);
    }
    for(const [material,meshes] of sets){
      if(meshes.length<2)continue;
      const pieces=meshes.map(mesh=>{
        mesh.updateMatrix();
        return unitBox.clone().applyMatrix4(mesh.matrix);
      });
      const part=new THREE.Mesh(mergeGeometries(pieces),material);
      part.castShadow=part.receiveShadow=true;
      for(const geo of pieces)geo.dispose();
      group.remove(...meshes);group.add(part);
    }
  });
}

const MOB_TYPES = {
  frostling:{name:'FROSTLING',hostile:true,leaper:true,hp:46,speed:4.1,radius:.44,height:1.0,dmg:10,loot:['lapis','coal']},
  scuttler:{name:'DUNE SCUTTLER',hostile:true,hp:72,speed:3.5,radius:.61,height:1.18,dmg:16,loot:['copper','slime']},
  ridgeguard:{name:'RIDGE GUARD',hostile:true,hp:125,speed:2.0,radius:.58,height:2.45,dmg:23,loot:['iron','redstone','iron']},
  reedstalker:{name:'REED STALKER',hostile:true,leaper:true,hp:52,speed:4.2,radius:.48,height:1.18,dmg:12,loot:['wood','slime']},
  amberback:{name:'AMBERBACK',hp:39,speed:3.0,radius:.46,height:1.21,loot:['wood','stick']},
  slime: {name:'AMBER SLIME',hostile:true,leaper:true,hp:38,speed:3.4,radius:.46,height:.8,dmg:7,loot:['slime']},
  snowman: {name:'SNOW WARDEN',defender:true,hp:65,speed:2.4,radius:.45,height:1.65,dmg:9,loot:['coal']},
  fox: {name:'COPPER FOX',hp:28,speed:4.7,radius:.36,height:.83,loot:['stick']},
  hare: {name:'DUNE HARE',hp:20,speed:4.1,radius:.26,height:.78,loot:['stick']},
  beetle: {name:'LANTERN BEETLE',hp:24,speed:2.1,radius:.36,height:.55,loot:['redstone']},
  villager: { name: 'VILLAGER', hostile: false, hp: 60, speed: 3.1, radius: 0.42, height: 1.9, loot: ['emerald', 'wood'] },
  golem:    { name: 'IRON GOLEM', hostile: false, defender: true, hp: 200, speed: 2.8, radius: 0.72, height: 2.7, dmg: 38, loot: ['iron', 'iron'] },
  zombie:   { name: 'ZOMBIE', hostile: true, hp: 80, speed: 3.6, radius: 0.42, height: 1.9, dmg: 14, loot: ['iron', 'coal'] },
  skeleton: { name: 'SKELETON', hostile: true, ranged: true, hp: 60, speed: 3.2, radius: 0.40, height: 1.9, dmg: 12, loot: ['coal', 'stick'] },
  creeper:  { name: 'CREEPER', hostile: true, explosive: true, hp: 60, speed: 3.3, radius: 0.42, height: 1.7, dmg: 45, loot: ['gunpowder', 'gunpowder'] },
  spider:   { name: 'SPIDER', hostile: true, leaper: true, hp: 55, speed: 5.0, radius: 0.65, height: 0.9, dmg: 11, loot: ['redstone', 'gunpowder'] },
  enderman: { name: 'ENDERMAN', hostile: true, hp: 110, speed: 4.8, radius: 0.44, height: 2.8, dmg: 22, loot: ['diamond', 'emerald'] },
  cow:      { name: 'COW', hostile: false, hp: 35, speed: 2.3, radius: 0.55, height: 1.3, loot: ['wood'] },
  chicken:  { name: 'CHICKEN', hostile: false, hp: 20, speed: 2.9, radius: 0.35, height: 0.8, loot: ['stick'] }
};

function makeHealthSprite() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 10;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.15, 0.18, 1);
  sp.visible = false;
  return { sp, c, ctx, tex };
}

function buildMobRig(type) {
  const root = new THREE.Group();
  const mats = [];
  const mkMat = (color, map = null, rough = 0.85) => {
    const m = new THREE.MeshStandardMaterial({ color, map, roughness: rough });
    mats.push(m); return m;
  };
  let armL = null, armR = null, legL = null, legR = null, head = null;
  const legs=[];
  let tail=null;

  if(['slime','snowman','fox','hare','beetle','frostling','scuttler','reedstalker','amberback'].includes(type)){
    const hues={slime:0xe6a341,snowman:0xe4f3f3,fox:0xcc693c,hare:0xb5a38a,beetle:0x237b78,
      frostling:0x75c6e2,scuttler:0xaa603b,reedstalker:0x587c4b,amberback:0xb18148};
    const coat=mkMat(hues[type],null,.71),dark=mkMat(0x2b3a42),light=mkMat(0xd6e6df);
    const edge=mkMat(type==='frostling'?0x9aebff:type==='reedstalker'?0x9ed48a:0xf3c47d,null,.57);
    const body=new THREE.Group();root.add(body);
    const part=(w,h,d,x,y,z,mat=coat,parent=body)=>{
      const mesh=makeBox(w,h,d,mat,x,y,z);parent.add(mesh);return mesh;
    };
    let eyeY,eyeZ;
    if(type==='slime'){
      part(.87,.41,.77,0,.21,0);part(.65,.31,.58,0,.49,0);
      part(.48,.073,.42,0,.68,0,edge);
      part(.12,.09,.08,-.28,.31,.36,edge);part(.13,.07,.1,.29,.17,.32,edge);
      part(.23,.055,.07,0,.32,.38,dark);eyeY=.49;eyeZ=.31;
    }else if(type==='snowman'){
      part(.84,.59,.73,0,.3,0);part(.66,.55,.61,0,.79,0);
      part(.52,.44,.51,0,1.29,0);part(.58,.09,.56,0,1.54,0,dark);
      part(.43,.19,.44,0,1.66,0,dark);part(.64,.1,.62,0,1.04,0,edge);
      part(.12,.39,.09,.2,.85,.32,edge);part(.085,.082,.31,0,1.22,.32,edge);
      for(const side of [-1,1])part(.53,.074,.073,side*.49,.84,0,dark).rotation.z=side*.34;
      for(let i=0;i<3;i++)part(.067,.059,.045,0,.38+i*.19,.32,dark);
      eyeY=1.36;eyeZ=.27;
    }else if(type==='beetle'||type==='scuttler'){
      const large=type==='scuttler',s=large?1.42:1;
      part(.7*s,.34*s,.89*s,0,.33*s,-.02,coat);
      part(.54*s,.12*s,.75*s,0,.55*s,-.08,edge);
      part(.085*s,.06*s,.74*s,0,.62*s,-.08,dark);
      part(.41*s,.26*s,.36*s,0,.32*s,.50*s,dark);
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const leg=new THREE.Group();leg.position.set(side*.31*s,.29*s,(i-1)*.26*s);body.add(leg);
        part(.34*s,.071*s,.085*s,side*.15*s,-.03,0,dark,leg);
        part(.07*s,.22*s,.09*s,side*.33*s,-.11*s,0,edge,leg);
        legs.push(leg);
      }
      for(const side of [-1,1]){
        const pincer=part(.16*s,.14*s,.32*s,side*.16*s,.28*s,.75*s,edge);
        pincer.rotation.y=side*.24;
      }
      eyeY=.38*s;eyeZ=.7*s;
    }else{
      const hare=type==='hare',fox=type==='fox',frost=type==='frostling',elk=type==='amberback',stalker=type==='reedstalker';
      const width=hare?.32:elk?.63:.5,length=hare?.47:elk?.94:stalker?.98:.76;
      part(width,.4,length,0,elk?.65:.42,0);
      part(width*.75,.13,length*.87,0,elk?.44:.25,0,light);
      const y=elk?.94:frost?.72:stalker?.53:.62;
      head=new THREE.Group();head.position.set(0,y,length*.42);body.add(head);
      part(.38,.34,.35,0,0,0,coat,head);part(.27,.18,.29,0,-.08,.21,light,head);
      part(.14,.078,.08,0,-.075,.37,dark,head);
      for(const side of [-1,1]){
        const ear=part(.10,hare?.32:.17,.12,side*.13,.21,.02,edge,head);ear.rotation.z=side*.17;
        part(.078,.065,.03,side*.11,.052,.19,dark,head);
        if(frost||elk)part(.08,.22,.083,side*.185,.29,-.08,edge,head).rotation.z=side*-.4;
        for(const end of [-1,1]){
          const leg=new THREE.Group();leg.position.set(side*width*.36,elk?.49:.28,end*length*.32);body.add(leg);
          part(.13,elk?.44:.24,.146,0,elk?-.21:-.12,0,coat,leg);
          part(.149,.07,.16,0,elk?-.41:-.23,.038,dark,leg);legs.push(leg);
        }
      }
      tail=new THREE.Group();tail.position.set(0,elk?.57:.42,-length*.48);body.add(tail);
      const tailLength=fox?.53:hare?.12:.26;
      part(.18,.16,tailLength,0,0,-tailLength*.42,coat,tail);
      part(.14,.13,tailLength*.30,0,.01,-tailLength*.88,light,tail);
      if(frost){part(.1,.17,.09,0,.71,-.12,edge);part(.14,.24,.11,0,.68,-.28,edge);}
      if(stalker){
        for(const side of [-1,1]){
          part(.058,.10,.085,side*.13,-.11,.32,edge,head);
          const ridge=part(.10,.16,.46,side*.20,.66,-.14,edge);ridge.rotation.z=-side*.38;
        }
      }
      if(elk){
        for(const side of [-1,1]){
          part(.079,.20,.10,side*.23,.40,-.06,light,head).rotation.z=-side*.38;
          part(.076,.16,.087,side*.27,.48,-.12,edge,head).rotation.x=-.40;
        }
      }
    }
    if(eyeY!==undefined)for(const side of [-1,1]){
      part(.093,.073,.032,side*.107,eyeY,eyeZ,dark);
      part(.029,.025,.015,side*.105-.019,eyeY+.018,eyeZ+.019,light);
    }
  } else if (type === 'villager') {
    const robeCols = [0x7c4a2d, 0x15803d, 0x1d4ed8, 0x7e22ce, 0x9a3412];
    const robe = mkMat(robeCols[(Math.random() * robeCols.length) | 0]);
    const skin = mkMat(0xdca984);
    const face = mkMat(0xffffff, makeMobFace(...palettes.villager));
    head = new THREE.Group(); head.position.set(0, 1.46, 0);
    head.add(new THREE.Mesh(new ProfileGeometry(0.46, 0.54, 0.46,.65), [skin, skin, skin, skin, face, skin]));
    head.add(makeBox(0.14, 0.24, 0.16, skin, 0, -0.08, 0.28)); // iconic villager nose
    root.add(head);
    root.add(makeBox(0.52, 0.86, 0.34, robe, 0, 1.02, 0));
    armL = new THREE.Group(); armL.position.set(-0.34, 1.24, 0.12);
    armL.add(makeBox(0.20, 0.22, 0.42, robe, 0, 0, 0.12));
    armR = new THREE.Group(); armR.position.set(0.34, 1.24, 0.12);
    armR.add(makeBox(0.20, 0.22, 0.42, robe, 0, 0, 0.12));
    legL = new THREE.Group(); legL.position.set(-0.14, 0.60, 0); legL.add(makeBox(0.22, 0.60, 0.24, robe, 0, -0.30, 0));
    legR = new THREE.Group(); legR.position.set(0.14, 0.60, 0); legR.add(makeBox(0.22, 0.60, 0.24, robe, 0, -0.30, 0));
    root.add(armL, armR, legL, legR);
  } else if (type === 'golem') {
    const iron = mkMat(0xe2e8f0, null, 0.45);
    const vine = mkMat(0x4d7c0f);
    const face = mkMat(0xffffff, makeMobFace(...palettes.golem));
    head = new THREE.Group(); head.position.set(0, 2.24, 0.08);
    head.add(new THREE.Mesh(new ProfileGeometry(0.54, 0.62, 0.52,.65), [iron, iron, iron, iron, face, iron]));
    head.add(makeBox(0.14, 0.26, 0.14, iron, 0, -0.10, 0.30));
    root.add(head);
    root.add(makeBox(1.06, 0.92, 0.56, iron, 0, 1.66, 0), makeBox(0.68, 0.36, 0.42, vine, 0, 1.04, 0));
    armL = new THREE.Group(); armL.position.set(-0.70, 2.02, 0); armL.add(makeBox(0.28, 1.48, 0.32, iron, 0, -0.72, 0));
    armR = new THREE.Group(); armR.position.set(0.70, 2.02, 0); armR.add(makeBox(0.28, 1.48, 0.32, iron, 0, -0.72, 0));
    legL = new THREE.Group(); legL.position.set(-0.26, 0.88, 0); legL.add(makeBox(0.32, 0.88, 0.34, iron, 0, -0.44, 0));
    legR = new THREE.Group(); legR.position.set(0.26, 0.88, 0); legR.add(makeBox(0.32, 0.88, 0.34, iron, 0, -0.44, 0));
    root.add(armL, armR, legL, legR);
  } else if (type === 'zombie') {
    const skin = mkMat(0x558b2f);
    const shirt = mkMat(0x0e7490);
    const pants = mkMat(0x312e81);
    const face = mkMat(0xffffff, makeMobFace(...palettes.zombie));
    head = new THREE.Group(); head.position.set(0, 1.56, 0);
    head.add(new THREE.Mesh(new ProfileGeometry(0.46, 0.46, 0.46,.65), [skin, skin, skin, skin, face, skin]));
    root.add(head, makeBox(0.48, 0.68, 0.26, shirt, 0, 1.08, 0));
    armL = new THREE.Group(); armL.position.set(-0.34, 1.38, 0); armL.add(makeBox(0.20, 0.66, 0.20, skin, 0, -0.28, 0)); armL.rotation.x = -1.42;
    armR = new THREE.Group(); armR.position.set(0.34, 1.38, 0); armR.add(makeBox(0.20, 0.66, 0.20, skin, 0, -0.28, 0)); armR.rotation.x = -1.42;
    legL = new THREE.Group(); legL.position.set(-0.13, 0.74, 0); legL.add(makeBox(0.22, 0.74, 0.22, pants, 0, -0.37, 0));
    legR = new THREE.Group(); legR.position.set(0.13, 0.74, 0); legR.add(makeBox(0.22, 0.74, 0.22, pants, 0, -0.37, 0));
    root.add(armL, armR, legL, legR);
  } else if (type === 'skeleton') {
    const bone = mkMat(0xe5e7eb);
    const bow = mkMat(0x78350f);
    const face = mkMat(0xffffff, makeMobFace(...palettes.skeleton));
    head = new THREE.Group(); head.position.set(0, 1.56, 0);
    head.add(new THREE.Mesh(new ProfileGeometry(0.44, 0.44, 0.44,.65), [bone, bone, bone, bone, face, bone]));
    root.add(head, makeBox(0.42, 0.68, 0.20, bone, 0, 1.08, 0));
    armL = new THREE.Group(); armL.position.set(-0.28, 1.38, 0); armL.add(makeBox(0.11, 0.64, 0.11, bone, 0, -0.30, 0)); armL.rotation.x = -1.35;
    armR = new THREE.Group(); armR.position.set(0.28, 1.38, 0); armR.add(makeBox(0.11, 0.64, 0.11, bone, 0, -0.30, 0), makeBox(0.06, 0.56, 0.18, bow, 0, -0.42, 0.22)); armR.rotation.x = -1.35;
    legL = new THREE.Group(); legL.position.set(-0.12, 0.74, 0); legL.add(makeBox(0.12, 0.74, 0.12, bone, 0, -0.37, 0));
    legR = new THREE.Group(); legR.position.set(0.12, 0.74, 0); legR.add(makeBox(0.12, 0.74, 0.12, bone, 0, -0.37, 0));
    root.add(armL, armR, legL, legR);
  } else if (type === 'creeper') {
    const green = mkMat(0x22c55e);
    const face = mkMat(0xffffff, makeMobFace(...palettes.creeper));
    head = new THREE.Group(); head.position.set(0, 1.38, 0);
    head.add(new THREE.Mesh(new ProfileGeometry(0.48, 0.48, 0.48,.65), [green, green, green, green, face, green]));
    root.add(head, makeBox(0.44, 0.74, 0.28, green, 0, 0.80, 0));
    legL = new THREE.Group(); legL.position.set(-0.14, 0.44, 0.14); legL.add(makeBox(0.20, 0.44, 0.20, green, 0, -0.22, 0));
    legR = new THREE.Group(); legR.position.set(0.14, 0.44, -0.14); legR.add(makeBox(0.20, 0.44, 0.20, green, 0, -0.22, 0));
    root.add(legL, legR, makeBox(0.20, 0.44, 0.20, green, 0.14, 0.22, 0.14), makeBox(0.20, 0.44, 0.20, green, -0.14, 0.22, -0.14));
  } else if (type === 'enderman') {
    const blk = mkMat(0x09090b);
    const eye = mkMat(0xd946ef);
    head = new THREE.Group(); head.position.set(0, 2.45, 0);
    head.add(makeBox(0.46, 0.46, 0.46, blk, 0, 0, 0), makeBox(0.12, 0.06, 0.04, eye, -0.11, 0, 0.24), makeBox(0.12, 0.06, 0.04, eye, 0.11, 0, 0.24));
    root.add(head, makeBox(0.44, 0.72, 0.22, blk, 0, 1.88, 0));
    armL = new THREE.Group(); armL.position.set(-0.30, 2.20, 0); armL.add(makeBox(0.11, 1.25, 0.11, blk, 0, -0.60, 0));
    armR = new THREE.Group(); armR.position.set(0.30, 2.20, 0); armR.add(makeBox(0.11, 1.25, 0.11, blk, 0, -0.60, 0));
    legL = new THREE.Group(); legL.position.set(-0.12, 1.52, 0); legL.add(makeBox(0.12, 1.52, 0.12, blk, 0, -0.76, 0));
    legR = new THREE.Group(); legR.position.set(0.12, 1.52, 0); legR.add(makeBox(0.12, 1.52, 0.12, blk, 0, -0.76, 0));
    root.add(armL, armR, legL, legR);
  } else if (type === 'cow') {
    const hide = mkMat(0x4b3621), spot = mkMat(0xe5e7eb), horn = mkMat(0xd6d3d1);
    head = new THREE.Group(); head.position.set(0, 0.96, 0.62);
    head.add(makeBox(0.44, 0.42, 0.40, hide, 0, 0, 0), makeBox(0.10, 0.16, 0.08, horn, -0.22, 0.18, 0), makeBox(0.10, 0.16, 0.08, horn, 0.22, 0.18, 0));
    root.add(head, makeBox(0.68, 0.64, 1.05, hide, 0, 0.76, 0), makeBox(0.32, 0.30, 0.40, spot, 0.20, 0.84, -0.15));
    legL = new THREE.Group(); legL.position.set(-0.20, 0.44, 0.34); legL.add(makeBox(0.18, 0.44, 0.18, hide, 0, -0.22, 0));
    legR = new THREE.Group(); legR.position.set(0.20, 0.44, 0.34); legR.add(makeBox(0.18, 0.44, 0.18, hide, 0, -0.22, 0));
    root.add(legL, legR, makeBox(0.18, 0.44, 0.18, hide, -0.20, 0.22, -0.36), makeBox(0.18, 0.44, 0.18, hide, 0.20, 0.22, -0.36));
  } else if (type === 'chicken') {
    const wht = mkMat(0xf8fafc), beak = mkMat(0xf59e0b), comb = mkMat(0xef4444);
    head = new THREE.Group(); head.position.set(0, 0.62, 0.22);
    head.add(makeBox(0.22, 0.24, 0.22, wht, 0, 0, 0), makeBox(0.12, 0.08, 0.12, beak, 0, -0.02, 0.14), makeBox(0.06, 0.06, 0.08, comb, 0, -0.10, 0.10));
    root.add(head, makeBox(0.34, 0.32, 0.44, wht, 0, 0.40, 0));
    legL = new THREE.Group(); legL.position.set(-0.08, 0.24, 0); legL.add(makeBox(0.06, 0.24, 0.06, beak, 0, -0.12, 0));
    legR = new THREE.Group(); legR.position.set(0.08, 0.24, 0); legR.add(makeBox(0.06, 0.24, 0.06, beak, 0, -0.12, 0));
    root.add(legL, legR);
  } else if(type==='spider'){
    const blk = mkMat(0x18181b);
    const eye = mkMat(0xef4444);
    root.add(makeBox(0.62, 0.36, 0.72, blk, 0, 0.42, -0.32), makeBox(0.46, 0.32, 0.42, blk, 0, 0.40, 0.26));
    root.add(makeBox(0.10, 0.08, 0.06, eye, -0.12, 0.44, 0.47), makeBox(0.10, 0.08, 0.06, eye, 0.12, 0.44, 0.47));
    legL = new THREE.Group(); legL.position.set(-0.34, 0.36, 0);
    legR = new THREE.Group(); legR.position.set(0.34, 0.36, 0);
    for (let k = -1.5; k <= 1.5; k += 1) {
      legL.add(makeBox(0.55, 0.09, 0.09, blk, -0.24, -0.12, k * 0.22));
      legR.add(makeBox(0.55, 0.09, 0.09, blk, 0.24, -0.12, k * 0.22));
    }
    root.add(legL, legR);
  }else if(type==='ridgeguard'){
    const plate=mkMat(0x767c92,null,.64),dark=mkMat(0x313b49),copper=mkMat(0xc07c57),core=mkMat(0x85d7cb,null,.54);
    head=new THREE.Group();head.position.set(0,2.02,0);root.add(head);
    head.add(makeBox(.56,.49,.51,plate,0,0,0),makeBox(.62,.15,.57,dark,0,.21,.02),
      makeBox(.43,.071,.06,core,0,.022,.276));
    root.add(makeBox(.89,.74,.57,dark,0,1.28,0),makeBox(.99,.41,.65,plate,0,1.51,.02),
      makeBox(.24,.18,.07,core,0,1.53,.388),makeBox(.62,.11,.62,copper,0,1.02,0));
    for(const side of [-1,1]){
      const arm=new THREE.Group(),leg=new THREE.Group();
      arm.position.set(side*.6,1.62,0);leg.position.set(side*.25,.83,0);
      arm.add(makeBox(.42,.26,.62,plate,0,0,0),makeBox(.29,.55,.34,dark,0,-.37,0),
        makeBox(.39,.31,.44,copper,0,-.63,.04));
      leg.add(makeBox(.3,.57,.36,plate,0,-.29,0),makeBox(.37,.22,.48,dark,0,-.73,.09));
      root.add(arm,leg);
      if(side<0){armL=arm;legL=leg;}else{armR=arm;legR=leg;}
    }
  }
  const coatDetails={
    zombie:[0x154347,0xb49a63,1.12,.15],skeleton:[0x92968c,0xca9061,1.15,.12],
    villager:[0x332c37,0xc79e6b,1.03,.18],golem:[0x58777d,0x7db685,1.64,.3],
    creeper:[0x206a46,0x6cba68,.82,.16],enderman:[0x302741,0x9863b2,1.87,.12]
  };
  const detail=coatDetails[type];
  if(detail){
    const [shadow,trim,y,z]=detail,cool=mkMat(shadow),accent=mkMat(trim);
    root.add(makeBox(.33,.18,.053,cool,0,y-.15,z),makeBox(.091,.076,.048,accent,.12,y-.15,z+.03));
    for(const side of [-1,1]){
      const shoulder=side<0?armL:armR;
      if(shoulder)shoulder.add(makeBox(.20,.11,.24,accent,0,-.12,0),makeBox(.16,.13,.23,cool,0,-.47,0));
      if(head)head.add(makeBox(.09,.12,.14,cool,side*.20,.085,.02));
    }
  }
  const visual=new THREE.Group();
  for(const node of root.children.slice())visual.add(node);
  root.add(visual);
  mergeRigidParts(visual);
  const bases=[armL?.rotation.x??0,armR?.rotation.x??0];
  const hpBar = makeHealthSprite();
  hpBar.sp.position.y = (MOB_TYPES[type]?.height || 1.9) + 0.38;
  root.add(hpBar.sp);
  const pose=[];
  root.traverse(node=>{
    if(node.isGroup)pose.push([node,node.position.clone(),node.quaternion.clone(),node.scale.clone()]);
  });
  return {root,visual,mats,armL,armR,legL,legR,head,hpBar,legs,tail,bases,pose};
}

function disposeRig(rig){
  rig.root.traverse(o=>{if(o.isMesh&&o.geometry!==unitBox)o.geometry.dispose();});
  for(const material of rig.mats)material.dispose();
  rig.hpBar.tex.dispose();
  rig.hpBar.sp.material.dispose();
}

const mobDamageSources=new Set(['SUNLIGHT','HOSTILE PROJECTILE',...Object.values(MOB_TYPES).map(spec=>spec.name)]);
function swingClock(m,dt,move,pDistSq,t){
  const speed=Math.min(1,move/Math.max(1,m.speed));
  if(pDistSq>74**2)return;
  m.gait=THREE.MathUtils.damp(m.gait||0,speed,10,dt);
  m.walkPhase+=dt*(2+move*2.55);
  const walk=Math.sin(m.walkPhase)*m.gait, bob=Math.abs(walk), idle=Math.sin(t*3+m.pos.x*.3);
  m.strikeAnim=Math.max(0,(m.strikeAnim||0)-dt);
  const strike=Math.sin(Math.PI*m.strikeAnim/.34);
  const recoil=m.hitFlash>0?Math.sin(m.hitFlash/.16*Math.PI)*.17:0;
  m.visual.position.y=bob*.08+idle*(1-m.gait)*.018;
  m.visual.rotation.x=(m.windup?-.16:0)+strike*.18-recoil;
  m.visual.rotation.z=walk*.07+recoil*.75;
  if(m.head){
    m.head.rotation.y=idle*.12*(1-m.gait);
    m.head.rotation.x=(m.windup?-.20:0)+strike*.10;
  }
  if(m.legL)m.legL.rotation.x=walk*.73;
  if(m.legR)m.legR.rotation.x=-walk*.73;
  m.legs.forEach((leg,i)=>{
    leg.rotation.x=Math.sin(m.walkPhase+i*Math.PI*.72)*m.gait*.62;
    leg.rotation.z=Math.cos(m.walkPhase+i*Math.PI*.72)*m.gait*.2;
  });
  if(m.armL)m.armL.rotation.x=m.bases[0]-walk*.52+(m.windup?-.59:0)-strike*.9;
  if(m.armR)m.armR.rotation.x=m.bases[1]+walk*.52+(m.windup?-.56:0)-strike*.83;
  if(m.tail)m.tail.rotation.y=idle*.23+walk*.38;
  if(m.type==='slime'){
    const stretch=Math.max(-.15,Math.min(.16,m.vy*.048));
    m.visual.scale.set(1-stretch*.5,1+stretch+idle*.034,1-stretch*.5);
  }
}

export class MobSystem {
  constructor(ctx) {
    this.ctx = ctx; // { scene, audio, isMobile, getFloorUnder, boxCollidesWorld, spawnParticle, onPlayerHit, onMobKilled, explodeAt, onTargetBlockHit, getPlayerPos, getNightFactor, isSolid }
    this.mobs = [];
    this.projectiles = [];
    this.kills = 0;
    this.spawnTimer = 2.5;
    this.spareRigs=new Map();
    this.maxMobs = Math.round((ctx.isMobile ? 10 : 16)*(ctx.density??100)/100);
    this._arrowGeo = new ProfileGeometry(0.08, 0.08, 0.75);
    this._arrowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    this._snowGeo = new THREE.IcosahedronGeometry(.16);
    this._snowMat = new THREE.MeshBasicMaterial({color:0xb6edff});
    this._fireGeo = new THREE.IcosahedronGeometry(.17,1);
    this._fireMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  }

  spawnMob(type, x, z, yOverride = null) {
    if (!MOB_TYPES[type] || this.mobs.length >= this.maxMobs) return null;
    const spec = MOB_TYPES[type];
    if(spec.hostile&&this.ctx.peaceful?.())return null;
    let rig = this.spareRigs.get(type);
    if(rig){
      this.spareRigs.delete(type);
      for(const [node,position,rotation,scale] of rig.pose){
        node.position.copy(position);node.quaternion.copy(rotation);node.scale.copy(scale);
      }
      for(const material of rig.mats){
        material.emissive.setHex(0);material.emissiveIntensity=0;
      }
      rig.hpBar.sp.visible=false;
    }else rig=buildMobRig(type);
    const fy = yOverride !== null ? yOverride : this.ctx.getFloorUnder(x, z, 36);
    rig.root.position.set(x, Math.max(17, fy + 0.02), z);
    this.ctx.scene.add(rig.root);
    const mob = {
      type, name: spec.name, hostile: Boolean(spec.hostile), defender: Boolean(spec.defender),
      ranged: Boolean(spec.ranged), explosive: Boolean(spec.explosive), leaper: Boolean(spec.leaper),
      hp: spec.hp, maxHp: spec.hp, speed: spec.speed, dmg: spec.dmg || 0,
      radius: spec.radius, height: spec.height, loot: spec.loot || [],
      pos: rig.root.position, vx: 0, vy: 0, vz: 0, yaw: Math.random() * Math.PI * 2,
      walkPhase: Math.random() * 6.28, atkCd: 0.6, aiTimer: 0, fuse: 0, hitFlash: 0, alive: true,
      rig,...rig
    };
    this.mobs.push(mob);
    return mob;
  }

  spawnAround(type, count, minR = 14, maxR = 34) {
    const p = this.ctx.getPlayerPos();
    let spawned = 0;
    for (let i = 0; i < count && this.mobs.length < this.maxMobs; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = minR + Math.random() * (maxR - minR);
      const sx = p.x + Math.cos(ang) * r, sz = p.z + Math.sin(ang) * r;
      const fy = this.ctx.getFloorUnder(sx, sz, 36);
      if (fy < 17) continue;
      if (this.spawnMob(type, sx, sz, fy)) spawned++;
    }
    return spawned;
  }

  spawnWave() {
    this.spawnAround('zombie', 3, 20, 36);
    this.spawnAround('skeleton', 2, 22, 38);
    this.spawnAround('creeper', 1, 22, 36);
    this.spawnAround('spider', 1, 20, 34);
  }

  spawnVillagers() {
    this.spawnAround('villager', 5, 10, 26);
    this.spawnAround('golem', 1, 12, 22);
  }

  despawn(m){
    if(m.disposed)return;
    m.disposed=true;m.alive=false;m.root.removeFromParent();
    // Hold one rig per species. Reuse presentation only, never AI or loot state.
    if(this.spareRigs.has(m.type)){disposeRig(m.rig);return;}
    m.pos=m.pos.clone();
    this.spareRigs.set(m.type,m.rig);
  }
  clearAll() {
    for (const m of this.mobs) this.despawn(m);
    this.mobs.length = 0;
    for(const rig of this.spareRigs.values())disposeRig(rig);
    this.spareRigs.clear();
    for (const pr of this.projectiles) this.ctx.scene.remove(pr.mesh);
    this.projectiles.length = 0;
  }

  fireProjectile(origin, dir, speed = 26, kind = 'arrow', fromHostile = true) {
    if (this.projectiles.length >= 24) return;
    const mesh = kind === 'snowball' ? new THREE.Mesh(this._snowGeo,this._snowMat) : new THREE.Mesh(kind === 'fireball' ? this._fireGeo : this._arrowGeo, kind === 'fireball' ? this._fireMat : this._arrowMat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.ctx.scene.add(mesh);
    this.projectiles.push({ mesh, pos: origin.clone(), vel: dir.clone().normalize().multiplyScalar(speed), kind, fromHostile, life: 3.5 });
  }

  updateHpBar(mob) {
    const { sp, ctx, tex } = mob.hpBar;
    sp.visible = mob.hp < mob.maxHp && mob.alive;
    if (!sp.visible) return;
    const ratio = Math.max(0, mob.hp / mob.maxHp);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 64, 10);
    ctx.fillStyle = mob.hostile ? '#ef4444' : '#22c55e';
    ctx.fillRect(2, 2, Math.round(60 * ratio), 6);
    tex.needsUpdate = true;
  }

  damageMob(mob, amount, kx = 0, ky = 2.5, kz = 0, sourceLabel = '') {
    if (!mob || !mob.alive) return;
    if(mob.type==='scuttler'&&!mob.windup&&mob.vy<=.1)amount*=.68;
    mob.hp -= amount;
    mob.hitFlash = 0.16;
    mob.vx += kx; mob.vy = Math.max(mob.vy, ky); mob.vz += kz;
    for (const mat of mob.mats) { mat.emissive.setHex(0xdc2626); mat.emissiveIntensity = 0.9; }
    const isPlayerHit=!mobDamageSources.has(sourceLabel);
    if (isPlayerHit) this.ctx.audio.playMobSfx('hit');
    this.updateHpBar(mob);
    if (mob.hp <= 0) {
      mob.alive=false;mob.defeated=true;mob.deathAge=0;mob.hpBar.sp.visible=false;
      for (let i = 0; i < 10; i++) {
        this.ctx.spawnParticle(mob.pos.x, mob.pos.y + 0.9, mob.pos.z, (Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.55, 0.45);
      }
      if (mob.hostile && isPlayerHit) this.kills++;
      this.ctx.onMobKilled(mob, this.kills, sourceLabel, isPlayerHit);
    }
  }

  update(dt, t) {
    const p = this.ctx.getPlayerPos();
    const nightF = this.ctx.getNightFactor();
    const survival=this.ctx.getGameMode?.()==='survival';

    // Dynamic ambient spawning around player (fewer, further away)
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 9.0;
      let villCount = 0, golemCount = 0, hostCount = 0, wildlifeCount = 0;
      for (let i = 0; i < this.mobs.length; i++) {
        const m = this.mobs[i];
        if(!m.alive)continue;
        if (m.type === 'villager') villCount++;
        else if (m.type === 'golem') golemCount++;
        else if (m.hostile) hostCount++;
        else wildlifeCount++;
      }
      const targetHostiles = Math.min(this.maxMobs - 6, nightF > 0.35 ? 6 : 2);
      const biome=(this.ctx.getBiome??getBiome)(p.x,p.z), room=()=>this.mobs.length<this.maxMobs-(survival?2:0);
      if(villCount<(survival?1:4)&&room()&&(!survival||biome.includes('CITY')))this.spawnAround('villager',1,16,34);
      if(golemCount<1&&room()&&!survival)this.spawnAround('golem',1,16,30);
      if(wildlifeCount<2&&room()){
        const species=regionalWildlife[biome]??commonWildlife;
        this.spawnAround(species[Math.floor(Math.random()*species.length)],1,12,28);
      }
      if(hostCount<targetHostiles&&room()&&!this.ctx.sheltered?.()){
        const types=survival&&Math.random()<.66?(regionalThreats[biome]??regionalThreats.PLAINS):nightF>.55?nightHostiles:commonHostiles;
        this.spawnAround(types[Math.floor(Math.random()*types.length)],1,24,47);
      }
    }

    // Update projectiles (arrows & dispenser fireballs)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.kind === 'arrow') pr.vel.y -= 9.5 * dt;
      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);
      let dead = pr.life <= 0;
      if (!dead && this.ctx.isSolid(pr.pos.x, pr.pos.y, pr.pos.z)) {
        dead = true;
        const bx = Math.floor(pr.pos.x), by = Math.floor(pr.pos.y), bz = Math.floor(pr.pos.z);
        this.ctx.onTargetBlockHit(bx, by, bz);
        if (pr.kind === 'fireball') this.ctx.explodeAt(bx, by, bz, 2.8, 70);
      }
      if (!dead && pr.fromHostile) {
        const isCreative = this.ctx.getGameMode?.() === 'creative';
        const dx = p.x - pr.pos.x, dy = (p.y + 1.0) - pr.pos.y, dz = p.z - pr.pos.z;
        if (!isCreative && dx * dx + dy * dy + dz * dz < 1.1) {
          dead = true;
          this.ctx.onPlayerHit(pr.vel.x * 0.25, pr.vel.z * 0.25, 'SKELETON ARROW');
        }
      }
      if (!dead) {
        for (let m = 0; m < this.mobs.length; m++) {
          const mob = this.mobs[m];
          if (!mob.alive) continue;
          if (pr.fromHostile && mob.hostile || pr.kind === 'snowball' && !mob.hostile) continue;
          const dx = mob.pos.x - pr.pos.x, dy = (mob.pos.y + 0.9) - pr.pos.y, dz = mob.pos.z - pr.pos.z;
          if (dx * dx + dy * dy + dz * dz < 1.0) {
            dead = true;
            this.damageMob(mob, pr.kind === 'snowball' ? 9 : pr.kind === 'fireball' ? 65 : 22, pr.vel.x * 0.2, 2.5, pr.vel.z * 0.2, pr.fromHostile?'HOSTILE PROJECTILE':pr.kind.toUpperCase());
            break;
          }
        }
      }
      if (dead) { this.ctx.scene.remove(pr.mesh); this.projectiles.splice(i, 1); }
    }

    // Update mobs (squared distance checks, capped O(N) targets)
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if(!m.alive){
        if(m.defeated&&!m.disposed){
          m.deathAge+=dt;
          m.visual.rotation.z=Math.min(1.35,m.deathAge*4);
          m.visual.scale.setScalar(Math.max(.16,1-m.deathAge*1.45));
          if(m.deathAge<.53)continue;
        }
        this.despawn(m);this.mobs.splice(i,1);continue;
      }
      const pdx = p.x - m.pos.x, pdz = p.z - m.pos.z;
      const pDistSq = pdx * pdx + pdz * pdz;
      if (pDistSq > 96 * 96) {
        this.despawn(m);
        this.mobs.splice(i, 1);
        continue;
      }

      if (m.hitFlash > 0) {
        m.hitFlash -= dt;
        if (m.hitFlash <= 0) for (const mat of m.mats) { mat.emissive.setHex(0x000000); mat.emissiveIntensity = 0; }
      }
      if (m.atkCd > 0) m.atkCd -= dt;

      // Zombies & Skeletons burn automatically in direct sunlight (Minecraft rule)
      if (nightF < 0.25 && (m.type === 'zombie' || m.type === 'skeleton') && m.pos.y >= 17) {
        const mx = Math.floor(m.pos.x), mz = Math.floor(m.pos.z);
        const startY = Math.floor(m.pos.y + m.height + 0.5);
        let shaded = false;
        for (let sy = startY; sy < startY + 26; sy++) {
          if (this.ctx.isSolid(mx, sy, mz)) { shaded = true; break; }
        }
        if (!shaded) {
          m.burnTick = (m.burnTick || 0) + dt;
          if (Math.random() < 0.25) {
            this.ctx.spawnParticle(m.pos.x + (Math.random() - 0.5) * 0.6, m.pos.y + 0.7 + Math.random() * 1.1, m.pos.z + (Math.random() - 0.5) * 0.6, 0, 1.8, 0, 0.35, 0.35);
          }
          if (m.burnTick >= 0.65) {
            m.burnTick = 0;
            this.damageMob(m, 9, 0, 0, 0, 'SUNLIGHT');
            if(!m.alive)continue;
          }
        }
      }

      let goalX = null, goalZ = null, targetMob = null, targetIsPlayer = false, flee = false;

      if (m.hostile) {
        const isCreative = this.ctx.getGameMode?.() === 'creative';
        let bestSq = 34 * 34;
        if (!isCreative && pDistSq < bestSq && Math.abs(p.y-m.pos.y)<5) { bestSq = pDistSq; goalX = p.x; goalZ = p.z; targetIsPlayer = true; }
        // Check nearest villager/golem (up to 6 checks)
        let checked = 0;
        for (let j = 0; j < this.mobs.length && checked < 6; j++) {
          const o = this.mobs[j];
          if (!o.alive || o.hostile) continue;
          checked++;
          const dSq = (o.pos.x - m.pos.x) ** 2 + (o.pos.z - m.pos.z) ** 2;
          if (dSq < bestSq) { bestSq = dSq; goalX = o.pos.x; goalZ = o.pos.z; targetMob = o; targetIsPlayer = false; }
        }
        // Creeper fuse logic
        if (m.explosive && bestSq < 13) {
          if (m.fuse === 0) this.ctx.audio.playMobSfx('creeper_hiss');
          m.fuse += dt;
          const pulse = Math.sin(m.fuse * 26) > 0;
          const sc = 1 + m.fuse * 0.28;
          m.root.scale.set(sc, sc, sc);
          for (const mat of m.mats) { mat.emissive.setHex(pulse ? 0xffffff : 0x000000); mat.emissiveIntensity = pulse ? 0.9 : 0; }
          if (m.fuse >= 1.25) {
            this.despawn(m);
            this.ctx.explodeAt(Math.floor(m.pos.x), Math.floor(m.pos.y + 1), Math.floor(m.pos.z), 3.4, 75);
            if (pDistSq < 36) this.ctx.onPlayerHit(pdx * 1.4, pdz * 1.4, 'CREEPER BLAST');
            this.mobs.splice(i, 1);
            continue;
          }
        } else if (m.fuse > 0) {
          m.fuse = Math.max(0, m.fuse - dt * 2);
          m.root.scale.setScalar(1);
        }

        // Attack when in range
        if(m.windup){
          m.windup-=dt;
          if(m.windup<=0)this.resolveStrike(m,p);
        }else if (m.atkCd <= 0 && goalX !== null) {
          if (m.ranged && bestSq < 24 * 24 && bestSq > 36) {
            m.atkCd = 1.9 + Math.random() * 0.5;
            _mobV1.set(m.pos.x, m.pos.y + 1.45, m.pos.z);
            const ty = targetIsPlayer ? p.y + 1.1 : targetMob.pos.y + 1.0;
            _mobV2.set(goalX - m.pos.x, ty - _mobV1.y + 0.9, goalZ - m.pos.z);
            this.fireProjectile(_mobV1, _mobV2, 25, 'arrow', true);m.strikeAnim=.34;
          } else if (!m.explosive && bestSq < 4.4) {
            m.windup=m.type==='ridgeguard'?.92:m.type==='scuttler'?.65:.44;
            m.strikeTarget=targetIsPlayer?'player':targetMob;m.strikeYaw=Math.atan2(goalX-m.pos.x,goalZ-m.pos.z);
            m.atkCd=1.50;
            if(targetIsPlayer&&m.type==='ridgeguard')this.ctx.warn?.('Ridge Guard winds up · step aside');
          } else if (m.leaper && bestSq < 42 && bestSq > 9 && m.vy === 0) {
            m.vy = 6.2; m.atkCd = 1.5;
          }
        }
      } else if (m.defender) {
        let bestSq = 28 * 28;
        for (let j = 0; j < this.mobs.length; j++) {
          const o = this.mobs[j];
          if (!o.alive || !o.hostile) continue;
          const dSq = (o.pos.x - m.pos.x) ** 2 + (o.pos.z - m.pos.z) ** 2;
          if (dSq < bestSq) { bestSq = dSq; goalX = o.pos.x; goalZ = o.pos.z; targetMob = o; }
        }
        if (m.type === 'snowman' && targetMob && bestSq < 225 && m.atkCd <= 0) {
          m.atkCd = 1.6;
          _mobV1.copy(m.pos); _mobV1.y += 1.15;
          _mobV2.copy(targetMob.pos); _mobV2.y += targetMob.height*.5;
          this.fireProjectile(_mobV1,_mobV2.sub(_mobV1),17,'snowball',false);
        } else if (targetMob && bestSq < 6.5 && m.atkCd <= 0) {
          m.atkCd = 1.1;
          m.strikeAnim=.34;
          this.damageMob(targetMob, m.dmg, (targetMob.pos.x - m.pos.x) * 2.5, 9.5, (targetMob.pos.z - m.pos.z) * 2.5, 'IRON GOLEM');
        }
      } else {
        // Villager flees nearest hostile within 14m
        let nearSq = 14 * 14, threat = null;
        for (let j = 0; j < this.mobs.length; j++) {
          const o = this.mobs[j];
          if (!o.alive || !o.hostile) continue;
          const dSq = (o.pos.x - m.pos.x) ** 2 + (o.pos.z - m.pos.z) ** 2;
          if (dSq < nearSq) { nearSq = dSq; threat = o; }
        }
        if (threat) {
          flee = true;
          goalX = m.pos.x + (m.pos.x - threat.pos.x);
          goalZ = m.pos.z + (m.pos.z - threat.pos.z);
        }
      }

      if(!flee&&m.resident&&m.destination){
        goalX=m.destination.x;goalZ=m.destination.z;
      }
      // Locomotion & gravity
      let moveSpd = 0;
      if (goalX !== null) {
        const dx = goalX - m.pos.x, dz = goalZ - m.pos.z;
        const dSq = dx * dx + dz * dz;
        const stopSq = m.resident&&!flee?.045:m.ranged ? 100 : 2.2;
        if (flee || dSq > stopSq) {
          m.yaw = Math.atan2(dx, dz);
          moveSpd = m.speed * (flee ? 1.35 : 1.0);
        }
      } else {
        m.aiTimer -= dt;
        if (m.aiTimer <= 0) {
          m.aiTimer = 2 + Math.random() * 3.5;
          m.yaw += (Math.random() - 0.5) * 2.2;
          m.wandering = Math.random() < 0.65;
        }
        if (m.wandering) moveSpd = m.speed * 0.45;
      }

      if(m.windup)moveSpd=0;
      m.vx *= Math.exp(-7 * dt); m.vz *= Math.exp(-7 * dt);
      const stepX = (Math.sin(m.yaw) * moveSpd + m.vx) * dt;
      const stepZ = (Math.cos(m.yaw) * moveSpd + m.vz) * dt;
      const fromX=m.pos.x,fromZ=m.pos.z;
      const nx = fromX + stepX, nz = fromZ + stepZ;
      if (!this.ctx.boxCollidesWorld(nx, m.pos.y + 0.15, m.pos.z, m.radius, m.height * 0.85)) m.pos.x = nx;
      else if (m.vy === 0 && !this.ctx.boxCollidesWorld(nx, m.pos.y + 1.15, m.pos.z, m.radius, m.height * 0.85)) { m.pos.x = nx; m.pos.y += 1.02; }
      if (!this.ctx.boxCollidesWorld(m.pos.x, m.pos.y + 0.15, nz, m.radius, m.height * 0.85)) m.pos.z = nz;
      else if (m.vy === 0 && !this.ctx.boxCollidesWorld(m.pos.x, m.pos.y + 1.15, nz, m.radius, m.height * 0.85)) { m.pos.z = nz; m.pos.y += 1.02; }

      if ((m.type === 'hare' || m.type === 'slime') && moveSpd > .2 && m.vy === 0) m.vy = 3.8;

      m.vy -= 24 * dt;
      m.pos.y += m.vy * dt;
      const fy = this.ctx.getFloorUnder(m.pos.x, m.pos.z, m.pos.y + 1.2);
      if (m.pos.y <= fy + 0.02) { m.pos.y = fy + 0.02; m.vy = 0; }

      m.root.rotation.y = m.yaw;
      if (m.hpBar && m.hpBar.sp) m.hpBar.sp.visible = m.hp < m.maxHp && m.alive && pDistSq < 42 * 42;
      const pace=dt>0?Math.min(moveSpd,Math.hypot(m.pos.x-fromX,m.pos.z-fromZ)/dt):0;
      swingClock(m,dt,pace,pDistSq,t);
    }
  }

  resolveStrike(m,player){
    m.windup=0;m.strikeAnim=.34;
    const aimed=m.strikeTarget;
    const target=aimed==='player'?player:aimed?.alive?aimed.pos:null;
    if(!target||Math.abs(target.y-m.pos.y)>1.85)return;
    const dx=target.x-m.pos.x,dz=target.z-m.pos.z,d=Math.hypot(dx,dz);
    if(d>2.26||Math.cos(Math.atan2(dx,dz)-m.strikeYaw)<.56)return;
    for(const fraction of [.32,.68]){
      if(this.ctx.isSolid(Math.floor(m.pos.x+dx*fraction),Math.floor(m.pos.y+.75),Math.floor(m.pos.z+dz*fraction)))return;
    }
    if(aimed==='player')this.ctx.onPlayerHit(dx*2.6,dz*2.6,m.name,m.dmg);
    else this.damageMob(aimed,m.dmg,dx*2.1,3,dz*2.1,m.name);
  }
}
