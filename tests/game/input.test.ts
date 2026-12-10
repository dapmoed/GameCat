/**
 * Ввод: мышь и касание. Раздел дизайна 6.1, 6.4.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { spawnEnemy } from '../../src/core/enemies';
import { hitTest, hoveredItemId, pointerToLogical } from '../../src/game/input';
import { HUD, SCREEN } from '../../src/config/screen';

describe('координаты указателя', () => {
  it('указатель пересчитывается в логические пиксели', () => {
    const point = pointerToLogical(100, 200, { left: 20, top: 50 }, 0.5);
    expect(point.x).toBeCloseTo((100 - 20) / 0.5, 6);
    expect(point.y).toBeCloseTo((200 - 50) / 0.5, 6);
  });

  it('нулевой масштаб не ломает пересчёт', () => {
    const point = pointerToLogical(10, 10, { left: 0, top: 0 }, 0);
    expect(Number.isFinite(point.x)).toBe(true);
    expect(Number.isFinite(point.y)).toBe(true);
  });
});

describe('попадание указателя', () => {
  it('нажатие по врагу попадает во врага', () => {
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'mouse', 300, 300);
    const hit = hitTest(state, 300, 300);
    expect(hit).toEqual({ type: 'enemy', enemyId: enemy.id });
  });

  it('нажатие рядом с врагом тоже попадает', () => {
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'mouse', 300, 300);
    const hit = hitTest(state, 315, 300);
    expect(hit).toEqual({ type: 'enemy', enemyId: enemy.id });
  });

  it('наведение и нажатие по вещи используют одну зону попадания', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.items = [{ id: 7, sprite: 'plate', reward: 'ordinary', room: 'kitchen', x: 394, y: 796 }];
    state.itemRewards[7] = 'fish';
    expect(hitTest(state, 405, 800)).toEqual({ type: 'item', itemId: 7 });
    expect(hoveredItemId(state, 405, 800)).toBe(7);
    expect(hoveredItemId(state, 446, 800)).toBeNull();
  });

  it('декор принимает тап без контура, а объявление волны блокирует ввод', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.items = [{ id: 7, sprite: 'plate', reward: 'ordinary', room: 'kitchen', x: 394, y: 796 }];
    expect(hitTest(state, 394, 796)).toEqual({ type: 'item', itemId: 7 });
    expect(hoveredItemId(state, 394, 796)).toBeNull();
    state.phase = 'intro';
    state.itemRewards[7] = 'fish';
    expect(hitTest(state, 394, 796)).toEqual({ type: 'miss' });
    expect(hoveredItemId(state, 394, 796)).toBeNull();
  });

  it('враг перед мебелью имеет приоритет, а спрятавшийся за мебелью не перехватывает вещь', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.items = [{ id: 7, sprite: 'plate', reward: 'ordinary', room: 'kitchen', x: 388, y: 796 }];
    state.itemRewards[7] = 'fish';
    const enemy = spawnEnemy(state, 'mouse', 355, 796);
    expect(hitTest(state, 360, 796)).toEqual({ type: 'enemy', enemyId: enemy.id });
    expect(hoveredItemId(state, 360, 796)).toBeNull();
    enemy.x = 388;
    expect(hitTest(state, 388, 796)).toEqual({ type: 'item', itemId: 7 });
    expect(hoveredItemId(state, 388, 796)).toBe(7);
  });

  it('нажатие на кота попадает в кота', () => {
    const state = createGameState(1);
    expect(hitTest(state, SCREEN.catX, SCREEN.catY)).toEqual({ type: 'cat' });
  });

  it('нажатие по кнопке крика', () => {
    const state = createGameState(1);
    const x = HUD.yell.x + 10;
    const y = HUD.yell.y + 10;
    expect(hitTest(state, x, y)).toEqual({ type: 'yell' });
  });

  it('нажатие по кнопке паузы', () => {
    const state = createGameState(1);
    const x = HUD.pause.x + 10;
    const y = HUD.pause.y + 10;
    expect(hitTest(state, x, y)).toEqual({ type: 'pause' });
  });

  it('промах по пустому полу', () => {
    const state = createGameState(1);
    expect(hitTest(state, 40, 900)).toEqual({ type: 'miss' });
  });
});
