import {Extrusion} from './profile-geometry.js';
import {brMapContains,clampBrArea} from './br-meridian-east.js';
import * as meridianHouses from './meridian-br-rowhouse.js';
import {createMeridianHouseNav} from './meridian-br-house-nav.js';
const {appliedBrMeridianRowhouse,meridianRowhouseDetour,meridianRowhouseLanding}=meridianHouses;
import * as THREE from 'three';
import { BR_WEAPONS, buildDetailedWeaponMesh } from './gunplay-models.js';

const BOT_NAMES = [
  'Viper_X', 'Ghost_07', 'NovaStrike', 'Reaper99', 'Kage_Shadow', 'ApexWolf', 'FrostBite',
  'Maverick', 'ZeroCool', 'SniperKira', 'BlazeUnit', 'Valkyrie', 'IronClad', 'ShadowFox',
  'NeonRonin', 'TitanOne', 'HawkEye', 'Cobalt', 'Phoenix_R', 'Onyx', 'Stryker',
  'Vortex_Z', 'PulseOps', 'Aegis', 'Specter', 'Kestrel', 'Stormer', 'Omega_9', 'Lynx_BR'
];

import {performer} from './performer.js';
const BOT_GUNS = ['m416', 'akm', 'scar_l', 'mp5', 'kar98', 'm870'];

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

const rigs=[],canopy=new THREE.SphereGeometry(1,18,8,0,Math.PI*2,0,Math.PI*.55);
const silk=[0xd87537,0x4892ad].map(color=>new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide}));
const cord=new THREE.LineBasicMaterial({color:0x343c46});
const cables=new THREE.BufferGeometry().setFromPoints([-1,1].flatMap(s=>[-1,1].flatMap(z=>[
  new THREE.Vector3(.24*s,-1.78,0),new THREE.Vector3(1.57*s,0,.55*z)
])));
function makeBotRig(idx){
  if(rigs[idx]){
    const r=rigs[idx];r.root.visible=true;r.body.rotation.z=0;r.matArmor.emissiveIntensity=0;
    return r;
  }
  const r=performer(idx);
  r.gunId=BOT_GUNS[idx%BOT_GUNS.length];
  const prop=buildDetailedWeaponMesh(r.gunId,{});
  prop.scale.setScalar(.75);r.weaponSlot.add(prop);
  r.chute=new THREE.Group();
  const fabric=new THREE.Mesh(canopy,silk[idx%2]);fabric.scale.set(1.92,.75,1.12);
  r.chute.add(fabric,new THREE.LineSegments(cables,cord));r.chute.position.y=3.25;
  r.root.add(r.chute);rigs[idx]=r;return r;
}

// Prepare skinned meshes in small batches during the loading screen.
export async function preparePassengers(){
  for(let i=0;i<29;i++){
    if(rigs[i])continue;
    await makeBotRig(i).ready;
    if(i%3===2)await new Promise(resolve=>setTimeout(resolve,0));
  }
}

export function createBRBotSystem({ scene, interior,groundY, raycastDir = null, audio, spawnParticle, onKillFeed, onGunshotPing, onSpawnDeathCrate, practice=null }) {
  const bots = [];
  const tracers = [], spare=[], trail=new Extrusion(.035,.035,1),delta=new THREE.Vector3();
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.85 });
  let mapHalfX=330,mapHalfZ=330,eastArea=null,rowhouse=false,houseNav=null;

  function addTracer(start, end) {
    const dir = delta.subVectors(end, start);
    const len = Math.max(0.5, dir.length());
    const mesh=spare.pop()||new THREE.Mesh(trail,tracerMat);
    mesh.scale.z=len;
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    mesh.lookAt(end);
    scene.add(mesh);
    tracers.push({ mesh, life: 0.07 });
  }

  function clear() {
    while (bots.length) {
      const b = bots.pop();
      b.rig.root.removeFromParent();
    }
    while (tracers.length) {
      const t = tracers.pop();
      t.mesh.removeFromParent();
    }
  }

  function spawnMatchBots(count = 29, seed = 1, mapCfg = null, transport = false) {
    clear();
    rowhouse=appliedBrMeridianRowhouse(mapCfg);
    houseNav=createMeridianHouseNav(meridianHouses.appliedBrMeridianHouses?.(mapCfg),groundY);
    mapHalfX = Math.max(120, (mapCfg?.halfX ?? 420) - 24);
    mapHalfZ = Math.max(120, (mapCfg?.halfZ ?? 420) - 24);
    eastArea=mapCfg?.eastDistrict?{halfX:mapHalfX,halfZ:mapHalfZ,eastDistrict:mapCfg.eastDistrict}:null;
    let rng=seed>>>0;
    const random=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);
    const sea=mapCfg?.waterY??16;
    for (let i = 0; i < count; i++) {
      let best=-Infinity,x,z,gy;
      for(let n=0;n<32;n++){
        const u=(random()*2-1)*mapHalfX*.9,v=(random()*2-1)*mapHalfZ*.9;
        let score=u*u+v*v;
        for(const other of bots)score=Math.min(score,(other.landingX-u)**2+(other.landingZ-v)**2);
        if(score<=best)continue;
        const h=groundY(u,v);
        if(h<=sea)score-=1e7;
        if(score>best){best=score;x=u;z=v;gy=h;}
      }
      const a=Math.atan2(x,z);
      const rig = makeBotRig(i);
      const skydiveH = 52 + (i % 7) * 12;
      rig.root.position.set(x, gy + skydiveH, z);
      rig.root.rotation.y=a+Math.PI;
      rig.root.visible = !transport;
      rig.chute.visible = false;
      rig.pose(0,0,false,0,0,true);
      scene.add(rig.root);

      bots.push({
        id: i + 1,
        name: BOT_NAMES[i % BOT_NAMES.length],
        alive: true,
        hp: 80,
        maxHp: 80,
        armorTier: i % 5 === 0 ? 2 : 1,
        pos: rig.root.position,
        yaw: a + Math.PI,
        vy: -10,
        skydiving: true, aboard:transport, exitAt:.16+.68*(i+.5)/count, landingX:x, landingZ:z,landingY:gy,sea,
        weaponId: rig.gunId,
        fireCd: 1.2 + (i % 5) * 0.25,
        engageDelay: 0.75,
        style:['runner','scout','roamer'][(i+seed)%3],
        aiTimer: (i % 6) * 0.06,
        strafeDir: i % 2 === 0 ? 1 : -1,
        wanderX: x,
        wanderZ: z,
        target: null,
        hitFlash: 0,
        lastDamager: null,
        rig
      });
    }
    if(houseNav||rowhouse)for(const bot of bots){
      const p=houseNav?houseNav.roofLanding(bot.landingX,bot.landingZ,bot.landingY):
        meridianRowhouseLanding(bot.landingX,bot.landingZ,bot.landingY,groundY);
      if(!p)continue;
      bot.pos.set(p.x,bot.pos.y-bot.landingY+p.y,p.z);
      bot.landingX=bot.wanderX=p.x;bot.landingZ=bot.wanderZ=p.z;bot.landingY=p.y;
    }
  }

  // Grounded practice actors have no plane/air pose, global placement, or
  // stale landing parameters. Battle Royale still uses spawnMatchBots above.
  function spawnPracticeBots(points, seed=0){
    if(!practice||!points.length)return 0;
    clear();
    const count=Math.min(10,points.length);
    for(let i=0;i<count;i++){
      const {x,y,z,yaw}=points[i],rig=makeBotRig(i);
      rig.root.position.set(x,y+.025,z);
      rig.root.rotation.y=yaw;
      rig.root.visible=true;rig.chute.visible=false;
      rig.pose(0,0,false,0,0,false);
      scene.add(rig.root);
      bots.push({
        id:i+1,name:BOT_NAMES[i],alive:true,hp:80,maxHp:80,armorTier:i%5===0?2:1,
        pos:rig.root.position,yaw,vy:0,skydiving:false,aboard:false,practiceFloor:y,
        weaponId:rig.gunId,fireCd:1.2+(i%5)*.25,engageDelay:.75,
        style:['runner','scout','roamer'][(i+seed)%3],aiTimer:(i%6)*.06,
        strafeDir:i%2===0?1:-1,target:null,hitFlash:0,lastDamager:null,rig
      });
    }
    return count;
  }

  function damageBot(b, rawDmg, kx = 0, kz = 0, attacker = 'YOU', weaponName = 'M416', isPlayer = false) {
    if (!b || !b.alive || b.aboard) return false;
    const red = b.armorTier === 2 ? 0.72 : 0.85;
    const dmg = Math.max(1, Math.round(rawDmg * red));
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlash = 0.14;
    b.lastDamager = { attacker, weaponName, isPlayer };
    if(b.practiceFloor!=null)practice.push(b,kx*.12,kz*.12);
    else{
      b.pos.x = Math.max(-495, Math.min(495, b.pos.x + kx * 0.12));
      b.pos.z = Math.max(-495, Math.min(495, b.pos.z + kz * 0.12));
    }
    if (b.hp <= 0) {
      b.alive = false;
      b.collapse=1.35;
      onKillFeed?.({ killer: attacker, victim: b.name, weapon: weaponName, isPlayer });
      onSpawnDeathCrate?.(b.pos.x, b.pos.y, b.pos.z, b.weaponId, b.armorTier);
      for (let k = 0; k < 10; k++) {
        spawnParticle?.(b.pos.x, b.pos.y + 1, b.pos.z, (Math.random() - 0.5) * 5, 1 + Math.random() * 4, (Math.random() - 0.5) * 5, 0.5, 0.55);
      }
      return true;
    }
    return false;
  }

  function raycast(origin, dir, maxDist) {
    let best = null;
    let bestDist = maxDist;
    let isHead = false;
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (!b.alive || !b.rig.root.visible) continue;
      const cx = b.pos.x, cz = b.pos.z;
      const cy = b.pos.y + 0.96;
      const vx = cx - origin.x, vy = cy - origin.y, vz = cz - origin.z;
      const proj = vx * dir.x + vy * dir.y + vz * dir.z;
      if (proj < 0.4 || proj > bestDist) continue;
      const hx = origin.x + dir.x * proj - cx;
      const hy = origin.y + dir.y * proj;
      const hz = origin.z + dir.z * proj - cz;
      const radSq = hx * hx + hz * hz;
      if (radSq <= 0.56 * 0.56 && hy >= b.pos.y - 0.1 && hy <= b.pos.y + 1.98) {
        bestDist = proj;
        best = b;
        isHead = hy >= b.pos.y + 1.44;
      }
    }
    return best ? { bot: best, dist: bestDist, isHead, point: origin.clone().addScaledVector(dir, bestDist) } : null;
  }

  function aliveCount() {
    let c = 0;
    for (let i = 0; i < bots.length; i++) if (bots[i].alive) c++;
    return c;
  }

  function update(dt, time, player, zone, smokes, onShootPlayer, isZoneOutside, zoneDps, pace=1, flight=null) {
    for (let i = tracers.length - 1; i >= 0; i--) {
      tracers[i].life -= dt;
      if (tracers[i].life <= 0) {
        spare.push(tracers[i].mesh.removeFromParent());
        tracers.splice(i, 1);
      }
    }

    const px = player.x, py = player.y, pz = player.z;
    const playerInSmoke = smokes.some(s => {
      const dx = px - s.x, dz = pz - s.z;
      return dx * dx + dz * dz < s.r * s.r;
    });

    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (!b.alive) {
        if(b.collapse>0){
          b.collapse-=dt;
          b.rig.pose(0,0,false,0,0,false,1-Math.max(0,b.collapse)/1.35);
          b.rig.root.visible=b.collapse>0&&!b.skydiving;
        }
        continue;
      }

      if(b.aboard){
        if(!flight || flight.progress<b.exitAt) continue;
        b.aboard=false;
        b.pos.copy(flight.position);
        b.pos.y-=3;
        b.rig.root.visible=true;
      }
      if (b.hitFlash > 0) {
        b.hitFlash -= dt;
        b.rig.matArmor.emissive.setHex(b.hitFlash > 0 ? 0xff4444 : 0x000000);
        b.rig.matArmor.emissiveIntensity = b.hitFlash > 0 ? 0.65 : 0;
      }

      if (b.skydiving) {
        if((b.poseDelay=(b.poseDelay||0)-dt)<=0){b.rig.pose(0,0,false,0,0,true,0,true);b.poseDelay=.1;}
        const dx=b.landingX-b.pos.x,dz=b.landingZ-b.pos.z;
        const height=Math.max(0,b.pos.y-b.landingY);
        const remaining=Math.max(0,height-37)/27+Math.min(37,height)/8;
        const drift=Math.min(1,dt/Math.max(.01,remaining-.85));
        b.pos.x+=dx*drift; b.pos.z+=dz*drift;
        const colX=Math.floor(b.pos.x),colZ=Math.floor(b.pos.z);
        if(b.skyX!==colX||b.skyZ!==colZ){
          b.skyX=colX;b.skyZ=colZ;
          b.skyFloor=Math.max(b.sea-.38,groundY(b.pos.x,b.pos.z));
        }
        const gy=b.skyFloor;
        if(b.pos.y-gy<37)b.rig.chute.visible=true;
        b.pos.y-=(b.rig.chute.visible?8:27)*dt;
        if (b.pos.y <= gy + 0.05) {
          b.pos.y = gy;
          b.skydiving = false;
          b.rig.chute.visible = false;
        }
        continue;
      }

      // Zone damage outside circle
      if (zone && isZoneOutside(zone, b.pos.x, b.pos.z)) {
        const zDmg = zoneDps * dt * 0.7;
        b.hp -= zDmg;
        if (b.hp <= 0) {
          damageBot(b, 999, 0, 0, 'STORM ZONE', 'BLUE ZONE', false);
          continue;
        }
      }

      // Staggered target scan (close range 42m for player so bots don't snipe across map)
      b.aiTimer -= dt;
      if (b.aiTimer <= 0) {
        b.aiTimer = 0.36 + (i % 5) * 0.04;
        b.strafeDir = ((Math.floor(time * 0.7) + i) % 2 === 0) ? 1 : -1;

        const prevPlayer = Boolean(b.target?.isPlayer);
        let nearest = null;
        let nearDistSq = 65 * 65;
        if (player.alive && !playerInSmoke) {
          const pdx = px - b.pos.x, pdz = pz - b.pos.z;
          const pds = pdx * pdx + pdz * pdz;
          if (pds < 42 * 42) {
            nearDistSq = pds;
            nearest = { isPlayer: true, x: px, y: py, z: pz };
            if (!prevPlayer) b.engageDelay = 0.75;
          }
        }
        // Check 8 peer bots cyclically (O(1) per bot instead of O(N^2))
        for (let step = 1; step <= 8; step++) {
          const ob = bots[(i + step * 3) % bots.length];
          if (!ob || !ob.alive || ob.skydiving || ob === b) continue;
          const odx = ob.pos.x - b.pos.x, odz = ob.pos.z - b.pos.z;
          const ods = odx * odx + odz * odz;
          if (ods < nearDistSq) {
            nearDistSq = ods;
            nearest = { isPlayer: false, bot: ob, x: ob.pos.x, y: ob.pos.y, z: ob.pos.z };
          }
        }
        b.target = nearest;
      }

      // Movement: prioritize rushing into Safe Zone if outside, else engage/strafe or patrol
      let moveX = 0, moveZ = 0, spd = 3.4;
      const runner=b.style==='runner',scout=b.style==='scout';
      const curInZone = !zone || !isZoneOutside(zone, b.pos.x, b.pos.z);
      if(rowhouse&&curInZone)b.rowhouseTurn=null;
      if(houseNav&&curInZone)b.housePlan=null;
      let neighborhood=null;
      if (zone && !curInZone) {
        neighborhood=houseNav?.step(b.pos.x,b.pos.y,b.pos.z,zone.cur.x,zone.cur.z,b.housePlan,dt,b.housePathBlocked)??null;
        if(houseNav)b.housePlan=neighborhood?.plan??null;
        const turn=houseNav?neighborhood?.waypoint:
          rowhouse?meridianRowhouseDetour(b.pos.x,b.pos.y,b.pos.z,zone.cur.x,zone.cur.z,b.rowhouseTurn):null;
        if(rowhouse&&!houseNav)b.rowhouseTurn=turn;
        const dx = (turn?.x??zone.cur.x) - b.pos.x, dz = (turn?.z??zone.cur.z) - b.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        moveX = dx / d; moveZ = dz / d; spd = 4.2;
      } else if (b.target) {
        const tx = b.target.isPlayer ? px : b.target.bot.pos.x;
        const tz = b.target.isPlayer ? pz : b.target.bot.pos.z;
        const dx = tx - b.pos.x, dz = tz - b.pos.z;
        const distSq = dx * dx + dz * dz;
        const d = Math.sqrt(distSq) || 1;
        b.yaw = Math.atan2(-dx, -dz);
        if (distSq > (runner?14:scout?24:19)**2) {
          moveX = dx / d; moveZ = dz / d;
        } else {
          moveX = (-dz / d) * b.strafeDir * 0.75;
          moveZ = (dx / d) * b.strafeDir * 0.75;
          spd = 2.6;
        }

        // Fire burst ONLY when target is close & line-of-sight is clear of walls
        b.engageDelay = Math.max(0, (b.engageDelay || 0) - dt);
        b.fireCd -= dt;
        const targetAlive = b.target.isPlayer ? (player.alive && !playerInSmoke) : b.target.bot.alive;
        const maxShootSq = b.target.isPlayer ? 36 * 36 : 62 * 62;
        if (b.fireCd <= 0 && targetAlive && distSq < maxShootSq && (!b.target.isPlayer || b.engageDelay <= 0)) {
          const origin = _v1.set(b.pos.x, b.pos.y + 1.45, b.pos.z);
          const ty = b.target.isPlayer ? py + 1.25 : b.target.bot.pos.y + 1.15;
          const aimDir = _v2.set(tx - origin.x, ty - origin.y, tz - origin.z).normalize();
          const wallBlocked = (b.target.isPlayer||b.practiceFloor!=null) && raycastDir && Boolean(raycastDir(origin, aimDir, Math.max(1, d - 1.2)));
          if (wallBlocked) {
            b.fireCd = 0.45;
          } else {
            b.fireCd = b.target.isPlayer ? (1.35 + ((i * 7) % 9) * 0.10) : (0.78 + ((i * 5) % 6) * 0.10);
            const spread = b.target.isPlayer ? 0.19 : 0.12;
            aimDir.x += (Math.random() - 0.5) * spread;
            aimDir.y += (Math.random() - 0.5) * spread * 0.6;
            aimDir.z += (Math.random() - 0.5) * spread;
            aimDir.normalize();

            const hitEnd = origin.clone().addScaledVector(aimDir, Math.min(36, d));
            b.kick=1;
            if((px-b.pos.x)**2+(pz-b.pos.z)**2<14400){
              const model=b.rig.weaponSlot.children[0];
              const start=model?.userData.tip&&b.rig.weaponSlot.visible
                ? model.localToWorld(new THREE.Vector3(...model.userData.tip)):origin;
              addTracer(start, hitEnd);
            }
            onGunshotPing?.(b.pos.x, b.pos.z, b.id);

            const pdx = px - b.pos.x, pdz = pz - b.pos.z;
            if (pdx * pdx + pdz * pdz < 48 * 48) audio?.playGunshot?.(BR_WEAPONS[b.weaponId]?.sfx||'rifle',.46-.008*Math.hypot(pdx,pdz),true);

            if (b.target.isPlayer) {
              const hitProb = distSq < 14 * 14 ? 0.28 : distSq < 26 * 26 ? 0.17 : 0.09;
              if (Math.random() < hitProb) {
                const shotDmg = b.weaponId === 'kar98' ? 12 : b.weaponId === 'm870' ? 9 : 6;
                const isHead = Math.random() < 0.05;
                onShootPlayer?.(shotDmg, isHead, b.pos.x, b.pos.z, b.name, b.weaponId.toUpperCase());
              }
            } else if (Math.random() < 0.36) {
              damageBot(b.target.bot, 12, aimDir.x * 3, aimDir.z * 3, b.name, b.weaponId.toUpperCase(), false);
            }
          }
        }
      } else {
        // Wander toward center / loot POI
        const center=runner?zone?.next:zone?.cur;
        const cx=center?.x??0,cz=center?.z??0;
        const dx = cx - b.pos.x, dz = cz - b.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        moveX = (dx / d) * 0.55 + Math.cos(time * 0.4 + i) * 0.45;
        moveZ = (dz / d) * 0.55 + Math.sin(time * 0.4 + i) * 0.45;
        b.yaw = Math.atan2(-moveX, -moveZ);
      }

      spd*=pace*(runner?1.12:scout?.88:1);
      const xTry=b.pos.x+moveX*spd*dt,zTry=b.pos.z+moveZ*spd*dt;
      if(b.practiceFloor!=null){
        const next=practice.step(b,xTry,zTry,dt);
        if(next){
          if(next.x===b.pos.x&&next.z===b.pos.z)spd=0;
          b.pos.set(next.x,next.y,next.z);b.practiceFloor=next.floor;
        }else{
          b.practiceTurn=Math.max(0,(b.practiceTurn||0)-dt);
          if(!b.practiceTurn){b.strafeDir*=-1;b.practiceTurn=.35;}
          spd=0;
        }
      }else{
        let xNext,zNext;
        if(eastArea&&brMapContains(eastArea,xTry,zTry,2)){xNext=xTry;zNext=zTry;}
        else if(eastArea)[xNext,zNext]=clampBrArea(eastArea,xTry,zTry,2);
        else{
          xNext=THREE.MathUtils.clamp(xTry,-mapHalfX,mapHalfX);
          zNext=THREE.MathUtils.clamp(zTry,-mapHalfZ,mapHalfZ);
        }
        // Sample only after crossing a cell. Keep the old position when the
        // adjacent floor is inaccessible so characters don't slide through walls.
        const colX=Math.floor(xNext),colZ=Math.floor(zNext);
        if(b.cellX!==colX||b.cellZ!==colZ){
          b.cellX=colX;b.cellZ=colZ;b.floor=Math.max(b.sea-.38,groundY(xNext,zNext,b.pos.y));
        }
        if(b.floor-b.pos.y<=1.6&&!interior?.obstructsBot(xNext,b.pos.y,zNext)){
          if(houseNav)b.housePathBlocked=false;
          b.pos.x=xNext;b.pos.z=zNext;
          b.pos.y+=(b.floor-b.pos.y)*Math.min(1,dt*12);
        }else{
          if(houseNav)b.housePathBlocked=Boolean(neighborhood?.plan);
          b.strafeDir*=-1;spd=0;
        }
      }

      // Preserve simulation while budgeting skeletal work by distance.
      const pdx = px - b.pos.x, pdz = pz - b.pos.z;
      const pDistSq = pdx * pdx + pdz * pdz;
      b.rig.root.visible = pDistSq < 135 * 135;
      if (b.rig.root.visible) {
        const yaw=b.rig.root.rotation.y;
        b.rig.root.rotation.y=yaw+Math.atan2(Math.sin(b.yaw-yaw),Math.cos(b.yaw-yaw))*(1-Math.exp(-16*dt));
        const far=pDistSq>42*42;
        b.kick=Math.max(0,(b.kick||0)-dt*6);
        b.poseDelay=(b.poseDelay||0)-dt;
        const pace=Math.min(1,Math.hypot(moveX,moveZ)*spd*.26);
        b.stride=(b.stride||0)+dt*(.9+pace*9);
        if(!far||b.poseDelay<=0||b.kick>.7){
          b.rig.pose(b.stride,pace,Boolean(b.target),b.kick+Math.max(0,b.hitFlash)*3,0,false,0,far);
          b.poseDelay=.075;
        }
      }
    }
  }

  return { bots, tracers, spawnMatchBots, spawnPracticeBots, clear, damageBot, raycast, aliveCount, update };
}
