/** Улучшения между волнами. Раздел дизайна 6.7. */
import type { CatAge } from './cat';

/**
 * Числа эффекта за один уровень улучшения.
 *
 * Множители применяются на уровень: «Быстрые лапы» дают 1,15 за уровень,
 * «Толстая шкура» — 0,88 от урона. Остальные числа — прибавки.
 */
export interface UpgradeEffect {
  /** Прибавка к запасу здоровья. */
  healthMax?: number;
  /** Прибавка к текущему здоровью. */
  healthNow?: number;
  /** Прибавка к запасу сытости. */
  hungerMax?: number;
  /** Прибавка к текущей сытости. */
  hungerNow?: number;
  /** Множитель скорости броска за уровень. */
  lungeSpeedMul?: number;
  /** Множитель урона от укусов за уровень. */
  biteDamageMul?: number;
  /** Множитель урона от яда за уровень. */
  poisonDamageMul?: number;
  /** Отнимаемое время отравления за уровень, с. */
  poisonDuration?: number;
  /** Сколько дополнительных предметов появляется за волну. */
  itemsPerWave?: number;
  /** Множитель заметности блика предмета за уровень. */
  glintStrength?: number;
  /** Прибавка к доле врагов с баффами за уровень. */
  buffShare?: number;
  /** Множитель дальности броска клубка за уровень. */
  ballRangeMul?: number;
  /** Множитель радиуса крика за уровень. */
  yellRadiusMul?: number;
  /** Отнимаемая перезарядка крика за уровень, с. */
  yellCooldown?: number;
  /** Отнимаемая перезарядка лазера за уровень, с. */
  laserPeriod?: number;
}

export interface UpgradeDef {
  /** Идентификатор улучшения. */
  id: string;
  /** Название для интерфейса. */
  name: string;
  /** Эффект за уровень. */
  description: string;
  /** Максимальный уровень. */
  maxLevel: number;
  /** С какого возраста улучшение доступно. */
  minAge: CatAge;
  /** Числа эффекта за уровень. */
  effect: UpgradeEffect;
}

export const UPGRADES: readonly UpgradeDef[] = [
  {
    id: 'health',
    name: 'Крепкое здоровье',
    description: '+20 к запасу здоровья и +20 здоровья сразу',
    maxLevel: 5,
    minAge: 'kitten',
    effect: { healthMax: 20, healthNow: 20 },
  },
  {
    id: 'stomach',
    name: 'Большой желудок',
    description: '+20 к запасу сытости и +20 сытости сразу',
    maxLevel: 5,
    minAge: 'kitten',
    effect: { hungerMax: 20, hungerNow: 20 },
  },
  {
    id: 'paws',
    name: 'Быстрые лапы',
    description: 'скорость броска +15 %',
    maxLevel: 5,
    minAge: 'kitten',
    effect: { lungeSpeedMul: 1.15 },
  },
  {
    id: 'hide',
    name: 'Толстая шкура',
    description: 'урон от укусов −12 %',
    maxLevel: 5,
    minAge: 'kitten',
    effect: { biteDamageMul: 0.88 },
  },
  {
    id: 'gut',
    name: 'Крепкий желудок',
    description: 'урон от яда −20 %, отравление короче на 1 с',
    maxLevel: 5,
    minAge: 'kitten',
    effect: { poisonDamageMul: 0.8, poisonDuration: -1 },
  },
  {
    id: 'sense',
    name: 'Чутьё',
    description: 'на 1 скрытый предмет в волне больше, блик чуть заметнее',
    maxLevel: 5,
    minAge: 'kitten',
    effect: { itemsPerWave: 1, glintStrength: 1.2 },
  },
  {
    id: 'luck',
    name: 'Удача',
    description: 'шанс появления врагов с баффами +25 %',
    maxLevel: 5,
    minAge: 'kitten',
    effect: { buffShare: 0.25 },
  },
  {
    id: 'accuracy',
    name: 'Меткость',
    description: 'дальность броска клубка +15 %',
    maxLevel: 5,
    minAge: 'teen',
    effect: { ballRangeMul: 1.15 },
  },
  {
    id: 'voice',
    name: 'Громкий голос',
    description: 'радиус крика +20 %, перезарядка −1 с',
    maxLevel: 5,
    minAge: 'adult',
    effect: { yellRadiusMul: 1.2, yellCooldown: -1 },
  },
  {
    id: 'laser',
    name: 'Лазерный взгляд',
    description: 'перезарядка лазера −0,5 с',
    maxLevel: 5,
    minAge: 'senior',
    effect: { laserPeriod: -0.5 },
  },
];
