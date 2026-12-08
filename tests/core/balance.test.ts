/**
 * Баланс: проверка чисел игры прогоном бота.
 */
import { describe, it, expect } from 'vitest';
import { balanceReport, balanceReports, balanceText } from '../../src/core/balance';

describe('отчёт по балансу', () => {
  it('отчёт содержит долю побед и средние волны', () => {
    const report = balanceReport([1, 2, 3], 120, 'careful');
    expect(report.games).toBe(3);
    expect(report.winRate).toBeGreaterThanOrEqual(0);
    expect(report.winRate).toBeLessThanOrEqual(1);
    expect(report.averageWave).toBeGreaterThan(0);
  });

  it('отчёт содержит средний счёт', () => {
    const report = balanceReport([1, 2, 3], 300, 'careful');
    expect(report.averageScore).toBeGreaterThan(0);
  });

  it('текст отчёта показывает средний счёт', () => {
    const text = balanceText(balanceReports([1, 2], 60));
    expect(text).toContain('средний счёт');
  });

  it('отчёт по всем стратегиям', () => {
    const reports = balanceReports([1, 2], 60);
    expect(reports).toHaveLength(3);
    expect(reports.map((report) => report.strategy)).toEqual(['passive', 'careful', 'human']);
  });

  it('текст отчёта читается', () => {
    const text = balanceText(balanceReports([1, 2], 60));
    expect(text).toContain('пассивная');
    expect(text).toContain('осторожная');
    expect(text).toContain('причины гибели');
  });

  it('одно зерно даёт один и тот же отчёт', () => {
    expect(balanceReport([5], 120, 'human')).toEqual(balanceReport([5], 120, 'human'));
  });
});
