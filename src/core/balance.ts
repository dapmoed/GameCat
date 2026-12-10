/**
 * Баланс: прогон стратегий и отчёт. Раздел дизайна 9.
 *
 * Отчёт нужен, чтобы проверить числа игры: долю побед по стратегиям, на какой
 * волне кот взрослеет и от чего погибает.
 */
import type { RoomId } from '../config/rooms';
import type { CatAge } from '../config/cat';
import type { BotStrategy } from './bot';
import type { DifficultyId } from '../config/difficulty';
import { DEFAULT_DIFFICULTY, difficultyName } from '../config/difficulty';
import { runMany } from './run';
import type { RunSummary } from './run';

/** Отчёт по одной стратегии. */
export interface BalanceReport {
  /** Стратегия. */
  strategy: BotStrategy;
  /** Сложность партии. */
  difficulty: DifficultyId;
  /** Сколько партий сыграно. */
  games: number;
  /** Доля побед, 0..1. */
  winRate: number;
  /** Средняя волна партии. */
  averageWave: number;
  /** Средняя волна гибели. */
  averageDeathWave: number;
  /** Причины гибели и их число. */
  causes: Record<string, number>;
  /** На какой волне кот становился подростком, взрослым и пожилым. */
  ageWaves: Partial<Record<CatAge, number>>;
  /** Сколько раз брали каждое улучшение. */
  upgrades: Record<string, number>;
  /** Средний счёт за партию. */
  averageScore: number;
  /** Среднее число подобранных вещей. */
  averageItemsUsed: number;
  wins: number;
  losses: number;
  timeouts: number;
  averageSeconds: number;
  averageItemsByRoom: Record<RoomId, number>;
}

/** Все стратегии, которые прогоняются. */
export const STRATEGIES: readonly BotStrategy[] = ['passive', 'careful', 'human'];

/** Названия стратегий по-русски. */
const STRATEGY_NAMES: Record<BotStrategy, string> = {
  passive: 'пассивная',
  careful: 'осторожная',
  human: 'человекоподобная',
};

/** Отчёт по одной стратегии. */
export function balanceReport(
  seeds: number[],
  maxSeconds: number,
  strategy: BotStrategy,
  difficulty: DifficultyId = DEFAULT_DIFFICULTY,
): BalanceReport {
  const summary: RunSummary = runMany(seeds, maxSeconds, strategy, difficulty);
  return {
    strategy,
    difficulty,
    games: summary.games,
    winRate: summary.winRate,
    averageWave: summary.averageWave,
    averageDeathWave: summary.averageDeathWave,
    causes: summary.causes,
    ageWaves: summary.ageWaves,
    upgrades: summary.upgrades,
    averageScore: summary.averageScore,
    averageItemsUsed: summary.averageItemsUsed,
    wins: summary.wins, losses: summary.losses, timeouts: summary.timeouts,
    averageSeconds: summary.averageSeconds, averageItemsByRoom: summary.averageItemsByRoom,
  };
}

/** Отчёт по всем стратегиям на одной сложности. */
export function balanceReports(
  seeds: number[],
  maxSeconds: number,
  strategies: readonly BotStrategy[] = STRATEGIES,
  difficulty: DifficultyId = DEFAULT_DIFFICULTY,
): BalanceReport[] {
  return strategies.map((strategy) => balanceReport(seeds, maxSeconds, strategy, difficulty));
}

/**
 * Текстовый отчёт: доли побед, средние волны и причины гибели.
 *
 * Сложность печатается отдельным столбцом: по нему видно, что лёгкая партия
 * выигрывается чаще обычной, а сложная — реже.
 */
export function balanceText(reports: BalanceReport[]): string {
  const lines: string[] = [];
  lines.push(`Игр на стратегию: ${reports[0]?.games ?? 0}`);
  lines.push('');
  lines.push(
    'сложность        стратегия          доля побед  средняя волна  волна гибели  средний счёт  собрано  возраст (волны)',
  );
  for (const report of reports) {
    const ages = ['teen', 'adult', 'senior']
      .map((age) => {
        const wave = report.ageWaves[age as CatAge];
        return wave === undefined ? '—' : wave.toFixed(1);
      })
      .join(' / ');
    lines.push(
      `${difficultyName(report.difficulty).padEnd(18)} ${STRATEGY_NAMES[report.strategy].padEnd(18)} ` +
        `${(report.winRate * 100).toFixed(0).padStart(6)} %` +
        `  ${report.averageWave.toFixed(1).padStart(12)}` +
        `  ${report.averageDeathWave.toFixed(1).padStart(12)}` +
        `  ${report.averageScore.toFixed(0).padStart(12)}` +
        `  ${report.averageItemsUsed.toFixed(1).padStart(7)}` +
        `  ${ages}`,
    );
  }

  lines.push('');
  lines.push('победы / поражения / таймауты · средние секунды · находки кухня / кладовая / чердак:');
  for (const r of reports) lines.push(`${difficultyName(r.difficulty)}, ${STRATEGY_NAMES[r.strategy]}: ${r.wins}/${r.losses}/${r.timeouts} · ${r.averageSeconds.toFixed(1)} с · ${r.averageItemsByRoom.kitchen.toFixed(1)}/${r.averageItemsByRoom.pantry.toFixed(1)}/${r.averageItemsByRoom.attic.toFixed(1)}`);
  lines.push('');
  lines.push('причины гибели:');
  for (const report of reports) {
    const causes = Object.entries(report.causes)
      .sort((a, b) => b[1] - a[1])
      .map(([cause, count]) => `${cause} — ${count}`)
      .join(', ');
    lines.push(
      `${difficultyName(report.difficulty)}, ${STRATEGY_NAMES[report.strategy]}: ${causes || '—'}`,
    );
  }
  return lines.join('\n');
}
