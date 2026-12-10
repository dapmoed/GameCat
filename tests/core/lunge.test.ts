/**
 * Бросок кота и очередь целей. Раздел дизайна 6.1, 6.2.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { advance } from '../../src/core/step';
import { spawnEnemy } from '../../src/core/enemies';
import { catPosition, isLunging, requestTarget } from '../../src/core/lunge';
import { CAT } from '../../src/config/cat';
import { ENEMIES } from '../../src/config/enemies';
import { SCREEN } from '../../src/config/screen';

describe('очередь целей', () => {
  it('цель принимается в очередь', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'mouse', 0, 480);
    expect(requestTarget(state, enemy.id)).toBe(true);
    expect(state.cat.targetQueue).toEqual([enemy.id]);
  });

  it('очередь держит до трёх целей', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const ids = [0, 1, 2, 3].map((i) => spawnEnemy(state, 'mouse', i * 10, 100).id);
    expect(requestTarget(state, ids[0])).toBe(true);
    expect(requestTarget(state, ids[1])).toBe(true);
    expect(requestTarget(state, ids[2])).toBe(true);
    expect(requestTarget(state, ids[3])).toBe(false);
    expect(state.cat.targetQueue).toHaveLength(CAT.queueSize);
  });

  it('несуществующая цель не принимается', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    expect(requestTarget(state, 999)).toBe(false);
    expect(state.cat.targetQueue).toHaveLength(0);
  });

  it('одну и ту же цель дважды не ставят', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'mouse', 0, 480);
    expect(requestTarget(state, enemy.id)).toBe(true);
    expect(requestTarget(state, enemy.id)).toBe(false);
  });
});

describe('бросок', () => {
  it('кот бежит к цели со скоростью броска', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'mouse', 0, 480);
    requestTarget(state, enemy.id);
    advance(state, 1 / 60);
    expect(isLunging(state)).toBe(true);
    const pos = catPosition(state);
    // Кот двинулся влево, к врагу.
    expect(pos.x).toBeLessThan(SCREEN.catX);
  });

  it('кот кусает врага и возвращается в центр', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'mouse', 200, 480);
    requestTarget(state, enemy.id);
    advance(state, 2);
    // Враг съеден: попадание и укус заняли CAT.biteTime.
    expect(state.enemies).toHaveLength(0);
    expect(state.wave.eaten).toBe(1);
    expect(state.wave.killed).toBe(1);
    advance(state, 3);
    expect(catPosition(state).x).toBeCloseTo(SCREEN.catX, 0);
    expect(catPosition(state).y).toBeCloseTo(SCREEN.catY, 0);
  });

  it('бросок длится не дольше CAT.lungeMaxTime', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    // Крыса быстро ползёт прочь, но бросок всё равно ограничен по времени.
    const rat = spawnEnemy(state, 'rat', 0, 480);
    requestTarget(state, rat.id);
    advance(state, CAT.lungeMaxTime + 0.1);
    // Кот не обязан успеть: важно, что бросок не длится вечно.
    expect(state.cat.lungeTimer).toBeLessThanOrEqual(CAT.lungeMaxTime + 0.2);
  });

  it('кот возвращается, если цель исчезла', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'mouse', 0, 480);
    requestTarget(state, enemy.id);
    advance(state, 0.2);
    state.enemies = [];
    advance(state, 5);
    expect(catPosition(state).x).toBeCloseTo(SCREEN.catX, 0);
    expect(isLunging(state)).toBe(false);
  });

  it('врагу с пятью попаданиями нужно пять укусов', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const rat = spawnEnemy(state, 'rat', SCREEN.catX, SCREEN.catY);
    expect(rat.hp).toBe(ENEMIES.rat.hits);
    for (let i = 0; i < 4; i++) {
      const before = state.enemies.length;
      requestTarget(state, rat.id);
      advance(state, 2);
      expect(state.enemies).toHaveLength(before);
    }
    requestTarget(state, rat.id);
    advance(state, 2);
    expect(state.enemies).toHaveLength(0);
  });
});
