import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildDetailedWeaponMesh,BR_WEAPONS,RARITIES} from './gunplay-models.js';

const pale=0xe6e8dd,dark=0x27333a,steel=0x546a75,linen=0xb4aaa0;
const red=0x9f3a32,lightRed=0xd65b4b;
const bodyRecipes={
  ammo(p){
    p('bevel',0,.102,0,.46,.194,.32,0x957149);
    p('box',0,.202,0,.383,.021,.259,0xc3a36f);
    for(const x of [-.14,.141])p('box',x,.115,0,.038,.184,.326,0x6e523b);
    p('box',-.03,.219,-.079,.185,.013,.069,pale);
  },
  optic(p){
    p('box',0,.029,0,.28,.058,.35,dark);
    p('bevel',0,.127,0,.212,.184,.284,steel);
    p('box',0,.132,.145,.132,.104,.014,0x1d303f);
    p('box',0,.152,.154,.094,.036,.013,0x68aeb3);
    p('box',0,.209,-.018,.137,.027,.135,0x7f8d8b);
  },
  fitting(p){
    p('bevel',0,.097,0,.231,.175,.36,dark);
    p('box',0,.044,0,.32,.061,.135,0x6a7881);
    p('box',0,.180,-.027,.174,.021,.217,0x9ab0bb);
  },
  helmet(p){
    p('bevel',0,.177,0,.462,.335,.444,0x687d89);
    p('bevel',0,.261,-.03,.384,.214,.365,0x8298a0);
    p('box',0,.126,.127,.393,.111,.177,0x24343f);
    p('box',0,.185,.214,.319,.027,.025,0x9bbac0);
    for(const x of [-.189,.189])p('box',x,.078,.037,.066,.093,.213,0x495a65);
  },
  plate(p){
    p('bevel',0,.084,.014,.512,.158,.467,0x424d58);
    for(const x of [-.142,.142])p('bevel',x,.081,-.201,.174,.154,.20,0x64727a);
    p('bevel',0,.145,-.006,.313,.072,.34,0x8a9695);
    p('box',0,.184,.046,.251,.009,.046,0x596969);
    p('box',0,.188,-.081,.211,.009,.035,pale);
  },
  backpack(p){
    p('bevel',0,.216,0,.399,.424,.318,0x6b6253);
    p('bevel',0,.159,.112,.332,.254,.138,0x897456);
    p('box',0,.283,.174,.251,.023,.021,0xb7a684);
    for(const x of [-.115,.115]){
      p('box',x,.335,.163,.048,.104,.021,0x423d34);
      p('box',x,.216,.188,.055,.039,.017,0xbeaa83);
    }
    p('box',0,.443,-.009,.138,.031,.082,dark);
  },
  medical(p){
    p('bevel',0,.104,0,.507,.192,.362,pale);
    p('box',0,.048,0,.455,.075,.330,0x8c9390);
    p('box',0,.204,0,.180,.016,.043,lightRed);
    p('box',0,.205,0,.043,.017,.154,red);
    p('box',0,.102,.189,.162,.060,.032,0x53717a);
    for(const x of [-.165,.165])p('box',x,.093,.176,.046,.063,.026,0x7b4a42);
  },
  bandage(p){
    for(const [x,z,y,t] of [[-.043,-.049,.081,pale],[.051,.067,.067,0xd8d2bb]]){
      p('bevel',x,y,z,.317,.108,.173,t);
      p('box',x,y+.051,z,.075,.018,.163,linen);
    }
  },
  drink(p){
    p('cylinder',0,.180,0,.229,.353,.229,0x4a95a2);
    p('cylinder',0,.365,0,.235,.032,.235,0xc1cdd0);
    p('cylinder',0,.028,0,.233,.037,.233,steel);
    p('box',0,.225,.113,.142,.067,.012,0xe0dfc7);
    p('box',0,.121,.114,.111,.032,.011,0x326171);
  },
  utility(p){
    p('cylinder',0,.112,0,.272,.217,.272,0x89745a);
    p('cylinder',0,.224,0,.240,.067,.240,0xb7a07b);
    p('box',0,.267,0,.177,.036,.198,steel);
    p('box',0,.166,.131,.164,.054,.024,0xe1b060);
  },
  jetpack(p){
    p('bevel',0,.232,-.027,.315,.425,.253,steel);
    for(const x of [-.174,.174]){
      p('bevel',x,.235,.057,.188,.445,.221,0xc5c4b4);
      p('box',x,.098,.154,.143,.083,.075,0x636d70);
      p('box',x,.344,.160,.105,.075,.021,0x468892);
    }
    p('bevel',0,.318,.131,.171,.124,.124,0xb28a50);
  },
  deathbox(p){
    p('bevel',0,.184,0,.888,.357,.568,0x4e5d55);
    p('bevel',0,.313,0,.885,.101,.564,0x72837a);
    for(const x of [-.294,.294])p('box',x,.226,.275,.091,.169,.042,0x313c36);
    p('box',0,.210,.295,.189,.073,.044,0xb5b59c);
  },
  supply(p){
    p('bevel',0,.266,0,1.08,.525,.713,0x964e42);
    p('bevel',0,.501,0,1.110,.123,.758,0x716251);
    for(const x of [-.371,.371]){
      p('box',x,.287,.355,.113,.431,.039,0xbca87a);
      p('box',x,.570,0,.116,.025,.714,0xbca87a);
    }
    p('box',0,.344,.38,.243,.099,.045,pale);
  }
};
const badges={
  ammo:[.121,.228,.05],optic:[0,.233,.035],fitting:[.042,.209,-.045],
  helmet:[.04,.223,.206],plate:[0,.197,.079],backpack:[0,.295,.179],
  medical:[.179,.202,.073],bandage:[.139,.130,.067],drink:[0,.387,.0],
  utility:[0,.292,.015],jetpack:[0,.385,.15],deathbox:[0,.375,.091],
  supply:[0,.570,.098],weapon:[0,.025,.204]
};
const stableAngle=(x,z)=>(((Math.imul(Math.round(x*16),374761393)^Math.imul(Math.round(z*16),668265263))>>>0)%997/996-.5);
export function pickupShape(item){
  if(item.isDeathbox)return 'deathbox';
  if(item.isSupply&&item.kind==='weapon')return 'supply';
  switch(item.kind){
    case 'weapon':return 'weapon';
    case 'ammo':return 'ammo';
    case 'armor':return item.sub==='helmet'?'helmet':item.sub==='backpack'?'backpack':'plate';
    case 'med':return item.medId==='energy_drink'?'drink':item.medId==='bandage'?'bandage':'medical';
    case 'attachment':return /^(red_dot|scope_)/.test(item.attId??'')?'optic':'fitting';
    case 'jetpack':return 'jetpack';
    default:return 'utility';
  }
}
function hueFor(item){
  if(item.isDeathbox)return 0xadcab4;
  const id=item.rarity||(item.tier>=3?'mythic':item.tier===2?'epic':item.kind==='attachment'?'rare':'common');
  return RARITIES[id]?.hex??RARITIES.common.hex;
}

function chamferGeometry(){
  const xy=[[-.5,-.368],[-.368,-.5],[.368,-.5],[.5,-.368],[.5,.368],[.368,.5],[-.368,.5],[-.5,.368]];
  const raw=[],faces=[];
  for(const [y,w] of [[-.5,.84],[-.35,1],[.35,1],[.5,.84]])for(const [x,z] of xy)raw.push(x*w,y,z*w);
  for(let j=0;j<3;j++)for(let k=0;k<8;k++){
    const p=j*8+k,q=j*8+(k+1)%8;
    faces.push(p,p+8,q,p+8,q+8,q);
  }
  for(let k=1;k<7;k++)faces.push(0,k,k+1,24,25+k,24+k);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(raw,3));geo.setIndex(faces);
  // Flat normals retain the tactile facets, without depending on material IDs.
  const flat=geo.toNonIndexed();geo.dispose();flat.computeVertexNormals();return flat;
}

// Match-local asset ownership. Drop meshes can share templates and remain
// eligible for the existing static loot InstancedMesh renderer.
export function makeBrPickupArt(){
  const resources=new Set(),bodies=new Map(),guns=new Map(),badgeMaterials=new Map();
  let parts,bodyMaterial,badgeGeometry,badgeMaterial,badgeBacking;
  const ensure=()=>{
    if(parts)return;
    parts={
      box:new T.BoxGeometry(),
      bevel:chamferGeometry(),
      cylinder:new T.CylinderGeometry(.46,.5,1,7)
    };
    bodyMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.05});
    badgeGeometry=new T.BoxGeometry(.152,.018,.064);
    badgeMaterial=new T.MeshBasicMaterial();
    badgeBacking=new T.MeshBasicMaterial({color:0x34343a});
    for(const r of [...Object.values(parts),bodyMaterial,badgeGeometry,badgeMaterial,badgeBacking])resources.add(r);
  };
  function bodyFor(kind){
    if(bodies.has(kind))return bodies.get(kind);
    const pieces=[],transform=new T.Matrix4(),c=new T.Color();
    bodyRecipes[kind]((shape,x,y,z,w,h,d,hex)=>{
      // Normalize indexing before merge; all bodies have a single material.
      const seed=parts[shape],part=seed.index?seed.toNonIndexed():seed.clone();
      transform.makeScale(w,h,d).setPosition(x,y,z);
      part.applyMatrix4(transform);
      part.deleteAttribute('uv');
      c.setHex(hex);
      const rgb=new Float32Array(part.getAttribute('position').count*3);
      for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
      part.setAttribute('color',new T.BufferAttribute(rgb,3));
      pieces.push(part);
    });
    const geo=mergeGeometries(pieces);
    for(const part of pieces)part.dispose();
    resources.add(geo);bodies.set(kind,geo);return geo;
  }
  function gunFor(id){
    id=Object.hasOwn(BR_WEAPONS,id)?id:'m416';
    if(guns.has(id))return guns.get(id);
    const g=buildDetailedWeaponMesh(id);
    if(BR_WEAPONS[id].slotType==='melee')g.rotation.x=Math.PI*.5;
    else g.rotation.z=-Math.PI*.32;
    if(BR_WEAPONS[id].slotType==='sidearm')g.scale.setScalar(1.20);
    const bounds=new T.Box3().setFromObject(g),center=bounds.getCenter(new T.Vector3());
    g.position.set(-center.x,.021-bounds.min.y,-center.z);
    g.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=false;o.receiveShadow=false;
      resources.add(o.geometry);
    });
    g.name='Stock field pickup exterior';guns.set(id,g);return g;
  }
  function make(item,x,y,z){
    ensure();
    const shape=pickupShape(item),g=new T.Group();
    g.name='BR pickup '+shape;
    g.userData.pickupShape=shape;
    g.position.set(x,y+.014,z);
    g.rotation.y=(shape==='weapon'?.95:0)+stableAngle(x,z)*(shape==='weapon'?1.5:2.3);
    if(shape==='weapon'){
      const model=gunFor(item.weaponId).clone(true);
      g.userData.weaponId=model.userData.visualWeaponId;
      g.add(model);
    }else{
      const body=new T.Mesh(bodyFor(shape),bodyMaterial);
      body.name=shape+' shell';g.add(body);
      if(shape==='supply'&&item.weaponId){
        const model=gunFor(item.weaponId).clone(true);
        model.position.y+=.560;
        g.userData.weaponId=model.userData.visualWeaponId;
        g.add(model);
      }
    }
    const tint=hueFor(item),direct=item.isDeathbox||item.isSupply;
    if(direct&&!badgeMaterials.has(tint)){
      const mat=new T.MeshBasicMaterial({color:tint});
      badgeMaterials.set(tint,mat);resources.add(mat);
    }
    const backing=new T.Mesh(badgeGeometry,badgeBacking);
    const badge=new T.Mesh(badgeGeometry,direct?badgeMaterials.get(tint):badgeMaterial);
    badge.name='Compact loot rarity plaque';
    if(!direct)badge.userData.pickupTint=tint;
    const anchor=badges[shape];
    backing.position.set(anchor[0],anchor[1]-.010,anchor[2]);
    backing.scale.set(1.12,.78,1.24);
    badge.position.fromArray(anchor);
    g.add(backing,badge);
    return g;
  }
  function clear(){
    for(const r of resources)r.dispose();
    resources.clear();guns.clear();bodies.clear();badgeMaterials.clear();
    parts=bodyMaterial=badgeGeometry=badgeMaterial=badgeBacking=null;
  }
  return {make,clear};
}
