import { hash2 } from './world.js';

export const ZONE_PHASES = [
  { wait: 35, shrink: 24, radius: 390, dps: 1.0 },
  { wait: 28, shrink: 22, radius: 265, dps: 2.1 },
  { wait: 24, shrink: 20, radius: 165, dps: 4.2 },
  { wait: 20, shrink: 18, radius: 92,  dps: 7.0 },
  { wait: 16, shrink: 15, radius: 42,  dps: 12.0 },
  { wait: 12, shrink: 12, radius: 12,  dps: 18.0 }
];

function nextCircle(prev, nextRadius, seed, phaseIdx, limits) {
  const maxShift = Math.max(0, (prev.r - nextRadius) * 0.72);
  const ang = hash2(seed + phaseIdx * 17, 409) * Math.PI * 2;
  const dist = hash2(seed + phaseIdx * 31, 719) * maxShift;
  if(limits){
    for(let i=0;i<16;i++){
      const a=ang+i*2.3999632297;
      const d=i?maxShift*(17-i)/17:dist;
      const x=prev.x+Math.cos(a)*d,z=prev.z+Math.sin(a)*d;
      if(limits.accept(x,z))return {x,z,r:nextRadius};
    }
    return {x:prev.x,z:prev.z,r:nextRadius};
  }
  const lim = Math.max(0, 420 - nextRadius);
  return {
    x: Math.max(-lim, Math.min(lim, prev.x + Math.cos(ang) * dist)),
    z: Math.max(-lim, Math.min(lim, prev.z + Math.sin(ang) * dist)),
    r: nextRadius
  };
}

const phaseRadius=(phase,scale)=>Math.max(ZONE_PHASES.at(-1).radius,Math.round(phase.radius*scale));

export function createZoneState(seed = 1, startRadius = 520, limits = null) {
  const cur = { x: limits?.x??0, z: limits?.z??0, r: startRadius };
  const scale = Math.min(1, startRadius / 520);
  const first = ZONE_PHASES[0];
  return {
    seed,
    limits,
    scale,
    phase: 0,
    shrinking: false,
    waitLeft: first.wait,
    shrinkLeft: first.shrink,
    startCircle: { ...cur },
    cur: { ...cur },
    next: nextCircle(cur, phaseRadius(first,scale), seed, 1, limits),
    dps: first.dps,
    redZone: null,
    redTimer: 26,
    airDropTimer: 22,
    airDrops: []
  };
}

export function advanceZone(zone, dt) {
  const events = { airDrop: null, redZoneStart: null, phaseChange: false };
  if (!zone || !Number.isFinite(dt) || dt <= 0) return events;

  const cfg = ZONE_PHASES[zone.phase];
  if (cfg) {
    if (!zone.shrinking) {
      zone.waitLeft -= dt;
      if (zone.waitLeft <= 0) {
        zone.shrinking = true;
        zone.startCircle = { ...zone.cur };
        zone.shrinkLeft = cfg.shrink;
      }
    } else {
      zone.shrinkLeft = Math.max(0, zone.shrinkLeft - dt);
      const t = 1 - zone.shrinkLeft / Math.max(0.01, cfg.shrink);
      zone.cur.x = zone.startCircle.x + (zone.next.x - zone.startCircle.x) * t;
      zone.cur.z = zone.startCircle.z + (zone.next.z - zone.startCircle.z) * t;
      zone.cur.r = zone.startCircle.r + (zone.next.r - zone.startCircle.r) * t;
      if (zone.shrinkLeft <= 0) {
        zone.cur = { ...zone.next };
        zone.shrinking = false;
        if (zone.phase + 1 < ZONE_PHASES.length) {
          zone.phase += 1;
          const nxt = ZONE_PHASES[zone.phase];
          zone.waitLeft = nxt.wait;
          zone.shrinkLeft = nxt.shrink;
          zone.dps = nxt.dps;
          zone.next = nextCircle(zone.cur, phaseRadius(nxt,zone.scale), zone.seed, zone.phase + 1, zone.limits);
          events.phaseChange = true;
        } else {
          zone.waitLeft = 999;
        }
      }
    }
  }

  // Air Supply Drops
  zone.airDropTimer -= dt;
  if (zone.airDropTimer <= 0 && zone.phase <= 4) {
    zone.airDropTimer = 46;
    const ang = hash2(zone.seed + zone.airDrops.length * 13, 911) * Math.PI * 2;
    const rad = hash2(zone.seed + zone.airDrops.length * 29, 313) * Math.max(15, zone.next.r * 0.72);
    const drop = {
      id: zone.airDrops.length + 1,
      x: Math.round(zone.next.x + Math.cos(ang) * rad),
      z: Math.round(zone.next.z + Math.sin(ang) * rad),
      looted: false
    };
    if(zone.limits&&!zone.limits.accept(drop.x,drop.z)){
      drop.x=zone.next.x;drop.z=zone.next.z;
    }
    zone.airDrops.push(drop);
    events.airDrop = drop;
  }

  // Red Zone Artillery
  if (zone.redZone) {
    zone.redZone.left -= dt;
    if (zone.redZone.left <= 0) zone.redZone = null;
  } else if (zone.phase <= 3) {
    zone.redTimer -= dt;
    if (zone.redTimer <= 0) {
      zone.redTimer = 42;
      const ang = hash2(zone.seed + zone.phase * 41, 557) * Math.PI * 2;
      const rad = hash2(zone.seed + zone.phase * 53, 883) * Math.max(30, zone.cur.r * 0.55);
      zone.redZone = {
        x: Math.round(zone.cur.x + Math.cos(ang) * rad),
        z: Math.round(zone.cur.z + Math.sin(ang) * rad),
        r: 48,
        left: 14,
        warn: 4.5
      };
      events.redZoneStart = zone.redZone;
    }
  }

  return events;
}

export function isOutsideZone(zone, x, z) {
  if (!zone) return false;
  const dx = x - zone.cur.x, dz = z - zone.cur.z;
  return dx * dx + dz * dz > zone.cur.r * zone.cur.r;
}

export function zoneDamage(zone, x, z, dt) {
  if (!Number.isFinite(dt) || !isOutsideZone(zone, x, z) || dt <= 0) return 0;
  return zone.dps * dt;
}

export function createStormExposure(){return {outside:false,outSeconds:0,safeSeconds:0};}

// Fractional environmental DPS must never run through bullet armor's per-hit minimum.
export function tickPlayerStorm(exposure,zone,loadout,x,z,dt){
  if(!Number.isFinite(dt)||dt<=0||loadout.hp<=0)return 0;
  exposure.outside=isOutsideZone(zone,x,z);
  if(!exposure.outside){
    exposure.safeSeconds+=dt;
    if(exposure.safeSeconds>=4)exposure.outSeconds=0;
    return 0;
  }
  exposure.safeSeconds=0;
  const grace=zone.phase<3?2.5:.75;
  const prior=Math.max(0,exposure.outSeconds-grace);
  exposure.outSeconds+=dt;
  const damage=zoneDamage(zone,x,z,Math.max(0,exposure.outSeconds-grace)-prior);
  loadout.hp=Math.max(0,loadout.hp-damage);
  return damage;
}
