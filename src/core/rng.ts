/**
 * Генератор случайных чисел с зерном. Раздел дизайна 9: партия должна
 * повторяться, иначе её не расследовать, поэтому в ядре нет `Math.random`.
 *
 * Алгоритм — mulberry32: одно 32-битное число состояния, от него считается
 * следующее. Зерно задаётся один раз, состояние можно сохранить и вернуть.
 */

/** Состояние генератора: одно 32-битное число. */
export type RngState = number;

/** Генератор случайных чисел. */
export interface Rng {
  /** Следующее число в диапазоне [0, 1). */
  next(): number;
  /** Число в диапазоне [min, max). */
  range(min: number, max: number): number;
  /** Целое число в диапазоне [min, max] включительно. */
  int(min: number, max: number): number;
  /** Случайный элемент массива. */
  pick<T>(items: readonly T[]): T;
  /** Вероятность p: true с вероятностью p. */
  chance(p: number): boolean;
  /** Текущее состояние генератора — его можно сохранить. */
  state(): RngState;
  /** Восстановить состояние генератора. */
  setState(next: RngState): void;
}

/** Создаёт генератор по зерну. Одинаковое зерно — одинаковая последовательность. */
export function createRng(seed: number): Rng {
  let s = toUint32(seed);

  const next = (): number => {
    s = (s + 0x6d2b79f5) | 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    range(min: number, max: number): number {
      return min + next() * (max - min);
    },
    int(min: number, max: number): number {
      if (max < min) return min;
      return min + Math.floor(next() * (max - min + 1));
    },
    pick<T>(items: readonly T[]): T {
      return items[this.int(0, items.length - 1)];
    },
    chance(p: number): boolean {
      if (p <= 0) return false;
      if (p >= 1) return true;
      return next() < p;
    },
    state: () => s,
    setState(next: RngState): void {
      s = toUint32(next);
    },
  };
}

/** Приводит число к беззнаковому 32-битному виду. */
function toUint32(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.floor(value) >>> 0;
}
