/**
 * Способности кота: возраст, клубок, крик и лазер. Раздел дизайна 6.6.
 *
 * Опыт копится и не тратится. Когда он пересекает порог, кот взрослеет,
 * лечится на `CAT.stageHeal` и получает новую способность; способности
 * накапливаются. Способности наносят урон, но не кормят кота: клубком и
 * лазером врага не съесть.
 */
import type { AbilityKind } from '../config/abilities';
import { ABILITIES, ABILITY_AGE } from '../config/abilities';
import type { CatAge } from '../config/cat';
import { CAT, STAGE_ORDER } from '../config/cat';
import { ENEMIES } from '../config/enemies';
import { SCREEN } from '../config/screen';
import type { EnemyState, GameState } from './state';
import { killEnemy } from './enemies';
import { healCat } from './cat';
import {
  effectiveBallRange,
  effectiveLaserPeriod,
  effectiveYellCooldown,
  effectiveYellRadius,
} from './upgrades';

/** Допуск таймеров, с: время накапливается шагами, и остаток может быть ненулевым. */
const TIMER_EPS = 1e-9;

/** Насколько близко снаряд должен подойти к врагу, чтобы попасть, px. */
const BALL_REACH = 6;

/** Запас за краем экрана, после которого снаряд пропадает, px. */
const PROJECTILE_MARGIN = 60;

/** Возраст кота по накопленному опыту. */
export function ageForXp(xp: number): CatAge {
  if (xp >= CAT.xpThresholds.senior) return 'senior';
  if (xp >= CAT.xpThresholds.adult) return 'adult';
  if (xp >= CAT.xpThresholds.teen) return 'teen';
  return 'kitten';
}

/** Номер возраста в порядке взросления. */
export function stageIndex(state: GameState): number {
  return STAGE_ORDER.indexOf(state.cat.age);
}

/** С какого возраста доступна способность. */
export function abilityAge(kind: AbilityKind): CatAge {
  return ABILITY_AGE[kind];
}

/** Доступна ли способность по возрасту кота. */
export function hasAbility(state: GameState, kind: AbilityKind): boolean {
  return stageIndex(state) >= STAGE_ORDER.indexOf(ABILITY_AGE[kind]);
}

/** Можно ли применить способность сейчас: есть возраст и нет перезарядки. */
export function canUseAbility(state: GameState, kind: AbilityKind): boolean {
  if (!hasAbility(state, kind)) return false;
  if (kind === 'yell') return state.cat.yellCooldown <= TIMER_EPS;
  if (kind === 'laser') return state.cat.laserCooldown <= TIMER_EPS;
  if (kind === 'ball') return state.cat.ballCooldown <= TIMER_EPS;
  return true;
}

/**
 * Обновляет возраст кота по опыту. При смене возраста кот лечится на
 * `CAT.stageHeal` и получает новую способность.
 */
export function updateAge(state: GameState): void {
  const age = ageForXp(state.cat.xp);
  if (age === state.cat.age) return;
  state.cat.age = age;
  healCat(state, CAT.stageHeal);
  // Лазер только что появился: он готов сразу, а дальше — раз в период.
}

/**
 * Кричит: враги в радиусе падают на спину и не действуют.
 * Возвращает false, если кот ещё не взрослый или крик перезаряжается.
 */
export function useYell(state: GameState): boolean {
  if (!canUseAbility(state, 'yell')) return false;
  state.cat.yellCooldown = effectiveYellCooldown(state);

  const radius = effectiveYellRadius(state);
  for (const enemy of state.enemies) {
    if (distance(enemy.x, enemy.y, state.cat.x, state.cat.y) <= radius) {
      enemy.stunUntil = Math.max(enemy.stunUntil, state.time + ABILITIES.yell.stunTime);
    }
  }
  return true;
}

/**
 * Кидает клубок в цель. Клубок летит по прямой к цели и наносит одно
 * попадание, не давая сытости, яда и опыта. Бросается только по цели,
 * которая дальше 220 px и не дальше 420 px от центра комнаты.
 */
export function useBall(state: GameState, enemyId: number): boolean {
  if (!hasAbility(state, 'ball')) return false;
  if (state.projectiles.length > 0) return false;
  if (state.cat.ballCooldown > TIMER_EPS) return false;

  const enemy = state.enemies.find((e) => e.id === enemyId);
  if (!enemy) return false;

  const fromCenter = distance(enemy.x, enemy.y, SCREEN.catX, SCREEN.catY);
  if (fromCenter <= ABILITIES.ball.minRange) return false;
  if (fromCenter > effectiveBallRange(state)) return false;

  const dx = enemy.x - state.cat.x;
  const dy = enemy.y - state.cat.y;
  const length = Math.hypot(dx, dy) || 1;
  state.projectiles.push({
    id: state.nextProjectileId,
    x: state.cat.x,
    y: state.cat.y,
    dirX: dx / length,
    dirY: dy / length,
    targetId: enemyId,
  });
  state.nextProjectileId += 1;
  state.cat.ballCooldown = ABILITIES.ball.cooldown;
  return true;
}

/**
 * Выжигает врага лазером: ближайшего ядовитого, а если ядовитых нет —
 * самого быстрого. Возвращает false, если лазер перезаряжается или врагов нет.
 */
export function useLaser(state: GameState): boolean {
  if (!hasAbility(state, 'laser')) return false;
  if (state.cat.laserCooldown > TIMER_EPS) return false;

  const target = laserTarget(state);
  if (!target) return false;

  damageWithoutEating(state, target);
  state.cat.laserCooldown = effectiveLaserPeriod(state);
  state.cat.laserTarget = { x: target.x, y: target.y };
  return true;
}

/**
 * Обновляет способности: перезарядки, полёт снарядов и автоматический
 * выстрел лазера, когда пожилой кот накопил силу.
 */
export function updateAbilities(state: GameState, dt: number): void {
  const cat = state.cat;
  if (cat.yellCooldown > 0) cat.yellCooldown = Math.max(0, cat.yellCooldown - dt);
  if (cat.laserCooldown > 0) cat.laserCooldown = Math.max(0, cat.laserCooldown - dt);
  if (cat.ballCooldown > 0) cat.ballCooldown = Math.max(0, cat.ballCooldown - dt);

  updateProjectiles(state, dt);

  if (hasAbility(state, 'laser') && cat.laserCooldown <= TIMER_EPS) {
    useLaser(state);
  }
}

/** Снаряды летят к цели и попадают по ней. */
function updateProjectiles(state: GameState, dt: number): void {
  const travel = ABILITIES.ball.speed * dt;
  const survivors = [];

  for (const projectile of state.projectiles) {
    const target = state.enemies.find((e) => e.id === projectile.targetId);

    if (target) {
      const dx = target.x - projectile.x;
      const dy = target.y - projectile.y;
      const length = Math.hypot(dx, dy) || 1;
      projectile.dirX = dx / length;
      projectile.dirY = dy / length;
      const reach = ENEMIES[target.kind].radius + BALL_REACH;
      if (length <= reach + travel) {
        damageWithoutEating(state, target);
        continue;
      }
    }

    projectile.x += projectile.dirX * travel;
    projectile.y += projectile.dirY * travel;

    const gone =
      projectile.x < -PROJECTILE_MARGIN ||
      projectile.x > SCREEN.width + PROJECTILE_MARGIN ||
      projectile.y < -PROJECTILE_MARGIN ||
      projectile.y > SCREEN.height + PROJECTILE_MARGIN;
    if (gone) continue;

    survivors.push(projectile);
  }

  state.projectiles = survivors;
}

/** Цель лазера: ближайший ядовитый враг, иначе самый быстрый. */
function laserTarget(state: GameState): EnemyState | null {
  const poison = state.enemies.filter((enemy) => ENEMIES[enemy.kind].poison);
  if (poison.length > 0) {
    return poison.reduce((nearest, enemy) =>
      distance(enemy.x, enemy.y, state.cat.x, state.cat.y) <
      distance(nearest.x, nearest.y, state.cat.x, state.cat.y)
        ? enemy
        : nearest,
    );
  }
  if (state.enemies.length === 0) return null;

  let fastest = state.enemies[0];
  for (const enemy of state.enemies) {
    if (ENEMIES[enemy.kind].speed > ENEMIES[fastest.kind].speed) fastest = enemy;
  }
  return fastest;
}

/** Одно попадание без съедения: клубок и лазер не дают сытости, яда и опыта. */
function damageWithoutEating(state: GameState, enemy: EnemyState): void {
  enemy.hp -= 1;
  if (enemy.hp <= 0) killEnemy(state, enemy);
}

/** Расстояние между точками. */
function distance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x1 - x2, y1 - y2);
}
