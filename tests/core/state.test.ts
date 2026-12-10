/**
 * Состояние партии и фиксированный шаг.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { advance, step, STEP } from '../../src/core/step';
import { CAT } from '../../src/config/cat';
import { SCREEN } from '../../src/config/screen';

describe('состояние партии', () => {
  it('начинается с котёнка в центре экрана', () => {
    const state = createGameState(1);
    expect(state.cat.x).toBe(SCREEN.catX);
    expect(state.cat.y).toBe(SCREEN.catY);
    expect(state.cat.age).toBe('kitten');
    expect(state.cat.health).toBe(CAT.maxHealth);
    expect(state.cat.hunger).toBe(CAT.maxHunger);
    expect(state.cat.xp).toBe(0);
  });

  it('начинается с первой волны в кухне и без врагов', () => {
    const state = createGameState(1);
    expect(state.wave.number).toBe(1);
    expect(state.wave.room).toBe('kitchen');
    expect(state.enemies).toHaveLength(0);
    expect(state.items).toHaveLength(0);
    expect(state.phase).toBe('menu');
    expect(state.time).toBe(0);
  });
});

describe('фиксированный шаг', () => {
  it('шаг увеличивает время ровно на 1/60 с', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    step(state, STEP);
    expect(state.time).toBeCloseTo(STEP, 10);
    step(state, STEP);
    expect(state.time).toBeCloseTo(STEP * 2, 10);
  });

  it('advance даёт целое число шагов', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    advance(state, 1);
    expect(state.time).toBeCloseTo(60 * STEP, 10);
    expect(state.time).toBeCloseTo(1, 10);
  });

  it('дробный остаток шага отбрасывается', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    advance(state, 0.5);
    expect(state.time).toBeCloseTo(30 * STEP, 10);
    expect(state.time).toBeCloseTo(0.5, 10);
  });

  it('нулевое время не двигает партию', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    advance(state, 0);
    expect(state.time).toBe(0);
  });
});
