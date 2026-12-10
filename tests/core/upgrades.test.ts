/**
 * Улучшения между волнами. Раздел дизайна 6.7.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { advance } from '../../src/core/step';
import { spawnEnemy } from '../../src/core/enemies';
import {
  applyUpgrade,
  availableUpgrades,
  effectiveBallRange,
  effectiveBiteDamage,
  effectiveBuffShare,
  hintInterval,
  effectiveLaserPeriod,
  effectiveLungeSpeed,
  effectivePoisonDamage,
  effectivePoisonDuration,
  effectiveYellCooldown,
  effectiveYellRadius,
  offerUpgrades,
  upgradeLevel,
} from '../../src/core/upgrades';
import { eatEnemy } from '../../src/core/eating';
import { ABILITIES } from '../../src/config/abilities';
import { CAT } from '../../src/config/cat';
import { ENEMIES } from '../../src/config/enemies';
import { SCREEN } from '../../src/config/screen';
import { UPGRADES } from '../../src/config/upgrades';
import { WAVES } from '../../src/config/waves';

describe('предложение улучшений', () => {
  it('предлагаются три разных улучшения', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const offer = offerUpgrades(state);
    expect(offer).toHaveLength(3);
    expect(new Set(offer.map((u) => u.id)).size).toBe(3);
  });

  it('предложение зависит от зерна партии', () => {
    const first = offerUpgrades(createGameState(7)).map((u) => u.id);
    const second = offerUpgrades(createGameState(7)).map((u) => u.id);
    expect(first).toEqual(second);
  });

  it('недоступные по возрасту не предлагаются', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const ids = availableUpgrades(state).map((u) => u.id);
    expect(ids).not.toContain('accuracy');
    expect(ids).not.toContain('voice');
    expect(ids).not.toContain('laser');
  });

  it('улучшения по возрасту открываются вместе с ним', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.age = 'teen';
    expect(availableUpgrades(state).map((u) => u.id)).toContain('accuracy');
    expect(availableUpgrades(state).map((u) => u.id)).not.toContain('voice');
    state.cat.age = 'adult';
    expect(availableUpgrades(state).map((u) => u.id)).toContain('voice');
    state.cat.age = 'senior';
    expect(availableUpgrades(state).map((u) => u.id)).toContain('laser');
  });

  it('взятые до максимума не предлагаются', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    for (let i = 0; i < 5; i++) applyUpgrade(state, 'health');
    expect(upgradeLevel(state, 'health')).toBe(5);
    expect(availableUpgrades(state).map((u) => u.id)).not.toContain('health');
  });

  it('уровень не превышает максимум', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    for (let i = 0; i < 8; i++) applyUpgrade(state, 'health');
    expect(upgradeLevel(state, 'health')).toBe(5);
  });
});

describe('эффекты улучшений', () => {
  it('«Крепкое здоровье» добавляет запас и здоровье', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.health = 50;
    applyUpgrade(state, 'health');
    expect(state.cat.maxHealth).toBe(CAT.maxHealth + 20);
    expect(state.cat.health).toBe(70);
  });

  it('«Большой желудок» добавляет запас и сытость', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.hunger = 50;
    applyUpgrade(state, 'stomach');
    expect(state.cat.maxHunger).toBe(CAT.maxHunger + 20);
    expect(state.cat.hunger).toBe(70);
  });

  it('«Быстрые лапы» умножают скорость броска на 1,15 за уровень', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    expect(effectiveLungeSpeed(state)).toBeCloseTo(CAT.lungeSpeed, 6);
    applyUpgrade(state, 'paws');
    expect(effectiveLungeSpeed(state)).toBeCloseTo(CAT.lungeSpeed * 1.15, 6);
    applyUpgrade(state, 'paws');
    expect(effectiveLungeSpeed(state)).toBeCloseTo(CAT.lungeSpeed * 1.15 * 1.15, 6);
  });

  it('«Толстая шкура» снижает урон от укуса на 12 % за уровень', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    expect(effectiveBiteDamage(state, 10)).toBeCloseTo(10, 6);
    applyUpgrade(state, 'hide');
    expect(effectiveBiteDamage(state, 10)).toBeCloseTo(8.8, 6);
  });

  it('«Толстая шкура» действительно слабее кусает', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    applyUpgrade(state, 'hide');
    spawnEnemy(state, 'mouse', SCREEN.catX, SCREEN.catY);
    const health = state.cat.health;
    advance(state, 1.1);
    expect(state.cat.health).toBeCloseTo(health - ENEMIES.mouse.bite!.damage * 0.88, 5);
  });

  it('«Крепкий желудок» слабее яд и короче отравление', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    applyUpgrade(state, 'gut');
    expect(effectivePoisonDamage(state, 15)).toBeCloseTo(12, 6);
    expect(effectivePoisonDuration(state, 6)).toBe(5);

    const enemy = spawnEnemy(state, 'poisonMouse', 100, 100);
    eatEnemy(state, enemy);
    expect(state.cat.health).toBe(CAT.maxHealth - 12);
    expect(state.cat.poisonUntil).toBeCloseTo(state.time + 5, 5);
  });

  it('«Чутьё» сокращает интервал подсказки', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    expect(hintInterval(state)).toBe(12);
    applyUpgrade(state, 'sense');
    expect(hintInterval(state)).toBe(9);
  });

  it('«Удача» повышает долю врагов с баффами', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    expect(effectiveBuffShare(state)).toBeCloseTo(WAVES.buffShare, 6);
    applyUpgrade(state, 'luck');
    expect(effectiveBuffShare(state)).toBeCloseTo(WAVES.buffShare + 0.25, 6);
  });

  it('«Меткость» увеличивает дальность броска клубка', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    expect(effectiveBallRange(state)).toBeCloseTo(ABILITIES.ball.maxRange, 6);
    applyUpgrade(state, 'accuracy');
    expect(effectiveBallRange(state)).toBeCloseTo(ABILITIES.ball.maxRange * 1.15, 6);
  });

  it('«Громкий голос» расширяет крик и сокращает перезарядку', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    expect(effectiveYellRadius(state)).toBeCloseTo(ABILITIES.yell.radius, 6);
    expect(effectiveYellCooldown(state)).toBe(ABILITIES.yell.cooldown);
    applyUpgrade(state, 'voice');
    expect(effectiveYellRadius(state)).toBeCloseTo(ABILITIES.yell.radius * 1.2, 6);
    expect(effectiveYellCooldown(state)).toBe(ABILITIES.yell.cooldown - 1);
  });

  it('«Лазерный взгляд» сокращает перезарядку лазера', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    expect(effectiveLaserPeriod(state)).toBe(ABILITIES.laser.period);
    applyUpgrade(state, 'laser');
    expect(effectiveLaserPeriod(state)).toBe(ABILITIES.laser.period - 0.5);
  });

  it('каждое улучшение имеет эффект и максимум пять уровней', () => {
    for (const upgrade of UPGRADES) {
      expect(Object.keys(upgrade.effect).length).toBeGreaterThan(0);
      expect(upgrade.maxLevel).toBe(5);
    }
  });
});
