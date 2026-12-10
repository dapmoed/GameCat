/**
 * Кот: здоровье, сытость, голодание. Раздел дизайна 6.2.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { advance } from '../../src/core/step';
import { damageCat, feedCat, healCat, isDead, updateCat } from '../../src/core/cat';
import { CAT } from '../../src/config/cat';

describe('кот: сытость', () => {
  it('сытость падает на CAT.hungerDrain в секунду', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    advance(state, 1);
    expect(state.cat.hunger).toBeCloseTo(CAT.maxHunger - CAT.hungerDrain, 5);
  });

  it('сытость не падает ниже нуля', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    advance(state, 200);
    expect(state.cat.hunger).toBe(0);
  });

  it('при пустой сытости кот голодает', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.hunger = 0;
    const before = state.cat.health;
    advance(state, 1);
    expect(state.cat.health).toBeCloseTo(before - CAT.starveDamage, 5);
  });

  it('отравление ускоряет падение сытости вдвое', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.poisonUntil = 10;
    advance(state, 1);
    expect(state.cat.hunger).toBeCloseTo(
      CAT.maxHunger - CAT.hungerDrain * CAT.poisonHungerMultiplier,
      5,
    );
  });

  it('после окончания отравления сытость падает как обычно', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.poisonUntil = 0.5;
    advance(state, 1);
    expect(state.cat.hunger).toBeCloseTo(
      CAT.maxHunger - CAT.hungerDrain * (0.5 * CAT.poisonHungerMultiplier + 0.5),
      5,
    );
  });
});

describe('кот: здоровье', () => {
  it('лечение не поднимает здоровье выше запаса', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    healCat(state, 100);
    expect(state.cat.health).toBe(CAT.maxHealth);
  });

  it('сытость не поднимается выше запаса', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    feedCat(state, 100);
    expect(state.cat.hunger).toBe(CAT.maxHunger);
  });

  it('урон не опускает здоровье ниже нуля', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    damageCat(state, 500);
    expect(state.cat.health).toBe(0);
    expect(isDead(state)).toBe(true);
  });

  it('урон считается в статистике', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    damageCat(state, 20);
    expect(state.stats.damageTaken).toBe(20);
  });

  it('живой кот не считается мёртвым', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    expect(isDead(state)).toBe(false);
  });
});

describe('обновление кота', () => {
  it('шаг без голода не трогает здоровье', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const before = state.cat.health;
    updateCat(state, 1 / 60);
    expect(state.cat.health).toBe(before);
  });
});
