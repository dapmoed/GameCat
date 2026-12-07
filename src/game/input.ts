/**
 * Ввод: мышь и касание. Раздел дизайна 6.1, 6.4.
 *
 * Нажатие пересчитывается в логические пиксели экрана 540×960 и разбирается по
 * порядку: сначала кнопки шкал, потом предмет, потом враг, потом кот. Промах по
 * пустому полу ничего не делает — но показывается, что нажатие было.
 */
import type { GameState } from '../core/state';
import { ENEMIES } from '../config/enemies';
import { SCREEN, HUD } from '../config/screen';

/** Что оказалось под нажатием. */
export type HitResult =
  | { type: 'enemy'; enemyId: number }
  | { type: 'item'; itemId: number }
  | { type: 'cat' }
  | { type: 'yell' }
  | { type: 'pause' }
  | { type: 'miss' };

/** Насколько щедре ловится враг, px сверх его радиуса. */
const ENEMY_TOLERANCE = 12;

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

  for (const item of state.items) {
    if (item.taken || item.appearsAt > state.time) continue;
    if (Math.hypot(item.x - x, item.y - y) <= SCREEN.itemHitRadius) {
      return { type: 'item', itemId: item.id };
    }
  }

  for (const enemy of state.enemies) {
    const reach = ENEMIES[enemy.kind].radius + ENEMY_TOLERANCE;
    if (Math.hypot(enemy.x - x, enemy.y - y) <= reach) {
      return { type: 'enemy', enemyId: enemy.id };
    }
  }

  if (Math.hypot(state.cat.x - x, state.cat.y - y) <= CAT_TAP_RADIUS) {
    return { type: 'cat' };
  }

  return { type: 'miss' };
}

/** Точка внутри прямоугольника. */
function insideRect(
  x: number,
  y: number,
  rect: { x: number; y: number; w: number; h: number },
): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
