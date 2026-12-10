/** Волны, комнаты и состав врагов. Раздел дизайна 6.5. */
import type { EnemyKind } from './enemies';
import type { RoomId } from './rooms';

export interface WavesDef {
  /** Сколько всего волн. */
  readonly total: number;
  /** Какие волны проходят в какой комнате. */
  readonly rooms: readonly { readonly id: RoomId; readonly from: number; readonly to: number }[];
  /** Сколько врагов в волне. */
  enemyCount(n: number): number;
  /** Интервал между появлениями врагов, с. */
  spawnInterval(n: number): number;
  /** Множитель скорости врагов в волне. */
  speedMultiplier(n: number): number;
  /** Доли обычной мыши, таракана и ядовитых, в процентах. */
  readonly mix: Record<RoomId, { mouse: number; cockroach: number; poison: number }>;
  /** С какой волны появляются ядовитые. */
  readonly poisonFromWave: number;
  /** С какой волны появляются враги с баффами. */
  readonly buffFromWave: number;
  /** Доля врагов с баффами. */
  readonly buffShare: number;
  /** Босс. */
  readonly boss: { readonly wave: number; readonly afterShare: number; readonly kind: EnemyKind };
  /** Число полезных вещей и общий размер базовой раскладки. */
  readonly itemsPerWave: { readonly slots: number; readonly rewards: number };
  /** Сколько длится объявление волны перед её началом, с. */
  readonly introTime: number;
  /** Какой обычный враг заменяется врагом с баффом. */
  readonly buffReplaces: Readonly<Record<EnemyKind, EnemyKind>>;
}

const TOTAL_WAVES = 15;

/** Интервал появления падает с 2,4 с на первой волне до 0,8 с на пятнадцатой. */
const FIRST_SPAWN_INTERVAL = 2.4;
const LAST_SPAWN_INTERVAL = 0.8;

/**
 * Номер волны приводится к допустимому: волны считаются с единицы, их
 * `WAVES.total` штук. Любое число — дробное, отрицательное, NaN и
 * Infinity — даёт номер волны, при котором числа игры не ломаются.
 */
function clampWave(n: number): number {
  if (!Number.isFinite(n)) return 1;
  const rounded = Math.round(n);
  return Math.min(Math.max(rounded, 1), WAVES.total);
}

export const WAVES: WavesDef = {
  total: TOTAL_WAVES,
  rooms: [
    { id: 'kitchen', from: 1, to: 5 },
    { id: 'pantry', from: 6, to: 10 },
    { id: 'attic', from: 11, to: 15 },
  ],
  enemyCount: (n) => 6 + 3 * clampWave(n),
  spawnInterval: (n) =>
    FIRST_SPAWN_INTERVAL +
    (LAST_SPAWN_INTERVAL - FIRST_SPAWN_INTERVAL) * (clampWave(n) - 1) / (TOTAL_WAVES - 1),
  speedMultiplier: (n) => 1 + 0.05 * (clampWave(n) - 1),
  mix: {
    kitchen: { mouse: 70, cockroach: 20, poison: 10 },
    pantry: { mouse: 45, cockroach: 30, poison: 25 },
    attic: { mouse: 35, cockroach: 35, poison: 30 },
  },
  poisonFromWave: 3,
  buffFromWave: 2,
  buffShare: 0.08,
  boss: { wave: 15, afterShare: 0.6, kind: 'rat' },
  // Дизайн 6.4: пять вещей, три полезные на обычной сложности.
  itemsPerWave: { slots: 5, rewards: 3 },
  // Дизайн 6.8: перед волной идёт «Волна N» — 1,5 с.
  introTime: 1.5,
  // Дизайн 6.5: враги с баффами заменяют обычных.
  buffReplaces: {
    mouse: 'boostMouse',
    cockroach: 'fullCockroach',
    poisonMouse: 'poisonMouse',
    poisonCockroach: 'poisonCockroach',
    boostMouse: 'boostMouse',
    fullCockroach: 'fullCockroach',
    goldMouse: 'goldMouse',
    rat: 'rat',
  },
};
