/**
 * Шаг симуляции. Раздел дизайна 9: правила должны работать без экрана,
 * поэтому время идёт фиксированными шагами, а не по кадрам браузера.
 *
 * Шаг — 1/60 с. Остальные правила подключаются по мере готовности:
 * сначала время, затем кот, враги, волны.
 */
import type { GameState } from './state';
import { updateCat } from './cat';
import { updateEnemies } from './enemies';
import { updateLunge } from './lunge';
import { updateWaves } from './waves';

/** Длительность шага симуляции, с. */
export const STEP = 1 / 60;

/**
 * Один шаг: время идёт вперёд, правила обновляют состояние.
 * Сейчас обновляются кот и враги; остальные правила подключаются по мере
 * готовности.
 */
export function step(state: GameState, dt: number): void {
  state.time += dt;
  updateCat(state, dt);
  updateEnemies(state, dt);
  updateLunge(state, dt);
  updateWaves(state, dt);
}

/**
 * Прокручивает партию на целое число шагов. Дробный остаток шага
 * отбрасывается: симуляция идёт фиксированными шагами.
 */
export function advance(state: GameState, seconds: number): void {
  const count = Math.floor(seconds / STEP);
  for (let i = 0; i < count; i++) {
    step(state, STEP);
  }
}
