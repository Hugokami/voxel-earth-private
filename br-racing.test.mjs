import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_HALF, WATER_Y, RAIL_STATIONS, NS_RAIL_STATIONS, getNextExpressStation, getTerrainInfo } from './js/world.js';
import {
  createBRLoadout, createWeaponInstance, getEffectiveStats,
  canAutoPickup, pickupItem, consumeAmmo, startReload, tickReload,
  applyArmorDamage, startHeal, tickHeal, tickBoost
} from './js/br-loadout.js';
import { createZoneState, advanceZone, isOutsideZone, zoneDamage, ZONE_PHASES } from './js/br-zone.js';
import { vehicleHealthStage, applyVehicleDamage, RARE_SPAWNS, SCATTERED_CAR_SPOTS } from './js/br-vehicles.js';
import { RACE_TRACKS, nextCheckpointIndex, raceProgressScore } from './js/racing-mode.js';
import { BR_MAPS, RACING_WORLD } from './js/custom-maps.js';

test('1024x1024 bounded island has ocean outside perimeter, depot plateau and bounded train stations', () => {
  assert.equal(MAP_HALF, 512);
  assert.ok(getTerrainInfo(480, 0).h < WATER_Y);
  assert.ok(getTerrainInfo(-490, 490).h < WATER_Y);
  assert.equal(getTerrainInfo(-180, 180).h, 20);
  for (const s of RAIL_STATIONS) assert.ok(Math.abs(s.x) <= 440);
  for (const s of NS_RAIL_STATIONS) assert.ok(Math.abs(s.z) <= 440);
  const endE = getNextExpressStation('x', 430, 1);
  const endW = getNextExpressStation('x', -430, -1);
  assert.ok(Math.abs(endE.pos) <= 410 && Math.abs(endW.pos) <= 410);
});

test('Battle Royale loadout handles weapon rarities, attachments, ammo, reload, armor and boost healing', () => {
  const lo = createBRLoadout();
  assert.equal(lo.slots.sidearm.id, 'glock18');
  assert.equal(lo.slots.melee.id, 'katana');

  const mythicM4 = createWeaponInstance('m416', 'mythic');
  const commonM4 = createWeaponInstance('m416', 'common');
  assert.ok(getEffectiveStats(mythicM4).damage > getEffectiveStats(commonM4).damage);

  assert.equal(canAutoPickup(lo, { kind: 'weapon', weaponId: 'm416', rarity: 'rare' }), true);
  assert.ok(pickupItem(lo, { kind: 'weapon', weaponId: 'm416', rarity: 'rare' }));
  assert.equal(lo.activeSlot, 'primary1');
  assert.equal(lo.slots.primary1.id, 'm416');

  assert.ok(pickupItem(lo, { kind: 'attachment', attId: 'ext_mag' }));
  assert.ok(getEffectiveStats(lo.slots.primary1).magCapacity > 30);

  for (let i = 0; i < 30; i++) assert.equal(consumeAmmo(lo).ok, true);
  assert.equal(consumeAmmo(lo).ok, false);
  pickupItem(lo, { kind: 'ammo', ammo: '556', qty: 30 });
  assert.equal(startReload(lo), true);
  assert.equal(tickReload(lo, 5.0), true);
  assert.ok(lo.slots.primary1.mag > 0);

  pickupItem(lo, { kind: 'armor', sub: 'helmet', tier: 3 });
  pickupItem(lo, { kind: 'armor', sub: 'vest', tier: 2 });
  const headDmg = applyArmorDamage(lo, 100, true);
  assert.ok(headDmg < 100 && headDmg >= 40);
  const hpBefore = lo.hp;
  assert.equal(startHeal(lo, 'energy_drink'), true);
  assert.equal(tickHeal(lo, 3.0), 'energy_drink');
  assert.ok(lo.boost > 0);
  tickBoost(lo, 2.0);
  assert.ok(lo.hp > hpBefore);

  assert.equal(lo.jetpack.equipped, false);
  const jpItem = { kind: 'jetpack', rarity: 'mythic', label: 'TACTICAL JETPACK (RARE)' };
  assert.equal(canAutoPickup(lo, jpItem), true);
  assert.ok(pickupItem(lo, jpItem));
  assert.equal(lo.jetpack.equipped, true);
  assert.equal(lo.jetpack.fuel, 100);
});

test('Battle Royale zone shrinks cleanly through phases inside island bounds and triggers drops/red zones', () => {
  const z = createZoneState(77);
  assert.equal(isOutsideZone(z, 0, 0), false);
  assert.equal(isOutsideZone(z, 600, 600), true);
  assert.ok(zoneDamage(z, 600, 600, 1) > 0);

  let sawDrop = false, sawRed = false;
  for (let s = 0; s < 300; s++) {
    const evt = advanceZone(z, 1);
    if (evt.airDrop) sawDrop = true;
    if (evt.redZoneStart) sawRed = true;
  }
  assert.equal(sawDrop, true);
  assert.equal(sawRed, true);
  assert.ok(z.phase >= 3 && z.phase < ZONE_PHASES.length);
  assert.ok(Math.abs(z.cur.x) + z.cur.r <= 460);
});

test('Vehicle HP stages transition healthy -> smoke -> fire -> destroyed once with lethal explosion', () => {
  assert.equal(vehicleHealthStage(380, 380), 'healthy');
  assert.equal(vehicleHealthStage(150, 380), 'smoke');
  assert.equal(vehicleHealthStage(60, 380), 'fire');
  assert.equal(vehicleHealthStage(0, 380), 'destroyed');

  const v = { hp: 380, maxHp: 380, destroyed: false, riderDmg: 95, blastDmg: 80, blastRadius: 12 };
  const r1 = applyVehicleDamage(v, 220);
  assert.equal(r1.exploded, false);
  assert.equal(r1.stage, 'smoke');

  const r2 = applyVehicleDamage(v, 200);
  assert.equal(r2.exploded, true);
  assert.equal(r2.riderDmg, 95);
  assert.equal(v.destroyed, true);

  const r3 = applyVehicleDamage(v, 50);
  assert.equal(r3.hit, false);
  assert.equal(r3.exploded, false);
  assert.equal(SCATTERED_CAR_SPOTS.length, 14);
  assert.ok(RARE_SPAWNS.tank && RARE_SPAWNS.plane && RARE_SPAWNS.heli);
});

test('Racing tracks are bounded inside island and checkpoint progression scores monotonically', () => {
  assert.deepEqual(RACE_TRACKS.map(t=>t.id),['apex_gp','neon_tokyo','harbor_drift','skyline_hyper','ridge','aurora','lantern_market','caldera_coast']);
  for (const tr of RACE_TRACKS) {
    assert.ok(tr.points.length >= 8);
    for (const [x, z] of tr.points) {
      assert.ok(Math.abs(x) <= 450 && Math.abs(z) <= 450, `${tr.id} point out of bounds`);
    }
  }
  assert.equal(nextCheckpointIndex(7, 8), 0);
  const s1 = raceProgressScore(0, 2, 8, 40);
  const s2 = raceProgressScore(0, 3, 8, 120);
  const s3 = raceProgressScore(1, 0, 8, 50);
  assert.ok(s3 > s2 && s2 > s1);

  assert.deepEqual(BR_MAPS.map(m => m.id), ['oldvale', 'cheminecraft']);
  for (const m of BR_MAPS) {
    assert.ok(m.packUrl.endsWith('.bin.gz'));
    assert.ok(m.flightAlt >= m.maxY + 40);
    assert.ok(m.lootZones.length >= 8 && m.carSpots.length >= 10);
  }
  assert.equal(RACING_WORLD.id, 'mountain_offroad');
  assert.equal(RACING_WORLD.packUrl, 'assets/race_mountain_offroad.bin.gz');
});
