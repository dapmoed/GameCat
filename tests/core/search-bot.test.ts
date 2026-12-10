import { expect, it } from 'vitest';
import { runGame } from '../../src/core/run';

it('пассивная стратегия не собирает вещи и не побеждает', () => {
  const result = runGame(1, 120, 'passive');
  expect(result.itemsUsed).toBe(0);
  expect(result.outcome).not.toBe('won');
});

it('осторожная стратегия ищет вещи независимо от сытости', () => {
  const result = runGame(1, 300, 'careful', 'easy');
  expect(result.itemsUsed).toBeGreaterThan(15);
});

it('отчёт сохраняет находки по комнатам и длительность', () => {
  const result = runGame(1, 300, 'careful', 'easy');
  expect(Object.values(result.itemsByRoom).reduce((a, b) => a + b, 0)).toBe(result.itemsUsed);
  expect(result.seconds).toBeGreaterThan(0);
});
