/**
 * Точка входа скрипта баланса: `npm run balance -- --seeds 50`.
 *
 * По умолчанию прогоняются все три сложности: видно, что лёгкая партия
 * выигрывается чаще обычной, а сложная — реже. Одну сложность можно выбрать
 * флагом `--difficulty easy`.
 */
import type { DifficultyId } from '../config/difficulty';
import { DIFFICULTY_ORDER } from '../config/difficulty';
import { balanceReports, balanceText } from './balance';
import type { BalanceReport } from './balance';

/** Разбирает аргументы командной строки. */
export function parseArgs(argv: string[]): {
  seeds: number;
  seconds: number;
  difficulty: DifficultyId | null;
} {
  let seeds = 500;
  let seconds = 900;
  let difficulty: DifficultyId | null = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--seeds' && argv[i + 1]) {
      seeds = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--seconds' && argv[i + 1]) {
      seconds = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--difficulty' && argv[i + 1]) {
      const value = argv[i + 1];
      if (DIFFICULTY_ORDER.includes(value as DifficultyId)) {
        difficulty = value as DifficultyId;
      }
      i += 1;
    }
  }
  return {
    seeds: Math.max(1, Math.floor(seeds)),
    seconds: Math.max(10, Math.floor(seconds)),
    difficulty,
  };
}

/** Печатает отчёт по балансу. */
export function main(argv: string[]): void {
  const { seeds, seconds, difficulty } = parseArgs(argv);
  const seedList = Array.from({ length: seeds }, (_, index) => index + 1);
  const difficulties = difficulty ? [difficulty] : DIFFICULTY_ORDER;
  const reports: BalanceReport[] = difficulties.flatMap((level) =>
    balanceReports(seedList, seconds, undefined, level),
  );
  console.log(balanceText(reports));
}
