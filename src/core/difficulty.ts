/**
 * Сложность партии: множители игровых чисел. Бэклог B3.
 *
 * Сложность живёт в состоянии партии (`state.difficulty`) и выбрана до её
 * старта, поэтому действует всю партию. Модуль собирает числа одним местом:
 * правила берут множитель отсюда и не знают, откуда он взялся.
 *
 * Множители принимают идентификатор сложности, а не состояние: здоровье и
 * сытость кота считаются в момент создания партии, когда состояния ещё нет.
 */
import type { DifficultyDef, DifficultyId } from '../config/difficulty';
import { difficultyDef } from '../config/difficulty';
import { WAVES } from '../config/waves';

/**
 * Таблица сложности по идентификатору.
 *
 * Неизвестный идентификатор даёт обычную сложность: числа партии не ломаются.
 *
 * @param id идентификатор сложности
 */
export function difficultyOf(id: DifficultyId): DifficultyDef {
  return difficultyDef(id);
}

/**
 * Сколько врагов в волне при этой сложности.
 *
 * Число округляется: волна должна состоять из целого числа врагов.
 *
 * @param id сложность
 * @param wave номер волны
 */
export function difficultyEnemyCount(id: DifficultyId, wave: number): number {
  return Math.max(1, Math.round(WAVES.enemyCount(wave) * difficultyOf(id).enemyCount));
}

/**
 * Множитель скорости врагов: волна и сложность вместе.
 *
 * @param id сложность
 * @param wave номер волны
 */
export function difficultySpeedMultiplier(id: DifficultyId, wave: number): number {
  return WAVES.speedMultiplier(wave) * difficultyOf(id).enemySpeed;
}

/**
 * Урон от укуса с учётом сложности.
 *
 * @param id сложность
 * @param base базовый урон врага
 */
export function difficultyBiteDamage(id: DifficultyId, base: number): number {
  return base * difficultyOf(id).biteDamage;
}

/**
 * Прибавка к числу предметов за волну.
 *
 * @param id сложность
 */
export function difficultyItemsDelta(id: DifficultyId): number {
  return difficultyOf(id).itemsPerWave;
}

/**
 * Запас здоровья кота при этой сложности.
 *
 * @param id сложность
 * @param base базовый запас здоровья
 */
export function difficultyCatHealth(id: DifficultyId, base: number): number {
  return Math.round(base * difficultyOf(id).catHealth);
}

/**
 * Запас сытости кота при этой сложности.
 *
 * @param id сложность
 * @param base базовый запас сытости
 */
export function difficultyCatHunger(id: DifficultyId, base: number): number {
  return Math.round(base * difficultyOf(id).catHunger);
}
