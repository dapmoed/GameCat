/**
 * Сложность партии: множители игровых чисел. Бэклог B3, B4.
 *
 * Сложность живёт в состоянии партии (`state.difficulty`). Обычно её выбирают
 * до старта, но переключить можно и в паузе — тогда она действует сразу на
 * партию, которая идёт. Модуль собирает числа одним местом: правила берут
 * множитель отсюда и не знают, откуда он взялся.
 *
 * Множители принимают идентификатор сложности, а не состояние: здоровье и
 * сытость кота считаются в момент создания партии, когда состояния ещё нет.
 * Пересчёт уже идущей партии — отдельная функция `setDifficulty`: там нужна
 * и сама партия, и её улучшения.
 */
import type { GameState } from './state';
import type { DifficultyDef, DifficultyId } from '../config/difficulty';
import { difficultyDef } from '../config/difficulty';
import { CAT } from '../config/cat';
import { UPGRADES } from '../config/upgrades';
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

/**
 * Меняет сложность партии, которая уже идёт.
 *
 * Сложность лежит в состоянии партии, поэтому её можно сменить посреди боя:
 * запас кота, урон от укуса и скорость врагов читаются из состояния каждый
 * шаг и меняются сразу. Состав волны уже собран, поэтому число врагов и
 * предметов меняется со следующей волны.
 *
 * @param state партия
 * @param id новая сложность
 */
export function setDifficulty(state: GameState, id: DifficultyId): void {
  if (state.difficulty === id) return;

  const oldMaxHealth = state.cat.maxHealth;
  const oldMaxHunger = state.cat.maxHunger;

  state.difficulty = id;

  // Запас кота — это база по сложности плюс то, что дали улучшения. Бонусы
  // улучшений уже взяты, поэтому они переносятся как есть.
  state.cat.maxHealth = difficultyCatHealth(id, CAT.maxHealth) + upgradeBonus(state, 'healthMax');
  state.cat.maxHunger = difficultyCatHunger(id, CAT.maxHunger) + upgradeBonus(state, 'hungerMax');

  // Текущее здоровье и сытость идут вместе с запасом: кот не должен ни
  // получить бесплатное здоровье, ни погибнуть от смены настройки.
  state.cat.health = rescale(state.cat.health, oldMaxHealth, state.cat.maxHealth);
  state.cat.hunger = rescale(state.cat.hunger, oldMaxHunger, state.cat.maxHunger);
}

/**
 * Прибавка к запасу кота от уже взятых улучшений.
 *
 * @param state партия
 * @param key что считаем: запас здоровья или запас сытости
 */
function upgradeBonus(state: GameState, key: 'healthMax' | 'hungerMax'): number {
  let bonus = 0;
  for (const upgrade of UPGRADES) {
    const perLevel = upgrade.effect[key];
    if (!perLevel) continue;
    bonus += perLevel * (state.upgrades[upgrade.id] ?? 0);
  }
  return bonus;
}

/**
 * Пересчитывает текущее значение под новый запас.
 *
 * Доля остаётся прежней, значение — в границах нового запаса.
 *
 * @param value текущее значение
 * @param oldMax старый запас
 * @param newMax новый запас
 */
function rescale(value: number, oldMax: number, newMax: number): number {
  if (oldMax <= 0) return Math.max(0, Math.min(value, newMax));
  const scaled = (value / oldMax) * newMax;
  return Math.round(Math.max(0, Math.min(newMax, scaled)));
}
