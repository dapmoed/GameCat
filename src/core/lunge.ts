/**
 * Бросок кота и очередь целей. Раздел дизайна 6.1, 6.2.
 *
 * Игрок нажимает на врага — кот бросается и съедает его. Цели ставятся в
 * очередь: кот обслуживает их по одной, очередь до трёх. Промах по пустому
 * полу не наказывается, но и цели не добавляет.
 */
import type { EnemyState, GameState, Vec } from './state';
import { ENEMIES } from '../config/enemies';
import { CAT } from '../config/cat';
import { SCREEN } from '../config/screen';
import { killEnemy } from './enemies';
import { eatEnemy } from './eating';

/** Насколько близко кот должен подойти к врагу, чтобы укусить, px. */
const BITE_REACH = 8;

/**
 * Ставит цель в очередь броска.
 * Возвращает false, если очередь уже полна или врага нет.
 */
export function requestTarget(state: GameState, enemyId: number): boolean {
  const enemy = state.enemies.find((e) => e.id === enemyId);
  if (!enemy) return false;
  if (state.cat.targetQueue.length >= CAT.queueSize) return false;
  if (state.cat.currentTarget === enemyId) return false;
  if (state.cat.targetQueue.includes(enemyId)) return false;
  state.cat.targetQueue.push(enemyId);
  return true;
}

/** Позиция кота. */
export function catPosition(state: GameState): Vec {
  return { x: state.cat.x, y: state.cat.y };
}

/** Бросается ли кот сейчас. */
export function isLunging(state: GameState): boolean {
  return state.cat.lungePhase !== 'idle';
}

/** Скорость броска с учётом баффа «Разгон». */
export function effectiveLungeSpeed(state: GameState): number {
  const haste = state.cat.buffs.find((buff) => buff.kind === 'haste');
  return CAT.lungeSpeed * (haste ? haste.strength : 1);
}

/** Наносит врагу одно попадание. Враг с последним попаданием исчезает. */
export function hitEnemy(state: GameState, enemy: EnemyState): void {
  enemy.hp -= 1;
  if (enemy.hp <= 0) {
    eatEnemy(state, enemy);
    killEnemy(state, enemy);
  }
}

/** Обновляет бросок: движение к цели, укус и возврат. */
export function updateLunge(state: GameState, dt: number): void {
  const cat = state.cat;

  // Взятие цели и движение в одном шаге: кот не должен «стоять» лишний кадр.
  if (cat.lungePhase === 'idle' && cat.targetQueue.length > 0) {
    const next = cat.targetQueue.shift()!;
    const enemy = findEnemy(state, next);
    if (enemy) {
      cat.currentTarget = next;
      cat.lungePhase = 'toTarget';
      cat.lungeTimer = 0;
    } else {
      // Цели уже нет — пропускаем её и берём следующую.
      cat.currentTarget = null;
    }
  }

  if (cat.lungePhase === 'toTarget') {
    const enemy = findEnemy(state, cat.currentTarget!);
    if (!enemy) {
      cat.lungePhase = 'return';
      return;
    }
    cat.lungeTimer += dt;
    const speed = effectiveLungeSpeed(state);
    const dx = enemy.x - cat.x;
    const dy = enemy.y - cat.y;
    const length = Math.hypot(dx, dy) || 1;
    const reach = ENEMIES[enemy.kind].radius + BITE_REACH;
    if (length <= reach) {
      cat.lungePhase = 'bite';
      cat.biteTimer = CAT.biteTime;
      return;
    }
    // Движение не перескакивает через цель: иначе кот будет ходить вокруг
    // врага и никогда не дойдёт до него.
    const travel = Math.min(speed * dt, length - reach);
    cat.x += (dx / length) * travel;
    cat.y += (dy / length) * travel;
    // Бросок не дольше `CAT.lungeMaxTime` — иначе кот возвращается.
    if (cat.lungeTimer >= CAT.lungeMaxTime) cat.lungePhase = 'return';
    return;
  }

  if (cat.lungePhase === 'bite') {
    cat.biteTimer -= dt;
    if (cat.biteTimer <= 0) {
      const enemy = findEnemy(state, cat.currentTarget!);
      if (enemy) hitEnemy(state, enemy);
      cat.currentTarget = null;
      cat.lungePhase = 'return';
    }
    return;
  }

  if (cat.lungePhase === 'return') {
    const dx = SCREEN.catX - cat.x;
    const dy = SCREEN.catY - cat.y;
    const length = Math.hypot(dx, dy);
    if (length <= 1) {
      cat.x = SCREEN.catX;
      cat.y = SCREEN.catY;
      cat.lungePhase = 'idle';
      cat.lungeTimer = 0;
      return;
    }
    // Возврат не перескакивает через центр: иначе кот будет ходить вокруг
    // него и никогда не остановится.
    const speed = CAT.returnSpeed;
    const travel = Math.min(speed * dt, length);
    cat.x += (dx / length) * travel;
    cat.y += (dy / length) * travel;
  }
}

/** Ищет врага по номеру. */
function findEnemy(state: GameState, id: number): EnemyState | undefined {
  return state.enemies.find((enemy) => enemy.id === id);
}
