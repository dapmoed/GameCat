/**
 * Очки партии: правила подсчёта. Бэклог B2.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { scoreBreakdown, liveScore, speedFactor, enemyScore } from '../../src/core/score';
import { eatEnemy } from '../../src/core/eating';
import { killEnemy, spawnEnemy, updateEnemies } from '../../src/core/enemies';
import { SCORE } from '../../src/config/score';

describe('очки партии', () => {
  it('за обычного врага дают очки по весу', () => {
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'mouse', 100, 100);
    eatEnemy(state, enemy);
    killEnemy(state, enemy);

    const score = scoreBreakdown(state);
    expect(score.enemies).toBe(SCORE.enemy.normal);
  });

  it('золотой, ядовитый и босс стоят по-разному', () => {
    const state = createGameState(1);
    for (const kind of ['goldMouse', 'poisonMouse', 'rat'] as const) {
      const enemy = spawnEnemy(state, kind, 100, 100);
      eatEnemy(state, enemy);
      killEnemy(state, enemy);
    }

    const score = scoreBreakdown(state);
    expect(score.enemies).toBe(
      Math.min(150, SCORE.enemy.gold + SCORE.enemy.poison + SCORE.enemy.boss),
    );
  });

  it('за предмет дают очки', () => {
    const state = createGameState(1);
    state.stats.itemsUsed = 3;
    expect(scoreBreakdown(state).items).toBe(3 * SCORE.item);
  });

  it('за каждую пройденную волну дают очки', () => {
    const state = createGameState(1);
    state.stats.wavesCleared = 4;
    expect(scoreBreakdown(state).waves).toBe(4 * SCORE.wave);
  });

  it('бонус зависит от оставшихся здоровья и сытости', () => {
    const state = createGameState(1);
    state.cat.health = 60;
    state.cat.hunger = 40;

    const score = scoreBreakdown(state);
    expect(score.bonus).toBe(60 * SCORE.health + 40 * SCORE.hunger);
  });

  it('штраф за смерть от яда вычитается из итога', () => {
    const state = createGameState(1);
    state.stats.deathCause = 'яд';

    const score = scoreBreakdown(state);
    expect(score.penalty).toBe(-SCORE.poisonPenalty);
    expect(score.total).toBe(
      score.enemies + score.items + score.waves + score.bonus + score.penalty,
    );
  });

  it('смерть не от яда штрафа не даёт', () => {
    const state = createGameState(1);
    state.stats.deathCause = 'укусы';
    expect(scoreBreakdown(state).penalty).toBe(0);
  });

  it('итог равен сумме составляющих', () => {
    const state = createGameState(1);
    state.stats.enemyScore = 90;
    state.stats.itemsUsed = 2;
    state.stats.wavesCleared = 3;
    state.cat.health = 50;
    state.cat.hunger = 20;

    const score = scoreBreakdown(state);
    const sum =
      score.enemies + score.items + score.waves + score.bonus + score.penalty;
    expect(score.total).toBe(sum);
  });

  it('один и тот же счёт считается одинаково', () => {
    const state = createGameState(42);
    state.stats.enemyScore = 70;
    state.stats.wavesCleared = 2;
    expect(scoreBreakdown(state)).toEqual(scoreBreakdown(state));
  });

  it('пустая партия даёт только бонус за здорового кота', () => {
    // Кот в начале партии здоров и сыт: очки за это есть, а вот за врагов,
    // предметы и волны — нет.
    const score = scoreBreakdown(createGameState(1));
    expect(score.enemies).toBe(0);
    expect(score.items).toBe(0);
    expect(score.waves).toBe(0);
    expect(score.total).toBe(score.bonus);
  });
});

describe('счёт в бою', () => {
  it('считает набранное: враги, предметы, волны', () => {
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'mouse', 100, 100);
    eatEnemy(state, enemy);
    killEnemy(state, enemy);
    state.stats.itemsUsed = 2;
    state.stats.wavesCleared = 1;

    expect(liveScore(state)).toBe(
      SCORE.enemy.normal + 2 * SCORE.item + SCORE.wave,
    );
  });

  it('бонусы за здоровье и сытость в счёт боя не входят', () => {
    // Бонус начисляется в конце партии: пока кот жив, счёт в бою от урона
    // не уменьшается.
    const state = createGameState(1);
    state.cat.health = 60;
    state.cat.hunger = 40;
    const before = liveScore(state);

    state.cat.health = 10;
    state.cat.hunger = 5;
    expect(liveScore(state)).toBe(before);
  });

  it('штраф за яд ждёт конца партии', () => {
    const state = createGameState(1);
    state.stats.deathCause = 'яд';
    expect(liveScore(state)).toBe(0);
  });

  it('живой счёт не больше итога партии', () => {
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'goldMouse', 100, 100);
    eatEnemy(state, enemy);
    killEnemy(state, enemy);
    state.stats.wavesCleared = 2;
    const live = liveScore(state);
    const total = scoreBreakdown(state).total;
    expect(live).toBeLessThanOrEqual(total);
  });
});

describe('очки за скорость уборки врага', () => {
  it('быстро убранный враг даёт полный вес', () => {
    expect(speedFactor(0)).toBe(1);
    expect(speedFactor(SCORE.speed.fast)).toBe(1);
  });

  it('вес убывает линейно и доходит до нуля', () => {
    const { fast, slow } = SCORE.speed;
    expect(speedFactor(fast + (slow - fast) / 2)).toBeCloseTo(0.5, 6);
    expect(speedFactor(slow)).toBe(0);
    expect(speedFactor(slow + 30)).toBe(0);
  });

  it('чем дольше враг жил, тем меньше очков', () => {
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'mouse', 100, 100);

    // Враг только что появился: полный вес.
    expect(enemyScore(state, enemy)).toBe(SCORE.enemy.normal);

    // Пять секунд прошло: вес упал.
    state.time += 5;
    const later = enemyScore(state, enemy);
    expect(later).toBeLessThan(SCORE.enemy.normal);
    expect(later).toBeGreaterThan(0);
  });

  it('через двенадцать секунд враг не стоит ничего', () => {
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'goldMouse', 100, 100);
    state.time += SCORE.speed.slow;
    expect(enemyScore(state, enemy)).toBe(0);
  });

  it('убитый без съедения тоже приносит очки', () => {
    // Клубок и лазер убирают врага, не кормя кота: очки за скорость начисляются
    // и здесь.
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'mouse', 100, 100);
    killEnemy(state, enemy);
    expect(scoreBreakdown(state).enemies).toBe(SCORE.enemy.normal);
  });

  it('сбежавший враг очков не даёт', () => {
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'mouse', 100, 100);
    // Враг ушёл за край экрана: волна продолжается, очков нет.
    enemy.x = -100;
    updateEnemies(state, 0.016);
    expect(scoreBreakdown(state).enemies).toBe(0);
  });

  it('один и тот же враг даёт одинаковые очки при одинаковом времени', () => {
    const state = createGameState(7);
    const enemy = spawnEnemy(state, 'poisonMouse', 100, 100);
    state.time += 4;
    expect(enemyScore(state, enemy)).toBe(enemyScore(state, enemy));
  });
});
