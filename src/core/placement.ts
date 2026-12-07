/**
 * Точки появления врагов. Раздел дизайна 6.5.
 *
 * Враги появляются в случайных точках на краях экрана и ползут к центру по
 * прямой (дизайн 6.5). В новых комнатах по краям стоит мебель, и враг
 * появляется поверх неё: он ползёт по полке или по ящику, пока не сойдёт на
 * пол. Так путь до кота остаётся прежним, а правила волн не меняются.
 */
import type { Rng } from './rng';
import { HUD, SCREEN } from '../config/screen';

/**
 * Случайная точка на краю экрана.
 *
 * Верхняя сторона начинается под панелью шкал: враг, появившийся под шкалами,
 * был бы наполовину ими закрыт — игрок его не видел и не мог нажать.
 */
export function randomEdgePoint(rng: Rng): { x: number; y: number } {
  const side = rng.int(0, 3);
  if (side === 0) return { x: rng.range(0, SCREEN.width), y: HUD.height };
  if (side === 1) return { x: SCREEN.width, y: rng.range(HUD.height, SCREEN.height) };
  if (side === 2) return { x: rng.range(0, SCREEN.width), y: SCREEN.height };
  return { x: 0, y: rng.range(HUD.height, SCREEN.height) };
}
