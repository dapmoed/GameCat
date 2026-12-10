/**
 * Крыса-босс и исход партии. Раздел дизайна 6.5, 6.8.
 *
 * Крыса появляется в пятнадцатой волне, когда появилось 60 % её врагов, и не
 * входит в формулу числа врагов. Победа — когда волна зачищена, включая
 * крысу; поражение — когда здоровье кота упало до нуля.
 */
import { clearWaveItems } from './items';
import type { EnemyState, GameState } from './state';
import { WAVES } from '../config/waves';
import { ENEMIES } from '../config/enemies';
import { gameRng } from './state';
import { spawnEnemy } from './enemies';
import { isDead, deathCause } from './cat';
import { randomSpawnPlace } from './placement';
import { SCREEN } from '../config/screen';

/** Исход партии. */
export type Outcome = 'playing' | 'won' | 'lost';

/** Жива ли ещё крыса. */
export function bossAlive(state: GameState): boolean {
  return state.enemies.some((enemy) => enemy.kind === WAVES.boss.kind);
}

/** Крыса партии, если она ещё жива. */
export function bossState(state: GameState): EnemyState | null {
  return state.enemies.find((enemy) => enemy.kind === WAVES.boss.kind) ?? null;
}

/**
 * Пора ли выпускать крысу: волна нужна нужная и её враги уже появились
 * на нужную долю.
 */
export function shouldSpawnBoss(state: GameState): boolean {
  if (state.wave.number !== WAVES.boss.wave) return false;
  if (state.wave.bossSpawned) return false;
  return state.wave.spawned >= state.wave.total * WAVES.boss.afterShare;
}

/** Выпускает крысу из-под мебели. Она не входит в счёт врагов волны. */
export function spawnBoss(state: GameState): EnemyState {
  const rng = gameRng(state);
  const place = randomSpawnPlace(rng, state.wave.room, WAVES.boss.kind);
  const boss = spawnEnemy(
    state,
    WAVES.boss.kind,
    place ? place.x : SCREEN.width,
    place ? place.y : SCREEN.height,
    place ? place.edge : null,
    place ? place.rail : null,
  );
  state.wave.bossSpawned = true;
  return boss;
}

/**
 * Исход партии: поражение при нулевом здоровье, победа — когда зачищена
 * пятнадцатая волна вместе с крысой.
 */
export function checkOutcome(state: GameState): Outcome {
  if (isDead(state)) {
    state.phase = 'lost';
    clearWaveItems(state);
    // Причина гибели записывается в партию: от неё зависит штраф за яд в
    // очках, и она же показывается в отчёте прогона.
    state.stats.deathCause = deathCause(state);
    return 'lost';
  }
  if (state.phase === 'won') return 'won';
  return 'playing';
}

/** Сколько попаданий нужно крысе. */
export function bossHits(): number {
  return ENEMIES[WAVES.boss.kind].hits;
}
