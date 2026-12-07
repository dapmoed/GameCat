/**
 * Генератор случайных чисел: партия должна повторяться по зерну.
 */
import { describe, it, expect } from 'vitest';
import { createRng } from '../../src/core/rng';

describe('генератор с зерном', () => {
  it('одно зерно — одна и та же последовательность', () => {
    const a = createRng(42);
    const b = createRng(42);
    const first = Array.from({ length: 20 }, () => a.next());
    const second = Array.from({ length: 20 }, () => b.next());
    expect(first).toEqual(second);
  });

  it('разные зёрна дают разные последовательности', () => {
    const a = createRng(1);
    const b = createRng(2);
    const first = Array.from({ length: 20 }, () => a.next());
    const second = Array.from({ length: 20 }, () => b.next());
    expect(first).not.toEqual(second);
  });

  it('числа лежат в [0, 1)', () => {
    const rng = createRng(7);
    for (let i = 0; i < 500; i++) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('целые числа лежат в заданном диапазоне включительно', () => {
    const rng = createRng(11);
    for (let i = 0; i < 500; i++) {
      const value = rng.int(1, 6);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
    }
  });

  it('числа из диапазона лежат в нём', () => {
    const rng = createRng(3);
    for (let i = 0; i < 200; i++) {
      const value = rng.range(-5, 5);
      expect(value).toBeGreaterThanOrEqual(-5);
      expect(value).toBeLessThan(5);
    }
  });

  it('pick берёт элемент массива', () => {
    const rng = createRng(5);
    const items = ['а', 'б', 'в'];
    for (let i = 0; i < 50; i++) {
      expect(items).toContain(rng.pick(items));
    }
  });

  it('chance: p = 0 — никогда, p = 1 — всегда', () => {
    const rng = createRng(9);
    for (let i = 0; i < 100; i++) {
      expect(rng.chance(0)).toBe(false);
      expect(rng.chance(1)).toBe(true);
    }
  });

  it('chance(0.5) срабатывает примерно в половине случаев', () => {
    const rng = createRng(13);
    let hits = 0;
    for (let i = 0; i < 2000; i++) {
      if (rng.chance(0.5)) hits++;
    }
    expect(hits).toBeGreaterThan(800);
    expect(hits).toBeLessThan(1200);
  });

  it('состояние можно сохранить и вернуть', () => {
    const rng = createRng(21);
    for (let i = 0; i < 5; i++) rng.next();
    const saved = rng.state();
    const expected = rng.next();
    rng.setState(saved);
    expect(rng.next()).toBe(expected);
  });
});
