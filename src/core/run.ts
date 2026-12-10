/**
 * Прогон партий ботом. Раздел дизайна 9.
 *
 * Прогон нужен, чтобы проверить баланс: доля побед по стратегиям, на какой
 * волне и от чего кот погибает. Партия воспроизводима по зерну: тот же зерно
 * даёт тот же результат.
 */
import type { GameState } from './state';
import type { CatAge } from '../config/cat';
import type { RoomId } from '../config/rooms';
import type { DifficultyId } from '../config/difficulty';
import { DEFAULT_DIFFICULTY } from '../config/difficulty';
import { createGameState, gameRng } from './state';
import { advance } from './step';
import { startWave } from './waves';
import { chooseRoomUpgrade } from './rooms';
import { requestTarget } from './lunge';
import { applyItem } from './items';
import { useBall, useLaser, useYell } from './abilities';
import { scoreBreakdown } from './score';
import { botActions } from './bot';
import { targetAt } from './interaction';
import type { BotAction, BotStrategy } from './bot';

/** Исход одной партии. */
export type RunOutcome = 'won' | 'lost' | 'timeout';

/** Что случилось с котом в партии. */
export interface RunResult {
  /** Исход партии. */
  outcome: RunOutcome;
  /** На какой волне партия кончилась. */
  wave: number;
  /** Возраст кота. */
  age: CatAge;
  /** Остаток здоровья. */
  health: number;
  /** Остаток сытости. */
  hunger: number;
  /** Сколько врагов съедено. */
  kills: number;
  /** Сколько предметов взято. */
  itemsUsed: number;
  itemsByRoom: Record<RoomId, number>;
  /** Уровни улучшений. */
  upgrades: Record<string, number>;
  /** На какой волне кот стал подростком, взрослым и пожилым. */
  ageWaves: Partial<Record<CatAge, number>>;
  /** От чего кот погиб: голод, яд или укусы. */
  cause: string;
  /** Сколько секунд длилась партия. */
  seconds: number;
  /** Сколько очков набрано в партии. */
  score: number;
}

/** Итог по серии партий. */
export interface RunSummary {
  /** Сколько партий сыграно. */
  games: number;
  /** Сколько побед. */
  wins: number;
  /** Сколько поражений. */
  losses: number;
  /** Сколько партий не кончились за отведённое время. */
  timeouts: number;
  /** Доля побед, 0..1. */
  winRate: number;
  /** Средняя волна, на которой кот погиб. */
  averageDeathWave: number;
  /** Средняя волна партии. */
  averageWave: number;
  /** Сколько раз кот погиб от каждой причины. */
  causes: Record<string, number>;
  /** На какой волне в среднем кот становился подростком, взрослым и пожилым. */
  ageWaves: Partial<Record<CatAge, number>>;
  /** Суммарные уровни улучшений. */
  upgrades: Record<string, number>;
  /** Средний счёт за партию. */
  averageScore: number;
  /** Среднее число подобранных вещей. */
  averageItemsUsed: number;
  averageSeconds: number;
  averageItemsByRoom: Record<RoomId, number>;
}

/** Шаг симуляции, с. */
const STEP = 1 / 60;

/** Как часто бот думает, с: осторожный и пассивный думают чаще. */
const THINK_INTERVAL = 0.2;

/** С какой вероятностью человекоподобный бот промахивается, дизайн 9. */
const MISS_CHANCE = 0.1;

/**
 * Партия, сыгранная ботом.
 * `maxSeconds` — предел партии: если он reached, исход «timeout».
 */
export function runGame(
  seed: number,
  maxSeconds: number,
  strategy: BotStrategy = 'careful',
  difficulty: DifficultyId = DEFAULT_DIFFICULTY,
): RunResult {
  const state = createGameState(seed, difficulty);
  startWave(state, 1);

  const rng = gameRng(state);
  const maxSteps = Math.floor(maxSeconds / STEP);
  let nextThink = 0;
  const checkedDecor = new Set<number>();
  const ageWaves: Partial<Record<CatAge, number>> = {};
  let age = state.cat.age;

  for (let i = 0; i < maxSteps; i++) {
    if (state.phase === 'won' || state.phase === 'lost') break;

    if (state.phase === 'upgrade' || state.time >= nextThink) {
      nextThink = state.time + thinkInterval(strategy, rng);
      const actions = botActions(state, strategy, undefined, checkedDecor);
      for (const action of actions) {
        // Человекоподобный бот иногда промахивается.
        const miss =
          strategy === 'human' && (action.type === 'target' || action.type === 'item') && !rng.chance(1 - MISS_CHANCE);
        if (action.type === 'upgrade' || !miss) applyBotAction(state, action, checkedDecor);
      }
    }

    advance(state, STEP);

    // Кот повзрослел: запоминаем волну.
    if (state.cat.age !== age) {
      age = state.cat.age;
      ageWaves[age] = state.wave.number;
    }
  }

  return {
    outcome: state.phase === 'won' ? 'won' : state.phase === 'lost' ? 'lost' : 'timeout',
    wave: state.wave.number,
    age: state.cat.age,
    health: Math.round(state.cat.health),
    hunger: Math.round(state.cat.hunger),
    kills: state.stats.kills,
    itemsUsed: state.stats.itemsUsed,
    itemsByRoom: { ...state.itemsByRoom },
    upgrades: { ...state.upgrades },
    ageWaves,
    // Причина гибели пишется в партию ядром: отчёт и штраф за яд считают
    // одно и то же.
    cause: state.stats.deathCause ?? '—',
    seconds: Math.round(state.time * 10) / 10,
    score: scoreBreakdown(state).total,
  };
}

/** Серия партий по разным зёрнам. */
export function runMany(
  seeds: number[],
  maxSeconds: number,
  strategy: BotStrategy = 'careful',
  difficulty: DifficultyId = DEFAULT_DIFFICULTY,
): RunSummary {
  const results = seeds.map((seed) => runGame(seed, maxSeconds, strategy, difficulty));

  const wins = results.filter((result) => result.outcome === 'won').length;
  const losses = results.filter((result) => result.outcome === 'lost').length;
  const timeouts = results.filter((result) => result.outcome === 'timeout').length;

  const deaths = results.filter((result) => result.outcome === 'lost');
  const causes: Record<string, number> = {};
  for (const result of deaths) {
    causes[result.cause] = (causes[result.cause] ?? 0) + 1;
  }

  const upgrades: Record<string, number> = {};
  for (const result of results) {
    for (const [id, level] of Object.entries(result.upgrades)) {
      upgrades[id] = (upgrades[id] ?? 0) + level;
    }
  }

  const average = (values: number[]): number =>
    values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;

  // На какой волне кот взрослел: среднее по партиям.
  const ageWaves: Partial<Record<CatAge, number>> = {};
  for (const age of ['teen', 'adult', 'senior'] as CatAge[]) {
    const waves = results
      .map((result) => result.ageWaves[age])
      .filter((wave): wave is number => wave !== undefined);
    if (waves.length > 0) ageWaves[age] = average(waves);
  }

  return {
    games: results.length,
    wins,
    losses,
    timeouts,
    winRate: results.length === 0 ? 0 : wins / results.length,
    averageDeathWave: average(deaths.map((result) => result.wave)),
    averageWave: average(results.map((result) => result.wave)),
    causes,
    ageWaves,
    upgrades,
    averageScore: average(results.map((result) => result.score)),
    averageItemsUsed: average(results.map((result) => result.itemsUsed)),
    averageSeconds: average(results.map((result) => result.seconds)),
    averageItemsByRoom: { kitchen: average(results.map((r) => r.itemsByRoom.kitchen)), pantry: average(results.map((r) => r.itemsByRoom.pantry)), attic: average(results.map((r) => r.itemsByRoom.attic)) },
  };
}

/** Применяет решение бота к партии. */
function applyBotAction(state: GameState, action: BotAction, checkedDecor: Set<number>): void {
  void checkedDecor;
  switch (action.type) {
    case 'target':
      requestTarget(state, action.enemyId);
      return;
    case 'item':
      {
        const item = state.items.find((entry) => entry.id === action.itemId);
        if (!item) return;
        const hit = targetAt(state, item.x, item.y);
        if (hit?.type === 'item' && hit.itemId === item.id) applyItem(state, item.id);
      }
      return;
    case 'ability':
      if (action.kind === 'yell') useYell(state);
      if (action.kind === 'laser') useLaser(state);
      if (action.kind === 'ball' && action.enemyId !== undefined) useBall(state, action.enemyId);
      return;
    case 'upgrade':
      chooseRoomUpgrade(state, action.id);
      return;
  }
}

/** Интервал между решениями: человекоподобный бот думает медленнее. */
function thinkInterval(strategy: BotStrategy, rng: ReturnType<typeof gameRng>): number {
  if (strategy === 'human') return rng.range(0.8, 1.3);
  if (strategy === 'careful') return 0.8;
  return THINK_INTERVAL;
}

