/**
 * Кот: здоровье, сытость, голодание. Раздел дизайна 6.2.
 *
 * Два источника урона по дизайну: враг у кота кусает, а при пустой сытости
 * кот голодает. Отравление временно ускоряет падение сытости.
 */
import type { GameState } from './state';
import { CAT } from '../config/cat';

/** Добавляет здоровье, не выше запаса. */
export function healCat(state: GameState, amount: number): void {
  state.cat.health = Math.min(state.cat.maxHealth, state.cat.health + amount);
}

/** Добавляет сытость, не выше запаса. */
export function feedCat(state: GameState, amount: number): void {
  state.cat.hunger = Math.min(state.cat.maxHunger, state.cat.hunger + amount);
}

/** Наносит урон: здоровье не падает ниже нуля. */
export function damageCat(state: GameState, amount: number): void {
  if (amount <= 0) return;
  state.cat.health = Math.max(0, state.cat.health - amount);
  state.stats.damageTaken += amount;
}

/** Кот жив, пока есть здоровье. */
export function isDead(state: GameState): boolean {
  return state.cat.health <= 0;
}

/** Действует ли отравление в этот момент. */
export function isPoisoned(state: GameState): boolean {
  return state.time < state.cat.poisonUntil;
}

/**
 * Обновляет здоровье и сытость за шаг.
 * Сытость падает на `CAT.hungerDrain` в секунду, при отравлении — вдвое
 * быстрее. При пустой сытости кот теряет `CAT.starveDamage` в секунду.
 */
export function updateCat(state: GameState, dt: number): void {
  const drain = CAT.hungerDrain * (isPoisoned(state) ? CAT.poisonHungerMultiplier : 1);
  state.cat.hunger = Math.max(0, state.cat.hunger - drain * dt);

  if (state.cat.hunger <= 0) {
    damageCat(state, CAT.starveDamage * dt);
  }
}
