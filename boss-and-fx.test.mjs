import test from 'node:test';
import assert from 'node:assert/strict';
import { destination, realms } from './js/realms.js';
import { startTrial, damageTrialBoss, bossSpec } from './js/trials.js';
import { rebind, keyLabel, boundCode } from './js/keymap.js';
import { createEnvFx, advanceEnvFx } from './js/env-fx.js';

test('all five guardian bosses have distinct combat specs, phase 2 transitions and weapon kills', () => {
  const styles = new Set();
  const creatures = new Set();
  for (const spec of realms) {
    const bs = bossSpec(spec.id);
    assert.ok(bs && bs.maxHp >= 240);
    styles.add(bs.style);
    creatures.add(bs.creature);
    const t = startTrial(destination(spec.id, 7));
    assert.equal(t.hp, t.maxHp);
    assert.equal(t.phase, 1);
    assert.equal(damageTrialBoss(t, 20), 'hit');
    assert.equal(t.phase, 1);
    assert.equal(damageTrialBoss(t, Math.ceil(t.maxHp * 0.5)), 'phase2');
    assert.equal(t.phase, 2);
    assert.equal(damageTrialBoss(t, t.hp + 50), 'win');
    assert.equal(t.hp, 0);
    assert.equal(t.index, t.pattern.length);
  }
  assert.equal(styles.size, 5);
  assert.equal(creatures.size, 5);
});

test('dynamic keymap labels track rebound and swapped shortcuts per mode', () => {
  const table = {};
  assert.equal(keyLabel('KeyE', 'creative', table), 'E');
  assert.equal(keyLabel('Space', 'creative', table), 'SPACE');
  assert.equal(keyLabel('ArrowUp', 'plane', table), '↑');
  assert.equal(rebind(table, 'creative', 'KeyE', 'KeyF'), true);
  assert.equal(boundCode('KeyE', 'creative', table), 'KeyF');
  assert.equal(keyLabel('KeyE', 'creative', table), 'F');
  assert.equal(rebind(table, 'creative', 'KeyV', 'KeyM'), true);
  assert.equal(keyLabel('KeyV', 'creative', table), 'M');
  assert.equal(keyLabel('KeyM', 'creative', table), 'V');
});

test('environment effects accumulate snow, rain wetness and respect reduced motion', () => {
  const fx = createEnvFx();
  for (let i = 0; i < 40; i++) advanceEnvFx(fx, { kind: 'Snow' }, 'Winter', 1, false);
  assert.ok(fx.snow > 0.9, `expected snow > 0.9, got ${fx.snow}`);
  assert.ok(fx.windStrength > 0.4);
  for (let i = 0; i < 60; i++) advanceEnvFx(fx, { kind: 'Clear' }, 'Summer', 1, false);
  assert.ok(fx.snow < 0.05, `expected melted snow, got ${fx.snow}`);

  for (let i = 0; i < 20; i++) advanceEnvFx(fx, { kind: 'Thunder' }, 'Spring', 1, false);
  assert.ok(fx.wetness > 0.95);
  assert.ok(fx.windStrength > 0.9);

  for (let i = 0; i < 15; i++) advanceEnvFx(fx, { kind: 'Thunder' }, 'Spring', 1, true);
  assert.ok(fx.windStrength < 0.05, 'reduced motion should suppress wind sway');
});
