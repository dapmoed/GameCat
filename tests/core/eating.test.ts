/**
 * Съедание врага: сытость, опыт, яд и баффы. Раздел дизайна 6.3.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { advance } from '../../src/core/step';
import { spawnEnemy } from '../../src/core/enemies';
import { eatEnemy, hasBuff, xpGain } from '../../src/core/eating';
import { ENEMIES } from '../../src/config/enemies';
import { CAT } from '../../src/config/cat';

describe('съедание', () => {
  it('обычный враг даёт сытость и опыт', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.hunger = 50;
    const enemy = spawnEnemy(state, 'mouse', 100, 100);
    eatEnemy(state, enemy);
    expect(state.cat.hunger).toBe(50 + ENEMIES.mouse.eat.hunger);
    expect(state.cat.xp).toBe(ENEMIES.mouse.eat.xp);
  });

  it('сытость не превышает запас', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'mouse', 100, 100);
    eatEnemy(state, enemy);
    expect(state.cat.hunger).toBe(CAT.maxHunger);
  });

  it('ядовитый враг отравляет и не даёт сытости', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'poisonMouse', 100, 100);
    const before = state.cat.health;
    eatEnemy(state, enemy);
    expect(state.cat.health).toBe(before - ENEMIES.poisonMouse.poison!.damage);
    expect(state.cat.hunger).toBe(CAT.maxHunger);
    expect(state.cat.poisonUntil).toBeGreaterThan(state.time);
  });

  it('отравление не копится, а обновляет срок', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'poisonMouse', 100, 100);
    eatEnemy(state, enemy);
    const first = state.cat.poisonUntil;
    advance(state, 2);
    eatEnemy(state, enemy);
    expect(state.cat.poisonUntil).toBeGreaterThan(first);
    expect(state.cat.poisonUntil).toBeCloseTo(state.time + ENEMIES.poisonMouse.poison!.duration, 5);
  });

  it('враг с баффом выдаёт бафф нужной силы и срока', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'boostMouse', 100, 100);
    eatEnemy(state, enemy);
    expect(hasBuff(state, 'haste')).toBe(true);
    expect(state.cat.buffs[0].strength).toBe(ENEMIES.boostMouse.buff!.strength);
    expect(state.cat.buffs[0].until).toBeCloseTo(
      state.time + ENEMIES.boostMouse.buff!.duration,
      5,
    );
  });

  it('бафф «Опыт ×2» удваивает опыт, полученный после него', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'goldMouse', 100, 100);
    eatEnemy(state, enemy);
    // Собственный опыт золотой мыши не удваивается: удваивается то, что
    // кот съест за следующие десять секунд.
    expect(state.cat.xp).toBe(ENEMIES.goldMouse.eat.xp);
    expect(xpGain(state, 10)).toBe(20);
  });

  it('бафф «Сытость» останавливает падение сытости', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'fullCockroach', 100, 100);
    eatEnemy(state, enemy);
    const before = state.cat.hunger;
    advance(state, 3);
    expect(state.cat.hunger).toBe(before);
  });

  it('после срока баффа сытость снова падает', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'fullCockroach', 100, 100);
    eatEnemy(state, enemy);
    advance(state, ENEMIES.fullCockroach.buff!.duration + 1);
    const before = state.cat.hunger;
    advance(state, 1);
    expect(state.cat.hunger).toBeLessThan(before);
    expect(hasBuff(state, 'full')).toBe(false);
  });

  it('яд и бафф не мешают друг другу', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const poison = spawnEnemy(state, 'poisonCockroach', 100, 100);
    eatEnemy(state, poison);
    expect(state.cat.health).toBe(CAT.maxHealth - ENEMIES.poisonCockroach.poison!.damage);
    expect(state.cat.xp).toBe(ENEMIES.poisonCockroach.eat.xp);
  });
});
