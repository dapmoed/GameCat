/**
 * Враги: появление, движение, укусы и воровство. Раздел диаграммы 6.3, 6.5.
 *
 * Враг ползёт к центру по прямой. Таракан идёт зигзагом, золотая мышь
 * держит направление появления и пробегает комнату насквозь. У кота враг
 * кусает, а ядовитый — ворует сытость. Оглушённый враг лежит на спине:
 * не ползёт и не действует.
 *
 * Враг, который появился из-под мебели, сперва выползает из-за кромки и
 * только потом ползёт к коту.
 */
import type { EnemyState, GameState, Vec } from './state';
import type { EnemyKind } from '../config/enemies';
import { ENEMIES } from '../config/enemies';
import { CAT } from '../config/cat';
import { SCREEN } from '../config/screen';
import type { FurnitureEdge } from '../config/rooms';
import { damageCat, feedCat } from './cat';
import { effectiveBiteDamage } from './upgrades';
import { difficultyBiteDamage, difficultySpeedMultiplier } from './difficulty';
import { clearedEdge, outwardDirection } from './placement';
import { enemyScore } from './score';

/** Насколько сильно таракан уходит в сторону от прямой к центру, рад. */
const ZIGZAG_ANGLE = 0.45;

/** Как быстро меняется зигзаг, рад/с. */
const ZIGZAG_SPEED = 2.4;

/** Отступ врага за край экрана, px: за ним он считается ушедшим. */
const EDGE_MARGIN = 40;

/** Минимальная скорость выхода из-под мебели, px/с. */
const EMERGE_SPEED = 60;

/** На каком расстоянии враг считается дошедшим до точки вдоль мебели, px. */
const RAIL_REACHED = 3;

/** Допуск таймеров, с: время накапливается шагами, и остаток может быть ненулевым. */
const TIMER_EPS = 1e-9;

/**
 * Появляет врага в точке.
 *
 * @param state партия
 * @param kind вид врага
 * @param x точка появления по X
 * @param y точка появления по Y
 * @param edge кромка мебели, из-под которой враг выходит
 */
export function spawnEnemy(
  state: GameState,
  kind: EnemyKind,
  x: number,
  y: number,
  edge?: FurnitureEdge | null,
  rail?: Vec | null,
): EnemyState {
  const def = ENEMIES[kind];
  // Направление появления: от края к центру. Золотая мышь его не меняет —
  // она пробегает комнату насквозь и уходит за другой край.
  const dx = SCREEN.catX - x;
  const dy = SCREEN.catY - y;
  const length = Math.hypot(dx, dy) || 1;
  const enemy: EnemyState = {
    id: state.nextEnemyId,
    kind,
    x,
    y,
    hp: def.hits,
    biteTimer: def.bite ? def.bite.every : 0,
    stealTimer: def.steal ? def.steal.every : 0,
    dirX: dx / length,
    dirY: dy / length,
    zigzagPhase: 0,
    stunUntil: 0,
    // Время появления: от него считается, как быстро врага убрали, и сколько
    // он принёс очков.
    appearedAt: state.time,
    edge: edge ?? null,
    rail: rail ?? null,
  };
  state.nextEnemyId += 1;
  state.enemies.push(enemy);
  return enemy;
}

/** Враг у кота: в радиусе укуса. */
export function enemiesAtCat(state: GameState): EnemyState[] {
  return state.enemies.filter((enemy) => distanceToCat(enemy) <= SCREEN.biteRadius);
}

/**
 * Убирает врага из партии.
 *
 * Враг, убранный игроком, приносит очки: вес по виду, умноженный на долю за
 * скорость уборки. Сбежавшие враги сюда не попадают — очков они не дают.
 */
export function killEnemy(state: GameState, enemy: EnemyState): void {
  const index = state.enemies.indexOf(enemy);
  if (index < 0) return;
  state.enemies.splice(index, 1);
  state.wave.eaten += 1;
  state.wave.killed += 1;
  state.stats.kills += 1;
  const points = Math.min(enemyScore(state, enemy), Math.max(0, 150 - state.roomEnemyScore));
  state.roomEnemyScore += points;
  state.stats.enemyScore += points;
}

/** Обновляет всех врагов: движение, укусы, воровство, уход за край. */
export function updateEnemies(state: GameState, dt: number): void {
  const multiplier = difficultySpeedMultiplier(state.difficulty, state.wave.number);
  const survivors: EnemyState[] = [];

  for (const enemy of state.enemies) {
    // Оглушённый враг лежит на спине: не ползёт и не действует, но остаётся
    // на поле — иначе волна не сможет закончиться.
    if (state.time >= enemy.stunUntil) {
      moveEnemy(enemy, dt, multiplier);
      actOnCat(state, enemy, dt);
    }

    if (isOffScreen(enemy)) {
      // Ушедший враг не считается съеденным, но волна должна закончиться:
      // её «съедено» считается по числу появившихся и ушедших.
      state.wave.eaten += 1;
      continue;
    }
    survivors.push(enemy);
  }

  state.enemies = survivors;
}

/** Двигает врага к центру (или насквозь) и вбок, если он зигзагорит. */
function moveEnemy(enemy: EnemyState, dt: number, multiplier: number): void {
  const def = ENEMIES[enemy.kind];
  const speed = def.speed * multiplier;

  // Враг из-под мебели сперва выползает из-за кромки, потом бежит вдоль
  // мебели к той её части, что ближе к коту, и уже оттуда идёт на кота.
  const edge = enemy.edge;
  if (edge) {
    const value = edge.axis === 'x' ? enemy.y : enemy.x;
    // Враг выходит, пока от кромки не отойдёт весь его силуэт: пока край
    // силуэта под мебелью, слой мебели закрывает врага наполовину.
    if (!clearedEdge(value, edge, def.spriteHalf)) {
      const outward = outwardDirection(edge);
      enemy.dirX = outward.x;
      enemy.dirY = outward.y;
      const emergeSpeed = Math.max(speed, EMERGE_SPEED);
      enemy.x += outward.x * emergeSpeed * dt;
      enemy.y += outward.y * emergeSpeed * dt;
      return;
    }
    if (enemy.rail) {
      const dx = enemy.rail.x - enemy.x;
      const dy = enemy.rail.y - enemy.y;
      const length = Math.hypot(dx, dy);
      if (length > RAIL_REACHED) {
        enemy.dirX = dx / length;
        enemy.dirY = dy / length;
        enemy.x += enemy.dirX * speed * dt;
        enemy.y += enemy.dirY * speed * dt;
        return;
      }
      enemy.rail = null;
      // Враг дошёл до точки вдоль мебели и больше не привязан к кромке:
      // дальше он идёт к коту сам, и слой мебели не должен закрывать его по
      // краю шкафа, к которому он уже не относится.
      enemy.edge = null;
    }
  }

  if (enemy.kind === 'goldMouse') {
    // Золотая мышь держит направление появления и пробегает комнату насквозь.
    enemy.x += enemy.dirX * speed * dt;
    enemy.y += enemy.dirY * speed * dt;
    return;
  }

  const dx = SCREEN.catX - enemy.x;
  const dy = SCREEN.catY - enemy.y;
  const length = Math.hypot(dx, dy) || 1;
  const baseAngle = Math.atan2(dy, dx);

  if (enemy.kind === 'cockroach') {
    // Таракан ползёт зигзагом: направление качается в обе стороны.
    enemy.zigzagPhase += ZIGZAG_SPEED * dt;
    const angle = baseAngle + Math.sin(enemy.zigzagPhase) * ZIGZAG_ANGLE;
    enemy.dirX = Math.cos(angle);
    enemy.dirY = Math.sin(angle);
  } else {
    enemy.dirX = dx / length;
    enemy.dirY = dy / length;
  }

  enemy.x += enemy.dirX * speed * dt;
  enemy.y += enemy.dirY * speed * dt;
}

/** Враг у кота кусает или ворует сытость. */
function actOnCat(state: GameState, enemy: EnemyState, dt: number): void {
  const def = ENEMIES[enemy.kind];
  if (distanceToCat(enemy) > SCREEN.biteRadius) return;

  if (def.bite) {
    enemy.biteTimer -= dt;
    // Сравнение с допуском: время накапливается шагами, и на ровном
    // периоде таймер может остаться на крошечном остатке.
    if (enemy.biteTimer <= TIMER_EPS) {
      const damage = difficultyBiteDamage(state.difficulty, def.bite.damage);
      damageCat(state, effectiveBiteDamage(state, damage));
      // После действия — пауза `CAT.minActionDelay`.
      enemy.biteTimer = Math.max(def.bite.every, CAT.minActionDelay);
    }
  }

  if (def.steal) {
    enemy.stealTimer -= dt;
    if (enemy.stealTimer <= TIMER_EPS) {
      feedCat(state, -def.steal.hunger);
      enemy.stealTimer = Math.max(def.steal.every, CAT.minActionDelay);
    }
  }
}

/** Расстояние от врага до кота. */
function distanceToCat(enemy: EnemyState): number {
  return Math.hypot(enemy.x - SCREEN.catX, enemy.y - SCREEN.catY);
}

/** Враг ушёл за край экрана. */
function isOffScreen(enemy: EnemyState): boolean {
  return (
    enemy.x < -EDGE_MARGIN ||
    enemy.x > SCREEN.width + EDGE_MARGIN ||
    enemy.y < -EDGE_MARGIN ||
    enemy.y > SCREEN.height + EDGE_MARGIN
  );
}
