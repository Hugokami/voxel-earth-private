import {ProfileGeometry} from './profile-geometry.js';
import * as THREE from 'three';
import { prepareCreatures, mountCreature } from './creatures.js';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _projGeo = new THREE.SphereGeometry(0.32, 8, 6);
const _ringGeo = new THREE.TorusGeometry(1.75, 0.08, 6, 24);
const _boxGeo = new ProfileGeometry(1, 1, 1);

function makeBossBar(name, accentHex) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 48;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(4.8, 0.9, 1);
  let lastKey = '';
  function draw(hp, maxHp, phase) {
    const key = `${hp}|${phase}`;
    if (key === lastKey) return;
    lastKey = key;
    ctx.clearRect(0, 0, 256, 48);
    ctx.fillStyle = 'rgba(8,12,22,0.82)';
    ctx.fillRect(6, 4, 244, 40);
    ctx.strokeStyle = phase > 1 ? '#f97316' : '#' + accentHex.toString(16).padStart(6, '0');
    ctx.lineWidth = 2;
    ctx.strokeRect(7, 5, 242, 38);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${name.toUpperCase()}  ·  P${phase}`, 128, 21);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(18, 27, 220, 11);
    const pct = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = phase > 1 ? '#ef4444' : '#' + accentHex.toString(16).padStart(6, '0');
    ctx.fillRect(18, 27, Math.round(220 * pct), 11);
    tex.needsUpdate = true;
  }
  return { sp, draw, dispose() { tex.dispose(); mat.dispose(); } };
}

function addPart(parent, w, h, d, x, y, z, color, emissive = false) {
  const mat = new THREE.MeshStandardMaterial({
    color, roughness: emissive ? 0.25 : 0.72, metalness: emissive ? 0.15 : 0.25,
    emissive: emissive ? color : 0x000000, emissiveIntensity: emissive ? 0.95 : 0
  });
  const m = new THREE.Mesh(_boxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function createGuardianBoss(scene, realmSpec, trial, mobile = false) {
  const root = new THREE.Group();
  const rigHolder = new THREE.Group();
  const fallbackBody = new THREE.Group();
  const crown = new THREE.Group();
  root.add(rigHolder, fallbackBody, crown);
  scene.add(root);

  const color = realmSpec.color;
  const spec = trial.spec;
  const darkMatColor = 0x1e2235;

  // Immediate distinct procedural guardian silhouette (replaced cleanly if GLB loads)
  addPart(fallbackBody, 1.35, 1.8, 1.1, 0, 1.0, 0, darkMatColor);
  addPart(fallbackBody, 0.95, 0.95, 0.95, 0, 2.35, 0, color, true);
  for (const s of [-1, 1]) {
    addPart(fallbackBody, 0.48, 1.45, 0.48, s * 1.05, 1.15, 0, darkMatColor);
    addPart(fallbackBody, 0.36, 0.36, 0.36, s * 1.05, 0.35, 0, color, true);
  }
  if (spec.style === 'lightning' || spec.style === 'void') {
    for (const s of [-1, 1]) addPart(fallbackBody, 1.9, 0.18, 0.75, s * 1.85, 1.75, -0.25, color, true);
  }

  // Realm aura ring + floating shards (stays visible on both GLB & procedural rig)
  const auraMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 });
  const auraRing = new THREE.Mesh(_ringGeo, auraMat);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.25;
  crown.add(auraRing);
  const shards = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sh = addPart(crown, 0.24, 0.62, 0.24, Math.cos(a) * 1.95, 1.9, Math.sin(a) * 1.95, color, true);
    shards.push(sh);
  }

  const bar = makeBossBar(trial.name, color);
  bar.sp.position.set(0, spec.style === 'lightning' ? 4.2 : 3.6, 0);
  root.add(bar.sp);
  bar.draw(trial.hp, trial.maxHp, trial.phase);

  let creatureCtrl = null;
  let disposed = false;
  if (spec.creature) {
    prepareCreatures([spec.creature]).then(map => {
      if (disposed) return;
      const tpl = map.get(spec.creature);
      if (!tpl) return;
      creatureCtrl = mountCreature(rigHolder, tpl, mobile);
      if (creatureCtrl) {
        const scaleMap = { sentinel: 1.65, drake: 0.42, charger: 0.85, guardian: 0.82, moth: 0.92 };
        const sc = scaleMap[spec.creature] || 1.0;
        rigHolder.scale.setScalar(sc);
        fallbackBody.visible = false;
      }
    }).catch(() => {});
  }

  const projectiles = [];
  const projMat = new THREE.MeshBasicMaterial({ color });
  const projP2Mat = new THREE.MeshBasicMaterial({ color: 0xff5a36 });
  let hitFlash = 0;
  let blinkAngle = 0;
  let blinkTimer = 3.2;

  function spawnBolt(origin, dir, speed, dmg, homing = false, p2 = false) {
    const mesh = new THREE.Mesh(_projGeo, p2 ? projP2Mat : projMat);
    mesh.position.copy(origin);
    if (p2) mesh.scale.setScalar(1.25);
    scene.add(mesh);
    projectiles.push({ mesh, vel: dir.clone().multiplyScalar(speed), dmg, life: 4.5, homing });
  }

  function firePattern(playerPos, trialState) {
    const p2 = trialState.phase > 1;
    const origin = _v1.set(root.position.x, root.position.y + 1.65, root.position.z);
    const toPlayer = _v2.set(playerPos.x - origin.x, (playerPos.y + 0.9) - origin.y, playerPos.z - origin.z).normalize();
    const dmg = Math.round(spec.dmg * (p2 ? 1.2 : 1.0));
    creatureCtrl?.play('attack');

    if (spec.style === 'magma') {
      spawnBolt(origin, toPlayer, p2 ? 15.5 : 13.0, dmg, false, p2);
      if (p2) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          spawnBolt(origin, new THREE.Vector3(Math.cos(a), -0.14, Math.sin(a)).normalize(), 11.5, Math.round(dmg * 0.75), false, true);
        }
      }
    } else if (spec.style === 'lightning') {
      const right = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x).normalize();
      for (const s of [-0.75, 0.75]) {
        const o = origin.clone().addScaledVector(right, s);
        spawnBolt(o, toPlayer, p2 ? 19.5 : 16.5, dmg, false, p2);
      }
    } else if (spec.style === 'spore') {
      const count = p2 ? 5 : 3;
      const spread = 0.24;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * spread;
        const d = toPlayer.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), off);
        spawnBolt(origin, d, 13.5, Math.round(dmg * 0.85), false, p2);
      }
    } else if (spec.style === 'tidal') {
      for (const off of [-0.22, 0, 0.22]) {
        const d = toPlayer.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), off);
        spawnBolt(origin, d, p2 ? 15.5 : 13.0, dmg, false, p2);
      }
    } else {
      // Void Sovereign: homing eclipse orbs + P2 radial volley
      spawnBolt(origin, toPlayer, p2 ? 13.5 : 11.5, dmg, true, p2);
      if (p2) {
        for (const off of [-0.36, 0.36]) {
          const d = toPlayer.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), off);
          spawnBolt(origin, d, 14.5, Math.round(dmg * 0.85), true, true);
        }
      }
    }
  }

  function update(dt, time, playerPos, trialState, peaceful, onHitPlayer) {
    if (disposed) return;
    const p2 = trialState.phase > 1;
    const speedMult = p2 ? 1.42 : 1.0;

    // Distinct spatial movement per guardian archetype
    let bx = trialState.x, by = trialState.y + spec.hoverY, bz = trialState.z;
    if (spec.style === 'lightning') {
      const a = time * 0.95 * speedMult;
      bx += Math.sin(a) * spec.orbitR;
      bz += Math.sin(a * 2) * (spec.orbitR * 0.55);
      by += Math.cos(a * 1.5) * 1.1;
    } else if (spec.style === 'spore') {
      blinkTimer -= dt * speedMult;
      if (blinkTimer <= 0) {
        blinkTimer = p2 ? 2.4 : 3.5;
        blinkAngle += Math.PI * 0.68;
      }
      bx += Math.cos(blinkAngle) * spec.orbitR;
      bz += Math.sin(blinkAngle) * spec.orbitR;
      by += Math.sin(time * 2.6) * 0.35;
    } else {
      const a = time * (spec.style === 'void' ? 0.72 : 0.55) * speedMult;
      bx += Math.cos(a) * spec.orbitR;
      bz += Math.sin(a) * spec.orbitR;
      by += Math.sin(time * 2.2) * (spec.style === 'tidal' ? 0.85 : 0.45);
    }
    root.position.set(bx, by, bz);
    root.rotation.y = Math.atan2(playerPos.x - bx, playerPos.z - bz);

    // Aura & shards animation
    crown.rotation.y = time * (p2 ? 2.4 : 1.1);
    auraRing.scale.setScalar(1 + Math.sin(time * 4) * 0.08 + (p2 ? 0.16 : 0));
    auraMat.color.setHex(p2 ? 0xff5a36 : color);
    for (let i = 0; i < shards.length; i++) {
      shards[i].position.y = 1.85 + Math.sin(time * 3 + i) * 0.28;
    }

    if (hitFlash > 0) {
      hitFlash = Math.max(0, hitFlash - dt);
      const bump = 1 + hitFlash * 0.55;
      root.scale.setScalar(bump);
    } else {
      root.scale.setScalar(1);
    }

    creatureCtrl?.update(dt);
    bar.draw(trialState.hp, trialState.maxHp, trialState.phase);

    // Attack cadence
    if (!peaceful && dt > 0) {
      trialState.attackTimer -= dt;
      if (trialState.attackTimer <= 0) {
        trialState.attackTimer = spec.attackCd * (p2 ? 0.74 : 1.0);
        firePattern(playerPos, trialState);
      }
    }

    // Update projectiles & check player hit (squared distance)
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;
      if (pr.homing && dt > 0) {
        const desired = _v1.set(playerPos.x - pr.mesh.position.x, (playerPos.y + 0.9) - pr.mesh.position.y, playerPos.z - pr.mesh.position.z).normalize();
        const spd = pr.vel.length();
        pr.vel.lerp(desired.multiplyScalar(spd), Math.min(1, dt * 2.2));
      }
      pr.mesh.position.addScaledVector(pr.vel, dt);
      const dx = pr.mesh.position.x - playerPos.x;
      const dy = pr.mesh.position.y - (playerPos.y + 0.9);
      const dz = pr.mesh.position.z - playerPos.z;
      const hitDistSq = dx * dx + dy * dy + dz * dz;
      if (!peaceful && hitDistSq < 1.15) {
        onHitPlayer(trialState.name, pr.dmg);
        scene.remove(pr.mesh);
        projectiles.splice(i, 1);
      } else if (pr.life <= 0) {
        scene.remove(pr.mesh);
        projectiles.splice(i, 1);
      }
    }
  }

  function raycastHit(origin, dir, maxDist) {
    if (disposed) return null;
    const cx = root.position.x, cy = root.position.y + 1.55, cz = root.position.z;
    const vx = cx - origin.x, vy = cy - origin.y, vz = cz - origin.z;
    const proj = vx * dir.x + vy * dir.y + vz * dir.z;
    if (proj < 0.4 || proj > maxDist) return null;
    const dx = origin.x + dir.x * proj - cx;
    const dy = origin.y + dir.y * proj - cy;
    const dz = origin.z + dir.z * proj - cz;
    const r = 2.35;
    if (dx * dx + dy * dy + dz * dz > r * r) return null;
    return { x: origin.x + dir.x * proj, y: origin.y + dir.y * proj, z: origin.z + dir.z * proj };
  }

  function flashHit() {
    hitFlash = 0.16;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    creatureCtrl?.dispose();
    bar.dispose();
    auraMat.dispose();
    projMat.dispose();
    projP2Mat.dispose();
    fallbackBody.traverse(o => { if (o.isMesh && o.material) o.material.dispose(); });
    crown.traverse(o => { if (o.isMesh && o.material && o.material !== auraMat) o.material.dispose(); });
    for (const pr of projectiles) scene.remove(pr.mesh);
    projectiles.length = 0;
    scene.remove(root);
  }

  return { root, update, raycastHit, flashHit, dispose };
}
