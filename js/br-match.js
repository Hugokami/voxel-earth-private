import {newEconomyReceipt,matchCredits,formatCredits} from './economy-rules.js';
import {districtSigns} from './district-signs.js';
import {lootRenderer} from './loot-renderer.js';
import {ProfileGeometry} from './profile-geometry.js';
import {FieldGrid,fieldReachDistance} from './field-grid.js';
import {districts,islandSchedule,islandReplay} from './island-events.js';
import {placement,blocked as competitionBlocked} from './competition.js';
import {createBrCarBotImpact} from './br-car-bot-impact.js';
import {syncBrWeaponGlyph} from './br-weapon-hud.js';
import {placeMuzzleTracer,visualLaunchOffset,updateLaunchVisual} from './rendered-muzzle.js';
import * as THREE from 'three';
import { hash2 } from './world.js';
import {dropRoute} from './drop-route.js';
import {clampBrArea,meridianZone} from './br-meridian-east.js';
import { BR_WEAPONS, BR_THROWABLES, RARITIES, ATTACHMENTS, AMMO_TYPES, buildDetailedWeaponMesh } from './gunplay-models.js';
import {
  MED_ITEMS, createBRLoadout, getActiveWeapon, getEffectiveStats, getMagCapacity,
  canAutoPickup, pickupItem, startReload, tickReload, consumeAmmo,
  startHeal, tickHeal, tickBoost, applyArmorDamage
} from './br-loadout.js';
import { createZoneState, advanceZone, isOutsideZone, createStormExposure, tickPlayerStorm } from './br-zone.js';
import { createBRVehicleManager, createBrDriverLights, applyVehicleDamage, RARE_SPAWNS } from './br-vehicles.js';
import { createBRBotSystem } from './br-bots.js';

const LOOT_ZONES = [
  [12, 12, 55, 22],       // Downtown City
  [48, -32, 32, 14],      // Spawn houses
  [-180, 180, 32, 16],    // Military Armored Depot
  [-28, 30, 38, 14],      // Airport Hangar & Runway
  [92, 20, 32, 12],       // Harbor Pier
  [-210, -190, 56, 18],   // West Suburbs
  [210, -210, 56, 18],    // North-East District
  [-220, 45, 48, 14],     // West Village
  [220, 210, 56, 16],     // South-East City
  [0, -250, 52, 14],      // North Highway Plaza
  [0, 250, 52, 14]        // South Highway Plaza
];

const GUN_POOL_COMMON = ['m416', 'akm', 'scar_l', 'mp5', 'vector', 'm870', 'glock18'];
const GUN_POOL_RARE   = ['m416', 'akm', 'scar_l', 'mini14', 'kar98', 's12k', 'mp5'];
const GUN_POOL_EPIC   = ['awp', 'm249', 'kar98', 'mini14', 'rpg', 's12k'];
const ATT_POOL        = ['red_dot', 'scope_2x', 'scope_4x', 'scope_8x', 'suppressor', 'ext_mag', 'vert_grip'];

export function createBattleRoyaleController({
  scene, camera, audio, state, vehicles, carFleet, carColors, loadCarGLB, loadTransportGLB, loadTankGLB,
  interior,groundY,packedGround, raycastDir, isSolid, explodeAt, spawnParticle, awardCredits, showPrompt,
  train,pace,onToggleMap, getAimRay, tracerOrigin, visualTracerOrigin=tracerOrigin, releaseControls
}) {
  let active = false;
  let activeMap = null;
  const review=islandReplay();
  const mobile=matchMedia('(pointer:coarse)').matches;
  let schedule=[],front=null,delivery=null,nextFreight=0;
  const signs=districtSigns(scene);
  const landmarks=new THREE.Group();
  let quayWater=null;
  function showQuayWater(){
    if(!activeMap?.eastDistrict){if(quayWater)quayWater.visible=false;return;}
    if(!quayWater){
      const geo=new THREE.PlaneGeometry(126,102).rotateX(-Math.PI/2);
      const tint=[];
      for(const hex of [0x4f9bad,0x246a81,0x3f879f,0x174b62])new THREE.Color(hex).toArray(tint,tint.length);
      geo.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
      quayWater=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true}));
      quayWater.position.set(271,14.6,123);
      scene.add(quayWater);
    }
    quayWater.visible=true;
  }
  const box=new ProfileGeometry(),mat=new THREE.MeshStandardMaterial({roughness:.55,metalness:.25});
  const seasonal=new THREE.Group();
  landmarks.add(seasonal);
  const festivalMat=new THREE.MeshStandardMaterial({color:0xe99432});
  const ribbonMat=new THREE.MeshBasicMaterial({color:0xffefc2});
  function resetFestival(){
    seasonal.clear();
    if (activeMap) return;
    const season=Math.floor(Date.now()/7776000000)%4;
    const tint=[0xff8a4f,0x66ddff,0xff8ed3,0x70ffb2][season];
    festivalMat.color.setHex(tint);
    for(const d of districts)for(let i=0;i<5;i++){
      const a=i*Math.PI*.4+season*.45,x=d.x+19*Math.cos(a),z=d.z+19*Math.sin(a);
      const y=groundY(x,z);if(y<=16)continue;
      const group=new THREE.Group();
      const caseMesh=new THREE.Mesh(box,festivalMat),wrap=new THREE.Mesh(box,ribbonMat);
      caseMesh.scale.set(1.25,1.25,1.25);wrap.scale.set(.24,1.29,1.29);
      group.add(caseMesh,wrap);group.position.set(x,y+.625,z);seasonal.add(group);
    }
  }
  function checkCrates(driver){
    if(!driver||Math.abs(driver.speed)<6)return;
    for(const group of seasonal.children){
      if(!group.visible||group.position.distanceToSquared(driver.pos)>7)continue;
      group.visible=false;
      const {x,y,z}=group.position;
      for(let i=0;i<9;i++)spawnParticle(x,y,z,Math.cos(i)*3,2+i*.4,Math.sin(i)*3,.22,.5);
      driver.nitro=driver.spec.nitroCap;
      audio.playNoteBlock?.(16);showPrompt('Festival crate · Nitro restored',1.4);
    }
  }
  function buildDistricts(){
    resetFestival();showQuayWater();
    if (activeMap) { landmarks.visible = false; return; }
    if(landmarks.children.length>1){landmarks.visible=true;return;}
    scene.add(landmarks);
    districts.forEach((d,index)=>{
      const parts=[];
      const add=(x,y,z,w,h,l,c)=>parts.push([x,y,z,w,h,l,c]);
      const base=0x18324c;
      if(index===0){
        for(let i=-2;i<=2;i++){
          const height=26-Math.abs(i)*6;
          add(i*4,height/2,0,3,height,4,base);
          add(i*4,height,0,3.2,1,4.3,d.color);
        }
      }else if(index===1){
        add(0,13,0,3,26,3,base);
        for(let i=0;i<18;i++)add(Math.cos(i)*3,i*1.45+4,Math.sin(i)*3,4,1,4,d.color);
      }else if(index===2){
        for(let i=0;i<5;i++){
          add(0,4+i*5,0,15-i*2,1,15-i*2,d.color);
          add(0,2+i*5,0,9-i,4,9-i,base);
        }
      }else{
        for(const sign of [-1,1])add(8*sign,10,0,2,20,3,base);
        for(let i=0;i<24;i++)add(8*Math.cos(i*Math.PI/12),19+8*Math.sin(i*Math.PI/12),0,2.2,2.2,2.2,d.color);
      }
      const mesh=new THREE.InstancedMesh(box,mat,parts.length);
      parts.forEach(([x,y,z,w,h,l,c],i)=>{
        mesh.setMatrixAt(i,new THREE.Matrix4().makeScale(w,h,l).setPosition(x,y,z));
        mesh.setColorAt(i,new THREE.Color(c));
      });
      mesh.position.set(d.x,groundY(d.x,d.z),d.z);
      landmarks.add(mesh);
    });
  }
  function updateIsland(){
    if (activeMap) {
      review.record(state,botSys.bots,zone,matchTime);
      return;
    }
    const offer=schedule[0];
    if(offer&&matchTime>=offer.start){
      schedule.shift();
      const p=offer.kind==='Freight delivery'?train?.():null;
      if(offer.kind==='Weather front'){
        front={sky:offer.sky,until:matchTime+28};
        showPrompt(offer.sky+' front · 28 s',3);
      }else{
        const x=p?.x??offer.district.x,z=p?.z??offer.district.z;
        spawnSupplyDropCrate(x,z+5);
        delivery={x,z:z+5,until:matchTime+35};
        nextFreight=p?matchTime+5:0;
        showPrompt(p?'Freight run · Follow the gold marker':offer.district.name+' · Festival cache',3);
      }
      audio.playNoteBlock?.(14);
    }
    if(nextFreight&&matchTime>=nextFreight){
      const p=train?.();
      if(p&&Math.hypot(p.x-delivery.x,p.z-delivery.z)>15){
        spawnLootItem({kind:'med',medId:'medkit',qty:1,rarity:'rare',label:'Rail delivery'},p.x,p.z+5);
        delivery.x=p.x;delivery.z=p.z+5;
      }
      nextFreight=delivery.until-matchTime>15?matchTime+5:0;
    }
    if(front&&matchTime>front.until)front=null;
    if(delivery&&matchTime>delivery.until)delivery=null;
    review.record(state,botSys.bots,zone,matchTime);
  }
  function watch(dt,t){
    if(review.live&&botSys.aliveCount()>1){
      matchTime+=dt;
      advanceZone(zone,dt);
      botSys.update(dt,matchTime,{alive:false,x:state.px,y:state.py,z:state.pz},zone,[],()=>{},isOutsideZone,zone.dps,pace(),{progress:planeProgress,position:transportPlane.position});
    }
    review.update(dt,state,botSys.bots,zone,matchTime);
  }
  let phase = 'idle'; // 'plane' | 'skydive' | 'combat' | 'ended'
  let matchTime = 0, combatSince=null, matchReceipt=null;
  let matchSeed = 1;
  let loadout = createBRLoadout();
  let zone = createZoneState(1);
  let storm = createStormExposure();
  let scoped = false;
  let fireCooldown = 0;
  let recoil = 0;
  let planeProgress = 0;
  let dropStart = new THREE.Vector3(-430, 174, -280);
  let dropEnd = new THREE.Vector3(430, 174, 280);
  const pickups=lootRenderer(scene);
  const lootItems = [], grid = new FieldGrid(), models=new Map();
  const eye=new THREE.Vector3(), toward=new THREE.Vector3();
  let nearby=[],hudDelay=0,visibilityDelay=0;
  let projectiles = []; // rockets, thrown grenades, tank shells
  let smokes = [];
  let killFeed = [];
  let gunPings = [];
  let flashBlind = 0;
  let redZoneShellTimer = 0;
  let dmgFloats = [];
  let hitDirTime = 0, hitDirYaw = 0;
  let lastKfKey = '', lastLootKey = '', lastDropKey = '';

  function syncBodyClasses() {
    document.body.classList.toggle('br-in-plane', Boolean(active && phase === 'plane'));
    document.body.classList.toggle('br-skydiving', Boolean(active && phase === 'skydive'));
  }

  // 3D Transport Jet + Blue Zone Cylinder + Parachute
  const zoneGeo = new THREE.CylinderGeometry(1, 1, 220, 48, 1, true);
  const zoneMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
  const zoneWall = new THREE.Mesh(zoneGeo, zoneMat);
  zoneWall.visible = false;
  scene.add(zoneWall);

  const transportPlane = new THREE.Group();
  const transportModelSlot = new THREE.Group();
  transportPlane.add(transportModelSlot);
  const tpBodyMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.52, roughness: 0.34 });
  const tpWingMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.48, roughness: 0.38 });
  const tpGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.12 });
  const tpAccent = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const tpFus = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.55, 24, 14), tpBodyMat);
  tpFus.rotation.x = Math.PI / 2;
  transportModelSlot.add(tpFus);
  const tpNose = new THREE.Mesh(new THREE.ConeGeometry(1.75, 4.5, 14), tpBodyMat);
  tpNose.rotation.x = Math.PI / 2; tpNose.position.z = 14.2;
  transportModelSlot.add(tpNose);
  const tpCockpit = new THREE.Mesh(new THREE.SphereGeometry(1,16,10).scale(.95,.375,1.05), tpGlassMat);
  tpCockpit.position.set(0, 1.05, 11.4);
  transportModelSlot.add(tpCockpit);
  const tpWing = new THREE.Mesh(new ProfileGeometry(28, 0.36, 4.2), tpWingMat);
  tpWing.position.set(0, 0.85, -0.5);
  transportModelSlot.add(tpWing);
  const tpTailH = new THREE.Mesh(new ProfileGeometry(10.5, 0.28, 2.2), tpWingMat);
  tpTailH.position.set(0, 1.4, -10.6);
  transportModelSlot.add(tpTailH);
  const tpTailV = new THREE.Mesh(new ProfileGeometry(0.45, 5.2, 3.6), tpAccent);
  tpTailV.position.set(0, 3.2, -10.2);
  transportModelSlot.add(tpTailV);

  const navPort = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  navPort.position.set(16.8, 0.4, -4.6);
  const navStbd = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  navStbd.position.set(-16.8, 0.4, -4.6);
  const contrailMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const contrails = [];
  for (const [ex, ey, ez] of [[-10.2, -1.0, -2.6], [-5.8, -1.2, -0.4], [5.8, -1.2, -0.4], [10.2, -1.0, -2.6]]) {
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    glow.position.set(ex, ey, ez - 1.2);
    transportPlane.add(glow);
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 38), contrailMat);
    trail.rotation.x = Math.PI / 2;
    trail.position.set(ex, ey, ez - 21);
    transportPlane.add(trail);
    contrails.push(trail);
  }
  transportPlane.add(navPort, navStbd);
  transportPlane.visible = false;
  scene.add(transportPlane);

  let transportGLBLoaded = false;
  function ensureTransportGLB() {
    if (transportGLBLoaded || !loadTransportGLB) return;
    transportGLBLoaded = true;
    loadTransportGLB().then(glb => {
      if (!glb) return;
      const box = new THREE.Box3().setFromObject(glb);
      const center = new THREE.Vector3();
      box.getCenter(center);
      glb.position.set(-center.x, -center.y, -center.z);
      glb.traverse(o => {
        if (o.isMesh && o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          const cloned = mats.map(m => {
            const cm = m.clone();
            cm.side = THREE.DoubleSide;
            if (cm.color) {
              const lum = cm.color.r * 0.3 + cm.color.g * 0.59 + cm.color.b * 0.11;
              if (lum > 0.55) {
                cm.color.setHex(0x64748b);
                cm.metalness = Math.max(cm.metalness ?? 0.3, 0.45);
                cm.roughness = Math.min(cm.roughness ?? 0.5, 0.38);
              }
            }
            return cm;
          });
          o.material = Array.isArray(o.material) ? cloned : cloned[0];
          o.castShadow = true;
        }
      });
      transportModelSlot.clear();
      transportModelSlot.add(glb);
    }).catch(() => {});
  }
  ensureTransportGLB();

  // 10-cell curved tactical ram-air parafoil canopy + riser cables
  const playerChute = new THREE.Group();
  const chuteMatOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.58, metalness: 0.08 });
  const chuteMatSlate = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.12 });
  const chuteMatTrim = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const cellGeo = new ProfileGeometry(0.46, 0.20, 1.92);
  for (let i = 0; i < 10; i++) {
    const theta = ((i - 4.5) / 4.5) * 0.66;
    const cx = Math.sin(theta) * 3.15;
    const cy = 0.65 + Math.cos(theta) * 3.05;
    const mat = (i === 0 || i === 9) ? chuteMatTrim : (i % 2 === 0 ? chuteMatOrange : chuteMatSlate);
    const cell = new THREE.Mesh(cellGeo, mat);
    cell.position.set(cx, cy, 0);
    cell.rotation.z = -theta;
    cell.castShadow = true;
    playerChute.add(cell);
  }
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(new ProfileGeometry(0.06, 0.36, 1.85), chuteMatTrim);
    fin.position.set(sx * 1.68, 3.35, 0);
    fin.rotation.z = -sx * 0.65;
    playerChute.add(fin);
    for (const ax of [0.75, 1.48]) {
      for (const az of [-0.58, 0.58]) {
        const pTop = new THREE.Vector3(sx * ax, 3.55 - ax * 0.18, az);
        const pBot = new THREE.Vector3(sx * 0.26, 1.38, 0);
        const dir = pTop.clone().sub(pBot);
        const len = dir.length();
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 5), lineMat);
        cable.position.copy(pBot).addScaledVector(dir, 0.5);
        cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        playerChute.add(cable);
      }
    }
  }
  playerChute.visible = false;
  scene.add(playerChute);

  const beamGeo = new THREE.CylinderGeometry(0.11, 0.22, 2.8, 8, 1, true);
  const crateGeo = new THREE.CylinderGeometry(.42,.44,.46,12);
  const packGeo = new THREE.CapsuleGeometry(.16,.21,3,8).rotateZ(Math.PI/2);
  const rocketGeo = new ProfileGeometry(0.20, 0.20, 0.62);
  const smokeGeo = new THREE.SphereGeometry(1, 10, 8);
  const beamMats = {};
  for (const [k, r] of Object.entries(RARITIES)) {
    beamMats[k] = new THREE.MeshBasicMaterial({ color: r.hex, transparent: true, opacity: 0.48, depthWrite: false });
  }
  beamMats.deathbox = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.65, depthWrite: false });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.45, roughness: 0.45 });
  const supplyMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.4, roughness: 0.35, emissive: 0x7f1d1d, emissiveIntensity: 0.35 });
  const deathMat = new THREE.MeshStandardMaterial({ color: 0x166534, metalness: 0.35, roughness: 0.5, emissive: 0x14532d, emissiveIntensity: 0.3 });

  const vehMgr = createBRVehicleManager({ scene, carFleet, groundY, loadCarGLB, loadTankGLB });
  const driverLights=createBrDriverLights(scene,vehicles.car);

  let _hmTimer = 0, _kbTimer = 0;
  function triggerHitmarker(isHead = false, isVeh = false) {
    const hm = document.getElementById('br-hitmarker');
    if (!hm) return;
    hm.style.color = isHead ? '#facc15' : (isVeh ? '#38bdf8' : '#ffffff');
    hm.classList.add('show');
    clearTimeout(_hmTimer);
    _hmTimer = setTimeout(() => hm.classList.remove('show'), 120);
  }
  function triggerKillBanner(victimName, weaponName) {
    const kb = document.getElementById('br-kill-banner');
    if (!kb) return;
    kb.textContent = `ELIMINATED · ${victimName} (${weaponName})`;
    kb.classList.add('show');
    clearTimeout(_kbTimer);
    _kbTimer = setTimeout(() => kb.classList.remove('show'), 2100);
  }

  function addKillFeedEntry(entry) {
    if(entry.isPlayer){loadout.kills++;triggerKillBanner(entry.victim,entry.weapon);}
    killFeed.unshift({ ...entry, life: 5.5 });
    if (killFeed.length > 5) killFeed.length = 5;
  }

  function spawnFloatingDmg(worldPos, dmg, isHead = false) {
    dmgFloats.push({ pos: worldPos.clone(), dmg, isHead, life: 0.85, vy: 1.6 });
  }

  function spawnLootMesh(item, x, y, z) {
    const key=[item.kind,item.rarity,item.tier,item.sub,item.medId,item.isDeathbox,item.isSupply,item.isCrate].join('/');
    if(models.has(key)){
      const copy=models.get(key).clone();
      copy.position.set(x,y+.16,z);
      scene.add(copy);return copy;
    }
    const g = new THREE.Group();
    models.set(key,g);
    g.position.set(x, y + 0.16, z);
    const rKey = item.isDeathbox ? 'deathbox' : (item.rarity || (item.tier >= 3 ? 'mythic' : item.tier === 2 ? 'epic' : item.kind === 'attachment' ? 'rare' : 'common'));
    const b = new THREE.Mesh(beamGeo, beamMats[rKey] || beamMats.common);
    b.position.y = item.isSupply ? 1.4 : .48;
    if(!item.isSupply)b.scale.set(.18,.19,.18);
    g.add(b);
    if(item.isDeathbox){
      const shell=new THREE.Mesh(new THREE.CapsuleGeometry(.24,.42,4,12),crateMat);
      shell.rotation.z=Math.PI/2;shell.scale.z=1.18;shell.position.y=.09;g.add(shell);
      for(const x of [-.22,.22]){
        const strap=new THREE.Mesh(new THREE.TorusGeometry(.25,.032,6,16),deathMat);
        strap.rotation.y=Math.PI/2;strap.position.set(x,.09,0);strap.scale.x=1.18;g.add(strap);
      }
    }else if (item.isCrate || item.isSupply) {
      const mat=item.isSupply?supplyMat:crateMat;
      g.add(new THREE.Mesh(crateGeo, mat));
    } else if (item.kind === 'jetpack') {
      const jpM = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.25, emissive: 0x0ea5e9, emissiveIntensity: 0.22 });
      const nozzleM = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
      for (const sx of [-0.14, 0.14]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 10), jpM);
        tank.position.set(sx, 0.42, 0);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 8), nozzleM);
        cone.rotation.x = Math.PI; cone.position.set(sx, 0.08, 0);
        g.add(tank, cone);
      }
      const bridge = new THREE.Mesh(new ProfileGeometry(0.36, 0.18, 0.16), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.3 }));
      bridge.position.set(0, 0.45, 0);
      g.add(bridge);
    } else if (item.kind === 'weapon') {
      const carry=new THREE.Mesh(new THREE.CapsuleGeometry(.144,.64,4,10),crateMat);
      carry.rotation.z=Math.PI/2;g.add(carry);
      const rim=new THREE.TorusGeometry(.145,.022,5,10);
      for(const side of [-1,1]){
        const strap=new THREE.Mesh(rim,beamMats[rKey]||beamMats.common);
        strap.position.x=.26*side;strap.rotation.y=Math.PI/2;g.add(strap);
      }
    } else if (item.kind === 'med') {
      const medM = new THREE.MeshStandardMaterial({ color: item.medId === 'energy_drink' ? 0x06b6d4 : 0xf8fafc, roughness: 0.4 });
      const caseMesh=new THREE.Mesh(packGeo,medM);g.add(caseMesh);
      const stripe=new THREE.MeshBasicMaterial({color:0xdb4141});
      for(const angle of [0,Math.PI/2]){
        const bar=new THREE.Mesh(new ProfileGeometry(.18,.052,.012),stripe);
        bar.rotation.z=angle;bar.position.z=.163;g.add(bar);
      }
    } else if (item.kind === 'armor') {
      const armM = new THREE.MeshStandardMaterial({ color: item.tier >= 3 ? 0xf97316 : (item.tier === 2 ? 0x3b82f6 : 0x64748b), metalness: 0.55, roughness: 0.35 });
      g.add(new THREE.Mesh(item.sub === 'helmet' ? new THREE.SphereGeometry(0.28, 10, 8) : new ProfileGeometry(0.50, 0.44, 0.28), armM));
    } else {
      g.add(new THREE.Mesh(packGeo, crateMat));
    }
    scene.add(g);
    return g;
  }

  function spawnLootItem(item, x, z, yOverride = null, pack=null) {
    const y = yOverride !== null ? yOverride : groundY(x, z);
    const minValidY = activeMap ? (activeMap.waterY || 1) : 15;
    if (y <= minValidY && yOverride === null) return;
    const mesh=pack?.mesh ?? spawnLootMesh(item,x,y,z);
    mesh.visible=false;
    const entry={id:lootItems.length+1,x,y,z,item,mesh,pack,taken:false};
    if(!pack&&!item.isSupply){mesh.removeFromParent();pickups.register(entry);}
    grid.add(entry);
    lootItems.push(entry);
  }

  function populateIslandLoot(seed, mapCfg = null) {
    clearLoot();
    const zones = mapCfg?.lootZones?.length ? mapCfg.lootZones : LOOT_ZONES;
    let idx = 0, jetpackCount = 0;
    for (const [cx, cz, spread, count] of zones) {
      for (let i = 0; i < count; i++) {
        idx++;
        const rx = (hash2(seed + idx * 7, 101) - 0.5) * 2 * spread;
        const rz = (hash2(seed + idx * 11, 211) - 0.5) * 2 * spread;
        const x = Math.round(cx + rx);
        const z = Math.round(cz + rz);
        const roll = hash2(seed + idx * 17, 307);
        const rarRoll = hash2(seed + idx * 23, 401);
        const rarity = rarRoll > 0.91 ? 'mythic' : rarRoll > 0.72 ? 'epic' : rarRoll > 0.42 ? 'rare' : 'common';

        if (jetpackCount < 3 && rarRoll > 0.955) {
          jetpackCount++;
          spawnLootItem({ kind: 'jetpack', rarity: 'mythic', label: 'TACTICAL JETPACK (RARE)' }, x, z);
          continue;
        }
        let item;
        if (roll < 0.30) {
          const pool = rarity === 'mythic' || rarity === 'epic' ? GUN_POOL_EPIC : rarity === 'rare' ? GUN_POOL_RARE : GUN_POOL_COMMON;
          const wid = pool[Math.floor(hash2(seed + idx, 503) * pool.length) % pool.length];
          item = { kind: 'weapon', weaponId: wid, rarity, label: `${RARITIES[rarity].label} ${BR_WEAPONS[wid].name}` };
          spawnLootItem(item, x, z);
          const wSpec = BR_WEAPONS[wid];
          if (wSpec.ammo) {
            spawnLootItem({ kind: 'ammo', ammo: wSpec.ammo, qty: AMMO_TYPES[wSpec.ammo].pack, label: `${AMMO_TYPES[wSpec.ammo].name} Ammo` }, x + 1, z);
          }
          continue;
        } else if (roll < 0.52) {
          const keys = Object.keys(AMMO_TYPES);
          const ak = keys[Math.floor(hash2(seed + idx, 607) * (keys.length - 1))];
          item = { kind: 'ammo', ammo: ak, qty: AMMO_TYPES[ak].pack, rarity: 'common', label: `${AMMO_TYPES[ak].name} x${AMMO_TYPES[ak].pack}` };
        } else if (roll < 0.70) {
          const aid = ATT_POOL[Math.floor(hash2(seed + idx, 709) * ATT_POOL.length)];
          item = { kind: 'attachment', attId: aid, rarity: 'rare', label: ATTACHMENTS[aid].name };
        } else if (roll < 0.84) {
          const subs = ['helmet', 'vest', 'backpack'];
          const sub = subs[idx % 3];
          const tier = rarRoll > 0.84 ? 3 : rarRoll > 0.45 ? 2 : 1;
          item = { kind: 'armor', sub, tier, label: `${sub.toUpperCase()} Lv.${tier}` };
        } else if (roll < 0.94) {
          const meds = ['bandage', 'first_aid', 'medkit', 'energy_drink'];
          const mid = meds[Math.floor(hash2(seed + idx, 811) * meds.length)];
          item = { kind: 'med', medId: mid, qty: mid === 'bandage' ? 3 : 1, rarity: mid === 'medkit' ? 'epic' : 'rare', label: MED_ITEMS[mid].name };
        } else {
          const ths = ['frag', 'smoke', 'flash'];
          const tid = ths[idx % 3];
          item = { kind: 'throwable', throwId: tid, qty: 2, rarity: 'rare', label: BR_THROWABLES[tid].name };
        }
        spawnLootItem(item, x, z);
      }
    }
    // Guarantee 1 rare Jetpack spawn at a secondary POI so players can discover it cleanly
    if (jetpackCount === 0 && zones.length) {
      const jpZone = zones[seed % zones.length];
      spawnLootItem({ kind: 'jetpack', rarity: 'mythic', label: 'TACTICAL JETPACK (RARE)' }, jpZone[0] + 6, jpZone[1] - 6);
    }
    if (!mapCfg || mapCfg.interiorLootSpots?.length) {
      // Indoor multi-floor PUBG compound & depot loot
      const indoorSpots = mapCfg?.interiorLootSpots?.length ? mapCfg.interiorLootSpots : [
        [-198, 164, 21.1, 'weapon', 'kar98', 'epic'], [-162, 196, 21.1, 'weapon', 'm416', 'epic'],
        [-205, 201, 31.1, 'weapon', 'awp', 'mythic'], [-155, 157, 31.1, 'armor', 'vest', 3],
        [-180, 170, 21.1, 'med', 'first_aid', 'epic'], [20, 20, 21.1, 'weapon', 'scar_l', 'rare'],
        [-236, -236, 21.1, 'weapon', 'akm', 'rare'], [236, -236, 21.1, 'armor', 'helmet', 3],
        [-236, 236, 21.1, 'weapon', 'mini14', 'epic'], [236, 236, 21.1, 'weapon', 'vector', 'rare']
      ];
      for (const [cellX,cellZ,iy,kind,arg,rar] of indoorSpots) {
        const ix=cellX+.5,iz=cellZ+.5;
        if (kind === 'jetpack') {
          jetpackCount++;
          spawnLootItem({ kind: 'jetpack', rarity: 'mythic', label: 'TACTICAL JETPACK (COMPOUND)' }, ix, iz, iy);
        } else if (kind === 'weapon') {
          spawnLootItem({ kind: 'weapon', weaponId: arg, rarity: rar, label: `${RARITIES[rar].label} ${BR_WEAPONS[arg].name}` }, ix, iz, iy);
          const ak = BR_WEAPONS[arg].ammo;
          if (ak) spawnLootItem({ kind: 'ammo', ammo: ak, qty: AMMO_TYPES[ak].pack * 2, rarity: 'rare', label: `${AMMO_TYPES[ak].name} x${AMMO_TYPES[ak].pack * 2}` }, ix + 1, iz, iy);
        } else if (kind === 'armor') {
          spawnLootItem({ kind: 'armor', sub: arg, tier: rar, rarity: rar >= 3 ? 'mythic' : 'epic', label: `Lv.${rar} ${arg.toUpperCase()}` }, ix, iz, iy);
        } else if (kind === 'med') {
          spawnLootItem({ kind: 'med', medId: arg, rarity: rar, label: MED_ITEMS[arg].name }, ix, iz, iy);
        }
      }
    }
  }

  function clearLoot() {
    pickups.clear();grid.cells.clear();nearby=[];lastLootKey='reset';visibilityDelay=hudDelay=0;
    while (lootItems.length) {
      const it = lootItems.pop();
      it.mesh?.removeFromParent();
    }
  }

  function spawnDeathCrate(x, y, z, weaponId, tier) {
    const items = [
      { kind: 'weapon', weaponId, rarity: tier >= 2 ? 'rare' : 'common', isCrate: true, label: `${BR_WEAPONS[weaponId]?.name || 'M416'} (Crate)` },
      { kind: 'armor', sub: 'vest', tier, isCrate: true, label: `Armor Vest Lv.${tier}` },
      { kind: 'med', medId: 'first_aid', qty: 1, rarity: 'rare', isCrate: true, label: 'First Aid Kit' }
    ];
    const ammo=BR_WEAPONS[weaponId]?.ammo;
    if(ammo)items.push({kind:'ammo',ammo,qty:45,label:AMMO_TYPES[ammo].name+' ×45'});
    const floor=groundY(x,z,y);
    if(floor<=y+1)y=floor;
    const pack={mesh:spawnLootMesh({isDeathbox:true},x,y,z),left:items.length};
    for(const item of items)spawnLootItem(item,x,z,y,pack);
  }

  const carBotImpact=createBrCarBotImpact(),impactPoint=new THREE.Vector3(),impactDir=new THREE.Vector3();
  const carBotHooks={occluded:carBotCovered,onContact:hitBotWithCar};
  const botSys = createBRBotSystem({
    scene, interior,groundY, raycastDir, audio, spawnParticle,
    onKillFeed: addKillFeedEntry,
    onGunshotPing: (x, z, id) => {
      const ex = gunPings.find(p => p.id === id);
      if (ex) { ex.x = x; ex.z = z; ex.life = 1.6; }
      else gunPings.push({ id, x, z, life: 1.6 });
    },
    onSpawnDeathCrate: spawnDeathCrate
  });

  function carBotCovered(from,to){
    impactPoint.set(from.x,from.y+.64,from.z);
    impactDir.set(to.x-from.x,to.y-from.y+.06,to.z-from.z);
    const length=impactDir.length();
    return length>.05&&!!raycastDir(impactPoint,impactDir.multiplyScalar(1/length),length-.04);
  }
  function hitBotWithCar(bot,points){
    const hp=bot.hp;
    botSys.damageBot(bot,points,0,0,'YOU','CAR IMPACT',true);
    const dealt=hp-bot.hp;
    if(dealt<=0)return;
    loadout.damageDealt+=dealt;
    impactPoint.copy(bot.pos);impactPoint.y+=.8;
    spawnFloatingDmg(impactPoint,dealt);
    triggerHitmarker(false,true);
  }

  function spawnSupplyDropCrate(x, z) {
    const y = groundY(x, z);
    const mythicGuns = ['awp', 'm249', 'rpg'];
    const wid = mythicGuns[zone.airDrops.length % mythicGuns.length];
    spawnLootItem({ kind: 'weapon', weaponId: wid, rarity: 'mythic', isCrate: true, isSupply: true, label: `AIRDROP MYTHIC ${BR_WEAPONS[wid].name}` }, x, z, y);
    spawnLootItem({ kind: 'armor', sub: 'helmet', tier: 3, isCrate: true, isSupply: true, label: 'AIRDROP Helmet Lv.3' }, x + 1.2, z, y);
    spawnLootItem({ kind: 'armor', sub: 'vest', tier: 3, isCrate: true, isSupply: true, label: 'AIRDROP Armor Lv.3' }, x - 1.2, z, y);
    spawnLootItem({ kind: 'med', medId: 'medkit', qty: 1, rarity: 'mythic', isCrate: true, isSupply: true, label: 'AIRDROP Medkit' }, x, z + 1.2, y);
    if (Math.random() < 0.35) {
      spawnLootItem({ kind: 'jetpack', rarity: 'mythic', isSupply: true, label: 'AIRDROP TACTICAL JETPACK' }, x, z - 1.2, y);
    }
    showPrompt('SUPPLY DROP LANDED — CHECK MINIMAP GOLD CRATE!', 3.2);
  }

  function startMatch(seed = Math.floor(Math.random() * 99999) + 1, mapCfg = null) {
    carBotImpact.reset();
    active = true;
    activeMap = mapCfg;signs(mapCfg);
    phase = 'plane';
    matchTime = 0;
    combatSince=null;matchReceipt=newEconomyReceipt();
    matchSeed = seed;
    schedule = mapCfg ? [] : islandSchedule(seed); front = delivery = null; nextFreight = 0;
    state.timeOfDay = [.34,.46,.57,.68][seed%4]; state.flyMode = false;state.swimming=false;state.swimEnergy=100;state.slideTimer=0;state.onGround=false;state.eyeOffset=0;
    review.reset(); buildDistricts();
    scoped = false;
    setScopedUI(false);
    fireCooldown = 0;
    recoil = 0;
    loadout = createBRLoadout();
    zone = createZoneState(seed, mapCfg?.zoneStartR || 520, meridianZone(mapCfg,packedGround));
    storm = createStormExposure();
    killFeed = [];
    gunPings = [];
    smokes = [];
    dmgFloats = [];
    flashBlind = 0;
    lastKfKey = '';
    lastLootKey = '';
    lastDropKey = '';
    ensureTransportGLB();
    while (projectiles.length) { projectiles.pop().mesh?.removeFromParent(); }

    const route=dropRoute(seed,mapCfg);
    dropStart.fromArray(route.start);
    dropEnd.fromArray(route.end);
    const flightY=dropStart.y;
    planeProgress=route.progress;
    transportPlane.visible = true;
    transportPlane.position.lerpVectors(dropStart, dropEnd, planeProgress);
    transportPlane.lookAt(dropEnd);
    zoneWall.visible = true;
    playerChute.visible = false;

    const rareSet = mapCfg?.rareSpawns || RARE_SPAWNS;
    if(vehicles.boat)vehicles.boat.mesh.visible=false;
    for(const craft of [vehicles.plane,vehicles.heli])if(craft)craft.mesh.visible=true;
    if (vehicles.plane) {
      vehicles.plane.pos.set(rareSet.plane.x, rareSet.plane.y, rareSet.plane.z);
      vehicles.plane.yaw = rareSet.plane.yaw; vehicles.plane.speed = 0; vehicles.plane.hp = rareSet.plane.maxHp; vehicles.plane.maxHp = rareSet.plane.maxHp; vehicles.plane.destroyed = false;
    }
    if (vehicles.heli) {
      vehicles.heli.pos.set(rareSet.heli.x, rareSet.heli.y, rareSet.heli.z);
      vehicles.heli.yaw = rareSet.heli.yaw; vehicles.heli.speed = 0; vehicles.heli.hp = rareSet.heli.maxHp; vehicles.heli.maxHp = rareSet.heli.maxHp; vehicles.heli.destroyed = false;
    }
    if (vehicles.car) {
      vehicles.car.hp = 380; vehicles.car.maxHp = 380; vehicles.car.destroyed = false; vehicles.car.speed = 0;
      if (vehicles.car.mesh) vehicles.car.mesh.visible = false;
    }

    vehMgr.spawnParkedCars(mapCfg);
    driverLights.sync();
    populateIslandLoot(seed, mapCfg);
    botSys.spawnMatchBots(29, seed, mapCfg,true);

    state.px = transportPlane.position.x;
    state.py = flightY;
    state.pz = transportPlane.position.z;
    state.vx = state.vy = state.vz = 0;
    state.yaw = Math.atan2(-(dropEnd.x - dropStart.x), -(dropEnd.z - dropStart.z));
    state.pitch = -0.35;
    state.camFirstPerson = false;
    state.orbitYaw = state.yaw;
    state.orbitPitch = 0.26;
    syncBodyClasses();
    showPrompt((mapCfg?.name || 'ISLAND') + ' · Press SPACE / E or Tap EJECT to drop', 3.4);
    syncUI();
  }

  function stopMatch() {
    carBotImpact.reset();
    active = false;
    landmarks.visible=false;if(quayWater)quayWater.visible=false;signs(null);
    for(const s of smokes)s.mesh.removeFromParent();
    for(const s of localTracers)s.mesh.removeFromParent();
    localTracers.length=smokes.length=0;
    phase = 'idle';
    setKit(false);
    scoped = false;
    syncBodyClasses();
    setScopedUI(false);
    zoneWall.visible = false;
    transportPlane.visible = false;
    playerChute.visible = false;
    vehMgr.clear();
    driverLights.release();
    clearLoot();
    botSys.clear();
    while (projectiles.length) projectiles.pop().mesh?.removeFromParent();
    document.getElementById('br-result-modal')?.classList.remove('open');
  }

  function ejectFromPlane(quickDrop = false) {
    if (!active || phase !== 'plane') return false;
    const zones = activeMap?.lootZones?.length ? activeMap.lootZones : LOOT_ZONES;
    if (quickDrop) {
      const poi = zones[Math.floor(Math.random() * zones.length)];
      const parked=[...vehMgr.vehicles,vehicles.plane,vehicles.heli].filter(v=>v?.pos);
      let gx=poi[0],gz=poi[1],best=-Infinity;
      for(let i=0;i<24;i++){
        const a=i*2.4,r=2+Math.sqrt(i)*2.2;
        const x=poi[0]+Math.sin(a)*r,z=poi[1]+Math.cos(a)*r,y=groundY(x,z);
        if(y<=(activeMap?.waterY??15))continue;
        const clearance=parked.reduce((d,v)=>Math.min(d,Math.hypot(x-v.pos.x,z-v.pos.z)-(v.type==='car'?4:9)),Infinity);
        const score=Math.min(4,clearance)-Math.abs(groundY(x+1,z)-y)-Math.abs(groundY(x,z+1)-y);
        if(score>best){gx=x;gz=z;best=score;}
        if(score>=3)break;
      }
      state.px = gx;
      state.pz = gz;
      state.py = groundY(gx, gz) + 0.12;
      phase = 'combat';
      combatSince=matchTime;
      // The remaining passengers still need the transport after quick drop.
      playerChute.visible = false;
      state.camFirstPerson = true;
      showPrompt(activeMap?.name || 'Touchdown',1.45);
    } else {
      phase = 'skydive';
      state.px = transportPlane.position.x;
      state.pz = transportPlane.position.z;
      state.py = Math.max(82, transportPlane.position.y - 10);
      state.vy = -12;
      playerChute.visible = false;
      playerChute.rotation.z = 0;
      showPrompt(mobile?'Steer to land · Tap Open chute':'Steer to land · Space opens chute',2.6);
    }
    syncBodyClasses();
    syncUI();
    return true;
  }

  function deployChuteNow() {
    if (!active || phase !== 'skydive' || playerChute.visible) return false;
    playerChute.visible = true;audio.foley?.('fabric');
    showPrompt('PARACHUTE DEPLOYED', 1.4);
    syncUI();
    return true;
  }

  function setScopedUI(val) {
    scoped = Boolean(val);
    const w = getActiveWeapon(loadout);
    const scId = w?.attachments?.scope;
    const is8x = scId === 'scope_8x' || scId === 'scope_4x';
    document.getElementById('sniper-scope')?.classList.toggle('open', scoped && is8x);
    document.body.classList.toggle('sniper-scoped', scoped && is8x);
  }

  function toggleADS() {
    if (!active || phase !== 'combat') return false;
    const w = getActiveWeapon(loadout);
    if (!w || w.id === 'katana') { setScopedUI(false); return false; }
    setScopedUI(!scoped);
    audio.playRedstoneClick?.();
    syncUI();
    return scoped;
  }

  function getTargetFov(baseFov, isSprinting, carRatio, planeRatio) {
    if (active && phase === 'combat' && scoped) {
      const st = getEffectiveStats(getActiveWeapon(loadout));
      return st ? st.zoomFov : 48;
    }
    let extra = 0;
    if (isSprinting) extra += 4;
    if (carRatio > 0) extra += carRatio * 10;
    if (planeRatio > 0) extra += planeRatio * 12;
    return baseFov + extra;
  }

  function hurtPlayer(rawDmg, isHead, srcX, srcZ, attackerName, weaponName) {
    if (!active || phase === 'ended' || loadout.hp <= 0) return;
    const dmg = applyArmorDamage(loadout, rawDmg, isHead);
    audio.playBump?.();
    const hv = document.getElementById('hit-vignette');
    if (hv) { hv.classList.add('flash'); setTimeout(() => hv.classList.remove('flash'), 180); }
    if (Number.isFinite(srcX) && Number.isFinite(srcZ)) {
      hitDirTime = 1.2;
      hitDirYaw = Math.atan2(srcX - state.px, srcZ - state.pz);
    }
    if (loadout.hp <= 0) {
      endMatch(false, attackerName || 'STORM ZONE', weaponName || '');
    }
    syncUI();
  }

  function explodeVehicleAt(veh, ejectCallback) {
    if (!veh) return;
    vehMgr.scorch(veh);
    explodeAt?.(veh.pos.x, veh.pos.y + 1, veh.pos.z, 5.5, 0);
    audio.playExplosion?.();
    for (let k = 0; k < 22; k++) {
      spawnParticle(veh.pos.x, veh.pos.y + 1.2, veh.pos.z, (Math.random() - 0.5) * 14, 2 + Math.random() * 9, (Math.random() - 0.5) * 14, 0.9, 0.85);
    }
    const radSq = (veh.blastRadius || 12) ** 2;
    const pDistSq = (state.px - veh.pos.x) ** 2 + (state.pz - veh.pos.z) ** 2;
    if (ejectCallback?.(veh)) {
      hurtPlayer(veh.riderDmg || 95, false, veh.pos.x, veh.pos.z, 'VEHICLE EXPLOSION', veh.name);
    } else if (pDistSq < radSq) {
      const f = 1 - Math.sqrt(pDistSq) / (veh.blastRadius || 12);
      hurtPlayer(Math.round((veh.blastDmg || 80) * f), false, veh.pos.x, veh.pos.z, 'VEHICLE EXPLOSION', veh.name);
    }
    for (const b of botSys.bots) {
      if (!b.alive) continue;
      const bds = (b.pos.x - veh.pos.x) ** 2 + (b.pos.z - veh.pos.z) ** 2;
      if (bds < radSq) {
        const f = 1 - Math.sqrt(bds) / (veh.blastRadius || 12);
        botSys.damageBot(b, Math.round(120 * f), 0, 0, 'YOU', 'VEHICLE BLAST', true);
      }
    }
  }

  function damageVehicleById(veh, rawDmg, ejectCallback) {
    const res = applyVehicleDamage(veh, rawDmg);
    if (res.exploded) explodeVehicleAt(veh, ejectCallback);
    return res;
  }

  function selectSlot(slotKey) {
    if (!loadout.slots[slotKey] && slotKey !== 'melee') return;
    loadout.activeSlot = slotKey;
    loadout.reloading = null;
    setScopedUI(false);
    syncUI();
    return getActiveWeapon(loadout);
  }

  function throwActiveGrenade() {
    const tid = loadout.activeThrowable;
    if (!loadout.throwables[tid] || loadout.throwables[tid] <= 0) {
      showPrompt('NO GRENADES AVAILABLE', 1.2);
      return false;
    }
    loadout.throwables[tid] -= 1;
    const ray = getAimRay();
    const spec = BR_THROWABLES[tid];
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshStandardMaterial({ color: spec.color, metalness: 0.4, roughness: 0.4 }));
    mesh.position.copy(ray.origin).addScaledVector(ray.direction, 0.9);
    scene.add(mesh);
    projectiles.push({
      kind: 'grenade', tid, mesh,
      vel: ray.direction.clone().multiplyScalar(22).add(new THREE.Vector3(0, 5.5, 0)),
      fuse: spec.fuse
    });
    audio.playSwordSwing?.();
    syncUI();
    return true;
  }

  function fireActiveWeapon(extraVehicles = [], ejectCallback = null) {
    if (!active || phase !== 'combat' || loadout.reloading || loadout.healing || fireCooldown > 0) return false;
    const inst = getActiveWeapon(loadout);
    if (!inst) return false;
    const stats = getEffectiveStats(inst);
    if (!stats) return false;

    if (inst.id === 'katana' || stats.kind === 'melee') {
      fireCooldown = stats.cooldown;
      state.handSwing = 1.0;
      audio.playSwordSwing?.();
      const ray = getAimRay();
      for (const b of botSys.bots) {
        if (!b.alive) continue;
        const dx = b.pos.x - ray.origin.x, dy = (b.pos.y + 1) - ray.origin.y, dz = b.pos.z - ray.origin.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq > stats.range * stats.range) continue;
        botSys.damageBot(b, stats.damage, ray.direction.x * 7, ray.direction.z * 7, 'YOU', stats.name, true);
        loadout.damageDealt += stats.damage;
        spawnFloatingDmg(b.pos.clone().setY(b.pos.y + 1.8), stats.damage, false);
        triggerHitmarker(false, false);

      }
      return true;
    }

    const ammoRes = consumeAmmo(loadout);
    if (!ammoRes.ok) {
      if (!loadout.reloading && (loadout.ammo[stats.ammo] || 0) > 0) {
        startReload(loadout);
        showPrompt('RELOADING...', 1.1);
      } else {
        showPrompt(`OUT OF ${AMMO_TYPES[stats.ammo]?.name || ''} AMMO!`, 1.2);
      }
      syncUI();
      return false;
    }

    fireCooldown = stats.cooldown;
    recoil = Math.min(0.14, recoil + stats.recoil);
    state.handSwing = 1.0;
    state.pitch = Math.min(1.45, state.pitch + stats.recoil * (scoped ? 0.35 : 0.65));
    audio.playGunshot?.(stats.sfx||stats.cat,stats.silent?.24:1);

    const ray = getAimRay();
    if (stats.kind === 'rpg') {
      const rMesh = new THREE.Mesh(rocketGeo, new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      rMesh.position.copy(tracerOrigin());
      rMesh.lookAt(rMesh.position.clone().add(ray.direction));
      scene.add(rMesh);
      const simulation=rMesh.position.clone(),visual=visualLaunchOffset(simulation,visualTracerOrigin(stats.id));
      updateLaunchVisual(rMesh.position,simulation,visual,0);
      projectiles.push({ kind: 'rocket', mesh: rMesh, pos:simulation, visual, vel: ray.direction.clone().multiplyScalar(58), life: 3.5, dmg: stats.damage, ejectCallback });
      if (ammoRes.emptyAfter) startReload(loadout);
      syncUI();
      return true;
    }

    const origin = ray.origin.clone();
    let impact='';
    const startPt=visualTracerOrigin(stats.id);
    for (let p = 0; p < (stats.pellets || 1); p++) {
      const dir = ray.direction.clone();
      const sp = stats.spread * (scoped ? 0.35 : 1.0);
      if (sp > 0) {
        dir.x += (Math.random() - 0.5) * sp;
        dir.y += (Math.random() - 0.5) * sp;
        dir.z += (Math.random() - 0.5) * sp;
        dir.normalize();
      }
      const vox = raycastDir(origin, dir, stats.range);
      const maxD = vox ? vox.dist : stats.range;
      const botHit = botSys.raycast(origin, dir, maxD);
      const vehHit = vehMgr.raycast(origin, dir, botHit ? botHit.dist : maxD, extraVehicles);

      if (vehHit && (!botHit || vehHit.dist <= botHit.dist)) {
        if(impact!=='hit')impact='metal';
        const res = damageVehicleById(vehHit.veh, Math.round(stats.damage * 0.9), ejectCallback);
        spawnFloatingDmg(vehHit.point, Math.round(stats.damage * 0.9), false);
        triggerHitmarker(false, true);
        for (let k = 0; k < 4; k++) spawnParticle(vehHit.point.x, vehHit.point.y, vehHit.point.z, (Math.random() - 0.5) * 4, 1 + Math.random() * 3, (Math.random() - 0.5) * 4, 0.35, 0.3);
        spawnTracerLine(startPt, vehHit.point,dir);
        if (res.exploded) showPrompt(`${vehHit.veh.name} DESTROYED!`, 2.0);
      } else if (botHit) {
        const dmg = Math.round(stats.damage * (botHit.isHead ? stats.headshotMult : 1));
        loadout.damageDealt += dmg;
        botSys.damageBot(botHit.bot, dmg, dir.x * 5, dir.z * 5, 'YOU', stats.name, true);
        spawnFloatingDmg(botHit.point, dmg, botHit.isHead);
        triggerHitmarker(botHit.isHead, false);
        const ch = document.getElementById('crosshair');
        if (ch) { ch.classList.add('hit'); clearTimeout(ch._ht); ch._ht = setTimeout(() => ch.classList.remove('hit'), 110); }
        impact='hit';

        spawnTracerLine(startPt, botHit.point,dir);
      } else {
        const endPt = origin.clone().addScaledVector(dir, maxD);
        spawnTracerLine(startPt, endPt,dir);
        if(vox){
          impact||='surface';
          spawnParticle(vox.hit[0]+.5,vox.hit[1]+.5,vox.hit[2]+.5,-dir.x*2,1.8,-dir.z*2,.3,.25);
        }
      }
    }
    if(impact)audio.playImpact?.(impact,impact==='surface'?.43:.69);

    if (ammoRes.emptyAfter) startReload(loadout);
    syncUI();
    return true;
  }

  function fireTankCannon(tank, aimOrigin, aimDir, ejectCallback) {
    if (!tank || tank.destroyed || tank.cannonCd > 0) return false;
    tank.cannonCd = 1.45;
    tank.recoil = 1.0;
    audio.playGunshot?.('rpg');
    const rMesh = new THREE.Mesh(rocketGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    rMesh.scale.setScalar(1.35);
    rMesh.position.copy(aimOrigin).addScaledVector(aimDir, 2.2);
    scene.add(rMesh);
    projectiles.push({ kind: 'rocket', mesh: rMesh, vel: aimDir.clone().multiplyScalar(68), life: 3.5, dmg: 190, ejectCallback });
    return true;
  }

  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 });
  const localTracers = [], spareLines=[],lineGeo=new ProfileGeometry(.032,.032,1);
  function spawnTracerLine(start,end,direction){
    if(!start)return;
    const m=spareLines.pop()||new THREE.Mesh(lineGeo,tracerMat);
    if(!placeMuzzleTracer(m,start,end,direction)){spareLines.push(m);return;}
    scene.add(m);
    localTracers.push({ mesh: m, life: 0.07 });
  }

  function triggerBlast(x, y, z, radius, maxDmg, label, ejectCallback) {
    explodeAt?.(x, y, z, 3.5, 0);
    audio.playExplosion?.();
    for (let k = 0; k < 16; k++) spawnParticle(x, y + 0.5, z, (Math.random() - 0.5) * 10, 2 + Math.random() * 6, (Math.random() - 0.5) * 10, 0.7, 0.7);
    const rSq = radius * radius;
    for (const b of botSys.bots) {
      if (!b.alive) continue;
      const dSq = (b.pos.x - x) ** 2 + (b.pos.z - z) ** 2;
      if (dSq < rSq) {
        const dmg = Math.round(maxDmg * (1 - Math.sqrt(dSq) / radius));
        loadout.damageDealt += dmg;
        botSys.damageBot(b, dmg, 0, 0, 'YOU', label, true);
      }
    }
    const allVehs = [...vehMgr.vehicles, vehicles.car, vehicles.plane, vehicles.heli].filter(v => v && !v.destroyed && v.mesh?.visible);
    for (const v of allVehs) {
      const dSq = (v.pos.x - x) ** 2 + (v.pos.z - z) ** 2;
      if (dSq < rSq) damageVehicleById(v, Math.round(maxDmg * 2.2), ejectCallback);
    }
    const pDSq = (state.px - x) ** 2 + (state.pz - z) ** 2;
    if (pDSq < rSq) {
      const dmg = Math.round(maxDmg * 0.65 * (1 - Math.sqrt(pDSq) / radius));
      hurtPlayer(dmg, false, x, z, 'YOU', label);
    }
  }

  function findNearestEnterable(px, pz) {
    let best = null, bestDSq = 28;
    for (const v of vehMgr.vehicles) {
      if (v.destroyed||Math.abs(v.pos.y-state.py)>4) continue;
      const dSq = (v.pos.x - px) ** 2 + (v.pos.z - pz) ** 2;
      if (dSq < bestDSq) { bestDSq = dSq; best = v; }
    }
    return best;
  }

  function lootInSight(it){
    toward.set(it.x,it.y+.32,it.z).sub(eye);
    const len=toward.length();
    return len<.3||!raycastDir(eye,toward.normalize(),len-.12);
  }

  function tapNearbyLoot(it){
    if(!it||!active||phase!=='combat'||state.mode!=='foot'||loadout.hp<=0||
      competitionBlocked()||document.getElementById('tactical-map-modal')?.classList.contains('open')||
      lootItems[it.id-1]!==it||fieldReachDistance(it,state.px,state.py,state.pz)===Infinity)return;
    eye.set(state.px,state.py+1.2,state.pz);
    if(lootInSight(it))collectLootItem(it,true);
  }

  function updateLoot(dt){
    visibilityDelay-=dt;
    if(visibilityDelay<=0){
      visibilityDelay=.22;
      for(const it of lootItems)if(!it.taken)
        pickups.show(it,(it.x-state.px)**2+(it.z-state.pz)**2<(it.item.isSupply?32400:4096));
      pickups.flush();
    }
    if(hudDelay>0)return;
    eye.set(state.px,state.py+1.2,state.pz);
    nearby=grid.nearby(state.px,state.py,state.pz,lootInSight);
    for(const it of nearby)if(canAutoPickup(loadout,it.item))collectLootItem(it,false);
  }

  function collectLootItem(it, manual = false) {
    if (!it || it.taken) return null;
    const msg = pickupItem(loadout, it.item, manual);
    if (!msg) return null;
    it.taken = true;
    if(it.parts){pickups.show(it,false);pickups.flush();}
    else if(!it.pack||--it.pack.left===0)it.mesh.removeFromParent();
    audio.playRedstoneClick?.();
    if(!manual)return msg;
    showPrompt(`PICKED UP ${msg}`, 1.3);
    syncUI();
    return msg;
  }

  function endMatch(victory, killerName = '', killerWeapon = '') {
    if (phase === 'ended') return;
    const wasCombat=phase==='combat';
    phase = 'ended';
    scoped = false;
    setScopedUI(false);
    releaseControls?.();
    if (document.pointerLockElement) document.exitPointerLock();
    const rank = placement(victory,botSys.aliveCount());
    const settlement={mode:'br',receipt:matchReceipt,finished:true,combat:wasCombat,combatTime:combatSince===null?0:matchTime-combatSince,
      rank,kills:loadout.kills,time:matchTime};
    const creditsEarned=matchCredits(settlement);
    document.getElementById('watch-island').hidden=victory;
    audio.playNoteBlock?.(victory?22:4);
    const reward=creditsEarned?awardCredits?.(creditsEarned,settlement):'+0 CR';

    const modal = document.getElementById('br-result-modal');
    if (modal) {
      document.getElementById('br-res-title').textContent = victory ? 'VICTORY ROYALE · #1' : `ELIMINATED · #${rank} / 30`;
      document.getElementById('br-res-sub').textContent = victory
        ? 'Last survivor in '+(activeMap?.name||'the region')
        : `Eliminated by ${killerName}${killerWeapon ? ` (${killerWeapon})` : ''}`;
      document.getElementById('br-res-kills').textContent = String(loadout.kills);
      document.getElementById('br-res-dmg').textContent = String(loadout.damageDealt);
      document.getElementById('br-res-time').textContent = `${Math.floor(matchTime / 60)}:${String(Math.floor(matchTime % 60)).padStart(2, '0')}`;
      document.getElementById('br-res-credits').textContent = reward??('+'+formatCredits(creditsEarned));
      modal.classList.add('open');
    }
  }

  function update(dt, time, curMode, ridingVeh, ejectCallback, clampBounds, inputMove) {
    if (!active || phase === 'ended') return;
    matchTime += dt;
    updateIsland();
    if(curMode==='car')checkCrates(vehicles.car);
    fireCooldown = Math.max(0, fireCooldown - dt);
    recoil = Math.max(0, recoil - dt * 0.45);
    flashBlind = Math.max(0, flashBlind - dt);
    hitDirTime = Math.max(0, hitDirTime - dt);

    // Tracers & killfeed decay
    for (let i = localTracers.length - 1; i >= 0; i--) {
      localTracers[i].life -= dt;
      if (localTracers[i].life <= 0) { spareLines.push(localTracers[i].mesh.removeFromParent()); localTracers.splice(i, 1); }
    }
    for (let i = gunPings.length - 1; i >= 0; i--) {
      gunPings[i].life -= dt;
      if (gunPings[i].life <= 0) gunPings.splice(i, 1);
    }
    for (let i = killFeed.length - 1; i >= 0; i--) {
      killFeed[i].life -= dt;
      if (killFeed[i].life <= 0) killFeed.splice(i, 1);
    }
    for (let i = dmgFloats.length - 1; i >= 0; i--) {
      dmgFloats[i].life -= dt;
      dmgFloats[i].pos.y += dmgFloats[i].vy * dt;
      if (dmgFloats[i].life <= 0) dmgFloats.splice(i, 1);
    }
    for (let i = smokes.length - 1; i >= 0; i--) {
      smokes[i].life -= dt;
      if (smokes[i].life <= 0) { smokes[i].mesh.removeFromParent(); smokes.splice(i, 1); }
    }

    // Zone update + Blue Zone cylinder
    const zEvt = advanceZone(zone, dt);
    if (zEvt.airDrop) spawnSupplyDropCrate(zEvt.airDrop.x, zEvt.airDrop.z);
    if (zEvt.redZoneStart) showPrompt('RED ZONE WARNING — GET INDOORS!', 3.2);
    if (zEvt.phaseChange) showPrompt(`SAFE ZONE PHASE ${zone.phase + 1}`, 2.4);

    zoneWall.position.set(zone.cur.x, 110, zone.cur.z);
    zoneWall.scale.set(zone.cur.r, 1, zone.cur.r);

    if (zone.redZone && (14 - zone.redZone.left) >= zone.redZone.warn) {
      redZoneShellTimer -= dt;
      if (redZoneShellTimer <= 0) {
        redZoneShellTimer = 0.9;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * zone.redZone.r;
        const sx = zone.redZone.x + Math.cos(a) * r;
        const sz = zone.redZone.z + Math.sin(a) * r;
        const sy = groundY(sx, sz);
        triggerBlast(sx, sy, sz, 9, 55, 'RED ZONE', ejectCallback);
      }
    }

    // Transport plane keeps flying cleanly across the sky even after eject
    if (transportPlane.visible) {
      planeProgress += dt * 0.028;
      transportPlane.position.lerpVectors(dropStart, dropEnd, planeProgress);
      contrailMat.opacity = 0.24 + Math.sin(time * 8) * 0.08;
      if (planeProgress >= 1.18) transportPlane.visible = false;
    }

    // Phase handling: transport plane -> skydive -> combat
    if (phase === 'plane') {
      state.px = transportPlane.position.x;
      state.py = transportPlane.position.y;
      state.pz = transportPlane.position.z;
      if (planeProgress >= 0.94) ejectFromPlane(false);
    } else if (phase === 'skydive') {
      const spd = playerChute.visible ? 15 : 22;
      const scale=Math.max(1,Math.hypot(inputMove.fwd,inputMove.str));
      const moveFwd=inputMove.fwd/scale,moveStr=inputMove.str/scale;
      const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
      state.px += (-sinY * moveFwd + cosY * moveStr) * spd * dt;
      state.pz += (-cosY * moveFwd - sinY * moveStr) * spd * dt;
      const cl = clampBounds(state.px, state.pz);
      if(activeMap?.eastDistrict){
        [state.px,state.pz]=clampBrArea(activeMap,cl.x,cl.z,8);
      }else{
        state.px=THREE.MathUtils.clamp(cl.x,8-(activeMap?.halfX??504),(activeMap?.halfX??504)-8);
        state.pz=THREE.MathUtils.clamp(cl.z,8-(activeMap?.halfZ??504),(activeMap?.halfZ??504)-8);
      }
      const gy = Math.max(groundY(state.px,state.pz),(activeMap?.waterY??16)-.38);
      if (state.py - gy <= 46 && !playerChute.visible) {
        playerChute.visible = true;audio.foley?.('fabric');
        showPrompt('PARACHUTE DEPLOYED', 1.6);
      }
      const sinkRate = playerChute.visible ? 11.5 : 23;
      state.py -= sinkRate * dt;
      playerChute.position.set(state.px, state.py + 0.2, state.pz);
      playerChute.rotation.y = state.yaw;
      playerChute.rotation.z = THREE.MathUtils.damp(playerChute.rotation.z, -moveStr * 0.28, 6, dt);
      if (state.py <= gy + 0.08) {
        state.py = gy;state.vy=0;audio.foley?.('land');
        playerChute.visible = false;
        phase = 'combat';
        combatSince=matchTime;
        state.camFirstPerson = true;
        syncBodyClasses();
        showPrompt('LOOT BUILDINGS & SURVIVE!', 2.5);
      }
    }

    hudDelay-=dt;
    // Combat timers, reload, heal, boost & storm damage
    if (phase === 'combat') {
      if (tickReload(loadout, dt)){audio.foley?.('reload');showPrompt('RELOADED', 0.9);}
      const healed = tickHeal(loadout, dt);
      if (healed) showPrompt(`${MED_ITEMS[healed].name.toUpperCase()} APPLIED`, 1.1);
      tickBoost(loadout, dt);
      const firstExposure=!storm.outside&&storm.outSeconds===0;
      tickPlayerStorm(storm,zone,loadout,state.px,state.pz,dt);
      if(firstExposure&&storm.outside)showPrompt('OUTSIDE THE BLUE ZONE. HEAD FOR THE SAFE RING.',2.7);
      if(loadout.hp<=0){endMatch(false,'STORM ZONE','BLUE ZONE');return;}

      updateLoot(dt);
    }

    // Rockets & grenades physics
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      if (pr.kind === 'rocket') {
        pr.life -= dt;
        const p=pr.pos??pr.mesh.position;
        p.addScaledVector(pr.vel,dt);
        if(pr.pos)updateLaunchVisual(pr.mesh.position,p,pr.visual,dt);
        const hitVeh = vehMgr.raycast(p, pr.vel.clone().normalize(), 2.2, [vehicles.plane, vehicles.heli].filter(Boolean));
        const hitBot = botSys.raycast(p, pr.vel.clone().normalize(), 2.0);
        if (isSolid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) || p.y <= groundY(p.x, p.z) + 0.2 || hitVeh || hitBot || pr.life <= 0) {
          triggerBlast(p.x, p.y, p.z, 9.5, pr.dmg || 160, 'EXPLOSION', pr.ejectCallback);
          pr.mesh.removeFromParent();
          projectiles.splice(i, 1);
        }
      } else if (pr.kind === 'grenade') {
        pr.fuse -= dt;
        pr.vel.y -= 16 * dt;
        pr.mesh.position.addScaledVector(pr.vel, dt);
        const gy = groundY(pr.mesh.position.x, pr.mesh.position.z);
        if (pr.mesh.position.y <= gy + 0.18) {
          pr.mesh.position.y = gy + 0.18;
          pr.vel.y = Math.abs(pr.vel.y) * 0.42;
          pr.vel.x *= 0.65; pr.vel.z *= 0.65;
        }
        if (pr.fuse <= 0) {
          const gp = pr.mesh.position;
          if (pr.tid === 'frag') {
            triggerBlast(gp.x, gp.y, gp.z, 10, 115, 'FRAG GRENADE', ejectCallback);
          } else if (pr.tid === 'smoke') {
            const sm = new THREE.Mesh(smokeGeo, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72, roughness: 1 }));
            sm.position.set(gp.x, gp.y + 1.5, gp.z);
            sm.scale.set(6.5, 4.2, 6.5);
            scene.add(sm);
            smokes.push({ x: gp.x, z: gp.z, r: 7.5, mesh: sm, life: 14 });
          } else if (pr.tid === 'flash') {
            const pDistSq = (state.px - gp.x) ** 2 + (state.pz - gp.z) ** 2;
            if (pDistSq < 12 * 12) flashBlind = 2.0;
            for (const b of botSys.bots) {
              if (!b.alive) continue;
              if ((b.pos.x - gp.x) ** 2 + (b.pos.z - gp.z) ** 2 < 12 * 12) b.fireCd = 3.0;
            }
          }
          pr.mesh.removeFromParent();
          projectiles.splice(i, 1);
        }
      }
    }

    const botCarHits=carBotImpact.tick(dt,phase==='combat'&&curMode==='car'?ridingVeh:null,botSys.bots,carBotHooks);
    if(botCarHits)audio.playBump?.();

    // Bots + vehicles update
    const focus = { x: state.px, y: state.py, z: state.pz };
    vehMgr.tickEffects(dt, spawnParticle, focus, [vehicles.car, vehicles.plane, vehicles.heli].filter(v => v && v.mesh?.visible));
    botSys.update(dt, time, { alive: phase === 'combat', x: state.px, y: state.py, z: state.pz }, zone, smokes, hurtPlayer, isOutsideZone, zone.dps,pace(),{progress:planeProgress,position:transportPlane.position});

    // Victory check
    if (phase === 'combat' && botSys.aliveCount() === 0 && matchTime > 3) {
      endMatch(true);
    }

    if(hudDelay<=0){hudDelay=.066;syncUI();}
  }

  const kit=document.getElementById('br-pack-panel');
  const toggleKit=document.getElementById('br-pack-toggle');
  const heading=document.querySelector('#br-heading b');
  let lastKit='';
  function setKit(open){
    kit.hidden=!open;
    toggleKit.setAttribute('aria-expanded',String(open));
    if(open)syncUI();
  }
  toggleKit.onclick=()=>setKit(kit.hidden);
  kit.querySelector('button').onclick=()=>setKit(false);
  document.addEventListener('keydown',e=>{
    if(!active||phase!=='combat'||e.repeat||e.target.matches('input,select,textarea'))return;
    if(e.code==='KeyB'||(e.key==='Escape'&&!kit.hidden)){
      e.stopImmediatePropagation();setKit(e.code==='KeyB'&&kit.hidden);
    }
  },true);
  function syncUI() {
    if (!active) return;
    if(!kit.hidden){
      if(phase!=='combat')setKit(false);
      const rows=[
        ...['helmet','vest','backpack'].map(key=>[key,'Lv '+loadout.armor[key]+(loadout.armor[key+'Hp']>0?' · '+Math.ceil(loadout.armor[key+'Hp'])+' HP':'')]),
        ...Object.entries(loadout.meds).map(([key,value])=>[MED_ITEMS[key]?.name||key,value]),
        ...Object.entries(loadout.ammo).filter(([,v])=>v>0).map(([key,value])=>[AMMO_TYPES[key]?.name||key,value])
      ];
      const key=JSON.stringify(rows);
      if(key!==lastKit){
        lastKit=key;
        document.getElementById('br-pack-list').replaceChildren(...rows.map(([name,value])=>{
          const row=document.createElement('div'),count=document.createElement('b');
          row.textContent=name;count.textContent=value;row.append(count);return row;
        }));
      }
    }
    const angle=(Math.round(-state.yaw*180/Math.PI)%360+360)%360;
    const label=['N','NE','E','SE','S','SW','W','NW'][Math.round(angle/45)%8]+'  '+String(angle).padStart(3,'0')+'°';
    if(heading.textContent!==label){
      heading.textContent=label;
      heading.previousElementSibling.style.backgroundPositionX=(-angle*2)+'px';
    }
    const aliveEl = document.getElementById('br-alive-val');
    const killsEl = document.getElementById('br-kills-val');
    const zoneEl = document.getElementById('br-zone-val');
    const hpBar = document.getElementById('br-hp-fill');
    const hpTxt = document.getElementById('br-hp-txt');
    const boostBar = document.getElementById('br-boost-fill');
    if (aliveEl) aliveEl.textContent = String(botSys.aliveCount() + (loadout.hp > 0 ? 1 : 0));
    if (killsEl) killsEl.textContent = String(loadout.kills);
    if (zoneEl) {
      const zSec = Math.ceil(zone.shrinking ? zone.shrinkLeft : zone.waitLeft);
      zoneEl.textContent = storm.outside && phase === 'combat' ? 'OUTSIDE ZONE' : zone.shrinking ? `SHRINKING ${zSec}S` : `SAFE P${zone.phase + 1} · ${zSec}S`;
    }
    if (hpBar) hpBar.style.width = `${Math.max(0, Math.min(100, (loadout.hp / loadout.maxHp) * 100))}%`;
    hpBar?.classList.toggle('critical',loadout.hp<30);
    if (hpTxt) hpTxt.textContent = `${Math.ceil(loadout.hp)} HP`;
    if (boostBar) boostBar.style.width = `${Math.max(0, Math.min(100, loadout.boost))}%`;

    const helm = document.getElementById('br-armor-helm');
    const vest = document.getElementById('br-armor-vest');
    const bag = document.getElementById('br-armor-bag');
    if (helm) helm.textContent = `HELM Lv${loadout.armor.helmet}`;
    if (vest) vest.textContent = `VEST Lv${loadout.armor.vest}`;
    if (bag) bag.textContent = `BAG Lv${loadout.armor.backpack}`;

    // Weapon slots
    const activeW = getActiveWeapon(loadout);
    for (const sk of ['primary1', 'primary2', 'sidearm', 'melee']) {
      const el = document.getElementById(`br-slot-${sk}`);
      if (!el) continue;
      const w = loadout.slots[sk];
      el.classList.toggle('active', loadout.activeSlot === sk);
      syncBrWeaponGlyph(el.querySelector('.br-slot-icon path'),w?.id);
      el.querySelector('.br-slot-name').textContent = w ? BR_WEAPONS[w.id].name.split(' ')[0] : 'EMPTY';
      const sub = w && BR_WEAPONS[w.id].magSize ? `${w.mag}/${getMagCapacity(w)}` : (w ? 'MELEE' : '--');
      el.querySelector('.br-slot-ammo').textContent = sub;
      el.style.borderColor = w ? RARITIES[w.rarity].color : 'rgba(255,255,255,0.14)';
    }

    const ammoRead = document.getElementById('br-ammo-readout');
    if (ammoRead && activeW) {
      const spec = BR_WEAPONS[activeW.id];
      ammoRead.textContent = spec.ammo ? `${activeW.mag} / ${loadout.ammo[spec.ammo] || 0}` : '∞';
    }

    // Cast bar (reload / heal)
    const castWrap = document.getElementById('br-cast-wrap');
    if (castWrap) {
      const act = loadout.reloading || loadout.healing;
      castWrap.style.display = act ? 'flex' : 'none';
      if (act) {
        const pct = Math.max(0, Math.min(100, (1 - act.left / Math.max(0.1, act.total)) * 100));
        document.getElementById('br-cast-fill').style.width = `${pct}%`;
        document.getElementById('br-cast-txt').textContent = loadout.reloading ? `RELOADING ${act.left.toFixed(1)}S` : `USING ${MED_ITEMS[act.medId].name.toUpperCase()} ${act.left.toFixed(1)}S`;
      }
    }

    // Drop / Skydive banner (cached DOM text so 60fps loop never cancels mobile/desktop clicks!)
    const dropBar = document.getElementById('br-drop-bar');
    if (dropBar) {
      const showDrop = phase === 'plane' || (phase === 'skydive' && !playerChute.visible);
      const agl = showDrop && phase === 'skydive' ? Math.max(0, Math.round(state.py - Math.max((activeMap?.waterY??16)+.72,groundY(state.px,state.pz)))) : 0;
      const dKey = showDrop ? `${phase}|${agl}|${mobile ? 1 : 0}` : 'hidden';
      if (dKey !== lastDropKey) {
        lastDropKey = dKey;
        dropBar.style.display = showDrop ? 'flex' : 'none';
        if (showDrop) {
          const lbl = document.getElementById('br-drop-label');
          const eb = document.getElementById('br-eject-btn');
          const qb = document.getElementById('br-quickdrop-btn');
          if (phase === 'plane') {
            if (lbl) lbl.textContent = activeMap?.name || 'DEPLOYMENT';
            if (eb) eb.textContent = mobile ? 'EJECT' : 'EJECT · SPACE / E';
            if (qb) qb.style.display = '';
          } else {
            if (lbl) lbl.textContent = `FREEFALL · ${agl}M`;
            if (eb) eb.textContent = mobile ? 'OPEN CHUTE' : 'OPEN CHUTE · SPACE';
            if (qb) qb.style.display = 'none';
          }
        }
      }
    }

    // Jetpack fuel bar & mobile JET button visibility
    const jpWrap = document.getElementById('br-jetpack-wrap');
    const jpFill = document.getElementById('br-jetpack-fill');
    const hasJp = Boolean(loadout.jetpack?.equipped);
    document.body.classList.toggle('br-has-jetpack', Boolean(active && hasJp && phase === 'combat'));
    if (jpWrap) jpWrap.style.display = hasJp ? 'flex' : 'none';
    if (jpFill && hasJp) jpFill.style.width = `${Math.max(0, Math.min(100, Math.round(loadout.jetpack.fuel)))}%`;

    // Kill feed (cached so DOM doesn't thrash at 60 FPS)
    const kfEl = document.getElementById('br-killfeed');
    if (kfEl) {
      const kfKey = killFeed.map(k => `${k.killer}|${k.weapon}|${k.victim}`).join(';');
      if (kfKey !== lastKfKey) {
        lastKfKey = kfKey;
        kfEl.innerHTML = killFeed.map(k => `<div class="br-kf-item${k.isPlayer ? ' me' : ''}"><b>${k.killer}</b> [${k.weapon}] ${k.victim}</div>`).join('');
      }
    }

    // Nearby manual loot strip (cached so mobile touch clicks don't get canceled mid-tap)
    const lootBar = document.getElementById('br-loot-strip');
    if (lootBar) {
      const near = phase === 'combat'&&state.mode==='foot' ? nearby.filter(it=>!it.taken).slice(0,4) : [];
      const lKey = near.map(it => it.id).join(',');
      if (lKey !== lastLootKey) {
        lastLootKey = lKey;
        lootBar.style.display = near.length ? 'flex' : 'none';
        lootBar.innerHTML = '';
        lootBar.dataset.title=near.some(it=>it.pack)?'FIELD PACK':'NEARBY';
        for (const it of near) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'br-loot-btn';
          b.style.setProperty('--rarity',RARITIES[it.item.rarity || 'common']?.color || '#38bdf8');
          const name=document.createElement('span');
          name.className='br-loot-name';
          name.textContent=it.item.label;
          b.append(name);
          b.setAttribute('aria-label','Pick up '+it.item.label);
          b.onclick=()=>tapNearbyLoot(it);
          b.onpointerdown=e=>e.stopPropagation();
          lootBar.appendChild(b);
        }
      }
    }

    // Med counts
    for (const mid of ['first_aid', 'bandage', 'energy_drink']) {
      const btn = document.getElementById(`br-med-${mid}`);
      if (btn) btn.querySelector('b').textContent = String(loadout.meds[mid] || 0);
    }
    const grBtn = document.getElementById('br-throw-btn');
    if (grBtn) grBtn.textContent = `${loadout.activeThrowable.toUpperCase()} (${loadout.throwables[loadout.activeThrowable] || 0})`;

    // Flashbang whiteout
    const fb = document.getElementById('br-flash-overlay');
    if (fb) fb.style.opacity = String(Math.min(0.92, flashBlind * 0.6));
  }

  return {
    watch,
    get sky(){return front?.sky;},
    get delivery(){return delivery;},
    get district(){if(activeMap?.pois?.length){let p,best=8100;for(const d of activeMap.pois){const r=(state.px-d.x)**2+(state.pz-d.z)**2;if(r<best){p=d;best=r;}}return p?.name||activeMap.name;}if(state.py<12&&state.px>=25&&state.px<=48&&state.pz>=-24&&state.pz<=-10)return 'RESEARCH ANNEX';return districts.find(d=>Math.hypot(state.px-d.x,state.pz-d.z)<85)?.name;},
    get active() { return active; },
    get phase() { return phase; },
    get loadout() { return loadout; },
    get zone() { return zone; },
    get bots() { return botSys.bots; },
    get vehicles() { return vehMgr.vehicles; },
    get gunPings() { return gunPings; },
    get dmgFloats() { return dmgFloats; },
    get hitDirTime() { return hitDirTime; },
    get hitDirYaw() { return hitDirYaw; },
    get scoped() { return scoped; },
    get recoil() { return recoil; },
    get fireDelay() { return loadout.reloading||loadout.healing?Infinity:fireCooldown; },
    get chuteOpen() { return playerChute.visible; },
    get dropHeading() { return Math.atan2(dropStart.x-dropEnd.x,dropStart.z-dropEnd.z); },
    startMatch, stopMatch, ejectFromPlane, deployChuteNow, toggleADS, setScopedUI, getTargetFov,
    warmParkedDetail:vehMgr.warmParkedDetail,
    takeParkedCar:vehMgr.takeParkedCar,
    driverLights,
    releaseDriverCar:vehMgr.releaseDriverCar,
    selectSlot, startReload: () => { if (startReload(loadout)) syncUI(); },
    startHeal: (m) => { if (startHeal(loadout, m)) syncUI(); else showPrompt('CANNOT USE RIGHT NOW', 1.0); },
    cycleThrowable: () => {
      const order = ['frag', 'smoke', 'flash'];
      loadout.activeThrowable = order[(order.indexOf(loadout.activeThrowable) + 1) % order.length];
      syncUI();
    },
    throwActiveGrenade,
    fireActiveWeapon,
    fireTankCannon,
    updateTank: vehMgr.updateTank,
    damageVehicleById,
    findNearestEnterable,
    hurtPlayer,
    buildActiveWeaponMesh: () => {
      const w = getActiveWeapon(loadout);
      return w ? buildDetailedWeaponMesh(w.id, w.attachments) : new THREE.Group();
    },
    update,
    syncUI
  };
}
