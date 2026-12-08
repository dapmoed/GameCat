/** Типы врагов и их поведение. Раздел дизайна 6.3. */
export type EnemyKind =
  | 'mouse'
  | 'cockroach'
  | 'poisonMouse'
  | 'poisonCockroach'
  | 'boostMouse'
  | 'fullCockroach'
  | 'goldMouse'
  | 'rat';

/** Баффы: «Разгон», «Сытость», «Опыт ×2». */
export type BuffKind = 'haste' | 'full' | 'doubleXp';

export interface EnemyDef {
  /** Название для интерфейса. */
  name: string;
  /** Чем враг грозит и что даёт: показывается в справке перед его появлением. */
  threat: string;
  /** Скорость движения, px/с. */
  speed: number;
  /** Радиус врага, px: половина ширины спрайта. */
  radius: number;
  /**
   * Полуразмер силуэта врага, px: крайняя точка картинки вместе с контуром.
   *
   * Хвост мыши длинный, поэтому у мышей силуэт шире, чем игровой радиус.
   * По этой величине ядро решает, когда враг перестал быть накрыт кромкой
   * мебели, и насколько далеко от её края он бежит вдоль мебели.
   */
  spriteHalf: number;
  /** Сколько попаданий нужно, чтобы съесть. */
  hits: number;
  /** Укус у кота: урон и период, с. */
  bite: { damage: number; every: number } | null;
  /** Воровство сытости у кота: сколько и период, с. */
  steal: { hunger: number; every: number } | null;
  /** Что даёт съеденный враг. */
  eat: { hunger: number; xp: number };
  /** Отравление при съедании: урон сразу и сколько секунд голод падает вдвое быстрее. */
  poison: { damage: number; duration: number } | null;
  /** Бафф при съедании: вид, длительность и множитель эффекта. */
  buff: { kind: BuffKind; duration: number; strength: number } | null;
}

export const ENEMY_KINDS: readonly EnemyKind[] = [
  'mouse',
  'cockroach',
  'poisonMouse',
  'poisonCockroach',
  'boostMouse',
  'fullCockroach',
  'goldMouse',
  'rat',
];

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  mouse: {
    name: 'Мышь',
    threat: 'Обычная мышь. Кусает кота на 5 и даёт 14 сытости.',
    speed: 45,
    radius: 10,
    spriteHalf: 28,
    hits: 1,
    bite: { damage: 5, every: 1 },
    steal: null,
    eat: { hunger: 14, xp: 10 },
    poison: null,
    buff: null,
  },
  cockroach: {
    name: 'Таракан',
    threat: 'Быстрый таракан. Кусает часто, но слабо: на 3.',
    speed: 70,
    radius: 12,
    spriteHalf: 32,
    hits: 1,
    bite: { damage: 3, every: 0.7 },
    steal: null,
    eat: { hunger: 8, xp: 8 },
    poison: null,
    buff: null,
  },
  poisonMouse: {
    name: 'Ядовитая мышь',
    threat: 'Воркует сытость и травит кота: 15 урона и вдвое быстрее голод.',
    speed: 36,
    radius: 11,
    spriteHalf: 30,
    hits: 1,
    bite: null,
    steal: { hunger: 8, every: 1.5 },
    eat: { hunger: 0, xp: 4 },
    poison: { damage: 15, duration: 6 },
    buff: null,
  },
  poisonCockroach: {
    name: 'Ядовитый таракан',
    threat: 'Воркует сытость и травит кота: 15 урона и вдвое быстрее голод.',
    speed: 58,
    radius: 13,
    spriteHalf: 32,
    hits: 1,
    bite: null,
    steal: { hunger: 6, every: 1 },
    eat: { hunger: 0, xp: 4 },
    poison: { damage: 15, duration: 6 },
    buff: null,
  },
  boostMouse: {
    name: 'Мышь-разгон',
    threat: 'Даёт разгон: кот на 10 с бросается на 50 % быстрее.',
    speed: 55,
    radius: 11,
    spriteHalf: 30,
    hits: 1,
    bite: { damage: 4, every: 1 },
    steal: null,
    eat: { hunger: 6, xp: 15 },
    poison: null,
    buff: { kind: 'haste', duration: 10, strength: 1.5 },
  },
  fullCockroach: {
    name: 'Таракан-сытость',
    threat: 'Даёт сытость: кот на 10 с не голодает вовсе.',
    speed: 50,
    radius: 13,
    spriteHalf: 32,
    hits: 1,
    bite: { damage: 3, every: 1 },
    steal: null,
    eat: { hunger: 6, xp: 15 },
    poison: null,
    buff: { kind: 'full', duration: 10, strength: 1 },
  },
  goldMouse: {
    name: 'Золотая мышь',
    threat: 'Пробегает комнату насквозь и убегает. Даёт опыт ×2 на 10 с.',
    speed: 75,
    radius: 11,
    spriteHalf: 32,
    hits: 1,
    bite: null,
    steal: null,
    eat: { hunger: 4, xp: 30 },
    poison: null,
    // Дизайн 6.3: бафф «Опыт ×2» — опыт удваивается.
    buff: { kind: 'doubleXp', duration: 10, strength: 2 },
  },
  rat: {
    name: 'Крыса',
    threat: 'Крыса-босс. Пять попаданий, кусает на 12. Съесть — 50 сытости.',
    speed: 28,
    radius: 24,
    spriteHalf: 54,
    hits: 5,
    bite: { damage: 12, every: 1.2 },
    steal: null,
    eat: { hunger: 50, xp: 0 },
    poison: null,
    buff: null,
  },
};
