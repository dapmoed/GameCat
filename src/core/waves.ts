/**
 * Волны: расписание, конец волны, смена комнаты. Раздел дизайна 6.5, 6.8.
 *
 * Всего 15 волн: кухня (1–5), кладовая (6–10), чердак (11–15). Число врагов
 * в волне — 6 + 3n, интервал появления падает с 2,4 с до 0,8 с, скорость
 * растёт на 5 % за волну. Волна закончена, когда все её враги появились и
 * съедены, убиты или убежали.
 */
import type { GameState } from './state';
import type { EnemyKind } from '../config/enemies';
import { gameRng } from './state';
import { WAVES } from '../config/waves';
import type { RoomId } from '../config/rooms';
import { ROOM_NAMES } from '../config/rooms';
import { spawnEnemy } from './enemies';
import { spawnItemsForWave } from './items';
import { effectiveBuffShare as buffShare } from './upgrades';
import { bossAlive, shouldSpawnBoss, spawnBoss } from './boss';
import { randomSpawnPlace } from './placement';
import { difficultyEnemyCount } from './difficulty';

/** Комната волны: кухня, потом кладовая, потом чердак. */
export function waveRoom(wave: number): RoomId {
  for (const room of WAVES.rooms) {
    if (wave >= room.from && wave <= room.to) return room.id;
  }
  return WAVES.rooms[WAVES.rooms.length - 1].id;
}

/** Название комнаты волны. */
export function waveRoomName(wave: number): string {
  return ROOM_NAMES[waveRoom(wave)];
}

/** Сколько врагов в волне. */
export function waveEnemyCount(wave: number): number {
  return WAVES.enemyCount(wave);
}

/**
 * Сколько врагов в волне при сложности партии.
 *
 * Сложность меняет число врагов: на лёгкой их меньше, на сложной больше.
 *
 * @param state партия
 * @param wave номер волны
 */
export function waveEnemyCountFor(state: GameState, wave: number): number {
  return difficultyEnemyCount(state.difficulty, wave);
}

/** Состав волны: список видов врагов. */
export function waveComposition(state: GameState, wave: number): EnemyKind[] {
  const room = waveRoom(wave);
  const mix = WAVES.mix[room];
  const total = waveEnemyCountFor(state, wave);
  const rng = gameRng(state);

  const poisonShare = mix.poison;
  const buffShare = effectiveBuffShare(state);

  const poisonCount = Math.round((total * poisonShare) / 100);
  const rest = total - poisonCount;

  // Ядовитые делятся между мышью и тараканом в тех же долях, что и обычные.
  const mouseShare = mix.mouse / (mix.mouse + mix.cockroach);
  const mouseCount = Math.round(rest * mouseShare);
  const cockroachCount = rest - mouseCount;

  // Враги с баффами заменяют обычных: мышь-разгон и золотая мышь — мышь,
  // таракан-сытость — таракана.
  const buffCount = Math.round(total * buffShare);
  const cockroachShare = cockroachCount / (mouseCount + cockroachCount);
  const buffCockroach = Math.min(cockroachCount, Math.round(buffCount * cockroachShare));
  const buffMouse = Math.min(mouseCount, buffCount - buffCockroach);

  const kinds: EnemyKind[] = [];
  for (let i = 0; i < mouseCount - buffMouse; i++) kinds.push('mouse');
  for (let i = 0; i < cockroachCount - buffCockroach; i++) kinds.push('cockroach');
  for (let i = 0; i < buffMouse; i++) {
    kinds.push(rng.chance(0.5) ? 'boostMouse' : 'goldMouse');
  }
  for (let i = 0; i < buffCockroach; i++) kinds.push('fullCockroach');

  const poisonMouse = Math.round(poisonCount * mouseShare);
  for (let i = 0; i < poisonMouse; i++) kinds.push('poisonMouse');
  for (let i = 0; i < poisonCount - poisonMouse; i++) kinds.push('poisonCockroach');

  // Перемешиваем состав: порядок появления случаен.
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const swap = kinds[i];
    kinds[i] = kinds[j];
    kinds[j] = swap;
  }
  return kinds;
}

/** Доля врагов с баффами с учётом улучшения «Удача». */
export function effectiveBuffShare(state: GameState): number {
  return buffShare(state);
}

/** Начинает волну: объявление, потом бой. */
export function startWave(state: GameState, wave: number): void {
  state.roomEnemyScore = 0;
  state.enemies = [];
  state.projectiles = [];
  state.cat.targetQueue = [];
  state.cat.currentTarget = null;
  state.cat.lungePhase = 'idle';
  state.cat.lungeTimer = 0;
  state.cat.biteTimer = 0;
  state.cat.laserTarget = null;
  state.cat.x = 270;
  state.cat.y = 480;
  state.wave = {
    number: wave,
    room: waveRoom(wave),
    spawned: 0,
    eaten: 0,
    killed: 0,
    total: waveEnemyCountFor(state, wave),
    bossSpawned: false,
    nextSpawnIn: WAVES.spawnInterval(wave),
    introTimer: WAVES.introTime,
    composition: waveComposition(state, wave),
  };
  state.phase = 'intro';
  spawnItemsForWave(state);
  state.stats.poisonEatenInWave = 0;
}

/** Следующая волна: вызывается после выбора улучшения. */
export function startNextWave(state: GameState): void {
  if (state.phase !== 'upgrade' || !state.roomUpgradeSelected) return;
  startWave(state, state.wave.room === 'kitchen' ? 6 : 11);
}

/** Волна закончена: все враги появились и съедены, убиты или убежали. */
export function waveFinished(state: GameState): boolean {
  if (state.wave.spawned < state.wave.total) return false;
  if (state.wave.eaten < state.wave.total) return false;
  // Крыса не входит в счёт врагов волны, но зачистить её тоже нужно.
  return !bossAlive(state);
}

/** Обновляет волну: объявление, появление врагов, конец волны. */
export function updateWaves(state: GameState, dt: number): void {
  if (state.phase === 'intro') {
    state.wave.introTimer -= dt;
    if (state.wave.introTimer <= 0) {
      state.phase = 'fight';
      // Первый враг появляется сразу, дальше — через интервал волны.
      state.wave.nextSpawnIn = 0;
    }
    return;
  }

  if (state.phase !== 'fight') return;

  const roomIndex = { kitchen: 0, pantry: 1, attic: 2 }[state.wave.room];
  const difficultyDelta = { easy: -1, normal: 0, hard: 1 }[state.difficulty];
  const limit = 3 + roomIndex + difficultyDelta;
  const ordinaryCount = state.enemies.filter((enemy) => enemy.kind !== 'rat').length;
  state.wave.nextSpawnIn -= dt;
  if (state.wave.nextSpawnIn <= 0) {
    if (ordinaryCount < limit) spawnWaveEnemy(state);
    // Не копим очередь выходов, пока поле заполнено.
    state.wave.nextSpawnIn = [3, 2.5, 2][roomIndex];
  }
  if (shouldSpawnBoss(state)) spawnBoss(state);
}

/** Появляется следующий враг волны: из-под мебели, вид по составу. */
function spawnWaveEnemy(state: GameState): void {
  const kinds = state.wave.composition;
  if (kinds.length === 0) return;
  const kind = kinds[state.wave.spawned % kinds.length];
  const rng = gameRng(state);
  const place = randomSpawnPlace(rng, state.wave.room, kind);
  if (!place) return;
  spawnEnemy(state, kind, place.x, place.y, place.edge, place.rail);
  state.wave.spawned += 1;
}
