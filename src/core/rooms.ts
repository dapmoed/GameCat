import type { GameState } from './state';
import type { ItemDef, ItemReward } from '../config/items';
import type { RoomId } from '../config/rooms';
import { startWave, startNextWave } from './waves';
import { applyItem } from './items';
import { applyUpgrade, hintInterval } from './upgrades';

export interface RoomProgress {
  room: RoomId;
  found: number;
  total: number;
  foundInRun: number;
  totalInRun: number;
}
export type ItemPickup = ItemDef<ItemReward>;

export function startRoom(state: GameState, room: RoomId): void {
  startWave(state, { kitchen: 1, pantry: 6, attic: 11 }[room]);
}
export function collectRoomItem(state: GameState, id: number): ItemPickup | null {
  return applyItem(state, id);
}
export function roomProgress(state: GameState): RoomProgress {
  return { room: state.wave.room, found: state.roomFound, total: 15,
    foundInRun: state.stats.itemsUsed, totalInRun: 45 };
}

/** Таймер подсказки использует игровое время и не работает на паузе. */
export function updateRoomHint(state: GameState): void {
  if (state.hintItemId !== null && state.time - state.hintStartedAt >= 2) state.hintItemId = null;
  if (state.items.length === 0 || state.items.length > 3 || state.hintItemId !== null) return;
  const interval = hintInterval(state);
  if (state.time - state.lastFindOrHintAt < interval) return;
  state.hintItemId = state.items[0].id;
  state.hintStartedAt = state.time;
  state.lastFindOrHintAt = state.time;
}

/** Выбор допустим ровно один раз и только из показанного предложения. */
export function chooseRoomUpgrade(state: GameState, id: string): boolean {
  if (state.phase !== 'upgrade' || !state.roomOffer.includes(id)) return false;
  applyUpgrade(state, id);
  state.roomUpgradeSelected = true;
  startNextWave(state);
  return true;
}
