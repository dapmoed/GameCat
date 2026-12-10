/**
 * Прогон партий ботом. Раздел дизайна 9.
 */
import { describe, it, expect } from 'vitest';
import { runGame, runMany } from '../../src/core/run';

describe('прогон партий', () => {
  it('одно и то же зерно даёт один и тот же результат', () => {
    const first = runGame(123, 300, 'careful');
    const second = runGame(123, 300, 'careful');
    expect(first).toEqual(second);
  });

  it('партия доходит до конца и возвращает состояние', () => {
    const result = runGame(7, 600, 'careful');
    expect(['won', 'lost', 'timeout']).toContain(result.outcome);
    expect(result.wave).toBeGreaterThanOrEqual(1);
    expect(result.seconds).toBeGreaterThan(0);
    expect(result.kills).toBeGreaterThan(0);
  });

  it('осторожный бот доходит до старших волн', () => {
    const result = runGame(5, 900, 'careful');
    expect(result.wave).toBeGreaterThanOrEqual(5);
  });

  it('пассивный бот погибает раньше осторожного', () => {
    const passive = runGame(11, 900, 'passive');
    const careful = runGame(11, 900, 'careful');
    expect(passive.wave).toBeLessThanOrEqual(careful.wave);
  });

  it('серия партий даёт доли побед в [0, 1]', () => {
    const summary = runMany([1, 2, 3, 4, 5], 300, 'careful');
    expect(summary.games).toBe(5);
    expect(summary.winRate).toBeGreaterThanOrEqual(0);
    expect(summary.winRate).toBeLessThanOrEqual(1);
    expect(summary.wins + summary.losses + summary.timeouts).toBe(5);
  });

  it('серия партий считает причины гибели', () => {
    const summary = runMany([1, 2, 3, 4, 5, 6], 300, 'passive');
    const causes = Object.keys(summary.causes);
    expect(Object.values(summary.causes).reduce((a, b) => a + b, 0)).toBe(summary.losses);
    for (const cause of causes) expect(summary.causes[cause]).toBeGreaterThan(0);
  });

  it('партия укладывается в отведённое время', () => {
    const result = runGame(3, 60, 'human');
    expect(result.seconds).toBeLessThanOrEqual(61);
  });

  it('бот берёт улучшения и меняет волну', () => {
    const result = runGame(9, 900, 'careful');
    expect(Object.keys(result.upgrades).length).toBeGreaterThan(0);
  });

  it('партия считает очки', () => {
    const result = runGame(9, 900, 'careful');
    expect(result.score).toBeGreaterThan(0);
  });

  it('серия партий считает средний счёт', () => {
    const summary = runMany([1, 2, 3, 4, 5], 300, 'careful');
    expect(summary.averageScore).toBeGreaterThan(0);
  });
});
