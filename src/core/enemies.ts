/**
 * Враги: появление, движение, укусы и воровство. Раздел дизайна 6.3, 6.5.
 *
 * Враг ползёт к центру по прямой. Таракан идёт зигзагом, золотая мышь
 * держит направление появления и пробегает комнату насквозь. У кота враг
 * кусает, а ядовитый — ворует сытость. Оглушённый враг лежит на спине:
 * не ползёт и не действует.
 */
import type { EnemyState, GameState } from './state';
import type { EnemyKind } from '../config/enemies';
import { ENEMIES } from '../config/enemies';
import { WAVES } from '../config/waves';
import { CAT } from '../config/cat';
import { SCREEN } from '../config/screen';
import { damageCat, feedCat } from './cat';
import { effectiveBiteDamage } from './upgrades';

/** Насколько сильно таракан уходит в сторону от прямой к центру, рад. */
const ZIGZAG_ANGLE = 0.45;

/** Как быстро меняется зигзаг, рад/с. */
const ZIGZAG_SPEED = 2.4;

/** Отступ врага за край экрана, px: за ним он считается ушедшим. */
const EDGE_MARGIN = 40;

/** Допуск таймеров, с: время накапливается шагами, и остаток может быть ненулевым. */
const TIMER_EPS = 1e-9;

/** Появляет врага в точке. */
export function spawnEnemy(state: GameState, kind: EnemyKind, x: number, y: number): EnemyState {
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
  };
  state.nextEnemyId += 1;
  state.enemies.push(enemy);
  return enemy;
}

/** Враг у кота: в радиусе укуса. */
export function enemiesAtCat(state: GameState): EnemyState[] {
  return state.enemies.filter((enemy) => distanceToCat(enemy) <= SCREEN.biteRadius);
}

/** Убирает врага из партии. */
export function killEnemy(state: GameState, enemy: EnemyState): void {
  const index = state.enemies.indexOf(enemy);
  if (index >= 0) state.enemies.splice(index, 1);
  state.wave.eaten += 1;
  state.wave.killed += 1;
  state.stats.kills += 1;
}

/** Обновляет всех врагов: движение, укусы, воровство, уход за край. */
export function updateEnemies(state: GameState, dt: number): void {
  const multiplier = WAVES.speedMultiplier(state.wave.number);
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
      damageCat(state, effectiveBiteDamage(state, def.bite.damage));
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
