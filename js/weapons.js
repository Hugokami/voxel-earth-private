import {Extrusion} from './profile-geometry.js';
import * as THREE from 'three';

export const WEAPON_SPECS = {
  sword_wood: {
    id:'sword_wood',name:'WOODEN SWORD',kind:'melee',damage:16,range:3.1,cooldown:.43,
    knockback:4,auto:true,hint:'L-CLICK SLASH'
  },
  pickaxe_stone: {
    id:'pickaxe_stone',name:'STONE PICKAXE',kind:'pickaxe',damage:11,range:4.5,cooldown:.31,
    knockback:3,auto:true,hint:'L-CLICK MINE'
  },
  sword_diamond: {
    id: 'sword_diamond', name: 'DIAMOND SWORD', kind: 'melee',
    damage: 42, range: 4.5, cooldown: 0.28, knockback: 9.5, auto: true,
    hint: 'L-CLICK SLASH · CLEAVES NEARBY MOBS'
  },
  rifle_m4: {
    id: 'rifle_m4', name: 'M4A1 ASSAULT RIFLE', kind: 'gun', sfx: 'rifle',
    damage: 24, range: 110, cooldown: 0.11, spread: 0.016, pellets: 1, recoil: 0.022, auto: true,
    hint: 'HOLD L-CLICK AUTO FIRE'
  },
  sniper_awp: {
    id: 'sniper_awp', name: 'AWP SNIPER (8X SCOPE)', kind: 'gun', sfx: 'sniper',
    damage: 105, headshotMult: 1.6, range: 240, cooldown: 0.82, spread: 0.002, pellets: 1, recoil: 0.075, auto: false, hasScope: true,
    hint: 'L-CLICK FIRE · R-CLICK 8X SCOPE'
  },
  shotgun_tac: {
    id: 'shotgun_tac', name: 'TACTICAL SHOTGUN', kind: 'gun', sfx: 'shotgun',
    damage: 18, range: 36, cooldown: 0.60, spread: 0.068, pellets: 6, recoil: 0.065, auto: false,
    hint: 'L-CLICK 6-PELLET BLAST'
  },
  rpg_launcher: {
    id: 'rpg_launcher', name: 'RPG ROCKET LAUNCHER', kind: 'rpg', sfx: 'rpg',
    damage: 140, range: 180, cooldown: 1.35, recoil: 0.11, auto: false,
    hint: 'L-CLICK LAUNCH EXPLOSIVE ROCKET'
  },
  redstone_wrench: {
    id: 'redstone_wrench', name: 'REDSTONE WRENCH', kind: 'tool',
    damage: 18, range: 7.5, cooldown: 0.25, auto: false,
    hint: 'R-CLICK ROTATE PISTON / INSPECT SIGNAL'
  },
  pickaxe_diamond: {
    id: 'pickaxe_diamond', name: 'DIAMOND PICKAXE', kind: 'pickaxe',
    damage: 30, range: 4.5, cooldown: 0.24, knockback: 6.5, auto: true,
    hint: 'L-CLICK 2X ORE MINING · R-CLICK PLACE'
  },
  bow_minecraft: {
    id: 'bow_minecraft', name: 'MINECRAFT BOW', kind: 'bow',
    damage: 45, range: 120, cooldown: 0.48, recoil: 0.03, auto: false,
    hint: 'L-CLICK SHOOT ARROW'
  },
  golden_apple: {
    id: 'golden_apple', name: 'GOLDEN APPLE (+50 HP)', kind: 'consumable',
    cooldown: 0.8, auto: false,
    hint: 'L-CLICK / R-CLICK EAT TO RESTORE +50 HP'
  },
  ender_pearl: {
    id: 'ender_pearl', name: 'ENDER PEARL', kind: 'pearl',
    range: 90, cooldown: 0.75, auto: false,
    hint: 'L-CLICK THROW TO TELEPORT'
  }
};

export { buildWeaponMesh } from './item-art.js';

export class WeaponSystem {
  constructor(ctx) {
    this.ctx = ctx; // { scene, camera, audio, spawnParticle, raycastVoxel, getMobs, damageMob, onTargetHit, explodeAt, getState }
    this.cooldown = 0;
    this.recoil = 0;
    this.scoped = false;
    this.tracers = [];
    this.rockets = [];
    this.muzzleLight = new THREE.PointLight(0xffb44c, 0, 12);
    this.muzzleTimer = 0;
    ctx.scene.add(this.muzzleLight);
    this._tracerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 });
    this._rocketGeo = new Extrusion(0.18, 0.18, 0.52);
    this._rocketMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  }

  setScoped(val) {
    const next = Boolean(val);
    if (this.scoped === next) return;
    this.scoped = next;
    document.getElementById('sniper-scope')?.classList.toggle('open', next);
    document.body.classList.toggle('sniper-scoped', next);
    const tag = document.getElementById('scope-tag');
    if (tag) {
      tag.classList.remove('fade-out');
      clearTimeout(tag._fadeT);
      if (next) tag._fadeT = setTimeout(() => tag.classList.add('fade-out'), 2400);
    }
  }

  toggleScope(weaponId) {
    if (weaponId !== 'sniper_awp') { this.setScoped(false); return false; }
    this.setScoped(!this.scoped);
    this.ctx.audio.playRedstoneClick();
    return this.scoped;
  }

  addTracer(start, end) {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = Math.max(0.5, dir.length());
    const mesh = new THREE.Mesh(new Extrusion(0.035, 0.035, len), this._tracerMat);
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    mesh.lookAt(end);
    this.ctx.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.08 });
  }

  fire(weaponId) {
    const spec = WEAPON_SPECS[weaponId];
    if (!spec || this.cooldown > 0) return false;
    this.cooldown = spec.cooldown;
    const st = this.ctx.getState();
    st.handSwing = 1.0;

    if (spec.kind === 'melee' || spec.kind === 'pickaxe') {
      this.ctx.audio.playSwordSwing();
      const fwd = this.ctx.cursorDirection();
      const origin = this.ctx.camera.position;
      const mobs = this.ctx.getMobs();
      let hitCount = 0;
      for (let i = 0; i < mobs.length && hitCount < 3; i++) {
        const m = mobs[i];
        if (!m.alive) continue;
        const dx = m.pos.x - origin.x, dy = (m.pos.y + 0.9) - origin.y, dz = m.pos.z - origin.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq > spec.range * spec.range) continue;
        const dist = Math.sqrt(distSq) || 1;
        const dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / dist;
        if (dot > 0.45) {
          this.ctx.damageMob(m, spec.damage, fwd.x * spec.knockback, 4.5, fwd.z * spec.knockback, spec.name);
          hitCount++;
        }
      }
      if (hitCount > 0) this.ctx.onHit?.();
      return true;
    }

    if (spec.kind === 'bow') {
      this.ctx.audio.playSwordSwing();
      this.recoil = Math.min(0.12, this.recoil + spec.recoil);
      const dir = this.ctx.cursorDirection();
      const pos = this.ctx.camera.position.clone().addScaledVector(dir, 0.8);
      this.ctx.fireArrow?.(pos, dir);
      return true;
    }

    if (spec.kind === 'pearl') {
      this.ctx.audio.playSwordSwing();
      const origin = this.ctx.camera.position.clone();
      const dir = this.ctx.cursorDirection();
      const hit = this.ctx.raycastDir(origin, dir, spec.range);
      if (hit && hit.place) {
        this.ctx.onPearlTeleport?.(hit.place[0] + 0.5, hit.place[1] + 0.1, hit.place[2] + 0.5);
      } else {
        const dst = origin.addScaledVector(dir, 32);
        this.ctx.onPearlTeleport?.(dst.x, dst.y, dst.z);
      }
      return true;
    }

    if (spec.kind === 'rpg') {
      this.ctx.audio.playGunshot('rpg');
      this.recoil = Math.min(0.25, this.recoil + spec.recoil);
      const dir = this.ctx.cursorDirection();
      const pos = this.ctx.camera.position.clone().addScaledVector(dir, 1.1);
      const mesh = new THREE.Mesh(this._rocketGeo, this._rocketMat);
      mesh.position.copy(pos); mesh.lookAt(pos.clone().add(dir));
      this.ctx.scene.add(mesh);
      this.rockets.push({ mesh, pos, vel: dir.multiplyScalar(44), life: 4.0, damage: spec.damage });
      this.triggerMuzzle(pos);
      return true;
    }

    if (spec.kind === 'gun') {
      this.ctx.audio.playGunshot(spec.sfx);
      this.recoil = Math.min(0.22, this.recoil + spec.recoil);
      const origin = this.ctx.camera.position.clone();
      const baseFwd = this.ctx.cursorDirection();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.ctx.camera.quaternion).normalize();
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.ctx.camera.quaternion).normalize();
      const muzzlePos = origin.clone().addScaledVector(baseFwd, 0.8).addScaledVector(right, this.scoped ? 0 : 0.25).addScaledVector(up, -0.15);
      this.triggerMuzzle(muzzlePos);

      const pellets = spec.pellets || 1;
      const spread = this.scoped ? 0.0005 : (spec.spread || 0.01);
      const mobs = this.ctx.getMobs();
      let impact='';

      for (let p = 0; p < pellets; p++) {
        const dir = baseFwd.clone()
          .addScaledVector(right, (Math.random() - 0.5) * spread * 2)
          .addScaledVector(up, (Math.random() - 0.5) * spread * 2)
          .normalize();

        // Check voxel wall distance
        const voxelHit = this.ctx.raycastDir(origin, dir, spec.range);
        let maxDist = voxelHit ? voxelHit.dist : spec.range;

        // Check mob ray intersection (fast bounding cylinder/sphere check, zero O(N^2)!)
        let bestMob = null, bestDist = maxDist, isHead = false;
        for (let i = 0; i < mobs.length; i++) {
          const m = mobs[i];
          if (!m.alive) continue;
          const cx = m.pos.x, cy = m.pos.y + m.height * 0.5, cz = m.pos.z;
          const vx = cx - origin.x, vy = cy - origin.y, vz = cz - origin.z;
          const proj = vx * dir.x + vy * dir.y + vz * dir.z;
          if (proj < 0.2 || proj > bestDist) continue;
          const px = origin.x + dir.x * proj - cx;
          const py = origin.y + dir.y * proj - cy;
          const pz = origin.z + dir.z * proj - cz;
          const rad = m.radius + 0.18;
          if (px * px + pz * pz <= rad * rad && Math.abs(py) <= m.height * 0.55) {
            bestDist = proj; bestMob = m;
            isHead = py > m.height * 0.24;
          }
        }

        const endPt = origin.clone().addScaledVector(dir, bestDist);
        this.addTracer(muzzlePos, endPt);

        if (bestMob) {
          impact='hit';
          const dmg = Math.round(spec.damage * (isHead && spec.headshotMult ? spec.headshotMult : 1));
          this.ctx.damageMob(bestMob, dmg, dir.x * 6.5, 2.8, dir.z * 6.5, isHead ? `${spec.name} HEADSHOT` : spec.name);
          this.ctx.onHit?.();
        } else if (this.ctx.checkExtraHit?.(origin, dir, maxDist, spec.damage)) {
          if(impact!=='hit')impact='metal';
          this.ctx.onHit?.();
        } else if (voxelHit) {
          impact||='surface';
          this.ctx.onBlockShot(voxelHit.hit[0], voxelHit.hit[1], voxelHit.hit[2]);
          for (let k = 0; k < 3; k++) {
            this.ctx.spawnParticle(endPt.x, endPt.y, endPt.z, (Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4, 0.28, 0.25);
          }
        }
      }
      if(impact)this.ctx.audio.playImpact?.(impact,impact==='surface'?.43:.69);
      return true;
    }
    return false;
  }

  triggerMuzzle(pos) {
    this.muzzleLight.position.copy(pos);
    this.muzzleLight.intensity = 7.5;
    this.muzzleTimer = 0.055;
  }

  update(dt) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.recoil > 0) this.recoil *= Math.exp(-14 * dt);
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleLight.intensity = 0;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.ctx.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }
    const mobs = this.ctx.getMobs();
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const rk = this.rockets[i];
      rk.life -= dt;
      rk.pos.addScaledVector(rk.vel, dt);
      rk.mesh.position.copy(rk.pos);
      this.ctx.spawnParticle(rk.pos.x, rk.pos.y, rk.pos.z, (Math.random() - 0.5) * 1.2, 0.5, (Math.random() - 0.5) * 1.2, 0.28, 0.35);
      let hit = rk.life <= 0 || this.ctx.isSolid(rk.pos.x, rk.pos.y, rk.pos.z);
      if (!hit) {
        for (let m = 0; m < mobs.length; m++) {
          const mob = mobs[m];
          if (!mob.alive) continue;
          const dx = mob.pos.x - rk.pos.x, dy = mob.pos.y + 0.9 - rk.pos.y, dz = mob.pos.z - rk.pos.z;
          if (dx * dx + dy * dy + dz * dz < 2.25) { hit = true; break; }
        }
      }
      if (hit) {
        this.ctx.explodeAt(Math.floor(rk.pos.x), Math.floor(rk.pos.y), Math.floor(rk.pos.z), 3.6, rk.damage);
        this.ctx.scene.remove(rk.mesh);
        this.rockets.splice(i, 1);
      }
    }
  }
}
