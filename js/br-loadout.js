import { BR_WEAPONS, RARITIES, ATTACHMENTS, AMMO_TYPES } from './gunplay-models.js';

export const MED_ITEMS = {
  bandage:      { id: 'bandage',      name: 'Bandage',      castSec: 2.2, healHp: 15, maxCap: 75 },
  first_aid:    { id: 'first_aid',    name: 'First Aid Kit',castSec: 3.6, healHp: 75, maxCap: 75 },
  medkit:       { id: 'medkit',       name: 'Medkit',       castSec: 5.0, healHp: 100, maxCap: 100 },
  energy_drink: { id: 'energy_drink', name: 'Energy Drink', castSec: 2.0, boostAdd: 45 }
};

export const ARMOR_TIERS = {
  0: { reduce: 0,    maxHp: 0 },
  1: { reduce: 0.28, maxHp: 90 },
  2: { reduce: 0.42, maxHp: 150 },
  3: { reduce: 0.56, maxHp: 220 }
};

const BACKPACK_CAP_MULT = { 1: 1.0, 2: 1.45, 3: 1.9 };

export function createWeaponInstance(weaponId, rarity = 'common') {
  const spec = BR_WEAPONS[weaponId];
  if (!spec) return null;
  return {
    id: weaponId,
    rarity: RARITIES[rarity] ? rarity : 'common',
    mag: spec.magSize || 0,
    attachments: {
      scope: spec.defaultScope || null,
      muzzle: null,
      mag: null,
      grip: null
    }
  };
}

export function createBRLoadout() {
  return {
    slots: {
      primary1: createWeaponInstance('glock18', 'common') ? null : null,
      primary2: null,
      sidearm: createWeaponInstance('glock18', 'common'),
      melee: createWeaponInstance('katana', 'common')
    },
    activeSlot: 'sidearm',
    ammo: { '556': 0, '762': 0, '9mm': 34, '12ga': 0, '338': 0, rocket: 0 },
    meds: { bandage: 2, first_aid: 0, medkit: 0, energy_drink: 1 },
    throwables: { frag: 0, smoke: 0, flash: 0 },
    activeThrowable: 'frag',
    armor: { helmet: 0, helmetHp: 0, vest: 0, vestHp: 0, backpack: 1 },
    jetpack: { equipped: false, fuel: 0, maxFuel: 100, active: false, regenDelay: 0 },
    hp: 100,
    maxHp: 100,
    boost: 0,
    kills: 0,
    damageDealt: 0,
    reloading: null,
    healing: null
  };
}

export function getActiveWeapon(loadout) {
  return loadout?.slots?.[loadout.activeSlot] || loadout?.slots?.melee || null;
}

export function getMagCapacity(inst) {
  if (!inst) return 0;
  const spec = BR_WEAPONS[inst.id];
  if (!spec || !spec.magSize) return 0;
  const mult = inst.attachments?.mag === 'ext_mag' ? ATTACHMENTS.ext_mag.magMult : 1.0;
  return Math.max(1, Math.round(spec.magSize * mult));
}

export function getEffectiveStats(inst) {
  if (!inst) return null;
  const spec = BR_WEAPONS[inst.id];
  if (!spec) return null;
  const rMult = RARITIES[inst.rarity]?.mult || 1.0;
  const att = inst.attachments || {};
  const sc = att.scope ? ATTACHMENTS[att.scope] : null;
  const mz = att.muzzle ? ATTACHMENTS[att.muzzle] : null;
  const gp = att.grip ? ATTACHMENTS[att.grip] : null;
  const mg = att.mag ? ATTACHMENTS[att.mag] : null;
  const spreadMult = (sc?.spreadMult || 1) * (mz?.spreadMult || 1) * (gp?.spreadMult || 1);
  const recoilMult = (sc?.recoilMult || 1) * (mz?.recoilMult || 1) * (gp?.recoilMult || 1);
  return {
    ...spec,
    damage: Math.round(spec.damage * rMult),
    spread: spec.spread * spreadMult,
    recoil: spec.recoil * recoilMult,
    magCapacity: getMagCapacity(inst),
    reloadTime: spec.reloadTime * (mg?.reloadMult || 1),
    zoomFov: sc?.zoomFov || 54,
    silent: Boolean(mz?.silent)
  };
}

export function ammoCap(loadout, ammoType) {
  const base = AMMO_TYPES[ammoType]?.max || 120;
  const mult = BACKPACK_CAP_MULT[loadout?.armor?.backpack || 1] || 1;
  return Math.round(base * mult);
}

export function canAutoPickup(loadout, item) {
  if (!loadout || !item) return false;
  if (item.kind === 'jetpack') {
    return !loadout.jetpack?.equipped || loadout.jetpack.fuel < 85;
  }
  if (item.kind === 'armor') {
    const tier = item.tier || 1;
    if (item.sub === 'helmet') return tier > loadout.armor.helmet || (tier === loadout.armor.helmet && loadout.armor.helmetHp < ARMOR_TIERS[tier].maxHp * 0.7);
    if (item.sub === 'vest') return tier > loadout.armor.vest || (tier === loadout.armor.vest && loadout.armor.vestHp < ARMOR_TIERS[tier].maxHp * 0.7);
    if (item.sub === 'backpack') return tier > loadout.armor.backpack;
  }
  if (item.kind === 'ammo') {
    return (loadout.ammo[item.ammo] || 0) < ammoCap(loadout, item.ammo);
  }
  if (item.kind === 'med') {
    const cap = 6 * (loadout.armor.backpack || 1);
    return (loadout.meds[item.medId] || 0) < cap;
  }
  if (item.kind === 'throwable') {
    const cap = 4 * (loadout.armor.backpack || 1);
    return (loadout.throwables[item.throwId] || 0) < cap;
  }
  if (item.kind === 'weapon') {
    const spec = BR_WEAPONS[item.weaponId];
    if (!spec) return false;
    if (spec.slotType === 'primary') {
      if (!loadout.slots.primary1 || !loadout.slots.primary2) return true;
      return false;
    }
    if (spec.slotType === 'sidearm') return !loadout.slots.sidearm;
  }
  if (item.kind === 'attachment') {
    const att = ATTACHMENTS[item.attId];
    if (!att) return false;
    const rankOrder = { red_dot: 1, scope_2x: 2, scope_4x: 3, scope_8x: 4 };
    for (const sk of ['primary1', 'primary2', 'sidearm']) {
      const w = loadout.slots[sk];
      if (!w) continue;
      const spec = BR_WEAPONS[w.id];
      if (att.slot === 'scope' && (spec.cat === 'ar' || spec.cat === 'sniper' || spec.cat === 'dmr' || spec.cat === 'lmg' || spec.cat === 'smg')) {
        const cur = w.attachments.scope;
        if (!cur || (rankOrder[item.attId] || 0) > (rankOrder[cur] || 0)) return true;
      }
      if (att.slot === 'muzzle' && spec.cat !== 'rpg' && spec.cat !== 'melee' && !w.attachments.muzzle) return true;
      if (att.slot === 'mag' && spec.magSize > 0 && !w.attachments.mag) return true;
      if (att.slot === 'grip' && (spec.cat === 'ar' || spec.cat === 'smg' || spec.cat === 'dmr' || spec.cat === 'lmg') && !w.attachments.grip) return true;
    }
  }
  return false;
}

export function pickupItem(loadout, item, manual = false) {
  if (!loadout || !item) return null;
  if (item.kind === 'jetpack') {
    if (!loadout.jetpack) loadout.jetpack = { equipped: false, fuel: 0, maxFuel: 100, active: false, regenDelay: 0 };
    if (!manual && loadout.jetpack.equipped && loadout.jetpack.fuel >= 85) return null;
    loadout.jetpack.equipped = true;
    loadout.jetpack.fuel = loadout.jetpack.maxFuel || 100;
    loadout.jetpack.regenDelay = 0;
    loadout.jetpack.exhausted = false;
    return 'TACTICAL JETPACK';
  }
  if (item.kind === 'armor') {
    const tier = item.tier || 1;
    if (item.sub === 'helmet') {
      if (!manual && !canAutoPickup(loadout, item)) return null;
      loadout.armor.helmet = tier;
      loadout.armor.helmetHp = ARMOR_TIERS[tier].maxHp;
      return `Helmet Lv.${tier}`;
    }
    if (item.sub === 'vest') {
      if (!manual && !canAutoPickup(loadout, item)) return null;
      loadout.armor.vest = tier;
      loadout.armor.vestHp = ARMOR_TIERS[tier].maxHp;
      return `Armor Vest Lv.${tier}`;
    }
    if (item.sub === 'backpack') {
      if (!manual && !canAutoPickup(loadout, item)) return null;
      loadout.armor.backpack = tier;
      return `Tactical Bag Lv.${tier}`;
    }
  }
  if (item.kind === 'ammo') {
    const cap = ammoCap(loadout, item.ammo);
    const prev = loadout.ammo[item.ammo] || 0;
    if (prev >= cap) return null;
    const qty = item.qty || AMMO_TYPES[item.ammo]?.pack || 20;
    loadout.ammo[item.ammo] = Math.min(cap, prev + qty);
    return `+${loadout.ammo[item.ammo] - prev} ${AMMO_TYPES[item.ammo]?.name || item.ammo}`;
  }
  if (item.kind === 'med') {
    const qty = item.qty || 1;
    loadout.meds[item.medId] = (loadout.meds[item.medId] || 0) + qty;
    return `+${qty} ${MED_ITEMS[item.medId]?.name || item.medId}`;
  }
  if (item.kind === 'throwable') {
    const qty = item.qty || 1;
    loadout.throwables[item.throwId] = (loadout.throwables[item.throwId] || 0) + qty;
    return `+${qty} ${item.throwId.toUpperCase()}`;
  }
  if (item.kind === 'weapon') {
    const spec = BR_WEAPONS[item.weaponId];
    if (!spec) return null;
    const inst = createWeaponInstance(item.weaponId, item.rarity || 'common');
    let targetSlot = spec.slotType === 'sidearm' ? 'sidearm' : (!loadout.slots.primary1 ? 'primary1' : !loadout.slots.primary2 ? 'primary2' : null);
    if (!targetSlot && manual) {
      targetSlot = loadout.activeSlot === 'primary2' ? 'primary2' : 'primary1';
    }
    if (!targetSlot) return null;
    const prev = loadout.slots[targetSlot];
    if (prev) {
      for (const k of ['scope', 'muzzle', 'mag', 'grip']) {
        if (prev.attachments[k] && !inst.attachments[k]) inst.attachments[k] = prev.attachments[k];
      }
    }
    loadout.slots[targetSlot] = inst;
    loadout.activeSlot = targetSlot;
    loadout.reloading = null;
    if (spec.ammo) {
      const cap = ammoCap(loadout, spec.ammo);
      loadout.ammo[spec.ammo] = Math.min(cap, (loadout.ammo[spec.ammo] || 0) + (spec.magSize || 15));
    }
    return `${RARITIES[inst.rarity].label} ${spec.name}`;
  }
  if (item.kind === 'attachment') {
    const att = ATTACHMENTS[item.attId];
    if (!att) return null;
    const order = [loadout.activeSlot, 'primary1', 'primary2', 'sidearm'];
    for (const sk of order) {
      const w = loadout.slots[sk];
      if (!w) continue;
      const spec = BR_WEAPONS[w.id];
      if (att.slot === 'scope' && (spec.cat === 'ar' || spec.cat === 'sniper' || spec.cat === 'dmr' || spec.cat === 'lmg' || spec.cat === 'smg')) {
        w.attachments.scope = item.attId;
        return `${att.name} -> ${spec.name}`;
      }
      if (att.slot === 'muzzle' && spec.cat !== 'rpg' && spec.cat !== 'melee') {
        w.attachments.muzzle = 'suppressor';
        return `Suppressor -> ${spec.name}`;
      }
      if (att.slot === 'mag' && spec.magSize > 0) {
        w.attachments.mag = 'ext_mag';
        return `Extended Mag -> ${spec.name}`;
      }
      if (att.slot === 'grip' && (spec.cat === 'ar' || spec.cat === 'smg' || spec.cat === 'dmr' || spec.cat === 'lmg')) {
        w.attachments.grip = 'vert_grip';
        return `Vertical Grip -> ${spec.name}`;
      }
    }
  }
  return null;
}

export function startReload(loadout) {
  const inst = getActiveWeapon(loadout);
  if (!inst || loadout.reloading) return false;
  const spec = BR_WEAPONS[inst.id];
  if (!spec?.ammo || !spec.magSize) return false;
  const cap = getMagCapacity(inst);
  if (inst.mag >= cap) return false;
  if ((loadout.ammo[spec.ammo] || 0) <= 0) return false;
  const stats = getEffectiveStats(inst);
  loadout.reloading = { slot: loadout.activeSlot, left: stats.reloadTime, total: stats.reloadTime };
  loadout.healing = null;
  return true;
}

export function tickReload(loadout, dt) {
  if (!loadout?.reloading) return false;
  if (loadout.reloading.slot !== loadout.activeSlot) {
    loadout.reloading = null;
    return false;
  }
  loadout.reloading.left -= dt;
  if (loadout.reloading.left > 0) return false;
  const inst = loadout.slots[loadout.reloading.slot];
  loadout.reloading = null;
  if (!inst) return false;
  const spec = BR_WEAPONS[inst.id];
  const need = Math.max(0, getMagCapacity(inst) - inst.mag);
  const avail = loadout.ammo[spec.ammo] || 0;
  const load = Math.min(need, avail);
  inst.mag += load;
  loadout.ammo[spec.ammo] = avail - load;
  return true;
}

export function consumeAmmo(loadout) {
  const inst = getActiveWeapon(loadout);
  if (!inst) return { ok: false, reason: 'none' };
  const spec = BR_WEAPONS[inst.id];
  if (!spec.ammo || !spec.magSize) return { ok: true, emptyAfter: false };
  if (inst.mag <= 0) return { ok: false, reason: 'empty' };
  inst.mag -= 1;
  return { ok: true, emptyAfter: inst.mag === 0 };
}

export function startHeal(loadout, medId) {
  const spec = MED_ITEMS[medId];
  if (!spec || (loadout.meds[medId] || 0) <= 0) return false;
  if (spec.healHp && loadout.hp >= spec.maxCap) return false;
  if (spec.boostAdd && loadout.boost >= 100) return false;
  loadout.healing = { medId, left: spec.castSec, total: spec.castSec };
  loadout.reloading = null;
  return true;
}

export function tickHeal(loadout, dt) {
  if (!loadout?.healing) return null;
  loadout.healing.left -= dt;
  if (loadout.healing.left > 0) return null;
  const { medId } = loadout.healing;
  loadout.healing = null;
  const spec = MED_ITEMS[medId];
  if (!spec || (loadout.meds[medId] || 0) <= 0) return null;
  loadout.meds[medId] -= 1;
  if (spec.healHp) loadout.hp = Math.min(spec.maxCap, loadout.hp + spec.healHp);
  if (spec.boostAdd) loadout.boost = Math.min(100, loadout.boost + spec.boostAdd);
  return medId;
}

export function tickBoost(loadout, dt) {
  if (!loadout || loadout.boost <= 0) return;
  loadout.boost = Math.max(0, loadout.boost - dt * 1.15);
  if (loadout.hp < loadout.maxHp) {
    loadout.hp = Math.min(loadout.maxHp, loadout.hp + dt * (loadout.boost > 50 ? 2.6 : 1.5));
  }
}

export function applyArmorDamage(loadout, rawDmg, isHeadshot = false) {
  if (!loadout || rawDmg <= 0) return 0;
  let dmg = rawDmg;
  if (isHeadshot && loadout.armor.helmet > 0 && loadout.armor.helmetHp > 0) {
    const tier = ARMOR_TIERS[loadout.armor.helmet];
    const blocked = Math.round(rawDmg * tier.reduce);
    loadout.armor.helmetHp = Math.max(0, loadout.armor.helmetHp - blocked);
    if (loadout.armor.helmetHp === 0) loadout.armor.helmet = 0;
    dmg = Math.max(1, rawDmg - blocked);
  } else if (!isHeadshot && loadout.armor.vest > 0 && loadout.armor.vestHp > 0) {
    const tier = ARMOR_TIERS[loadout.armor.vest];
    const blocked = Math.round(rawDmg * tier.reduce);
    loadout.armor.vestHp = Math.max(0, loadout.armor.vestHp - blocked);
    if (loadout.armor.vestHp === 0) loadout.armor.vest = 0;
    dmg = Math.max(1, rawDmg - blocked);
  }
  loadout.hp = Math.max(0, loadout.hp - dmg);
  return dmg;
}
