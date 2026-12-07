/**
 * События партии: что изменилось между шагами.
 *
 * События нужны двум слоям: звуку (какой сигнал проиграть) и эффектам (что
 * показать). Ядро о них не знает — оно только считает правила.
 */
import type { Phase } from '../core/state';
import type { GameState } from '../core/state';

/** Событие партии. */
export type GameEvent =
  | 'pounce'
  | 'bite'
  | 'hurt'
  | 'buff'
  | 'poison'
  | 'waveEnd'
  | 'win'
  | 'lose'
  | 'throw'
  | 'yell'
  | 'laser'
  | 'pickup';

/** Снимок состояния перед шагом. */
export interface Snapshot {
  /** Фаза партии. */
  phase: Phase;
  /** Здоровье кота. */
  health: number;
  /** Срок отравления. */
  poisonUntil: number;
  /** Сколько врагов съедено. */
  kills: number;
  /** Сколько предметов взято. */
  itemsUsed: number;
  /** Сколько баффов у кота. */
  buffs: number;
  /** Фаза броска кота. */
  lungePhase: string;
  /** Перезарядка клубка. */
  ballCooldown: number;
  /** Перезарядка лазера. */
  laserCooldown: number;
  /** Где враги были до шага. */
  enemies: Map<number, { x: number; y: number }>;
}

/** Снимок состояния партии. */
export function takeSnapshot(state: GameState): Snapshot {
  return {
    phase: state.phase,
    health: state.cat.health,
    poisonUntil: state.cat.poisonUntil,
    kills: state.stats.kills,
    itemsUsed: state.stats.itemsUsed,
    buffs: state.cat.buffs.length,
    lungePhase: state.cat.lungePhase,
    ballCooldown: state.cat.ballCooldown,
    laserCooldown: state.cat.laserCooldown,
    enemies: new Map(state.enemies.map((enemy) => [enemy.id, { x: enemy.x, y: enemy.y }])),
  };
}

/** Какие события произошли между снимком и текущим состоянием. */
export function detectEvents(before: Snapshot, state: GameState): GameEvent[] {
  const events: GameEvent[] = [];

  if (before.lungePhase === 'idle' && state.cat.lungePhase === 'toTarget') events.push('pounce');
  if (state.stats.kills > before.kills) events.push('bite');
  if (state.cat.health < before.health) events.push('hurt');
  if (state.cat.buffs.length > before.buffs) events.push('buff');
  if (state.cat.poisonUntil > state.time && before.poisonUntil <= state.time) {
    events.push('poison');
  }
  // «pickup» и «throw» случаются по нажатию, а не в шаге: их ловит приложение.
  if (state.cat.laserCooldown > before.laserCooldown) events.push('laser');
  if (state.phase === 'upgrade' && before.phase !== 'upgrade') events.push('waveEnd');
  if (state.phase === 'won' && before.phase !== 'won') events.push('win');
  if (state.phase === 'lost' && before.phase !== 'lost') events.push('lose');

  return events;
}

/** Где был враг, которого кот съел или убил. */
export function eatenPlace(before: Snapshot, state: GameState): { x: number; y: number } | null {
  for (const [id, place] of before.enemies) {
    if (!state.enemies.some((enemy) => enemy.id === id)) return place;
  }
  return null;
}
