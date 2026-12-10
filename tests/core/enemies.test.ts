/**
 * Враги: появление, движение, укусы и воровство. Раздел дизайна 6.3.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { advance } from '../../src/core/step';
import { killEnemy, spawnEnemy, updateEnemies } from '../../src/core/enemies';
import { ENEMIES } from '../../src/config/enemies';
import { CAT } from '../../src/config/cat';
import { SCREEN } from '../../src/config/screen';

/** Расстояние от врага до кота. */
function distance(x: number, y: number): number {
  return Math.hypot(x - SCREEN.catX, y - SCREEN.catY);
}

describe('враги: движение', () => {
  it('враг ползёт к центру', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'mouse', 0, 480);
    const before = distance(enemy.x, enemy.y);
    advance(state, 1);
    expect(distance(enemy.x, enemy.y)).toBeCloseTo(before - ENEMIES.mouse.speed, 3);
  });

  it('скорость врага растёт с волной', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.wave.number = 15;
    const enemy = spawnEnemy(state, 'mouse', 0, 480);
    const before = distance(enemy.x, enemy.y);
    advance(state, 1);
    const multiplier = 1 + 0.05 * 14;
    expect(before - distance(enemy.x, enemy.y)).toBeCloseTo(ENEMIES.mouse.speed * multiplier, 3);
  });

  it('золотая мышь пробегает комнату насквозь', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'goldMouse', 0, 480);
    advance(state, 4);
    // Мышь прошла мимо кота и продолжает идти прямо.
    expect(enemy.x).toBeGreaterThan(SCREEN.catX);
    expect(enemy.y).toBeCloseTo(480, 3);
  });

  it('золотая мышь уходит за край и волна её засчитывает', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    spawnEnemy(state, 'goldMouse', 0, 480);
    advance(state, 12);
    expect(state.enemies).toHaveLength(0);
    expect(state.wave.eaten).toBe(1);
    // Ушедший враг не убит: счётчик убитых его не считает.
    expect(state.wave.killed).toBe(0);
  });

  it('таракан ползёт зигзагом', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'cockroach', 0, 480);
    const offsets: number[] = [];
    for (let i = 0; i < 200; i++) {
      advance(state, 1 / 60);
      offsets.push(enemy.y - 480);
    }
    // Смещение вбок меняет знак — это зигзаг, а не прямая.
    expect(Math.max(...offsets)).toBeGreaterThan(1);
    expect(Math.min(...offsets)).toBeLessThan(-1);
  });
});

describe('враги: действие у кота', () => {
  it('враг кусает кота по расписанию', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    spawnEnemy(state, 'mouse', SCREEN.catX, SCREEN.catY);
    advance(state, 1);
    expect(state.cat.health).toBeCloseTo(CAT.maxHealth - ENEMIES.mouse.bite!.damage, 5);
  });

  it('после укуса враг ждёт перед следующим', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    spawnEnemy(state, 'mouse', SCREEN.catX, SCREEN.catY);
    advance(state, 1);
    const afterFirst = state.cat.health;
    expect(afterFirst).toBeLessThan(CAT.maxHealth);
    advance(state, 0.5);
    expect(state.cat.health).toBe(afterFirst);
  });

  it('далёкий враг не кусает', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    spawnEnemy(state, 'mouse', 0, 0);
    advance(state, 1);
    expect(state.cat.health).toBe(CAT.maxHealth);
  });

  it('ядовитый враг ворует сытость', () => {
    const withEnemy = createGameState(1);
    withEnemy.phase = 'fight';
    const alone = createGameState(1);
    alone.phase = 'fight';
    spawnEnemy(withEnemy, 'poisonMouse', SCREEN.catX, SCREEN.catY);
    advance(withEnemy, 1.5);
    advance(alone, 1.5);
    expect(alone.cat.hunger - withEnemy.cat.hunger).toBeCloseTo(
      ENEMIES.poisonMouse.steal!.hunger,
      5,
    );
  });

  it('ядовитый враг не кусает', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    spawnEnemy(state, 'poisonMouse', SCREEN.catX, SCREEN.catY);
    advance(state, 3);
    expect(state.cat.health).toBe(CAT.maxHealth);
  });
});

describe('враги: смерть', () => {
  it('убитый враг уходит из партии и засчитывается волне', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'mouse', 100, 100);
    killEnemy(state, enemy);
    expect(state.enemies).toHaveLength(0);
    expect(state.wave.eaten).toBe(1);
    expect(state.stats.kills).toBe(1);
  });

  it('обновление врагов не трогает кота, если врагов нет', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    updateEnemies(state, 1 / 60);
    expect(state.enemies).toHaveLength(0);
    expect(state.cat.health).toBe(CAT.maxHealth);
  });
});
