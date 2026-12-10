/**
 * Шаг симуляции. Раздел дизайна 9: правила должны работать без экрана,
 * поэтому время идёт фиксированными шагами, а не по кадрам браузера.
 *
 * Шаг — 1/60 с. Правила обновляются в одном порядке: кот, враги, бросок,
 * возраст и способности, волны.
 */
import type { GameState } from './state';
import { updateCat } from './cat';
import { updateEnemies } from './enemies';
import { updateLunge } from './lunge';
import { updateWaves } from './waves';
import { updateAbilities, updateAge } from './abilities';
import { checkOutcome } from './boss';
import { updateRoomHint } from './rooms';

/** Длительность шага симуляции, с. */
export const STEP = 1 / 60;

/**
 * Один шаг: время идёт вперёд, правила обновляют состояние.
 * Обновляются кот, враги, броски, возраст со способностями и волны.
 */
export function step(state: GameState, dt: number): void {
  // Партия, которая кончилась, больше не живёт.
  if (state.phase !== 'intro' && state.phase !== 'fight') return;

  state.time += dt;
  updateCat(state, dt);
  updateEnemies(state, dt);
  // Смерть фиксируется до взросления: лечение при смене возраста не оживляет кота.
  if (checkOutcome(state) === 'lost') return;
  updateLunge(state, dt);
  updateAge(state);
  updateAbilities(state, dt);
  updateWaves(state, dt);
  if (state.phase === 'fight') updateRoomHint(state);
  checkOutcome(state);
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
