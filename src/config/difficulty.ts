/**
 * Сложности партии: множители чисел. Бэклог B3, разделы дизайна 6.1 и 6.8.
 *
 * Сложность выбирается до старта партии и действует всю партию. Все числа
 * собраны в одной таблице, чтобы их можно было крутить, не трогая правила.
 *
 * Множители умножаются на базовые числа:
 *   - враги: число врагов в волне и их скорость;
 *   - кот: запас здоровья и запас сытости;
 *   - урон: урон от укуса;
 *   - предметы: прибавка к числу предметов за волну.
 *
 * Числа подобраны прогоном бота: лёгкая сложность поднимает долю побед, сложная
 * опускает. Подробности — в отчёте по бэклогу B3.
 */
export type DifficultyId = 'easy' | 'normal' | 'hard';

/** Множители одной сложности. */
export interface DifficultyDef {
  /** Идентификатор сложности. */
  id: DifficultyId;
  /** Название для интерфейса. */
  name: string;
  /** Чем сложность отличается: одна строка для подсказки. */
  description: string;
  /** Множитель числа врагов в волне. */
  enemyCount: number;
  /** Множитель скорости врагов. */
  enemySpeed: number;
  /** Множитель запаса здоровья кота. */
  catHealth: number;
  /** Множитель запаса сытости кота. */
  catHunger: number;
  /** Множитель урона от укуса. */
  biteDamage: number;
  /** Прибавка к числу предметов за волну. */
  itemsPerWave: number;
}

/**
 * Все сложности.
 *
 * Обычная сложность — нынешние числа игры: у неё все множители равны единице,
 * поэтому партия на ней не отличается от прежней.
 */
export const DIFFICULTIES: readonly DifficultyDef[] = [
  {
    id: 'easy',
    name: 'Лёгкая',
    description: 'Врагов меньше, кот крепче, кусают слабее',
    enemyCount: 0.85,
    enemySpeed: 0.85,
    catHealth: 1.3,
    catHunger: 1.2,
    biteDamage: 0.7,
    itemsPerWave: 1,
  },
  {
    id: 'normal',
    name: 'Обычная',
    description: 'Нынешние числа игры',
    enemyCount: 1,
    enemySpeed: 1,
    catHealth: 1,
    catHunger: 1,
    biteDamage: 1,
    itemsPerWave: 0,
  },
  {
    id: 'hard',
    name: 'Сложная',
    description: 'Врагов больше, кот слабее, кусают сильнее',
    enemyCount: 1.15,
    enemySpeed: 1.15,
    catHealth: 0.8,
    catHunger: 1,
    biteDamage: 1.3,
    itemsPerWave: -1,
  },
];

/** Сложности по идентификатору. */
export const DIFFICULTY: Record<DifficultyId, DifficultyDef> = {
  easy: DIFFICULTIES[0],
  normal: DIFFICULTIES[1],
  hard: DIFFICULTIES[2],
};

/** Сложности по порядку переключения в меню. */
export const DIFFICULTY_ORDER: readonly DifficultyId[] = ['easy', 'normal', 'hard'];

/** Сложность по умолчанию: обычная. */
export const DEFAULT_DIFFICULTY: DifficultyId = 'normal';

/**
 * Таблица сложности по её идентификатору.
 *
 * Неизвестный идентификатор даёт обычную сложность: числа партии не ломаются.
 *
 * @param id идентификатор сложности
 */
export function difficultyDef(id: DifficultyId): DifficultyDef {
  return DIFFICULTY[id] ?? DIFFICULTY[DEFAULT_DIFFICULTY];
}

/**
 * Следующая сложность по кругу: лёгкая → обычная → сложная → лёгкая.
 *
 * @param id текущая сложность
 */
export function nextDifficulty(id: DifficultyId): DifficultyId {
  const index = DIFFICULTY_ORDER.indexOf(id);
  const next = DIFFICULTY_ORDER[(index + 1) % DIFFICULTY_ORDER.length];
  return next ?? DEFAULT_DIFFICULTY;
}

/** Название сложности для интерфейса. */
export function difficultyName(id: DifficultyId): string {
  return difficultyDef(id).name;
}
