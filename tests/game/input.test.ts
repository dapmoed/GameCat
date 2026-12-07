/**
 * Ввод: мышь и касание. Раздел дизайна 6.1, 6.4.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { spawnEnemy } from '../../src/core/enemies';
import { hitTest, pointerToLogical } from '../../src/game/input';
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

  it('нажатие по предмету попадает в предмет', () => {
    const state = createGameState(1);
    state.items.push({
      id: 7,
      kind: 'fish',
      room: 'kitchen',
      x: 200,
      y: 700,
      appearsAt: 0,
      taken: false,
    });
    expect(hitTest(state, 205, 705)).toEqual({ type: 'item', itemId: 7 });
  });

  it('невидимый предмет не ловится', () => {
    const state = createGameState(1);
    state.items.push({
      id: 7,
      kind: 'fish',
      room: 'kitchen',
      x: 200,
      y: 700,
      appearsAt: 100,
      taken: false,
    });
    expect(hitTest(state, 200, 700)).toEqual({ type: 'miss' });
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
