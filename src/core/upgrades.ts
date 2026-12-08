/**
 * Улучшения между волнами. Раздел дизайна 6.7.
 *
 * После волны игра предлагает три случайных улучшения из доступных: улучшения
 * по возрасту недоступны, а взятые до максимума не предлагаются снова. У
 * каждого улучшения не больше пяти уровней.
 */
import type { GameState } from './state';
import type { UpgradeDef } from '../config/upgrades';
import { UPGRADES } from '../config/upgrades';
import { CAT, STAGE_ORDER } from '../config/cat';
import { ABILITIES } from '../config/abilities';
import { WAVES } from '../config/waves';
import { gameRng } from './state';
import { difficultyItemsDelta } from './difficulty';

/** Сколько улучшений предлагается за волну. */
export const OFFER_COUNT = 3;

/** Уровень улучшения в партии. */
export function upgradeLevel(state: GameState, id: string): number {
  return state.upgrades[id] ?? 0;
}

/** Улучшение по идентификатору. */
export function upgradeDef(id: string): UpgradeDef | undefined {
  return UPGRADES.find((upgrade) => upgrade.id === id);
}

/** Доступные улучшения: по возрасту кота и без превышения максимума. */
export function availableUpgrades(state: GameState): UpgradeDef[] {
  const age = STAGE_ORDER.indexOf(state.cat.age);
  return UPGRADES.filter((upgrade) => {
    if (STAGE_ORDER.indexOf(upgrade.minAge) > age) return false;
    return upgradeLevel(state, upgrade.id) < upgrade.maxLevel;
  });
}

/** Три случайных доступных улучшения. */
export function offerUpgrades(state: GameState): UpgradeDef[] {
  const pool = availableUpgrades(state).slice();
  const rng = gameRng(state);

  for (let i = pool.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const swap = pool[i];
    pool[i] = pool[j];
    pool[j] = swap;
  }
  return pool.slice(0, OFFER_COUNT);
}

/** Применяет улучшение: поднимает уровень и сразу даёт то, что видно сразу. */
export function applyUpgrade(state: GameState, id: string): void {
  const def = upgradeDef(id);
  if (!def) return;

  const level = upgradeLevel(state, id);
  if (level >= def.maxLevel) return;
  state.upgrades[id] = level + 1;

  const effect = def.effect;
  if (effect.healthMax) state.cat.maxHealth += effect.healthMax;
  if (effect.healthNow) {
    state.cat.health = Math.min(state.cat.maxHealth, state.cat.health + effect.healthNow);
  }
  if (effect.hungerMax) state.cat.maxHunger += effect.hungerMax;
  if (effect.hungerNow) {
    state.cat.hunger = Math.min(state.cat.maxHunger, state.cat.hunger + effect.hungerNow);
  }
}

/** Скорость броска: базовая, улучшение «Быстрые лапы» и бафф «Разгон». */
export function effectiveLungeSpeed(state: GameState): number {
  const paws = upgradeLevel(state, 'paws');
  const haste = state.cat.buffs.find((buff) => buff.kind === 'haste');
  return CAT.lungeSpeed * Math.pow(1.15, paws) * (haste ? haste.strength : 1);
}

/** Урон от укуса с учётом улучшения «Толстая шкура». */
export function effectiveBiteDamage(state: GameState, base: number): number {
  return base * Math.pow(0.88, upgradeLevel(state, 'hide'));
}

/** Урон от яда с учётом улучшения «Крепкий желудок». */
export function effectivePoisonDamage(state: GameState, base: number): number {
  return base * Math.pow(0.8, upgradeLevel(state, 'gut'));
}

/** Срок отравления с учётом улучшения «Крепкий желудок». */
export function effectivePoisonDuration(state: GameState, base: number): number {
  return Math.max(0, base - upgradeLevel(state, 'gut'));
}

/** Радиус крика с учётом улучшения «Громкий голос». */
export function effectiveYellRadius(state: GameState): number {
  return ABILITIES.yell.radius * Math.pow(1.2, upgradeLevel(state, 'voice'));
}

/** Перезарядка крика с учётом улучшения «Громкий голос». */
export function effectiveYellCooldown(state: GameState): number {
  return Math.max(1, ABILITIES.yell.cooldown - upgradeLevel(state, 'voice'));
}

/** Перезарядка лазера с учётом улучшения «Лазерный взгляд». */
export function effectiveLaserPeriod(state: GameState): number {
  return Math.max(1, ABILITIES.laser.period - 0.5 * upgradeLevel(state, 'laser'));
}

/** Дальность броска клубка с учётом улучшения «Меткость». */
export function effectiveBallRange(state: GameState): number {
  return ABILITIES.ball.maxRange * Math.pow(1.15, upgradeLevel(state, 'accuracy'));
}

/** Доля врагов с баффами с учётом улучшения «Удача». */
export function effectiveBuffShare(state: GameState): number {
  return WAVES.buffShare + 0.25 * upgradeLevel(state, 'luck');
}

/**
 * Сколько скрытых предметов появляется за волну.
 *
 * Число предметов зависит от улучшения «Чутьё» и от сложности партии: на
 * лёгкой предметов на один больше, на сложной — на один меньше.
 */
export function effectiveItemsPerWave(state: GameState): number {
  const sense = upgradeLevel(state, 'sense');
  const base = WAVES.itemsPerWave.min + sense + (WAVES.itemsPerWave.max - WAVES.itemsPerWave.min);
  return Math.max(WAVES.itemsPerWave.min, base + difficultyItemsDelta(state.difficulty));
}

/** Насколько заметен блик предмета: улучшение «Чутьё». */
export function effectiveGlintStrength(state: GameState): number {
  return Math.pow(1.2, upgradeLevel(state, 'sense'));
}
