import {savedKit} from './career.js';
import {getEffectiveStats} from './br-loadout.js';
import {Extrusion} from './profile-geometry.js';
import {placeMuzzleTracer,visualLaunchOffset,updateLaunchVisual} from './rendered-muzzle.js';
import * as THREE from 'three';
import { BR_WEAPONS, buildHeavyTankMesh } from './gunplay-models.js';
import {buildLicensedDisplayWeapon} from './licensed-weapon-art.js';
import { createBRBotSystem } from './br-bots.js';
import {createCreativeBotGround} from './creative-bot-ground.js';
import {createCreativeJetpack} from './creative-jetpack.js';

const WEAPON_IDS = [
  'm416', 'akm', 'scar_l', 'vector', 'mp5', 'm249',
  'mini14', 'kar98', 'awp', 'm870', 's12k', 'glock18', 'rpg', 'katana'
];

export function createCreativeSandboxController({
  scene, audio, state, vehicles, carFleet, planeFleet,
  equipCarSpec, equipPlaneSpec, loadTankGLB,canTestDriveCars=()=>false,
  interior,groundY, raycastDir, explodeAt, spawnParticle, enterMode,
  showPrompt, getAimRay, tracerOrigin, visualTracerOrigin=tracerOrigin, tankViewDirection, sandboxParking, releaseControls, openGarage,
  setTimeOfDay, setWeatherMode, onWarpPoint, openWorldPois = [],
  metroRailEnabled=()=>false,warpToMetroStation=()=>false,canSpawnVehicles=()=>true,canUseJetpack=()=>true, botGround=null
}) {
  let active = false;
  let activeMap = null;
  let weaponId = 'm416', kits={};
  let scoped = false;
  let fireCd = 0;
  let recoil = 0;
  let dockOpen = false;
  let activeTab = 'armory';
  let sandboxTank = null;
  let botKills = 0;

  const jet=createCreativeJetpack(),jetpack=jet.state;
  const tracers = [], linePool=[], lineShape=new Extrusion(.018,.018,1);
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.92 });
  const projectiles = [];
  const rocketGeo = new Extrusion(0.18, 0.18, 0.56);
  const rocketMat = new THREE.MeshStandardMaterial({ color: 0xe5a93c, metalness: 0.5, roughness: 0.35 });

  let _kbTimer = 0;
  const practice=botGround?createCreativeBotGround(botGround):null;
  const botSys = createBRBotSystem({interior,practice,
    scene,
    groundY,
    raycastDir,
    audio,
    spawnParticle,
    onKillFeed: (msg) => {
      botKills++;
      syncHud();
      const kb = document.getElementById('br-kill-banner');
      if (kb) {
        kb.textContent = msg.killer+' / '+msg.victim;
        kb.classList.add('show');
        clearTimeout(_kbTimer);
        _kbTimer = setTimeout(() => kb.classList.remove('show'), 2200);
      }
    },
    onGunshotPing: null,
    onSpawnDeathCrate: null
  });

  function spawnTracer(start,end,direction){
    if(!start)return;
    const mesh=linePool.pop()||new THREE.Mesh(lineShape,tracerMat);
    if(!placeMuzzleTracer(mesh,start,end,direction)){linePool.push(mesh);return;}
    scene.add(mesh);
    tracers.push({ mesh, life: 0.075 });
  }

  function triggerHitmarker(isHead = false) {
    const hm = document.getElementById('br-hitmarker');
    if (!hm) return;
    hm.style.color = isHead ? '#e5a93c' : '#ffffff';
    hm.classList.add('show');
    clearTimeout(hm._t);
    hm._t = setTimeout(() => hm.classList.remove('show'), 120);
  }

  function setScopedUI(on) {
    scoped = Boolean(on);
    const spec = BR_WEAPONS[weaponId];
    const optic=kits[weaponId]?kits[weaponId].scope:['sniper','dmr'].includes(spec?.cat)?'scope_8x':null;
    const isSniper=optic==='scope_8x'||optic==='scope_4x';
    const scopeEl = document.getElementById('sniper-scope');
    const tagEl = document.getElementById('scope-tag');
    if (scopeEl) scopeEl.classList.toggle('open', scoped && isSniper);
    if (tagEl && spec) tagEl.textContent = `${spec.name} · ${isSniper ? (optic==='scope_4x'?'4× OPTIC':'8× OPTIC') : 'ADS'} · R-CLICK / EXIT`;
    document.body.classList.toggle('sniper-scoped', scoped && isSniper);
    document.getElementById('t-scope')?.classList.toggle('down', scoped);
  }

  function toggleADS() {
    if (!active || state.mode !== 'foot') return false;
    setScopedUI(!scoped);
    return scoped;
  }

  function equipWeapon(id) {
    if (!BR_WEAPONS[id]) return;
    weaponId = id;
    setScopedUI(false);
    window._lastSandboxWKey = '';
    syncHud();
    renderDock();
    showPrompt(`EQUIPPED ${BR_WEAPONS[id].name}`, 1.4);
  }

  function buildActiveWeaponMesh() {
    const spec = BR_WEAPONS[weaponId];
    const defaultAtts = (spec?.cat === 'sniper' || spec?.cat === 'dmr')
      ? { scope: 'scope_8x' }
      : (spec?.cat === 'ar' || spec?.cat === 'smg' ? { scope: 'red_dot', grip: 'vert_grip' } : {});
    return buildLicensedDisplayWeapon(weaponId, kits[weaponId]??defaultAtts);
  }

  function fireActiveWeapon() {
    if (!active || fireCd > 0) return false;
    if (state.mode === 'tank' && sandboxTank) {
      return fireSandboxTankCannon();
    }
    if (state.mode !== 'foot') return false;

    const spec=getEffectiveStats({id:weaponId,attachments:kits[weaponId]});
    fireCd = spec.cooldown || 0.12;
    state.handSwing = 1.0;

    if (spec.cat === 'melee') {
      audio.playSwordSwing();
      const ray = getAimRay();
      const hitBot = botSys.raycast(ray.origin, ray.direction, 3.6);
      if (hitBot) {
        triggerHitmarker(false);
        botSys.damageBot(hitBot.bot, spec.damage || 68, ray.direction.x * 7, ray.direction.z * 7, 'YOU', spec.name, true);
      }
      return true;
    }

    if (spec.cat === 'rpg') {
      audio.playGunshot?.('rpg');
      const ray = getAimRay();
      const m = new THREE.Mesh(rocketGeo, rocketMat);
      m.position.copy(tracerOrigin());
      m.lookAt(m.position.clone().add(ray.direction));
      scene.add(m);
      const simulation=m.position.clone(), visual=visualLaunchOffset(simulation,visualTracerOrigin(weaponId));
      updateLaunchVisual(m.position,simulation,visual,0);
      projectiles.push({ mesh: m, pos: simulation, visual, vel: ray.direction.clone().multiplyScalar(54), life: 4.0 });
      recoil = Math.min(0.24, recoil + 0.14);
      return true;
    }

    audio.playGunshot?.(spec.sfx||spec.cat,spec.silent?.25:1);
    const ray = getAimRay();
    const pellets = spec.pellets || 1;
    const baseSpread = spec.spread * (scoped ? 0.18 : 0.72);
    let impact='';
    const startPt=visualTracerOrigin(weaponId);
    for (let p = 0; p < pellets; p++) {
      const dir = ray.direction.clone();
      dir.x += (Math.random() - 0.5) * baseSpread * 2;
      dir.y += (Math.random() - 0.5) * baseSpread * 2;
      dir.z += (Math.random() - 0.5) * baseSpread * 2;
      dir.normalize();
      const worldHit = raycastDir(ray.origin, dir, spec.range || 160);
      const maxD = worldHit ? worldHit.dist : (spec.range || 160);
      const botHit = botSys.raycast(ray.origin, dir, maxD);

      if (botHit) {
        impact='hit';triggerHitmarker(botHit.isHead);
        const dmg = Math.round((spec.damage || 36) * (botHit.isHead ? 1.8 : 1.0));
        botSys.damageBot(botHit.bot, dmg, dir.x * 4, dir.z * 4, 'YOU', spec.name, true);
        spawnTracer(startPt, botHit.point,dir);
        spawnParticle(botHit.point.x, botHit.point.y, botHit.point.z, (Math.random() - 0.5) * 3, 2, (Math.random() - 0.5) * 3, 0.3, 0.32);
      } else {
        const endPt = worldHit ? worldHit.point : ray.origin.clone().addScaledVector(dir, maxD);
        spawnTracer(startPt, endPt,dir);
        if (worldHit) {
          impact||='surface';
          spawnParticle(worldHit.point.x, worldHit.point.y, worldHit.point.z, (Math.random() - 0.5) * 2.5, 1.8, (Math.random() - 0.5) * 2.5, 0.25, 0.24);
        }
      }
    }
    if(impact)audio.playImpact?.(impact,impact==='surface'?.43:.69);
    const kick = (spec.recoil || 0.04) * (scoped ? 0.45 : 0.75);
    state.pitch = Math.min(1.42, state.pitch + kick * 0.48);
    recoil = Math.min(0.18, recoil + kick);
    return true;
  }

  function fireSandboxTankCannon() {
    if (!sandboxTank || sandboxTank.cannonCd > 0) return false;
    sandboxTank.cannonCd = 1.1;
    sandboxTank.recoil = 0.45;
    audio.playExplosion?.();
    const dir = tankViewDirection(sandboxTank);
    const mPos = sandboxTank.pos.clone().add(new THREE.Vector3(0, 2.0, 0)).addScaledVector(dir, 2.8);
    const m = new THREE.Mesh(rocketGeo, rocketMat);
    m.scale.set(1.4, 1.4, 1.4);
    m.position.copy(mPos);
    m.lookAt(mPos.clone().add(dir));
    scene.add(m);
    projectiles.push({ mesh: m, pos: m.position, vel: dir.multiplyScalar(68), life: 4.0 });
    return true;
  }

  function updateTank(tank, dt, acc = 0, steerIn = 0, orbitYaw = null, orbitPitch = 0, getFloor = null, clampBounds = null) {
    if (!tank || tank.destroyed) return;
    tank.cannonCd = Math.max(0, (tank.cannonCd || 0) - dt);
    if (tank.recoil > 0) tank.recoil = Math.max(0, tank.recoil - dt * 1.4);
    if (dt > 0) {
      tank.yaw += steerIn * 1.45 * dt;
      if (Math.abs(acc) > 0.05) {
        tank.speed = Math.max(-7.5, Math.min(15.5, (tank.speed || 0) + acc * 14.0 * dt));
      } else {
        tank.speed = (tank.speed || 0) * Math.exp(-5.0 * dt);
      }
      const nx = tank.pos.x - Math.sin(tank.yaw) * tank.speed * dt;
      const nz = tank.pos.z - Math.cos(tank.yaw) * tank.speed * dt;
      const b = clampBounds ? clampBounds(nx, nz) : { x: nx, z: nz };
      tank.pos.x = b.x;
      tank.pos.z = b.z;
      const fy = (getFloor ? getFloor(tank.pos.x, tank.pos.z) : groundY(tank.pos.x, tank.pos.z)) + 0.05;
      tank.pos.y += (fy - tank.pos.y) * Math.min(1, 12 * dt);
      tank.mesh.rotation.y = tank.yaw;
      if (tank.rig?.turret && orbitYaw !== null) {
        tank.rig.turret.rotation.y = orbitYaw - tank.yaw;
      }
      if (tank.rig?.barrel && tank.rig.barrelBaseZ !== undefined) {
        tank.rig.barrel.position.z = tank.rig.barrelBaseZ + tank.recoil * 0.45;
      }
    }
  }

  async function spawnAndEnterVehicle(kind, idx = 0, {stockOnly=false} = {}) {
    const canSeatCar=()=>canTestDriveCars()&&(!stockOnly||state.mode==='foot');
    if(!canSpawnVehicles()){showPrompt('Exit the train at a station first.',2);return false;}
    if(kind==='car'&&(!Number.isInteger(idx)||!carFleet[idx]||!canSeatCar()))return false;
    let sx = state.px - Math.sin(state.yaw) * 6.5;
    let sz = state.pz - Math.cos(state.yaw) * 6.5;
    let yaw=state.yaw;
    if(kind==='car'||kind==='tank'||kind==='heli'||kind==='boat'){
      const site=sandboxParking(sx,sz,yaw,kind);
      if(!site){showPrompt(kind==='boat'?'No open water nearby':'No clear departure lane nearby',2);return;}
      sx=site.x;sz=site.z;yaw=site.yaw;
    }
    const gy = groundY(sx, sz);

    if (kind === 'car') {
      if(await equipCarSpec(idx,{stockOnly})!==true||!canSeatCar()||!canSpawnVehicles())return false;
      const c = vehicles.car;
      Object.assign(c,{destroyed:false,hp:1000,maxHp:1000,speed:0,steer:0,drift:false,boosting:false});
      c.pos.set(sx, gy + 0.08, sz);
      c.yaw = c.travelYaw = yaw;
      if (c.mesh) c.mesh.visible = true;
      if(enterMode('car')===false)return false;
      showPrompt(`TEST DRIVE · ${c.name}`, 1.8);
      setDockOpen(false);
      document.getElementById('creative-test-drive-dialog')?.close?.();
      return true;
    } else if (kind === 'plane') {
      await equipPlaneSpec(idx);
      if(!canSpawnVehicles())return false;
      const p = vehicles.plane;
      p.destroyed = false; p.hp = 1000; p.maxHp = 1000; p.speed = 18; p.throttle = 0.65;
      p.pos.set(sx, Math.max(gy+24,(activeMap?.maxY??60)+12,state.py+12), sz);
      p.yaw = state.yaw; p.pitch = 0.02; p.roll = 0;
      if (p.mesh) p.mesh.visible = true;
      enterMode('plane');
      showPrompt(`PILOTING ${p.name} (AIRBORNE)`, 1.8);
    } else if (kind === 'heli') {
      const h = vehicles.heli;
      h.destroyed = false; h.hp = 1000; h.maxHp = 1000; h.vx = h.vy = h.vz = 0;
      h.pos.set(sx, gy + 0.15, sz);
      h.yaw = yaw;
      if (h.mesh) h.mesh.visible = true;
      enterMode('heli');
      showPrompt('PILOTING ROTOR-H6 HELICOPTER', 1.8);
    } else if (kind === 'boat') {
      const b = vehicles.boat;
      b.pos.set(sx,(activeMap?.waterY??16)+.65,sz);
      b.yaw = state.yaw; b.speed = 0;
      if (b.mesh) b.mesh.visible = true;
      enterMode('boat');
      showPrompt('CAPTAINING MARINER-X YACHT', 1.8);
    } else if (kind === 'tank') {
      if (!sandboxTank) {
        const rig = buildHeavyTankMesh(0x3b4d34);
        scene.add(rig.group);
        sandboxTank = {
          id: 'sandbox_tank', type: 'tank', name: 'M1X TITAN TANK',
          hp: 2000, maxHp: 2000, destroyed: false,
          pos: rig.group.position, yaw: state.yaw, pitch: 0, speed: 0, cannonCd: 0, recoil: 0,
          mesh: rig.group, rig
        };
        if (loadTankGLB) {
          loadTankGLB().then(glb => {
            if (!glb || !sandboxTank) return;
            let turretNode = null, tubeNode = null;
            glb.traverse(o => {
              const nm = (o.name || '').toLowerCase();
              if (nm === 'turret') turretNode = o; else if (nm === 'tube') tubeNode = o;
              if (o.isMesh && o.material) {
                const m = o.material.clone();
                m.vertexColors = false;
                m.color?.setHex(nm === 'tracks' || nm === 'wheels' ? 0x26292e : 0x4b533e);
                o.material = m;
              }
            });
            if (turretNode && tubeNode && tubeNode.parent !== turretNode) turretNode.add(tubeNode);
            sandboxTank.mesh.clear();
            sandboxTank.mesh.add(glb);
            if (turretNode && tubeNode) sandboxTank.rig = { group: glb, turret: turretNode, barrel: tubeNode, barrelBaseZ: tubeNode.position.z };
          }).catch(() => {});
        }
      }
      sandboxTank.destroyed = false; sandboxTank.hp = 2000; sandboxTank.speed = 0;
      sandboxTank.pos.set(sx, gy + 0.08, sz);
      sandboxTank.mesh.rotation.y = sandboxTank.yaw = yaw;
      sandboxTank.mesh.visible = true;
      enterMode('tank', sandboxTank);
      showPrompt('COMMANDING M1X TITAN HEAVY TANK', 1.8);
    }
    setDockOpen(false);
  }

  function spawnSquadBots(count = 5) {
    if(!active||!practice)return;
    if(state.flyMode||jetpack.active||state.mode==='plane'||state.mode==='heli'){
      showPrompt('Land before spawning bots.',1.8);return;
    }
    const seed=Math.floor(Math.random()*0x100000000);
    const points=practice.plan({x:state.px,y:state.py,z:state.pz},count,seed);
    if(!points.length){showPrompt('No clear ground nearby for bots.',1.8);return;}
    const spawned=botSys.spawnPracticeBots(points,seed);
    syncHud();
    showPrompt(spawned===count?`Spawned ${spawned} tactical targets`:`Room for ${spawned} of ${count} tactical targets`,1.8);
  }

  function setDockOpen(open) {
    dockOpen = Boolean(open);
    document.getElementById('sandbox-dock')?.classList.toggle('open', dockOpen);
    for (const id of ['sandbox-toggle-btn','sb-loadout']) {
      document.getElementById(id).setAttribute('aria-expanded',String(dockOpen));
    }
    if (dockOpen && document.pointerLockElement) document.exitPointerLock();
    if (dockOpen) releaseControls?.();
    updateJetpackHud();
  }

  const flightButton=document.getElementById('sb-fly-badge');
  const jetButton=document.getElementById('sb-jetpack-toggle');
  const jetNote=document.getElementById('sb-jetpack-note');
  const jetOnFoot=()=>active&&state.mode==='foot'&&canUseJetpack();
  const jetReady=(onFoot=jetOnFoot())=>onFoot&&!state.flyMode&&!state.swimming&&!dockOpen;
  let lastJetHud=-1;
  function updateJetpackHud() {
    const accessible=jetOnFoot(),ready=jetReady(accessible),equipped=jetpack.equipped;
    if(!ready)jet.suspend();
    const tag=(accessible?1:0)|(ready?2:0)|(equipped?4:0)|(state.flyMode?8:0);
    if(lastJetHud===tag)return;
    lastJetHud=tag;
    document.body.classList.toggle('sb-jet-ready',ready&&equipped);
    jetButton.hidden=!accessible;
    jetButton.setAttribute('aria-pressed',String(equipped));
    jetNote.textContent=!equipped?'Stowed':state.flyMode?'Free Flight on':'Unlimited';
  }
  function toggleJetpack() {
    if(!jetOnFoot())return false;
    jet.toggle();
    updateJetpackHud();
    return true;
  }
  jetButton.onclick=toggleJetpack;
  const compass=document.getElementById('sb-compass');
  const compassLabels=['N','NE','E','SE','S','SW','W','NW'];
  let lastHeading=-1,lastFlight;
  function updateInstruments(){
    const yaw=state.mode==='foot'?state.yaw:state.mode==='tank'?state.orbitYaw:vehicles[state.mode]?.yaw??state.yaw;
    const heading=(Math.round(-yaw*180/Math.PI)%360+360)%360;
    if(heading!==lastHeading){
      lastHeading=heading;
      compass.lastElementChild.textContent=compassLabels[Math.round(heading/45)%8]+' '+String(heading).padStart(3,'0')+'°';
      compass.firstElementChild.style.backgroundPositionX=(-heading*2)+'px';
    }
    if(lastFlight!==state.flyMode){
      lastFlight=state.flyMode;
      flightButton.setAttribute('aria-pressed',String(state.flyMode));
      document.body.classList.toggle('sb-airborne',state.flyMode);
    }
    updateJetpackHud();
  }
  flightButton.onclick=()=>{if(active&&state.mode==='foot'){state.flyMode=!state.flyMode;updateInstruments();}};
  document.getElementById('sb-loadout').onclick=()=>{
    dockEl.querySelector('[data-sbtab="armory"]').click();setDockOpen(true);
  };
  function syncHud() {
    const mapEl = document.getElementById('sb-map-name');
    const weapEl = document.getElementById('sb-weapon-name');
    updateInstruments();
    const botsEl = document.getElementById('sb-bots-count');
    if (mapEl) mapEl.textContent = activeMap ? activeMap.name : 'METROPOLIS';
    if (weapEl) weapEl.textContent = BR_WEAPONS[weaponId]?.name || 'M416';
    const count=botSys.aliveCount();
    botsEl.hidden=!count;
    botsEl.textContent=count+' hostile'+(count===1?'':'s');
  }

  function makeCarTrialGrid(){
    const section=document.createElement('section');
    section.className='sb-test-drives';
    const title=document.createElement('h3');
    title.textContent='Free car test drives';
    const note=document.createElement('p');
    note.textContent='Try any car here. Nothing is bought or equipped in your Garage.';
    const grid=document.createElement('div');
    grid.className='sb-grid';
    carFleet.forEach((offer,index)=>{
      const button=document.createElement('button');
      button.type='button';button.className='sb-btn';
      button.dataset.vehicleId=offer.id;
      const name=document.createElement('strong'),hint=document.createElement('small');
      name.textContent=offer.name;
      hint.textContent=offer.id==='phantom'?offer.rank+' · Phase: Q or touch':offer.rank+' · Test drive';
      button.append(name,hint);
      button.onclick=event=>{event.stopPropagation();spawnAndEnterVehicle('car',index);};
      grid.append(button);
    });
    section.append(title,note,grid);
    return section;
  }

  function openCarTrials(){
    if(!canTestDriveCars())return false;
    const panel=document.getElementById('creative-test-drive-dialog');
    panel.querySelector('[data-car-trials]').replaceChildren(makeCarTrialGrid());
    releaseControls?.();
    if(document.pointerLockElement)document.exitPointerLock();
    if(!panel.open)panel.showModal();
    return true;
  }

  function renderDock() {
    const body = document.getElementById('sandbox-dock-body');
    if (!body) return;
    body.replaceChildren();

    const makeBtn = (label, activeItem, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sb-btn' + (activeItem ? ' active' : '');
      b.textContent = label;
      b.onclick = (e) => { e.stopPropagation(); onClick(); };
      return b;
    };

    if (activeTab === 'armory') {
      const hdr = document.createElement('div'); hdr.className = 'sb-sec'; hdr.textContent = 'SELECT WEAPON (UNLIMITED AMMO)';
      const grid = document.createElement('div'); grid.className = 'sb-grid';
      for (const wid of WEAPON_IDS) {
        const sp = BR_WEAPONS[wid];
        if (!sp) continue;
        grid.append(makeBtn(sp.name, wid === weaponId, () => equipWeapon(wid)));
      }
      body.append(hdr, grid);
    } else if (activeTab === 'vehicles') {
      const hdrA = document.createElement('div'); hdrA.className = 'sb-sec'; hdrA.textContent = 'AIRCRAFT, ARMOR & SEA';
      const gridA = document.createElement('div'); gridA.className = 'sb-grid';
      planeFleet.forEach((sp, i) => gridA.append(makeBtn(`${sp.rank} · ${sp.name}`, false, () => spawnAndEnterVehicle('plane', i))));
      gridA.append(
        makeBtn('ROTOR-H6 HELICOPTER', false, () => spawnAndEnterVehicle('heli', 0)),
        makeBtn('M1X TITAN TANK', false, () => spawnAndEnterVehicle('tank', 0)),
        makeBtn('MARINER-X YACHT', false, () => spawnAndEnterVehicle('boat', 0))
      );
      if(!activeMap&&metroRailEnabled()){
        const rail=document.createElement('div');rail.className='sb-grid';
        const train=makeBtn('TRAIN - GO TO STATION', false, () => {
          if(warpToMetroStation())setDockOpen(false);
        });
        train.dataset.vehicleId='metropolis-train';
        train.setAttribute('aria-describedby','metro-tools-note');
        const note=document.createElement('p');
        note.id='metro-tools-note';note.textContent='Coastal Loop: five districts. Go to the nearest platform and board when the train stops.';
        rail.append(train);body.append(rail,note);
      }
      body.append(makeCarTrialGrid(),hdrA,gridA);
    } else if (activeTab === 'world') {
      const hdrM = document.createElement('div'); hdrM.className = 'sb-sec'; hdrM.textContent = 'MOVEMENT, TIME & WEATHER';
      const gridM = document.createElement('div'); gridM.className = 'sb-grid';
      gridM.append(
        makeBtn(`FREE FLIGHT: ${state.flyMode ? 'ON' : 'OFF'} (G)`, state.flyMode, () => {
          state.flyMode = !state.flyMode;
          syncHud();
          renderDock();
        }),
        makeBtn(jetpack.equipped?'Stow jetpack (unlimited)':'Equip jetpack (unlimited)',jetpack.equipped,()=>{
          if(toggleJetpack())renderDock();
        }),
        makeBtn(`VIEW: ${state.camFirstPerson ? '1ST PERSON' : '3RD PERSON'} (V)`, !state.camFirstPerson, () => {
          state.camFirstPerson = !state.camFirstPerson;
          renderDock();
        }),
        makeBtn('TIME: MORNING', false, () => setTimeOfDay?.(0.28)),
        makeBtn('TIME: GOLDEN HOUR', false, () => setTimeOfDay?.(0.47)),
        makeBtn('TIME: MIDNIGHT', false, () => setTimeOfDay?.(0.75)),
        makeBtn('WEATHER: CLEAR', false, () => setWeatherMode?.('Clear')),
        makeBtn('WEATHER: RAIN STORM', false, () => setWeatherMode?.('Storm'))
      );
      const hdrP = document.createElement('div'); hdrP.className = 'sb-sec'; hdrP.textContent = 'FAST TRAVEL LANDMARKS';
      const gridP = document.createElement('div'); gridP.className = 'sb-grid';
      const pois = activeMap?.pois?.length ? activeMap.pois : openWorldPois;
      for (const p of pois) {
        gridP.append(makeBtn(p.name, false, () => {
          onWarpPoint?.(p.x, p.z, p.name);
          setDockOpen(false);
        }));
      }
      body.append(hdrM, gridM, hdrP, gridP);
    } else if (activeTab === 'bots') {
      const hdrB = document.createElement('div'); hdrB.className = 'sb-sec'; hdrB.textContent = 'COMBAT SANDBOX BOTS';
      const gridB = document.createElement('div'); gridB.className = 'sb-grid';
      gridB.append(
        makeBtn('+5 TACTICAL BOTS', false, () => spawnSquadBots(5)),
        makeBtn('+10 TACTICAL BOTS', false, () => spawnSquadBots(10)),
        makeBtn('CLEAR ALL BOTS', false, () => { botSys.clear(); syncHud(); showPrompt('BOT SQUAD CLEARED', 1.4); }),
        makeBtn('OPEN GARAGE SHOWROOM', false, () => { setDockOpen(false); openGarage?.('car'); })
      );
      body.append(hdrB, gridB);
    }
  }

  // Bind dock chrome once
  const dockEl = document.getElementById('sandbox-dock');
  document.getElementById('sandbox-toggle-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setDockOpen(!dockOpen);
  });
  document.getElementById('sb-close-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setDockOpen(false);
  });
  dockEl?.querySelectorAll('[data-sbtab]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      activeTab = btn.dataset.sbtab;
      dockEl.querySelectorAll('[data-sbtab]').forEach(t => {
        const selected = t === btn;
        t.classList.toggle('active',selected);
        t.setAttribute('aria-pressed',String(selected));
      });
      renderDock();
    });
  });

  function start(mapCfg = null) {
    active = true;
    const kit=savedKit();kits=kit.kits||{};
    weaponId=Object.hasOwn(BR_WEAPONS,kit.starter)&&kits[kit.starter]?kit.starter:'m416';
    fireCd=0;
    state.swimming=false;state.swimEnergy=100;
    activeMap = mapCfg;
    botKills = 0;
    botSys.clear();
    setScopedUI(false);
    jet.reset();
    state.flyMode = false;
    document.body.classList.add('mode-creative');
    window._lastSandboxWKey = '';
    setDockOpen(false);
    syncHud();
    renderDock();
    updateInstruments();
  }

  function stop() {
    active = false;
    setScopedUI(false);
    setDockOpen(false);
    lastFlight=undefined;
    document.body.classList.remove('mode-creative','sb-airborne','sb-nearby','sb-jet-ready');
    updateJetpackHud();
    botSys.clear();
    if (sandboxTank) {
      sandboxTank.mesh?.removeFromParent();
      sandboxTank = null;
    }
    while (tracers.length) tracers.pop().mesh.removeFromParent();
    while (projectiles.length) projectiles.pop().mesh.removeFromParent();
  }

  function update(dt, t) {
    if (!active) return;
    updateInstruments();
    fireCd = Math.max(0, fireCd - dt);
    recoil = Math.max(0, recoil - dt * 1.9);

    for (let i = tracers.length - 1; i >= 0; i--) {
      tracers[i].life -= dt;
      if (tracers[i].life <= 0) {
        linePool.push(tracers[i].mesh.removeFromParent());
        tracers.splice(i, 1);
      }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;
      const step = pr.vel.clone().multiplyScalar(dt);
      pr.pos.add(step);
      if(pr.pos!==pr.mesh.position)updateLaunchVisual(pr.mesh.position,pr.pos,pr.visual,dt);
      const hitWorld = raycastDir(pr.pos, pr.vel.clone().normalize(), 1.4);
      const hitBot = botSys.raycast(pr.pos, pr.vel.clone().normalize(), 1.6);
      if (hitWorld || hitBot || pr.life <= 0) {
        const expPt = pr.pos.clone();
        explodeAt(expPt.x, expPt.y, expPt.z, 5.2, false);
        audio.playExplosion?.();
        for (const b of botSys.bots) {
          if (!b.alive) continue;
          const d = b.pos.distanceTo(expPt);
          if (d < 9.5) {
            const dmg = Math.round(135 * (1 - d / 10));
            botSys.damageBot(b, dmg, 0, 0, 'YOU', 'EXPLOSIVE', true);
          }
        }
        pr.mesh.removeFromParent();
        projectiles.splice(i, 1);
      }
    }

    if(sandboxTank&&state.mode!=='tank'){
      sandboxTank.speed=0;
      sandboxTank.cannonCd=Math.max(0,sandboxTank.cannonCd-dt);
    }

    const focus = state.mode === 'foot'
      ? new THREE.Vector3(state.px, state.py, state.pz)
      : (state.mode === 'tank' && sandboxTank ? sandboxTank.pos : (vehicles[state.mode]?.pos || new THREE.Vector3(state.px, state.py, state.pz)));

    botSys.update(dt, t, { alive: false, x: focus.x, y: focus.y, z: focus.z }, null, [], () => {}, () => false, 0, 1);
  }

  return {
    get active() { return active; },
    get scoped() { return scoped; },
    get recoil() { return recoil; },
    get weaponId() { return weaponId; },
    get jetpack() { return jetpack; },
    suspendJetpack: jet.suspend,
    thrustJetpack: (held,allowed) => jet.thrust(held,allowed&&jetReady()),
    get bots() { return botSys.bots; },
    get botKills() { return botKills; },
    start,
    stop,
    update,
    fireActiveWeapon,
    clearADS:()=>setScopedUI(false),
    toggleADS,
    setScopedUI,
    equipWeapon,
    setDockOpen,
    toggleDock: () => setDockOpen(!dockOpen),
    buildActiveWeaponMesh,
    spawnAndEnterVehicle,
    openCarTrials,
    updateTank,
    getActiveTank: () => sandboxTank,
    getTargetFov: (baseFov, sprinting, carBoost, planeBoost) => {
      if (scoped) {
        if(kits[weaponId]?.scope)return getEffectiveStats({id:weaponId,attachments:kits[weaponId]}).zoomFov;
        const k = BR_WEAPONS[weaponId]?.cat;
        if (!kits[weaponId]&&(k === 'sniper' || k === 'dmr')) return 16;
        return Math.max(36, baseFov - 22);
      }
      if (state.mode === 'foot' && (sprinting || state.slideTimer > 0)) return baseFov + 7;
      if (state.mode === 'car' && carBoost) return baseFov + 10;
      if (state.mode === 'plane' && planeBoost) return baseFov + 9;
      return baseFov;
    }
  };
}
