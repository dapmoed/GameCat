/** Характеристики кота. Раздел дизайна 6.2, 6.1, 6.3, 6.6. */
export type CatAge = 'kitten' | 'teen' | 'adult' | 'senior';

export const STAGE_ORDER: readonly CatAge[] = ['kitten', 'teen', 'adult', 'senior'];

export const CAT = {
  /** Запас здоровья. */
  maxHealth: 100,
  /** Запас сытости. */
  maxHunger: 100,
  /** Скорость падения сытости, в секунду. */
  hungerDrain: 1.4,
  /** Урон от голода при сытости 0, в секунду. */
  starveDamage: 4,
  /** Скорость броска к цели, px/с. */
  lungeSpeed: 700,
  /** Скорость возвращения в центр, px/с. */
  returnSpeed: 900,
  /** Время на укус, с. */
  biteTime: 0.18,
  /** Максимальная длительность броска, с. */
  lungeMaxTime: 1.5,
  /** Сколько целей стоит в очереди бросков. */
  queueSize: 3,
  /** Минимальная пауза между действиями врага у кота, с. */
  minActionDelay: 0.4,
  /** Сколько здоровья кот получает при смене возраста. */
  stageHeal: 30,
  /** Во сколько раз падает сытость при отравлении. */
  poisonHungerMultiplier: 2,
  /** Пороги опыта для смены возраста. */
  xpThresholds: {
    teen: 300,
    adult: 900,
    senior: 1800,
  },
} as const;
