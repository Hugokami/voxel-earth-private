import {ProfileGeometry} from './profile-geometry.js';
import * as THREE from 'three';
import { buildHeavyTankMesh } from './gunplay-models.js';

export const SCATTERED_CAR_SPOTS = [
  [-20, -14, 0.4], [48, -28, 1.57], [-110, 12, 0.0], [165, -45, 2.2],
  [248, 18, 1.1], [-240, -68, -0.7], [-256, 210, 0.2], [250, -245, 2.9],
  [12, 235, 1.57], [-18, -245, 0.0], [-340, 120, 0.8], [340, -130, -1.2],
  [215, 250, 2.4], [-310, -295, 0.5]
];

export const RARE_SPAWNS = {
  plane: { x: -28, y: 21.05, z: 30, yaw: 0, maxHp: 620, name: 'VIPER FIGHTER JET' },
  heli:  { x: 24,  y: 21.05, z: 24, yaw: -0.6, maxHp: 560, name: 'HAWK-9 HELICOPTER' },
  tank:  { x: -180, y: 21.05, z: 180, yaw: 0.4, maxHp: 1150, name: 'M1X TITAN HEAVY TANK' }
};

export function vehicleHealthStage(hp, maxHp) {
  const ratio = Math.max(0, hp) / Math.max(1, maxHp);
  if (ratio <= 0) return 'destroyed';
  if (ratio < 0.22) return 'fire';
  if (ratio < 0.48) return 'smoke';
  return 'healthy';
}

export function applyVehicleDamage(veh, rawDmg) {
  if (!veh || veh.destroyed || !Number.isFinite(rawDmg) || rawDmg <= 0) {
    return { hit: false, exploded: false, stage: veh?.destroyed ? 'destroyed' : 'healthy' };
  }
  veh.hp = Math.max(0, veh.hp - Math.round(rawDmg));
  const stage = vehicleHealthStage(veh.hp, veh.maxHp);
  if (stage === 'destroyed') {
    veh.destroyed = true;
    return {
      hit: true,
      exploded: true,
      stage,
      riderDmg: veh.riderDmg || 95,
      blastDmg: veh.blastDmg || 80,
      blastRadius: veh.blastRadius || 12
    };
  }
  return { hit: true, exploded: false, stage };
}

function makeParkedCarChassis(colorHex) {
  const g = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.25, metalness: 0.65 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.15 });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 });
  const add = (w, h, d, x, y, z, mat) => {
    const m = new THREE.Mesh(new ProfileGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(2.05, 0.56, 4.45, 0, 0.54, 0, bodyM);
  add(1.62, 0.44, 2.05, 0, 0.98, 0.18, glassM);
  add(1.68, 0.14, 1.10, 0, 1.22, 0.35, bodyM);
  const wheels=[];
  for (const [wx, wz] of [[-0.95, -1.35], [0.95, -1.35], [-0.95, 1.35], [0.95, 1.35]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12), darkM);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.36, wz);
    g.add(w);wheels.push(w);
  }
  return {shell:g,wheels,materials:[bodyM,darkM,glassM]};
}

// In BR, boarding must not change the scene's light counts and invalidate shaders
// for the whole terrain. Leave these two existing lights mounted behind the loader.
export function createBrDriverLights(scene,car){
  const rig=new THREE.Group(),nitroMount=new THREE.Group();
  const {headSpot,nitroLight}=car;
  const target=headSpot.target;
  const original={spotVisible:headSpot.visible,nitroVisible:nitroLight.visible};
  rig.name='BR driver lights';
  rig.add(nitroMount);
  function sync(){
    if(!rig.parent)return;
    if(!car.brVisual||car.destroyed){
      headSpot.intensity=nitroLight.intensity=0;
      return;
    }
    rig.position.copy(car.mesh.position);
    rig.quaternion.copy(car.mesh.quaternion);
    nitroMount.quaternion.copy(car.body.quaternion);
  }
  function setEnabled(enabled){
    if(!rig.parent)return;
    headSpot.visible=original.spotVisible&&enabled;
    nitroLight.visible=original.nitroVisible&&enabled;
  }
  function prepare(enabled){
    if(!rig.parent){
      scene.add(rig);
      rig.add(headSpot,target);
      nitroMount.add(nitroLight);
    }
    setEnabled(enabled);
    sync();
  }
  function release(){
    if(!rig.parent)return;
    car.mesh.add(headSpot,target);
    car.body.add(nitroLight);
    headSpot.visible=original.spotVisible;
    nitroLight.visible=original.nitroVisible;
    headSpot.intensity=nitroLight.intensity=0;
    rig.removeFromParent();
  }
  return {prepare,setEnabled,sync,release};
}

export function createBRVehicleManager({ scene, carFleet, groundY, loadCarGLB, loadTankGLB }) {
  const vehicles = [];
  let driverLoan=null;
  const paintColors = [0xcc1818, 0x2563eb, 0xf59e0b, 0x10b981, 0xa855f7];

  function spawnParkedCars(mapCfg = null) {
    clear();
    const spots = mapCfg?.carSpots?.length ? mapCfg.carSpots : SCATTERED_CAR_SPOTS;
    const tankSpec = mapCfg?.rareSpawns?.tank || RARE_SPAWNS.tank;
    spots.forEach(([x, z, yaw], i) => {
      const spec = carFleet[i % carFleet.length];
      const col = paintColors[i % paintColors.length];
      const y = groundY(x, z);
      const {shell,wheels,materials}=makeParkedCarChassis(col);
      const mesh=new THREE.Group();mesh.add(shell);
      mesh.position.set(x, y + 0.04, z);
      mesh.rotation.y = yaw;
      scene.add(mesh);
      vehicles.push({
        id: `car_${i}`,
        type: 'car',
        specIdx: i % carFleet.length,
        name: spec.name,
        hp: 380,
        maxHp: 380,
        destroyed: false,
        pos: mesh.position,
        yaw,
        speed: 0,
        steer: 0,
        mesh,
        shell,shellWheels:wheels,shellMaterials:materials,
        upgradedGLB: false,
        riderDmg: 95,
        blastDmg: 80,
        blastRadius: 12,
        fxTimer: 0
      });
    });

    // 1 Heavy Tank at strategic plateau (fallback while tank_bastion.glb loads)
    const ty = groundY(tankSpec.x, tankSpec.z);
    const tankRig = buildHeavyTankMesh(0x3b4d34);
    tankRig.group.position.set(tankSpec.x, ty + 0.04, tankSpec.z);
    tankRig.group.rotation.y = tankSpec.yaw;
    scene.add(tankRig.group);
    const tankEntry = {
      id: 'tank_0',
      type: 'tank',
      name: tankSpec.name || RARE_SPAWNS.tank.name,
      hp: tankSpec.maxHp || RARE_SPAWNS.tank.maxHp,
      maxHp: tankSpec.maxHp || RARE_SPAWNS.tank.maxHp,
      destroyed: false,
      pos: tankRig.group.position,
      yaw: tankSpec.yaw,
      turretYaw: 0,
      pitch: 0.04,
      speed: 0,
      cannonCd: 0,
      recoil: 0,
      mesh: tankRig.group,
      rig: tankRig,
      riderDmg: 95,
      blastDmg: 105,
      blastRadius: 14,
      fxTimer: 0
    };
    vehicles.push(tankEntry);
    if (loadTankGLB) tankEntry.loadDetail=()=>{
      loadTankGLB().then(glb => {
        if (!glb || tankEntry.destroyed || !tankEntry.mesh.parent) return;
        let turretNode = null, tubeNode = null;
        glb.traverse(o => {
          const nm = (o.name || '').toLowerCase();
          if (nm === 'turret') turretNode = o;
          else if (nm === 'tube') tubeNode = o;
          if (o.isMesh && o.material) {
            const m = o.material.clone();
            const isTrack = nm === 'tracks' || nm === 'wheels';
            m.vertexColors = false;
            m.color?.setHex(isTrack ? 0x26292e : 0x4b533e);
            m.roughness = isTrack ? 0.88 : 0.62;
            m.metalness = isTrack ? 0.25 : 0.34;
            o.material = m;
          }
        });
        if (turretNode && tubeNode && tubeNode.parent !== turretNode) {
          turretNode.add(tubeNode);
        }
        tankEntry.mesh.clear();
        tankEntry.mesh.add(glb);
        if (turretNode && tubeNode) {
          tankEntry.rig = { group: glb, turret: turretNode, barrel: tubeNode, barrelBaseZ: tubeNode.position.z };
        }
      }).catch(() => {});
    }
  }

  function releaseDriverCar(){
    if(!driverLoan)return;
    const {car,source,visual,garage}=driverLoan;
    driverLoan=null;
    source.mesh.add(visual);
    delete car.brVisual;
    if(car.modelNode===garage.model&&garage.model)garage.model.visible=garage.modelVisible;
    car.fallback.visible=garage.fallbackVisible;
    Object.assign(car,{spec:garage.spec,name:garage.name,nitro:garage.nitro,wheels:garage.wheels});
  }

  function takeParkedCar(car,source){
    const spec=carFleet[source.specIdx];
    if(!spec||source.type!=='car'||source.destroyed||!vehicles.includes(source)||!source.mesh.visible)return false;
    // Keep the rendered mesh and glazing; a pending detail uses the already-visible shell.
    const detail=source.detail?.visible?source.detail:null;
    const visual=detail||source.shell;
    if(visual?.parent!==source.mesh)return false;
    releaseDriverCar();
    const garage={model:car.modelNode,modelVisible:car.modelNode?.visible,fallbackVisible:car.fallback.visible,
      spec:car.spec,name:car.name,nitro:car.nitro,wheels:car.wheels};
    driverLoan={car,source,visual,garage};
    car.body.add(visual);
    car.brVisual=visual;
    if(car.modelNode)car.modelNode.visible=false;
    car.fallback.visible=false;
    Object.assign(car,{spec,name:spec.name,nitro:spec.nitroCap,wheels:detail?source.detailWheels:source.shellWheels,
      yaw:source.yaw,travelYaw:source.yaw,speed:0,hp:source.hp,maxHp:source.maxHp,destroyed:false});
    car.pos.copy(source.pos);
    car.mesh.rotation.y=source.yaw;car.body.rotation.x=car.body.rotation.z=0;
    car.mesh.visible=true;
    source.mesh.visible=false;source.destroyed=true;
    return true;
  }

  function clear() {
    releaseDriverCar();
    while (vehicles.length) {
      const v = vehicles.pop();
      v.parkedGlass?.forEach(material=>material.dispose());
      // Shells own their meshes and materials; detailed GLBs share cached resources.
      if(v.shell){
        v.shell.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
        v.shellMaterials.forEach(material=>material.dispose());
      }
      v.scorchedMaterial?.dispose();
      v.mesh?.removeFromParent();
    }
  }

  function raycast(origin, dir, maxDist, extraVehicles = []) {
    let best = null;
    let bestDist = maxDist;
    const all = extraVehicles.length ? [...vehicles, ...extraVehicles] : vehicles;
    for (let i = 0; i < all.length; i++) {
      const v = all[i];
      if (!v || v.destroyed || !v.mesh?.visible) continue;
      const cx = v.pos.x, cy = v.pos.y + (v.type === 'tank' ? 1.35 : 0.95), cz = v.pos.z;
      const vx = cx - origin.x, vy = cy - origin.y, vz = cz - origin.z;
      const proj = vx * dir.x + vy * dir.y + vz * dir.z;
      if (proj < 0.4 || proj > bestDist) continue;
      const dx = origin.x + dir.x * proj - cx;
      const dy = origin.y + dir.y * proj - cy;
      const dz = origin.z + dir.z * proj - cz;
      const rad = v.type === 'tank' ? 2.85 : v.type === 'plane' ? 4.2 : 2.15;
      if (dx * dx + dy * dy + dz * dz <= rad * rad) {
        bestDist = proj;
        best = { veh: v, dist: proj, point: new THREE.Vector3(origin.x + dir.x * proj, origin.y + dir.y * proj, origin.z + dir.z * proj) };
      }
    }
    return best;
  }

  function scorch(v) {
    const own=driverLoan?.car===v?driverLoan.source:v;
    (v.brVisual||v.mesh)?.traverse?.(o=>{
      if(o.isMesh&&o.material){
        own.scorchedMaterial??=new THREE.MeshStandardMaterial({color:0x1c1917,roughness:.95,metalness:.1});
        o.material=own.scorchedMaterial;
      }
    });
  }

  function attachParkedDetail(v,glb){
    if(!glb||v.destroyed||!v.mesh.parent)return null;
    // Parked glass uses tinted reflection instead of island transmission.
    // Never mutate the shared GLB materials when preparing a parked clone.
    const glass=new Map(),wheels=[];
    glb.traverse(o=>{
      if(/^wheel_(fl|fr|rl|rr)$/.test(o.name))wheels.push(o);
      if(!o.isMesh||!(o.material?.transmission>0))return;
      if(!glass.has(o.material)){
        const m=o.material.clone();
        m.name=o.material.name;
        m.transmission=0;m.transparent=true;m.opacity=.46;
        m.depthWrite=false;m.color.setHex(0x405369);
        glass.set(o.material,m);
      }
      o.material=glass.get(o.material);
    });
    v.parkedGlass=glass;v.detail=glb;v.detailWheels=wheels;glb.visible=false;
    v.mesh.add(glb);
    return glb;
  }
  function warmParkedDetail(index,glb){
    const v=vehicles[index];
    if(v?.type!=='car'||v.upgradedGLB)return null;
    const detail=attachParkedDetail(v,glb);
    if(detail)v.upgradedGLB=true;
    return detail;
  }

  let pendingModels=0;
  function tickEffects(dt, spawnParticle, focusPos, extraVehicles = []) {
    let requested=false;
    const all = extraVehicles.length ? [...vehicles, ...extraVehicles] : vehicles;
    for (let i = 0; i < all.length; i++) {
      const v = all[i];
      if (!v) continue;
      if(v.loadDetail&&!v.destroyed&&focusPos&&(v.pos.x-focusPos.x)**2+(v.pos.z-focusPos.z)**2<105**2){
        v.loadDetail();v.loadDetail=null;
      }
      if(focusPos&&v.type==='car'&&vehicles.includes(v)){
        const distanceSq=(v.pos.x-focusPos.x)**2+(v.pos.z-focusPos.z)**2;
        v.mesh.visible=!v.destroyed&&distanceSq<110**2;
        if(v.detail){
          const close=distanceSq<(v.detail.visible?52:45)**2;
          if(close!==v.detail.visible){
            for(const child of v.mesh.children)child.visible=child===v.detail?close:!close;
          }
        }
      }
      // Lazy GLB upgrade on nearby parked cars (never blocks mobile startup)
      if (!requested && pendingModels<2 && vehicles.includes(v) && Number.isInteger(v.specIdx) && v.type === 'car' && !v.upgradedGLB && !v.destroyed && loadCarGLB && focusPos) {
        const dx = v.pos.x - focusPos.x, dz = v.pos.z - focusPos.z;
        if (dx * dx + dz * dz < 55 * 55) {
          v.upgradedGLB = true;
          requested=true;
          pendingModels++;
          const needed=()=>!v.destroyed&&Boolean(v.mesh.parent);
          Promise.resolve().then(()=>needed()?loadCarGLB(v.specIdx,needed):null).then(glb=>attachParkedDetail(v,glb))
            .catch(()=>{}).finally(()=>{pendingModels--;});
        }
      }
      const st = vehicleHealthStage(v.hp, v.maxHp);
      if (st === 'smoke' || st === 'fire') {
        v.fxTimer -= dt;
        if (v.fxTimer <= 0) {
          v.fxTimer = st === 'fire' ? 0.08 : 0.16;
          spawnParticle(v.pos.x + (Math.random() - 0.5) * 1.2, v.pos.y + 1.1, v.pos.z + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2, 2.4 + Math.random() * 1.8, (Math.random() - 0.5) * 1.2, st === 'fire' ? 0.65 : 0.85, st === 'fire' ? 0.55 : 0.7);
        }
      }
    }
  }

  function updateTank(tank, dt, accel, steer, aimYaw, aimPitch, gY, clampBounds) {
    if (!tank || tank.destroyed) return;
    tank.cannonCd = Math.max(0, tank.cannonCd - dt);
    tank.recoil = Math.max(0, tank.recoil - dt * 2.5);
    const maxSpd = 15.5;
    if (accel > 0) tank.speed = Math.min(maxSpd, tank.speed + 11 * dt);
    else if (accel < 0) tank.speed = Math.max(-7.5, tank.speed - 14 * dt);
    else tank.speed *= Math.exp(-3.6 * dt);

    tank.yaw += steer * 1.15 * dt;
    const nx = tank.pos.x - Math.sin(tank.yaw) * tank.speed * dt;
    const nz = tank.pos.z - Math.cos(tank.yaw) * tank.speed * dt;
    const clamped = clampBounds(nx, nz);
    tank.pos.x = clamped.x;
    tank.pos.z = clamped.z;
    const gy = gY(tank.pos.x, tank.pos.z);
    tank.pos.y += (gy - tank.pos.y) * Math.min(1, dt * 12);
    tank.mesh.rotation.y = tank.yaw;

    if (tank.rig) {
      const targetRelYaw = aimYaw - tank.yaw;
      let diff = ((targetRelYaw - tank.turretYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      tank.turretYaw += Math.max(-2.2 * dt, Math.min(2.2 * dt, diff));
      tank.rig.turret.rotation.y = tank.turretYaw;
      tank.rig.barrel.rotation.x = Math.max(-0.18, Math.min(0.45, -aimPitch * 0.65));
      const baseBZ = tank.rig.barrelBaseZ ?? -1.45;
      tank.rig.barrel.position.z = baseBZ + tank.recoil * 0.45;
    }
  }

  return { vehicles, spawnParkedCars, warmParkedDetail, takeParkedCar, releaseDriverCar, clear, raycast, scorch, tickEffects, updateTank };
}
