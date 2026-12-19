import {Extrusion,ProfileGeometry} from './profile-geometry.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildCompactFieldProp} from './compact-field-props.js';
import {LONG_FIELD_ART,LONG_FIELD_MARKS,sculptLongFieldShell} from './long-field-art.js';

export const RARITIES = {
  common: { id: 'common', label: 'COMMON', color: '#94a3b8', hex: 0x94a3b8, mult: 1.0 },
  rare:   { id: 'rare',   label: 'RARE',   color: '#38bdf8', hex: 0x38bdf8, mult: 1.1 },
  epic:   { id: 'epic',   label: 'EPIC',   color: '#a855f7', hex: 0xa855f7, mult: 1.2 },
  mythic: { id: 'mythic', label: 'MYTHIC', color: '#f59e0b', hex: 0xf59e0b, mult: 1.32 }
};

export const AMMO_TYPES = {
  '556':  { id: '556',  name: '5.56mm', color: '#4ade80', pack: 30, max: 240 },
  '762':  { id: '762',  name: '7.62mm', color: '#fb923c', pack: 30, max: 210 },
  '9mm':  { id: '9mm',  name: '9mm',    color: '#38bdf8', pack: 35, max: 260 },
  '12ga': { id: '12ga', name: '12-Gauge', color: '#f87171', pack: 12, max: 72 },
  '338':  { id: '338',  name: '.338 Magnum', color: '#facc15', pack: 10, max: 45 },
  rocket: { id: 'rocket', name: 'RPG Rocket', color: '#ef4444', pack: 2, max: 8 }
};

export const ATTACHMENTS = {
  red_dot:    { id: 'red_dot',    slot: 'scope',  name: 'Red Dot Sight',   zoomFov: 50, spreadMult: 0.85, recoilMult: 0.95 },
  scope_2x:   { id: 'scope_2x',   slot: 'scope',  name: '2x Combat Scope', zoomFov: 38, spreadMult: 0.72, recoilMult: 0.92 },
  scope_4x:   { id: 'scope_4x',   slot: 'scope',  name: '4x ACOG Scope',   zoomFov: 23, spreadMult: 0.55, recoilMult: 0.90 },
  scope_8x:   { id: 'scope_8x',   slot: 'scope',  name: '8x Sniper Scope', zoomFov: 11, spreadMult: 0.35, recoilMult: 0.88 },
  suppressor: { id: 'suppressor', slot: 'muzzle', name: 'Suppressor',      silent: true, spreadMult: 0.88, recoilMult: 0.85 },
  ext_mag:    { id: 'ext_mag',    slot: 'mag',    name: 'Extended Mag',    magMult: 1.4, reloadMult: 0.88 },
  vert_grip:  { id: 'vert_grip',  slot: 'grip',   name: 'Vertical Grip',   recoilMult: 0.72, spreadMult: 0.86 }
};

export const BR_WEAPONS = {
  m416: {
    id: 'm416', name: 'M416 TACTICAL', cat: 'ar', slotType: 'primary', ammo: '556',
    magSize: 30, reloadTime: 1.85, damage: 25, headshotMult: 1.55, range: 135, cooldown: 0.10,
    spread: 0.015, pellets: 1, recoil: 0.021, auto: true, sfx: 'rifle',
    style: { body: 0x334155, accent: 0x0f172a, trim: 0x38bdf8, len: 0.78 }
  },
  akm: {
    id: 'akm', name: 'AKM ASSAULT', cat: 'ar', slotType: 'primary', ammo: '762',
    magSize: 30, reloadTime: 2.05, damage: 31, headshotMult: 1.6, range: 125, cooldown: 0.125,
    spread: 0.022, pellets: 1, recoil: 0.032, auto: true, sfx: 'rifle',
    style: { body: 0x3f2d21, accent: 0x1c1917, trim: 0x92400e, len: 0.82 }
  },
  scar_l: {
    id: 'scar_l', name: 'SCAR-L CARBINE', cat: 'ar', slotType: 'primary', ammo: '556',
    magSize: 30, reloadTime: 1.80, damage: 24, headshotMult: 1.55, range: 135, cooldown: 0.105,
    spread: 0.012, pellets: 1, recoil: 0.017, auto: true, sfx: 'rifle',
    style: { body: 0xc29b61, accent: 0x292524, trim: 0x785d37, len: 0.76 }
  },
  mp5: {
    id: 'mp5', name: 'MP5K SMG', cat: 'smg', slotType: 'primary', ammo: '9mm',
    magSize: 32, reloadTime: 1.55, damage: 18, headshotMult: 1.45, range: 78, cooldown: 0.075,
    spread: 0.021, pellets: 1, recoil: 0.014, auto: true, sfx: 'rifle',
    style: { body: 0x1e293b, accent: 0x090d16, trim: 0x64748b, len: 0.60 }
  },
  vector: {
    id: 'vector', name: 'KRISS VECTOR', cat: 'smg', slotType: 'primary', ammo: '9mm',
    magSize: 25, reloadTime: 1.40, damage: 16, headshotMult: 1.45, range: 70, cooldown: 0.055,
    spread: 0.024, pellets: 1, recoil: 0.011, auto: true, sfx: 'rifle',
    style: { body: 0x27272a, accent: 0x0f172a, trim: 0xf97316, len: 0.56 }
  },
  awp: {
    id: 'awp', name: 'AWP MAGNUM', cat: 'sniper', slotType: 'primary', ammo: '338',
    magSize: 5, reloadTime: 2.60, damage: 118, headshotMult: 1.85, range: 280, cooldown: 0.92,
    spread: 0.0015, pellets: 1, recoil: 0.085, auto: false, hasScope: true, defaultScope: 'scope_8x', sfx: 'sniper',
    style: { body: 0x15803d, accent: 0x0f172a, trim: 0x4ade80, len: 1.05 }
  },
  kar98: {
    id: 'kar98', name: 'KAR98K BOLT', cat: 'sniper', slotType: 'primary', ammo: '762',
    magSize: 5, reloadTime: 2.35, damage: 88, headshotMult: 1.85, range: 240, cooldown: 0.78,
    spread: 0.0025, pellets: 1, recoil: 0.068, auto: false, hasScope: true, defaultScope: 'scope_4x', sfx: 'sniper',
    style: { body: 0x7c4a26, accent: 0x1e293b, trim: 0xb45309, len: 0.98 }
  },
  mini14: {
    id: 'mini14', name: 'MINI-14 DMR', cat: 'dmr', slotType: 'primary', ammo: '556',
    magSize: 20, reloadTime: 1.95, damage: 44, headshotMult: 1.7, range: 195, cooldown: 0.24,
    spread: 0.006, pellets: 1, recoil: 0.030, auto: false, hasScope: true, sfx: 'sniper',
    style: { body: 0x475569, accent: 0x1e293b, trim: 0x94a3b8, len: 0.88 }
  },
  m870: {
    id: 'm870', name: 'M870 PUMP SHOTGUN', cat: 'shotgun', slotType: 'primary', ammo: '12ga',
    magSize: 6, reloadTime: 2.15, damage: 19, headshotMult: 1.35, range: 36, cooldown: 0.62,
    spread: 0.072, pellets: 7, recoil: 0.075, auto: false, sfx: 'shotgun',
    style: { body: 0x1e293b, accent: 0x57331a, trim: 0xf87171, len: 0.80 }
  },
  s12k: {
    id: 's12k', name: 'S12K AUTO SHOTGUN', cat: 'shotgun', slotType: 'primary', ammo: '12ga',
    magSize: 8, reloadTime: 2.20, damage: 17, headshotMult: 1.35, range: 34, cooldown: 0.28,
    spread: 0.076, pellets: 6, recoil: 0.058, auto: true, sfx: 'shotgun',
    style: { body: 0x0f172a, accent: 0x334155, trim: 0xef4444, len: 0.78 }
  },
  m249: {
    id: 'm249', name: 'M249 SAW LMG', cat: 'lmg', slotType: 'primary', ammo: '556',
    magSize: 75, reloadTime: 3.10, damage: 24, headshotMult: 1.5, range: 145, cooldown: 0.092,
    spread: 0.024, pellets: 1, recoil: 0.025, auto: true, sfx: 'rifle',
    style: { body: 0x3f4d3b, accent: 0x18181b, trim: 0xfacc15, len: 0.90 }
  },
  rpg: {
    id: 'rpg', name: 'RPG-7 LAUNCHER', cat: 'rpg', slotType: 'primary', ammo: 'rocket',
    magSize: 1, reloadTime: 2.40, damage: 165, headshotMult: 1.0, range: 190, cooldown: 1.25,
    spread: 0.004, pellets: 1, recoil: 0.12, auto: false, kind: 'rpg', sfx: 'rpg',
    style: { body: 0x3f6212, accent: 0x7c2d12, trim: 0xf97316, len: 0.96 }
  },
  glock18: {
    id: 'glock18', name: 'P18C AUTO PISTOL', cat: 'pistol', slotType: 'sidearm', ammo: '9mm',
    magSize: 17, reloadTime: 1.25, damage: 15, headshotMult: 1.5, range: 58, cooldown: 0.11,
    spread: 0.022, pellets: 1, recoil: 0.015, auto: true, sfx: 'rifle',
    style: { body: 0x1e293b, accent: 0x090d16, trim: 0x38bdf8, len: 0.34 }
  },
  katana: {
    id: 'katana', name: 'CARBON KATANA', cat: 'melee', slotType: 'melee', ammo: null,
    magSize: 0, reloadTime: 0, damage: 58, headshotMult: 1.2, range: 3.8, cooldown: 0.32,
    spread: 0, pellets: 1, recoil: 0.01, auto: true, kind: 'melee',
    style: { body: 0xe2e8f0, accent: 0x0f172a, trim: 0x22d3ee, len: 0.95 }
  }
};

export const BR_THROWABLES = {
  frag:  { id: 'frag',  name: 'FRAG GRENADE',  fuse: 2.6, radius: 10, maxDmg: 115, color: 0x22c55e },
  smoke: { id: 'smoke', name: 'SMOKE GRENADE', fuse: 1.4, radius: 7.5, dur: 14,   color: 0xe2e8f0 },
  flash: { id: 'flash', name: 'FLASHBANG',     fuse: 1.3, radius: 12,  dur: 2.8,  color: 0x38bdf8 }
};

const _matCache = new Map();
function pbrMat(color, roughness = 0.42, metalness = 0.55, emissive = 0, emissiveInt = 0) {
  const key = `${color}|${roughness}|${metalness}|${emissive}|${emissiveInt}`;
  if (_matCache.has(key)) return _matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color, roughness, metalness,
    emissive, emissiveIntensity: emissiveInt
  });
  _matCache.set(key, m);
  return m;
}
function addPart(group, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new ProfileGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}
function addCyl(group, rt, rb, h, seg, x, y, z, mat, rx = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, 0, rz);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

// Field gear is deliberately fantastical: ceramic shells, soft signal panels,
// and different silhouettes rather than real-world mechanical detail.
const fieldShell = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.25});
const fieldSignal = new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
const fieldBox = new THREE.BoxGeometry(1,1,1);
const fieldFacet = new THREE.CylinderGeometry(.5,.5,1,6);
const fieldLine = new THREE.PlaneGeometry(1,1);
const fieldRound = new THREE.CircleGeometry(.5,6);
const fieldSection={y:new THREE.BoxGeometry(1,1,1,1,2,1),z:new THREE.BoxGeometry(1,1,1,1,1,2)};
const fieldChiseled={y:new Extrusion(1,2,1).scale(1,.5,1),z:new Extrusion(1,1,2).scale(1,1,.5)};
// Three rings of the fictional outer casing only. Width, side contour and sweep
// make the shape interesting before paint or lights, for a small fixed mesh cost.
const RELIEF={
  fold:[[.78,1,.73],[.69,1,.81],[.07,-.04,.03]],
  crest:[[.64,.94,1],[.64,1,.72],[.14,.01,-.07]],
  shoulder:[[.91,1,.63],[.67,1,.84],[-.08,.02,.07]],
  heel:[[.76,1,.79],[.90,1,.58],[.03,.02,.13]],
  shard:[[1,.91,.54],[1,.8,.46],[-.07,.01,.13]],
  collar:[[.64,1,.85],[.59,1,.83],[.06,-.02,-.07]]
};
function fieldLoft(axis,motif,segmented,rise=0,lean=0){
  const [width,depth,sweep]=RELIEF[motif];
  const geometry=(segmented==='faceted'?fieldChiseled[axis]:segmented?fieldSection[axis]:fieldBox).clone();
  const points=geometry.attributes.position;
  for(let i=0;i<points.count;i++){
    const y=points.getY(i),z=points.getZ(i);
    const along=axis==='y'?y:z,across=axis==='y'?z:y;
    const ring=Math.round((along+.5)*2),relief=across*depth[ring]+sweep[ring];
    if(axis==='y')points.setXYZ(i,points.getX(i)*width[ring],along+(ring===2?rise:0),relief+(ring===2?lean:0));
    else points.setXYZ(i,points.getX(i)*width[ring],relief,along);
  }
  geometry.computeVertexNormals();
  return geometry;
}
// Angled corner cuts on the painted identification bands keep them distinct at arm's length.
const fieldMark = new THREE.BufferGeometry();
fieldMark.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.23,0,-.28,-.5,0,.5,-.5,0,.5,.24,0,.24,.5,0,-.5,.5,0],3));
fieldMark.setAttribute('uv',new THREE.Float32BufferAttribute([0,.27,.22,0,1,0,1,.74,.74,1,0,1],2));
fieldMark.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);
fieldMark.computeVertexNormals();
const FRAME = 0x1b2638;
const PANEL = 0xd8e2e9;
const FIELD_COLORS = {
  m416:[0x52758a,0x71f1ff], akm:[0x83604d,0xffbb67], scar_l:[0xa08765,0xffe394],
  mp5:[0x595f7e,0xbdc9ff], vector:[0x604363,0xff99dc],
  awp:[0x446f66,0x9bffa4], kar98:[0x5e6852,0xf1e482], mini14:[0x526d7e,0x9fecef],
  m870:[0x815469,0xffb5c7], s12k:[0x763f66,0xff93ad], m249:[0x77684a,0xffce6b],
  rpg:[0x705c84,0xe1a5ff], glock18:[0x546d88,0x8deaff], katana:[0x789eaa,0x75ffec]
};

// Body, crown and forward art proportions, then a screen-printed mark sequence.
// This distinguishes the ceramic silhouettes without duplicating details of real equipment.
const FIELD_LIVERY = {
  m416:[1,.63,.52,-.13,[.31,.12]], akm:[1.04,.49,.46,.11,[.13,.31]], scar_l:[1.08,.69,.63,.01,[.49]],
  mp5:[.94,.52,.59,-.06,[.17,.16,.14]], vector:[1.01,.46,.44,.12,[.28,.16]],
  awp:[1,.61,.47,-.15,[.52]], kar98:[.93,.55,.43,.17,[.20,.20]], mini14:[.98,.73,.51,.02,[.11,.34]],
  m870:[1.04,.44,.63,.07,[.18,.18,.15]], s12k:[1.10,.58,.53,-.13,[.22,.27]], m249:[1.03,.67,.58,-.02,[.16,.33]]
};
const FIELD_RELIEF={
  m416:['fold','shoulder','heel'],akm:['crest','fold','collar'],scar_l:['shoulder','crest','shard'],
  mp5:['fold','shard','collar'],vector:['shoulder','heel','shard'],
  awp:['shard','fold','heel'],kar98:['crest','shard','collar'],mini14:['shoulder','collar','heel'],
  m870:['collar','crest','shoulder'],s12k:['crest','shoulder','shard'],m249:['fold','collar','crest']
};

function fieldModel(group){
  const shell=[], signals=[];
  const object=new THREE.Object3D(), color=new THREE.Color();
  function add(dst, kind, hex, w,h,d, x,y,z, tilt=0, facet=false, contour=null, art=null){
    object.position.set(x,y,z);
    let geom;
    if(kind==='hull'){
      geom=sculptLongFieldShell(art,facet);
      object.rotation.set(tilt,0,0);object.scale.set(w,h,d);
    }else if(contour){
      geom=fieldLoft(...contour);
      object.rotation.set(tilt,0,0);object.scale.set(w,h,d);
    }else if(kind==='beveled'){
      geom=new Extrusion(w,h,d);
      object.rotation.set(tilt,0,0);object.scale.set(1,1,1);
    }else if(kind==='signal'||kind==='paint'){
      geom=(kind==='paint'?fieldMark:facet?fieldRound:fieldLine).clone();
      if(kind==='paint'&&art){
        const points=geom.attributes.position;
        for(let i=0;i<points.count;i++)points.setXY(i,art[i*2],art[i*2+1]);
      }
      if(w<h&&w<d){object.rotation.set(tilt,x<0?-Math.PI/2:Math.PI/2,0);object.scale.set(d,h,1);}
      else if(h<w&&h<d){object.rotation.set(-Math.PI/2+tilt,0,0);object.scale.set(w,d,1);}
      else{object.rotation.set(tilt,z<0?Math.PI:0,0);object.scale.set(w,h,1);}
    }else{
      geom=(facet?fieldFacet:fieldBox).clone();
      object.rotation.set(facet?Math.PI/2+tilt:tilt,0,0);object.scale.set(w,facet?d:h,facet?h:d);
    }
    object.updateMatrix();
    geom.applyMatrix4(object.matrix);
    if(!geom.hasAttribute('color')){
      const rgb=new Float32Array(geom.attributes.position.count*3);
      color.setHex(hex);
      for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
      geom.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    }
    dst.push(geom);
  }
  return {
    solid:(...part)=>add(shell,'solid',...part),
    beveled:(...part)=>add(shell,'beveled',...part),
    sculpt:(axis,motif,segmented,paint,w,h,d,x,y,z,tilt=0,join=0)=>add(shell,'solid',paint,w,h,d,x,y,z,tilt,false,
      [axis,motif,segmented,join/h,join?-join*Math.tan(tilt)/d:0]),
    paint:(hex,w,h,d,x,y,z,tilt=0,mark=0)=>add(shell,'paint',hex,w,h,d,x,y,z,tilt,false,null,LONG_FIELD_MARKS[mark]),
    hull:(art,w,h,d,x,y,z,swept=false)=>add(shell,'hull',0,w,h,d,x,y,z,0,swept,null,art),
    signal:(...part)=>add(signals,'signal',...part),
    finish(){
      for(const [parts,material,name,shadow] of [[shell,fieldShell,'Ceramic shell',true],[signals,fieldSignal,'Signal panels',false]]){
        if(!parts.length)continue;
        const mesh=new THREE.Mesh(mergeGeometries(parts),material);
        for(const geometry of parts)geometry.dispose();
        mesh.name=name;
        mesh.castShadow=shadow;
        group.add(mesh);
      }
      return group;
    }
  };
}

function buildFieldBadge(part, glow, mode, light){
  const size={red_dot:[.054,.040,.047],scope_2x:[.06,.045,.108],scope_4x:[.069,.048,.132],scope_8x:[.079,.054,.202]}[mode];
  if(!size)return;
  const [w,h,d]=size;
  part(FRAME,w,h,d,0,.105,-.057);
  part(PANEL,w*.9,.012,d*.74,0,.105+h*.53,-.057);
  glow(light,w*.58,h*.62,.005,0,.105,-.06-d*.5);
}

export function buildDetailedWeaponMesh(weaponId, attachments = {}) {
  const spec = BR_WEAPONS[weaponId] || BR_WEAPONS.m416;
  const art=LONG_FIELD_ART[spec.id];
  const [hue,light]=art?[art.colors[1],art.colors[3]]:FIELD_COLORS[spec.id];
  // Render anchor identity guards same-frame weapon switches.
  const longShell=attachments.muzzle==='suppressor'||attachments.suppressor;
  const tallCell=attachments.mag==='ext_mag'||attachments.ext_mag;
  const lowerPad=attachments.grip==='vert_grip'||attachments.vert_grip;
  const g=new THREE.Group();
  const {solid:p,beveled:b,sculpt:q,paint:d,signal:s,hull,finish}=fieldModel(g);
  g.userData.visualWeaponId=spec.id;
  const inlay=new THREE.Color(hue).lerp(new THREE.Color(PANEL),.65).getHex();
  const dark=new THREE.Color(hue).lerp(new THREE.Color(FRAME),.78).getHex();
  const ceramic=new THREE.Color(PANEL).lerp(new THREE.Color(hue),.30).getHex();

  if(spec.id==='katana'){
    p(FRAME,.057,.198,.055,0,-.024,0);
    q('z','collar','faceted',dark,.12,.045,.106,0,.093,0);
    q('y','shard','faceted',ceramic,.041,.64,.077,0,.432,-.017,-.035);
    q('y','heel',true,hue,.029,.13,.057,0,.785,-.028,-.035);
    b(inlay,.034,.355,.034,0,.461,.012,-.035);
    for(const side of [-1,1]){
      d(inlay,.001,.29,.028,side*.019,.455,-.011);
      d(dark,.001,.095,.031,side*.020,.23,-.01);
    }
    s(light,.019,.49,.004,0,.409,-.052,-.035);
    s(light,.076,.009,.012,0,.114,-.038);
    g.rotation.set(.18,0,0);
    return finish();
  }

  if(buildCompactFieldProp(spec.id,g,{frame:FRAME,dark,ceramic,inlay},{solid:p,sculpt:q,paint:d,signal:s},{
    longShell,tallCell,lowerPad,
    badge:paint=>buildFieldBadge(p,s,attachments.scope||spec.defaultScope,paint)
  }))return finish();

  const slender=spec.cat==='sniper'||spec.cat==='dmr';
  const compact=spec.cat==='smg', wide=spec.cat==='shotgun', heavy=spec.cat==='lmg';
  const core=compact?.28:slender?.44:.36, nose=compact?.22:slender?.56:.38;
  // Keep the existing origin and effect anchor; these coordinates are only
  // for the existing sprite/visual effects, not game behavior or collision.
  const front=-.06-core*.5-nose*.92;
  g.userData.tip=[0,.032,front-(longShell?.215:.025)];
  g.userData.visualMuzzle=[0,.032,front-(longShell?.2185:.023)];

  const [shoulder,crown,frontPanel,markOffset,marks]=FIELD_LIVERY[spec.id];
  const [mainForm,toeForm,tailForm]=FIELD_RELIEF[spec.id];
  const width=heavy?.117:wide?.103:compact?.086:slender?.071:.089;
  if(art){
    hull(art,width*shoulder,.112,core,0,.009,-.06);
  }else{
    q('z',mainForm,true,hue,width*shoulder,.094,core,0,.023,-.06);
    q('z',toeForm,false,dark,width*.86,.053,core*.88,0,-.025,-.042);
  }
  q('z',toeForm,true,art?.colors[2]??ceramic,width*.91,.032,core*crown,0,.066,-.084);
  d(hue,width*.49,.001,core*.18,0,.083,-.088-core*markOffset);
  q('y',tailForm,false,FRAME,.051,.128,.067,0,-.085,.068,.26);

  for(const side of [-1,1]){
    const outer=Math.max(width*shoulder*.5,width*.45+.0065)+.0008;
    p(FRAME,.013,.048,core*.62,side*width*.45,.026,-.058);
    let z=-.07-core*(.27-markOffset*.35);
    for(let i=0;i<marks.length;i++){
      const length=core*marks[i];
      d(i%2?ceramic:inlay,.001,.033,length,side*outer,.025,z+length*.5,0,art?.mark??0);
      z+=length+core*.034;
    }
    s(light,.004,.010,core*.21,side*(outer+.001),.039,-.045-core*markOffset);
  }

  const mid=(front-.06-core*.5)*.5;
  if(art){
    const sweepHeight=spec.id==='m870'?.1213933:spec.id==='s12k'?.1164868:.073;
    // Tuck the new ceramic flank under the core so its edge reads as
    // one continuous exterior instead of a bright disconnected slab.
    const join=-.06-core*.5+.019,edge=mid-nose*.405;
    hull(art,width*(wide?1.01:.94),sweepHeight,join-edge,0,.029,(join+edge)*.5,true);
  }else{
    p(FRAME,width*.60,.041,nose*.81,0,.032,mid);
    q('z',toeForm,true,ceramic,width*(wide?1.01:.94),wide?.102:.068,nose*frontPanel,0,.031,mid+.015);
  }
  p(art?.colors[2]??PANEL,width*(heavy?.98:.70),slender?.043:.061,nose*.22,0,.031,front+nose*.13,0,slender);
  p(FRAME,width*.50,.034,.036,0,.032,front);
  s(light,width*.36,.024,.006,0,.032,front-.02);

  if(spec.id==='akm'){
    p(hue,width*1.08,.044,nose*.25,0,.055,mid+.08);
    for(const side of [-1,1])s(light,.008,.02,.058,side*(width*.55),.05,mid+.08);
  }else if(spec.id==='scar_l'){
    p(PANEL,width*1.07,.039,nose*.35,0,.049,mid+.04);
  }else if(spec.id==='vector'){
    p(hue,.073,.054,.145,0,-.028,mid+.015,-.16);
  }else if(spec.id==='awp'){
    for(const side of [-1,1])p(hue,.023,.039,nose*.41,side*.037,.027,mid-.011);
  }else if(spec.id==='s12k'){
    p(PANEL,.077,.039,.123,0,.054,mid-.013);
  }

  if(compact){
    // A compact open frame reads from a distance instead of relying on color.
    q('z',tailForm,true,hue,.054,.035,.181,0,.046,.159);
    q('z',mainForm,false,dark,.046,.023,.137,0,-.040,.192,-.12);
    q('y','heel',false,ceramic,.066,.103,.044,0,.001,.249);
  }else{
    q('z',tailForm,true,hue,heavy?.092:.068,.049,.216,0,.035,.207);
    q('z',mainForm,false,dark,heavy?.080:.056,.025,.161,0,-.039,.229,-.16);
    q('y','heel',true,FRAME,heavy?.101:.073,.098,.051,0,-.006,.326);
    if(slender)q('z','shard',false,ceramic,.046,.021,.135,0,.059,.215);
  }
  if(wide){
    // Two squat side panels contrast with the precision family's thin spine.
    for(const side of [-1,1])p(hue,.025,.058,nose*.5,side*.04,-.004,mid+.03);
  }

  const baseHeight=heavy?.115:.129, lower=tallCell?baseHeight+.05:baseHeight;
  const cellWidth=heavy?.122:compact?.062:.054;
  // Raise only the hidden upper edge so the decorative lower fin actually
  // meets the sculpted shell; its visible foot and all anchors stay put.
  q('y',mainForm,true,dark,cellWidth,lower,heavy?.112:.077,0,-.055-lower*.5,-.093,.11,art ? .047 : 0);
  q('z','collar',false,ceramic,cellWidth*1.04,.027,heavy?.118:.083,0,-.055-lower,-.087,.11);
  if(heavy||tallCell)s(light,.007,.030,.050,cellWidth*.53,-.068-lower*.5,-.095);

  if(longShell){
    p(FRAME,.073,.066,.208,0,.032,front-.11,0,true);
    p(PANEL,.078,.072,.033,0,.032,front-.043,0,true);
    s(light,.037,.031,.009,0,.032,front-.214,0,true);
  }
  if(lowerPad)p(hue,.047,.101,.055,0,-.058,mid);
  buildFieldBadge(p,s,attachments.scope||spec.defaultScope,light);
  return finish();
}

export function buildHeavyTankMesh(paintHex = 0x3b4d34) {
  const group = new THREE.Group();
  const hullMat = pbrMat(paintHex, 0.48, 0.45);
  const armorDark = pbrMat(0x1f2937, 0.55, 0.65);
  const treadMat = pbrMat(0x111827, 0.85, 0.25);
  const metalMat = pbrMat(0x64748b, 0.35, 0.85);
  const accentMat = pbrMat(0xf97316, 0.3, 0.5, 0xf97316, 0.35);
  const glowMat = pbrMat(0xfef08a, 0.2, 0.1, 0xfde047, 1.5);

  // Armored tracks + road wheels + skirts
  for (const sx of [-1.42, 1.42]) {
    addPart(group, 0.66, 0.92, 5.45, sx, 0.48, 0, treadMat);
    addPart(group, 0.72, 0.32, 5.58, sx, 0.92, 0, hullMat);
    for (let wz = -2.1; wz <= 2.1; wz += 0.84) {
      addCyl(group, 0.34, 0.34, 0.68, 12, sx, 0.42, wz, metalMat, 0, Math.PI / 2);
    }
  }

  // Main sloped composite hull
  addPart(group, 2.25, 0.95, 5.15, 0, 0.95, 0.05, hullMat);
  addPart(group, 2.15, 0.52, 1.25, 0, 1.05, -2.35, hullMat, 0.34, 0, 0);
  addPart(group, 2.20, 0.65, 1.10, 0, 1.15, 2.15, armorDark);
  // Reactive armor blocks & rear vent
  for (const sx of [-1.20, 1.20]) addPart(group, 0.18, 0.42, 3.6, sx, 1.22, -0.2, armorDark);
  addPart(group, 1.45, 0.14, 0.75, 0, 1.49, 2.0, metalMat);
  // Front headlights
  for (const sx of [-0.78, 0.78]) addPart(group, 0.26, 0.14, 0.10, sx, 1.25, -2.58, glowMat);

  // Independent rotating Turret
  const turret = new THREE.Group();
  turret.position.set(0, 1.48, 0.12);
  group.add(turret);

  addPart(turret, 2.08, 0.78, 2.75, 0, 0.39, 0.15, hullMat);
  addPart(turret, 1.92, 0.62, 0.95, 0, 0.36, -1.25, armorDark, 0.28, 0, 0);
  addPart(turret, 1.65, 0.52, 0.92, 0, 0.46, 1.55, armorDark);
  // Commander cupola + hatch + coax MG + orange tactical stripe
  addCyl(turret, 0.42, 0.45, 0.22, 12, -0.45, 0.88, 0.32, armorDark);
  addCyl(turret, 0.03, 0.03, 1.45, 6, 0.78, 1.35, 0.95, metalMat);
  addPart(turret, 0.12, 0.12, 0.12, 0.78, 2.08, 0.95, accentMat);
  addPart(turret, 2.12, 0.12, 0.36, 0, 0.56, 0.2, accentMat);

  // Elevating 120mm Cannon Barrel
  const barrel = new THREE.Group();
  barrel.position.set(0, 0.42, -1.45);
  turret.add(barrel);

  addCyl(barrel, 0.14, 0.17, 0.55, 10, 0, 0, -0.25, armorDark, Math.PI / 2);
  addCyl(barrel, 0.095, 0.105, 3.15, 12, 0, 0, -1.78, hullMat, Math.PI / 2);
  addCyl(barrel, 0.145, 0.145, 0.58, 12, 0, 0, -1.65, armorDark, Math.PI / 2);
  addCyl(barrel, 0.135, 0.12, 0.28, 12, 0, 0, -3.42, metalMat, Math.PI / 2);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0, -3.62);
  barrel.add(muzzle);

  return { group, turret, barrel, muzzle };
}
