/**
 * Точка входа скрипта баланса: `npm run balance -- --seeds 50`.
 */
import { balanceReports, balanceText } from './balance';

/** Разбирает аргументы командной строки. */
export function parseArgs(argv: string[]): { seeds: number; seconds: number } {
  let seeds = 500;
  let seconds = 900;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--seeds' && argv[i + 1]) {
      seeds = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--seconds' && argv[i + 1]) {
      seconds = Number(argv[i + 1]);
      i += 1;
    }
  }
  return { seeds: Math.max(1, Math.floor(seeds)), seconds: Math.max(10, Math.floor(seconds)) };
}

/** Печатает отчёт по балансу. */
export function main(argv: string[]): void {
  const { seeds, seconds } = parseArgs(argv);
  const seedList = Array.from({ length: seeds }, (_, index) => index + 1);
  const reports = balanceReports(seedList, seconds);
  console.log(balanceText(reports));
}
