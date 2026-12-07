/**
 * Точки появления врагов. Раздел дизайна 6.5.
 *
 * Враги появляются в случайных точках на краях экрана и ползут к центру.
 */
import type { Rng } from './rng';
import { SCREEN } from '../config/screen';

/** Случайная точка на краю экрана. */
export function randomEdgePoint(rng: Rng): { x: number; y: number } {
  const side = rng.int(0, 3);
  if (side === 0) return { x: rng.range(0, SCREEN.width), y: 0 };
  if (side === 1) return { x: SCREEN.width, y: rng.range(0, SCREEN.height) };
  if (side === 2) return { x: rng.range(0, SCREEN.width), y: SCREEN.height };
  return { x: 0, y: rng.range(0, SCREEN.height) };
}
