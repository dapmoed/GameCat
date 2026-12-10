/**
 * Ввод: мышь и касание. Раздел дизайна 6.1, 6.4.
 *
 * Нажатие пересчитывается в логические пиксели экрана 540×960 и разбирается по
 * порядку: сначала кнопки шкал, затем видимые цели и вещи, потом кот. Промах по
 * пустому полу ничего не делает — но показывается, что нажатие было.
 */
import type { GameState } from '../core/state';
import { HUD } from '../config/screen';
import { targetAt } from '../core/interaction';

/** Что оказалось под нажатием. */
export type HitResult =
  | { type: 'enemy'; enemyId: number }
  | { type: 'item'; itemId: number }
  | { type: 'cat' }
  | { type: 'yell' }
  | { type: 'pause' }
  | { type: 'miss' };

/** Радиус нажатия по коту, px. */
const CAT_TAP_RADIUS = 36;

/** Прямоугольник канваса на экране. */
export interface CanvasRect {
  left: number;
  top: number;
}

/** Переводит координаты указателя в логические пиксели игры. */
export function pointerToLogical(
  clientX: number,
  clientY: number,
  rect: CanvasRect,
  scale: number,
): { x: number; y: number } {
  const factor = scale > 0 ? scale : 1;
  return {
    x: (clientX - rect.left) / factor,
    y: (clientY - rect.top) / factor,
  };
}

/** Что находится под точкой игрового поля. */
export function hitTest(state: GameState, x: number, y: number): HitResult {
  if (insideRect(x, y, HUD.pause)) return { type: 'pause' };
  if (insideRect(x, y, HUD.yell)) return { type: 'yell' };

  const target = targetAt(state, x, y);
  if (target) return target;

  if (Math.hypot(state.cat.x - x, state.cat.y - y) <= CAT_TAP_RADIUS) {
    return { type: 'cat' };
  }

  return { type: 'miss' };
}

/** Наведение использует то же попадание, что и нажатие. */
export function hoveredItemId(state: GameState, x: number, y: number): number | null {
  const hit = hitTest(state, x, y);
  return hit.type === 'item' && state.itemRewards[hit.itemId] !== undefined ? hit.itemId : null;
}

/** Точка внутри прямоугольника. */
function insideRect(
  x: number,
  y: number,
  rect: { x: number; y: number; w: number; h: number },
): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
