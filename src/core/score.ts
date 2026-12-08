/**
 * Очки партии: считаются из состояния, а не из событий экрана. Бэклог B2.
 *
 * Итог детерминирован: одна и та же партия с одним зерном всегда даёт один и
 * тот же результат. Итог равен сумме составляющих — разбивка на экране
 * показывает ровно то, из чего сложился счёт.
 *
 * Составляющие:
 *   - враги: убранные враги с весом по виду (`SCORE.enemy`), умноженным на
 *     долю за скорость уборки;
 *   - предметы: собранные предметы (`SCORE.item`);
 *   - волны: пройденные волны (`SCORE.wave`);
 *   - бонусы: оставшееся здоровье и сытость в конце партии;
 *   - штраф: за смерть от яда.
 */
import type { EnemyState, GameState } from './state';
import { ENEMY_TIER, SCORE } from '../config/score';

/** Разбивка очков по составляющим. */
export interface ScoreBreakdown {
  /** Очки за врагов. */
  enemies: number;
  /** Очки за предметы. */
  items: number;
  /** Очки за волны. */
  waves: number;
  /** Бонусы за состояние кота. */
  bonus: number;
  /** Штраф за смерть от яда: отрицательное число. */
  penalty: number;
  /** Итог: сумма составляющих. */
  total: number;
}

/**
 * Считает очки партии по её состоянию.
 *
 * @param state партия
 */
export function scoreBreakdown(state: GameState): ScoreBreakdown {
  const stats = state.stats;

  // Очки за врагов уже посчитаны при их уборке: там известно, как быстро
  // игрок их убрал.
  const enemies = stats.enemyScore;

  const items = stats.itemsUsed * SCORE.item;
  const waves = stats.wavesCleared * SCORE.wave;

  // Бонус за состояние кота: столько очков, сколько у него осталось здоровья
  // и сытости. Кот, погибший от голода, здоровья не имеет — бонус за него 0.
  const bonus =
    Math.max(0, Math.round(state.cat.health)) * SCORE.health +
    Math.max(0, Math.round(state.cat.hunger)) * SCORE.hunger;

  // Штраф за яд вычитается из итога: смерть от отравления стоит очков.
  const penalty = stats.deathCause === 'яд' ? -SCORE.poisonPenalty : 0;

  return {
    enemies,
    items,
    waves,
    bonus,
    penalty,
    total: enemies + items + waves + bonus + penalty,
  };
}

/**
 * Счёт, набранный к текущему моменту партии.
 *
 * Это то, что показывается в бою. Бонусы за здоровье и сытость в него не
 * входят: они считаются в конце партии, а в бою счёт должен только расти.
 * Штраф за яд тоже ждёт конца партии — пока кот жив, его нет.
 *
 * @param state партия
 */
export function liveScore(state: GameState): number {
  const breakdown = scoreBreakdown(state);
  return breakdown.enemies + breakdown.items + breakdown.waves;
}

/**
 * Доля веса врага по времени его жизни.
 *
 * Враг, убранный быстро, стоит полного веса; враг, проживший на поле долго, —
 * почти ничего: вес убывает линейно и доходит до нуля.
 *
 * @param age сколько секунд враг пробыл на поле, с
 */
export function speedFactor(age: number): number {
  const { fast, slow } = SCORE.speed;
  if (!Number.isFinite(age) || age <= fast) return 1;
  if (age >= slow) return 0;
  return 1 - (age - fast) / (slow - fast);
}

/**
 * Очки за убранного врага.
 *
 * Вес врага по виду, умноженный на долю за скорость уборки. Считается в тот
 * момент, когда враг убран: только там известно, сколько он пробыл на поле.
 *
 * @param state партия
 * @param enemy убранный враг
 */
export function enemyScore(state: GameState, enemy: EnemyState): number {
  const weight = SCORE.enemy[ENEMY_TIER[enemy.kind]];
  // Враг, у которого нет времени появления, считается только что появившимся:
  // так счёт не ломается на врагах, поставленных мимо ядра.
  const appearedAt = enemy.appearedAt ?? state.time;
  const age = Math.max(0, state.time - appearedAt);
  return Math.round(weight * speedFactor(age));
}
